// HWiNFO CSV 이상 패턴 판정(규칙 v1.0, 67개). 화면·Web Worker·Node 테스트에서 함께 쓰므로 DOM에 기대지 않는다.
// 입력은 app-diagnostic-tool.js의 parseHWiNFOCsv가 읽은 머리글·행·시각이다.
//   analyze(로그) → raw(그대로 복사·전송할 수 있는 값) → finalize(raw, 입력 정보) → render
//
// 원칙
//  - 센서가 없거나 조건이 안 맞으면 "정상"이 아니라 "판단 불가"로 돌려준다.
//  - 한 줄만 튄 값으로 판정하지 않는다. 지속 시간은 행 수가 아니라 초로 잰다.
//  - 한글 열 이름은 실제 한글 HWiNFO 로그에서 확인한 이름만 쓴다. 확인하지 못한 이름은 추측하지 않는다.
//  - 문구는 의심·확인 수준까지만 쓴다. 고장을 단정하지 않는다.
(function (root) {
  "use strict";
  const VERSION = "v1.0";
  // 문제가 발견된 규칙만 끄는 스위치. 예: new Set(["GPU-06"])
  const DISABLED = new Set([]);

  // ── 규칙표에서 정한 구간·지속 값 ───────────────────────────────────────────
  const LOAD = 50, IDLE = 15;      // 사용률(%) 부하·유휴 기준
  const DIP = 10;                  // 이보다 짧은 부하 끊김은 이어진 구간으로 본다(초)
  const MIN_SEG = 60;              // 판정에 쓰는 구간의 최소 길이(초)
  const WARMUP = 30;               // 부하 시작 뒤 온도 판정에서 빼는 시간(초)
  const IDLE_SEC = 180;            // 유휴로 인정하는 최소 길이이자, 부하가 끝난 뒤 기다리는 시간(초)
  const RATIO = 0.8;               // "지속" 구간 안에서 조건을 충족해야 하는 비율
  const FEW = 20;                  // 샘플이 이보다 적으면 백분위 대신 중앙값
  const MAX_ROWS = 200000, MAX_COLS = 1000;
  // ── 규칙표에 숫자가 없어 정한 값(검증 뒤 조정 대상) ─────────────────────────
  const HOLD = 60;                 // "지속"이라고만 적힌 규칙의 최소 시간(초). 구간 최소 길이와 같게 둔다.
  const POWER = { ratio: 0.5, min: 75 };  // 파워 규칙의 부하: 그 기록 최대 전력의 50% 이상. 최대가 75W도 안 되면 사용률로 나눈다.
  const DRIVE_BUSY = 10;           // 저장장치 규칙의 활동 구간: 드라이브 활동률(%)
  const NEAR_MAX = 2;              // 온도 우상향 판정에서 "마지막 값이 최대 부근"(°C)
  const CORE_1GHZ = [700, 1300];   // CPU-11 "1GHz 부근"(MHz)
  const SHARED_RISE = 100;         // GPU-07 "공유 메모리 증가"(MB)
  const SLOW_DRIVE = 20;           // SSD-06 "전송 속도 낮음"(읽기+쓰기 MB/s)
  const QUIET_FAN = 50;            // GPU-02 반대 증거 "팬이 조용함"(%)
  const C6_NONE = 1, C6_WATT = 40; // CPU-15 "C6 0% 부근"(%), "전력 과다"(W, CPU-06과 같은 값)
  const FLOW_DROP = 0.5;           // COOL-02 "유량 급감": 앞 1분 중앙값의 절반 미만
  const FAN_DROP = 0.5, FAN_DROPS = 3, FAN_CV = 0.3, FAN_BAND = 3; // FAN-04 급락 비율·횟수, 변동계수, 비교하는 온도 폭(±°C)
  const RAIL_RANGE = 0.2;          // 전원 레일 유효 범위(공칭 ±20%, 규칙표)
  const BOARD_FAKE = 110;          // 메인보드 온도 가짜값 기준(°C, 규칙표)
  const TIME_BUDGET = 20000;       // 판정에 쓰는 최대 시간(ms). 넘으면 남은 규칙은 판단 불가로 돌려준다.

  const PARTS = { cpu: "CPU 쿨링", gpu: "GPU 쿨링", psu: "파워·전원", board: "메인보드", disk: "저장장치", stability: "메모리·안정성", battery: "노트북 배터리", net: "네트워크 카드" };
  const RULES = {};
  Object.entries({
    cpu: "CPU-01 CPU-02 CPU-03 CPU-04 CPU-05 CPU-16 FAN-01 FAN-02 FAN-04 COOL-01 COOL-02",
    gpu: "GPU-01 GPU-02 GPU-03 GPU-04 GPU-05 GPU-09 GPU-11",
    psu: "PSU-01 PSU-02 PSU-03 PSU-04 PSU-05 PSU-06 PSU-07 PSU-08 PSU-09 UPS-01",
    board: "CPU-06 CPU-07 CPU-10 CPU-11 CPU-12 CPU-13 CPU-14 CPU-15 VRM-01 MB-01 MB-02 MB-03 GPU-08 GPU-10 FAN-03",
    disk: "SSD-01 SSD-02 SSD-03 SSD-04 SSD-05 SSD-06 SSD-07 SSD-08",
    stability: "CPU-08 CPU-09 GPU-06 GPU-07 RAM-01 RAM-02 RAM-03",
    battery: "LAP-01 LAP-02", net: "NET-01",
    log: "LOG-01 LOG-02 LOG-03 LOG-04 LOG-05 LOG-06",
  }).forEach(([part, ids]) => ids.split(" ").forEach((id) => { RULES[id] = part; }));
  // 같은 근본 원인으로 함께 걸리는 규칙. 점수는 묶음에서 가장 높은 것 하나만 세고, 나머지는 근거로 함께 적는다.
  const GROUP = {};
  [["cooling", "CPU-01 CPU-02 CPU-04 FAN-02"], ["rail", "PSU-01 PSU-02 PSU-04 PSU-07"], ["drive", "SSD-01 SSD-02 SSD-05 SSD-07 SSD-08"], ["prochot", "VRM-01 CPU-11"], ["idle", "CPU-06 CPU-15"], ["gpufan", "GPU-05 GPU-09"]]
    .forEach(([name, ids]) => ids.split(" ").forEach((id) => { GROUP[id] = name; }));

  const CONFIDENCE = { definite: "강한 신호", strong: "강한 의심", weak: "약한 의심", ref: "참고" };
  const ICON = { definite: "■", strong: "▲", weak: "△", ref: "ⓘ" };
  const LEVEL = { danger: "위험", caution: "주의", info: "참고" };
  const POINT = { definite: 3, strong: 2, weak: 1, ref: 0 };
  const rank = { definite: 4, strong: 3, weak: 2, ref: 1, danger: 3, caution: 2, info: 1 };
  const down = { definite: "strong", strong: "weak", weak: "ref", ref: "ref" };

  // ── 머리글 읽기 ──
  const unitOf = (header) => { const m = /\[([^\]]*)\]\s*$/.exec(header); return m ? m[1].trim() : null; };
  const nameOf = (header) => String(header || "").replace(/\s*\[[^\]]*\]\s*$/, "").trim();
  // 단위를 °C·MHz·MB·V·W로 맞춘다. 단위가 없는 열은 kind가 ""라서 어떤 규칙에도 쓰이지 않는다.
  const UNITS = { "%": ["%", 1], rpm: ["RPM", 1], v: ["V", 1], mv: ["V", 0.001], w: ["W", 1], mw: ["W", 0.001], a: ["A", 1], ma: ["A", 0.001], mhz: ["MHz", 1], ghz: ["MHz", 1000], khz: ["MHz", 0.001], mb: ["MB", 1], gb: ["MB", 1024], kb: ["MB", 1 / 1024], "mb/s": ["MB/s", 1], "gb/s": ["MB/s", 1024], "kb/s": ["MB/s", 1 / 1024], "gt/s": ["GT/s", 1], x: ["x", 1], "l/h": ["L/h", 1], "": ["count", 1] };
  const kindOf = (header) => {
    const unit = unitOf(header);
    if (unit === null) return ["", 1];
    if (/^(?:yes\s*\/\s*no|예\s*\/\s*아니[오요])$/i.test(unit)) return ["flag", 1];
    if (/^[^a-z0-9%/]+c$/i.test(unit) || /^c$/i.test(unit)) return ["°C", 1];
    if (/^[^a-z0-9%/]*f$/i.test(unit)) return ["°C", "F"];
    return UNITS[unit.toLowerCase()] || ["", 1];
  };
  const NOMINAL = [[/^\+?12v(?:\s*\(.*\))?$/i, 12], [/^\+?5v(?:\s*\(.*\))?$/i, 5], [/^\+?3\.3v(?:\s*\(.*\))?$/i, 3.3], [/^\+?5\s?vsb(?:\s*\(.*\))?$/i, 5], [/pcie\s*\+?12v.*(?:input\s*voltage|입력\s*전압)/i, 12]];
  const nominalOf = (header) => { const hit = kindOf(header)[0] === "V" && NOMINAL.find(([re]) => re.test(nameOf(header))); return hit ? hit[1] : null; };
  const BOARD_TEMP = /^(?:메인보드|motherboard|mainboard|칩셋(?:\s*\d+)?(?:\s*\(.*\))?|chipset(?:\s*\d+)?(?:\s*\(.*\))?(?:\s*temperature)?|pch(?:\s*temperature)?)$/i;
  const isBoardTemp = (header) => kindOf(header)[0] === "°C" && BOARD_TEMP.test(nameOf(header));
  const possible = (value, nominal) => Math.abs(value - nominal) <= nominal * RAIL_RANGE + 1e-9;
  // 12V 레일의 7V대 값이나 110°C를 넘는 메인보드 온도처럼, 불가능한 값이 절반을 넘는 열(센서 오류).
  const isBrokenRail = (header, getValues) => {
    const nominal = nominalOf(header), board = isBoardTemp(header);
    if (!nominal && !board) return false;
    const list = getValues().filter((v) => v !== null && (board || v !== 0));
    return Boolean(list.length && list.filter((v) => (board ? v > BOARD_FAKE : !possible(v, nominal))).length > list.length / 2);
  };
  // 센서 종류마다 있을 수 없는 값과 "값 없음"을 뜻하는 표식을 결측으로 돌린다. 0은 유효값이다.
  const clean = (value, kind, name, nominal) => {
    if (value === null || !Number.isFinite(value) || value === -9999 || value === -128 || value === 65535) return null;
    if (kind === "°C") return value < -20 || value > 130 || value === 127 ? null : value;
    if (kind === "RPM") return value < 0 || value > 30000 ? null : value;
    // 한도 대비 %(PPT·TDC·TDP)와 전력 보고 편차는 100%를 넘을 수 있다.
    if (kind === "%") return value < 0 || value === 255 || (value > 100 && !/limit|제한|tdp|deviation|편차/i.test(name)) ? null : value;
    if (kind === "V") return value === 127 || value === 255 || (nominal && !possible(value, nominal)) ? null : value;
    return value;
  };

  const sumOf = (list) => list.reduce((a, b) => a + b, 0);
  const maxOf = (list) => list.reduce((a, b) => (b > a ? b : a), -Infinity);
  const minOf = (list) => list.reduce((a, b) => (b < a ? b : a), Infinity);
  const f = (value, digits = 1) => value.toFixed(digits);
  const clock = (ms) => new Date(ms).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const isHdd = (name) => /^(?:ST\d{3,}|WDC?\s?WD\d|WD\d{2,}|HGST|HDS|HUS|TOSHIBA\s?(?:DT|MG|HDW|MQ)|HDD|SAMSUNG\s?HD)/i.test(name) && !/ssd|nvme/i.test(name);

  const evaluatePsu = (peak, capacity) => {
    if (!(peak > 0) || !(capacity > 0)) return null;
    const ratio = peak / capacity;
    return { hit: ratio >= 0.9, ratio };
  };

  // HWiNFO 센서 CSV가 아닌 파일을 알아본다. 알아보지 못하면 ""(그대로 분석).
  const detectWrongFile = (text) => {
    const head = String(text || "").slice(0, 4000), first = head.replace(/^\uFEFF/, "").split(/\r?\n/)[0];
    const again = " HWiNFO 센서 창 아래의 기록 시작 버튼으로 만든 CSV를 올려 주세요.";
    if (!head.trim()) return `빈 파일입니다.${again}`;
    if (/^\s*Date\s*,\s*GPU\s*Clock\s*\[MHz\]/i.test(first) || /GPU-Z/i.test(first)) return `GPU-Z 기록으로 보입니다. 센서 이름과 시간 형식이 달라 HWiNFO 규칙으로는 판정하지 않습니다.${again}`;
    if (/HWMonitor/i.test(head)) return `HWMonitor 보고서로 보입니다. 시간에 따른 기록이 아니라 판정할 수 없습니다.${again}`;
    if (/AIDA64/i.test(head)) return `AIDA64 기록으로 보입니다. 센서 이름이 달라 HWiNFO 규칙으로는 판정하지 않습니다.${again}`;
    if (/<html|<!doctype/i.test(head) || (/HWiNFO(?:32|64)?\s*(?:\(?R?\)?\s*)?(?:Version|v\d)/i.test(head) && !/^\W*"?(?:date|날짜)/i.test(first))) return `HWiNFO 시스템 보고서(HTML·TXT)로 보입니다. 시간에 따른 센서 기록이 아니라 판정할 수 없습니다.${again}`;
    return "";
  };

  const analyze = ({ headers, rows, timestamps, sourceRow, devices = {}, cpuLimit = null, number, cleanStop = false, wrongFile = "" }) => {
    const out = { version: VERSION, findings: [], log: [], statuses: {}, reasons: {}, excluded: [], summary: {}, facts: {}, psuPeak: null, tailState: null, interval: null };
    if (wrongFile) { out.unsupported = wrongFile; return out; }
    if (rows.length > MAX_ROWS || headers.length > MAX_COLS) { out.unsupported = `기록이 너무 큽니다(${rows.length.toLocaleString("ko-KR")}행·${headers.length}열, 상한 ${MAX_ROWS.toLocaleString("ko-KR")}행·${MAX_COLS.toLocaleString("ko-KR")}열). 문제가 생긴 앞뒤만 따로 기록해 주세요.`; return out; }
    const n = rows.length, deadline = Date.now() + TIME_BUDGET;

    // ── 시간 ── 뒤로 가거나 겹친 시각은 시간차 0으로 두고, 각 샘플은 다음 행까지의 시간을 대표한다.
    const t = timestamps.slice();
    let anomalies = 0, prev = null;
    const steps = [];
    for (let i = 0; i < n; i += 1) {
      if (!Number.isFinite(t[i])) { t[i] = null; anomalies += 1; continue; }
      if (prev !== null) { if (t[i] > prev) steps.push((t[i] - prev) / 1000); else { anomalies += 1; t[i] = Math.max(t[i], prev); } }
      prev = t[i];
    }
    if (n < 2 || !steps.length) { out.unsupported = n ? "시간 열을 읽지 못해 지속 시간을 잴 수 없습니다. HWiNFO에서 만든 CSV를 고치지 않고 올려 주세요." : "측정값 행이 없습니다. 기록을 시작한 뒤 몇 분 지나 멈춘 CSV를 올려 주세요."; return out; }
    steps.sort((a, b) => a - b);
    const interval = steps[Math.floor((steps.length - 1) / 2)];
    const gapSec = interval * 3;
    const valid = [];
    for (let i = 0; i < n; i += 1) if (t[i] !== null) valid.push(i);
    const w = new Array(n).fill(0);
    valid.forEach((i, k) => { const next = valid[k + 1]; const sec = next === undefined ? interval : (t[next] - t[i]) / 1000; w[i] = sec >= gapSec ? interval : sec; });
    const firstMs = t[valid[0]], lastMs = t[valid[valid.length - 1]], duration = (lastMs - firstMs) / 1000 + interval;
    const broken = (a, b) => t[a] === null || t[b] === null || (t[b] - t[a]) / 1000 >= gapSec;

    // ── 열 읽기 ──
    const sourceOf = (index) => String((sourceRow && sourceRow[index]) || "").trim();
    const cols = headers.map((header, index) => { const [kind, scale] = kindOf(header); return { header, index, kind, scale, name: nameOf(header), source: sourceOf(index), nominal: nominalOf(header) }; });
    const cache = new Map();
    const read = (col) => {
      if (!cache.has(col.index)) cache.set(col.index, rows.map((row) => {
        const v = number(row[col.index]);
        if (v === null) return null;
        return clean(col.scale === "F" ? ((v - 32) * 5) / 9 : v * col.scale, col.kind, col.name, col.nominal);
      }));
      return cache.get(col.index);
    };
    const flagCache = new Map();
    const flags = (col) => {
      if (!flagCache.has(col.index)) flagCache.set(col.index, rows.map((row) => { const raw = String(row[col.index] || "").trim(); return /^(?:yes|true|on|예|1)$/i.test(raw) ? 1 : /^(?:no|false|off|아니[요오]|0)$/i.test(raw) ? 0 : null; }));
      return flagCache.get(col.index);
    };
    const find = (kind, re, extra) => cols.filter((c) => c.kind === kind && re.test(c.name) && (!extra || extra(c)));
    const maskOf = (test) => Array.from({ length: n }, (_, i) => t[i] !== null && Boolean(test(i)));
    const none = () => new Array(n).fill(false);
    const any = (mask) => mask.some(Boolean);
    const both = (a, b) => a.map((v, i) => v && b[i]);

    // ── 동결·드롭아웃(LOG-04) ──
    // 동결은 원래 계속 흔들리는 센서만 본다. 칩셋·드라이브 온도, SoC 전압, 5V·3.3V, 수명·개수·플래그는 정상 PC에서도
    // 몇 분 동안 값이 그대로다(실제 한글 로그에서 확인). 드롭아웃은 숫자 센서 전체를 본다.
    const LIVELY = [["°C", /^cpu\s*(?:package|\((?:tctl|tdie))|^core\s*max$|^gpu\s*(?:temperature|온도)$|^gpu.*(?:hot\s*-?spot|핫스팟)/i], ["V", /pcie\s*\+?12v|16-?pin|hvpwr|12vhpwr/i], ["W", /^(?:cpu\s*package\s*power|cpu\s*패키지\s*전력\s*소비|gpu\s*power|gpu\s*전력\s*소비)/i]];
    const checked = new Map();
    const excludedWhy = (col) => {
      if (checked.has(col.index)) return checked.get(col.index);
      const values = read(col), list = values.filter((v) => v !== null);
      let why = "";
      if (duration >= MIN_SEG && list.length >= 2) {
        let last = n - 1;
        while (last >= 0 && values[last] === null) last -= 1;
        if (LIVELY.some(([kind, re]) => kind === col.kind && re.test(col.name)) && list.every((v) => v === list[0])) why = "기록 내내 값이 똑같음";
        else if (t[last] !== null && (lastMs - t[last]) / 1000 >= MIN_SEG / 2 && rows.slice(last + 1).every((row) => number(row[col.index]) === null)) why = "기록 중간부터 값이 비어 있음";
      }
      if (why) out.excluded.push({ name: col.name, why });
      checked.set(col.index, why);
      return why;
    };
    const live = (col) => (col.kind === "flag" ? flags(col).some((v) => v !== null) : read(col).some((v) => v !== null) && !excludedWhy(col));
    const pickCols = (kind, re, extra) => find(kind, re, extra).filter(live);
    const firstOf = (...tests) => { for (const [kind, re, extra] of tests) { const c = pickCols(kind, re, extra)[0]; if (c) return c; } return null; };

    // ── 구간 ── 공백을 건너 이어 붙이지 않는다.
    const runsOf = (mask) => {
      const runs = [];
      let cur = null;
      for (let i = 0; i < n; i += 1) {
        if (cur && (!mask[i] || broken(cur.to, i))) { runs.push(cur); cur = null; }
        if (mask[i] && t[i] !== null) { if (cur) cur.to = i; else cur = { from: i, to: i }; }
      }
      if (cur) runs.push(cur);
      return runs;
    };
    const secOf = (from, to, mask) => { let s = 0; for (let i = from; i <= to; i += 1) if (!mask || mask[i]) s += w[i]; return s; };
    const gapInside = (from, to) => { for (let i = from + 1; i <= to; i += 1) if (broken(i - 1, i)) return true; return false; };
    // 10초 이내로 끊긴 곳은 잇고, 60초보다 짧은 구간은 버린다.
    const segmentsOf = (mask, minSec = MIN_SEG) => {
      const segs = [];
      runsOf(mask).forEach((run) => {
        const last = segs[segs.length - 1];
        if (last && secOf(last.to + 1, run.from - 1) <= DIP && !gapInside(last.to, run.from)) last.to = run.to; else segs.push({ ...run });
      });
      return segs.filter((s) => secOf(s.from, s.to) >= minSec);
    };
    const fill = (runs) => { const m = none(); runs.forEach((r) => { for (let i = r.from; i <= r.to; i += 1) if (t[i] !== null) m[i] = true; }); return m; };
    const scopeOf = (mask, label, missing = "") => {
      const segs = missing ? [] : segmentsOf(mask), m = fill(segs), warm = none();
      segs.forEach((s) => { for (let i = s.from; i <= s.to; i += 1) if (t[i] !== null && (t[i] - t[s.from]) / 1000 >= WARMUP) warm[i] = true; });
      return { segs, mask: m, warm, label, why: missing || (segs.length ? "" : `${label}이 60초 이상 이어진 적이 없음`) };
    };
    // "지속": 조건을 충족한 시간의 합이 기준 이상이고, 그 구간에서 충족 비율이 80% 이상. 한 샘플 벗어났다고 끊지 않는다.
    const held = (mask, sec = HOLD) => {
      const list = [];
      runsOf(mask).forEach((run) => {
        const ok = secOf(run.from, run.to), last = list[list.length - 1];
        if (last && !gapInside(last.to, run.from) && (last.ok + ok) / secOf(last.from, run.to) >= RATIO) { last.to = run.to; last.ok += ok; last.count += run.to - run.from + 1; }
        else list.push({ ...run, ok, count: run.to - run.from + 1 });
      });
      return list.filter((r) => r.ok >= sec - 1e-6 && r.count >= 2);
    };
    const longest = (runs) => Math.round(maxOf(runs.map((r) => r.ok)));

    // ── 통계 ── 모두 시간 가중.
    const stat = (values, mask) => {
      const idx = [];
      for (let i = 0; i < n; i += 1) if (values[i] !== null && mask[i]) idx.push(i);
      if (!idx.length) return null;
      const sec = sumOf(idx.map((i) => w[i]));
      const quantile = (q) => {
        const order = idx.slice().sort((a, b) => values[a] - values[b]);
        let acc = 0;
        for (const i of order) { acc += w[i]; if (acc >= sec * q - 1e-9) return values[i]; }
        return values[order[order.length - 1]];
      };
      const few = idx.length < FEW;
      return { n: idx.length, sec, few, mean: sec ? sumOf(idx.map((i) => values[i] * w[i])) / sec : sumOf(idx.map((i) => values[i])) / idx.length, median: quantile(0.5), top: (q = 0.95) => quantile(few ? 0.5 : q), max: maxOf(idx.map((i) => values[i])), min: minOf(idx.map((i) => values[i])), label: few ? "중앙값(샘플이 적음)" : "95% 지점" };
    };
    const enough = (s, sec = WARMUP) => Boolean(s && s.n >= 2 && s.sec >= sec);
    // 구간을 앞뒤 절반으로 나눈 평균 차이(뒤 - 앞).
    const halves = (values, from, to) => {
      const total = secOf(from, to);
      let acc = 0, mid = from;
      while (mid < to && acc + w[mid] <= total / 2) { acc += w[mid]; mid += 1; }
      const part = (a, b) => stat(values, maskOf((i) => i >= a && i <= b));
      const a = part(from, mid - 1), b = part(mid, to), all = part(from, to);
      if (!a || !b) return null;
      let last = to;
      while (last > from && values[last] === null) last -= 1;
      return { diff: b.mean - a.mean, a: a.mean, b: b.mean, max: all.max, last: values[last] };
    };
    const rising = (values, run) => { const h = halves(values, run.from, run.to); return h && h.diff >= 3 - 1e-9 && h.last >= h.max - NEAR_MAX ? h : null; };
    // 클럭 하락 동반: 같은 부하 구간에서 앞 1분 평균보다 뒤 평균이 5% 이상 낮음. 비교할 수 없으면 null.
    const clockDrop = (col, scope) => {
      if (!col) return null;
      const values = read(col);
      let worst = null;
      scope.segs.forEach((s) => {
        const a = stat(values, maskOf((i) => i >= s.from && i <= s.to && (t[i] - t[s.from]) / 1000 < 60)), b = stat(values, maskOf((i) => i >= s.from && i <= s.to && (t[i] - t[s.from]) / 1000 >= 60));
        if (!enough(a) || !enough(b) || b.mean > a.mean * 0.95) return;
        if (!worst || b.mean / a.mean < worst.b / worst.a) worst = { a: a.mean, b: b.mean };
      });
      return worst;
    };
    const dropText = (d, unit = "MHz") => (d ? `, 클럭 ${Math.round(d.a)}→${Math.round(d.b)}${unit}` : "");
    // 누적 개수: 값이 줄면(재부팅·재시작) 세션을 나누고, 세션마다 최대-최소를 더한다.
    const growth = (col) => {
      const values = read(col), mask = none();
      let total = 0, last = null;
      values.forEach((v, i) => { if (v === null) return; if (last !== null && v > last) { total += v - last; mask[i] = true; } last = v; });
      const list = values.filter((v) => v !== null);
      // SMART 정규화 값(100·200·253처럼 고정)은 실제 개수가 아니다.
      const normalized = list.length > 0 && list.every((v) => v === list[0]) && list[0] >= 100 && list[0] <= 253;
      return { col, total, mask, last, normalized };
    };

    // ── 결과 기록 ──
    const tailMask = maskOf((i) => t[i] > lastMs - 60000);
    const order = { skip: 0, na: 1, clear: 2, hit: 3 };
    const setStatus = (id, status) => { if (!(order[out.statuses[id]] >= order[status])) out.statuses[id] = status; };
    const clear = (id) => setStatus(id, "clear");
    const na = (id, reason) => { if (!out.reasons[id] || out.statuses[id] === "skip") out.reasons[id] = reason; setStatus(id, "na"); };
    const skip = (id, reason) => { setStatus(id, "skip"); if (!out.reasons[id]) out.reasons[id] = reason; };
    const hit = (id, { mask, values, low, few, ...rest }) => {
      setStatus(id, "hit");
      const item = { id, part: RULES[id], device: "", group: GROUP[id] || id, ...rest };
      if (few) { item.conf = down[item.conf]; item.few = true; }
      if (mask && any(mask)) {
        let worst = null, count = 0, sec = 0;
        for (let i = 0; i < n; i += 1) {
          if (!mask[i]) continue;
          count += 1; sec += w[i];
          if (values && values[i] !== null && (worst === null || (low ? values[i] < values[worst] : values[i] > values[worst]))) worst = i;
        }
        if (worst === null) worst = mask.indexOf(true);
        item.samples = count; item.seconds = Math.round(sec); item.worstAt = clock(t[worst]);
        item.tail = tailMask.some((v, i) => v && mask[i]);
        // 기록 첫 줄부터 있던 상태(약한 배터리, 켜져 있던 경고)는 언제 시작됐는지 모르므로 "동시에 시작"으로 세지 않는다.
        item.onsets = runsOf(mask).filter((r) => r.from !== valid[0]).slice(0, 300).map((r) => Math.round(t[r.from] / 1000)); // LOG-06용 시작 시각
      }
      out.findings.push(item);
    };
    // 규칙 묶음 실행: 하나가 실패하거나 시간이 다 돼도 나머지 결과는 살린다.
    const rule = (ids, run) => {
      const list = ids.split(" ");
      if (list.every((id) => DISABLED.has(id))) { list.forEach((id) => skip(id, "점검 중인 규칙")); return; }
      if (Date.now() > deadline) { list.forEach((id) => na(id, "기록이 커서 시간 안에 판정하지 못함")); return; }
      try { run(list[0]); } catch (error) { list.forEach((id) => { if (!out.statuses[id]) na(id, "이 항목을 계산하지 못함"); }); if (typeof console !== "undefined") console.warn("HWiNFO 규칙 계산 실패", list.join(), error); }
      list.forEach((id) => { if (DISABLED.has(id)) { out.findings = out.findings.filter((x) => x.id !== id); out.statuses[id] = "skip"; } else if (!out.statuses[id]) clear(id); });
    };

    // ── 장치 나누기 ── 끝의 출처 행이 있으면 그 이름으로, 없으면(갑자기 끊긴 로그) 같은 센서 이름이 다시 나오는 자리에서 나눈다.
    // 결과에는 모델명 대신 번호로 적는다.
    const split = (list, isAnchor, keyOf) => {
      const groups = [], bySource = new Map();
      list.forEach((col) => {
        const key = col.source ? keyOf(col.source) : "";
        if (key) {
          if (!bySource.has(key)) { const g = { model: key, cols: [] }; bySource.set(key, g); groups.push(g); }
          bySource.get(key).cols.push(col);
          return;
        }
        let cur = groups[groups.length - 1];
        if (!cur || cur.model || (isAnchor(col) && cur.cols.some(isAnchor))) { cur = { model: "", cols: [] }; groups.push(cur); }
        cur.cols.push(col);
      });
      return groups;
    };
    const within = (g, kind, re) => g.cols.filter((c) => c.kind === kind && re.test(c.name) && live(c));
    const one = (g, kind, re) => within(g, kind, re)[0] || null;

    const isGpuCol = (c) => /^(?:gpu\b|성능\s*제한|performance\s*limit)/i.test(c.name) || /^(?:dGPU|iGPU|GPU)\s*\[/i.test(c.source);
    const GPU_TEMP = /^gpu\s*(?:core\s*)?(?:temperature|temp|온도)$/i;
    const gpus = split(cols.filter((c) => isGpuCol(c) || /^pcie\s*(?:link\s*(?:speed|width)|링크\s*속도)$/i.test(c.name)), (c) => c.kind === "°C" && GPU_TEMP.test(c.name),
      (s) => (/^(?:dGPU|iGPU|GPU)\s*\[/i.test(s) ? s.replace(/^((?:dGPU|iGPU|GPU)\s*\[#\d+\]\s*:\s*[^:]+).*$/i, "$1").trim() : "")).filter((g) => g.cols.some(isGpuCol)).map((g, k, all) => {
      // SLI 동기화 제한 사유는 NVIDIA 카드에만 있는 열이다. 출처 행이 없는 로그에서 제조사를 알 수 있는 유일한 단서다.
      const vendor = /nvidia|geforce|quadro|\brtx\b|\bgtx\b/i.test(g.model) ? "nvidia" : /\bamd\b|radeon/i.test(g.model) ? "amd" : g.cols.some((c) => /sli\s*gpuboost/i.test(c.name)) ? "nvidia" : g.model ? "other" : "";
      const load = one(g, "%", /^gpu\s*(?:core\s*load|core\s*usage|utilization|load|usage|코어\s*사용량)$/i);
      const use = load && read(load);
      return { ...g, vendor, use, device: all.length > 1 ? `GPU #${k + 1}` : "",
        temp: one(g, "°C", GPU_TEMP), spot: one(g, "°C", /^gpu\s*(?:hot\s*-?spot|핫스팟)(?:\s*(?:temperature|온도))?$/i), mem: one(g, "°C", /memory\s*junction|메모리\s*접합/i),
        clock: one(g, "MHz", /^gpu\s*(?:core\s*)?(?:clock|클럭)$/i), memClock: one(g, "MHz", /^gpu\s*(?:memory\s*clock|메모리\s*클럭)$/i),
        rpm: within(g, "RPM", /fan|팬/i), pct: within(g, "%", /^gpu\s*(?:fan|팬)/i),
        power: one(g, "W", /^(?:gpu\s*power(?:\s*\(total\))?|gpu\s*전력\s*소비(?:\s*\(total\))?|total\s*(?:board|graphics)\s*power.*)$/i),
        v12: within(g, "V", /pcie\s*\+?12v.*(?:input\s*voltage|입력\s*전압)/i),
        busy: scopeOf(maskOf((i) => use && use[i] >= LOAD), "GPU 사용률 50% 이상 구간", use ? "" : "GPU 사용률 센서 없음"),
        heavy: scopeOf(maskOf((i) => use && use[i] >= 80), "GPU 사용률 80% 이상 구간", use ? "" : "GPU 사용률 센서 없음") };
    });

    const cpuModel = String(devices.cpu || "");
    const amdCols = cols.some((c) => /svi[23]\s*tfn|tctl/i.test(c.name));
    const cpuKind = !cpuModel ? (amdCols ? "amd?" : "") : /ryzen/i.test(cpuModel) ? (/\b[79]\d{3}(?:X3D2?|XT|X|F)?\b(?!\s*(?:HX|HS|U|H))/i.test(cpuModel) && !/threadripper|\bAI\b/i.test(cpuModel) ? "am5" : "amd") : /amd|athlon|epyc|threadripper/i.test(cpuModel) ? "amd" : /\bi[3579]-1[34]\d{3}KF?S?\b/i.test(cpuModel) ? "i1314k" : /intel|core\(tm\)/i.test(cpuModel) ? "intel" : "other";
    const battery = cols.some((c) => /^battery\b/i.test(c.source)) || cols.some((c) => c.kind === "%" && /^wear\s*level$/i.test(c.name));
    out.facts = { cpu: cpuKind, ryzen: !cpuModel ? (amdCols ? true : null) : /ryzen/i.test(cpuModel), laptop: battery || /\b(?:i[3579]-\d{4,5}|\d{4}|(?:ultra\s*[579]\s*)?\d{3})(?:HX3D|HX|HS|HK|HQ|H|U|P|Y)\b/i.test(cpuModel), cpuModel, gpuModel: gpus.map((g) => g.model.replace(/^[^:]*:\s*/, "")).filter(Boolean).join(", ") };

    const cpuTemp = firstOf(["°C", /^cpu\s*package(?:\s*temperature)?$/i], ["°C", /^cpu\s*\(tctl\/tdie\)$/i], ["°C", /^cpu\s*\((?:tdie|tctl)\)$/i], ["°C", /^core\s*max$/i]);
    const cpuLoad = firstOf(["%", /^(?:total\s*cpu\s*usage|총\s*cpu\s*사용량)$/i]);
    const cpuPower = firstOf(["W", /^cpu\s*(?:package\s*power|패키지\s*전력\s*소비)$/i]);
    const coreClock = firstOf(["MHz", /^(?:core\s*clocks?|코어\s*클럭)\s*\(avg\)$/i], ["MHz", /^core\s*0\s*(?:clock|클럭)/i]);
    const cTemp = cpuTemp && read(cpuTemp), cUse = cpuLoad && read(cpuLoad), cClock = coreClock && read(coreClock);
    const known = cpuLimit && cpuTemp && !(/tctl/i.test(cpuTemp.name) && !/tdie/i.test(cpuTemp.name)) ? cpuLimit : null;
    const cpuMax = known ? known.t : 95;

    const cpuBusy = scopeOf(maskOf((i) => cUse && cUse[i] >= LOAD), "CPU 사용률 50% 이상 구간", cUse ? "" : "총 CPU 사용률 센서 없음");
    const allCore = scopeOf(maskOf((i) => cUse && cUse[i] >= 95), "전 코어 고부하(총 사용률 95% 이상) 구간", cUse ? "" : "총 CPU 사용률 센서 없음");
    const uses = [cUse, ...gpus.map((g) => g.use)].filter(Boolean);
    const anyBusy = scopeOf(maskOf((i) => uses.some((v) => v[i] >= LOAD)), "CPU·GPU 부하 구간", uses.length ? "" : "CPU·GPU 사용률 센서 없음");
    // 유휴: 기준 미만이 3분 이상 이어지고, 직전 부하가 끝난 지 3분이 지난 부분만. 게임 직후의 잔열을 유휴 고온으로 보지 않는다.
    const idleOf = (test, label, missing) => {
      const m = none();
      if (!missing) segmentsOf(maskOf(test), IDLE_SEC).forEach((s) => {
        const before = anyBusy.segs.filter((b) => b.to < s.from).pop() || anyBusy.segs.find((b) => b.from <= s.to && b.to >= s.from);
        for (let i = s.from; i <= s.to; i += 1) if (t[i] !== null && !anyBusy.mask[i] && (!before || (t[i] - t[before.to]) / 1000 >= IDLE_SEC)) m[i] = true;
      });
      return { mask: m, label, why: missing || (any(m) ? "" : `${label}이 3분 이상 이어진 유휴 구간 없음`) };
    };
    const cpuIdle = idleOf((i) => cUse[i] !== null && cUse[i] < IDLE, "CPU 사용률 15% 미만", cUse ? "" : "총 CPU 사용률 센서 없음");
    const deepIdle = idleOf((i) => cUse[i] !== null && cUse[i] < 5, "CPU 사용률 5% 미만", cUse ? "" : "총 CPU 사용률 센서 없음");
    const allIdle = idleOf((i) => uses.every((v) => v[i] !== null && v[i] < IDLE), "CPU·GPU 사용률 15% 미만", uses.length ? "" : "CPU·GPU 사용률 센서 없음");
    // 파워 규칙의 부하는 전력으로 나눈다(GPU 전력, CPU가 있으면 합산). 전력 센서가 없거나 너무 작으면 사용률로 나눈다.
    const watts = [cpuPower, ...gpus.map((g) => g.power)].filter(Boolean).map(read);
    const total = Array.from({ length: n }, (_, i) => (watts.length && watts.every((v) => v[i] !== null) ? sumOf(watts.map((v) => v[i])) : null));
    const peakWatt = maxOf(total.map((v) => (v === null ? -1 : v)));
    const powerBusy = peakWatt >= POWER.min ? scopeOf(maskOf((i) => total[i] !== null && total[i] >= peakWatt * POWER.ratio), "전력을 많이 쓴 구간") : anyBusy;

    // Yes/No 플래그 공통: 부하 중 10초 이상 또는 (repeat) 30초 넘게 떨어져 3회 이상 → 확정적 신호, 그보다 짧으면 참고.
    const flagRule = (id, list, scope, missing, repeat, item) => {
      const use = list.filter(live);
      if (!use.length) { na(id, missing); return; }
      const on = maskOf((i) => use.some((c) => flags(c)[i] === 1));
      if (!any(on)) { clear(id); return; }
      const inLoad = both(on, scope.mask), runs = held(inLoad, 10);
      const episodes = runsOf(inLoad).reduce((acc, r) => { const last = acc[acc.length - 1]; if (last && (t[r.from] - t[last.to]) / 1000 < 30) last.to = r.to; else acc.push({ ...r }); return acc; }, []);
      const names = use.filter((c) => flags(c).includes(1)).map((c) => c.name).slice(0, 3).join(", ");
      if (runs.length || (repeat && episodes.length >= 3)) hit(id, { ...item, level: "danger", conf: "definite", mask: inLoad, observed: `${names} = Yes ${episodes.length}회`, limit: "부하 중 10초 이상 또는 3회 이상(정상은 No)", scope: scope.label });
      else hit(id, { ...item, title: item.brief, level: "info", conf: "ref", mask: on, observed: `${names} = Yes`, limit: "짧게만 켜져 참고로 표시", scope: any(inLoad) ? scope.label : "부하 구간 밖" });
    };
    const REPASTE = "보증 기간 안의 완제품·노트북은 직접 분해하면 보증이 제한될 수 있으니 구매처 A/S를 먼저 확인하세요.";

    // ═══ CPU·메인보드 ═══
    const cpuThrottle = cols.filter((c) => c.kind === "flag" && /thermal\s*throttling|열\s*조절/i.test(c.name) && !/prochot\s*ext|\bvr\b|power/i.test(c.name) && !isGpuCol(c));
    rule("CPU-01", (id) => flagRule(id, cpuThrottle, cpuBusy, "CPU 열 쓰로틀링 플래그 없음", true, {
      title: "CPU가 과열을 막으려고 속도를 낮춘 기록(열 쓰로틀링)이 있습니다", brief: "CPU 열 쓰로틀링(과열 보호 감속) 플래그가 짧게 켜졌습니다",
      action: "CPU 쿨러가 흔들리지 않는지, 팬이 도는지, 방열판에 먼지가 없는지 확인하세요.", then: "그대로면 서멀구리스를 다시 바르고 케이스 통풍을 개선하세요.", caution: REPASTE }));

    rule("CPU-02", (id) => {
      if (!cpuTemp) return na(id, "CPU 패키지 온도 센서 없음");
      if (cpuBusy.why) return na(id, cpuBusy.why);
      const s = stat(cTemp, cpuBusy.warm);
      if (!enough(s)) return na(id, "부하 시작 30초 이후의 CPU 온도 값이 부족함");
      const p = s.top();
      if (p < cpuMax) return clear(id);
      const danger = p >= cpuMax + 5, drop = clockDrop(coreClock, cpuBusy);
      return hit(id, { level: danger ? "danger" : "caution", conf: danger || drop ? "strong" : "weak", few: s.few, mask: maskOf((i) => cpuBusy.warm[i] && cTemp[i] >= cpuMax), values: cTemp, scope: cpuBusy.label,
        title: "부하 중 CPU 온도가 한계에 가까워 냉각 부족이 의심됩니다", observed: `${cpuTemp.name} ${s.label} ${f(p)}°C${dropText(drop)}`, limit: `주의 ${cpuMax}°C·위험 ${cpuMax + 5}°C(${known ? `${known.name}의 제조사 한계 ${known.t}°C 기준` : "모델을 몰라 일반 기준"})`,
        action: "CPU 팬·펌프가 도는지, 방열판 먼지와 케이스 통풍을 확인하세요.", then: "그대로면 쿨러를 다시 장착하고 서멀구리스를 새로 바르세요.", caution: REPASTE,
        note: danger ? "" : known ? "한계 온도 근처까지 올려 쓰는 부스트는 정상 동작일 수 있습니다. 성능 저하나 소음이 함께 있을 때 점검하세요." : amdCols ? "AMD 라이젠은 95°C가 설계 한계인 모델이 많아 정상 부스트일 수 있습니다." : "" });
    });

    rule("CPU-03", (id) => {
      if (!cpuTemp) return na(id, "CPU 패키지 온도 센서 없음");
      if (cpuIdle.why) return na(id, cpuIdle.why);
      clear(id);
      // 노트북은 기준이 5°C 높다. 기기 종류는 화면에서 고를 수 있어 두 기준의 결과를 모두 만들어 둔다.
      return [[80, false], [85, true]].forEach(([limit, laptop]) => {
        const runs = held(maskOf((i) => cpuIdle.mask[i] && cTemp[i] !== null && cTemp[i] >= limit), 60);
        if (runs.length) hit(id, { when: { laptop }, level: "danger", conf: "strong", mask: fill(runs), values: cTemp, scope: "CPU 사용률 15% 미만 유휴 구간", title: "쉬는 중에도 CPU 온도가 높아 쿨러 장착·서멀 상태가 의심됩니다",
          observed: `${cpuTemp.name} 평균 ${f(stat(cTemp, fill(runs)).mean)}°C`, limit: `${limit}°C 이상 60초(${laptop ? "노트북" : "데스크톱"} 기준)`,
          action: "전원 계획의 '최소 프로세서 상태'가 100%인지, 뒤에서 도는 업데이트가 없는지 확인하세요.", then: "그대로면 쿨러 장착과 서멀구리스를 확인하세요.", caution: REPASTE });
      });
    });

    rule("CPU-04", (id) => {
      if (!cpuTemp) return na(id, "CPU 패키지 온도 센서 없음");
      if (cpuBusy.why) return na(id, cpuBusy.why);
      if (interval > 5) return na(id, `기록 간격이 ${f(interval)}초라 10초 안의 온도 변화를 볼 수 없음`);
      const starts = cpuBusy.segs.filter((s) => s.from > 0 && !broken(s.from - 1, s.from));
      if (!starts.length) return na(id, "부하가 시작되는 순간이 기록되지 않음");
      const mask = none();
      let best = null;
      starts.forEach((s) => {
        const before = stat(cTemp, maskOf((i) => i < s.from && i >= s.from - 3));
        if (!before) return;
        const hot = [];
        for (let i = s.from; i <= s.to && (t[i] - t[s.from - 1]) / 1000 <= 10; i += 1) if (cTemp[i] !== null && cTemp[i] >= 95 && cTemp[i] - before.median >= 30) hot.push(i);
        if (hot.length < 2) return; // 한 샘플만 튄 값은 세지 않는다
        hot.forEach((i) => { mask[i] = true; });
        const peak = maxOf(hot.map((i) => cTemp[i]));
        if (!best || peak - before.median > best.peak - best.before) best = { before: before.median, peak, sec: (t[hot[0]] - t[s.from - 1]) / 1000 };
      });
      if (!best) return clear(id);
      return hit(id, { level: "danger", conf: "strong", mask, values: cTemp, scope: "부하가 시작된 뒤 10초", title: "부하가 걸리자마자 CPU 온도가 급등해 쿨러 밀착 문제가 의심됩니다",
        observed: `약 ${Math.max(1, Math.round(best.sec))}초 만에 ${f(best.before)}°C → ${f(best.peak)}°C`, limit: "10초 안에 30°C 이상 올라 95°C 도달",
        action: "쿨러가 단단히 고정돼 있는지, 수랭이면 펌프가 도는지 확인하세요.", then: "그대로면 쿨러를 다시 장착하고 서멀구리스를 새로 바르세요.", caution: REPASTE, note: known && known.t <= 95 ? `이 CPU는 ${known.t}°C가 설계 한계라 무거운 작업에서는 정상 부스트로도 빠르게 도달할 수 있습니다.` : "" });
    });

    // 코어 온도는 같은 종류(P/E)·같은 CCD끼리만 비교한다. CSV만으로 코어 종류를 다 알 수 없어 참고까지만 올린다.
    rule("CPU-05", (id) => {
      const groups = new Map();
      pickCols("°C", /^(?:[pe]-?core|core)\s*\d+(?:\s*\(ccd\d+\))?$/i).forEach((c) => {
        const key = `${(/^([pe])-?core/i.exec(c.name) || ["", ""])[1].toUpperCase()}${(/\(ccd\d+\)/i.exec(c.name) || [""])[0]}`;
        groups.set(key, [...(groups.get(key) || []), c]);
      });
      const hybrid = /\bi[3579]-1[234]\d{3}|\bultra\s*[3579]\b/i.test(cpuModel);
      const usable = [...groups.entries()].filter(([key, list]) => list.length >= 2 && !(hybrid && !key));
      if (!groups.size) return na(id, "코어별 온도 센서 없음");
      if (!usable.length) return na(id, hybrid ? "P코어·E코어를 구분할 수 없음" : "비교할 코어 온도가 부족함");
      if (cpuBusy.why) return na(id, cpuBusy.why);
      return usable.forEach(([key, list]) => {
        const values = list.map(read);
        const gap = Array.from({ length: n }, (_, i) => { const row = values.map((v) => v[i]).filter((v) => v !== null); return row.length >= 2 ? maxOf(row) - minOf(row) : null; });
        const runs = held(maskOf((i) => cpuBusy.warm[i] && gap[i] !== null && gap[i] >= 15));
        if (runs.length) hit(id, { level: "info", conf: "ref", mask: fill(runs), values: gap, scope: cpuBusy.label, title: "CPU 코어끼리 온도 차이가 큽니다", observed: `${key ? `${key} ` : ""}코어 ${list.length}개의 최고-최저 차이 평균 ${f(stat(gap, fill(runs)).mean)}°C`, limit: "15°C 이상",
          action: "쿨러가 한쪽으로 기울지 않았는지, 고정 나사가 고르게 조여졌는지 확인하세요.", note: "센서 기록만으로는 코어 종류(P·E코어)를 다 구분할 수 없어 참고로만 표시합니다." });
      });
    });

    // 유휴 고전압. VID(요청 전압)는 쓰지 않는다.
    rule("CPU-06", (id) => {
      const vr = firstOf(["V", /^cpu\s*core\s*voltage\s*\(vr\s*vout\)$/i], ["V", /^(?:cpu\s*core\s*voltage|cpu\s*코어\s*전압)\s*\(svi[23]\s*tfn\)$|^cpu\s*vddcr_vdd\s*(?:voltage|전압)\s*\(svi3\s*tfn\)$/i]), vcore = vr || firstOf(["V", /^(?:cpu\s*)?vcore$/i]);
      if (!vcore) return na(id, "CPU 실제 전압(Vcore) 센서 없음");
      if (!cpuPower) return na(id, "CPU 패키지 전력 센서 없음");
      if (deepIdle.why) return na(id, deepIdle.why);
      const volt = read(vcore), watt = read(cpuPower), s = stat(volt, deepIdle.mask), p = stat(watt, deepIdle.mask);
      if (!enough(s) || !p) return na(id, "유휴 구간의 전압·전력 값이 부족함");
      const mask = maskOf((i) => deepIdle.mask[i] && volt[i] !== null && volt[i] >= 1.4), ratio = secOf(0, n - 1, mask) / s.sec;
      if (ratio < 0.8 || p.mean < 40) return clear(id);
      return hit(id, { kindRule: "i1314k", superio: !vr, level: "danger", conf: "strong", voltage: true, mask, values: volt, scope: "CPU 사용률 5% 미만 유휴 구간", title: "쉬는 중에도 CPU 전압과 전력이 내려가지 않습니다",
        observed: `${vcore.name} 1.40V 이상이 유휴 시간의 ${Math.round(ratio * 100)}%, 평균 ${f(s.mean, 3)}V·${f(p.mean)}W`, limit: "1.40V 이상이 80% 이상이면서 평균 40W 이상",
        action: "전원 계획의 '최소 프로세서 상태'가 100%인지 확인하세요.", then: "메인보드 BIOS(마이크로코드)를 최신으로 올리고 C-State 설정을 기본값으로 돌리세요.", bios: true });
    });

    rule("CPU-07", (id) => {
      const soc = firstOf(["V", /soc.*svi3\s*tfn/i, (c) => !/vrm/i.test(c.name)]);
      if (!soc) return na(id, "SoC 전압(SVI3) 센서 없음");
      if (cpuBusy.why) return na(id, cpuBusy.why);
      const volt = read(soc), s = stat(volt, cpuBusy.mask);
      if (!enough(s)) return na(id, "부하 중 SoC 전압 값이 부족함");
      const p = s.top();
      if (p <= 1.3) return clear(id);
      return hit(id, { kindRule: "am5", level: p > 1.35 ? "danger" : "caution", conf: p > 1.35 ? "strong" : "weak", few: s.few, voltage: true, safety: true, mask: maskOf((i) => cpuBusy.mask[i] && volt[i] !== null && volt[i] > 1.3), values: volt, scope: cpuBusy.label,
        title: "CPU SoC 전압(VSOC, CPU 안 메모리 컨트롤러 전압)이 AMD의 1.3V 상한을 넘었습니다", observed: `${soc.name} ${s.label} ${f(p, 3)}V`, limit: "주의 1.30V·위험 1.35V 초과",
        action: "EXPO/XMP를 끄고 기본 메모리 속도로 돌려 전압이 내려가는지 확인하세요.", then: "메인보드 BIOS를 최신으로 올리세요. 전압 제한이 들어간 버전입니다.", bios: true });
    });

    let wheaMask = null;
    rule("CPU-08", (id) => {
      const whea = (re) => pickCols("count", re, (c) => (sourceRow ? /whea|hardware\s*errors/i.test(c.source) : true)).map(growth);
      const fatal = whea(/^uncorrected\s*errors$/i), corrected = whea(/^corrected\s*errors$/i), all = whea(/^(?:total\s*errors|총\s*오류)$/i);
      if (!fatal.length && !corrected.length && !all.length) return na(id, "WHEA 오류 개수 센서 없음");
      const add = (list) => sumOf(list.map((g) => g.total));
      // Total은 두 값의 합이라 더하지 않는다. 구분 열이 없을 때만 쓴다.
      const nf = add(fatal), nc = fatal.length || corrected.length ? add(corrected) : add(all);
      if (!nf && !nc) return clear(id);
      const list = nf ? fatal : corrected.length ? corrected : all;
      wheaMask = maskOf((i) => list.some((g) => g.mask[i]));
      const times = wheaMask.filter(Boolean).length, inLoad = both(wheaMask, anyBusy.mask).filter(Boolean).length;
      return hit(id, { needs: "xmp", level: "danger", conf: nf ? "definite" : "strong", mask: wheaMask, scope: anyBusy.why ? "기록 전체" : `기록 전체(증가 ${times}번 중 ${inLoad}번이 부하 중)`, title: `Windows가 보고한 하드웨어 오류(WHEA)가 기록 중에 늘었습니다${nf ? "(수정 못 한 오류 포함)" : ""}`,
        observed: [nf ? `수정 못 함 +${nf}건` : "", nc ? `${fatal.length || corrected.length ? "수정됨" : "합계"} +${nc}건` : ""].filter(Boolean).join(", "), limit: "기록 중 1건이라도 증가(정상은 0)",
        action: "이벤트 뷰어의 WHEA-Logger 18·19번에서 같은 APIC ID가 반복되는지 확인하세요.", then: "오버클럭·언더볼트·XMP/EXPO를 기본값으로 돌려 비교하고, 계속 늘면 MemTest86을 실행하세요." });
    });

    // 스레드별 사용률·유효 클럭과 그 코어의 표시 클럭을 짝지어 고부하 구간에서만 비교한다.
    rule("CPU-09", (id) => {
      const bad = [], mask = none();
      let pairs = 0, judged = false;
      find("MHz", /^core\s*\d+\s*(?:t\d+\s*)?(?:effective\s*clock|유효\s*클럭)$/i).forEach((eff) => {
        const [, core, thread = ""] = /^core\s*(\d+)\s*(t\d+)?/i.exec(eff.name);
        const shown = firstOf(["MHz", new RegExp(`^core\\s*${core}\\s*(?:clock|클럭)(?:\\s*\\(.*\\))?$`, "i")]), use = firstOf(["%", new RegExp(`^core\\s*${core}\\s*${thread}\\s*(?:usage|사용량)$`, "i")]);
        if (!shown || !use || !live(eff)) return;
        pairs += 1;
        const u = read(use), a = read(shown), b = read(eff);
        const seg = scopeOf(maskOf((i) => u[i] !== null && u[i] >= 95), "");
        const m = maskOf((i) => seg.mask[i] && a[i] !== null && b[i] !== null), sa = stat(a, m), sb = stat(b, m);
        if (!enough(sa)) return;
        judged = true;
        if ((sa.mean - sb.mean) / sa.mean > 0.03 || sa.mean - sb.mean > 150) { bad.push({ core, a: sa.mean, b: sb.mean }); m.forEach((v, i) => { if (v) mask[i] = true; }); }
      });
      if (!pairs) return na(id, "코어별 사용률·표시 클럭·유효 클럭 센서가 갖춰지지 않음");
      if (!judged) return na(id, "코어 사용률 95% 이상이 60초 이상 이어진 구간 없음");
      if (!bad.length) return clear(id);
      const x = bad.reduce((p, q) => (q.a - q.b > p.a - p.b ? q : p));
      return hit(id, { kindRule: "ryzen", level: "caution", conf: "weak", mask, scope: "코어 사용률 95% 이상 구간", title: "표시 클럭보다 실제 클럭이 낮아 전압 여유 부족(클럭 스트레칭)이 의심됩니다", observed: `코어 ${x.core} 표시 ${Math.round(x.a)}MHz·유효 ${Math.round(x.b)}MHz(차이 ${f(((x.a - x.b) / x.a) * 100)}%), 해당 스레드 ${bad.length}개`, limit: "차이 3% 또는 150MHz 초과",
        action: "Curve Optimizer(언더볼트)를 기본값으로 돌려 차이가 줄어드는지 비교하세요." });
    });

    // 전력·전류 제한은 정상 동작인 경우가 많아 고장으로 적지 않는다.
    const limitRule = (id, on, missing, item) => {
      if (missing) return na(id, missing);
      if (!cpuTemp || !coreClock) return na(id, `${cpuTemp ? "CPU 클럭" : "CPU 온도"} 센서 없음`);
      if (cpuBusy.why) return na(id, cpuBusy.why);
      const runs = held(both(on, cpuBusy.mask)), drop = clockDrop(coreClock, cpuBusy);
      if (!runs.length || !drop || stat(cTemp, fill(runs)).max >= cpuMax) return clear(id);
      return hit(id, { mask: fill(runs), scope: cpuBusy.label, observed: `제한 최장 ${longest(runs)}초${dropText(drop)}, 최고 ${f(stat(cTemp, fill(runs)).max)}°C`, limit: `제한 지속 + 클럭 5% 이상 하락 + 온도 ${cpuMax}°C 미만`, ...item });
    };
    rule("CPU-10", (id) => {
      const list = pickCols("flag", /power\s*limit\s*(?:throttling|exceeded)|\bpl[12]\b/i, (c) => !isGpuCol(c) && !/pl4|design\s*point/i.test(c.name));
      return limitRule(id, maskOf((i) => list.some((c) => flags(c)[i] === 1)), list.length ? "" : "CPU 전력 제한 플래그 없음", { level: "info", conf: "ref", title: "CPU가 전력 제한에 맞춰 속도를 낮췄습니다(고장 신호 아님)", action: "성능이 아쉽다면 BIOS의 전력 제한(PL1/PL2·PPT) 설정을 확인하세요.", note: "노트북·완제품 PC에서는 정상 동작인 경우가 많습니다." });
    });
    rule("CPU-14", (id) => {
      const list = pickCols("flag", /electrical\s*design\s*point|\bvr\s*tdc\b/i, (c) => !isGpuCol(c)), pct = pickCols("%", /^cpu\s*(?:tdc|edc)\s*(?:limit|제한)$/i);
      return limitRule(id, maskOf((i) => list.some((c) => flags(c)[i] === 1) || pct.some((c) => read(c)[i] !== null && read(c)[i] >= 99)), list.length || pct.length ? "" : "CPU 전류 제한(EDP·TDC·EDC) 센서 없음", { needs: "desktop", level: "info", conf: "weak", title: "CPU가 전류 제한에 맞춰 속도를 낮췄습니다", action: "BIOS의 전류 제한(ICCmax·TDC·EDC)이 기본값인지 확인하세요.", note: "전력 제한과는 다른 항목입니다. 노트북·완제품 PC에서는 정상 정책인 경우가 많고, 이것만으로 고장이라고 보지 않습니다." });
    });

    const vrmTemps = pickCols("°C", /^(?:vr\s*mos|vrm\s*mos|vrm|vrm\s*temperature|mos|cpu\s*vddcr_vdd\s*vrm.*)$/i, (c) => !isGpuCol(c));
    const proExt = pickCols("flag", /prochot\s*ext/i);
    rule("VRM-01", (id) => {
      if (proExt.length && cpuTemp) {
        const runs = held(maskOf((i) => cTemp[i] !== null && cTemp[i] < 90 && proExt.some((c) => flags(c)[i] === 1)), 10);
        if (runs.length) hit(id, { level: "danger", conf: "strong", mask: fill(runs), scope: "CPU 온도 90°C 미만일 때", title: "CPU는 뜨겁지 않은데 메인보드가 속도 제한 신호(PROCHOT)를 보냈습니다", observed: `PROCHOT EXT = Yes, CPU 평균 ${f(stat(cTemp, fill(runs)).mean)}°C`, limit: "10초 이상 Yes(정상은 No)", action: "메인보드 전원부 방열판 먼지와 케이스 통풍을 확인하세요.", then: "BIOS에서 CPU 전력 제한을 기본값으로 돌려 비교하세요." });
      }
      // 온도 센서가 없으면 PROCHOT이 조용해도 전원부가 괜찮다고 말할 수 없다.
      if (!vrmTemps.length) return na(id, "VRM 온도 센서 없음");
      if (cpuBusy.why) return na(id, cpuBusy.why);
      const x = vrmTemps.map((c) => ({ c, s: stat(read(c), cpuBusy.warm) })).filter((y) => enough(y.s)).sort((a, b) => b.s.top() - a.s.top())[0];
      if (!x) return na(id, "부하 중 VRM 온도 값이 부족함");
      const p = x.s.top();
      if (p < 100) return clear(id);
      return hit(id, { level: p >= 110 ? "danger" : "caution", conf: p >= 110 ? "strong" : "weak", few: x.s.few, mask: maskOf((i) => cpuBusy.warm[i] && read(x.c)[i] >= 100), values: read(x.c), scope: cpuBusy.label, title: "메인보드 전원부(VRM, CPU에 전기를 공급하는 부품)가 과열된 것으로 의심됩니다", observed: `${x.c.name} ${x.s.label} ${f(p)}°C`, limit: "주의 100°C·위험 110°C", action: "CPU 소켓 주변 방열판에 바람이 닿는지 확인하세요.", then: "BIOS에서 CPU 전력 제한을 기본값으로 돌려 비교하세요." });
    });
    rule("CPU-11", (id) => {
      const list = pickCols("flag", /prochot/i, (c) => !isGpuCol(c));
      if (!list.length) return na(id, "PROCHOT 플래그 없음");
      if (!cpuTemp || !coreClock) return na(id, `${cpuTemp ? "CPU 클럭" : "CPU 온도"} 센서 없음`);
      if (cpuBusy.why) return na(id, cpuBusy.why);
      const runs = held(maskOf((i) => cpuBusy.mask[i] && cTemp[i] !== null && cTemp[i] < 70 && cClock[i] !== null && cClock[i] >= CORE_1GHZ[0] && cClock[i] <= CORE_1GHZ[1] && list.some((c) => flags(c)[i] === 1)));
      if (!runs.length) return clear(id);
      const m = fill(runs);
      return hit(id, { level: "danger", conf: "strong", mask: m, scope: cpuBusy.label, title: "CPU는 뜨겁지 않은데 외부 신호(BD PROCHOT)로 속도가 1GHz 근처에 묶여 있습니다", observed: `PROCHOT = Yes, 평균 ${Math.round(stat(cClock, m).mean)}MHz·${f(stat(cTemp, m).mean)}°C`, limit: "70°C 미만인데 1GHz 부근으로 고정",
        action: "노트북은 정품 용량 어댑터로 바꿔 꽂아 보고, 데스크톱은 메인보드 전원부에 바람이 닿는지 확인하세요.", note: "CPU 온도가 낮으므로 CPU 쿨러 문제가 아닙니다. 메인보드 센서 이상, 전원부 과열, 노트북 어댑터 인식 문제 쪽을 보세요." });
    });
    rule("CPU-12", (id) => {
      const dev = firstOf(["%", /^(?:cpu\s*)?power\s*reporting\s*deviation/i]);
      if (!dev) return na(id, "전력 보고 편차 센서 없음");
      if (allCore.why) return na(id, allCore.why);
      const s = stat(read(dev), allCore.mask);
      if (!enough(s)) return na(id, "고부하 중 전력 보고 편차 값이 부족함");
      if (s.mean > 85 && s.mean < 115) return clear(id);
      return hit(id, { kindRule: "ryzen", stock: true, level: "info", conf: "ref", mask: allCore.mask, scope: allCore.label, title: "메인보드가 CPU 전력을 실제와 다르게 보고하고 있을 수 있습니다", observed: `전력 보고 편차 평균 ${f(s.mean)}%`, limit: "85% 이하 또는 115% 이상(100%가 일치)", action: "메인보드 BIOS를 최신으로 올리고 전력 설정을 기본값으로 두고 비교하세요." });
    });
    rule("CPU-13", (id) => {
      if (/^am/.test(cpuKind)) return skip(id, "인텔 CPU가 아님");
      const list = [[firstOf(["V", /\bvcc\s*_?sa\b/i]), 1.35], [firstOf(["V", /\bvdd2\b/i]), 1.4]].filter(([c]) => c);
      if (!list.length) return na(id, "인텔 SA·VDD2 전압 센서 없음");
      const over = list.map(([c, limit]) => ({ c, limit, runs: held(maskOf((i) => read(c)[i] !== null && read(c)[i] >= limit)) })).filter((x) => x.runs.length);
      if (!over.length) return clear(id);
      return hit(id, { level: "info", conf: "ref", voltage: true, bios: true, mask: fill(over[0].runs), values: read(over[0].c), scope: "기록 전체", title: "인텔 메모리 컨트롤러 쪽 전압이 높게 유지됩니다", observed: over.map((x) => `${x.c.name} 평균 ${f(stat(read(x.c), fill(x.runs)).mean, 3)}V`).join(", "), limit: "VCCSA 1.35V·VDD2 1.40V 이상 지속", action: "XMP를 끄고 전압이 얼마나 내려가는지 비교하세요.", note: "CPU 모델과 메모리 속도마다 적정값이 달라 이 값만으로 문제를 판정하지 않습니다. 전압을 손으로 낮추는 일은 전문가에게 맡기세요." });
    });
    rule("CPU-15", (id) => {
      const c6 = firstOf(["%", /^(?:core\s*c6\s*(?:residency|점유율)(?:\s*\(avg\))?)$/i], ["%", /^package\s*c6\s*(?:residency|점유율)$/i], ["%", /^core\s*0\s*c6\s*(?:residency|점유율)$/i]);
      if (!c6 || !cpuPower) return na(id, c6 ? "CPU 패키지 전력 센서 없음" : "C6(깊은 절전) 체류율 센서 없음");
      if (deepIdle.why) return na(id, deepIdle.why);
      const a = stat(read(c6), deepIdle.mask), b = stat(read(cpuPower), deepIdle.mask);
      if (!enough(a) || !b) return na(id, "유휴 구간의 C6·전력 값이 부족함");
      if (a.mean >= C6_NONE || b.mean < C6_WATT) return clear(id);
      return hit(id, { level: "caution", conf: "weak", mask: deepIdle.mask, scope: "CPU 사용률 5% 미만 유휴 구간", title: "쉬는 중에도 CPU가 깊은 절전(C6)에 들어가지 못하는 것으로 의심됩니다", observed: `C6 체류율 평균 ${f(a.mean)}%, 패키지 전력 평균 ${f(b.mean)}W`, limit: "C6 0% 부근이면서 40W 이상", action: "전원 계획을 '균형 조정'으로 바꾸고 뒤에서 도는 프로그램을 닫은 뒤 비교하세요.", then: "BIOS의 C-State 설정을 기본값으로 돌리세요.", note: "데스크톱은 절전 체류율이 원래 낮을 수 있습니다." });
    });
    rule("CPU-16", (id) => {
      const [a, b] = [1, 2].map((k) => firstOf(["°C", new RegExp(`^cpu\\s*ccd${k}\\s*\\(tdie\\)$`, "i")]));
      if (!a || !b) return na(id, "CCD(코어 묶음)별 온도 센서가 2개 있는 CPU가 아님");
      if (allCore.why) return na(id, allCore.why);
      const gap = read(a).map((v, i) => (v === null || read(b)[i] === null ? null : Math.abs(v - read(b)[i]))), runs = held(maskOf((i) => allCore.warm[i] && gap[i] !== null && gap[i] >= 15));
      if (!runs.length) return clear(id);
      return hit(id, { level: "caution", conf: "weak", mask: fill(runs), values: gap, scope: allCore.label, title: "CPU 코어 묶음(CCD) 사이 온도 차이가 커 쿨러 압력이 고르지 않은지 의심됩니다", observed: `CCD 차이 평균 ${f(stat(gap, fill(runs)).mean)}°C`, limit: "15°C 이상", action: "쿨러 나사가 대각선 순서로 고르게 조여졌는지 확인하세요.", note: "X3D 모델은 CCD마다 온도 특성이 달라 정상일 수 있습니다." });
    });

    // ═══ GPU ═══
    const forGpus = (id, run) => { if (!gpus.length) na(id, "그래픽카드 센서 없음"); gpus.forEach((g) => run(g)); };
    const fanAt = (g) => Array.from({ length: n }, (_, i) => { const row = g.pct.map((c) => read(c)[i]).filter((v) => v !== null); return row.length ? maxOf(row) : null; });
    const gapOf = (g) => (g.temp && g.spot ? read(g.temp).map((v, i) => (v === null || read(g.spot)[i] === null ? null : read(g.spot)[i] - v)) : null);
    const rpmText = (g, mask) => { const list = g.rpm.map((c) => stat(read(c), mask)).filter(Boolean); return list.length ? `, 팬 최대 ${Math.round(maxOf(list.map((s) => s.max))).toLocaleString("ko-KR")}RPM` : ""; };
    const BUY = "그래픽카드는 바로 사지 말고, 다른 PC에 꽂아 보거나 다른 카드로 바꿔 보는 교차 테스트를 먼저 하세요.";

    rule("GPU-01", (id) => forGpus(id, (g) => flagRule(id, g.cols.filter((c) => c.kind === "flag" && /^(?:gpu\s*)?(?:thermal\s*throttling|performance\s*limit\s*-\s*thermal|성능\s*제한\s*-\s*열)$/i.test(c.name)), g.busy, "GPU 열 제한 플래그 없음", false, {
      device: g.device, title: "그래픽카드가 과열을 막으려고 속도를 낮춘 기록(열 쓰로틀링)이 있습니다", brief: "그래픽카드 온도 제한 플래그가 짧게 켜졌습니다", action: "그래픽카드 팬·방열판 먼지와 케이스 통풍을 확인하세요.", then: "팬 속도 설정을 올려 비교하고, 그대로면 A/S나 서멀 재도포를 알아보세요.", caution: REPASTE, buy: BUY })));

    // 제조사마다 기준이 다르다. 로그에서 제조사를 모르면 화면에서 고른 값으로 finalize가 하나를 고른다.
    const normalGap = {};
    rule("GPU-02", (id) => forGpus(id, (g) => {
      const gap = gapOf(g);
      if (!gap) return na(id, g.spot ? "GPU 코어 온도 센서 없음" : "GPU 핫스팟 센서 없음");
      if (g.heavy.why) return na(id, g.heavy.why);
      const s = stat(gap, g.heavy.warm), hot = stat(read(g.spot), g.heavy.warm);
      if (!enough(s)) return na(id, "고부하 중 핫스팟 값이 부족함");
      const p = s.top(), top = hot.top(), drop = clockDrop(g.clock, g.heavy), fan = g.pct.length ? stat(fanAt(g), g.heavy.warm) : null;
      normalGap[gpus.indexOf(g)] = { nvidia: p < 20, amd: p < 35, "": p < 25, value: p };
      clear(id);
      const quiet = fan && fan.mean < QUIET_FAN && g.clock && !drop;
      const add = (vendor, limit, level, conf, text) => hit(id, { when: { vendor }, detected: g.vendor, device: g.device, level, conf: quiet ? down[conf] : conf, few: s.few, mask: maskOf((i) => g.heavy.warm[i] && gap[i] !== null && gap[i] >= limit), values: read(g.spot), scope: g.heavy.label,
        title: "그래픽카드 핫스팟(칩에서 가장 뜨거운 지점)만 유난히 뜨거워 쿨러 밀착·서멀 상태가 의심됩니다", observed: `핫스팟 최대 ${f(hot.max)}°C, 코어와 편차 ${f(p)}°C(${s.label})${rpmText(g, g.heavy.warm)}${dropText(drop)}`, limit: text,
        action: "측면 패널을 열고 다시 재서 편차가 줄어드는지 비교하세요.", then: "편차가 그대로면 A/S나 서멀 재도포를 알아보세요.", caution: REPASTE, buy: BUY, note: quiet ? "반대 근거: 팬이 조용하고 클럭도 떨어지지 않아 한 단계 낮춰 표시했습니다." : "" });
      const boost = drop && fan && fan.mean >= 95 ? "strong" : "weak";
      if (p >= 25) add("nvidia", 20, "danger", "strong", "NVIDIA 주의 20°C·위험 25°C(정상 10~15°C)"); else if (p >= 20) add("nvidia", 20, "caution", boost, "NVIDIA 주의 20°C·위험 25°C(정상 10~15°C)");
      if (p >= 35) add("amd", 35, "caution", boost, "AMD 주의 35°C(30°C까지 정상)");
      if (top >= 105 && p >= 25) add("", 25, "danger", "strong", "제조사를 몰라 핫스팟 105°C와 편차 25°C를 함께 적용");
      return undefined;
    }));
    rule("GPU-03", (id) => forGpus(id, (g) => {
      if (!g.mem) return na(id, "VRAM(메모리 접합) 온도 센서 없음");
      if (g.busy.why) return na(id, g.busy.why);
      const s = stat(read(g.mem), g.busy.warm);
      if (!enough(s)) return na(id, "부하 중 VRAM 온도 값이 부족함");
      const p = s.top(), drop = clockDrop(g.memClock, g.busy);
      if (p < 100) return clear(id);
      return hit(id, { device: g.device, level: p >= 105 ? "danger" : "caution", conf: drop ? "strong" : "weak", few: s.few, mask: maskOf((i) => g.busy.warm[i] && read(g.mem)[i] >= 100), values: read(g.mem), scope: g.busy.label, title: "그래픽카드 메모리(VRAM) 온도가 높아 써멀 패드 상태가 의심됩니다", observed: `VRAM ${s.label} ${f(p)}°C${dropText(drop)}`, limit: "주의 100°C·위험 105°C",
        action: "그래픽카드 팬 속도를 올려 온도가 내려가는지 비교하세요.", then: "그대로면 A/S나 써멀 패드 교체를 알아보세요.", caution: REPASTE, buy: BUY, note: drop ? "" : "GDDR6X는 100~110°C가 규격 안인 모델도 있어 이 값만으로는 약한 의심까지만 봅니다." });
    }));
    rule("GPU-04", (id) => forGpus(id, (g) => {
      if (!g.temp || !g.spot || !g.pct.length) return na(id, !g.temp ? "GPU 코어 온도 센서 없음" : !g.spot ? "GPU 핫스팟 센서 없음" : "GPU 팬 속도(%) 센서 없음");
      const gap = normalGap[gpus.indexOf(g)];
      if (g.busy.why || !gap) return na(id, g.busy.why || g.heavy.why || "핫스팟 편차를 확인할 수 없음");
      const temp = read(g.temp), fan = fanAt(g), runs = held(maskOf((i) => g.busy.warm[i] && temp[i] !== null && temp[i] >= 85 && fan[i] !== null && fan[i] >= 90));
      clear(id);
      if (!runs.length) return undefined;
      return ["nvidia", "amd", ""].filter((v) => gap[v]).forEach((vendor) => hit(id, { when: { vendor }, detected: g.vendor, device: g.device, level: "danger", conf: "strong", mask: fill(runs), values: temp, scope: g.busy.label, title: "그래픽카드 전체가 뜨거워 케이스 통풍 부족이 의심됩니다", observed: `코어 평균 ${f(stat(temp, fill(runs)).mean)}°C·팬 90% 이상, 핫스팟 편차 ${f(gap.value)}°C(기준 안)${rpmText(g, fill(runs))}`, limit: "코어 85°C 이상 + 팬 90% 이상", action: "측면 패널을 열고 같은 작업을 해 온도가 크게 내려가는지 비교하세요.", then: "내려가면 케이스 흡기·배기 팬과 먼지를 손보고, 팬 속도 설정을 조정하세요." }));
    }));
    rule("GPU-05 GPU-09", () => { ["GPU-05", "GPU-09"].forEach((id) => forGpus(id, (g) => {
      if (!g.rpm.length) return na(id, "GPU 팬 회전수(RPM) 센서 없음");
      if (id === "GPU-09" && g.rpm.length < 2) return na(id, "팬별 회전수가 따로 기록되지 않는 카드");
      if (!g.temp) return na(id, "GPU 코어 온도 센서 없음");
      if (g.busy.why) return na(id, g.busy.why);
      const temp = read(g.temp), hot = maskOf((i) => g.busy.mask[i] && temp[i] !== null && temp[i] >= 70);
      if (id === "GPU-05") {
        const runs = held(maskOf((i) => hot[i] && g.rpm.every((c) => read(c)[i] === 0)), 10);
        if (!runs.length) return clear(id);
        return hit(id, { device: g.device, level: "danger", conf: "strong", mask: fill(runs), values: temp, scope: g.busy.label, title: "그래픽카드가 뜨거운데 팬이 멈춰 있어 팬 이상이 의심됩니다", observed: `팬 0RPM, GPU 최대 ${f(stat(temp, fill(runs)).max)}°C`, limit: "70°C 이상에서 0RPM 10초 이상", action: "부하를 건 상태에서 그래픽카드 팬이 실제로 도는지 눈으로 확인하세요.", then: "팬 설정 프로그램의 팬 커브를 기본값으로 돌리고, 그대로면 A/S를 알아보세요.", buy: BUY });
      }
      clear(id);
      return g.rpm.forEach((c) => {
        const v = read(c), runs = held(maskOf((i) => hot[i] && v[i] === 0 && g.rpm.some((o) => o !== c && read(o)[i] > 0)));
        if (!runs.length) return;
        const never = v.every((x) => x === null || x === 0);
        hit(id, { device: g.device, level: "danger", conf: never ? "weak" : "strong", mask: fill(runs), values: temp, scope: g.busy.label, title: "그래픽카드 팬 하나만 멈춰 있어 팬 이상이 의심됩니다", observed: `${c.name} 0RPM(다른 팬은 회전), GPU 최대 ${f(stat(temp, fill(runs)).max)}°C`, limit: "70°C 이상에서 한 팬만 0RPM 지속", action: "부하를 건 상태에서 모든 팬이 도는지 눈으로 확인하세요.", then: "멈춘 팬이 있으면 A/S를 알아보세요.", note: never ? "이 팬은 기록 내내 0이라, 실제로는 없는 팬 자리일 수도 있습니다." : "", buy: BUY });
      });
    })); });
    rule("GPU-06", (id) => {
      const mask = none();
      for (let k = 1; k < valid.length; k += 1) if ((t[valid[k]] - t[valid[k - 1]]) / 1000 >= gapSec) mask[valid[k]] = true;
      const gaps = valid.map((i, k) => ({ i, p: valid[k - 1] })).filter((x) => mask[x.i]);
      if (!gaps.length) return clear(id);
      const x = gaps.reduce((a, b) => (t[b.i] - t[b.p] > t[a.i] - t[a.p] ? b : a));
      const around = [[cpuTemp, "CPU", "°C", 0], [(gpus[0] || {}).temp, "GPU", "°C", 0], [((gpus.find((g) => g.v12.length) || {}).v12 || [])[0], "GPU 12V", "V", 2]].filter(([c]) => c && read(c)[x.p] !== null && read(c)[x.i] !== null).map(([c, label, unit, d]) => `${label} ${f(read(c)[x.p], d)}→${f(read(c)[x.i], d)}${unit}`).join(", ");
      return hit(id, { level: "caution", conf: "weak", mask, scope: "기록 전체", title: "센서 기록이 잠시 끊겨 순간 멈춤이나 그래픽 드라이버 리셋이 의심됩니다", observed: `공백 ${gaps.length}회, 최장 ${Math.round((t[x.i] - t[x.p]) / 1000)}초${around ? `(전후 ${around})` : ""}`, limit: `평소 간격 ${f(interval)}초의 3배 이상`, action: "이벤트 뷰어에서 같은 시각에 Display 4101이 있는지 확인하세요.", then: "있다면 그래픽 드라이버를 새로 설치하세요.", note: "기록을 잠시 멈췄거나, 절전에 들어갔거나, 여러 번 기록해 한 파일에 이어진 경우에도 공백이 생깁니다." });
    });
    rule("GPU-07", (id) => forGpus(id, (g) => {
      const pct = one(g, "%", /^gpu\s*(?:memory\s*usage|메모리\s*사용량)$/i), alloc = one(g, "MB", /^gpu\s*(?:memory\s*allocated|d3d\s*(?:memory\s*dedicated|메모리\s*전용))$/i), shared = one(g, "MB", /^gpu\s*d3d\s*(?:memory\s*dynamic|메모리\s*동적)$/i);
      if (!shared) return na(id, "공유 GPU 메모리 센서 없음");
      if (!pct && !alloc) return na(id, "VRAM 사용률·할당량 센서 없음");
      if (g.busy.why) return na(id, g.busy.why);
      const s = read(shared);
      const test = (values, limit, extra) => {
        const runs = held(maskOf((i) => g.busy.mask[i] && values[i] !== null && values[i] >= limit)).map((r) => { const before = stat(s, maskOf((i) => i < r.from)), inside = stat(s, maskOf((i) => i >= r.from && i <= r.to)); return { ...r, rise: inside ? inside.max - (before ? before.median : inside.min) : 0 }; }).filter((r) => r.rise >= SHARED_RISE);
        if (runs.length) hit(id, { ...extra, device: g.device, level: "info", conf: "ref", mask: fill(runs), values, scope: g.busy.label, title: "그래픽카드 메모리(VRAM)가 가득 차 시스템 메모리를 나눠 쓰고 있습니다(고장 신호 아님)", observed: `전용 VRAM 95% 이상 최장 ${longest(runs)}초, 공유 메모리 +${Math.round(maxOf(runs.map((r) => r.rise)))}MB`, limit: "95% 이상 지속 + 공유 메모리 증가", action: "게임의 텍스처 품질이나 해상도를 낮춰 끊김이 줄어드는지 비교하세요." });
      };
      if (pct) { clear(id); return test(read(pct), 95, {}); }
      clear(id);
      return VRAM.forEach((gb) => test(read(alloc), gb * 1024 * 0.95, { when: { vram: gb } }));
    }));
    rule("GPU-08", (id) => forGpus(id, (g) => {
      const links = [...within(g, "GT/s", /^pcie\s*(?:link\s*speed|링크\s*속도)$/i), ...within(g, "x", /^pcie\s*link\s*width$/i)];
      if (!links.length) return na(id, "PCIe 링크 속도·폭 센서 없음");
      if (g.busy.why) return na(id, g.busy.why);
      // 쉬는 동안 링크 속도가 내려가는 것은 정상 절전이라 GPU 부하 중의 값끼리만 비교한다.
      const downs = links.map((c) => { let top = null; const v = read(c), m = v.map((x, i) => { if (!g.busy.warm[i] || x === null) return false; if (top === null || x > top) top = x; return x < top; }); return { c, top, runs: held(m) }; }).filter((x) => x.runs.length);
      if (!downs.length) return clear(id);
      return hit(id, { device: g.device, level: "caution", conf: "weak", mask: fill(downs[0].runs), values: read(downs[0].c), low: true, scope: g.busy.label, title: "부하 중에 그래픽카드 PCIe 연결이 낮아져 장착 접촉이나 라이저 케이블이 의심됩니다", observed: downs.map((x) => `${x.c.name} ${x.top} → ${stat(read(x.c), fill(x.runs)).min}`).join(", "), limit: "부하 중 속도·폭이 떨어져 유지됨", action: "PC 전원을 끄고 그래픽카드를 다시 꽂으세요. 라이저 케이블을 쓴다면 빼고 메인보드에 바로 꽂아 비교하세요.", note: "M.2 슬롯과 대역폭을 나눠 쓰는 메인보드인지도 설명서로 확인하세요." });
    }));
    rule("GPU-10", (id) => forGpus(id, (g) => {
      const c = one(g, "W", /^gpu\s*pcie\s*(?:slot\s*power|\+?12v\s*(?:input\s*power|입력\s*전력\s*소비)(?:\s*\(sum\))?)$/i);
      if (!c) return na(id, "PCIe 슬롯 전력 센서 없음");
      if (g.busy.why) return na(id, g.busy.why);
      const runs = held(maskOf((i) => g.busy.mask[i] && read(c)[i] !== null && read(c)[i] >= 75));
      if (!runs.length) return clear(id);
      return hit(id, { device: g.device, level: "caution", conf: "weak", mask: fill(runs), values: read(c), scope: g.busy.label, title: "그래픽카드가 메인보드 슬롯에서 정격보다 많은 전력을 쓰는 것으로 의심됩니다", observed: `${c.name} 평균 ${f(stat(read(c), fill(runs)).mean)}W`, limit: "슬롯 정격 75W 이상 지속", action: "그래픽카드 오버클럭을 끄고, 보조 전원 케이블이 끝까지 꽂혔는지 확인하세요.", note: "이 값은 카드가 추정해 보고하는 값입니다." });
    }));
    rule("GPU-11", (id) => forGpus(id, (g) => {
      const list = within(g, "°C", /^gpu\s*(?:vrm?\s*(?:vddc|mvdd|soc)?|vrm)\s*(?:temperature)?$/i);
      if (!list.length) return na(id, "GPU 전원부 온도 센서 없음");
      if (g.busy.why) return na(id, g.busy.why);
      const x = list.map((c) => ({ c, s: stat(read(c), g.busy.warm) })).filter((y) => enough(y.s)).sort((a, b) => b.s.top() - a.s.top())[0];
      if (!x) return na(id, "부하 중 GPU 전원부 온도 값이 부족함");
      const p = x.s.top();
      if (p < 100) return clear(id);
      return hit(id, { device: g.device, level: p >= 110 ? "danger" : "caution", conf: p >= 110 ? "strong" : "weak", few: x.s.few, mask: maskOf((i) => g.busy.warm[i] && read(x.c)[i] >= 100), values: read(x.c), scope: g.busy.label, title: "그래픽카드 전원부 온도가 높아 써멀 패드나 통풍이 의심됩니다", observed: `${x.c.name} ${x.s.label} ${f(p)}°C`, limit: "주의 100°C·위험 110°C", action: "그래픽카드 먼지와 케이스 통풍을 확인하세요.", then: "그대로면 A/S나 써멀 패드 교체를 알아보세요.", caution: REPASTE, buy: BUY });
    }));

    // ═══ 파워·전원 ═══ 전압 규칙은 "교체 테스트 권고"까지만 안내한다.
    const SWAP = "그대로면 다른 파워로 교체 테스트를 해 확인하세요.", SENSOR = "전압 센서는 1~2% 오차가 있어 이 값만으로 판단하지 마세요.";
    const OPEN = "파워는 분해하지 말고, 전원이 켜진 상태에서 커넥터를 뽑거나 꽂지 마세요.", PBUY = "파워는 바로 사지 말고 다른 파워로 교차 테스트를 먼저 하세요.";
    const psuItem = { voltage: true, note: SENSOR, caution: OPEN, buy: PBUY };
    const rails = cols.filter((c) => c.nominal).map((c) => ({ ...c, bad: isBrokenRail(c.header, () => rows.map((row) => { const v = number(row[c.index]); return v === null ? null : v * c.scale; })) }));
    rails.filter((c) => c.bad).forEach((c) => out.excluded.push({ name: c.name, why: "불가능한 전압이 이어져 센서 오류로 봄" }));
    const good = (list) => list.filter((c) => !c.bad && live(c));
    const missingRail = (list, label) => (list.some((c) => c.bad) ? `${label} 값이 불가능한 범위라 센서 오류로 제외함` : `${label} 센서 없음`);
    const isSb = (c) => /vsb/i.test(c.name);
    const twelve = rails.filter((c) => c.nominal === 12), pcie = twelve.filter((c) => /pcie/i.test(c.name));
    const main = rails.filter((c) => !/pcie/i.test(c.name) && !isSb(c));

    rule("PSU-01", (id) => {
      const list = good(pcie);
      if (!list.length) return na(id, missingRail(pcie, "GPU PCIe +12V 입력 전압"));
      if (powerBusy.why) return na(id, powerBusy.why);
      return list.forEach((c) => {
        const s = stat(read(c), powerBusy.mask);
        if (!enough(s)) return na(id, "부하 중 GPU 12V 값이 부족함");
        if (s.median > 11.8 + 1e-9) return clear(id);
        const strong = s.median <= 11.6 + 1e-9;
        return hit(id, { ...psuItem, level: strong ? "danger" : "caution", conf: strong ? "strong" : "weak", mask: maskOf((i) => powerBusy.mask[i] && read(c)[i] !== null && read(c)[i] <= 11.8), values: read(c), low: true, scope: powerBusy.label, title: "그래픽카드로 들어가는 12V가 계속 낮아 파워나 전원 케이블이 의심됩니다", observed: `${c.name} 중앙값 ${f(s.median, 2)}V`, limit: "강한 의심 11.6V 이하·약한 의심 11.8V 이하(정상 12V 안팎)", action: "PC 전원을 끄고 그래픽카드 전원 케이블을 양쪽 모두 다시 꽂으세요.", then: SWAP });
      });
    });
    rule("PSU-02", (id) => {
      const list = good(twelve);
      if (!list.length) return na(id, missingRail(twelve, "+12V"));
      if (powerBusy.why) return na(id, powerBusy.why);
      let judged = false;
      const found = [];
      list.forEach((c) => {
        const v = read(c), a = stat(v, allIdle.mask), b = stat(v, powerBusy.mask);
        if (!enough(b)) return;
        const drop = enough(a) ? a.mean - b.mean : null;
        if (drop !== null) judged = true;
        const trend = powerBusy.segs.filter((s) => secOf(s.from, s.to) >= MIN_SEG * 2).map((s) => halves(v, s.from, s.to)).filter((h) => h && h.diff <= -0.15 + 1e-9).sort((x, y) => x.diff - y.diff)[0];
        if ((drop !== null && drop >= 0.3 - 1e-9) || trend) found.push({ c, drop: drop || 0, text: drop !== null && drop >= 0.3 - 1e-9 ? `${c.name} 유휴 ${f(a.mean, 2)}V → 부하 ${f(b.mean, 2)}V(-${f(drop, 2)}V)` : `${c.name} 부하 중 ${f(trend.a, 2)}V → ${f(trend.b, 2)}V로 하락` });
      });
      if (!found.length) return judged ? clear(id) : na(id, allIdle.why || "비교할 12V 값이 부족함");
      const x = found.reduce((a, b) => (b.drop > a.drop ? b : a)), danger = x.drop >= 0.5 - 1e-9;
      return hit(id, { ...psuItem, level: danger ? "danger" : "caution", conf: danger ? "strong" : "weak", mask: powerBusy.mask, values: read(x.c), low: true, scope: `유휴 구간과 ${powerBusy.label} 비교`, title: "부하가 걸리면 12V가 크게 떨어져 파워 출력이나 케이블 접촉이 의심됩니다", observed: found.map((y) => y.text).join(", "), limit: "유휴 대비 주의 0.3V·위험 0.5V, 또는 부하 중 0.15V 이상 계속 하락", action: "PC 전원을 끄고 연장선을 뺀 뒤 전원 케이블을 다시 꽂으세요.", then: SWAP });
    });
    // 5V·3.3V 하한과 모든 레일의 상한
    const railRule = (id, list, test, label, make) => {
      const use = good(list);
      if (!use.length) return na(id, missingRail(list, label));
      clear(id);
      return use.forEach((c) => { const v = read(c), runs = held(maskOf((i) => v[i] !== null && test(v[i], c))); if (runs.length) hit(id, { ...psuItem, level: "danger", conf: "strong", mask: fill(runs), values: v, scope: "기록 전체", ...make(c, stat(v, fill(runs)), v) }); });
    };
    const FLOOR = { 12: 11.4, 5: 4.75, 3.3: 3.14 }, CEIL = { 12: 12.6, 5: 5.25, 3.3: 3.47 };
    rule("PSU-03", (id) => railRule(id, main.filter((c) => c.nominal !== 12), (v, c) => v < FLOOR[c.nominal], "+5V·+3.3V", (c, s) => ({ low: true, title: `${c.name}가 규격 하한보다 낮아 파워나 메인보드 전원부가 의심됩니다`, observed: `${c.name} 평균 ${f(s.mean, 3)}V`, limit: `규격 하한 ${FLOOR[c.nominal]}V`, action: "PC 전원을 끄고 메인보드 24핀 전원 케이블을 다시 꽂으세요.", then: SWAP })));
    rule("PSU-07", (id) => railRule(id, main, (v, c) => v > CEIL[c.nominal], "+12V·+5V·+3.3V", (c, s, v) => {
      const all = v.filter((x) => x !== null), flat = maxOf(all) - minOf(all) <= c.nominal * 0.01;
      return { safety: true, title: `${c.name}가 규격 상한보다 높아 파워 이상이 의심됩니다`, observed: `${c.name} 평균 ${f(s.mean, 2)}V`, limit: `규격 상한 ${CEIL[c.nominal]}V`, action: "사용을 멈추고, BIOS 화면의 전압 표시로 같은 값인지 확인하세요.", then: SWAP, note: flat ? `${SENSOR} 쉬는 중과 부하 중 값이 똑같이 높아 센서 표시 오류일 수도 있습니다.` : SENSOR };
    }));
    rule("PSU-06", (id) => {
      const all = rails.filter(isSb), c = good(all)[0];
      if (!c) return na(id, missingRail(all, "대기전원 +5VSB"));
      const s = stat(read(c), maskOf(() => true));
      if (s.median >= 4.75 && s.median <= 5.25) return clear(id);
      const over = s.median > 5.25;
      return hit(id, { ...psuItem, safety: over, level: "danger", conf: "strong", mask: maskOf((i) => read(c)[i] !== null && (over ? read(c)[i] > 5.25 : read(c)[i] < 4.75)), values: read(c), low: !over, scope: "기록 전체", title: `대기전원(+5VSB, 꺼져 있을 때도 흐르는 전원)이 규격보다 ${over ? "높아" : "낮아"} 파워가 의심됩니다`, observed: `${c.name} 중앙값 ${f(s.median, 2)}V`, limit: "규격 4.75~5.25V", action: over ? "사용을 멈추고, BIOS 화면의 전압 표시로 같은 값인지 확인하세요." : "절전에서 깨어나지 못하거나 전원 버튼이 안 먹는 증상이 있는지 확인하세요.", then: SWAP });
    });
    rule("PSU-04", (id) => {
      const re = /16-?pin|12v-?2x6|hvpwr|12vhpwr/i;
      const volts = pickCols("V", re), pins = pickCols("A", re, (c) => /pin\s*#?\s*[1-6]\b/i.test(c.name.replace(/16-?pin/i, "")));
      if (!volts.length && !pins.length) return na(id, "16핀(12VHPWR) 전압·핀 전류 센서 없음");
      if (powerBusy.why) return na(id, powerBusy.why);
      const notes = [];
      let mask = none();
      const add = (runs, text) => { const m = fill(runs); mask = mask.map((v, i) => v || m[i]); notes.push(text); };
      volts.forEach((c) => {
        const v = read(c), low = held(maskOf((i) => powerBusy.mask[i] && v[i] !== null && v[i] < 11.5)), a = stat(v, allIdle.mask), b = stat(v, powerBusy.mask);
        if (low.length) add(low, `${c.name} 최저 ${f(stat(v, fill(low)).min, 2)}V`);
        if (enough(a) && enough(b) && a.mean - b.mean >= 0.3 - 1e-9) add(powerBusy.segs, `${c.name} 유휴 ${f(a.mean, 2)}V → 부하 ${f(b.mean, 2)}V`);
      });
      pins.forEach((c) => {
        const v = read(c), high = held(maskOf((i) => v[i] !== null && v[i] >= 9.5)), dead = held(maskOf((i) => powerBusy.mask[i] && v[i] === 0 && pins.some((p) => p !== c && read(p)[i] > 0)));
        if (high.length) add(high, `${c.name} 최대 ${f(stat(v, fill(high)).max)}A`);
        if (dead.length) add(dead, `${c.name}만 0A`);
      });
      if (!notes.length) return clear(id);
      return hit(id, { ...psuItem, safety: true, level: "danger", conf: "strong", mask, scope: powerBusy.label, title: "그래픽카드 16핀 전원 커넥터의 접촉 불량이 의심됩니다", observed: notes.slice(0, 3).join(", "), limit: "전압 11.5V 미만, 유휴 대비 0.3V 이상 하락, 한 핀 9.5A 이상 또는 한 핀만 0A",
        action: "사용을 멈추고 PC 전원을 끈 뒤, 커넥터가 끝까지 꽂혔는지와 변색·녹은 자국을 눈으로 확인하세요.", then: "다시 꽂아도 같으면 다른 케이블·파워로 교체 테스트를 하세요.", caution: `녹은 흔적이나 타는 냄새가 있으면 다시 켜지 마세요. ${OPEN}` });
    });
    // 파워 용량은 로그에 없다. 같은 시각의 CPU+GPU 합산 전력(상위 1% 지점)만 돌려주고, 입력한 용량과 finalize에서 비교한다.
    rule("PSU-05", (id) => {
      const s = cpuPower && gpus.some((g) => g.power) ? stat(total, maskOf(() => true)) : null;
      if (s) out.psuPeak = { watt: s.top(0.99), few: s.few };
      return na(id, s ? "파워 용량을 입력하면 비교할 수 있음" : "CPU·GPU 전력 센서가 함께 없어 총 소비전력을 추정할 수 없음");
    });
    rule("PSU-08", (id) => {
      const temp = firstOf(["°C", /^(?:psu|power\s*supply)\s*temperature.*$/i]), fan = firstOf(["RPM", /^(?:psu|power\s*supply)\s*fan.*$/i]);
      if (!temp) return na(id, "디지털 파워 온도 센서 없음(지원하는 파워가 드묾)");
      const v = read(temp), hot = held(maskOf((i) => v[i] !== null && v[i] >= 60));
      const stop = fan ? held(maskOf((i) => powerBusy.mask[i] && read(fan)[i] === 0)).map((r) => ({ ...r, up: rising(v, r) })).filter((r) => r.up) : [];
      if (!hot.length && !stop.length) return clear(id);
      const m = fill(stop.length ? stop : hot);
      return hit(id, { level: stop.length ? "danger" : "caution", conf: stop.length ? "strong" : "weak", mask: m, values: v, scope: stop.length ? powerBusy.label : "기록 전체", title: stop.length ? "부하 중 파워 팬이 멈춘 채 온도가 올라 파워 팬 이상이 의심됩니다" : "파워 온도가 높아 통풍 부족이 의심됩니다", observed: `${temp.name} 최대 ${f(stat(v, m).max)}°C${stop.length ? `, ${fan.name} 0RPM` : ""}`, limit: "60°C 이상 지속, 또는 부하 중 0RPM + 온도 상승", action: "파워 흡기구 먼지와 막힌 곳이 없는지 확인하세요.", then: SWAP, caution: OPEN, buy: PBUY, note: "쉬는 중에 팬이 멈추는 것은 정상인 모델이 많습니다." });
    });
    const upsSource = (c) => /\bups\b/i.test(c.source);
    const upsLoad = firstOf(["%", /^ups\s*load$/i]);
    rule("PSU-09", (id) => {
      const c = firstOf(["V", /^(?:(?:ac|line)\s*)?input\s*voltage$/i, (x) => !isGpuCol(x)]);
      if (!c) return na(id, "AC 입력 전압 센서 없음(UPS·디지털 파워에만 있음)");
      const v = read(c), s = stat(v, maskOf(() => true));
      if (s.median < 170 || s.median > 270) return na(id, "입력 전압이 220V 지역 값이 아니라 기준을 적용할 수 없음");
      const runs = held(maskOf((i) => v[i] !== null && (v[i] < 198 || v[i] > 242)));
      if (!runs.length) return clear(id);
      return hit(id, { level: "caution", conf: "weak", mask: fill(runs), values: v, low: s.median < 220, scope: "기록 전체", title: "콘센트에서 들어오는 전압이 220V 범위를 벗어났습니다", observed: `${c.name} 평균 ${f(stat(v, fill(runs)).mean)}V`, limit: "198~242V(220V ±10%)", action: "멀티탭을 빼고 벽 콘센트에 바로 꽂아 비교하세요.", then: "그대로면 전기 기사나 관리사무소에 문의하세요." });
    });
    rule("UPS-01", (id) => {
      if (!upsLoad) return na(id, "UPS 센서 없음");
      const v = read(upsLoad), high = held(maskOf((i) => v[i] !== null && v[i] >= 95)), warn = held(maskOf((i) => v[i] !== null && v[i] >= 80));
      if (warn.length) hit(id, { level: high.length ? "danger" : "caution", conf: high.length ? "strong" : "weak", mask: fill(high.length ? high : warn), values: v, scope: "기록 전체", title: "UPS(무정전 전원장치) 용량이 부족한 것으로 의심됩니다", observed: `UPS Load 최대 ${f(stat(v, fill(warn)).max)}%`, limit: "주의 80%·위험 95%", action: "UPS에 꽂힌 기기 중 급하지 않은 것을 빼고 비교하세요." });
      const ac = firstOf(["flag", /^ac\s*power$/i]), charge = pickCols("%", /^charge\s*level$/i, upsSource)[0];
      if (ac && charge) {
        const runs = held(maskOf((i) => flags(ac)[i] === 0)), c = read(charge), falling = runs.filter((r) => { const h = halves(c, r.from, r.to); return h && h.diff < 0; });
        if (falling.length) hit(id, { level: "caution", conf: "strong", mask: fill(falling), scope: "기록 전체", title: "기록 중 콘센트 전원이 끊겨 UPS 배터리로 동작했습니다", observed: `AC Power = No, 충전량 ${f(stat(c, fill(falling)).max, 0)}% → ${f(stat(c, fill(falling)).min, 0)}%`, limit: "AC 전원 끊김 + 충전량 감소", action: "UPS 전원 플러그와 콘센트, 차단기를 확인하세요." });
      }
      return clear(id);
    });

    // ═══ 팬·수랭 ═══
    rule("FAN-01", (id) => {
      const fans = pickCols("RPM", /^cpu(?:\b|_|\d)|pump|펌프/i, (c) => !isGpuCol(c)), spun = fans.filter((c) => read(c).some((v) => v > 0));
      if (!fans.length) return na(id, "CPU 팬·펌프 회전수 센서 없음");
      if (!cpuTemp) return na(id, "CPU 패키지 온도 센서 없음");
      if (cpuBusy.why) return na(id, cpuBusy.why);
      if (!spun.length) return na(id, "CPU 팬·펌프 회전수가 기록 내내 0이라 멈춘 것인지 비어 있는 단자인지 구분할 수 없음(팬이 도는지 눈으로 확인하세요)");
      clear(id);
      return spun.forEach((c) => {
        const runs = held(maskOf((i) => cpuBusy.mask[i] && read(c)[i] === 0), 10).map((r) => ({ ...r, up: rising(cTemp, r) })).filter((r) => r.up);
        if (runs.length) hit(id, { level: "danger", conf: "definite", safety: true, mask: fill(runs), values: cTemp, scope: cpuBusy.label, title: "부하 중 CPU 팬·펌프 회전수가 0이 되고 온도가 올랐습니다", observed: `${c.name} 0RPM, CPU ${f(runs[0].up.a)}°C → ${f(runs[0].up.b)}°C(최대 ${f(stat(cTemp, fill(runs)).max)}°C)`, limit: "0RPM 10초 이상 + 온도 상승", action: "무거운 작업을 멈추고 CPU 팬·펌프가 실제로 도는지 눈으로 확인하세요. 멈춰 있으면 PC를 끄세요.", then: "전원을 끈 뒤 팬·펌프 케이블을 다시 꽂으세요.", caution: "수랭에서 물이 샌 흔적이 있으면 바로 전원을 차단하세요." });
      });
    });
    rule("FAN-02", (id) => {
      const sets = [...(cpuTemp ? [{ part: "cpu", label: "CPU", temp: cpuTemp, fans: pickCols("%", /^cpu.*fan/i, (c) => !isGpuCol(c)), device: "", group: "cooling" }] : []), ...gpus.filter((g) => g.temp).map((g) => ({ part: "gpu", label: "GPU", temp: g.temp, fans: g.pct, device: g.device, group: "FAN-02" }))].filter((s) => s.fans.length);
      if (!sets.length) return na(id, "팬 속도(%) 센서 없음(회전수만으로는 최대 속도인지 알 수 없음)");
      clear(id);
      return sets.forEach((s) => {
        const temp = read(s.temp), runs = held(maskOf((i) => s.fans.some((c) => read(c)[i] !== null && read(c)[i] >= 95))).map((r) => ({ ...r, up: rising(temp, r) })).filter((r) => r.up);
        if (runs.length) hit(id, { part: s.part, group: s.group, device: s.device, needs: "room", level: "caution", conf: "strong", mask: fill(runs), values: temp, scope: "팬 95% 이상 구간", title: `${s.label} 팬이 최대로 도는데도 온도가 계속 올라 냉각 부족이 의심됩니다`, observed: `${s.label} ${f(runs[0].up.a)}°C → ${f(runs[0].up.b)}°C(최대 ${f(stat(temp, fill(runs)).max)}°C)`, limit: "팬 95% 이상 + 뒤 절반이 3°C 이상 높음", action: "방열판 먼지와 케이스 흡기·배기를 확인하세요.", note: "실내 온도가 높으면 같은 현상이 생길 수 있습니다." });
      });
    });
    rule("FAN-03", (id) => {
      const temps = { chipset: pickCols("°C", BOARD_TEMP, (c) => !/메인보드|motherboard|mainboard/i.test(c.name))[0], vrm: vrmTemps[0], case: firstOf(["°C", /^(?:메인보드|motherboard|mainboard|system(?:\s*temperature|\s*\d+)?|시스템\s*\d+)$/i]) };
      const list = [[/^(?:chipset|pch)\s*fan/i, temps.chipset, "칩셋", true], [/^(?:vrm|mos)\s*fan/i, temps.vrm, "전원부", true], [/^(?:chassis|system|case|시스템|섀시)\s*(?:fan\s*)?\d*\s*(?:fan|팬)?\s*\d*$/i, temps.case, "케이스", false]].flatMap(([re, temp, label, own]) => pickCols("RPM", re, (c) => !isGpuCol(c)).map((c) => ({ c, temp, label, own })));
      if (!list.length) return na(id, "보조 팬(칩셋·전원부·케이스) 회전수 센서 없음");
      const usable = list.filter((x) => x.temp && read(x.c).some((v) => v > 0));
      if (!usable.length) return na(id, "보조 팬이 내내 0이거나 함께 볼 온도 센서가 없어, 빈 단자와 멈춘 팬을 구분할 수 없음");
      clear(id);
      return usable.forEach((x) => {
        const runs = held(maskOf((i) => read(x.c)[i] === 0)).map((r) => ({ ...r, up: rising(read(x.temp), r) })).filter((r) => r.up);
        if (runs.length) hit(id, { level: "caution", conf: x.own ? "strong" : "weak", mask: fill(runs), values: read(x.temp), scope: "기록 전체", title: `${x.label} 팬이 멈춘 뒤 주변 온도가 올라 팬 이상이 의심됩니다`, observed: `${x.c.name} 0RPM, ${x.temp.name} ${f(runs[0].up.a)}°C → ${f(runs[0].up.b)}°C`, limit: "0RPM 지속 + 온도 상승", action: "그 팬이 실제로 도는지 눈으로 확인하고 먼지를 치우세요.", then: "전원을 끄고 팬 케이블을 다시 꽂으세요." });
      });
    });
    rule("FAN-04", (id) => {
      if (!cpuTemp) return na(id, "CPU 온도 센서 없음");
      const fans = pickCols("RPM", /fan|팬|^cpu(?:\b|_|\d)|^(?:chassis|system|시스템|섀시)/i, (c) => !isGpuCol(c) && !/pump|펌프/i.test(c.name) && read(c).some((v) => v > 0));
      if (!fans.length) return na(id, "회전하는 팬의 회전수 센서 없음");
      // 팬은 온도에 따라 빨라지고 느려지므로, 온도가 거의 같은 순간(가장 흔한 온도 ±3°C)끼리만 비교한다.
      const mid = stat(cTemp, maskOf(() => true)).median, same = maskOf((i) => cTemp[i] !== null && Math.abs(cTemp[i] - mid) <= FAN_BAND);
      if (secOf(0, n - 1, same) < MIN_SEG) return na(id, "온도가 비슷한 구간이 부족해 팬 속도를 비교할 수 없음");
      clear(id);
      return fans.forEach((c) => {
        const v = read(c), s = stat(v, same);
        if (!enough(s, MIN_SEG) || s.n < FEW || !(s.median > 0)) return;
        const sd = Math.sqrt(sumOf(v.map((x, i) => (same[i] && x !== null ? (x - s.mean) ** 2 : 0))) / s.n), low = maskOf((i) => same[i] && v[i] !== null && v[i] < s.median * FAN_DROP), drops = runsOf(low).length;
        if (sd / s.mean >= FAN_CV && drops >= FAN_DROPS) hit(id, { level: "caution", conf: "weak", mask: low, values: v, low: true, scope: `CPU ${f(mid - FAN_BAND, 0)}~${f(mid + FAN_BAND, 0)}°C 구간`, title: "온도는 그대로인데 팬 속도가 자꾸 뚝 떨어져 팬 베어링이나 연결이 의심됩니다", observed: `${c.name} 보통 ${Math.round(s.median)}RPM, 급락 ${drops}회(최저 ${Math.round(s.min)}RPM)`, limit: "같은 온도에서 절반 아래로 3회 이상 급락", action: "그 팬에서 소리가 나거나 흔들리는지, 케이블이 헐겁지 않은지 확인하세요.", note: "팬 설정이 너무 민감해도 비슷하게 보일 수 있습니다. 팬 커브를 기본값으로 두고 비교하세요." });
      });
    });
    rule("COOL-01", (id) => {
      const c = firstOf(["°C", /^(?:liquid|coolant|water)(?:\s*(?:in|out))?\s*temperature.*$/i], ["°C", /^t[_\s]?sensor(?:\s*\d+)?$/i]);
      if (!c) return na(id, "냉각수 온도 센서 없음");
      if (anyBusy.why) return na(id, anyBusy.why);
      const v = read(c), high = held(maskOf((i) => anyBusy.warm[i] && v[i] !== null && v[i] >= 50)), warn = held(maskOf((i) => anyBusy.warm[i] && v[i] !== null && v[i] >= 45));
      if (!warn.length) return clear(id);
      const vague = /^t[_\s]?sensor/i.test(c.name);
      return hit(id, { needs: "room", level: high.length ? "danger" : "caution", conf: vague ? "weak" : high.length ? "strong" : "weak", mask: fill(high.length ? high : warn), values: v, scope: anyBusy.label, title: "수랭 냉각수 온도가 높아 라디에이터 냉각 부족이 의심됩니다", observed: `${c.name} 평균 ${f(stat(v, fill(warn)).mean)}°C`, limit: "주의 45°C·위험 50°C 지속", action: "라디에이터 먼지와 팬, 케이스 통풍을 확인하세요.", then: "펌프 속도를 최대로 고정해 비교하세요.", caution: "물이 샌 흔적이 있으면 바로 전원을 차단하세요.", note: vague ? "T_Sensor는 붙인 위치에 따라 냉각수가 아닐 수 있습니다." : "" });
    });
    rule("COOL-02", (id) => {
      const c = firstOf(["L/h", /flow/i]);
      if (!c) return na(id, "냉각수 유량 센서 없음");
      const v = read(c), base = stat(v, maskOf((i) => (t[i] - firstMs) / 1000 < 60)), pumps = pickCols("RPM", /pump|펌프/i, (x) => !isGpuCol(x));
      if (!base || !pumps.length) return na(id, "펌프 회전수가 없어 유량과 함께 볼 수 없음");
      const runs = held(maskOf((i) => v[i] !== null && (v[i] === 0 || v[i] < base.median * FLOW_DROP) && pumps.some((p) => read(p)[i] > 0)));
      if (!runs.length) return clear(id);
      return hit(id, { level: "danger", conf: "strong", mask: fill(runs), values: v, low: true, scope: "펌프가 도는 동안", title: "펌프는 도는데 냉각수 흐름이 줄어 막힘이나 공기 유입이 의심됩니다", observed: `${c.name} 처음 ${f(base.median, 0)} → ${f(stat(v, fill(runs)).mean, 0)}L/h`, limit: "0이거나 처음의 절반 미만", action: "튜브 꺾임과 물통 수위를 확인하세요.", then: "공기를 빼고 유량을 다시 비교하세요.", caution: "물이 샌 흔적이 있으면 바로 전원을 차단하세요." });
    });

    // ═══ 메인보드·메모리·네트워크 ═══
    rule("MB-01", (id) => {
      const list = pickCols("V", /^vbat$/i);
      if (!list.length) return na(id, "CMOS 배터리(VBAT) 전압 센서 없음");
      // 보드에 VBAT 센서가 둘이면 값이 엇갈리는 쪽은 오측정일 수 있어, 모두 낮을 때만 의심한다.
      const m = list.map((c) => stat(read(c), maskOf(() => true)).median);
      if (!m.every((v) => v <= 2.7)) return clear(id);
      return hit(id, { level: "caution", conf: "strong", mask: maskOf((i) => read(list[0])[i] !== null), values: read(list[0]), low: true, scope: "기록 전체", title: "메인보드 CMOS 배터리(BIOS 설정을 기억하는 동전 배터리)가 약해진 것으로 의심됩니다", observed: `VBAT 중앙값 ${m.map((v) => `${f(v, 2)}V`).join("·")}`, limit: "2.7V 이하(정상 3.0~3.3V)", action: "PC를 끄고 코드를 뽑았다 켰을 때 시간이나 BIOS 설정이 초기화되는지 확인하세요.", then: "초기화된다면 전원을 끄고 CR2032 배터리를 교체하세요. 교체하면 BIOS 설정이 초기화됩니다.", note: m.some((v) => v < 1) ? "값이 지나치게 낮아 센서 표시 오류일 수도 있습니다." : "" });
    });
    rule("MB-02", (id) => {
      const all = cols.filter((c) => isBoardTemp(c.header)).map((c) => ({ ...c, raw: () => rows.map((row) => number(row[c.index])) })), fake = all.filter((c) => isBrokenRail(c.header, c.raw));
      fake.forEach((c) => out.excluded.push({ name: c.name, why: "110°C 초과가 이어져 연결 안 된 센서로 봄" }));
      const list = all.filter((c) => !fake.includes(c) && live(c));
      if (!list.length) return na(id, fake.length ? "칩셋·메인보드 온도가 가짜값으로 보여 제외함" : "칩셋·메인보드 온도 센서 없음");
      const hot = list.map((c) => ({ c, runs: held(maskOf((i) => read(c)[i] !== null && read(c)[i] >= 90 && read(c)[i] <= BOARD_FAKE)) })).filter((x) => x.runs.length);
      if (!hot.length) return clear(id);
      return hit(id, { level: "caution", conf: "weak", mask: fill(hot[0].runs), values: read(hot[0].c), scope: "기록 전체", title: "메인보드 칩셋 온도가 높아 방열이나 통풍 부족이 의심됩니다", observed: hot.map((x) => `${x.c.name} 평균 ${f(stat(read(x.c), fill(x.runs)).mean)}°C`).join(", "), limit: "90°C 이상 지속", action: "칩셋 방열판·팬의 먼지와 그래픽카드 아래쪽 통풍을 확인하세요." });
    });
    rule("MB-03", (id) => {
      const list = pickCols("°C", /^(?:system(?:\s*temperature|\s*\d+)?|시스템\s*\d+|메인보드|motherboard|mainboard|ambient(?:\s*temperature)?)$/i, (c) => !isBrokenRail(c.header, () => rows.map((row) => number(row[c.index]))));
      if (!list.length) return na(id, "케이스 내부 온도 센서 없음");
      const hot = list.map((c) => ({ c, runs: held(maskOf((i) => read(c)[i] !== null && read(c)[i] >= 50)) })).filter((x) => x.runs.length);
      if (!hot.length) return clear(id);
      return hit(id, { needs: "room", level: "caution", conf: "weak", mask: fill(hot[0].runs), values: read(hot[0].c), scope: "기록 전체", title: "케이스 안쪽 온도가 높아 통풍 부족이 의심됩니다", observed: hot.map((x) => `${x.c.name} 평균 ${f(stat(read(x.c), fill(x.runs)).mean)}°C`).join(", "), limit: "50°C 이상 지속", action: "측면 패널을 열었을 때 온도가 내려가는지 비교하세요.", then: "내려가면 케이스 팬 방향과 먼지를 손보세요.", note: "센서 위치가 메인보드마다 달라 숫자 자체로 비교하기는 어렵습니다." });
    });
    rule("RAM-01", (id) => {
      const c = firstOf(["%", /^(?:physical\s*memory\s*load|물리적\s*메모리\s*사용량)$/i]);
      if (!c) return na(id, "물리 메모리 사용률 센서 없음");
      const runs = held(maskOf((i) => read(c)[i] !== null && read(c)[i] >= 95));
      if (!runs.length) return clear(id);
      return hit(id, { level: "info", conf: "ref", mask: fill(runs), values: read(c), scope: "기록 전체", title: "메모리(RAM) 용량이 거의 다 찼습니다(고장 신호 아님)", observed: `평균 ${f(stat(read(c), fill(runs)).mean)}%`, limit: "95% 이상 지속", action: "작업 관리자에서 메모리를 많이 쓰는 프로그램을 닫아 보세요.", then: "자주 이렇다면 증설을 고려하세요." });
    });
    rule("RAM-02", (id) => {
      const list = pickCols("°C", /^(?:spd\s*hub\s*(?:temperature|온도)|dimm.*temperature.*)$/i);
      if (!list.length) return na(id, "메모리(DIMM) 온도 센서 없음");
      const at = (limit) => list.map((c) => ({ c, runs: held(maskOf((i) => read(c)[i] !== null && read(c)[i] >= limit)) })).filter((x) => x.runs.length);
      const danger = at(85), caution = at(70), warm = at(55), item = (hot) => ({ mask: fill(hot[0].runs), values: read(hot[0].c), scope: "기록 전체", observed: `메모리 ${list.length}개 중 ${hot.length}개, 최대 ${f(maxOf(hot.map((x) => stat(read(x.c), fill(x.runs)).max)))}°C`, limit: "주의 70°C·위험 85°C(XMP/EXPO에서 오류가 늘면 55°C부터 참고)" });
      clear(id);
      if (caution.length) return hit(id, { ...item(danger.length ? danger : caution), needs: "xmp", level: danger.length ? "danger" : "caution", conf: danger.length ? "strong" : "weak", title: "메모리(RAM) 온도가 높아 통풍 부족이 의심됩니다", action: "메모리 주변에 케이스 팬 바람이 닿게 하고 다시 비교하세요.", then: "XMP/EXPO를 끄고 온도와 오류를 비교하세요." });
      if (wheaMask && warm.length) return hit(id, { ...item(warm), when: { xmp: true }, level: "info", conf: "ref", title: "XMP/EXPO를 쓰는 메모리가 따뜻한 상태에서 하드웨어 오류(WHEA)가 늘었습니다", action: "XMP/EXPO를 끄고 WHEA 오류가 더 느는지 비교하세요." });
      return undefined;
    });
    rule("RAM-03", (id) => {
      const list = pickCols("count", /(?:^|\b)(?:memory|dram|dimm|imc)?.*\becc\b.*(?:error|correct)|^memory\s*corrected\s*errors?$/i, (c) => !isGpuCol(c)).map(growth);
      if (!list.length) return na(id, "ECC 메모리 오류 개수 센서 없음(ECC 메모리에만 있음)");
      const up = list.filter((g) => g.total > 0);
      if (!up.length) return clear(id);
      return hit(id, { level: "danger", conf: "strong", mask: up[0].mask, scope: "기록 전체", title: "메모리(ECC)가 스스로 고친 오류가 늘어 메모리 불량이 의심됩니다", observed: up.map((g) => `${g.col.name} +${g.total}`).join(", "), limit: "기록 중 증가(정상은 0)", action: "PC를 끄고 메모리를 한 개씩 다시 꽂아 어느 메모리에서 느는지 비교하세요.", then: "MemTest86으로 검사하세요." });
    });
    rule("NET-01", (id) => {
      const list = pickCols("°C", /^(?:nic|network|ethernet)?\s*(?:mac|phy)\s*temperature$/i, (c) => !isGpuCol(c));
      if (!list.length) return na(id, "네트워크 카드 온도 센서 없음");
      const hot = list.map((c) => ({ c, runs: held(maskOf((i) => read(c)[i] !== null && read(c)[i] >= 90)) })).filter((x) => x.runs.length);
      if (!hot.length) return clear(id);
      return hit(id, { level: "info", conf: "ref", mask: fill(hot[0].runs), values: read(hot[0].c), scope: "기록 전체", title: "네트워크 카드 온도가 높습니다", observed: `${hot[0].c.name} 평균 ${f(stat(read(hot[0].c), fill(hot[0].runs)).mean)}°C`, limit: "90°C 이상 지속(정상 범위 자료가 적어 참고만)", action: "카드 방열판에 바람이 닿는지 확인하세요." });
    });

    // ═══ 저장장치 ═══
    const DISK = "(?:drive|disk|디스크)", RE = { fault: /^(?:drive|disk|디스크)\s*(?:failure|warning|오류|경고)$/i, life: /^(?:drive|disk|디스크)\s*(?:remaining\s*life|남은\s*수명)$/i, temp: new RegExp(`^${DISK}\\s*(?:temperature|온도)$`, "i"), temp2: new RegExp(`^${DISK}\\s*(?:temperature|온도)\\s*2$`, "i"), spare: /^(?:drive\s*)?available\s*spare$|^디스크\s*사용\s*가능한\s*스페어$/i,
      media: /^media\s*errors$/i, crc: /^(?:(?:ultra\s*dma|udma|sata|interface)\s*)?crc\s*errors?(?:\s*count)?$/i, pending: /^(?:current\s*)?pending\s*sectors?(?:\s*count)?$/i, uncorr: /^(?:offline\s*)?uncorrectable\s*sectors?(?:\s*count)?$/i, realloc: /^reallocated\s*sectors?(?:\s*count)?$/i, unsafe: /^unsafe\s*shutdowns?$/i, errlog: /^error\s*(?:information\s*)?log\s*entries$/i, timeout: /^command\s*timeout(?:\s*count)?$/i, reported: /^reported\s*uncorrectable\s*errors?$/i,
      act: /^(?:total\s*activity|총\s*활동)$/i, speed: /^(?:read\s*rate|write\s*rate|읽기\s*속도|쓰기\s*속도)$/i };
    const all = Object.values(RE), isDrive = (c) => all.some((re) => re.test(c.name)) || /^(?:read\s*activity|읽기\s*활동)$/i.test(c.name);
    const keyOf = (s) => s.replace(/^(?:S\.M\.A\.R\.T\.|SMART|Drive|드라이브)\s*:\s*/i, "").replace(/\s*\([A-Z0-9_-]{4,}\)/g, "").replace(/\s*\[.*$/, "").trim();
    // 출처 행이 없으면 SMART 묶음과 활동률 묶음이 따로 반복되므로, 각각 나눈 뒤 순서대로 짝짓는다.
    const isRate = (c) => RE.act.test(c.name) || RE.speed.test(c.name) || /^(?:read\s*activity|읽기\s*활동)$/i.test(c.name);
    const driveCols = cols.filter(isDrive);
    let drives;
    if (driveCols.some((c) => c.source)) drives = split(driveCols, () => false, keyOf);
    else {
      const smart = split(driveCols.filter((c) => !isRate(c)), (c) => RE.temp.test(c.name), () => ""), rates = split(driveCols.filter(isRate), (c) => /^(?:read\s*activity|읽기\s*활동)$/i.test(c.name), () => "");
      drives = (smart.length ? smart : rates.map(() => ({ model: "", cols: [] }))).map((g, k) => ({ ...g, cols: [...g.cols, ...(smart.length === rates.length || !smart.length ? (rates[k] || { cols: [] }).cols : [])] }));
    }
    drives = drives.map((d, k) => ({ ...d, device: drives.length > 1 ? `드라이브 #${k + 1}${d.model ? (isHdd(d.model) ? "(HDD)" : "(SSD)") : ""}` : "", hdd: d.model ? isHdd(d.model) : null, act: one(d, "%", RE.act) }));
    out.facts.drives = drives.length;
    const forDrives = (id, run) => { if (!drives.length) na(id, "드라이브 센서 없음"); drives.forEach((d) => run(d)); };
    const counters = (d, ...res) => d.cols.filter((c) => c.kind === "count" && res.some((re) => re.test(c.name)) && live(c)).map(growth);
    const KEEP = "백업이 끝나기 전에는 디스크 검사나 스트레스 테스트를 돌리지 마세요.";
    const grew = (list) => list.filter((g) => g.total > 0), grewText = (list) => list.map((g) => `${g.col.name} +${g.total}`).join(", ");
    const NORMALIZED = "개수 대신 SMART 환산값이 기록돼 판단할 수 없음";

    rule("SSD-01", (id) => forDrives(id, (d) => {
      const list = d.cols.filter((c) => c.kind === "flag" && RE.fault.test(c.name) && live(c));
      if (!list.length) return na(id, "드라이브 오류·경고 플래그 없음");
      const on = maskOf((i) => list.some((c) => flags(c)[i] === 1)), count = on.filter(Boolean).length, names = list.filter((c) => flags(c).includes(1)).map((c) => c.name).join(", ");
      if (!count) return clear(id);
      if (count === 1) return hit(id, { device: d.device, level: "info", conf: "ref", mask: on, scope: "기록 전체", title: "드라이브 경고 플래그가 한 번 켜졌습니다", observed: `${names} = Yes`, limit: "한 번뿐이라 참고로 표시", action: "CrystalDiskInfo로 드라이브 상태를 다시 확인하세요." });
      return hit(id, { device: d.device, safety: true, level: "danger", conf: "definite", mask: on, scope: "기록 전체", title: "드라이브가 스스로 이상을 보고했습니다", observed: `${names} = Yes`, limit: "정상은 No", action: "백업 먼저: 중요한 자료부터 바로 다른 곳에 복사하세요.", then: "백업이 끝나면 드라이브 교체를 준비하세요.", caution: KEEP });
    }));
    rule("SSD-02", (id) => forDrives(id, (d) => {
      const life = one(d, "%", RE.life), list = counters(d, RE.media, ...(d.hdd ? [] : [RE.realloc])), use = list.filter((g) => !g.normalized);
      if (!life && !use.length) return d.hdd ? skip(id, "SSD가 아님") : na(id, list.length ? NORMALIZED : "SSD 남은 수명·오류 개수 센서 없음");
      clear(id);
      const up = grew(use), last = life ? read(life).filter((v) => v !== null).pop() : null;
      if (up.length) hit(id, { device: d.device, level: "danger", conf: "strong", mask: up[0].mask, scope: "기록 전체", title: "드라이브 오류 개수가 기록 중에 늘었습니다", observed: grewText(up), limit: "기록 중 증가", action: "백업 먼저: 중요한 자료를 다른 곳에 복사하세요.", then: "백업 뒤 제조사 진단 도구로 검사하세요.", caution: KEEP });
      if (last !== null && last <= 10) hit(id, { device: d.device, level: last <= 5 ? "danger" : "caution", conf: last <= 5 ? "strong" : "weak", mask: maskOf((i) => read(life)[i] !== null), values: read(life), low: true, scope: "기록 전체", title: "SSD 수명이 얼마 남지 않은 것으로 표시됩니다", observed: `${life.name} ${f(last, 0)}%`, limit: "주의 10%·위험 5% 이하", action: "중요한 자료를 백업하고 교체 시기를 정하세요.", note: "수명 계산 방식은 제조사마다 다릅니다." });
      return undefined;
    }));
    rule("SSD-03", (id) => forDrives(id, (d) => {
      if (d.hdd) return skip(id, "SSD가 아님");
      const list = [...d.cols.filter((c) => c.kind === "°C" && (RE.temp2.test(c.name) || RE.temp.test(c.name)) && live(c))];
      if (!list.length) return na(id, "SSD 온도 센서 없음");
      if (!d.act) return na(id, "드라이브 활동률 센서 없음(또는 어느 드라이브의 것인지 알 수 없음)");
      const act = read(d.act), busy = scopeOf(maskOf((i) => act[i] !== null && act[i] >= DRIVE_BUSY), "드라이브 활동 구간");
      if (busy.why) return na(id, busy.why);
      const x = list.map((c) => ({ c, s: stat(read(c), busy.warm) })).filter((y) => enough(y.s)).sort((a, b) => b.s.top() - a.s.top())[0];
      if (!x) return na(id, "활동 구간의 SSD 온도 값이 부족함");
      const p = x.s.top();
      if (p < 80) return clear(id);
      const hot = maskOf((i) => busy.warm[i] && read(x.c)[i] !== null && read(x.c)[i] >= 80), speeds = d.cols.filter((c) => c.kind === "MB/s" && RE.speed.test(c.name) && live(c));
      const sum = Array.from({ length: n }, (_, i) => (speeds.length ? sumOf(speeds.map((c) => read(c)[i] || 0)) : null)), a = stat(sum, hot), b = stat(sum, maskOf((i) => busy.mask[i] && !hot[i]));
      const slow = enough(a) && enough(b) && a.mean <= b.mean * 0.95 ? `, 속도 ${Math.round(b.mean)}→${Math.round(a.mean)}MB/s` : "";
      // 어느 센서가 컨트롤러인지 드라이브마다 달라 한 단계 낮춰 두고, 속도 하락이 함께 있으면 되돌린다.
      const base = p >= 85 ? "strong" : "weak";
      return hit(id, { device: d.device, level: p >= 85 ? "danger" : "caution", conf: slow ? "strong" : down[base], few: x.s.few, mask: hot, values: read(x.c), scope: busy.label, title: "SSD 온도가 높아 방열판 접촉이나 주변 열이 의심됩니다", observed: `${x.c.name} ${x.s.label} ${f(p)}°C${slow}`, limit: "주의 80°C·위험 85°C", action: "M.2 방열판이 잘 붙어 있는지, 그래픽카드 열이 바로 닿지 않는지 확인하세요.", note: "어느 센서가 컨트롤러인지 드라이브마다 달라 한 단계 낮춰 봅니다. 속도가 제한되기 시작하는 온도도 모델마다 다릅니다." });
    }));
    rule("SSD-04", (id) => forDrives(id, (d) => {
      const list = counters(d, RE.crc), use = list.filter((g) => !g.normalized);
      if (!use.length) return na(id, list.length ? NORMALIZED : "SATA CRC 오류 개수 센서 없음");
      const up = grew(use), old = use.filter((g) => g.last > 0), item = { device: d.device, scope: "기록 전체", action: "PC 전원을 끄고 SATA 데이터·전원 케이블을 다시 꽂으세요.", then: "그대로 늘면 SATA 케이블을 바꾸거나 다른 포트에 꽂으세요." };
      if (up.length) return hit(id, { ...item, level: "danger", conf: "strong", mask: up[0].mask, title: "SATA 통신 오류(CRC)가 늘어 케이블·포트·전원 접촉이 의심됩니다", observed: grewText(up), limit: "기록 중 증가", note: "드라이브 자체보다 연결 문제에서 늘어나는 값입니다." });
      if (old.length) return hit(id, { ...item, level: "info", conf: "ref", mask: maskOf((i) => read(old[0].col)[i] !== null), title: "예전에 SATA 통신 오류(CRC)가 있었습니다", observed: `${old[0].col.name} 누적 ${old[0].last}(기록 중 증가 없음)`, limit: "과거 흔적일 수 있어 참고만", note: "누적값이라 해결돼도 줄지 않습니다." });
      return clear(id);
    }));
    rule("SSD-05", (id) => forDrives(id, (d) => {
      const list = counters(d, RE.pending, RE.uncorr, ...(d.hdd ? [RE.realloc] : [])), use = list.filter((g) => !g.normalized);
      if (!use.length) return d.hdd === false ? skip(id, "HDD가 아님") : na(id, list.length ? NORMALIZED : "HDD 섹터 오류 개수 센서 없음");
      const bad = use.filter((g) => g.total > 0 || (!RE.realloc.test(g.col.name) && g.last > 0));
      if (!bad.length) return clear(id);
      return hit(id, { device: d.device, safety: true, level: "danger", conf: "strong", mask: any(bad[0].mask) ? bad[0].mask : maskOf((i) => read(bad[0].col)[i] > 0), scope: "기록 전체", title: "하드디스크에 읽지 못하는 부분(불량 섹터)이 있어 디스크 손상이 의심됩니다", observed: bad.map((g) => `${g.col.name} ${g.last}${g.total ? `(기록 중 +${g.total})` : ""}`).join(", "), limit: "대기·복구 불가 섹터 0 초과, 또는 기록 중 증가", action: "백업 먼저: 중요한 자료부터 바로 다른 곳에 복사하세요.", then: "백업 뒤 제조사 도구로 검사하고 교체를 검토하세요.", caution: KEEP });
    }));
    rule("SSD-06", (id) => forDrives(id, (d) => {
      const speeds = d.cols.filter((c) => c.kind === "MB/s" && RE.speed.test(c.name) && live(c));
      if (!d.act || !speeds.length) return na(id, "드라이브 활동률·전송 속도 센서 없음");
      const act = read(d.act), sum = act.map((_, i) => sumOf(speeds.map((c) => read(c)[i] || 0))), runs = held(maskOf((i) => act[i] !== null && act[i] >= 99.5)).filter((r) => stat(sum, fill([r])).mean < SLOW_DRIVE);
      if (!runs.length) return clear(id);
      return hit(id, { device: d.device, level: "info", conf: "ref", mask: fill(runs), scope: "기록 전체", title: "드라이브가 계속 바쁜데 전송 속도가 낮습니다(하드디스크 병목 가능성)", observed: `활동률 100% 최장 ${longest(runs)}초, 평균 ${f(stat(sum, fill(runs)).mean)}MB/s`, limit: `활동률 100% 지속 + ${SLOW_DRIVE}MB/s 미만`, action: "작업 관리자에서 디스크를 많이 쓰는 프로그램을 확인하세요.", then: "Windows나 게임이 하드디스크에 있다면 SSD로 옮겨 비교하세요.", note: "큰 파일을 복사하거나 업데이트하는 중이었다면 정상입니다." });
    }));
    rule("SSD-07", (id) => forDrives(id, (d) => {
      if (d.hdd) return skip(id, "NVMe SSD가 아님");
      const spare = one(d, "%", RE.spare), use = counters(d, RE.unsafe, RE.errlog).filter((g) => !g.normalized);
      if (!spare && !use.length) return na(id, "NVMe 예비 블록·비정상 종료 센서 없음");
      clear(id);
      const last = spare ? read(spare).filter((v) => v !== null).pop() : null, up = grew(use);
      if (last === null ? !up.length : last > 10 && !up.length) return undefined;
      const low = last !== null && last <= 10;
      return hit(id, { device: d.device, safety: true, level: "danger", conf: "strong", mask: up.length ? up[0].mask : maskOf((i) => read(spare)[i] !== null), scope: "기록 전체", title: low ? "NVMe SSD의 예비 블록(고장 난 칸을 대신하는 여유 공간)이 거의 없습니다" : "NVMe SSD의 비정상 종료·오류 기록이 늘었습니다", observed: [low ? `${spare.name} ${f(last, 0)}%` : "", grewText(up)].filter(Boolean).join(", "), limit: "예비 블록 10% 이하, 또는 기록 중 개수 증가", action: "백업 먼저: 중요한 자료부터 바로 다른 곳에 복사하세요.", then: "백업 뒤 제조사 도구로 상태를 확인하세요.", caution: KEEP, note: up.some((g) => RE.unsafe.test(g.col.name)) ? "비정상 종료 증가는 SSD가 아니라 전원이 갑자기 끊긴 신호일 수도 있습니다." : "" });
    }));
    rule("SSD-08", (id) => forDrives(id, (d) => {
      if (d.hdd === false) return skip(id, "HDD가 아님");
      if (d.hdd === null) return na(id, "드라이브 종류(HDD·SSD)를 알 수 없음");
      const temp = one(d, "°C", RE.temp), use = counters(d, RE.timeout, RE.reported).filter((g) => !g.normalized);
      if (!temp && !use.length) return na(id, "HDD 온도·명령 시간 초과 센서 없음");
      clear(id);
      const up = grew(use), high = temp ? held(maskOf((i) => read(temp)[i] !== null && read(temp)[i] >= 60)) : [], warn = temp ? held(maskOf((i) => read(temp)[i] !== null && read(temp)[i] >= 55)) : [];
      if (up.length) hit(id, { device: d.device, level: "danger", conf: "strong", mask: up[0].mask, scope: "기록 전체", title: "하드디스크가 응답하지 못한 횟수가 기록 중에 늘었습니다", observed: grewText(up), limit: "기록 중 증가", action: "백업 먼저: 중요한 자료를 다른 곳에 복사하세요.", then: "백업 뒤 SATA·전원 케이블을 바꿔 꽂고, 계속 늘면 교체를 검토하세요.", caution: KEEP });
      if (warn.length) hit(id, { device: d.device, level: high.length ? "danger" : "caution", conf: high.length ? "strong" : "weak", mask: fill(high.length ? high : warn), values: read(temp), scope: "기록 전체", title: "하드디스크 온도가 높아 통풍 부족이 의심됩니다", observed: `${temp.name} 최대 ${f(stat(read(temp), fill(warn)).max)}°C`, limit: "주의 55°C·위험 60°C", action: "하드디스크 앞 흡기 팬과 먼지를 확인하세요." });
      return undefined;
    }));

    // ═══ 노트북 배터리 ═══
    const bat = (kind, re) => pickCols(kind, re, (c) => !upsSource(c) && (!sourceRow || /battery|배터리/i.test(c.source)))[0];
    rule("LAP-01", (id) => {
      const wear = bat("%", /^wear\s*level$/i), rate = bat("W", /^charge\s*rate$/i);
      if (!wear && !rate) return na(id, "배터리 센서 없음");
      clear(id);
      const last = wear ? read(wear).filter((v) => v !== null).pop() : null, SWELL = "배터리가 부풀었거나 본체가 들떠 있으면 충전과 사용을 바로 멈추세요.";
      if (last !== null && last >= 20) hit(id, { level: last >= 40 ? "danger" : "caution", conf: last >= 40 ? "strong" : "weak", mask: maskOf((i) => read(wear)[i] !== null), values: read(wear), scope: "기록 전체", title: "노트북 배터리 용량이 많이 줄었습니다", observed: `Wear Level(줄어든 용량) ${f(last)}%`, limit: "주의 20%·위험 40%", action: "완전히 충전한 뒤에도 사용 시간이 짧은지 확인하세요.", then: "불편하면 배터리 교체를 알아보세요.", caution: SWELL, note: "80% 충전 제한을 켜 두었다면 만충 기준이 달라질 수 있습니다." });
      const runs = rate ? held(maskOf((i) => read(rate)[i] !== null && read(rate)[i] < 0)) : [];
      if (runs.length) hit(id, { when: { ac: true }, level: "caution", conf: "strong", mask: fill(runs), values: read(rate), low: true, scope: "기록 전체", title: "어댑터를 연결했는데도 배터리가 줄어 어댑터 용량이나 접촉이 의심됩니다", observed: `Charge Rate 평균 ${f(stat(read(rate), fill(runs)).mean)}W(음수는 방전)`, limit: "어댑터 연결 중 방전 지속", action: "노트북에 맞는 용량의 어댑터인지, 충전 단자가 헐겁지 않은지 확인하세요.", caution: SWELL });
      return undefined;
    });
    rule("LAP-02", (id) => {
      const c = bat("°C", /^battery\s*temperature$/i);
      if (!c) return na(id, "배터리 온도 센서 없음");
      const at = (limit) => held(maskOf((i) => read(c)[i] !== null && read(c)[i] >= limit)), stop = at(60), high = at(50), warn = at(45);
      if (!warn.length) return clear(id);
      const runs = stop.length ? stop : high.length ? high : warn;
      return hit(id, { safety: stop.length > 0, level: high.length ? "danger" : "caution", conf: high.length ? "strong" : "weak", mask: fill(runs), values: read(c), scope: "기록 전체", title: "노트북 배터리 온도가 높아 배터리나 충전 회로가 의심됩니다", observed: `${c.name} 평균 ${f(stat(read(c), fill(runs)).mean)}°C`, limit: "주의 45°C·위험 50°C·사용 중단 60°C", action: stop.length ? "사용과 충전을 멈추고 전원을 끈 뒤 식히세요." : "충전기를 빼고 바닥 통풍구가 막히지 않았는지 확인하세요.", then: "반복되면 A/S에서 배터리를 점검받으세요.", caution: "배터리가 부풀었거나 본체가 들떠 있으면 충전과 사용을 바로 멈추세요." });
    });

    // ═══ 기록 상태 ═══
    const short = duration < 60, noLoad = anyBusy.why;
    rule("LOG-03", (id) => {
      if (!short && !noLoad) return clear(id);
      setStatus(id, "hit");
      return out.log.push({ id, tone: "medium", title: "기록이 부족해 판정 신뢰도가 낮습니다", detail: `${short ? `전체 기록이 ${Math.round(duration)}초입니다. ` : ""}${noLoad ? `${noLoad}. ` : ""}문제가 생기는 작업을 포함해 5분 이상 다시 기록해 주세요.` });
    });
    rule("LOG-05", (id) => {
      if (interval <= 5) return clear(id);
      setStatus(id, "hit");
      return out.log.push({ id, tone: "medium", title: interval > 10 ? "기록 간격이 너무 길어 다시 기록하는 것이 좋습니다" : "기록 간격이 길어 전압 판정의 신뢰도를 낮췄습니다", detail: `기록 간격이 약 ${f(interval)}초입니다. 짧은 전압 저하를 놓치기 쉬워 전압 판정은 한 단계 낮춰 표시합니다.${interval > 10 ? " HWiNFO 센서 설정에서 간격을 1~2초로 바꿔 다시 기록해 주세요." : ""}` });
    });
    rule("LOG-04", (id) => {
      if (!out.excluded.length) return clear(id);
      setStatus(id, "hit");
      return out.log.push({ id, tone: "low", title: "값이 멈췄거나 끊긴 센서는 판정에서 뺐습니다", detail: `${out.excluded.slice(0, 6).map((x) => `${x.name}(${x.why})`).join(", ")}${out.excluded.length > 6 ? ` 외 ${out.excluded.length - 6}개` : ""}. 이 센서로 보는 항목은 판단하지 않았습니다.` });
    });
    if (cleanStop) ["LOG-01", "LOG-02"].forEach((id) => skip(id, "직접 멈춘 기록"));
    else {
      const has = (list) => list.some((c) => c && enough(stat(read(c), tailMask), interval));
      const missing = [[has([cpuTemp, ...gpus.map((g) => g.temp)]), "온도"], [has(good(rails)), "전압"], [[...cpuThrottle, ...gpus.flatMap((g) => g.cols.filter((c) => c.kind === "flag"))].some((c) => flags(c).some((v, i) => v !== null && tailMask[i])), "제한 플래그"]].filter(([ok]) => !ok).map(([, label]) => label);
      // 직전 60초에 짧게라도 벗어난 값이 있으면 "모두 기준 안"이라고 말하지 않는다. 있을 수 없는 전압(±20% 밖)도 여기서는 센다.
      const brief = any(maskOf((i) => tailMask[i] && (good(rails).some((c) => { const v = number(rows[i][c.index]); return v !== null && v * c.scale < FLOOR[c.nominal]; }) || (cTemp && cTemp[i] !== null && cTemp[i] >= cpuMax) || cpuThrottle.some((c) => flags(c)[i] === 1))));
      out.tailState = missing.length ? `직전 60초의 ${missing.join("·")} 값이 없어 종료 직전 상태를 다 확인할 수 없음` : brief ? "직전 60초에 짧게 기준을 벗어난 값이 있어 정상으로 볼 수 없음" : "ok";
    }

    // ═══ 기록 품질·전후 비교용 요약 ═══
    const core = [cpuTemp, cpuLoad, gpus.some((g) => g.temp), gpus.some((g) => g.use), good(twelve).length].filter(Boolean).length;
    out.interval = interval; out.duration = duration;
    out.quality = short || noLoad || interval > 10 || core <= 1 ? "C" : duration >= 300 && interval <= 2.5 && core === 5 && anomalies <= n * 0.01 ? "A" : "B";
    const put = (key, label, unit, col, mask, calc, digits = 1) => { const s = col && stat(Array.isArray(col) ? col : read(col), mask); if (enough(s)) out.summary[key] = { label, unit, value: calc(s), digits }; };
    const top = (s) => s.top(), mean = (s) => s.mean;
    put("cpuUse", "CPU 사용률(부하 평균)", "%", cpuLoad, cpuBusy.mask, mean, 0);
    put("cpuTemp", "CPU 온도(부하 95% 지점)", "°C", cpuTemp, cpuBusy.warm, top);
    put("cpuIdle", "CPU 온도(유휴 평균)", "°C", cpuTemp, cpuIdle.mask, mean);
    put("cpuClock", "CPU 클럭(부하 평균)", "MHz", coreClock, cpuBusy.mask, mean, 0);
    const g = gpus.reduce((a, b) => (!a || sumOf(b.busy.mask.map(Number)) > sumOf(a.busy.mask.map(Number)) ? b : a), null);
    if (g) {
      put("gpuUse", "GPU 사용률(부하 평균)", "%", g.use, g.busy.mask, mean, 0);
      put("gpuTemp", "GPU 온도(부하 95% 지점)", "°C", g.temp, g.busy.warm, top);
      put("gpuSpot", "GPU 핫스팟(부하 95% 지점)", "°C", g.spot, g.busy.warm, top);
      put("gpuGap", "핫스팟 편차(고부하 95% 지점)", "°C", gapOf(g), g.heavy.warm, top);
      put("gpuMem", "VRAM 온도(부하 95% 지점)", "°C", g.mem, g.busy.warm, top);
      put("gpu12", "GPU 12V 입력(부하 중앙값)", "V", good(pcie)[0], powerBusy.mask, (s) => s.median, 2);
    }
    put("board12", "메인보드 +12V(부하 중앙값)", "V", good(main.filter((c) => c.nominal === 12))[0], powerBusy.mask, (s) => s.median, 2);
    return out;
  };

  const VRAM = [4, 6, 8, 10, 11, 12, 16, 20, 24, 32];

  // 로그만으로 모르는 정보를 더해 최종 판정과 순서를 만든다. 입력이 바뀌면 이 단계만 다시 돌린다.
  const finalize = (raw, intake = {}) => {
    if (!raw || raw.unsupported) return raw;
    const facts = raw.facts, laptop = intake.device ? intake.device === "laptop" : facts.laptop;
    const cpu = facts.cpu && facts.cpu !== "amd?" ? facts.cpu : intake.cpu || facts.cpu;
    const ryzen = facts.ryzen !== null ? facts.ryzen : cpu ? /^am/.test(cpu) : null;
    const statuses = { ...raw.statuses }, reasons = { ...raw.reasons }, log = raw.log.map((x) => ({ ...x }));
    const roomKnown = intake.room === "cool" || intake.room === "warm";
    const matches = ({ when: w, detected }) => !w || ((w.laptop === undefined || w.laptop === laptop) && (w.vendor === undefined || w.vendor === (detected === "other" ? "" : detected || intake.gpu || "")) && (!w.xmp || intake.xmp === "yes") && (!w.ac || intake.ac === "yes") && (!w.vram || Number(intake.vram) === w.vram));
    let findings = raw.findings.filter(matches).map((x) => ({ ...x }));
    const drop = (id, status, reason) => { findings = findings.filter((x) => x.id !== id); statuses[id] = status; reasons[id] = reason; };

    // CPU 종류에 따라 적용 여부와 등급이 갈리는 규칙. 센서로 판정했을 때만 손댄다.
    const judged = (id) => ["hit", "clear"].includes(statuses[id]);
    if (cpu && !["am5", "amd?"].includes(cpu)) drop("CPU-07", "skip", "라이젠 7000·9000(AM5)이 아님");
    if (ryzen === false) ["CPU-09", "CPU-12"].forEach((id) => drop(id, "skip", "라이젠 CPU가 아님"));
    else if (ryzen === null) ["CPU-09", "CPU-12"].forEach((id) => { if (judged(id)) drop(id, "na", "라이젠 CPU인지 확인할 수 없음"); });
    if (/^am/.test(cpu || "")) drop("CPU-13", "skip", "인텔 CPU가 아님");
    if (judged("CPU-12") && intake.xmp !== "no") drop("CPU-12", intake.xmp === "yes" ? "skip" : "na", intake.xmp === "yes" ? "오버클럭·XMP/EXPO 사용 중에는 적용하지 않음" : "오버클럭·XMP/EXPO 여부를 알아야 판단할 수 있음");
    if (statuses["GPU-07"] === "clear" && raw.findings.some((x) => x.id === "GPU-07" && x.when) && !intake.vram) { statuses["GPU-07"] = "na"; reasons["GPU-07"] = "VRAM 용량을 입력하면 판단할 수 있음"; }
    findings.forEach((x) => {
      if (x.id === "CPU-07" && cpu !== "am5") { x.level = "caution"; x.conf = "weak"; x.note = "CPU 모델을 몰라 주의까지만 표시합니다. 이 기준은 라이젠 7000·9000(AM5)에 적용됩니다."; }
      if (x.id === "CPU-06") { if (cpu !== "i1314k") { x.level = "info"; x.conf = "ref"; x.note = "이 기준은 인텔 13·14세대 K/KF에서만 위험으로 보며, 다른 CPU나 모델을 모르는 경우는 참고로만 표시합니다."; } else { if (x.superio) x.conf = down[x.conf]; x.note = `${x.superio ? "메인보드 센서로 잰 Vcore라 한 단계 낮춰 표시합니다. " : ""}WHEA 오류나 프로그램 튕김이 함께 있으면 CPU 안정성도 점검하세요.`; } }
      if (x.needs === "xmp" && !intake.xmp) { x.conf = down[x.conf]; x.lowered = "오버클럭·XMP/EXPO 여부를 몰라"; }
      if (x.needs === "room" && intake.room !== "cool") { x.conf = down[x.conf]; x.lowered = roomKnown ? "실내 온도가 높아" : "실내 온도를 몰라"; }
      if (x.needs === "desktop" && (laptop || intake.device !== "desktop")) x.conf = "ref";
      if (raw.interval > 5 && x.voltage) { x.conf = down[x.conf]; x.lowered = "기록 간격이 길어"; }
    });
    new Set(raw.findings.map((x) => x.id)).forEach((id) => { if (statuses[id] === "hit" && !findings.some((x) => x.id === id)) statuses[id] = "clear"; });
    if (statuses["GPU-07"] === "clear" && raw.findings.some((x) => x.id === "GPU-07" && x.when) && !intake.vram) { statuses["GPU-07"] = "na"; reasons["GPU-07"] = "VRAM 용량을 입력하면 판단할 수 있음"; }
    if (!laptop || intake.device === "desktop") ["LAP-01", "LAP-02"].forEach((id) => { if (statuses[id] === "na") statuses[id] = "skip"; });

    if (raw.psuPeak && Number(intake.psu) > 0) {
      const psu = evaluatePsu(raw.psuPeak.watt, Number(intake.psu));
      statuses["PSU-05"] = psu.hit ? "hit" : "clear";
      if (psu.hit) findings.push({ id: "PSU-05", part: "psu", group: "PSU-05", device: "", level: "caution", conf: raw.psuPeak.few ? "ref" : "weak", scope: "기록 전체", title: "파워 용량이 빠듯해 용량 부족이 의심됩니다", observed: `CPU+GPU 합산 전력 ${Math.round(raw.psuPeak.watt)}W(99% 지점), 입력한 ${Number(intake.psu)}W의 ${Math.round(psu.ratio * 100)}%`, limit: "정격 용량의 90% 이상", action: "그래픽카드 전력 제한을 낮춰 증상이 줄어드는지 비교하세요.", then: "여유 있는 용량의 다른 파워로 교체 테스트를 해 보세요.", buy: "파워는 바로 사지 말고 다른 파워로 교차 테스트를 먼저 하세요.", note: "순간 전력은 센서에 잡히지 않습니다. 이 항목이 뜨지 않아도 파워가 정상이라는 뜻은 아닙니다." });
    }
    // SSD-06은 SSD-05와 겹칠 때만 의심으로 올린다.
    if (findings.some((x) => x.id === "SSD-05")) findings.forEach((x) => { if (x.id === "SSD-06") { x.conf = "weak"; x.level = "caution"; } });
    // 같은 부위·장치에서 원인이 다른 신호가 둘 이상이면 약한 의심을 한 단계 올린다. 한 원인이 여러 규칙에 걸린 것은 세지 않는다.
    findings.filter((x) => x.conf === "weak").filter((x) => findings.some((y) => y.conf !== "ref" && y.part === x.part && y.device === x.device && y.group !== x.group)).forEach((x) => { x.raise = true; });
    findings.forEach((x) => { if (x.raise) x.conf = "strong"; });
    findings.sort((a, b) => rank[b.conf] - rank[a.conf] || rank[b.level] - rank[a.level]);

    // LOG-06: 서로 다른 부위의 이상이 같은 60초 안에 시작됐는지. 표시만 하고 점수는 더하지 않는다.
    const starts = findings.filter((x) => x.conf !== "ref").flatMap((x) => (x.onsets || []).map((at) => ({ at, x }))).sort((a, b) => a.at - b.at);
    let cluster = null;
    for (let i = 0, j = 0; i < starts.length; i += 1) {
      while (j < starts.length && starts[j].at - starts[i].at < 60) j += 1;
      const list = [...new Set(starts.slice(i, j).map((s) => s.x))], parts = [...new Set(list.map((x) => x.part))];
      if (parts.length >= 2 && (!cluster || parts.length > cluster.parts.length)) cluster = { at: starts[i].at, list, parts };
    }
    if (!DISABLED.has("LOG-06")) statuses["LOG-06"] = cluster ? "hit" : "clear";
    if (cluster && !DISABLED.has("LOG-06")) {
      const HEAT = new Set("CPU-01 CPU-02 CPU-03 CPU-04 VRM-01 GPU-01 GPU-03 GPU-04 GPU-11 SSD-03 SSD-08 MB-02 MB-03 RAM-02 FAN-02 COOL-01".split(" "));
      const hot = new Set(cluster.list.filter((x) => HEAT.has(x.id)).map((x) => x.part)).size >= 2 || findings.some((x) => x.id === "MB-03"), power = cluster.parts.includes("psu");
      const cause = power && hot ? "파워 문제와 케이스 전체 과열" : power ? "파워(전원 공급) 문제" : hot ? "케이스 통풍 부족(전체 과열)" : "파워나 케이스 과열처럼 여러 부품에 함께 영향을 주는 원인";
      log.unshift({ id: "LOG-06", tone: "high", title: "여러 부위의 이상이 같은 시점에 몰려 있습니다", detail: `${clock(cluster.at * 1000)}부터 60초 안에 ${cluster.parts.map((p) => PARTS[p]).join("·")} 신호가 함께 시작됐습니다. 부품을 하나씩 바꾸기 전에 공통 원인을 먼저 확인하세요. 후보: ${cause}. 우연히 겹쳤을 수도 있습니다.` });
    }
    if (raw.tailState !== null) {
      const near = findings.filter((x) => x.conf !== "ref" && x.tail), seen = intake.happened === "yes";
      statuses["LOG-01"] = near.length ? "hit" : "clear";
      if (near.length) { statuses["LOG-02"] = "clear"; log.unshift({ id: "LOG-01", tone: "high", title: "기록이 끊기기 직전 60초 안에 이상이 있었습니다", detail: `${near.slice(0, 3).map((x) => `${PARTS[x.part]}: ${x.observed}`).join(" / ")}. ${seen ? "갑자기 꺼진 원인 후보로 먼저 확인하세요." : "기록 중에 증상이 있었다면 원인 후보로 먼저 확인하세요."}` }); }
      else if (raw.tailState !== "ok") { statuses["LOG-02"] = "na"; reasons["LOG-02"] = raw.tailState; }
      else { statuses["LOG-02"] = "hit"; log.push({ id: "LOG-02", tone: "low", title: "온도·전압·플래그가 기준 안인 상태에서 기록이 끊겼습니다", detail: "열이나 지속적인 전압 저하가 원인일 가능성은 낮습니다. 드라이버·소프트웨어 문제이거나, 센서에 잡히지 않는 순간 전원 차단(파워 보호회로 등)일 수 있습니다. 하드웨어가 정상이라는 뜻은 아닙니다." }); }
    }

    // 점수(순서를 정하는 내부 값): 묶음마다 가장 높은 점수 하나만, 부위당 최대 5점.
    const parts = [...new Set(findings.map((x) => x.part))].map((part) => {
      const list = findings.filter((x) => x.part === part), best = new Map();
      list.forEach((x) => { const key = `${x.group}|${x.device}`; best.set(key, Math.max(best.get(key) || 0, POINT[x.conf])); });
      return { part, score: Math.min(5, sumOf([...best.values()])), list };
    }).sort((a, b) => b.score - a.score || rank[b.list[0].conf] - rank[a.list[0].conf]);
    const ids = Object.keys(RULES), unavailable = ids.filter((id) => statuses[id] === "na").map((id) => ({ id, part: RULES[id], reason: reasons[id] || "센서 없음" }));
    const count = (s) => ids.filter((id) => statuses[id] === s).length;
    return { ...raw, findings, log, statuses, reasons, parts, cluster: cluster ? cluster.parts : null, safety: findings.filter((x) => x.safety && x.conf !== "ref"), unavailable,
      coverage: { total: ids.length, judged: count("hit") + count("clear"), missing: unavailable.length, skipped: count("skip") } };
  };

  // 수리 전후 로그 비교. 이전에 걸린 규칙이 이후 로그에서 "판단 불가"면 해결됐다고 말하지 않는다.
  const compare = (beforeRaw, afterRaw, intake = {}) => {
    const a = finalize(beforeRaw, intake), b = finalize(afterRaw, intake);
    if (!a || !b || a.unsupported || b.unsupported) return null;
    const metrics = Object.keys(a.summary).filter((key) => b.summary[key]).map((key) => ({ ...a.summary[key], key, before: a.summary[key].value, after: b.summary[key].value }));
    const titles = (r) => new Map(r.findings.filter((x) => x.conf !== "ref").map((x) => [x.id, x]));
    const ta = titles(a), tb = titles(b), gone = [...ta.values()].filter((x) => !tb.has(x.id)), notes = [];
    const differ = (key) => a.facts[key] && b.facts[key] && a.facts[key] !== b.facts[key];
    if (differ("cpuModel") || differ("gpuModel")) notes.push("두 로그의 CPU나 그래픽카드가 다릅니다. 부품을 바꾼 것이 아니라면 다른 PC의 로그인지 확인하세요.");
    if (["cpuUse", "gpuUse"].some((key) => a.summary[key] && b.summary[key] && Math.abs(a.summary[key].value - b.summary[key].value) >= 20)) notes.push("두 로그의 부하 정도가 많이 달라 그대로 비교하기 어렵습니다. 같은 작업으로 다시 기록하면 정확합니다.");
    return { metrics, notes, resolved: gone.filter((x) => b.statuses[x.id] === "clear"), unknown: gone.filter((x) => b.statuses[x.id] !== "clear"), remaining: [...tb.values()].filter((x) => ta.has(x.id)), added: [...tb.values()].filter((x) => !ta.has(x.id)) };
  };

  // ── 화면 ── 진단 도구의 기존 카드 모양(log-diagnosis)을 그대로 쓴다.
  const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const registry = new Map();
  let nextId = 0;
  const LIMITS = ["파워 리플과 순간 전압 강하(기록 간격보다 짧은 변화)", "메모리 셀 불량(MemTest86으로 확인)", "파워 보호회로가 전원을 끊은 순간", "커넥터·케이블의 겉모습과 간헐적 접촉", "드라이버·프로그램 내부 오류"];
  const option = (list) => list.map(([value, text]) => [value, text]);
  const FIELDS = {
    device: ["기기 종류", option([["", "모름"], ["desktop", "데스크톱"], ["laptop", "노트북"]])],
    cpu: ["CPU", option([["", "모름(로그에서 읽음)"], ["i1314k", "인텔 13·14세대 K/KF"], ["intel", "그 외 인텔"], ["am5", "라이젠 7000·9000 (AM5)"], ["amd", "그 외 AMD"]])],
    gpu: ["그래픽카드", option([["", "모름(로그에서 읽음)"], ["nvidia", "NVIDIA"], ["amd", "AMD 라데온"]])],
    vram: ["VRAM 용량", option([["", "모름"], ...VRAM.map((gb) => [String(gb), `${gb}GB`])])],
    xmp: ["오버클럭·XMP/EXPO", option([["", "모름"], ["yes", "사용"], ["no", "사용 안 함"]])],
    ac: ["노트북 어댑터", option([["", "해당 없음·모름"], ["yes", "연결한 채 기록"], ["no", "배터리로 기록"]])],
    symptom: ["증상", option([["", "모름"], ["갑자기 꺼짐·재부팅", "갑자기 꺼짐·재부팅"], ["블루스크린", "블루스크린"], ["멈춤·끊김", "멈춤·끊김"], ["화면 깨짐·꺼짐", "화면 깨짐·꺼짐"], ["느려짐·성능 저하", "느려짐·성능 저하"], ["소음·발열", "소음·발열"], ["절전 복귀 실패", "절전 복귀 실패"], ["증상 없음", "증상 없음(점검용)"]])],
    happened: ["기록 중 증상", option([["", "모름"], ["yes", "기록 중에 나타남"], ["no", "기록 중에는 없었음"]])],
    room: ["실내 온도", option([["", "모름"], ["cool", "28°C 미만"], ["warm", "28°C 이상(더움)"]])],
  };
  const renderIntake = () => `
        <details data-hwinfo-intake style="margin-top:.6rem;border:1px solid var(--line);border-radius:10px;padding:.5rem .8rem">
          <summary style="cursor:pointer;font-weight:700;padding:.4rem 0">HWiNFO 로그 판정에 쓸 정보 <span class="muted" style="font-weight:400">(선택 · 모르면 비워 두세요)</span></summary>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,11rem),1fr));gap:.6rem;margin-top:.5rem">
            ${Object.entries(FIELDS).map(([key, [label, options]]) => `<label class="muted">${label}<select class="code-input" style="width:100%;min-height:44px" data-hwinfo-field="${key}">${options.map(([value, text]) => `<option value="${value}">${text}</option>`).join("")}</select></label>`).join("")}
            <label class="muted">파워 정격 용량(W)<input class="code-input" style="width:100%;min-height:44px" type="number" min="100" max="3000" step="10" inputmode="numeric" data-hwinfo-field="psu"></label>
            <label class="muted">최근 바꾼 부품<input class="code-input" style="width:100%;min-height:44px" type="text" maxlength="60" placeholder="예: 그래픽카드" data-hwinfo-field="parts"></label>
          </div>
          <p class="muted" style="font-size:.84rem;margin:.5rem 0 0">모르는 항목이 있으면 그 정보가 필요한 판정은 등급을 낮추거나 '판단 불가'로 표시합니다. 입력한 정보는 이 화면에서만 쓰고 저장하거나 보내지 않습니다.</p>
          <p class="muted" style="font-size:.84rem;margin:.5rem 0 0"><b>기록하는 법:</b> HWiNFO를 'Sensors-only'로 실행 → 센서 창 아래의 기록 시작(Logging Start) 버튼 → 5분쯤 그대로 두었다가 증상이 나는 작업을 재현 → 같은 버튼으로 종료. 간격은 1~2초를 권합니다.</p>
        </details>
        <p class="log-privacy-note"><strong>HWiNFO CSV 보관·삭제</strong> 파일 끝에 CPU·메인보드·드라이브 이름과 일련번호가 들어 있을 수 있습니다. 이 규칙 판정은 브라우저 안에서만 이뤄지며 원본 CSV를 서버로 보내거나 저장하지 않습니다. 페이지를 닫거나 새로고침하면 사라집니다. AI 분석이나 개선 활용 동의를 직접 선택했을 때만 요약을 보냅니다. <a href="privacy.html">개인정보처리방침</a></p>`;

  const contextOf = (intake) => [...Object.entries(FIELDS).filter(([key]) => intake[key]).map(([key, [label, options]]) => `${label}: ${(options.find(([v]) => v === intake[key]) || ["", intake[key]])[1]}`), intake.psu ? `파워: ${intake.psu}W` : "", intake.parts ? `최근 바꾼 부품: ${intake.parts}` : ""].filter(Boolean);
  // 안전 항목은 맨 위, 그다음 점수가 높은 부위 순으로 부위마다 대표 하나씩 최대 3개. 같은 원인으로 묶인 신호는 대표 카드에 근거로 붙인다.
  const arrange = (r) => {
    const shown = new Set(r.safety), top = [];
    r.parts.forEach((p) => { const lead = p.list.find((x) => !shown.has(x) && x.conf !== "ref"); if (lead && top.length < 3 && p.score > 0) { top.push(lead); shown.add(lead); } });
    const also = new Map();
    [...r.safety, ...top].forEach((lead) => { const list = r.findings.filter((x) => !shown.has(x) && x.conf !== "ref" && x.group === lead.group && x.device === lead.device && x.part === lead.part); list.forEach((x) => shown.add(x)); also.set(lead, list); });
    return { top, also, rest: r.findings.filter((x) => !shown.has(x)) };
  };
  const conclude = (r, intake, top) => {
    const soft = r.quality === "C" ? "참고용 결과입니다. " : "";
    const names = [...new Set([...r.safety, ...top].map((x) => PARTS[x.part]))];
    if (names.length) return `${soft}${names.join("·")} 쪽을 먼저 확인하세요.${intake.happened === "yes" ? "" : intake.happened === "no" ? " 기록 중에는 증상이 없었으므로 직접 원인이 아닐 수 있습니다." : " 기록 중에 증상이 있었는지 알 수 없어 원인으로 단정할 수 없습니다."}`;
    return `${soft}이 로그에서는 이상 패턴이 발견되지 않았습니다. 단, 로그 기록 중 증상이 발생하지 않았거나 센서가 없는 부위는 확인되지 않았습니다. 증상이 계속되면 미니덤프와 이벤트 로그를 함께 올려 확인하세요.`;
  };
  const GRADE = { A: "A(충분함)", B: "B(보통)", C: "C(부족함)" };
  const coverText = (r) => `${r.coverage.total}개 규칙 중 ${r.coverage.judged}개 판정 가능, ${r.coverage.missing}개는 센서나 정보가 없어 판단 불가${r.coverage.skipped ? `, ${r.coverage.skipped}개는 이 PC에 해당 없음` : ""}`;
  const missingParts = (r) => [...new Set(r.unavailable.filter((x) => x.part !== "log").map((x) => x.part))].map((part) => [PARTS[part], [...new Set(r.unavailable.filter((x) => x.part === part).map((x) => x.reason))]]);

  // 상담·복사용 요약. 표 계산 프로그램에 붙여도 수식으로 실행되지 않게 줄 첫 글자를 막는다.
  const summarize = (raw, intake = {}) => {
    if (!raw) return "";
    if (raw.unsupported) return `[HWiNFO 로그 판정] ${raw.unsupported}`;
    const r = finalize(raw, intake), { top, rest } = arrange(r);
    return [`[HWiNFO 로그 판정 · 규칙 ${r.version}] 기록 품질 ${r.quality}, ${coverText(r)}`, conclude(r, intake, top),
      ...[...r.safety, ...top].map((x) => `· ${PARTS[x.part]}${x.device ? `(${x.device})` : ""} [${CONFIDENCE[x.conf]}·${LEVEL[x.level]}] ${x.title} / ${x.observed} / 기준: ${x.limit}`),
      ...r.log.filter((x) => ["LOG-01", "LOG-02", "LOG-06"].includes(x.id)).map((x) => `· ${x.title}`),
      rest.length ? `그 외 신호 ${rest.length}개` : "", `판단 불가 부위: ${missingParts(r).map(([name, list]) => `${name} ${list.length}항목`).join(", ") || "없음"}`, contextOf(intake).length ? `입력한 정보: ${contextOf(intake).join(", ")}` : ""].filter(Boolean).map((line) => line.replace(/^[=+\-@\t]/, "'$&")).join("\n");
  };

  const render = (raw, { title = "HWiNFO 로그 이상 패턴 판정", intake = {} } = {}) => {
    if (!raw) return "";
    if (raw.unsupported) return `<section><h4>${esc(title)}</h4><div class="log-alert log-alert--medium" style="background:transparent"><strong>판단 불가</strong><p>${esc(raw.unsupported)}</p></div></section>`;
    const r = finalize(raw, intake), id = `hr${nextId += 1}`, { top, also, rest } = arrange(r);
    registry.set(id, { raw, title });
    const tone = (x) => (x.conf === "ref" ? "info" : x.level === "danger" ? "high" : "medium");
    const time = (s) => (s >= 120 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s}초`);
    const card = (x) => `
          <div class="log-diagnosis log-diagnosis--${tone(x)}" data-hwinfo-rule="${esc(x.id)}">
            <div class="log-diagnosis-head"><strong>${esc(x.title)}</strong></div>
            <p><b><span aria-hidden="true">${ICON[x.conf]}</span> ${CONFIDENCE[x.conf]}${x.conf === "ref" ? "" : ` · ${LEVEL[x.level]}`}</b> · ${esc(PARTS[x.part])}${x.device ? ` · ${esc(x.device)}` : ""}</p>
            <p><b>측정값</b> ${esc(x.observed)}<br><b>기준</b> ${esc(x.limit)}<br><span class="muted">${esc([x.scope, x.seconds !== undefined ? `해당 시간 ${time(x.seconds)}(샘플 ${x.samples}개)` : "", x.worstAt ? `가장 심한 때 ${x.worstAt}` : ""].filter(Boolean).join(" · "))}</span></p>
            ${(also.get(x) || []).map((y) => `<p class="muted" data-hwinfo-rule="${esc(y.id)}">함께 나온 근거: ${esc(y.title)} — ${esc(y.observed)}</p>`).join("")}
            <p><b>먼저 할 일</b> ${esc(x.action)}</p>
            ${x.then ? `<p><b>그다음</b> ${esc(x.then)}${x.bios ? ' BIOS를 바꾼 뒤 부팅이 안 되면 CMOS를 초기화해야 할 수 있습니다. <a href="bios-boot-guide.html">BIOS 안내</a>' : ""}</p>` : ""}
            ${x.caution ? `<p><b>주의</b> ${esc(x.caution)}</p>` : ""}
            ${[x.buy, x.note, x.lowered ? `${x.lowered} 한 단계 낮춰 표시했습니다.` : "", x.few ? "샘플이 적어 한 단계 낮춰 표시했습니다." : ""].filter(Boolean).map((v) => `<p class="muted">${esc(v)}</p>`).join("")}
          </div>`;
    const heading = (text) => `<h5 style="margin:.9rem 0 .4rem">${text}</h5>`;
    const cards = (list) => `<div class="log-diagnosis-list" style="grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))">${list.map(card).join("")}</div>`;
    const logMissing = r.unavailable.filter((x) => x.part === "log").map((x) => `<li><b>기록 끝부분</b>: ${esc(x.reason)}</li>`).join("");
    const missing = missingParts(r).map(([name, list]) => `<li><b>${esc(name)}</b>: ${esc(list.join(" / "))}</li>`).join("") + logMissing;
    return `
      <section data-hwinfo-rules="${id}">
        <h4>${esc(title)}</h4>
        ${r.safety.length ? `${heading("사용 중단·백업부터 할 것")}${cards(r.safety)}` : ""}
        <p data-hwinfo-conclusion><b>결론</b> ${esc(conclude(r, intake, top))}</p>
        <p class="muted" style="font-size:.84rem">기록 품질 ${GRADE[r.quality]} · 기록 ${time(Math.round(r.duration))}, 간격 약 ${f(r.interval)}초 · ${coverText(r)} · 규칙 ${r.version}</p>
        ${contextOf(intake).length ? `<p class="muted" style="font-size:.84rem">입력한 정보: ${esc(contextOf(intake).join(" · "))}</p>` : ""}
        ${r.log.map((x) => `<div class="log-alert log-alert--${x.tone}" style="background:transparent" data-hwinfo-rule="${esc(x.id)}"><strong>${esc(x.title)}</strong><p>${esc(x.detail)}</p></div>`).join("")}
        ${top.length ? `${heading("먼저 볼 부위")}${cards(top)}` : ""}
        ${rest.length ? `<details style="margin:.6rem 0"><summary style="cursor:pointer;font-weight:700;padding:.5rem 0">그 외 참고 신호 ${rest.length}개</summary>${cards(rest)}</details>` : ""}
        ${missing ? `<details style="margin:.6rem 0" data-hwinfo-unavailable><summary style="cursor:pointer;font-weight:700;padding:.5rem 0">판단 불가 ${r.unavailable.length}개 항목(정상이라는 뜻이 아닙니다)</summary><ul class="mini-list">${missing}</ul></details>` : ""}
        ${heading("이 로그로 확인되지 않는 항목")}<ul class="mini-list">${LIMITS.map((x) => `<li>${x}</li>`).join("")}</ul>
        <p class="muted" style="font-size:.84rem">센서 기록은 의심 부위를 좁히는 근거이며 부품 고장을 확정하지 않습니다. '강한 신호'는 하드웨어가 스스로 보고했거나 그에 준하는 기록이라는 뜻입니다.</p>
        <div style="margin-top:.8rem;padding-top:.8rem;border-top:1px solid var(--line)">
          <p style="margin:0 0 .5rem"><b>직접 확인하기 어렵다면</b> 요약을 복사해 보내 주세요. 복사한 내용은 직접 붙여넣기 전에는 전송되지 않습니다. <a href="remote-support.html">원격·방문 구분</a> · <a href="pricing.html">요금 안내</a></p>
          <details style="margin:0 0 .5rem"><summary style="cursor:pointer;padding:.4rem 0">복사될 내용 미리 보기</summary><pre data-hwinfo-summary style="white-space:pre-wrap;overflow-wrap:anywhere;font-size:.84rem;margin:.4rem 0">${esc(summarize(raw, intake))}</pre></details>
          <button type="button" class="btn secondary" data-hwinfo-copy>판정 요약 복사</button>
          <button type="button" class="btn secondary" data-hwinfo-copy="kakao">요약 복사하고 카카오톡 열기</button>
          <span class="muted" role="status" data-hwinfo-copy-msg></span>
        </div>
      </section>`;
  };
  const rerender = (id, intake) => (registry.has(id) ? render(registry.get(id).raw, { title: registry.get(id).title, intake }) : "");

  const renderCompare = (before, after, { names = ["이전", "이후"], intake = {} } = {}) => {
    const r = compare(before, after, intake);
    if (!r) return "";
    const line = (label, list) => (list.length ? `<li><b>${label}</b>: ${esc(list.map((x) => `${PARTS[x.part]} — ${x.title}`).join(" / "))}</li>` : "");
    return `
      <section data-hwinfo-compare>
        <h4>수리 전후 비교</h4>
        <p class="muted">먼저 기록된 ${esc(names[0])}을(를) 이전, 나중에 기록된 ${esc(names[1])}을(를) 이후로 놓고 비교했습니다. 수리와 관계없는 두 로그라면 참고만 하세요.</p>
        ${r.notes.map((x) => `<div class="log-alert log-alert--medium" style="background:transparent"><p>${esc(x)}</p></div>`).join("")}
        ${r.metrics.length ? `<div style="overflow-x:auto"><table class="event-batch-table" style="width:100%;font-size:.84rem"><thead><tr><th scope="col">항목</th><th scope="col">이전</th><th scope="col">이후</th><th scope="col">변화</th></tr></thead><tbody>${r.metrics.map((m) => { const d = m.after - m.before; return `<tr><th scope="row" style="text-align:left;font-weight:400">${esc(m.label)}</th><td>${f(m.before, m.digits)}${m.unit}</td><td>${f(m.after, m.digits)}${m.unit}</td><td>${d > 0 ? "+" : ""}${f(d, m.digits)}${m.unit}</td></tr>`; }).join("")}</tbody></table></div>` : `<p class="muted">두 로그에서 함께 비교할 수 있는 수치가 없습니다.</p>`}
        <ul class="mini-list">${line("이후 로그에서 보이지 않음", r.resolved)}${line("그대로 남아 있음", r.remaining)}${line("새로 나타남", r.added)}${line("이후 로그로는 확인 불가(해결됐다는 뜻이 아님)", r.unknown)}</ul>
      </section>`;
  };

  root.ITSVC_HwinfoRules = { VERSION, analyze, finalize, compare, render, rerender, renderCompare, renderIntake, summarize, evaluatePsu, isBrokenRail, detectWrongFile, RULES, PARTS };
})(typeof window !== "undefined" ? window : globalThis);
