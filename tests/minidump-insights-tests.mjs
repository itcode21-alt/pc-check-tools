// 미니덤프 분석기 보조 모듈 검증: node tests/minidump-insights-tests.mjs
// 실제 사용자 파일이 아니라 합성 바이트·합성 서버 응답만 쓴다.
import { createRequire } from "node:module";
import assert from "node:assert/strict";
const I = createRequire(import.meta.url)("../minidump-insights.js");

// 가짜 File: 앞 부분 바이트와 크기를 마음대로 정한다.
function file(name, bytes, { size, modified = Date.UTC(2026, 8, 18), path = "", text, unreadable = false } = {}) {
  const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return {
    name, size: size ?? buf.length, lastModified: modified, webkitRelativePath: path,
    slice: () => ({ arrayBuffer: async () => { if (unreadable) throw new Error("EPERM"); return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength); } }),
    text: async () => (text !== undefined ? text : new TextDecoder().decode(buf)),
  };
}
const pad = (head, n = 5000) => { const b = new Uint8Array(n); b.set(head); return b; };
const MDMP = pad([0x4d, 0x44, 0x4d, 0x50]);
const ascii = (s) => [...s].map((c) => c.charCodeAt(0));
const pageDump = (type) => { const b = pad(ascii("PAGEDU64")); new DataView(b.buffer).setUint32(0xF98, type, true); return b; };
const EVTX = pad(ascii("ElfFile\0"));

// ── 업로드 전 검사 ──────────────────────────────────────────────────────
let it = await I.inspectFile(file("091826-1-01.dmp", MDMP));
assert.equal(it.status, "ok"); assert.equal(it.typeLabel, "미니덤프(MDMP)"); assert.equal(it.readable, true);

it = await I.inspectFile(file("empty.dmp", new Uint8Array(0)));
assert.equal(it.status, "block"); assert.match(it.problems[0], /0바이트/);

it = await I.inspectFile(file("perm.dmp", MDMP, { unreadable: true }));
assert.equal(it.status, "block"); assert.equal(it.readable, false); assert.match(it.problems[0], /읽지 못했/);

it = await I.inspectFile(file("fake.dmp", pad([1, 2, 3, 4])));
assert.equal(it.status, "block"); assert.match(it.problems[0], /머리 부분/);

it = await I.inspectFile(file("tiny.dmp", new Uint8Array([0x4d, 0x44, 0x4d, 0x50])));
assert.equal(it.status, "block"); assert.match(it.problems.join(" "), /너무 작아/);

it = await I.inspectFile(file("huge.dmp", MDMP, { size: 70 * 1024 * 1024 }));
assert.equal(it.status, "block"); assert.match(it.problems.join(" "), /너무 큽니다/);

// 커널/전체 덤프 구분
it = await I.inspectFile(file("MEMORY.DMP", pageDump(4)));
assert.equal(it.status, "ok"); assert.match(it.typeLabel, /작은 메모리 덤프\(트리아지\)/);
it = await I.inspectFile(file("MEMORY.DMP", pageDump(1), { size: 3 * 1024 ** 3 }));
assert.equal(it.status, "block"); assert.match(it.typeLabel, /전체 메모리 덤프/);
it = await I.inspectFile(file("old.dmp", pad(ascii("PAGEDUMP"))));
assert.equal(it.status, "block"); assert.match(it.problems[0], /지원하지 않습니다/);

// evtx / json
it = await I.inspectFile(file("System.evtx", EVTX));
assert.equal(it.status, "ok"); assert.equal(it.typeLabel, "이벤트 로그(EVTX)");
it = await I.inspectFile(file("System.evtx", pad(ascii("NotAnEvtx"))));
assert.equal(it.status, "block");
it = await I.inspectFile(file("hardware.json", ascii('{"gpu":{}}')));
assert.equal(it.status, "ok"); assert.equal(it.typeLabel, "하드웨어 정보(JSON)");
it = await I.inspectFile(file("hardware.json", ascii("{broken")));
assert.equal(it.status, "block"); assert.match(it.problems[0], /JSON 형식/);
it = await I.inspectFile(file("list.json", ascii("[1,2]")));
assert.equal(it.status, "block");
it = await I.inspectFile(file("notes.txt", ascii("hello")));
assert.equal(it.status, "skip");

// ── 수집 폴더 검증 ──────────────────────────────────────────────────────
const items = [];
for (const f of [file("a.dmp", MDMP), file("b.dmp", MDMP), file("c.dmp", new Uint8Array(0)), file("System.evtx", EVTX), file("hardware.json", ascii("{}"))]) items.push(await I.inspectFile(f));
let sum = I.summarizeChecks(items);
assert.equal(sum.dumpCount, 2); assert.equal(sum.blockedCount, 1); assert.equal(sum.canAnalyze, true);
assert.equal(sum.accepted.length, 4);                       // 0바이트 덤프는 분석 대상에서 빠진다
assert.equal(sum.checks.find((c) => c.id === "zero").state, "bad");
assert.equal(sum.checks.find((c) => c.id === "evtx").state, "ok");
assert.deepEqual(sum.missing, []);

// 덤프만 올린 경우: 이벤트 로그·hardware.json 누락 안내
sum = I.summarizeChecks([await I.inspectFile(file("a.dmp", MDMP))]);
assert.deepEqual(sum.missing, ["이벤트 로그(System.evtx)", "하드웨어 정보(hardware.json)"]);
// 덤프가 없고 이벤트 로그만: 분석 가능, 덤프 누락 안내
sum = I.summarizeChecks([await I.inspectFile(file("System.evtx", EVTX))]);
assert.equal(sum.canAnalyze, true); assert.ok(sum.missing.includes("덤프(.dmp)"));
// System.evtx가 아닌 이름
sum = I.summarizeChecks([await I.inspectFile(file("Other.evtx", EVTX))]);
assert.equal(sum.checks.find((c) => c.id === "evtx").state, "warn");
const threeEvtx = [];
for (const name of ["System.evtx", "Application.evtx", "Third.evtx"]) threeEvtx.push(await I.inspectFile(file(name, EVTX)));
sum = I.summarizeChecks(threeEvtx);
assert.equal(sum.accepted.length, 2); assert.ok(sum.notes.some((n) => /최대 2개/.test(n)));
// 덤프 9개 → 8개만
const nine = [];
for (let i = 0; i < 9; i++) nine.push(await I.inspectFile(file(`d${i}.dmp`, MDMP)));
sum = I.summarizeChecks(nine);
assert.equal(sum.accepted.length, 8); assert.ok(sum.notes.some((n) => /최대 8개/.test(n)));
// 전부 차단이면 분석 불가
sum = I.summarizeChecks([await I.inspectFile(file("e.dmp", new Uint8Array(0)))]);
assert.equal(sum.canAnalyze, false);

// 파일 이름·경로는 escape된다
const evil = await I.inspectFile(file('<img src=x onerror=alert(1)>.dmp', MDMP, { path: '<b>폴더</b>/x.dmp' }));
const html = I.renderPrecheck([evil], I.summarizeChecks([evil]));
assert.ok(!html.includes("<img src=x") && !html.includes("<b>폴더</b>"));
assert.ok(html.includes("&lt;img src=x onerror=alert(1)&gt;"));

// ── 덤프 발생 기간 ↔ 이벤트 로그 기간 ─────────────────────────────────────
const range = { start: "2026-09-17T00:00:00+00:00", end: "2026-09-19T00:00:00+00:00" };
assert.equal(I.coverageCheck(["2026-09-18T07:54:00+00:00"], range).state, "ok");
assert.equal(I.coverageCheck(["2026-10-18T07:54:00+00:00"], range).state, "bad");
assert.equal(I.coverageCheck(["2026-09-18T07:54:00+00:00", "2026-10-18T07:54:00+00:00"], range).state, "warn");
assert.equal(I.coverageCheck([], range).state, "unknown");
assert.equal(I.coverageCheck(["2026-09-18T07:54:00+00:00"], null).state, "unknown");

// ── 결과 카드 렌더링(서버 응답 모양) ───────────────────────────────────────
const verdict = {
  summaryCard: { conclusion: '<script>alert("x")</script> 결론', confidence: "중간", step1: "중요 파일을 백업하세요.", step2: "드라이버를 다시 설치하세요.",
    ifRepeats: "계속되면 원격 점검을 신청하세요.", risk: { label: "주의", text: "점검이 필요합니다." }, remote: { label: "일부 가능", text: "원격 안내" },
    warnings: ["교차 테스트 후 교체하세요."] },
  candidates: [{ key: "gpu", title: "그래픽카드·PCIe·라이저", likelihood: "높음", sharePercent: 62, reasons: ["근거1"], counterEvidence: ["반대1"],
    nextChecks: ["확인1"], remote: { label: "일부 가능", text: "r" }, visit: { label: "필요할 수 있음", text: "v" }, crossTestWarning: "교차 테스트 필요" }],
  cta: { primary: { type: "crosscheck", title: "전문가 교차 점검", text: "t" }, also: [{ type: "backup", title: "백업 먼저", text: "b" }] },
  symptomMismatch: [{ message: "문진은 게임 중 오류, 로그는 저장장치" }],
  eventCorrelation: { summary: "요약", items: [{ time: "2026-09-18T07:54:00+00:00", fileName: "a.dmp", text: "Display 4101 (3건) → 0x116 블루스크린", linked: true }] },
  timelineFull: [{ time: "2026-09-18T07:54:00+00:00", kind: "dump", group: "dump", label: "블루스크린 0x116 · 의심 모듈 <b>x</b>" }],
  moduleReliability: { total: 3, caution: "확정할 수 없습니다.", items: [{ module: "nv.sys", total: 3, count: 3, sharePercent: 100, firstSeen: "2026-09-18T01:00:00+00:00", lastSeen: "2026-09-20T01:00:00+00:00", confidence: "높음", candidate: true }] },
};
const summary = I.renderSummaryCard(verdict);
assert.ok(summary.includes("risk-warn") && summary.includes("지금 할 일 1단계") && summary.includes("계속 발생하면"));
assert.ok(!summary.includes("<script>"), "서버 문자열은 escape");
const rule = I.renderRuleAnalysis(verdict);
for (const needle of ["원인 후보", "반대 근거·불확실성", "교차 테스트 필요", "문진과 로그가 다릅니다", "Display 4101", "시간순 타임라인", "반복 모듈 신뢰도", "확정할 수 없습니다", "#remote-card", "backup-storage-calculator.html"])
  assert.ok(rule.includes(needle), "누락: " + needle);
assert.ok(!rule.includes("<b>x</b>"), "타임라인 라벨 escape");
// 서버가 새 필드를 주지 않으면(예전 서버) 빈 화면이 아니라 빈 문자열
assert.equal(I.renderRuleAnalysis({}), "");
assert.equal(I.renderSummaryCard({}), "");
// 반복 모듈이 없으면 커널은 원인으로 보지 않는다는 안내
assert.match(I.renderModuleReliability({ moduleReliability: { total: 2, items: [], caution: "c" } }), /ntoskrnl/);


// ── 저장(텍스트·PDF)·카카오톡 상담용 요약 ──────────────────────────────────
const ctx = {
  verdict: { ...verdict, analysisId: "an_abc1234567", moduleReliability: { total: 4, caution: "확정할 수 없습니다.", items: [
    { module: "nvlddmkm.sys", total: 4, count: 3, sharePercent: 75, firstSeen: "2026-09-18T01:00:00+00:00", lastSeen: "2026-09-20T01:00:00+00:00", confidence: "높음", repeated: true },
    { module: "other.sys", total: 4, count: 1, sharePercent: 25, firstSeen: "2026-09-19T01:00:00+00:00", lastSeen: "2026-09-19T01:00:00+00:00", confidence: "낮음", repeated: false }] },
    crossTestWarning: "교차 테스트 필요" },
  results: [
    { file: { name: "a.dmp" }, data: { stopCode: "0x116", stopCodeName: "VIDEO_TDR_FAILURE", crashTime: "2026-09-18T07:54:00+00:00" } },
    { file: { name: "b.dmp" }, data: { stopCode: "0x116", stopCodeName: "VIDEO_TDR_FAILURE", crashTime: "2026-09-20T07:54:00+00:00" } },
    { file: { name: "g.exe.dmp" }, data: { dumpKind: "application", stopCode: "0x1", crashTime: "2026-10-01T00:00:00+00:00" } }],
  evtx: { wheaById: { "17": 3600 }, shutdownSummary: { count: 2 } },
  files: [{ name: "a.dmp", sizeText: "4.9 KB", typeLabel: "미니덤프(MDMP)" }, { name: "System.evtx", sizeText: "30 MB", typeLabel: "이벤트 로그(EVTX)" }],
  analysisId: "an_abc1234567", now: new Date("2026-11-26T12:00:00Z"),
  symptoms: { types: ["load", "freeze"], perDay: 2 }, symptomLabels: { load: "게임·고부하 작업 중에만 발생", freeze: "멈춤·심한 느려짐" },
  userActions: "드라이버 재설치", remoteChoice: "want", ai: null,
};
const kakao = I.buildKakaoSummary(ctx).split("\n");
const labels = ["[PC 블루스크린 분석 요청]", "", "발생 증상:", "발생 횟수:", "최근 발생 시각:", "STOP 코드:", "반복 의심 모듈:", "WHEA/이벤트 근거:", "사용자가 해본 조치:", "원격 점검 희망 여부:", "분석 ID:"];
labels.forEach((l, i) => assert.ok(kakao[i].startsWith(l), `카카오 요약 ${i}번째 줄: ${kakao[i]}`));
assert.match(kakao[2], /게임·고부하 작업 중에만 발생, 멈춤·심한 느려짐 \(하루 약 2회\)/);
assert.match(kakao[3], /블루스크린 덤프 2개, 이벤트 로그의 예기치 않은 종료 2회/);   // 프로그램 크래시 덤프는 센 블루스크린에서 제외
assert.match(kakao[4], /2026\. 09\. 20\. 16:54 KST/);                                // 가장 최근 BSOD, 한국 시간
assert.match(kakao[5], /0x116 VIDEO_TDR_FAILURE ×2/);
assert.match(kakao[6], /nvlddmkm\.sys \(덤프 4개 중 3개 · 신뢰도 높음 · 원인 확정 아님\)/);
assert.ok(!kakao[6].includes("other.sys"), "반복되지 않은 모듈은 반복 의심으로 올리지 않는다");
assert.match(kakao[7], /Display 4101.*WHEA-Logger 17 3,600건/);
assert.match(kakao[8], /드라이버 재설치/); assert.match(kakao[9], /희망$/); assert.match(kakao[10], /an_abc1234567/);
// 정보가 없으면 지어내지 않고 '확인 안 됨'
const empty = I.buildKakaoSummary({ verdict: {}, results: [], evtx: null, symptoms: null, now: new Date() });
assert.match(empty, /발생 증상: \(문진 미입력\)/); assert.match(empty, /최근 발생 시각: 확인 안 됨/); assert.match(empty, /반복 의심 모듈: 반복된 모듈 없음/); assert.match(empty, /분석 ID: \(발급 안 됨\)/);

const tx = I.exportTextSections(ctx);
const head = tx.head.join("\n"), top = tx.top.join("\n"), bottom = tx.bottom.join("\n");
assert.ok(head.includes("분석 ID: an_abc1234567") && head.includes("생성 시각:") && head.includes("업로드 파일 (2개):") && head.includes("System.evtx (30 MB, 이벤트 로그(EVTX))"));
for (const n of ["한눈에 보기", "원인 후보 (5가지 범주", "반대 근거·불확실성", "반복 의심 모듈 (원인 확정 아님)", "주요 이벤트 근거", "교차 테스트 필요"]) assert.ok(top.includes(n), "텍스트 누락: " + n);
assert.ok(bottom.includes("AI 쉬운 설명") && bottom.includes("요청하지 않았습니다") && bottom.includes("원격 점검 신청 안내") && bottom.includes(I.REMOTE_POLICY));
const withAi = I.exportTextSections({ ...ctx, ai: { fallback: false, summary: { cause: "원인 문장", selfCheck: ["조치1", "조치2"], remoteInspection: "원격 권유", disclaimer: "참고용" } } }).bottom.join("\n");
assert.ok(withAi.includes("참고용 · 위 규칙 기반 분석과 별개") && withAi.includes("안전한 조치 2: 조치2"));

// PDF(HTML) 보고서 구역은 서버·사용자 값을 escape한다
const evilCtx = { ...ctx, files: [{ name: "<script>alert(1)</script>.dmp", sizeText: "1 KB", typeLabel: "<b>x</b>" }], analysisId: '"><img src=x>',
  ai: { fallback: true, summary: { cause: "<i>c</i>", selfCheck: ["<u>1</u>", "2"], remoteInspection: "r", disclaimer: "d" } } };
const h = I.exportHtmlSections(evilCtx);
const all = h.head + h.top + h.bottom;
assert.ok(!all.includes("<script>") && !all.includes("<img src=x>") && !all.includes("<i>c</i>") && !all.includes("<u>1</u>") && !all.includes("<b>x</b>"));
assert.ok(h.head.includes("분석 ID") && all.includes("업로드 파일") && all.includes("원인 후보") && all.includes("반복 의심 모듈") && all.includes("AI 쉬운 설명") && all.includes("원격 점검 신청 안내"));
assert.ok(I.exportHtmlSections({ results: [], now: new Date() }).bottom.includes("요청하지 않았습니다"));

// 부품별 확인 항목 카드: 같은 확인 항목을 쓰는 가설은 한 카드로 묶고, 서버·사용자 값은 escape하며, 필드가 없으면 비어 있다
const ckItems = [{ item: "PCIe 링크 오류(WHEA-Logger 17) 기록", status: "기록 없음" }, { item: "게임·3D 부하 중에만 발생하는지", status: "직접 확인 필요" }];
const ckV = { crossTestWarning: "교차 테스트 먼저", hardwareHypotheses: [
  { key: "gpu_hw", title: "그래픽카드 자체 결함", likelihood: "중간", evidenceLevel: "낮음", evidenceChecklist: ckItems },
  { key: "gpu_link", title: "슬롯 접촉 <b>x</b>", likelihood: "중간", evidenceLevel: "낮음", evidenceChecklist: ckItems },
  { key: "memory", title: "메모리", likelihood: "낮음", evidenceLevel: "낮음", evidenceChecklist: [{ item: "메모리 검사 결과", status: "자료 없음(미확인)" }] }] };
const ck = I.renderEvidenceChecklist(ckV);
assert.equal((ck.match(/<details/g) || []).length, 2, "같은 항목 가설은 한 카드");
assert.ok(ck.includes("그래픽카드 자체 결함 · 슬롯 접촉 &lt;b&gt;x&lt;/b&gt;") && !ck.includes("<b>x</b>"));
assert.ok(ck.includes("ck-badge none") && ck.includes("ck-badge human") && ck.includes("ck-badge nodata") && ck.includes("확인됨 0/2"));
assert.equal(I.renderEvidenceChecklist({}), "");
assert.ok(I.renderEvidenceChecklist({ verdictOnHold: true, holdReason: "근거 부족" }).includes("판정 보류"));
assert.ok(I.renderRuleAnalysis(ckV).includes("부품별 확인 항목"));

// 확인 항목은 텍스트 저장·인쇄 보고서에도 들어가고, 인쇄에서는 값을 escape한다
const ckCtx = { ...ctx, verdict: { ...(ctx.verdict || {}), ...ckV, rankingCode: "r1:gpu_hw>memory:m" } };
const ckText = I.exportTextSections(ckCtx);
const ckAll = ckText.head + ckText.top + ckText.bottom;
assert.ok(ckAll.includes("부품별 확인 항목") && ckAll.includes("[직접 확인 필요] 게임·3D 부하 중에만 발생하는지") && ckAll.includes("분석 코드: r1:gpu_hw>memory:m"));
assert.equal((ckAll.match(/PCIe 링크 오류\(WHEA-Logger 17\) 기록/g) || []).length, 1, "묶인 가설은 항목을 한 번만");
const ckHtml = I.exportHtmlSections(ckCtx);
const ckHtmlAll = ckHtml.head + ckHtml.top + ckHtml.bottom;
assert.ok(ckHtmlAll.includes("부품별 확인 항목") && ckHtmlAll.includes("[기록 없음] PCIe 링크 오류") && !ckHtmlAll.includes("<b>x</b>"));
assert.ok(!I.exportTextSections({ results: [], now: new Date() }).top.join("\n").includes("부품별 확인 항목"));

// ── 직접 확인 답변 → 정밀 판단, 단계 카드, 저장·인쇄 반영 ──
const mk = (id, item, options, outcomes) => ({ id, item, status: "직접 확인 필요", options, outcomes });
const out = (shifts, next, meaning = "뜻", effect = "") => ({ meaning, effect, next, shifts });
const gpuLoad = mk("gpu_load", "게임·3D 부하 중에만 발생하는지", [{ value: "load_only", label: "부하 중에만 발생" }, { value: "any", label: "가벼운 작업에도 발생" }, { value: "todo", label: "아직 모름" }],
  { load_only: out({ gpu_hw: 1, power: 1.2 }, ["온도 기록"]), any: out({ gpu_link: 1, power: -0.8 }, ["케이블 교체"]), todo: out({}, ["가벼운 작업에서도 확인"]) });
const gpuClean = mk("gpu_clean", "드라이버 클린 설치 후에도 재현되는지", [{ value: "persists", label: "클린 설치 후에도 재현" }, { value: "fixed", label: "사라짐" }, { value: "todo", label: "아직 안 함" }],
  { persists: out({ gpu_driver: -1.5, gpu_hw: 1 }, ["다른 슬롯 교차 테스트"]), fixed: out({ gpu_driver: 2 }, ["지켜보기"]), todo: out({}, ["클린 설치"]) });
const rv = { crossTestWarning: "교차 테스트 먼저", refineNote: "문서 외 일반 점검", verdictOnHold: false,
  refineBase: [{ key: "gpu_driver", title: "그래픽 드라이버", score: 3 }, { key: "gpu_hw", title: "그래픽카드 자체", score: 1.5 }, { key: "power", title: "전원", score: 1 }, { key: "gpu_link", title: "슬롯·링크", score: 1 }],
  refineFindings: [
    { when: { gpu_clean: "persists" }, title: "재설치로 안 풀림", detail: "d1", next: ["이전 버전"] },
    { when: { gpu_clean: "persists", gpu_load: "load_only" }, title: "부하에서 못 버팀", detail: "d2", next: ["다른 파워"] }],
  hardwareHypotheses: [{ key: "gpu_hw", title: "그래픽카드 자체", likelihood: "중간", evidenceLevel: "낮음", evidenceChecklist: [{ item: "Display 이벤트", status: "확인됨" }, gpuLoad, gpuClean] }],
  analysisStages: { filesDone: 1, filesTotal: 3, message: "1/3종", complete: false,
    inputs: [{ key: "dump", title: "덤프", state: "done", detail: "2개" }, { key: "evtx", title: "이벤트 로그", state: "missing", detail: "올리지 않음" }, { key: "hardware", title: "하드웨어", state: "missing", detail: "올리지 않음" }, { key: "checks", title: "직접 확인", state: "client", detail: "선택" }],
    next: [{ key: "evtx", title: "이벤트 로그 추가", why: "WHEA 확인", how: "System.evtx" }] } };
I.resetChecks();
assert.equal(I.refine(rv, I.getCheckAnswers()), null, "답이 없으면 재계산 없음");
I.setCheckAnswer("gpu_clean", "persists");
let rf = I.refine(rv, I.getCheckAnswers());
assert.equal(rf.rows[0].key, "gpu_hw", "클린 설치 후에도 재현되면 드라이버가 내려가고 하드웨어가 올라간다");
assert.equal(rf.findings.length, 1); assert.equal(rf.findings[0].title, "재설치로 안 풀림");
I.setCheckAnswer("gpu_load", "load_only");
rf = I.refine(rv, I.getCheckAnswers());
assert.equal(rf.findings.length, 1); assert.equal(rf.findings[0].title, "부하에서 못 버팀", "더 구체적인 조합이 먼저, 포함되는 덜 구체적인 것은 숨김");
assert.equal(rf.unanswered.length, 0);
assert.ok(rf.rows.every((r) => r.score > 0) && rf.rows[0].rank === 1 && rf.rows.find((r) => r.key === "gpu_driver").prevRank === 1);
I.setCheckAnswer("gpu_load", "todo");   // '아직 모름'은 점수에 반영하지 않는다
rf = I.refine(rv, I.getCheckAnswers());
assert.equal(rf.answered.length, 1); assert.equal(rf.unanswered.length, 1);
const html1 = I.renderEvidenceChecklist(rv);
assert.ok(html1.includes('data-ck-id="gpu_clean"') && html1.includes("이 답이 뜻하는 것") && html1.includes("내가 확인한 내용으로 좁힌 결과") && html1.includes("이렇게 확인해 보세요"));
assert.ok(html1.includes('value="persists" checked') && html1.includes("후보 순위 변화"));
// 저장·인쇄에 내가 확인한 내용이 들어간다
I.setCheckAnswer("gpu_load", "load_only");
const exCtx = { ...ctx, verdict: rv };
const exT = I.exportTextSections(exCtx); const exTall = exT.head + exT.top + exT.bottom;
assert.ok(exTall.includes("내가 직접 확인한 내용과 좁혀진 결과") && exTall.includes("드라이버 클린 설치 후에도 재현되는지: 클린 설치 후에도 재현") && exTall.includes("가능성이 높은 세부 원인: 부하에서 못 버팀") && exTall.includes("분석 단계"));
const exH = I.exportHtmlSections(exCtx); const exHall = exH.head + exH.top + exH.bottom;
assert.ok(exHall.includes("내가 직접 확인한 내용과 좁혀진 결과") && exHall.includes("부하에서 못 버팀") && exHall.includes("더하면 좋은 자료"));
I.resetChecks();
assert.ok(!(I.exportTextSections(exCtx).top.join("\n")).includes("내가 직접 확인한 내용"));
// 단계 카드와 이전 단계 비교
const snap1 = I.snapshot({ ...rv, candidates: [{ title: "드라이버", key: "driver", likelihood: "중간" }], confidence: "낮음" });
const snap2 = I.snapshot({ ...rv, candidates: [{ title: "그래픽·PCIe", key: "gpu", likelihood: "높음" }], confidence: "중간",
  analysisStages: { ...rv.analysisStages, filesDone: 2, inputs: [{ key: "dump", state: "done" }, { key: "evtx", state: "done" }] } });
assert.deepEqual(snap1.inputs, ["dump"]); assert.ok(JSON.stringify(snap1).indexOf(".dmp") < 0);
const diff = I.compareSnapshots(snap1, snap2);
assert.ok(diff.some((t) => t.includes("이벤트 로그")) && diff.some((t) => t.includes("'드라이버'에서 '그래픽·PCIe'")) && diff.some((t) => t.includes("낮음에서 중간")));
I.setStageHistory([snap1, snap2]);
const stg = I.renderStages({ ...rv, analysisStages: { ...rv.analysisStages, filesDone: 2 } });
assert.ok(stg.includes("분석 단계") && stg.includes('data-stage-add="evtx"') && stg.includes("이전 단계와 달라진 점") && stg.includes("2/3종"));
I.setStageHistory([]);
assert.equal(I.renderStages({}), "");
assert.ok(I.renderRuleAnalysis(rv).indexOf("분석 단계") < I.renderRuleAnalysis(rv).indexOf("부품별 확인 항목"));
I.resetChecks();

// 증상만으로 시작한 참고용 결과: '높음'을 쓰지 않고, 기준 목록에 없던 후보도 이름이 나온다
const seededV = { ...rv, seeded: true, hypothesisTitles: { gpu_driver: "그래픽 드라이버", gpu_hw: "그래픽카드 자체", power: "전원", gpu_link: "슬롯·링크", thermal: "과열" },
  refineBase: [{ key: "gpu_hw", title: "그래픽카드 자체", score: 0.6 }], refineFindings: [] };
I.resetChecks(); I.setCheckAnswer("gpu_load", "load_only");
const sr = I.refine(seededV, I.getCheckAnswers());
assert.ok(sr.seeded && sr.rows.every((r) => r.title && r.likelihood !== "높음"), "참고용 결과는 높음을 쓰지 않고 이름이 비지 않는다");
assert.ok(I.renderEvidenceChecklist(seededV).includes("참고용"));
I.resetChecks();
const noDumpStage = I.renderStages({ ...rv, analysisStages: { ...rv.analysisStages, noDump: true, seeded: true, message: "참고용 시작",
  inputs: [{ key: "dump", title: "덤프", state: "optional", detail: "없음 — 없어도 진행할 수 있습니다" }, { key: "evtx", title: "이벤트 로그", state: "missing", detail: "올리지 않음" }],
  next: [{ key: "dump", title: "덤프 (생기면 추가)", optional: true, why: "w", how: "h" }] } });
assert.ok(noDumpStage.includes("없어도 진행 가능") && noDumpStage.includes("덤프가 생기면 올리기") && noDumpStage.includes("참고용"));

// ── 가지고 있는 자료 고르기: 파일이 있으면 '있어요'가 우선, 없어요 선택·자료 없음 안내, escape ──
let sl = I.slotStates([], {});
assert.deepEqual(sl.map((x) => x.choice), [null, null, null]);
sl = I.slotStates([{ kind: "dump", status: "ok", name: "a.dmp" }, { kind: "dump", status: "ok", name: "b.dmp" }, { kind: "evtx", status: "block", name: "System.evtx" }], { dump: "none", evtx: "none" });
assert.equal(sl[0].choice, "have", "파일을 골랐으면 '없어요'를 눌러도 '있어요'");
assert.equal(sl[0].count, 2); assert.ok(sl[0].text.includes("2개 선택됨"));
assert.equal(sl[1].problems, 1); assert.ok(sl[1].text.includes("문제"));
sl = I.slotStates([], { dump: "none", evtx: "have", hardware: "none" });
assert.equal(sl[1].choice, "have"); assert.ok(sl[1].text.includes("파일을 선택"));
const slHtml = I.renderSlots(sl);
assert.ok(slHtml.includes('data-src-pick="evtx"') && !slHtml.includes('data-src-pick="dump"') && slHtml.includes("없어도 계속할 수 있습니다") && !slHtml.includes("data-src-symptoms"));
const allNone = I.renderSlots(I.slotStates([], { dump: "none", evtx: "none", hardware: "none" }));
assert.ok(allNone.includes('data-src-symptoms="1"') && allNone.includes("참고용"));
assert.ok(I.renderSlots(I.slotStates([{ kind: "dump", status: "ok", name: "<img src=x>.dmp" }], {})).includes("&lt;img src=x&gt;.dmp"));

// 문진 증상 → 직접 확인 항목 안내(답을 미리 채우지 않음)
{
  const h = I.hintsFromSymptoms({ types: ["load"] });
  assert.ok(h.gpu_load && /문진/.test(h.gpu_load), "load 증상 안내 없음");
  assert.equal(Object.keys(I.hintsFromSymptoms({ types: ["freeze"] })).length, 0);
  assert.equal(I.getCheckAnswers().gpu_load, undefined, "답이 미리 채워짐");
}

// 공식 문서 요약: 정지 코드가 있을 때만 접힘 구역으로 나온다
{
  assert.equal(I.renderOfficialRefs({}), "");
  const html = I.renderOfficialRefs({ officialRefs: [{ code: "0x124", name: "WHEA_UNCORRECTABLE_ERROR", summary: "요약", causes: ["원인"], steps: ["점검"], url: "https://learn.microsoft.com/x" }] });
  assert.ok(html.includes("<details") && html.includes("Microsoft Learn 원문 보기") && html.includes("0x124"));
}

// 공개 사례: 없으면 구역 없음, 있으면 출처 링크와 '참고용' 표시
{
  assert.equal(I.renderPublicCases({}), "");
  const html = I.renderPublicCases({ publicCases: [{ code: "0x124", partLabel: "메모리", symptom: "증상", did: "한 일", isolation: "방법", site: "예시 포럼", url: "https://example.com/t", checkedOn: "2026-12-03" }] });
  assert.ok(html.includes("원문 보기") && html.includes("참고용") && html.includes("메모리") && html.includes("nofollow"));
}

// 점수 비중(%) 대신 근거 등급 배지를 보여 준다. 서버 등급이 있으면 그대로, 없으면 가능성에서 보수적으로 대체(강한 근거는 주지 않음).
{
  const one = { ...verdict, candidates: [{ ...verdict.candidates[0], title: "드라이버·소프트웨어", likelihood: "낮음", sharePercent: 100, shareLabel: "근거 부족" }] };
  const html = I.renderRuleAnalysis(one);
  assert.ok(html.includes("참고 신호") && !/cand-share">\d+%/.test(html) && !html.includes("근거 부족</span>"), "약한 단독 후보는 참고 신호, %는 안 보임");
  assert.ok(rule.includes("유력 후보") && !/cand-share">\d+%/.test(rule), "등급이 없는 예전 응답의 '높음'은 유력 후보로 낮춰 보임");
  const graded = { ...verdict, candidates: [{ ...verdict.candidates[0], grade: "strong", gradeBasis: "덤프·이벤트 로그 2가지 자료가 같은 방향" }] };
  const gh = I.renderRuleAnalysis(graded);
  assert.ok(gh.includes("강한 근거") && gh.includes("2가지 자료가 같은 방향"), "서버 등급과 근거 한 줄을 그대로 보임");
  const risk = I.renderEvidenceChecklist({ ...ckV, componentRisk: [{ title: "그래픽카드", grade: "clue", gradeBasis: "덤프 한 가지", relativeScore: 80, level: "높음", evidenceLevel: "낮음" }] });
  assert.ok(risk.includes("추정 단서") && risk.includes("근거 등급") && !risk.includes("80%") && !risk.includes("상대 의심도"), "부품 표도 등급");
  const txt = I.exportTextSections({ ...ctx, verdict: graded }).top.join("\n");
  assert.ok(txt.includes("[강한 근거]") && !txt.includes("62%"), "텍스트 요약도 등급");
}

console.log("minidump-insights 검증 통과");

