"""ITSVC AI 진단 API.

Local dev (this machine, before the Mac mini arrives):
    uvicorn app:app --reload --port 8095
    -> works fully; OLLAMA_HOST unreachable just means /api/ask
       returns retrieved sources with no generated answer (mock mode).

On the Mac mini (once Ollama is installed):
    ollama pull qwen3.5:9b
    OLLAMA_MODEL=qwen3.5:9b uvicorn app:app --host 127.0.0.1 --port 8095
    -> same code, now returns a generated answer grounded in the sources.
"""
import hmac
import os
import re
import time
import logging
from contextlib import asynccontextmanager
from typing import List, Optional

import requests
from dotenv import load_dotenv
from fastapi import BackgroundTasks, FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, PlainTextResponse
from pydantic import BaseModel

import minidump_parser

# 덤프·이벤트 로그 분석 모듈은 실패해도 쿠팡 링크 같은 다른 API가 함께 죽지 않도록 분리해서 불러온다.
try:
    import crash_verdict
    import evtx_analyzer
    import hardware_check
    import kernel_dump_parser
    import stack_unwinder
    _CRASH_TOOLS_ERROR = None
except Exception as _exc:  # pragma: no cover - 배포 환경 의존성 문제 대비
    logging.getLogger("itsvc.ai").exception("crash analysis modules failed to import")
    crash_verdict = evtx_analyzer = kernel_dump_parser = hardware_check = stack_unwinder = None
    _CRASH_TOOLS_ERROR = str(_exc)

load_dotenv()

from coupang import CoupangPartnersClient
from inquiry_store import store_inquiry
import game_status_store
import improvement_store
import repair_auth
import repair_log_store
from retrieval import KnowledgeBase, format_context
import analysis_token
import ollama_summary
import remote_request_store
import telegram_notifier
import upload_guard
from rate_limit import SlidingWindowLimiter, client_ip, mask_ip
from text_safety import clean

OLLAMA_HOST = os.environ.get("OLLAMA_HOST", "http://localhost:11434")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "qwen3.5:9b")
# 프론트엔드(app.js의 AI_ASK_TIMEOUT_MS)가 요청 전체에 120초 한도를 두고
# 있어서, 여기서 그 한도를 넘기면 백엔드가 응답을 만들어도 프론트가 이미
# 포기한 뒤라 아무 결과도 못 받는다. 임베딩 조회(수백 ms)와 두 구간의
# 네트워크 왕복(cloudflared 터널 경유)에 쓸 여유를 10초 정도 남기고,
# 나머지를 전부 생성 시간에 배정한다.
# (기존 52초는 60초 프론트 한도 기준이었는데, 실제 로그 분석 1건만 담아도
# 상세한 답변 생성에 60초 넘게 걸리는 사례가 확인돼(2026-08-04) 두 값 모두
# 상향했다. 이후 여러 항목을 한꺼번에 담는 경우까지 감안해 120초/110초로
# 한 번 더 올림.)
OLLAMA_TIMEOUT_SECONDS = float(os.environ.get("OLLAMA_TIMEOUT_SECONDS", "110"))
# 종합진단(여러 항목을 한 번에 묻는 /api/ask)은 원인 후보와 우선순위별
# 점검 순서를 여러 항목에 걸쳐 정리해야 해서 500 토큰으로는 문장 중간에
# 잘렸다(실사용 화면에서 확인됨). 1400으로 올려도 여전히 끝에서 잘리는
# 사례가 있어 2000으로 재조정. num_predict는 "최대" 길이일 뿐 강제로
# 채우는 값이 아니라, 짧게 끝날 답변은 그대로 짧게 끝난다.
OLLAMA_NUM_PREDICT = int(os.environ.get("OLLAMA_NUM_PREDICT", "2000"))
logger = logging.getLogger("itsvc.ai")

@asynccontextmanager
async def lifespan(_app: FastAPI):
    # Telegram 전송에 실패한 접수(pending)를 1분마다 다시 보낸다.
    # 설정이 없으면 retry loop도 시작하지 않는다.
    telegram_notifier.start_retry_loop()
    yield


app = FastAPI(title="ITSVC AI 진단 API", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["https://itsvc.co.kr", "http://localhost:8811"],
    allow_methods=["POST", "GET"],
    allow_headers=["*"],
)


# ai.itsvc.co.kr은 사이트가 호출하는 API 서버일 뿐 검색에 노출될 페이지가 아니다. 구글이 루트(/)를
# 크롤링해 Search Console에 404로 잡혔으므로(2026-10-06) 모든 응답에 noindex를 붙이고 robots.txt로도 막는다.
@app.middleware("http")
async def _no_index_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Robots-Tag"] = "noindex, nofollow"
    return response


@app.get("/robots.txt", include_in_schema=False)
def robots_txt():
    return PlainTextResponse("User-agent: *\nDisallow: /\n")


kb = KnowledgeBase()
coupang = CoupangPartnersClient()
_psu_link_cache: dict = {}
_ssd_link_cache: dict = {}
_raid_link_cache: dict = {}
_monitor_link_cache: dict = {}
_ups_link_cache: dict = {}
_ram_link_cache: dict = {}
_backup_link_cache: dict = {}
_gpu_link_cache: dict = {}

# SSD 형태는 호환성과 검색어를 위한 정보이며, TBW는 실제 제품별 보증 스펙이 우선이다.
_SSD_FORM_FACTORS = {
    "sata-25": "2.5인치 SATA SSD",
    "m2-sata": "M.2 SATA SSD",
    "m2-nvme": "M.2 NVMe SSD",
    "unknown": "SSD",
}
_SSD_NAND_TYPES = {"tlc": "TLC", "qlc": "QLC", "unknown": ""}
_SSD_CAPACITY_TIERS = (500, 1000, 2000, 4000)

_RAID_CAPACITY_TIERS = (4, 8, 12, 16)
_MONITOR_QUERIES = {
    "fhd": "FHD 모니터 27인치",
    "qhd": "QHD 모니터 27인치",
    "uhd": "4K 모니터 32인치",
    "gaming": "게이밍 모니터 144Hz",
}
_UPS_VA_TIERS = (650, 1000, 1500, 2000)
_RAM_FORM_FACTORS = {"desktop": "데스크탑 RAM", "laptop": "노트북 SO-DIMM RAM"}
_RAM_DDR_LABELS = {"ddr4": "DDR4", "ddr5": "DDR5", "unknown": ""}
_BACKUP_CAPACITY_TIERS = (1, 2, 4, 8, 12, 16)

SYSTEM_PROMPT = (
    "당신은 PC 윈도우 진단 센터(ITSVC)의 진단 도우미입니다. "
    "아래 제공된 자료(오류코드/이벤트ID/증상/부품 설명)에 근거해서만 답하세요. "
    "제공된 자료에 없는 내용은 추측하지 말고 모른다고 답하세요. "
    "질문에 오류코드나 이벤트 ID가 있으면 그 ID의 자료만 근거로 삼고 다른 ID의 해결법을 섞지 마세요. "
    "먼저 사용자의 질문에 직접 답하고, 자료와 질문이 맞지 않으면 관련 자료가 부족하다고 밝히세요. "
    "답변은 반드시 순수 한국어(한글)로만 작성하세요. "
    "중국어 한자(漢字)나 중국어 단어를 단 한 글자도 섞지 마세요. "
    "원인 후보 → 점검 순서 순으로 간결하게 작성하세요."
)
# 모델이 지시를 어기고 한자를 섞어 출력하는 경우에 대비한 마지막 방어선.
# 한글(가-힣)·자모와는 겹치지 않는 한자 유니코드 범위만 제거한다.
_HANJA_PATTERN = re.compile(r"[一-鿿]+")
_EXTRA_SPACE_PATTERN = re.compile(r"[ \t]{2,}")


def strip_hanja(text: str) -> str:
    cleaned = _HANJA_PATTERN.sub("", text)
    return _EXTRA_SPACE_PATTERN.sub(" ", cleaned)


class AskRequest(BaseModel):
    question: str
    top_k: int = 5
    save_for_improvement: bool = False


class Source(BaseModel):
    id: str
    category: str
    title: Optional[str] = None
    detailPage: Optional[str] = None
    score: float


class AskResponse(BaseModel):
    answer: Optional[str]
    sources: List[Source]
    generated: bool
    latency_ms: int


def call_ollama(question: str, context: str) -> Optional[str]:
    prompt = f"{SYSTEM_PROMPT}\n\n[참고 자료]\n{context}\n\n[사용자 질문]\n{question}"
    payload = {
        "model": OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {"num_predict": OLLAMA_NUM_PREDICT},
    }
    try:
        # Ollama 버전별로 `think` 옵션 지원 여부가 다르므로 우선 사용하되,
        # 400 응답이면 호환 payload로 한 번만 재시도합니다.
        primary_payload = {**payload, "think": False}
        resp = requests.post(f"{OLLAMA_HOST}/api/generate", json=primary_payload, timeout=OLLAMA_TIMEOUT_SECONDS)
        if resp.status_code == 400:
            logger.warning("Ollama rejected think option; retrying compatibility payload")
            resp = requests.post(f"{OLLAMA_HOST}/api/generate", json=payload, timeout=OLLAMA_TIMEOUT_SECONDS)
        if not resp.ok:
            # 모델 태그가 실제로 pull되어 있지 않으면(예: OLLAMA_MODEL 오타·미설치)
            # 이 응답이 즉시(수십 ms 내) 404로 돌아온다 — 타임아웃과 헷갈리기
            # 쉬우므로 상태 코드·본문을 반드시 로그에 남긴다(2026-08-04 실제
            # 이 케이스로 종합진단 AI 답변이 전부 비어 나오는 문제가 있었음).
            logger.warning(
                "Ollama generation failed: HTTP %s for model '%s' — %s",
                resp.status_code, OLLAMA_MODEL, resp.text[:300],
            )
            return None
        answer = resp.json().get("response", "").strip()
        answer = strip_hanja(answer).strip()
        return answer or None
    except (requests.RequestException, ValueError) as exc:
        logger.warning("Ollama generation failed: %s", str(exc)[:240])
        return None


@app.get("/api/health")
def health():
    # ollama_reachable은 /api/tags(모델 목록 조회)만 성공해도 true가 된다 —
    # Ollama 프로세스 자체는 떠 있지만 OLLAMA_MODEL로 지정한 모델이 실제로는
    # pull되어 있지 않은 경우에도 true로 나와, "AI 서비스는 정상인데 종합진단
    # 답변만 계속 비어 나온다"는 증상을 이 값만으로는 구분할 수 없었다
    # (2026-08-04 실제 발생 — /api/ask가 13ms 만에 answer:null을 반환).
    # 모델 목록에 OLLAMA_MODEL이 실제로 있는지까지 함께 확인한다.
    ollama_up = False
    model_available: Optional[bool] = None
    try:
        r = requests.get(f"{OLLAMA_HOST}/api/tags", timeout=2)
        ollama_up = r.ok
        if r.ok:
            installed = {m.get("name") for m in r.json().get("models", [])}
            model_available = OLLAMA_MODEL in installed
    except (requests.RequestException, ValueError):
        pass
    return {
        "kb_documents": len(kb.documents),
        "ollama_reachable": ollama_up,
        "model": OLLAMA_MODEL,
        "model_available": model_available,
    }


@app.get("/api/coupang/psu-link")
def psu_link(watt: int):
    if not coupang.configured:
        raise HTTPException(status_code=503, detail="쿠팡파트너스 API 키가 설정되지 않았습니다.")
    tier = min((s for s in (450, 500, 550, 600, 650, 700, 750, 800, 850, 1000, 1200) if s >= watt), default=1200)
    if tier in _psu_link_cache:
        return {"watt": tier, "url": _psu_link_cache[tier]}
    try:
        url = coupang.search_link_for_query(f"파워서플라이 {tier}W 80plus")
    except Exception as exc:  # noqa: BLE001 - surface upstream failure as 502
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    _psu_link_cache[tier] = url
    return {"watt": tier, "url": url}


@app.get("/api/coupang/ssd-link")
def ssd_link(capacity: int, form_factor: str = "unknown", nand_type: str = "unknown"):
    """선택한 SSD 형태·NAND·용량으로 쿠팡 검색 딥링크를 생성한다."""
    if not coupang.configured:
        raise HTTPException(status_code=503, detail="쿠팡파트너스 API 키가 설정되지 않았습니다.")
    if form_factor not in _SSD_FORM_FACTORS or nand_type not in _SSD_NAND_TYPES:
        raise HTTPException(status_code=400, detail="지원하지 않는 SSD 선택값입니다.")

    tier = min((size for size in _SSD_CAPACITY_TIERS if size >= capacity), default=_SSD_CAPACITY_TIERS[-1])
    cache_key = (tier, form_factor, nand_type)
    if cache_key in _ssd_link_cache:
        return {"capacity": tier, "url": _ssd_link_cache[cache_key]}

    query_parts = [_SSD_FORM_FACTORS[form_factor], f"{tier}GB", _SSD_NAND_TYPES[nand_type]]
    query = " ".join(part for part in query_parts if part)
    try:
        url = coupang.search_link_for_query(query)
    except Exception as exc:  # noqa: BLE001 - surface upstream failure as 502
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    _ssd_link_cache[cache_key] = url
    return {"capacity": tier, "url": url}


@app.get("/api/coupang/raid-link")
def raid_link(capacity: int):
    """NAS·RAID 계산기의 디스크 용량대(TB)로 쿠팡 검색 딥링크를 생성한다."""
    if not coupang.configured:
        raise HTTPException(status_code=503, detail="쿠팡파트너스 API 키가 설정되지 않았습니다.")
    tier = min((t for t in _RAID_CAPACITY_TIERS if t >= capacity), default=_RAID_CAPACITY_TIERS[-1])
    if tier in _raid_link_cache:
        return {"capacity": tier, "url": _raid_link_cache[tier]}
    try:
        url = coupang.search_link_for_query(f"NAS용 하드디스크 {tier}TB")
    except Exception as exc:  # noqa: BLE001 - surface upstream failure as 502
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    _raid_link_cache[tier] = url
    return {"capacity": tier, "url": url}


@app.get("/api/coupang/monitor-link")
def monitor_link(type: str):
    """모니터 계산기의 용도 구분(fhd/qhd/uhd/gaming)으로 쿠팡 검색 딥링크를 생성한다."""
    if not coupang.configured:
        raise HTTPException(status_code=503, detail="쿠팡파트너스 API 키가 설정되지 않았습니다.")
    if type not in _MONITOR_QUERIES:
        raise HTTPException(status_code=400, detail="지원하지 않는 모니터 타입입니다.")
    if type in _monitor_link_cache:
        return {"type": type, "url": _monitor_link_cache[type]}
    try:
        url = coupang.search_link_for_query(_MONITOR_QUERIES[type])
    except Exception as exc:  # noqa: BLE001 - surface upstream failure as 502
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    _monitor_link_cache[type] = url
    return {"type": type, "url": url}


@app.get("/api/coupang/ups-link")
def ups_link(va: int):
    """UPS 계산기의 권장 용량(VA)으로 쿠팡 검색 딥링크를 생성한다."""
    if not coupang.configured:
        raise HTTPException(status_code=503, detail="쿠팡파트너스 API 키가 설정되지 않았습니다.")
    tier = min((t for t in _UPS_VA_TIERS if t >= va), default=_UPS_VA_TIERS[-1])
    if tier in _ups_link_cache:
        return {"va": tier, "url": _ups_link_cache[tier]}
    try:
        url = coupang.search_link_for_query(f"UPS 무정전전원장치 {tier}VA")
    except Exception as exc:  # noqa: BLE001 - surface upstream failure as 502
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    _ups_link_cache[tier] = url
    return {"va": tier, "url": url}


@app.get("/api/coupang/ram-link")
def ram_link(device: str = "desktop", ddr: str = "unknown"):
    """RAM 증설 확인 도구의 기기 종류·DDR 세대로 쿠팡 검색 딥링크를 생성한다."""
    if not coupang.configured:
        raise HTTPException(status_code=503, detail="쿠팡파트너스 API 키가 설정되지 않았습니다.")
    if device not in _RAM_FORM_FACTORS:
        raise HTTPException(status_code=400, detail="지원하지 않는 기기 종류입니다.")
    cache_key = (device, ddr)
    if cache_key in _ram_link_cache:
        return {"url": _ram_link_cache[cache_key]}
    ddr_label = _RAM_DDR_LABELS.get(ddr, "")
    query = " ".join(part for part in [ddr_label, _RAM_FORM_FACTORS[device]] if part)
    try:
        url = coupang.search_link_for_query(query)
    except Exception as exc:  # noqa: BLE001 - surface upstream failure as 502
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    _ram_link_cache[cache_key] = url
    return {"url": url}


@app.get("/api/coupang/backup-link")
def backup_link(capacity: int):
    """백업 저장공간 계산기의 권장 용량(TB)으로 쿠팡 검색 딥링크를 생성한다."""
    if not coupang.configured:
        raise HTTPException(status_code=503, detail="쿠팡파트너스 API 키가 설정되지 않았습니다.")
    tier = min((t for t in _BACKUP_CAPACITY_TIERS if t >= capacity), default=_BACKUP_CAPACITY_TIERS[-1])
    if tier in _backup_link_cache:
        return {"capacity": tier, "url": _backup_link_cache[tier]}
    try:
        url = coupang.search_link_for_query(f"외장하드 {tier}TB")
    except Exception as exc:  # noqa: BLE001 - surface upstream failure as 502
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    _backup_link_cache[tier] = url
    return {"capacity": tier, "url": url}


_GPU_TIERS = {
    "entry": "그래픽카드 RTX 4060 GTX",
    "mid": "그래픽카드 RTX 4070 RX 7700",
    "high": "그래픽카드 RTX 4080 RX 7900",
    "unknown": "그래픽카드",
}


@app.get("/api/coupang/gpu-link")
def gpu_link(tier: str = "unknown"):
    """증상·오류코드 상세 페이지 등에서 쓰는 범용 그래픽카드 쿠팡 검색 딥링크."""
    if not coupang.configured:
        raise HTTPException(status_code=503, detail="쿠팡파트너스 API 키가 설정되지 않았습니다.")
    if tier not in _GPU_TIERS:
        tier = "unknown"
    if tier in _gpu_link_cache:
        return {"tier": tier, "url": _gpu_link_cache[tier]}
    try:
        url = coupang.search_link_for_query(_GPU_TIERS[tier])
    except Exception as exc:  # noqa: BLE001 - surface upstream failure as 502
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    _gpu_link_cache[tier] = url
    return {"tier": tier, "url": url}


# CPU·메인보드처럼 미리 등급을 정해둘 수 없는 부품은 추천 사양의 제품명을
# 그대로 검색어로 받아야 해서, 자유 입력을 받는 엔드포인트가 하나 필요하다.
# 다른 엔드포인트는 전부 열거형·정수만 받지만 여기는 임의 문자열이 들어오므로
# 길이·문자·캐시 상한을 둔다(임의 호출로 상위 API 호출량과 메모리가 늘어나는
# 것을 막기 위함).
_SEARCH_QUERY_MAX_LEN = 40
_SEARCH_QUERY_PATTERN = re.compile(r"^[0-9A-Za-z가-힣ㄱ-ㅎㅏ-ㅣ .\-+/()]+$")
_SEARCH_LINK_CACHE_LIMIT = 500
_search_link_cache: dict = {}


@app.get("/api/coupang/search-link")
def search_link(q: str):
    """부품명 등 임의 검색어로 쿠팡 검색 딥링크를 생성한다."""
    if not coupang.configured:
        raise HTTPException(status_code=503, detail="쿠팡파트너스 API 키가 설정되지 않았습니다.")
    query = " ".join(q.split())
    if not query or len(query) > _SEARCH_QUERY_MAX_LEN:
        raise HTTPException(status_code=400, detail=f"검색어는 1~{_SEARCH_QUERY_MAX_LEN}자여야 합니다.")
    if not _SEARCH_QUERY_PATTERN.match(query):
        raise HTTPException(status_code=400, detail="검색어에 지원하지 않는 문자가 있습니다.")
    cache_key = query.lower()
    if cache_key in _search_link_cache:
        return {"query": query, "url": _search_link_cache[cache_key]}
    try:
        url = coupang.search_link_for_query(query)
    except Exception as exc:  # noqa: BLE001 - surface upstream failure as 502
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    # 상한을 넘으면 통째로 비운다(LRU까지 갈 규모가 아니고, 자주 쓰는 검색어는
    # 다음 호출에서 곧바로 다시 채워진다).
    if len(_search_link_cache) >= _SEARCH_LINK_CACHE_LIMIT:
        _search_link_cache.clear()
    _search_link_cache[cache_key] = url
    return {"query": query, "url": url}


_DUMP_MAX_BYTES = 64 * 1024 * 1024  # 64 MB — 미니덤프는 보통 256 KB 이하


def _save_dump_summary(consented: bool, result: dict) -> None:
    """동의한 경우에만 덤프 분석 결과의 허용 필드를 저장한다. 실패해도 분석 응답은 막지 않는다."""
    if not consented:
        return
    try:
        improvement_store.store_sample("minidump", result)
    except (OSError, ValueError):
        pass


# 개선 활용 수집은 클라이언트 IP를 저장하지 않는다. 남용 방지용 횟수 제한만 메모리에 잠시 둔다.
_IMPROVEMENT_RATE_LIMIT = 30  # 시간당 요청 수
_improvement_hits: dict = {}


def _check_improvement_rate(request: Request) -> None:
    now = time.monotonic()
    client = request.headers.get("cf-connecting-ip") or (request.client.host if request.client else "unknown")
    hits = [t for t in _improvement_hits.get(client, []) if now - t < 3600]
    if len(hits) >= _IMPROVEMENT_RATE_LIMIT:
        raise HTTPException(status_code=429, detail="잠시 후 다시 시도해 주세요.")
    hits.append(now)
    _improvement_hits[client] = hits
    if len(_improvement_hits) > 5000:
        for key in [k for k, v in _improvement_hits.items() if not v or now - v[-1] >= 3600]:
            _improvement_hits.pop(key, None)


class ImprovementSample(BaseModel):
    kind: str
    data: dict


class ImprovementFeedback(BaseModel):
    kind: str
    helpful: bool
    rules: List[str] = []
    sample_id: Optional[str] = None


@app.post("/api/improvement/sample")
def improvement_sample(req: ImprovementSample, request: Request):
    """사용자가 동의한 로그 분석의 익명화 요약을 저장합니다. 원본·메시지 본문은 받지 않습니다."""
    _check_improvement_rate(request)
    if req.kind == "minidump":
        raise HTTPException(status_code=400, detail="덤프는 분석 요청과 함께 동의 여부를 보내 주세요.")
    try:
        return {"id": improvement_store.store_sample(req.kind, req.data)}
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except OSError:
        raise HTTPException(status_code=503, detail="지금은 저장할 수 없습니다.")


@app.post("/api/improvement/feedback")
def improvement_feedback(req: ImprovementFeedback, request: Request):
    """분석 결과에 대한 엄지 피드백 한 건을 저장합니다. 자유 입력은 받지 않습니다."""
    _check_improvement_rate(request)
    try:
        improvement_store.store_feedback(req.kind, req.helpful, req.rules, req.sample_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except OSError:
        raise HTTPException(status_code=503, detail="지금은 저장할 수 없습니다.")
    return {"ok": True}


# ── 게임 접속 문제 신고 집계 ─────────────────────────────────────────────
# 게임 오류 페이지의 "나도 지금 안 돼요" 버튼. 방문자 신고 수일 뿐 공식 서버 상태가 아니다.
_GAME_STATUS_RATE_LIMIT = 20
_game_status_hits: dict = {}


def _game_status_client(request: Request) -> str:
    return request.headers.get("cf-connecting-ip") or (request.client.host if request.client else "unknown")


class GameStatusReport(BaseModel):
    game: str


@app.get("/api/game-status")
def game_status(game: str):
    try:
        return game_status_store.counts(game)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/game-status/report")
def game_status_report(req: GameStatusReport, request: Request):
    now = time.monotonic()
    client = _game_status_client(request)
    hits = [t for t in _game_status_hits.get(client, []) if now - t < 3600]
    if len(hits) >= _GAME_STATUS_RATE_LIMIT:
        raise HTTPException(status_code=429, detail="잠시 후 다시 시도해 주세요.")
    hits.append(now)
    _game_status_hits[client] = hits
    if len(_game_status_hits) > 5000:
        for key in [k for k, v in _game_status_hits.items() if not v or now - v[-1] >= 3600]:
            _game_status_hits.pop(key, None)
    try:
        return game_status_store.report(req.game, client)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except OSError:
        raise HTTPException(status_code=503, detail="지금은 저장할 수 없습니다.")


# ── 수리 사례 기록(작업자 전용) ──────────────────────────────────────────
# 작업자가 수리한 PC의 증상·실제 원인·해결 방법을 보기에서 골라 남긴다. 고객 정보는 받지 않는다.
# 비밀번호는 repair_auth.py가 맡는다(처음엔 기본값, 화면에서 변경). REPAIR_LOG_TOKEN(16자 이상)이 있으면 그 값도 통과한다.
_REPAIR_PAGE_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "repair_log_page.html")
_REPAIR_FAIL_LIMIT = 10
_repair_fail_hits: dict = {}


def _require_repair_token(request: Request) -> None:
    now = time.monotonic()
    client = request.headers.get("cf-connecting-ip") or (request.client.host if request.client else "unknown")
    fails = [t for t in _repair_fail_hits.get(client, []) if now - t < 3600]
    if len(fails) >= _REPAIR_FAIL_LIMIT:
        raise HTTPException(status_code=429, detail="비밀번호를 여러 번 틀렸습니다. 1시간 뒤 다시 시도해 주세요.")
    given = request.headers.get("x-repair-token", "")
    if not repair_auth.verify(given):
        fails.append(now)
        _repair_fail_hits[client] = fails
        if len(_repair_fail_hits) > 2000:
            for key in [k for k, v in _repair_fail_hits.items() if not v or now - v[-1] >= 3600]:
                _repair_fail_hits.pop(key, None)
        raise HTTPException(status_code=401, detail="비밀번호가 맞지 않습니다.")


class RepairCase(BaseModel):
    device: str
    symptom: str
    suspected: str
    cause: str
    fix: str
    recurrence: str = "unchecked"
    note: Optional[str] = None
    analysis_code: Optional[str] = None
    analysis_features: Optional[dict] = None
    symptom_text: Optional[str] = None


class RepairRecurrence(BaseModel):
    recurrence: str


class RepairPassword(BaseModel):
    new_password: str


@app.get("/repair-log", include_in_schema=False)
def repair_log_page():
    with open(_REPAIR_PAGE_PATH, encoding="utf-8") as handle:
        return HTMLResponse(handle.read(), headers={"Cache-Control": "no-store"})


@app.get("/api/repair-log/options")
def repair_log_options(request: Request):
    _require_repair_token(request)
    return dict(repair_log_store.options(), password_is_default=repair_auth.is_default())


@app.post("/api/repair-log/password")
def repair_log_password(req: RepairPassword, request: Request):
    """현재 비밀번호(x-repair-token)가 맞을 때만 새 비밀번호로 바꾼다."""
    _require_repair_token(request)
    try:
        repair_auth.change(req.new_password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except OSError:
        raise HTTPException(status_code=503, detail="지금은 저장할 수 없습니다.")
    return {"ok": True}


@app.post("/api/repair-log")
def repair_log_add(req: RepairCase, request: Request):
    _require_repair_token(request)
    try:
        return repair_log_store.add_case(req.model_dump())
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except OSError:
        raise HTTPException(status_code=503, detail="지금은 저장할 수 없습니다.")


@app.get("/api/repair-log/recent")
def repair_log_recent(request: Request, limit: int = 20):
    _require_repair_token(request)
    return {"cases": repair_log_store.recent_cases(limit)}


@app.get("/api/repair-log/stats")
def repair_log_stats(request: Request):
    _require_repair_token(request)
    return repair_log_store.stats()


@app.post("/api/repair-log/{case_id}/recurrence")
def repair_log_recurrence(case_id: str, req: RepairRecurrence, request: Request):
    _require_repair_token(request)
    try:
        found = repair_log_store.update_recurrence(case_id, req.recurrence)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    if not found:
        raise HTTPException(status_code=404, detail="해당 기록이 없습니다.")
    return {"ok": True}


@app.post("/api/repair-log/{case_id}/delete")
def repair_log_delete(case_id: str, request: Request):
    _require_repair_token(request)
    if not repair_log_store.delete_case(case_id):
        raise HTTPException(status_code=404, detail="해당 기록이 없습니다.")
    return {"ok": True}


@app.post("/api/minidump/analyze")
async def analyze_minidump(file: UploadFile = File(...), save_for_improvement: bool = Form(False)):
    """Windows 미니덤프(.dmp) 파일을 분석해 STOP 코드와 결함 모듈을 반환합니다.

    파일은 분석 즉시 삭제되며 저장되지 않습니다. 사용자가 개선 활용에 동의한 경우에만
    분석 결과에서 정지 코드·결함 모듈명 같은 허용 필드를 익명화 요약으로 저장합니다(덤프 원본은 저장하지 않음).
    응답의 analysisToken은 서버가 추출한 요약(정지 코드·결함 모듈 등)에 서명한 것으로, 이후 AI 요약·원격 점검 접수에서
    클라이언트가 임의 내용을 끼워 넣지 못하게 하는 용도입니다(원본 덤프는 담지 않으며 1시간 뒤 만료).
    """
    try:
        upload_guard.check_extension(file.filename, ".dmp")
        data = await upload_guard.read_upload(file, _DUMP_MAX_BYTES)
        if len(data) > _DUMP_MAX_BYTES:
            raise upload_guard.UploadError("FILE_TOO_LARGE", "파일 크기가 64 MB를 초과합니다. 미니덤프를 사용하세요.", 413)
        upload_guard.check_content(data, "dump")
    except upload_guard.UploadError as exc:
        return upload_guard.error_response(exc.code, exc.message, exc.status)

    if kernel_dump_parser is not None and kernel_dump_parser.is_kernel_64(data):
        result = kernel_dump_parser.parse(data)
        if "error" in result:
            raise HTTPException(status_code=422, detail=result["error"])
        # 모듈 이미지로 호출 스택을 복원한다(심볼 서버 통신이 있어 스레드에서 실행, 실패해도 위 결과를 그대로 쓴다).
        if stack_unwinder is not None:
            result = await run_in_threadpool(stack_unwinder.enhance, data, result)
        _save_dump_summary(save_for_improvement, result)
        return _with_analysis_token("dump", result, analysis_token.facts_from_dump)

    if not minidump_parser.is_valid(data):
        if minidump_parser.is_kernel_or_full_dump(data):
            raise HTTPException(
                status_code=400,
                detail={
                    "type": "kernel_or_full_dump",
                    "message": (
                        "이 파일은 커널/전체 메모리 덤프 형식이라 이 분석기가 지원하는 "
                        "작은 미니덤프(MDMP)와 다릅니다."
                    ),
                },
            )
        raise HTTPException(status_code=400, detail="유효한 Windows 미니덤프 파일이 아닙니다. 파일 헤더가 일치하지 않습니다.")

    result = minidump_parser.parse(data)

    if "error" in result:
        raise HTTPException(status_code=422, detail=result["error"])

    _save_dump_summary(save_for_improvement, result)
    return _with_analysis_token("dump", result, analysis_token.facts_from_dump)


def _with_analysis_token(kind: str, result: dict, extractor) -> dict:
    """분석 결과에 서버 서명 토큰을 붙인다. 토큰 생성 실패가 분석 자체를 막지 않게 한다."""
    try:
        result["analysisToken"] = analysis_token.issue(kind, extractor(result))
    except Exception:
        logger.exception("analysis token issue failed")
    return result


_EVTX_MAX_BYTES = 80 * 1024 * 1024  # Cloudflare 터널의 요청 본문 한도(100MB) 안쪽


@app.post("/api/evtx/analyze")
async def analyze_evtx(file: UploadFile = File(...)):
    """이벤트 로그(.evtx)를 분석해 이벤트 집계와 WHEA(PCIe) 오류 요약을 반환합니다.

    파일은 분석 즉시 삭제되며 저장되지 않습니다. 결과에는 컴퓨터·사용자 이름이 담기지 않습니다.
    """
    if evtx_analyzer is None:
        raise HTTPException(status_code=503, detail="이벤트 로그 분석 기능을 지금 사용할 수 없습니다.")
    try:
        upload_guard.check_extension(file.filename, ".evtx")
        data = await upload_guard.read_upload(file, _EVTX_MAX_BYTES)
        if len(data) > _EVTX_MAX_BYTES:
            raise upload_guard.UploadError("FILE_TOO_LARGE", "파일 크기가 80 MB를 초과합니다. 기간을 줄여 내보내세요.", 413)
        upload_guard.check_content(data, "evtx")
    except upload_guard.UploadError as exc:
        return upload_guard.error_response(exc.code, exc.message, exc.status)
    if data[:8] != b"ElfFile\x00":
        raise HTTPException(status_code=400, detail="유효한 Windows 이벤트 로그(.evtx) 파일이 아닙니다.")
    try:
        result = await run_in_threadpool(evtx_analyzer.analyze, data)
    except Exception:
        logger.exception("evtx analyze failed")
        raise HTTPException(status_code=422, detail="이벤트 로그를 해석하지 못했습니다. 손상된 파일일 수 있습니다.")
    return _with_analysis_token("evtx", result, analysis_token.facts_from_evtx)


class VerdictRequest(BaseModel):
    analysisTokens: List[str] = []
    dumps: List[dict] = []
    evtx: Optional[dict] = None
    hardware: Optional[dict] = None
    symptoms: Optional[dict] = None


class HardwareRequest(BaseModel):
    hw: dict


@app.post("/api/hardware/analyze")
def analyze_hardware(req: HardwareRequest):
    """수집 스크립트(collect-pc-logs.ps1)의 hardware.json을 해석합니다. 저장하지 않습니다."""
    if hardware_check is None:
        raise HTTPException(status_code=503, detail="하드웨어 분석 기능을 지금 사용할 수 없습니다.")
    try:
        return hardware_check.analyze(req.hw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/crash/verdict")
def crash_verdict_endpoint(req: VerdictRequest):
    """덤프 분석 결과와 이벤트 로그 분석 결과를 엮어 종합 판단을 만듭니다."""
    if crash_verdict is None:
        raise HTTPException(status_code=503, detail="종합 판단 기능을 지금 사용할 수 없습니다.")
    if len(req.dumps) > 20:
        raise HTTPException(status_code=400, detail="덤프는 최대 20개까지 비교할 수 있습니다.")
    result = crash_verdict.build(req.dumps, req.evtx, req.hardware, req.symptoms)
    # 분석 ID: 서버가 서명한 분석 토큰들로 만든 짧은 식별자(저장하지 않음). 상담·리포트에서 같은 분석인지 확인하는 용도.
    tokens = [t for t in req.analysisTokens[:9] if analysis_token.verify(t)]
    if tokens:
        result["analysisId"] = "an_" + analysis_token.fingerprint(tokens)[:10]
    return result


# ── 분석 결과 AI 요약 · 원격 점검 신청 ────────────────────────────────────────────────
# AI 요약은 시간당 5회(동일 IP), 원격 점검 신청은 시간당 10회로 제한한다. 초과하면 Ollama·Telegram을 호출하지 않는다.
_ai_limiter = SlidingWindowLimiter(int(os.environ.get("AI_RATE_LIMIT_MAX", "5")), int(os.environ.get("AI_RATE_LIMIT_WINDOW_SEC", "3600")))
_remote_limiter = SlidingWindowLimiter(int(os.environ.get("REMOTE_REQUEST_RATE_LIMIT_MAX", "10")), 3600)


def _request_id(prefix: str = "req") -> str:
    import secrets
    return f"{prefix}_{secrets.token_hex(5)}"


def _api_error(code: str, message: str, status: int, request_id: str, **extra) -> JSONResponse:
    body = {"ok": False, "error": {"code": code, "message": message}, "requestId": request_id}
    body.update(extra)
    return JSONResponse(body, status_code=status)


class AiSummaryRequest(BaseModel):
    analysisTokens: List[str] = []


def _verified_facts(tokens: List[str]) -> list:
    # 덤프는 화면에서 최대 8개, 이벤트 로그는 System·Application 최대 2개까지 분석된다.
    # 예전에는 5개에서 잘라, 덤프가 5개 이상이면 마지막에 붙는 이벤트 로그 근거가 AI 요약에서 빠졌다.
    # 이벤트 로그를 앞에 두어 입력이 길어져 잘리더라도 이벤트 근거가 남게 한다.
    dumps, logs = [], []
    for token in tokens[:9]:
        payload = analysis_token.verify(token)
        if payload and payload["k"] in ("dump", "evtx"):
            (logs if payload["k"] == "evtx" else dumps).append(payload["f"])
    return logs + dumps


@app.post("/api/analysis/ai-summary")
async def analysis_ai_summary(req: AiSummaryRequest, request: Request):
    """서버가 서명한 분석 근거(analysisToken)로 일반인용 AI 요약을 만든다. 클라이언트가 보낸 로그 본문은 받지 않는다."""
    request_id = _request_id()
    facts = _verified_facts(req.analysisTokens)
    if not facts:
        return _api_error("INVALID_ANALYSIS", "분석 결과가 없거나 만료되었습니다. 파일을 다시 분석해 주세요.", 400, request_id)
    ip = client_ip(request)
    allowed, retry_after = _ai_limiter.check(ip)
    if not allowed:
        return _api_error("RATE_LIMITED", "AI 요약은 시간당 5회까지 이용할 수 있습니다.", 429, request_id, retryAfterSec=retry_after)
    try:
        result = await run_in_threadpool(ollama_summary.summarize, facts)
    except Exception:
        logger.exception("ai summary failed (%s)", mask_ip(ip))
        result = ollama_summary.fallback("INTERNAL_ERROR")
    evidence = ollama_summary.evidence_lines(facts)
    diagnostic = ollama_summary.diagnostic_summary(result, evidence)
    summary_token = analysis_token.issue("summary", {"diagnosticSummary": diagnostic}, ttl=7200)
    body = {
        "ok": True,
        "fallback": bool(result.get("fallback")),
        "summary": result["summary"],
        "evidence": evidence,
        "diagnosticSummary": diagnostic,
        "summaryToken": summary_token,
        "requestId": request_id,
    }
    if result.get("fallback"):
        body["fallbackReason"] = result.get("fallbackReason")
    return body


class RemoteInspectionRequest(BaseModel):
    name: str = ""
    phone: str = ""
    email: Optional[str] = None
    preferredContact: str = "phone"
    consent: bool = False
    idempotencyKey: str = ""
    analysisTokens: List[str] = []
    summaryToken: Optional[str] = None


@app.post("/api/remote-inspection-requests")
async def remote_inspection_request(req: RemoteInspectionRequest, request: Request, background: BackgroundTasks):
    """원격 점검 신청을 접수한다. 진단 요약은 클라이언트 값이 아니라 서버가 서명한 분석 결과로 다시 만든다."""
    request_id = _request_id("rq")
    key = (req.idempotencyKey or request.headers.get("idempotency-key") or "").strip()
    if not re.fullmatch(r"[A-Za-z0-9_-]{8,64}", key):
        return _api_error("INVALID_INPUT", "중복 제출 방지 키가 올바르지 않습니다. 화면을 새로고침한 뒤 다시 제출해 주세요.", 422, request_id)
    facts = _verified_facts(req.analysisTokens)
    if not facts:
        return _api_error("INVALID_ANALYSIS", "분석 결과가 없거나 만료되었습니다. 파일을 다시 분석한 뒤 신청해 주세요.", 400, request_id)
    try:
        fields = remote_request_store.validate_fields(req.name, req.phone, req.email, req.preferredContact, req.consent)
    except remote_request_store.InvalidRequest as exc:
        messages = {"name": "이름을 입력해 주세요.", "phone": "전화번호 형식이 올바르지 않습니다.", "email": "이메일 형식이 올바르지 않습니다.",
                    "preferredContact": "희망 연락 방법을 선택해 주세요.", "consent": "개인정보 수집·이용에 동의해 주세요."}
        return _api_error("INVALID_INPUT", messages.get(exc.field, "입력값을 확인해 주세요."), 422, request_id, field=exc.field)

    ip = client_ip(request)
    allowed, retry_after = _remote_limiter.check(ip)
    if not allowed:
        return _api_error("RATE_LIMITED", "접수 요청이 너무 많습니다. 잠시 뒤 다시 시도해 주세요.", 429, request_id, retryAfterSec=retry_after)

    summary_payload = analysis_token.verify(req.summaryToken) if req.summaryToken else None
    ai_part = summary_payload["f"].get("diagnosticSummary", "") if summary_payload and summary_payload["k"] == "summary" else ""
    evidence = ollama_summary.evidence_lines(facts)
    diagnostic = ai_part or ollama_summary.diagnostic_summary(ollama_summary.fallback("NO_AI_SUMMARY"), evidence)
    try:
        record, duplicate = remote_request_store.create(fields, diagnostic, analysis_token.fingerprint(req.analysisTokens), key, notify=telegram_notifier.configured())
    except OSError:
        logger.exception("remote request store failed (%s)", mask_ip(ip))
        return _api_error("INTERNAL_ERROR", "지금은 접수를 저장하지 못했습니다. 카카오톡으로 문의해 주세요.", 503, request_id)
    if not duplicate and telegram_notifier.configured():
        background.add_task(telegram_notifier.notify_record, record)
    return JSONResponse({"ok": True, "duplicate": duplicate, "requestId": record["requestId"],
                         "message": "접수가 완료되었습니다. 담당자가 연락드리겠습니다."}, status_code=200 if duplicate else 201)


@app.get("/api/remote-inspection-requests/recent")
def remote_inspection_recent(request: Request, limit: int = 50):
    """운영자 전용: 최근 접수 목록. 알림 채널(Telegram)을 쓰지 않는 동안 접수를 확인하는 방법이다(x-repair-token 필요)."""
    _require_repair_token(request)
    return {"ok": True, "items": remote_request_store.recent(limit), "telegramEnabled": telegram_notifier.configured()}


@app.post("/api/ask", response_model=AskResponse)
def ask(req: AskRequest):
    start = time.monotonic()
    results = kb.search(req.question, top_k=req.top_k)
    context = format_context(results)

    answer = call_ollama(req.question, context) if results else None
    latency_ms = int((time.monotonic() - start) * 1000)

    # AI 이용과 문의 저장 동의를 분리한다. 체크하지 않은 요청은 어떤 문의 내용도 남기지 않는다.
    if req.save_for_improvement:
        try:
            store_inquiry(req.question, [result["id"] for result in results])
        except (OSError, ValueError):
            # 개선 데이터 저장 실패가 사용자의 AI 진단 이용을 막아서는 안 된다.
            pass

    return AskResponse(
        answer=answer,
        sources=[
            Source(
                id=r["id"],
                category=r["category"],
                title=r.get("title") or r.get("summary"),
                detailPage=r.get("detailPage"),
                score=r["score"],
            )
            for r in results
        ],
        generated=answer is not None,
        latency_ms=latency_ms,
    )
