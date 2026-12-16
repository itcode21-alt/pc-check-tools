"""사내 사례 라이브러리: 현장에서 원인이 확인된 사례의 '모양'을 익명으로 보관하고, 새 로그와 비교해 참고로 보여 준다.

이 파일에는 사례가 없다(엔진만 있다). 사례 데이터는 서버 전용 파일에서 읽는다.
  경로: 환경변수 CASE_LIBRARY_PATH, 없으면 ai-service/data/case_library.json (ai-service/data/는 .gitignore 대상)
이유: 사례와 매칭 기준은 회사의 경쟁력이라 저장소·사이트에 올리지 않고, 분석 시스템의 결과(API 응답)로만 나가게 한다.
파일이 없으면 사례 비교만 건너뛴다(분석 자체는 그대로).

원칙
- 사례에는 PC 이름·날짜·시리얼·로그 원본을 넣지 않는다. 모양(특징 조건)과 결과(무엇을 바꿔 멎었는지)만 둔다.
- 사례 한 건은 근거가 약하다(n=1). 점수는 바꾸지 않고 '비슷한 모양의 사내 사례' 문장과 확인 순서만 덧붙인다.
- 응답에는 일치한 특징·결과·확인 순서만 담고 사례 원문(전체 모양·시도 이력·교훈)은 내보내지 않는다.

파일 형식
{"cases": [{
   "id": "...", "n": 1, "title": "...", "tried": "...", "outcome": "...", "next": ["..."], "lessons": ["..."],
   "minHits": 3,
   "features": [
     {"id": "cuts", "required": true, "text": "예기치 않은 종료 {value}회",
      "test": {"path": "evtx.shutdownSummary.count", "op": ">=", "value": 10}},
     {"id": "cutShare", "required": true, "text": "대부분 전원 차단",
      "ratio": {"num": ["evtx.shutdownSummary.kinds.power-cut", "evtx.shutdownSummary.kinds.power-button"],
                "den": "evtx.shutdownSummary.count", "op": ">=", "value": 0.9}}]}]}
  - text의 {value}는 test의 경우 실제 값, ratio의 경우 계산된 비율. required 특징은 모두 맞아야 하고, 전체 맞은 수가 minHits 이상이어야 한다.
  - path의 최상위는 evtx(이벤트 로그 분석 결과) 또는 hwinfo(HWiNFO 요약).
"""
import json
import os
from pathlib import Path
from typing import Any, Optional

_OPS = {">=": lambda a, b: a >= b, "<=": lambda a, b: a <= b, ">": lambda a, b: a > b, "<": lambda a, b: a < b, "==": lambda a, b: a == b}
DEFAULT_PATH = Path(__file__).resolve().parent / "data" / "case_library.json"
_cache: dict = {"key": None, "cases": []}


def _path() -> Path:
    return Path(os.environ.get("CASE_LIBRARY_PATH") or DEFAULT_PATH)


def load() -> list:
    """사례 목록. 파일이 없거나 깨졌으면 빈 목록(분석을 막지 않는다). 파일이 바뀌면 다시 읽는다."""
    p = _path()
    try:
        st = p.stat()
    except OSError:
        return []
    key = (str(p), st.st_mtime_ns, st.st_size)
    if _cache["key"] != key:
        try:
            data = json.loads(p.read_text(encoding="utf-8"))
            cases = [c for c in (data.get("cases") or []) if isinstance(c, dict) and c.get("id") and c.get("outcome")]
        except (OSError, ValueError, AttributeError):
            cases = []
        _cache.update(key=key, cases=cases)
    return _cache["cases"]


def _get(ctx: dict, path: str) -> Any:
    cur: Any = ctx
    for part in str(path).split("."):
        if not isinstance(cur, dict) or part not in cur:
            return None
        cur = cur[part]
    return cur


def _num(v) -> Optional[float]:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def _check(feature: dict, ctx: dict) -> Optional[str]:
    """특징이 맞으면 화면용 문장, 아니면 None."""
    if isinstance(feature.get("test"), dict):
        t = feature["test"]
        val, ref, op = _num(_get(ctx, t.get("path"))), _num(t.get("value")), _OPS.get(t.get("op"))
        shown = val
    elif isinstance(feature.get("ratio"), dict):
        r = feature["ratio"]
        den = _num(_get(ctx, r.get("den")))
        num = sum(_num(_get(ctx, p)) or 0.0 for p in r.get("num") or [])
        val = (num / den) if den else None
        ref, op = _num(r.get("value")), _OPS.get(r.get("op"))
        shown = val
    else:
        return None
    if val is None or ref is None or op is None or not op(val, ref):
        return None
    txt = str(feature.get("text") or feature.get("id") or "")
    return txt.replace("{value}", f"{shown:g}" if abs(shown) >= 10 else f"{shown:.2g}")


def match(evtx: Optional[dict], hwinfo: Optional[dict], swaps: list = None) -> list:
    """비슷한 모양의 사내 사례를 돌려준다. 점수는 건드리지 않는다."""
    ctx = {"evtx": evtx or {}, "hwinfo": hwinfo or {}}
    out = []
    for c in load():
        try:
            feats = [f for f in c.get("features") or [] if isinstance(f, dict)]
            hits, ok = [], True
            for f in feats:
                line = _check(f, ctx)
                if line:
                    hits.append(line)
                elif f.get("required"):
                    ok = False
                    break
            if ok and hits and len(hits) >= int(c.get("minHits") or 1):
                out.append({"id": c["id"], "n": int(c.get("n") or 1), "title": str(c.get("title") or ""),
                            "outcome": str(c["outcome"]), "matched": hits, "next": [str(x) for x in c.get("next") or []]})
        except Exception:
            continue
    return out


def evidence_line(m: dict) -> str:
    return (f"사내 사례 참고(같은 모양 {m['n']}건): 「{m['title']}」 — 일치한 특징: {', '.join(m['matched'])}. "
            f"그 사례의 결과: {m['outcome']} 사례가 {m['n']}건뿐이라 이 PC도 같은 원인이라는 뜻은 아니며, 확인 순서의 참고로만 쓰세요.")
