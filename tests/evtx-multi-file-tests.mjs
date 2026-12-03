// 다중 EVTX 분석 회귀 검사: node tests/evtx-multi-file-tests.mjs
import assert from "node:assert/strict";
import fs from "node:fs";

const html = fs.readFileSync(new URL("../minidump-analyzer.html", import.meta.url), "utf8");
const repairHtml = fs.readFileSync(new URL("../ai-service/repair_log_page.html", import.meta.url), "utf8");

// 브라우저 전용 병합 함수가 다시 첫 번째 EVTX만 사용하도록 되돌아가지 않았는지 확인한다.
assert.match(html, /function mergeEvtxResults\(items\)/);
assert.match(html, /mergeEvtxResults\(evtxAnalyses\)/);
assert.match(html, /evtxFiles\.slice\(0, 2\)/);
assert.match(html, /이벤트 로그는 최대 2개\(System\/Application\)만 분석했습니다/);
assert.doesNotMatch(html, /이벤트 로그는 첫 번째 파일만 분석합니다/);
assert.doesNotMatch(html, /이벤트 로그 1개/);

// 두 파일의 결과가 모두 종합 판단 토큰에 전달되는지 확인한다.
assert.match(html, /\.\.\.evtxAnalyses\.map\(\(x\) => x\.analysisToken\)/);
assert.match(html, /analysisTokens, dumps, evtx/);

// 병합 결과가 핵심 신호를 잃지 않도록 주요 집계 필드가 포함되어야 한다.
for (const field of ["totalEvents", "levelCounts", "categoryCounts", "wheaById", "topEvents", "notable", "eventTimeline", "incidents", "findings"]) {
  assert.match(html, new RegExp(`${field}`), `${field} 병합 필드가 없습니다.`);
}

assert.match(repairHtml, /id="an-evtx"[^>]*multiple/);
assert.match(repairHtml, /slice\(0, 2\)/);
assert.match(repairHtml, /function mergeEvtx\(items\)/);

console.log("evtx-multi-file-tests: ok");
