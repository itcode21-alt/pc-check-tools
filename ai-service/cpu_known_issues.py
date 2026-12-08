"""CPU 모델로 '제조사가 인정한 대규모 결함'에 해당하는지 확인한다.

목록은 knowledge/cpu_known_issues.json에 데이터로 둔다. 제조사 공식 발표와 주요 매체 보도로 확인한 것만 손으로 정리했다(자동 수집 아님). 목록에 없다고 해서
그 CPU가 정상이라는 뜻은 아니며, 개별 불량은 교차 테스트로만 가릴 수 있다. 메인보드는 모델별 결함 목록을 두지 않고
제조사 BIOS 변경 내역을 확인하도록 안내한다(보드 모델·BIOS 버전 조합이 너무 많아 정확한 목록을 유지할 수 없다).
"""
import json
import logging
import re
from pathlib import Path
from typing import Optional

_DATA = Path(__file__).with_name("knowledge") / "cpu_known_issues.json"


def _load() -> list:
    """데이터 파일을 읽어 정규식을 미리 컴파일한다. 파일이 깨져도 분석은 계속되게 빈 목록을 돌려준다."""
    try:
        raw = json.loads(_DATA.read_text(encoding="utf-8")).get("issues") or []
    except (OSError, ValueError):
        logging.getLogger(__name__).exception("cpu known issues data unreadable")
        return []
    out = []
    for it in raw:
        try:
            cp = re.compile(it["cpuPattern"], re.I) if it.get("cpuPattern") else None
            bp = re.compile(it["boardPattern"], re.I) if it.get("boardPattern") else None
        except (re.error, TypeError):
            continue
        if cp or bp:
            out.append({**it, "_cpu": cp, "_board": bp})
    return out


ISSUES = _load()

CHECKED_LIST = ", ".join(dict.fromkeys(it["title"].split(" — ")[0] for it in ISSUES))


def _clean(v) -> str:
    return re.sub(r"\s+", " ", str(v or "")).strip()[:120]


def check(cpu_model: Optional[str], board_model: Optional[str] = None) -> dict:
    """{"cpu": 모델, "board": 모델, "issues": [...], "notes": [...]}를 돌려준다. 모델을 모르면 빈 결과."""
    cpu, board = _clean(cpu_model), _clean(board_model)
    out = {"cpu": cpu, "board": board, "issues": [], "notes": []}
    if cpu:
        for it in ISSUES:
            if it["_cpu"] and not it["_cpu"].search(cpu):
                continue
            if it["_board"] and not (board and it["_board"].search(board)):
                continue
            out["issues"].append({k: v for k, v in it.items() if not k.startswith("_") and not k.endswith("Pattern")})
        if not out["issues"]:
            out["notes"].append(f"{cpu}: 정리해 둔 CPU 대규모 결함 목록({CHECKED_LIST})에 해당하지 않습니다. "
                                "목록 밖의 개별 불량 가능성은 남아 있어 교차 테스트로 확인해야 합니다.")
    if board:
        out["notes"].append(f"{board}: 메인보드는 모델별 결함 목록을 두지 않습니다. 제조사 지원 페이지에서 최신 BIOS와 변경 내역"
                            "(안정성·전원·CPU 호환 관련 수정)을 확인하고, 현재 BIOS가 오래됐다면 먼저 올리세요.")
    return out


def models(hardware: Optional[dict], symptoms: Optional[dict]) -> tuple:
    """CPU·보드 모델: 하드웨어 수집 결과 → HWiNFO 기록 → 직접 입력 순서로 찾는다."""
    s = (hardware or {}).get("summary") if isinstance(hardware, dict) else None
    s = s if isinstance(s, dict) else {}
    sy = symptoms if isinstance(symptoms, dict) else {}
    hw_logs = [h for h in (sy.get("hwinfo") or []) if isinstance(h, dict)] if isinstance(sy.get("hwinfo"), list) else []
    def pick(*vals):
        return next((v for v in vals if isinstance(v, str) and v.strip()), None)
    cpu = pick(s.get("cpu"), *(h.get("cpuModel") for h in hw_logs), sy.get("cpuModel"))
    board = pick(s.get("board"), *(h.get("boardModel") for h in hw_logs), sy.get("boardModel"))
    return (_clean(cpu) or None, _clean(board) or None)
