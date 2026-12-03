// 운영 배포 스모크 검사: node tests/production-smoke.mjs
import assert from "node:assert/strict";

const siteUrl = process.env.ITSVC_SITE_URL || "https://itsvc.co.kr";
const apiUrl = process.env.ITSVC_API_URL || "https://ai.itsvc.co.kr";

const page = await fetch(`${siteUrl}/minidump-analyzer.html`);
assert.equal(page.status, 200, `분석기 페이지 HTTP ${page.status}`);
const html = await page.text();
assert.match(html, /System\.evtx/);
assert.match(html, /Application\.evtx/);
assert.match(html, /이벤트 로그 최대 2개/);

const health = await fetch(`${apiUrl}/api/health`);
assert.equal(health.status, 200, `AI API HTTP ${health.status}`);
const body = await health.json();
assert.equal(body.ollama_reachable, true, "Ollama 연결이 정상이어야 합니다.");
assert.equal(body.model_available, true, "분석 모델이 준비되어 있어야 합니다.");

console.log(`production-smoke: ok (kb_documents=${body.kb_documents}, model=${body.model})`);
