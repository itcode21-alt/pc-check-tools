"""부품 교체·검사 결과, HWiNFO 기록, CPU 알려진 결함, CPU·보드 구분, A/S 안내 테스트."""
from datetime import datetime, timedelta, timezone

import cpu_board
import cpu_known_issues as K
import crash_verdict as V
import hwinfo_logs
import part_swaps as P

KST = timezone(timedelta(hours=9))


def _evtx_cuts(times_kst, up=30.0):
    cuts = []
    for t in times_kst:
        u = t.replace(tzinfo=KST).astimezone(timezone.utc)
        cuts.append({"time": u.isoformat(), "loggedAt": u.isoformat(), "kind": "power-cut", "code": None, "uptimeMinutes": up, "precursors": {}})
    return {
        "shutdownSummary": {"count": len(cuts), "kinds": {"power-cut": len(cuts)}, "spanDays": 2, "perDay": len(cuts) / 2, "withPrecursor": {}},
        "shutdowns": cuts, "totalEvents": 800, "distinctProviders": 30,
        "timeRange": {"start": cuts[0]["time"], "end": (datetime.fromisoformat(cuts[-1]["time"]) + timedelta(hours=1)).isoformat()},
    }


CUTS = [datetime(2026, 12, 7, h) for h in (10, 13, 15, 20, 23)] + [datetime(2026, 12, 8, h) for h in (9, 14, 16, 21)]


def test_normalize_keeps_only_known_parts_and_results():
    out = P.normalize([{"part": "psu", "result": "repeated", "date": "2026-12-07T22:00"}, {"part": "psu", "result": "bogus"},
                       {"part": "memtest", "result": "ok"}, {"part": "toaster", "result": "repeated"}, "x"])
    assert [(s["part"], s["result"]) for s in out] == [("psu", "repeated"), ("memtest", "ok")]
    assert out[0]["date"].utcoffset() == timedelta(hours=9)     # 시간대 없는 날짜는 한국 시간
    assert P.normalize("not a list") == []


def test_josa_follows_final_consonant():
    assert P.josa("콘센트·멀티탭·전원 케이블", "을", "를").endswith("케이블을")
    assert P.josa("메모리(RAM)", "을", "를").endswith("를")
    assert P.josa("메인보드", "이", "가").endswith("가")


def test_swaps_and_memtest_point_to_board_and_recommend_service():
    ev = _evtx_cuts(CUTS)
    sy = {"types": ["power-off"], "cpuModel": "Intel Core i5-12400F", "boardModel": "ASUS PRIME H610M-CS D4",
          "swaps": [{"part": "psu", "result": "repeated", "date": "2026-12-07T21:00"},
                    {"part": "gpu", "result": "repeated", "date": "2026-12-08T20:00"},
                    {"part": "memtest", "result": "ok"}]}
    v = V.build([], ev, None, sy)
    keys = [s["key"] for s in v["scores"]]
    assert keys[0] == "cpu_hw" and keys.index("power_ext") < keys.index("power")
    assert "남은 후보는 CPU·메인보드" in v["headline"]
    assert v["cpuVsBoard"]["lean"] == "board"
    adv = v["serviceAdvice"]
    assert adv["ready"] and adv["part"] == "메인보드" and "A/S" in adv["text"]
    assert any("파워(전원공급장치): 바꿔도 반복" in h for h in adv["handoff"])
    assert "메인보드" in v["summaryCard"]["ifRepeats"] and "A/S" in v["summaryCard"]["ifRepeats"]
    assert v["knownIssues"]["issues"] == [] and any("i5-12400F" in e for e in v["evidence"])
    assert any(s["part"] == "panel" and s["result"] is None for s in v["swapChecklist"])
    assert v["context"]["hasSwaps"] is True
    assert any("추정값" in t for t in v["limitations"])


def test_resolved_swap_names_the_old_part_for_service():
    ev = _evtx_cuts(CUTS[:6])
    sy = {"swaps": [{"part": "psu", "result": "resolved", "date": "2026-12-08T09:30"}]}
    v = V.build([], ev, None, sy)
    assert v["scores"][0]["key"] == "power"
    assert v["serviceAdvice"]["ready"] and "원래 쓰던 파워" in v["serviceAdvice"]["text"]
    assert any("재발이 없었습니다" in e for e in v["evidence"])


def test_resolved_swap_contradicted_by_later_crashes_is_flagged():
    ev = _evtx_cuts(CUTS)
    v = V.build([], ev, None, {"swaps": [{"part": "psu", "result": "resolved", "date": "2026-12-07T12:00"}]})
    assert any("다시 확인해 주세요" in e for e in v["evidence"])


def test_without_swaps_service_is_not_recommended_on_weak_evidence():
    ev = _evtx_cuts(CUTS[:2])
    v = V.build([], ev, None, {"types": ["power-off"]})
    adv = v.get("serviceAdvice")
    assert adv is None or not adv["ready"]


def test_known_issue_data_matches_desktop_models_only():
    ids = lambda c, b="": [i["id"] for i in K.check(c, b)["issues"]]
    assert ids("13th Gen Intel(R) Core(TM) i9-13900K") == ["intel-13-14-vmin"]
    assert ids("Intel Core i5-14400F") == ["intel-13-14-vmin"]
    assert ids("Intel Core i7-13700H") == []          # 모바일은 대상 아님
    assert ids("Intel Core i5-12400F") == []
    assert ids("AMD Ryzen 7 7800X3D 8-Core Processor") == ["amd-ryzen-7000-soc"]
    assert ids("AMD Ryzen 7 7840HS") == []
    assert ids("AMD Ryzen 7 9800X3D", "ASRock X870 Steel Legend WiFi") == ["asrock-am5-ryzen-9000"]
    assert ids("AMD Ryzen 7 9800X3D", "ASUS TUF GAMING B850-PLUS") == []
    for it in K.ISSUES:
        assert it["sources"] and all(s["url"].startswith("https://") for s in it["sources"])
        assert it["status"] in ("official", "reported") and it["signal"] in ("cpu", "board", "both", "weak")


def test_known_issue_raises_cpu_side():
    ev = _evtx_cuts(CUTS)
    known = K.check("Intel Core i9-14900K")
    r = cpu_board.assess([], ev, [], known, None, ["cpu_hw"])
    assert r["lean"] in ("cpu", "unknown") and any("결함 모델" in x for x in r["reasons"]["cpu"])


def test_cpu_test_error_points_to_cpu():
    sw = P.normalize([{"part": "cputest", "result": "error"}])
    r = cpu_board.assess([], _evtx_cuts(CUTS), sw, None, None, ["cpu_hw"])
    assert r["lean"] == "cpu"


def test_hwinfo_idle_cuts_lower_thermal_and_note_time_gap():
    ev = _evtx_cuts(CUTS)
    logs = [{"start": "2026-12-08T09:10:00", "end": (c + timedelta(minutes=40)).isoformat(), "abrupt": True,
             "last": {"cpuW": 6, "cpuTemp": 22, "gpuW": 5, "gpuTemp": 26, "v12": 11.6, "v5": 5.4}, "min12": 10.75}
            for c in CUTS[:3]]
    logs.append({"end": "2026-12-07T21:48:00", "abrupt": False, "cpuModel": "Intel Core i5-12400F",
                 "boardModel": "ASUS PRIME H610M-CS D4", "gpuModel": "NVIDIA GeForce RTX 3050 6GB", "last": {}})
    v = V.build([], ev, None, {"types": ["power-off"], "hwinfo": logs})
    s = v["hwinfoSummary"]
    assert s["abrupt"] == 3 and s["idleCuts"] == 3 and s["models"]["cpu"] == "Intel Core i5-12400F"
    text = " ".join(v["evidence"])
    assert "부하·온도가 낮았습니다" in text and "11.4V" in text
    assert any("최대 40분 늦습니다" in t for t in v["limitations"])
    assert v["knownIssues"]["cpu"] == "Intel Core i5-12400F"      # HWiNFO 그룹 줄에서 읽은 모델 사용


def test_hwinfo_normalize_rejects_bad_values():
    out = hwinfo_logs.normalize([{"end": "nope"}, {"end": "2026-12-08T10:00:00", "last": {"cpuW": "6"}, "min12": True}, 3])
    assert len(out) == 1 and out[0]["last"]["cpuW"] is None and out[0]["min12"] is None


def test_early_power_cut_without_dump_failure_stays_a_power_cut():
    ev = _evtx_cuts(CUTS[:4], up=0.5)
    v = V.build([], ev)
    text = " ".join(v["evidence"])
    assert "실제 가동 시간은 이보다 길 수 있고" in text
    assert "power" in [s["key"] for s in v["scores"]]


def test_garbage_symptoms_do_not_crash():
    for sy in ({"swaps": "x", "hwinfo": {"a": 1}, "cpuModel": 5}, {"swaps": [None, {"part": 1}]}, {}):
        V.build([], _evtx_cuts(CUTS[:3]), {"summary": "x"}, sy)


def _dump(code, t_kst, params=None, mca=None):
    return {"stopCode": hex(code), "crashTime": t_kst.replace(tzinfo=KST).astimezone(timezone.utc).isoformat(), "uptimeMinutes": 60,
            "stopParams": params or [], "mca": mca, "cpuCount": 12}


def test_minidumps_with_swaps_point_to_cpu_and_list_dumps_for_service():
    # 0x124 머신 체크(CPU 캐시 오류) 덤프 + 파워·메모리 교체해도 반복 → CPU 쪽, A/S 접수 내용에 덤프 요약 포함
    dumps = [_dump(0x124, c, ["0x0", "0x0", "0xbe000000", "0x800400"], {"errorType": "Cache"}) for c in CUTS[3:7]]
    ev = _evtx_cuts(CUTS)
    sy = {"swaps": [{"part": "psu", "result": "repeated", "date": "2026-12-07T21:00"}, {"part": "memory", "result": "repeated"},
                    {"part": "memtest", "result": "ok"}], "cpuModel": "Intel Core i7-14700K"}
    v = V.build(dumps, ev, None, sy)
    assert v["scores"][0]["key"] == "cpu_hw"
    assert v["cpuVsBoard"]["lean"] == "cpu"
    adv = v["serviceAdvice"]
    assert adv["ready"] and adv["part"] == "CPU"
    assert any(h.startswith("블루스크린 덤프 4개: 0x124 4개") for h in adv["handoff"])
    assert any("교체 뒤 크래시" in e for e in v["evidence"])       # 덤프 시각도 교체 날짜와 대조
    assert v["knownIssues"]["issues"][0]["id"] == "intel-13-14-vmin"


def test_checklist_shown_even_without_log_evidence():
    # 증상만 고른 경우에도 '해 볼 교체·검사' 질문이 나와야 결과 화면에서 바로 답할 수 있다.
    v = V.build([], None, None, {"types": ["power-off"]})
    parts = [x["part"] for x in v["swapChecklist"]]
    assert "psu" in parts and "outlet" in parts
    v = V.build([], None, None, {"types": ["power-off"], "swaps": [{"part": "gpu", "result": "repeated"}]})
    assert any(x["part"] == "gpu" and x["result"] == "repeated" for x in v["swapChecklist"])


def test_software_tests_come_before_swaps_and_shift_scores():
    # 파워를 뺀 부품은 바꾸기 전에 소프트웨어로 먼저 검사해 보게 한다: 같은 부품이면 검사가 교체보다 앞에 온다.
    v = V.build([], None, None, {"types": ["power-off"]})
    parts = [x["part"] for x in v["swapChecklist"]]
    if "gpu" in parts:
        assert "gputest" in parts and parts.index("gputest") < parts.index("gpu")
    sw = P.normalize([{"part": "gputest", "result": "error"}, {"part": "temptest", "result": "ok"}, {"part": "systest", "result": "ok"}])
    assert {s["part"] for s in sw} == {"gputest", "temptest", "systest"}

    class S:
        def __init__(self):
            self.score = {"gpu_hw": 1.0, "thermal": 1.0, "power": 1.0}
            self.reasons = {k: [] for k in self.score}

        def add(self, h, v, kind, reason):
            self.score[h] = self.score.get(h, 0) + v
            self.reasons.setdefault(h, []).append(reason)

    sc, ev = S(), []
    P.apply(sc, sw, None, [], ev, [])
    assert sc.score["gpu_hw"] > 1.0 and sc.score["thermal"] < 1.0
    assert any("파워" in e for e in ev if "그래픽카드 부하 테스트" in e)   # 테스트 중 꺼짐은 파워일 수 있다는 주의


def test_answered_swaps_are_not_repeated_in_steps_or_remaining_candidates():
    # 콘센트·전원 버튼 배선까지 바꿔도 반복되면 '남은 후보'에 다시 넣지 않고, 이미 해 본 점검은 점검 순서에서 뺀다.
    ev = _evtx_cuts(CUTS)
    done = ["psu", "gpu", "memory", "outlet", "panel", "cooling"]
    sy = {"types": ["power-off"], "swaps": [{"part": p, "result": "repeated"} for p in done]
          + [{"part": "gputest", "result": "ok"}, {"part": "memtest", "result": "ok"}]}
    v = V.build([], ev, None, sy)
    assert "남은 후보는 CPU·메인보드입니다" in v["headline"]
    assert "파워 바깥쪽 전원(" not in v["headline"]
    steps = " ".join(v["steps"])
    assert "F_PANEL" not in steps and "벽면 콘센트에 직접" not in steps and "케이스 밖(박스 위)" not in steps
    assert any("CPU 진단 도구" in t for t in v["steps"])        # 아직 안 한 검사는 남긴다
    assert all(s["share"] >= 1 for s in v["scores"])


def test_only_outlet_tested_keeps_panel_as_remaining_candidate():
    ev = _evtx_cuts(CUTS)
    sy = {"types": ["power-off"], "swaps": [{"part": "psu", "result": "repeated"}, {"part": "gpu", "result": "repeated"},
                                            {"part": "outlet", "result": "repeated"}, {"part": "memtest", "result": "ok"}]}
    v = V.build([], ev, None, sy)
    if "남은 후보는" in v["headline"]:
        assert "파워 바깥쪽 전원(케이스 전원 버튼 배선)" in v["headline"]
    assert "벽면 콘센트에 직접" not in " ".join(v["steps"])


def test_drop_answered_steps_needs_both_parts_for_cross_test():
    cross = "같은 소켓의 다른 메인보드에 CPU를 옮기거나, 다른 CPU를 이 보드에 꽂아 교차 테스트합니다."
    assert V.drop_answered_steps([cross, "x"], [{"part": "cpu", "result": "repeated"}]) == [cross, "x"]
    assert V.drop_answered_steps([cross, "x"], [{"part": "cpu", "result": "repeated"}, {"part": "board", "result": "repeated"}]) == ["x"]
    assert V.drop_answered_steps(["[함께 확인 · 외부 전원] 멀티탭을 빼고 벽면 콘센트에 직접 꽂고"], [{"part": "outlet", "result": "repeated"}]) == \
        ["[함께 확인 · 외부 전원] 멀티탭을 빼고 벽면 콘센트에 직접 꽂고"]     # 전부 빠지면 원래 목록 유지


def test_shutdown_counts_explain_the_difference_between_total_and_power_cuts():
    # '블루스크린 없이 꺼짐 24회'와 '예기치 않은 종료 25회'가 함께 나올 때, 빠진 1회가 무엇인지 밝힌다.
    ev = _evtx_cuts(CUTS)
    ev["shutdownSummary"].update({"count": 25, "kinds": {"power-cut": 23, "unknown": 1, "power-button": 1}})
    v = V.build([], ev, None, {"types": ["power-off"], "swaps": [{"part": "psu", "result": "repeated"}, {"part": "gpu", "result": "repeated"}]})
    assert "24회(예기치 않은 종료 25회 중 전원 버튼 강제 종료 1회는 제외)" in v["powerOffFollowup"]["reason"]
    lines = v["serviceAdvice"].get("handoff") or []
    assert any("예기치 않은 종료 25회(블루스크린 없이 전원 차단 23회" in h and "전원 버튼 강제 종료 1회" in h for h in lines)


# ── 여러 부품을 연달아 바꾼 경우: 앞선 교체에서 이미 멎었다면 뒤의 교체는 원인으로 세지 않는다 ──
def _swaps(*items):
    return P.normalize([{"part": p, "result": "resolved", "date": d} for p, d in items])


def test_later_swap_is_not_credited_when_symptom_already_stopped_after_earlier_swap():
    ev = _evtx_cuts(CUTS)                       # 12/07~12/08 크래시, 이후 없음
    sw = _swaps(("board", "2026-12-12"), ("cpu", "2026-12-14"))
    sup = P.superseded(sw, ev, [])
    assert set(sup) == {"cpu"} and sup["cpu"]["part"] == "board"
    cb = cpu_board.assess([], ev, sw, {}, None, ["cpu_hw"])
    assert cb["lean"] == "board"                # 보드 교체만 점수에 들어감(4.0 vs 0)
    assert cb["cpu"] == 0 and cb["board"] >= 4


def test_swap_after_a_crash_is_still_credited():
    ev = _evtx_cuts(CUTS + [datetime(2026, 12, 13, 9)])          # 보드 교체 뒤에도 크래시가 있었다
    sw = _swaps(("board", "2026-12-12"), ("cpu", "2026-12-14"))
    assert P.superseded(sw, ev, []) == {}


def test_short_gap_between_swaps_is_not_enough_to_decide():
    ev = _evtx_cuts(CUTS)
    sw = _swaps(("board", "2026-12-12T10:00"), ("cpu", "2026-12-12T20:00"))   # 10시간 차이
    assert P.superseded(sw, ev, []) == {}


def test_no_crashes_in_log_means_no_judgement():
    ev = {"shutdowns": [], "timeRange": {}}
    assert P.superseded(_swaps(("board", "2026-12-12"), ("cpu", "2026-12-14")), ev, []) == {}


def test_recurrence_rate_uses_the_period_it_was_actually_crashing():
    # 1.5일간 9번 꺼지고(하루 6회), 그 뒤 5일 쉬었다가 교체: 쉰 기간까지 나누면 빈도가 1.4회/일로 낮게 잡힌다.
    when = datetime(2026, 12, 14, tzinfo=KST)
    before = sorted(t.replace(tzinfo=KST) for t in CUTS)
    txt = P._no_recurrence_chance(before, when, before[0] - timedelta(hours=1), when + timedelta(days=2))
    assert "하루 약 6.0회" in txt


# ── 보드 +12V와 그래픽카드 12V 입력의 격차 ──
def _hw(end, mean12, gpu12, **kw):
    d = {"end": end, "abrupt": False, "last": {}, "min12": mean12 - 0.2, "mean12": mean12, "gpu12": gpu12}
    d.update(kw)
    return d


def test_board_only_low_12v_points_to_board_not_psu_and_notes_it_resolved_later():
    ev = _evtx_cuts(CUTS)
    logs = [_hw("2026-12-08T10:00:00", 11.6, 12.3), _hw("2026-12-14T10:00:00", 12.0, 11.95)]
    v = V.build([], ev, None, {"types": ["power-off"], "hwinfo": logs})
    text = " ".join(v["evidence"])
    assert "보드 +12V가 같은 PC의 그래픽카드 12V 입력보다 평균 0.7~0.7V 낮게" in text
    assert "파워 출력 저하보다 보드의" in text and "이후 기록 1개에서는 격차가" in text and "단일 PC 관찰" in text
    assert v["hwinfoSummary"]["v12Gap"]["bigFiles"] == 1 and v["hwinfoSummary"]["v12Gap"]["resolvedLater"] is True


def test_both_rails_low_is_not_read_as_board_gap():
    # 보드와 그래픽카드가 함께 낮으면 파워 출력 저하이므로 격차(보드 쪽) 근거로 쓰지 않는다.
    v = V.build([], _evtx_cuts(CUTS), None, {"types": ["power-off"], "hwinfo": [_hw("2026-12-08T10:00:00", 11.0, 11.3)]})
    assert "그래픽카드 12V 입력보다" not in " ".join(v["evidence"])
    v2 = V.build([], _evtx_cuts(CUTS), None, {"types": ["power-off"], "hwinfo": [dict(_hw("2026-12-08T10:00:00", 11.5, 12.3), mean12=None)]})
    assert v2["hwinfoSummary"]["v12Gap"] is None             # 평균을 못 읽은 기록은 비교하지 않는다


def test_small_gap_adds_no_evidence():
    v = V.build([], _evtx_cuts(CUTS), None, {"types": ["power-off"], "hwinfo": [_hw("2026-12-08T10:00:00", 12.0, 11.95)]})
    assert "그래픽카드 12V 입력보다" not in " ".join(v["evidence"])
    assert v["hwinfoSummary"]["v12Gap"]["bigFiles"] == 0


# ── 사내 사례 라이브러리(엔진만 저장소에 있고 사례 데이터는 서버 전용 파일) ──
import json

import case_library

SYN_SPEC = {"cases": [{
    "id": "syn-1", "n": 1, "title": "합성 사례", "tried": "(비공개)", "outcome": "합성 결과", "next": ["합성 확인 순서"],
    "lessons": ["합성 교훈"], "minHits": 4,
    "features": [
        {"id": "cuts", "required": True, "text": "종료 {value}회", "test": {"path": "evtx.shutdownSummary.count", "op": ">=", "value": 10}},
        {"id": "share", "required": True, "text": "전원 차단 비율 {value}",
         "ratio": {"num": ["evtx.shutdownSummary.kinds.power-cut", "evtx.shutdownSummary.kinds.power-button"], "den": "evtx.shutdownSummary.count", "op": ">=", "value": 0.9}},
        {"id": "nopre", "required": True, "text": "오류 기록 없음 {value}",
         "ratio": {"num": ["evtx.shutdownSummary.noPrecursor"], "den": "evtx.shutdownSummary.count", "op": ">=", "value": 0.9}},
        {"id": "up", "text": "가동 {value}분", "test": {"path": "evtx.shutdownSummary.medianUptimeMin", "op": "<=", "value": 30}},
        {"id": "gap", "text": "격차 기록 {value}개", "test": {"path": "hwinfo.v12Gap.bigFiles", "op": ">=", "value": 1}},
    ]}]}


def _use_library(monkeypatch, tmp_path, spec=SYN_SPEC):
    p = tmp_path / "lib.json"
    p.write_text(json.dumps(spec, ensure_ascii=False), encoding="utf-8")
    monkeypatch.setenv("CASE_LIBRARY_PATH", str(p))


def _shape_evtx(n=20, none=20, per_day=8.0, med=10.0, kinds=None):
    e = _evtx_cuts(CUTS)
    e["shutdownSummary"] = {"count": n, "kinds": kinds or {"power-cut": n}, "noPrecursor": none, "withPrecursor": {},
                            "spanDays": 9, "perDay": per_day, "medianUptimeMin": med, "activeDays": 2.0, "quietDays": 0}
    return e


def test_similar_case_is_shown_but_does_not_change_scores(monkeypatch, tmp_path):
    sym = {"types": ["power-off"], "hwinfo": [_hw("2026-12-08T10:00:00", 11.6, 12.3)]}
    _use_library(monkeypatch, tmp_path)
    with_case = V.build([], _shape_evtx(), None, sym)
    assert with_case["similarCases"] and with_case["similarCases"][0]["id"] == "syn-1"
    assert any("사내 사례 참고(같은 모양 1건)" in t and "1건뿐이라" in t for t in with_case["evidence"])
    _use_library(monkeypatch, tmp_path, {"cases": []})
    without = V.build([], _shape_evtx(), None, sym)
    assert with_case["scores"] == without["scores"] and with_case["confidence"] == without["confidence"]
    assert [c.get("title") for c in with_case["causes"]] == [c.get("title") for c in without["causes"]]


def test_case_needs_the_required_shape(monkeypatch, tmp_path):
    _use_library(monkeypatch, tmp_path)
    assert case_library.match(_shape_evtx(none=5), None) == []                       # 전조 있는 종료
    assert case_library.match(_shape_evtx(n=4, none=4), None) == []                  # 종료가 적음
    assert case_library.match(_shape_evtx(kinds={"bsod": 20}), None) == []           # 전원 차단이 아님
    assert case_library.match(_shape_evtx(med=90.0), None) == []                     # 필수 외 특징이 2개 미만
    assert case_library.match(None, None) == []
    assert len(case_library.match(_shape_evtx(), None)) == 1                          # 필수 3 + 가동시간 = 4 ≥ minHits


def test_missing_or_broken_library_never_blocks_analysis(monkeypatch, tmp_path):
    monkeypatch.setenv("CASE_LIBRARY_PATH", str(tmp_path / "nope.json"))
    assert case_library.match(_shape_evtx(), None) == []
    bad = tmp_path / "bad.json"
    bad.write_text("{not json", encoding="utf-8")
    monkeypatch.setenv("CASE_LIBRARY_PATH", str(bad))
    assert case_library.match(_shape_evtx(), None) == []
    assert V.build([], _shape_evtx(), None, {"types": ["power-off"]})["similarCases"] == []


def test_api_response_does_not_expose_library_text(monkeypatch, tmp_path):
    _use_library(monkeypatch, tmp_path)
    m = case_library.match(_shape_evtx(), {"v12Gap": {"bigFiles": 1, "max": 0.7}})[0]
    assert set(m) == {"id", "n", "title", "outcome", "matched", "next"}      # tried·lessons·전체 조건은 내보내지 않는다
    assert "합성 교훈" not in json.dumps(m, ensure_ascii=False) and "(비공개)" not in json.dumps(m, ensure_ascii=False)


def test_repository_ships_no_case_data():
    # 사례 데이터는 저장소에 없어야 한다: 코드에 하드코딩된 사례 목록이 없고, 데이터 폴더는 .gitignore 대상이다.
    import pathlib
    root = pathlib.Path(__file__).resolve().parent.parent
    assert "ai-service/data/" in (root / ".gitignore").read_text(encoding="utf-8")
    assert not hasattr(case_library, "CASES")
