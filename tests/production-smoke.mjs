// 운영 배포 스모크 검사: node tests/production-smoke.mjs
import assert from "node:assert/strict";

const siteUrl = process.env.ITSVC_SITE_URL || "https://itsvc.co.kr";
const apiUrl = process.env.ITSVC_API_URL || "https://ai.itsvc.co.kr";

const page = await fetch(`${siteUrl}/minidump-analyzer.html`);
assert.equal(page.status, 200, `분석기 페이지 HTTP ${page.status}`);
const html = await page.text();
// 안내 문구가 아니라 업로드·분석에 꼭 필요한 요소를 본다. 문구(Application.evtx)를 찾던 검사는
// 12/9에 안내 글을 다듬은 뒤 사이트가 정상인데도 4일 연속 실패했다.
// assert.match는 실패하면 페이지 전체를 로그에 쏟아내므로 무엇이 없는지만 적는다.
const need = {
  "덤프·이벤트 로그 파일 선택 칸": /<input[^>]*id="dmp-file-input"[^>]*accept="[^"]*\.dmp[^"]*\.evtx/,
  "HWiNFO 기록 선택 칸": /<input[^>]*id="hwinfo-input"/,
  "이벤트 로그 분석 스크립트": /<script[^>]*src="event-engine\.js/,
  "분석 서버 주소": /https:\/\/ai\.itsvc\.co\.kr/,
};
for (const [name, re] of Object.entries(need)) assert.ok(re.test(html), `분석기 페이지에 ${name}이(가) 없습니다: ${re}`);

const health = await fetch(`${apiUrl}/api/health`);
assert.equal(health.status, 200, `AI API HTTP ${health.status}`);
const body = await health.json();
assert.equal(body.ollama_reachable, true, "Ollama 연결이 정상이어야 합니다.");
assert.equal(body.model_available, true, "분석 모델이 준비되어 있어야 합니다.");

console.log(`production-smoke: ok (kb_documents=${body.kb_documents}, model=${body.model})`);
