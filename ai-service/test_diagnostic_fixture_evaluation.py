import diagnostic_fixture_evaluation as E


def test_sanitized_fixtures_load_without_identity_fields():
    cases = E.load_fixtures()
    assert len(cases) >= 2
    raw = " ".join(str(case) for case in cases)
    assert "computerName" not in raw and "serial" not in raw.lower() and "macAddress" not in raw


def test_fixture_evaluation_has_expected_metrics():
    report = E.evaluate_fixtures()
    assert report["metrics"]["caseCount"] >= 2
    assert report["metrics"]["top1"] == 1.0
    assert report["metrics"]["top3"] == 1.0
    assert report["metrics"]["holdAccuracy"] == 1.0
    assert report["metrics"]["averageMs"] >= 0
    assert report["metrics"]["privacyFindingCount"] == 0


def test_privacy_scanner_detects_identity_fields():
    assert "$.hardware.serial" in E.privacy_findings({"hardware": {"serial": "redacted"}})


def test_fixture_metrics_meet_ci_baseline():
    metrics = E.evaluate_fixtures()["metrics"]
    assert metrics["top1"] >= 0.80
    assert metrics["top3"] >= 0.95
    assert metrics["holdAccuracy"] == 1.0
