"""합성 진단 케이스 평가 도구.

실제 사용자 파일을 저장하지 않고, 대표적인 증거 조합이 기대한 후보를
상위 순위에 올리는지 확인한다. 실행:
    PYTHONPATH=ai-service python3 -m diagnostic_evaluation
"""
from datetime import datetime, timezone
from typing import Any, Optional

import crash_verdict


T0 = datetime(2026, 1, 1, tzinfo=timezone.utc).isoformat()


def _dump(code: int, module: Optional[str] = None, name: str = "VIDEO_TDR_FAILURE", **extra: Any) -> dict:
    value = {"stopCode": hex(code), "stopCodeName": name, "crashTime": T0, "fileName": "synthetic.dmp", "cpuCount": 16}
    if module:
        value["faultingModule"] = module
    value.update(extra)
    return value


def _evtx(categories: dict, *, whea_devices: Optional[list] = None) -> dict:
    return {
        "timeRange": {"start": "2025-12-31T00:00:00+00:00", "end": "2026-01-02T00:00:00+00:00"},
        "eventTimeline": [], "categoryCounts": categories,
        "wheaDevices": whea_devices or [], "bugchecks": [], "kernelPower41": [],
        "analysisQuality": {"level": "high", "warnings": []},
    }


CASES = (
    {"id": "gpu-tdr", "dumps": [_dump(0x116, "nvlddmkm.sys")], "evtx": _evtx({"display": 3}), "expected": {"gpu_hw", "gpu_link", "gpu_driver"}},
    {"id": "gpu-pcie-link", "dumps": [_dump(0x116, "nvlddmkm.sys")], "evtx": _evtx({"display": 2, "gpu_link": 4}), "expected": {"gpu_link", "gpu_hw"}},
    {"id": "driver-irql", "dumps": [_dump(0xD1, "netflt.sys", name="DRIVER_IRQL_NOT_LESS_OR_EQUAL")], "evtx": _evtx({"driver": 3}), "expected": {"driver_generic", "memory"}},
    {"id": "storage-errors", "dumps": [], "evtx": _evtx({"storage": 4}), "expected": {"storage"}},
    {"id": "storage-crash", "dumps": [_dump(0x7A, name="KERNEL_DATA_INPAGE_ERROR")], "evtx": _evtx({"storage": 5}), "expected": {"storage"}},
    {"id": "whea-memory", "dumps": [_dump(0x124, name="WHEA_UNCORRECTABLE_ERROR", stopParams=["0x0", "0x0", "0x0", "0x0"])], "evtx": _evtx({"memory": 2}), "expected": {"cpu_hw", "memory"}},
    {"id": "whea-pcie", "dumps": [_dump(0x124, name="WHEA_UNCORRECTABLE_ERROR", stopParams=["0x4", "0x0", "0x0", "0x0"])], "evtx": _evtx({"gpu_link": 3}), "expected": {"gpu_link", "pcie_device", "cpu_slot"}},
    {"id": "power-instability", "dumps": [_dump(0x124, name="WHEA_UNCORRECTABLE_ERROR", stopParams=["0x0", "0x0", "0x0", "0x0"])], "evtx": _evtx({"power": 4, "thermal": 2}), "expected": {"power", "cpu_hw", "thermal"}},
    {"id": "mixed-evidence", "dumps": [_dump(0x116, "nvlddmkm.sys"), _dump(0x116, "nvlddmkm.sys")], "evtx": _evtx({"display": 4, "gpu_link": 3}), "expected": {"gpu_hw", "gpu_link"}},
    {"id": "insufficient-evidence", "dumps": [], "evtx": None, "expected": set(), "must_hold": True},
)


def evaluate(cases=CASES) -> dict:
    results = []
    top1 = top3 = 0
    scored_cases = 0
    hold_checks = hold_hits = 0
    for case in cases:
        verdict = crash_verdict.build(case["dumps"], case["evtx"])
        keys = [item["key"] for item in verdict.get("componentRisk", [])]
        expected = set(case.get("expected", set()))
        top1_hit = bool(expected and keys and keys[0] in expected)
        top3_hit = bool(expected and expected.intersection(keys[:3]))
        hold_ok = bool(case.get("must_hold")) == bool(verdict.get("verdictOnHold"))
        top1 += int(top1_hit)
        top3 += int(top3_hit)
        scored_cases += int(bool(expected))
        if "must_hold" in case:
            hold_checks += 1
            hold_hits += int(hold_ok)
        results.append({"id": case["id"], "top": keys[:3], "top1": top1_hit, "top3": top3_hit, "holdOk": hold_ok})
    total = len(results) or 1
    scored = scored_cases or 1
    return {"cases": results, "metrics": {"top1": round(top1 / scored, 3), "top3": round(top3 / scored, 3), "holdAccuracy": round(hold_hits / (hold_checks or 1), 3), "caseCount": len(results), "scoredCaseCount": scored_cases, "holdCaseCount": hold_checks}}


if __name__ == "__main__":
    import json
    report = evaluate()
    print(json.dumps(report, ensure_ascii=False, indent=2))
    metrics = report["metrics"]
    minimums = {"top1": 0.75, "top3": 0.85, "holdAccuracy": 1.0}
    failed = [f"{key}={metrics[key]} < {minimum}" for key, minimum in minimums.items() if metrics[key] < minimum]
    if failed:
        raise SystemExit("진단 정확도 기준 미달: " + ", ".join(failed))
