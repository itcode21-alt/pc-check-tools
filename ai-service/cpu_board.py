"""'CPU·메인보드' 후보가 남았을 때 둘 중 어느 쪽이 더 의심스러운지 가린다.

CPU와 메인보드는 소켓·칩셋 세대가 맞아야 해서 다른 부품처럼 손쉽게 바꿔 보기 어렵다. 그래서 교차 테스트 전에
로그·덤프·부품 테스트 결과에서 어느 쪽으로 기우는지 보여 주고, 가장 싸고 빠른 확인 순서를 안내한다.

판단 근거(규칙 기반 추정, 실제 사례로 보정되지 않음):
- CPU 쪽: CPU 내부 오류를 뜻하는 머신 체크(캐시·내부 오류), CLOCK_WATCHDOG_TIMEOUT(0x101), 제조사가 인정한 결함 모델,
  CPU 진단 도구의 오류, 다른 보드에서도 같은 증상.
- 메인보드 쪽: 블루스크린·WHEA 없이 전원이 그냥 끊김(전원부·전원 회로 쪽 모양), 특정 메모리 슬롯에서만 오류,
  칩셋에 연결된 여러 장치(저장장치·PCIe) 오류, 다른 CPU에서도 같은 증상.
- 사전 확률: 현장에서는 CPU 자체 불량이 메인보드 불량보다 드문 편이라 같은 조건이면 메인보드를 먼저 의심한다.
"""
from typing import Optional

import part_swaps

LEAN_GAP = 1.0      # 두 점수 차이가 이보다 작으면 '가리기 어려움'

TESTS = [
    "BIOS를 최신으로 올리고 CMOS를 초기화(기본값)한 뒤 XMP·오버클럭을 끈 상태로 재현 여부를 봅니다(펌웨어·설정 문제 먼저 배제).",
    "CPU 소켓 핀 휨·이물질, 쿨러 고정 압력, 메인보드 전원부(VRM) 주변 부푼 콘덴서·그을림을 육안으로 확인합니다.",
    "케이스 밖(박스 위)에 최소 구성(CPU·메모리 1개·파워·그래픽)으로 꺼내 재현되는지 봅니다. 사라지면 케이스와의 쇼트·전원 버튼 배선 문제입니다.",
    "CPU 진단 도구(Intel Processor Diagnostic Tool, AMD는 OCCT CPU 테스트 등)로 CPU만 따로 검사합니다. 오류가 나오면 CPU 쪽으로 크게 기웁니다(통과해도 CPU 완전 배제는 아님).",
    "같은 소켓의 다른 메인보드에 CPU를 옮기거나, 다른 CPU를 이 보드에 꽂아 교차 테스트합니다. 사전 확률상 메인보드를 먼저 바꿔 보는 것이 보통 효율적입니다.",
]


def assess(dumps: list, evtx: Optional[dict], swaps: list, known: dict, hwinfo: Optional[dict], top_hyps: list, observed: Optional[dict] = None) -> Optional[dict]:
    """cpu_hw가 상위 후보일 때만 {lean, cpu, board, reasons{cpu,board}, tests}를 돌려준다."""
    if "cpu_hw" not in top_hyps:
        return None
    cpu, board = 0.0, 0.5
    rc, rb = [], ["사전 확률: 현장에서는 CPU 자체 불량이 메인보드 불량보다 드문 편입니다."]

    codes = []
    for d in dumps:
        try:
            codes.append(int(str(d.get("stopCode")), 16))
        except (TypeError, ValueError):
            pass
    cache = [d for d in dumps if (d.get("mca") or {}).get("errorType") == "Cache"]
    if cache:
        cpu += 2.0
        rc.append(f"덤프 {len(cache)}개에서 CPU 캐시 머신 체크 오류가 기록됨(CPU 내부 오류 모양)")
    elif codes.count(0x124):
        cpu += 0.8
        board += 0.4
        rc.append(f"치명적 하드웨어 오류(0x124) 덤프 {codes.count(0x124)}개 — CPU가 보고했지만 원인은 CPU·보드 어느 쪽일 수도 있음")
    if codes.count(0x101):
        cpu += 1.2
        rc.append(f"CLOCK_WATCHDOG_TIMEOUT(0x101) 덤프 {codes.count(0x101)}개 — CPU 코어가 응답하지 않는 모양")

    cats = (evtx or {}).get("categoryCounts") or {}
    ss = (evtx or {}).get("shutdownSummary") or {}
    cuts = (ss.get("kinds") or {}).get("power-cut", 0)
    whea_list = (evtx or {}).get("wheaDevices") or []
    whea_cpu = cats.get("cpu_hw", 0) + sum(1 for w in whea_list if w.get("eventId") in (18, 20) or w.get("uncorrectable"))
    if cuts >= 2 and not whea_cpu and not [c for c in codes if c in (0x124, 0x101, 0x9C)]:
        board += 1.2
        rb.append(f"블루스크린·WHEA 기록 없이 전원이 그냥 끊긴 종료 {cuts}회 — CPU 오류는 보통 블루스크린·WHEA를 남기므로 전원 회로(보드 전원부·전원 버튼) 쪽 모양")
    if hwinfo and hwinfo.get("idleCuts"):
        board += 0.6
        rb.append(f"HWiNFO 기록이 낮은 부하·낮은 온도에서 끊김 {hwinfo['idleCuts']}회 — 과열·고부하가 아닌 상태에서 꺼짐")
    if cats.get("storage", 0) >= 3 and any(w.get("role") and "그래픽" not in str(w.get("role")) for w in whea_list):
        board += 0.6
        rb.append("저장장치와 PCIe 장치 오류가 함께 기록됨 — 여러 장치가 공유하는 보드 쪽 모양")

    if (observed or {}).get("touch"):
        board += 0.8
        rb.append("본체·케이블을 건드릴 때 꺼짐 — 보드 접촉·단락 쪽 모양")
    issues = (known or {}).get("issues") or []
    for it in issues:
        if it.get("signal") == "cpu":
            cpu += 2.0
            rc.append(f"제조사가 인정한 결함 모델: {it['title']}")
        elif it.get("signal") == "both":
            cpu += 1.0
            board += 0.5
            rc.append(f"알려진 문제가 있는 모델: {it['title']}(CPU·소켓 모두 손상될 수 있음)")

    by = {s["part"]: s for s in swaps}
    skip = part_swaps.superseded(swaps, evtx, dumps)      # 앞선 교체 뒤에 이미 멎었다면 뒤의 교체는 원인 근거로 세지 않는다
    t = by.get("cputest")
    if t:
        if t["result"] == "error":
            cpu += 3.0
            rc.append("CPU 진단 도구에서 오류가 나옴")
        else:
            board += 0.8
            rb.append("CPU 진단 도구 통과(CPU 완전 배제는 아님)")
    for part, if_rep, if_res in (("cpu", "board", "cpu"), ("board", "cpu", "board")):
        s = by.get(part)
        if not s or part in skip:
            continue
        name = "CPU" if part == "cpu" else "메인보드"
        if s["result"] == "repeated":
            if if_rep == "board":
                board += 4.0
                rb.append(f"{name}를 바꿨는데도 반복됨")
            else:
                cpu += 4.0
                rc.append(f"{name}를 바꿨는데도 반복됨")
        else:
            if if_res == "cpu":
                cpu += 4.0
                rc.append(f"{name}를 바꾼 뒤 사라짐")
            else:
                board += 4.0
                rb.append(f"{name}를 바꾼 뒤 사라짐")

    gap = cpu - board
    lean = "cpu" if gap >= LEAN_GAP else ("board" if gap <= -LEAN_GAP else "unknown")
    decisive = any(p in by for p in ("cpu", "board"))
    if lean == "board":
        text = "로그·테스트 결과로는 CPU보다 메인보드 쪽이 더 의심스럽습니다."
    elif lean == "cpu":
        text = "로그·테스트 결과로는 메인보드보다 CPU 쪽이 더 의심스럽습니다."
    else:
        text = "지금 자료로는 CPU와 메인보드 중 어느 쪽인지 가리기 어렵습니다."
    if not decisive:
        text += " 교차 테스트 전의 추정이므로 아래 순서로 확인하세요."
    return {"lean": lean, "text": text, "cpu": round(cpu, 1), "board": round(board, 1),
            "reasons": {"cpu": rc[:5], "board": rb[:5]}, "tests": TESTS, "decisive": decisive}
