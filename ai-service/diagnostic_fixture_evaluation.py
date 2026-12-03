"""익명화된 진단 픽스처를 평가한다.

실제 원본 .dmp/.evtx를 저장하지 않고, 운영자가 개인정보를 제거한 뒤
정규화한 JSON만 저장소에 추가할 수 있게 한다.
"""
import json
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


def evaluate_fixtures(cases=None) -> dict:
    cases = load_fixtures() if cases is None else cases
    results = []
    for case in cases:
        verdict = crash_verdict.build(case["dumps"], case.get("evtx"), case.get("hardware"), case.get("symptoms"))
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
        },
    }


if __name__ == "__main__":
    print(json.dumps(evaluate_fixtures(), ensure_ascii=False, indent=2))
