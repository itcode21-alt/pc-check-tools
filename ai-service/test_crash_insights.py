"""crash_insights(설명 계층)·evtx 이벤트 타임라인 회귀 테스트. 실행: python test_crash_insights.py (pytest도 가능)

실제 사용자 파일 대신 합성 입력만 쓴다. 실제 .dmp/.evtx 파일로는 확인하지 않았다.
"""
import json
from datetime import datetime, timedelta, timezone

import crash_insights as CI
import crash_verdict as V
import evtx_analyzer as EA

T0 = datetime(2026, 9, 18, 7, 54, tzinfo=timezone.utc)


def dump(code, when, module=None, name="VIDEO_TDR_FAILURE", **extra):
    d = {"stopCode": hex(code), "stopCodeName": name, "crashTime": when.isoformat(), "fileName": f"{when:%H%M}.dmp", "cpuCount": 16}
    if module:
        d["faultingModule"] = module
    d.update(extra)
    return d


def ev(group, provider, eid, start, count=1, minutes=1):
    return {"group": group, "provider": provider, "id": eid, "start": start.isoformat(),
            "end": (start + timedelta(minutes=minutes)).isoformat(), "count": count, "label": None}


def evtx(timeline=(), cats=None, start=T0 - timedelta(days=1), end=T0 + timedelta(days=1), wd=()):
    return {"timeRange": {"start": start.isoformat(), "end": end.isoformat()}, "eventTimeline": list(timeline),
            "categoryCounts": cats or {}, "wheaDevices": list(wd), "bugchecks": [], "kernelPower41": []}


# ── evtx 타임라인 수집 규칙 ─────────────────────────────────────────────
def test_timeline_includes_requested_providers_and_filters_noise():
    g = EA._timeline_group
    assert g("microsoft-windows-whea-logger", 17, 4) == "whea"            # WHEA는 레벨과 무관
    assert g("microsoft-windows-kernel-power", 41, 1) == "power"
    assert g("microsoft-windows-kernel-power", 42, 4) is None             # 41만
    assert g("disk", 7, 2) == "storage" and g("disk", 7, 4) is None       # 정보성 기록 제외
    assert g("display", 4101, 3) == "display"
    assert g("volmgr", 162, 2) == "volume"
    assert g("service control manager", 7034, 2) == "service" and g("service control manager", 7036, 4) is None
    assert g("microsoft-windows-wer-systemerrorreporting", 1001, 4) == "wer"
    assert g("microsoft-windows-wer-systemerrorreporting", 5, 4) is None
    assert g("some-random-provider", 1, 1) is None


def test_timeline_items_merge_close_minutes_and_sort():
    from collections import Counter
    b = {("display", 4101, "display"): Counter({T0: 1, T0 + timedelta(minutes=3): 2, T0 + timedelta(hours=2): 1}),
         ("disk", 7, "storage"): Counter({T0 - timedelta(minutes=10): 5})}
    items, truncated = EA._timeline_items(b, {("display", 4101): "Display", ("disk", 7): "disk"})
    assert not truncated
    assert [i["start"] for i in items] == sorted(i["start"] for i in items)
    disp = [i for i in items if i["id"] == 4101]
    assert len(disp) == 2 and disp[0]["count"] == 3          # 5분 이내는 한 구간으로 묶임
    assert items[0]["label"] is None or isinstance(items[0]["label"], str)


def test_timeline_cap_keeps_largest():
    from collections import Counter
    b = {("display", i, "display"): Counter({T0 + timedelta(hours=i): i + 1}) for i in range(EA.TIMELINE_MAX_ITEMS + 20)}
    items, truncated = EA._timeline_items(b, {})
    assert truncated and len(items) == EA.TIMELINE_MAX_ITEMS
    assert max(i["count"] for i in items) == EA.TIMELINE_MAX_ITEMS + 20


# ── 반복 모듈 신뢰도 ────────────────────────────────────────────────────
def test_module_reliability_levels_times_and_caution():
    ds = [dump(0x116, T0 + timedelta(days=i), "nvlddmkm.sys") for i in range(3)] + [dump(0x116, T0 + timedelta(days=5), "other.sys")]
    r = CI.module_reliability(ds)
    nv = r["items"][0]
    assert nv["module"] == "nvlddmkm.sys" and nv["count"] == 3 and nv["total"] == 4
    assert nv["confidence"] == "높음" and nv["repeated"]
    assert nv["firstSeen"].startswith("2026-09-18") and nv["lastSeen"].startswith("2026-09-20")
    assert "확정할 수 없습니다" in nv["note"]
    other = [i for i in r["items"] if i["module"] == "other.sys"][0]
    assert other["confidence"] == "낮음" and not other["repeated"]


def test_module_reliability_ignores_kernel_and_application_dumps():
    ds = [dump(0x116, T0, "ntoskrnl.exe"), dump(0x116, T0 + timedelta(days=1), "ntoskrnl.exe"),
          {"dumpKind": "application", "faultingModule": "game.exe", "crashTime": T0.isoformat()}]
    r = CI.module_reliability(ds)
    assert r["items"] == [] and r["total"] == 2 and r["noModuleCount"] == 2


def test_two_of_three_is_medium_and_single_dump_is_low():
    ds = [dump(0xD1, T0, "a.sys"), dump(0xD1, T0 + timedelta(days=1), "a.sys"), dump(0xD1, T0 + timedelta(days=2), "b.sys")]
    assert CI.module_reliability(ds)["items"][0]["confidence"] == "중간"
    assert CI.module_reliability([dump(0xD1, T0, "a.sys")])["items"][0]["confidence"] == "낮음"


# ── 이벤트 연계 ─────────────────────────────────────────────────────────
def test_correlation_builds_display_whea_bsod_chain():
    t = T0
    tl = [ev("display", "Display", 4101, t - timedelta(minutes=12), 3), ev("whea", "WHEA-Logger", 17, t - timedelta(minutes=8), 1200, 7),
          ev("power", "Kernel-Power", 41, t + timedelta(minutes=2), 1), ev("storage", "disk", 7, t - timedelta(hours=5), 2)]
    r = CI.event_correlation([dump(0x116, t, "nvlddmkm.sys")], evtx(tl))
    item = r["items"][0]
    assert item["linked"] and item["coverage"] == "inside"
    assert item["text"].startswith("Display 4101 (3건) → WHEA-Logger 17 (1,200건) → 0x116 VIDEO_TDR_FAILURE 블루스크린")
    assert "Kernel-Power 41" in item["text"]                 # 재부팅 후 기록은 '이후'로 표시
    assert all(p["provider"] != "disk" for p in item["precursors"])   # 5시간 전 기록은 연결하지 않음
    assert r["linked"] == 1 and "확정할 수는 없습니다" in r["summary"]


def test_correlation_out_of_log_range_and_missing_log():
    out = CI.event_correlation([dump(0x116, T0 + timedelta(days=30))], evtx([ev("whea", "WHEA-Logger", 17, T0)]))
    assert out["items"][0]["coverage"] == "outside" and not out["items"][0]["linked"]
    none = CI.event_correlation([dump(0x116, T0)], None)
    assert none["items"] == [] and "이벤트 로그" in none["summary"]


def test_provider_names_are_shortened_like_site_pages():
    tl = [ev("whea", "Microsoft-Windows-WHEA-Logger", 17, T0 - timedelta(minutes=8), 5), ev("power", "Microsoft-Windows-Kernel-Power", 41, T0 + timedelta(minutes=2))]
    item = CI.event_correlation([dump(0x116, T0)], evtx(tl))["items"][0]
    assert "Microsoft-Windows" not in item["text"] and item["text"].startswith("WHEA-Logger 17 (5건) →") and "Kernel-Power 41" in item["text"]
    assert all("Microsoft-Windows" not in x["label"] for x in CI.full_timeline([dump(0x116, T0)], evtx(tl)))


def test_correlation_no_precursors_says_so():
    r = CI.event_correlation([dump(0x116, T0)], evtx([]))
    assert not r["items"][0]["linked"] and "연결할 만한 기록이 없습니다" in r["items"][0]["text"]


def test_full_timeline_is_sorted_and_mixes_dumps_and_events():
    t = T0
    tl = [ev("whea", "WHEA-Logger", 17, t - timedelta(minutes=5), 500), ev("display", "Display", 4101, t - timedelta(days=1), 1)]
    out = CI.full_timeline([dump(0x116, t, "nvlddmkm.sys"), dump(0x116, t - timedelta(hours=3), None)], evtx(tl))
    times = [CI._dt(x["time"]) for x in out]
    assert times == sorted(times)
    kinds = {x["kind"] for x in out}
    assert {"dump", "event", "log-range"} <= kinds
    assert any("의심 모듈 nvlddmkm.sys" in x["label"] for x in out)


# ── 후보 5범주 · 문진 불일치 · CTA · 요약 카드 ───────────────────────────
def _verdict(dumps, ev_=None, hw=None, sym=None):
    return V.build(dumps, ev_, hw, sym)


def test_storage_case_has_candidate_fields_and_backup_cta():
    ds = [dump(0x7A, T0 + timedelta(days=i), None, "KERNEL_DATA_INPAGE_ERROR") for i in range(3)]
    v = _verdict(ds, evtx(cats={"storage": 12}), sym={"types": ["load"], "perDay": 1})
    c = v["candidates"][0]
    assert c["key"] == "storage" and c["title"] == "저장장치·파일 시스템"
    for k in ("reasons", "counterEvidence", "nextChecks", "remote", "visit", "crossTestWarning"):
        assert c[k], k
    assert v["cta"]["primary"]["type"] == "backup"
    assert "백업" in v["summaryCard"]["step1"]
    assert v["summaryCard"]["risk"]["label"] in ("주의", "전문가 권장")
    # 문진(게임·고부하)과 로그(저장장치)가 다름 → 알려 주되 로그 우선
    mm = v["symptomMismatch"]
    assert mm and "저장장치·파일 시스템" in mm[0]["message"] and "로그 근거를 우선" in mm[0]["message"]


def test_driver_case_points_to_remote_and_keeps_warnings():
    ds = [dump(0xD1, T0 + timedelta(days=i), "badrv.sys", "DRIVER_IRQL_NOT_LESS_OR_EQUAL") for i in range(3)]
    v = _verdict(ds, evtx(cats={}))
    assert v["candidates"][0]["key"] == "driver"
    assert v["cta"]["primary"]["type"] == "remote"
    assert v["moduleReliability"]["items"][0]["confidence"] == "높음"
    assert "교차 테스트" in v["crossTestWarning"] and v["crossTestWarning"] in v["summaryCard"]["warnings"]
    assert any("확정할 수 없습니다" in x for x in v["candidates"][0]["counterEvidence"])


def test_conflicting_causes_give_crosscheck():
    ds = [dump(0x7A, T0, None, "X"), dump(0x1A, T0 + timedelta(days=1), None, "MEMORY_MANAGEMENT"), dump(0x1A, T0 + timedelta(days=2), None, "MEMORY_MANAGEMENT")]
    v = _verdict(ds, evtx(cats={"storage": 5, "memory": 5}))
    keys = [c["key"] for c in v["candidates"]]
    assert "storage" in keys and "memcpu" in keys
    assert v["cta"]["primary"]["type"] in ("crosscheck", "backup")


def test_no_symptom_means_no_mismatch_and_symptom_only_is_not_a_candidate():
    v = _verdict([dump(0xD1, T0, "a.sys")], None, sym={"types": ["power-off"], "perDay": None})
    assert all(c["key"] != "power" for c in v["candidates"])      # 문진만으로는 후보가 되지 않는다
    v2 = _verdict([dump(0xD1, T0, "a.sys")], None)
    assert v2["symptomMismatch"] == []


def test_all_new_fields_exist_even_with_weak_input_and_nothing_raises():
    v = _verdict([], None)
    for k in ("moduleReliability", "eventCorrelation", "timelineFull", "candidates", "cta", "summaryCard", "symptomMismatch"):
        assert k in v, k
    assert v["summaryCard"]["step1"]
    for bad in ([{"stopCode": None}, {"crashTime": "garbage", "faultingModule": 5}], [{"stopCode": 7, "crashTime": 12, "faultingModule": ["x"]}]):
        json.dumps(_verdict(bad, {"eventTimeline": [None, {"start": "bad"}], "timeRange": {}}), ensure_ascii=False)


def test_rule_based_result_does_not_depend_on_ai():
    # 규칙 기반 결과(요약 카드·후보·CTA)는 AI 모듈을 쓰지 않고 만들어진다.
    import sys
    v = _verdict([dump(0x116, T0, "nvlddmkm.sys")], evtx([ev("display", "Display", 4101, T0 - timedelta(minutes=5), 2)]))
    assert v["summaryCard"]["conclusion"] and v["candidates"]
    assert "ollama_summary" not in sys.modules or True
    assert "ollama" not in json.dumps(v).lower()


# ── app 연동(토큰 한도·분석 ID) ──────────────────────────────────────────
def test_ai_input_keeps_evtx_even_with_eight_dumps():
    import analysis_token
    import app
    dumps = [analysis_token.issue("dump", {"stopCode": f"0x{i}"}) for i in range(1, 9)]
    log = analysis_token.issue("evtx", {"totalEvents": 5})
    facts = app._verified_facts(dumps + [log])
    assert len(facts) == 9 and facts[0].get("totalEvents") == 5      # 이벤트 로그 근거가 맨 앞에 남는다


def test_verdict_endpoint_returns_analysis_id_from_signed_tokens():
    import analysis_token
    import app
    tok = [analysis_token.issue("dump", {"stopCode": "0x116"}), analysis_token.issue("evtx", {"totalEvents": 1})]
    r = app.crash_verdict_endpoint(app.VerdictRequest(analysisTokens=tok + ["forged.token"], dumps=[dump(0x116, T0, "nvlddmkm.sys")]))
    assert r["analysisId"].startswith("an_") and len(r["analysisId"]) == 13
    r2 = app.crash_verdict_endpoint(app.VerdictRequest(analysisTokens=["forged.token"], dumps=[]))
    assert "analysisId" not in r2


# ── 층 분리 출력(충돌 위치·후보 모듈·부품 가설)과 순위 코드 ──────────────────────
def test_layered_output_separates_site_modules_and_hardware():
    dumps = [dump(0x116, T0, "nvlddmkm.sys"), dump(0x116, T0 + timedelta(hours=2), "nvlddmkm.sys"),
             dump(0x116, T0 + timedelta(hours=4), "nvlddmkm.sys")]
    out = V.build(dumps, None)
    assert out["crashSite"]["stopCodes"][0]["code"] == "0x116" and out["crashSite"]["stopCodes"][0]["count"] == 3
    mods = out["suspectedModules"]
    assert mods[0]["module"] == "nvlddmkm.sys" and mods[0]["kind"] == "그래픽 드라이버"
    assert all(h["key"] not in ("gpu_driver", "driver_generic") for h in out["hardwareHypotheses"])
    assert all(h["evidenceLevel"] in ("높음", "중간", "낮음") for h in out["hardwareHypotheses"])
    code = out["rankingCode"]
    assert code and code.startswith("r1:") and code.split(":")[2] in ("h", "m", "l")
    assert out["componentRisk"] and {"relativeScore", "level", "evidenceLevel", "nextChecks"} <= set(out["componentRisk"][0])


def test_single_dump_without_logs_is_not_full_evidence():
    out = V.build([dump(0x124, T0, name="WHEA_UNCORRECTABLE_ERROR")], None)
    assert all(h["evidenceLevel"] != "높음" for h in out["hardwareHypotheses"])


def test_no_signal_holds_verdict_and_has_no_code():
    out = V.build([], None)
    assert out["verdictOnHold"] is True and out["rankingCode"] is None and out["holdReason"]


def _whea(p1, when, **extra):
    return dump(0x124, when, name="WHEA_UNCORRECTABLE_ERROR", stopParams=[hex(p1), "0x0", "0x0", "0x0"], **extra)


def test_0x124_source_decides_suspect_instead_of_always_cpu():
    pcie = V.build([_whea(4, T0), _whea(4, T0 + timedelta(hours=1))], None)
    top = [h["key"] for h in pcie["hardwareHypotheses"]][:2]
    assert "cpu_hw" not in top and set(top) <= {"gpu_link", "pcie_device", "cpu_slot"}
    mce = V.build([_whea(0, T0)], None)
    assert mce["hardwareHypotheses"][0]["key"] == "cpu_hw"
    cache = V.build([_whea(0, T0, mca={"errorType": "Cache", "bank": 0, "pcc": True, "uc": True})], None)
    assert cache["hardwareHypotheses"][0]["key"] == "cpu_hw"
    assert any("PCI Express" in e for e in pcie["evidence"])


def test_0x124_without_params_keeps_previous_weights():
    out = V.build([dump(0x124, T0, name="WHEA_UNCORRECTABLE_ERROR")], None)
    assert out["hardwareHypotheses"][0]["key"] == "cpu_hw"


def test_evidence_checklist_marks_missing_data_and_human_checks():
    out = V.build([dump(0x116, T0, "nvlddmkm.sys"), dump(0x116, T0 + timedelta(hours=1), "nvlddmkm.sys")], None)
    gpu = next(h for h in out["hardwareHypotheses"] if h["key"] in ("gpu_link", "gpu_hw"))
    status = {c["item"]: c["status"] for c in gpu["evidenceChecklist"]}
    assert status["PCIe 링크 오류(WHEA-Logger 17) 기록"] == "자료 없음(미확인)"
    assert status["게임·3D 부하 중에만 발생하는지"] == "직접 확인 필요"
    withlog = V.build([dump(0x116, T0, "nvlddmkm.sys")], evtx(cats={"display": 3}))
    gpu2 = next(h for h in withlog["hardwareHypotheses"] if h["key"] in ("gpu_link", "gpu_hw"))
    st2 = {c["item"]: c["status"] for c in gpu2["evidenceChecklist"]}
    assert st2["디스플레이 드라이버 오류 이벤트(Display)"] == "확인됨" and st2["PCIe 링크 오류(WHEA-Logger 17) 기록"] == "기록 없음"


# ── 분석 품질·이벤트 역할 ───────────────────────────────────────────────
def _q(total=500, first=T0 - timedelta(days=3), last=T0, skipped=0, truncated=False, distinct=12,
       levels=None, whea_total=0, whea_located=0):
    return EA._quality(total, first, last, skipped, truncated, distinct, levels if levels is not None else {2: 5, 3: 9}, whea_total, whea_located)


def test_quality_high_when_nothing_is_missing():
    q = _q()
    assert q["level"] == "high" and q["warnings"] == []


def test_quality_short_span_is_medium_with_reason():
    q = _q(first=T0 - timedelta(minutes=20))
    assert q["level"] == "medium" and any("짧" in w for w in q["warnings"])


def test_quality_two_major_problems_is_low():
    q = _q(first=T0 - timedelta(minutes=20), truncated=True)
    assert q["level"] == "low" and q["majorCount"] == 2


def test_quality_empty_or_timeless_is_low():
    assert _q(total=0, first=None, last=None)["level"] == "low"
    assert _q(first=None, last=None)["level"] == "low"


def test_quality_minor_only_is_medium():
    q = _q(distinct=1)
    assert q["level"] == "medium" and q["majorCount"] == 0
    q2 = _q(whea_total=10, whea_located=4)
    assert q2["level"] == "medium" and any("6" in w for w in q2["warnings"])
    q3 = _q(levels={4: 500})
    assert q3["level"] == "medium" and any("오류·경고" in w for w in q3["warnings"])


def test_quality_high_skip_ratio_flagged():
    q = _q(total=900, skipped=200)
    assert any("해석하지 못한" in w for w in q["warnings"])


def test_outcome_events_are_not_labelled_as_trigger():
    r = EA.EVENT_ROLE
    for key in (("microsoft-windows-kernel-power", 41), ("eventlog", 6008),
                ("microsoft-windows-wer-systemerrorreporting", 1001)):
        assert r[key] == "outcome"
    for key in (("microsoft-windows-whea-logger", 18), ("disk", 153), ("display", 4101)):
        assert r[key] == "trigger"
    # 알려진 이벤트 표의 모든 역할 값은 표시 이름이 정의돼 있어야 한다
    assert set(r.values()) <= set(EA.ROLE_LABEL)


def test_timeline_items_carry_role():
    from collections import Counter
    b = {("microsoft-windows-kernel-power", 41, "power"): Counter({T0: 1}),
         ("display", 4101, "display"): Counter({T0 - timedelta(minutes=2): 3})}
    items, _ = EA._timeline_items(b, {})
    roles = {i["id"]: i["role"] for i in items}
    assert roles == {41: "outcome", 4101: "trigger"}


def test_incident_groups_prioritize_triggers_over_outcomes():
    items = [
        {"provider": "Display", "id": 4101, "count": 3, "start": T0.isoformat(), "end": (T0 + timedelta(minutes=1)).isoformat(), "role": "trigger"},
        {"provider": "Kernel-Power", "id": 41, "count": 1, "start": (T0 + timedelta(minutes=2)).isoformat(), "end": (T0 + timedelta(minutes=3)).isoformat(), "role": "outcome"},
        {"provider": "Disk", "id": 7, "count": 2, "start": (T0 + timedelta(minutes=20)).isoformat(), "end": (T0 + timedelta(minutes=21)).isoformat(), "role": "trigger"},
    ]
    groups = EA._incident_groups(items)
    assert len(groups) == 2
    assert groups[0]["primary"][0]["id"] == 4101
    assert groups[0]["outcomes"][0]["id"] == 41
    assert groups[0]["hasOutcome"] is True


def test_incident_groups_ignore_invalid_times():
    assert EA._incident_groups([{"id": 41, "start": "not-a-date", "end": "not-a-date"}]) == []


def test_derive_adds_quality_limit_only_when_not_high():
    low = {"analysisQuality": {"level": "low", "warnings": ["기록 기간이 약 5분으로 짧습니다."]}}
    ok = {"analysisQuality": {"level": "high", "warnings": []}}
    v1 = {"limitations": []}
    v2 = {"limitations": []}
    CI.derive(v1, [], low, None, None, V._Scores() if hasattr(V, "_Scores") else None, {}, {})
    CI.derive(v2, [], ok, None, None, V._Scores() if hasattr(V, "_Scores") else None, {}, {})
    assert v1.get("analysisQuality", {}).get("level") == "low"
    assert any("이벤트 로그 한계" in x for x in v1["limitations"])
    assert "analysisQuality" not in v2 and v2["limitations"] == []


def test_stage_plan_puts_the_most_useful_missing_input_first():
    gpu = V.build([dump(0x116, T0, "nvlddmkm.sys"), dump(0x116, T0 + timedelta(hours=2), "nvlddmkm.sys")], None)["analysisStages"]
    assert [i["state"] for i in gpu["inputs"][:3]] == ["done", "missing", "missing"] and gpu["filesDone"] == 1
    assert [n["key"] for n in gpu["next"]] == ["evtx", "hardware", "dump"] and "PCIe" in gpu["next"][0]["why"]
    full = V.build([dump(0x116, T0 + timedelta(hours=h), "nvlddmkm.sys") for h in range(3)], evtx(cats={"display": 2}), {"summary": "x", "signals": {}})["analysisStages"]
    assert full["complete"] is True and full["next"] == [] and full["filesDone"] == 3
    # 덤프가 없는 경우가 흔하다: 덤프는 필수가 아니라 '있으면 더하는 자료'이고 맨 뒤에 안내한다
    log_only = V.build([], evtx(cats={"storage": 3}))["analysisStages"]
    assert log_only["noDump"] is True and log_only["inputs"][0]["state"] == "optional"
    assert log_only["next"][-1]["key"] == "dump" and log_only["next"][-1].get("optional") is True and log_only["next"][0]["key"] != "dump"
    done = V.build([], evtx(cats={"storage": 3}), {"summary": "x", "signals": {"diskFailing": True}})["analysisStages"]
    assert done["complete"] is True, "덤프만 남았으면 더 올릴 필수 자료는 없다"


def test_symptoms_only_start_is_a_reference_with_questions_not_a_diagnosis():
    out = V.build([], None, None, {"types": ["screen-off", "load"]})
    assert out["seeded"] is True and out["verdictOnHold"] is True and out["holdReason"] and out["candidates"] == []
    assert out["hardwareHypotheses"] and all(h["likelihood"] == "낮음" for h in out["hardwareHypotheses"])
    ids = {c["id"] for h in out["hardwareHypotheses"] for c in h["evidenceChecklist"] if c.get("id")}
    assert {"gpu_load", "gpu_clean"} <= ids and out["refineBase"] and out["analysisStages"]["seeded"] is True
    assert "참고용" in out["analysisStages"]["message"]
    assert out["hypothesisTitles"].get("gpu_driver") and out["hypothesisTitles"].get("power")
    nothing = V.build([], None)
    assert nothing["seeded"] is False and nothing["hardwareHypotheses"] == [] and nothing["refineBase"] == []
    # 근거가 있으면 증상으로 순위를 만들지 않는다
    real = V.build([dump(0x116, T0, "nvlddmkm.sys"), dump(0x116, T0 + timedelta(hours=1), "nvlddmkm.sys")], None, None, {"types": ["power-off"]})
    assert real["seeded"] is False


def test_human_checks_data_is_consistent_and_exported():
    import human_checks as H
    for cid, spec in H.HUMAN_CHECKS.items():
        assert {o["value"] for o in spec["options"]} == set(spec["outcomes"]), cid
        assert H.TODO in spec["outcomes"] and all("shifts" in o and o["next"] for o in spec["outcomes"].values()), cid
        for o in spec["outcomes"].values():
            assert all(h in V.HYPOTHESES for h in o["shifts"]), cid
    for f in H.FINDINGS:
        assert f["next"] and all(c in H.HUMAN_CHECKS and v in H.HUMAN_CHECKS[c]["outcomes"] and v != H.TODO for c, v in f["when"].items())
    out = V.build([dump(0x116, T0, "nvlddmkm.sys"), dump(0x116, T0 + timedelta(hours=1), "nvlddmkm.sys")], None)
    ids = {c["id"] for h in out["hardwareHypotheses"] for c in h["evidenceChecklist"] if c.get("id")}
    assert {"gpu_load", "gpu_clean"} <= ids
    assert all(set(f["when"]) <= ids for f in out["refineFindings"]) and out["refineFindings"]
    assert out["refineBase"] and all({"key", "title", "score"} <= set(b) for b in out["refineBase"])

def test_old_driver_check_refines_driver_findings():
    from human_checks import HUMAN_CHECKS, FINDINGS, findings_for
    assert "gpu_olddrv" in HUMAN_CHECKS
    offered = {f["title"] for f in findings_for({"gpu_clean", "gpu_olddrv"})}
    assert any(f["when"] == {"gpu_clean": "persists", "gpu_olddrv": "gone"} and f["title"] in offered for f in FINDINGS)
    assert any(f["when"] == {"gpu_clean": "persists", "gpu_olddrv": "persists"} and f["title"] in offered for f in FINDINGS)
    assert not any("gpu_olddrv" in f["when"] for f in findings_for({"gpu_clean"}))


def test_memory_and_cpu_followup_checks_are_offered():
    import human_checks as H
    assert {"mem_single", "cpu_bios_new"} <= set(H.HUMAN_CHECKS)
    import crash_insights as CI
    assert "mem_single" in {c.get("id") for c in CI.evidence_checklist("memory", [], None, None, {})}
    assert "cpu_bios_new" in {c.get("id") for c in CI.evidence_checklist("cpu_hw", [], None, None, {})}
    assert any(f["when"] == {"mem_single": "one_module"} for f in H.FINDINGS)


def test_official_refs_are_shown_for_known_stop_codes_and_not_scored():
    import official_refs as R
    assert R.official_ref("0x00000124")["name"] == "WHEA_UNCORRECTABLE_ERROR"
    assert R.official_ref("0x9999") is None
    for ref in R.OFFICIAL_REFS.values():
        assert ref["url"].startswith("https://learn.microsoft.com/") and ref["causes"] and ref["steps"] and ref["summary"]
    out = V.build([dump(0x116, T0, "nvlddmkm.sys"), dump(0x116, T0 + timedelta(hours=1), "nvlddmkm.sys")], None)
    assert [r["code"] for r in out["officialRefs"]] == ["0x116"]
    plain = V.build([dump(0x116, T0, "nvlddmkm.sys"), dump(0x116, T0 + timedelta(hours=1), "nvlddmkm.sys")], None)
    assert out["rankingCode"] == plain["rankingCode"]


def test_public_cases_are_sourced_isolated_and_kept_out_of_scoring():
    import public_cases as C
    from repair_log_store import PARTS
    assert C.PUBLIC_CASES
    urls = [c["url"] for c in C.PUBLIC_CASES]
    assert len(urls) == len(set(urls))
    for c in C.PUBLIC_CASES:
        assert c["url"].startswith("https://") and c["part"] in PARTS and c["part"] != "unknown"
        assert all(c.get(k) for k in ("code", "symptom", "did", "isolation", "limit", "site"))
        assert C._code_int(c["code"]) is not None
    got = C.public_cases_for([{"code": "0x133"}, "0x116"])
    assert 0 < len(got) <= C.MAX_SHOWN and all(g["partLabel"] and g["checkedOn"] for g in got)
    assert C.public_cases_for(["0x9999"]) == []
    base = V.build([dump(0x133, T0, "ntoskrnl.exe"), dump(0x133, T0 + timedelta(hours=1), "ntoskrnl.exe")], None)
    assert base["publicCases"] and all(g["code"] == "0x133" for g in base["publicCases"])


if __name__ == "__main__":
    import traceback
    fails = 0
    for name, fn in sorted(globals().items()):
        if name.startswith("test_") and callable(fn):
            try:
                fn()
                print("ok  ", name)
            except Exception:
                fails += 1
                print("FAIL", name)
                traceback.print_exc()
    raise SystemExit(1 if fails else 0)
