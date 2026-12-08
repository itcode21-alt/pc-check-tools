"""HWiNFO 센서 기록(CSV)의 요약을 종합 판단에 반영한다.

CSV 원본은 서버로 보내지 않는다. 브라우저가 파일마다 아래 요약만 만들어 symptoms["hwinfo"]로 보낸다.
  {"start": "2026-12-08T09:13:02", "end": "2026-12-08T14:55:33", "abrupt": true,
   "cpuModel": ..., "boardModel": ..., "gpuModel": ...,
   "last": {"cpuW": 5.9, "cpuTemp": 22, "gpuW": 5.4, "gpuTemp": 26.7, "v12": 11.62, "v5": 5.44},
   "min12": 11.5, "wheaErrors": 0}
- HWiNFO는 기록을 정상 종료하면 마지막 줄에 센서 그룹 이름(CPU·보드·그래픽 모델)을 쓴다. 이 줄이 없으면
  기록 도중 PC가 꺼진 것(abrupt)이고, 마지막 줄의 시각이 '꺼지기 직전 살아 있던 시각'이다.
- 시각에는 시간대가 없어 한국 시간으로 본다.
- 보드 센서(Super I/O)의 전압 값은 오차가 커서 점수에 넣지 않고 참고로만 보여 준다.
"""
from datetime import datetime, timedelta, timezone
from typing import Optional

_KST = timezone(timedelta(hours=9))
IDLE_CPU_W = 25.0
IDLE_GPU_W = 40.0
HOT_CPU_C = 95.0
HOT_GPU_C = 87.0
ATX_12V_MIN = 11.4      # ATX 규격 +12V 허용 범위 ±5%


def _num(v) -> Optional[float]:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) and -1e6 < v < 1e6 else None


def _t(v) -> Optional[datetime]:
    if not isinstance(v, str):
        return None
    try:
        t = datetime.fromisoformat(v.strip()[:26])
    except ValueError:
        return None
    return t if t.tzinfo else t.replace(tzinfo=_KST)


def normalize(raw) -> list:
    out = []
    for h in (raw if isinstance(raw, list) else [])[:20]:
        if not isinstance(h, dict):
            continue
        last = h.get("last") if isinstance(h.get("last"), dict) else {}
        end = _t(h.get("end"))
        if not end:
            continue
        out.append({
            "start": _t(h.get("start")), "end": end, "abrupt": bool(h.get("abrupt")),
            "cpuModel": str(h.get("cpuModel") or "")[:120], "boardModel": str(h.get("boardModel") or "")[:120],
            "gpuModel": str(h.get("gpuModel") or "")[:120],
            "last": {k: _num(last.get(k)) for k in ("cpuW", "cpuTemp", "gpuW", "gpuTemp", "v12", "v5")},
            "min12": _num(h.get("min12")), "wheaErrors": _num(h.get("wheaErrors")),
        })
    return sorted(out, key=lambda x: x["end"])


def _fmt(t: datetime) -> str:
    return t.astimezone(_KST).strftime("%m/%d %H:%M")


def apply(sc, logs: list, evtx: Optional[dict], evidence: list, limits: list) -> Optional[dict]:
    """점수를 조정하고 근거를 더한다. 화면용 요약 {files, abrupt, idleCuts, hotCuts, models}을 돌려준다."""
    if not logs:
        return None
    cuts = [h for h in logs if h["abrupt"]]
    idle = [h for h in cuts if (h["last"]["cpuW"] is not None and h["last"]["cpuW"] <= IDLE_CPU_W)
            and (h["last"]["gpuW"] is None or h["last"]["gpuW"] <= IDLE_GPU_W)]
    hot = [h for h in cuts if (h["last"]["cpuTemp"] or 0) >= HOT_CPU_C or (h["last"]["gpuTemp"] or 0) >= HOT_GPU_C]
    evidence.append(f"HWiNFO 기록 {len(logs)}개: 기록 도중 끊긴 파일 {len(cuts)}개"
                    + (f"(마지막 기록 {', '.join(_fmt(h['end']) for h in cuts[:6])})" if cuts else "") + ".")
    if cuts:
        if idle and not hot and len(idle) == len(cuts):
            if sc.score.get("thermal", 0) > 0:
                sc.score["thermal"] *= 0.3
                sc.reasons["thermal"].insert(0, "반대 근거: HWiNFO 기록상 꺼지기 직전 온도·부하가 낮음")
            ex = cuts[-1]["last"]
            evidence.append(f"HWiNFO: 기록이 끊긴 {len(cuts)}번 모두 꺼지기 직전 부하·온도가 낮았습니다"
                            f"(예: CPU {ex['cpuW'] or 0:.0f}W·{ex['cpuTemp'] or 0:.0f}°C"
                            + (f", 그래픽카드 {ex['gpuW']:.0f}W" if ex["gpuW"] is not None else "") + "). "
                            "과열이나 고부하 전력 부족보다 전원 회로·부품 불량 쪽 모양입니다.")
        elif hot:
            sc.add("thermal", 2.0, "hw", f"HWiNFO 기록상 꺼지기 직전 온도가 높음({len(hot)}회)")
            evidence.append(f"HWiNFO: 기록이 끊기기 직전 온도가 높은 경우가 {len(hot)}번 있습니다. 과열 보호 종료를 먼저 확인하세요.")
        # 이벤트 로그의 종료 추정 시각과 비교: 전원이 끊기면 마지막 기록이 디스크에 남지 않아 이벤트 로그 쪽이 이르게 잡힌다.
        est = []
        for s in (evtx or {}).get("shutdowns") or []:
            try:
                est.append(datetime.fromisoformat(str(s.get("time")).replace("Z", "+00:00")))
            except ValueError:
                pass
        gaps = []
        for h in cuts:
            prior = [t for t in est if t.tzinfo and h["end"] - timedelta(hours=2) <= t <= h["end"] + timedelta(minutes=2)]
            if prior:
                gaps.append((h["end"] - max(prior)).total_seconds() / 60)
        if gaps and max(gaps) >= 5:
            limits.append(f"HWiNFO 기록이 끊긴 시각이 이벤트 로그로 추정한 종료 시각보다 최대 {max(gaps):.0f}분 늦습니다. "
                          "이벤트 로그의 종료 시각·부팅 후 경과 시간은 실제보다 이르게(짧게) 잡힐 수 있습니다.")
    lows = [h for h in logs if h["min12"] is not None and h["min12"] < ATX_12V_MIN]
    if lows:
        evidence.append(f"HWiNFO: 메인보드 센서의 +12V 최저값이 규격 하한(11.4V)보다 낮은 기록이 {len(lows)}개 있습니다"
                        "(" + ", ".join("%.2fV" % h["min12"] for h in lows[:3]) + "). "
                        "보드 센서는 오차가 커서 참고만 하세요(정확한 확인은 멀티미터·파워 테스터).")
    whea = sum(h["wheaErrors"] or 0 for h in logs)
    if whea:
        evidence.append(f"HWiNFO: Windows 하드웨어 오류(WHEA) 카운터에 {whea:.0f}건이 기록됐습니다.")
    gpus = []
    for h in logs:
        if h["gpuModel"] and h["gpuModel"] not in gpus:
            gpus.append(h["gpuModel"])
    if len(gpus) > 1:
        evidence.append(f"HWiNFO: 기록마다 그래픽카드 모델이 다릅니다({' → '.join(gpus)}). 그래픽카드를 바꿔 본 기록으로 보입니다.")
    return {"files": len(logs), "abrupt": len(cuts), "idleCuts": len(idle), "hotCuts": len(hot),
            "lastCuts": [h["end"].isoformat() for h in cuts[-10:]],
            "models": {"cpu": next((h["cpuModel"] for h in logs if h["cpuModel"]), ""),
                       "board": next((h["boardModel"] for h in logs if h["boardModel"]), ""),
                       "gpu": gpus}}
