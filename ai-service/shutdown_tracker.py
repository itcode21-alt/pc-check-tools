"""예기치 않은 종료(Kernel-Power 41 / EventLog 6008)를 부팅 시점·직전 기록과 함께 재구성한다.

Kernel-Power 41은 "종료된 순간"이 아니라 그 다음 부팅 때 기록된다. 그래서 실제 종료 시각은
'그 부팅 직전에 남은 마지막 이벤트 시각'으로 추정하고, 그 시각 이전 10분 동안 어떤 종류의
기록(PCIe 오류, 그래픽 드라이버, 디스크, 열 제한 등)이 있었는지를 종료마다 대조한다.
같은 전조가 종료마다 반복되는지가 원인 판단에서 가장 강한 시간 근거가 된다.
"""
from bisect import bisect_left, bisect_right
from collections import Counter
from datetime import timedelta, timezone
from statistics import median, pstdev

PRECURSOR_WINDOW = timedelta(minutes=10)
BOOT_LOOKBACK = timedelta(minutes=30)
# Kernel-Power 41과 EventLog 6008은 같은 부팅에서 몇 초 간격으로 한 쌍씩 기록된다(실측 최대 약 5초).
# 같은 종류끼리는 절대 합치지 않는다: 부팅 직후 연달아 꺼진 두 번은 서로 다른 종료다.
DEDUPE_WINDOW = timedelta(seconds=120)
_KST = timezone(timedelta(hours=9))


def derive(unexpected, boots, all_times, precursors):
    """종료 목록을 만든다.

    unexpected: [{"t": datetime, "code": int|None, "power_button": bool, "source": "kp41"|"6008"}]
    boots: 부팅 시작 마커 시각들, all_times: 모든 이벤트 시각, precursors: [(시각, 범주)]
    """
    boots = sorted(boots)
    all_times = sorted(all_times)
    precursors = sorted(precursors, key=lambda p: p[0])
    pt = [p[0] for p in precursors]

    merged = []
    for u in sorted(unexpected, key=lambda x: x["t"]):
        last = merged[-1] if merged else None
        if (last is not None and not last.get("_paired") and last["source"] != u["source"]
                and (u["t"] - last["t"]) <= DEDUPE_WINDOW):
            keep = u if (last["source"] != "kp41" and u["source"] == "kp41") else last
            merged[-1] = dict(keep, _paired=True)
            continue
        merged.append(u)

    out = []
    for u in merged:
        b_idx = bisect_right(boots, u["t"]) - 1
        boot = boots[b_idx] if b_idx >= 0 and u["t"] - boots[b_idx] <= BOOT_LOOKBACK else None
        crash = None
        if boot is not None:
            i = bisect_left(all_times, boot - timedelta(seconds=1)) - 1
            crash = all_times[i] if i >= 0 else None
        ref = crash if crash is not None else u["t"] - timedelta(minutes=2)

        uptime = None
        if crash is not None:
            j = bisect_right(boots, crash) - 1
            if j >= 0:
                d = crash - boots[j]
                if timedelta(0) <= d <= timedelta(days=30):
                    uptime = round(d.total_seconds() / 60.0, 1)

        lo = bisect_right(pt, ref - PRECURSOR_WINDOW)
        hi = bisect_right(pt, ref + timedelta(seconds=60))
        pre = Counter(c for _t, c in precursors[lo:hi])

        if u.get("code"):
            kind = "bsod"
        elif u.get("power_button"):
            kind = "power-button"
        elif u["source"] == "kp41":
            kind = "power-cut"
        else:
            kind = "unknown"
        out.append({"time": ref, "loggedAt": u["t"], "kind": kind, "code": u.get("code") or None,
                    "uptimeMinutes": uptime, "precursors": dict(pre), "approximate": crash is None})
    return out


def summarize(shutdowns, span_days, first=None, last=None):
    """종료 요약. first/last는 로그의 첫·끝 이벤트 시각.

    perDay는 '꺼지던 기간'(첫 기록~마지막 예기치 않은 종료)으로 나눈다. 부품을 바꾼 뒤 며칠 멀쩡히 켜져 있던
    기간까지 나누면 하루 평균이 실제보다 훨씬 낮게 나와 증상이 약했던 것처럼 보이기 때문이다.
    quietDays는 마지막 종료 이후 로그 끝까지 예기치 않은 종료 없이 지난 기간이다.
    """
    n = len(shutdowns)
    if not n:
        return {"count": 0}
    kinds = Counter(s["kind"] for s in shutdowns)
    ups = [s["uptimeMinutes"] for s in shutdowns if s["uptimeMinutes"] is not None]
    med = round(median(ups), 1) if ups else None
    consistent = False
    if len(ups) >= 3 and med:
        mean = sum(ups) / len(ups)
        consistent = mean > 0 and (pstdev(ups) / mean) < 0.5
    hours = [0] * 24
    for s in shutdowns:
        hours[s["time"].astimezone(_KST).hour] += 1
    with_pre = Counter()
    for s in shutdowns:
        for cat in s["precursors"]:
            with_pre[cat] += 1
    last_t = max(s["loggedAt"] for s in shutdowns)
    active_days = (max(s["time"] for s in shutdowns) - first).total_seconds() / 86400.0 if first else span_days
    quiet_days = (last - last_t).total_seconds() / 86400.0 if last and last > last_t else 0.0
    return {
        "count": n,
        "perDay": round(n / active_days, 1) if active_days >= 1 else None,
        "spanDays": round(span_days, 1),
        "activeDays": round(active_days, 1),
        "lastLoggedAt": last_t.isoformat(),
        "quietDays": round(quiet_days, 1),
        "kinds": dict(kinds),
        "medianUptimeMin": med,
        "uptimeConsistent": consistent,
        "hourKst": hours,
        "withPrecursor": dict(with_pre),
        "noPrecursor": sum(1 for s in shutdowns if not s["precursors"]),
    }


KIND_KO = {"power-cut": "블루스크린 없이 전원 차단", "unknown": "원인 미상(비정상 종료 기록만 남음)",
           "bsod": "블루스크린 후 재시작", "power-button": "전원 버튼 강제 종료"}


def describe_kinds(kinds) -> str:
    """종료 종류별 횟수를 '블루스크린 없이 전원 차단 24회·전원 버튼 강제 종료 1회'처럼 적는다(많은 순)."""
    if not isinstance(kinds, dict):
        return ""
    items = [(k, v) for k, v in kinds.items() if isinstance(v, (int, float)) and v > 0]
    items.sort(key=lambda kv: -kv[1])
    return "·".join(f"{KIND_KO.get(k, k)} {int(v)}회" for k, v in items)


def to_json(shutdowns, limit=40):
    """최근 종료부터 limit개를 JSON 직렬화 가능한 dict로 바꾼다."""
    rows = []
    for s in shutdowns[-limit:]:
        rows.append({"time": s["time"].isoformat(), "loggedAt": s["loggedAt"].isoformat(), "kind": s["kind"],
                     "code": hex(s["code"]) if s["code"] else None, "uptimeMinutes": s["uptimeMinutes"],
                     "precursors": s["precursors"], "approximate": s["approximate"]})
    return rows
