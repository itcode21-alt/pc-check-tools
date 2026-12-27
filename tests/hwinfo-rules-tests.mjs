// HWiNFO 이상 패턴 규칙(hwinfo-rules.js, v1.0 67개) 검사: node tests/hwinfo-rules-tests.mjs
// 규칙마다 조건을 충족하는 합성 CSV를 실제 파서(analyzeHardwareLog)에 넣어 탐지되는지, 경계 바로 안쪽·정상 로그에서는 안 뜨는지 본다.
import fs from "node:fs";
import vm from "node:vm";

const root = new URL("../", import.meta.url);
const context = vm.createContext({ console, TextDecoder, URL });
context.window = context; context.self = context;
for (const file of ["cpu-temps.js", "hwinfo-rules.js", "app-diagnostic-tool.js"]) vm.runInContext(fs.readFileSync(new URL(file, root), "utf8"), context, { filename: file });
const api = context.__initDiagnosticTool({ data: {}, escapeEventText: (v) => String(v ?? "") });
const E = context.ITSVC_HwinfoRules;

let passed = 0;
const failed = [], tested = new Set();
const ok = (name, value, info = "") => { if (value) passed += 1; else failed.push(`${name}${info ? ` — ${info}` : ""}`); };

const INTEL = "CPU [#0]: Intel Core i7-14700K", I12 = "CPU [#0]: Intel Core i5-12400F", LAPTOP = "CPU [#0]: Intel Core i7-13700H", AMD = "CPU [#0]: AMD Ryzen 7 9700X", ZEN3 = "CPU [#0]: AMD Ryzen 9 5900X";
const NV = "dGPU [#0]: NVIDIA GeForce RTX 4070", RADEON = "dGPU [#0]: AMD Radeon RX 7900 XT";
const SSD = "S.M.A.R.T.: Samsung SSD 990 PRO 1TB", HDD = "S.M.A.R.T.: ST2000DM008-2FR102", WHEA = "Windows Hardware Errors (WHEA)", BOARD = "TEST BOARD", BAT = "Battery: TEST", UPS = "UPS: TEST";
// 정상 PC: 유휴 5분(0~149행) 뒤 게임 부하 6분(150~329행), 2초 간격. 아날로그 값은 실제처럼 조금씩 흔들린다.
const N = 330, S = 150, L = (i) => i >= S;
const wob = (i, size) => ((i * 7) % 5 - 2) * size;
const an = (idle, load, size = 0.2) => (i) => (L(i) ? load : idle) + wob(i, size);
const normal = (cpu = INTEL, gpu = NV) => ({
  "Total CPU Usage [%]": [cpu, an(3, 65)],
  "Core Clocks (avg) [MHz]": [cpu, an(4900, 4900, 5)],
  [/Intel/.test(cpu) ? "CPU Package [°C]" : "CPU (Tctl/Tdie) [°C]"]: [cpu, (i) => (L(i) ? Math.min(78, 50 + (i - S) * 2) : 40) + wob(i, 0.2)],
  "CPU Package Power [W]": [cpu, an(18, 110)],
  "Core Thermal Throttling (avg) [Yes/No]": [cpu, () => "No"],
  "Package/Ring Power Limit Exceeded [Yes/No]": [cpu, () => "No"],
  "Vcore [V]": [BOARD, an(0.85, 1.25, 0.002)],
  "VRM MOS [°C]": [BOARD, an(40, 65)],
  "Motherboard [°C]": [BOARD, () => 36],
  "+12V [V]": [BOARD, an(12.15, 12.05, 0.004)], "+5V [V]": [BOARD, () => 5.02], "+3.3V [V]": [BOARD, () => 3.31], "+5VSB [V]": [BOARD, () => 5.04], "VBAT [V]": [BOARD, () => 3.1],
  "CPU [RPM]": [BOARD, an(700, 1500, 5)],
  "Physical Memory Load [%]": ["System: TEST", () => 55],
  "Drive Temperature [°C]": [SSD, () => 48], "Drive Temperature 2 [°C]": [SSD, () => 60], "Drive Remaining Life [%]": [SSD, () => 97], "Drive Failure [Yes/No]": [SSD, () => "No"], "Drive Warning [Yes/No]": [SSD, () => "No"], "Available Spare [%]": [SSD, () => 100],
  "GPU Temperature [°C]": [gpu, an(38, 68)], "GPU Hot Spot Temperature [°C]": [gpu, an(45, 80)], "GPU Memory Junction Temperature [°C]": [gpu, an(46, 82)],
  "GPU PCIe +12V Input Voltage [V]": [gpu, an(12.12, 12.02, 0.004)], "GPU 16-Pin HVPWR Voltage [V]": [gpu, an(12.1, 12, 0.004)],
  "GPU Power [W]": [gpu, an(15, 190)], "GPU Clock [MHz]": [gpu, an(210, 2600, 2)], "GPU Memory Clock [MHz]": [gpu, () => 1313],
  "GPU Core Load [%]": [gpu, an(3, 96)], "GPU Fan [%]": [gpu, (i) => (L(i) ? 55 : 0)], "GPU Fan [RPM]": [gpu, (i) => (L(i) ? 1600 : 0)],
  "Performance Limit - Power [Yes/No]": [gpu, (i) => (L(i) ? "Yes" : "No")], "Performance Limit - Thermal [Yes/No]": [gpu, () => "No"],
  "Total Errors []": [WHEA, () => 0],
});
const T = "CPU Package [°C]", THROTTLE = "Core Thermal Throttling (avg) [Yes/No]", CLOCK = "Core Clocks (avg) [MHz]", SPOT = "GPU Hot Spot Temperature [°C]", GT = "GPU Temperature [°C]", GFAN = "GPU Fan [RPM]", PCT = "GPU Fan [%]", P12 = "GPU PCIe +12V Input Voltage [V]", H16 = "GPU 16-Pin HVPWR Voltage [V]", USE = "Total CPU Usage [%]", VCORE = "Vcore [V]", POWER = "CPU Package Power [W]";
const cell = (v, decimal = ".") => (typeof v === "number" ? String(Math.round(v * 1000) / 1000).replace(".", decimal) : v);
const pad = (v) => String(v).padStart(2, "0");
const csv = (cols, { n = N, step = 2, footer = true, sep = ",", decimal = ".", at = null, date = null } = {}) => {
  const list = Array.isArray(cols) ? cols : Object.entries(cols).map(([h, [s, fn]]) => [h, s, fn]);
  const head = ["Date", "Time", ...list.map(([h]) => h)].join(sep), lines = [head];
  for (let i = 0; i < n; i += 1) {
    const time = new Date(Date.UTC(2026, 11, 25, 10) + (at ? at(i) : i * step) * 1000);
    const [day, clock] = date ? date(time) : ["25.12.2026", `${time.getUTCHours()}:${time.getUTCMinutes()}:${time.getUTCSeconds()}${decimal}${pad(time.getUTCMilliseconds())}`];
    lines.push([day, clock, ...list.map(([, , fn]) => cell(fn(i), decimal))].join(sep));
  }
  if (footer) lines.push(head, ["", "", ...list.map(([, s]) => s)].join(sep));
  return lines.join("\n");
};
const parse = (text) => api.analyzeHardwareLog(text, "hwinfo").hwinfoRules;
const run = (cols, opt = {}) => E.finalize(parse(csv(cols, opt)), opt.intake || {});
const show = (r) => r.unsupported || r.findings.map((x) => `${x.id}:${x.conf}/${x.level}`).join(" ") || "없음";
// 정상 로그에서 일부 열만 바꾼다. null이면 열을 뺀다.
const change = (over, base = normal()) => { const out = { ...base }; for (const [h, v] of Object.entries(over)) { if (v === null) delete out[h]; else out[h] = Array.isArray(v) ? v : [out[h]?.[0] ?? INTEL, v]; } return out; };
const swap = (from, to, base = normal()) => Object.fromEntries(Object.entries(base).map(([h, [s, fn]]) => [h, [s === from ? to : s, fn]]));
const expect = (name, id, want, cols, opt) => {
  const r = run(cols, opt), x = r.findings.find((y) => y.id === id), info = `${r.statuses?.[id]} (${r.reasons?.[id] || ""}) ${show(r)}`;
  if (want === null) ok(`${id} ${name}`, !x && r.statuses[id] === "clear", info);
  else if (want === "na" || want === "skip") ok(`${id} ${name}`, !x && r.statuses[id] === want && r.reasons[id], info);
  else { ok(`${id} ${name}`, x && `${x.conf}/${x.level}` === want && x.observed && x.limit && x.action && x.scope, info); tested.add(id); }
  return r;
};
const during = (from, to, a, b) => (i) => (i >= from && i <= to ? (typeof a === "function" ? a(i) : a) : (typeof b === "function" ? b(i) : b));
const yes = (from, to) => during(from, to, "Yes", "No");

// ── 정상 로그 ──
ok("규칙은 67개", Object.keys(E.RULES).length === 67, String(Object.keys(E.RULES).length));
for (const [name, cpu, gpu] of [["인텔+NVIDIA", INTEL, NV], ["인텔+라데온", I12, RADEON], ["AMD+NVIDIA", AMD, NV], ["AMD+라데온", ZEN3, RADEON], ["노트북", LAPTOP, NV]]) for (const [label, opt] of [["1초", { step: 1, n: 700, at: (i) => i }], ["2초", {}], ["5초", { step: 5 }], ["꼬리 없음", { footer: false }]]) {
  const r = run(normal(cpu, gpu), opt);
  ok(`정상 ${name} ${label}: 신호 없음`, r.findings.length === 0, show(r));
  ok(`정상 ${name} ${label}: 모든 규칙에 상태가 있고 합이 67`, Object.keys(r.statuses).length === 67 && r.coverage.judged + r.coverage.missing + r.coverage.skipped === 67, JSON.stringify(r.coverage));
}
ok("정상 로그 품질 A", run(normal()).quality === "A", run(normal()).quality);

// ── CPU ──
expect("부하 중 정확히 10초", "CPU-01", "definite/danger", change({ [THROTTLE]: yes(200, 204) }));
expect("부하 중 8초는 참고", "CPU-01", "ref/info", change({ [THROTTLE]: yes(200, 203) }));
expect("30초 넘게 떨어져 3회", "CPU-01", "definite/danger", change({ [THROTTLE]: (i) => ([200, 230, 260].includes(i) ? "Yes" : "No") }));
expect("붙어 있는 3회는 한 번으로 셈", "CPU-01", "ref/info", change({ [THROTTLE]: (i) => ([200, 205, 210].includes(i) ? "Yes" : "No") }));
expect("플래그 없음", "CPU-01", "na", change({ [THROTTLE]: null }));
const nomodel = (over) => change(over, swap(INTEL, "", normal()));
const ramp = (top) => (i) => (L(i) ? Math.min(top, 50 + (i - S) * 2) : 40) + (L(i) ? 0 : wob(i, 0.2));
expect("모델 모름 95.0°C", "CPU-02", "weak/caution", nomodel({ [T]: ramp(95) }));
expect("모델 모름 94.9°C", "CPU-02", null, nomodel({ [T]: ramp(94.9) }));
expect("모델 모름 100°C", "CPU-02", "strong/danger", nomodel({ [T]: ramp(100) }));
expect("한계 100°C 모델 97°C는 기준 안", "CPU-02", null, change({ [T]: ramp(97) }));
expect("한계 근접+클럭 하락", "CPU-02", "strong/caution", change({ [T]: ramp(101), [CLOCK]: (i) => (i > 190 ? 3000 : 5000) }));
expect("한 샘플만 튐", "CPU-02", null, change({ [T]: (i) => (i === 250 ? 120 : ramp(78)(i)) }));
expect("화씨 로그 203°F=95°C", "CPU-02", "weak/caution", (() => { const c = nomodel({ [T]: null }); c["CPU Package [°F]"] = ["", (i) => ramp(95)(i) * 1.8 + 32]; return c; })());
expect("단위 없는 열은 쓰지 않음", "CPU-02", "na", (() => { const c = nomodel({ [T]: null }); c["CPU Package"] = ["", ramp(99)]; return c; })());
expect("유휴 80°C", "CPU-03", "strong/danger", change({ [T]: an(80.5, 80.5) }));
expect("유휴 79°C", "CPU-03", null, change({ [T]: an(79, 79) }));
expect("노트북 83°C는 기준 안", "CPU-03", null, change({ [T]: an(83, 83) }, normal(LAPTOP)));
expect("노트북 86°C", "CPU-03", "strong/danger", change({ [T]: an(86, 86) }, normal(LAPTOP)));
expect("데스크톱으로 입력하면 83°C도 탐지", "CPU-03", "strong/danger", change({ [T]: an(83, 83) }, normal(LAPTOP)), { intake: { device: "desktop" } });
expect("게임 직후 잔열은 유휴로 보지 않음", "CPU-03", "na", Object.fromEntries(Object.entries(change({ [T]: (i) => (i < 180 ? 80 : 88) + wob(i, 0.2) })).map(([h, [s, fn]]) => [h, [s, h === T ? fn : (i) => fn((i + S) % N)]])), { n: 260 });
expect("부하 직후 급등", "CPU-04", "strong/danger", change({ [T]: an(45, 97) }));
expect("천천히 상승", "CPU-04", null, change({ [T]: ramp(97) }));
expect("간격 6초면 판단 불가", "CPU-04", "na", normal(), { step: 6 });
const cores = (hot, name = (k) => `Core ${k} [°C]`, src = INTEL) => Object.fromEntries([0, 1, 2, 3].map((k) => [name(k), [src, an(40, k === 0 ? hot : 60, 0)]]));
expect("P코어 편차 15°C", "CPU-05", "ref/info", change(cores(75, (k) => `P-core ${k} [°C]`)));
expect("P코어 편차 14.9°C", "CPU-05", null, change(cores(74.9, (k) => `P-core ${k} [°C]`)));
expect("혼합 CPU인데 종류 구분 없음", "CPU-05", "na", change(cores(78)));
expect("P/E 사이 차이는 비교하지 않음", "CPU-05", null, change({ "P-core 0 [°C]": an(40, 80), "P-core 1 [°C]": an(40, 79), "E-core 8 [°C]": an(40, 60), "E-core 9 [°C]": an(40, 60) }));
const idleHot = { "CPU Core Voltage (VR VOUT) [V]": an(1.47, 1.3, 0.002), [POWER]: an(70, 110) };
expect("14700K 유휴 1.47V·70W", "CPU-06", "strong/danger", change(idleHot));
expect("SuperIO Vcore만 있으면 한 단계 낮춤", "CPU-06", "weak/danger", change({ [VCORE]: an(1.47, 1.3, 0.002), [POWER]: an(70, 110) }));
expect("K가 아닌 CPU는 참고", "CPU-06", "ref/info", change(idleHot, normal(I12)));
expect("모델을 모르면 참고", "CPU-06", "ref/info", nomodel(Object.fromEntries(Object.entries(idleHot).map(([h, fn]) => [h, ["", fn]]))));
expect("모델을 입력하면 위험", "CPU-06", "strong/danger", nomodel(Object.fromEntries(Object.entries(idleHot).map(([h, fn]) => [h, ["", fn]]))), { intake: { cpu: "i1314k" } });
expect("전력이 낮으면 해당 없음", "CPU-06", null, change({ [VCORE]: an(1.47, 1.3, 0.002) }));
expect("VID만 있으면 판단 불가", "CPU-06", "na", change({ [VCORE]: null, "Core 0 VID [V]": an(1.47, 1.47, 0) }));
const soc = (v, cpu = AMD) => change({ "CPU VDDCR_SOC Voltage (SVI3 TFN) [V]": [cpu, () => v] }, normal(cpu));
expect("1.31V", "CPU-07", "weak/caution", soc(1.31));
expect("1.36V", "CPU-07", "strong/danger", soc(1.36));
expect("1.30V는 기준 안", "CPU-07", null, soc(1.3));
expect("모델을 모르면 주의까지", "CPU-07", "weak/caution", soc(1.38), { footer: false });
expect("인텔이면 해당 없음", "CPU-07", "skip", soc(1.38, INTEL));
expect("AM4면 해당 없음", "CPU-07", "skip", soc(1.38, ZEN3));
const rise = (at, by = 1, from = 0) => (i) => (i > at ? from + by : from);
expect("합계만 증가, XMP 모름", "CPU-08", "weak/danger", change({ "Total Errors []": rise(200, 2) }));
expect("합계만 증가, XMP 입력", "CPU-08", "strong/danger", change({ "Total Errors []": rise(200, 2) }), { intake: { xmp: "no" } });
expect("수정 불가 증가", "CPU-08", "definite/danger", change({ "Uncorrected Errors []": [WHEA, rise(200)], "Total Errors []": rise(200) }), { intake: { xmp: "no" } });
expect("처음부터 있던 값은 증가 아님", "CPU-08", null, change({ "Total Errors []": () => 7 }));
expect("재부팅으로 줄어든 값은 증가 아님", "CPU-08", null, change({ "Total Errors []": (i) => (i < 200 ? 5 : 0) }));
const stretch = (eff) => change({ "Core 0 Clock (perf #1/1) [MHz]": [AMD, () => 5000], "Core 0 T0 Effective Clock [MHz]": [AMD, an(100, eff, 0)], "Core 0 T0 Usage [%]": [AMD, an(3, 100, 0)] }, normal(AMD));
expect("유효 클럭 4% 낮음", "CPU-09", "weak/caution", stretch(4800));
expect("정확히 3%는 기준 안", "CPU-09", null, stretch(4850));
expect("고부하 구간 없음", "CPU-09", "na", change({ "Core 0 T0 Usage [%]": [AMD, () => 60] }, stretch(4000)));
const PL = "Package/Ring Power Limit Exceeded [Yes/No]", limited = { [PL]: (i) => (L(i) ? "Yes" : "No"), [CLOCK]: (i) => (i > 190 ? 4000 : 5000) };
expect("전력 제한+클럭 하락은 참고", "CPU-10", "ref/info", change(limited));
expect("클럭이 그대로면 표시 안 함", "CPU-10", null, change({ [PL]: limited[PL] }));
const BD = "BD PROCHOT [Yes/No]";
expect("외부 신호로 1GHz 고정", "CPU-11", "strong/danger", change({ [BD]: (i) => (L(i) ? "Yes" : "No"), [CLOCK]: an(4900, 1000, 2), [T]: an(40, 55) }));
expect("뜨거우면 외부 신호로 보지 않음", "CPU-11", null, change({ [BD]: (i) => (L(i) ? "Yes" : "No"), [CLOCK]: an(4900, 1000, 2) }));
const devi = (v) => change({ "CPU Power Reporting Deviation (Accuracy) [%]": [AMD, () => v], [USE]: an(3, 98) }, normal(AMD));
expect("전력 보고 80%", "CPU-12", "ref/info", devi(80), { intake: { xmp: "no" } });
expect("전력 보고 95%", "CPU-12", null, devi(95), { intake: { xmp: "no" } });
expect("XMP를 모르면 판단 불가", "CPU-12", "na", devi(80));
expect("VCCSA 1.36V", "CPU-13", "ref/info", change({ "VCCSA [V]": an(1.36, 1.36, 0) }));
expect("VCCSA 1.34V", "CPU-13", null, change({ "VCCSA [V]": an(1.34, 1.34, 0) }));
const EDC = "CPU EDC Limit [%]";
expect("데스크톱 전류 제한", "CPU-14", "weak/info", change({ [EDC]: [AMD, an(10, 100, 0)], [CLOCK]: limited[CLOCK] }, normal(AMD)), { intake: { device: "desktop" } });
expect("기기를 모르면 참고", "CPU-14", "ref/info", change({ [EDC]: [AMD, an(10, 100, 0)], [CLOCK]: limited[CLOCK] }, normal(AMD)));
expect("98%는 기준 안", "CPU-14", null, change({ [EDC]: [AMD, an(10, 98, 0)], [CLOCK]: limited[CLOCK] }, normal(AMD)));
expect("C6 0%·60W", "CPU-15", "weak/caution", change({ "Core C6 Residency (avg) [%]": an(0, 0, 0), [POWER]: an(60, 110) }));
expect("C6 80%", "CPU-15", null, change({ "Core C6 Residency (avg) [%]": an(80, 0, 0), [POWER]: an(60, 110) }));
const ccd = (gap) => change({ "CPU CCD1 (Tdie) [°C]": [AMD, an(40, 60 + gap, 0)], "CPU CCD2 (Tdie) [°C]": [AMD, an(40, 60, 0)], [USE]: an(3, 98) }, normal(AMD));
expect("CCD 편차 15°C", "CPU-16", "weak/caution", ccd(15));
expect("CCD 편차 14.9°C", "CPU-16", null, ccd(14.9));
expect("VRM 100°C", "VRM-01", "weak/caution", change({ "VRM MOS [°C]": an(50, 100, 0) }));
expect("VRM 99.9°C", "VRM-01", null, change({ "VRM MOS [°C]": an(50, 99.9, 0) }));
expect("VRM 110°C", "VRM-01", "strong/danger", change({ "VRM MOS [°C]": an(50, 110, 0) }));
expect("PROCHOT EXT", "VRM-01", "strong/danger", change({ "Thermal Throttling (PROCHOT EXT) [Yes/No]": yes(200, 210) }));
expect("센서 없음", "VRM-01", "na", change({ "VRM MOS [°C]": null }));

// ── GPU ──
expect("열 제한 10초", "GPU-01", "definite/danger", change({ "Performance Limit - Thermal [Yes/No]": yes(200, 204) }));
const spot = (gap, gpu = NV, more = {}) => change({ [GT]: an(38, 68, 0), [SPOT]: an(45, 68 + gap, 0), ...more }, normal(INTEL, gpu));
expect("NVIDIA 편차 25.0°C", "GPU-02", "strong/danger", spot(25));
expect("NVIDIA 편차 24.9°C", "GPU-02", "weak/caution", spot(24.9));
expect("NVIDIA 편차 19.9°C", "GPU-02", null, spot(19.9));
expect("라데온 편차 30°C는 정상", "GPU-02", null, spot(30, RADEON));
expect("라데온 편차 35°C", "GPU-02", "weak/caution", spot(35, RADEON));
expect("제조사 모름 28°C는 핫스팟이 낮아 해당 없음", "GPU-02", null, spot(28), { footer: false });
expect("제조사를 입력하면 적용", "GPU-02", "strong/danger", spot(28), { footer: false, intake: { gpu: "nvidia" } });
expect("제조사 모름 핫스팟 106°C+편차 26°C", "GPU-02", "strong/danger", spot(26, NV, { [GT]: an(38, 80, 0), [SPOT]: an(45, 106, 0) }), { footer: false });
expect("팬이 조용하고 클럭 유지면 한 단계 낮춤", "GPU-02", "weak/danger", spot(27, NV, { [PCT]: (i) => (L(i) ? 40 : 0) }));
expect("핫스팟 없음", "GPU-02", "na", change({ [SPOT]: null }));
const VR = "GPU Memory Junction Temperature [°C]";
expect("100°C", "GPU-03", "weak/caution", change({ [VR]: an(46, 100, 0) }));
expect("99.9°C", "GPU-03", null, change({ [VR]: an(46, 99.9, 0) }));
expect("106°C 단독은 약한 의심까지", "GPU-03", "weak/danger", change({ [VR]: an(46, 106, 0) }));
expect("106°C+메모리 클럭 하락", "GPU-03", "strong/danger", change({ [VR]: an(46, 106, 0), "GPU Memory Clock [MHz]": (i) => (i > 190 ? 1100 : 1313) }));
const hotCase = { [GT]: an(38, 86), [SPOT]: an(45, 98), [PCT]: (i) => (L(i) ? 95 : 0) };
expect("전체 고온+팬 95%", "GPU-04", "strong/danger", change(hotCase));
expect("팬 여유 있음", "GPU-04", null, change({ ...hotCase, [PCT]: (i) => (L(i) ? 80 : 0) }));
expect("고온 팬 정지 10초", "GPU-05", "strong/danger", change({ [GT]: an(38, 72), [GFAN]: during(200, 204, 0, (i) => (L(i) ? 1600 : 0)) }));
expect("유휴 제로팬은 정상", "GPU-05", null, normal());
const skipAt = (sec) => ({ at: (i) => i * 2 + (i >= 200 ? sec : 0) });
expect("공백 30초", "GPU-06", "weak/caution", normal(), skipAt(30));
expect("공백 없음", "GPU-06", null, normal(), skipAt(3));
const vram = (extra) => change({ "GPU D3D Memory Dynamic [MB]": [NV, (i) => (i > 170 ? 900 : 100)], ...extra });
expect("VRAM 97%+공유 증가", "GPU-07", "ref/info", vram({ "GPU Memory Usage [%]": [NV, an(20, 97, 0)] }));
expect("VRAM 80%", "GPU-07", null, vram({ "GPU Memory Usage [%]": [NV, an(20, 80, 0)] }));
expect("할당량만 있고 용량을 입력", "GPU-07", "ref/info", vram({ "GPU Memory Allocated [MB]": [NV, an(1000, 7950, 0)] }), { intake: { vram: "8" } });
expect("할당량만 있고 용량을 모름", "GPU-07", "na", vram({ "GPU Memory Allocated [MB]": [NV, an(1000, 7950, 0)] }));
const LINK = "PCIe Link Speed [GT/s]";
expect("부하 중 링크 하락", "GPU-08", "weak/caution", change({ [LINK]: [NV, (i) => (i > 230 ? 2.5 : 16)] }));
expect("유휴 링크 절전은 정상", "GPU-08", null, change({ [LINK]: [NV, (i) => (L(i) ? 16 : 2.5)] }));
const fans = (b) => change({ [GT]: an(38, 72), [GFAN]: null, "GPU Fan1 [RPM]": [NV, (i) => (L(i) ? 1600 : 0)], "GPU Fan2 [RPM]": [NV, b] });
expect("도중에 한 팬만 정지", "GPU-09", "strong/danger", fans((i) => (i > 170 && i < 280 ? 0 : 1600)));
expect("내내 0인 팬은 약한 의심", "GPU-09", "weak/danger", fans(() => 0));
expect("두 팬 모두 회전", "GPU-09", null, fans((i) => (L(i) ? 1500 : 0)));
expect("슬롯 전력 76W", "GPU-10", "weak/caution", change({ "GPU PCIe +12V Input Power [W]": [NV, an(10, 76, 0)] }));
expect("슬롯 전력 60W", "GPU-10", null, change({ "GPU PCIe +12V Input Power [W]": [NV, an(10, 60, 0)] }));
expect("GPU 전원부 111°C", "GPU-11", "strong/danger", change({ "GPU VR VDDC Temperature [°C]": [NV, an(50, 111, 0)] }));
expect("GPU 전원부 90°C", "GPU-11", null, change({ "GPU VR VDDC Temperature [°C]": [NV, an(50, 90, 0)] }));

// ── 파워 ──
const v12 = (load, idle = load + 0.1) => change({ [P12]: (i) => (L(i) ? load : idle) + (i % 9 === 0 ? 0.001 : 0) });
expect("11.60V", "PSU-01", "strong/danger", v12(11.6));
expect("11.61V", "PSU-01", "weak/caution", v12(11.61));
expect("11.81V", "PSU-01", null, v12(11.81));
expect("간격 6초면 한 단계 낮춤", "PSU-01", "weak/danger", v12(11.6), { step: 6 });
expect("강하 0.30V", "PSU-02", "weak/caution", v12(11.85, 12.15));
expect("강하 0.29V", "PSU-02", null, v12(11.86, 12.15));
expect("강하 0.50V", "PSU-02", "strong/danger", v12(11.85, 12.35));
expect("부하 중 계속 하락", "PSU-02", "weak/caution", change({ [P12]: (i) => (L(i) ? 12.2 - (i - S) * 0.002 : 12.1) }));
expect("5V 4.70V", "PSU-03", "strong/danger", change({ "+5V [V]": () => 4.7 }));
expect("5V 4.75V", "PSU-03", null, change({ "+5V [V]": () => 4.75 }));
expect("5V가 2V면 센서 오류", "PSU-03", null, change({ "+5V [V]": () => 2 }));
expect("16핀 11.4V", "PSU-04", "strong/danger", change({ [H16]: an(11.6, 11.4, 0) }));
expect("16핀 11.5V는 기준 안", "PSU-04", null, change({ [H16]: an(11.7, 11.5, 0.0001) }));
const pins = (hot) => change(Object.fromEntries([1, 2, 3, 4, 5, 6].map((k) => [`GPU 12VHPWR Pin${k} Current [A]`, [NV, an(0.5, k === 1 ? hot : 6, 0)]])));
expect("한 핀 9.5A", "PSU-04", "strong/danger", pins(9.5));
expect("한 핀만 0A", "PSU-04", "strong/danger", pins(0));
expect("핀 균형", "PSU-04", null, pins(6.2));
expect("용량 모름", "PSU-05", "na", normal());
expect("300W·330W", "PSU-05", "weak/caution", normal(), { intake: { psu: "330" } });
expect("300W·750W", "PSU-05", null, normal(), { intake: { psu: "750" } });
expect("대기전원 4.7V", "PSU-06", "strong/danger", change({ "+5VSB [V]": () => 4.7 }));
expect("대기전원 5.25V는 기준 안", "PSU-06", null, change({ "+5VSB [V]": () => 5.25 }));
ok("PSU-06 과전압은 안전 우선", run(change({ "+5VSB [V]": () => 5.4 })).safety.some((x) => x.id === "PSU-06"));
expect("12V 12.7V", "PSU-07", "strong/danger", change({ "+12V [V]": an(12.7, 12.7, 0) }));
expect("12V 12.6V는 기준 안", "PSU-07", null, change({ "+12V [V]": an(12.6, 12.6, 0) }));
const psuT = (temp, fan) => change({ "PSU Temperature [°C]": ["PSU: TEST", temp], "PSU Fan [RPM]": ["PSU: TEST", fan] });
expect("파워 62°C", "PSU-08", "weak/caution", psuT(an(40, 62, 0), an(600, 900)));
expect("부하 중 팬 정지+온도 상승", "PSU-08", "strong/danger", psuT((i) => (L(i) ? 40 + (i - S) * 0.1 : 40), () => 0));
expect("팬 정지인데 온도 일정(제로 RPM)", "PSU-08", null, psuT(an(40, 45, 0), () => 0));
expect("입력 190V", "PSU-09", "weak/caution", change({ "Input Voltage [V]": [UPS, () => 190] }));
expect("입력 220V", "PSU-09", null, change({ "Input Voltage [V]": [UPS, () => 220] }));
expect("110V 지역", "PSU-09", "na", change({ "Input Voltage [V]": [UPS, () => 115] }));
expect("UPS 96%", "UPS-01", "strong/danger", change({ "UPS Load [%]": [UPS, () => 96] }));
expect("UPS 79%", "UPS-01", null, change({ "UPS Load [%]": [UPS, () => 79] }));

// ── 팬·수랭 ──
const CF = "CPU [RPM]", climbing = (i) => (i < 200 ? ramp(60)(i) : Math.min(90, 60 + (i - 200)));
expect("도중 정지+온도 상승", "FAN-01", "definite/danger", change({ [CF]: during(200, 230, 0, 1500), [T]: climbing }));
expect("정지해도 온도 그대로면 표시 안 함", "FAN-01", null, change({ [CF]: during(250, 280, 0, 1500) }));
expect("내내 0이면 판단 불가", "FAN-01", "na", change({ [CF]: () => 0 }));
const slow = (i) => (L(i) ? 60 + (i - S) * 0.1 : 38);
expect("팬 100%+GPU 온도 상승, 실온 모름", "FAN-02", "weak/caution", change({ [PCT]: (i) => (L(i) ? 100 : 0), [GT]: slow, [SPOT]: (i) => slow(i) + 12 }));
expect("실온을 알면 강한 의심", "FAN-02", "strong/caution", change({ [PCT]: (i) => (L(i) ? 100 : 0), [GT]: slow, [SPOT]: (i) => slow(i) + 12 }), { intake: { room: "cool" } });
expect("온도가 안정되면 표시 안 함", "FAN-02", null, change({ [PCT]: (i) => (L(i) ? 100 : 0) }));
const chip = (temp) => change({ "Chipset [°C]": [BOARD, temp], "Chipset Fan [RPM]": [BOARD, during(200, 329, 0, 2000)] });
expect("칩셋 팬 정지+온도 상승", "FAN-03", "strong/caution", chip((i) => (i < 200 ? 50 : 50 + (i - 200) * 0.2)));
expect("칩셋 온도 일정", "FAN-03", null, chip(() => 50));
expect("급락 반복", "FAN-04", "weak/caution", change({ [CF]: (i) => (i % 5 === 0 ? 300 : 1500), [T]: an(50, 51) }));
expect("온도 따라 변하는 팬은 정상", "FAN-04", null, normal());
const liquid = (v) => change({ "Liquid Temperature [°C]": ["AIO: TEST", an(30, v, 0)] });
expect("냉각수 51°C, 실온 앎", "COOL-01", "strong/danger", liquid(51), { intake: { room: "cool" } });
expect("냉각수 51°C, 실온 모름", "COOL-01", "weak/danger", liquid(51));
expect("냉각수 44.9°C", "COOL-01", null, liquid(44.9));
const flow = (fn) => change({ "Flow Rate [L/h]": ["LOOP: TEST", fn], "Pump [RPM]": ["LOOP: TEST", () => 3000] });
expect("유량 0", "COOL-02", "strong/danger", flow(rise(200, -180, 180)));
expect("유량 유지", "COOL-02", null, flow(() => 180));

// ── 메인보드·메모리·네트워크 ──
expect("VBAT 2.70V", "MB-01", "strong/caution", change({ "VBAT [V]": () => 2.7 }));
expect("VBAT 2.71V", "MB-01", null, change({ "VBAT [V]": () => 2.71 }));
expect("칩셋 92°C", "MB-02", "weak/caution", change({ "Chipset [°C]": [BOARD, () => 92] }));
expect("칩셋 89°C", "MB-02", null, change({ "Chipset [°C]": [BOARD, () => 89] }));
expect("메인보드 115°C는 가짜값", "MB-02", "na", change({ "Motherboard [°C]": () => 115 }));
expect("케이스 52°C, 실온 앎", "MB-03", "weak/caution", change({ "Motherboard [°C]": () => 52 }), { intake: { room: "cool" } });
expect("케이스 52°C, 실온 모름은 참고", "MB-03", "ref/caution", change({ "Motherboard [°C]": () => 52 }));
const RAM = "Physical Memory Load [%]";
expect("95%", "RAM-01", "ref/info", change({ [RAM]: () => 95 }));
expect("94.9%", "RAM-01", null, change({ [RAM]: () => 94.9 }));
const dimm = (v, more = {}) => change({ "SPD Hub Temperature [°C]": ["DDR5 DIMM", () => v], ...more });
expect("86°C", "RAM-02", "strong/danger", dimm(86), { intake: { xmp: "no" } });
expect("70°C", "RAM-02", "weak/caution", dimm(70), { intake: { xmp: "no" } });
expect("69.9°C", "RAM-02", null, dimm(69.9));
expect("56°C+XMP+WHEA 증가", "RAM-02", "ref/info", dimm(56, { "Total Errors []": rise(200) }), { intake: { xmp: "yes" } });
expect("ECC 증가", "RAM-03", "strong/danger", change({ "Memory ECC Corrected Errors []": ["IMC", rise(200, 3)] }));
expect("ECC 그대로", "RAM-03", null, change({ "Memory ECC Corrected Errors []": ["IMC", () => 3] }));
expect("NIC 92°C", "NET-01", "ref/info", change({ "MAC Temperature [°C]": ["Network: TEST", () => 92] }));
expect("NIC 80°C", "NET-01", null, change({ "MAC Temperature [°C]": ["Network: TEST", () => 80] }));

// ── 저장장치 ──
expect("고장 플래그", "SSD-01", "definite/danger", change({ "Drive Failure [Yes/No]": () => "Yes" }));
const LIFE = "Drive Remaining Life [%]";
expect("수명 10%", "SSD-02", "weak/caution", change({ [LIFE]: () => 10 }));
expect("수명 5%", "SSD-02", "strong/danger", change({ [LIFE]: () => 5 }));
expect("수명 11%", "SSD-02", null, change({ [LIFE]: () => 11 }));
expect("미디어 오류 증가", "SSD-02", "strong/danger", change({ "Media Errors []": [SSD, rise(200)] }));
const nvme = (v, more = {}) => change({ "Drive Temperature 2 [°C]": an(60, v, 0), "Total Activity [%]": [SSD, an(0, 60, 0)], ...more });
expect("86°C(센서 불확실로 하향)", "SSD-03", "weak/danger", nvme(86));
expect("80°C", "SSD-03", "ref/caution", nvme(80));
expect("86°C+속도 하락", "SSD-03", "strong/danger", nvme(0, { "Drive Temperature 2 [°C]": (i) => (i > 200 ? 86 : 60), "Read Rate [MB/s]": [SSD, (i) => (i > 200 ? 500 : 3000)] }));
expect("활동 없음", "SSD-03", "na", nvme(86, { "Total Activity [%]": [SSD, () => 0] }));
const CRC = "UltraDMA CRC Error Count []";
expect("CRC 증가", "SSD-04", "strong/danger", change({ [CRC]: [HDD, rise(200, 4, 2)] }));
expect("CRC 과거 누적은 참고", "SSD-04", "ref/info", change({ [CRC]: [HDD, () => 12] }));
expect("CRC 정규화 값 200", "SSD-04", "na", change({ [CRC]: [HDD, () => 200] }));
const PEND = "Current Pending Sector Count []";
expect("대기 섹터 8", "SSD-05", "strong/danger", change({ [PEND]: [HDD, () => 8] }));
expect("대기 섹터 0", "SSD-05", null, change({ [PEND]: [HDD, () => 0] }));
const busy = (speed) => ({ "Total Activity [%]": [HDD, an(5, 100, 0)], "Read Rate [MB/s]": [HDD, () => speed] });
expect("활동률 100%·2MB/s", "SSD-06", "ref/info", change(busy(2)));
expect("활동률 100%·150MB/s", "SSD-06", null, change(busy(150)));
expect("섹터 오류와 겹치면 올림", "SSD-06", "strong/caution", change({ ...busy(2), [PEND]: [HDD, () => 8] }));
expect("예비 블록 10%", "SSD-07", "strong/danger", change({ "Available Spare [%]": () => 10 }));
expect("예비 블록 11%", "SSD-07", null, change({ "Available Spare [%]": () => 11 }));
expect("비정상 종료 증가", "SSD-07", "strong/danger", change({ "Unsafe Shutdowns []": [SSD, rise(200, 1, 30)] }));
const hddT = (v) => change({ "Drive Temperature [°C]": [HDD, () => v] });
expect("HDD 60°C", "SSD-08", "strong/danger", hddT(60));
expect("HDD 55°C", "SSD-08", "weak/caution", hddT(55));
expect("HDD 54.9°C", "SSD-08", null, hddT(54.9));
expect("SSD만 있으면 해당 없음", "SSD-08", "skip", normal());

// ── 배터리 ──
const lap = (over) => change(over, normal(LAPTOP));
expect("마모 40%", "LAP-01", "strong/danger", lap({ "Wear Level [%]": [BAT, () => 40] }));
expect("마모 19.9%", "LAP-01", null, lap({ "Wear Level [%]": [BAT, () => 19.9] }));
const drain = lap({ "Wear Level [%]": [BAT, () => 5], "Charge Rate [W]": [BAT, () => -12] });
expect("어댑터 연결인데 방전", "LAP-01", "strong/caution", drain, { intake: { ac: "yes" } });
expect("어댑터를 모르면 방전 판정 제외", "LAP-01", null, drain);
expect("배터리 51°C", "LAP-02", "strong/danger", lap({ "Battery Temperature [°C]": [BAT, () => 51] }));
expect("배터리 44.9°C", "LAP-02", null, lap({ "Battery Temperature [°C]": [BAT, () => 44.9] }));
ok("LAP-02 60°C는 안전 우선", run(lap({ "Battery Temperature [°C]": [BAT, () => 60] })).safety.some((x) => x.id === "LAP-02"));

// ── 기록 상태 ──
const logs = (r) => r.log.map((x) => x.id).join(" ");
const logCase = (name, id, r, want = true) => { ok(`${id} ${name}`, (r.statuses[id] === "hit") === want && r.log.some((x) => x.id === id) === want, `${r.statuses[id]} ${logs(r)}`); if (want) tested.add(id); };
logCase("끝에서 과열", "LOG-01", run(change({ [THROTTLE]: yes(320, 329) }), { footer: false }));
logCase("직접 멈춘 로그", "LOG-01", run(change({ [THROTTLE]: yes(320, 329) })), false);
logCase("정상인데 끊김", "LOG-02", run(normal(), { footer: false }));
logCase("직전 전압이 잠깐 7V면 정상이라고 하지 않음", "LOG-02", run(change({ "+12V [V]": during(327, 328, 7.2, 12.05) }), { footer: false }), false);
logCase("50초 기록", "LOG-03", run(normal(), { n: 25 }));
logCase("부하 없음", "LOG-03", run(normal(), { n: 140 }));
logCase("정상 길이", "LOG-03", run(normal()), false);
logCase("CPU 온도 동결", "LOG-04", run(change({ [T]: () => 45 })));
ok("LOG-04 동결된 센서의 규칙은 판단 불가", run(change({ [T]: () => 45 })).statuses["CPU-02"] === "na");
logCase("중간부터 빈 값", "LOG-04", run(change({ [SPOT]: (i) => (i < 200 ? an(45, 80)(i) : "") })));
logCase("간격 5초는 해당 없음", "LOG-05", run(normal(), { step: 5 }), false);
logCase("간격 6초", "LOG-05", run(normal(), { step: 6 }));
ok("LOG-05 간격 11초면 재기록 안내·품질 C", ((r) => r.log.some((x) => /다시 기록/.test(x.detail)) && r.quality === "C")(run(normal(), { step: 11 })));
const together = run(change({ [THROTTLE]: yes(200, 220), "Performance Limit - Thermal [Yes/No]": yes(210, 230) }));
logCase("CPU·GPU 동시", "LOG-06", together);
logCase("5분 떨어짐", "LOG-06", run(change({ [THROTTLE]: yes(160, 170), "Performance Limit - Thermal [Yes/No]": yes(310, 320) })), false);
logCase("처음부터 있던 상태는 동시 시작이 아님", "LOG-06", run(change({ "Drive Failure [Yes/No]": () => "Yes", "VBAT [V]": () => 2.5 })), false);
ok("LOG-06은 점수를 더하지 않음", together.parts.every((p) => p.score === 3), JSON.stringify(together.parts.map((p) => p.score)));

// ── 점수·순서 ──
const cooling = run(change({ [THROTTLE]: yes(200, 220), [T]: ramp(106) }));
ok("같은 원인 묶음은 최대 점수만", cooling.parts.find((p) => p.part === "cpu").score === 3, show(cooling));
ok("같은 묶음은 서로 등급을 올리지 않음", run(nomodel({ [T]: ramp(95) })).findings[0].conf === "weak");
const many = change({ "Drive Failure [Yes/No]": () => "Yes", [THROTTLE]: yes(200, 220), [P12]: an(11.6, 11.5, 0.001), "VRM MOS [°C]": an(50, 112), [SPOT]: an(45, 98), "VBAT [V]": () => 2.5 });
const manyHtml = E.render(parse(csv(many)), {});
ok("백업 안내가 결론보다 먼저", manyHtml.indexOf("사용 중단·백업부터") > 0 && manyHtml.indexOf("사용 중단·백업부터") < manyHtml.indexOf("data-hwinfo-conclusion"));
ok("먼저 볼 부위는 최대 3개", (manyHtml.split("먼저 볼 부위")[1].split("<details")[0].match(/log-diagnosis-head/g) || []).length === 3);
ok("나머지는 접어서 표시", /그 외 참고 신호 \d+개/.test(manyHtml));

// ── 형식 ──
const hotCols = nomodel({ [T]: ramp(101) });
const same = (name, text) => { const r = E.finalize(parse(text), {}); ok(`형식 ${name}`, !r.unsupported && r.findings.some((x) => x.id === "CPU-02" && x.conf === "strong"), show(r)); return r; };
same("세미콜론+소수점 쉼표", csv(hotCols, { sep: ";", decimal: "," }));
same("탭 구분", csv(hotCols, { sep: "\t" }));
same("BOM+CRLF", `\uFEFF${csv(hotCols).replace(/\n/g, "\r\n")}`);
same("12시간제 MM/DD, 자정 넘김", csv(hotCols, { date: (d) => { const x = new Date(d.getTime() + (13 * 60 + 55) * 60000), h = x.getUTCHours(); return [`${x.getUTCMonth() + 1}/${x.getUTCDate()}/${x.getUTCFullYear()}`, `${h % 12 || 12}:${pad(x.getUTCMinutes())}:${pad(x.getUTCSeconds())} ${h < 12 ? "AM" : "PM"}`]; } }));
const cut = csv(hotCols, { footer: false }), cutRow = cut.slice(0, cut.lastIndexOf("\n") + 60);
ok("형식 잘린 마지막 행을 버리지 않음", api.analyzeHardwareLog(cutRow, "hwinfo").sampleCount === N, String(api.analyzeHardwareLog(cutRow, "hwinfo").sampleCount));
const second = csv(hotCols, { at: (i) => 3600 + i * 2, footer: false });
const appended = same("이어 쓴 로그(머리글 반복)", `${csv(hotCols)}\n${second}`);
ok("이어 쓴 로그의 끝이 끊겼으면 갑자기 끝난 기록", appended.tailState !== null && appended.duration > 3600);
ok("시계가 뒤로 가도 계산이 깨지지 않음", !run(normal(), { at: (i) => (i < 250 ? i * 2 : i * 2 - 60) }).findings.some((x) => x.conf !== "ref" && x.conf !== "weak"));
ok("-9999·255%는 결측", run(change({ [T]: (i) => (i % 50 === 0 ? -9999 : ramp(78)(i)), [USE]: (i) => (i % 60 === 0 ? 255 : an(3, 65)(i)) })).findings.length === 0);
ok("127W·255W는 정상 값", E.finalize(parse(csv(change({ "GPU Power [W]": an(15, 255, 0) }))), { psu: "380" }).findings.some((x) => x.id === "PSU-05"));
for (const [name, text, word] of [["GPU-Z", "Date        , GPU Clock [MHz] , GPU Temperature [°C] \n2026-12-25 10:00:00 , 1000 , 50 ", "GPU-Z"], ["AIDA64", "AIDA64 Extreme\nCPU 50", "AIDA64"], ["보고서", "HWiNFO64 Version 8.00\nCPU Package 50", "보고서"], ["HTML", "<html><body>HWiNFO</body></html>", "보고서"], ["다른 글", "hello cpu package\nworld", "머리글"]]) ok(`HWiNFO 센서 기록이 아님: ${name}`, String(parse(text)?.unsupported || "").includes(word), JSON.stringify(parse(text)?.unsupported));
ok("행 상한 초과는 안내", /너무 큽니다/.test(E.analyze({ headers: ["a"], rows: { length: 200001 }, timestamps: [], number: Number }).unsupported));

// ── 화면 ──
const evil = change({ "+5V <img src=x onerror=alert(1)> [V]": [BOARD, () => 4], "GPU Fan1<script> [RPM]": [NV, (i) => (L(i) && i < 280 ? 0 : 1500)], [GT]: an(38, 75) });
ok("센서 이름 이스케이프", !/<img|<script/.test(E.render(parse(csv(evil)), { intake: { parts: "<img src=x>" } })));
const plain = E.render(parse(csv(normal())), {});
ok("정상 문구·판단 불가·한계 고정 표시", ["이상 패턴이 발견되지 않았습니다", "67개 규칙 중", "판단 불가", "이 로그로 확인되지 않는 항목", "규칙 v1.0"].every((x) => plain.includes(x)));
ok("화면에 점수·확정적 신호·고장 확정 표현 없음", !/확정적 신호|고장입니다|\d+점\b/.test(manyHtml));
ok("요약에 버전·수치·판단 불가 포함", ["규칙 v1.0", "112.4°C", "판단 불가 부위", "파워: 650W"].every((x) => E.summarize(parse(csv(many)), { psu: "650" }).includes(x)), E.summarize(parse(csv(many)), { psu: "650" }));
ok("요약 줄은 수식으로 시작하지 않음", E.summarize(parse(csv(many))).split("\n").every((x) => !/^[=+\-@]/.test(x)));
ok("모델명은 결과에 안 나옴", !/990 PRO|14700K 의|RTX 4070/.test(manyHtml));
const a = parse(csv(spot(29.8))), b = parse(csv(spot(11.7))), c = E.compare(a, b);
ok("전후 비교: 편차 29.8→11.7", c.metrics.some((m) => m.key === "gpuGap" && Math.abs(m.before - 29.8) < 0.01 && Math.abs(m.after - 11.7) < 0.01) && c.resolved.some((x) => x.id === "GPU-02"));
ok("전후 비교: 이후에 센서가 없으면 해결로 보지 않음", E.compare(a, parse(csv(change({ [SPOT]: null })))).unknown.some((x) => x.id === "GPU-02"));
ok("전후 비교 화면", /수리 전후 비교/.test(E.renderCompare(a, b)));
ok("raw는 Worker로 보낼 수 있음", Boolean(structuredClone(JSON.parse(JSON.stringify(a))).statuses));

// ── 실제 한글 로그(개인 정보를 지운 것) ──
for (const file of ["hw_ko_real_footer.csv", "tl_real_tail.csv"]) {
  const r = E.finalize(parse(fs.readFileSync(new URL(`tests/fixtures/${file}`, root), "utf8")), {});
  ok(`실제 로그 ${file}: 위험 신호 없음`, !r.unsupported && !r.findings.some((x) => x.level === "danger"), show(r));
}
const untested = Object.keys(E.RULES).filter((id) => !tested.has(id));
ok("67개 규칙 모두 탐지 시험이 있음", untested.length === 0, untested.join(" "));

console.log(`통과 ${passed}, 실패 ${failed.length}`);
failed.forEach((x) => console.log(`✗ ${x}`));
process.exit(failed.length ? 1 : 0);
