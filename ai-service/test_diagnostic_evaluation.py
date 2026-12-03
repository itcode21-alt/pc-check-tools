import diagnostic_evaluation as E


def test_evaluation_reports_expected_metrics_and_case_results():
    report = E.evaluate()
    assert report["metrics"]["caseCount"] == len(E.CASES)
    assert report["metrics"]["top3"] >= 0.5
    assert all({"id", "top", "top1", "top3", "holdOk"} <= set(item) for item in report["cases"])


def test_insufficient_evidence_case_stays_on_hold():
    result = next(item for item in E.evaluate()["cases"] if item["id"] == "insufficient-evidence")
    assert result["holdOk"] is True
    assert result["top"] == []
