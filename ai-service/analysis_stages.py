"""분석 단계 계획: 지금 가진 자료로 어디까지 알 수 있고, 무엇을 더 올리면 결과가 좋아지는지.

덤프만 올린 사람에게도 먼저 결과를 보여 주고, 이벤트 로그·하드웨어 정보·직접 확인한 내용을 더하면
어떤 점이 더 확실해지는지 단계별로 안내한다. 추가 자료의 우선순위는 현재 1순위 후보의 범주에 맞춘다.
서버는 아무것도 저장하지 않으며 입력으로 받은 분석 결과에서만 계산한다.
"""
from typing import Optional

STEP_TITLES = {
    "dump": "블루스크린 덤프(.dmp)",
    "evtx": "이벤트 로그(.evtx)",
    "hardware": "하드웨어 정보(hardware.json)",
    "checks": "직접 확인한 내용",
}

# 추가 자료가 현재 후보의 어떤 점을 확인해 주는지. 키는 crash_insights.CATEGORIES의 범주(없으면 default).
WHY = {
    "evtx": {
        "gpu": "PCIe 링크 오류(WHEA-Logger 17)와 디스플레이 드라이버 복구 기록이 같은 시각에 있는지 보면, 그래픽 드라이버 문제와 하드웨어·링크 문제를 가르는 데 도움이 됩니다.",
        "memcpu": "WHEA 하드웨어 오류 기록과 메모리 관련 이벤트가 있는지 보면, 메모리·CPU 쪽 의심을 확인하거나 낮출 수 있습니다.",
        "storage": "디스크·NTFS 오류 이벤트가 같은 시기에 있는지 보면 저장장치 문제의 근거를 확인할 수 있습니다.",
        "power": "예기치 않은 종료(Kernel-Power 41) 기록의 횟수와 시각 패턴을 보면 전원 문제인지 가르는 데 도움이 됩니다.",
        "driver": "블루스크린 전후의 오류 기록이 있으면 드라이버 문제인지 하드웨어 문제인지 교차 확인할 수 있습니다.",
        "default": "블루스크린 전후에 어떤 오류가 기록됐는지 보면 원인 후보를 교차 확인할 수 있습니다.",
    },
    "hardware": {
        "gpu": "그래픽카드가 PCIe 링크를 낮은 폭으로 쓰고 있는지(링크 저하)를 확인할 수 있습니다.",
        "storage": "저장장치의 건강 상태(수명·온도·SMART 경고)를 확인할 수 있습니다.",
        "memcpu": "메모리 구성(모듈 조합·XMP 적용 추정)과 BIOS 날짜를 확인할 수 있습니다.",
        "power": "전원 관련 설정(절전·빠른 시작)과 저장장치 온도를 확인할 수 있습니다.",
        "driver": "BIOS 날짜와 장치 구성을 확인해 오래된 펌웨어·구성 문제가 있는지 볼 수 있습니다.",
        "default": "저장장치 상태·메모리 구성·그래픽 링크 같은 하드웨어 상태를 확인할 수 있습니다.",
    },
    "dump_more": {
        "default": "같은 증상 때 생긴 덤프를 3개 이상 올리면 같은 코드·같은 모듈이 반복되는지 확인할 수 있어 판단이 더 믿을 만해집니다.",
    },
    "dump_first": {
        "default": "블루스크린 덤프(.dmp)를 올리면 STOP 코드와 호출 스택까지 엮어 분석할 수 있습니다.",
    },
}
HOW = {
    "evtx": "수집 스크립트 결과 폴더의 System.evtx를 올리세요. 아래 '추가 자료 올리기'를 누르면 지금까지 분석한 자료는 그대로 두고 합쳐서 다시 분석합니다.",
    "hardware": "수집 스크립트 결과 폴더의 hardware.json을 올리세요. 아래 '추가 자료 올리기'를 누르면 지금까지 분석한 자료는 그대로 두고 합쳐서 다시 분석합니다.",
    "dump_more": "C:\\Windows\\Minidump 폴더의 .dmp 파일을 더 올리세요(최대 8개).",
    "dump_first": "C:\\Windows\\Minidump 폴더의 .dmp 파일을 올리세요.",
}
# 범주별 추가 자료 우선순위
ORDER = {
    "gpu": ("evtx", "hardware", "dump_more"),
    "memcpu": ("dump_more", "evtx", "hardware"),
    "storage": ("hardware", "evtx", "dump_more"),
    "power": ("evtx", "hardware", "dump_more"),
    "driver": ("dump_more", "evtx", "hardware"),
    "default": ("evtx", "hardware", "dump_more"),
}


def _why(kind: str, cat: str) -> str:
    table = WHY[kind]
    return table.get(cat) or table["default"]


def plan(dump_count: int, has_evtx: bool, has_hardware: bool, top_category: Optional[str], seeded: bool = False) -> dict:
    """덤프가 없는 경우가 흔하므로 덤프는 필수가 아니다. 덤프가 없으면 이벤트 로그·하드웨어 정보·직접 확인으로 진행하고,
    덤프는 '생기면 더하는 자료'로 맨 뒤에 안내한다."""
    cat = top_category if top_category in ORDER else "default"
    no_dump = dump_count == 0
    inputs = [
        {"key": "dump", "title": STEP_TITLES["dump"], "state": "done" if dump_count else "optional",
         "detail": f"{dump_count}개 분석함" if dump_count else "없음 — 없어도 진행할 수 있습니다"},
        {"key": "evtx", "title": STEP_TITLES["evtx"], "state": "done" if has_evtx else "missing",
         "detail": "분석함" if has_evtx else "올리지 않음"},
        {"key": "hardware", "title": STEP_TITLES["hardware"], "state": "done" if has_hardware else "missing",
         "detail": "분석함" if has_hardware else "올리지 않음"},
        {"key": "checks", "title": STEP_TITLES["checks"], "state": "client", "detail": "화면에서 직접 확인한 결과를 고르면 반영합니다"},
    ]
    nxt = []
    for kind in ORDER[cat]:
        if kind == "evtx" and has_evtx:
            continue
        if kind == "hardware" and has_hardware:
            continue
        if kind == "dump_more" and (dump_count >= 3 or no_dump):
            continue
        key = "dump_more" if kind == "dump_more" else kind
        nxt.append({"key": "dump" if kind == "dump_more" else kind,
                    "title": STEP_TITLES["dump" if kind == "dump_more" else kind] + (" 더 올리기" if kind == "dump_more" else " 추가"),
                    "why": _why(key, cat), "how": HOW[key]})
    if no_dump:
        nxt.append({"key": "dump", "title": STEP_TITLES["dump"] + " (생기면 추가)", "optional": True,
                    "why": "블루스크린이 나서 덤프가 생기면 올리세요. 블루스크린 없이 전원이 갑자기 꺼지는 증상은 덤프가 남지 않을 수 있어, 없어도 이상한 것이 아닙니다.",
                    "how": "덤프가 안 생기는 이유는 위쪽 'Minidump 폴더가 비어 있나요?' 안내를 확인하세요."})
    required = [n for n in nxt if not n.get("optional")]
    files_done = sum(1 for i in inputs[:3] if i["state"] == "done")
    if seeded:
        msg = ("분석할 자료가 아직 없어 증상 선택만으로 시작했습니다. 이 단계의 결과는 진단이 아니라 참고용입니다. "
               "이벤트 로그나 하드웨어 정보를 올리거나, 아래 항목을 직접 확인해 답하면 더 좁혀집니다.")
    elif no_dump:
        msg = (f"덤프 없이 {files_done}/3종 자료로 분석했습니다. 덤프가 없어도 이벤트 로그·하드웨어 정보·직접 확인으로 계속 좁혀 갈 수 있습니다.")
    elif required:
        msg = f"지금은 {files_done}/3종 자료로 분석했습니다. 아래 자료를 더하면 결과가 더 구체적으로 좁혀질 수 있습니다."
    else:
        msg = "올릴 수 있는 자료를 모두 반영했습니다. 아래 '직접 확인한 내용'을 고르면 결과를 더 좁힐 수 있습니다."
    return {"inputs": inputs, "next": nxt, "filesDone": files_done, "filesTotal": 3, "complete": not required,
            "noDump": no_dump, "seeded": seeded, "message": msg}
