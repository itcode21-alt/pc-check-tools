"""기사가 이미 해 본 부품 교체·검사 결과를 종합 판단에 반영한다.

현장에서는 로그를 올리기 전에 파워·그래픽카드·메모리 등을 바꿔 보거나 MemTest86으로 검사해 본 경우가 많다.
"파워를 바꿨는데도 똑같이 꺼진다"는 로그 어느 것보다 강한 배제 근거이고, "바꾸니 멈췄다"는 강한 지목 근거다.
이 모듈은 그 결과를 가설 점수에 곱하기(배제)·더하기(지목)로 반영하고, 교체 날짜가 있으면 로그·덤프의 시각과 대조한다.

입력(symptoms["swaps"]): [{"part": "psu", "result": "repeated" | "resolved" | "ok" | "error", "date": "2026-12-07T22:00"}]
  - 교체(psu·gpu·memory·storage·outlet·panel·cooling·os·board·cpu): repeated(교체 뒤에도 반복) / resolved(교체 뒤 사라짐)
  - 검사(memtest·cputest·disktest·gputest·temptest·systest): ok(오류 없음) / error(오류 발견)
    부품을 바꾸지 않고 소프트웨어로 먼저 해 볼 수 있는 검사다(파워는 소프트웨어로 확인할 방법이 없어 교체로만 묻는다).
CPU·메인보드를 뺀 부품(파워·그래픽카드·메모리·저장장치 등)은 규격만 맞으면 다른 PC 부품으로 바꿔 볼 수 있어 현장에서 먼저 교체해 본다.
CPU·메인보드는 둘 중 어느 쪽인지 cpu_board 모듈이 따로 가린다.
  - date는 선택. 시간대가 없으면 한국 시간으로 본다.
교체한 부품 자체가 불량일 수도 있고(드묾), 관찰 기간이 짧으면 재발이 아직 안 나타났을 수 있어 완전히 0으로 만들지 않는다.
"""
import math
import re
from datetime import datetime, timedelta, timezone
from typing import Optional

_KST = timezone(timedelta(hours=9))

# part: (화면 이름, 반복될 때 곱할 배수 {가설: 배수}, 사라졌을 때 지목할 가설)
PARTS = {
    "psu": ("파워(전원공급장치)", {"power": 0.15}, "power"),
    "gpu": ("그래픽카드", {"gpu_hw": 0.15, "gpu_link": 0.6, "gpu_driver": 0.8}, "gpu_hw"),
    "memory": ("메모리(RAM)", {"memory": 0.15}, "memory"),
    "storage": ("SSD/HDD", {"storage": 0.15, "pcie_device": 0.6}, "storage"),
    "cpu": ("CPU", {"cpu_hw": 0.5, "cpu_slot": 0.6}, "cpu_hw"),
    "board": ("메인보드", {"cpu_hw": 0.5, "cpu_slot": 0.3, "gpu_link": 0.6, "pcie_device": 0.7}, "cpu_hw"),
    "os": ("Windows 재설치·초기화", {"driver_generic": 0.3, "gpu_driver": 0.4}, "driver_generic"),
    "outlet": ("콘센트·멀티탭·전원 케이블", {"power_ext": 0.4}, "power_ext"),
    "panel": ("케이스 전원 버튼 배선 분리·케이스 밖 최소 구성", {"power_ext": 0.4}, "power_ext"),
    "cooling": ("쿨러 교체·서멀 재도포·청소", {"thermal": 0.3}, "thermal"),
}
# test: (화면 이름, 관련 가설, 오류 없음일 때 곱할 배수). CPU 진단은 CPU·보드를 가르는 데만 쓰고 점수는 cpu_board가 본다.
TESTS = {
    "memtest": ("메모리 검사(MemTest86 등)", "memory", 0.45),   # 검사 통과는 교체만큼 강한 배제가 아니다(간헐 오류·패스 부족)
    "cputest": ("CPU 진단 도구(Intel Processor Diagnostic Tool·OCCT 등)", "cpu_hw", 1.0),
    "disktest": ("저장장치 상태 검사(CrystalDiskInfo·제조사 도구)", "storage", 0.6),
    "gputest": ("그래픽카드 부하 테스트(OCCT·3DMark 등)", "gpu_hw", 0.6),      # 간헐 불량은 부하 테스트를 통과하기도 한다
    "temptest": ("부하 중 온도 확인(HWiNFO 기록)", "thermal", 0.4),
    "systest": ("Windows 시스템 파일 검사(sfc·DISM)", "driver_generic", 0.7),
}
# 검사에서 오류가 났을 때 덧붙일 주의(다른 원인과 헷갈리기 쉬운 경우)
TEST_ERROR_NOTE = {
    "gputest": " 단, 테스트 중 PC가 통째로 꺼졌다면 그래픽카드보다 파워 용량 부족·불량일 수 있으니 파워도 함께 확인하세요.",
    "temptest": " 쿨러 재장착·서멀 재도포·먼지 청소를 먼저 하세요.",
    "systest": " 손상이 복구됐다면 며칠 지켜보고, 반복되면 Windows 재설치를 고려하세요.",
}
RESOLVED_BOOST = 4.0
ERROR_BOOST = 4.0
CPU_BOARD_SHARE = 0.3      # 같은 경우 CPU·메인보드(보드 전원부) 쪽으로 넘기는 몫
POWER_EXT_SHARE = 0.35     # 파워를 바꿔도 반복될 때, 원래 '전원' 점수 중 파워 바깥쪽(콘센트·멀티탭·케이블·전원 버튼)으로 넘기는 몫


def josa(word: str, with_final: str, without_final: str) -> str:
    """앞말의 받침에 맞는 조사를 붙인다(을/를, 이/가, 으로/로 등). 끝의 괄호 설명은 건너뛰고 본다."""
    w = word.rstrip()
    while w.endswith(")") and "(" in w:
        w = w[:w.rindex("(")].rstrip()
    ch = w[-1:] if w else ""
    if "가" <= ch <= "힣":
        final = (ord(ch) - 0xAC00) % 28
        has = final != 0 and not (with_final == "으로" and final == 8)   # ㄹ받침 + 로
    else:
        has = ch.upper() in "LMNR013678"
    return word + (with_final if has else without_final)


def _parse_date(v) -> Optional[datetime]:
    if not isinstance(v, str) or not v.strip():
        return None
    s = v.strip().replace("Z", "+00:00")
    try:
        t = datetime.fromisoformat(s)
    except ValueError:
        try:
            t = datetime.strptime(s[:10], "%Y-%m-%d")
        except ValueError:
            return None
    return t if t.tzinfo else t.replace(tzinfo=_KST)


def _dt(v) -> Optional[datetime]:
    if not isinstance(v, str):
        return None
    try:
        t = datetime.fromisoformat(v.replace("Z", "+00:00"))
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=timezone.utc)


def normalize(raw) -> list:
    """입력을 검사해 알려진 항목만 남긴다(최대 20개, 같은 부품은 마지막 것)."""
    out = {}
    for s in (raw or [])[:20] if isinstance(raw, list) else []:
        if not isinstance(s, dict):
            continue
        part, result = s.get("part"), s.get("result")
        if part in PARTS and result in ("repeated", "resolved"):
            out[part] = {"part": part, "result": result, "date": _parse_date(s.get("date"))}
        elif part in TESTS and result in ("ok", "error"):
            out[part] = {"part": part, "result": result, "date": _parse_date(s.get("date"))}
    return list(out.values())


def _crash_times(evtx: Optional[dict], dumps: list) -> list:
    """교체 전후를 가를 수 있는 크래시 시각. 이벤트 로그의 종료는 '추정 시각'(실제보다 이를 수 있음)을 쓴다."""
    ts = []
    for s in (evtx or {}).get("shutdowns") or []:
        if s.get("kind") in ("power-cut", "bsod", "unknown"):
            t = _dt(s.get("time"))
            if t:
                ts.append(t)
    for d in dumps:
        t = _dt(d.get("crashTime"))
        if t:
            ts.append(t)
    return sorted(ts)


def _fmt(t: datetime) -> str:
    return t.astimezone(_KST).strftime("%m/%d %H:%M")


MIN_STABLE_BEFORE_NEXT_SWAP = timedelta(hours=24)


def superseded(swaps: list, evtx: Optional[dict], dumps: list) -> dict:
    """'바꾼 뒤 사라짐'이 여러 개일 때, 앞선 교체 뒤에 이미 멈춘 경우 뒤의 교체를 공으로 치지 않기 위한 대조.

    로그에 앞선 교체(E) 전의 크래시가 있고, E 이후 다음 교체(S)까지 최소 24시간 동안 크래시가 하나도 없으면
    증상은 E에서 멎은 것이다. 그러면 S의 'resolved'는 원인 지목 근거로 쓰지 않는다. {S.part: E 교체} 를 돌려준다.
    교체 시각이 없거나 로그에 크래시가 없으면 판단하지 않는다(빈 dict).
    """
    crashes = _crash_times(evtx, dumps)
    out = {}
    done = sorted((x for x in swaps if x["part"] in PARTS and x["result"] == "resolved" and x["date"]), key=lambda x: x["date"])
    for i, later in enumerate(done):
        for earlier in done[:i]:
            if later["date"] - earlier["date"] < MIN_STABLE_BEFORE_NEXT_SWAP:
                continue
            if any(t < earlier["date"] for t in crashes) and not any(earlier["date"] <= t < later["date"] for t in crashes):
                out[later["part"]] = earlier
                break
    return out


def apply(sc, swaps: list, evtx: Optional[dict], dumps: list, evidence: list, next_evidence: list) -> list:
    """점수를 조정하고 근거 문장을 더한다. 화면 한계 문구에 덧붙일 문장 목록을 돌려준다."""
    if not swaps:
        return []
    crashes = _crash_times(evtx, dumps)
    rng = (evtx or {}).get("timeRange") or {}
    log_start, log_end = _dt(rng.get("start")), _dt(rng.get("end"))
    limits = []
    power_before = sc.score.get("power", 0.0)
    for s in swaps:
        part, result, when = s["part"], s["result"], s["date"]
        name = PARTS[part][0] if part in PARTS else TESTS[part][0]
        after = [t for t in crashes if when and t >= when]
        before = [t for t in crashes if when and t < when]
        when_txt = f"({_fmt(when)})" if when else ""

        if part in TESTS:
            hyp, ok_factor = TESTS[part][1], TESTS[part][2]
            if result == "ok":
                if ok_factor < 1.0:
                    _scale(sc, {hyp: ok_factor}, f"{name}에서 오류가 나오지 않음{when_txt}")
                evidence.append(f"부품 테스트: {name} 결과 오류 없음 → 해당 부품 원인 가능성을 낮췄습니다(검사 통과가 완전한 배제는 아닙니다)."
                                if ok_factor < 1.0 else f"부품 테스트: {name} 결과 오류 없음 → CPU·메인보드 구분에 반영했습니다(CPU 완전 배제는 아님).")
            else:
                sc.add(hyp, ERROR_BOOST, "swap", f"{name}에서 오류가 발견됨{when_txt}")
                evidence.append(f"부품 테스트: {name}에서 오류가 발견됐습니다 → 이 부품을 우선 원인으로 봅니다." + TEST_ERROR_NOTE.get(part, ""))
            continue

        factors, target = PARTS[part][1], PARTS[part][2]
        if result == "repeated":
            if when and after:
                factors = {h: f * 0.7 for h, f in factors.items()}
                note = f"교체{when_txt} 뒤에도 로그·덤프에 크래시 {len(after)}회가 기록됨"
            else:
                note = f"교체{when_txt} 뒤에도 증상이 반복됨(기사 확인)"
            _scale(sc, factors, note)
            evidence.append(f"부품 교체: {josa(name, '을', '를')} 바꿨는데도 증상이 반복됐습니다 → {name} 원인 가능성을 크게 낮췄습니다."
                            + (f" 로그·덤프에서도 교체 뒤 크래시 {len(after)}회를 확인했습니다." if when and after else ""))
            if when and not after and log_end and log_end > when:
                next_evidence.append(f"{name} 교체({_fmt(when)}) 뒤의 기록에는 크래시가 없습니다. 교체 뒤 재발한 시점이 포함된 이벤트 로그를 올리면 재발을 확인할 수 있습니다.")
            if part == "psu" and power_before > 0:
                sc.add("power_ext", power_before * POWER_EXT_SHARE, "swap",
                       "파워를 바꿔도 반복되면 파워 바깥쪽(콘센트·멀티탭·전원 케이블·케이스 전원 버튼 배선)도 확인 대상입니다.")
                if sc.score.get("cpu_hw", 0) > 0:
                    sc.add("cpu_hw", power_before * CPU_BOARD_SHARE, "swap",
                           "파워를 바꿔도 전원이 끊기는 종료가 반복돼, 같은 모양으로 기록되는 CPU·메인보드 쪽 가능성이 상대적으로 커졌습니다.")
        else:   # resolved
            pre = superseded(swaps, evtx, dumps).get(part)
            if pre is not None:
                pname = PARTS[pre["part"]][0]
                chance = _no_recurrence_chance([t for t in crashes if t < pre["date"]], pre["date"], log_start, when)
                evidence.append(f"부품 교체: {josa(name, '을', '를')} 바꾸기 전({_fmt(when)})에 이미 {pname} 교체({_fmt(pre['date'])}) 뒤 "
                                f"{(when - pre['date']).total_seconds() / 3600:.0f}시간 동안 크래시가 없었습니다 → 증상은 {pname} 교체 때 멎은 것으로 보고, "
                                f"{name} 교체는 원인 지목 근거로 쓰지 않았습니다." + (chance or ""))
                limits.append(f"{name} 교체 전에 이미 증상이 멎어 있어서, {name}이(가) 원인이라는 근거는 이 로그에서 나오지 않습니다(교체 자체는 해가 없지만 필요했다는 증거도 없음).")
                continue
            if when and after:
                evidence.append(f"부품 교체: {josa(name, '을', '를')} 바꾼 뒤 증상이 사라졌다고 입력했지만, 교체 시각({_fmt(when)}) 뒤에도 로그·덤프에 크래시 {len(after)}회가 있습니다. "
                                "교체 시각이나 재발 여부를 다시 확인해 주세요.")
                continue
            sc.add(target, RESOLVED_BOOST, "swap", f"{josa(name, '을', '를')} 바꾼 뒤 증상이 사라짐{when_txt}")
            line = f"부품 교체: {josa(name, '을', '를')} 바꾼 뒤 증상이 사라졌습니다 → {name} 쪽을 가장 유력한 원인으로 봅니다."
            chance = _no_recurrence_chance(before, when, log_start, log_end)
            if chance is not None:
                line += chance
            evidence.append(line)
            limits.append("교체 뒤 증상이 사라졌다는 결과는 관찰 기간이 짧으면 우연일 수 있습니다. 평소 발생 간격보다 충분히 오래(보통 그 3배 이상) 지켜본 뒤 확정하세요.")
    return limits + ["부품 교체·검사 결과는 입력한 내용을 그대로 반영했습니다. 교체한 부품 자체가 불량인 경우(드묾)나 같은 부품을 다시 쓰는 경우에는 판단이 달라질 수 있습니다."]


def excluded(swaps: list) -> list:
    """'바꿔도 반복' 또는 '검사 정상'으로 가능성을 낮춘 부품의 화면 이름."""
    short = lambda n: re.sub(r"\s*\([^)]*\)", "", n)    # 문장 안에 넣으므로 괄호 설명은 뺀다
    out = []
    for s in swaps:
        if s["part"] in PARTS and s["result"] == "repeated":
            out.append(short(PARTS[s["part"]][0]))
        elif s["part"] in TESTS and s["result"] == "ok" and TESTS[s["part"]][2] < 1.0:
            out.append(short(TESTS[s["part"]][0]) + " 정상")
    return out


def _scale(sc, factors: dict, reason: str):
    for h, f in factors.items():
        if sc.score.get(h, 0) > 0:
            sc.score[h] *= f
            sc.reasons[h].insert(0, "반대 근거: " + reason)


def _no_recurrence_chance(before: list, when: Optional[datetime], log_start, log_end) -> Optional[str]:
    """교체 전 발생 빈도로 보아, 교체 뒤 관찰한 기간에 우연히 한 번도 안 날 확률(포아송 근사)."""
    if not when or not before or not log_start or not log_end or log_end <= when:
        return None
    days_before = (when - max(log_start, before[0] - timedelta(hours=1))).total_seconds() / 86400
    # 교체 전 마지막 크래시 뒤로 쉬었던 기간(예: 며칠 꺼 둠)까지 나누면 빈도가 낮게 잡혀 '우연히 안 났을 확률'이 부풀려진다.
    # 크래시가 충분히 많으면 '꺼지던 기간'(첫~마지막 크래시)으로 계산한다.
    active = (before[-1] - before[0]).total_seconds() / 86400 + 1 / 24
    if len(before) >= 5 and active >= 0.5:
        days_before = min(days_before, active)
    days_after = (log_end - when).total_seconds() / 86400
    if days_before <= 0 or days_after <= 0:
        return None
    rate = len(before) / days_before
    p = math.exp(-rate * days_after)
    hours = days_after * 24
    span = f"{hours:.0f}시간" if hours < 48 else f"{days_after:.1f}일"
    return (f" 교체 전에는 하루 약 {rate:.1f}회 꺼졌고, 교체 뒤 로그 {span} 동안 재발이 없었습니다"
            f"(평소 빈도라면 이만큼 안 날 확률 약 {p * 100:.0f}%{' — 아직 우연일 수 있음' if p >= 0.1 else ''}).")


# 규격만 맞으면 다른 PC 부품으로 바꿔 볼 수 있는 항목(CPU·메인보드 제외)과 간단한 검사. 관련 가설 점수가 높은 순서로 권한다.
CHECKLIST = [
    ("psu", ("power", "power_ext"), "용량이 충분한 다른 파워로 바꿔 같은 사용 패턴으로 지켜봅니다."),
    ("outlet", ("power", "power_ext"), "멀티탭 없이 벽면 콘센트에 직접 꽂고 AC 전원 케이블도 바꿔 봅니다."),
    ("panel", ("power_ext", "power", "cpu_hw"), "케이스 전원·리셋 버튼 배선(F_PANEL)을 뽑고 PWR 핀을 드라이버로 잠깐 맞대 켜거나, 케이스 밖에서 최소 구성으로 켜 봅니다."),
    # 같은 부품은 소프트웨어 검사를 교체보다 앞에 둔다(관련 점수가 같으면 이 순서가 유지된다).
    ("gputest", ("gpu_hw", "gpu_link", "gpu_driver", "power"), "교체 전에 OCCT의 3D 적응형·VRAM 테스트나 3DMark 스트레스 테스트를 20~30분 돌려 화면 깨짐·멈춤·드라이버 재시작·VRAM 오류가 나는지 봅니다. 테스트 중 PC가 통째로 꺼지면 파워 쪽일 수 있습니다."),
    ("gpu", ("gpu_hw", "gpu_link", "gpu_driver", "power"), "다른 그래픽카드로 바꾸거나, 내장 그래픽이 있으면 카드를 빼고 내장 그래픽으로 써 봅니다."),
    ("memtest", ("memory",), "MemTest86으로 4패스 이상 검사합니다(가능하면 모듈을 하나씩)."),
    ("memory", ("memory", "cpu_hw"), "다른 메모리로 바꾸거나 모듈을 하나만 꽂아 슬롯을 바꿔 가며 써 봅니다."),
    ("disktest", ("storage", "pcie_device"), "CrystalDiskInfo나 제조사 도구로 저장장치 상태(SMART)를 확인합니다."),
    ("storage", ("storage", "pcie_device"), "다른 SSD에 Windows를 새로 설치해 그 디스크로 부팅해 봅니다."),
    ("temptest", ("thermal",), "HWiNFO로 센서를 기록하면서 OCCT·Cinebench 같은 부하를 10~20분 걸어 CPU가 모델별 공식 온도 한계(모델마다 다름)에 닿은 채 클럭이 떨어지는지, 그래픽카드 핫스팟이 100℃를 넘는지 봅니다."),
    ("cooling", ("thermal",), "쿨러 재장착·서멀 재도포·먼지 청소 뒤 온도를 기록하며 써 봅니다."),
    ("systest", ("driver_generic", "gpu_driver"), "관리자 명령 프롬프트에서 DISM /Online /Cleanup-Image /RestoreHealth 뒤 sfc /scannow를 실행해 손상된 시스템 파일이 있는지 봅니다."),
    ("os", ("driver_generic", "gpu_driver"), "Windows를 초기화(재설치)하고 드라이버를 최소로 설치한 상태에서 지켜봅니다."),
    ("cputest", ("cpu_hw",), "CPU 진단 도구(Intel Processor Diagnostic Tool, AMD는 OCCT CPU 테스트 등)로 CPU만 검사합니다."),
]


def _name(part: str) -> str:
    return PARTS[part][0] if part in PARTS else TESTS[part][0]


def suggest(swaps: list, ranked: list) -> list:
    """아직 해 보지 않은 교체·검사를 관련 후보 점수가 높은 순서로 돌려준다(해 본 항목은 결과와 함께 뒤에)."""
    score = dict(ranked)
    done = {s["part"]: s["result"] for s in swaps}
    todo, did = [], []
    for part, hyps, how in CHECKLIST:
        rel = sum(score.get(h, 0.0) for h in hyps)
        item = {"part": part, "name": _name(part), "how": how, "result": done.get(part)}
        if part in done:
            did.append(item)
        elif rel > 0:
            todo.append((rel, item))
    return [it for _, it in sorted(todo, key=lambda x: -x[0])] + did
