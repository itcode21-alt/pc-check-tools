"""전원 꺼짐 추가 문진과 BIOS 업데이트 안전 장치 테스트."""
from datetime import datetime, timedelta, timezone

import crash_verdict as V
import power_off_checks as PO
from test_part_swaps import CUTS, _evtx_cuts

KST = timezone(timedelta(hours=9))


def _all_text(v):
    parts = list(v.get("steps") or []) + list(v.get("evidence") or []) + list(v.get("nextEvidence") or [])
    parts += list((v.get("cpuVsBoard") or {}).get("tests") or [])
    parts += [it["fix"] for it in ((v.get("knownIssues") or {}).get("issues") or [])]
    parts += list(((v.get("summaryCard") or {}).get("step1"), (v.get("summaryCard") or {}).get("step2")))
    return " ".join(p for p in parts if p)


def test_followup_appears_when_log_shows_power_cuts():
    v = V.build([], _evtx_cuts(CUTS))
    f = v["powerOffFollowup"]
    assert f and "9회" in f["reason"] and f["questions"][0]["id"] == "preWindows"
    assert all(len(q["options"]) >= 2 for q in f["questions"])


def test_no_followup_without_power_off_signs():
    v = V.build([{"stopCode": "0x116", "crashTime": "2026-12-08T01:00:00+00:00", "gpuDrivers": ["NVIDIA"]}], None)
    assert v.get("powerOffFollowup") is None
    assert "biosWarning" not in v


def test_pre_windows_shutdown_rules_out_software_and_blocks_bios_update():
    ev = _evtx_cuts(CUTS)
    v = V.build([], ev, None, {"types": ["power-off"], "powerOff": {"preWindows": "yes", "timing": "idle"},
                                "cpuModel": "Intel Core i9-14900K"})
    text = _all_text(v)
    assert "드라이버·Windows 문제는 거의 배제" in text
    assert v["biosWarning"].startswith("BIOS 업데이트 금지")
    assert v["summaryCard"]["warnings"][0].startswith("⚠ BIOS 업데이트 금지")
    # BIOS를 '올리라'는 안내가 남아 있으면 안 된다(경고 문구와 알려진 결함 조치의 주의 문구만 허용).
    for t in (v.get("steps") or []) + list((v.get("cpuVsBoard") or {}).get("tests") or []):
        assert "BIOS를 최신으로 올리" not in t and "BIOS를 최신 버전으로 올립니다" not in t
    assert all("A/S 센터에 맡기세요" in it["fix"] for it in v["knownIssues"]["issues"])
    ids = {c.get("id") for hh in v.get("hardwareHypotheses") or [] for c in hh.get("evidenceChecklist") or []}
    assert "cpu_bios_new" not in ids


def test_bios_warning_also_from_log_power_cuts_alone():
    v = V.build([], _evtx_cuts(CUTS))
    assert v["biosWarning"].startswith("BIOS 업데이트 주의")


def test_windows_only_shutdowns_point_to_driver_side():
    ev = _evtx_cuts(CUTS[:4])
    base = V.build([], ev)
    v = V.build([], ev, None, {"powerOff": {"preWindows": "no", "biosIdle": "ok", "outsideOs": "ok", "safeMode": "ok"}})
    b = {s["key"]: s["share"] for s in base["scores"]}
    a = {s["key"]: s["share"] for s in v["scores"]}
    assert a.get("driver_generic", 0) > b.get("driver_generic", 0)
    assert any("Windows에서만 꺼집니다" in e for e in v["evidence"])


def test_appliance_and_touch_point_to_external_power():
    v = V.build([], _evtx_cuts(CUTS), None, {"powerOff": {"appliance": "yes", "touch": "yes"}})
    assert v["scores"][0]["key"] == "power_ext"
    assert v["steps"][0].startswith("전원을 끄고 24핀")


def test_burn_smell_puts_safety_warning_first():
    v = V.build([], _evtx_cuts(CUTS), None, {"powerOff": {"burn": "yes"}})
    assert v["evidence"][0].startswith("⚠ 추가 문진: 타는 냄새")


def test_normalize_drops_unknown_and_invalid():
    assert PO.normalize({"preWindows": "unknown", "restart": "delay", "x": "y", "timing": "bad"}) == {"restart": "delay"}
    assert PO.normalize("x") == {}
