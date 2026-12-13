#!/usr/bin/env node
// 분석기 자체 점검(tests/analyzer-tests.html)을 실제 Chrome으로 자동 실행한다.
// 12/11에 넣은 본문 자동 링크가 판정 문장에 끼어든 것을, 이 점검을 사람이 열어 볼 때만 돌린 탓에
// 이틀 뒤에야 알았다. 그래서 커밋 훅과 CI에서 자동으로 돌린다.
//
// 사용법
//   node scripts/check-analyzer.mjs                     전체 사례
//   node scripts/check-analyzer.mjs --staged            커밋 대기 파일이 분석기에 영향을 줄 때만(훅용)
//   node scripts/check-analyzer.mjs --base=HEAD~1       기준 커밋 대비 바뀐 파일이 영향을 줄 때만(CI용)
//   옵션: --shards=4(동시에 열 탭 수)  --require(Chrome이 없으면 실패. 기본은 건너뜀)
//
// 외부로 나가는 요청(분석 서버·통계·광고)은 모두 막는다. 합성 로그가 실제 서버나 통계에 들어가면 안 된다.
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import os from "node:os";
import { spawn, execFileSync } from "node:child_process";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const opt = (name, def) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.split("=").slice(1).join("=") : def;
};
const flag = (name) => args.includes(`--${name}`);
const SHARDS = Math.max(1, Number(opt("shards", 4)));
const TIMEOUT = 5 * 60 * 1000;

// ---- 영향을 주는 파일이 바뀌었는가 ----
// 진단 도구가 불러오는 자산은 diagnostic.html에서 직접 읽는다(목록을 따로 적으면 새 파일이 빠진다).
if (flag("staged") || opt("base", "")) {
  const git = flag("staged")
    ? ["diff", "--cached", "--name-only"]
    : ["diff", "--name-only", `${opt("base")}...HEAD`];
  const changed = execFileSync("git", git, { cwd: root, encoding: "utf8" }).split("\n").filter(Boolean);
  const html = fs.readFileSync(path.join(root, "diagnostic.html"), "utf8");
  const assets = new Set([...html.matchAll(/<script[^>]*\ssrc="([^":?]+\.js)/g)].map((m) => m[1]));
  const related = changed.filter((f) => assets.has(f) || f === "diagnostic.html" || f === "scripts/check-analyzer.mjs" || f.startsWith("tests/analyzer-") || f.startsWith("tests/fixtures/"));
  if (!related.length) { console.log("✓ 분석기 자체 점검: 관련 변경 없음(건너뜀)"); process.exit(0); }
}

// ---- Chrome 찾기 ----
const chromeBin = [
  process.env.CHROME_BIN,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
].filter(Boolean).find((p) => fs.existsSync(p));
if (!chromeBin) {
  const msg = "Chrome을 찾지 못했습니다(CHROME_BIN으로 경로를 지정할 수 있습니다).";
  if (flag("require")) { console.error(`❌ ${msg}`); process.exit(1); }
  console.log(`⚠ 분석기 자체 점검 건너뜀: ${msg}`);
  process.exit(0);
}

// ---- 정적 서버 ----
const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".webp": "image/webp",
};
const server = http.createServer((req, res) => {
  const abs = path.join(root, decodeURIComponent(new URL(req.url, "http://x").pathname));
  if (!abs.startsWith(root + path.sep) || !fs.existsSync(abs) || fs.statSync(abs).isDirectory()) { res.writeHead(404); res.end("not found"); return; }
  res.writeHead(200, { "content-type": MIME[path.extname(abs)] || "application/octet-stream" });
  fs.createReadStream(abs).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = `http://127.0.0.1:${server.address().port}`;

// ---- Chrome 실행·DevTools 연결 ----
const userDir = fs.mkdtempSync(path.join(os.tmpdir(), "analyzer-check-"));
const chrome = spawn(chromeBin, [
  "--headless=new", "--remote-debugging-port=0", `--user-data-dir=${userDir}`, "--no-first-run", "--no-default-browser-check",
  "--disable-gpu", "--disable-extensions", "--mute-audio",
  // 동시에 여는 탭이 뒤로 밀려도 타이머가 느려지지 않게 한다
  "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows", "--disable-renderer-backgrounding",
  "about:blank",
], { stdio: ["ignore", "ignore", "pipe"] });
const cleanup = () => { try { chrome.kill(); } catch {} try { server.close(); } catch {} try { fs.rmSync(userDir, { recursive: true, force: true, maxRetries: 3 }); } catch {} };
process.on("exit", cleanup);
const wsUrl = await new Promise((resolve, reject) => {
  let buf = "";
  const t = setTimeout(() => reject(new Error("Chrome 시작 시간 초과")), 20000);
  chrome.stderr.on("data", (d) => {
    buf += d.toString();
    const m = buf.match(/DevTools listening on (ws:\/\/\S+)/);
    if (m) { clearTimeout(t); resolve(m[1]); }
  });
  chrome.on("exit", () => reject(new Error("Chrome이 바로 종료됐습니다")));
});
const ws = new WebSocket(wsUrl);
await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let nextId = 1;
const pending = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (!pending.has(msg.id)) return;
  const { resolve, reject } = pending.get(msg.id);
  pending.delete(msg.id);
  msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
};
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const id = nextId++;
  pending.set(id, { resolve, reject });
  ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
});

// ---- 실행 ----
const started = Date.now();
const runShard = async (i) => {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  await send("Page.enable", {}, sessionId);
  await send("Network.enable", {}, sessionId);
  await send("Network.setBlockedURLs", { urls: ["https://*", "http://127.0.0.1:8095/*", "http://localhost:8095/*"] }, sessionId);
  await send("Page.navigate", { url: `${origin}/tests/analyzer-tests.html?run&shard=${i}/${SHARDS}` }, sessionId);
  let last = null;
  while (Date.now() - started < TIMEOUT) {
    await new Promise((r) => setTimeout(r, 500));
    const { result } = await send("Runtime.evaluate", { expression: "JSON.stringify({ end: !!window.__ANALYZER_TEST_DONE, r: window.__ANALYZER_TEST_RESULT || null })", returnByValue: true }, sessionId);
    last = JSON.parse(result.value || "{}");
    if (last.end) return last.r;
  }
  throw new Error(`시간 초과(묶음 ${i}/${SHARDS}, ${last?.r ? `${last.r.done}건까지 실행` : "시작 못 함"})`);
};
let results;
try {
  results = await Promise.all(Array.from({ length: SHARDS }, (_, i) => runShard(i + 1)));
} catch (err) {
  console.error(`❌ 분석기 자체 점검을 끝내지 못했습니다: ${err.message}`);
  process.exit(1);
}
const total = results[0]?.total || 0;
const done = results.reduce((sum, r) => sum + (r?.done || 0), 0);
const failed = results.flatMap((r) => r?.failed || []);
const secs = Math.round((Date.now() - started) / 1000);
if (!total || done !== total || failed.length) {
  console.error(`❌ 분석기 자체 점검: ${done}/${total}건 실행, ${failed.length}건 실패 (${secs}초)`);
  for (const f of failed) console.error(`  ✗ ${f.name}\n${(f.failures || []).map((x) => `      - ${x}`).join("\n")}`);
  if (done !== total) console.error("  실행된 사례 수가 전체와 다릅니다.");
  console.error("\n  화면으로 보려면 로컬 서버에서 tests/analyzer-tests.html?run 을 여세요.");
  process.exit(1);
}
console.log(`✓ 분석기 자체 점검: 정상 (${done}건, ${secs}초)`);
process.exit(0);
