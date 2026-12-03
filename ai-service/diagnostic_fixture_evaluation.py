"""익명화된 진단 픽스처를 평가한다.

실제 원본 .dmp/.evtx를 저장하지 않고, 운영자가 개인정보를 제거한 뒤
정규화한 JSON만 저장소에 추가할 수 있게 한다.
"""
import json
import re
import time
from pathlib import Path
from typing import Any

import crash_verdict


ROOT = Path(__file__).with_name("evaluation_fixtures")


def load_fixtures(root: Path = ROOT) -> list:
    cases = []
    for path in sorted(root.glob("*.json")):
        if path.name == "schema.json":
            continue
        data = json.loads(path.read_text(encoding="utf-8"))
        required = {"id", "dumps", "evtx", "expected"}
        missing = required - set(data)
        if missing:
            raise ValueError(f"{path}: 필수 필드 누락: {', '.join(sorted(missing))}")
        data["sourceFile"] = path.name
        cases.append(data)
    return cases


_PRIVATE_KEYS = re.compile(r"computer(name)?|user(name)?|serial|mac(address)?|ip(address)?|machine(name)?|device(instance)?path", re.I)


def privacy_findings(value: Any, path: str = "$") -> list:
    """픽스처에 저장하면 안 되는 식별 필드의 경로를 찾는다."""
    findings = []
    if isinstance(value, dict):
        for key, child in value.items():
            current = f"{path}.{key}"
            if _PRIVATE_KEYS.search(str(key)):
                findings.append(current)
            findings.extend(privacy_findings(child, current))
    elif isinstance(value, list):
        for index, child in enumerate(value):
            findings.extend(privacy_findings(child, f"{path}[{index}]") )
    return findings


def evaluate_fixtures(cases=None) -> dict:
    cases = load_fixtures() if cases is None else cases
    results = []
    privacy = []
    durations = []
    for case in cases:
        privacy.extend(f"{case.get('id', '?')}{path[1:]}" for path in privacy_findings(case))
        started = time.perf_counter()
        verdict = crash_verdict.build(case["dumps"], case.get("evtx"), case.get("hardware"), case.get("symptoms"))
        durations.append(round((time.perf_counter() - started) * 1000, 3))
        top = [item["key"] for item in verdict.get("componentRisk", [])]
        expected = set(case.get("expected") or [])
        results.append({
            "id": case["id"], "sourceFile": case.get("sourceFile"), "top": top[:3],
            "top1": bool(expected and top and top[0] in expected),
            "top3": bool(expected.intersection(top[:3])),
            "hold": bool(verdict.get("verdictOnHold")),
            "expectedHold": bool(case.get("expectedHold", False)),
        })
    scored = [r for r in results if r["expectedHold"] is False and r["top"]]
    return {
        "cases": results,
        "metrics": {
            "caseCount": len(results),
            "top1": round(sum(r["top1"] for r in scored) / (len(scored) or 1), 3),
            "top3": round(sum(r["top3"] for r in scored) / (len(scored) or 1), 3),
            "holdAccuracy": round(sum(r["hold"] == r["expectedHold"] for r in results) / (len(results) or 1), 3),
            "averageMs": round(sum(durations) / (len(durations) or 1), 3),
            "maxMs": max(durations or [0]),
            "privacyFindingCount": len(privacy),
        },
        "privacyFindings": privacy,
        "durationsMs": durations,
    }


if __name__ == "__main__":
    report = evaluate_fixtures()
    print(json.dumps(report, ensure_ascii=False, indent=2))
    if report["metrics"]["privacyFindingCount"]:
        raise SystemExit("개인정보 필드가 포함된 픽스처가 있습니다: " + ", ".join(report["privacyFindings"]))
    minimums = {"top1": 0.80, "top3": 0.95, "holdAccuracy": 1.0}
    failed = [f"{key}={report['metrics'][key]} < {minimum}" for key, minimum in minimums.items() if report["metrics"][key] < minimum]
    if failed:
        raise SystemExit("익명화 픽스처 정확도 기준 미달: " + ", ".join(failed))
