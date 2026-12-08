"""'PC가 저절로 꺼짐'이 로그에서 확인됐을 때 묻는 추가 문진과, 답에 따른 판단 반영.

이벤트 로그는 Windows가 켜져 있는 동안만 기록한다. 그래서 'Windows가 뜨기 전(BIOS 화면·부팅 중)에도 꺼지는지',
'Windows 밖(MemTest86·USB 부팅)에서 오래 켜 둬도 꺼지는지'는 로그로 알 수 없고, 하드웨어와 Windows·드라이버를
가르는 가장 강한 단서다. 이 모듈은 질문 정의(화면이 그대로 그린다)와 답의 반영 규칙을 함께 둔다.

입력: symptoms["powerOff"] = {"preWindows": "yes", "restart": "delay", ...}
가중치는 규칙 기반 추정이며 실제 사례로 보정되지 않았다. 사람이 직접 확인한 관찰이라 증상 문진보다 무겁게 둔다.
"""
from typing import Optional

import shutdown_tracker

QUESTIONS = [
    {"id": "preWindows", "q": "Windows 로고가 뜨기 전(제조사 로고·BIOS 화면·부팅 중)에도 꺼진 적이 있나요?",
     "options": [["yes", "있음 — 부팅 전에도 꺼짐"], ["no", "없음 — Windows를 쓰는 중에만 꺼짐"], ["unknown", "모름"]]},
    {"id": "biosIdle", "q": "BIOS 설정 화면을 띄워 30분 이상 켜 두면 어떻게 되나요?",
     "options": [["off", "BIOS 화면에서도 꺼짐"], ["ok", "30분 넘게 꺼지지 않음"], ["unknown", "안 해 봄"]]},
    {"id": "outsideOs", "q": "MemTest86·USB 부팅처럼 Windows 밖에서 몇 시간 돌릴 때도 꺼졌나요?",
     "options": [["off", "Windows 밖에서도 꺼짐"], ["ok", "몇 시간 돌려도 안 꺼짐"], ["unknown", "안 해 봄"]]},
    {"id": "safeMode", "q": "안전 모드로 켜 두면 어떻게 되나요?",
     "options": [["off", "안전 모드에서도 꺼짐"], ["ok", "안전 모드에서는 안 꺼짐"], ["unknown", "안 해 봄"]]},
    {"id": "timing", "q": "주로 언제 꺼지나요?",
     "options": [["seconds", "켜자마자 몇 초~1분 안"], ["idle", "가만히 두거나 가벼운 작업 중"], ["load", "게임·고부하 작업 중"], ["random", "때를 가리지 않음"], ["unknown", "모름"]]},
    {"id": "restart", "q": "꺼진 뒤 다시 켤 때는 어떤가요?",
     "options": [["immediate", "전원 버튼으로 바로 켜짐"], ["delay", "한참 기다리거나 전원 코드를 뺐다 꽂아야 켜짐"], ["auto", "저절로 다시 켜짐"], ["unknown", "모름"]]},
    {"id": "touch", "q": "본체를 건드리거나 케이블을 움직일 때 꺼진 적이 있나요?",
     "options": [["yes", "있음"], ["no", "없음"], ["unknown", "모름"]]},
    {"id": "appliance", "q": "에어컨·전열기·전자레인지 등 다른 전기제품을 켤 때 함께 꺼진 적이 있나요?",
     "options": [["yes", "있음"], ["no", "없음"], ["unknown", "모름"]]},
    {"id": "burn", "q": "타는 냄새, '딱' 하는 소리, 연기가 난 적이 있나요?",
     "options": [["yes", "있음"], ["no", "없음"]]},
]
_VALID = {q["id"]: {o[0] for o in q["options"]} for q in QUESTIONS}
_SOFT = ("driver_generic", "gpu_driver")
_HARD = ("power", "power_ext", "cpu_hw", "thermal")


def normalize(raw) -> dict:
    if not isinstance(raw, dict):
        return {}
    return {k: v for k, v in raw.items() if k in _VALID and v in _VALID[k] and v != "unknown"}


def _scale(sc, hyps, f, reason):
    for h in hyps:
        if sc.score.get(h, 0) > 0:
            sc.score[h] *= f
            sc.reasons[h].insert(0, "반대 근거: " + reason)


def apply(sc, ans: dict, evidence: list, steps_extra: list) -> dict:
    """점수를 조정하고 근거를 더한다. cpu_board에 넘길 신호 {"touch": bool}를 돌려준다."""
    if not ans:
        return {}
    a = ans.get
    outside = [k for k in ("preWindows", "biosIdle", "outsideOs") if a(k) in ("yes", "off")]
    windows_only = a("preWindows") == "no" and a("biosIdle") != "off" and a("outsideOs") != "off"
    if outside:
        _scale(sc, _SOFT, 0.2, "Windows가 뜨기 전·Windows 밖에서도 꺼짐")
        for h in ("power", "power_ext", "cpu_hw"):
            sc.add(h, 1.2, "check", "Windows가 뜨기 전·Windows 밖에서도 꺼짐(드라이버·Windows와 무관한 하드웨어 쪽)")
        evidence.append("추가 문진: Windows가 뜨기 전(또는 Windows 밖)에도 꺼집니다 → 드라이버·Windows 문제는 거의 배제되고, 전원·메인보드·CPU 같은 하드웨어 쪽입니다.")
    elif windows_only and (a("biosIdle") == "ok" or a("outsideOs") == "ok"):
        sc.add("driver_generic", 1.5, "check", "BIOS·Windows 밖에서는 오래 켜 둬도 꺼지지 않음")
        sc.add("gpu_driver", 0.6, "check", None)
        _scale(sc, ("power_ext",), 0.6, "Windows 밖에서는 오래 켜 둬도 꺼지지 않음")
        evidence.append("추가 문진: BIOS나 Windows 밖에서는 오래 켜 둬도 꺼지지 않고 Windows에서만 꺼집니다 → 드라이버·전원 관리 설정·Windows에서 걸리는 부하(그래픽 등) 쪽을 먼저 봅니다. "
                        "Windows 밖은 부하가 낮을 수 있어 하드웨어가 완전히 배제되지는 않습니다.")
        steps_extra.append("전원 옵션을 '고성능'으로 바꾸고 빠른 시작을 끈 뒤, 칩셋·그래픽 드라이버를 제조사 최신으로 다시 설치해 재현 여부를 봅니다.")
    elif a("preWindows") == "no":
        evidence.append("추가 문진: Windows를 쓰는 중에만 꺼집니다. BIOS 화면을 30분 이상 켜 두거나 MemTest86을 몇 시간 돌려 보면 하드웨어와 Windows 쪽을 더 확실히 가를 수 있습니다.")
    if a("safeMode") == "ok" and not outside:
        sc.add("driver_generic", 1.5, "check", "안전 모드에서는 꺼지지 않음")
        evidence.append("추가 문진: 안전 모드에서는 꺼지지 않습니다 → 일반 모드에서만 올라오는 드라이버·프로그램이 원인일 가능성이 커집니다.")
    elif a("safeMode") == "off":
        _scale(sc, ("driver_generic",), 0.5, "안전 모드에서도 꺼짐")
        evidence.append("추가 문진: 안전 모드에서도 꺼집니다 → 추가 드라이버·프로그램 문제 가능성은 낮아집니다.")

    t = a("timing")
    if t == "seconds":
        sc.add("thermal", 1.0, "check", "켜자마자 수 초~1분 안에 꺼짐(CPU 쿨러 장착 불량에서 흔함)")
        sc.add("cpu_hw", 0.8, "check", "켜자마자 꺼짐(보드·CPU 단락·전원부 보호)")
        sc.add("power", 0.6, "check", None)
        evidence.append("추가 문진: 켜자마자 짧은 시간 안에 꺼집니다 → CPU 쿨러가 제대로 붙어 있는지(보호 필름·고정), 메인보드 단락(케이스 지지대·나사), 전원부 보호 동작을 먼저 봅니다.")
        steps_extra.append("CPU 쿨러가 고정됐는지·서멀이 발라져 있는지(보호 필름 제거)를 확인하고, BIOS 화면에서 CPU 온도가 몇 초 만에 치솟는지 봅니다.")
    elif t == "load":
        for h, w in (("power", 0.8), ("thermal", 0.8), ("gpu_hw", 0.4)):
            sc.add(h, w, "check", "게임·고부하 작업 중에 꺼짐" if w >= 0.8 else None)
        evidence.append("추가 문진: 고부하 작업 중에 꺼집니다 → 파워 용량·보조전원 연결·온도를 먼저 봅니다.")
    elif t == "idle":
        sc.add("cpu_hw", 0.5, "check", "가만히 두거나 가벼운 작업 중에 꺼짐(전원 상태 전환·보드 전원부)")
        sc.add("power_ext", 0.3, "check", None)
        _scale(sc, ("thermal",), 0.6, "부하가 낮을 때 꺼짐")
        evidence.append("추가 문진: 부하가 낮을 때 꺼집니다 → 과열·용량 부족보다 전원 상태 전환(절전·C-State)이나 메인보드 전원부·외부 전원 쪽 모양입니다.")
        steps_extra.append("BIOS에서 C-State·ErP(절전 관련) 설정을 잠시 끄고, Windows 전원 옵션을 '고성능'으로 바꿔 재현 여부를 봅니다(확인 뒤 원래대로).")

    r = a("restart")
    if r == "delay":
        sc.add("power", 1.0, "check", "꺼진 뒤 한참 기다리거나 코드를 뺐다 꽂아야 켜짐(파워 보호 회로가 걸린 모양)")
        sc.add("power_ext", 0.3, "check", None)
        sc.add("cpu_hw", 0.3, "check", None)
        evidence.append("추가 문진: 꺼진 뒤 바로 안 켜지고 기다리거나 코드를 뺐다 꽂아야 켜집니다 → 파워(또는 보드)의 과전류·과열 보호 회로가 걸리는 모양입니다.")
    elif r == "auto":
        sc.add("cpu_hw", 0.5, "check", "꺼진 뒤 저절로 다시 켜짐(전원 차단보다 리셋에 가까움)")
        sc.add("memory", 0.3, "check", None)
        evidence.append("추가 문진: 꺼진 뒤 저절로 다시 켜집니다 → 전원이 완전히 끊긴 것보다 보드가 리셋한 쪽에 가깝습니다. BIOS의 '전원 복구 시 켜기(Restore on AC Power Loss)' 설정이 켜져 있으면 전원 차단 뒤에도 저절로 켜질 수 있으니 함께 확인하세요.")

    touch = a("touch") == "yes"
    if touch:
        sc.add("power_ext", 2.0, "check", "본체·케이블을 건드릴 때 꺼짐(접촉 불량)")
        sc.add("cpu_hw", 0.5, "check", "건드릴 때 꺼짐(보드 단락·접촉)")
        evidence.append("추가 문진: 본체나 케이블을 건드릴 때 꺼집니다 → 전원 케이블·파워 커넥터(24핀·CPU 8핀) 접촉, 케이스 전원 버튼 배선, 보드 단락을 먼저 봅니다.")
        steps_extra.append("전원을 끄고 24핀·CPU 보조전원(8핀)·전원 케이블을 끝까지 다시 꽂고, 케이스 전원 버튼 배선과 보드 고정 나사·지지대 위치를 확인합니다.")
    if a("appliance") == "yes":
        sc.add("power_ext", 3.0, "check", "다른 전기제품을 켤 때 함께 꺼짐(같은 회로의 전압 강하)")
        evidence.append("추가 문진: 다른 전기제품을 켤 때 함께 꺼집니다 → 같은 콘센트·회로의 전압이 순간적으로 떨어지는 모양입니다. 다른 회로의 콘센트나 UPS로 옮겨 보세요.")
    if a("burn") == "yes":
        sc.add("power", 1.0, "check", "타는 냄새·딱 소리·연기")
        sc.add("cpu_hw", 1.0, "check", None)
        evidence.insert(0, "⚠ 추가 문진: 타는 냄새·'딱' 소리·연기가 있었습니다. 화재·추가 손상 위험이 있으니 PC 사용을 멈추고 전원 코드를 뽑은 뒤 점검(파워·메인보드 그을림·부푼 콘덴서)을 받으세요.")
    return {"touch": touch, "outside": bool(outside), "burn": a("burn") == "yes"}


def followup(evtx: Optional[dict], symptoms: Optional[dict], ans: dict) -> Optional[dict]:
    """로그에서 저절로 꺼진 종료가 확인되면(또는 '전원이 꺼짐' 증상을 고르면) 추가 문진을 띄운다."""
    ss = (evtx or {}).get("shutdownSummary") if isinstance(evtx, dict) else None
    kinds = (ss or {}).get("kinds") or {}
    cuts = sum(v for k, v in kinds.items() if k in ("power-cut", "unknown") and isinstance(v, (int, float)))
    sym = symptoms.get("types") if isinstance(symptoms, dict) else None
    picked = isinstance(sym, list) and any(t in ("power-off", "reboot") for t in sym)
    if not cuts and not picked and not ans:
        return None
    total = (ss or {}).get("count") or 0
    rest = shutdown_tracker.describe_kinds({k: v for k, v in kinds.items() if k not in ("power-cut", "unknown")})
    # 전체 예기치 않은 종료 중 블루스크린·전원 버튼 종료는 '저절로 꺼짐'이 아니어서 뺀다. 숫자가 달라 보이지 않게 나머지를 밝힌다.
    of_total = f"(예기치 않은 종료 {total}회 중 {rest}는 제외)" if cuts and rest and total > cuts else ""
    reason = (f"이벤트 로그에서 블루스크린 없이 꺼진 종료가 {cuts}회{of_total} 확인됐습니다." if cuts else "전원이 꺼지는 증상을 고르셨습니다.")
    return {"reason": reason + " 로그는 Windows가 켜져 있을 때만 기록되므로, 아래 질문에 답하면 하드웨어와 Windows 쪽을 더 정확히 가릴 수 있습니다.",
            "questions": QUESTIONS, "answers": ans}


# ── BIOS 업데이트 안전 장치 ─────────────────────────────────────────────
# 저절로 꺼지는 PC에서 BIOS를 업데이트하다 전원이 끊기면 메인보드가 부팅되지 않을 수 있다(펌웨어 손상).
# 꺼짐 근거가 하나라도 있으면 'BIOS를 최신으로 올리라'는 안내를 빼거나 바꾸고, 경고를 맨 앞에 둔다.
BIOS_WARNING = ("BIOS 업데이트 주의: 이 PC는 저절로 꺼지는 증상이 있습니다. BIOS 업데이트 도중 전원이 꺼지면 메인보드가 부팅되지 않을 수 있으니 "
                "지금은 직접 업데이트하지 마세요. 설정 문제는 CMOS 초기화(기본값)로 먼저 확인하고, 업데이트는 꺼짐 원인을 해결한 뒤에 하거나 A/S 센터에 맡기세요.")
BIOS_WARNING_PRE = ("BIOS 업데이트 금지: Windows가 뜨기 전에도 꺼지는 PC입니다. BIOS 업데이트 중 꺼질 가능성이 높아 메인보드가 부팅되지 않을 수 있습니다. "
                    "직접 업데이트하지 말고, 설정 문제는 CMOS 초기화(기본값)로만 확인하세요. 업데이트가 꼭 필요하면 A/S 센터에 맡기세요.")
_BIOS_REPLACE = [
    # (찾을 문구, 바꿀 문구 — None이면 그 항목을 뺀다)
    ("메인보드 BIOS를 최신 버전으로 올립니다(CPU 마이크로코드·PCIe 호환성 패치 포함).", None),
    ("BIOS·칩셋 드라이버를 최신으로 올립니다.", "칩셋 드라이버를 최신으로 올립니다(BIOS 업데이트는 꺼짐 원인을 해결한 뒤에)."),
    ("CPU 온도와 쿨러 장착 상태를 점검하고 BIOS를 최신으로 올립니다.", "CPU 온도와 쿨러 장착 상태를 점검합니다(BIOS 업데이트는 꺼짐 원인을 해결한 뒤에)."),
    ("BIOS를 최신으로 올리고 CMOS를 초기화(기본값)한 뒤 XMP·오버클럭을 끈 상태로 재현 여부를 봅니다(펌웨어·설정 문제 먼저 배제).",
     "CMOS를 초기화(BIOS 기본값)하고 XMP·오버클럭을 끈 상태로 재현 여부를 봅니다(설정 문제 먼저 배제). 저절로 꺼지는 PC라 BIOS 업데이트는 하지 마세요."),
    ("현재 BIOS가 오래됐다면 먼저 올리세요.", "저절로 꺼지는 증상이 있는 동안에는 업데이트하지 말고, 원인을 해결한 뒤에 올리거나 A/S 센터에 맡기세요."),
]
_FIX_NOTE = " ⚠ 단, 이 PC는 저절로 꺼지는 증상이 있어 직접 BIOS를 업데이트하면 도중에 꺼져 메인보드가 망가질 수 있습니다. A/S 센터에 맡기세요."


def bios_risk(evtx: Optional[dict], symptoms: Optional[dict], ans: dict) -> Optional[str]:
    """꺼짐 근거가 있으면 경고 문구, 없으면 None."""
    if ans.get("preWindows") == "yes" or ans.get("biosIdle") == "off":
        return BIOS_WARNING_PRE
    kinds = (((evtx or {}).get("shutdownSummary") if isinstance(evtx, dict) else None) or {}).get("kinds") or {}
    types = symptoms.get("types") if isinstance(symptoms, dict) else None
    if kinds.get("power-cut") or ans.get("outsideOs") == "off" or (isinstance(types, list) and any(t in ("power-off", "reboot") for t in types)):
        return BIOS_WARNING
    return None


def _guard_text(t: str):
    for old, new in _BIOS_REPLACE:
        if old in t:
            return None if new is None else t.replace(old, new)
    return t


def guard_bios(v: dict, warning: str) -> None:
    """종합 판단 dict(설명 계층을 붙이기 전)의 BIOS 업데이트 안내를 안전하게 바꾼다."""
    v["biosWarning"] = warning
    for key in ("steps", "evidence", "nextEvidence"):
        out = []
        for t in v.get(key) or []:
            g = _guard_text(t) if isinstance(t, str) else t
            if isinstance(t, str) and t.startswith("BIOS가 ") and "년 전 버전" in t:
                g = t.split(". ")[0] + ". 다만 저절로 꺼지는 증상이 있는 동안에는 업데이트하지 마세요(도중에 꺼지면 메인보드가 망가질 수 있음). 원인을 해결한 뒤에 올리거나 A/S 센터에 맡기세요."
            if g is not None:
                out.append(g)
        v[key] = out
    cvb = v.get("cpuVsBoard")
    if isinstance(cvb, dict):
        cvb["tests"] = [g for g in (_guard_text(t) for t in cvb.get("tests") or []) if g is not None]
    k = v.get("knownIssues")
    if isinstance(k, dict):
        k["issues"] = [{**it, "fix": (it.get("fix") or "") + _FIX_NOTE} for it in k.get("issues") or []]
        k["notes"] = [g for g in (_guard_text(t) for t in k.get("notes") or []) if g is not None]
