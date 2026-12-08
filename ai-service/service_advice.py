"""종합 판단 끝에 'A/S(수리·교환)를 맡길 부품'을 한 줄로 안내한다.

이벤트 로그·덤프·HWiNFO 기록·부품 교체/검사 결과를 모두 반영한 최종 순위와 확신도를 보고,
- 맡길 부품을 특정할 수 있으면: 부품 이름, 이유, 접수할 때 전할 내용(증상·해 본 교체·검사)을 만든다.
- 특정하기 어려우면: A/S보다 먼저 해 볼 교체·검사(체크리스트)를 안내한다. 근거 없이 부품을 단정하지 않는다.
"""
from typing import Optional

import part_swaps
import shutdown_tracker

# 가설 → (A/S 대상 이름, 접수 팁). power_ext·driver_generic·thermal은 부품 A/S 대상이 아니다.
TARGETS = {
    "power": ("파워(전원공급장치)", "파워 라벨의 모델명·제조번호를 확인하고 구매처나 제조사 A/S에 접수하세요."),
    "gpu_hw": ("그래픽카드", "그래픽카드 제조사(유통사) A/S에 접수하세요. 보증 스티커·제조번호를 확인하세요."),
    "gpu_link": ("그래픽카드(또는 메인보드 PCIe 슬롯)", "다른 슬롯·다른 PC에서도 같은지 확인하면 카드와 보드 중 어디로 보낼지 정할 수 있습니다."),
    "memory": ("메모리(RAM)", "오류가 난 모듈을 가려서 그 모듈만 메모리 제조사(유통사) A/S에 보내세요."),
    "storage": ("SSD/HDD", "A/S를 보내면 데이터가 지워질 수 있으니 먼저 백업하세요."),
    "pcie_device": ("오류가 난 PCIe 장치(SSD·확장 카드)", "장치를 다른 슬롯에 옮겨도 같은지 확인한 뒤 접수하세요."),
}
NOT_PART = {
    "power_ext": "부품 고장보다 콘센트·멀티탭·전원 케이블·케이스 전원 버튼 배선 쪽이 유력합니다. A/S를 맡기기 전에 전기 환경과 배선을 먼저 바꿔 보세요.",
    "thermal": "부품 고장보다 냉각(쿨러 장착·서멀·먼지) 문제가 유력합니다. 청소·쿨러 재장착 뒤에도 같으면 다시 분석하세요.",
    "driver_generic": "하드웨어 고장보다 드라이버·소프트웨어 문제가 유력해 A/S 대상 부품을 정하지 않았습니다.",
    "gpu_driver": "하드웨어 고장보다 그래픽 드라이버 문제가 유력해 A/S 대상 부품을 정하지 않았습니다.",
}


def _cpu_board_target(cvb: Optional[dict]) -> tuple:
    lean = (cvb or {}).get("lean")
    if lean == "board":
        return ("메인보드", "메인보드 제조사(유통사) A/S에 접수하세요. CPU도 함께 가져가 다른 보드에서 정상인지 확인해 달라고 하면 판정이 빨라집니다.")
    if lean == "cpu":
        return ("CPU", "CPU 제조사 보증(박스 제품은 유통사, 트레이·완성품은 구매처)으로 접수하세요. 메인보드 BIOS 최신 여부도 함께 알려 주세요.")
    return ("CPU·메인보드(둘 중 하나)", "CPU와 메인보드를 함께 가져가 교차 테스트를 할 수 있는 A/S 센터나 매장에 맡기세요. 둘 중 어느 쪽인지 자료만으로는 가리기 어렵습니다.")


def advise(ranked: list, confidence: str, swaps: list, cvb: Optional[dict], symptoms: Optional[dict], evtx: Optional[dict], hwinfo: Optional[dict], dumps: Optional[list] = None) -> dict:
    """{"ready": bool, "part", "text", "tips", "handoff": [...], "before": [...]}"""
    if not ranked:
        return {"ready": False, "text": "자료가 부족해 A/S를 맡길 부품을 정하지 못했습니다.", "before": []}
    top, top_score = ranked[0]
    total = sum(v for _, v in ranked) or 1.0
    share = top_score / total
    resolved = [s for s in swaps if s["result"] == "resolved" and s["part"] in part_swaps.PARTS]
    excluded = part_swaps.excluded(swaps)
    checklist = [c for c in part_swaps.suggest(swaps, ranked) if not c.get("result")][:4]

    if top in NOT_PART:
        return {"ready": False, "part": None, "text": NOT_PART[top], "before": [c["name"] + ": " + c["how"] for c in checklist]}

    if top == "cpu_hw":
        part, tip = _cpu_board_target(cvb)
    elif top in TARGETS:
        part, tip = TARGETS[top]
    elif top == "cpu_slot":
        part, tip = ("메인보드(또는 CPU)", "그래픽카드를 다른 PC에 꽂아 정상인지 확인하면 보드·CPU 쪽으로 좁혀집니다.")
    else:
        return {"ready": False, "part": None, "text": "A/S를 맡길 부품을 특정하지 못했습니다.", "before": [c["name"] + ": " + c["how"] for c in checklist]}

    # A/S를 권할 만큼 근거가 모였는지: 교체해서 사라짐, 또는 확신도 중간 이상, 또는 다른 부품을 교체·검사로 걸러 낸 뒤 남은 후보가 뚜렷할 때.
    strong = bool(resolved) or confidence in ("높음", "중간") or (len(excluded) >= 2 and share >= 0.4)
    if resolved:
        r = resolved[-1]
        part = part_swaps.PARTS[r["part"]][0]
        text = f"{part_swaps.josa(part, '을', '를')} 바꾼 뒤 증상이 사라졌으므로, 원래 쓰던 {part_swaps.josa(part, '을', '를')} A/S(교환·수리)에 맡기세요."
    elif strong:
        text = f"의심 부품: {part}. 이 부품을 A/S에 맡기는 것을 권합니다."
        if excluded:
            text = f"교체·검사로 확인한 부품({', '.join(excluded)})을 빼도 증상이 반복돼, 남은 후보 중 {part_swaps.josa(part, '이', '가')} 가장 의심됩니다. A/S를 맡기세요."
    else:
        return {"ready": False, "part": part,
                "text": f"현재 가장 의심되는 부품: {part}. 다만 A/S를 맡길 만큼 근거가 모이지 않았습니다. 아래 교체·검사를 먼저 해 보고 결과를 입력하면 다시 판단합니다.",
                "before": [c["name"] + ": " + c["how"] for c in checklist]}
    return {"ready": True, "part": part, "text": text, "tips": tip,
            "handoff": _handoff(swaps, symptoms, evtx, hwinfo, dumps or []), "before": []}


def _handoff(swaps: list, symptoms: Optional[dict], evtx: Optional[dict], hwinfo: Optional[dict], dumps: list) -> list:
    """A/S 접수 때 전할 내용(증상·발생 빈도·해 본 교체·검사)."""
    lines = []
    import crash_verdict   # 순환 import 방지
    sy = symptoms if isinstance(symptoms, dict) else {}
    types = [crash_verdict.SYMPTOM_LABELS[t] for t in (sy.get("types") or []) if isinstance(t, str) and t in crash_verdict.SYMPTOM_LABELS]
    if types:
        lines.append("증상: " + ", ".join(types))
    from collections import Counter
    codes = Counter(str(d.get("stopCode") or "").upper().replace("0X", "0x") for d in dumps if d.get("stopCode"))
    if codes:
        lines.append(f"블루스크린 덤프 {sum(codes.values())}개: " + ", ".join(f"{c} {n}개" for c, n in codes.most_common(4)))
    ss = (evtx or {}).get("shutdownSummary") or {}
    if ss.get("count"):
        kinds = shutdown_tracker.describe_kinds(ss.get("kinds"))
        detail = f"{kinds}, " if kinds and len([v for v in (ss.get("kinds") or {}).values() if v]) > 1 else ""
        lines.append(f"이벤트 로그상 예기치 않은 종료 {ss['count']}회({detail}기간 {ss.get('spanDays')}일)")
    if hwinfo and hwinfo.get("abrupt"):
        lines.append(f"HWiNFO 기록 중 꺼짐 {hwinfo['abrupt']}회" + (f"(그중 저부하·저온 상태 {hwinfo['idleCuts']}회)" if hwinfo.get("idleCuts") else ""))
    res = {"repeated": "바꿔도 반복", "resolved": "바꾼 뒤 사라짐", "ok": "정상", "error": "오류 발견"}
    for s in swaps:
        lines.append(f"{part_swaps._name(s['part'])}: {res[s['result']]}" + (f" ({s['date'].strftime('%m/%d')})" if s.get("date") else ""))
    return lines
