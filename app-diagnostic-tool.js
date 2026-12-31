// 자동 추출됨(2026-09-17) — app.js의 [data-diagnostic-root]/[data-board-root] 전용 코드.
// diagnostic.html에서만 로드된다. 원본 app.js를 고친 뒤 이 파일도 같은 부분을 다시
// 옮겨야 하며, 손으로 이 파일만 따로 고치지 말 것.
window.__initDiagnosticTool = function (__deps) {
  const { CONFIDENCE_LABEL, MISSING_EVENT_KEY, buildAddToBasketButton, buildEventEvidence, buildSaveCardButton, data, escapeEventText, findErrorCode, getErrorCodeIcon, getErrorCodeKind, getErrorCodeLabel, getEventTone, getSupplementalChecks, lookupDriverModule, normalizeCode, normalizeEventSource, readMissingEventReports, readRecentCodes, storageKey } = __deps;
  // 분석이 금방 끝나도 결과가 화면 밖에 생겨, 끝난 줄 모르고 기다리는 경우가 있다.
  // 결과가 화면에 안 보일 때만 '분석 완료 · 결과 보기' 알림을 띄운다. (로그·이벤트·덤프·시간축·종합 분석 공용)
  let analysisToast = null;
  let analysisToastWatcher = null;
  let analysisToastScroll = null;
  const hideAnalysisDone = () => {
    analysisToastWatcher?.disconnect();
    if (analysisToastScroll) window.removeEventListener("scroll", analysisToastScroll);
    analysisToastScroll = null;
    analysisToastWatcher = null;
    analysisToast?.remove();
    analysisToast = null;
  };
  const showAnalysisDone = (box) => {
    hideAnalysisDone();
    if (!box || !box.offsetParent) return;
    const rect = box.getBoundingClientRect();
    const above = rect.bottom <= 0;
    if (!above && rect.top < window.innerHeight * 0.6) return;
    analysisToast = document.createElement("div");
    analysisToast.className = "analysis-done-toast";
    analysisToast.setAttribute("role", "status");
    analysisToast.innerHTML = `<span>✅ 분석이 완료됐습니다</span><button type="button">결과 보기 <span data-toast-arrow></span></button>`;
    // 알림이 뜬 뒤에도 스크롤할 수 있으므로 화살표는 결과의 현재 위치를 따라간다.
    const arrow = analysisToast.querySelector("[data-toast-arrow]");
    analysisToastScroll = () => { arrow.textContent = box.getBoundingClientRect().top < 0 ? "↑" : "↓"; };
    analysisToastScroll();
    window.addEventListener("scroll", analysisToastScroll, { passive: true });
    analysisToast.querySelector("button").addEventListener("click", () => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      hideAnalysisDone();
      box.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
    document.body.appendChild(analysisToast);
    if ("IntersectionObserver" in window) {
      // 직접 스크롤해서 결과가 보이면 알림을 치운다.
      analysisToastWatcher = new IntersectionObserver((entries) => {
        if (entries.some((entry) => entry.isIntersecting)) hideAnalysisDone();
      }, { rootMargin: "0px 0px -40% 0px" });
      analysisToastWatcher.observe(box);
    }
  };
  // 다른 진단 탭으로 옮기면 알림을 치운다.
  const hwinfoIntake = {};
  if (typeof document !== "undefined") {
    document.addEventListener("click", (event) => {
      if (event.target.closest?.("[data-diagnostic-mode],[data-diagnostic-goto]")) hideAnalysisDone();
    });
    // HWiNFO 판정에 쓰는 정보(기기 종류·파워 용량 등). 로그 탭과 종합진단 탭의 칸을 같은 값으로 맞추고, 이미 나온 판정을 다시 그린다.
    const onIntake = (event) => {
      const field = event.target.closest?.("[data-hwinfo-field]");
      if (!field) return;
      const key = field.dataset.hwinfoField;
      // 칸을 벗어날 때 나오는 change로 다시 그리면, 바로 누른 버튼이 사라져 클릭이 먹지 않는다. 값이 바뀌었을 때만 그린다.
      if ((hwinfoIntake[key] || "") === field.value.trim()) return;
      hwinfoIntake[key] = field.value.trim();
      document.querySelectorAll(`[data-hwinfo-field="${key}"]`).forEach((other) => { if (other !== field) other.value = field.value; });
      document.querySelectorAll("[data-hwinfo-rules]").forEach((box) => { const html = window.ITSVC_HwinfoRules.rerender(box.dataset.hwinfoRules, hwinfoIntake); if (html) box.outerHTML = html; });
    };
    document.addEventListener("input", onIntake);
    document.addEventListener("change", onIntake);
    document.addEventListener("click", async (event) => {
      const button = event.target.closest?.("[data-hwinfo-copy]");
      if (!button) return;
      const kakao = button.dataset.hwinfoCopy === "kakao", box = button.closest("[data-hwinfo-rules]");
      // 팝업 차단을 피하려고 클릭 직후에 창을 먼저 연다(카카오 채널은 문구를 미리 채울 수 없어 복사 후 붙여넣기).
      if (kakao) window.open("https://pf.kakao.com/_xgExbWX/chat", "_blank", "noopener,noreferrer");
      let done = false;
      try { await navigator.clipboard.writeText(box.querySelector("[data-hwinfo-summary]").textContent); done = true; } catch (error) { console.warn("판정 요약 복사 실패", error); }
      box.querySelector("[data-hwinfo-copy-msg]").textContent = done ? (kakao ? "복사했습니다. 카카오톡 채팅창에 붙여넣어 주세요." : "복사했습니다.") : "복사하지 못했습니다. '복사될 내용 미리 보기'를 열어 직접 복사해 주세요.";
    });
  }
const kindFilters = [
    { key: "all", label: "전체", className: "general" },
    { key: "boot", label: "부팅", className: "boot" },
    { key: "update", label: "업데이트", className: "update" },
    { key: "network", label: "네트워크", className: "network" },
    { key: "permission", label: "권한", className: "permission" },
    { key: "graphics", label: "그래픽", className: "graphics" },
    { key: "driver", label: "드라이버", className: "driver" },
    { key: "memory", label: "메모리", className: "memory" },
    { key: "storage", label: "저장장치", className: "storage" },
    { key: "hardware", label: "하드웨어", className: "hardware" },
    { key: "system", label: "시스템", className: "system" },
    { key: "install", label: "설치/제거", className: "install" },
    { key: "app", label: "앱 실행", className: "app" },
    { key: "game", label: "게임", className: "game" },
    { key: "general", label: "일반", className: "general" },
  ];

let selectedErrorKind = "all";

let currentHardwareLogMeta = null;

const getErrorCodeMatches = (query) => {
    // normalizeCode는 16진수 코드 형식만 남기고 나머지 문자를 모두 제거하므로,
    // "뱅가드 오류"처럼 한글 위주 검색어는 정규화 결과가 빈 문자열이 됩니다.
    // 이 경우에도 원본 검색어 기준으로 제목·요약·별칭을 계속 검색해야 하며,
    // 무필터(전체 목록 반환)로 빠지면 안 됩니다.
    const trimmedQuery = String(query || "").trim();
    const normalized = normalizeCode(query);
    const filtered = (data.errorCodes || []).filter((item) => selectedErrorKind === "all" || getErrorCodeKind(item).className === selectedErrorKind);
    if (!trimmedQuery) return filtered;
    const upperQuery = trimmedQuery.toUpperCase();
    return filtered.filter((item) => {
      const searchable = [
        item.code,
        item.title,
        item.summary,
        ...(item.aliases || [])
      ].join(" ").toUpperCase();
      return searchable.includes(upperQuery) || (normalized && normalizeCode(item.code).includes(normalized));
    });
  };

const renderKindFilters = () => `
    <div class="kind-filters" data-kind-filters>
      ${kindFilters.map((kind) => `
        <button type="button" class="kind-filter${kind.key === selectedErrorKind ? " active" : ""}" data-kind-key="${kind.key}">
          <span class="code-chip code-chip--${kind.className}">${kind.label}</span>
        </button>
      `).join("")}
    </div>
  `;

const writeRecentCodes = (code) => {
    try {
      const next = readRecentCodes().filter((item) => item !== code);
      next.unshift(code);
      localStorage.setItem(storageKey, JSON.stringify(next.slice(0, 5)));
    } catch {
      // Ignore storage failures.
    }
  };

const basketStorageKey = "pc_diagnosis_basket";

const readBasket = () => {
    try {
      return JSON.parse(sessionStorage.getItem(basketStorageKey) || "[]").filter(Boolean);
    } catch {
      return [];
    }
  };

const writeBasket = (items) => {
    try {
      sessionStorage.setItem(basketStorageKey, JSON.stringify(items));
    } catch {
      // Ignore storage failures.
    }
  };

const normalizeLogText = (value) => String(value || "").replace(/\r\n/g, "\n").trim();

const firstMatch = (text, patterns, maxLength = 160) => {
    for (const pattern of patterns) {
      const match = text.match(pattern);
      if (match && match[1]) {
        const value = match[1].trim();
        // CSV 로그(HWiNFO 등)의 헤더·데이터 줄은 한 줄이 수천 자에 달해, 우연히
        // 패턴에 걸리면 필드 값이 표 데이터 전체가 되어버릴 수 있어 길이를 제한합니다.
        if (value.length > maxLength) continue;
        return value;
      }
    }
    return "";
  };

const collectMatches = (lines, pattern, limit = 3, maxLineLength = Infinity) => {
    const result = [];
    lines.forEach((line) => {
      // HWiNFO/CrystalDiskInfo의 CSV 내보내기는 헤더·데이터 한 줄이 수천 자에 달해,
      // 그대로 노출하면 실제 경고 문장이 아니라 표 데이터를 그대로 보여주게 됩니다.
      if (line.length > maxLineLength) return;
      if (pattern.test(line) && !result.includes(line)) {
        result.push(line);
      }
    });
    return result.slice(0, limit);
  };

const detectHardwareLogSource = (text) => {
    const lower = text.toLowerCase();
    if (/itsvc-ps-battery/.test(lower)) return { key: "battery", label: "배터리 요약(PowerShell)" };
    if (/crystaldiskinfo|smart status|health status|power on hours|interface crc error count/.test(lower)) {
      return { key: "crystaldiskinfo", label: "CrystalDiskInfo" };
    }
    if (/hwinfo|sensors|cpu package|gpu temperature|thermal throttling|vrm/.test(lower)
      || (/date[ /-]?time|날짜\s*[/-]?\s*시간|^시간\b/m.test(lower)
        && /cpu|gpu|시피유|그래픽/.test(lower)
        && /temperature|power|fan|voltage|온도|전력|팬|전압|사용량|사용률/.test(lower))) {
      return { key: "hwinfo", label: "HWiNFO" };
    }
    if (/\[system summary\]|\[시스템 요약\]|baseboard product|베이스보드 제품|secure boot state|보안 부팅 상태|bios mode|bios 모드|installed physical memory|설치된 실제 메모리|problem devices|문제 있는 장치/.test(lower)) {
      return { key: "msinfo32", label: "msinfo32" };
    }
    if (/directx diagnostic tool|dxdiag|display devices|sound devices|card name|디스플레이 장치|카드 이름/.test(lower)) {
      return { key: "dxdiag", label: "dxdiag" };
    }
    return { key: "generic", label: "일반 로그" };
  };

const FORCED_SOURCE_LABEL = { crystaldiskinfo: "CrystalDiskInfo", hwinfo: "HWiNFO", dxdiag: "dxdiag", msinfo32: "msinfo32" };

const getHardwareFileBadge = (file) => {
    if (!file) return "";
    const name = String(file.name || "").trim();
    const ext = (name.includes(".") ? name.split(".").pop() : "").toLowerCase();
    const map = {
      txt: "TXT 파일",
      log: "LOG 파일",
      csv: "CSV 파일",
      json: "JSON 파일",
      xml: "XML 파일",
      html: "HTML 파일",
      htm: "HTML 파일",
      md: "MD 파일",
    };
    return map[ext] || (ext ? `${ext.toUpperCase()} 파일` : "파일");
  };

const parseDelimitedRow = (line, delimiter) => {
    const cells = [];
    let cell = "";
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (char === '"') {
        if (quoted && line[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else {
          quoted = !quoted;
        }
      } else if (char === delimiter && !quoted) {
        cells.push(cell.trim());
        cell = "";
      } else {
        cell += char;
      }
    }
    cells.push(cell.trim());
    return cells;
  };

// 모델명으로 회전식 하드디스크(HDD)를 알아본다(Seagate ST…, WD/WDC WD…, HGST, Toshiba DT/MG/HDW…).
// SSD·NVMe 표기가 있으면 HDD가 아니다. 판단이 불확실하면 false라서 SSD 조언이 나간다.
const looksLikeHdd = (name) => {
  const text = String(name || "").trim();
  if (!text || /ssd|nvme|m\.2|mz-|mzv|sn\d{3}/i.test(text)) return false;
  return /^(?:ST\d{3,}|WDC?\s?WD\d|WD\d{2,}|HGST|HDS|HUS|TOSHIBA\s?(?:DT|MG|HDW|MQ)|HDD|SAMSUNG\s?HD)/i.test(text);
};

const parseHWiNFOCsv = (text) => {
    // 다른 프로그램의 기록·보고서이거나 읽을 측정값이 없으면, 이상 패턴 판정 자리에 이유와 다시 기록하는 방법을 보여 준다.
    const rules = typeof window !== "undefined" ? window.ITSVC_HwinfoRules : null;
    const unreadable = () => ({ metrics: [], sampleCount: 0, quality: null, hwinfoRules: rules ? { version: rules.VERSION, unsupported: rules.detectWrongFile(text) || "HWiNFO 센서 기록(CSV)의 머리글을 찾지 못했습니다. HWiNFO 센서 창 아래의 기록 시작 버튼으로 만든 CSV를 고치지 않고 올려 주세요." } : null });
    // 탭으로 나뉜 줄은 앞뒤의 빈 칸이 열이라 다듬지 않는다.
    const rawLines = text.replace(/^\uFEFF/, "").split("\n").map((line) => (line.includes("\t") ? line.replace(/\r$/, "") : line.trim())).filter((line) => line.trim());
    const headerIndex = rawLines.findIndex((line) => {
      const lower = line.toLowerCase();
      return /date[ /-]?time|timestamp|^date\b|날짜\s*[/-]?\s*시간|^시간\b/.test(lower)
        && /[,;\t]/.test(line)
        && /cpu|gpu|temperature|power|fan|voltage|clock|load|usage|온도|전력|팬|전압|클럭|사용량|사용률|부하/i.test(line);
    });
    if (headerIndex < 0) return unreadable();
    const headerLine = rawLines[headerIndex];
    const delimiter = [",", ";", "\t"].map((mark) => [mark, headerLine.split(mark).length]).sort((a, b) => b[1] - a[1])[0][0];
    const headers = parseDelimitedRow(headerLine, delimiter).map((value) => value.replace(/^\uFEFF/, ""));
    if (headers.length < 3) return unreadable();
    const dataLines = rawLines.slice(headerIndex + 1);
    const minimumCells = Math.max(3, Math.floor(headers.length * 0.55));
    let rows = dataLines.map((line) => parseDelimitedRow(line, delimiter));
    // PC가 꺼지면서 끊긴 로그는 마지막 줄이 중간에 잘린다. 가장 중요한 순간이므로 버리지 않고 빈 칸으로 채운다. 잘린 칸의 값은 믿을 수 없어 비운다.
    const lastRow = rows[rows.length - 1];
    if (lastRow && lastRow.length >= 3 && lastRow.length < headers.length && lastRow.length < (rows[rows.length - 2] || headers).length
      && /^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}$/.test(lastRow[0]) && /^\d{1,2}:\d{1,2}:\d{1,2}/.test(lastRow[1])) {
      lastRow[lastRow.length - 1] = "";
      while (lastRow.length < headers.length) lastRow.push("");
    }
    rows = rows.filter((row) => row.length >= minimumCells);
    // 유럽식 지역 설정에서는 소수점이 쉼표다("11,875"). 세미콜론으로 나뉘었거나 "45,3"처럼 천 단위일 수 없는 값이 있고,
    // 점 소수가 하나도 없을 때만 쉼표를 소수점으로 읽는다. 날짜·시각 칸은 보지 않는다.
    const decimalComma = (() => {
      let comma = false;
      for (const row of rows.slice(0, 200)) {
        for (const cell of row) {
          if (/^[-+]?\d+\.\d+$/.test(cell)) return false;
          if (delimiter === ";" ? /^[-+]?\d+,\d+$/.test(cell) : /^[-+]?\d+,(?:\d{1,2}|\d{4,})$/.test(cell)) comma = true;
        }
      }
      return comma;
    })();
    const numericValue = (value) => {
      const raw = String(value || "").replace(/\u00a0/g, " ").trim();
      if (!raw || /^(n\/a|na|--|unknown|not available|-9999(?:[.,]0+)?)$/i.test(raw)) return null;
      const normalized = decimalComma ? raw.replace(",", ".") : raw.replace(/,(?=\d{3}(?:\D|$))/g, "");
      // 값이 "숫자로 시작하고 뒤에는 짧은 단위만" 오는 경우만 숫자로 본다. 예전에는
      // 문자열 어디서든 첫 숫자를 뽑아서, HWiNFO가 로그 끝에 덧붙이는 센서 이름
      // 행("ASUS H110M-K"→110, "SAMSUNG MZVLQ512…"→512, "Intel HD Graphics 510"
      // →510)이 110V·512°C 같은 가짜 측정값이 되어 "발열 1순위" 같은 오진을 냈다.
      const match = normalized.match(/^([-+]?\d+(?:\.\d+)?(?:e[-+]?\d+)?)(?:\s*[°℃%A-Za-z/]{0,6})?$/i);
      return match ? Number(match[1]) : null;
    };
    // HWiNFO CSV 로깅은 "Date"·"Time"이 별도 열이고(합쳐진 "Date/Time" 열이
    // 아님), 날짜 형식도 "30.7.2026"(일.월.년)처럼 JS Date()가 직접 못 읽는
    // 유럽식이다. 기존 코드는 하나의 합쳐진 열만 찾고 그마저도 new Date()에
    // 그대로 넣어 항상 Invalid Date가 나왔다 — 그 결과 durationSeconds·gapCount
    // 같은 시간 기반 지표가 모든 HWiNFO 기본 로그에서 항상 0/빈 값이었다.
    const dateColIndex = headers.findIndex((header) => /^date$|^날짜$/i.test(header.trim()));
    const timeColIndex = headers.findIndex((header) => /^time$|^시간$/i.test(header.trim()));
    const itsvcUtcIndex = headers.findIndex((header) => /^ITSVC Live Monitor UTC Timestamp(?:\s*\(HWiNFO CSV compatible\))?$/i.test(header.trim()));
    const combinedColIndex = headers.findIndex((header) => /date[ /-]?time|timestamp|날짜\s*[/-]?\s*시간/i.test(header) && !/^date$|^time$/i.test(header.trim()));
    // 날짜 형식은 Windows 지역 설정에 따라 30.7.2026(일.월.년, 한국판 HWiNFO),
    // 7/30/2026(미국), 30/07/2026(영국), 2026-07-30(ISO)로 제각각이다. 앞의 두 값이
    // 모두 12 이하인 "3/4/2026" 같은 경우는 값만으로 일/월을 알 수 없어, 파일 전체를
    // 훑어 13 이상이 나오는 쪽을 일로 보고, 그래도 모르면 시간 순서가 뒤로 가지 않는
    // 해석을 고른다. 마지막 수단은 점(.)이면 일-월, 슬래시(/)면 월-일이다.
    const splitDate = (raw) => {
      const iso = raw.match(/^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$/);
      if (iso) return { y: Number(iso[1]), a: Number(iso[2]), b: Number(iso[3]), iso: true, sep: "-" };
      const m = raw.match(/^(\d{1,2})([./-])(\d{1,2})[./-](\d{4})$/);
      return m ? { y: Number(m[4]), a: Number(m[1]), b: Number(m[3]), iso: false, sep: m[2] } : null;
    };
    // HWiNFO의 시간 값은 "9:53:29.747"처럼 시·분·초가 0으로 채워지지 않거나
    // (JS의 ISO 파서는 이런 값을 Invalid Date로 처리한다), 영문 Windows에서는
    // "11:55:30 PM"처럼 12시간제로 나온다. 직접 시·분·초·밀리초로 분해한다.
    const parseClock = (raw) => {
      const m = raw.match(/^(\d{1,2}):(\d{1,2}):(\d{1,2})(?:[.,](\d+))?\s*([AaPp]\.?[Mm]\.?|오전|오후)?$/);
      if (!m) return null;
      let hour = Number(m[1]);
      const meridiem = (m[5] || "").toLowerCase();
      if (meridiem) {
        const pm = meridiem.startsWith("p") || meridiem === "오후";
        if (hour < 1 || hour > 12) return null;
        hour = (hour % 12) + (pm ? 12 : 0);
      }
      const ms = m[4] ? Math.round(Number(`0.${m[4]}`) * 1000) : 0;
      return { hour, minute: Number(m[2]), second: Number(m[3]), ms };
    };
    let dayFirst = null;
    if (dateColIndex >= 0 && timeColIndex >= 0 && dateColIndex !== timeColIndex) {
      const parts = rows.map((row) => splitDate(String(row[dateColIndex] || "").trim())).filter((v) => v && !v.iso);
      if (parts.some((v) => v.a > 12)) dayFirst = true;
      else if (parts.some((v) => v.b > 12)) dayFirst = false;
      else if (parts.length) {
        const backwardJumps = (first) => {
          let jumps = 0;
          let prev = null;
          parts.forEach((v) => {
            const key = first ? v.y * 10000 + v.b * 100 + v.a : v.y * 10000 + v.a * 100 + v.b;
            if (prev !== null && key < prev) jumps += 1;
            prev = key;
          });
          return jumps;
        };
        const dayFirstJumps = backwardJumps(true);
        const monthFirstJumps = backwardJumps(false);
        dayFirst = dayFirstJumps !== monthFirstJumps ? dayFirstJumps < monthFirstJumps : parts[0].sep === ".";
      }
    }
    const rowTimestamp = (rawDate, rawTime) => {
      const d = splitDate(rawDate);
      const t = parseClock(rawTime);
      if (!d || !t) return null;
      const month = d.iso ? d.a : dayFirst ? d.b : d.a;
      const day = d.iso ? d.b : dayFirst ? d.a : d.b;
      if (month < 1 || month > 12 || day < 1 || day > 31) return null;
      const date = new Date(d.y, month - 1, day, t.hour, t.minute, t.second, t.ms);
      return Number.isNaN(date.getTime()) ? null : date.getTime();
    };
    // HWiNFO는 로그를 정상 종료하면 끝에 헤더 행과 센서 이름·출처 행을 한 번 더
    // 덧붙인다. 날짜·시간 열이 있는 로그에서는 실제 날짜와 시각이 있는 행만 측정값
    // 행으로 인정해, 이런 꼬리 행이 표본으로 집계되지 않게 한다.
    const rowsBeforeDateFilter = rows.length;
    let footerRowList = [];
    let endsWithFooter = false;
    if (dateColIndex >= 0 && timeColIndex >= 0 && dateColIndex !== timeColIndex) {
      const allRows = rows;
      rows = allRows.filter((row) => /^\d{1,4}[./-]\d{1,2}[./-]\d{1,4}$/.test(String(row[dateColIndex] || "").trim())
        && /^\d{1,2}:\d{1,2}:\d{1,2}/.test(String(row[timeColIndex] || "").trim()));
      const kept = new Set(rows);
      footerRowList = allRows.filter((row) => !kept.has(row));
      // 이어 쓴 로그는 꼬리 행이 중간에도 있다. 마지막 기록 뒤에 꼬리가 있을 때만 직접 멈춘 기록이다.
      endsWithFooter = allRows.length > 0 && !kept.has(allRows[allRows.length - 1]);
    }
    // HWiNFO는 로그를 정상 종료하면 끝에 센서마다의 출처 행("CPU [#0]: AMD Ryzen 9 5900X",
    // "dGPU [#0]: NVIDIA GeForce …", "시스템: GIGABYTE …")을 덧붙인다. PC의 CPU·그래픽·메인보드
    // 이름은 이 행에서 읽는다. 예전에는 일반 텍스트용 정규식이 15,000자짜리 이 줄의 마지막
    // 콜론 뒤를 CPU 이름으로 집어서 "CPU: Intel Wireless-AC 9260 …(무선랜 이름)"이 나왔다.
    // 꼬리의 두 번째 줄(첫 칸이 비어 있는 줄)은 열마다 "어느 장치의 센서인지"를 적은 출처 행이다.
    // "디스크 온도 3"이 CPU가 아니라 어떤 SSD의 센서인지 이 행으로 알 수 있다.
    const sourceRow = footerRowList.find((row) => !String(row[0] || "").trim()) || null;
    const cleanSource = (cell) => String(cell || "")
      .replace(/^(?:S\.M\.A\.R\.T\.|SMART|Drive|드라이브)\s*:\s*/i, "")
      .replace(/\s*\([A-Z0-9_-]{6,}\)/g, "")
      .trim();
    const devices = {};
    const deviceCells = new Set();
    footerRowList.forEach((row) => row.forEach((cell) => { if (cell && cell.length < 200) deviceCells.add(cell); }));
    deviceCells.forEach((cell) => {
      const named = cell.match(/^(CPU|dGPU|iGPU|GPU|System|시스템|Motherboard|메인보드|Mainboard)(?:\s*\[#\d+\])?\s*:\s*([^:]+?)\s*(?::.*)?$/i);
      if (!named) return;
      const kind = named[1].toLowerCase();
      const value = named[2].trim();
      if (!value) return;
      if (kind === "cpu") devices.cpu = devices.cpu || value;
      else if (kind === "dgpu") devices.gpu = devices.gpu && !devices.gpuIsIntegrated ? devices.gpu : value;
      else if (kind === "igpu" || kind === "gpu") { if (!devices.gpu) { devices.gpu = value; devices.gpuIsIntegrated = kind === "igpu"; } }
      else devices.board = devices.board || value;
    });
    let timestamps = [];
    if (itsvcUtcIndex >= 0) {
      timestamps = rows.map((row) => {
        const value = String(row[itsvcUtcIndex] || "").trim();
        const ms = /Z$/i.test(value) ? Date.parse(value) : NaN;
        return Number.isFinite(ms) ? ms : null;
      });
    } else if (dateColIndex >= 0 && timeColIndex >= 0 && dateColIndex !== timeColIndex) {
      timestamps = rows.map((row) => {
        const rawDate = String(row[dateColIndex] || "").trim();
        const rawTime = String(row[timeColIndex] || "").trim();
        if (!rawDate || !rawTime) return null;
        return rowTimestamp(rawDate, rawTime);
      });
    } else if (combinedColIndex >= 0) {
      timestamps = rows.map((row) => {
        const value = String(row[combinedColIndex] || "").replace(/\//g, "-").trim();
        const date = new Date(value.includes("T") ? value : value.replace(/\s+/, "T"));
        return Number.isNaN(date.getTime()) ? null : date.getTime();
      });
    }
    const validTimes = timestamps.filter((value) => value !== null);
    const intervals = validTimes.slice(1).map((value, index) => (value - validTimes[index]) / 1000).filter((value) => value > 0 && value < 86400).sort((a, b) => a - b);
    const medianInterval = intervals.length ? intervals[Math.floor(intervals.length / 2)] : null;
    const gapThreshold = medianInterval ? Math.max(10, medianInterval * 3) : null;
    const gapCount = gapThreshold ? intervals.filter((value) => value > gapThreshold).length : 0;
    // 꼬리 행(헤더 반복·센서 이름 행)은 측정값이 아니므로 "읽지 못한 행"으로 세지 않는다.
    const footerRows = rowsBeforeDateFilter - rows.length;
    const quality = {
      headerCount: headers.length,
      dataRows: dataLines.length - footerRows,
      footerRows,
      acceptedRows: rows.length,
      droppedRows: Math.max(0, dataLines.length - footerRows - rows.length),
      timestampCount: validTimes.length,
      startTime: validTimes.length ? new Date(validTimes[0]).toISOString() : "",
      endTime: validTimes.length ? new Date(validTimes[validTimes.length - 1]).toISOString() : "",
      durationSeconds: validTimes.length > 1 ? Math.max(0, (validTimes[validTimes.length - 1] - validTimes[0]) / 1000) : 0,
      medianInterval,
      gapCount,
      columnChange: null,
    };
    // HWiNFO는 기록 도중 센서가 새로 잡히면(USB 장치 연결 등) 헤더는 그대로 두고 그 뒤 행에만 값을 덧붙인다.
    // 헤더보다 열이 많거나 적은 행을 조용히 받아들이면 덧붙은 값은 이름 없이 빠지므로, 언제부터 몇 열로 바뀌었는지 기록한다.
    {
      const lenCounts = {};
      rows.forEach((row) => { lenCounts[row.length] = (lenCounts[row.length] || 0) + 1; });
      const firstIdx = rows.findIndex((row) => row.length !== headers.length);
      if (firstIdx >= 0) {
        const to = rows[firstIdx].length;
        const t = timestamps[firstIdx];
        quality.columnChange = {
          from: headers.length, to, rowIndex: firstIdx,
          changedRows: rows.filter((row) => row.length !== headers.length).length,
          at: Number.isFinite(t) ? new Date(t).toISOString() : "",
          atText: dateColIndex >= 0 && timeColIndex >= 0 ? `${String(rows[firstIdx][dateColIndex] || "").trim()} ${String(rows[firstIdx][timeColIndex] || "").trim().replace(/\.\d+$/, "")}`.trim() : "",
          lengths: lenCounts,
        };
      }
    }
    const percentile = (values, ratio) => {
      if (!values.length) return null;
      const sorted = [...values].sort((a, b) => a - b);
      return sorted[Math.min(sorted.length - 1, Math.floor((sorted.length - 1) * ratio))];
    };
    const categories = [
      // 주의: "package"/"ccd"/"core"는 온도·전력·전압·클럭 헤더 어디에나 붙는 위치
      // 수식어일 뿐이라 단독으로는 신호가 되지 않는다(예: "CPU Package Power"에도
      // "package"가 들어있다). 반드시 temp/temperature 같은 실제 단위 단어가
      // 있어야 매칭하도록 한다. tctl/tdie는 AMD가 그 자체로 온도 센서명으로 쓰는
      // 표기라 예외로 둔다.
      // "코어 온도(avg)"처럼 HWiNFO 한글판은 CPU 코어 평균 온도 열에 "CPU"라는
      // 단어를 아예 쓰지 않는 경우가 많다. cpu/시피유 접두어만 요구하면 이런
      // 로그에서는 CPU 온도를 통째로 못 찾는다 — 대신 gpu/그래픽/디스크 계열
      // 헤더는 부정형 전방탐색으로 명시적으로 제외해 오탐을 막는다.
      { key: "cpuTemp", label: "CPU 온도", unit: "°C", pattern: /^(?!.*(?:gpu|그래픽|디스크|disk|drive|ssd|nvme|vrm|vddcr|vdd[_ ]?misc|vdd[_ ]?soc)).*(?:cpu|시피유|코어|core|package|다이|tctl|tdie).*(?:tctl|tdie|temp|temperature|온도)|^cpu\s*(?:package|패키지)\s*\[[^\]\w]*c\]\s*$/i, thresholds: [85, 95] },
      { key: "gpuTemp", label: "GPU 코어 온도", unit: "°C", pattern: /(?:gpu|그래픽).*(?:temp|temperature|온도)/i, thresholds: [80, 90] },
      { key: "gpuHotspot", label: "GPU 핫스팟", unit: "°C", pattern: /(?:gpu|그래픽).*(?:hot[ -]?spot|junction|핫스팟|접합)/i, thresholds: [95, 105] },
      // CPU VRM(전원부) 온도: 보드 전원부가 과열되면 CPU/GPU 코어 온도는
      // 정상인데도 순간 재부팅·다운클럭이 발생할 수 있어 별도로 추적한다.
      { key: "vrmTemp", label: "CPU VRM 온도", unit: "°C", pattern: /(?:vrm|vddcr|vdd[_ ]?misc|vdd[_ ]?soc).*(?:°c|℃|temp|온도)/i, thresholds: [80, 95] },
      // 디스크(SSD/NVMe) 온도: 기존 코드는 CrystalDiskInfo 텍스트에서만 단일값을
      // 읽었고, HWiNFO CSV의 시계열 디스크 온도 열은 전혀 집계하지 않았다.
      { key: "diskTemp", label: "디스크 온도", unit: "°C", pattern: /(?:디스크|disk|drive|ssd|nvme|hdd).*(?:온도|temp|temperature)/i, thresholds: [70, 85] },
      // 메인보드/칩셋 온도: 지금까지 카테고리가 아예 없어 로그에 있어도 통째로
      // 버려지고 있었다.
      { key: "mbTemp", label: "메인보드 온도", unit: "°C", pattern: /^(?:메인보드|motherboard|mainboard|시스템)\s*(?:\[°c\]|온도)?$|^(?:메인보드|motherboard|mainboard).*(?:온도|temp)/i, thresholds: [60, 75] },
      // "칩셋 1 (xHCI) [°C]"처럼 단어 "온도/temp" 없이 단위 기호만 붙는 경우가
      // 많아 °C/℃ 기호 자체도 매칭 조건에 포함한다.
      { key: "chipsetTemp", label: "칩셋 온도", unit: "°C", pattern: /(?:칩셋|chipset|pch|xhci).*(?:온도|temp|°c|℃)/i, thresholds: [70, 85] },
      // "팬" 단어만 요구하면 "GPU 팬1 [%]"(듀티 사이클, RPM이 아님) 같은 열도
      // 걸려서 RPM 카드에 % 값이 섞여 나온다. 실제 회전수 단위(rpm/회전)가
      // 있는 열만 이 카테고리로 잡는다.
      { key: "fan", label: "팬 회전수", unit: "RPM", pattern: /(?:cpu|gpu|system|chassis|case|시스템|케이스).*(?:rpm|회전)/i },
      { key: "cpuPower", label: "CPU 패키지 전력", unit: "W", pattern: /(?:cpu|시피유).*(?:power|전력)/i },
      { key: "gpuPower", label: "GPU 전체 전력", unit: "W", pattern: /^(?:(?:총\s*|total\s+)?(?:gpu|그래픽)\s*(?:(?:total|board|package|전체|총)\s*)?(?:power(?:\s+(?:draw|consumption))?|전력(?:\s*소비)?)|total\s+board\s+power)\s*(?:\[W\])?$/i },
      { key: "cpuVoltage", label: "CPU 전압", unit: "V", pattern: /(?:cpu|시피유).*(?:core voltage|voltage|vid|전압)/i },
      { key: "gpuVoltage", label: "GPU 전압", unit: "V", pattern: /(?:gpu|그래픽).*(?:core voltage|voltage|전압)/i },
      // PSU/12V 레일 전압: 게임 중 GPU 부하 스파이크로 12V 레일이 ATX 규격
      // (±5%, 위험 시 -10%) 밖으로 순간 처지는 현상은 순간 재부팅의 대표적
      // 원인인데, 로그에 값이 있어도 지금까지 전혀 추적하지 않고 있었다.
      // 다른 카테고리와 달리 "낮을수록 위험"이라 direction:"low"로 표시하고,
      // thresholds는 [주의 상한, 위험 상한] 대신 [주의 하한, 위험 하한]으로
      // 해석한다(값이 이 이하로 내려가면 경고).
      { key: "psuMain12v", label: "메인보드 +12V 레일", unit: "V", pattern: /^\+?12v$|^\+12v\s*\[v\]$/i, direction: "low", thresholds: [11.4, 10.8] },
      { key: "psuMain5v", label: "메인보드 +5V 레일", unit: "V", pattern: /^\+?5v$|^\+5v\s*\[v\]$/i, direction: "low", thresholds: [4.75, 4.5] },
      { key: "gpu12vInput", label: "GPU 12V 입력 전압", unit: "V", pattern: /(?:pcie\s*\+?12v|gpu.*12v).*(?:입력\s*전압|input\s*voltage)/i, direction: "low", thresholds: [11.4, 10.8] },
      { key: "gpu8pinInput", label: "GPU 8핀 입력 전압", unit: "V", pattern: /8-?pin.*(?:입력\s*전압|input\s*voltage)/i, direction: "low", thresholds: [11.4, 10.8] },
      // 한글판 HWiNFO는 GPU 부하를 "GPU 활용률 [%]"(Utilization)로 내보낸다. 예전 패턴은 이 이름을 몰라,
      // 같은 이름 규칙에 걸리는 "GPU 메모리 사용량 [MB]"(VRAM)을 사용률로 읽어 "GPU 사용량 294%" 같은 값과
      // "GPU 90% 이상 구간에서 클럭 저하"라는 거짓 결론을 냈다(실제 샘플 로그 3개로 확인).
      { key: "cpuUsage", label: "CPU 사용량", unit: "%", pattern: /(?:cpu|시피유).*(?:total|package)?.*(?:usage|utilization|load|사용량|사용률|부하)/i },
      { key: "gpuUsage", label: "GPU 사용량", unit: "%", pattern: /(?:gpu|그래픽).*(?:core|memory)?.*(?:usage|utilization|load|사용량|사용률|부하|활용률|활용도)/i },
      // "가상 메모리 사용량"(커밋된 주소 공간 대비 비율)과 "물리적 메모리
      // 사용량"(실제 RAM 사용률)은 서로 다른 지표다. 하나의 패턴으로 묶으면
      // 점수·샘플 수가 비슷할 때 어느 쪽이 뽑힐지 알 수 없어, RAM 부족을
      // 직접 보여주는 물리 메모리 수치를 놓칠 수 있다.
      { key: "physicalMemoryLoad", label: "물리 메모리 사용량", unit: "%", pattern: /(?:physical\s*memory|물리적\s*메모리).*(?:load|usage|utilization|사용량|사용률|부하)/i, thresholds: [85, 95] },
      { key: "virtualMemoryLoad", label: "가상 메모리 사용량", unit: "%", pattern: /(?:virtual\s*memory|가상\s*메모리).*(?:load|usage|utilization|사용량|사용률|부하)/i, thresholds: [90, 98] },
      { key: "cpuClock", label: "CPU 유효 클럭", unit: "MHz", pattern: /(?:cpu|시피유).*(?:effective|core|clock|클럭).*(?:clock|mhz|클럭)/i },
      { key: "gpuClock", label: "GPU 코어 클럭", unit: "MHz", pattern: /^(?:gpu|그래픽)\s*(?:(?:core|graphics|코어)\s*)?(?:clock|클럭)\s*(?:\((?:effective|measured|측정값)\))?\s*(?:\[MHz\])?$/i },
      { key: "diskInternalTemp", label: "디스크 내부 채널 온도", unit: "°C", pattern: /(?:디스크|disk|drive|ssd|nvme).*(?:온도|temp(?:erature)?)\s*(?:센서\s*|sensor\s*)?#?\d+\b/i, perChannel: true },
      { key: "diskLife", label: "디스크 남은 수명", unit: "%", pattern: /디스크\s*남은\s*수명|(?:drive|disk).*(?:remaining life|life remaining)/i, perChannel: true },
      { key: "diskSpare", label: "디스크 가용 스페어", unit: "%", pattern: /사용\s*가능한\s*스페어|available\s*spare(?!\s*threshold)/i, perChannel: true },
      { key: "ryzenLimit", label: "CPU 전력·전류 한도 사용률", unit: "%", pattern: /\b(?:PPT|TDC|EDC)\b.*(?:limit|제한|한도).*\[%\]/i, perChannel: true },
      { key: "ryzenC6", label: "CPU C6 점유율", unit: "%", pattern: /\b(?:package|core)\b.*\bC6\b.*(?:residency|점유율)/i, perChannel: true },
      { key: "vrmCurrent", label: "VRM 전류", unit: "A", pattern: /current\s*\((?:iout|iin)\)|(?:vrm|vr)\s.*(?:current|전류)/i, perChannel: true },
      { key: "vrmPower", label: "VRM 전력", unit: "W", pattern: /(?:power|전력).*\((?:pout|pin|입력|출력)\)/i, perChannel: true },
      { key: "vrmEfficiency", label: "VRM 효율", unit: "%", pattern: /\bvrm\b.*(?:efficiency|효율)/i, perChannel: true },
      { key: "frameRate", label: "PresentMon FPS", unit: "FPS", pattern: /(?:framerate|프레임\s*속도).*(?:presented|displayed)/i, perChannel: true },
      { key: "frameTime", label: "PresentMon 프레임 시간", unit: "ms", pattern: /(?:frame\s*time|프레임\s*시간).*(?:presented|displayed)/i, perChannel: true },
    ];
    // rows와 timestamps는 같은 인덱스로 정렬되어 있어, 특정 값이 찍힌 시점을
    // 그대로 시각으로 되짚어볼 수 있다(최고 온도가 정확히 몇 시 몇 분에
    // 찍혔는지 등). 피크 하나만 보는 min/max/average보다 훨씬 구체적인 근거가 된다.
    const formatPeakTime = (rowIndex) => {
      const ms = timestamps[rowIndex];
      if (!ms) return null;
      return new Date(ms).toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    };
    const metrics = [];
    // 12V 레일의 7V대 값이나 110°C를 넘는 메인보드 온도처럼 불가능한 값이 이어지는 열은 센서 오류라 판정에서 뺀다.
    const ruleEngine = typeof window !== "undefined" ? window.ITSVC_HwinfoRules : null;
    const isBrokenRail = (header, index) => Boolean(ruleEngine) && ruleEngine.isBrokenRail(header, () => rows.map((row) => numericValue(row[index])));
    // CPU 최대 작동 온도는 모델마다 다르다(2세대 스레드리퍼 68°C ~ 일부 노트북 110°C). 꼬리 행에서 모델명을 읽었고
    // 제조사 공식값이 cpu-temps.js에 있으면 고정 기준(85/95°C) 대신 그 값으로 판정한다.
    // 한계에 닿는 것 자체는 부스트 동작일 수 있어 "한계 근처(5°C 이내)"는 주의, 한계를 3°C 이상 넘을 때만 위험으로 둔다.
    const cpuLimit = typeof window !== "undefined" && window.ITSVC_CpuTemps ? window.ITSVC_CpuTemps.lookup(devices.cpu) : null;
    for (const baseCategory of categories) {
      let category = baseCategory;
      const candidates = headers.map((header, index) => ({ header, index }))
        .filter(({ header }) => category.pattern.test(header)
          && !/\[\s*(?:yes\s*\/\s*no|예\s*\/\s*아니[오요])\s*\]/i.test(header)
          && !(category.key === "gpuTemp" && /hot[ -]?spot|junction|핫\s*스팟|접합|메모리|memory|vrm|limit|한계|제한/i.test(header))
          && !(category.key === "diskTemp" && /(?:온도|temp(?:erature)?)\s*(?:센서\s*|sensor\s*)?#?\d+\b|airflow|기류|최고|maximum/i.test(header))
          && !(category.key === "gpuVoltage" && /\b(?:8-?pin|12v|pcie|input)\b|입력|라인/i.test(header))
          && (!category.perChannel || /\[([^\]]+)\]\s*$/.exec(header)?.[1].toLowerCase() === category.unit.toLowerCase())
          // 단위가 %인 항목(사용률)에는 [MB]·[MHz]·[ms] 같은 다른 단위의 열을 넣지 않는다. 열 이름 끝의 [단위]가 %가 아니면 제외.
          && !(category.unit === "%" && /\[[^\]%]*\]\s*$/.test(header.trim()))
          // GPU 사용률에 VRAM(메모리) 사용량이 섞이지 않게 한다. HWiNFO 영문판의 "GPU Memory Usage [%]"도 해당.
          && !(category.key === "gpuUsage" && /메모리|memory|vram|dedicated|shared|전용|공유/i.test(header))
          && !/maximum|minimum|average|최대|최소|평균/i.test(header))
        .filter(({ header, index }) => !isBrokenRail(header, index));
      if (category.key === "cpuTemp" && cpuLimit) category = { ...category, thresholds: [cpuLimit.t - 5, cpuLimit.t + 3], limit: cpuLimit.t, limitModel: cpuLimit.name };
      const summaries = candidates.map(({ header, index }) => {
        const points = rows.map((row, rowIndex) => ({ value: numericValue(row[index]), rowIndex }))
          .filter((point) => point.value !== null && Math.abs(point.value) < 100000);
        if (!points.length) return null;
        const values = points.map((point) => point.value);
        const min = Math.min(...values);
        const max = Math.max(...values);
        const average = values.reduce((sum, value) => sum + value, 0) / values.length;
        const peakPoint = points.reduce((best, point) => (point.value > best.value ? point : best), points[0]);
        const thresholds = category.thresholds;
        // PSU 12V/5V 레일처럼 "낮을수록 위험"인 지표는 온도·사용량과 반대
        // 방향으로 판정해야 한다. direction이 없으면 기존과 동일하게 값이
        // thresholds 이상일 때, "low"면 이하일 때 위험으로 본다.
        const isLow = category.direction === "low";
        const highSamples = thresholds ? values.filter((value) => (isLow ? value <= thresholds[0] : value >= thresholds[0])).length : 0;
        const criticalSamples = thresholds ? values.filter((value) => (isLow ? value <= thresholds[1] : value >= thresholds[1])).length : 0;
        // "디스크 기류 온도(Airflow Temperature)"는 SMART 보조 속성이라 드라이브 본체
        // 온도("디스크 온도")보다 값이 높게 나오는 일이 흔하다. 같은 조건이면 본체 온도를 대표로 삼는다.
        // 인텔 로그의 "CPU Package [°C]"는 열 이름에 온도라는 말이 없고 단위로만 구분된다. 코어 평균 온도보다 이 열을 대표로 쓴다.
        const score = (category.key === "cpuTemp" && /^cpu\s*(?:package|패키지)/i.test(header.trim()) ? 1 : 0) + (/(package|tdie|tctl|core|effective|total|junction|hotspot)/i.test(header) ? 2 : 0)
          + (/(average|maximum|minimum)/i.test(header) ? -3 : 0)
          + (/airflow|기류/i.test(header) ? -1 : 0)
          // GPU 사용률은 엔진별 열(비디오 디코드·컴퓨팅·D3D)보다 GPU 전체 활용률 열을 대표로 삼는다.
          + (category.key === "gpuUsage" && /^(?:gpu|그래픽)\s*(?:core\s*|코어\s*)?(?:활용률|활용도|utilization|load|usage|사용량|사용률|부하)\s*(?:\[\s*%\s*\])?$/i.test(header.trim()) ? 3 : 0)
          + (category.key === "gpuUsage" && /decode|encode|video|computing|compute|copy|d3d|vcn|디코드|인코드/i.test(header) ? -1 : 0);
        // 로그가 "정상 수치인 채로 갑자기 끊겼는지"를 판단하려면 마지막 구간의
        // 값이 필요하다. 최대/평균만 보면 종료 직전 상태를 알 수 없다.
        const tail = points.slice(-Math.min(5, points.length));
        const lastAverage = tail.reduce((sum, point) => sum + point.value, 0) / tail.length;
        return {
          header, index, min, max, average, p95: percentile(values, 0.95), samples: values.length,
          sourceName: sourceRow ? cleanSource(sourceRow[index]) : "",
          highSamples, criticalSamples,
          highRatio: thresholds ? highSamples / values.length : 0,
          score,
          sustainedSeconds: thresholds && medianInterval ? highSamples * medianInterval : 0,
          zeroSamples: category.key === "fan" ? values.filter((value) => value <= 0).length : 0,
          peakTime: formatPeakTime(peakPoint.rowIndex),
          lastAverage,
          lastNormal: thresholds ? (isLow ? lastAverage > thresholds[0] : lastAverage < thresholds[0]) : true,
        };
      }).filter(Boolean);
      if (!summaries.length) continue;
      if (category !== baseCategory) {
        // 아래에서 쓰는 대표 열이 Tctl 전용이면(초기 라이젠은 Tctl이 실제 온도보다 높게 표시됨) 공식 한계와 비교하지 않는다.
        const top = summaries.slice().sort((a, b) => b.score - a.score || b.samples - a.samples || b.max - a.max)[0];
        if (/tctl/i.test(top.header) && !/tdie/i.test(top.header)) category = baseCategory;
      }
      const thresholds = category.thresholds;
      const isLow = category.direction === "low";
      const buildMetric = (best) => {
        const worstValue = isLow ? best.min : best.max;
        const status = thresholds
          ? ((isLow ? worstValue <= thresholds[1] : worstValue >= thresholds[1]) || (!category.limit && best.highRatio >= 0.2 && best.sustainedSeconds >= 30)
            ? "high"
            : (isLow ? worstValue <= thresholds[0] : worstValue >= thresholds[0]) ? "medium" : "normal")
          : "info";
        return { ...category, ...best, status };
      };
      if (category.key === "fan" || category.perChannel) {
        // CPU 팬, GPU 팬1/2, 케이스 팬은 서로 다른 부품이다. 점수가 가장 높은
        // 팬 하나만 대표로 보여주면, 다른 팬 하나가 죽어도(0 RPM) 화면에는
        // 안 나타난다 — 팬은 예외적으로 감지된 모든 열을 각각 카드로 낸다.
        const headersSeen = new Map();
        summaries.forEach((item) => {
          const name = `${item.sourceName || ""}\u0000${item.header}`;
          headersSeen.set(name, (headersSeen.get(name) || 0) + 1);
        });
        summaries.forEach((summary) => {
          const name = `${summary.sourceName || ""}\u0000${summary.header}`;
          const label = headersSeen.get(name) > 1 ? `${summary.header} (파일 열 ${summary.index + 1})` : summary.header;
          metrics.push(buildMetric({ ...summary, label }));
        });
      } else {
        // 드라이브·센서가 여러 개라 열 이름이 같거나 점수가 같을 때는 첫 열이 아니라
        // 가장 걱정스러운 값(높을수록 위험하면 최대값이 큰 쪽, 낮을수록 위험하면 최소값이
        // 작은 쪽)을 가진 열을 대표로 삼는다. 안 그러면 HDD 34°C만 보여주고 같은 PC의
        // NVMe 55°C는 가려진다.
        const worse = (x, y) => (category.direction === "low" ? x.min - y.min : y.max - x.max);
        const best = summaries.sort((a, b) => b.score - a.score || b.samples - a.samples || worse(a, b))[0];
        const metric = buildMetric(best);
        if (category.key === "diskTemp" && best.sourceName) {
          metric.siblings = summaries.filter((item) => item !== best && item.sourceName === best.sourceName)
            .map((item) => ({ header: item.header, max: item.max, average: item.average }));
        }
        const hddStatus = (item) => (item.max >= 60 ? "high" : item.max >= 55 ? "medium" : "normal");
        // HDD는 SSD보다 낮은 온도(55℃ 이상)부터 수명·오류율에 영향을 준다. 대표 열이 HDD면 HDD 기준으로 다시 판정하고,
        // 대표가 SSD라 HDD가 가려졌다면 HDD 온도를 별도 항목으로 추가한다.
        if (category.key === "diskTemp") {
          if (looksLikeHdd(best.sourceName)) {
            metric.status = hddStatus(best);
          } else {
            const hdd = summaries.filter((item) => item !== best && looksLikeHdd(item.sourceName) && !/기류|airflow/i.test(item.header))
              .sort((a, b) => b.max - a.max)[0];
            if (hdd && hddStatus(hdd) !== "normal") metrics.push({ ...category, ...hdd, key: "hddTemp", label: "HDD 온도", status: hddStatus(hdd), thresholds: [55, 60] });
          }
        }
        metrics.push(metric);
      }
    }

    // 명시적 쓰로틀링/전력 제한 열(HWiNFO의 "CPU Throttling", "PROCHOT", "Power Limit
    // Exceeded" 등)을 직접 찾는다. 기존 코드는 온도만 보고 쓰로틀링을 "추정"했을 뿐,
    // HWiNFO가 실제로 기록하는 쓰로틀링 신호 자체는 전혀 읽지 않고 있었다.
    // 한글판 HWiNFO는 "성능 제한 - 전력 소비/신뢰성 전압/최대 작동 전압"처럼
    // GPU Perf Cap Reason을 한글 열로 내보내는데 기존 패턴은 영문 키워드뿐이라
    // 이 열들을 전혀 못 읽었다. "(avg)" 요약 열은 개별 사유 열과 값이 겹치므로
    // 중복 집계를 막기 위해 별도로 제외한다.
    // "열 조절 (HTC)"는 한글판 HWiNFO의 "Thermal Throttling (HTC)" 열 이름이다(자체 점검 케이스 hwinfo/ko-cp949로 발견).
    const throttlePattern = /throttl|prochot|power\s*limit\s*exceed|thermal\s*violation|vr\s*tdc|vrm.{0,15}(hot|throttl)|성능\s*제한|열\s*조절|perf(?:ormance)?\s*cap/i;
    const throttleColumns = headers.map((header, index) => ({ header, index }))
      .filter(({ header }) => throttlePattern.test(header) && !/\(avg\)/i.test(header));
    const throttleFlagActive = (raw) => {
      const value = String(raw || "").trim();
      if (!value) return false;
      if (/^(yes|true|on|active|enabled|예)$/i.test(value)) return true;
      if (/^(no|false|off|inactive|disabled|-|n\/a|아니요|아니오)$/i.test(value)) return false;
      const num = numericValue(value);
      return num !== null && num > 0;
    };
    // "신뢰성 전압(Reliability Voltage)"·"최대 작동 전압" 한계는 NVIDIA/AMD
    // 부스트 알고리즘이 정상 작동 중에도 거의 항상 걸어 두는 상한이라, 이것만
    // 100% 활성으로 나온다고 고장을 의미하지 않는다. 반면 "전력 소비"·"온도"
    // 제한 사유는 실제 발열/전력 여유 부족을 뜻하므로 심각도를 다르게 매긴다.
    const classifyThrottleKind = (header) => {
      if (/신뢰성\s*전압|reliability\s*voltage|최대\s*작동\s*전압|max(?:imum)?\s*operating\s*voltage/i.test(header)) return "benign-voltage-cap";
      if (/전력\s*소비|power\s*(?:limit|consumption)/i.test(header)) return "power";
      if (/온도|열\s*조절|thermal|temp/i.test(header)) return "thermal";
      if (/sli|gpuboost\s*sync/i.test(header)) return "sync";
      return "other";
    };
    // 플래그가 서로 떨어진 한두 줄에서만 켜진 것은 센서가 상태가 바뀌는 순간에 잠깐 찍는 값(순간 튐)이다.
    // 실제 로그(5900X·RTX 3060, 19,079줄)에서 "성능 제한 - 전력 소비"가 GPU 22W(TDP 14%)·45°C 대기 중에
    // 떨어진 1줄씩 3번 켜졌는데, 1번만 켜져도 "높음"을 내던 탓에 정상 PC에 전력 제한 쓰로틀링 경고가 떴다.
    // 그래서 연속으로 THROTTLE_MIN_RUN줄 이상 켜진 적이 없으면 transient로 표시하고 경고·사건 판정에서 뺀다.
    // 로그 마지막 줄까지 이어진 구간은 기록이 끊겨 짧게 보일 수 있으므로(크래시 직전) 짧아도 지속으로 본다.
    const THROTTLE_MIN_RUN = 3;
    const throttleEvents = throttleColumns.map(({ header, index }) => {
      const activePoints = rows.map((row, rowIndex) => ({ active: throttleFlagActive(row[index]), rowIndex })).filter((point) => point.active);
      const kind = classifyThrottleKind(header);
      if (!activePoints.length) return { header, index, kind, activeCount: 0, ratio: 0, firstTime: null };
      let longestRun = 0;
      let run = 0;
      activePoints.forEach((point, i) => {
        run = i && point.rowIndex === activePoints[i - 1].rowIndex + 1 ? run + 1 : 1;
        longestRun = Math.max(longestRun, run);
      });
      const reachesLogEnd = activePoints[activePoints.length - 1].rowIndex === rows.length - 1;
      return {
        header,
        index,
        kind,
        activeCount: activePoints.length,
        ratio: rows.length ? activePoints.length / rows.length : 0,
        firstTime: formatPeakTime(activePoints[0].rowIndex),
        sustainedSeconds: medianInterval ? activePoints.length * medianInterval : 0,
        longestRun,
        transient: longestRun < THROTTLE_MIN_RUN && !reachesLogEnd,
      };
    }).filter((event) => event.activeCount > 0);
    const sustainedThrottleColumns = throttleColumns.filter(({ index }) => throttleEvents.some((event) => event.index === index && !event.transient));

    // PMIC(메모리 전원부) 과전압/저전압 플래그. 거의 항상 "아니요"로 찍히지만
    // 켜진 적이 있다면 RAM 전원부·메인보드 VRM 고장의 강한 물증이라 별도로 뽑는다.
    const pmicPattern = /pmic.*(over|under)\s*voltage/i;
    const pmicColumns = headers.map((header, index) => ({ header, index })).filter(({ header }) => pmicPattern.test(header));
    const pmicEvents = pmicColumns.map(({ header, index }) => {
      const activePoints = rows.map((row, rowIndex) => ({ active: throttleFlagActive(row[index]), rowIndex })).filter((point) => point.active);
      if (!activePoints.length) return { header, activeCount: 0, firstTime: null };
      return { header, activeCount: activePoints.length, firstTime: formatPeakTime(activePoints[0].rowIndex) };
    }).filter((event) => event.activeCount > 0);

    // 명시적 플래그가 없는 로그가 대부분이므로, 사용률이 90% 이상인 구간에서
    // 실효 클럭이 관측 최대 클럭 대비 크게 떨어지는지 대조해 쓰로틀링을 간접
    // 추론한다. 두 지표를 각자 min/max로만 보면 못 잡아내는, 같은 시각(같은 행)의
    // 사용률과 클럭을 함께 봐야만 나오는 결론이다. CPU/GPU 둘 다 같은 방식으로 본다.
    const inferThrottle = (usageKey, clockKey, label) => {
      const usageMetric = metrics.find((metric) => metric.key === usageKey);
      const clockMetric = metrics.find((metric) => metric.key === clockKey);
      if (!usageMetric || !clockMetric) return null;
      const pairedHighLoad = rows.map((row) => ({
        usage: numericValue(row[usageMetric.index]),
        clock: numericValue(row[clockMetric.index]),
      })).filter((point) => point.usage !== null && point.clock !== null && point.usage >= 90 && point.clock > 0);
      if (pairedHighLoad.length < 5) return null;
      const avgHighLoadClock = pairedHighLoad.reduce((sum, point) => sum + point.clock, 0) / pairedHighLoad.length;
      const ratio = clockMetric.max ? avgHighLoadClock / clockMetric.max : null;
      if (ratio === null || ratio >= 0.75) return null;
      return { label, avgHighLoadClock, maxClock: clockMetric.max, ratio, sampleCount: pairedHighLoad.length };
    };
    // 공식 한계 근처 온도가 "무거운 작업 중"인지 "가벼운 사용 중"인지 같은 행의 CPU 사용률로 나눈다.
    const cpuTempMetric = metrics.find((metric) => metric.key === "cpuTemp" && metric.limit);
    const cpuUsageMetric = metrics.find((metric) => metric.key === "cpuUsage");
    if (cpuTempMetric && cpuUsageMetric) {
      // 가벼운 사용 구간(사용률 30% 이하)의 절반 이상이 한계까지 10°C도 안 남았다면 부스트로 설명하기 어렵다. 잠깐 튄 값은 세지 않는다.
      const light = rows.map((row) => ({ temp: numericValue(row[cpuTempMetric.index]), usage: numericValue(row[cpuUsageMetric.index]) }))
        .filter((point) => point.temp !== null && point.usage !== null && point.usage <= 30);
      const lightHot = light.filter((point) => point.temp >= cpuTempMetric.limit - 10).length;
      cpuTempMetric.lowLoadHot = lightHot >= 5 && lightHot / light.length >= 0.5;
      if (cpuTempMetric.lowLoadHot && cpuTempMetric.status === "normal") cpuTempMetric.status = "medium";
    }
    const throttleInferences = [
      inferThrottle("cpuUsage", "cpuClock", "CPU"),
      inferThrottle("gpuUsage", "gpuClock", "GPU"),
    ].filter(Boolean);

    // GPU 온도 열이 "핫스팟" 하나뿐인 로그(예: Pascal 세대)에서는 같은 열이 "코어 온도"와
    // "핫스팟" 두 카드로 중복되어 센서가 둘인 것처럼 보였다. 같은 열이면 하나만 남긴다.
    const gpuCore = metrics.find((metric) => metric.key === "gpuTemp");
    const gpuHot = metrics.find((metric) => metric.key === "gpuHotspot");
    if (gpuCore && gpuHot && gpuCore.index === gpuHot.index) metrics.splice(metrics.indexOf(gpuHot), 1);
    // WHEA(하드웨어 오류) 개수는 "출처가 Windows Hardware Errors (WHEA)"인 숫자 열에서 읽는다.
    // 예전에는 꼬리 행의 이 이름만 보고 "WHEA 관련 문구가 있습니다"라고 경고했다.
    const hardwareSignals = headers.flatMap((header, index) => {
      const source = String(sourceRow?.[index] || "");
      const kind = /^(?:디스크\s*(?:오류|경고)|(?:drive|disk)\s*(?:failure|warning))\b|^디스크\s*(?:오류|경고)\s*\[/i.test(header) ? "smart"
        : /PCI(?:e|\s*Express).*error\s*counter|PCIe.*오류\s*카운터/i.test(header) ? "pcie"
        : /whea|hardware errors/i.test(source) || /\bwhea\b.*(?:errors?|count)|\bwhea\b.*오류/i.test(header) ? "whea" : null;
      if (!kind) return [];
      const observations = [];
      let last = null, max = 0, total = 0, count = 0;
      rows.forEach((row, rowIndex) => {
        const raw = String(row[index] || "").trim();
        const value = kind === "smart"
          ? /^(yes|true|on|예|1)$/i.test(raw) ? 1 : /^(no|false|off|아니요|아니오|0)$/i.test(raw) ? 0 : null
          : numericValue(raw);
        if (value === null || !Number.isSafeInteger(value) || value < 0) { last = null; return; }
        count++;
        max = Math.max(max, value);
        const change = kind === "smart" ? (value === 1 && last !== 1 ? 1 : 0)
          : last !== null && value >= last ? value - last : 0;
        if (change > 0) {
          total += change;
          if (Number.isFinite(timestamps[rowIndex])) observations.push({ t: timestamps[rowIndex], change, value });
        }
        last = value;
      });
      return count ? [{ header, source: cleanSource(source), kind, max, total, observations }] : [];
    });
    const wheaSignals = hardwareSignals.filter((signal) => signal.kind === "whea");
    const wheaColumns = wheaSignals.length;
    const wheaMax = Math.max(0, ...wheaSignals.map((signal) => signal.max));
    // ── 시간축 종합 리포트용 압축 시계열 ─────────────────────────────────────────
    // 온도·전력·전압 열을 구간(버킷)별 최댓값(전압은 최솟값)으로 줄여 둔다. 행 전체를 보관하면 수 MB가 되지만
    // 버킷으로 줄이면 수 KB라 카트(sessionStorage)에도 담을 수 있다. 크래시 직전 몇 분의 상태를 이벤트·덤프 시각과
    // 대조하는 데 쓴다.
    const timeline = (() => {
      const valid = [];
      timestamps.forEach((t, i) => { if (t) valid.push({ t, i }); });
      if (valid.length < 2) return null;
      const times = valid.map((point) => point.t);
      const startMs = Math.min(...times);
      const endMs = Math.max(...times);
      const spanMs = endMs - startMs;
      if (spanMs <= 0) return null;
      const bucketMs = Math.max(10000, Math.ceil(spanMs / 400 / 1000) * 1000);
      const count = Math.floor(spanMs / bucketMs) + 1;
      const wanted = ["cpuTemp", "gpuTemp", "gpuHotspot", "vrmTemp", "diskTemp", "hddTemp", "chipsetTemp", "cpuPower", "gpuPower", "psuMain12v", "psuMain5v", "gpu12vInput", "gpu8pinInput", "cpuUsage", "gpuUsage", "gpuClock"];
      const timelineMetrics = new Map(metrics.filter((metric) => wanted.includes(metric.key) || metric.key === "fan" || metric.perChannel)
        .map((metric) => [metric.key === "fan" || metric.perChannel ? `${metric.key}:${metric.index}` : metric.key, metric]));
      const series = {};
      timelineMetrics.forEach((metric, key) => {
        const low = metric.direction === "low";
        const values = new Array(count).fill(null);
        valid.forEach(({ t, i }) => {
          const value = numericValue(rows[i][metric.index]);
          if (value === null || Math.abs(value) >= 100000) return;
          const bucket = Math.floor((t - startMs) / bucketMs);
          values[bucket] = values[bucket] === null ? value : (low ? Math.min(values[bucket], value) : Math.max(values[bucket], value));
        });
        const scale = metric.unit === "V" ? 1000 : 10;
        series[key] = { label: metric.label, unit: metric.unit, low, thresholds: metric.thresholds || null, header: metric.header, source: metric.sourceName || "", values: values.map((v) => (v === null ? null : Math.round(v * scale) / scale)) };
      });
      // 로그가 크래시로 끊긴 경우 "끊기기 직전 2분"이 가장 중요하다. 버킷 경계 때문에 구간이 밀리지 않도록 마지막
      // 1시간(최대 4,000행)은 원본 행 값을 그대로 보관한다(이 값은 메모리에만 있고 카트·저장소에는 들어가지 않는다).
      const tailRows = valid.filter((point) => point.t >= endMs - 60 * 60000).slice(-4000);
      const tail = { rel: tailRows.map((point) => point.t - endMs), series: {}, throttle: [], pmic: [] };
      Object.keys(series).forEach((key) => {
        const metric = timelineMetrics.get(key);
        const scale = metric.unit === "V" ? 1000 : 10;
        tail.series[key] = tailRows.map(({ i }) => {
          const value = numericValue(rows[i][metric.index]);
          return value === null || Math.abs(value) >= 100000 ? null : Math.round(value * scale) / scale;
        });
      });
      const tailFlags = (columns, filterKind) => tailRows.map(({ i }) => (columns.some(({ header, index }) => (!filterKind || filterKind.includes(classifyThrottleKind(header))) && throttleFlagActive(rows[i][index])) ? 1 : 0));
      tail.throttle = tailFlags(sustainedThrottleColumns, ["power", "thermal"]);
      tail.pmic = tailFlags(pmicColumns, null);
      // 전력·온도 제한(쓰로틀링)과 메모리 전원부(PMIC) 이상 플래그가 켜진 구간
      const flagBuckets = (columns, filterKind) => {
        const flags = new Array(count).fill(0);
        columns.forEach(({ header, index }) => {
          if (filterKind && !filterKind.includes(classifyThrottleKind(header))) return;
          valid.forEach(({ t, i }) => { if (throttleFlagActive(rows[i][index])) flags[Math.floor((t - startMs) / bucketMs)] = 1; });
        });
        return flags;
      };
      return { startMs, endMs, bucketMs, count, series, tail, absoluteTime: itsvcUtcIndex >= 0, throttle: flagBuckets(sustainedThrottleColumns, ["power", "thermal"]), pmic: flagBuckets(pmicColumns, null) };
    })();

    const hwinfoRules = ruleEngine ? ruleEngine.analyze({ headers, rows, timestamps, sourceRow, devices, cpuLimit, number: numericValue, cleanStop: endsWithFooter, wrongFile: ruleEngine.detectWrongFile(text) }) : null;

    return { hwinfoRules, metrics, sampleCount: rows.length, quality, throttleEvents, throttleInferences, pmicEvents, devices, wheaMax, wheaColumns, hardwareSignals, timeline };
  };

// dxdiag·msinfo32 내보내기는 "라벨: 값"(dxdiag) 또는 "라벨<탭>값"(msinfo32) 형식이고,
// 한국어 Windows에서는 라벨도 한글이다. 예전에는 영어 "라벨:" 정규식만 있어서 한글판
// 보고서는 거의 못 읽었고, msinfo32(탭 구분)는 BIOS 모드·메모리 같은 핵심 항목이
// 통째로 빠졌으며, "Name"이 들어간 줄을 그래픽카드로 잘못 집어 컴퓨터 이름이 그래픽
// 항목에 나오기도 했다. 라벨을 영·한 공통으로 정규화해서 읽는다.
const DEVICE_ERROR_CODES = {
  1: "장치가 올바르게 구성되지 않음", 3: "드라이버가 손상되었거나 메모리가 부족함", 10: "장치를 시작할 수 없음",
  12: "장치가 쓸 자원이 부족함", 14: "재시작해야 장치를 쓸 수 있음", 18: "드라이버를 다시 설치해야 함",
  19: "레지스트리 구성 정보가 불완전하거나 손상됨", 21: "Windows가 장치를 제거하는 중", 22: "장치가 사용 안 함으로 설정됨",
  24: "장치가 없거나 제대로 동작하지 않음", 28: "드라이버가 설치되지 않음", 31: "Windows가 필요한 드라이버를 불러오지 못함",
  32: "드라이버 서비스가 사용 안 함으로 설정됨", 37: "드라이버가 초기화에 실패함", 39: "드라이버가 손상되었거나 없음",
  41: "드라이버는 불렸지만 하드웨어를 찾지 못함", 43: "장치가 문제를 보고해 Windows가 중지시킴", 45: "장치가 현재 연결되어 있지 않음",
  48: "소프트웨어 호환 문제로 시작이 차단됨", 52: "드라이버의 디지털 서명을 확인할 수 없음",
};
const parseSystemDate = (raw) => {
  const value = String(raw || "");
  let match = value.match(/(\d{4})[-/.]\s*(\d{1,2})[-/.]\s*(\d{1,2})/);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  match = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (match) {
    const year = Number(match[3]) < 100 ? 2000 + Number(match[3]) : Number(match[3]);
    return new Date(year, Number(match[1]) - 1, Number(match[2]));
  }
  return null;
};
const memoryToGB = (raw) => {
  const match = String(raw || "").replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(TB|GB|MB|KB|기가바이트|메가바이트)?/i);
  if (!match) return null;
  const amount = Number(match[1]);
  const unit = (match[2] || "MB").toLowerCase();
  if (unit === "tb") return amount * 1024;
  if (unit === "gb" || unit === "기가바이트") return amount;
  if (unit === "kb") return amount / 1024 / 1024;
  return amount / 1024;
};
const parseSystemReport = (text) => {
  const compact = (label) => label.toLowerCase().replace(/\s+/g, "");
  const sys = { gpus: [], problemDevices: [], notes: [], reportDate: null };
  const lines = text.split("\n");
  let section = "";
  let currentGpu = null;
  const isRule = (line) => /^\s*-{5,}\s*$/.test(line || "");
  const set = (name, val) => { if (val && !sys[name]) sys[name] = val; };
  lines.forEach((raw, index) => {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim() || isRule(line)) return;
    // dxdiag: 구분선 사이의 한 줄이 섹션 제목
    if (isRule(lines[index - 1]) && isRule(lines[index + 1])) {
      const title = line.trim().toLowerCase();
      section = /display|디스플레이/.test(title) ? "display" : /note|참고/.test(title) ? "notes" : /system information|시스템 정보/.test(title) ? "system" : "other";
      return;
    }
    // msinfo32: [섹션] 제목
    const bracket = line.trim().match(/^\[(.+)\]$/);
    if (bracket) {
      const title = bracket[1].toLowerCase();
      section = /problem devices|문제 있는 장치/.test(title) ? "problem" : /system summary|시스템 요약/.test(title) ? "summary" : /^display$|^디스플레이$/.test(title) ? "msdisplay" : "other";
      currentGpu = null;
      return;
    }
    if (section === "problem") {
      const cells = line.split("\t").map((cell) => cell.trim());
      if (cells.length >= 2 && !/^(device|장치)$/i.test(cells[0])) {
        const codeMatch = line.match(/\((?:code|코드)\s*(\d+)\)/i);
        sys.problemDevices.push({ name: cells[0], pnp: cells[1], message: cells[cells.length - 1], code: codeMatch ? Number(codeMatch[1]) : null });
      }
      return;
    }
    let label;
    let value;
    const tab = line.match(/^\s*([^\t]{1,60}?)\t+(.*)$/);
    const colon = line.match(/^\s*([^:\t]{1,50}?):\s*(.*)$/);
    if (tab) [, label, value] = tab; else if (colon) [, label, value] = colon; else return;
    label = label.trim();
    value = value.trim();
    const key = compact(label);
    if (section === "notes") {
      sys.notes.push({ tab: label, text: value });
      return;
    }
    if (!sys.reportDate && /^(timeofthisreport|보고서작성시간|systeminformationreportwrittenat|시스템정보보고서작성시간)$/.test(key)) sys.reportDate = parseSystemDate(value);
    if (/^(operatingsystem|osname|운영체제|os이름)$/.test(key)) set("os", value);
    else if (/^(version|버전)$/.test(key) && section === "summary") set("osVersion", value);
    else if (/^(systemmanufacturer|시스템제조업체)$/.test(key)) set("maker", value);
    else if (/^(systemmodel|시스템모델)$/.test(key)) set("model", value);
    else if (/^(systemtype|시스템종류)$/.test(key)) set("systemType", value);
    else if (/^(processor|프로세서)$/.test(key)) set("cpu", value.replace(/\s{2,}/g, " "));
    else if (/^(memory|메모리|installedphysicalmemory\(ram\)|설치된실제메모리\(ram\)|설치된실제메모리)$/.test(key)) { set("installedGB", memoryToGB(value)); set("memoryText", value); }
    else if (/^(availableosmemory|사용가능한os메모리|totalphysicalmemory|실제메모리합계|전체실제메모리|총실제메모리)$/.test(key)) set("usableGB", memoryToGB(value));
    else if (/^(bios|biosversion\/date|bios버전\/날짜)$/.test(key)) set("bios", value);
    else if (/^(biosmode|bios모드)$/.test(key)) set("biosMode", value);
    else if (/^(secureboot|securebootstate|보안부팅|보안부팅상태)$/.test(key)) set("secureBoot", value);
    else if (/^(baseboardmanufacturer|베이스보드제조업체)$/.test(key)) set("boardMaker", value);
    else if (/^(baseboardproduct|baseboardmodel|베이스보드제품|베이스보드모델)$/.test(key)) set("boardProduct", value);
    else if (/^(cardname|카드이름)$/.test(key)) {
      currentGpu = { name: value };
      sys.gpus.push(currentGpu);
    } else if (section === "msdisplay" && /^(name|이름|adapterdescription|어댑터설명)$/.test(key)) {
      if (/^(name|이름)$/.test(key) || !currentGpu) {
        currentGpu = { name: value };
        sys.gpus.push(currentGpu);
      }
    } else if (currentGpu && /^(driverversion|드라이버버전)$/.test(key)) currentGpu.driverVersion = value;
    else if (currentGpu && /^(driverdate\/size|드라이버날짜\/크기|driverdate|드라이버날짜)$/.test(key)) currentGpu.driverDate = parseSystemDate(value);
    else if (currentGpu && /^(currentmode|현재모드)$/.test(key)) currentGpu.mode = value;
    else if (currentGpu && /^(dedicatedmemory|전용메모리|adapterram|어댑터ram)$/.test(key)) currentGpu.vramGB = memoryToGB(value);
  });
  const buildMatch = `${sys.os || ""} ${sys.osVersion || ""}`.match(/(?:build|빌드)\s*(\d{4,5})/i);
  sys.build = buildMatch ? Number(buildMatch[1]) : null;
  sys.board = [sys.boardMaker, sys.boardProduct].filter(Boolean).join(" ") || [sys.maker, sys.model].filter(Boolean).join(" ");
  return sys;
};

// 노트북 배터리 건강: powercfg /batteryreport /xml 결과(설계 용량, 최대 충전 용량, 충전 횟수)를 요약한다.
const BATTERY_PS_SCRIPT = String.raw`$f=Join-Path $env:TEMP 'itsvc-batt.xml'
powercfg /batteryreport /xml /output $f 2>$null | Out-Null
$o=@('ITSVC-PS-BATTERY','Date : '+(Get-Date -Format 'yyyy/MM/dd'));$i=0
if(Test-Path $f){
[xml]$x=Get-Content $f
foreach($b in $x.BatteryReport.Batteries.Battery){$i++
$o+='Battery : '+$i;$o+=' Design Capacity : '+$b.DesignCapacity
$o+=' Full Charge Capacity : '+$b.FullChargeCapacity;$o+=' Cycle Count : '+$b.CycleCount}
Remove-Item $f -ErrorAction SilentlyContinue}
if($i -eq 0){$o+='Battery : none'}
$o | Set-Clipboard -ErrorAction SilentlyContinue;$o`;

// 위 스크립트 출력에서 배터리별 설계 용량·현재 최대 충전 용량·충전 횟수를 읽는다(단위는 달라도 비율만 쓴다).
const parseBatterySummary = (text) => {
  if (!/ITSVC-PS-BATTERY/i.test(text)) return null;
  const batteries = [];
  let current = null;
  let none = false;
  const num = (value) => {
    const match = String(value || "").replace(/,/g, "").match(/\d+(?:\.\d+)?/);
    return match ? Number(match[0]) : null;
  };
  text.split("\n").forEach((line) => {
    const kv = line.match(/^\s*([^:]{1,40}?)\s*:\s*(.*)$/);
    if (!kv) return;
    const label = kv[1].trim().toLowerCase();
    const value = kv[2].trim();
    if (label === "battery") {
      if (/none/i.test(value)) { none = true; return; }
      current = { index: num(value) || batteries.length + 1, design: null, full: null, cycles: null };
      batteries.push(current);
    } else if (current && label === "design capacity") current.design = num(value);
    else if (current && label === "full charge capacity") current.full = num(value);
    else if (current && label === "cycle count") current.cycles = num(value);
  });
  batteries.forEach((item) => {
    item.health = item.design > 0 && item.full !== null ? Math.round((item.full / item.design) * 1000) / 10 : null;
    // 사이트 참고 기준(공식 규격 아님): 80% 이상 양호, 60~80% 노화, 60% 미만 교체 검토.
    item.level = item.health === null ? "unknown" : item.health >= 80 ? "ok" : item.health >= 60 ? "watch" : "alert";
  });
  return { batteries, none };
};
const BATTERY_LEVEL_LABEL = { ok: "양호", watch: "노화 진행", alert: "교체 검토", unknown: "읽지 못함" };
const renderBatteryVerdictCard = (verdicts) => {
  if (!verdicts || !verdicts.length) return "";
  const rows = verdicts.map((item) => {
    const tone = item.level === "alert" ? "high" : item.level === "watch" ? "medium" : "info";
    const detail = item.health === null
      ? "설계 용량이나 최대 충전 용량을 읽지 못했습니다."
      : `설계 용량 대비 현재 최대 충전 용량이 ${item.health}%입니다${item.health > 100 ? "(100%를 넘는 값은 측정·보정 오차일 수 있습니다)" : ""}.`;
    const cycles = item.cycles === null || item.cycles === 0 ? "충전 횟수: 보고되지 않음(기기에 따라 비어 있을 수 있음)" : `충전 횟수: ${item.cycles}회`;
    return `<li class="log-diagnosis log-diagnosis--${tone}"><div class="log-diagnosis-head"><strong>배터리 ${item.index}</strong> <span>${BATTERY_LEVEL_LABEL[item.level]}${item.health !== null ? ` · ${item.health}%` : ""}</span></div><p>${escapeEventText(detail)} ${escapeEventText(cycles)}</p></li>`;
  }).join("");
  return `<h4>배터리 건강 판정</h4><ul class="log-diagnosis-list" style="list-style:none;padding:0">${rows}</ul><p class="muted">판정 기준(80% 이상 양호, 60~80% 노화, 60% 미만 교체 검토)은 이 사이트의 참고 기준이며 제조사 보증 기준이 아닙니다. 용량은 온도와 충전 습관에 따라 달라질 수 있어 한 번의 측정보다 시간을 두고 비교하는 편이 정확합니다.</p>`;
};

// SMART 판정(하드웨어 로그)과 이벤트 로그의 저장장치 규칙(R9·R12)을 서로 참고하기 위한 상태.
// 두 분석은 따로 실행되므로 마지막 결과를 기억해 두었다가, 나중에 그려지는 쪽에서 상대 결과를 덧붙인다.
let lastDiskVerdicts = [];
let lastStorageEventRules = false;
const STORAGE_COMBO_KEYS = ["R9", "R12"];
const DISK_VERDICT_LABEL = { ok: "양호", watch: "주의", alert: "이상 신호" };
const renderStorageCrossNote = (combo) => {
  const hasStorage = Boolean(combo && combo.rules && combo.rules.some((rule) => STORAGE_COMBO_KEYS.includes(rule.key)));
  lastStorageEventRules = hasStorage;
  if (!hasStorage) return "";
  let body;
  if (!lastDiskVerdicts.length) {
    body = "저장장치 오류 기록이 있습니다. <a href=\"ssd-health-check.html\">SSD 건강 판정</a>이나 하드웨어 로그 탭의 CrystalDiskInfo 텍스트로 디스크 상태를 함께 보면 디스크 자체의 문제인지 연결(케이블·전원) 문제인지 좁히는 데 도움이 됩니다.";
  } else if (lastDiskVerdicts.some((item) => item.level === "alert")) {
    body = "불러온 SMART에서도 디스크 이상 신호가 있습니다(" + lastDiskVerdicts.filter((item) => item.level === "alert").map((item) => escapeEventText(item.model)).join(", ") + "). 이벤트 로그의 오류와 함께 보면 디스크 자체 문제 가능성이 높아집니다. 자료 백업을 먼저 하세요.";
  } else if (lastDiskVerdicts.some((item) => item.level === "watch")) {
    body = "불러온 SMART에는 경과를 지켜볼 항목이 있지만 디스크 고장을 가리키는 신호까지는 아닙니다. 이벤트 로그의 디스크 오류가 반복된다면 SATA 데이터·전원 케이블, 포트, 파워 공급 같은 연결 쪽도 함께 점검하고, 중요한 자료는 먼저 백업하세요.";
  } else {
    body = "불러온 SMART에서는 디스크 자체의 이상 신호가 보이지 않았습니다. 그런데도 이벤트 로그의 디스크 오류가 반복된다면 SATA 데이터·전원 케이블, 포트, 파워 공급 같은 연결 쪽을 먼저 점검하세요. SMART가 정상이어도 연결 문제는 생길 수 있고, 반대로 고장이 없다는 보증도 아닙니다.";
  }
  return `<section class="event-batch-insight event-combo-cross"><div class="event-insight-heading"><span class="eyebrow">SMART 연계</span><h4>저장장치 이벤트와 SMART 판정 함께 보기</h4></div><p>${body}</p></section>`;
};
const renderDiskVerdictCard = (verdicts) => {
  if (!verdicts || !verdicts.length) return "";
  const rows = verdicts.map((item) => `<li class="log-diagnosis log-diagnosis--${item.level === "alert" ? "high" : item.level === "watch" ? "medium" : "info"}"><div class="log-diagnosis-head"><strong>${escapeEventText(item.model)}</strong> <span>${escapeEventText(item.type || "")} · ${DISK_VERDICT_LABEL[item.level]}</span></div>${item.reasons.length ? `<p>${item.reasons.map(escapeEventText).join(" / ")}</p>` : `<p>SMART 지표에서 이상 신호가 보이지 않습니다.</p>`}</li>`).join("");
  const cross = lastStorageEventRules && !verdicts.some((item) => item.level === "alert")
    ? `<p class="muted">이벤트 로그에 저장장치 오류가 있었다면 디스크 자체보다 케이블·전원 연결도 함께 점검해 보세요.</p>`
    : lastStorageEventRules ? `<p class="muted">이벤트 로그의 저장장치 오류와 SMART 신호가 함께 있어 디스크 자체 문제 가능성이 높아졌습니다. 백업을 먼저 하세요.</p>` : "";
  return `<h4>디스크 건강 판정</h4><ul class="log-diagnosis-list" style="list-style:none;padding:0">${rows}</ul>${cross}<p class="muted">SMART는 참고 지표입니다. 정상으로 나와도 고장이 없다는 보증은 아니고, 이상 신호가 있어도 바로 고장을 뜻하지는 않습니다. 중요한 자료는 항상 따로 백업하세요. 이벤트 기록·여유 공간·교체 준비까지 보려면 <a href="ssd-health-check.html">SSD 건강 판정</a>을 이용하세요.</p>`;
};

// CrystalDiskInfo의 텍스트 내보내기("정보 복사")는 디스크마다 "모델 : 값" 목록과
// S.M.A.R.T. 표(SATA: ID Cur Wor Thr Raw 이름 / NVMe: ID Raw 이름)를 담는다. 예전에는
// "Health Status:"처럼 콜론이 붙은 영어 라벨만 찾았는데 실제 파일은 "Health Status : "로
// 콜론 앞에 공백이 있어 건강 상태를 못 읽었고, SMART 표의 "Read Error Rate"·"CRC Error"
// 같은 속성 이름이 오류 키워드로 잡혀 멀쩡한 디스크에도 "저장장치 확인 필요"가 떴다.
// 속성 이름은 언어에 따라 달라질 수 있어 SATA는 ID(05, C5, C6, C7)로 읽는다.
const parseCrystalDiskInfo = (text) => {
  const lines = text.split("\n");
  const isRule = (line) => /^\s*-{5,}\s*$/.test(line || "");
  const disks = [];
  let disk = null;
  let inSmart = false;
  let reportDate = null;
  const toNumber = (value) => {
    const match = String(value || "").replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
    return match ? Number(match[0]) : null;
  };
  const sizeToGB = (value) => {
    const match = String(value || "").replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(TB|GB|MB)/i);
    if (!match) return null;
    const unit = match[2].toUpperCase();
    return Number(match[1]) * (unit === "TB" ? 1024 : unit === "MB" ? 1 / 1024 : 1);
  };
  lines.forEach((raw, index) => {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) return;
    if (isRule(lines[index - 1]) && isRule(lines[index + 1]) && /^\s*\(\d+\)\s+\S/.test(line)) {
      const match = line.match(/^\s*\((\d+)\)\s+(.+)$/);
      disk = { index: Number(match[1]), name: match[2].trim(), model: match[2].trim(), smart: [] };
      disks.push(disk);
      inSmart = false;
      return;
    }
    const section = line.match(/^--\s*(.+?)\s*-{3,}\s*$/);
    if (section) {
      inSmart = Boolean(disk) && /s\.m\.a\.r\.t\./i.test(section[1]);
      return;
    }
    if (!disk) {
      const dateMatch = line.match(/^\s*(?:Date|날짜)\s*:\s*(\d{4})[/-](\d{1,2})[/-](\d{1,2})/);
      if (dateMatch && !reportDate) reportDate = new Date(Number(dateMatch[1]), Number(dateMatch[2]) - 1, Number(dateMatch[3]));
      return;
    }
    if (inSmart) {
      const sata = line.match(/^\s*([0-9A-Fa-f]{2})\s+([_\d]+)\s+([_\d]+)\s+([_\d]+)\s+([0-9A-Fa-f]{12})\s+(.+)$/);
      if (sata) {
        const num = (value) => Number(value.replace(/_/g, ""));
        disk.smart.push({ id: sata[1].toUpperCase(), cur: num(sata[2]), worst: num(sata[3]), thr: num(sata[4]), raw: parseInt(sata[5], 16), name: sata[6].trim() });
        return;
      }
      const nvme = line.match(/^\s*([0-9A-Fa-f]{2})\s+([0-9A-Fa-f]{12})\s+(.+)$/);
      if (nvme) disk.smart.push({ id: nvme[1].toUpperCase(), raw: parseInt(nvme[2], 16), name: nvme[3].trim() });
      return;
    }
    const kv = line.match(/^\s*([^:]{1,40}?)\s*:\s*(.*)$/);
    if (!kv) return;
    const label = kv[1].trim().toLowerCase();
    const value = kv[2].trim();
    if (/^(model|모델)$/.test(label)) disk.model = value || disk.model;
    else if (/^(firmware|펌웨어)$/.test(label)) disk.firmware = value;
    else if (/^(disk size|디스크 크기|용량)$/.test(label)) { disk.sizeGB = sizeToGB(value); disk.sizeText = value.replace(/\s*\(.*$/, ""); }
    else if (/^(interface|인터페이스)$/.test(label)) disk.interface = value;
    else if (/^(transfer mode|전송 모드)$/.test(label)) disk.transfer = value;
    else if (/^(rotation rate|회전 속도|회전 수)$/.test(label)) disk.rotation = value;
    else if (/^(host reads|호스트 읽기)/.test(label)) disk.hostReadGB = sizeToGB(value);
    else if (/^(host writes|호스트 쓰기)/.test(label)) disk.hostWriteGB = sizeToGB(value);
    else if (/^(drive letter|드라이브 문자)$/.test(label)) disk.letters = value;
    else if (/health|건강/.test(label)) {
      const health = value.match(/^(.*?)\s*(?:\((\d+)\s*%\))?$/);
      disk.healthText = (health ? health[1] : value).trim();
      disk.healthPct = health && health[2] ? Number(health[2]) : null;
      const lower = disk.healthText.toLowerCase();
      disk.health = /good|좋음|양호|정상/.test(lower) ? "good" : /caution|주의|경고/.test(lower) ? "caution" : /bad|나쁨|불량|위험/.test(lower) ? "bad" : "unknown";
    } else if (/^(-?\d+)\s*(?:°\s*)?C\b/.test(value) && /temp|온도/.test(label)) disk.temp = toNumber(value);
    else if (/^\d[\d,]*\s*(?:hours?|시간)(?:\s|$)/i.test(value)) disk.hours = toNumber(value);
    else if (/^\d[\d,]*\s*(?:count|회)(?:\s|$)/i.test(value)) disk.powerCycles = toNumber(value);
  });
  disks.forEach((item) => {
    const nvme = /nvm/i.test(item.interface || "");
    item.type = nvme ? "NVMe" : /ssd/i.test(item.rotation || "") || /^----/.test(item.rotation || "") ? "SATA SSD" : /rpm/i.test(item.rotation || "") ? "HDD" : (item.interface || "");
    const byName = (pattern) => item.smart.find((entry) => pattern.test(entry.name));
    const byId = (id) => item.smart.find((entry) => entry.id === id);
    if (nvme) {
      const pick = (pattern, id) => (byName(pattern) || byId(id) || {}).raw;
      item.critical = pick(/critical warning/i, "01");
      item.spare = pick(/^available spare$/i, "03");
      item.spareThreshold = pick(/available spare threshold/i, "04");
      item.percentUsed = pick(/percentage used/i, "05");
      item.unsafeShutdowns = pick(/unsafe shutdowns/i, "0D");
      item.mediaErrors = pick(/media and data integrity|media.*integrity/i, "0E");
      item.errorLogEntries = pick(/error information log/i, "0F");
    } else {
      // ID는 제조사마다 다른 뜻으로 쓰는 경우가 있어, 영어 이름이 기대와 다르면 건너뛴다
      // (한글화된 이름처럼 ASCII가 아닌 경우는 ID를 그대로 믿는다).
      const raw = (id, pattern) => {
        const entry = byId(id);
        return entry && (pattern.test(entry.name) || /[^\x00-\x7f]/.test(entry.name)) ? entry.raw : undefined;
      };
      item.reallocated = raw("05", /realloc/i);
      item.pending = raw("C5", /pending/i);
      item.uncorrectable = raw("C6", /uncorrect/i);
      item.crc = raw("C7", /crc/i);
      item.reallocEvents = raw("C4", /realloc/i);
      item.spinRetry = raw("0A", /spin/i);
      item.endToEnd = raw("B8", /end.?to.?end/i);
      item.reportedUncorrect = raw("BB", /uncorrect/i);
      // 현재값이 임계값 이하로 내려간 속성은 SMART가 "고장 예측"으로 보는 기준이다.
      item.thresholdBreach = item.smart.filter((entry) => entry.thr > 0 && entry.cur <= entry.thr);
    }
  });
  return { disks, reportDate };
};

const analyzeHardwareLog = (rawValue, forcedFormat) => {
    // 이벤트 뷰어 분석(analyzeEventLog)은 maskEventPrivacy를 이미 거치지만,
    // 하드웨어 로그(HWiNFO·dxdiag·msinfo32·CrystalDiskInfo)는 마스킹 없이
    // 원문 그대로 분석되고 있었다. 컴퓨터 이름·사용자 이름·경로가 highlights에
    // 그대로 노출될 수 있어 여기서도 동일하게 마스킹한다.
    const text = maskEventPrivacy(normalizeLogText(rawValue));
    const lines = text ? text.split("\n").map((line) => line.trim()).filter(Boolean) : [];
    if (!text) {
      return {
        empty: true,
        source: forcedFormat && FORCED_SOURCE_LABEL[forcedFormat]
          ? { key: forcedFormat, label: FORCED_SOURCE_LABEL[forcedFormat] }
          : { key: "generic", label: "일반 로그" },
        fileBadge: currentHardwareLogMeta ? getHardwareFileBadge(currentHardwareLogMeta) : "",
        fileName: currentHardwareLogMeta ? currentHardwareLogMeta.name : "",
        summary: "로그를 붙여넣거나 파일을 선택하면 하드웨어 정보를 읽어줍니다.",
        fields: [],
        alerts: [],
        highlights: [],
        links: [],
        focus: [],
        formatNote: "",
        maxTemp: null,
      };
    }
    const source = forcedFormat && FORCED_SOURCE_LABEL[forcedFormat] && !/itsvc-ps-battery/i.test(text)
      ? { key: forcedFormat, label: FORCED_SOURCE_LABEL[forcedFormat] }
      : detectHardwareLogSource(text);
    const focus = [];
    const formatNoteMap = {
      battery: "배터리 설계 용량과 현재 최대 충전 용량의 비율을 중심으로 읽고 있습니다.",
      crystaldiskinfo: "디스크 상태와 SMART 항목을 중심으로 읽고 있습니다.",
      hwinfo: "온도, 전력, 팬, 쓰로틀링 정보를 중심으로 읽고 있습니다.",
      dxdiag: "그래픽 드라이버와 DirectX 관련 항목을 중심으로 읽고 있습니다.",
      msinfo32: "BIOS, 부팅 방식, 장치 요약을 중심으로 읽고 있습니다.",
      generic: "로그 내용에서 핵심 하드웨어 항목을 찾아 읽고 있습니다.",
    };

    let cpu = firstMatch(text, [
      /^(?:.*(?:CPU|Processor|프로세서).*)[:=]\s*(.+)$/im,
      /^Processor Name:\s*(.+)$/im,
      /^CPU Name:\s*(.+)$/im,
    ]);
    let memory = firstMatch(text, [
      /^(?:.*(?:Installed Memory \(RAM\)|Installed Physical Memory|Total Physical Memory).*)[:=]\s*(.+)$/im,
      /^Memory:\s*(.+)$/im,
    ]);
    let gpu = firstMatch(text, [
      /^(?:.*(?:Card name|Name|Video Controller|Adapter Description).*)[:=]\s*(.+)$/im,
      /^Display Device:\s*(.+)$/im,
    ]);
    let bios = firstMatch(text, [
      /^(?:.*(?:BIOS Version\/Date|BIOS Version|UEFI).*)[:=]\s*(.+)$/im,
      /^BIOS:\s*(.+)$/im,
    ]);
    let board = firstMatch(text, [
      /^(?:.*(?:BaseBoard Product|BaseBoard Manufacturer|Motherboard|Mainboard).*)[:=]\s*(.+)$/im,
      /^Motherboard:\s*(.+)$/im,
    ]);
    const diskHealth = firstMatch(text, [
      /^Health Status:\s*(.+)$/im,
      /^Disk Health:\s*(.+)$/im,
      /^SMART Status:\s*(.+)$/im,
    ]);
    const diskTemp = firstMatch(text, [
      /^Temperature:\s*(.+)$/im,
      /^Drive Temperature:\s*(.+)$/im,
      /^Current Temperature:\s*(.+)$/im,
    ]);
    const diskPowerHours = firstMatch(text, [
      /^Power On Hours:\s*(.+)$/im,
      /^Power-on Hours:\s*(.+)$/im,
    ]);
    const diskPowerCycles = firstMatch(text, [
      /^Power Cycle Count:\s*(.+)$/im,
      /^Power On Count:\s*(.+)$/im,
    ]);
    const diskCrc = firstMatch(text, [
      /^Interface CRC Error Count:\s*(.+)$/im,
      /^CRC Error Count:\s*(.+)$/im,
    ]);
    const diskPending = firstMatch(text, [
      /^Current Pending Sector Count:\s*(.+)$/im,
      /^Pending Sector Count:\s*(.+)$/im,
    ]);
    const diskReallocated = firstMatch(text, [
      /^Reallocated Sectors Count:\s*(.+)$/im,
      /^Reallocated Sector Count:\s*(.+)$/im,
    ]);
    const cpuTemp = firstMatch(text, [
      /^CPU Package\s*:\s*(.+)$/im,
      /^CPU Temperature:\s*(.+)$/im,
      /^CPU Package Temperature:\s*(.+)$/im,
    ]);
    const gpuTemp = firstMatch(text, [
      /^GPU Temperature:\s*(.+)$/im,
      /^GPU Core Temperature:\s*(.+)$/im,
      /^GPU Hot Spot Temperature:\s*(.+)$/im,
    ]);
    const fanSpeed = firstMatch(text, [
      /^CPU Fan:\s*(.+)$/im,
      /^GPU Fan:\s*(.+)$/im,
      /^Fan Speed:\s*(.+)$/im,
    ]);
    const throttling = firstMatch(text, [
      /^Thermal Throttling:\s*(.+)$/im,
      /^Power Limit Exceeded:\s*(.+)$/im,
      /^Limit Reasons:\s*(.+)$/im,
    ]);
    let driverVersion = firstMatch(text, [
      /^Driver Version:\s*(.+)$/im,
      /^Display Driver Version:\s*(.+)$/im,
      /^Driver Date:\s*(.+)$/im,
    ]);
    let driverNotes = firstMatch(text, [
      /^Notes:\s*(.+)$/im,
      /^Problem Devices:\s*(.+)$/im,
      /^Display Devices:\s*(.+)$/im,
    ]);
    let secureBoot = firstMatch(text, [
      /^Secure Boot State:\s*(.+)$/im,
      /^Secure Boot:\s*(.+)$/im,
    ]);
    let bootMode = firstMatch(text, [
      /^BIOS Mode:\s*(.+)$/im,
      /^Boot Mode:\s*(.+)$/im,
    ]);
    const cpuUsage = firstMatch(text, [
      /^Total CPU Usage:\s*(.+)$/im,
      /^CPU Usage:\s*(.+)$/im,
      /^CPU Utilization:\s*(.+)$/im,
    ]);
    let storage = collectMatches(lines, /(nvme|ssd|hdd|disk|\bdrive\b|smart|sata|\bata\b|western digital|wdc|samsung|crucial|kingston|sk hynix|micron|seagate|toshiba|sandisk)/i, 3, 160);
    const tempMatches = [...text.matchAll(/(\d{2,3})\s*°?\s*C\b/gi)].map((match) => Number(match[1])).filter(Number.isFinite);
    const maxTemp = tempMatches.length ? Math.max(...tempMatches) : null;
    const cpuUsageMatches = [...text.matchAll(/cpu\s*(?:usage|utilization|load)\D{0,10}(\d{1,3})\s*%/gi)].map((match) => Number(match[1])).filter(Number.isFinite);
    const maxCpuUsage = cpuUsageMatches.length ? Math.max(...cpuUsageMatches) : null;
    const hwinData = source.key === "hwinfo" ? parseHWiNFOCsv(text) : { metrics: [], sampleCount: 0 };
    const hwinMetrics = hwinData.metrics;
    if (source.key === "hwinfo") {
      // CSV의 매우 긴 헤더·꼬리 줄에 텍스트용 정규식을 그대로 쓰면 엉뚱한 조각이 나오므로,
      // 장치 이름은 꼬리의 출처 행에서 읽은 값만 쓴다.
      const devices = hwinData.devices || {};
      cpu = devices.cpu || "";
      gpu = devices.gpu || "";
      board = devices.board || "";
      memory = "";
      bios = "";
    }
    const hwinQuality = hwinData.quality;
    const hwinThrottleEvents = hwinData.throttleEvents || [];
    const hwinThrottleInferences = hwinData.throttleInferences || [];
    const hwinPmicEvents = hwinData.pmicEvents || [];
    const hwinMaxTemp = hwinMetrics.filter((metric) => ["cpuTemp", "gpuTemp", "gpuHotspot", "vrmTemp", "diskTemp"].includes(metric.key))
      .reduce((max, metric) => Math.max(max, metric.max), 0) || null;
    const observedMaxTemp = hwinMaxTemp ?? maxTemp;

    // dxdiag·msinfo32는 라벨 정규화 파서로 읽고, 정규식이 잘못 집은 값(컴퓨터 이름이
    // 그래픽 항목이 되는 등)은 여기서 덮어쓴다.
    const sys = source.key === "dxdiag" || source.key === "msinfo32" ? parseSystemReport(text) : null;
    const formatDate = (date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    if (sys) {
      cpu = sys.cpu || cpu;
      memory = sys.memoryText ? `${sys.memoryText}${sys.usableGB ? ` (OS 사용 가능 ${sys.usableGB.toFixed(1)}GB)` : ""}` : memory;
      gpu = sys.gpus.map((item) => item.name).join(" / ");
      bios = sys.bios || bios;
      board = sys.board || "";
      secureBoot = sys.secureBoot || secureBoot;
      bootMode = sys.biosMode || bootMode;
      driverVersion = sys.gpus.filter((item) => item.driverVersion).map((item) => `${item.name} ${item.driverVersion}${item.driverDate ? ` (${formatDate(item.driverDate)})` : ""}`).join(" / ") || driverVersion;
      const noteProblems = sys.notes.filter((note) => !/no problems found|문제가 없|문제를 찾|문제가 발견되지/i.test(note.text));
      driverNotes = noteProblems.map((note) => `${note.tab}: ${note.text}`).join(" / ");
    }
    const cdi = source.key === "crystaldiskinfo" ? parseCrystalDiskInfo(text) : null;
    const cdiDisks = cdi ? cdi.disks : [];
    if (cdiDisks.length) storage = [];
    const fields = [];
    const addField = (label, value) => {
      if (value && !fields.some((item) => item.label === label && item.value === value)) {
        fields.push({ label, value });
      }
    };
    addField("CPU", cpu);
    if (cpuUsage) addField("CPU 사용량", cpuUsage);
    addField("메모리", memory);
    addField("그래픽", gpu);
    addField("BIOS/UEFI", bios);
    addField("메인보드", board);
    if (storage.length) addField("저장장치", storage[0]);
    if (diskHealth) addField("디스크 상태", diskHealth);
    if (diskTemp) addField("디스크 온도", diskTemp);
    if (diskPowerHours) addField("디스크 사용 시간", diskPowerHours);
    if (diskPowerCycles) addField("디스크 전원 켜짐 횟수", diskPowerCycles);
    if (diskCrc) addField("인터페이스 오류", diskCrc);
    if (diskPending) addField("보류 섹터", diskPending);
    if (diskReallocated) addField("재할당 섹터", diskReallocated);
    if (cpuTemp) addField("CPU 온도", cpuTemp);
    if (gpuTemp) addField("GPU 온도", gpuTemp);
    if (fanSpeed) addField("팬 속도", fanSpeed);
    if (throttling) addField("쓰로틀링", throttling);
    if (driverVersion) addField("드라이버 정보", driverVersion);
    if (driverNotes) addField("드라이버 메모", driverNotes);
    if (secureBoot) addField("Secure Boot", secureBoot);
    if (bootMode) addField("BIOS 모드", bootMode);
    hwinMetrics.forEach((metric) => {
      const precision = metric.unit === "V" ? 3 : 1;
      addField(metric.label, `최대 ${metric.max.toFixed(precision)}${metric.unit} · 평균 ${metric.average.toFixed(precision)}${metric.unit}`);
    });
    cdiDisks.forEach((item) => {
      const healthLabel = item.healthText ? `${item.healthText}${item.healthPct !== null && item.healthPct !== undefined ? ` ${item.healthPct}%` : ""}` : "";
      addField(`저장장치 ${item.index}`, [item.model, item.sizeText, item.type, healthLabel && `건강 ${healthLabel}`, item.temp !== undefined && item.temp !== null ? `${item.temp}°C` : "", item.hours ? `사용 ${item.hours.toLocaleString("ko-KR")}시간` : ""].filter(Boolean).join(" · "));
    });
    if (sys) {
      addField("운영체제", sys.os ? sys.os.replace(/\s*\(\d{5}\.[^)]*\)/, "") : "");
      addField("제조사/모델", [sys.maker, sys.model].filter(Boolean).join(" "));
      if (sys.problemDevices.length) addField("문제 장치", `${sys.problemDevices.length}개`);
    }

    const alerts = [];
    const links = [];
    const parts = [];
    const settings = [];
    const software = [];
    const steps = [];
    const addAlert = (severity, title, detail) => {
      if (!alerts.some((item) => item.title === title && item.detail === detail)) {
        alerts.push({ severity, title, detail });
      }
    };
    const addItem = (list, value) => {
      if (value && !list.includes(value)) {
        list.push(value);
      }
    };
    const addLink = (label, href) => {
      if (!links.some((item) => item.href === href)) {
        links.push({ label, href });
      }
    };

    const storageRiskPattern = /smart.*(caution|warning|bad|predicted failure)|reallocated sectors|pending sectors|uncorrectable|crc error|read error|timeout|io error|disk.*fail|nvme.*error/i;
    const thermalRiskPattern = /overheat|thermal.{0,30}(warn|error|critical|limit|exceed|throttl)|throttl|power.{0,15}limit.{0,15}exceed|fan.{0,20}(error|fail|0\s*rpm)|cooling.{0,20}(fail|error)/i;
    const memoryRiskPattern = /page fault|whea|machine check|invalid memory|memory.{0,30}(error|fail|corrupt|dump|blue.?screen)|bad.{0,10}memory|\bram\b.{0,30}(error|fail|issue|corrupt)/i;
    const driverRiskPattern = /driver.{0,30}(fail|error|not.*start|corrupt|missing)|device not started|code 10|code 43|failed to start|cannot start/i;
    const bootRiskPattern = /no boot|startup repair|boot.{0,20}(fail|error|missing|corrupt)|bcd.{0,20}(error|missing|corrupt)|mbr.{0,20}(error|corrupt)|winload|bootmgr/i;
    const cpuUsageRiskPattern = /cpu\s*(?:usage|utilization|load)/i;
    // HWiNFO CSV는 "SMART", "Timeout", "CRC" 같은 단어가 실제 경고가 아니라
    // 센서 이름(열 헤더)에만 들어있는 경우가 흔하다. 이 상태에서 원문 키워드
    // 매칭만으로 storageRisk/thermalRisk를 판정하면, 아래 "분석 결론"에서
    // 수치 기반으로 이미 "문제 아님"이라고 판단한 것과 서로 모순되는 경고가
    // 함께 뜬다. HWiNFO 소스는 실제 파싱된 구조화 수치(디스크 상태 필드,
    // 온도 status)가 있을 때 그 결과를 우선하도록 분리한다.
    const isHwinfoSource = source.key === "hwinfo";
    const hasStructuredDiskEvidence = Boolean(diskHealth || diskReallocated || diskPending || diskCrc);
    // dxdiag·msinfo32·CrystalDiskInfo·HWiNFO는 항목 이름 자체에 "error", "boot", "memory", "SMART" 같은
    // 단어가 항상 들어 있어 문구 검색으로 위험을 판단하면 정상 로그에도 경고가 뜬다. 구조로 읽은
    // 값(위의 부품별 진단)만 근거로 삼고, 구조를 읽지 못한 일반 텍스트에만 문구 검색을 쓴다.
    const structuredSource = isHwinfoSource || Boolean(sys) || cdiDisks.length > 0;
    const storageRisk = cdiDisks.length || sys
      ? false
      : isHwinfoSource
        ? hasStructuredDiskEvidence
        : storageRiskPattern.test(text);
    // 저장장치 온도는 CPU 쿨러·써멀 문제와 원인이 달라 별도 진단(저장장치 온도)으로 다룬다.
    const thermalRisk = isHwinfoSource
      ? hwinMetrics.some((metric) => ["cpuTemp", "gpuTemp", "gpuHotspot", "vrmTemp"].includes(metric.key) && metric.status === "high")
      : structuredSource ? false : (thermalRiskPattern.test(text) || (observedMaxTemp !== null && observedMaxTemp >= 85));
    // HWiNFO CSV는 열 이름·꼬리 행에 "WHEA" 같은 단어가 항상 들어 있다. 문구 검색이 아니라
    // WHEA 열의 실제 값(오류 개수)이 0보다 클 때만 위험으로 본다.
    const memoryRisk = isHwinfoSource ? (hwinData.wheaMax > 0 || hwinPmicEvents.length > 0) : structuredSource ? false : memoryRiskPattern.test(text);
    const driverRisk = structuredSource ? false : driverRiskPattern.test(text);
    const bootRisk = structuredSource ? false : bootRiskPattern.test(text);
    const cpuUsageRisk = maxCpuUsage !== null && maxCpuUsage >= 90;

    const diagnoses = [];
    // confidence: 이 결론이 원인으로서 얼마나 확실한지 (tone/위험도와는 다른 축).
    // "high"=수치·반복 등 구체적 근거 있음, "verify"=단일 신호라 다른 원인과 구분 필요,
    // "low"=일반 경향일 뿐 특정 원인을 가리키지 않음. 데이터 품질 경고 등 원인 판단이
    // 아닌 항목은 confidence를 생략하면 배지 없이 렌더링된다.
    const addDiagnosis = (tone, title, detail, confidence) => {
      if (!diagnoses.some((item) => item.title === title)) diagnoses.push({ tone, title, detail, confidence });
    };
    let reportThermalFault = false;
    let reportAbruptNormalEnd = false;
    let reportVoltageSagFault = false;
    if (cdiDisks.length) {
      const num = (value) => (value === undefined || value === null ? null : Number(value));
      let anySerious = false;
      const cleanDisks = [];
      const diskVerdicts = [];
      cdiDisks.forEach((item) => {
        const label = `저장장치 ${item.index}(${item.model})`;
        const serious = [];
        const cautions = [];
        const evidence = [];
        if (item.health === "bad") serious.push("SMART 건강 상태가 '나쁨'입니다");
        if (item.health === "caution") serious.push("SMART 건강 상태가 '주의'입니다");
        if (item.healthPct !== null && item.healthPct !== undefined && item.healthPct <= 50 && item.health === "good") cautions.push(`건강 상태 수치가 ${item.healthPct}%까지 내려왔습니다`);
        if (item.type === "NVMe") {
          if (num(item.critical)) {
            const bits = [[1, "여유 공간이 임계값 아래"], [2, "온도 초과"], [4, "신뢰성 저하"], [8, "읽기 전용으로 전환"], [16, "휘발성 메모리 백업 실패"]].filter(([bit]) => item.critical & bit).map(([, text]) => text);
            serious.push(`Critical Warning 값이 ${item.critical}입니다(${bits.join(", ") || "드라이브가 스스로 경고를 올림"})`);
          }
          if (num(item.spare) !== null && num(item.spareThreshold) !== null && item.spare <= item.spareThreshold) serious.push(`예비 블록이 ${item.spare}%로 임계값(${item.spareThreshold}%) 이하입니다`);
          if (num(item.percentUsed) >= 90) serious.push(`수명 ${item.percentUsed}%를 소진했습니다`);
          else if (num(item.percentUsed) >= 70) cautions.push(`수명 ${item.percentUsed}%를 소진했습니다`);
          if (num(item.mediaErrors) > 0) serious.push(`미디어·데이터 무결성 오류가 ${item.mediaErrors}건 있습니다`);
          if (num(item.errorLogEntries) > 0 && !num(item.mediaErrors)) evidence.push(`오류 정보 로그 ${item.errorLogEntries}건(단독으로는 무해한 경우가 많음)`);
          if (num(item.unsafeShutdowns) >= 20 && item.powerCycles && item.unsafeShutdowns / item.powerCycles >= 0.05) {
            cautions.push(`예기치 못한 종료가 ${item.unsafeShutdowns}회로 전원 켠 횟수(${item.powerCycles}회)의 ${Math.round((item.unsafeShutdowns / item.powerCycles) * 100)}%입니다`);
          }
        } else {
          if (num(item.pending) > 0) serious.push(`대기 중인 불량 섹터(Current Pending)가 ${item.pending}개입니다`);
          if (num(item.uncorrectable) > 0) serious.push(`복구 불가 섹터(Uncorrectable)가 ${item.uncorrectable}개입니다`);
          if (num(item.reallocated) > 0) (num(item.reallocated) >= 10 || num(item.pending) > 0 ? serious : cautions).push(`재할당된 섹터가 ${item.reallocated}개입니다`);
          if (num(item.reportedUncorrect) > 0) serious.push(`보고된 복구 불가 오류가 ${item.reportedUncorrect}건입니다`);
          if (item.thresholdBreach && item.thresholdBreach.length) serious.push(`${item.thresholdBreach.map((entry) => entry.name).join(", ")} 값이 임계값 이하로 내려갔습니다`);
          if (num(item.spinRetry) > 0) cautions.push(`스핀업 재시도가 ${item.spinRetry}회 기록되었습니다`);
        }
        const hot = item.temp !== undefined && item.temp !== null && item.temp >= (item.type === "HDD" ? 55 : 70);
        if (hot) cautions.push(`온도가 ${item.temp}°C입니다`);
        const crcOnly = num(item.crc) > 0;
        diskVerdicts.push({ index: item.index, model: item.model, type: item.type, level: serious.length ? "alert" : (cautions.length || crcOnly) ? "watch" : "ok", reasons: [...serious, ...cautions, ...(crcOnly ? [`인터페이스 CRC 오류 ${item.crc}건(케이블·포트 쪽 신호)`] : [])] });

        if (serious.length) {
          anySerious = true;
          addDiagnosis("high", `${label}: 디스크 자체의 이상 신호가 있습니다`, `${serious.join(", ")}. ${item.type === "NVMe" || item.type === "SATA SSD" ? "SSD" : "디스크"} 내부의 물리적 손상이나 수명 소진 신호라서 케이블·설정으로 해결되지 않습니다. 중요한 자료를 먼저 다른 저장장치로 백업하고, 교체를 준비하세요.${cautions.length ? ` 함께 관찰된 항목: ${cautions.join(", ")}.` : ""}`, "high");
          addAlert("high", `${label} 확인 필요`, `${serious.join(", ")} — 물리적 손상 또는 수명 소진 신호입니다.`);
          addItem(parts, `${item.model} 교체 준비와 자료 백업`);
          addItem(steps, `${item.model}의 자료를 먼저 백업하고 제조사 진단 도구로 정밀 검사`);
          addItem(software, "디스크 제조사 진단 도구(SeaTools, WD Dashboard, Samsung Magician 등)");
          addItem(focus, "디스크 SMART 오류와 백업");
        } else if (cautions.length) {
          addDiagnosis("medium", `${label}: 경과를 지켜볼 항목이 있습니다`, `${cautions.join(", ")}. 지금 고장을 뜻하지는 않지만 수치가 계속 오르는지 다음 점검 때 다시 비교하세요. 중요한 자료는 별도 백업을 유지하세요.`, "verify");
          addItem(steps, `${item.model}의 SMART 수치를 나중에 다시 저장해 증가 여부 비교`);
          addItem(focus, "저장장치 온도·SMART 수치 추이");
          if (hot) {
            addItem(parts, "저장장치 방열과 통풍(M.2 방열판, 케이스 팬)");
            if (item.type === "NVMe") addItem(parts, "NVMe SSD가 그래픽카드 아래 슬롯이면 CPU와 그래픽카드 사이 M.2 슬롯으로 이동(CPU 쿨러 간섭·SATA 포트 공유 여부 확인 후)");
            if (item.type === "HDD") {
              addItem(parts, "HDD 위치(케이스 앞 흡기 팬이 닿는 앞쪽 베이)와 드라이브 사이 간격");
              addItem(steps, `${item.model}을(를) 앞쪽 흡기 팬 앞 베이로 옮기거나 드라이브 사이를 띄운 뒤 온도 재확인`);
            }
          }
        }
        if (crcOnly) {
          addDiagnosis("medium", `${label}: 인터페이스 CRC 오류가 기록되었습니다`, `UltraDMA CRC 오류 ${item.crc}건입니다. 이 값은 디스크가 아니라 SATA 케이블·포트·전원 접촉에서 데이터가 깨졌을 때 오르는 누적값이라 디스크 고장 근거가 아닙니다. 케이블을 교체하거나 다른 SATA 포트로 옮긴 뒤 값이 더 늘어나는지 확인하세요(누적값은 줄지 않습니다).`, "verify");
          addItem(parts, "SATA 데이터 케이블과 포트");
          addItem(focus, "SATA 케이블·포트 연결");
          addItem(steps, `${item.model}의 SATA 케이블 교체 후 CRC 값이 증가하는지 확인`);
        }
        if (!serious.length && !cautions.length && !crcOnly) cleanDisks.push({ item, evidence });
        else if (evidence.length && !serious.length) addDiagnosis("low", `${label}: ${evidence[0]}`, `${evidence.join(", ")}. 이 로그만으로 디스크 이상을 의심할 근거는 부족합니다.`, "low");
      });
      lastDiskVerdicts = diskVerdicts;
      if (cleanDisks.length) {
        addDiagnosis("info", cleanDisks.length === cdiDisks.length ? "SMART 지표에서 이상이 보이지 않습니다" : `저장장치 ${cleanDisks.map(({ item }) => item.index).join(", ")}은 SMART 지표에 이상이 없습니다`, `${cleanDisks.map(({ item, evidence }) => `${item.model}${evidence.length ? `(참고: ${evidence.join(", ")})` : ""}`).join(", ")}: 건강 상태와 주요 SMART 항목(재할당·대기 섹터, 미디어 오류, 수명)이 정상 범위입니다. 저장장치가 원인이라는 근거는 이 로그에 없으므로, 증상이 계속되면 이벤트 뷰어의 disk·stornvme·Ntfs 오류와 다른 부품을 확인하세요.`);
      }
      if (!anySerious) {
        addItem(steps, "증상이 저장장치와 관련 있다면 이벤트 뷰어의 disk·stornvme·Ntfs 오류와 시각을 대조");
      }
    }
    if (sys) {
      const refDate = sys.reportDate || new Date();
      const yearsSince = (date) => (refDate - date) / (365.25 * 24 * 3600 * 1000);
      const gb = (value) => `${Number.isInteger(value) ? value : value.toFixed(1)}GB`;

      // 설치한 메모리 대비 OS가 실제 쓰는 용량
      if (sys.installedGB && sys.usableGB && sys.installedGB >= 2 && sys.usableGB < sys.installedGB * 0.75) {
        const is32bit = /x86|32[- ]?(?:bit|비트)/i.test(`${sys.systemType || ""} ${sys.os || ""}`) && !/64/.test(`${sys.systemType || ""} ${sys.os || ""}`);
        if (is32bit) {
          addDiagnosis("medium", "32비트 Windows라 메모리를 다 쓰지 못합니다", `설치된 ${gb(sys.installedGB)} 중 ${gb(sys.usableGB)}만 사용 가능합니다. 32비트 Windows는 약 4GB까지만 인식하므로 고장이 아니라 OS 제한입니다. 64비트 Windows로 다시 설치해야 전체 메모리를 쓸 수 있습니다.`, "high");
          addItem(steps, "64비트 Windows 재설치 가능 여부 확인");
        } else {
          addDiagnosis("high", "설치된 메모리 일부를 Windows가 인식하지 못합니다", `설치된 ${gb(sys.installedGB)} 중 ${gb(sys.usableGB)}만 사용 가능합니다(${Math.round((sys.usableGB / sys.installedGB) * 100)}%). 내장 그래픽이 예약하는 몫은 보통 이보다 훨씬 작습니다. 메모리 모듈 하나가 인식되지 않거나(접촉 불량·슬롯 문제), BIOS의 메모리 매핑/최대 메모리 설정 문제일 수 있습니다.`, "verify");
          addItem(parts, "메모리(RAM) 모듈과 DIMM 슬롯");
          addItem(settings, "BIOS 메모리 인식 용량과 Memory Remap 설정");
          addItem(steps, "메모리를 한 개씩 꽂아 각각 정상 인식되는지, 슬롯을 바꿔도 같은지 확인");
          addItem(steps, "모듈이 2개라면 메인보드 설명서가 권장하는 슬롯(4슬롯 보드는 보통 A2·B2, 즉 CPU 소켓 기준 두 번째·네 번째 슬롯이지만 보드마다 다르니 설명서 기준)에 꽂혀 있는지, 딸깍 소리가 나도록 끝까지 눌렀는지 확인");
          addItem(focus, "메모리 인식 용량");
        }
      }

      // 그래픽
      sys.gpus.forEach((item) => {
        if (/basic display|기본 디스플레이|basic render|기본 렌더/i.test(item.name)) {
          addDiagnosis("high", "그래픽카드 전용 드라이버가 설치되지 않았습니다", `${item.name}로 잡혀 있습니다. 그래픽카드가 Windows 기본 드라이버로만 동작하는 상태라 해상도·성능이 제한되고, 카드가 아예 인식되지 않을 때도 이렇게 보입니다. 장치 관리자에서 디스플레이 어댑터 상태를 확인하고 제조사 드라이버를 설치하세요. 설치 후에도 같으면 카드 장착·보조전원·슬롯을 점검하세요.`, "verify");
          addItem(parts, "그래픽카드 장착 상태와 보조전원");
          addItem(software, "그래픽 제조사 최신 드라이버(DDU로 정리 후 설치)");
          addItem(focus, "그래픽 드라이버 설치 상태");
        } else if (item.driverDate && yearsSince(item.driverDate) >= 2) {
          addDiagnosis("low", `${item.name} 드라이버가 ${Math.floor(yearsSince(item.driverDate))}년 넘게 갱신되지 않았습니다`, `드라이버 날짜는 ${formatDate(item.driverDate)}입니다. 오래된 드라이버가 곧 고장은 아니지만, 최신 게임의 화면 깨짐·재시작 같은 증상이 있으면 제조사 최신 드라이버로 깨끗하게 다시 설치해 보세요.`, "low");
          addItem(software, "그래픽 드라이버 최신 버전 확인");
        }
      });
      const activeGpus = sys.gpus.filter((item) => item.mode && !/unknown|알 수 없음/i.test(item.mode));
      const idleDiscrete = sys.gpus.filter((item) => /geforce|radeon rx|radeon pro|\barc\b|quadro|rtx|gtx/i.test(item.name) && item.mode !== undefined && /unknown|알 수 없음/i.test(item.mode));
      if (sys.gpus.length >= 2 && idleDiscrete.length && activeGpus.some((item) => !idleDiscrete.includes(item))) {
        addDiagnosis("medium", "외장 그래픽카드에 모니터가 연결되어 있지 않은 것으로 보입니다", `화면 모드가 켜진 어댑터는 ${activeGpus.map((item) => item.name).join(", ")}이고 ${idleDiscrete.map((item) => item.name).join(", ")}는 출력이 없습니다. 모니터 케이블이 그래픽카드가 아니라 메인보드 뒷면 포트에 꽂혀 있으면 게임 성능이 낮게 나옵니다. 케이블을 그래픽카드 포트로 옮겨 보세요.`, "verify");
        addItem(steps, "모니터 케이블이 그래픽카드 출력 포트에 연결되어 있는지 확인");
        addItem(focus, "모니터 케이블 연결 위치");
      }

      // dxdiag Notes: "문제 없음"이 아닌 항목
      const noteProblems = sys.notes.filter((note) => !/no problems found|문제가 없|문제를 찾|문제가 발견되지/i.test(note.text));
      noteProblems.forEach((note) => {
        const unsigned = /not digitally signed|디지털 서명/i.test(note.text);
        addDiagnosis("medium", `dxdiag가 ${note.tab}에서 문제를 보고했습니다`, `${note.text}${unsigned ? " 서명되지 않은 드라이버 파일은 수동으로 복사했거나 변조된 경우, 또는 오래된 드라이버 잔재일 때 나타납니다. 제조사 드라이버를 깨끗하게 다시 설치하세요." : ""}`, "verify");
        addItem(software, "그래픽/사운드 드라이버 제거 후 제조사 최신 버전 재설치");
        addItem(steps, `dxdiag ${note.tab} 항목의 문제 파일·드라이버 재설치`);
      });

      // 부팅 방식·보안 부팅·BIOS 날짜
      const legacy = /legacy|레거시|csm/i.test(sys.biosMode || "");
      if (legacy) {
        addDiagnosis("low", "BIOS 모드가 레거시(CSM)입니다", `${sys.build && sys.build >= 22000 ? "Windows 11은 원래 UEFI 부팅이 필요합니다. " : ""}레거시 모드에서는 Secure Boot·TPM을 요구하는 게임과 기능(VALORANT, Battlefield 등)이 실행되지 않을 수 있습니다. 디스크가 GPT라면 데이터 손실 없이 UEFI로 전환할 수 있고, MBR 디스크는 mbr2gpt 변환이 필요합니다.`, "low");
        addItem(settings, "BIOS 부팅 모드(UEFI)와 CSM");
      }
      if (/^(off|꺼짐|disabled|사용 안 함)/i.test((sys.secureBoot || "").trim()) && !legacy) {
        addDiagnosis("low", "Secure Boot가 꺼져 있습니다", "UEFI 모드인데 Secure Boot만 꺼진 상태입니다. 고장은 아니지만 Secure Boot를 요구하는 게임·보안 기능은 이 설정을 켜야 동작합니다. 켠 뒤 부팅되지 않으면 기존 설정으로 되돌리세요.", "low");
        addItem(settings, "BIOS의 Secure Boot 설정");
      }
      const biosDate = parseSystemDate((sys.bios || "").split(/[,\s]/).slice(-3).join(" ")) || parseSystemDate((sys.bios || "").match(/date:\s*([\d/.-]+)/i)?.[1]);
      if (biosDate && yearsSince(biosDate) >= 3) {
        addDiagnosis("low", `BIOS가 ${Math.floor(yearsSince(biosDate))}년 넘게 갱신되지 않았습니다`, `BIOS 날짜는 ${formatDate(biosDate)}입니다. 메모리 호환성·PCIe 안정성·CPU 지원 패치는 BIOS 업데이트로 나옵니다. 재부팅·화면 꺼짐 같은 원인 불명 증상이 있으면 제조사 최신 BIOS와 변경 내역을 확인하세요. 업데이트 도중 전원이 끊기면 부팅 불가가 될 수 있어 안정적인 전원에서 진행해야 합니다.`, "low");
        addItem(settings, "메인보드 제조사 최신 BIOS 확인");
      }

      // 문제 장치(장치 관리자 오류 코드)
      if (sys.problemDevices.length) {
        const gpuVendors = /VEN_10DE|VEN_1002|VEN_8086&DEV_(?:56|4[5-9])/i;
        const describe = (device) => `${device.name}${device.code ? ` (코드 ${device.code}${DEVICE_ERROR_CODES[device.code] ? `: ${DEVICE_ERROR_CODES[device.code]}` : ""})` : ""}`;
        const gpuFault = sys.problemDevices.filter((device) => device.code === 43 && gpuVendors.test(device.pnp));
        const usbFault = sys.problemDevices.filter((device) => /^USB\\/i.test(device.pnp) || /usb/i.test(device.name));
        const others = sys.problemDevices.filter((device) => !gpuFault.includes(device));
        if (gpuFault.length) {
          addDiagnosis("high", "그래픽카드가 오류 코드 43으로 중지되었습니다", `${gpuFault.map(describe).join(", ")}. 드라이버 문제일 수도 있지만 카드 접촉·보조전원·슬롯·카드 자체 불량에서도 나타나는 코드입니다. 드라이버를 깨끗하게 재설치해도 같으면 다른 슬롯이나 다른 카드로 교차 확인하세요.`, "verify");
          addItem(parts, "그래픽카드, 보조전원 케이블, PCIe 슬롯");
        }
        if (others.length) {
          addDiagnosis(others.some((device) => device.code === 43) ? "high" : "medium", `장치 관리자에 오류가 있는 장치가 ${others.length}개 있습니다`, `${others.map(describe).join(" · ")}. 오류 코드를 기준으로 드라이버 설치 여부와 장치·포트 자체의 문제를 먼저 나눠 보세요.`, "verify");
        }
        if (usbFault.length) {
          addItem(parts, "USB 포트와 연결된 장치·케이블");
          addItem(steps, "문제 USB 장치를 뽑고 다른 포트(메인보드 뒷면)에 다시 꽂아 재현 확인");
          addLink("USB 장치 인식 문제", "hardware-usb-not-detected.html");
        }
        if (sys.problemDevices.some((device) => device.code === 28 || device.code === 31)) {
          addItem(software, "메인보드·칩셋 드라이버 설치(제조사 사이트)");
          addItem(steps, "장치 관리자에서 노란 느낌표 장치의 하드웨어 ID로 필요한 드라이버 확인");
        }
        addItem(focus, "장치 관리자 오류 코드");
      }
    }

    if (source.key === "hwinfo") {
      const thermalMetrics = hwinMetrics.filter((metric) => ["cpuTemp", "gpuTemp", "gpuHotspot", "vrmTemp", "diskTemp", "hddTemp", "mbTemp", "chipsetTemp"].includes(metric.key));
      const hotMetrics = thermalMetrics.filter((metric) => metric.status === "high");
      const warmMetrics = thermalMetrics.filter((metric) => metric.status === "medium");
      // 저장장치(SSD/HDD) 온도는 CPU 쿨러·써멀구리스와 무관하므로 CPU/GPU/VRM 발열 판정에 섞지 않는다.
      const isStorageTemp = (metric) => metric.key === "diskTemp" || metric.key === "hddTemp";
      const storageHot = hotMetrics.filter(isStorageTemp);
      const otherHot = hotMetrics.filter((metric) => !isStorageTemp(metric));
      const otherWarm = warmMetrics.filter((metric) => !isStorageTemp(metric));
      const otherThermal = thermalMetrics.filter((metric) => !isStorageTemp(metric));
      const cleanHeader = (header) => String(header || "").replace(/\s*\[[^\]]*\]\s*$/, "");
      if (storageHot.length) {
        const cpuMetric = hwinMetrics.find((metric) => metric.key === "cpuTemp");
        const isHddMetric = (metric) => metric.key === "hddTemp" || looksLikeHdd(metric.sourceName);
        const describeDrive = (list) => list.map((metric) => {
          const who = metric.sourceName ? `${metric.sourceName}의 "${cleanHeader(metric.header)}"` : `"${cleanHeader(metric.header)}"`;
          const others = (metric.siblings || []).map((item) => `"${cleanHeader(item.header)}" 최대 ${item.max.toFixed(1)}°C`).join(", ");
          return `${who} 최대 ${metric.max.toFixed(1)}°C·평균 ${metric.average.toFixed(1)}°C${metric.sustainedSeconds ? `(기준 이상 약 ${Math.round(metric.sustainedSeconds)}초)` : ""}${others ? `, 같은 드라이브의 다른 센서: ${others}` : ""}`;
        }).join(" / ");
        const notCpu = `이 값은 CPU 온도가 아니라 저장장치 자체 센서입니다${cpuMetric ? `(같은 로그의 CPU 온도는 최대 ${cpuMetric.max.toFixed(1)}°C)` : ""}.`;
        const hddHot = storageHot.filter(isHddMetric);
        const ssdHot = storageHot.filter((metric) => !isHddMetric(metric));
        if (ssdHot.length) {
          addDiagnosis("medium", "SSD 온도가 높게 기록되었습니다", `${describeDrive(ssdHot)}. ${notCpu} NVMe SSD는 센서가 여러 개이고 컨트롤러 쪽 센서가 종합 온도보다 높게 나오는 것이 흔하니, 드라이브 정격 한계(제조사 사양)와 비교해 보세요. 지속적으로 높다면 M.2 방열판·SSD 앞 공기 흐름을 점검하세요. NVMe SSD가 그래픽카드 아래 슬롯에 꽂혀 있다면(로그만으로는 위치를 알 수 없으니 직접 확인), 카드가 위를 덮어 공기가 정체되고 방열판 높이도 제한되므로 CPU와 그래픽카드 사이의 M.2 슬롯으로 옮겨 장착하는 것을 권장합니다. 옮기기 전에 CPU 쿨러가 그 슬롯 위를 가리지 않는지, 그 슬롯을 쓰면 SATA 포트 등이 비활성화되지 않는지 메인보드 설명서로 확인하세요.`, "verify");
          addItem(parts, "SSD 방열판(M.2 히트싱크)과 SSD 주변 공기 흐름");
          addItem(parts, "NVMe SSD가 그래픽카드 아래 슬롯이면 CPU와 그래픽카드 사이 M.2 슬롯으로 이동(CPU 쿨러 간섭·SATA 포트 공유 여부 확인 후)");
          addItem(steps, "SSD 제조사 도구(예: Samsung Magician)로 드라이브 온도와 정격 한계를 확인");
        }
        if (hddHot.length) {
          addDiagnosis("medium", "HDD 온도가 높게 기록되었습니다", `${describeDrive(hddHot)}. ${notCpu} HDD는 55°C 이상이 오래 이어지면 수명과 오류율에 영향을 줍니다. 케이스 앞 흡기 팬이 바로 닿는 앞쪽 드라이브 베이에 두고, 여러 대를 빽빽하게 쌓았다면 한 칸씩 띄우세요. 그래픽카드·CPU 열이 몰리는 위치나 공기가 정체되는 구석(뒤쪽·위쪽 베이)에 있다면 앞쪽으로 옮기는 것을 권장합니다. 온도가 높은 상태로 오래 썼다면 CrystalDiskInfo로 SMART 상태(재할당·대기 섹터)도 함께 확인하세요.`, "verify");
          addItem(parts, "HDD 위치(케이스 앞 흡기 팬이 닿는 앞쪽 베이)와 드라이브 사이 간격");
          addItem(steps, "HDD를 앞쪽 흡기 팬 앞 베이로 옮기거나 드라이브 사이를 띄운 뒤 온도 재확인");
          addItem(steps, "CrystalDiskInfo로 HDD의 SMART 상태(재할당·대기 섹터)를 함께 확인");
        }
        addItem(focus, "저장장치 온도");
      }
      // 부품마다 원인과 조치가 다르다. CPU 쿨러·써멀구리스 조치를 그래픽카드·전원부·칩셋 발열에
      // 그대로 붙이면 엉뚱한 부품을 뜯게 만든다. 부품 종류별로 진단과 조치를 따로 낸다.
      const heatGroupOf = (metric) => (metric.key === "gpuHotspot" ? "gpuTemp" : metric.key === "mbTemp" ? "chipsetTemp" : metric.key);
      const HEAT_ADVICE = {
        cpuTemp: {
          name: "CPU",
          first: "CPU 쿨러 밀착·팬/펌프 회전",
          detail: () => "CPU 쿨러가 제대로 밀착됐는지(장착 압력, 보호 필름 제거 여부), 써멀구리스가 말라 있지 않은지, CPU 팬·펌프가 정상 회전하는지 확인하세요. 공기 방향도 확인하세요: 케이스 앞·아래 팬은 흡기, 뒤·위 팬은 배기이고, CPU 쿨러 팬은 케이스 앞에서 뒤로 공기를 밀도록(팬 옆면의 화살표 방향) 달려 있어야 합니다. 방향이 거꾸로면 뜨거운 공기가 맴돌아 온도가 오릅니다. BIOS에서 오버클럭·PBO·전력 제한(PPT/PL) 값을 올려 둔 상태라면 기본값으로 돌려 온도를 비교하세요.",
          parts: ["CPU 쿨러 밀착 상태와 써멀구리스", "케이스 흡·배기 팬과 통풍 경로", "CPU 쿨러 팬·케이스 팬의 공기 방향(흡기/배기)"],
          settings: ["CPU 팬 곡선을 기본값으로 재설정", "BIOS의 오버클럭·PBO·전력 제한 설정"],
          steps: ["CPU 쿨러를 분리해 써멀구리스 상태와 접촉면을 확인하고 재장착", "CPU 쿨러 팬과 케이스 팬의 공기 방향(앞·아래 흡기 → 뒤·위 배기)이 맞는지 확인"],
          focus: ["CPU 온도와 CPU 팬/펌프", "CPU 쿨러·써멀구리스"],
        },
        gpuTemp: {
          name: "그래픽카드",
          first: "그래픽카드 팬·방열판 먼지",
          detail: (group) => {
            const core = group.find((metric) => metric.key === "gpuTemp");
            const spot = group.find((metric) => metric.key === "gpuHotspot");
            const gap = core && spot ? spot.max - core.max : null;
            return `그래픽카드 팬이 부하에서 제대로 도는지, 방열판·팬에 먼지가 쌓이지 않았는지 확인하세요. 설치 위치도 확인하세요: 케이스 앞·아래 흡기 팬의 바람이 카드 팬 쪽으로 오는지, 카드 팬 앞을 케이블 뭉치나 다른 카드(옆 슬롯)가 막지 않는지, 수직 장착(라이저)이라면 카드와 유리 패널 사이 간격이 충분한지, 카드 바로 아래 M.2 SSD·저장장치의 열이 카드로 올라가지 않는지 보세요.${gap !== null && gap >= 15 ? ` 핫스팟이 코어보다 ${gap.toFixed(0)}°C 높아 GPU 칩과 방열판 사이(써멀구리스·패드) 접촉 문제일 가능성이 있으니 제조사 A/S나 재도포를 검토하세요.` : ""} 팬 곡선이나 전력 제한(언더볼팅)으로도 온도를 낮출 수 있습니다.`;
          },
          parts: ["그래픽카드 팬·방열판 먼지", "케이스 흡기 팬(그래픽카드 쪽 공기 흐름)과 카드 주변 여유 공간"],
          settings: ["그래픽카드 팬 곡선", "GPU 전력 제한/언더볼팅"],
          steps: ["그래픽카드 팬 회전과 방열판 먼지를 육안으로 확인", "카드 팬 앞을 막는 케이블·옆 슬롯 카드를 정리하고, 케이스 앞·아래 흡기 팬이 카드 쪽으로 오는지 확인"],
          focus: ["그래픽카드 온도와 팬", "그래픽카드 방열판·써멀"],
        },
        vrmTemp: {
          name: "메인보드 전원부(VRM)",
          first: "전원부 방열판·주변 공기 흐름",
          detail: () => "메인보드 전원부(VRM)는 CPU 전력을 공급하는 부품이라 CPU 소비전력이 크거나 오버클럭이면 뜨거워집니다. 전원부 방열판이 있는지, CPU 쿨러 팬·케이스 팬 바람이 소켓 주변에 닿는지 확인하고, BIOS에서 CPU 전력 제한(PPT/PL2)이나 오버클럭을 기본값으로 돌려 비교하세요. 전원부가 과열되면 CPU·GPU 온도가 정상이어도 클럭 저하나 재부팅이 생길 수 있습니다.",
          parts: ["메인보드 전원부(VRM) 방열판과 소켓 주변 공기 흐름"],
          settings: ["BIOS의 CPU 전력 제한(PPT/PL2)과 오버클럭 설정"],
          steps: ["CPU 소켓 주변(전원부)에 공기가 흐르는지 확인하고, 전력 제한을 낮춘 상태에서 온도를 비교"],
          focus: ["메인보드 전원부(VRM) 온도"],
        },
        chipsetTemp: {
          name: "칩셋/메인보드",
          first: "칩셋 방열판·팬과 케이스 통풍",
          detail: () => "칩셋 방열판이나 칩셋 팬(있는 보드)에 먼지가 쌓이지 않았는지, 그래픽카드·M.2 SSD 열이 칩셋 부근에 갇히지 않는지, 케이스 통풍이 충분한지 확인하세요. 칩셋 온도는 단독으로 재부팅을 일으키는 경우가 드물어 다른 신호와 함께 판단하세요.",
          parts: ["칩셋 방열판/팬과 주변 통풍"],
          settings: [],
          steps: ["칩셋 방열판·팬의 먼지와 회전 확인"],
          focus: ["칩셋/메인보드 온도"],
        },
      };
      // CPU 모델의 공식 최대 작동 온도를 아는 경우: 한계 근처는 "정상 부스트일 수도, 냉각 부족일 수도" 있으므로
      // 같은 로그의 다른 기록(쓰로틀링 플래그·부하 중 클럭·저부하 고온)을 함께 적어 판단을 돕는다.
      const cpuKnown = otherThermal.find((metric) => metric.key === "cpuTemp" && metric.limit && metric.status !== "normal");
      const cpuThermalFlag = hwinThrottleEvents.some((event) => event.kind === "thermal" && !/gpu|그래픽/i.test(event.header));
      const cpuClockDrop = hwinThrottleInferences.some((inference) => inference.label === "CPU");
      if (cpuKnown) {
        const over = cpuKnown.max - cpuKnown.limit;
        const lowLoad = Boolean(cpuKnown.lowLoadHot);
        const signs = [
          cpuThermalFlag ? "온도 제한(쓰로틀링) 플래그가 함께 기록됐습니다" : "",
          cpuClockDrop ? "사용률 90% 이상에서 평균 클럭이 관측 최대보다 크게 낮았습니다" : "",
          lowLoad ? "CPU 사용률이 30% 이하인 구간에서도 절반 이상이 한계 근처(10°C 이내)였습니다" : "",
        ].filter(Boolean);
        addDiagnosis(over >= 3 || lowLoad ? "high" : "medium",
          over >= 3 ? "CPU 온도가 이 모델의 공식 한계를 넘었습니다" : over >= -1 ? "CPU가 이 모델의 공식 온도 한계까지 올라갔습니다" : "CPU 온도가 이 모델의 공식 한계에 가깝습니다",
          `${cpuKnown.limitModel}의 제조사 최대 작동 온도는 ${cpuKnown.limit}°C이고, 로그 최대는 ${cpuKnown.max.toFixed(1)}°C·평균 ${cpuKnown.average.toFixed(1)}°C입니다. ${over >= 3 ? "한계를 넘긴 값이므로 냉각 상태와 BIOS의 오버클럭·온도 한계 설정부터 확인하세요." : "무거운 작업 중 한계 근처까지 오르는 것은 정상 부스트 동작일 수 있어, 온도만으로는 냉각 이상을 확정할 수 없습니다."} ${signs.length ? `다만 ${signs.join(", ")}. 쿨러 밀착·써멀구리스·팬/펌프 회전을 먼저 확인하세요.` : "이 로그에서는 CPU 온도 제한 플래그, 부하 중 큰 클럭 저하, 저부하 고온이 확인되지 않았습니다(해당 센서가 기록되지 않았을 수도 있습니다). 예전보다 온도가 올랐거나 대기 중에도 높다면 냉각을 점검하세요."}`,
          over >= 3 || lowLoad ? "high" : "verify");
        addLink("CPU 모델별 최대 허용 온도", "cpu-temperature-limits.html");
      } else if (otherThermal.some((metric) => metric.key === "cpuTemp" && !metric.limit && metric.status !== "normal")) {
        addDiagnosis("info", "CPU 온도는 모델에 따라 판정이 달라집니다", `이 로그의 CPU를 공식 허용 온도와 짝지을 수 없어(이름이 기록되지 않았거나 표에 없는 모델) 일반 기준(주의 85°C, 위험 95°C)을 적용했습니다. 제조사 최대 작동 온도는 모델에 따라 68~110°C로 다르므로, 95°C라도 정상 부스트일 수도 있고 냉각 이상일 수도 있습니다. 아래 "CPU 모델별 최대 허용 온도"에서 내 CPU를 확인하세요. HWiNFO 기록을 정상 종료하면 파일 끝에 CPU 이름이 저장되어 모델 기준으로 판정할 수 있습니다.`);
        addLink("CPU 모델별 최대 허용 온도", "cpu-temperature-limits.html");
      }
      const groupedHot = new Map();
      otherHot.forEach((metric) => {
        const key = heatGroupOf(metric);
        if (!groupedHot.has(key)) groupedHot.set(key, []);
        groupedHot.get(key).push(metric);
      });
      const describeMetric = (metric) => `${metric.label}${metric.sourceName ? `(${metric.sourceName})` : ""} 최대 ${metric.max.toFixed(1)}°C${metric.peakTime ? ` (${metric.peakTime})` : ""}`;
      if (otherHot.length) {
        reportThermalFault = true;
        groupedHot.forEach((group, key) => {
          const advice = HEAT_ADVICE[key] || HEAT_ADVICE.cpuTemp;
          if (group.some((metric) => metric.limit)) addDiagnosis("info", "CPU 냉각 점검 방법", advice.detail(group));
          else addDiagnosis("high", `${advice.name} 발열이 기준을 넘었습니다`, `${group.map(describeMetric).join(", ")}가 감지되었습니다. ${advice.detail(group)} 증상이 발생한 시각과 위 시간을 대조해 보세요.`, "high");
          advice.parts.forEach((value) => addItem(parts, value));
          advice.settings.forEach((value) => addItem(settings, value));
          advice.steps.forEach((value) => addItem(steps, value));
          advice.focus.forEach((value) => addItem(focus, value));
        });
        addItem(steps, `고온 시각(${otherHot[0].peakTime || "위 최댓값 기록 시각"})과 증상(재부팅·다운) 시각을 대조`);
        addItem(steps, "측면 패널을 연 상태로 같은 작업을 재현해 온도 변화를 비교");
      } else if (otherThermal.length && !otherWarm.length) {
        addDiagnosis("low", "로그상 즉시 과열 근거는 낮습니다", `${otherThermal.map((metric) => `${metric.label} 최대 ${metric.max.toFixed(1)}°C`).join(", ")}로 기록되었습니다. 화면 꺼짐이나 재부팅이 계속되면 그래픽 드라이버·전원·WHEA 이벤트를 다음 순서로 확인하세요.`, "verify");
        addItem(steps, "재부팅·화면 꺼짐이 재발하면 이벤트 뷰어의 그래픽 드라이버·전원·WHEA 기록을 시각대로 확인");
      }
      if (otherWarm.length && !otherHot.length) {
        const warmGroups = new Map();
        otherWarm.filter((metric) => !metric.limit).forEach((metric) => {
          const key = heatGroupOf(metric);
          if (!warmGroups.has(key)) warmGroups.set(key, []);
          warmGroups.get(key).push(metric);
        });
        const lines = [...warmGroups.entries()].map(([key, group]) => `${group.map((metric) => `${metric.label} ${metric.max.toFixed(1)}°C`).join(", ")} → 먼저 볼 곳: ${(HEAT_ADVICE[key] || HEAT_ADVICE.cpuTemp).first}`);
        if (lines.length) addDiagnosis("medium", "온도 여유가 크지 않아 재현 조건을 확인하세요", `${lines.join(" / ")}. 같은 작업을 기본 팬 프로필과 측면 패널을 연 상태에서 비교해 냉각 문제인지 분리하세요.`, "verify");
        warmGroups.forEach((group, key) => {
          const advice = HEAT_ADVICE[key] || HEAT_ADVICE.cpuTemp;
          advice.parts.slice(0, 1).forEach((value) => addItem(parts, value));
          advice.focus.slice(0, 1).forEach((value) => addItem(focus, value));
        });
        if (otherWarm.some((metric) => metric.limit)) {
          addItem(parts, HEAT_ADVICE.cpuTemp.parts[0]);
          addItem(focus, HEAT_ADVICE.cpuTemp.focus[0]);
        }
        addItem(settings, "팬 곡선/쿨링 프로필");
        addItem(steps, "같은 작업을 기본 팬 프로필·측면 패널 개방 상태로 재현해 온도 비교");
      }
      // CPU 팬·GPU 팬1/2·케이스 팬은 서로 다른 부품이라 각각 확인해야 한다.
      // 대표 팬 하나만 보면 다른 팬이 죽어도 화면에 안 나타난다.
      const fanMetrics = hwinMetrics.filter((metric) => metric.key === "fan");
      const deadFans = fanMetrics.filter((metric) => metric.zeroSamples > 0 && hwinMaxTemp !== null && hwinMaxTemp >= 70);
      if (deadFans.length) {
        const detail = deadFans.map((metric) => {
          const zeroRatio = metric.samples ? Math.round((metric.zeroSamples / metric.samples) * 100) : 0;
          return `${metric.header} ${zeroRatio}%`;
        }).join(" · ");
        const worstRatio = Math.max(...deadFans.map((metric) => (metric.samples ? metric.zeroSamples / metric.samples : 0)));
        addDiagnosis(worstRatio >= 0.8 ? "high" : "medium", "팬 회전 신호를 실제 상태와 대조하세요", `온도는 ${hwinMaxTemp.toFixed(1)}°C까지 올라갔는데 다음 팬 기록이 0 RPM을 반복했습니다: ${detail}. 팬 헤더 연결·팬 모드·센서 선택 오류를 실제 회전 상태와 대조하세요. 0 RPM이 항상 고장을 뜻하지는 않습니다(펌프리스 모드 등).`, worstRatio >= 0.8 ? "high" : "verify");
        addItem(parts, "팬 헤더 연결과 팬 케이블");
        addItem(settings, "팬 회전 감지 방식(펌프리스 모드 등)");
        addItem(steps, "고온 구간 시각에 해당 팬이 실제로 도는지 육안으로 확인");
        addItem(focus, "CPU/GPU 온도와 팬 속도");
      }
      // PSU/12V 레일 새그: 게임 중 GPU 부하 스파이크로 12V가 ATX 규격 밖으로
      // 순간 처지면 재부팅으로 직결된다. 평균은 정상으로 보여도 최솟값이
      // 위험 구간에 들어간 순간이 있었는지가 핵심이라 min 기준으로 판정한다.
      const railMetrics = hwinMetrics.filter((metric) => ["psuMain12v", "psuMain5v", "gpu12vInput", "gpu8pinInput"].includes(metric.key));
      const sagRails = railMetrics.filter((metric) => metric.status !== "normal");
      if (sagRails.length) {
        reportVoltageSagFault = sagRails.some((metric) => metric.status === "high");
        addDiagnosis(reportVoltageSagFault ? "high" : "medium", "전원 레일 전압이 규격 밖으로 처진 구간이 있습니다", `${sagRails.map((metric) => `${metric.label} 최소 ${metric.min.toFixed(3)}V`).join(", ")}로 관측되었습니다(ATX 규격 기준 12V는 11.4V, 5V는 4.75V 이하면 주의). 부하 스파이크 때 PSU가 규정 전압을 못 버티고 있다는 신호로, 파워서플라이 노후화·케이블 접촉 불량·용량 부족을 우선 의심하세요. 이 순간이 재부팅 시각과 겹치는지 확인해 보세요.`, reportVoltageSagFault ? "high" : "verify");
        addItem(parts, "전원공급장치(PSU)");
        addItem(parts, "PCIe 보조전원 케이블과 커넥터");
        addItem(steps, "전압 처짐 시각과 재부팅·다운 시각을 대조");
        addItem(steps, "가능하다면 여유 있는 다른 PSU로 교차 테스트");
        addItem(focus, "PSU 12V/5V 전압 안정성");
        // 같은 파워의 12V를 보드는 낮게, 그래픽카드 입력은 정상으로 읽으면 파워 출력보다 보드 쪽(센서·12V 경로)일 수 있다.
        const boardRail = railMetrics.find((metric) => metric.key === "psuMain12v");
        const gpuRail = railMetrics.find((metric) => metric.key === "gpu12vInput");
        if (boardRail && gpuRail && gpuRail.status === "normal" && Number.isFinite(boardRail.average) && Number.isFinite(gpuRail.average) && gpuRail.average - boardRail.average >= 0.5) {
          addDiagnosis("info", "보드 +12V만 낮게 읽힙니다 — 파워보다 보드 쪽을 먼저 보세요", `같은 파워에서 나온 12V인데 그래픽카드 입력은 평균 ${gpuRail.average.toFixed(2)}V로 정상이고 보드 +12V는 평균 ${boardRail.average.toFixed(2)}V로 ${(gpuRail.average - boardRail.average).toFixed(1)}V 낮습니다. 파워 출력이 처진 것이라면 두 값이 함께 낮아야 하므로, 보드의 12V 경로(24핀·CPU 전원 커넥터 접촉, 보드 전원부)나 보드 센서 쪽일 가능성이 있습니다. 보드 센서는 오차가 커서 단독 근거로 쓰지 말고, 다른 부품에서도 증상이 반복되는지와 함께 판단하세요(단일 PC 관찰 기반).`);
          addItem(parts, "메인보드 전원부·24핀/CPU 전원 커넥터");
        }
      }
      const powerMetrics = hwinMetrics.filter((metric) => ["cpuPower", "gpuPower"].includes(metric.key));
      if (powerMetrics.length) {
        addDiagnosis("info", "전력 수치는 부하 비교용으로 해석하세요", `${powerMetrics.map((metric) => `${metric.label} 최대 ${metric.max.toFixed(1)}W`).join(", ")}가 기록됐습니다. PSU 고장을 확정하려면 게임 전환·부하 순간의 화면 꺼짐 시각과 12V 전압, Kernel-Power/WHEA 기록을 함께 비교하세요.`, "low");
      }
      // GPU Perf Cap 사유는 종류에 따라 심각도가 다르다. "신뢰성/최대 작동 전압"
      // 한계는 정상 부스트 동작 중에도 거의 항상 걸려 있어 그 자체로는 고장의
      // 증거가 아니다 — 이걸 구분하지 않으면 정상적인 로그에도 매번 "높음"
      // 경고가 떠서 실제 이상 신호와 구별이 안 된다.
      const limitThrottle = hwinThrottleEvents.filter((event) => event.kind === "power" || event.kind === "thermal");
      const meaningfulThrottle = limitThrottle.filter((event) => !event.transient);
      const transientThrottle = limitThrottle.filter((event) => event.transient);
      const benignThrottle = hwinThrottleEvents.filter((event) => event.kind === "benign-voltage-cap");
      if (meaningfulThrottle.length) {
        // 전력 제한은 설계된 동작이라 단독으로는 고장 신호가 아니다. 온도 제한이 함께 있을 때만 "높음"으로 둔다.
        const powerOnly = meaningfulThrottle.every((event) => event.kind === "power");
        addDiagnosis(powerOnly ? "info" : "high", "전력/온도 제한으로 인한 쓰로틀링이 기록되었습니다", `${meaningfulThrottle.map((event) => `${event.header} ${event.activeCount}회(${Math.round(event.ratio * 100)}%)${event.firstTime ? `, 최초 ${event.firstTime}` : ""}`).join(" · ")}. ${powerOnly ? "전력 제한에만 걸린 구간입니다. 설정된 전력 상한에 맞춘 정상 동작인 경우가 많아 고장 신호로 보지 않습니다. 성능이 아쉬울 때 전력 제한 설정을 확인하세요." : "로그 자체가 온도 제한에 걸렸다고 기록한 구간입니다 — 발열을 먼저 확인하세요."}`, powerOnly ? "low" : "high");
        addItem(parts, "CPU/GPU 쿨러와 통풍");
        addItem(settings, "전력 제한(PL1/PL2) 또는 고성능 모드");
        addItem(software, "오버클럭/튜닝 프로그램 확인 후 제거하고 재현");
        addItem(steps, "쓰로틀링 발생 시각과 온도·전압 기록을 대조");
        addItem(focus, "쓰로틀링과 전력 제한");
      } else if (hwinThrottleInferences.length) {
        addDiagnosis("medium", "부하 중 클럭 저하가 감지됩니다", `${hwinThrottleInferences.map((inference) => `${inference.label} 사용률 90% 이상 구간(${inference.sampleCount}개 샘플) 평균 클럭 ${Math.round(inference.avgHighLoadClock)}MHz, 관측 최대 ${Math.round(inference.maxClock)}MHz의 ${Math.round(inference.ratio * 100)}%`).join(" · ")}. 이 로그에는 명시적 쓰로틀링 플래그가 없지만, 전력 제한(PL1/PL2)이나 온도 제한에 걸려 부하 중에도 클럭을 못 올리는 상태일 수 있습니다.`, "verify");
        addItem(settings, "전력 제한(PL1/PL2) 설정값 확인");
        addItem(software, "오버클럭/튜닝 프로그램 확인 후 제거하고 재현");
        addItem(steps, "같은 부하로 HWiNFO 로깅을 다시 켜고 쓰로틀링 플래그가 뜨는지 재확인");
        addItem(focus, "쓰로틀링과 전력 제한");
      }
      if (transientThrottle.length && !meaningfulThrottle.length) {
        addDiagnosis("info", "전력·온도 제한 플래그는 순간적으로만 켜졌습니다", `${transientThrottle.map((event) => `${event.header} ${event.activeCount}회(최장 연속 ${event.longestRun}줄)${event.firstTime ? `, 최초 ${event.firstTime}` : ""}`).join(" · ")}. 기록 내내 이어진 구간 없이 떨어진 한두 줄에서만 켜졌습니다. 센서가 상태가 바뀌는 순간에 잠깐 찍는 값일 가능성이 높아 쓰로틀링이나 파워(PSU) 문제의 근거로 보지 않습니다.`, "low");
      }
      if (benignThrottle.length && !meaningfulThrottle.length) {
        addDiagnosis("info", "GPU 전압 상한은 정상 부스트 동작일 가능성이 높습니다", `${benignThrottle.map((event) => `${event.header} ${Math.round(event.ratio * 100)}%`).join(" · ")} 구간에서 활성화되었습니다. 이는 NVIDIA/AMD 부스트 알고리즘이 신뢰성 전압·최대 작동 전압 상한에 걸어두는 정상적인 동작으로, 대부분의 정상 카드에서도 항상 관측됩니다. 전력 소비·온도 제한 사유가 함께 뜨지 않는 한 단독으로는 고장 근거로 보기 어렵습니다.`, "low");
      }
      const storageAndLinkSignals = (hwinData.hardwareSignals || []).filter((signal) =>
        signal.kind === "smart" ? signal.max > 0 : signal.kind === "pcie" && signal.total > 0);
      if (storageAndLinkSignals.length) {
        const detail = storageAndLinkSignals.map((signal) => [signal.source, signal.header,
          signal.kind === "smart" ? "경고 관측" : `기록 중 +${signal.total}`].filter(Boolean).join(" · ")).join(" / ");
        addDiagnosis("medium", "저장장치 또는 PCIe 오류 신호가 기록되었습니다",
          `${detail}. 사건 시각의 저장장치·WHEA 이벤트와 대조하세요.`, "verify");
      }
      if (hwinPmicEvents.length) {
        addDiagnosis("high", "메모리(DIMM) 전원부 과전압/저전압이 기록되었습니다", `${hwinPmicEvents.map((event) => `${event.header}${event.firstTime ? ` (최초 ${event.firstTime})` : ""}`).join(" · ")}. RAM 전원 관리 칩(PMIC)이 전압 이상을 감지했다는 뜻으로, 메모리 모듈 불량·XMP/EXPO 오버클럭 불안정·메인보드 DIMM 전원부 문제를 우선 의심하세요.`, "high");
        addItem(parts, "메모리(RAM) 모듈");
        addItem(parts, "메인보드 DIMM 전원부");
        addItem(settings, "XMP/EXPO 해제 후 기본 클럭으로 재현");
        addItem(steps, "메모리 재장착 또는 슬롯 교차 장착 후 재현 여부 확인");
        addItem(focus, "메모리(DIMM) 전원부 안정성");
      }
      const physicalMemoryMetric = hwinMetrics.find((metric) => metric.key === "physicalMemoryLoad");
      if (physicalMemoryMetric && physicalMemoryMetric.status !== "normal") {
        addDiagnosis("medium", "물리 메모리 사용량이 높게 관측되었습니다", `물리 메모리 사용량이 최대 ${physicalMemoryMetric.max.toFixed(1)}%까지 올라갔습니다(평균 ${physicalMemoryMetric.average.toFixed(1)}%). 재부팅을 직접 유발하지는 않지만 메모리 부족으로 인한 응답 없음·강제 종료·페이지 파일 부하와 함께 나타나는 경우가 많아 작업 관리자에서 게임 실행 중 사용률을 다시 확인해 보세요.`, "verify");
        addItem(steps, "게임·작업 실행 중 작업 관리자에서 메모리 사용률 재확인");
      }
      if (hwinQuality?.droppedRows) {
        addDiagnosis("medium", "일부 로그 행을 읽지 못했습니다", `전체 ${hwinQuality.dataRows}개 데이터 행 중 ${hwinQuality.droppedRows}개가 열 수 부족으로 제외되었습니다. 원본 CSV를 다시 저장하거나 문제가 재현된 짧은 구간만 내보내 결과를 비교하세요.`);
      }
      if (hwinQuality?.columnChange) {
        const cc = hwinQuality.columnChange;
        const more = cc.to > cc.from;
        addDiagnosis("medium", "센서 구성이 기록 중에 바뀌었습니다", `${cc.atText ? `${cc.atText}부터 ` : ""}행의 열 수가 ${cc.from}개에서 ${cc.to}개로 바뀌었습니다(${cc.changedRows.toLocaleString()}개 행). ${more ? `새로 잡힌 센서 ${cc.to - cc.from}개는 헤더에 이름이 없어 분석에서 제외했습니다.` : "일부 센서 값이 빠진 행입니다."} 기존 센서 값은 그대로 분석했지만, 기록 중 장치가 연결·분리됐을 수 있으니 이 시각 전후의 결과는 주의해서 보세요. HWiNFO 기록을 새로 시작하면 헤더가 다시 만들어집니다.`);
      }
      if (hwinQuality?.gapCount) {
        addDiagnosis("medium", "센서 기록에 시간 공백이 있습니다", `기록 간격이 평소보다 크게 벌어진 구간이 ${hwinQuality.gapCount}개 있습니다. 화면 꺼짐이나 재부팅 시각이 이 공백과 겹치면 로그만으로는 원인을 확정하기 어렵습니다. 공백이 꺼짐이 아니라 Windows가 시계를 갑자기 맞춘 것(NTP 시간 동기화, 이벤트 로그 Kernel-General 1)일 수도 있으니, 이벤트 로그를 함께 올려 같은 시각에 시계 변경 기록이 있는지 확인하세요.`);
      }
      const sustainedHot = otherThermal.filter((metric) => metric.sustainedSeconds >= 30 && !metric.limit);
      if (sustainedHot.length) {
        addDiagnosis("high", "고온이 순간 피크가 아니라 지속되었습니다", `${sustainedHot.map((metric) => `${metric.label} 약 ${Math.round(metric.sustainedSeconds)}초 이상`).join(", ")} 임계 구간이 이어졌습니다. 순간 스파이크가 아니라 방열이 계속 부족한 상태이므로, 위 부품별 점검(${[...new Set(sustainedHot.map((metric) => (HEAT_ADVICE[heatGroupOf(metric)] || HEAT_ADVICE.cpuTemp).first))].join(" · ")})을 우선하세요.`, "high");
      }
      // 재부팅으로 로그가 끊긴 경우, 원인이 서서히 진행되는 발열/전력 문제라면
      // 종료 직전 값이 평소보다 높게 나오는 경향이 있다. 반대로 온도·전압·전력이
      // 끝까지 평범한 값으로 유지되다가 로그만 뚝 끊겼다면, 이는 점진적 열화가
      // 아니라 "순간적인 전원 차단(하드 리셋)"에 더 가까운 패턴이다. 이 구분은
      // 기존 코드에 전혀 없었고, 게임 중 재부팅 문의에서 특히 유용하다.
      // HWiNFO는 로깅을 정상적으로 멈추면 파일 끝에 헤더·센서 출처 행을 덧붙인다. 그 행이 있으면 사용자가
      // 직접 멈춘 것이라 "재부팅·전원 차단으로 갑자기 끊겼다"고 해석하면 안 된다.
      if (hwinQuality?.footerRows > 0) {
        addDiagnosis("info", "로그가 정상적으로 종료 저장되었습니다", "파일 끝에 HWiNFO가 로깅을 정상 종료할 때 덧붙이는 센서 출처 행이 있습니다. 재부팅이나 전원 차단으로 로그가 끊긴 것이 아니라 사용자가 로깅을 멈춘 것이므로, 이 로그의 마지막 시각을 '증상이 난 시각'으로 해석하지 마세요. 증상이 난 순간을 담으려면 증상이 재현될 때까지 로깅을 켜 둔 채로 두세요.");
      }
      if (!(hwinQuality?.footerRows > 0) && hwinQuality?.durationSeconds >= 60 && !otherHot.length && !meaningfulThrottle.length && !hwinPmicEvents.length && !sagRails.length) {
        const tailNormal = otherThermal.every((metric) => metric.lastNormal !== false);
        if (tailNormal && otherThermal.length) {
          const tailSummary = otherThermal.map((metric) => `${metric.label} 종료 직전 평균 ${metric.lastAverage.toFixed(1)}°C`).join(", ");
          reportAbruptNormalEnd = true;
          addDiagnosis("medium", "온도·전력이 정상 범위인 채로 로그가 끊겼습니다", `${tailSummary} 등 종료 직전까지 특별한 상승 추세 없이 로그가 갑자기 끝났습니다(마지막 기록 ${hwinQuality.endTime ? new Date(hwinQuality.endTime).toLocaleString("ko-KR") : "확인 불가"}). 서서히 진행되는 발열·전력 부족보다 파워서플라이·전원 케이블·커넥터 접촉 불량, GPU 보조전원의 순간 전류 스파이크 같은 "순간 전원 차단" 쪽 가능성이 더 큽니다. 이벤트 뷰어의 Kernel-Power(ID 41), WHEA-Logger 항목을 같은 시각대에 대조해 보세요. 같은 시각에 Kernel-Power(ID 41)만 단독으로 있다면 전원 공급이 순간적으로 끊겼을 가능성이 크므로 PSU·전원 케이블·콘센트 접촉을 먼저 의심하고, WHEA-Logger(특히 ID 18·20처럼 "수정 불가/치명적" 오류)까지 같은 시각에 함께 기록되어 있다면 CPU·메모리·PCIe 레벨의 하드웨어 오류가 원인일 가능성이 높으므로 오버클럭·XMP/EXPO 설정 해제, 메모리 재장착, CPU 소켓 접촉 상태를 우선 점검하세요.`, "verify");
          addItem(parts, "전원공급장치(PSU)");
          addItem(parts, "전원 케이블과 커넥터 접촉");
          addItem(steps, "전원 케이블 재체결 및 다른 콘센트/멀티탭으로 교차 확인");
          addItem(steps, "이벤트 뷰어에서 로그 종료 시각과 같은 시각에 Kernel-Power(ID 41) 단독인지, WHEA-Logger가 함께 있는지 확인");
          addItem(steps, "WHEA-Logger가 함께 있다면 오버클럭·XMP/EXPO 해제 후 재현, 메모리 재장착으로 하드웨어 오류 여부 분리");
          addLink("Kernel-Power 41 원인과 점검", "event-kernel-power-41.html");
          addLink("WHEA-Logger 18 원인과 점검", "event-whea-logger-18.html");
          addLink("WHEA-Logger 20 원인과 점검", "event-whea-logger-20.html");
          addItem(focus, "전원 공급 안정성(PSU·케이블·콘센트)");
        }
      }
      if (!hwinMetrics.length) {
        addDiagnosis("medium", "HWiNFO 센서 열을 읽지 못했습니다", "붙여넣은 내용에 센서 헤더와 시간별 값이 없거나 화면 복사 형식일 수 있습니다. Sensors-only에서 CSV 로깅을 켠 뒤 문제가 재현된 구간을 다시 올려 주세요.");
        addItem(steps, "Sensors-only 모드에서 CSV 로깅을 켠 뒤 문제가 재현된 구간을 다시 저장해 업로드");
      }
    }

    if (source.key === "crystaldiskinfo" && !cdiDisks.length) {
      addItem(parts, "저장장치와 SMART 항목");
      addItem(settings, "SATA/NVMe 연결 모드");
      addItem(software, "디스크 제조사 진단 도구");
    } else if (source.key === "dxdiag" && !sys) {
      addItem(parts, "그래픽카드와 보조전원");
      addItem(settings, "그래픽 드라이버 버전과 날짜");
      addItem(software, "그래픽 드라이버 재설치 도구");
    } else if (source.key === "msinfo32" && !sys) {
      addItem(parts, "메인보드와 BIOS/UEFI");
      addItem(settings, "BIOS 모드와 Secure Boot");
      addItem(settings, "부팅 순서와 저장장치 인식");
    }

    if (source.key === "crystaldiskinfo" && !cdiDisks.length) {
      addItem(focus, "디스크 건강 상태와 재할당/보류 섹터");
      addItem(focus, "SATA 케이블, M.2 슬롯, 전원 연결");
      addItem(focus, "디스크 제조사 진단 도구");
    }
    if (source.key === "dxdiag" && !sys) {
      addItem(focus, "그래픽 드라이버 버전과 날짜");
      addItem(focus, "문제 있는 장치와 Notes 항목");
      addItem(focus, "그래픽 드라이버 재설치");
    }
    if (source.key === "msinfo32" && !sys) {
      addItem(focus, "BIOS 모드와 Secure Boot");
      addItem(focus, "메인보드 모델과 BIOS 버전");
      addItem(focus, "부팅 순서와 저장장치 인식");
    }
    if (source.key === "generic") {
      addItem(focus, "디스크 상태");
      addItem(focus, "메모리 온도/안정성");
      addItem(focus, "드라이버와 부팅 구성");
    }

    if (storageRisk) {
      const storageEvidence = [];
      if (diskHealth) storageEvidence.push(`SMART 상태: ${diskHealth}`);
      if (diskReallocated) storageEvidence.push(`재할당 섹터: ${diskReallocated}`);
      if (diskPending) storageEvidence.push(`보류 섹터: ${diskPending}`);
      if (diskCrc) storageEvidence.push(`인터페이스 CRC 오류: ${diskCrc}`);
      const storageLine = storageEvidence.length
        ? `${storageEvidence.join(", ")} — 디스크 물리적 손상 신호로 보입니다.`
        : (collectMatches(lines, storageRiskPattern, 1, 200)[0] || "SMART 경고나 읽기 오류가 보입니다.");
      addAlert("high", "저장장치 확인 필요", storageLine);
      addLink("NVMe 인식 지연", "hardware-nvme-delay.html");
      addLink("부팅 장치를 찾을 수 없음", "error-code-0x0000007b.html");
      addItem(parts, "SSD/NVMe 상태");
      addItem(parts, "SATA 케이블 또는 M.2 슬롯");
      addItem(settings, "BIOS 저장장치 인식 모드");
      addItem(settings, "부팅 순서");
      addItem(software, "SSD 제조사 진단 도구");
      addItem(steps, "디스크 SMART 상태부터 확인");
      addItem(steps, "케이블과 슬롯을 다시 연결");
      addItem(steps, "다른 포트나 다른 디스크로 교차 확인");
    }
    if (thermalRisk) {
      const thermalEvidence = [];
      if (isHwinfoSource) {
        // 기준을 넘은 항목만, 어느 열의 값인지 밝혀서 적는다(여러 센서의 최댓값을 섞어 "최고 온도"로 뭉뚱그리면
        // 어떤 부품의 값인지 알 수 없다).
        hwinMetrics.filter((metric) => ["cpuTemp", "gpuTemp", "gpuHotspot", "vrmTemp"].includes(metric.key) && metric.status === "high")
          .forEach((metric) => thermalEvidence.push(`${metric.label}(${metric.header}) 최대 ${metric.max.toFixed(1)}°C`));
      } else {
        if (observedMaxTemp !== null) thermalEvidence.push(`감지된 최고 온도: ${observedMaxTemp.toFixed(1)}°C`);
        if (cpuTemp) thermalEvidence.push(`CPU 온도: ${cpuTemp}`);
        if (gpuTemp) thermalEvidence.push(`GPU 온도: ${gpuTemp}`);
      }
      if (throttling) thermalEvidence.push(`쓰로틀링: ${throttling}`);
      const thermalLine = thermalEvidence.length
        ? `${thermalEvidence.join(", ")} — 냉각 성능 저하로 온도가 임계치를 넘었을 수 있습니다.`
        : (collectMatches(lines, thermalRiskPattern, 1, 200)[0] || "온도나 냉각 관련 문구가 보입니다.");
      addAlert("high", "온도 또는 냉각 점검", thermalLine);
      addLink("게임 중 재부팅", "hardware-gaming-reboot.html");
      addLink("화면 미출력", "hardware-no-display.html");
      // HWiNFO 로그는 어느 부품이 뜨거운지 알 수 있어 부품별 조치가 이미 위에서 추가됐다.
      // 원본 텍스트만 있는 로그일 때만 일반적인 냉각 점검 목록을 쓴다.
      if (!isHwinfoSource) {
        addItem(parts, "CPU 쿨러와 써멀구리스");
        addItem(parts, "그래픽카드 팬과 먼지");
        addItem(parts, "전원공급장치(PSU)");
        addItem(settings, "팬 곡선/쿨링 프로필");
        addItem(settings, "전력 제한 또는 고성능 모드");
        addItem(software, "오버클럭/튜닝 프로그램");
        addItem(steps, "온도와 팬 회전수 확인");
        addItem(steps, "먼지와 통풍 상태 점검");
      }
    }
    if (memoryRisk) {
      const memoryLine = isHwinfoSource ? "" : collectMatches(lines, memoryRiskPattern, 1, 200)[0];
      const memoryDetail = memoryLine
        ? `감지된 문구: "${memoryLine}" — 메모리 또는 시스템 안정성 문제의 신호일 수 있습니다.`
        : (isHwinfoSource ? `WHEA(하드웨어 오류) 개수가 최대 ${hwinData.wheaMax}로 기록되었습니다 — CPU·메모리·PCIe 계열 하드웨어 오류가 실제로 보고된 것이므로 이벤트 뷰어의 WHEA-Logger 항목과 시각을 대조하세요.` : "메모리나 WHEA 관련 문구가 있습니다.");
      addAlert("medium", "메모리/시스템 안정성 점검", memoryDetail);
      addLink("Critical Process Died", "windows-bsod-critical-process.html");
      addLink("MEMORY_MANAGEMENT", "error-code-0x0000001a.html");
      addItem(parts, "메모리(RAM)");
      addItem(parts, "메모리 슬롯");
      addItem(parts, "메인보드");
      addItem(settings, "XMP/EXPO 해제 후 재확인");
      addItem(settings, "메모리 기본 클럭/타이밍");
      addItem(software, "메모리 테스트 도구");
      addItem(steps, "메모리 재장착 또는 슬롯 교차");
      addItem(steps, "Windows 메모리 진단 실행");
    }
    if (driverRisk) {
      const driverEvidence = [];
      if (driverVersion) driverEvidence.push(`드라이버 정보: ${driverVersion}`);
      if (driverNotes) driverEvidence.push(`Notes: ${driverNotes}`);
      const driverLogLine = collectMatches(lines, driverRiskPattern, 1, 200)[0];
      const driverDetail = driverEvidence.length
        ? `${driverEvidence.join(", ")} — 장치가 정상 시작되지 않았을 수 있습니다.`
        : driverLogLine
          ? `감지된 문구: "${driverLogLine}" — 장치가 정상 시작되지 않았을 수 있습니다.`
          : "장치가 정상 시작되지 않았을 수 있습니다.";
      addAlert("medium", "드라이버 반응 확인", driverDetail);
      addLink("장치 인식 문제", "hardware-usb-not-detected.html");
      addLink("드라이버 전원 상태 실패", "error-code-0x0000009f.html");
      addItem(parts, "그래픽/칩셋/스토리지 드라이버가 연결된 장치");
      addItem(settings, "장치 관리자 전원 관리 옵션");
      addItem(settings, "최근 업데이트된 드라이버");
      addItem(software, "보안 프로그램과 장치 유틸리티");
      addItem(steps, "최근 드라이버 변경 내역 확인");
      addItem(steps, "안전 모드에서 재현 여부 확인");
    }
    if (bootRisk) {
      const bootEvidence = [];
      if (secureBoot) bootEvidence.push(`Secure Boot: ${secureBoot}`);
      if (bootMode) bootEvidence.push(`부팅 모드: ${bootMode}`);
      const bootLogLine = collectMatches(lines, bootRiskPattern, 1, 200)[0];
      const bootDetail = bootEvidence.length
        ? `${bootEvidence.join(", ")} — 부팅 구성 관련 확인이 필요합니다.`
        : bootLogLine
          ? `감지된 문구: "${bootLogLine}" — 부팅 구성이나 펌웨어 문제의 신호일 수 있습니다.`
          : "부팅 구성이나 펌웨어 문구가 보입니다.";
      addAlert("medium", "부팅 관련 항목 확인", bootDetail);
      addLink("자동 복구 루프", "windows-auto-repair-loop.html");
      addLink("부팅 정보 읽기 실패", "error-code-0xc000000f.html");
      addItem(parts, "저장장치");
      addItem(parts, "메인보드 BIOS/UEFI");
      addItem(settings, "UEFI/Legacy 부팅 방식");
      addItem(settings, "Secure Boot");
      addItem(settings, "부팅 순서와 복구 옵션");
      addItem(software, "부팅 복구 유틸리티");
      addItem(steps, "부팅 장치 인식 여부 확인");
      addItem(steps, "복구 환경에서 시작 복구(최신 Windows 11에서는 빠른 머신 복구로 표시) 실행");
    }
    if (memory.length && !memoryRisk && !structuredSource) {
      addItem(parts, "메모리(RAM)");
      addItem(settings, "XMP/EXPO 설정");
      addItem(steps, "메모리 기본 상태로 재부팅해 확인");
    }
    if (gpu.length && !structuredSource) {
      addItem(parts, "그래픽카드와 보조전원");
      addItem(settings, "그래픽 드라이버와 전원 관리");
      addItem(software, "그래픽 드라이버 재설치 도구");
    }
    if (bios.length && !structuredSource) {
      addItem(settings, "BIOS 버전과 기본값");
    }
    if (board.length && !structuredSource) {
      addItem(parts, "메인보드와 전원부");
    }
    if (storage.length && !structuredSource) {
      addItem(parts, "저장장치");
      addItem(settings, "SATA/NVMe 모드");
    }
    if (!focus.length && structuredSource) {
      addItem(focus, "이 로그에서는 이상 신호가 없습니다 — 증상이 계속되면 이벤트 로그·덤프와 시각을 대조하세요");
    } else if (!focus.length) {
      addItem(focus, "하드웨어 부품과 설정");
      addItem(focus, "드라이버와 보안 프로그램");
    }

    const battery = source.key === "battery" ? parseBatterySummary(text) : null;
    if (battery) {
      if (!battery.batteries.length) {
        addDiagnosis("info", "배터리를 찾지 못했습니다", "배터리 정보가 없다고 나왔습니다. 배터리가 없는 데스크톱이거나, 배터리를 인식하지 못하는 상태일 수 있습니다. 노트북인데도 이렇게 나온다면 배터리 연결과 장치 관리자의 배터리 항목을 확인하세요.");
      }
      battery.batteries.forEach((item) => {
        if (item.level === "alert") {
          addDiagnosis("high", `배터리 ${item.index}: 설계 용량의 ${item.health}%까지 줄었습니다`, "배터리가 많이 노화되어 사용 시간이 크게 짧아졌을 가능성이 큽니다. 교체를 검토하세요. 배터리가 부풀었거나 본체가 들뜨는 증상이 있으면 사용을 멈추고 점검을 받으세요.", "medium");
          addItem(parts, "노트북 배터리(같은 모델 정품·호환 확인)");
        } else if (item.level === "watch") {
          addDiagnosis("medium", `배터리 ${item.index}: 설계 용량의 ${item.health}%입니다`, "노화가 진행되어 사용 시간이 처음보다 줄었을 수 있습니다. 급한 고장 신호는 아니며, 사용 시간이 불편해지면 교체를 고려하세요.", "medium");
        } else if (item.level === "ok") {
          addDiagnosis("info", `배터리 ${item.index}: 용량 상태가 양호합니다`, `설계 용량의 ${item.health}%를 유지하고 있습니다. 사용 시간이 짧게 느껴진다면 배터리 용량보다 전원 모드, 백그라운드 프로그램, 화면 밝기를 먼저 확인하세요.`, "medium");
        }
      });
      if (battery.batteries.some((item) => item.level === "alert" || item.level === "watch")) addLink("노트북 배터리 빨리 닳음 해결 가이드", "hardware-laptop-battery-drains-fast.html");
      addLink("노트북 배터리 충전 안 됨 해결 가이드", "hardware-laptop-battery-not-charging.html");
    }
    const highlights = collectMatches(lines, /(warning|error|fail|caution|critical|temperature|smart|whea|timeout|reset|throttle|blue screen|reallocated|uncorrectable|nvme|ssd|gpu|memory|bios|boot)/i, 6, 240);
    const summary = battery
      ? (battery.batteries.length ? "배터리 용량 정보를 읽었습니다. 아래 판정을 확인해 보세요." : "배터리 정보를 찾지 못했습니다.")
      : alerts.length || ((sys || cdiDisks.length) && diagnoses.some((item) => item.tone === "high" || item.tone === "medium"))
      ? "주의 신호가 감지되었습니다. 아래 점검 항목을 순서대로 확인해 보세요."
      : fields.length
        ? "로그는 읽혔습니다. 핵심 부품과 설정을 먼저 확인해 보세요."
        : "읽을 만한 시스템 정보는 보이지 않지만, 형식을 다시 확인해 볼 수 있습니다.";

    return {
      empty: false,
      source,
      fileBadge: currentHardwareLogMeta ? getHardwareFileBadge(currentHardwareLogMeta) : "",
      fileName: currentHardwareLogMeta ? currentHardwareLogMeta.name : "",
      summary,
      fields,
      alerts,
      parts,
      settings,
      software,
      steps,
      focus,
      formatNote: formatNoteMap[source.key] || formatNoteMap.generic,
      highlights,
      links,
      diagnoses,
      diskVerdicts: cdiDisks.length ? lastDiskVerdicts : [],
      batteryVerdicts: battery ? battery.batteries : [],
      metrics: hwinMetrics,
      timeline: hwinData.timeline || null,
      hwinfoRules: hwinData.hwinfoRules || null,
      hardwareSignals: hwinData.hardwareSignals || [],
      sampleCount: hwinData.sampleCount,
      quality: hwinQuality,
      throttleEvents: hwinThrottleEvents,
      throttleInferences: hwinThrottleInferences,
      maxTemp: observedMaxTemp,
      // 다중 세션 비교(renderMultiLogAnalysis)가 진단 "제목" 문자열을 그대로
      // 비교해 연동하면, 나중에 문구만 살짝 고쳐도 그 연결이 조용히 끊긴다.
      // 그래서 판정 결과를 명시적 boolean으로도 노출한다.
      thermalFault: reportThermalFault,
      voltageSagFault: reportVoltageSagFault,
      abruptNormalEnd: reportAbruptNormalEnd,
    };
  };

const renderLogAnalysis = (report, keySuffix = "") => {
    if (report.empty) {
      return `
        <p class="muted">로그를 붙여넣거나 파일을 선택하면 하드웨어 정보가 표시됩니다.</p>
      `;
    }
    const statusTone = report.alerts.some((item) => item.severity === "high")
      ? "high"
      : report.alerts.some((item) => item.severity === "medium")
        ? "medium"
        : "low";
    const fileBadge = report.fileBadge ? `<span class="log-file-badge">${report.fileBadge}</span>` : "";
    const fileName = report.fileName ? `<span class="log-file-name">${report.fileName}</span>` : "";
    const fieldList = report.fields.length ? `
      <div class="log-field-list">
        ${report.fields.map((item) => `
          <div class="log-field">
            <strong>${item.label}</strong>
            <span>${escapeEventText(item.value)}</span>
          </div>
        `).join("")}
      </div>
    ` : `<p class="muted">핵심 하드웨어 항목을 찾지 못했습니다.</p>`;
    const focusList = report.focus.length ? `
      <div class="log-focus-list">
        ${report.focus.map((value) => `<span class="log-focus-item">${value}</span>`).join("")}
      </div>
    ` : "";
    const partList = report.parts.length ? `
      <ul class="mini-list log-mini-list">${report.parts.map((value) => `<li>${value}</li>`).join("")}</ul>
    ` : "";
    const settingList = report.settings.length ? `
      <ul class="mini-list log-mini-list">${report.settings.map((value) => `<li>${value}</li>`).join("")}</ul>
    ` : "";
    const softwareList = report.software.length ? `
      <ul class="mini-list log-mini-list">${report.software.map((value) => `<li>${value}</li>`).join("")}</ul>
    ` : "";
    const stepList = report.steps.length ? `
      <ol class="mini-list log-mini-list">${report.steps.map((value) => `<li>${value}</li>`).join("")}</ol>
    ` : "";
    const alertList = report.alerts.length ? `
      <div class="log-alert-list">
        ${report.alerts.map((item) => `
          <div class="log-alert log-alert--${item.severity}">
            <strong>${item.title}</strong>
            <p>${escapeEventText(item.detail)}</p>
          </div>
        `).join("")}
      </div>
    ` : (report.diagnoses?.length ? "" : `<p class="muted">눈에 띄는 경고 신호는 없습니다.</p>`);
    const highlightList = report.highlights.length ? `
      <div class="log-highlight-list">
        ${report.highlights.map((line) => `<div class="log-highlight">${escapeEventText(line)}</div>`).join("")}
      </div>
    ` : "";
    const metricList = report.metrics?.length ? `
      <h4>센서 수치 요약</h4>
      <div class="log-metric-list">
        ${report.metrics.map((metric) => `
          <div class="log-metric log-metric--${metric.status}">
            <strong>${escapeEventText(metric.label)}</strong>
            <span>최대 ${metric.max.toFixed(metric.unit === "V" ? 3 : 1)}${metric.unit} · 평균 ${metric.average.toFixed(metric.unit === "V" ? 3 : 1)}${metric.unit} · 최소 ${metric.min.toFixed(metric.unit === "V" ? 3 : 1)}${metric.unit}${metric.p95 !== null ? ` · P95 ${metric.p95.toFixed(metric.unit === "V" ? 3 : 1)}${metric.unit}` : ""}</span>
            <small>${escapeEventText(metric.header)}${metric.sourceName ? ` (${escapeEventText(metric.sourceName)})` : ""} · ${metric.samples}개 샘플${metric.sustainedSeconds ? ` · 임계 구간 약 ${Math.round(metric.sustainedSeconds)}초` : ""}${metric.zeroSamples ? ` · 0 RPM ${metric.zeroSamples}회` : ""}${metric.peakTime ? ` · 최고값 시각 ${metric.peakTime}` : ""}</small>
          </div>
        `).join("")}
      </div>
      ${report.sampleCount ? `<p class="log-metric-note">HWiNFO 시간별 샘플 ${report.sampleCount}개를 집계했습니다. 최대값은 부하 순간, 평균값은 전체 기록의 경향을 보여줍니다.</p>` : ""}
      ${report.quality ? `<p class="log-quality-note">데이터 품질: ${report.quality.acceptedRows}/${report.quality.dataRows}개 행 분석 · ${report.quality.timestampCount ? `기록 ${Math.max(0, Math.round(report.quality.durationSeconds / 60))}분 · 중앙 간격 ${report.quality.medianInterval ? `${report.quality.medianInterval.toFixed(1)}초` : "확인 불가"}` : "시간 열 확인 불가"}${report.quality.droppedRows ? ` · 제외 ${report.quality.droppedRows}행` : ""}${report.quality.gapCount ? ` · 큰 공백 ${report.quality.gapCount}회` : ""}</p>` : ""}
      ${report.throttleEvents?.length ? `<p class="log-metric-note log-metric-note--warn">쓰로틀링 기록: ${report.throttleEvents.map((event) => `${escapeEventText(event.header)} ${event.activeCount}회(${event.transient ? "순간 튐" : `${Math.round(event.ratio * 100)}%`})`).join(", ")}</p>` : ""}
    ` : "";
    const prioritizedDiagnoses = rankDiagnosticFindings(report.diagnoses);
    const diagnosticRanks = new Map(prioritizedDiagnoses.map((item, index) => [item, index + 1]));
    const diagnosisList = report.diagnoses?.length ? `
      <h4>센서 로그 기준 점검 우선순위</h4>
      ${prioritizedDiagnoses.length ? "" : '<p class="muted">이 로그만으로는 우선 점검 대상을 정할 근거가 부족합니다.</p>'}
      <div class="log-diagnosis-list">
        ${[...prioritizedDiagnoses, ...report.diagnoses.filter((item) => !diagnosticRanks.has(item))].map((item) => `
          <div class="log-diagnosis log-diagnosis--${item.tone}">
            <div class="log-diagnosis-head">
              <strong>${diagnosticRanks.has(item) ? `${diagnosticRanks.get(item)}순위 · ` : ""}${escapeEventText(item.title)}</strong>
              ${confidenceBadge(item.confidence)}
            </div>
            <p>${escapeEventText(item.detail)}</p>
          </div>
        `).join("")}
      </div>
    ` : report.sampleCount ? '<p class="muted">이 로그에서 우선 점검 대상을 정할 만한 이상 신호를 찾지 못했습니다.</p>' : "";
    const linkList = report.links.length ? `
      <div class="log-link-list">
        ${report.links.map((item) => `<a href="${item.href}">${item.label}</a>`).join("")}
      </div>
    ` : "";
    return `
      <div class="log-source log-source--${statusTone}">
        <strong>${report.source.label}</strong>
        <span>${report.formatNote}</span>
        ${fileBadge}
        ${fileName}
      </div>
      <p class="log-summary">${report.summary}</p>
      ${report.hwinfoRules ? window.ITSVC_HwinfoRules.render(report.hwinfoRules, { intake: hwinfoIntake }) : ""}
      ${fieldList}
      ${metricList}
      ${renderDiskVerdictCard(report.diskVerdicts)}
      ${renderBatteryVerdictCard(report.batteryVerdicts)}
      ${diagnosisList}
      ${focusList ? `<h4>이 로그에서 특히 보는 항목</h4>${focusList}` : ""}
      ${alertList}
      ${highlightList ? `<h4>로그에서 확인된 내용</h4>
        <p class="log-evidence-note">아래는 로그 원문에서 그대로 가져온 문장입니다. 다음 항목을 점검하라고 보는 근거입니다.</p>
        ${highlightList}` : ""}
      ${partList ? `<h4>점검해야 할 부품</h4>${partList}` : ""}
      ${settingList ? `<h4>설정 확인</h4>${settingList}` : ""}
      ${softwareList ? `<h4>프로그램 점검</h4>${softwareList}` : ""}
      ${stepList ? `<h4>우선 점검 순서</h4>${stepList}` : ""}
      ${linkList ? `<h4>연결된 가이드</h4>${linkList}` : ""}
      <div class="result-card-actions">
        ${buildSaveCardButton({
          eyebrow: report.source.label,
          title: "하드웨어 로그 분석",
          tone: { high: "danger", medium: "warning", low: "info" }[statusTone] || "neutral",
          lines: [report.summary, ...report.alerts.slice(0, 2).map((item) => item.title)]
        })}
        ${report.fields.length || report.alerts.length || report.diagnoses?.length ? buildSaveTextButton(report, "하드웨어 로그 분석") : ""}
        ${report.fields.length || report.alerts.length ? `<button type="button" class="btn secondary code-button" data-ai-log-summary>AI 진단 요약 보기</button>` : ""}
        ${report.fields.length || report.alerts.length || report.diagnoses?.length ? buildAddToBasketButton({
          type: "log",
          // 여러 로그 파일을 한 번에 분석하면 각 세션 카드가 같은 밀리초에
          // 만들어져 Date.now()만으로는 key가 서로 겹쳤다 — 두 번째 세션부터는
          // "이미 담긴 항목"으로 조용히 무시돼 카트에 담기지 않던 원인이었다.
          // 세션마다 고유한 keySuffix(파일명 포함)가 있으면 그걸 쓰고, 없을
          // 때만(단일 파일 분석) 시각으로 대체한다.
          key: keySuffix ? `log-${keySuffix}` : String(Date.now()),
          // 파일명까지 넣지 않으면 여러 세션을 담아도 카트에서 전부
          // "로그 분석: HWiNFO"로 똑같이 보여 어떤 세션인지 구분이 안 된다.
          title: keySuffix ? `로그 분석: ${report.source.label} (${keySuffix.replace(/^\d+-/, "")})` : `로그 분석: ${report.source.label}`,
          summary: report.summary,
          // "분석 결론"(report.diagnoses)이 report.alerts보다 훨씬 정교하다 —
          // 발열/전압 처짐/팬 불일치/PMIC/쓰로틀링/급작스런 정상 종료 판정은
          // 전부 diagnoses에만 있고 alerts에는 없어서, 예전에는 종합진단
          // 카트에 이 핵심 정보가 아예 전달되지 않았다. tone 우선순위(high>
          // medium>low>info)로 정렬해 가장 신뢰도 높은 결론부터 전달한다.
          causes: [
            ...report.alerts.map((item) => `${item.title}: ${item.detail}`),
            ...(report.diagnoses || [])
              .filter((item) => !report.alerts.some((alert) => alert.title === item.title))
              .sort((a, b) => (toneRank(b.tone) - toneRank(a.tone)))
              .map((item) => `${item.title}: ${item.detail}`),
          ],
          checks: report.steps || [],
          timeStart: report.quality?.startTime,
          timeEnd: report.quality?.endTime,
          tone: { high: "danger", medium: "warning", low: "info" }[statusTone] || "neutral",
          evidence: {
            kind: "hardware-log",
            source: report.source,
            fileName: report.fileName || "",
            fields: report.fields || [],
            metrics: report.metrics || [],
            alerts: report.alerts || [],
            diagnoses: report.diagnoses || [],
            highlights: report.highlights || [],
            quality: report.quality || null,
            sampleCount: report.sampleCount || 0,
          },
        }).replace(">진단 카트에 담기</button>", ">이 결과로 종합진단 계속하기</button>") : ""}
        <p class="log-privacy-note">서버 전송 없이 브라우저에서 만들어지며, 컴퓨터 이름·사용자 이름·경로는 저장 전 자동으로 가려집니다.</p>
      </div>
      ${report.fields.length || report.alerts.length ? `<div class="ai-log-summary-result" aria-live="polite" data-ai-log-summary-result></div>` : ""}
    `;
  };

const renderMarkdownLite = (text) => {
    const lines = escapeEventText(text).split("\n");
    const blocks = [];
    let listBuffer = [];
    let listTag = "ul";
    let paragraphBuffer = [];
    const flushList = () => {
      if (listBuffer.length) blocks.push(`<${listTag}>${listBuffer.map((item) => `<li>${item}</li>`).join("")}</${listTag}>`);
      listBuffer = [];
    };
    const flushParagraph = () => {
      if (paragraphBuffer.length) blocks.push(`<p>${paragraphBuffer.join("<br>")}</p>`);
      paragraphBuffer = [];
    };
    lines.forEach((rawLine) => {
      const line = rawLine.trim();
      if (!line) {
        flushParagraph();
        flushList();
        return;
      }
      const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
      if (headingMatch) {
        flushParagraph();
        flushList();
        blocks.push(`<h5>${headingMatch[1]}</h5>`);
        return;
      }
      const bulletMatch = line.match(/^[*-]\s+(.+)$/);
      // "1. ", "2) " 같은 번호 목록도 순서 목록으로 인식한다. 실사용 테스트에서
      // 모델이 원인·점검 순서를 번호 목록으로 자주 써서(글머리 기호보다 흔함),
      // 이걸 못 알아들으면 목록이 그냥 줄바꿈 텍스트로만 남아 가독성이 떨어졌다.
      const orderedMatch = line.match(/^\d+[.)]\s+(.+)$/);
      if (bulletMatch || orderedMatch) {
        const nextTag = orderedMatch ? "ol" : "ul";
        if (listBuffer.length && listTag !== nextTag) flushList();
        listTag = nextTag;
        flushParagraph();
        listBuffer.push((orderedMatch || bulletMatch)[1]);
        return;
      }
      flushList();
      paragraphBuffer.push(line);
    });
    flushParagraph();
    flushList();
    return blocks.join("").replaceAll(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  };

const confidenceBadge = (confidence) => confidence && CONFIDENCE_LABEL[confidence]
    ? `<span class="confidence-badge confidence-badge--${confidence}">${CONFIDENCE_LABEL[confidence]}</span>`
    : "";

const renderAiMissingNotice = (reason) => `
    <div class="ai-missing-notice" role="status">
      <span class="ai-missing-badge">AI 분석 누락</span>
      <p>${reason || "AI 분석 진행에 문제가 있어 AI가 종합 분석한 결과가 아닙니다."} 아래는 대신 보여드리는 참고 정보입니다.</p>
    </div>
  `;

const TONE_RANK = { high: 3, medium: 2, low: 1, info: 0 };

const toneRank = (tone) => TONE_RANK[tone] ?? 0;

const rankDiagnosticFindings = (findings = []) => {
  const confidenceRank = { high: 3, verify: 2, low: 1 };
  return findings.filter((item) => item?.title && item.confidence && toneRank(item.tone) >= 2)
    .sort((a, b) => toneRank(b.tone) - toneRank(a.tone) || (confidenceRank[b.confidence] || 0) - (confidenceRank[a.confidence] || 0));
};

const recordMissingEvent = ({ id, source, level, time }) => {
    if (!id) return readMissingEventReports().length;
    try {
      const list = readMissingEventReports();
      const key = `${id}::${String(source || "").trim().toLowerCase()}`;
      const existing = list.find((item) => item.key === key);
      const nowIso = new Date().toISOString();
      if (existing) {
        existing.count = (existing.count || 1) + 1;
        existing.lastSeen = nowIso;
      } else {
        list.unshift({ key, id, source: source || "", level: level || "", time: time || "", firstSeen: nowIso, lastSeen: nowIso, count: 1 });
      }
      localStorage.setItem(MISSING_EVENT_KEY, JSON.stringify(list.slice(0, 200)));
      return list.length;
    } catch {
      return readMissingEventReports().length;
    }
  };

const buildSaveTextButton = (report, titleForFile) => {
    const payload = escapeEventText(JSON.stringify(report));
    const safeTitle = escapeEventText((titleForFile || report.source?.label || "진단결과").replace(/[^\w0-9가-힣-]+/g, "-").slice(0, 40));
    return `<button class="btn secondary save-text-btn" type="button" data-save-text data-save-text-report="${payload}" data-save-text-filename="${safeTitle}">텍스트로 저장</button>`;
  };

const maskEventPrivacy = (value) => String(value || "")
    .replace(/(Computer(?: Name)?|컴퓨터(?: 이름)?)\s*[:=]\s*[^\r\n<]+/gi, "$1: [컴퓨터 이름 숨김]")
    .replace(/^([ \t]*(?:Machine name|System Name|시스템 이름|Host Name|호스트 이름))(?:[ \t]*[:=]|\t+)[ \t]*\S[^\r\n]*/gim, "$1: [컴퓨터 이름 숨김]")
    .replace(/^([ \t]*(?:Machine Id|컴퓨터 ID))[ \t]*[:=][ \t]*\S[^\r\n]*/gim, "$1: [식별자 숨김]")
    .replace(/(<Computer>)[^<]+(<\/Computer>)/gi, "$1[컴퓨터 이름 숨김]$2")
    .replace(/(User(?: Name)?|사용자(?: 이름)?)\s*[:=]\s*[^\r\n<]+/gi, "$1: [사용자 이름 숨김]")
    .replace(/(?:[A-Z]:)\\Users\\[^\\\s<]+/gi, (match) => match.replace(/\\[^\\\s<]+$/, "\\[사용자]"))
    .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[이메일 숨김]")
    .replace(/\b(?:\d{1,3}\.){3}\d{1,3}\b/g, "[IP 주소 숨김]")
    .replace(/(Serial(?: Number)?|시리얼(?: 번호)?|일련 ?번호|Product ID|제품 ID)\s*[:=]\s*[^\r\n<]+/gi, "$1: [식별자 숨김]")
    .replace(/\\Device\\HarddiskVolume\d+/gi, "\\Device\\HarddiskVolume[번호]");

const SYSTEM_TOKENS = {
      EndOfStream: 0x00, OpenStartElement: 0x01, CloseStartElement: 0x02, CloseEmptyElement: 0x03,
      CloseElement: 0x04, Value: 0x05, Attribute: 0x06, CDataSection: 0x07, EntityReference: 0x08,
      PITarget: 0x0a, PIData: 0x0b, TemplateInstance: 0x0c, NormalSubstitution: 0x0d,
      ConditionalSubstitution: 0x0e, StartOfStream: 0x0f,
    };

class EvtxParseError extends Error {}

function fileTimeToDate(qwordLE) {
      const EPOCH_DIFF = 11644473600000n;
      const ms = qwordLE / 10000n - EPOCH_DIFF;
      return new Date(Number(ms));
    }

function guidToString(bytes, off) {
      const h = (i) => bytes[off + i].toString(16).padStart(2, "0");
      return (
        h(3) + h(2) + h(1) + h(0) + "-" +
        h(5) + h(4) + "-" +
        h(7) + h(6) + "-" +
        h(8) + h(9) + "-" +
        h(10) + h(11) + h(12) + h(13) + h(14) + h(15)
      );
    }

function sidToString(dv, off) {
      const version = dv.getUint8(off);
      const numElements = dv.getUint8(off + 1);
      const idHigh = dv.getUint32(off + 2, false);
      const idLow = dv.getUint16(off + 6, false);
      let id = "S-" + version + "-" + (((idHigh << 16) ^ idLow) >>> 0);
      for (let i = 0; i < numElements; i++) {
        id += "-" + dv.getUint32(off + 8 + i * 4, true);
      }
      return { id, length: 8 + 4 * numElements };
    }

function escapeXmlText(s) {
      return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    }

class EvtxReader {
      constructor(arrayBuffer) {
        this.buf = arrayBuffer;
        this.dv = new DataView(arrayBuffer);
        this.u8 = new Uint8Array(arrayBuffer);
        this.decoder = new TextDecoder("utf-16le");
      }

      readWString(off, charLen) {
        const bytes = this.u8.subarray(off, off + charLen * 2);
        return this.decoder.decode(bytes);
      }

      parseName(fileOff) {
        const dv = this.dv;
        const nextOffset = dv.getUint32(fileOff, true);
        const strLen = dv.getUint16(fileOff + 6, true);
        const value = this.readWString(fileOff + 8, strLen);
        const tagLength = strLen * 2 + 8;
        return { nextOffset, value, length: tagLength + 2 };
      }

      loadChunkStrings(chunk) {
        const cache = new Map();
        for (let i = 0; i < 64; i++) {
          let ofs = this.dv.getUint32(chunk.fileOffset + 0x80 + i * 4, true);
          let guard = 0;
          while (ofs > 0 && guard < 5000) {
            guard++;
            if (cache.has(ofs)) break;
            const node = this.parseName(chunk.fileOffset + ofs);
            cache.set(ofs, node);
            ofs = node.nextOffset;
          }
        }
        chunk.strings = cache;
      }

      parseTemplateNode(fileOff) {
        const dv = this.dv;
        const nextOffset = dv.getUint32(fileOff, true);
        const guid = guidToString(this.u8, fileOff + 4);
        const dataLength = dv.getUint32(fileOff + 20, true);
        const contentOffset = fileOff + 24;
        return { nextOffset, guid, dataLength, contentOffset, totalLength: 24 + dataLength, fileOffset: fileOff };
      }

      loadChunkTemplates(chunk) {
        const cache = new Map();
        for (let i = 0; i < 32; i++) {
          let ofs = this.dv.getUint32(chunk.fileOffset + 0x180 + i * 4, true);
          let guard = 0;
          while (ofs > 0 && guard < 5000) {
            guard++;
            if (cache.has(ofs)) break;
            const tmpl = this.parseTemplateNode(chunk.fileOffset + ofs);
            cache.set(ofs, tmpl);
            ofs = tmpl.nextOffset;
          }
        }
        chunk.templates = cache;
      }

      resolveName(chunk, chunkRelOffset) {
        const entry = chunk.strings.get(chunkRelOffset);
        if (entry) return entry.value;
        try {
          return this.parseName(chunk.fileOffset + chunkRelOffset).value;
        } catch (e) {
          return "?";
        }
      }

      parseVariant(fileOff, type, chunk, declaredLength) {
        const dv = this.dv;
        const baseType = type & 0x7f;
        const isArray = (type & 0x80) !== 0;
        if (isArray) {
          return this.parseArrayVariant(fileOff, baseType, declaredLength);
        }
        switch (baseType) {
          case 0x00:
            return { kind: "null", string: "", length: declaredLength || 0 };
          case 0x01: {
            if (declaredLength != null) {
              const charLen = Math.floor(declaredLength / 2);
              const s = this.readWString(fileOff, charLen).replace(/ +$/, "");
              return { kind: "wstring", string: s, length: declaredLength };
            }
            const strLen = dv.getUint16(fileOff, true);
            const s = this.readWString(fileOff + 2, strLen).replace(/ +$/, "");
            return { kind: "wstring", string: s, length: 2 + strLen * 2 };
          }
          case 0x02: {
            if (declaredLength != null) {
              const bytes = this.u8.subarray(fileOff, fileOff + declaredLength);
              const s = Array.from(bytes).map((b) => String.fromCharCode(b)).join("").replace(/ +$/, "");
              return { kind: "string", string: s, length: declaredLength };
            }
            const strLen = dv.getUint16(fileOff, true);
            const bytes = this.u8.subarray(fileOff + 2, fileOff + 2 + strLen);
            const s = Array.from(bytes).map((b) => String.fromCharCode(b)).join("").replace(/ +$/, "");
            return { kind: "string", string: s, length: 2 + strLen };
          }
          case 0x03: return { kind: "i8", string: String(dv.getInt8(fileOff)), length: 1 };
          case 0x04: return { kind: "u8", string: String(dv.getUint8(fileOff)), length: 1 };
          case 0x05: return { kind: "i16", string: String(dv.getInt16(fileOff, true)), length: 2 };
          case 0x06: return { kind: "u16", string: String(dv.getUint16(fileOff, true)), length: 2 };
          case 0x07: return { kind: "i32", string: String(dv.getInt32(fileOff, true)), length: 4 };
          case 0x08: return { kind: "u32", string: String(dv.getUint32(fileOff, true)), length: 4 };
          case 0x09: return { kind: "i64", string: String(dv.getBigInt64(fileOff, true)), length: 8 };
          case 0x0a: return { kind: "u64", string: String(dv.getBigUint64(fileOff, true)), length: 8 };
          case 0x0b: return { kind: "float", string: String(dv.getFloat32(fileOff, true)), length: 4 };
          case 0x0c: return { kind: "double", string: String(dv.getFloat64(fileOff, true)), length: 8 };
          case 0x0d: {
            const v = dv.getInt32(fileOff, true);
            return { kind: "bool", string: v > 0 ? "True" : "False", length: 4 };
          }
          case 0x0e: {
            let size = declaredLength;
            let dataOff = fileOff;
            if (size == null) {
              size = dv.getUint32(fileOff, true);
              dataOff = fileOff + 4;
            }
            const bytes = this.u8.subarray(dataOff, dataOff + size);
            let bin = "";
            for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
            const b64 = typeof btoa === "function" ? btoa(bin) : Buffer.from(bytes).toString("base64");
            return { kind: "binary", string: b64, length: declaredLength == null ? 4 + size : size };
          }
          case 0x0f:
            return { kind: "guid", string: "{" + guidToString(this.u8, fileOff) + "}", length: 16 };
          case 0x10: {
            const len = declaredLength === 4 ? 4 : 8;
            const v = len === 4 ? dv.getUint32(fileOff, true) : dv.getBigUint64(fileOff, true);
            return { kind: "size", string: String(v), length: declaredLength == null ? 8 : declaredLength };
          }
          case 0x11: {
            const q = dv.getBigUint64(fileOff, true);
            // python-evtx special-cases 0 (and any out-of-range value) to datetime.min,
            // rendered without a timezone suffix -- match that so output lines up exactly.
            let filetimeStr;
            if (q === 0n) {
              filetimeStr = "0001-01-01 00:00:00";
            } else {
              const d = fileTimeToDate(q);
              const y = d.getUTCFullYear();
              if (!Number.isFinite(d.getTime()) || y < 1 || y > 9999) {
                filetimeStr = "0001-01-01 00:00:00";
              } else {
                const pad = (n, l) => String(n).padStart(l || 2, "0");
                filetimeStr = `${pad(y, 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}.${pad(d.getUTCMilliseconds(), 3)}+00:00`;
              }
            }
            return { kind: "filetime", string: filetimeStr, length: 8 };
          }
          case 0x12: {
            const y = dv.getUint16(fileOff, true), mo = dv.getUint16(fileOff + 2, true);
            const d = dv.getUint16(fileOff + 6, true), h = dv.getUint16(fileOff + 8, true);
            const mi = dv.getUint16(fileOff + 10, true), se = dv.getUint16(fileOff + 12, true), msec = dv.getUint16(fileOff + 14, true);
            const dt = new Date(Date.UTC(y, mo - 1, d, h, mi, se, msec));
            return { kind: "systemtime", string: dt.toISOString(), length: 16 };
          }
          case 0x13: {
            const { id, length } = sidToString(dv, fileOff);
            return { kind: "sid", string: id, length };
          }
          case 0x14: {
            const bytes = this.u8.subarray(fileOff, fileOff + 4);
            let s = "0x";
            for (let i = bytes.length - 1; i >= 0; i--) s += bytes[i].toString(16).padStart(2, "0");
            return { kind: "hex32", string: s, length: 4 };
          }
          case 0x15: {
            const bytes = this.u8.subarray(fileOff, fileOff + 8);
            let s = "0x";
            for (let i = bytes.length - 1; i >= 0; i--) s += bytes[i].toString(16).padStart(2, "0");
            return { kind: "hex64", string: s, length: 8 };
          }
          case 0x21: {
            const root = this.parseRoot(fileOff, chunk, declaredLength);
            return { kind: "bxml", string: "", length: declaredLength != null ? declaredLength : root.length, root };
          }
          default:
            return { kind: "unknown", string: "", length: declaredLength || 0 };
        }
      }

      // Faithful port of python-evtx's WstringArrayTypeNode.string(): scans for runs of
      // (non-null byte, any byte) pairs -- i.e. mostly-ASCII UTF-16LE text -- and treats
      // remaining null-byte runs as empty <string></string> entries. Matches the ordering
      // quirk of the reference implementation so output lines up with validated ground truth.
      renderWstringArray(bytes) {
        let bin = "";
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        const acc = [];
        let guard = 0;
        while (bin.length > 0 && guard < 10000) {
          guard++;
          const m = bin.match(/(?:[^\x00][^\n])+/);
          let progressed = false;
          if (m) {
            const frag = m[0];
            let decoded = "";
            for (let i = 0; i + 1 < frag.length; i += 2) {
              const code = frag.charCodeAt(i) | (frag.charCodeAt(i + 1) << 8);
              decoded += String.fromCharCode(code);
            }
            acc.push("<string>", escapeXmlText(decoded), "</string>\n");
            bin = bin.slice(frag.length + 2);
            progressed = true;
            if (bin.length === 0) break;
          }
          const nm = bin.match(/^\x00*/);
          const nullRun = nm ? nm[0] : "";
          if (nullRun.length > 0) {
            if (nullRun.length % 2 === 0) {
              for (let i = 0; i < nullRun.length / 2; i++) acc.push("<string></string>\n");
            }
            bin = bin.slice(nullRun.length);
            progressed = true;
          }
          if (!progressed) break;
        }
        return acc.join("");
      }

      parseArrayVariant(fileOff, baseType, declaredLength) {
        const dv = this.dv;
        let size = declaredLength;
        let dataOff = fileOff;
        if (size == null) {
          size = dv.getUint16(fileOff, true);
          dataOff = fileOff + 2;
        }
        const totalLen = declaredLength == null ? 2 + size : size;
        if (baseType === 0x01) {
          const bytes = this.u8.subarray(dataOff, dataOff + size);
          const s = this.renderWstringArray(bytes);
          return { kind: "wstringarray", string: s, length: totalLen };
        }
        const itemSizes = { 0x03: 1, 0x04: 1, 0x05: 2, 0x06: 2, 0x07: 4, 0x08: 4, 0x09: 8, 0x0a: 8, 0x0b: 4, 0x0c: 8 };
        const itemSize = itemSizes[baseType];
        if (itemSize) {
          const vals = [];
          let p = dataOff;
          const end = dataOff + size;
          while (p + itemSize <= end) {
            const v = this.parseVariant(p, baseType, null, itemSize);
            vals.push(v.string);
            p += itemSize;
          }
          return { kind: "array", string: vals.join(","), length: totalLen };
        }
        return { kind: "unknown-array", string: "", length: totalLen };
      }

      parseNode(fileOff, chunk) {
        const tokenByte = this.dv.getUint8(fileOff);
        const token = tokenByte & 0x0f;
        const flags = tokenByte >> 4;
        switch (token) {
          case SYSTEM_TOKENS.EndOfStream:
            return { node: { type: "eos" }, length: 1, token };
          case SYSTEM_TOKENS.OpenStartElement:
            return { ...this.parseOpenStartElement(fileOff, chunk, flags), token };
          case SYSTEM_TOKENS.CloseStartElement:
            return { node: { type: "closeStart" }, length: 1, token };
          case SYSTEM_TOKENS.CloseEmptyElement:
            return { node: { type: "closeEmpty" }, length: 1, token };
          case SYSTEM_TOKENS.CloseElement:
            return { node: { type: "closeElement" }, length: 1, token };
          case SYSTEM_TOKENS.Value:
            return { ...this.parseValueNode(fileOff, chunk), token };
          case SYSTEM_TOKENS.Attribute:
            return { ...this.parseAttribute(fileOff, chunk), token };
          case SYSTEM_TOKENS.CDataSection: {
            const strLen = this.dv.getUint16(fileOff + 1, true);
            const chars = Math.max(0, (strLen - 2) / 2);
            const s = this.readWString(fileOff + 3, chars);
            return { node: { type: "cdata", text: s }, length: 3 + strLen, token };
          }
          case SYSTEM_TOKENS.EntityReference: {
            const strOff = this.dv.getUint32(fileOff + 1, true);
            let extra = 0;
            const isResident = strOff > fileOff - chunk.fileOffset;
            if (isResident) extra = (chunk.strings.get(strOff) || this.parseName(chunk.fileOffset + strOff)).length;
            const name = this.resolveName(chunk, strOff);
            return { node: { type: "entityref", name }, length: 5 + extra, token };
          }
          case SYSTEM_TOKENS.PITarget: {
            const strOff = this.dv.getUint32(fileOff + 1, true);
            let extra = 0;
            const isResident = strOff > fileOff - chunk.fileOffset;
            if (isResident) extra = (chunk.strings.get(strOff) || this.parseName(chunk.fileOffset + strOff)).length;
            return { node: { type: "pitarget" }, length: 5 + extra, token };
          }
          case SYSTEM_TOKENS.PIData: {
            const strLen = this.dv.getUint16(fileOff + 1, true);
            return { node: { type: "pidata" }, length: 3 + strLen * 2, token };
          }
          case SYSTEM_TOKENS.TemplateInstance:
            return { ...this.parseTemplateInstance(fileOff, chunk), token };
          case SYSTEM_TOKENS.NormalSubstitution: {
            const index = this.dv.getUint16(fileOff + 1, true);
            const type = this.dv.getUint8(fileOff + 3);
            return { node: { type: "normalSub", index, subType: type }, length: 4, token };
          }
          case SYSTEM_TOKENS.ConditionalSubstitution: {
            const index = this.dv.getUint16(fileOff + 1, true);
            const type = this.dv.getUint8(fileOff + 3);
            return { node: { type: "condSub", index, subType: type }, length: 4, token };
          }
          case SYSTEM_TOKENS.StartOfStream:
            return { node: { type: "streamStart" }, length: 4, token };
          default:
            throw new EvtxParseError("Unknown token 0x" + token.toString(16) + " at " + fileOff);
        }
      }

      parseChildren(startOff, chunk, endTokens, maxChildren) {
        const children = [];
        let ofs = startOff;
        let count = 0;
        const limit = maxChildren != null ? maxChildren : Infinity;
        while (count < limit) {
          const { node, length, token } = this.parseNode(ofs, chunk);
          children.push(node);
          ofs += length;
          count++;
          if (endTokens && endTokens.includes(token)) break;
          if (token === SYSTEM_TOKENS.EndOfStream) break;
          // A TemplateInstanceNode's referenced template always ends in its own
          // EndOfStream token, so python-evtx's find_end_of_stream() short-circuits
          // the walk here too: no literal EndOfStream byte follows at this level.
          if (token === SYSTEM_TOKENS.TemplateInstance) break;
        }
        return { children, endOffset: ofs };
      }

      parseOpenStartElement(fileOff, chunk, flags) {
        let tagLength = 11;
        if (flags & 0x04) tagLength += 4;
        const stringOffset = this.dv.getUint32(fileOff + 7, true);
        const chunkRel = fileOff - chunk.fileOffset;
        const isResident = stringOffset > chunkRel;
        if (isResident) {
          const entry = chunk.strings.get(stringOffset) || this.parseName(chunk.fileOffset + stringOffset);
          tagLength += entry.length;
        }
        const name = this.resolveName(chunk, stringOffset);
        const { children, endOffset } = this.parseChildren(
          fileOff + tagLength, chunk,
          [SYSTEM_TOKENS.CloseElement, SYSTEM_TOKENS.CloseEmptyElement]
        );
        const length = endOffset - fileOff;
        return { node: { type: "element", name, children }, length };
      }

      parseValueNode(fileOff, chunk) {
        const type = this.dv.getUint8(fileOff + 1);
        const val = this.parseVariant(fileOff + 2, type, chunk, null);
        return { node: { type: "value", valueType: type, value: val }, length: 2 + val.length };
      }

      parseAttribute(fileOff, chunk) {
        let tagLength = 5;
        const stringOffset = this.dv.getUint32(fileOff + 1, true);
        const chunkRel = fileOff - chunk.fileOffset;
        const isResident = stringOffset > chunkRel;
        if (isResident) {
          const entry = chunk.strings.get(stringOffset) || this.parseName(chunk.fileOffset + stringOffset);
          tagLength += entry.length;
        }
        const name = this.resolveName(chunk, stringOffset);
        const { children, endOffset } = this.parseChildren(fileOff + tagLength, chunk, [], 1);
        const length = endOffset - fileOff;
        return { node: { type: "attribute", name, value: children[0] || null }, length };
      }

      parseTemplateInstance(fileOff, chunk) {
        const templateOffset = this.dv.getUint32(fileOff + 6, true);
        const chunkRel = fileOff - chunk.fileOffset;
        const isResident = templateOffset > chunkRel;
        let dataLength = 0;
        if (isResident) {
          let tmpl = chunk.templates.get(templateOffset);
          if (!tmpl) {
            tmpl = this.parseTemplateNode(chunk.fileOffset + templateOffset);
            chunk.templates.set(templateOffset, tmpl);
          }
          dataLength = tmpl.totalLength;
        }
        return { node: { type: "templateInstance", templateOffset }, length: 10 + dataLength };
      }

      parseElementTree(startOff, chunk) {
        const { children } = this.parseChildren(startOff, chunk, [SYSTEM_TOKENS.EndOfStream]);
        return children;
      }

      parseRoot(fileOff, chunk, declaredLength) {
        const { children, endOffset } = this.parseChildren(fileOff, chunk, [SYSTEM_TOKENS.EndOfStream]);
        const tiNode = children.find((c) => c.type === "templateInstance");
        let templateOffset = tiNode ? tiNode.templateOffset : null;
        let templateTree = [];
        if (templateOffset != null) {
          const tmpl = chunk.templates.get(templateOffset);
          if (tmpl) {
            templateTree = this.parseElementTree(tmpl.contentOffset, chunk);
          }
        }
        let ofs = endOffset;
        const subCount = this.dv.getUint32(ofs, true);
        ofs += 4;
        const descriptors = [];
        for (let i = 0; i < subCount; i++) {
          const size = this.dv.getUint16(ofs, true);
          const type = this.dv.getUint8(ofs + 2);
          descriptors.push({ size, type });
          ofs += 4;
        }
        const substitutions = [];
        for (const desc of descriptors) {
          const val = this.parseVariant(ofs, desc.type, chunk, desc.size);
          substitutions.push(val);
          ofs += desc.size;
        }
        const length = declaredLength != null ? declaredLength : ofs - fileOff;
        return { templateTree, substitutions, length };
      }

      renderNodes(nodes, subs, acc) {
        for (const node of nodes) this.renderNode(node, subs, acc);
      }

      renderNode(node, subs, acc) {
        switch (node.type) {
          case "streamStart":
          case "closeStart":
          case "closeEmpty":
          case "closeElement":
          case "eos":
          case "attribute":
            return;
          case "element": {
            acc.push("<", node.name);
            for (const child of node.children) {
              if (child.type === "attribute") {
                acc.push(" ", child.name, '="');
                if (child.value) this.renderNode(child.value, subs, acc);
                acc.push('"');
              }
            }
            acc.push(">");
            for (const child of node.children) {
              if (child.type !== "attribute") this.renderNode(child, subs, acc);
            }
            acc.push("</", node.name, ">\n");
            return;
          }
          case "value":
            acc.push(escapeXmlText(node.value.string));
            return;
          case "cdata":
            acc.push("<![CDATA[", escapeXmlText(node.text), "]]>");
            return;
          case "entityref":
            acc.push("&", node.name, ";");
            return;
          case "normalSub":
          case "condSub": {
            const sub = subs[node.index];
            if (!sub) return;
            if (sub.kind === "bxml" && sub.root) {
              this.renderNodes(sub.root.templateTree, sub.root.substitutions, acc);
            } else {
              acc.push(escapeXmlText(sub.string));
            }
            return;
          }
          default:
            return;
        }
      }

      renderRootToXml(root) {
        const acc = [];
        this.renderNodes(root.templateTree, root.substitutions, acc);
        return acc.join("");
      }

      parseFile() {
        const dv = this.dv;
        const magicBytes = String.fromCharCode(...this.u8.subarray(0, 8));
        if (magicBytes !== "ElfFile ") throw new EvtxParseError("Not an EVTX file (bad magic)");
        const headerChunkSize = dv.getUint16(40, true);
        const records = [];
        const errors = [];
        let ofs = headerChunkSize || 4096;
        let chunkIndex = 0;
        while (ofs + 0x10000 <= this.buf.byteLength) {
          const chunkMagic = String.fromCharCode(...this.u8.subarray(ofs, ofs + 8));
          if (chunkMagic !== "ElfChnk ") break;
          const chunk = { fileOffset: ofs };
          try {
            this.loadChunkStrings(chunk);
            this.loadChunkTemplates(chunk);
            const freeSpaceOffset = dv.getUint32(ofs + 48, true);
            let recOff = ofs + 512;
            const recEnd = ofs + freeSpaceOffset;
            while (recOff < recEnd - 24) {
              const magic = dv.getUint32(recOff, true);
              if (magic !== 0x00002a2a) break;
              const size = dv.getUint32(recOff + 4, true);
              if (size <= 0 || size > 0x10000 || recOff + size > this.buf.byteLength) break;
              try {
                const recordNum = dv.getBigUint64(recOff + 8, true);
                const filetime = dv.getBigUint64(recOff + 16, true);
                const timeCreated = fileTimeToDate(filetime);
                const root = this.parseRoot(recOff + 24, chunk, size - 24 - 4);
                const xml = this.renderRootToXml(root);
                records.push({ recordNumber: Number(recordNum), timeCreated, xml, chunkIndex });
              } catch (e) {
                errors.push({ recOff, chunkIndex, message: String((e && e.message) || e) });
              }
              recOff += size;
            }
          } catch (e) {
            errors.push({ chunkIndex, message: "chunk error: " + String((e && e.message) || e) });
          }
          ofs += 0x10000;
          chunkIndex++;
        }
        return { records, errors };
      }
    }

function parseEvtxArrayBuffer(arrayBuffer) {
      const reader = new EvtxReader(arrayBuffer);
      return reader.parseFile();
    }

const splitEventBlocks = (rawValue) => {
    const text = normalizeLogText(rawValue);
    if (!text) return [];
    const xmlBlocks = text.match(/<Event[\s>][\s\S]*?<\/Event>/gi);
    if (xmlBlocks && xmlBlocks.length > 1) return xmlBlocks;

    const idPattern = /(?:<EventID[^>]*>|Event ID\s*[:=]|이벤트 ID\s*[:=]|\bId\s*[:=])/i;

    // 1순위: 빈 줄로 구분된 문단마다 이벤트 ID가 있으면 문단 단위로 분리 (Format-List, 순차 붙여넣기 등)
    const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
    const paragraphsWithId = paragraphs.filter((p) => idPattern.test(p));
    if (paragraphsWithId.length > 1) return paragraphsWithId;

    // 2순위: 빈 줄 구분이 없으면 각 이벤트 정보의 맨 앞 필드(로그 이름)를 기준으로 분리해
    // 원본·이벤트 ID 등 뒤따르는 필드가 다른 이벤트로 잘못 섞이지 않게 한다.
    const recordStartPattern = /(?:Log Name|로그 이름)\s*[:=]/gi;
    const startIndexes = [];
    let match;
    while ((match = recordStartPattern.exec(text))) startIndexes.push(match.index);
    if (startIndexes.length > 1) {
      const blocks = startIndexes.map((startIndex, i) => {
        const end = i + 1 < startIndexes.length ? startIndexes[i + 1] : text.length;
        return text.slice(startIndex, end).trim();
      }).filter((block) => idPattern.test(block));
      if (blocks.length > 1) return blocks;
    }

    return [text];
  };

const findEventViewerEntries = ({ id, source }) => {
    const normalizedId = String(id || "").trim();
    const normalizedSource = normalizeEventSource(source);
    const entries = data.eventViewerCodes || [];
    return entries.filter((item) => {
      const idMatch = !normalizedId || String(item.id) === normalizedId;
      const sourceNames = [item.source, ...(item.sourceAliases || [])].map(normalizeEventSource);
      const sourceMatch = !normalizedSource || sourceNames.some((itemSource) => itemSource.includes(normalizedSource) || normalizedSource.includes(itemSource));
      return idMatch && sourceMatch;
    });
  };

const extractEventViewerFields = (rawValue) => {
    // 이벤트 뷰어의 "일반" 탭을 복사하면 "이벤트 ID(E):", "원본(S):"처럼
    // 필드명 뒤에 1~3자 약어가 괄호로 붙는 경우가 많아, 필드 정규식이
    // 콜론을 못 찾고 실패한다. 값 추출 전에 이 약어 괄호만 제거한다.
    const masked = maskEventPrivacy(normalizeLogText(rawValue)).replace(/\([A-Za-z가-힣0-9]{1,3}\)(?=\s*[:=])/g, "");
    const get = (patterns) => firstMatch(masked, patterns);
    const id = get([
      /<EventID[^>]*>(\d+)<\/EventID>/i,
      /(?:Event ID|이벤트 ID)\s*[:=]\s*(\d+)/i,
      /^\s*Id\s*[:=]\s*(\d+)/im,
      /^\s*(?:오류|경고|정보)?\s*(\d{1,5})\s+(?:Kernel|Disk|Ntfs|Display|WHEA|Application|EventLog|Service)/im,
    ]);
    const source = get([
      /<Provider[^>]+Name=["']([^"']+)["']/i,
      /(?:Source|원본|ProviderName)\s*[:=]\s*([^\r\n<]+)/i,
    ]);
    const level = get([
      /(?:Level|수준|LevelDisplayName)\s*[:=]\s*([^\r\n<]+)/i,
      /<Level>(\d+)<\/Level>/i,
    ]);
    const time = get([
      /<TimeCreated[^>]+SystemTime=["']([^"']+)["']/i,
      // 이벤트 뷰어 "일반" 탭 복사본의 "Date:"/"날짜:" 줄(가장 흔한 형식)
      /^\s*(?:Date|날짜|Logged|기록된 날짜)\s*[:=]\s*([^\r\n<]+)/im,
      /(?:Date and Time|날짜 및 시간|TimeCreated|시간)\s*[:=]\s*([^\r\n<]+)/i,
    ]);
    const logName = get([
      /<Channel>([^<]+)<\/Channel>/i,
      /(?:Log Name|로그 이름)\s*[:=]\s*([^\r\n<]+)/i,
    ]);
    const task = get([/(?:Task Category|작업 범주|TaskDisplayName)\s*[:=]\s*([^\r\n<]+)/i]);
    const bugcheckCode = get([/<Data Name=["']BugcheckCode["']>([^<]+)<\/Data>/i, /BugcheckCode\s*[:=]?\s*(0x[0-9a-fA-F]+|\d+)/i]);
    // Event 41의 PowerButtonTimestamp: 0이 아니면 전원 버튼을 길게 눌러 강제 종료한 기록이다(Microsoft 문서).
    const powerButtonTimestamp = get([/<Data Name=["']PowerButtonTimestamp["']>([^<]+)<\/Data>/i, /PowerButtonTimestamp\s*[:=]?\s*(\d+)/i]);
    // WER-SystemErrorReporting/BugCheck 1001은 "The bugcheck was: 0x..." /
    // "오류 검사: 0x..." 문장에 정지 코드를 담는다. 위 BugcheckCode 필드와는
    // 다른 형식이라 별도 정규식이 필요하다(여러 건의 1001을 모아 정지 코드가
    // 서로 다른지 비교할 때 사용 — RAM 불량은 매번 다른 코드로 나타나는 경우가
    // 많다).
    const stopCode = get([/(?:bugcheck was|오류\s*검사)\s*[:：]?\s*(0x[0-9a-fA-F]+)/i]);
    const device = get([
      /(?:DeviceInstanceId|Device Name|장치 이름|DriverName|드라이버 이름)\s*[:=]\s*([^\r\n<]+)/i,
      /<Data Name=["'](?:DeviceInstanceId|DriverName)["']>([^<]+)<\/Data>/i,
    ]);
    const provider = get([
      /<Provider[^>]+Name=["']([^"']+)["']/i,
      /(?:ProviderName|공급자)\s*[:=]\s*([^\r\n<]+)/i,
    ]);
    const eventRecordId = get([
      /<EventRecordID>([^<]+)<\/EventRecordID>/i,
      /(?:EventRecordID|이벤트 레코드 ID)\s*[:=]\s*([^\r\n<]+)/i,
    ]);
    const computer = get([/<Computer>([^<]+)<\/Computer>/i, /(?:Computer|컴퓨터)\s*[:=]\s*([^\r\n<]+)/i]);
    const opcode = get([/<Opcode>([^<]+)<\/Opcode>/i, /(?:Opcode|작업 코드)\s*[:=]\s*([^\r\n<]+)/i]);
    const keywords = get([/<Keywords>([^<]+)<\/Keywords>/i, /(?:Keywords|키워드)\s*[:=]\s*([^\r\n<]+)/i]);
    const eventData = [];
    const dataMatches = masked.match(/<Data(?:\s+Name=["']([^"']+)["'])?>([\s\S]*?)<\/Data>/gi) || [];
    dataMatches.slice(0, 24).forEach((rawData) => {
      const match = rawData.match(/<Data(?:\s+Name=["']([^"']+)["'])?>([\s\S]*?)<\/Data>/i);
      if (!match) return;
      const value = match[2].trim();
      if (!value || /^(?:-+|없음|N\/A)$/i.test(value)) return;
      eventData.push({ name: match[1] || "값", value: value.slice(0, 240) });
    });
    const getDataValue = (names) => {
      const item = eventData.find(({ name }) => names.some((namePattern) => namePattern.test(name)));
      return item?.value || "";
    };
    const errorType = getDataValue([/errortype/i]);
    const errorSource = getDataValue([/errorsource/i]);
    const apicId = getDataValue([/apicid/i]);
    const getNamedData = (patterns) => getDataValue(patterns);
    const imageName = getNamedData([/imagename|image_name|faultingmodule|faulting_module/i]);
    const processName = getNamedData([/processname|process_name|applicationname|application_name/i]);
    const statusCode = getNamedData([/^status$|statuscode|status_code/i]);
    const errorCode = getNamedData([/^error(code)?$|error_code|ntstatus/i]);
    const failureBucketId = getNamedData([/failurebucketid|failure_bucket_id|bucketid/i]);
    const reportId = getNamedData([/^reportid$|report_id|werreportid/i]);
    const deviceName = getNamedData([/^devicename$|device_name|friendlyname/i]);
    const volumeName = getNamedData([/volumename|volume_name|driveletter/i]);
    const parameters = [1, 2, 3, 4].map((number) => getNamedData([new RegExp(`^param(?:eter)?${number}$`, "i")])).filter(Boolean);
    // <System>은 이벤트 하나마다 함께 들어 있으므로 XML 반복 횟수는 <Event>만 센다.
    const xmlRecordCount = (masked.match(/<Event(?=[\s>])/gi) || []).length;
    const textRecordCount = (masked.match(/(?:Event ID|이벤트 ID)\s*[:=]/gi) || []).length;
    const recordCount = Math.max(1, xmlRecordCount, textRecordCount);
    return {
      id, source, level, time, logName, task, bugcheckCode, powerButtonTimestamp, stopCode, device, provider,
      eventRecordId, computer, opcode, keywords, errorType, errorSource, apicId,
      imageName, processName, statusCode, errorCode, failureBucketId, reportId,
      deviceName, volumeName, parameters, eventData,
      rawDataLength: getDataValue([/rawdata/i]).length, recordCount, masked
    };
  };

function renderImproveConsentHtml(key, subject) {
  return `<label class="ai-improvement-consent" style="display:flex;gap:.5rem;align-items:flex-start;margin:.7rem 0;font-size:.85rem;line-height:1.55"><input type="checkbox" data-improve-consent="${key}" style="margin-top:.3rem;flex:none"><span><strong>[선택] 개선 활용 동의:</strong> ${subject} 동의하지 않아도 분석은 똑같이 이용할 수 있습니다. <a href="privacy.html#log-improvement">개인정보처리방침</a> <span class="muted" data-improve-status="${key}" role="status"></span></span></label>`;
}

const typeLabelLookup = { symptom: "증상", code: "오류코드", event: "이벤트", log: "로그 분석", minidump: "미니덤프", ai: "AI 질문" };

const eventOfficialLinks = {
    "kernel-power:41": [{ label: "Microsoft: Kernel-Power 41", href: "https://learn.microsoft.com/troubleshoot/windows-client/performance/event-id-41-restart" }],
    "whea-logger:1": [{ label: "Microsoft Learn: WHEA 하드웨어 오류 이벤트", href: "https://learn.microsoft.com/windows-hardware/drivers/whea/whea-hardware-error-events" }],
    "whea-logger:18": [{ label: "Microsoft: WHEA 하드웨어 오류", href: "https://learn.microsoft.com/windows-hardware/drivers/whea/whea-hardware-error-events" }],
    "disk:7": [{ label: "Microsoft: 디스크 오류 점검", href: "https://learn.microsoft.com/troubleshoot/windows-server/backup-and-storage/troubleshoot-data-corruption-and-disk-errors" }],
    "storahci:129": [{ label: "Microsoft: 저장장치 129·153 점검", href: "https://learn.microsoft.com/troubleshoot/windows-server/backup-and-storage/troubleshoot-data-corruption-and-disk-errors" }],
    "display:4101": [{ label: "Microsoft: 그래픽 TDR 동작", href: "https://learn.microsoft.com/windows-hardware/drivers/display/timeout-detection-and-recovery" }],
    "schannel:36874": [{ label: "Microsoft: Schannel 이벤트 36874", href: "https://learn.microsoft.com/previous-versions/windows/it-pro/windows-server-2012-r2-and-2012/dn786445(v=ws.11)" }],
    "schannel:36888": [{ label: "Microsoft: Schannel 이벤트 안내", href: "https://learn.microsoft.com/previous-versions/windows/it-pro/windows-server-2012-r2-and-2012/dn786445(v=ws.11)" }],
    "microsoft-windows-windows defender:5007": [{ label: "Microsoft Learn: Defender 이벤트 5007", href: "https://learn.microsoft.com/defender-endpoint/troubleshoot-microsoft-defender-antivirus" }],
    "application error:1000": [{ label: "Microsoft: Get-WinEvent", href: "https://learn.microsoft.com/powershell/module/microsoft.powershell.diagnostics/get-winevent" }],
    "windowsupdateclient:20": [{ label: "Microsoft: Windows Update 문제 해결", href: "https://support.microsoft.com/windows/troubleshoot-problems-updating-windows-188c2b0a-7a86-4fdb-93d6-4f8f3f3e9f3c" }]
  };

const NOISY_EVENT_SOURCE_PATTERN = /^(Microsoft-Windows-HttpService|Microsoft-Windows-FilterManager|DCOM|Microsoft-Windows-Kernel-General|Microsoft-Windows-Kernel-Boot|Microsoft-Windows-Configuration-Change-Monitor|Microsoft-Windows-UserPnp|WPDClassInstaller|Service Control Manager)$/i;

// EVTX·XML의 SystemTime은 UTC("2026-09-18 07:54:10.519+00:00")로 나온다. 같은 화면의 다른 시각은
// 모두 이 PC의 시간대라, 그대로 보이면 9시간이 어긋난 값으로 오해하기 쉬워 지역 시각으로 바꿔 보인다.
const displayEventTime = (raw) => {
  const text = String(raw || "");
  if (!/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(text)) return text;
  const date = new Date(text.replace(" ", "T"));
  return Number.isNaN(date.getTime()) ? text : `${date.toLocaleString("ko-KR")} (이 PC의 시간대 기준)`;
};

const renderEventViewerResult = ({ entry, fields, repeatCount, selectedLevel, eventTime, timing }) => {
    if (!entry) {
      const missingTotal = recordMissingEvent({ id: fields?.id, source: fields?.source, level: selectedLevel || fields?.level, time: fields?.time || eventTime });
      const driverInfo = lookupDriverModule(fields?.source);
      const levelLabel = String(selectedLevel || fields?.level || "").trim();
      const isSevere = /치명적|오류|critical|error/i.test(levelLabel);
      const eventDataLines = (fields?.eventData || []).slice(0, 6).map(({ name, value }) => `${name ? `${name}: ` : ""}${value}`).filter(Boolean);
      const missingNote = `<p class="event-missing-note">이 이벤트 ID는 사이트 DB에 아직 없어 미등록 이벤트로 기록해 뒀습니다(누적 ${missingTotal}건). 나중에 모아서 사이트에 추가할 수 있도록 내보낼 수 있습니다.<br><button type="button" class="btn secondary" data-export-missing-events>기록 내보내기</button></p>`;
      // 사이트 DB에는 없어도 원본이 알려진 하드웨어 드라이버 모듈이면(nvlddmkm 등)
      // 그 자체로 강한 단서다. 일반 안내로 뭉개지 않고 무슨 드라이버인지 바로
      // 알려주고, 진단 카트(종합 AI 분석)에도 담을 수 있게 한다 — 지금까지는
      // 매칭된 entry가 있을 때만 카트에 담을 수 있어 이런 신호는 그냥 버려졌다.
      if (driverInfo) {
        const urgencyLine = isSevere
          ? `${escapeEventText(levelLabel)} 수준으로 기록되어 있어, 실제로 이 드라이버·장치에서 문제가 발생했을 가능성이 있습니다.`
          : "정보·경고 수준이지만, 화면 멈춤·장치 끊김 같은 증상과 시각이 겹치는지 확인해 보세요.";
        const basketButton = buildAddToBasketButton({
          type: "event",
          key: `driver-${fields?.id || "0"}-${fields?.source || "unknown"}`,
          title: `${driverInfo.vendor} ${driverInfo.category} 이벤트 (ID ${fields?.id || "?"})`,
          summary: driverInfo.desc,
          causes: [driverInfo.desc, ...eventDataLines],
          checks: [],
          time: fields?.time || eventTime,
          tone: isSevere ? "danger" : "info",
          evidence: buildEventEvidence({ fields, repeatCount, selectedLevel, eventTime }),
        });
        return `<div class="event-empty event-empty--driver"><strong>${escapeEventText(driverInfo.vendor)} ${escapeEventText(driverInfo.category)}가 남긴 이벤트입니다.</strong><p>이벤트 ID ${escapeEventText(fields?.id || "")}는 사이트 DB에 없지만, 원본 <strong>${escapeEventText(fields?.source || "")}</strong>은 ${escapeEventText(driverInfo.desc)}</p><p>${urgencyLine}</p>${eventDataLines.length ? `<section class="event-detail-values"><h5>XML 세부값</h5><ul>${eventDataLines.map((line) => `<li>${escapeEventText(line)}</li>`).join("")}</ul></section>` : ""}<div class="result-card-actions">${basketButton}</div>${missingNote}</div>`;
      }
      const extractedHint = fields?.eventData?.length ? `<p>XML에서 세부값 ${fields.eventData.length}개를 읽었지만, 현재 사이트의 해석 데이터에는 없는 이벤트입니다.</p>` : "";
      const severeBasketButton = isSevere ? `<div class="result-card-actions">${buildAddToBasketButton({
        type: "event",
        key: `unmatched-${fields?.id || "0"}-${fields?.source || "unknown"}`,
        title: `미등록 이벤트 (ID ${fields?.id || "?"} · ${fields?.source || "원본 미상"})`,
        summary: `${levelLabel} 수준으로 기록된 미등록 이벤트입니다.`,
        causes: eventDataLines,
        checks: [],
        time: fields?.time || eventTime,
        tone: "danger",
        evidence: buildEventEvidence({ fields, repeatCount: 1, selectedLevel, eventTime }),
      })}</div>` : "";
      return `<div class="event-empty"><strong>사이트에 등록되지 않은 이벤트입니다.</strong><p>이벤트 ID ${escapeEventText(fields?.id || "")} ${fields?.source ? `(${escapeEventText(fields.source)})` : ""}의 일반적인 의미를 아직 제공하지 않습니다. 원본과 XML 세부값을 보관해 Microsoft 문서나 전문가와 함께 확인하세요.</p>${extractedHint}${severeBasketButton}${missingNote}<p><a href="event-viewer-guide.html">이벤트 ID·원본·XML 확인 방법</a></p></div>`;
    }
    const tone = getEventTone(entry, repeatCount);
    const relatedCodes = (entry.relatedCodes || []).map((codeValue) => {
      const code = findErrorCode(codeValue);
      return code ? `<a href="${code.detailPage || code.link}">${escapeEventText(codeValue)}</a>` : `<span>${escapeEventText(codeValue)}</span>`;
    }).join("");
    const relatedGuides = (entry.relatedGuides || []).map((href) => {
      const symptom = (data.symptoms || []).find((item) => item.link === href);
      return `<a href="${escapeEventText(href)}">${escapeEventText(symptom?.title || "관련 증상 가이드")}</a>`;
    }).join("");
    const officialKey = `${entry.source}:${entry.id}`.toLowerCase();
    const officialLinks = (eventOfficialLinks[officialKey] || []).map((item) =>
      `<a href="${item.href}" target="_blank" rel="noopener noreferrer">${escapeEventText(item.label)}</a>`
    ).join("");
    const observed = [
      fields.logName && ["로그", fields.logName], (fields.time || eventTime) && ["발생 시각", displayEventTime(fields.time || eventTime)],
      fields.task && ["작업 범주", fields.task], fields.bugcheckCode && ["BugcheckCode", fields.bugcheckCode],
      fields.device && ["장치·드라이버", fields.device], fields.imageName && ["이미지·모듈", fields.imageName],
      fields.processName && ["프로세스", fields.processName], selectedLevel && ["입력 수준", selectedLevel],
      repeatCount && ["반복 횟수", `${repeatCount}회`]
    ].filter(Boolean);
    const extracted = [
      fields.provider && ["공급자", fields.provider], fields.eventRecordId && ["레코드 ID", fields.eventRecordId],
      fields.computer && ["컴퓨터", fields.computer], fields.opcode && ["Opcode", fields.opcode],
      fields.keywords && ["Keywords", fields.keywords], fields.errorType && ["오류 유형", fields.errorType],
      fields.errorSource && ["오류 원본", fields.errorSource], fields.apicId && ["APIC ID", fields.apicId]
      , fields.statusCode && ["상태 코드", fields.statusCode], fields.errorCode && ["오류 코드", fields.errorCode]
      , fields.deviceName && ["장치 이름", fields.deviceName], fields.volumeName && ["볼륨", fields.volumeName]
      , fields.failureBucketId && ["FailureBucketId", fields.failureBucketId], fields.reportId && ["ReportId", fields.reportId]
      , ...((fields.parameters || []).length ? [["매개변수", fields.parameters.join(" · ")]] : [])
    ].filter(Boolean);
    const dataRows = (fields.eventData || []).filter(({ name }) => !/rawdata/i.test(name)).slice(0, 8);
    // 텍스트 저장·복사에 공통으로 쓰는 전체 결과 텍스트. 이벤트 ID·발생 시각·
    // 세부값뿐 아니라 원인 후보·점검 순서·주의사항까지 담아 수리점·커뮤니티에
    // 공유하기 전 한 파일로 정리할 수 있게 한다. fields는 이미 maskEventPrivacy를
    // 거친 값이라 별도 마스킹이 필요 없다.
    const fullResultText = [
      `이벤트 ${entry.id} · ${entry.source}`,
      entry.summary,
      `위험도: ${tone.label}`,
      `발생 시각: ${displayEventTime(fields.time || eventTime) || "입력되지 않음"}`,
      `반복 횟수: ${repeatCount}회`,
      ...(timing ? [`반복 패턴: ${timing.rangeText} · ${timing.patternLabel}`, ...(timing.nearbyText ? [timing.nearbyText] : [])] : []),
      ...extracted.map(([label, value]) => `${label}: ${value}`),
      "", "◆ 주요 원인 후보", ...entry.causes.map((v) => `- ${v}`),
      "", "◆ 먼저 할 점검", ...entry.checks.map((v, i) => `${i + 1}. ${v}`),
      "", "◆ 주의할 점", ...entry.warnings.map((v) => `- ${v}`),
      "", "※ 이벤트 하나만으로 특정 부품 고장을 확정할 수 없습니다. 같은 시각의 다른 이벤트, 반복 조건을 함께 비교하세요.",
      "  이 결과는 브라우저에서 생성되었으며 컴퓨터 이름·사용자 이름은 자동으로 가려졌습니다. — itsvc.co.kr"
    ].join("\n");
    const toneHint = tone.key === "danger"
      ? "반복되면 중요한 파일을 먼저 백업하고 원인 점검을 시작하세요."
      : tone.key === "warning"
        ? "한 번의 기록보다 같은 작업에서 반복되는지 확인하는 것이 중요합니다."
        : tone.key === "info"
          ? "드라이버와 설정 변경 시점을 먼저 비교해 보세요."
          : "실제 증상과 같은 시각에 발생했는지 확인한 뒤 판단하세요.";
    return `
      <article class="event-result event-result--${tone.key}">
        <header class="event-result-head">
          <div><span class="event-id">이벤트 ${escapeEventText(entry.id)}</span><h4>${escapeEventText(entry.source)}</h4></div>
          <span class="event-risk">${tone.label}</span>
        </header>
        <section class="event-quick-summary"><span>한눈에 보기</span><strong>${escapeEventText(entry.summary)}</strong><p>${toneHint}</p></section>
        ${timing ? `<section class="event-timing-note"><h5>반복 패턴</h5><p>${escapeEventText(timing.rangeText)} · ${escapeEventText(timing.patternLabel)}</p>${timing.nearbyText ? `<p class="event-timing-nearby">${escapeEventText(timing.nearbyText)}</p>` : ""}</section>` : ""}
        ${observed.length ? `<dl class="event-observed">${observed.map(([label, value]) => `<div><dt>${escapeEventText(label)}</dt><dd>${escapeEventText(value)}</dd></div>`).join("")}</dl>` : ""}
        ${(extracted.length || dataRows.length || fields.rawDataLength) ? `<section class="event-detail-values"><h5>자동 추출된 세부값</h5>${extracted.length ? `<dl>${extracted.map(([label, value]) => `<div><dt>${escapeEventText(label)}</dt><dd>${escapeEventText(value)}</dd></div>`).join("")}</dl>` : ""}${dataRows.length ? `<details class="event-technical-details"><summary>XML 이벤트 데이터 ${dataRows.length}개 보기</summary><div class="event-data-list">${dataRows.map(({ name, value }) => `<div class="event-data-row"><span>${escapeEventText(name)}</span><code>${escapeEventText(value)}</code></div>`).join("")}</div></details>` : ""}${fields.rawDataLength ? `<p class="event-raw-note">RawData ${fields.rawDataLength}자도 추출됐습니다. 값이 길어 화면에는 요약하지 않았으며, 원문 XML은 별도로 보관할 수 있습니다.</p>` : ""}</section>` : ""}
        <section><h5>이 기록만으로 확정할 수 없는 내용</h5><p>이벤트 하나만으로 특정 부품 고장이나 드라이버 문제를 확정할 수 없습니다. 발생 직전 작업, 같은 시각의 다른 이벤트, 반복 조건을 함께 비교해야 합니다.</p></section>
        <div class="event-result-grid">
          <section><h5>주요 원인 후보</h5><ul>${entry.causes.map((value) => `<li>${escapeEventText(value)}</li>`).join("")}</ul></section>
          <section><h5>먼저 할 점검</h5><ol>${entry.checks.map((value) => `<li>${escapeEventText(value)}</li>`).join("")}</ol></section>
        </div>
        <section class="event-warning"><h5>주의할 점</h5><ul>${entry.warnings.map((value) => `<li>${escapeEventText(value)}</li>`).join("")}</ul></section>
        ${(relatedCodes || relatedGuides || officialLinks || entry.detailPage) ? `<nav class="event-links" aria-label="관련 자료">${entry.detailPage ? `<a href="${entry.detailPage}">이 이벤트 상세 설명</a>` : ""}${relatedCodes}${relatedGuides}${officialLinks}</nav>` : ""}
        <div class="result-card-actions">
          ${buildSaveCardButton({
            eyebrow: `이벤트 ${entry.id} · ${entry.source}`,
            title: `${entry.source} ${entry.id}`,
            tone: tone.key,
            lines: [entry.summary, `반복 횟수: ${repeatCount}회`, tone.label]
          })}
          ${buildAddToBasketButton({
            type: "event",
            key: `${entry.id}-${entry.source}`,
            title: `이벤트 ${entry.id} · ${entry.source}`,
            summary: entry.summary,
            causes: entry.causes,
            checks: entry.checks,
            time: fields.time || eventTime,
            tone: tone.key,
            evidence: buildEventEvidence({ fields, entry, repeatCount, selectedLevel, eventTime, timing }),
          })}
          <button class="btn secondary" type="button" data-copy-event-result="${escapeEventText(fullResultText)}">결과 복사</button>
          <button class="btn secondary save-text-btn" type="button" data-save-text-simple="${escapeEventText(fullResultText)}" data-save-text-filename="이벤트-${escapeEventText(entry.id)}-${escapeEventText(entry.source)}">텍스트로 저장</button>
          <p class="log-privacy-note">서버 전송 없이 브라우저에서 만들어지며, 컴퓨터 이름·사용자 이름은 저장 전 자동으로 가려집니다.</p>
        </div>
      </article>`;
  };

const renderBoardDetail = (part) => {
    const symptoms = (part.symptoms || []).map((name) => `<li>${name}</li>`).join("");
    const codes = (part.codes || []).map((code) => {
      const item = findErrorCode(code);
      return item
        ? `<a class="board-code" href="${item.detailPage || item.link}">${code}</a>`
        : `<span class="board-code">${code}</span>`;
    }).join("");
    const cases = (part.cases || []).map((item) => `<li>${item}</li>`).join("");
    const relatedLinks = (part.symptoms || []).map((name) => {
      const symptom = (data.symptoms || []).find((item) => item.title === name);
      return symptom ? `<a class="related-guide-link" href="${symptom.link}"><strong>${symptom.title}</strong><span>${symptom.summary}</span></a>` : "";
    }).filter(Boolean).join("");
    return `
      <article class="board-detail-card">
        <p class="eyebrow">인터랙티브 부품도</p>
        <h3>${part.label}</h3>
        <p class="lead">${part.summary}</p>
        <p class="board-note">${part.note}</p>
        <div class="board-chip-row">${codes}</div>
        <div class="board-detail-block">
          <h4>자주 연결되는 증상</h4>
          <ul class="mini-list">${symptoms}</ul>
        </div>
        ${cases ? `<div class="board-detail-block"><h4>대표 오류 사례</h4><ul class="mini-list">${cases}</ul></div>` : ""}
        <div class="board-detail-block">
          <h4>관련 글</h4>
          <div class="related-guide-grid">${relatedLinks}</div>
        </div>
      </article>
    `;
  };

const renderBoardArtwork = () => `
    <div class="board-artwork">
      <img
        class="board-image"
        loading="lazy"
        src="assets/diagnostic-pc-parts-v2.jpg"
        width="1672"
        height="941"
        decoding="async"
        alt="메인보드 보조전원, CPU, RAM, GPU, M.2 SSD, SATA 포트, CMOS 배터리와 PSU가 표시된 데스크톱 PC 부품도"
      >
    </div>
  `;

const renderBoardSection = () => {
    const parts = data.boardParts || [];
    if (!parts.length) return "";
    return `
      <section class="board-section" aria-label="PC 부품도 진단">
        <div class="board-lab">
          <div class="board-canvas" data-board-canvas>
            <div class="board-frame">
              <div class="board-glow"></div>
              <div class="board-board">
                ${renderBoardArtwork()}
                <div class="board-circuit board-circuit--one"></div>
                <div class="board-circuit board-circuit--two"></div>
                <div class="board-circuit board-circuit--three"></div>
                ${parts.map((part) => `
                  <button
                    type="button"
                    class="board-hotspot"
                    data-board-part
                    data-part-id="${part.id}"
                    style="--x:${part.position.x}%; --y:${part.position.y}%; --w:${part.hitbox?.w || 18}%; --h:${part.hitbox?.h || 18}%"
                    aria-label="${part.label}"
                  >
                    <span class="sr-only">${part.shortLabel || part.label}</span>
                  </button>
                `).join("")}
              </div>
            </div>
          </div>
          <aside class="board-detail" data-board-detail aria-live="polite"></aside>
        </div>
      </section>
    `;
  };

  // 시간축 파싱 보조 함수. 화면(시간축 리포트)과 Web Worker(대용량 파싱) 양쪽에서 쓰므로 DOM에 기대지 않는 바깥쪽에 둔다.
  const hasExplicitZone = (raw) => /(?:Z|[+-]\d{2}:?\d{2})\s*$/i.test(String(raw || "").trim());
  const levelOf = (raw) => {
    const value = String(raw || "").toLowerCase().trim();
    if (/^[1-4]$/.test(value)) return Number(value);
    if (/critical|위험|치명|심각/.test(value)) return 1;
    if (/error|오류/.test(value)) return 2;
    if (/warning|경고/.test(value)) return 3;
    if (/information|정보|info/.test(value)) return 4;
    return 4;
  };
  const quickXmlEvent = (xml, fallbackTime) => {
    const id = (xml.match(/<EventID[^>]*>(\d+)<\/EventID>/i) || [])[1];
    if (!id) return null;
    const timeAttr = (xml.match(/<TimeCreated[^>]*SystemTime=["']([^"']+)["']/i) || [])[1];
    const hasFallback = fallbackTime instanceof Date && !Number.isNaN(fallbackTime.getTime());
    const t = hasFallback ? fallbackTime.getTime() : (timeAttr ? Date.parse(timeAttr.replace(" ", "T")) : NaN);
    if (Number.isNaN(t)) return null;
    return {
      t,
      // EVTX 레코드 시각은 FILETIME(UTC)이다. 텍스트·XML은 SystemTime에 Z/오프셋이 있을 때만 UTC 명시로 본다.
      utc: hasFallback ? true : hasExplicitZone(timeAttr),
      id,
      source: (xml.match(/<Provider[^>]*Name=["']([^"']+)["']/i) || [])[1] || "",
      level: levelOf((xml.match(/<Level>(\d+)<\/Level>/i) || [])[1]),
      bugcheck: (xml.match(/<Data Name=["']BugcheckCode["']>([^<]+)<\/Data>/i) || [])[1] || "",
    };
  };
  // Web Worker 안에서 불러오면(document 없음) DOM 코드는 건너뛰고 무거운 파서만 돌려준다(시간축 대용량 파싱용).
  if (typeof document === "undefined") {
    return { parseEvtxArrayBuffer, analyzeHardwareLog, quickXmlEvent, setHardwareLogMeta: (meta) => { currentHardwareLogMeta = meta; } };
  }
const diagnosticRoot = document.querySelector("[data-diagnostic-root]");

if (diagnosticRoot) {
    const symptomGroups = [
      { key: "all", label: "전체" },
      { key: "boot", label: "부팅" },
      { key: "power", label: "전원" },
      { key: "device", label: "장치" },
      { key: "performance", label: "성능" },
      { key: "display", label: "화면·그래픽" },
      { key: "storage", label: "저장장치" },
      { key: "laptop", label: "노트북" },
      { key: "print", label: "프린터·네트워크" },
      { key: "nas", label: "NAS" },
    ];
    const symptomGroupMap = {
      boot: new Set(["auto-repair", "bsod-critical-process", "update-fail-loop", "startup-slow", "win11-upgrade-blocked"]),
      power: new Set(["gaming-reboot", "overheat-shutdown", "sleep-resume-fail", "no-power", "amd-cpu-cooler-pressure-no-post"]),
      device: new Set(["printer-add-freeze", "no-display", "dual-monitor-dp-not-detected", "nvme-delay", "usb-not-detected", "wifi-disconnect", "sound-not-working", "bluetooth-not-found", "gpu-coil-whine", "gpu-not-detected", "screen-flicker", "printer-offline", "update-network-broken", "keyboard-mouse-not-detected", "fan-noise", "network-drive-error", "err-connection-refused", "specific-website-not-loading", "remote-desktop-not-connecting", "pawnio-driver-sensor-not-read"]),
      performance: new Set(["explorer-freeze", "taskbar-freeze", "disk-usage-100", "app-not-launching", "black-screen-after-login", "browser-not-responding", "install-failure", "game-launch-error", "game-connection-error", "activation-error", "ms-account-login-fail", "copy-paste-not-working", "store-error"]),
    };
    let selectedSymptomGroup = "all";
    let selectedSymptomId = "";
    // 분야가 없던 증상 43개를 기존 4개 분야에 채운다(이전에는 '전체'에서만 보였음).
    ["windows-11-24h2-update-fail", "bootmgr-missing-boot-device-not-found", "bitlocker-recovery-key-screen", "login-screen-freeze"].forEach((id) => symptomGroupMap.boot.add(id));
    ["microphone-not-detected", "webcam-not-detected", "keyboard-specific-keys-not-working", "earphone-one-side-no-sound", "gamepad-controller-not-detected", "laptop-touchpad-not-working", "phone-link-not-working", "hdd-clicking-noise", "external-drive-not-detected"].forEach((id) => symptomGroupMap.device.add(id));
    ["windows-click-unresponsive", "game-lag-fps-drop", "kakaotalk-pc-not-launching", "certificate-not-recognized", "c-drive-storage-full", "pc-overall-slow", "windows-search-not-working", "windows-shell-multiple-apps-not-opening", "file-in-use-cannot-delete", "cpu-usage-100", "dxgi-device-removed-game-crash", "display-driver-crash"].forEach((id) => symptomGroupMap.performance.add(id));
    // 새 분야는 증상 id의 낱말로 묶는다. NAS 증상은 NAS에만 넣는다.
    const symptomGroupPattern = {
      display: /display|monitor|gpu|screen|dxgi|flicker|tearing/,
      storage: /drive|hdd|disk|nvme|ssd|storage|bitlocker|file-in-use/,
      laptop: /^laptop-/,
      print: /print|network|wifi|shared/,
    };
    const symptomMatchesGroup = (item, group) => {
      if (group === "all") return true;
      const id = String(item.id);
      if (group === "nas") return id.startsWith("nas-");
      if (symptomGroupPattern[group]) return !id.startsWith("nas-") && symptomGroupPattern[group].test(id);
      return Boolean(symptomGroupMap[group]?.has(id));
    };
    // 전원 불안정 계열 증상: 원인이 겹치는 경우가 많아 다른 증상을 함께 담아
    // 종합진단하도록 유도하고, 이번 달 Windows 업데이트 이슈도 함께 안내한다.
    const POWER_INSTABILITY_SYMPTOM_IDS = new Set(["gaming-reboot", "overheat-shutdown", "sleep-resume-fail", "no-power", "no-display", "amd-cpu-cooler-pressure-no-post"]);
    const buildPowerInstabilityHints = (symptom) => {
      if (!POWER_INSTABILITY_SYMPTOM_IDS.has(symptom.id)) return "";
      return `
        <div class="result-hint result-hint--basket">
          <p><strong>화면 미출력, 간헐적 재부팅, 사용 중 다운처럼 증상이 여러 개 겹치나요?</strong> 관련 증상을 각각 "진단 카트에 담기"로 모은 뒤 종합진단 탭에서 함께 분석하면 원인을 더 좁힐 수 있습니다.</p>
        </div>
        <div class="result-hint result-hint--update">
          <p><strong>⚠ 최근 Windows 업데이트 이후 증상이 시작됐나요?</strong> 이번 달 배포된 업데이트에서 비슷한 증상이 이미 보고된 경우가 있습니다. <a href="windows-update-tracker.html">이번 달 업데이트 이슈 확인 →</a></p>
        </div>
      `;
    };
    const renderSymptomCard = (item) => `
      <button class="diag-card${item.id === selectedSymptomId ? " active" : ""}" data-symptom="${item.id}">
        <span class="diag-title">${item.title}</span>
        <span class="diag-summary">${item.summary}</span>
      </button>
    `;

    document.querySelector('.diagnostic-static')?.setAttribute('hidden', '');
    diagnosticRoot.innerHTML = `
      <section class="diag-start" aria-labelledby="diag-start-title">
        <h3 id="diag-start-title" class="diag-start__title">어디서 시작할까요? <span>파일이 없어도 괜찮아요</span></h3>
        <div class="diag-start__cards">
          <article class="diag-start__card">
            <span class="diag-start__badge diag-start__badge--easy">추천 · 쉬움</span>
            <h4>증상만 고르기</h4>
            <p>보이는 문제를 고르면 원인 후보와 점검 순서가 나옵니다.</p>
            <button type="button" class="btn primary" data-diagnostic-goto="symptom">증상으로 시작</button>
            <p class="diag-start__note">내용은 브라우저에서 처리합니다.</p>
          </article>
          <article class="diag-start__card">
            <span class="diag-start__badge">빠름</span>
            <h4>오류 코드 입력</h4>
            <p>화면에 뜬 코드를 넣어 주세요. 예: 0x800f081f</p>
            <button type="button" class="btn secondary" data-diagnostic-goto="code">코드로 찾기</button>
            <p class="diag-start__note">내용은 브라우저에서 처리합니다.</p>
          </article>
          <article class="diag-start__card">
            <span class="diag-start__badge diag-start__badge--adv">고급</span>
            <h4>로그 파일 올리기</h4>
            <p>이벤트 로그·덤프(블루스크린 기록)·센서 기록이 있을 때만 쓰세요.</p>
            <a class="btn secondary" href="#diag-file-start" data-diag-skip-to-files>파일 선택으로 이동</a>
            <p class="diag-start__note">덤프는 분석 서버로 전송, 나머지는 브라우저에서만 처리합니다.</p>
          </article>
        </div>
      </section>
      <div class="diagnostic-mode-tabs" role="tablist" aria-label="진단 방법 선택">
        <button type="button" class="diagnostic-mode-tab active" role="tab" aria-selected="true" aria-controls="diagnostic-symptom" data-diagnostic-mode="symptom"><strong>증상</strong><span>보이는 문제로 찾기</span></button>
        <button type="button" class="diagnostic-mode-tab" role="tab" aria-selected="false" aria-controls="diagnostic-code" data-diagnostic-mode="code"><strong>오류 코드</strong><span>코드 직접 입력</span></button>
        <button type="button" class="diagnostic-mode-tab" role="tab" aria-selected="false" aria-controls="diagnostic-parts" data-diagnostic-mode="parts"><strong>PC 부품</strong><span>이미지에서 선택</span></button>
        <button type="button" class="diagnostic-mode-tab" role="tab" aria-selected="false" aria-controls="diagnostic-event" data-diagnostic-mode="event"><strong>이벤트 뷰어</strong><span>ID·원본으로 찾기</span></button>
        <button type="button" class="diagnostic-mode-tab" role="tab" aria-selected="false" aria-controls="diagnostic-log" data-diagnostic-mode="log"><strong>센서 로그 분석</strong><span>온도·전력·클럭 확인</span></button>
        <a class="diagnostic-mode-tab" href="minidump-analyzer.html"><strong>미니덤프·이벤트 종합 분석</strong><span>BSOD 덤프+로그 정밀 판정</span></a>
        <button type="button" class="diagnostic-mode-tab" role="tab" aria-selected="false" aria-controls="diagnostic-ai" data-diagnostic-mode="ai"><strong>AI에게 물어보기</strong><span>자유롭게 질문하기</span></button>
        <button type="button" class="diagnostic-mode-tab diagnostic-mode-tab--combined" role="tab" aria-selected="false" aria-controls="diagnostic-combined" data-diagnostic-mode="combined"><strong>종합진단<span class="basket-tab-badge" data-basket-tab-count hidden>0</span></strong><span>모아서 한번에 분석</span></button>
      </div>

      <section id="diagnostic-symptom" class="diagnostic-mode-panel" role="tabpanel" data-diagnostic-panel="symptom">
        <div class="diagnostic-panel-head">
          <div>
            <p class="eyebrow">증상으로 찾기</p>
            <h3>현재 화면과 가장 가까운 증상을 선택하세요</h3>
            <p>증상 이름을 검색하거나 분야를 고르면 원인 후보와 첫 점검 순서를 보여줍니다.</p>
          </div>
        </div>
        <div class="symptom-toolbar">
          <label class="sr-only" for="symptom-search-input">증상 검색</label>
          <input id="symptom-search-input" class="code-input" type="search" placeholder="예: 검은 화면, 재부팅, USB" autocomplete="off" data-symptom-search>
          <div class="symptom-group-filters" aria-label="증상 분야 선택">
            ${symptomGroups.map((group) => `<button type="button" class="symptom-group-filter${group.key === "all" ? " active" : ""}" data-symptom-group="${group.key}">${group.label}</button>`).join("")}
          </div>
        </div>
        <div class="symptom-result-meta"><span data-symptom-count>${data.symptoms.length}개 증상</span></div>
        <div class="symptom-diagnosis-layout">
          <div class="diag-grid" data-symptom-grid>${data.symptoms.map(renderSymptomCard).join("")}</div>
          <aside class="result-panel" aria-live="polite">
            <h3>진단 결과</h3>
            <p class="muted">증상을 선택하면 가능한 원인과 점검 순서가 표시됩니다.</p>
            <div class="result-box" data-result-box>
              <p>현재 겪는 문제와 가장 가까운 증상을 선택해 주세요.</p>
            </div>
          </aside>
        </div>
      </section>

      <section id="diagnostic-code" class="diagnostic-mode-panel code-panel" role="tabpanel" data-diagnostic-panel="code" hidden>
        <div class="code-panel-head">
          <div><p class="eyebrow">오류 코드 입력</p><h3>오류 코드를 단서로 원인을 좁혀 보세요</h3></div>
          <p class="muted">예: 0xC000021A, 0x0000007B, 0x80070002</p>
        </div>
        <div class="code-search">
          <label class="sr-only" for="error-code-input">에러 코드</label>
          <span class="code-input-wrap"><input id="error-code-input" class="code-input" type="text" placeholder="에러 코드 입력" inputmode="text" autocomplete="off"><button type="button" class="code-input-x" data-code-input-x aria-label="입력한 코드 지우기" hidden>×</button></span>
          <div class="code-actions">
            <button class="btn primary code-button" type="button" data-code-search>확인</button>
            <button class="btn secondary code-button" type="button" data-code-clear>지우기</button>
          </div>
        </div>
        <p class="code-input-hint">화면에 뜬 코드를 그대로 넣어 주세요. <code>0x</code> 뒤 숫자만(예: 800f081f)도 찾습니다.</p>
        <div class="code-quick" aria-label="자주 찾는 코드"><span class="code-quick__label">자주 찾는 코드</span>${["0x800f081f", "0xC000021A", "0x80070002", "0x0000007B"].map((c) => `<button type="button" class="code-quick__chip" data-quick-code="${c}">${c}</button>`).join("")}</div>
        ${renderKindFilters()}
        <details class="code-analysis-guide" aria-labelledby="code-analysis-guide-title">
          <summary id="code-analysis-guide-title">오류 코드는 이렇게 분석하세요 (펼쳐 보기)</summary>
          <p>코드 하나만으로 고장 부품을 확정하지 않습니다. <strong>발생 시점, 직전에 한 작업, 반복 여부</strong>를 코드와 함께 비교해야 원인 범위를 줄일 수 있습니다.</p>
          <ol class="code-analysis-steps">
            <li><strong>코드를 원문 그대로 기록</strong><span>앞의 <code>0x</code>와 숫자·문자를 포함해 블루스크린, 이벤트 뷰어, 설치 화면에 표시된 값을 입력합니다.</span></li>
            <li><strong>발생 조건을 분리</strong><span>부팅 중인지, 게임·절전 복귀·업데이트 중인지, 특정 작업에서만 반복되는지 기록합니다.</span></li>
            <li><strong>원인 후보와 점검 결과를 대조</strong><span>결과의 원인 목록을 그대로 믿기보다 안전 모드, 기본 BIOS 설정, 드라이버 롤백처럼 되돌리기 쉬운 항목부터 비교합니다.</span></li>
            <li><strong>추가 증거로 확정 범위를 좁힘</strong><span>반복되면 이벤트 뷰어의 같은 시각 기록과 <a href="minidump-analyzer.html">미니덤프</a>를 함께 확인합니다.</span></li>
          </ol>
          <div class="code-analysis-note"><strong>입력 전에 같이 적어 두면 좋은 정보</strong><span>발생 시각 · 최근 설치·업데이트 · 온도·전원 상태 · 이벤트 ID · 덤프 파일 생성 여부</span></div>
          <p class="code-analysis-links"><a href="event-viewer-guide.html">이벤트 뷰어 기록 확인 방법</a><a href="common-error-codes.html">오류 코드 해석 기준 보기</a></p>
        </details>
        <div class="code-suggestions" data-code-suggestions hidden></div>
        <div class="code-history" data-code-history hidden></div>
        <div class="code-result result-box" data-code-result>
          <p>코드를 입력하면 관련 원인과 첫 점검 항목이 표시됩니다.</p>
        </div>
      </section>

      <section id="diagnostic-parts" class="diagnostic-mode-panel" role="tabpanel" data-diagnostic-panel="parts" hidden>
        <div class="diagnostic-panel-head">
          <div><p class="eyebrow">PC 부품으로 찾기</p><h3>이미지의 부품명을 선택해 관련 증상과 오류를 확인하세요</h3><p>CPU, RAM, GPU, 전원 커넥터, 저장장치 라벨에 마우스를 올리거나 클릭할 수 있습니다.</p></div>
        </div>
        <div class="board-preview-shell" data-board-root></div>
      </section>

      <section id="diagnostic-log" class="diagnostic-mode-panel log-panel" role="tabpanel" data-diagnostic-panel="log" hidden>
        <div class="code-panel-head">
          <div>
            <p class="eyebrow">센서 로그 분석</p>
            <h3>온도·전력·클럭 기록 확인</h3>
            <p>센서 기록에서 점검할 지점을 확인합니다. 오류 기록과 함께 판단하려면 결과를 종합진단으로 가져가세요.</p>
          </div>
          <p class="muted">HWiNFO·ITSVC CSV, CrystalDiskInfo, dxdiag, msinfo32</p>
        </div>
        <p class="log-privacy-note"><strong>브라우저 내 처리</strong> 파일과 입력 내용은 서버로 전송되지 않습니다.</p>
        <div class="log-format-picker">
          <p class="log-format-label">어떤 로그를 올리시나요?</p>
          <div class="log-format-btns" role="group" aria-label="로그 종류 선택">
            <button type="button" class="log-format-btn" data-log-format="dxdiag">dxdiag</button>
            <button type="button" class="log-format-btn" data-log-format="msinfo32">msinfo32</button>
            <button type="button" class="log-format-btn" data-log-format="crystaldiskinfo">CrystalDiskInfo</button>
            <button type="button" class="log-format-btn" data-log-format="hwinfo">HWiNFO</button>
          </div>
          <p class="log-format-hint" data-log-selection-status>로그 종류를 선택하면 해당 형식에 맞는 파일 첨부와 분석 기준이 활성화됩니다. 선택하지 않아도 텍스트 붙여넣기는 자동 판별합니다.</p>
        </div>

        <div class="card" style="margin-bottom:1rem">
          <p class="eyebrow" style="margin:0 0 .5rem">로그 파일 만드는 방법 (한글 Windows 10/11)</p>
          <p style="margin:0 0 .7rem;font-size:.84rem;line-height:1.7">확인하려는 내용에 따라 아래 중 하나를 만들어 올리면 됩니다. 무엇을 볼지 모르겠다면 <strong>dxdiag</strong>부터 시작하세요. 별도 설치 없이 전체 사양을 한 번에 담습니다.</p>

          <details data-log-guide="dxdiag" open style="border-top:1px solid var(--border);padding-top:.65rem">
            <summary style="cursor:pointer;font-size:.84rem;font-weight:600;list-style:none"><span class="sum-caret" aria-hidden="true">▾</span> ① dxdiag — 전체 사양·그래픽 (설치 불필요)</summary>
            <ol style="margin:.5rem 0 .3rem;padding-left:1.4rem;line-height:1.9;font-size:.83rem">
              <li><strong>Win + R</strong> → <code style="background:var(--bg-subtle,#f1f5f9);padding:.15rem .45rem;border-radius:5px">dxdiag</code> 입력 → Enter</li>
              <li>정보 수집이 끝날 때까지 잠시 기다립니다</li>
              <li>아래쪽 <strong>모든 정보 저장</strong> 클릭 → 바탕화면에 <code style="font-size:.82rem">DxDiag.txt</code> 저장</li>
            </ol>
            <p style="margin:.2rem 0 0;font-size:.79rem;color:var(--text-muted,#6b7280)">CPU·RAM·그래픽카드·드라이버 버전과 최근 오류 기록이 함께 담깁니다.</p>
          </details>

          <details data-log-guide="msinfo32" open style="margin-top:.55rem;border-top:1px solid var(--border);padding-top:.65rem">
            <summary style="cursor:pointer;font-size:.84rem;font-weight:600;list-style:none"><span class="sum-caret" aria-hidden="true">▾</span> ② msinfo32 — 시스템 요약·장치 충돌 (설치 불필요)</summary>
            <ol style="margin:.5rem 0 .3rem;padding-left:1.4rem;line-height:1.9;font-size:.83rem">
              <li><strong>Win + R</strong> → <code style="background:var(--bg-subtle,#f1f5f9);padding:.15rem .45rem;border-radius:5px">msinfo32</code> 입력 → Enter</li>
              <li>왼쪽에서 <strong>시스템 요약</strong>을 선택합니다</li>
              <li>메뉴의 <strong>파일 → 내보내기</strong> → 텍스트 파일로 저장</li>
            </ol>
            <p style="margin:.2rem 0 0;font-size:.79rem;color:var(--text-muted,#6b7280)">전체를 내보내면 파일이 매우 커집니다. 장치 문제만 볼 때는 <strong>구성 요소 → 문제 있는 장치</strong>만 선택해 내보내세요.</p>
          </details>

          <details data-log-guide="crystaldiskinfo" open style="margin-top:.55rem;border-top:1px solid var(--border);padding-top:.65rem">
            <summary style="cursor:pointer;font-size:.84rem;font-weight:600;list-style:none"><span class="sum-caret" aria-hidden="true">▾</span> ③ CrystalDiskInfo — SSD·HDD 건강 상태</summary>
            <ol style="margin:.5rem 0 .3rem;padding-left:1.4rem;line-height:1.9;font-size:.83rem">
              <li>CrystalDiskInfo를 실행합니다</li>
              <li>메뉴의 <strong>편집 → 복사</strong>를 누르면 현재 디스크 정보가 클립보드에 담깁니다</li>
              <li>아래 입력창에 그대로 붙여넣습니다</li>
            </ol>
            <p style="margin:.2rem 0 0;font-size:.79rem;color:var(--text-muted,#6b7280)">재할당된 섹터 수, 대기 중 섹터 수, 총 사용 시간이 핵심입니다. 디스크가 여러 개면 문제가 의심되는 것을 선택한 뒤 복사하세요.</p>
          </details>

          <details data-log-guide="windisk" open style="margin-top:.55rem;border-top:1px solid var(--border);padding-top:.65rem">
            <summary style="cursor:pointer;font-size:.84rem;font-weight:600;list-style:none"><span class="sum-caret" aria-hidden="true">▾</span> ③-2 설치 없이 디스크 건강 확인 — SSD 건강 판정 페이지</summary>
            <p style="margin:.5rem 0 .3rem;font-size:.83rem;line-height:1.8">CrystalDiskInfo를 설치하지 않아도 Windows 기본 명령으로 SSD·HDD의 건강 상태, 수명 소모율, 오류 기록, 여유 공간을 확인하고 교체 준비 안내까지 받을 수 있습니다. 전용 페이지에서 점검 파일 실행 또는 명령 붙여넣기로 진행하세요.</p>
            <p style="margin:.2rem 0 0"><a class="btn secondary code-button" href="ssd-health-check.html">SSD 건강 판정 열기</a></p>
          </details>

          <details data-log-guide="battery" open style="margin-top:.55rem;border-top:1px solid var(--border);padding-top:.65rem">
            <summary style="cursor:pointer;font-size:.84rem;font-weight:600;list-style:none"><span class="sum-caret" aria-hidden="true">▾</span> ③-3 노트북 배터리 상태 (설치 불필요)</summary>
            <ol style="margin:.5rem 0 .3rem;padding-left:1.4rem;line-height:1.9;font-size:.83rem">
              <li>노트북에서 <strong>PowerShell</strong>을 열고 아래 명령을 붙여넣어 Enter를 누릅니다</li>
              <li>결과가 자동으로 클립보드에 복사됩니다. 아래 입력창에 붙여넣으면 배터리 건강 판정이 나옵니다</li>
            </ol>
            <pre data-battery-ps-script style="margin:.4rem 0;padding:.6rem;border:1px solid var(--border);border-radius:8px;overflow:auto;max-height:9rem;font-size:.74rem;line-height:1.5;white-space:pre">${escapeEventText(BATTERY_PS_SCRIPT)}</pre>
            <button type="button" class="btn secondary code-button" data-battery-ps-copy>명령 복사</button> <span class="muted" data-battery-ps-status aria-live="polite" style="font-size:.8rem"></span>
            <p style="margin:.4rem 0 0;font-size:.79rem;color:var(--text-muted,#6b7280)">설계 용량 대비 현재 최대 충전 용량의 비율과 충전 횟수만 읽습니다. 일련번호와 컴퓨터 이름은 포함되지 않습니다. 배터리가 없는 데스크톱에서는 "배터리 없음"으로 나옵니다.</p>
          </details>

          <details data-log-guide="hwinfo" open style="margin-top:.55rem;border-top:1px solid var(--border);padding-top:.65rem">
            <summary style="cursor:pointer;font-size:.84rem;font-weight:600;list-style:none"><span class="sum-caret" aria-hidden="true">▾</span> ④ HWiNFO — 온도·전압 (발열·전원 의심 시)</summary>
            <ol style="margin:.5rem 0 .3rem;padding-left:1.4rem;line-height:1.9;font-size:.83rem">
              <li>HWiNFO를 <strong>Sensors-only</strong> 모드로 실행합니다</li>
              <li>문제가 나타나는 작업(게임·렌더링 등)을 10분 이상 진행합니다</li>
              <li>센서 창 아래 <strong>저장</strong>(로깅) 버튼으로 기록을 시작하면 <code>.csv</code> 파일로 저장됩니다</li>
              <li>기록을 멈춘 뒤 그 <code>.csv</code>를 올리거나, 간단히 확인만 할 때는 센서 화면 내용을 복사해 붙여넣어도 됩니다</li>
            </ol>
            <p style="margin:.2rem 0 0;font-size:.79rem;color:var(--text-muted,#6b7280)">최대값이 중요합니다. 부하 중 CPU·GPU 최고 온도와 전압 변동 폭을 함께 보세요. 로깅 <code>.csv</code>는 1초 간격 기록이라 시간이 길면 파일이 매우 커집니다. 문제가 나타난 구간만 남기고 올리는 편이 좋습니다.</p>
          </details>

          <p style="margin:.75rem 0 0;font-size:.79rem;color:var(--text-muted,#6b7280);border-top:1px solid var(--border);padding-top:.6rem"><strong>올리기 전 확인</strong> 로그에는 컴퓨터 이름과 사용자 이름이 포함될 수 있습니다. 이 도구는 브라우저에서만 처리하지만, 로그를 다른 곳에 공유할 때는 해당 부분을 가리세요.</p>
        </div>

        <div class="log-panel-grid">
          <div class="log-panel-inputs">
            <label class="sr-only" for="hardware-log-input">하드웨어 로그</label>
            <textarea id="hardware-log-input" class="code-input log-input" rows="10" placeholder="하드웨어 정보 로그를 붙여넣거나 파일을 선택하세요."></textarea>
            <div class="log-actions">
              <button class="btn primary code-button" type="button" data-log-analyze>분석</button>
              <button class="btn secondary code-button" type="button" data-log-clear>지우기</button>
              <label class="btn secondary log-file-button is-disabled" data-log-file-label aria-disabled="true">
                <span class="log-file-icon" aria-hidden="true">💾</span> <span data-log-file-label-text>로그 종류 선택</span>
                <input type="file" accept=".txt,.log,.csv,text/plain,text/csv" data-log-file disabled multiple>
              </label>
            </div>
            <div class="log-drop" data-log-drop role="button" tabindex="0" aria-label="로그 파일 선택 또는 끌어다 놓기(.txt · .log · .csv)">
              <span class="log-drop-icon" aria-hidden="true">💾</span>
              <span>파일을 끌어다 놓아도 됩니다 <span class="muted">(.txt · .log · .csv)</span></span>
            </div>
            <p class="log-privacy-note">파일을 선택하거나 끌어다 놓으면 "분석" 버튼을 누르지 않아도 바로 분석 결과가 표시됩니다. HWiNFO CSV는 여러 개를 한 번에 선택하면 재부팅으로 나뉜 세션들을 함께 비교합니다. 수리 전과 후의 로그 2개를 고르면 수치 변화도 보여 줍니다.</p>
            ${window.ITSVC_HwinfoRules ? window.ITSVC_HwinfoRules.renderIntake() : ""}
          </div>
          ${renderImproveConsentHtml("log", "원본 로그 파일과 장치 이름·일련번호는 서버에 저장하지 않습니다. 체크하면 분석 결과 요약(로그 종류, 최고 온도, 주의 신호 제목)만 사이트 진단 규칙 개선용으로 저장하고, 이 요약은 90일 뒤 삭제합니다.")}
          <div class="result-box log-result" data-log-result>
            <p>로그를 넣으면 시스템 정보와 주의 신호가 표시됩니다.</p>
          </div>
        </div>
      </section>

      <section id="diagnostic-event" class="diagnostic-mode-panel event-panel" role="tabpanel" data-diagnostic-panel="event" hidden>
        <div class="code-panel-head">
          <div><p class="eyebrow">Windows 이벤트 뷰어</p><h3>이벤트 ID와 발생 상황을 함께 해석하세요</h3></div>
          <p class="muted"><a href="event-viewer-guide.html">이벤트 확인·복사 방법</a></p>
        </div>
        <p class="log-privacy-note"><strong>브라우저 내 처리</strong> 입력 내용은 기본적으로 서버로 전송되지 않으며(아래 ‘개선 활용 동의’를 직접 체크했을 때의 개인정보를 제외한 요약만 예외), 사용자명, 컴퓨터 이름과 사용자 경로는 결과에서 자동으로 가립니다.</p>
        ${renderImproveConsentHtml("event", "원본 파일, 이벤트 메시지, 컴퓨터·사용자 이름, 실제 날짜는 저장하지 않습니다. 체크하면 개인정보를 제외한 요약(이벤트 ID·원본 이름·수준·로그 안에서의 상대 시각·정지 코드 등 숫자 값)만 사이트 진단 규칙 개선용으로 저장하고, 이 요약은 90일 뒤 삭제합니다.")}
        <section class="event-input-guide" aria-labelledby="event-input-guide-title">
          <div class="event-input-guide-head"><strong id="event-input-guide-title">아래 방법 중 하나로 시작하세요</strong></div>
          <div class="event-input-guide-grid">
            <article class="event-input-guide-card"><span class="event-input-guide-number">1</span><div><strong>파일 첨부</strong><p>이벤트 뷰어에서 저장한 <strong>.evtx</strong> 파일을 그대로 불러오면 ID·원본·발생 시각을 자동으로 읽습니다. TXT·LOG·XML 붙여넣기도 지원합니다.</p></div></article>
            <article class="event-input-guide-card"><span class="event-input-guide-number">2</span><div><strong>ID 직접 입력</strong><p><code>41</code>, <code>129</code>, <code>1001</code>처럼 ID만 넣어도 됩니다.</p></div></article>
          </div>
          <section id="ela-ps" class="event-ps" hidden style="margin-top:12px;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--panel)">
            <strong>증상에 맞는 수집 명령 만들기</strong>
            <p class="muted" style="margin:6px 0 10px">증상과 기간을 고르면 그에 맞는 이벤트만 모으는 PowerShell 명령을 만들어 줍니다. 명령을 PowerShell에 붙여넣어 실행하고, 출력된 내용을 아래 "설명·XML 붙여넣기" 칸에 붙여넣으세요.</p>
            <div style="display:flex;flex-wrap:wrap;gap:8px 14px">
              <label>증상 <select class="code-input" id="ela-ps-symptom"></select></label>
              <label>기간 <select class="code-input" id="ela-ps-days"></select></label>
              <label>개수 <select class="code-input" id="ela-ps-max"></select></label>
            </div>
            <p class="muted" style="margin:10px 0 4px">기간 직접 지정(선택): 날짜를 고르면 위의 "기간"보다 우선합니다.</p>
            <div style="display:flex;flex-wrap:wrap;gap:8px 14px">
              <label>시작일 <input class="code-input" type="date" id="ela-ps-from"></label>
              <label>종료일 <input class="code-input" type="date" id="ela-ps-to"></label>
            </div>
            <p class="muted" id="ela-ps-range-note" aria-live="polite"></p>
            <p class="muted" id="ela-ps-desc"></p>
            <pre class="command-block"><code id="ela-ps-cmd"></code></pre>
            <button class="btn secondary" type="button" id="ela-ps-copy">명령 복사</button>
            <details class="event-xml-help"><summary>명령어 사용 방법</summary><ol>
              <li><strong>명령 복사</strong>: 위의 "명령 복사" 버튼을 누릅니다.</li>
              <li><strong>PowerShell 열기</strong>: 시작 버튼을 마우스 오른쪽 버튼으로 눌러 <em>Windows PowerShell</em>(Windows 11은 <em>터미널</em>)을 선택합니다. 관리자 권한은 필요 없습니다. 창의 맨 앞에 <code>PS</code>가 보이는지 확인하세요. 명령 프롬프트(cmd)에서는 이 명령이 동작하지 않습니다.</li>
              <li><strong>붙여넣고 실행</strong>: PowerShell 창에서 마우스 오른쪽 버튼을 누르거나 <kbd>Ctrl</kbd>+<kbd>V</kbd>로 붙여넣고 <kbd>Enter</kbd>를 누릅니다. 몇 초 기다리면 이벤트가 <code>TimeCreated</code>, <code>ProviderName</code>, <code>Id</code> 줄로 나열됩니다.</li>
              <li><strong>출력 복사</strong>: 출력된 내용을 마우스로 끌어서 선택한 뒤 복사합니다(기본 콘솔 창은 선택 후 마우스 오른쪽 버튼, 터미널은 <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>C</kbd>). 기록이 많아 화면을 넘어가면 위로 스크롤해 처음부터 끝까지 선택하세요.</li>
              <li><strong>분석하기</strong>: 복사한 내용을 아래 "설명·XML 붙여넣기" 칸에 붙여넣고 분석합니다. 여러 줄을 한 번에 해석하고 정렬·CSV 저장까지 하려면 <a href="event-log-analyzer.html">이벤트 로그 붙여넣기 해석기</a>를 쓰세요.</li>
            </ol></details>
            <p class="muted" style="margin-bottom:0">이 명령은 이벤트 로그를 읽기만 하며 설정이나 파일을 바꾸지 않습니다. 출력에는 기록 시각, 원본 이름, 이벤트 ID만 들어 있고 컴퓨터 이름이나 사용자 이름은 들어 있지 않습니다. 결과가 없으면 오류 없이 빈 출력이 나오니 기간을 넓히거나 증상을 바꿔 보세요.</p>
          </section>
          <details class="event-xml-help"><summary>지난 7일 로그 파일을 통째로 저장하려면?</summary><ol><li><strong>Windows 로그 → 시스템</strong>(또는 확인할 로그)에서 <strong>현재 로그 필터링</strong>을 열고 <strong>로그 기간</strong>을 <strong>지난 7일</strong>로 선택한 뒤 확인을 누릅니다.<img src="assets/evtx-filter-last7days.jpg" alt="현재 로그 필터링 대화상자에서 로그 기간을 지난 7일로 선택한 화면" loading="lazy" width="543" height="551" class="guide-image"></li><li>필터가 적용된 상태에서 오른쪽 <strong>작업</strong> 패널의 <strong>필터링된 로그 파일을 다른 이름으로 저장...</strong>을 클릭합니다. 이 메뉴로 저장되는 파일의 확장자는 <strong><code>.evtx</code></strong>이며, 저장 대화상자의 파일 형식도 기본값이 <strong>이벤트 파일(*.evtx)</strong>로 지정되어 있으므로 그대로 저장하면 됩니다.<img src="assets/evtx-save-filtered-log-v2.jpg" alt="작업 패널에서 필터링된 로그 파일을 다른 이름으로 저장 메뉴를 선택한 화면" loading="lazy" width="352" height="719" class="guide-image"></li><li>저장 위치와 이름을 정해 저장하면 <strong>디스플레이 정보</strong> 창이 뜹니다. <strong>이 언어에 대한 디스플레이 정보(D)</strong>를 고르고 <strong>한국어(대한민국)</strong>에 체크한 뒤 확인을 누릅니다.<img src="assets/evtx-display-info.jpg" alt="디스플레이 정보 대화상자에서 한국어(대한민국)를 선택한 화면" loading="lazy" width="352" height="393" class="guide-image"></li></ol><p>파일에는 컴퓨터 이름·사용자 이름이 남아있을 수 있으니 다른 사람과 공유할 때는 확인해 주세요.</p></details>
        </section>
        <form class="event-form" data-event-form>
          <div class="event-fields">
            <label><span>이벤트 ID</span><input class="code-input" type="text" inputmode="numeric" placeholder="예: 41, 1000, 129" data-event-id></label>
            <label><span>원본</span><input class="code-input" type="text" list="event-source-list" placeholder="예: Kernel-Power" data-event-source></label>
            <datalist id="event-source-list">${[...new Set((data.eventViewerCodes || []).map((item) => item.source))].map((source) => `<option value="${source}"></option>`).join("")}</datalist>
            <label><span>수준</span><select class="code-input" data-event-level><option value="">선택 안 함</option><option>오류</option><option>경고</option><option>정보</option><option>치명적</option></select></label>
            <label class="event-time-field"><span>발생 시각 <small>선택</small></span><input class="code-input" type="datetime-local" data-event-time aria-describedby="event-time-help"><em id="event-time-help">오류가 발생한 날짜와 시간을 선택하세요.</em></label>
            <label><span>반복 횟수</span><input class="code-input" type="number" min="1" max="9999" value="1" data-event-repeat></label>
          </div>
          <label class="event-description-label"><span>설명·XML 붙여넣기</span><textarea class="code-input event-input" rows="10" placeholder="일반 탭 설명, XML 또는 Get-WinEvent 결과를 붙여넣으세요." data-event-text></textarea></label>
          <div class="log-actions">
            <button class="btn primary code-button" type="submit">이벤트 분석</button>
            <button class="btn secondary code-button" type="button" data-event-clear>지우기</button>
            <label class="btn secondary log-file-button">
              <span class="log-file-icon" aria-hidden="true">💾</span> TXT·LOG·XML·EVTX 불러오기
              <input type="file" accept=".txt,.log,.xml,.evtx,text/plain,text/xml,application/xml" data-event-file multiple>
            </label>
          </div>
          <div class="log-drop" data-event-drop role="button" tabindex="0" aria-label="이벤트 로그 파일 선택 또는 끌어다 놓기(.txt · .log · .xml · .evtx, 여러 개 가능)">
            <span class="log-drop-icon" aria-hidden="true">💾</span>
            <span>파일을 끌어다 놓아도 됩니다 <span class="muted">(.txt · .log · .xml · .evtx · 여러 개 동시 선택 가능)</span></span>
          </div>
          <p class="log-privacy-note">파일을 선택하거나 끌어다 놓으면 "이벤트 분석" 버튼을 누르지 않아도 바로 분석 결과가 표시됩니다.</p>
        </form>
        <div class="event-result-shell" aria-live="polite" data-event-result><p>이벤트 ID만 입력해도 검색할 수 있습니다. 원본과 설명을 함께 넣으면 같은 ID의 다른 의미를 구분하기 쉽습니다.</p></div>
      </section>

      <section id="diagnostic-ai" class="diagnostic-mode-panel ai-panel" role="tabpanel" data-diagnostic-panel="ai" hidden>
        <div class="code-panel-head">
          <div><p class="eyebrow">AI 진단 (베타)</p><h3>증상을 자유롭게 설명하면 관련 자료를 찾아 답변합니다</h3></div>
        </div>
        <p class="log-privacy-note"><strong>참고</strong> AI 답변은 사이트에 있는 오류코드·이벤트·증상 자료에 근거해 생성되며, 참고 자료를 벗어난 추측은 하지 않도록 설계되어 있습니다. 답변은 참고용이며, 정확한 진단은 관련 문서를 함께 확인하세요.</p>
        <form class="ai-ask-form" data-ai-form>
          <label class="sr-only" for="ai-question-input">질문</label>
          <textarea id="ai-question-input" class="code-input" rows="3" placeholder="예: 게임하다가 갑자기 재부팅되고 이벤트 41이 떴어요" data-ai-question></textarea>
          <label class="ai-improvement-consent">
            <input type="checkbox" data-ai-save-consent>
            <span><strong>선택 동의:</strong> 문의 내용을 개인정보가 드러나지 않도록 가린 뒤 사이트 진단 자료 개선에 활용하는 데 동의합니다. 동의하지 않아도 AI 진단을 이용할 수 있으며, 동의한 문의는 90일 후 삭제됩니다.</span>
          </label>
          <div class="log-actions">
            <button class="btn primary code-button" type="submit">AI에게 물어보기</button>
            <button class="btn secondary code-button" type="button" data-ai-clear>지우기</button>
          </div>
        </form>
        <div class="result-box ai-result" aria-live="polite" data-ai-result>
          <p>증상이나 오류 상황을 문장으로 입력하면 관련 원인과 점검 순서를 찾아드립니다.</p>
        </div>
      </section>

      <section id="diagnostic-minidump" class="diagnostic-mode-panel" role="tabpanel" data-diagnostic-panel="minidump" hidden>
        <div class="code-panel-head">
          <div><p class="eyebrow">BSOD 미니덤프 분석</p><h3>미니덤프 분석이 더 넓은 도구로 통합되었습니다</h3></div>
        </div>
        <div class="card">
          <p>덤프 하나만 빠르게 보던 이 탭 대신, 이제 두 곳에서 더 정확하게 확인할 수 있습니다.</p>
          <ul style="margin:.6rem 0;padding-left:1.3rem;line-height:1.9;font-size:.9rem">
            <li><strong>종합진단의 "시간축 종합 리포트"</strong> — 덤프 여러 개를 이벤트 로그·HWiNFO와 같은 시각으로 겹쳐서 봅니다.</li>
            <li><strong><a href="minidump-analyzer.html">미니덤프·이벤트 종합 분석</a></strong> — 덤프·이벤트 로그로 서버 정밀 교차판정(원인 후보·점수·점검 순서)까지 받고, 결과를 그대로 진단 카트에 담아 종합진단에서 이어볼 수 있습니다.</li>
          </ul>
          <div class="result-card-actions">
            <button type="button" class="btn primary code-button" data-diagnostic-goto="combined">종합진단으로 이동</button>
            <a class="btn secondary" href="minidump-analyzer.html">미니덤프·이벤트 종합 분석 열기</a>
          </div>
        </div>
      </section>

      <section id="diagnostic-combined" class="diagnostic-mode-panel" role="tabpanel" data-diagnostic-panel="combined" hidden>
        <div class="code-panel-head">
          <div><p class="eyebrow">종합진단</p><h3>로그 파일을 올려 진단하거나, 모아 둔 진단 결과를 한 번에 분석합니다</h3></div>
        </div>
        <section class="timeline-report" id="diag-file-start" data-timeline-report aria-labelledby="timeline-report-title" style="border:1px solid var(--line);border-radius:12px;padding:1rem;margin:0 0 1rem;background:var(--panel)">
          <details class="tl-collector" style="border:1px dashed var(--line);border-radius:10px;padding:.7rem .9rem;margin:0 0 .9rem;background:var(--bg-soft)">
            <summary style="cursor:pointer;font-weight:700">아직 파일이 없나요? 로그 수집 파일 내려받기 <span class="muted" style="font-weight:400">(더블클릭 한 번으로 이벤트 로그·덤프 모으기)</span></summary>
            <p class="muted" style="margin:.4rem 0">이벤트 로그를 손으로 내보내다 필터가 걸리거나 기간이 빠지는 실수를 막고, 시스템·응용 프로그램 로그와 미니덤프를 <strong>바탕화면 폴더 하나</strong>로 모읍니다.</p>
            <ol class="mini-list" style="margin:.2rem 0 .5rem">
              <li>아래 버튼으로 <strong>수집 파일</strong>(<code>itsvc-collect-logs.bat</code>)을 내려받아 <strong>더블클릭</strong>하고, 권한 확인 창이 뜨면 <strong>"예"</strong>를 누릅니다.</li>
              <li>1~2분 뒤 <strong>바탕화면에 <code>itsvc-collect-날짜-시각</code> 폴더</strong>가 생기고 자동으로 열립니다.</li>
              <li><strong>HWiNFO 센서 기록(.csv)이 있으면 그 파일을 이 폴더에 복사해 넣으세요.</strong> 꺼지거나 블루스크린이 난 순간의 온도·전압·전력을 같은 시각으로 겹쳐 봅니다.</li>
              <li>폴더를 아래 상자에 <strong>통째로 끌어다 놓거나</strong> <em>수집 폴더 선택</em>으로 고르면 됩니다.</li>
            </ol>
            <div style="display:flex;flex-wrap:wrap;gap:.5rem;align-items:center">
              <a class="btn primary" href="assets/itsvc-collect-logs.bat" download>수집 파일 내려받기</a>
            </div>
            <details style="margin:.5rem 0 0;font-size:.88rem"><summary>HWiNFO 기록을 남기는 방법</summary>
              <ol class="mini-list" style="margin:.3rem 0 0">
                <li>HWiNFO를 <strong>센서 전용(Sensors-only)</strong>으로 실행합니다.</li>
                <li>센서 창 아래쪽의 <strong>로깅 시작(디스크 모양 아이콘)</strong>을 누르고 저장할 .csv 파일 이름을 정합니다.</li>
                <li>증상(꺼짐·블루스크린·멈춤)이 다시 날 때까지 켜 둡니다. PC가 꺼져도 그 직전까지의 기록이 남습니다.</li>
                <li>재부팅 뒤 그 .csv 파일을 수집 폴더에 복사해 넣고 폴더째 올리세요.</li>
              </ol>
            </details>
            <details style="margin:.5rem 0 0;font-size:.88rem"><summary>내려받을 때 경고가 나오나요?</summary>
              <p style="margin:.3rem 0 0">브라우저가 위험할 수 있다고 알리면 <strong>유지</strong>를, 실행할 때 "Windows의 PC 보호" 창이 뜨면 <strong>추가 정보 → 실행</strong>을 누르세요. 인터넷에서 받은 실행 파일에는 항상 나오는 경고입니다. 수집 파일은 읽기 전용이며 인터넷으로 아무것도 보내지 않습니다. 내용은 <a href="assets/collect-pc-logs.ps1" target="_blank" rel="noopener">collect-pc-logs.ps1</a>과 같습니다.</p>
            </details>
          </details>
          <p class="eyebrow">시간축 종합 리포트</p>
          <h4 id="timeline-report-title" style="margin:.1rem 0 .4rem">HWiNFO·이벤트 로그·덤프를 한 번에 올려 같은 시각으로 겹쳐 보기</h4>
          <p class="muted">PC가 꺼지거나 블루스크린이 난 <strong>그 순간</strong>의 온도·전원 전압·오류 이벤트를 한 화면에 겹쳐 보여 줍니다. 종류가 달라도 한꺼번에 올리면 파일 형식을 알아서 구분합니다.
            <span id="tl-formats-help">지원 형식: HWiNFO CSV(<code>.csv</code>), 이벤트 로그(<code>.evtx</code>·<code>.txt</code>·<code>.xml</code>), 덤프(<code>.dmp</code>). 파일당 최대 64MB(<code>.txt</code>·<code>.xml</code>은 40MB).</span> 시간축은 덤프만 분석 서버로 보내고(이벤트 로그는 결과 아래 <strong>다음 단계: 종합 분석·점검</strong>으로 넘어갈 때만 판정용으로 보내고 바로 삭제) 나머지는 브라우저에서만 처리합니다.</p>
          <div class="log-drop" data-timeline-drop role="button" tabindex="0" aria-label="파일 선택 또는 끌어다 놓기(여러 개, 종류 섞어서)" aria-describedby="tl-formats-help">
            <span class="log-drop-icon" aria-hidden="true">💾</span>
            <span>파일이나 <strong>수집 폴더</strong>를 끌어다 놓거나 선택하세요 <span class="muted">(여러 개, 종류 섞어서)</span></span>
          </div>
          <div class="log-actions" style="margin-top:.6rem;display:flex;flex-wrap:wrap;gap:.6rem;align-items:center">
            <label class="btn secondary log-file-button">
              <span class="log-file-icon" aria-hidden="true">💾</span> 파일 선택
              <input type="file" multiple accept=".csv,.txt,.log,.xml,.evtx,.dmp" data-timeline-file aria-describedby="tl-formats-help">
            </label>
            <label class="btn secondary log-file-button">
              <span class="log-file-icon" aria-hidden="true">📁</span> 수집 폴더 선택
              <input type="file" multiple webkitdirectory data-timeline-folder>
            </label>
            <button type="button" class="btn secondary code-button" data-timeline-clear hidden>지우기</button>
          </div>
          ${window.ITSVC_HwinfoRules ? window.ITSVC_HwinfoRules.renderIntake() : ""}
          <details class="tl-settings" data-tl-settings style="margin-top:.6rem;border:1px solid var(--line);border-radius:10px;padding:.5rem .8rem">
            <summary style="cursor:pointer;font-weight:700">시각 보정·보고서·전송 설정 <span class="muted" style="font-weight:400">(필요할 때만)</span></summary>
            <p class="muted" style="margin:.4rem 0">HWiNFO 시각이 사건과 어긋나면 결과에 보정 안내가 뜨고 이 칸이 자동으로 펼쳐집니다.</p>
            <div style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center">
              <label class="muted" style="display:inline-flex;align-items:center;gap:.4rem">HWiNFO 시각 보정(시간)
                <input class="code-input" type="number" min="-14" max="14" step="1" value="0" data-timeline-offset style="width:5rem" aria-label="HWiNFO 시각 보정(시간)">
              </label>
              <label class="muted" style="display:inline-flex;align-items:center;gap:.4rem">분
                <input class="code-input" type="number" min="-59" max="59" step="1" value="0" data-timeline-offset-min style="width:4.5rem" aria-label="HWiNFO 시각 보정(분)" aria-describedby="tl-offset-min-help">
              </label>
              <small class="muted" id="tl-offset-min-help" style="flex-basis:100%">분 보정은 PC 시계가 몇 분 틀린 경우에만 씁니다. HWiNFO 시각에 더할 값(빼려면 음수).</small>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:.6rem;margin-top:.5rem">
              <input class="code-input" type="text" maxlength="60" placeholder="사용자/장소 (인쇄 보고서용, 선택)" data-timeline-customer style="flex:1 1 14rem" aria-label="사용자 또는 장소">
              <input class="code-input" type="text" maxlength="200" placeholder="메모 (인쇄 보고서용, 선택)" data-timeline-memo style="flex:2 1 20rem" aria-label="메모">
            </div>
            ${renderImproveConsentHtml("dump", "덤프 원본과 이벤트·HWiNFO 내용은 서버에 저장하지 않습니다. 체크하면 정지 코드·결함 모듈 이름·OS 빌드만 사이트 진단 규칙 개선용으로 저장하고, 이 요약은 90일 뒤 삭제합니다.")}
          </details>
          <p class="sr-only" role="status" data-timeline-status></p>
          <div class="result-box" data-timeline-result></div>
        </section>
        <div class="combined-cart-head" style="margin:1.6rem 0 .4rem;padding-top:1rem;border-top:2px solid var(--line)">
          <p class="eyebrow">진단 카트</p>
          <h4 style="margin:.1rem 0 .3rem">다른 진단 결과를 모아 함께 분석하기</h4>
          <p class="muted" style="margin:0">위 파일 분석과는 따로 쓰는 기능입니다. 증상·오류코드·이벤트·센서 로그·미니덤프 진단에서 <b>진단 카트에 담기</b>로 모은 결과를 비교해 점검 순서와 최종 결과를 정리합니다. 위 리포트 끝의 <b>이 결과로 종합진단 계속하기</b>를 누르면 파일 분석 결과도 여기에 담깁니다.</p>
        </div>
        <details class="combined-howto" style="margin:.6rem 0 1rem;padding:.7rem 1rem">
          <summary style="cursor:pointer;font-weight:700" id="combined-howto-title">진단 카트 이용 방법</summary>
          <p class="combined-howto-lead">각 진단 화면에서 확인한 단서를 한곳에 모아, 서로 관련이 있는지 비교하고 우선 점검 순서를 정리하는 기능입니다.</p>
          <ol class="combined-howto-steps">
            <li><strong>진단 화면에서 단서 찾기</strong><span>증상, 오류 코드, 이벤트 뷰어, 로그 분석 탭이나 <a href="minidump-analyzer.html">미니덤프·이벤트 종합 분석</a>에서 현재 문제와 관련된 결과를 확인합니다.</span></li>
            <li><strong>진단 카트에 담기</strong><span>결과 카드의 <b>진단 카트에 담기</b> 버튼을 눌러 같은 PC에서 발생한 단서를 모읍니다.</span></li>
            <li><strong>담은 항목 확인하기</strong><span>아래 목록에서 필요 없는 항목은 제거하고, 발생 시점이나 작업이 같은 항목만 남깁니다.</span></li>
            <li><strong>종합 분석하기</strong><span>버튼을 누르면 모은 정보를 비교해 가능성 높은 원인과 먼저 확인할 점검 순서를 보여줍니다.</span></li>
          </ol>
          <p class="combined-howto-note"><strong>참고:</strong> 항목이 많다고 진단이 더 정확해지는 것은 아닙니다. 같은 증상과 발생 시점에 관련된 자료부터 담아 주세요.</p>
        </details>
        <div class="result-card-actions" aria-label="종합진단에 자료 추가">
          <a class="btn secondary" href="minidump-analyzer.html">덤프·이벤트 분석 추가</a>
          <a class="btn secondary" href="#diagnostic-log" data-diagnostic-goto="log">센서 로그 분석 추가</a>
        </div>
        <div class="diagnosis-basket" data-diagnosis-basket></div>
      </section>

      <div class="basket-confirm-overlay" data-confirm-overlay hidden>
        <div class="basket-confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-dialog-title">
          <p class="eyebrow" id="confirm-dialog-title" data-confirm-title>확인</p>
          <p class="basket-confirm-item" data-confirm-item></p>
          <p class="muted" data-confirm-message></p>
          <div class="basket-confirm-actions">
            <button type="button" class="btn secondary code-button" data-confirm-cancel>취소</button>
            <button type="button" class="btn primary code-button" data-confirm-ok>확인</button>
          </div>
        </div>
      </div>
    `;

    const codeInput = diagnosticRoot.querySelector("#error-code-input");
    const modeButtons = Array.from(diagnosticRoot.querySelectorAll("[data-diagnostic-mode]"));
    const modePanels = Array.from(diagnosticRoot.querySelectorAll("[data-diagnostic-panel]"));
    const symptomSearchInput = diagnosticRoot.querySelector("[data-symptom-search]");
    const symptomGrid = diagnosticRoot.querySelector("[data-symptom-grid]");
    const symptomCount = diagnosticRoot.querySelector("[data-symptom-count]");
    const logInput = diagnosticRoot.querySelector("#hardware-log-input");
    const logResult = diagnosticRoot.querySelector("[data-log-result]");
    const logFileInput = diagnosticRoot.querySelector("[data-log-file]");
    const logFileLabel = diagnosticRoot.querySelector("[data-log-file-label]");
    const logFileLabelText = diagnosticRoot.querySelector("[data-log-file-label-text]");
    const logDrop = diagnosticRoot.querySelector("[data-log-drop]");
    const logFormatPicker = diagnosticRoot.querySelector(".log-format-picker");
    const logSelectionStatus = diagnosticRoot.querySelector("[data-log-selection-status]");
    const suggestionsBox = diagnosticRoot.querySelector("[data-code-suggestions]");
    const historyBox = diagnosticRoot.querySelector("[data-code-history]");
    const codeResult = diagnosticRoot.querySelector("[data-code-result]");
    if (window.ElaCommandBuilder) window.ElaCommandBuilder.initCommandBuilder();
    const eventForm = diagnosticRoot.querySelector("[data-event-form]");
    const eventIdInput = diagnosticRoot.querySelector("[data-event-id]");
    const eventSourceInput = diagnosticRoot.querySelector("[data-event-source]");
    const eventLevelInput = diagnosticRoot.querySelector("[data-event-level]");
    const eventTimeInput = diagnosticRoot.querySelector("[data-event-time]");
    const eventRepeatInput = diagnosticRoot.querySelector("[data-event-repeat]");
    const eventTextInput = diagnosticRoot.querySelector("[data-event-text]");
    const eventFileInput = diagnosticRoot.querySelector("[data-event-file]");
    const eventResult = diagnosticRoot.querySelector("[data-event-result]");
    const activateDiagnosticMode = (mode) => {
      modeButtons.forEach((button) => {
        const active = button.dataset.diagnosticMode === mode;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
        button.tabIndex = active ? 0 : -1;
      });
      modePanels.forEach((panel) => {
        panel.hidden = panel.dataset.diagnosticPanel !== mode;
      });
    };
    const renderSymptomList = () => {
      const query = (symptomSearchInput?.value || "").trim().toLowerCase();
      const visible = data.symptoms.filter((item) => {
        if (!symptomMatchesGroup(item, selectedSymptomGroup)) return false;
        if (!query) return true;
        const text = [item.title, item.summary, ...(item.causes || []), ...(item.checks || []), ...(item.keywords || [])].join(" ").toLowerCase();
        return text.includes(query);
      });
      symptomGrid.innerHTML = visible.length
        ? visible.map(renderSymptomCard).join("")
        : `<div class="diagnostic-empty"><strong>일치하는 증상이 없습니다.</strong><p>다른 증상 이름이나 오류 코드를 입력해 보세요.</p></div>`;
      symptomCount.textContent = `${visible.length}개 증상`;
      diagnosticRoot.querySelectorAll("[data-symptom-group]").forEach((button) => {
        button.classList.toggle("active", button.dataset.symptomGroup === selectedSymptomGroup);
      });
    };
    diagnosticRoot.addEventListener("click", (event) => {
      const modeButton = event.target.closest("[data-diagnostic-mode]");
      if (modeButton) {
        activateDiagnosticMode(modeButton.dataset.diagnosticMode);
        return;
      }
      const skipToFiles = event.target.closest("[data-diag-skip-to-files]");
      if (skipToFiles) {
        event.preventDefault();
        if (document.getElementById("diagnostic-combined")?.hidden) activateDiagnosticMode("combined");
        document.getElementById("diag-file-start")?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
        return;
      }
      const gotoButton = event.target.closest("[data-diagnostic-goto]");
      if (gotoButton) {
        activateDiagnosticMode(gotoButton.dataset.diagnosticGoto);
        return;
      }
      const groupButton = event.target.closest("[data-symptom-group]");
      if (groupButton) {
        selectedSymptomGroup = groupButton.dataset.symptomGroup;
        renderSymptomList();
      }
    });
    modeButtons.forEach((button, index) => {
      button.addEventListener("keydown", (event) => {
        if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        const offset = event.key === 'ArrowRight' ? 1 : -1;
        const next = modeButtons[(index + offset + modeButtons.length) % modeButtons.length];
        activateDiagnosticMode(next.dataset.diagnosticMode);
        next.focus();
      });
    });
    symptomSearchInput.addEventListener("input", renderSymptomList);
    const renderRecentHistory = () => {
      const recent = readRecentCodes();
      if (!recent.length) {
        historyBox.hidden = true;
        historyBox.innerHTML = "";
        return;
      }
      historyBox.innerHTML = `
        <div class="history-head">
          <span class="eyebrow">최근 검색</span>
          <button type="button" class="history-clear" data-history-clear>비우기</button>
        </div>
        <div class="history-list">
          ${recent.map((value) => `
            <button type="button" class="history-item" data-code-value="${value}">${value}</button>
          `).join("")}
        </div>
      `;
      historyBox.hidden = false;
    };
    let lastCodeSummary = "";
    codeResult.addEventListener("click", async (event) => {
      const btn = event.target.closest("[data-code-sum-copy], [data-code-sum-kakao]");
      if (!btn) return;
      const kakao = btn.hasAttribute("data-code-sum-kakao");
      // 팝업 차단을 피하려고 클릭 직후 같은 동작 안에서 창을 먼저 연다(카카오 채널은 문구를 미리 채울 수 없어 복사 후 붙여넣기).
      if (kakao) window.open("https://pf.kakao.com/_xgExbWX/chat", "_blank", "noopener,noreferrer");
      let ok = false;
      try { await navigator.clipboard.writeText(lastCodeSummary); ok = true; } catch (error) { ok = false; }
      const msg = codeResult.querySelector("[data-code-sum-msg]");
      if (msg) msg.textContent = ok ? (kakao ? "진단 요약이 복사됐어요. 카카오톡 채팅창에 붙여넣어 주세요." : "복사했습니다.") : "복사하지 못했습니다. 내용을 직접 선택해 복사해 주세요.";
    });
    const renderCodeResult = (rawValue) => {
      const code = findErrorCode(rawValue);
      if (!code) {
        codeResult.innerHTML = `
          <p><strong>입력한 코드의 결과를 찾지 못했어요</strong></p>
          <ul class="code-nomatch-tips">
            <li><code>0x</code> 뒤 숫자만 넣어 보세요. 예: 800f081f</li>
            <li>숫자 0과 영문 O, 숫자 1과 영문 I를 헷갈리지 않았는지 확인해 보세요.</li>
            <li>코드가 아니라 증상으로 찾으려면 <button type="button" class="btn secondary" data-diagnostic-goto="symptom">증상으로 찾기</button></li>
            <li>그래도 모르겠으면 코드를 적어 <a href="https://pf.kakao.com/_xgExbWX/chat" target="_blank" rel="noopener">카카오톡으로 문의</a>해 주세요.</li>
          </ul>
        `;
        return;
      }

      writeRecentCodes(code.code);
      renderRecentHistory();
      const kind = getErrorCodeKind(code);
      codeResult.innerHTML = `
        <div class="code-result-head">
          <span class="code-icon code-icon--${kind.className}">${getErrorCodeIcon(code)}</span>
          <h4>${code.code} · ${code.title}</h4>
          <span class="code-chip code-chip--${kind.className}">${kind.label}</span>
        </div>
        <p>${code.summary}</p>
        <p><strong>가능성 높은 원인</strong></p>
        <ul>${code.causes.map((value) => `<li>${value}</li>`).join("")}</ul>
        <p><strong>첫 점검 항목</strong></p>
        <ol>${[...code.checks, ...getSupplementalChecks(code)].map((value) => `<li>${value}</li>`).join("")}</ol>
        <p><a href="${code.detailPage || code.link}">연결된 상세 가이드 열기</a></p>
        <div class="result-card-actions">
          ${buildSaveCardButton({
            eyebrow: kind.label,
            title: code.code,
            tone: "info",
            lines: [code.title, code.summary, `가장 가능성 높은 원인: ${code.causes[0]}`]
          })}
          ${buildAddToBasketButton({
            type: "code",
            key: code.code,
            title: `${code.code} · ${code.title}`,
            summary: code.summary,
            causes: code.causes,
            checks: [...code.checks, ...getSupplementalChecks(code)],
            tone: "neutral",
          })}
          <p class="log-privacy-note">서버 전송 없이 브라우저에서 이미지가 만들어집니다.</p>
        </div>
        <div class="result-card-actions code-sum-actions">
          <button type="button" class="btn secondary" data-code-sum-copy>요약 복사</button>
          <button type="button" class="btn secondary" data-code-sum-kakao>요약 복사하고 카카오톡 열기</button>
          <span class="muted" data-code-sum-msg aria-live="polite"></span>
          <p class="log-privacy-note">요약에는 개인정보가 들어가지 않습니다. 보내기 전에 내용을 확인해 주세요.</p>
        </div>
      `;
      const plain = (v) => { const d = document.createElement("div"); d.innerHTML = String(v); return d.textContent.replace(/\s+/g, " ").trim(); };
      // 요약은 짧게: 항목마다 첫 문장만 쓰고 길면 줄임표로 자른다(전체 설명은 상담 중 화면에서 확인).
      const brief = (v, max) => { const t = plain(v); const first = t.split(/(?<=[.다요])\s/)[0] || t; return first.length > max ? first.slice(0, max - 1) + "…" : first; };
      const checks = [...code.checks, ...getSupplementalChecks(code)].slice(0, 2).map((v) => brief(v, 80));
      lastCodeSummary = [
        "[itsvc 오류 코드 진단]",
        `[오류 코드] ${code.code} · ${plain(code.title)}`,
        `[의미] ${brief(code.summary, 100)}`,
        `[흔한 원인] ${code.causes.slice(0, 2).map((v) => brief(v, 70)).join(" / ")}`,
        `[먼저 할 일] ${checks.join(" → ")}`,
        `[진단 페이지] ${location.origin}${location.pathname}`,
        "[상태] 아직 해결되지 않았고, 코드 정보만 정리했습니다."
      ].join("\n");
    };
    const clearSearch = () => {
      codeInput.value = "";
      suggestionsBox.hidden = true;
      suggestionsBox.innerHTML = "";
      codeResult.innerHTML = `<p>코드를 입력하면 관련 원인과 첫 점검 항목이 표시됩니다.</p>`;
    };
    let lastLogReport = null;
    let lastEventBasketBundle = null;
    const renderEventBatchButton = () => (lastEventBasketBundle ? renderFeedbackHtml("event", lastEventRuleKeys) : "") + renderEventBatchButtonBase();
    const renderEventBatchButtonBase = () => lastEventBasketBundle
      ? `<div class="event-batch-actions"><p>파일에서 읽은 이벤트의 ID·원본·발생 시각·XML 세부값을 하나의 분석 자료로 묶어 HWiNFO 로그와 함께 종합진단할 수 있습니다.</p><button type="button" class="btn primary code-button" data-basket-add-all-events>전체 이벤트 분석 결과를 진단 카트에 담기</button></div>`
      : "";
    let lastLogBasketBundle = null;
    const renderLogBatchButton = () => lastLogBasketBundle?.sessions?.length
      ? `<div class="event-batch-actions"><p>업로드한 ${lastLogBasketBundle.sessions.length}개 로그 세션의 분석 결과를 하나로 묶습니다.</p><button type="button" class="btn primary code-button" data-basket-add-all-logs>이 결과로 종합진단 계속하기</button></div>`
      : "";
    const renderHardwareLog = (value) => {
      hideAnalysisDone();
      // selectedLogFormat: 사용자가 로그 종류 칩을 직접 선택했다면 그 형식을
      // 그대로 강제 적용한다(아래에서 선언되지만, 이 함수는 이벤트로만
      // 호출되므로 실행 시점에는 이미 초기화되어 있다).
      const report = analyzeHardwareLog(value, selectedLogFormat || undefined);
      lastLogReport = report;
      lastLogBasketBundle = null;
      logResult.innerHTML = renderLogAnalysis(report);
      if (!report.empty) {
        logResult.insertAdjacentHTML("beforeend", renderFeedbackHtml("hwinfo"));
        maybeSubmitLogSample(report);
      }
    };
    const clearHardwareLog = () => {
      logInput.value = "";
      currentHardwareLogMeta = null;
      renderHardwareLog("");
    };
    const buildLogSummaryQuestion = (report) => {
      const fieldLine = report.fields.slice(0, 8).map((item) => `${item.label}: ${item.value}`).join(", ");
      const alertLine = report.alerts.slice(0, 4).map((item) => `${item.title}(${item.detail})`).join(", ");
      const highlightLine = report.highlights.slice(0, 3).map((line) => line.slice(0, 120)).join(" / ");
      return [
        "다음은 하드웨어 로그에서 자동으로 추출한 정보입니다. 어떤 문제가 의심되는지와 우선 점검 순서를 간단히 요약해 주세요.",
        `로그 종류: ${report.source.label}`,
        fieldLine ? `주요 항목: ${fieldLine}` : "",
        alertLine ? `경고 신호: ${alertLine}` : "",
        highlightLine ? `로그 내 특이 문장: ${highlightLine}` : "",
      ].filter(Boolean).join("\n");
    };
    const requestAiLogSummary = async () => {
      const report = lastLogReport;
      const resultBox = logResult.querySelector("[data-ai-log-summary-result]");
      if (!report || report.empty || !resultBox) return;
      resultBox.innerHTML = `<p class="muted">AI 진단 요약을 생성하는 중입니다… (최대 1분 정도 걸릴 수 있습니다)</p>`;
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), AI_ASK_TIMEOUT_MS);
        const res = await fetch(`${AI_SERVICE_BASE_URL}/api/ask`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: buildLogSummaryQuestion(report) }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (!res.ok) throw new Error(`status ${res.status}`);
        const data = await res.json();
        if (data.answer) data.answer = cleanAiAnswer(data.answer);
        const answerHtml = data.answer
          ? renderMarkdownLite(data.answer)
          : `${renderAiMissingNotice("AI가 응답을 만들지 못했습니다.")}<p class="muted">위 점검 항목을 순서대로 확인해 주세요.</p>`;
        resultBox.innerHTML = `${answerHtml}${renderAiSources(data.sources)}`;
      } catch {
        resultBox.innerHTML = `${renderAiMissingNotice("AI 서비스에 연결할 수 없었습니다.")}<p class="muted">위에 표시된 점검 항목을 순서대로 확인해 주세요.</p>`;
      }
    };
    logResult.addEventListener("click", (event) => {
      if (event.target.closest("[data-ai-log-summary]")) requestAiLogSummary();
    });
    const formatDurationShort = (seconds) => {
      const total = Math.round(seconds);
      if (total < 60) return `${total}초`;
      if (total < 3600) return `${Math.round(total / 60)}분`;
      if (total < 86400) return `${(total / 3600).toFixed(1)}시간`;
      return `${(total / 86400).toFixed(1)}일`;
    };
    // HWiNFO 분석기(analyzeHardwareLog)와 같은 수준으로, evtx에서 읽은 여러 건의
    // 이벤트를 단순 반복 횟수로만 세지 않고 실제 발생 시각을 함께 본다.
    // 짧은 시간에 몰아서 발생했는지(burst), 일정 간격으로 반복되는지(periodic)를
    // 구분하면 "하드웨어가 순간적으로 고장났다"와 "예약 작업처럼 주기적으로
    // 발생한다"를 구분하는 데 직접적인 근거가 된다.
    const summarizeEventTiming = (times) => {
      if (times.length < 2) return null;
      const sorted = [...times].sort((a, b) => a - b);
      const intervals = sorted.slice(1).map((t, i) => (t - sorted[i]) / 1000).filter((seconds) => seconds >= 0);
      if (!intervals.length) return null;
      const avgIntervalSeconds = intervals.reduce((sum, value) => sum + value, 0) / intervals.length;
      const variance = intervals.reduce((sum, value) => sum + (value - avgIntervalSeconds) ** 2, 0) / intervals.length;
      const stddev = Math.sqrt(variance);
      const burstRatio = intervals.filter((value) => value < 60).length / intervals.length;
      const pattern = burstRatio >= 0.6 ? "burst" : stddev / Math.max(avgIntervalSeconds, 1) < 0.3 ? "periodic" : "irregular";
      return {
        firstTime: sorted[0], lastTime: sorted[sorted.length - 1],
        spanSeconds: (sorted[sorted.length - 1] - sorted[0]) / 1000,
        avgIntervalSeconds, pattern, occurrences: sorted,
      };
    };
    // 서로 다른 이벤트 ID라도 같은 순간(±2분)에 자주 함께 기록됐다면 같은 원인일
    // 가능성이 있다는 신호다. HWiNFO의 "사용률과 클럭을 같은 행에서 함께 본다"와
    // 같은 발상 — 각 이벤트를 독립으로 보면 안 나오는 결론을, 시간축으로 맞춰봐야
    // 나온다. 그룹·기록이 너무 많으면(evtx 수천 건) 비용이 커지므로 상한을 둔다.
    const findNearbyEventGroups = (targetKey, groups) => {
      const target = groups.get(targetKey);
      if (!target?.times?.length || groups.size > 60) return [];
      const windowMs = 2 * 60 * 1000;
      const targetTimes = target.times.slice(0, 50);
      const nearby = [];
      groups.forEach((otherGroup, otherKey) => {
        if (otherKey === targetKey || !otherGroup.times.length) return;
        const otherTimes = otherGroup.times.slice(0, 50);
        const matches = targetTimes.filter((t) => otherTimes.some((ot) => Math.abs(ot - t) <= windowMs)).length;
        if (matches > 0) nearby.push({ fields: otherGroup.fields, matches });
      });
      return nearby.sort((a, b) => b.matches - a.matches).slice(0, 2);
    };
    const classifyEventDomain = (fields = {}) => {
      const id = String(fields.id || "").trim();
      const source = String(fields.source || "").toLowerCase();
      if (/(^|[^a-z])(disk|ntfs|storport|storahci|volmgr|volsnap)([^a-z]|$)/i.test(source) || [7, 9, 11, 15, 50, 51, 55, 57, 129, 153, 154, 157, 161, 162].includes(Number(id))) {
        return { key: "storage", label: "저장장치", tone: "danger", priority: 4, firstCheck: "중요 파일을 먼저 백업하고 SMART 상태·제조사 진단 도구를 확인" };
      }
      if (/(tcpip|dns|dhcp|e2fexpress|wlan|ndis|network)/i.test(source) || [27, 32, 1001, 1014, 4199, 4266].includes(Number(id))) {
        return { key: "network", label: "네트워크·DNS", tone: "warning", priority: 3, firstCheck: "랜 케이블·공유기·네트워크 드라이버·DNS 응답을 비교" };
      }
      if (/(nvlddmkm|display|amdwddmg|igfx|livekernelevent)/i.test(source) || [117, 141, 153, 4101].includes(Number(id))) {
        return { key: "graphics", label: "그래픽 드라이버", tone: "warning", priority: 2, firstCheck: "GPU 온도·보조전원과 그래픽 드라이버 설치 상태를 확인" };
      }
      if (/(security|defender|schannel)/i.test(source) || [4625, 4740, 1102, 36874, 36888, 7045].includes(Number(id))) {
        return { key: "security", label: "보안·인증", tone: "info", priority: 1, firstCheck: "실제 로그인·인증 장애와 반복 여부를 이벤트 시각과 대조" };
      }
      if (/(tpm)/i.test(source) || [15, 30].includes(Number(id))) {
        return { key: "tpm", label: "TPM·보안 칩", tone: "info", priority: 1, firstCheck: "BitLocker 복구 키를 확보한 뒤 TPM·BIOS 상태를 확인" };
      }
      return { key: "other", label: "Windows·응용 프로그램", tone: "info", priority: 0, firstCheck: "실제 기능 장애와 같은 시각에 발생했는지 확인" };
    };
    // 게임 중 화면 꺼짐·블루스크린·강제 재부팅과 직접 연결되는 이벤트를
    // 일반 이벤트 개수보다 먼저 보여주기 위한 별도 우선순위입니다.
    const classifyGameImpact = (fields = {}) => {
      const id = Number(String(fields.id || "").trim());
      const source = String(fields.source || "");
      if (/(nvlddmkm|amdwddmg|display|igfx|livekernelevent)/i.test(source) || [117, 141, 153, 4101].includes(id)) {
        return { priority: 5, label: "게임 중 화면 꺼짐·GPU 멈춤", reason: "그래픽 드라이버 응답·GPU 전원·온도·보조전원을 우선 확인" };
      }
      if (/(whea-logger|whea)/i.test(source) || (!source && [17, 18, 19, 20, 46, 47, 98, 140, 158].includes(id))) {
        return { priority: 5, label: "게임 중 블루스크린·하드웨어 오류", reason: "CPU·RAM·PCIe·전원·오버클럭 안정성을 우선 확인" };
      }
      if (/(kernel-power|eventlog)/i.test(source) && [41, 6008].includes(id)) {
        return { priority: 5, label: "게임 중 강제 재부팅·전원 꺼짐", reason: "PSU·전원 케이블·발열·오버클럭과 비정상 종료 직전 이벤트를 대조" };
      }
      if (/(windows error reporting|wer)/i.test(source) && id === 1001) {
        return { priority: 4, label: "블루스크린 보고", reason: "BugcheckCode·덤프 경로와 WHEA·GPU·Disk 이벤트를 확인" };
      }
      if (/(disk|ntfs|storport|storahci|volmgr|volsnap)/i.test(source) || [7, 9, 11, 15, 51, 55, 129, 153, 154, 157, 161, 162].includes(id)) {
        return { priority: 4, label: "게임 중 멈춤·재부팅과 저장장치 오류", reason: "중요 파일 백업 후 SMART·저장장치 연결·펌웨어·드라이버를 확인" };
      }
      if (/(application error|application hang)/i.test(source) && [1000, 1002].includes(id)) {
        return { priority: 2, label: "게임 프로그램 충돌", reason: "게임 파일·오버레이·안티치트·그래픽 드라이버를 하드웨어 이벤트와 분리" };
      }
      if (/(tcpip|dns|dhcp|e2fexpress|e1rexpress|wlan|ndis|network)/i.test(source) || [27, 32, 1014, 4199, 4266].includes(id)) {
        return { priority: 2, label: "게임 서버 연결·순간 끊김", reason: "랜·Wi-Fi 링크와 DNS·공유기 상태를 확인하되 블루스크린 원인으로 단정하지 않음" };
      }
      return { priority: 0, label: "", reason: "" };
    };
    const summarizePeakWindow = (times, windowMs = 2 * 60 * 1000) => {
      if (!times?.length) return null;
      const sorted = [...times].sort((a, b) => a - b);
      let best = { count: 1, start: sorted[0], end: sorted[0] };
      let left = 0;
      sorted.forEach((time, right) => {
        while (time - sorted[left] > windowMs) left += 1;
        if (right - left + 1 > best.count) best = { count: right - left + 1, start: sorted[left], end: time };
      });
      return best.count > 1 ? best : null;
    };
    // RAM 불량은 특정 드라이버 하나가 아니라 매번 다른 블루스크린 정지 코드로
    // 나타나는 경우가 많다(실제 진단 사례로 확인 — memory-test-guide.html 참고).
    // BugCheck/WER 1001이 2건 이상이고 정지 코드가 서로 다르면 RAM 의심 신호로
    // 별도 안내한다. 이벤트 종류가 하나뿐이라도(같은 id+원본이 반복) 이 패턴은
    // 나타나므로, groups.size===1인 경우에도 함께 써야 해 별도 함수로 분리했다.
    const detectMemoryPattern = (blockFieldsList) => {
      const bugcheckEntries = blockFieldsList.filter((item) => String(item.id || "").trim() === "1001" && /bugcheck|wer|windows error reporting/i.test(String(item.source || "")));
      const distinctStopCodes = [...new Set(bugcheckEntries.map((item) => (item.stopCode || "").toLowerCase()).filter(Boolean))];
      const wheaCount = blockFieldsList.filter((item) => /whea/i.test(String(item.source || ""))).length;
      return distinctStopCodes.length >= 2 ? { count: bugcheckEntries.length, codes: distinctStopCodes, wheaCount } : null;
    };
    const renderMemoryPatternHtml = (memoryPattern) => memoryPattern
      ? `<div class="event-diagnosis-lead"><strong>블루스크린 정지 코드가 ${memoryPattern.codes.length}가지로 매번 다릅니다 — 메모리(RAM) 의심</strong><p>블루스크린 보고(BugCheck/WER 1001)가 ${memoryPattern.count}건 있고, 정지 코드가 ${memoryPattern.codes.map((code) => escapeEventText(code)).join(", ")}로 반복될 때마다 달랐습니다. 특정 드라이버 하나가 반복되는 경우와 달리 코드가 계속 바뀌는 패턴은 RAM 불량에서 흔히 나타납니다.${memoryPattern.wheaCount ? "" : " 같은 로그에 WHEA-Logger 기록은 없는데, 일반(non-ECC) RAM은 손상돼도 WHEA에 남지 않는 경우가 많아 WHEA가 없다고 하드웨어 문제를 배제할 근거는 되지 않습니다."} <a href="memory-test-guide.html">메모리(RAM) 검사 방법</a>으로 MemTest86+ 검사를 먼저 진행해 보세요.</p></div>`
      : "";
    // ───── 이벤트 조합 판정 ─────
    // 근거와 설계: docs-internal/event-combo-rules-draft.md
    // Event 41은 충돌 시각이 아니라 "다음 부팅 때" 기록된다(Microsoft). 그래서 41 시각 ±n분이 아니라
    // 부팅 구분 기록(Kernel-General 12, 없으면 EventLog 6005)으로 세션을 나눠 직전 부팅의 마지막 구간을 본다.
    // 규칙 grade "A" = Microsoft 문서에 직접 근거, "B" = 방향만 공식 문서에 있고 조합 해석은 사이트 기준(참고).
    const COMBO_TAIL_MS = 10 * 60 * 1000;
    const COMBO_INSTALL_MS = 60 * 60 * 1000;
    const COMBO_NEAR_MS = 10 * 60 * 1000;
    const COMBO_RULES = {
      R1: { grade: "A", title: "블루스크린(정지 코드)으로 재시작된 기록",
        summary: "Event 41에 정지 코드가 있거나, 같은 시각에 BugCheck 1001이 있습니다. 전원 중단이 아니라 블루스크린으로 재시작된 경우이며, 정지 코드로 원인 후보를 좁힐 수 있습니다.",
        areas: "정지 코드가 가리키는 드라이버·하드웨어",
        checks: ["41의 BugcheckCode는 10진수로 기록됩니다. 위 근거에 16진수로 바꾼 값을 표시했으니 정지 코드 해설과 대조하세요.", "C:\\Windows\\Minidump 폴더의 덤프를 미니덤프 분석기로 확인하세요.", "같은 시각의 WHEA·Disk·Display 기록과 대조하세요."],
        link: ["minidump-analyzer.html", "미니덤프 분석기"] },
      R2: { grade: "A", title: "전원 버튼으로 강제 종료한 기록",
        summary: "BugcheckCode가 0이고 PowerButtonTimestamp에 값이 있습니다. 전원 버튼을 길게 눌러 껐을 때 남는 형태입니다. 이 41 자체는 고장 신호가 아니며, 그 전에 화면 멈춤(먹통)이 있었는지가 핵심입니다.",
        areas: "강제 종료 이전의 멈춤 원인",
        checks: ["강제 종료 전에 어떤 증상(화면 멈춤, 입력 불가)이 있었는지 떠올려 기록하세요.", "그 시각 이전의 Application Hang·WHEA·Disk 기록을 확인하세요."],
        link: null },
      R3: { grade: "A", title: "오류 코드 없이 갑자기 종료된 기록",
        summary: "BugcheckCode와 PowerButtonTimestamp가 모두 0입니다. Windows가 오류 코드를 남기기 전에 종료된 경우로, Microsoft는 전원 공급 중단이나 하드웨어 문제를 먼저 확인하도록 안내합니다.",
        areas: "전원 공급·메모리·과열·오버클럭",
        checks: ["오버클럭·XMP/EXPO를 해제하고 재현되는지 확인하세요.", "메모리 검사(MemTest86+)를 진행하세요.", "파워 용량과 전원 연결(24핀·CPU·GPU 보조전원)을 확인하세요.", "내부 온도와 과열 부품이 있는지 확인하세요."],
        link: ["memory-test-guide.html", "메모리(RAM) 검사 방법"] },
      R4: { grade: "A", title: "덤프 초기화 실패(volmgr 46)가 함께 기록됨",
        summary: "41의 값이 모두 0이어도 volmgr 46(Crash dump initialization failed)이 같이 있으면, 덤프 설정(페이지파일) 때문에 정지 코드가 기록되지 않았을 수 있습니다. 블루스크린이었을 가능성을 배제할 수 없습니다.",
        areas: "덤프·페이지파일 설정",
        checks: ["페이지파일(가상 메모리)이 꺼져 있거나 너무 작지 않은지 확인하세요.", "시스템 속성 → 시작 및 복구의 디버깅 정보 설정을 확인하세요.", "재현될 때 덤프가 저장되는지 확인하세요."],
        link: null },
      R5: { grade: "A", title: "직전에 재시작·종료 요청(1074) 기록",
        summary: "41 직전에 프로세스나 사용자가 재시작·종료를 요청한 기록이 있습니다. Microsoft 문서에서 정상 재시작은 1074 다음에 13, 6009가 이어집니다. 요청 뒤 종료가 끝나지 않고 멈췄는지, 41과 무관한 요청인지 구분하세요.",
        areas: "업데이트·설치 프로그램·종료 과정의 멈춤",
        checks: ["1074의 프로세스 이름과 사유를 확인하세요(업데이트·설치 프로그램 등).", "종료 과정이 멈췄다면 어떤 서비스·드라이버가 종료를 막았는지 확인하세요."],
        link: null },
      R6: { grade: "A", title: "직전에 서비스·드라이버 설치 또는 업데이트 설치 기록",
        summary: "41 이전 1시간 안에 서비스 설치(7045) 또는 Windows 업데이트 설치(19) 기록이 있습니다. Microsoft는 드라이버·업데이트 설치 직후에 문제가 시작됐는지 확인하도록 안내합니다.",
        areas: "최근 설치한 드라이버·업데이트",
        checks: ["설치된 서비스·업데이트 이름을 확인하세요.", "해당 항목을 제거하거나 롤백한 뒤 재현되는지 비교하세요."],
        link: null },
      R7: { grade: "B", title: "하드웨어 오류 보고(WHEA) 기록이 함께 있음",
        summary: "비정상 종료 직전에 WHEA-Logger의 하드웨어 오류 기록이 있습니다. WHEA는 CPU·메모리·PCIe 등에서 보고된 하드웨어 오류를 기록하므로, 반복될 때 하드웨어 계열을 우선 확인할 수 있습니다. 다만 부품을 특정하지는 못합니다.",
        areas: "CPU·메모리·PCIe 장치·전원·오버클럭",
        checks: ["오버클럭·XMP/EXPO를 해제하세요.", "메모리 검사를 진행하세요.", "온도를 확인하세요.", "WHEA 이벤트 세부값(오류 유형·APIC ID)을 기록해 부품별로 교차 테스트하세요."],
        link: ["event-whea-logger-18.html", "WHEA-Logger 18 해설"] },
      R8: { grade: "B", title: "그래픽 드라이버 응답 없음 기록이 함께 있음",
        summary: "비정상 종료 직전에 그래픽 드라이버 관련 기록이 있습니다. 4101은 드라이버가 복구됐다는 기록이라 재시작의 직접 원인이 아닐 수 있고, GPU 쪽 문제를 의심하는 단서로만 봅니다.",
        areas: "그래픽 드라이버·GPU 전원·온도",
        checks: ["그래픽 드라이버를 클린 재설치하세요.", "GPU 보조전원 연결과 온도를 확인하세요.", "특정 게임·앱에서만 재현되는지 비교하세요."],
        link: ["event-display-4101.html", "Display 4101 해설"] },
      R10: { grade: "B", title: "수정된 하드웨어 오류(WHEA 17·19·47)가 반복됨",
        summary: "WHEA 17·19·47은 하드웨어가 오류를 스스로 수정해 시스템이 계속 동작한 기록입니다. 한두 건은 흔하지만, 로그 기간 동안 반복되고 비정상 종료 직전에도 나타난다면 그 하드웨어 경로가 불안정하다는 신호일 수 있습니다. 오류 원본이 PCIe이면 그래픽카드·메인보드 슬롯·CPU의 PCIe 컨트롤러 경로를 먼저 봅니다.",
        areas: "CPU·메모리·PCIe 장치·메인보드",
        checks: ["그래픽카드를 다시 꽂고 보조전원·연장(라이저) 케이블 연결을 확인하세요.", "가능하면 다른 PCIe 슬롯이나 다른 그래픽카드로 교차 테스트하세요.", "BIOS·칩셋 드라이버를 업데이트하고, PCIe 세대(Gen) 설정을 낮춰 재현되는지 비교하세요.", "교차 테스트로도 같은 기록이 이어지면 메인보드 점검을 고려하세요."],
        link: ["event-whea-logger-17.html", "WHEA-Logger 17 해설"] },
      R11: { grade: "B", title: "그래픽 정지 코드와 PCIe 오류가 함께 있음",
        summary: "정지 코드가 그래픽 시간 초과(TDR) 계열인데, 같은 로그에 PCIe 하드웨어 오류가 반복됩니다. 그래픽카드 자체뿐 아니라 PCIe 경로(슬롯·메인보드)가 원인일 수도 있어, 그래픽카드를 교체하기 전에 교차 테스트가 필요합니다.",
        areas: "그래픽카드와 PCIe 경로(슬롯·메인보드)",
        checks: ["그래픽카드를 다른 PCIe 슬롯이나 다른 PC에 꽂아 같은 증상이 따라오는지 확인하세요.", "다른 그래픽카드로 바꿔 같은 슬롯에서 증상이 남는지 확인하세요.", "증상이 슬롯·보드에 남으면 메인보드 점검을 고려하세요."],
        link: null },
      R12: { grade: "B", title: "저장장치 연결 끊김(Disk 157)이 반복됨",
        summary: "Disk 157은 운영 체제가 디스크가 갑자기 제거됐다고 감지한 기록입니다. 외장 장치를 뽑은 경우가 아니라 PC 안의 드라이브에서 짧은 기간에 반복된다면, 드라이브 자체보다 전원과 연결 경로(전원 케이블·파워 용량·데이터 케이블·포트)에서 끊김이 생기는 경우를 먼저 확인합니다. Ntfs 50·137·140이 함께 있으면 쓰기에 실패했다는 뜻이라 데이터 손상 위험이 있습니다.",
        areas: "파워 공급·SATA 전원/데이터 케이블·포트·드라이브",
        checks: ["중요 파일을 먼저 백업하세요(쓰기 실패 기록이 있으면 가장 먼저).", "해당 드라이브의 전원 케이블과 커넥터를 다른 전원 라인·다른 커넥터로 바꿔 보세요.", "데이터 케이블을 교체하고 다른 SATA 포트에 연결해 보세요.", "파워 용량이 부품 합계에 여유가 있는지 확인하고, 가능하면 용량이 충분한 다른 파워로 교차 테스트하세요.", "SMART 상태(CrystalDiskInfo)로 드라이브 자체 이상도 확인하세요."],
        link: ["event-disk-157.html", "Disk 157 해설"] },
      R9: { grade: "B", title: "저장장치 오류·지연 기록이 함께 있음",
        summary: "비정상 종료 직전에 저장장치 입출력 오류 또는 응답 지연 기록이 있습니다. 저장장치 문제로 시스템이 멈추거나 재시작될 수 있지만, 기록 하나로 고장을 확정할 수는 없습니다.",
        areas: "SSD/HDD·연결 케이블·펌웨어",
        checks: ["중요 파일을 먼저 백업하세요.", "SMART 상태와 제조사 진단 도구로 건강 상태를 확인하세요.", "펌웨어·케이블·M.2 장착 상태를 점검하세요."],
        link: ["event-storahci-129.html", "storahci 129 해설"] },
    };
    const COMBO_RULE_ORDER = ["R1", "R11", "R2", "R3", "R4", "R12", "R10", "R7", "R8", "R9", "R5", "R6"];
    const COMBO_DISK_REMOVAL_MIN = 3;
    const COMBO_VIDEO_STOP_CODES = ["0x00000116", "0x00000117", "0x00000119"];
    const COMBO_WHEA_REPEAT_MIN = 5;
    const evaluateEventCombos = (blockFieldsList) => {
      const recs = blockFieldsList.map((fields) => {
        const parsed = parseSessionTime(fields.time);
        return { f: fields, id: String(fields.id || "").trim(), src: String(fields.source || "").toLowerCase(), t: parsed ? parsed.getTime() : NaN };
      });
      const list41 = recs.filter((r) => r.id === "41" && /kernel-power/.test(r.src));
      const timed = recs.filter((r) => !Number.isNaN(r.t)).sort((a, b) => a.t - b.t);
      // 부팅 구분: Kernel-General 12 우선. 하나도 없을 때만 EventLog 6005를 쓴다(6005는 12보다 늦게 찍혀 세션 경계가 어긋날 수 있음).
      let bootRecs = timed.filter((r) => r.id === "12" && /kernel-general/.test(r.src));
      if (!bootRecs.length) bootRecs = timed.filter((r) => r.id === "6005" && /eventlog/.test(r.src));
      const boots = [];
      bootRecs.forEach((r) => { if (!boots.length || r.t - boots[boots.length - 1] > 30000) boots.push(r.t); });
      const stamp = (r) => `${r.f.source || "원본 미상"} ${r.id} · ${formatSessionTime(r.t)}`;
      const isDiskRemoval = (r) => r.id === "157" && /(^|[^a-z])disk([^a-z]|$)/.test(r.src);
      const isWheaCorrected = (r) => /whea-logger/.test(r.src) && [17, 19, 47].includes(Number(r.id));
      const results = list41.map((r41) => {
        const f41 = r41.f;
        const found = new Map();
        const add = (key, evidence) => { if (evidence.length) found.set(key, [...new Set(evidence)].slice(0, 3)); };
        const t41 = r41.t;
        const hasTime = !Number.isNaN(t41);
        const rawBug = String(f41.bugcheckCode || "").trim();
        const bugNum = rawBug === "" ? NaN : (/^0x/i.test(rawBug) ? parseInt(rawBug, 16) : Number(rawBug));
        const pbt = String(f41.powerButtonTimestamp || "").trim();
        const pbtSet = /[1-9]/.test(pbt);
        const nearRecs = (test) => (hasTime ? timed.filter((r) => r !== r41 && Math.abs(r.t - t41) <= COMBO_NEAR_MS && test(r)) : []);
        const near1001 = nearRecs((r) => r.id === "1001" && /bugcheck|wer|windows error reporting/.test(r.src));
        if (bugNum > 0) add("R1", [`Event 41 BugcheckCode ${rawBug} → 0x${bugNum.toString(16).padStart(8, "0")}`]);
        else if (near1001.length) add("R1", near1001.map((r) => `${stamp(r)}${r.f.stopCode ? ` · ${r.f.stopCode}` : ""}`));
        if (bugNum === 0 && pbtSet) add("R2", [`BugcheckCode 0 · PowerButtonTimestamp ${pbt}`]);
        if (bugNum === 0 && !pbtSet && !near1001.length) add("R3", [`BugcheckCode 0 · PowerButtonTimestamp ${pbt || "0"}`]);
        if (bugNum === 0) add("R4", nearRecs((r) => r.id === "46" && /volmgr/.test(r.src)).map(stamp));
        let approx = false;
        let noSession = false;
        let wheaNear = 0;
        let diskNear = 0;
        if (hasTime) {
          let tail = [];
          let installWin = [];
          const curIdx = boots.reduce((acc, b, i) => (b <= t41 + 30000 ? i : acc), -1);
          if (curIdx < 0) {
            approx = true;
            tail = timed.filter((r) => r !== r41 && r.t < t41 && r.t >= t41 - COMBO_TAIL_MS);
            installWin = timed.filter((r) => r !== r41 && r.t < t41 && r.t >= t41 - COMBO_INSTALL_MS);
          } else {
            const sessEnd = boots[curIdx];
            const sessStart = curIdx > 0 ? boots[curIdx - 1] : -Infinity;
            const sess = timed.filter((r) => r !== r41 && r.t >= sessStart && r.t < sessEnd);
            if (!sess.length) noSession = true;
            else {
              const crashT = sess[sess.length - 1].t;
              tail = sess.filter((r) => r.t >= crashT - COMBO_TAIL_MS);
              installWin = sess.filter((r) => r.t >= crashT - COMBO_INSTALL_MS);
            }
          }
          wheaNear = installWin.filter(isWheaCorrected).length;
          diskNear = installWin.filter(isDiskRemoval).length;
          add("R5", tail.filter((r) => r.id === "1074" && /user32/.test(r.src)).map(stamp));
          add("R6", installWin.filter((r) => (r.id === "7045" && /service control manager/.test(r.src)) || (r.id === "19" && /windowsupdateclient/.test(r.src))).map(stamp));
          add("R7", tail.filter((r) => /whea-logger/.test(r.src) && [1, 18, 20, 46].includes(Number(r.id))).map(stamp));
          add("R8", tail.filter((r) => (/(nvlddmkm|amdwddmg|igfx)/.test(r.src) || /(^|[^a-z])display([^a-z]|$)/.test(r.src)) && [117, 141, 153, 4101].includes(Number(r.id))).map(stamp));
          add("R9", tail.filter((r) => /(^|[^a-z])(disk|storahci|stornvme|storport)([^a-z]|$)/.test(r.src) && [7, 9, 11, 51, 129, 153, 154, 157].includes(Number(r.id))).map(stamp));
        }
        // 정지 코드나 하드웨어·그래픽·저장장치 기록이 이미 있으면 설치 기록(R6)은 흔한 우연일 수 있어 따로 띄우지 않는다.
        if (["R1", "R7", "R8", "R9"].some((key) => found.has(key))) found.delete("R6");
        return { time: t41, found, approx, noSession, wheaNear, diskNear, stop: bugNum > 0 ? `0x${bugNum.toString(16).padStart(8, "0")}` : "" };
      });
      const stopCounts = new Map();
      results.forEach((item) => { if (item.stop) stopCounts.set(item.stop, (stopCounts.get(item.stop) || 0) + 1); });
      const stopSorted = [...stopCounts.entries()].sort((a, b) => b[1] - a[1]);
      const stopInfo = (hex) => {
        try {
          const entry = (data.errorCodes || []).find((item) => String(item.code || "").toLowerCase() === hex);
          return entry ? { title: entry.title, link: entry.link || entry.detailPage || "" } : null;
        } catch (error) {
          return null;
        }
      };
      const wheaCorrected = recs.filter(isWheaCorrected);
      const wheaPcie = wheaCorrected.filter((r) => String(r.f.errorSource || "").trim() === "4").length;
      const videoStops = stopSorted.filter(([hex]) => COMBO_VIDEO_STOP_CODES.includes(hex)).reduce((sum, [, n]) => sum + n, 0);
      const rules = COMBO_RULE_ORDER.map((key) => {
        if (key === "R10") {
          if (wheaCorrected.length < COMBO_WHEA_REPEAT_MIN) return null;
          const nearCount = results.filter((item) => item.wheaNear > 0).length;
          const evidence = [`WHEA-Logger 17·19·47 ${wheaCorrected.length}건${wheaPcie ? ` (오류 원본 PCIe ${wheaPcie}건)` : ""}`];
          if (nearCount) evidence.push(`41 ${results.length}건 중 ${nearCount}건은 직전 1시간 안에도 기록`);
          return { key, ...COMBO_RULES[key], count: wheaCorrected.length, label: `로그 전체 ${wheaCorrected.length}건`, evidence, areas: wheaPcie ? "PCIe 경로(그래픽카드·메인보드 슬롯·CPU 컨트롤러)" : COMBO_RULES[key].areas };
        }
        if (key === "R12") {
          const removals = recs.filter(isDiskRemoval);
          if (removals.length < COMBO_DISK_REMOVAL_MIN) return null;
          const perDisk = new Map();
          removals.forEach((r) => {
            const number = (String(r.f.masked || "").match(/\\Device\\Harddisk(\d+)/i) || [])[1];
            if (number !== undefined) perDisk.set(number, (perDisk.get(number) || 0) + 1);
          });
          const diskText = [...perDisk.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([number, n]) => `디스크 ${number}: ${n}건`).join(" · ");
          const writeFails = recs.filter((r) => /ntfs/.test(r.src) && [50, 137, 140].includes(Number(r.id))).length;
          const nearCount = results.filter((item) => item.diskNear > 0).length;
          const evidence = [`Disk 157 ${removals.length}건${diskText ? ` (${diskText})` : ""}`];
          if (writeFails) evidence.push(`Ntfs 50·137·140(쓰기 실패 계열) ${writeFails}건`);
          if (nearCount) evidence.push(`41 ${results.length}건 중 ${nearCount}건은 직전 1시간 안에도 기록`);
          return { key, ...COMBO_RULES[key], count: removals.length, label: `로그 전체 ${removals.length}건`, evidence };
        }
        if (key === "R11") {
          if (!videoStops || !wheaPcie) return null;
          const codes = stopSorted.filter(([hex]) => COMBO_VIDEO_STOP_CODES.includes(hex)).map(([hex, n]) => `${hex}${stopInfo(hex) ? ` ${stopInfo(hex).title}` : ""} ${n}건`);
          return { key, ...COMBO_RULES[key], count: videoStops, label: `정지 코드 ${videoStops}건`, evidence: [codes.join(" · "), `WHEA PCIe 오류 ${wheaPcie}건`] };
        }
        const hits = results.filter((item) => item.found.has(key));
        if (!hits.length) return null;
        const latest = hits.slice().sort((a, b) => (b.time || 0) - (a.time || 0))[0];
        const rule = { key, ...COMBO_RULES[key], count: hits.length, evidence: latest.found.get(key) };
        if (key === "R1" && stopSorted.length) {
          rule.evidence = stopSorted.slice(0, 4).map(([hex, n]) => `${hex}${stopInfo(hex) ? ` ${stopInfo(hex).title}` : ""} ${n}건`);
          const top = stopInfo(stopSorted[0][0]);
          if (top && top.link) rule.link = [top.link, `${top.title} 해설`];
        }
        return rule;
      }).filter(Boolean);
      if (!list41.length && !rules.length) return null;
      return {
        total: results.length, rules, recordCount: recs.length,
        approxCount: results.filter((item) => item.approx).length,
        noSessionCount: results.filter((item) => item.noSession).length,
      };
    };
    const renderEventCombos = (combo) => {
      if (!combo || !combo.rules.length) return "";
      const gradeLabel = { A: "근거: Microsoft 문서", B: "근거: 사이트 경험(참고)" };
      const cards = combo.rules.map((rule) => `<article class="event-finding-card"><div class="event-finding-meta"><span class="event-finding-level">${escapeEventText(rule.label || `${rule.count}/${combo.total}건`)}</span><span class="event-finding-game">${gradeLabel[rule.grade]}</span></div><h6>${escapeEventText(rule.title)}</h6><p class="event-finding-summary">${escapeEventText(rule.summary)}</p><p class="event-finding-evidence"><strong>확인된 기록:</strong> ${rule.evidence.map(escapeEventText).join(" / ")}</p><p class="event-finding-evidence"><strong>의심 영역:</strong> ${escapeEventText(rule.areas)}</p><div class="event-finding-checks"><strong>다음 테스트</strong><ul>${rule.checks.map((check) => `<li>${escapeEventText(check)}</li>`).join("")}</ul></div>${rule.link ? `<p><a href="${rule.link[0]}">${escapeEventText(rule.link[1])}</a></p>` : ""}${rule.grade === "B" ? '<p class="event-finding-warning"><strong>판단 주의:</strong> 이 조합의 해석은 Microsoft가 직접 정의한 것이 아니라 참고용입니다. 부품을 확정하지 말고 위 테스트로 하나씩 좁히세요.</p>' : ""}</article>`).join("");
      const notes = [];
      // 이벤트 1건만 붙여넣은 경우에는 직전 기록 자체가 없는 것이 당연하므로 안내하지 않는다.
      if (combo.recordCount < 2) { /* 41 세부값 규칙만 적용 */ } else if (combo.approxCount)notes.push(`${combo.approxCount}건은 부팅 구분 기록(Kernel-General 12 등)이 없어 41 시각 직전 10분으로 근사했습니다.`);
      if (combo.noSessionCount) notes.push(`${combo.noSessionCount}건은 직전 부팅 구간의 기록이 불러온 범위에 없어 직전 기록 조합은 판정하지 못했습니다.`);
      return `<section class="event-batch-insight event-combo"><div class="event-insight-heading"><span class="eyebrow">조합 판정</span><h4>${combo.total ? `Kernel-Power 41 ${combo.total}건과 함께 기록된 이벤트` : "로그 전체에서 반복되는 하드웨어 기록"}</h4><p>${combo.total ? "41은 충돌 순간이 아니라 다음 부팅 때 기록됩니다. 부팅 구분 기록으로 직전 부팅을 찾아 그 마지막 10분의 기록과 41의 세부값을 함께 봤습니다." : "비정상 종료(41) 기록은 없지만, 불러온 로그 전체에서 같은 하드웨어 기록이 반복됩니다."}</p></div>${cards}${notes.length ? `<p class="event-insight-muted">${notes.map(escapeEventText).join(" ")}</p>` : ""}<p class="event-insight-caution">이 판정은 불러온 로그 범위 안의 기록만 근거로 합니다. 몇 개의 로그만으로 정확한 원인을 찾기는 어렵고, 이벤트 하나로 부품 고장을 확정할 수도 없습니다. 의심 영역을 좁히는 참고용이므로 위의 테스트로 하나씩 확인하세요.</p></section>`;
    };
    const buildEventBatchInsight = ({ groups, evaluated, allTimes, blockFieldsList }) => {
      const domains = new Map();
      evaluated.forEach(({ group, groupFallback, groupSource, levelLabel }) => {
        const domain = classifyEventDomain(group.fields);
        const gameImpact = classifyGameImpact(group.fields);
        const toneWeight = /치명적/.test(levelLabel) ? 5 : /오류/.test(levelLabel) ? 4 : /경고/.test(levelLabel) ? 2 : 0.25;
        const knownWeight = groupFallback.length ? 1 : 0.65;
        const noisyWeight = /DistributedCOM|Kernel-General|Kernel-Boot/i.test(groupSource) && /정보|경고/.test(levelLabel) ? 0.08 : 1;
        const item = domains.get(domain.key) || { ...domain, count: 0, eventTypes: 0, score: 0, gameScore: 0, groups: [], gameGroups: [], times: [] };
        item.count += group.count;
        item.eventTypes += 1;
        item.score += group.count * toneWeight * knownWeight * noisyWeight + domain.priority + gameImpact.priority * 2;
        item.gameScore += group.count * gameImpact.priority;
        item.groups.push({ id: String(group.fields.id || ""), source: groupSource, count: group.count, level: levelLabel, checks: groupFallback[0]?.checks || [] });
        if (gameImpact.priority) item.gameGroups.push({ id: String(group.fields.id || ""), source: groupSource, count: group.count, level: levelLabel, priority: gameImpact.priority, label: gameImpact.label, reason: gameImpact.reason });
        item.times.push(...group.times);
        domains.set(domain.key, item);
      });
      const ranked = [...domains.values()].sort((a, b) => b.score - a.score || b.count - a.count);
      const highRisk = ranked.filter((item) => item.key !== "other" && item.count > 0).slice(0, 4);
      const gameSignals = ranked.flatMap((item) => item.gameGroups || []).sort((a, b) => b.priority - a.priority || b.count - a.count).slice(0, 6);
      const eventFindings = evaluated
        .filter(({ group, groupFallback, levelLabel }) => {
          const impact = classifyGameImpact(group.fields);
          return groupFallback.length && (impact.priority >= 4 || /치명적|오류|경고/.test(levelLabel) || group.count >= 2);
        })
        .map(({ group, groupFallback, groupSource, levelLabel }) => {
          const entry = groupFallback[0];
          const impact = classifyGameImpact(group.fields);
          const peakItem = summarizePeakWindow(group.times);
          const severity = /치명적/.test(levelLabel) ? 4 : /오류/.test(levelLabel) ? 3 : /경고/.test(levelLabel) ? 2 : 1;
          return {
            id: String(group.fields.id || ""), source: groupSource || entry.source || "원본 미상", count: group.count,
            level: levelLabel || "수준 미상", severity, gamePriority: impact.priority,
            gameLabel: impact.label, summary: entry.summary || "등록된 요약이 없습니다.",
            checks: (entry.checks || []).slice(0, 3), warning: (entry.warnings || [])[0] || "이벤트 하나만으로 부품 고장을 확정하지 마세요.", peak: peakItem,
          };
        })
        .sort((a, b) => b.gamePriority - a.gamePriority || b.severity - a.severity || b.count - a.count)
        .slice(0, 8);
      const quiet = evaluated.filter(({ group, levelLabel, groupSource }) => group.count >= 5 && /정보|경고/.test(levelLabel) && /DistributedCOM|Kernel-General|Kernel-Boot/i.test(groupSource));
      const memoryPattern = detectMemoryPattern(blockFieldsList);
      const comboResult = evaluateEventCombos(blockFieldsList);
      const logNames = [...new Set(blockFieldsList.map((item) => item.logName).filter(Boolean))];
      const firstTime = allTimes.length ? Math.min(...allTimes) : null;
      const lastTime = allTimes.length ? Math.max(...allTimes) : null;
      const totalRecords = blockFieldsList.length;
      const rangeText = firstTime && lastTime ? `${formatSessionTime(firstTime)} ~ ${formatSessionTime(lastTime)}` : "발생 시각 확인 필요";
      const peak = highRisk.map((item) => ({ key: item.key, peak: summarizePeakWindow(item.times) })).filter((item) => item.peak);
      const checkOrder = [];
      highRisk.forEach((item) => {
        if (item.key === "storage") checkOrder.push("중요 파일을 다른 저장장치에 백업한 뒤 SMART 상태와 제조사 진단 도구로 저장장치 건강 상태 확인");
        if (item.key === "network") checkOrder.push("랜 케이블·공유기 포트·네트워크 드라이버를 교차 확인하고 ipconfig /flushdns 및 DNS 응답 비교");
        if (item.key === "graphics") checkOrder.push("NVIDIA/AMD 그래픽 드라이버를 안정 버전으로 재설치하고 GPU 온도·핫스팟·보조전원 확인");
        if (item.key === "security") checkOrder.push("보안 이벤트의 계정·원격 주소·반복 시각을 확인하고 단순 권한 경고와 실제 침해 신호를 구분");
        if (item.key === "tpm") checkOrder.push("BitLocker 복구 키를 확인한 뒤 TPM·BIOS 상태 점검; 복구 키 없이 TPM 초기화 금지");
      });
      if (!checkOrder.length) checkOrder.push("상위 이벤트의 발생 시각과 실제 증상을 대조한 뒤 같은 시간대의 로그를 추가 확인");
      const data = {
        totalRecords, rangeText, logNames, domains: ranked.map(({ key, label, count, eventTypes, groups: items, gameScore }) => ({ key, label, count, eventTypes, gameScore, items })),
        gameSignals,
        eventFindings,
        memoryPattern,
        combo: comboResult ? { total: comboResult.total, rules: comboResult.rules.map(({ key, grade, title, count }) => ({ key, grade, title, count })) } : null,
        peak: peak.map(({ key, peak: item }) => ({ key, count: item.count, start: item.start, end: item.end })),
        checkOrder, noisyCount: quiet.reduce((sum, item) => sum + item.group.count, 0),
      };
      const priorityHtml = highRisk.length ? `<ol class="event-priority-list">${highRisk.map((item, index) => {
        const peakItem = peak.find((value) => value.key === item.key)?.peak;
        const evidence = item.groups.slice(0, 4).map((value) => `${escapeEventText(value.source || "원본 미상")} ${escapeEventText(value.id || "ID 미상")} ${value.count}건`).join(" · ");
        const peakText = peakItem ? ` ${escapeEventText(formatSessionTime(peakItem.start))}~${escapeEventText(formatSessionTime(peakItem.end))}에 ${peakItem.count}건 집중.` : "";
        return `<li><strong>${index + 1}. ${escapeEventText(item.label)} — ${item.count}건</strong><span>${evidence}.${peakText} ${escapeEventText(item.firstCheck)}.</span></li>`;
      }).join("")}</ol>` : "<p>분류 가능한 반복 이벤트가 없어 개별 이벤트와 실제 증상을 함께 확인하세요.</p>";
      const findingHtml = eventFindings.length
        ? `<div class="event-finding-list">${eventFindings.map((item) => {
          const peakText = item.peak ? ` ${formatSessionTime(item.peak.start)}~${formatSessionTime(item.peak.end)}에 ${item.peak.count}건 집중.` : "";
          const checks = item.checks.length ? `<ul>${item.checks.map((check) => `<li>${escapeEventText(check)}</li>`).join("")}</ul>` : "<p>이벤트 XML의 세부값과 같은 시간대 로그를 추가로 확인하세요.</p>";
          return `<article class="event-finding-card"><div class="event-finding-meta"><span class="event-finding-level">${escapeEventText(item.level)}</span>${item.gameLabel ? `<span class="event-finding-game">${escapeEventText(item.gameLabel)}</span>` : ""}</div><h6>${escapeEventText(item.source)} · ID ${escapeEventText(item.id)} · ${item.count}건</h6><p class="event-finding-summary">${escapeEventText(item.summary)}</p><p class="event-finding-evidence"><strong>발생 근거:</strong> ${item.count}회 반복.${peakText} 실제 게임 오류·블루스크린·재부팅 시각과 겹치는지 확인하세요.</p><div class="event-finding-checks"><strong>먼저 확인할 항목</strong>${checks}</div><p class="event-finding-warning"><strong>판단 주의:</strong> ${escapeEventText(item.warning)}</p></article>`;
        }).join("")}</div>`
        : "<p>해석 가능한 오류·경고 이벤트가 없습니다. 정보성 기록은 실제 증상과 발생 시각이 겹칠 때만 추가 확인하세요.</p>";
      const leadFinding = eventFindings[0];
      const leadHtml = leadFinding
        ? `<div class="event-diagnosis-lead"><strong>현재 로그에서 가장 먼저 볼 신호</strong><p>${escapeEventText(leadFinding.source)} ID ${escapeEventText(leadFinding.id)}가 ${leadFinding.count}건 기록되었습니다. ${escapeEventText(leadFinding.summary)} 단, 게임 중 증상과 같은 시간대인지 확인한 뒤 부품 교체를 판단하세요.</p></div>`
        : "";
      const memoryPatternHtml = renderMemoryPatternHtml(memoryPattern);
      const checksHtml = `<ol class="event-check-order">${checkOrder.map((value) => `<li>${escapeEventText(value)}</li>`).join("")}</ol>`;
      const caution = logNames.length ? `이 분석은 ${escapeEventText(logNames.join(", "))} 로그만 포함할 수 있으므로, 보안 로그가 없으면 로그인 침해 여부까지 판단할 수 없습니다.` : "로그 이름이 추출되지 않았으므로 원본 로그 범위를 확인하세요.";
      const html = `<section class="event-batch-insight"><div class="event-insight-heading"><span class="eyebrow">종합 분석</span><h4>이벤트 ${totalRecords}건의 우선순위와 발생 패턴</h4><p>${escapeEventText(rangeText)}${logNames.length ? ` · 로그: ${escapeEventText(logNames.join(", "))}` : ""}</p></div>${memoryPatternHtml}${renderEventCombos(comboResult) + renderStorageCrossNote(comboResult)}${leadHtml}<h5>항목별 해석과 점검 근거</h5>${findingHtml}<h5>가장 먼저 확인할 영역</h5>${priorityHtml}<h5>권장 점검 순서</h5>${checksHtml}${quiet.length ? `<p class="event-insight-muted">DCOM·Windows 기본 정보성 기록 등 ${quiet.reduce((sum, item) => sum + item.group.count, 0)}건은 우선순위에서 낮췄습니다. 실제 기능 장애와 시각이 일치할 때만 추가 확인하세요.</p>` : ""}<p class="event-insight-caution">${caution}</p></section>`;
      return { html, data };
    };
    const eventLevelLabelMap = { "1": "치명적", "2": "오류", "3": "경고", "4": "정보", critical: "치명적", error: "오류", warning: "경고", information: "정보", "위험": "치명적", "심각": "치명적" };
    let eventBlocksOverride = null;
    const autoFilledEvent = { id: "", source: "" };
    const analyzeEventViewer = () => {
      lastEventBasketBundle = null;
      lastEventRuleKeys = [];
      const rawText = eventTextInput.value;
      // 자동으로 채워 둔 ID·원본은 사용자가 직접 입력한 값이 아니다. 그대로 "직접 입력"으로
      // 취급하면 이벤트가 여러 개 섞인 입력을 다시 분석할 때 첫 이벤트 하나로만 좁혀진다.
      const typedId = String(eventIdInput.value || "").trim();
      const typedSource = String(eventSourceInput.value || "").trim();
      const manualId = typedId !== autoFilledEvent.id ? typedId : "";
      const manualSource = typedSource !== autoFilledEvent.source ? typedSource : "";
      const blocks = !manualId && !manualSource ? (eventBlocksOverride || splitEventBlocks(rawText)) : [];
      const blockFieldsList = blocks.length > 1 ? blocks.map((block) => extractEventViewerFields(block)) : [];
      const fields = blockFieldsList.length ? blockFieldsList[0] : extractEventViewerFields(rawText);
      const id = String(manualId || fields.id || "").trim();
      const source = String(manualSource || fields.source || "").trim();
      // 텍스트를 붙여넣지 않고 ID·원본을 직접 입력한 경우 fields.id/source가 비어
      // 있어, 등록되지 않은 이벤트 안내 문구와 미등록 이벤트 기록이 빈 값으로
      // 표시되던 문제를 막는다(fields는 여기서만 쓰이는 지역 객체라 안전하게 보정).
      if (!fields.id) fields.id = id;
      if (!fields.source) fields.source = source;
      if (!eventIdInput.value && fields.id) { eventIdInput.value = fields.id; autoFilledEvent.id = fields.id; }
      if (!eventSourceInput.value && fields.source) { eventSourceInput.value = fields.source; autoFilledEvent.source = fields.source; }
      if (!eventLevelInput.value && fields.level) {
        eventLevelInput.value = eventLevelLabelMap[String(fields.level).toLowerCase()] || "";
      }
      if (!eventTimeInput.value && fields.time) {
        const parsedTime = parseSessionTime(fields.time) || new Date(NaN);
        if (!Number.isNaN(parsedTime.getTime())) eventTimeInput.value = new Date(parsedTime.getTime() - parsedTime.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      }

      if (blockFieldsList.length > 1) {
        lastEventRuleKeys = (evaluateEventCombos(blockFieldsList)?.rules || []).map((rule) => rule.key);
        maybeSubmitEventSample(blockFieldsList);
        const groups = new Map();
        blockFieldsList.forEach((blockFields) => {
          const groupId = String(blockFields.id || "").trim();
          if (!groupId) return;
          const key = `${groupId}::${normalizeEventSource(blockFields.source)}`;
          if (!groups.has(key)) groups.set(key, { fields: blockFields, count: 0, times: [] });
          const group = groups.get(key);
          group.count += 1;
          const parsedTime = parseSessionTime(blockFields.time);
          if (parsedTime) group.times.push(parsedTime.getTime());
        });
        const buildTimingFor = (key, group) => {
          const timing = summarizeEventTiming(group.times);
          if (!timing) return null;
          const nearby = findNearbyEventGroups(key, groups);
          const patternLabel = timing.pattern === "burst"
            ? "짧은 시간에 몰아서 발생"
            : timing.pattern === "periodic"
              ? `약 ${formatDurationShort(timing.avgIntervalSeconds)} 간격으로 반복`
              : "간격이 불규칙하게 반복";
          return {
            rangeText: `최초 ${formatSessionTime(timing.firstTime)} ~ 최근 ${formatSessionTime(timing.lastTime)}`,
            patternLabel,
            nearbyText: nearby.length
              ? `이 이벤트가 발생할 때마다 ±2분 이내에 ${nearby.map((n) => `${n.fields.source || ""} ${n.fields.id || ""}`.trim()).filter(Boolean).join(", ")}도 함께 기록됐습니다 — 같은 원인일 가능성이 있습니다.`
              : "",
          };
        };
        if (groups.size > 1) {
          const groupList = [...groups.entries()];
          const allTimes = groupList.flatMap(([, group]) => group.times);
          const levelCounts = blockFieldsList.reduce((acc, blockFields) => {
            const raw = String(blockFields.level || "").trim();
            const label = eventLevelLabelMap[raw.toLowerCase()] || raw;
            if (label) acc[label] = (acc[label] || 0) + 1;
            return acc;
          }, {});
          const levelText = Object.entries(levelCounts).map(([label, count]) => `${label} ${count}건`).join(" · ");
          const rangeText = allTimes.length
            ? `${formatSessionTime(Math.min(...allTimes))} ~ ${formatSessionTime(Math.max(...allTimes))}`
            : "";
          // 이벤트 종류가 많을수록(evtx 파일 하나에 수십 종이 섞여 있는 경우가
          // 흔함) 전부 같은 비중의 카드로 늘어놓으면 정작 중요한 신호가 묻힌다.
          // 매칭·드라이버 인식·수준을 기준으로 점수를 매겨 중요한 것부터 보여주고,
          // Info 수준의 잘 알려진 정상 동작 기록(HttpService 등)은 카드 대신
          // 한 줄로 접는다.
          // 원본을 모를 때만(비어 있을 때만) 같은 ID의 다른 원본까지 넓혀 찾는다.
          // 원본이 있는데 그 조합이 DB에 없으면 빈 결과로 둬야 한다 — 그렇지
          // 않으면 서로 다른 제조사가 같은 이벤트 번호를 쓸 때(예: 153이 disk와
          // nvlddmkm 양쪽에 존재) 전혀 다른 이벤트로 잘못 매칭된다. 실제로
          // nvlddmkm(NVIDIA GPU 오류) 153이 disk 153(디스크 재시도) 설명으로
          // 잘못 표시되던 것을 실제 evtx 로그로 검증하다 발견함.
          const findGroupMatches = (id, source) => {
            const direct = findEventViewerEntries({ id, source });
            if (direct.length) return direct;
            return source ? [] : findEventViewerEntries({ id, source: "" });
          };
          const evaluated = groupList.map(([key, group]) => {
            const groupSource = String(group.fields.source || "").trim();
            const groupFallback = findGroupMatches(group.fields.id, groupSource);
            const driverInfo = !groupFallback.length ? lookupDriverModule(groupSource) : null;
            const rawLevel = String(group.fields.level || "").trim();
            const levelLabel = eventLevelLabelMap[rawLevel.toLowerCase()] || rawLevel;
            const isSevere = /치명적|오류/.test(levelLabel);
            const isInfo = /정보/.test(levelLabel);
            const matchedTone = groupFallback[0] ? getEventTone(groupFallback[0], group.count) : null;
            // noPage로 등록된 정보성 항목(부팅·서비스 수명주기 기록)은 카드 대신 접힌 목록에 한 줄 설명과 함께 보여 준다.
            const quietEntry = groupFallback.length > 0 && groupFallback.every((entry) => entry.noPage) && isInfo;
            const isNoisy = quietEntry || (!groupFallback.length && !driverInfo && isInfo && NOISY_EVENT_SOURCE_PATTERN.test(groupSource));
            const score = matchedTone
              ? { danger: 100, warning: 70, info: 40, neutral: 20 }[matchedTone.key] || 20
              : driverInfo ? (isSevere ? 90 : 55)
                : isSevere ? 50
                  : isNoisy ? -100
                    : 10;
            const toneKey = matchedTone ? matchedTone.key : driverInfo ? (isSevere ? "danger" : "info") : isSevere ? "danger" : "neutral";
            const chipLabel = matchedTone ? matchedTone.label : driverInfo ? `${driverInfo.category} 인식` : (levelLabel || "수준 미상");
            return { key, group, groupSource, groupFallback, score, isNoisy, levelLabel, toneKey, chipLabel, quietSummary: quietEntry ? groupFallback[0].summary : "" };
          }).sort((a, b) => b.score - a.score);
          const notable = evaluated.filter((item) => !item.isNoisy);
          const noisy = evaluated.filter((item) => item.isNoisy);
          const insight = buildEventBatchInsight({ groups, evaluated, allTimes, blockFieldsList });
          const summary = `<div class="event-match-note"><strong>${groupList.length}개의 서로 다른 이벤트가 발견되었습니다.</strong><p>붙여넣은 로그에 섞여 있는 서로 다른 이벤트를 각각 나눠서, 매칭·드라이버 인식·수준을 기준으로 중요한 순서대로 정리했습니다. 코드를 눌러 상세 내용을 펼쳐 보세요. 반복 횟수는 같은 이벤트끼리만 정확히 계산됩니다.${rangeText ? ` 기간: ${rangeText}.` : ""}${levelText ? ` (${levelText})` : ""}</p></div>${insight.html}`;
          lastEventBasketBundle = {
            kind: "event-viewer-batch",
            totalRecords: blockFieldsList.length,
            eventTypes: groupList.length,
            rangeText,
            levelText,
            insight: insight.data,
            events: groupList.map(([key, group]) => ({
              ...buildEventEvidence({ fields: group.fields, repeatCount: group.count }),
              occurrences: group.times.map((value) => new Date(value).toISOString()),
            })),
          };
          // 이벤트가 많을 때 카드를 전부 펼쳐두면 결국 예전과 똑같이 스크롤이
          // 끝없이 이어진다. 코드·원본·수준·반복 횟수만 보이는 한 줄 요약을
          // <summary>로 두고, 클릭해야 상세 내용이 펼쳐지도록 접어둔다. 가장
          // 중요도가 높은 첫 번째 항목만 기본으로 펼쳐서 보여준다.
          const cards = notable.map(({ key, group, groupSource, groupFallback, levelLabel, toneKey, chipLabel }, index) => {
            const timing = buildTimingFor(key, group);
            // 전역 "수준" 입력값(eventLevelInput)은 첫 이벤트 기준으로 한 번만
            // 채워지는 값이라, 여러 종류 이벤트가 섞인 카드 목록에 그대로 쓰면
            // 모든 카드가 같은(첫 이벤트의) 수준으로 잘못 표시된다. 각 그룹
            // 자신의 수준(levelLabel)을 대신 넘긴다.
            const cardHtml = groupFallback.length > 1 && !groupSource
              ? groupFallback.map((entry) => renderEventViewerResult({ entry, fields: group.fields, repeatCount: group.count, selectedLevel: levelLabel, eventTime: eventTimeInput.value, timing })).join("")
              : renderEventViewerResult({ entry: groupFallback[0], fields: group.fields, repeatCount: group.count, selectedLevel: levelLabel, eventTime: eventTimeInput.value, timing });
            const countLabel = group.count > 1 ? `${group.count}회` : "1회";
            const summaryChips = `<span class="event-card-summary-chips"><span class="event-chip event-chip--code">이벤트 ${escapeEventText(group.fields.id || "?")}</span><span class="event-chip event-chip--source">${escapeEventText(groupSource || "원본 미상")}</span><span class="event-chip event-chip--${toneKey}">${escapeEventText(chipLabel)}</span><span class="event-chip event-chip--count">${countLabel}</span></span>`;
            return `<details class="event-card-collapse"${index === 0 ? " open" : ""}><summary>${summaryChips}</summary>${cardHtml}</details>`;
          }).join("");
          const noisyNote = noisy.length ? `<details class="event-noisy-collapse"><summary>정보성 이벤트 ${noisy.length}종 (총 ${noisy.reduce((sum, item) => sum + item.group.count, 0)}회) — 대부분 정상 동작 기록이라 접어뒀습니다</summary><ul>${noisy.map((item) => `<li>${escapeEventText(item.groupSource)} · ID ${escapeEventText(item.group.fields.id || "")} · ${item.group.count}회${item.quietSummary ? ` — ${escapeEventText(item.quietSummary)}` : ""}</li>`).join("")}</ul></details>` : "";
          eventResult.innerHTML = summary + cards + noisyNote + renderEventBatchButton();
          return;
        }
        if (groups.size === 1) {
          const [key, group] = [...groups.entries()][0];
          const groupSource = String(group.fields.source || "").trim();
          const groupMatches = findEventViewerEntries({ id: group.fields.id, source: groupSource });
          const groupFallback = groupMatches.length ? groupMatches : (groupSource ? [] : findEventViewerEntries({ id: group.fields.id, source: "" }));
          const repeatCount = Math.max(1, group.count, Number(eventRepeatInput.value || 1));
          const timing = buildTimingFor(key, group);
          lastEventBasketBundle = {
            kind: "event-viewer-batch",
            totalRecords: group.count,
            eventTypes: 1,
            events: [{
              ...buildEventEvidence({ fields: group.fields, repeatCount, timing }),
              occurrences: group.times.map((value) => new Date(value).toISOString()),
            }],
          };
          const memoryPatternHtml = renderMemoryPatternHtml(detectMemoryPattern(blockFieldsList)) + (() => { const combo = evaluateEventCombos(blockFieldsList); return renderEventCombos(combo) + renderStorageCrossNote(combo); })();
          eventResult.innerHTML = memoryPatternHtml + (groupFallback.length > 1 && !groupSource
            ? `<div class="event-match-note"><strong>같은 ID의 원본이 여러 개일 수 있습니다.</strong><p>반복 횟수 ${repeatCount}회를 각 후보에 적용했습니다. 정확한 원본을 입력하면 결과를 좁힐 수 있습니다.</p></div>${groupFallback.map((entry) => renderEventViewerResult({ entry, fields: group.fields, repeatCount, selectedLevel: eventLevelInput.value, eventTime: eventTimeInput.value, timing })).join("")}${renderEventBatchButton()}`
            : `${renderEventViewerResult({ entry: groupFallback[0], fields: group.fields, repeatCount, selectedLevel: eventLevelInput.value, eventTime: eventTimeInput.value, timing })}${renderEventBatchButton()}`);
          return;
        }
      }

      const repeatCount = Math.max(1, Number(eventRepeatInput.value || 1), Number(fields.recordCount || 1));
      const matches = findEventViewerEntries({ id, source });
      const fallbackMatches = matches.length ? matches : (source ? [] : findEventViewerEntries({ id, source: "" }));
      if (!id) {
        eventResult.innerHTML = `<div class="event-empty"><strong>이벤트 ID를 확인할 수 없습니다.</strong><p>ID를 입력하거나 이벤트 속성의 일반 탭·XML 전체를 붙여넣어 주세요.</p></div>`;
        return;
      }
      lastEventBasketBundle = {
        kind: "event-viewer-batch",
        totalRecords: repeatCount,
        eventTypes: fallbackMatches.length || 1,
        events: fallbackMatches.length
          ? fallbackMatches.map((entry) => buildEventEvidence({ fields, entry, repeatCount, selectedLevel: eventLevelInput.value, eventTime: eventTimeInput.value }))
          : [buildEventEvidence({ fields, repeatCount, selectedLevel: eventLevelInput.value, eventTime: eventTimeInput.value })],
      };
      eventResult.innerHTML = (() => { const combo = evaluateEventCombos([fields]); return renderEventCombos(combo) + renderStorageCrossNote(combo); })() + (fallbackMatches.length > 1 && !source
        ? `<div class="event-match-note"><strong>같은 ID의 원본이 여러 개일 수 있습니다.</strong><p>현재 데이터에서 ${fallbackMatches.length}개 후보를 찾았습니다. 정확한 원본을 입력하면 결과를 좁힐 수 있습니다.</p></div>${fallbackMatches.map((entry) => renderEventViewerResult({ entry, fields, repeatCount, selectedLevel: eventLevelInput.value, eventTime: eventTimeInput.value })).join("")}${renderEventBatchButton()}`
        : `${renderEventViewerResult({ entry: fallbackMatches[0], fields, repeatCount, selectedLevel: eventLevelInput.value, eventTime: eventTimeInput.value })}${renderEventBatchButton()}`);
    };
    const clearEventViewer = () => {
      lastEventBasketBundle = null;
      eventBlocksOverride = null;
      autoFilledEvent.id = "";
      autoFilledEvent.source = "";
      eventForm.reset();
      eventRepeatInput.value = "1";
      eventResult.innerHTML = `<p>이벤트 ID만 입력해도 검색할 수 있습니다. 원본과 설명을 함께 넣으면 같은 ID의 다른 의미를 구분하기 쉽습니다.</p>`;
    };
    const renderSuggestions = (rawValue) => {
      const matches = getErrorCodeMatches(rawValue);
      if (!matches.length) {
        suggestionsBox.hidden = true;
        suggestionsBox.classList.remove("is-scrollable");
        suggestionsBox.innerHTML = "";
        return;
      }
      suggestionsBox.innerHTML = `<p class="suggestion-count" role="status">관련 코드 ${matches.length}건</p>` + matches.map((item) => `
        <button type="button" class="suggestion-item" data-code-value="${item.code}">
          <span class="code-icon code-icon--${getErrorCodeKind(item).className}">${getErrorCodeIcon(item)}</span>
          <strong>${getErrorCodeLabel(item)}</strong>
          <span class="suggestion-meta">
            <span class="code-chip code-chip--${getErrorCodeKind(item).className}">${getErrorCodeKind(item).label}</span>
            <span>${item.title}</span>
          </span>
        </button>
      `).join("");
      // 목록은 전체 결과를 유지하고, 6개를 넘으면 CSS 스크롤 영역으로 전환합니다.
      // 이렇게 하면 관련 코드가 많은 장치 관리자·블루스크린 항목도 빠지지 않습니다.
      suggestionsBox.classList.toggle("is-scrollable", matches.length > 6);
      suggestionsBox.hidden = false;
    };
    const refreshKindFilters = () => {
      diagnosticRoot.querySelector("[data-kind-filters]").innerHTML = kindFilters.map((kind) => `
        <button type="button" class="kind-filter${kind.key === selectedErrorKind ? " active" : ""}" data-kind-key="${kind.key}">
          <span class="code-chip code-chip--${kind.className}">${kind.label}</span>
        </button>
      `).join("");
    };

    diagnosticRoot.querySelector("[data-code-search]").addEventListener("click", () => {
      renderCodeResult(codeInput.value);
    });
    diagnosticRoot.querySelector("[data-code-clear]").addEventListener("click", () => {
      openConfirmDialog({
        title: "오류 코드 검색 지우기",
        message: "입력한 코드와 검색 결과가 사라집니다. 지울까요?",
        okLabel: "지우기",
        onConfirm: clearSearch,
      });
    });
    diagnosticRoot.querySelector("[data-log-analyze]").addEventListener("click", () => {
      renderHardwareLog(logInput.value);
      if (lastLogReport && !lastLogReport.empty) showAnalysisDone(logResult);
    });
    diagnosticRoot.querySelector("[data-log-clear]").addEventListener("click", () => {
      openConfirmDialog({
        title: "로그 지우기",
        message: "붙여넣은 로그와 분석 결과가 모두 사라집니다. 지울까요?",
        okLabel: "지우기",
        onConfirm: clearHardwareLog,
      });
    });
    eventForm.addEventListener("submit", (event) => {
      event.preventDefault();
      analyzeEventViewer();
      if (!eventResult.querySelector(".event-empty")) showAnalysisDone(eventResult);
    });
    diagnosticRoot.querySelector("[data-event-clear]").addEventListener("click", () => {
      openConfirmDialog({
        title: "이벤트 정보 지우기",
        message: "입력한 이벤트 ID·원본·설명이 모두 사라집니다. 지울까요?",
        okLabel: "지우기",
        onConfirm: clearEventViewer,
      });
    });
    // 여러 파일(EVTX·TXT·XML)을 한 번에 받아 하나의 이벤트 목록으로 합쳐 분석한다.
    // - EVTX 레코드는 텍스트 상자에 넣지 않고 메모리에 두었다가 그대로 분석에 쓴다(수만 건을
    //   textarea에 넣으면 브라우저가 느려지고, 예전처럼 최근 4,000건으로 자르면 반복 횟수가
    //   실제와 달라진다).
    // - 같은 이벤트가 겹치는 두 파일에 모두 들어 있으면(같은 XML) 한 번만 센다.
    const EVTX_MAX_BYTES = 64 * 1024 * 1024;
    const EVENT_TEXT_MAX_BYTES = 5 * 1024 * 1024;
    const EVENT_MAX_RECORDS = 30000;
    const escapeHtmlText = (value) => String(value).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
    const handleEventFiles = async (fileList) => {
      const files = Array.from(fileList || []).filter(Boolean);
      if (!files.length) return;
      // 이전 분석이 채워 둔 ID·원본·수준·시각을 그대로 두면 새 파일이 예전 이벤트로 분석된다.
      eventIdInput.value = "";
      eventSourceInput.value = "";
      eventLevelInput.value = "";
      eventTimeInput.value = "";
      eventRepeatInput.value = "1";
      eventBlocksOverride = null;
      autoFilledEvent.id = "";
      autoFilledEvent.source = "";
      const notes = [];
      const skipped = [];
      const entries = [];
      let recordsSkipped = 0;
      const seen = new Set();
      eventResult.innerHTML = `<p class="muted">파일 ${files.length}개를 읽는 중입니다… EVTX가 크면 몇 초 걸릴 수 있습니다.</p>`;
      await new Promise((resolve) => setTimeout(resolve, 30));
      for (const file of files) {
        const isEvtx = /\.evtx$/i.test(file.name || "");
        const limit = isEvtx ? EVTX_MAX_BYTES : EVENT_TEXT_MAX_BYTES;
        if (file.size > limit) {
          skipped.push(`${file.name}: ${isEvtx ? "64MB" : "5MB"}를 넘어 건너뜀`);
          continue;
        }
        try {
          if (isEvtx) {
            const parsed = parseEvtxArrayBuffer(await file.arrayBuffer());
            if (!parsed.records.length) {
              skipped.push(`${file.name}: 이벤트를 찾지 못함(올바른 .evtx인지 확인)`);
              continue;
            }
            let added = 0;
            parsed.records.forEach((record) => {
              if (files.length > 1) {
                if (seen.has(record.xml)) return;
                seen.add(record.xml);
              }
              entries.push({ xml: record.xml, time: record.timeCreated instanceof Date ? record.timeCreated.getTime() : 0 });
              added += 1;
            });
            notes.push(`${file.name} ${added.toLocaleString()}건${parsed.errors.length ? `(인식하지 못한 ${parsed.errors.length.toLocaleString()}건 제외)` : ""}`);
          } else {
            // 이벤트 뷰어의 텍스트 저장본은 한국어 Windows에서 CP949·UTF-16인 경우가 많아
            // file.text()(UTF-8 고정) 대신 인코딩을 판별하는 공용 디코더를 쓴다.
            const text = await decodeHardwareFile(file);
            const blocks = splitEventBlocks(text);
            blocks.forEach((block) => entries.push({ xml: block, time: 0 }));
            notes.push(`${file.name} ${blocks.length.toLocaleString()}건`);
          }
        } catch (err) {
          skipped.push(`${file.name}: ${isEvtx ? "EVTX를 분석하지 못함(손상되었거나 지원하지 않는 형식)" : "텍스트로 읽지 못함"}`);
        }
        await new Promise((resolve) => setTimeout(resolve, 0));
      }
      eventFileInput.value = "";
      if (!entries.length) {
        eventResult.innerHTML = `<div class="event-empty"><strong>이벤트를 읽지 못했습니다.</strong><p>${skipped.map(escapeHtmlText).join("<br>") || "올바른 EVTX·TXT·XML 파일인지 확인해 주세요."}</p></div>`;
        return;
      }
      let kept = entries;
      if (entries.length > EVENT_MAX_RECORDS) {
        // 시간 정보가 있는 레코드는 최근 것을 남긴다. 잘랐다는 사실은 결과 위에 분명히 알린다.
        kept = entries.slice().sort((x, y) => x.time - y.time).slice(-EVENT_MAX_RECORDS);
        recordsSkipped = entries.length - kept.length;
      }
      const times = kept.map((entry) => entry.time).filter((t) => t > 0);
      const rangeNote = times.length
        ? `<p class="muted">읽은 이벤트 ${kept.length.toLocaleString()}건 · 기간 ${new Date(Math.min(...times)).toLocaleString("ko-KR")} ~ ${new Date(Math.max(...times)).toLocaleString("ko-KR")}</p>`
        : "";
      const fileNote = `<p class="muted">파일 ${files.length - skipped.length}개: ${notes.map(escapeHtmlText).join(" · ")}</p>`;
      const skippedNote = skipped.length ? `<div class="event-match-note"><strong>읽지 못한 파일이 있습니다.</strong><p>${skipped.map(escapeHtmlText).join("<br>")}</p></div>` : "";
      const truncatedNote = recordsSkipped
        ? `<div class="event-match-note"><strong>이벤트가 ${entries.length.toLocaleString()}건이라 최근 ${EVENT_MAX_RECORDS.toLocaleString()}건만 분석했습니다.</strong><p>반복 횟수는 분석한 범위 안의 값입니다. 전체를 보려면 이벤트 뷰어에서 문제 시간대만 필터링해 다시 저장해 주세요.</p></div>`
        : "";
      if (kept.length > 1) {
        eventBlocksOverride = kept.map((entry) => entry.xml);
        eventTextInput.value = `<!-- ${kept.length.toLocaleString()}건을 불러왔습니다. 아래는 앞부분 일부이며, 분석은 불러온 전체 이벤트로 합니다. 이 상자를 직접 고치면 상자에 있는 내용만 다시 분석합니다. -->\n${eventBlocksOverride.slice(0, 5).join("\n")}`;
      } else {
        eventTextInput.value = kept[0].xml;
      }
      analyzeEventViewer();
      eventResult.insertAdjacentHTML("afterbegin", truncatedNote + skippedNote + rangeNote + fileNote);
      showAnalysisDone(eventResult);
    };
    eventTextInput.addEventListener("input", () => { eventBlocksOverride = null; });
    eventFileInput.addEventListener("change", () => {
      handleEventFiles(eventFileInput.files);
    });
    // 다른 로그 분석 탭(하드웨어 로그 등)과 같은 방식의 드래그 앤 드롭 첨부.
    const eventDrop = diagnosticRoot.querySelector("[data-event-drop]");
    eventDrop.addEventListener("dragover", (event) => {
      event.preventDefault();
      eventDrop.classList.add("dragover");
    });
    eventDrop.addEventListener("dragleave", () => {
      eventDrop.classList.remove("dragover");
    });
    eventDrop.addEventListener("drop", (event) => {
      event.preventDefault();
      eventDrop.classList.remove("dragover");
      const dropped = event.dataTransfer && event.dataTransfer.files;
      if (dropped && dropped.length) handleEventFiles(dropped);
    });

    const aiForm = diagnosticRoot.querySelector("[data-ai-form]");
    const aiQuestionInput = diagnosticRoot.querySelector("[data-ai-question]");
    const aiSaveConsent = diagnosticRoot.querySelector("[data-ai-save-consent]");
    const aiResult = diagnosticRoot.querySelector("[data-ai-result]");
    const AI_SERVICE_BASE_URL = "https://ai.itsvc.co.kr";
    // 실제 로그 분석 1건만 담아도(그리 크지 않은 프롬프트) 상세한 답변은 생성
    // 자체에 60초 넘게 걸리는 사례가 확인됐다(2026-08-04, 14,064자 프롬프트가
    // 65초 소요) — 60초는 너무 빠듯해 정상적으로 생성된 답변도 실패로 표시됐다.
    // 항목을 여러 개 담을수록(로그·이벤트 전체담기 등) 더 오래 걸릴 수 있어
    // 120초로 여유를 더 두었다.
    const AI_ASK_TIMEOUT_MS = 120000;
    // AI 진행 상태바. AI 서버는 중간 진행률을 알려 주지 않으므로 경과 시간으로 채우는 '예상 진행'이며,
    // 답이 오기 전에는 95%를 넘지 않는다. 실제 진행률처럼 보이지 않게 화면에 그렇다고 적는다.
    const aiProgressHtml = (label) => `<div class="ai-progress" data-ai-progress><p class="ai-progress-label"><span data-ai-progress-text>${escapeEventText(label)}</span> <span class="muted" data-ai-progress-time>0초 경과</span></p>`
      + `<progress max="100" value="0" aria-label="AI 분석 예상 진행"></progress>`
      + `<small class="muted">경과 시간으로 채우는 예상 진행입니다. 보통 20~60초, 길면 2분까지 걸립니다.</small></div>`;
    const startAiProgress = (root, expectedSec = 35) => {
      let started = Date.now();
      let slowNoted = false;
      const tick = () => {
        const box = root?.querySelector("[data-ai-progress]");
        if (!box) { clearInterval(timer); return; }
        const sec = (Date.now() - started) / 1000;
        const bar = box.querySelector("progress");
        if (bar) bar.value = Math.min(95, 95 * (1 - Math.exp(-sec / expectedSec)));
        const time = box.querySelector("[data-ai-progress-time]");
        if (time) time.textContent = `${Math.round(sec)}초 경과`;
        if (!slowNoted && sec > 75) {
          slowNoted = true;
          const text = box.querySelector("[data-ai-progress-text]");
          if (text) text.textContent += " (평소보다 오래 걸리고 있습니다. 다른 분석이 먼저 처리되는 중일 수 있습니다)";
        }
      };
      const timer = setInterval(tick, 500);
      tick();
      return {
        stop: () => clearInterval(timer),
        restart: (label) => {
          started = Date.now();
          slowNoted = false;
          const text = root?.querySelector("[data-ai-progress-text]");
          if (text && label) text.textContent = label;
          tick();
        },
      };
    };
    if (!document.getElementById("ai-progress-style")) {
      const style = document.createElement("style");
      style.id = "ai-progress-style";
      style.textContent = `
        .ai-progress, .tl-progress { margin: 10px 0; }
        .ai-progress p, .tl-progress p { margin: 0 0 6px; }
        .ai-progress progress, .tl-progress progress { width: 100%; height: 12px; accent-color: var(--accent-link); }
        .ai-progress small { display: block; margin-top: 4px; }
      `;
      document.head.appendChild(style);
    }
    // ───── 개선 활용 동의 수집 + 엄지 피드백 ─────
    // 체크박스를 직접 켠 경우에만 익명화 요약을 보낸다. 원본 로그·이벤트 메시지·이름·실제 날짜는 보내지 않는다.
    const COMBO_RULES_VERSION = "combo-20261102";
    const improveState = { sampleId: {}, lastKey: {} };
    const improveConsented = (key) => Boolean(diagnosticRoot.querySelector(`[data-improve-consent="${key}"]:checked`));
    const setImproveStatus = (key, text) => {
      const node = diagnosticRoot.querySelector(`[data-improve-status="${key}"]`);
      if (node) node.textContent = text;
    };
    const postImprovement = async (path, body) => {
      try {
        const res = await fetch(`${AI_SERVICE_BASE_URL}/api/improvement/${path}`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
        });
        return res.ok ? await res.json() : null;
      } catch (error) {
        return null;
      }
    };
    const eventLevelNumber = (raw) => {
      const text = String(raw || "").trim().toLowerCase();
      if (/^[1-5]$/.test(text)) return Number(text);
      if (/critical|치명|위험|심각/.test(text)) return 1;
      if (/error|오류/.test(text)) return 2;
      if (/warning|경고/.test(text)) return 3;
      if (/information|정보/.test(text)) return 4;
      return 0;
    };
    const EVENT_SAMPLE_KEY_IDS = new Set([12, 41, 1001, 1074, 6005, 6008, 7045, 19]);
    const EVENT_SAMPLE_MAX = 3000;
    const buildEventSamplePayload = (blockFieldsList) => {
      const recs = blockFieldsList
        .map((fields) => ({ fields, t: (parseSessionTime(fields.time) || { getTime: () => NaN }).getTime() }))
        .filter((r) => !Number.isNaN(r.t) && /^\d{1,5}$/.test(String(r.fields.id || "").trim()))
        .sort((a, b) => a.t - b.t);
      if (!recs.length) return null;
      const t0 = recs[0].t;
      const rows = recs.map(({ fields, t }) => {
        const id = Number(String(fields.id).trim());
        const row = { i: id, s: String(fields.source || "").trim().slice(0, 64), l: eventLevelNumber(fields.level), t: Math.round((t - t0) / 1000) };
        if (id === 41) {
          const raw = String(fields.bugcheckCode || "").trim();
          const bug = raw === "" ? NaN : (/^0x/i.test(raw) ? parseInt(raw, 16) : Number(raw));
          if (Number.isInteger(bug) && bug >= 0) row.b = bug;
          const pbt = String(fields.powerButtonTimestamp || "").trim();
          if (pbt !== "") row.p = /[1-9]/.test(pbt) ? 1 : 0;
        }
        // WHEA 등의 오류 유형·원본처럼 짧은 값만 허용한다. 서버도 같은 기준으로 한 번 더 거른다.
        if (fields.errorType && /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$/.test(String(fields.errorType))) row.et = String(fields.errorType);
        if (fields.errorSource && /^[A-Za-z0-9][A-Za-z0-9 ._-]{0,39}$/.test(String(fields.errorSource))) row.es = String(fields.errorSource);
        return row;
      });
      const important = rows.filter((row) => (row.l >= 1 && row.l <= 3) || EVENT_SAMPLE_KEY_IDS.has(row.i));
      const rest = rows.filter((row) => !((row.l >= 1 && row.l <= 3) || EVENT_SAMPLE_KEY_IDS.has(row.i)));
      const picked = important.slice(0, EVENT_SAMPLE_MAX).concat(rest.slice(0, Math.max(0, EVENT_SAMPLE_MAX - important.length)));
      picked.sort((a, b) => a.t - b.t);
      const combo = evaluateEventCombos(blockFieldsList);
      return {
        events: picked,
        boots: recs.filter((r) => String(r.fields.id).trim() === "12" && /kernel-general/i.test(String(r.fields.source || ""))).length,
        rules: combo ? combo.rules.map((rule) => ({ k: rule.key, n: rule.count })) : [],
        rulesVersion: COMBO_RULES_VERSION,
      };
    };
    let lastEventRuleKeys = [];
    const maybeSubmitEventSample = (blockFieldsList) => {
      if (!improveConsented("event")) return;
      const payload = buildEventSamplePayload(blockFieldsList);
      if (!payload) return;
      const key = `${payload.events.length}:${payload.events[payload.events.length - 1].t}:${payload.events.reduce((sum, row) => sum + row.i, 0)}`;
      if (improveState.lastKey.event === key) return;
      improveState.lastKey.event = key;
      setImproveStatus("event", "요약을 저장하는 중…");
      postImprovement("sample", { kind: "event", data: payload }).then((res) => {
        if (res && res.id) improveState.sampleId.event = res.id;
        setImproveStatus("event", res && res.id ? "개인정보를 제외한 요약이 저장되었습니다." : "요약을 저장하지 못했습니다(분석 결과에는 영향이 없습니다).");
      });
    };
    const maybeSubmitLogSample = (report) => {
      if (!improveConsented("log") || !report || report.empty) return;
      const maxTemp = report.maxTemp === null || report.maxTemp === undefined ? NaN : Number(report.maxTemp);
      const payload = {
        // 서버는 hwinfo·crystaldiskinfo·dxdiag·msinfo32·generic만 받는다. 배터리 요약은 generic으로 보낸다.
        source: report.source && report.source.key && report.source.key !== "battery" ? report.source.key : "generic",
        maxTemp: Number.isFinite(maxTemp) ? maxTemp : null,
        alerts: (report.alerts || []).slice(0, 12).map((item) => ({ severity: item.severity, title: String(item.title || "").slice(0, 80) })),
      };
      setImproveStatus("log", "요약을 저장하는 중…");
      postImprovement("sample", { kind: "hwinfo", data: payload }).then((res) => {
        if (res && res.id) improveState.sampleId.hwinfo = res.id;
        setImproveStatus("log", res && res.id ? "개인정보를 제외한 요약이 저장되었습니다." : "요약을 저장하지 못했습니다(분석 결과에는 영향이 없습니다).");
      });
    };
    const renderFeedbackHtml = (kind, rules = []) => `<div class="improve-feedback" data-feedback-kind="${kind}" data-feedback-rules="${rules.join(",")}" style="margin-top:.9rem;padding:.6rem .8rem;border:1px solid var(--line, #d7dce2);border-radius:10px;display:flex;flex-wrap:wrap;align-items:center;gap:.5rem"><span style="font-size:.88rem">이 분석이 도움이 됐나요?</span><button type="button" class="btn secondary code-button" data-feedback-vote="up">👍 도움됨</button><button type="button" class="btn secondary code-button" data-feedback-vote="down">👎 아쉬움</button><span class="muted" style="font-size:.78rem;flex-basis:100%">누른 의견 한 건만 익명으로 저장되며(분석 내용은 저장되지 않음) 90일 뒤 삭제됩니다.</span></div>`;
    diagnosticRoot.addEventListener("click", async (event) => {
      const copyButton = event.target.closest("[data-battery-ps-copy]");
      if (!copyButton) return;
      const status = copyButton.parentElement.querySelector("[data-battery-ps-status]");
      try { await navigator.clipboard.writeText(BATTERY_PS_SCRIPT); if (status) status.textContent = "복사했습니다. PowerShell에 붙여넣으세요."; }
      catch (error) { if (status) status.textContent = "자동 복사에 실패했습니다. 위 명령을 직접 선택해 복사하세요."; }
    });
    diagnosticRoot.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-feedback-vote]");
      if (!button) return;
      const box = button.closest(".improve-feedback");
      if (!box || box.dataset.sent) return;
      box.dataset.sent = "1";
      box.querySelectorAll("button").forEach((node) => { node.disabled = true; });
      const kind = box.dataset.feedbackKind;
      const rules = (box.dataset.feedbackRules || "").split(",").filter(Boolean);
      const res = await postImprovement("feedback", { kind, helpful: button.dataset.feedbackVote === "up", rules, sample_id: improveState.sampleId[kind] || null });
      box.innerHTML = `<span style="font-size:.88rem">${res ? "의견 감사합니다." : "의견을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요."}</span>`;
    });
    // 서버가 title 자리에 설명 문장을 보내는 경우가 있어, 사이트 검색 색인의 페이지 제목을 우선 쓴다.
    const aiSourceTitle = (s) => {
      const hit = (window.SEARCH_INDEX || []).find((entry) => entry.u === s.detailPage);
      if (hit && hit.t) return hit.t;
      const raw = String(s.title || s.id || "");
      return raw.length > 60 ? s.id : raw;
    };
    const cleanAiAnswer = (text) => String(text || "").replace(/^\s*제공된\s*\[?참고\s*자료\]?(?:와|과)\s*질문에\s*근거하여\s*답변합니다\.?\s*/, "");
    const renderAiSources = (sources) => {
      if (!sources || !sources.length) return "";
      const links = sources
        .filter((s) => s.detailPage)
        .map((s) => `<a href="${s.detailPage}">${escapeEventText(aiSourceTitle(s))}</a>`)
        .join("");
      return links ? `<p><strong>관련 문서</strong></p><div class="link-list">${links}</div>` : "";
    };
    const askAi = async () => {
      const question = aiQuestionInput.value.trim();
      if (!question) {
        aiResult.innerHTML = `<p>먼저 증상이나 오류 상황을 입력해 주세요.</p>`;
        return;
      }
      aiResult.innerHTML = `<p>답변을 생성하는 중입니다… (최대 1분 정도 걸릴 수 있습니다)</p>`;
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), AI_ASK_TIMEOUT_MS);
        const res = await fetch(`${AI_SERVICE_BASE_URL}/api/ask`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question,
            save_for_improvement: Boolean(aiSaveConsent && aiSaveConsent.checked),
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (!res.ok) throw new Error(`status ${res.status}`);
        const data = await res.json();
        if (data.answer) data.answer = cleanAiAnswer(data.answer);
        const answerHtml = data.answer
          ? renderMarkdownLite(data.answer)
          : `${renderAiMissingNotice("AI가 답변을 만들지 못했습니다.")}<p class="muted">아래 관련 문서를 확인해 주세요.</p>`;
        // 답변이 실제로 생성됐을 때만 종합진단 카트에 담을 수 있게 한다 —
        // 답변 없이 원인 후보만 나온 경우는 담을 근거가 없다.
        const basketButton = data.answer
          ? buildAddToBasketButton({
              type: "ai",
              key: `${Date.now()}`,
              title: question.length > 40 ? `${question.slice(0, 40)}…` : question,
              summary: data.answer.length > 400 ? `${data.answer.slice(0, 400)}…` : data.answer,
              evidence: { kind: "ai-qa", question, answer: data.answer },
              tone: "info",
            })
          : "";
        aiResult.innerHTML = `${answerHtml}${renderAiSources(data.sources)}${basketButton}`;
      } catch {
        aiResult.innerHTML = `
          ${renderAiMissingNotice("AI 서비스에 연결할 수 없었습니다.")}
          <p class="muted">대신 증상·오류 코드·이벤트 뷰어 탭에서 직접 검색해 보세요.</p>
          <p><a href="diagnostic.html#diagnostic-symptom">증상으로 찾기 탭 열기</a></p>
        `;
      }
    };
    aiForm.addEventListener("submit", (event) => {
      event.preventDefault();
      askAi();
    });
    const clearAiQuestion = () => {
      aiQuestionInput.value = "";
      if (aiSaveConsent) aiSaveConsent.checked = false;
      aiResult.innerHTML = `<p>증상이나 오류 상황을 문장으로 입력하면 관련 원인과 점검 순서를 찾아드립니다.</p>`;
    };
    diagnosticRoot.querySelector("[data-ai-clear]").addEventListener("click", () => {
      openConfirmDialog({
        title: "질문 지우기",
        message: "입력한 질문과 답변이 사라집니다. 지울까요?",
        okLabel: "지우기",
        onConfirm: clearAiQuestion,
      });
    });

    const confirmOverlay = diagnosticRoot.querySelector("[data-confirm-overlay]");
    const confirmTitleEl = diagnosticRoot.querySelector("[data-confirm-title]");
    const confirmItemEl = diagnosticRoot.querySelector("[data-confirm-item]");
    const confirmMessageEl = diagnosticRoot.querySelector("[data-confirm-message]");
    const confirmOkBtn = diagnosticRoot.querySelector("[data-confirm-ok]");
    let pendingConfirmAction = null;
    let confirmReturnFocus = null;
    const openConfirmDialog = ({ title = "확인", item = "", message = "", okLabel = "확인", onConfirm }) => {
      confirmTitleEl.textContent = title;
      confirmItemEl.textContent = item;
      confirmItemEl.hidden = !item;
      confirmMessageEl.textContent = message;
      confirmOkBtn.textContent = okLabel;
      pendingConfirmAction = onConfirm;
      confirmReturnFocus = document.activeElement;
      confirmOverlay.hidden = false;
      confirmOkBtn.focus();
    };
    const closeConfirmDialog = () => {
      pendingConfirmAction = null;
      confirmOverlay.hidden = true;
      if (confirmReturnFocus && typeof confirmReturnFocus.focus === "function") confirmReturnFocus.focus();
      confirmReturnFocus = null;
    };

    let basketItems = readBasket();
    const basketRoot = diagnosticRoot.querySelector("[data-diagnosis-basket]");
    const basketTabBadge = diagnosticRoot.querySelector("[data-basket-tab-count]");
    const diagnosisSessionsKey = "pc_diagnosis_sessions";
    let checklistState = {};
    let swapState = {};   // 부품 교체·정상 여부 확인 답: { psu: { result: "repeated", date: "2026-12-08T21:00" }, ... }
    let basketAnalysisText = "";
    let finalAnalysisText = "";   // 체크를 마치고 받은 최종 종합 결과(AI 부분)
    let lastVerdictHeadline = ""; // 분석 서버 판정의 한 줄 결론(요약 복사용, 저장된 세션을 불러오면 비어 있음)
    // 맥미니의 AI는 한 번에 한 질문만 처리한다. 종합 분석이 끝나기 전에 최종 결과를 요청하면 줄을 서서 기다리다
    // 서버 제한 시간(110초)을 넘겨 빈 답이 왔다. 종합 분석·최종 분석이 도는 동안에는 최종 결과 버튼을 잠근다.
    let combinedPending = false;
    let finalPending = false;
    // 시간축 리포트(아래 IIFE)가 채우는 분석 서버 규칙 판정 연결: 올린 이벤트 로그·덤프로 /api/crash/verdict를 부른다.
    // 카트의 1단계(판정 표시)·2단계(전원 꺼짐 추가 질문)·3단계(A/S 안내)가 이것을 쓴다.
    let tlVerdictBridge = null;
    // 덤프 분석기에서 '이 결과로 종합진단 계속하기'로 넘긴 서버 판정 재료(덤프·이벤트 로그 분석 결과·문진 답).
    // 카트에 그때 담은 항목이 남아 있을 때만 쓴다. 파일을 다시 올리지 않고 1~3단계 판정·문진·BIOS 경고를 이어 간다.
    const VERDICT_CTX_KEY = "pc_diagnosis_verdict_ctx";
    let verdictCtxCache = { raw: null, value: null };
    const readVerdictCtx = () => {
      let raw = null;
      try { raw = sessionStorage.getItem(VERDICT_CTX_KEY); } catch { return null; }
      if (raw !== verdictCtxCache.raw) {
        let value = null;
        try { value = JSON.parse(raw || "null"); } catch { value = null; }
        verdictCtxCache = { raw, value };
      }
      const ctx = verdictCtxCache.value;
      return ctx && Array.isArray(ctx.keys) && basketItems.some((item) => ctx.keys.includes(item.key)) ? ctx : null;
    };
    const hasTimelineVerdict = () => !!(tlVerdictBridge && tlVerdictBridge.available() && basketItems.some((item) => String(item.key).startsWith("timeline:")));
    const verdictFlow = () => !!(tlVerdictBridge && (hasTimelineVerdict() || readVerdictCtx()));
    // 저절로 꺼지는 PC에서 BIOS를 업데이트하다 전원이 끊기면 메인보드가 부팅되지 않을 수 있다.
    // 꺼짐 근거(서버 판정의 BIOS 경고, 카트 항목의 Kernel-Power 41·6008·전원 차단 등)가 있으면 'BIOS 업데이트' 점검을 CMOS 초기화로 바꾸고 AI에도 권하지 말라고 한다.
    const POWER_OFF_RE = /Kernel-Power|이벤트\s*41|ID\s*41\b|\b6008\b|저절로 꺼|전원 차단|전원이 (?:갑자기 )?꺼|예기치 않(?:은|게) 종료|블루스크린 없이 꺼/;
    const powerOffEvident = () => !!(tlVerdictBridge?.verdict?.biosWarning || readVerdictCtx()?.biosWarning
      || basketItems.some((item) => POWER_OFF_RE.test([item.title, item.summary, ...(item.causes || [])].join(" "))));
    const BIOS_HOLD_NOTE = "저절로 꺼지는 PC라 BIOS 업데이트는 하지 말고, 설정 문제는 CMOS 초기화(기본값)로 확인하세요. 업데이트는 꺼짐 원인을 해결한 뒤나 A/S 센터에서 하세요.";
    const guardBiosText = (text) => {
      const s = String(text || "");
      if (!/BIOS/.test(s) || !/최신|업데이트|갱신|플래시/.test(s)) return s;
      const stripped = s.replace(/BIOS\s*[·,/]\s*/g, "").trim();
      return stripped && !/BIOS/.test(stripped) ? `${stripped} (${BIOS_HOLD_NOTE})` : `BIOS 업데이트 보류: ${BIOS_HOLD_NOTE}`;
    };
    let timeAnalysisScope = null;
    const readDiagnosisSessions = () => {
      try {
        const sessions = JSON.parse(localStorage.getItem(diagnosisSessionsKey) || "[]");
        return Array.isArray(sessions) ? sessions.filter((session) => session && Array.isArray(session.basket)) : [];
      } catch {
        return [];
      }
    };
    const writeDiagnosisSessions = (sessions) => {
      try {
        localStorage.setItem(diagnosisSessionsKey, JSON.stringify(sessions.slice(0, 10)));
      } catch {
        // 브라우저 저장 공간이 부족하거나 차단된 경우에도 현재 진단은 계속 사용할 수 있습니다.
      }
    };
    const getChecklistItems = () => {
      const seen = new Set();
      const guard = powerOffEvident();
      return basketItems.flatMap((item) => (item.checks || []).map((text, index) => ({
        id: `${item.key}:${index}`,
        source: item.title,
        text: guard ? guardBiosText(text) : text,
      }))).filter((item) => {
        const normalized = item.text.trim();
        if (!normalized || seen.has(normalized)) return false;
        seen.add(normalized);
        return true;
      });
    };
    const parseSessionTime = (value) => {
      if (!value) return null;
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) return date;
      // 한국어 이벤트 뷰어의 "2026-09-18 오후 5:17:44", "2026. 9. 18. 오전 12:03:04"처럼
      // JS Date가 못 읽는 형식. 오전/오후를 24시간제로 바꿔 직접 만든다.
      const match = String(value).match(/(\d{4})\D+(\d{1,2})\D+(\d{1,2})\D*?\s*(오전|오후)?\s*(\d{1,2}):(\d{2})(?::(\d{2}))?/);
      if (!match) return null;
      let hour = Number(match[5]);
      if (match[4] === "오후" && hour < 12) hour += 12;
      if (match[4] === "오전" && hour === 12) hour = 0;
      const parsed = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), hour, Number(match[6]), Number(match[7] || 0));
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    };
    const getTimedBasketItems = () => basketItems.map((item) => {
      const start = parseSessionTime(item.timeStart || item.time);
      const end = parseSessionTime(item.timeEnd || item.timeStart || item.time);
      return start ? { item, start, end } : null;
    }).filter(Boolean);
    // group을 못 찾을 때 이유를 함께 돌려준다. 예전에는 이유와 상관없이
    // "이벤트 결과를 먼저 담아 주세요"라는 한 가지 메시지만 보여줘서, 이벤트를
    // 이미 담았는데도 안 담은 것처럼 안내되는 문제가 있었다(실사용 화면에서
    // 발견 — 이벤트는 담았지만 ±5분 안에 겹치는 다른 자료가 없던 경우).
    // "이벤트 뷰어 전체 분석" 같은 일괄 담기 항목은 timeStart/timeEnd가 파일에서
    // 읽은 가장 이른 기록과 가장 늦은 기록(며칠 범위일 수 있음)이라, 그 항목 하나를
    // 기준(anchor)으로 쓰면 ±5분 창이 그 범위의 시작 시각 근처에만 생겨 실제로는
    // 겹치는 HWiNFO 로그도 "겹치지 않음"으로 판정됐다(실사용 화면에서 발견 — 이벤트를
    // 담았는데도 HWiNFO와 매칭되지 않던 원인). 이벤트 종류별 실제 발생 시각
    // (occurrences)을 각각 기준점으로 펼쳐서 비교하면, 수많은 이벤트 중 실제로
    // HWiNFO 구간과 겹치는 발생 시각이 있는지 정확히 찾을 수 있다.
    const expandEventAnchors = (entry) => {
      const events = entry.item.evidence?.events;
      if (!events?.length) return [entry];
      const anchors = [];
      events.forEach((ev) => {
        (ev.occurrences || []).forEach((raw) => {
          const t = parseSessionTime(raw);
          if (t) anchors.push({ item: entry.item, start: t, end: t });
        });
      });
      return anchors.length ? anchors : [entry];
    };
    // "하드웨어 로그 전체 분석"·"시간축 종합 리포트" 같은 일괄 담기 항목도 이벤트
    // 배치와 같은 문제가 있다 — timeStart/timeEnd가 여러 세션(또는 여러 사건)을
    // 합친 가장 이른/늦은 시각이라, 이벤트가 하나도 없을 때(로그·덤프 항목끼리만
    // 비교하는 fallback 경로) 이 항목을 기준으로 쓰면 실제로는 중간 세션·사건과
    // 겹치는 다른 항목도 놓칠 수 있다. 세션별(evidence.sessions) 또는 사건별
    // (evidence.incidents, "시간축 종합 리포트"의 형태)로 펼쳐서 비교한다.
    const expandLogAnchors = (entry) => {
      const sessions = entry.item.evidence?.sessions;
      const incidents = entry.item.evidence?.incidents;
      const anchors = [];
      (sessions || []).forEach((s) => {
        const start = parseSessionTime(s.startTime);
        if (!start) return;
        anchors.push({ item: entry.item, start, end: parseSessionTime(s.endTime) || start });
      });
      (incidents || []).forEach((i) => {
        const start = parseSessionTime(i.from);
        if (!start) return;
        anchors.push({ item: entry.item, start, end: parseSessionTime(i.to) || start });
      });
      return anchors.length ? anchors : [entry];
    };
    const getSuggestedTimeGroup = () => {
      const timed = getTimedBasketItems();
      if (timed.length < 2) return { group: null, reason: "insufficient" };
      const eventTimed = timed.filter(({ item }) => item.type === "event").flatMap(expandEventAnchors);
      // anchor.end가 없으면(단일 발생 시각) anchor.start로 대체한다 — 이벤트 발생
      // 시각처럼 폭이 없는 지점 기준은 그대로 ±5분이 되고, 로그 세션처럼 폭이 있는
      // 구간 기준은 그 구간 전체에 ±5분 여유를 더해 비교한다.
      const inEventWindow = (anchor, candidate) => {
        const windowStart = anchor.start.getTime() - 5 * 60 * 1000;
        const windowEnd = (anchor.end || anchor.start).getTime() + 5 * 60 * 1000;
        return candidate.start.getTime() <= windowEnd && candidate.end.getTime() >= windowStart;
      };
      // 이벤트 뷰어의 발생 시각을 기준으로 삼고, HWiNFO는 해당 구간의 보조 자료로만 포함합니다.
      if (eventTimed.length) {
        let eventBasedBest = null;
        eventTimed.forEach((anchor) => {
          const group = timed.filter((candidate) => inEventWindow(anchor, candidate));
          if (!eventBasedBest || group.length > eventBasedBest.length) eventBasedBest = group;
        });
        return eventBasedBest && eventBasedBest.length >= 2
          ? { group: eventBasedBest, reason: null }
          : { group: null, reason: "no-match" };
      }
      // 이벤트 항목이 없을 때(로그·덤프 등 발생 시각 있는 자료끼리만 비교)도 같은
      // 구간 기준(inEventWindow)을 쓰고, 로그 일괄 담기 항목은 세션별로 펼친다.
      const fallbackAnchors = timed.flatMap((entry) => entry.item.type === "log" ? expandLogAnchors(entry) : [entry]);
      let best = null;
      fallbackAnchors.forEach((anchor) => {
        const group = timed.filter((candidate) => inEventWindow(anchor, candidate));
        if (!best || group.length > best.length) best = group;
      });
      return best && best.length >= 2 ? { group: best, reason: null } : { group: null, reason: "no-event" };
    };
    const formatSessionTime = (value) => {
      const date = parseSessionTime(value);
      return date ? date.toLocaleString("ko-KR", { dateStyle: "short", timeStyle: "short" }) : "시간 미확인";
    };
    const getAnalysisItems = () => {
      if (!timeAnalysisScope?.length) return basketItems;
      const selected = new Set(timeAnalysisScope);
      return basketItems.filter((item) => selected.has(item.key));
    };
    const renderTimeAnalysis = () => {
      const { group, reason } = getSuggestedTimeGroup();
      if (!group) {
        const notes = {
          insufficient: "발생 시각이 있는 자료가 아직 부족합니다. 이벤트 뷰어나 로그 분석 결과를 담으면 자동으로 시간대를 비교합니다.",
          "no-event": "발생 시각이 있는 자료가 여러 개 있지만, ±5분 안에 겹치는 조합을 찾지 못했습니다.",
          "no-match": "이벤트 뷰어 기록은 담겨 있지만, 그 발생 시각 ±5분 안에 겹치는 다른 자료(HWiNFO 등)가 없습니다.",
        };
        // "자료가 부족합니다"라고만 안내하면, 사용자는 이미 업로드해서 화면에 결과가
        // 떠 있는 이벤트/로그 분석을 "바구니에 담기"까지 해야 한다는 걸 모르고
        // 다른 탭의 담기 버튼을 또 찾아야 했다. 업로드는 끝났지만 아직 바구니에
        // 안 담긴 자료가 있으면, 바로 이 안내 안에서 한 번에 담을 수 있게 한다.
        const hasEventInBasket = basketItems.some((item) => item.type === "event");
        const hasLogInBasket = basketItems.some((item) => item.type === "log");
        const quickAdds = [];
        if (lastEventBasketBundle?.events?.length && !hasEventInBasket) {
          quickAdds.push(`<button type="button" class="btn secondary code-button" data-basket-add-all-events>이벤트 뷰어 분석 결과 지금 담기</button>`);
        }
        if (lastLogBasketBundle?.sessions?.length && !hasLogInBasket) {
          quickAdds.push(`<button type="button" class="btn secondary code-button" data-basket-add-all-logs>로그 분석 결과 지금 담기</button>`);
        }
        const quickAddHtml = quickAdds.length
          ? `<div class="time-analysis-actions">${quickAdds.join("")}</div>`
          : "";
        return `<div class="time-analysis-note"><strong>같은 시간대로 묶을 자료가 없습니다.</strong><p>${notes[reason] || notes.insufficient} 시간 통합 없이도 종합진단은 계속 사용할 수 있습니다.</p>${quickAddHtml}</div>`;
      }
      const selected = timeAnalysisScope?.length ? new Set(timeAnalysisScope) : null;
      const groupKeys = group.map(({ item }) => item.key);
      return `
        <section class="time-analysis-suggestion" aria-labelledby="time-analysis-title">
          <div class="time-analysis-head"><div><p class="eyebrow">선택 기능</p><h4 id="time-analysis-title">같은 시간대 기록을 찾았습니다</h4></div><span>±5분 기준</span></div>
          <p>이벤트 뷰어 기록을 기준으로 ${group.length}개 자료가 ±5분 안에 있습니다. HWiNFO는 이 시점의 온도·전력·팬 상태를 확인하는 보조 지표로 사용합니다.</p>
          <ul>${group.map(({ item }) => `<li><strong>${escapeEventText(item.title)}</strong><span>${item.type === "event" ? "기준 이벤트" : "보조 로그"} · ${formatSessionTime(item.time || item.timeStart)}</span></li>`).join("")}</ul>
          <div class="time-analysis-actions">
            <button type="button" class="btn primary code-button" data-time-apply="${escapeEventText(JSON.stringify(groupKeys))}">${selected ? "이 시간대 적용됨" : "이 시간대로 분석"}</button>
            <button type="button" class="btn secondary code-button" data-time-skip>시간 통합 없이 전체 분석</button>
          </div>
          ${selected ? `<p class="time-analysis-applied">현재 종합 분석에는 선택한 ${selected.size}개 기록만 사용합니다.</p>` : ""}
        </section>
      `;
    };
    const sessionTitle = (session) => `${session.title || "진단 세션"} · ${session.basket.length}개 항목`;
    const renderSessionTools = () => {
      const sessions = readDiagnosisSessions();
      return `
        <div class="diagnosis-session-tools" aria-label="진단 결과 저장 도구">
          <div>
            <strong>진단 결과 저장</strong>
            <p>결과와 체크 상태는 이 브라우저에만 저장됩니다.</p>
          </div>
          <div class="diagnosis-session-actions">
            <button type="button" class="btn primary code-button" data-session-save>현재 결과 저장</button>
            <button type="button" class="btn secondary code-button" data-session-export>JSON 내보내기</button>
            <select class="session-load-select" data-session-load aria-label="저장된 진단 불러오기" ${sessions.length ? "" : "disabled"}>
              <option value="">${sessions.length ? "저장된 결과 불러오기" : "저장된 결과 없음"}</option>
              ${sessions.map((session) => `<option value="${escapeEventText(session.id)}">${escapeEventText(sessionTitle(session))}</option>`).join("")}
            </select>
            <button type="button" class="btn secondary code-button" data-session-new>새 진단</button>
          </div>
          <p class="diagnosis-session-status" data-session-status aria-live="polite"></p>
        </div>
      `;
    };
    const renderChecklist = () => {
      // 이벤트 배치 인사이트(종합 분석 → 권장 점검 순서)가 이미 담겨 있으면
      // 그 안에 우선순위까지 매긴 점검 순서가 따로 있어서, 각 카드의 점검
      // 항목을 그냥 모아 중복만 제거한 이 체크리스트는 같은 내용을 한 번 더
      // 나열할 뿐이다. 그럴 때는 체크리스트를 생략한다.
      // (예전에는 이벤트 일괄 분석이 담겨 있으면 체크리스트를 생략했지만, 점검 순서를 실제로
      // 해 봤는지 체크하며 진행하려면 체크 칸이 필요해 항상 보여 준다. 중복 문장은 getChecklistItems가 걸러 낸다.)
      const items = getChecklistItems();
      if (!items.length) return "";
      const completed = items.filter((item) => checklistState[item.id]).length;
      return `
        <section class="diagnosis-checklist" aria-labelledby="diagnosis-checklist-title">
          <div class="diagnosis-checklist-head">
            <div><p class="eyebrow">점검 진행</p><h4 id="diagnosis-checklist-title">권장 점검 체크리스트</h4></div>
            <span>${completed}/${items.length} 완료</span>
          </div>
          <p class="muted">항목을 확인한 뒤 체크하세요. 결과는 저장할 때 함께 보관됩니다.</p>
          <div class="diagnosis-checklist-list">
            ${items.map((item) => `
              <label class="diagnosis-check-item${checklistState[item.id] ? " is-checked" : ""}">
                <input type="checkbox" data-checklist-id="${escapeEventText(item.id)}"${checklistState[item.id] ? " checked" : ""}>
                <span><strong>${escapeEventText(item.text)}</strong><small>${escapeEventText(item.source)}</small></span>
              </label>
            `).join("")}
          </div>
        </section>
      `;
    };
    // ── 부품 교체·정상 여부 확인 ──────────────────────────────────────────
    // 점검 체크리스트 다음 단계: 이미 해 본 교체·검사를 질문으로 묻고, 답을 종합 분석(AI)과 아래 '좁힌 후보'에 반영한다.
    // 답은 이 브라우저에만 있고(진단 결과 저장 때 함께 보관), 종합 분석을 누를 때 AI 질문에 요약으로 들어간다.
    const SWAP_ITEMS = [
      { key: "psu", name: "파워(전원공급장치)", kind: "swap", q: "파워를 교체했는데도 증상이 그대로인가요?", yes: "예, 교체해도 그대로", no: "아니요, 교체 후 사라짐", how: "용량이 충분한 다른 파워로 바꿔 같은 사용 패턴으로 지켜봅니다.", core: true },
      { key: "gputest", name: "그래픽카드 부하 테스트", kind: "test", q: "그래픽카드를 바꾸기 전에 부하 테스트(OCCT·3DMark 등)를 돌렸을 때 이상 없이 통과했나요?", yes: "예, 이상 없이 통과", no: "아니요, 화면 깨짐·멈춤·오류가 나옴", how: "OCCT의 3D 적응형·VRAM 테스트나 3DMark 스트레스 테스트를 20~30분 돌려 화면 깨짐·멈춤·드라이버 재시작·VRAM 오류가 나는지 봅니다. 테스트 중 PC가 통째로 꺼지면 그래픽카드보다 파워 쪽일 수 있습니다.", core: true },
      { key: "gpu", name: "그래픽카드", kind: "swap", q: "그래픽카드를 교체해도(또는 빼고 내장 그래픽으로 써도) 증상이 똑같나요?", yes: "예, 교체해도 똑같음", no: "아니요, 교체 후 사라짐", how: "다른 그래픽카드로 바꾸거나, 내장 그래픽이 있으면 카드를 빼고 내장 그래픽으로 써 봅니다.", core: true },
      { key: "memtest", name: "메모리 검사(MemTest86)", kind: "test", q: "MemTest86으로 검사했을 때 메모리에 이상이 없다고 나왔나요?", yes: "예, 이상 없음", no: "아니요, 오류가 나옴", how: "MemTest86으로 4패스 이상 검사합니다(가능하면 모듈을 하나씩).", core: true },
      { key: "memory", name: "메모리(RAM)", kind: "swap", q: "메모리를 교체해도(또는 하나씩 꽂아도) 증상이 똑같나요?", yes: "예, 교체해도 똑같음", no: "아니요, 교체 후 사라짐", how: "다른 메모리로 바꾸거나 모듈을 하나만 꽂아 슬롯을 바꿔 가며 써 봅니다.", core: true },
      { key: "outlet", name: "콘센트·멀티탭·전원 케이블", kind: "swap", q: "벽 콘센트에 직접 꽂고 전원 케이블을 바꿔도 증상이 똑같나요?", yes: "예, 바꿔도 똑같음", no: "아니요, 바꾼 뒤 사라짐", how: "멀티탭 없이 벽면 콘센트에 직접 꽂고 AC 전원 케이블도 바꿔 봅니다." },
      { key: "panel", name: "케이스 전원 버튼 배선", kind: "swap", q: "케이스 전원 버튼 배선을 빼고(또는 케이스 밖 최소 구성으로) 켜도 증상이 똑같나요?", yes: "예, 그래도 똑같음", no: "아니요, 그 뒤로 사라짐", how: "케이스 전원·리셋 버튼 배선(F_PANEL)을 뽑고 PWR 핀을 드라이버로 잠깐 맞대 켜거나, 케이스 밖에서 최소 구성으로 켜 봅니다." },
      { key: "disktest", name: "저장장치 상태 검사", kind: "test", q: "저장장치 상태 검사(CrystalDiskInfo 등)에서 이상이 없다고 나왔나요?", yes: "예, 이상 없음", no: "아니요, 주의·나쁨이 나옴", how: "CrystalDiskInfo나 제조사 도구로 저장장치 상태(SMART)를 확인합니다." },
      { key: "storage", name: "SSD/HDD", kind: "swap", q: "다른 SSD에 Windows를 새로 설치해 써도 증상이 똑같나요?", yes: "예, 바꿔도 똑같음", no: "아니요, 바꾼 뒤 사라짐", how: "다른 SSD에 Windows를 새로 설치해 그 디스크로 부팅해 봅니다." },
      { key: "temptest", name: "부하 중 온도 확인", kind: "test", q: "HWiNFO로 기록하며 부하를 걸었을 때 온도가 정상 범위였나요?", yes: "예, 정상 범위", no: "아니요, 과열됨", how: "HWiNFO로 센서를 기록하면서 OCCT·Cinebench 같은 부하를 10~20분 걸어 CPU가 모델별 공식 온도 한계(모델마다 다름)에 닿은 채 클럭이 떨어지는지, 그래픽카드 핫스팟이 100℃를 넘는지 봅니다. 기록(.csv)은 수집 폴더에 넣어 함께 올리면 분석에 쓰입니다." },
      { key: "cooling", name: "쿨러·서멀·청소", kind: "swap", q: "쿨러 재장착·서멀 재도포·청소 뒤에도 증상이 똑같나요?", yes: "예, 그래도 똑같음", no: "아니요, 그 뒤로 사라짐", how: "쿨러 재장착·서멀 재도포·먼지 청소 뒤 온도를 기록하며 써 봅니다." },
      { key: "systest", name: "Windows 시스템 파일 검사", kind: "test", q: "시스템 파일 검사(DISM·sfc /scannow)에서 손상이 없다고 나왔나요?", yes: "예, 손상 없음", no: "아니요, 손상이 발견됨", how: "관리자 명령 프롬프트에서 DISM /Online /Cleanup-Image /RestoreHealth를 실행한 뒤 sfc /scannow를 실행합니다." },
      { key: "os", name: "Windows 재설치", kind: "swap", q: "Windows를 다시 설치(초기화)해도 증상이 똑같나요?", yes: "예, 재설치해도 똑같음", no: "아니요, 재설치 후 사라짐", how: "Windows를 초기화(재설치)하고 드라이버를 최소로 설치한 상태에서 지켜봅니다." },
      { key: "cputest", name: "CPU 진단", kind: "test", q: "CPU 진단 도구로 검사했을 때 이상이 없다고 나왔나요?", yes: "예, 이상 없음", no: "아니요, 오류가 나옴", how: "Intel Processor Diagnostic Tool이나 OCCT CPU 테스트로 CPU만 검사합니다." },
      { key: "cpu", name: "CPU", kind: "swap", q: "다른 CPU로 바꿔도 증상이 똑같나요?", yes: "예, 바꿔도 똑같음", no: "아니요, 바꾼 뒤 사라짐", how: "같은 소켓의 다른 CPU로 바꿔 봅니다. 어려우면 매장·A/S에서 교차 테스트를 맡기세요." },
      { key: "board", name: "메인보드", kind: "swap", q: "다른 메인보드로 바꿔도 증상이 똑같나요?", yes: "예, 바꿔도 똑같음", no: "아니요, 바꾼 뒤 사라짐", how: "다른 메인보드에 CPU·메모리를 옮겨 봅니다. 어려우면 매장·A/S에서 교차 테스트를 맡기세요." },
    ];
    const SWAP_BY_KEY = Object.fromEntries(SWAP_ITEMS.map((item) => [item.key, item]));
    // 교체·검사 항목이 확인하는 원인(가중치). 분석기 서버(ai-service/part_swaps.py CHECKLIST)와 같은 대응.
    const SWAP_HYPS = {
      psu: { power: 1, gpu: 0.3 }, outlet: { power: 0.8 }, panel: { power: 0.7, cpu: 0.2 },
      gputest: { gpu: 1, power: 0.2 }, gpu: { gpu: 1, power: 0.2 }, temptest: { thermal: 1 }, systest: { driver: 1 }, memtest: { memory: 1 }, memory: { memory: 1, cpu: 0.2 },
      disktest: { storage: 1 }, storage: { storage: 0.9 }, cooling: { thermal: 1 }, os: { driver: 1 },
      cputest: { cpu: 1 }, cpu: { cpu: 0.8 }, board: { cpu: 0.6, board: 1 },
    };
    // 담은 자료(제목·요약·원인·분석 데이터)에서 원인별 신호를 찾는다. 점검 절차(checks) 문장은 "전압 비교"처럼
    // 모든 자료에 들어가는 안내라 빼고 본다. '메모리 덤프'는 덤프 파일 이름일 뿐이라 메모리 신호로 치지 않는다.
    const SWAP_SIGNALS = {
      power: { label: "전원 끊김·전압 기록", re: [/Kernel-Power/i, /"abruptNormalEnd":true|"hwinfoLogEndedAtIncident":true|기록이 (사건 시각에 )?끊김/, /예기치 않(게|은) 종료|비정상 종료|6008/, /전원이 (갑자기 )?꺼|전원 (차단|끊김|꺼짐)|갑자기 꺼/, /\+12V|전압 (처짐|강하|저하|낮)/] },
      gpu: { label: "그래픽 드라이버·GPU 오류", re: [/nvlddmkm|amdkmdag|atikmdag|igdkmd|dxgkrnl/i, /TDR|0x0*11[67]\b|VIDEO_TDR|Display\b|4101/i, /그래픽|GPU/i] },
      memory: { label: "메모리 관련 오류", re: [/MEMORY_MANAGEMENT|0x0*1A\b|PFN_LIST_CORRUPT|0x0*4E\b|PAGE_FAULT_IN_NONPAGED|0x0*50\b/i, /메모리 (오류|손상|불량)|RAM (오류|불량)/i, /WHEA[^"]{0,40}Memory/i] },
      storage: { label: "저장장치 오류", re: [/\bNtfs\b|stornvme|storahci|\bdisk\b/i, /KERNEL_DATA_INPAGE|0x0*7A\b|0x0*EF\b|불량 섹터|SMART/i, /(ID|이벤트) ?(7|51|129|153|157)\b|\b(disk|Ntfs|stornvme|storahci|volmgr) (7|11|51|55|129|153|157|161)\b/i, /저장장치|SSD|HDD|디스크 오류/i] },
      thermal: { label: "온도·과열 기록", re: [/과열|고온|thermal ?(fault|throttl)|스로틀/i, /"thermalFault":true|온도 (높|상승|한계|초과)/i] },
      cpu: { label: "CPU 하드웨어 오류(WHEA·머신 체크)", re: [/Machine Check|0x0*124\b|WHEA_UNCORRECTABLE/i, /0x0*101\b|CLOCK_WATCHDOG/i, /Processor Core|프로세서 코어|Cache Hierarchy|CPU (캐시|내부 오류)/i, /WHEA-Logger/i] },
      board: { label: "PCIe·메인보드 관련 기록", re: [/PCI Express|PCIe|Root Port/i, /칩셋|메인보드/] },
      driver: { label: "드라이버·소프트웨어 기록", re: [/드라이버 (오류|충돌)|driver (error|crash)/i] },
    };
    const swapSignalText = (item) => {
      let evidence = "";
      // 센서 측정값 목록(HWiNFO의 'GPU 온도 65°C' 같은 열 이름·값)은 고장 신호가 아니라서 뺀다. 진단·경고·이벤트·사건 판정만 본다.
      const SKIP = new Set(["hwinfoRules", "metrics", "fields", "highlights", "quality", "eventTemperature", "counts", "note", "sampleCount", "occurrences", "rangeText", "levelText"]);
      try { evidence = JSON.stringify(item.evidence || {}, (key, value) => (SKIP.has(key) ? undefined : value)).slice(0, 40000); } catch { evidence = ""; }
      return [item.title, item.summary, ...(item.causes || []), evidence].join(" ").replace(/메모리 덤프/g, "덤프");
    };
    // 원인별 점수: 자료 하나가 같은 원인 신호를 여러 개 가지면 더 강하게(최대 3), 자료 여러 개가 같은 원인을 가리키면 합산.
    const basketSignalScores = () => {
      const score = {};
      basketItems.forEach((item) => {
        const text = swapSignalText(item);
        Object.entries(SWAP_SIGNALS).forEach(([hyp, def]) => {
          const hits = def.re.filter((re) => re.test(text)).length;
          if (hits) score[hyp] = (score[hyp] || 0) + Math.min(3, hits);
        });
      });
      return score;
    };
    // 로그 분석과 관련 높은 순으로 정렬하고, 항목마다 가장 크게 기여한 신호를 이유로 붙인다.
    const rankSwapItems = () => {
      const score = basketSignalScores();
      const ranked = SWAP_ITEMS.map((item, index) => {
        const parts = Object.entries(SWAP_HYPS[item.key] || {}).map(([hyp, w]) => ({ hyp, v: (score[hyp] || 0) * w }));
        const rel = parts.reduce((sum, x) => sum + x.v, 0);
        const top = parts.filter((x) => x.v > 0).sort((a, b) => b.v - a.v)[0];
        return { ...item, rel, index, reason: top ? SWAP_SIGNALS[top.hyp].label : "" };
      }).sort((a, b) => b.rel - a.rel || a.index - b.index);
      return { ranked, hasSignal: Object.keys(score).length > 0, score };
    };
    const swapAnswerLabel = (item, result) => (result === "repeated" || result === "ok" ? item.yes : item.no);
    const getSwapAnswers = () => (importAnalyzerSwaps(), SWAP_ITEMS).filter((item) => swapState[item.key]?.result).map((item) => ({ ...item, result: swapState[item.key].result, date: swapState[item.key].date || "" }));
    const basketMentionsPowerOff = () => /Kernel-Power|전원이 (갑자기 )?꺼|꺼짐|예기치 않(게|은) 종료/.test(JSON.stringify(basketItems.map((item) => [item.title, item.summary, item.causes])));
    // 답만으로 규칙에 따라 후보를 좁힌다(AI와 별개). 근거가 부족하면 단정하지 않는다.
    const narrowBySwaps = () => {
      const answers = getSwapAnswers();
      if (!answers.length) return null;
      const by = Object.fromEntries(answers.map((a) => [a.key, a.result]));
      const lines = [];
      let service = "";
      const resolved = answers.filter((a) => a.kind === "swap" && a.result === "resolved");
      const failed = answers.filter((a) => a.kind === "test" && a.result === "error");
      const excluded = answers.filter((a) => a.result === "repeated" || a.result === "ok");
      if (excluded.length) lines.push(`교체·검사로 확인한 부품: ${excluded.map((a) => a.name + (a.result === "ok" ? " 정상" : " 교체해도 반복")).join(", ")}`);
      if (by.memtest === "ok" && !by.memory) lines.push("MemTest86 정상은 간헐적인 메모리 오류까지 배제하지는 못합니다. 가능하면 메모리도 바꿔 보거나 하나씩 꽂아 확인하세요.");
      if (by.gputest === "ok" && !by.gpu) lines.push("그래픽카드 부하 테스트 통과는 간헐적인 그래픽카드 불량까지 배제하지는 못합니다. 증상이 계속되면 다른 카드나 내장 그래픽으로도 확인하세요.");
      if (resolved.length) {
        const r = resolved[resolved.length - 1];
        if (["outlet", "panel", "cooling", "os"].includes(r.key)) service = `${r.name}을(를) 바꾼 뒤 증상이 사라졌습니다. 부품 고장보다 그쪽 문제였을 가능성이 큽니다. 며칠 더 지켜보세요.`;
        else service = `${r.name}을(를) 바꾼 뒤 증상이 사라졌으므로, 원래 쓰던 ${r.name}을(를) A/S(교환·수리)에 맡기세요.`;
      } else if (failed.length) {
        const f = failed[0];
        const target = { memtest: "메모리(오류가 난 모듈)", disktest: "SSD/HDD(먼저 데이터 백업)", cputest: "CPU", gputest: "그래픽카드" }[f.key];
        if (f.key === "temptest") service = "부하 중 과열이 확인됐습니다. 쿨러 재장착·서멀 재도포·먼지 청소부터 하고 온도를 다시 기록해 보세요.";
        else if (f.key === "systest") service = "시스템 파일 손상이 발견됐습니다. DISM·sfc로 복구한 뒤 며칠 지켜보고, 반복되면 Windows 재설치를 고려하세요.";
        else service = `${f.name}에서 오류가 나왔습니다. 의심 부품: ${target}. A/S를 맡기세요.`;
        if (f.key === "gputest") lines.push("테스트 중 PC가 통째로 꺼졌다면 그래픽카드보다 파워 용량 부족·불량일 수 있습니다. 파워도 함께 확인하세요.");
      } else if (by.cpu === "repeated" && by.board !== "repeated") {
        service = "CPU를 바꿔도 반복되므로 메인보드가 더 의심됩니다. 메인보드 A/S를 맡기세요.";
      } else if (by.board === "repeated" && by.cpu !== "repeated") {
        service = "메인보드를 바꿔도 반복되므로 CPU가 더 의심됩니다. CPU A/S를 맡기세요.";
      } else {
        const memOut = by.memory === "repeated" || by.memtest === "ok";
        const gpuOut = by.gpu === "repeated" || by.gputest === "ok";
        if (by.psu === "repeated" && gpuOut && memOut) {
          const ext = ["outlet", "panel"].filter((k) => !by[k]).map((k) => SWAP_BY_KEY[k].name);
          lines.push(`남은 후보는 CPU·메인보드${ext.length ? `와 ${ext.join("·")}` : ""}입니다.`);
          service = (ext.length ? `A/S 전에 ${ext.join("·")}부터 확인하세요(돈이 들지 않습니다). 그래도 같으면 ` : "")
            + "CPU·메인보드 중 하나가 의심됩니다. 둘을 함께 가져가 교차 테스트를 할 수 있는 A/S 센터나 매장에 맡기세요.";
        } else {
          const left = SWAP_ITEMS.filter((item) => item.core && !by[item.key] && !(item.key === "memory" && by.memtest) && !(item.key === "gpu" && by.gputest) && !(item.key === "gputest" && by.gpu)).map((item) => item.name);
          if (left.length) lines.push(`아직 확인하지 않은 주요 부품: ${left.join(", ")}. 해 볼 수 있는 것부터 확인하면 후보가 더 좁혀집니다.`);
        }
      }
      if (basketMentionsPowerOff() || by.psu || by.outlet || by.panel) lines.push("PC가 저절로 꺼지는 증상에서는 BIOS 업데이트를 하지 마세요. 업데이트 중 꺼지면 메인보드가 부팅되지 않을 수 있습니다. 설정 문제가 의심되면 CMOS 초기화만 하세요.");
      return { lines, service };
    };
    const renderSwapNarrow = () => {
      const r = narrowBySwaps();
      if (!r) return '<p class="muted">해 본 교체·검사에 답하면 여기에 좁혀진 후보와 A/S 안내가 나옵니다.</p>';
      return `<div class="swap-narrow">${r.service ? `<p class="swap-narrow-service"><strong>${escapeEventText(r.service)}</strong></p>` : ""}`
        + `<ul class="mini-list">${r.lines.map((line) => `<li>${escapeEventText(line)}</li>`).join("")}</ul></div>`;
    };
    const renderSwapRow = (item, ns = "b") => {
      const cur = swapState[item.key] || {};
      const [yes, no] = item.kind === "test" ? ["ok", "error"] : ["repeated", "resolved"];
      const opt = (value, label) => `<label class="swap-opt${(cur.result || "") === value ? " is-on" : ""}"><input type="radio" name="swap-${ns}-${item.key}" data-swap-key="${item.key}" value="${value}"${(cur.result || "") === value ? " checked" : ""}><span>${escapeEventText(label)}</span></label>`;
      return `<li class="swap-row${cur.result ? " is-answered" : ""}">
        <strong>${escapeEventText(item.q)}</strong>${item.reason ? `<span class="swap-reason">로그 관련: ${escapeEventText(item.reason)}</span>` : ""}<small>방법: ${escapeEventText(item.how)}</small>
        <div class="swap-opts" role="radiogroup" aria-label="${escapeEventText(item.q)}">${opt(yes, item.yes)}${opt(no, item.no)}${opt("", "아직 안 해 봄")}
          <label class="swap-date">한 날짜(선택) <input type="datetime-local" data-swap-date="${item.key}" value="${escapeEventText(cur.date || "")}"></label></div>
      </li>`;
    };
    // 부품별 확인 항목: 담은 로그가 가리키는 부품(원인)별로 카드를 만들고, 카드마다 근거가 된 기록과
    // 그 부품의 교체·검사 질문을 함께 보여 준다. 카드 순서는 로그 신호가 강한 순서.
    const PART_GROUPS = [
      { id: "power", title: "파워·전원(콘센트·멀티탭·전원 버튼 포함)", hyps: ["power"], items: ["psu", "outlet", "panel"] },
      { id: "gpu", title: "그래픽카드", hyps: ["gpu"], items: ["gputest", "gpu"] },
      { id: "memory", title: "메모리(RAM)", hyps: ["memory"], items: ["memtest", "memory"] },
      { id: "storage", title: "저장장치(SSD/HDD)", hyps: ["storage"], items: ["disktest", "storage"] },
      { id: "cpu", title: "CPU·메인보드", hyps: ["cpu", "board"], items: ["cputest", "cpu", "board"] },
      { id: "thermal", title: "냉각(쿨러·서멀·먼지)", hyps: ["thermal"], items: ["temptest", "cooling"] },
      { id: "driver", title: "Windows·드라이버", hyps: ["driver"], items: ["systest", "os"] },
    ];
    // 카드에 보여 줄 근거 문장: 담은 자료의 제목·요약·원인·오류 이벤트 요약·사건 판정·진단 제목 중 그 원인 신호에 맞는 것.
    const evidenceLinesFor = (hyps) => {
      const lines = [];
      basketItems.forEach((item) => {
        const ev = item.evidence || {};
        const pool = [item.title, item.summary, ...(item.causes || []), ...(ev.errorEvents || []),
          ...(ev.incidents || []).map((x) => `${x.label || ""} ${x.judgement || ""}`),
          ...(ev.diagnoses || []).map((x) => x && (x.title || x)),
          ...(ev.sessions || []).flatMap((x) => [...(x.alerts || []), ...(x.diagnoses || []).map((d) => d && (d.title || d))]),
        ].filter((x) => typeof x === "string" && x.trim()).map((x) => x.replace(/메모리 덤프/g, "덤프"));
        pool.forEach((line) => {
          if (hyps.some((hyp) => SWAP_SIGNALS[hyp].re.some((re) => re.test(line))) && !lines.includes(line)) lines.push(line);
        });
      });
      return lines;
    };
    // 덤프 분석기에서 이미 답한 교체·검사 결과(담은 자료의 evidence.swaps)를 가져와 같은 질문을 두 번 묻지 않는다.
    // 담은 자료 하나당 한 번만 가져오므로, 여기서 답을 지우거나 바꾸면 그 값이 유지된다.
    const importedSwapItems = new Set();
    const importAnalyzerSwaps = () => {
      let count = 0;
      basketItems.forEach((item) => {
        const list = item?.evidence?.swaps;
        if (!Array.isArray(list) || !list.length || importedSwapItems.has(item.key)) return;
        importedSwapItems.add(item.key);
        list.forEach((x) => {
          const it = x && SWAP_BY_KEY[x.part];
          if (!it || swapState[x.part]?.result) return;
          const allowed = it.kind === "test" ? ["ok", "error"] : ["repeated", "resolved"];
          if (!allowed.includes(x.result)) return;
          swapState[x.part] = { result: x.result, date: typeof x.date === "string" ? x.date : "", from: "analyzer" };
          count += 1;
        });
      });
      return count;
    };
    const renderSwapCheck = () => {
      importAnalyzerSwaps();
      const fromAnalyzer = Object.values(swapState).filter((x) => x?.result && x.from === "analyzer").length;
      const { score, hasSignal } = rankSwapItems();
      const groups = PART_GROUPS.map((group, index) => {
        const rel = group.hyps.reduce((sum, hyp) => sum + (score[hyp] || 0), 0);
        return { ...group, rel, index, lines: rel ? evidenceLinesFor(group.hyps) : [] };
      }).sort((a, b) => b.rel - a.rel || a.index - b.index);
      const answered = getSwapAnswers().length;
      const card = (group, rank) => {
        const items = group.items.map((key) => SWAP_BY_KEY[key]);
        const done = items.filter((item) => swapState[item.key]?.result).length;
        // 로그 신호가 있는 부품과 이미 답한 부품은 펼쳐 둔다. 신호가 하나도 없을 때만 흔히 먼저 보는 파워·그래픽카드·메모리를 펼친다.
        const open = group.rel > 0 || done > 0 || (!hasSignal && ["power", "gpu", "memory"].includes(group.id));
        const level = !group.rel ? "로그 근거 없음" : group.rel >= 4 ? "로그 근거 강함" : group.rel >= 2 ? "로그 근거 있음" : "로그 근거 약함";
        const evidence = group.rel
          ? `<p class="part-ev-title">이 부품을 가리킨 기록</p><ul class="mini-list part-ev">${(group.lines.length ? group.lines.slice(0, 4) : ["담은 자료의 분석 데이터(이벤트·진단 세부값)"]).map((line) => `<li>${escapeEventText(line.length > 160 ? `${line.slice(0, 160)}…` : line)}</li>`).join("")}</ul>`
          : '<p class="muted part-ev-none">담은 로그에서 이 부품을 직접 가리키는 기록은 없습니다. 교체·검사를 해 봤다면 결과를 답해 후보에서 빼세요.</p>';
        return `<details class="part-card${group.rel ? " has-signal" : ""}" ${open ? "open" : ""}>
          <summary><span class="part-rank">${rank + 1}</span><strong>${escapeEventText(group.title)}</strong>
            <span class="part-level ${group.rel ? "on" : ""}">${level}</span><span class="part-done">확인 ${done}/${items.length}</span></summary>
          <div class="part-body">${evidence}<p class="part-ev-title">직접 확인</p><ol class="swap-list">${items.map((item) => renderSwapRow({ ...item, reason: "" })).join("")}</ol></div>
        </details>`;
      };
      // 로그 근거가 있는 부품(또는 이미 답한 부품)만 목록에 두고, 근거 없는 부품은 맨 아래 접힌 목록으로 뺀다.
      // 근거가 하나도 없으면 흔히 먼저 확인하는 파워·그래픽카드·메모리를 보여 준다.
      const isShown = (group) => group.rel > 0 || group.items.some((key) => swapState[key]?.result) || (!hasSignal && ["power", "gpu", "memory"].includes(group.id));
      const shown = groups.filter(isShown);
      const hidden = groups.filter((group) => !isShown(group));
      const orderNote = hasSignal
        ? "담은 로그·덤프 분석 내용이 가리키는 부품만 관련 높은 순으로 보여 줍니다. 카드마다 그 부품을 가리킨 기록과, 직접 해 볼 교체·검사 질문이 있습니다."
        : "담은 자료에서 특정 부품을 가리키는 기록을 찾지 못해, 흔히 먼저 확인하는 파워·그래픽카드·메모리를 펼쳐 두었습니다.";
      return `
        <section class="diagnosis-checklist swap-check" data-swap-check aria-labelledby="swap-check-title">
          <div class="diagnosis-checklist-head">
            <div><p class="eyebrow">부품 교체·정상 여부 확인</p><h4 id="swap-check-title">부품별 확인 항목 ${hasSignal ? "(로그 분석과 관련 높은 순)" : ""}</h4></div>
            <span>${answered}개 답함</span>
          </div>
          <p class="muted"><strong>파워를 뺀 부품은 바꾸기 전에 소프트웨어 검사부터</strong> 해 보세요(그래픽카드 부하 테스트·MemTest86·저장장치 상태·CPU 진단·부하 중 온도·시스템 파일 검사). 그래도 애매하면 CPU·메인보드를 뺀 부품은 규격만 맞으면 다른 부품으로 바꿔 볼 수 있습니다. 해 본 것만 답하세요. 답은 아래 <strong>최종 결과</strong>에 반영됩니다.</p>
          ${fromAnalyzer ? `<p class="swap-imported-note" role="note">덤프 분석기에서 답한 ${fromAnalyzer}개를 그대로 가져왔습니다. 다시 답할 필요 없이, 바뀐 것만 고치거나 새로 해 본 것만 더 답하세요.</p>` : ""}
          <p class="muted swap-order-note">${escapeEventText(orderNote)}</p>
          <div class="part-cards">${shown.map(card).join("")}</div>
          ${hidden.length ? `<details class="swap-more"><summary>로그 근거 없는 부품 ${hidden.length}개 (이미 교체·검사했다면 여기서 답하세요)</summary><div class="part-cards">${hidden.map((group, i) => card(group, shown.length + i)).join("")}</div></details>` : ""}
        </section>
      `;
    };
    if (!document.getElementById("swap-check-style")) {
      const style = document.createElement("style");
      style.id = "swap-check-style";
      style.textContent = `
        .swap-check .part-cards { display: grid; gap: 10px; margin-top: 10px; }
        .swap-check .part-card { border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
        .swap-check .part-card.has-signal { border-color: color-mix(in srgb, var(--accent-link) 45%, var(--line)); }
        .swap-check .part-card > summary { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 10px 12px; cursor: pointer; }
        .swap-check .part-rank { display: inline-grid; place-items: center; width: 1.5rem; height: 1.5rem; border-radius: 50%; background: var(--bg-soft); font-size: .8rem; font-weight: 700; }
        .swap-check .part-level { font-size: .76rem; padding: 1px 8px; border-radius: 999px; border: 1px solid var(--line); color: var(--text-secondary); }
        .swap-check .part-level.on { color: var(--accent-link); border-color: var(--accent-link); font-weight: 700; }
        .swap-check .part-done { margin-left: auto; font-size: .8rem; color: var(--text-secondary); }
        .swap-check .part-body { padding: 0 12px 12px; }
        .swap-check .part-ev-title { margin: 6px 0 4px; font-size: .84rem; font-weight: 700; }
        .swap-check .part-ev li { font-size: .86rem; }
        .swap-check .swap-list { margin: 10px 0 0; padding-left: 1.2rem; display: grid; gap: 10px; }
        .swap-check .swap-row { padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); }
        .swap-check .swap-row.is-answered { border-color: color-mix(in srgb, #16a34a 45%, var(--line)); }
        .swap-check .swap-row > strong { display: block; font-size: .93rem; }
        .swap-check .swap-imported-note { margin: 6px 0; padding: 6px 10px; border-radius: 8px; font-size: .88rem; background: color-mix(in srgb, #16a34a 10%, transparent); border: 1px solid color-mix(in srgb, #16a34a 35%, var(--line)); }
        .swap-check .swap-reason { display: inline-block; margin: 3px 0 0; padding: 1px 8px; border-radius: 999px; font-size: .76rem; font-weight: 700; color: var(--accent-link); background: color-mix(in srgb, var(--accent-link) 10%, transparent); }
        .swap-check .swap-row > small { display: block; color: var(--text-secondary); margin: 2px 0 6px; }
        .swap-check .swap-opts { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
        .swap-check .swap-opt { display: inline-flex; align-items: center; gap: 4px; padding: 3px 10px; border: 1px solid var(--line); border-radius: 999px; cursor: pointer; font-size: .86rem; }
        .swap-check .swap-opt input { position: absolute; opacity: 0; pointer-events: none; }
        .swap-check .swap-opt.is-on { border-color: var(--accent-link); background: color-mix(in srgb, var(--accent-link) 12%, transparent); font-weight: 700; }
        .swap-check .swap-opt:focus-within { outline: 2px solid var(--accent-link); outline-offset: 1px; }
        .swap-check .swap-date { font-size: .8rem; color: var(--text-secondary); display: inline-flex; gap: 4px; align-items: center; }
        .swap-check .swap-date input { font: inherit; font-size: .82rem; }
        .swap-check .swap-more { margin-top: 10px; }
        .swap-check .swap-more summary { cursor: pointer; font-size: .9rem; }
        .swap-check h5 { margin: 14px 0 6px; }
        .swap-check .swap-narrow-service { margin: 0 0 6px; padding: 8px 10px; border-radius: 8px; background: color-mix(in srgb, var(--accent-link) 8%, transparent); }
      `;
      document.head.appendChild(style);
    }
    // ── 2단계: 점검하고 체크하기 → 3단계: 최종 종합 결과 ─────────────────────────
    const renderCheckStep = () => `
      <section class="check-step" data-check-step-section>
        <p class="eyebrow">2단계</p>
        <h4 id="check-step-title" tabindex="-1">점검하고 체크하기</h4>
        <p class="muted">위 종합 분석을 보고 권장 점검을 해 본 뒤 체크하고, 부품을 바꿔 보거나 검사한 결과를 답하세요. 모두 마치면 <strong>체크 완료 · 최종 결과 보기</strong>를 누르세요. 체크한 내용과 답을 모아 최종 종합 결과를 알려 드립니다.</p>
        ${renderChecklist()}
        ${renderPowerOffQuestions()}
        ${renderSwapCheck()}
        <div class="result-card-actions check-step-actions"><button type="button" class="btn primary code-button" data-final-run${combinedPending || finalPending ? " disabled" : ""}>체크 완료 · 최종 결과 보기</button><span class="muted" data-final-run-note role="status">${combinedPending ? "위 AI 종합 분석이 끝나면 누를 수 있습니다." : ""}</span></div>
      </section>`;
    const setFinalRunState = () => {
      const btn = basketRoot.querySelector("[data-final-run]");
      const note = basketRoot.querySelector("[data-final-run-note]");
      if (btn) btn.disabled = combinedPending || finalPending;
      if (note) note.textContent = combinedPending ? "위 AI 종합 분석이 끝나면 누를 수 있습니다." : finalPending ? "최종 결과를 만드는 중입니다…" : "";
    };
    const showCheckStep = () => {
      const host = basketRoot.querySelector("[data-check-step]");
      if (host) host.innerHTML = renderCheckStep();
    };
    // 최종 결과 중 규칙으로 만드는 부분: 체크한 점검, 교체·검사 답, 남은 의심 부품, A/S 안내.
    const renderFinalRuleSummary = (verdict = null) => {
      const items = getChecklistItems();
      const doneItems = items.filter((item) => checklistState[item.id]);
      const openItems = items.filter((item) => !checklistState[item.id]);
      const answers = getSwapAnswers();
      const narrowed = narrowBySwaps();
      const { score } = rankSwapItems();
      const by = Object.fromEntries(answers.map((a) => [a.key, a.result]));
      const cleared = (group) => group.items.some((key) => ["repeated", "ok"].includes(by[key])) && !group.items.some((key) => ["resolved", "error"].includes(by[key]));
      const suspects = PART_GROUPS.map((group) => ({ ...group, rel: group.hyps.reduce((sum, hyp) => sum + (score[hyp] || 0), 0) }))
        .filter((group) => group.rel > 0 && !cleared(group)).sort((a, b) => b.rel - a.rel);
      const li = (arr) => arr.map((t) => `<li>${escapeEventText(t)}</li>`).join("");
      const parts = [];
      if (verdict) {
        // 분석 서버 판정(로그 + 교체·검사 답 + 전원 꺼짐 답)을 결론으로 쓴다. 화면 자체 계산과 결론이 둘로 갈리지 않게 한다.
        const a = verdict.serviceAdvice;
        parts.push(`<div class="final-block"><p class="final-title">결론 <span class="muted">(분석 서버 판정 · 근거 일치도 ${escapeEventText(verdict.confidence || "")})</span></p><p class="final-service"><strong>${escapeEventText(verdict.headline || "")}</strong></p></div>`);
        if (verdict.biosWarning) parts.push(`<div class="tl-v-warn" role="alert">⚠ ${escapeEventText(verdict.biosWarning)}</div>`);
        if (a?.text) parts.push(`<div class="final-block tl-v-box ${a.ready ? "tl-v-ready" : ""}"><p class="final-title">${a.ready ? "A/S 의뢰 안내" : "A/S 전에 먼저 확인"}</p>${a.ready && a.part ? `<p><strong>의심 부품: ${escapeEventText(a.part)}</strong></p>` : ""}<p>${escapeEventText(a.text)}</p>${a.tips ? `<p>${escapeEventText(a.tips)}</p>` : ""}${(a.handoff || []).length ? `<p class="tl-v-sub">A/S 접수 때 전할 내용</p><ul class="mini-list">${li(a.handoff)}</ul>` : ""}${(a.before || []).length ? `<ul class="mini-list">${li(a.before)}</ul>` : ""}</div>`);
        if (verdict.cpuVsBoard?.text) parts.push(`<div class="final-block"><p class="final-title">CPU와 메인보드 중 어느 쪽?</p><p>${escapeEventText(verdict.cpuVsBoard.text)}</p></div>`);
        if ((verdict.steps || []).length) parts.push(`<div class="final-block"><p class="final-title">남은 점검 순서</p><ol class="mini-list">${li(verdict.steps)}</ol></div>`);
      } else parts.push(`<div class="final-block"><p class="final-title">결론</p>${narrowed?.service
        ? `<p class="final-service"><strong>${escapeEventText(narrowed.service)}</strong></p>`
        : suspects.length
          ? `<p class="final-service"><strong>로그 근거로 남은 의심 부품: ${escapeEventText(suspects.slice(0, 3).map((g) => g.title).join(", "))}.</strong> 이 부품의 교체·검사 결과를 답하면 더 좁혀집니다.</p>`
          : '<p class="final-service">교체·검사 답과 로그 근거만으로는 의심 부품을 정하지 못했습니다. 아래 AI 최종 분석과 남은 점검을 확인하세요.</p>'}</div>`);
      if (!verdict && narrowed?.lines?.length) parts.push(`<div class="final-block"><p class="final-title">교체·검사로 좁힌 내용</p><ul class="mini-list">${li(narrowed.lines)}</ul></div>`);
      if (!verdict && suspects.length && narrowed?.service) parts.push(`<div class="final-block"><p class="final-title">로그 근거로 남은 의심 부품</p><ul class="mini-list">${li(suspects.slice(0, 4).map((g) => g.title))}</ul></div>`);
      parts.push(`<div class="final-block"><p class="final-title">권장 점검 ${doneItems.length}/${items.length} 완료</p>${doneItems.length ? `<ul class="mini-list">${li(doneItems.map((item) => `✓ ${item.text}`))}</ul>` : '<p class="muted">체크한 점검이 없습니다.</p>'}`
        + (openItems.length ? `<p class="muted">아직 체크하지 않은 점검 ${openItems.length}개: ${escapeEventText(openItems.slice(0, 5).map((item) => item.text).join(" · "))}${openItems.length > 5 ? " 외" : ""}</p>` : "") + "</div>");
      parts.push(`<div class="final-block"><p class="final-title">부품 교체·정상 여부 답 ${answers.length}개</p>${answers.length ? `<ul class="mini-list">${li(answers.map((a) => `${a.q} → ${swapAnswerLabel(a, a.result)}${a.date ? ` (${a.date.replace("T", " ")})` : ""}`))}</ul>` : '<p class="muted">답한 항목이 없습니다. 해 본 교체·검사가 있으면 위에서 답하면 결론이 좁혀집니다.</p>'}</div>`);
      return parts.join("");
    };
    const runFinalResult = async () => {
      const box = basketRoot.querySelector("[data-final-result]");
      const analysisItems = getAnalysisItems();
      if (!box || !analysisItems.length) return;
      const items = getChecklistItems();
      const doneItems = items.filter((item) => checklistState[item.id]);
      const head = '<p class="eyebrow">3단계</p><h4>최종 종합 결과</h4>';
      // 분석 서버 판정에 교체·검사 답과 전원 꺼짐 답을 넣어 다시 받는다(이벤트 로그는 1단계에서 읽은 결과를 다시 씀).
      let verdict = null;
      if (verdictFlow()) {
        finalPending = true;
        setFinalRunState();
        box.innerHTML = `<section class="final-result">${head}<p class="muted">답을 분석 서버 판정에 반영하는 중입니다…</p></section>`;
        try { verdict = await tlVerdictBridge.run(true); } catch { verdict = null; }
        lastVerdictHeadline = verdict?.headline ? String(verdict.headline) : "";
      }
      const rule = renderFinalRuleSummary(verdict);
      const verdictSection = verdict ? [
        "[분석 서버 규칙 판정 — 로그와 위 답을 반영한 결과. 최종 결론은 이 판정과 어긋나지 않게 쓰세요]",
        `- 판정: ${verdict.headline || ""}`,
        ...(verdict.serviceAdvice?.text ? [`- A/S 안내: ${verdict.serviceAdvice.text}`] : []),
        ...(verdict.cpuVsBoard?.text ? [`- CPU·메인보드: ${verdict.cpuVsBoard.text}`] : []),
        ...(verdict.biosWarning ? [`- 주의: ${verdict.biosWarning}`] : []),
        "",
      ] : [];
      if (powerOffEvident()) verdictSection.push("이 PC는 저절로 꺼지는(전원이 끊기는) 기록·증상이 있습니다. BIOS 업데이트를 권하지 말고, BIOS 설정 문제는 CMOS 초기화(기본값)로 확인하도록 쓰세요. 업데이트는 꺼짐 원인을 해결한 뒤나 A/S 센터에서 하라고 쓰세요.", "");
      box.innerHTML = `<section class="final-result">${head}${rule}${aiProgressHtml("체크한 점검과 답을 반영해 AI가 최종 결론을 정리하는 중입니다…")}</section>`;
      const progress = startAiProgress(box, 25);
      box.scrollIntoView({ behavior: "smooth", block: "start" });
      const checkSection = [
        "[사용자가 직접 해 본 권장 점검]",
        ...(doneItems.length ? doneItems.map((item) => `- 완료: ${item.text}`) : ["- 체크한 점검 없음"]),
        ...items.filter((item) => !checklistState[item.id]).slice(0, 10).map((item) => `- 아직 안 함: ${item.text}`),
        "",
        "이것은 사용자가 점검을 마친 뒤 요청한 최종 결과입니다. 맨 앞에 '최종 결론' 제목으로 가장 의심되는 부품(또는 원인)과 A/S를 맡길지 여부를 한두 문장으로 쓰고, 이어서 근거와 아직 남은 확인 사항을 짧게 정리하세요. 해 본 점검과 교체·검사 결과로 배제된 원인은 다시 권하지 마세요.",
        "",
      ].join("\n");
      // 앞선 AI 종합 분석이 있으면 그 결과와 체크·교체 답만 보낸다(원자료를 다시 보내면 길고 느려 시간 초과가 잦았다).
      const priorAnalysis = basketAnalysisText && !basketAnalysisText.startsWith("[AI 분석 누락]") ? basketAnalysisText.slice(0, 6000) : "";
      const question = priorAnalysis
        ? [
          checkSection,
          ...verdictSection,
          ...buildSwapSection(),
          "[담은 자료 목록]",
          ...analysisItems.slice(0, 20).map((item) => `- [${typeLabelLookup[item.type] || item.type}] ${item.title}${item.summary ? `: ${String(item.summary).slice(0, 160)}` : ""}`),
          "",
          "[앞선 AI 종합 분석 — 위 자료 원본을 분석한 결과]",
          priorAnalysis,
        ].join("\n")
        : `${checkSection}\n${verdictSection.join("\n")}${buildBasketPrompt(analysisItems)}`;
      const ask = async () => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), AI_ASK_TIMEOUT_MS);
        try {
          const res = await fetch(`${AI_SERVICE_BASE_URL}/api/ask`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ question }),
            signal: controller.signal,
          });
          if (!res.ok) throw new Error(`status ${res.status}`);
          return await res.json();
        } finally {
          clearTimeout(timeout);
        }
      };
      finalPending = true;
      setFinalRunState();
      let data = null;
      let reached = false;
      try {
        try {
          data = await ask();
          reached = true;
        } catch (error) {
          if (error && error.name === "AbortError") throw error;
        }
        // 빈 답(서버 쪽 시간 초과·AI가 다른 질문 처리 중)이나 일시 오류면 한 번만 다시 시도한다.
        if (!data || !data.answer) {
          progress.restart("AI 응답이 비어 와서 한 번 더 시도하는 중입니다…");
          try {
            data = await ask();
            reached = true;
          } catch (error) {
            if (!reached) throw error;
          }
        }
        finalAnalysisText = (data && data.answer) || "";
        box.innerHTML = `<section class="final-result">${head}${rule}${data && data.answer ? `<div class="final-block"><p class="final-title">AI 최종 분석 <span class="muted">(참고용)</span></p>${renderMarkdownLite(data.answer)}${renderAiSources(data.sources)}</div>` : renderAiMissingNotice("AI가 두 번 시도했지만 최종 분석을 만들지 못했습니다(AI 서버가 바쁘거나 응답이 너무 늦음). 위 규칙 기반 결과를 참고하고, 잠시 뒤 다시 눌러 보세요.")}</section>`;
      } catch {
        finalAnalysisText = "";
        box.innerHTML = `<section class="final-result">${head}${rule}${renderAiMissingNotice("AI 서비스에 연결할 수 없었습니다. 위 규칙 기반 결과를 참고하세요.")}</section>`;
      } finally {
        progress.stop();
        finalPending = false;
        setFinalRunState();
      }
    };
    // 접근성: 파일 선택 단추 안의 실제 입력란은 style.css에서 display:none이라 Tab으로 갈 수 없었다.
    // 화면에서만 숨기고(포커스는 받음) 단추에 포커스 테두리를 그린다. 끌어다 놓는 영역은 Enter·Space·클릭으로 파일 선택을 연다.
    if (!document.getElementById("a11y-upload-style")) {
      const style = document.createElement("style");
      style.id = "a11y-upload-style";
      style.textContent = `
        .log-file-button { position: relative; }
        .log-file-button input[type="file"] { display: block !important; position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; opacity: 0; }
        .log-file-button:focus-within { outline: 3px solid var(--accent-link); outline-offset: 2px; }
        .log-drop[role="button"] { cursor: pointer; }
        .log-drop[role="button"]:focus-visible { outline: 3px solid var(--accent-link); outline-offset: 2px; }
      `;
      document.head.appendChild(style);
    }
    [["[data-log-drop]", "[data-log-file]"], ["[data-event-drop]", "[data-event-file]"], ["[data-timeline-drop]", "[data-timeline-file]"]].forEach(([dropSel, inputSel]) => {
      const drop = diagnosticRoot.querySelector(dropSel);
      const input = diagnosticRoot.querySelector(inputSel);
      if (!drop || !input) return;
      // 단추(label)를 누른 것과 똑같이 동작시킨다. 로그 분석은 종류를 먼저 고르게 하는 label 처리기가 있다.
      const open = () => (input.closest("label") || input).click();
      drop.addEventListener("click", (event) => { if (!event.target.closest("a, button, input, label")) open(); });
      drop.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); }
      });
    });
    if (!document.getElementById("check-step-style")) {
      const style = document.createElement("style");
      style.id = "check-step-style";
      style.textContent = `
        .basket-analysis-result, .check-step, .basket-final-result { scroll-margin-top: 96px; }
        .step-next { margin: 14px 0 0; padding: 12px 14px; border: 1px dashed var(--accent-link); border-radius: 12px; display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; justify-content: space-between; }
        .step-next p { margin: 0; flex: 1 1 18rem; }
        .check-step { margin-top: 18px; padding: 14px 16px; border: 2px solid var(--accent-link); border-radius: 12px; background: var(--panel); }
        .check-step > h4, .final-result > h4 { margin: .1rem 0 .4rem; }
        .check-step .diagnosis-checklist { margin-top: 12px; }
        .check-step-actions { margin-top: 14px; }
        .final-result { margin-top: 18px; padding: 14px 16px; border: 2px solid #16a34a; border-radius: 12px; background: color-mix(in srgb, #16a34a 4%, var(--panel)); }
        .final-block { margin: 10px 0; }
        .final-title { margin: 0 0 4px; font-weight: 700; }
        .final-service { margin: 0; padding: 8px 10px; border-radius: 8px; background: color-mix(in srgb, var(--accent-link) 8%, transparent); }
      `;
      document.head.appendChild(style);
    }
    const focusCombined = () => {
      window.location.hash = "diagnostic-combined";
      activateDiagnosticMode("combined");
      // 분석이 시작됐거나 끝났으면 카트 머리(담은 항목 칩)가 아니라 1단계 제목으로 바로 보낸다.
      const stepOne = basketRoot.querySelector("[data-basket-analysis-result]");
      if (stepOne && stepOne.innerHTML.trim()) {
        stepOne.scrollIntoView({ block: "start" });
        const title = stepOne.querySelector("[data-step-one-title]");
        title?.focus({ preventScroll: true });
        return;
      }
      basketRoot.scrollIntoView({ block: "start" });
      const next = basketRoot.querySelector("[data-basket-analyze]");
      next?.focus({ preventScroll: true });
    };
    // '이 결과로 종합진단 계속하기'는 담고 나서 '종합 분석하기'를 한 번 더 누르게 하지 않고 바로 종합 분석을 시작한다.
    // 이미 다른 자료가 담겨 있으면 그 자료까지 함께 분석되므로 그때만 한 번 묻는다.
    const startCombinedNow = () => {
      activateDiagnosticMode("combined");
      if (!combinedPending && !finalPending && basketItems.length) runCombinedAnalysis(); // 1단계 칸을 먼저 채운 뒤
      focusCombined(); // 그 제목으로 이동
    };
    const openBasketConfirm = (item, continueToCombined = false) => {
      if (continueToCombined && item.type === "log" && String(item.key).startsWith("timeline:")) {
        // 시간축 리포트를 다시 담으면(시각 보정 뒤 등) 예전 리포트를 바꿔 넣는다(같은 사건이 두 번 분석되지 않게).
        const others = basketItems.filter((existing) => !String(existing.key).startsWith("timeline:") || existing.key === item.key);
        if (others.length !== basketItems.length) { basketItems = others; writeBasket(basketItems); renderBasket(); }
      }
      if (basketItems.some((existing) => existing.key === item.key) && continueToCombined) {
        if (basketAnalysisText) focusCombined(); else startCombinedNow();
        return;
      }
      const add = () => {
        if (!basketItems.some((existing) => existing.key === item.key)) {
          basketItems = [...basketItems, item];
          writeBasket(basketItems);
          renderBasket();
        }
      };
      if (continueToCombined && !basketItems.length) { add(); startCombinedNow(); return; }
      openConfirmDialog({
        title: continueToCombined ? "이 결과로 종합진단 계속하기" : "진단 카트에 담기",
        item: `[${typeLabelLookup[item.type] || item.type}] ${item.title}`,
        message: continueToCombined
          ? `이미 담긴 항목 ${basketItems.length}개와 함께 바로 종합 분석합니다. 다른 PC나 다른 증상의 자료라면 취소하고 카트에서 먼저 빼 주세요.`
          : "이 결과를 담으면 종합진단에서 다른 자료와 함께 분석할 수 있습니다.",
        okLabel: continueToCombined ? "담고 분석" : "담기",
        onConfirm: () => {
          add();
          if (continueToCombined) startCombinedNow();
        },
      });
    };
    // 종합진단 요약: AI 문장은 넣지 않고, 담은 자료의 종류·코드와 점검·답·서버 판정 한 줄만 정리한다.
    // 파일명·경로·이메일 형태의 제목은 종류 이름으로 바꿔 개인정보가 섞이지 않게 한다.
    const SUM_TYPE = { symptom: "증상", code: "오류코드", event: "이벤트", log: "센서 로그", minidump: "덤프", ai: "AI 질문" };
    const riskyText = (t) => /[A-Za-z]:\\|\\\\|\/Users\/|\.(dmp|evtx|csv|txt|xml|log)\b|@/i.test(t);
    const buildBasketSummary = () => {
      const groups = {};
      basketItems.forEach((item) => {
        const label = SUM_TYPE[item.type] || "자료";
        const raw = String((item.type === "code" ? String(item.key || "").replace(/^code:/, "") : item.title) || "").replace(/\s+/g, " ").trim();
        const text = !raw || riskyText(raw) ? "" : (raw.length > 40 ? raw.slice(0, 39) + "…" : raw);
        (groups[label] = groups[label] || []).push(text);
      });
      const material = Object.entries(groups).map(([label, texts]) => {
        const named = texts.filter(Boolean);
        const shown = named.slice(0, 2).join(", ");
        const rest = texts.length - Math.min(named.length, 2);
        return `${label}: ${shown}${rest > 0 ? `${shown ? " 외 " : ""}${rest}건` : ""}`;
      }).join(" / ");
      const items = getChecklistItems();
      const done = items.filter((item) => checklistState[item.id]).length;
      const answers = getSwapAnswers();
      const swapLine = answers.slice(0, 3).map((a) => `${a.q} → ${swapAnswerLabel(a, a.result)}`).join(" / ") + (answers.length > 3 ? ` 외 ${answers.length - 3}개` : "");
      const finished = !!finalAnalysisText || !!lastVerdictHeadline;
      return [
        "[itsvc 종합진단 결과]",
        `[담은 자료] ${material || "(없음)"}`,
        items.length ? `[권장 점검] ${done}/${items.length} 완료` : "",
        answers.length ? `[교체·검사 답] ${swapLine}` : "",
        lastVerdictHeadline ? `[분석 서버 판정] ${lastVerdictHeadline.replace(/\s+/g, " ").trim().slice(0, 120)}` : "",
        `[진단 페이지] ${location.origin}${location.pathname}`,
        finished ? "[상태] 3단계 최종 결과까지 확인했습니다." : "[상태] 진단을 끝까지 하지 않고 지금까지의 내용만 정리했습니다."
      ].filter(Boolean).join("\n");
    };
    basketRoot.addEventListener("click", async (event) => {
      const btn = event.target.closest("[data-basket-sum-copy], [data-basket-sum-kakao]");
      if (!btn) return;
      const kakao = btn.hasAttribute("data-basket-sum-kakao");
      // 팝업 차단을 피하려고 클릭 직후 같은 동작 안에서 창을 먼저 연다(카카오 채널은 문구를 미리 채울 수 없어 복사 후 붙여넣기).
      if (kakao) window.open("https://pf.kakao.com/_xgExbWX/chat", "_blank", "noopener,noreferrer");
      let ok = false;
      try { await navigator.clipboard.writeText(buildBasketSummary()); ok = true; } catch (error) { ok = false; console.warn("요약 복사 실패", error); }
      const msg = basketRoot.querySelector("[data-basket-sum-msg]");
      if (msg) msg.textContent = ok ? (kakao ? "진단 요약이 복사됐어요. 카카오톡 채팅창에 붙여넣어 주세요." : "복사했습니다.") : "복사하지 못했습니다. 내용을 직접 선택해 복사해 주세요.";
    });
    const renderBasket = () => {
      if (basketTabBadge) {
        basketTabBadge.textContent = String(basketItems.length);
        basketTabBadge.hidden = basketItems.length === 0;
      }
      if (!basketItems.length) {
        // 빈 카트에서는 "현재 결과 저장/JSON 내보내기/새 진단" 같은, 지금은
        // 눌러도 의미 없는 저장 도구가 안내문보다 먼저 보이고 있었다(실사용
        // 화면에서 확인됨). 무엇을 해야 하는지부터 보여주고, 이어서 볼 이전
        // 결과가 있을 때만(저장된 세션이 있을 때만) 불러오기만 작게 둔다.
        const sessions = readDiagnosisSessions();
        const loadOnly = sessions.length ? `
          <div class="basket-load-only">
            <select class="session-load-select" data-session-load aria-label="저장된 진단 불러오기">
              <option value="">이전에 저장한 결과 불러오기 (${sessions.length}개)</option>
              ${sessions.map((session) => `<option value="${escapeEventText(session.id)}">${escapeEventText(sessionTitle(session))}</option>`).join("")}
            </select>
          </div>
        ` : "";
        basketRoot.innerHTML = `<p class="basket-empty muted">증상·오류코드·이벤트·로그·미니덤프·AI 질문 결과에서 "진단 카트에 담기"를 눌러 모아보세요. 여러 개를 모으면 한 번에 종합 분석할 수 있습니다.</p>${loadOnly}`;
        return;
      }
      // 담은 항목이 전부 같은 회색 칩이라 카트만 봐서는 뭐가 심각한 항목인지
      // 구분이 안 됐다(이벤트 카드에는 이미 위험도 배지 색상이 있는데 카트에는
      // 안 넘어오고 있었음). 각 항목을 만들 때 넘긴 tone(danger/warning/info/
      // neutral)을 칩에도 그대로 반영한다.
      const chips = basketItems.map((item) => `
        <span class="basket-chip basket-chip--${item.tone || "neutral"}">
          <span class="basket-chip-type">${typeLabelLookup[item.type] || item.type}</span>
          <span class="basket-chip-title">${escapeEventText(item.title)}</span>
          <button type="button" class="basket-chip-remove" data-basket-remove="${escapeEventText(item.key)}" aria-label="담은 항목 제거">×</button>
        </span>
      `).join("");
      const details = basketItems.filter((item) => item.type === "log" || item.type === "minidump" || item.type === "event").map((item) => `
        <details>
          <summary>${escapeEventText(item.title)} · 저장된 근거</summary>
          ${item.timeStart || item.time ? `<p>${escapeEventText(item.timeStart || item.time)}${item.timeEnd && item.timeEnd !== item.timeStart ? ` ~ ${escapeEventText(item.timeEnd)}` : ""}</p>` : ""}
          ${item.summary ? `<p>${escapeEventText(item.summary)}</p>` : ""}
          ${item.causes?.length ? `<ul class="mini-list">${item.causes.map((cause) => `<li>${escapeEventText(cause)}</li>`).join("")}</ul>` : ""}
        </details>
      `).join("");
      basketRoot.innerHTML = `
        ${renderSessionTools()}
        <div class="basket-head">
          <span class="basket-count">담은 항목 ${basketItems.length}개</span>
          <button type="button" class="btn ${basketAnalysisText ? "secondary" : "primary"} code-button" data-basket-analyze>${basketAnalysisText ? "자료를 바꿨다면 다시 분석" : "1단계 종합 분석 시작"}</button>
        </div>
        <div class="basket-chip-list">${chips}</div>
  <div class="basket-sumbar"><div class="result-card-actions"><button type="button" class="btn secondary" data-basket-sum-copy>${finalAnalysisText ? "요약 복사" : "지금까지 요약 복사"}</button><button type="button" class="btn secondary" data-basket-sum-kakao>요약 복사하고 카카오톡 열기</button><span class="muted" data-basket-sum-msg aria-live="polite"></span></div><p class="log-privacy-note">요약에는 개인정보가 들어가지 않습니다. 보내기 전에 내용을 확인해 주세요.</p></div>
        ${details ? `<section aria-label="자료별 분석 근거">${details}</section>` : ""}
        ${renderTimeAnalysis()}
        <div class="basket-analysis-result" data-basket-analysis-result></div>
        <div data-verdict-step></div>
        <div data-step-next></div>
        <div data-check-step></div>
        <div class="basket-final-result" data-final-result></div>
      `;
    };
    const getCurrentSession = () => ({
      id: `session-${Date.now()}`,
      title: basketItems[0]?.title || "PC 진단 결과",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      basket: basketItems,
      checklist: checklistState,
      swaps: swapState,
      analysisText: basketAnalysisText,
      finalText: finalAnalysisText,
      timeScope: timeAnalysisScope,
    });
    const saveCurrentSession = () => {
      if (!basketItems.length) return "먼저 진단 카트에 결과를 담아 주세요.";
      const sessions = readDiagnosisSessions();
      const session = getCurrentSession();
      writeDiagnosisSessions([session, ...sessions]);
      renderBasket();
      return `진단 결과를 저장했습니다. 최근 결과를 최대 ${Math.min(10, sessions.length + 1)}개까지 보관합니다.`;
    };
    const exportCurrentSession = () => {
      if (!basketItems.length) return "내보낼 진단 결과가 없습니다.";
      const blob = new Blob([JSON.stringify(getCurrentSession(), null, 2)], { type: "application/json;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `itsvc-diagnosis-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return "진단 결과 JSON 파일을 다운로드했습니다.";
    };
    const setSessionStatus = (message) => {
      const status = basketRoot.querySelector("[data-session-status]");
      if (status) status.textContent = message;
    };
    const loadDiagnosisSession = (id) => {
      const session = readDiagnosisSessions().find((item) => item.id === id);
      if (!session) return;
      basketItems = session.basket;
      checklistState = session.checklist || {};
      swapState = session.swaps && typeof session.swaps === "object" ? session.swaps : {};
      basketItems.forEach((item) => importedSwapItems.add(item.key)); // 저장된 답을 그대로 쓴다
      basketAnalysisText = session.analysisText || "";
      timeAnalysisScope = session.timeScope || null;
      writeBasket(basketItems);
      renderBasket();
      const result = basketRoot.querySelector("[data-basket-analysis-result]");
      if (result && basketAnalysisText) result.innerHTML = `<p><strong>저장된 종합 분석 결과</strong></p><p>${escapeEventText(basketAnalysisText).replaceAll("\n", "<br>")}</p>`;
      finalAnalysisText = session.finalText || "";
      if (basketAnalysisText || Object.keys(swapState).length || Object.keys(checklistState).length) showCheckStep();
      const finalBox = basketRoot.querySelector("[data-final-result]");
      if (finalBox && finalAnalysisText) finalBox.innerHTML = `<section class="final-result"><p class="eyebrow">3단계</p><h4>저장된 최종 종합 결과</h4>${renderFinalRuleSummary()}<div class="final-block"><p class="final-title">AI 최종 분석 <span class="muted">(참고용)</span></p><p>${escapeEventText(finalAnalysisText).replaceAll("\n", "<br>")}</p></div></section>`;
      setSessionStatus("저장된 진단 결과를 불러왔습니다.");
    };
    const resetDiagnosisSession = () => {
      basketItems = [];
      checklistState = {};
      swapState = {};
      importedSwapItems.clear();
      basketAnalysisText = "";
      finalAnalysisText = "";
      timeAnalysisScope = null;
      writeBasket(basketItems);
      renderBasket();
      setSessionStatus("새 진단을 시작했습니다.");
    };
    // report.metrics/evidence.metrics는 pattern·index·samples·score·sustainedSeconds
    // 처럼 사이트 내부 판정용 필드가 대부분이라 AI에게는 노이즈일 뿐이다 — 실제
    // 진단 근거는 이미 causes/checks에 사람이 읽을 문장으로 들어있다. AI가 이벤트
    // 뷰어 시각과 대조할 때만 필요한 최소 필드(라벨·단위·최대/평균·피크 시각)만
    // 남기고 나머지는 잘라 프롬프트 크기와 생성 시간을 줄인다(2026-08-04).
    const trimMetricsForPrompt = (metrics) => (metrics || []).map((m) => ({
      label: m.label, unit: m.unit, max: m.max, average: m.average, peakTime: m.peakTime,
      ...(m.sourceName ? { source: m.sourceName } : {}),
    }));
    // 이벤트 뷰어 evidence(buildEventEvidence)는 device/imageName/errorCode처럼
    // 실제로 유용한 원본 필드가 많지만, 이벤트마다 해당 없는 필드는 빈 문자열로
    // 채워져 있어(대부분의 이벤트가 20개 필드 중 4~5개만 값이 있음) 그대로
    // 보내면 빈 키·값 쌍이 절반 이상을 차지한다. 값이 있는 필드만 남긴다
    // (log 계열의 metrics 트리밍과 같은 목적, 2026-08-04).
    const compactForPrompt = (value) => {
      if (Array.isArray(value)) {
        const arr = value.map(compactForPrompt).filter((v) => !(v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0)));
        return arr;
      }
      if (value && typeof value === "object") {
        const out = {};
        for (const [k, v] of Object.entries(value)) {
          const cv = compactForPrompt(v);
          const isEmpty = cv === undefined || cv === null || cv === ""
            || (Array.isArray(cv) && cv.length === 0)
            || (typeof cv === "object" && !Array.isArray(cv) && Object.keys(cv).length === 0);
          if (!isEmpty) out[k] = cv;
        }
        return out;
      }
      return value;
    };
    const summarizeEvidenceForPrompt = (evidence) => {
      if (!evidence) return null;
      if (evidence.kind === "hardware-log") {
        return compactForPrompt({
          kind: evidence.kind,
          fileName: evidence.fileName,
          fields: evidence.fields,
          metrics: trimMetricsForPrompt(evidence.metrics),
          diagnoses: evidence.diagnoses,
          alerts: evidence.alerts,
        });
      }
      if (evidence.kind === "log-batch") {
        return compactForPrompt({
          kind: evidence.kind,
          verdict: evidence.verdict,
          sessions: (evidence.sessions || []).map((s) => ({
            file: s.file, source: s.source, summary: s.summary,
            startTime: s.startTime, endTime: s.endTime,
            abruptNormalEnd: s.abruptNormalEnd, thermalFault: s.thermalFault,
            alerts: s.alerts, diagnoses: s.diagnoses,
          })),
        });
      }
      // event-viewer / event-viewer-batch 등: 필드 구조는 그대로 두고 빈 값만 제거.
      return compactForPrompt(evidence);
    };
    const buildSwapSection = () => {
      const swapAnswers = getSwapAnswers();
      return swapAnswers.length ? [
        "[사용자가 직접 해 본 부품 교체·정상 여부 확인]",
        ...swapAnswers.map((a) => `- ${a.q} → ${swapAnswerLabel(a, a.result)}${a.date ? ` (${a.date.replace("T", " ")})` : ""}`),
        "위 교체·검사 결과를 반드시 반영하세요. 교체해도 증상이 그대로인 부품과 검사에서 이상이 없던 부품은 원인 후보에서 낮추고(MemTest86 정상은 간헐 오류까지 배제하지는 못함), 교체 후 사라진 부품이 있으면 그 원래 부품을 원인으로 보세요. 남은 후보 중 A/S를 맡길 부품을 '의심 부품'으로 한 줄로 제시하세요. PC가 저절로 꺼지는 증상이면 BIOS 업데이트는 권하지 말고 CMOS 초기화만 안내하세요.",
        "",
      ] : [];
    };
    const buildBasketPrompt = (items) => {
      // 로그 분석(특히 HWiNFO)의 causes는 이제 report.diagnoses까지 포함해서
      // 단순 임계치 경고보다 훨씬 근거가 촘촘하다 — 다른 유형(symptom/code/event)의
      // 3개 컷과 똑같이 자르면 가장 근거 있는 정보가 잘려나가므로 타입별로
      // 한도를 다르게 둔다. checks(점검 순서)도 이미 사이트가 검증한 절차이니
      // AI가 새로 지어내지 않고 이를 바탕으로 우선순위만 정리하도록 함께 전달한다.
      const causeLimit = (type) => (type === "log" ? 8 : 4);
      const checkLimit = (type) => (type === "log" ? 6 : 4);
      const biosGuard = powerOffEvident();
      const sections = ["symptom", "code", "event", "log", "minidump", "ai"].map((type) => {
        const group = items.filter((item) => item.type === type);
        if (!group.length) return "";
        const lines = group.map((item) => {
          const timeLabel = item.time || item.timeStart ? ` [발생 시각: ${formatSessionTime(item.time || item.timeStart)}]` : "";
          const causeLabel = item.causes?.length ? ` (원인: ${item.causes.slice(0, causeLimit(type)).join(" / ")})` : "";
          const checkLabel = item.checks?.length ? ` (이미 확인된 점검 절차: ${item.checks.slice(0, checkLimit(type)).map((c) => (biosGuard ? guardBiosText(c) : c)).join(" / ")})` : "";
          const evidenceJson = item.evidence ? JSON.stringify(summarizeEvidenceForPrompt(item.evidence)) : "";
          const evidenceLabel = evidenceJson ? ` (추출된 분석 데이터: ${evidenceJson.slice(0, 12000)}${evidenceJson.length > 12000 ? "…(요약 한도 초과)" : ""})` : "";
          return `- ${item.title}: ${item.summary}${timeLabel}${causeLabel}${checkLabel}${evidenceLabel}`;
        });
        return `[선택한 ${typeLabelLookup[type]}]\n${lines.join("\n")}`;
      }).filter(Boolean);
      const swapSection = buildSwapSection();
      return [
        "다음은 사용자가 진단 과정에서 모은 정보입니다. 전부 같은 PC에서 발생한 문제일 가능성이 높습니다.",
        "각 항목의 '이미 확인된 점검 절차'는 사이트가 이미 검증한 점검 방법이니 새로 지어내지 말고, 이를 바탕으로 어떤 원인일 때 어떤 순서로 확인하면 되는지 우선순위를 정리하세요.",
        "이벤트 뷰어 자료가 있으면 이벤트의 발생 시각과 ID를 1차 기준으로 삼고, HWiNFO 로그는 해당 시각 전후의 온도·전력·팬·사용률을 확인하는 보조 근거로만 해석하세요.",
        "이들을 종합하여 '점검 우선순위' 제목 아래 1순위부터 번호를 붙여 후보를 제시하세요. 각 후보마다 근거 자료와 권장 점검을 표시하고, 시각이나 장치가 일치하는지 확인할 수 없으면 그 한계를 명시하세요. 유효한 근거가 부족하면 해당 순위를 만들지 마세요.",
        ...(items.some((item) => item.evidence?.kind === "timeline-report") ? ["'시간축 종합 리포트'는 HWiNFO·이벤트 로그·덤프를 같은 시각으로 겹쳐 사건 직전 온도·전압을 확인한 결과입니다. 사건별 판정(고온/전압 처짐/이상 없음)과 HWiNFO 기록이 사건 시각에 끊겼는지를 가장 강한 근거로 삼고, 근거가 없는 부분은 추측하지 말고 부족하다고 말해 주세요."] : []),
        ...(biosGuard ? ["이 PC는 저절로 꺼지는(전원이 끊기는) 기록·증상이 있습니다. BIOS 업데이트 도중 전원이 꺼지면 메인보드가 부팅되지 않을 수 있으니 BIOS 업데이트를 권하지 마세요. BIOS 설정 문제는 CMOS 초기화(기본값)로 확인하도록 안내하고, 업데이트는 꺼짐 원인을 해결한 뒤나 A/S 센터에서 하라고 쓰세요."] : []),
        "",
        ...swapSection,
        ...sections,
      ].join("\n");
    };
    const renderCombinedPriorities = (items) => {
      const findings = items.flatMap((item) => {
        const evidence = item.evidence || {};
        const candidates = [
          ...(evidence.diagnoses || []),
          ...(evidence.priorityCauses || []),
          ...(evidence.sessions || []).flatMap((session) => session.diagnoses || []),
        ];
        return candidates.map((candidate) => ({ ...candidate, source: item.title }));
      });
      const selected = new Map();
      rankDiagnosticFindings(findings).forEach((item) => {
        const key = item.title.trim().toLowerCase();
        if (!selected.has(key)) selected.set(key, { ...item, sources: new Set() });
        selected.get(key).sources.add(item.source);
      });
      const ranked = [...selected.values()].slice(0, 8);
      return `<section aria-label="로그 근거 기준 점검 우선순위">
        <h4>로그 근거 기준 점검 우선순위</h4>
        ${ranked.length ? `<p class="muted">담은 자료에서 이상으로 분류된 기록의 점검 순서입니다.</p><ol class="mini-list">${ranked.map((item, index) =>
          `<li><strong>${index + 1}순위 · ${escapeEventText(item.title)}</strong><p>${escapeEventText(item.detail || "")}</p><small>${escapeEventText([...item.sources].join(" · "))}</small></li>`).join("")}</ol>` : '<p class="muted">담은 자료에 순위를 정할 만한 측정·오류 근거가 부족합니다.</p>'}
      </section>`;
    };
    const buildBasketFallback = (items, reason) => {
      const causes = [...new Set(items.flatMap((item) => item.causes))];
      const checks = [...new Set(items.flatMap((item) => item.checks))];
      return `
        ${renderAiMissingNotice(reason || "AI 서비스에 연결할 수 없었습니다.")}
        <p class="muted">위 점검 순위는 담은 자료의 경고와 기록을 기준으로 계산했습니다. 아래는 각 자료에서 확인할 수 있는 원인과 점검 절차입니다.</p>
        ${causes.length ? `<p><strong>원인 후보(사이트 데이터 기준)</strong></p><ul>${causes.map((value) => `<li>${escapeEventText(value)}</li>`).join("")}</ul>` : ""}
        ${checks.length ? `<p><strong>점검·조치 항목(사이트 데이터 기준)</strong></p><ol>${checks.map((value) => `<li>${escapeEventText(value)}</li>`).join("")}</ol>` : ""}
      `;
    };
    // ── 분석 서버 규칙 판정(1단계 아래) ────────────────────────────────────────
    const verdictLi = (arr) => (arr || []).map((t) => `<li>${escapeEventText(t)}</li>`).join("");
    const renderVerdictStep = (v) => {
      const out = [`<p class="eyebrow">1단계 · 로그 규칙 판정 <span class="muted">(분석 서버)</span></p><h4 class="tl-v-headline" style="margin:.1rem 0 .3rem">${escapeEventText(v.headline || "")}</h4><p class="muted">근거 일치도: ${escapeEventText(v.confidence || "")} · ${(() => { const n = getSwapAnswers().length; return n ? `지금까지 답한 교체·검사 ${n}개 반영 · 새로 답한 내용은 3단계 최종 결과에서 반영합니다.` : "부품 교체·검사 답은 3단계 최종 결과에서 반영합니다."; })()}</p>`];
      if (v.biosWarning) out.push(`<div class="tl-v-warn" role="alert">⚠ ${escapeEventText(v.biosWarning)}</div>`);
      if (v.cpuVsBoard?.text) out.push(`<div class="tl-v-box"><p class="tl-v-title">CPU와 메인보드 중 어느 쪽?</p><p>${escapeEventText(v.cpuVsBoard.text)}</p></div>`);
      const scores = (v.scores || []).slice(0, 5);
      if (scores.length) out.push(`<p class="tl-v-sub">원인 후보별 점수 비중</p><ul class="mini-list">${scores.map((x) => `<li>${escapeEventText(x.title)} ${escapeEventText(x.share)}%</li>`).join("")}</ul><p class="muted">점수는 신호를 규칙으로 합산한 추정치이며 고장 확률이 아닙니다.</p>`);
      if ((v.steps || []).length) out.push(`<details><summary>점검 순서 (쉬운 것부터) ${v.steps.length}개</summary><ol class="mini-list">${verdictLi(v.steps)}</ol></details>`);
      if ((v.evidence || []).length) out.push(`<details><summary>판단 근거</summary><ul class="mini-list">${verdictLi(v.evidence)}</ul></details>`);
      if ((v.limitations || []).length) out.push(`<details><summary>이 판단의 한계</summary><ul class="mini-list">${verdictLi(v.limitations)}</ul></details>`);
      return `<section class="tl-verdict-card">${out.join("")}</section>`;
    };
    const runVerdictStep = () => {
      const host = basketRoot.querySelector("[data-verdict-step]");
      if (!host) return;
      if (!verdictFlow()) { host.innerHTML = ""; return; }
      host.innerHTML = '<section class="tl-verdict-card"><p class="eyebrow">1단계 · 로그 규칙 판정</p><p class="muted">분석 서버가 이벤트 로그·덤프로 의심 부품을 판정하는 중입니다… (큰 로그는 1분 정도 걸릴 수 있습니다)</p></section>';
      tlVerdictBridge.run(false).then((v) => {
        host.innerHTML = renderVerdictStep(v);
        if (v.powerOffFollowup?.questions?.length || v.biosWarning) showCheckStep(); // 2단계에 전원 꺼짐 추가 질문·BIOS 보류를 넣는다
      }).catch((error) => {
        host.innerHTML = `<section class="tl-verdict-card"><p class="eyebrow">1단계 · 로그 규칙 판정</p><p class="muted">분석 서버 판정을 받지 못했습니다: ${escapeEventText((error && error.message) || "연결 실패")}. AI 종합 분석과 아래 점검은 그대로 진행할 수 있습니다.</p></section>`;
      });
    };
    // 2단계: 분석 서버가 저절로 꺼진 종료를 찾으면 묻는 추가 질문(답은 3단계 판정에 반영).
    const renderPowerOffQuestions = () => {
      if (!verdictFlow()) return "";
      const f = tlVerdictBridge.verdict?.powerOffFollowup;
      if (!f || !(f.questions || []).length) return "";
      const po = tlVerdictBridge.po || {};
      const answered = f.questions.filter((q) => po[q.id]).length;
      return `<section class="diagnosis-checklist po-check" aria-labelledby="po-check-title">
          <div class="diagnosis-checklist-head"><div><p class="eyebrow">전원 꺼짐 추가 질문</p><h4 id="po-check-title">꺼질 때 상황</h4></div><span data-po-count>${answered}/${f.questions.length} 답함</span></div>
          <p class="muted">${escapeEventText(f.reason || "")} 답은 3단계 최종 결과의 판정에 반영됩니다.</p>
          ${f.questions.map((q) => `<div class="tl-po-q"><span>${escapeEventText(q.q)}</span><select data-po-key="${escapeEventText(q.id)}" aria-label="${escapeEventText(q.q)}"><option value="">선택 안 함</option>${(q.options || []).map(([val, label]) => `<option value="${escapeEventText(val)}"${po[q.id] === val ? " selected" : ""}>${escapeEventText(label)}</option>`).join("")}</select></div>`).join("")}
        </section>`;
    };
    const runCombinedAnalysis = async () => {
      const resultBox = basketRoot.querySelector("[data-basket-analysis-result]");
      const analysisItems = getAnalysisItems();
      if (!resultBox || !analysisItems.length) return;
      const priorityHtml = renderCombinedPriorities(analysisItems);
      // 종합 분석 다음 단계(2단계: 점검하고 체크하기). AI 답과 별도 칸이라 기다리는 동안에도 체크할 수 있다.
      // 다만 최종 결과 버튼은 종합 분석이 끝날 때까지 잠근다(AI가 한 번에 한 질문만 처리).
      combinedPending = true;
      showCheckStep();
      const finalBox = basketRoot.querySelector("[data-final-result]");
      if (finalBox) finalBox.innerHTML = "";
      finalAnalysisText = "";
      const stepHead = '<p class="eyebrow">1단계</p><h4 style="margin:.1rem 0 .5rem" tabindex="-1" data-step-one-title>종합 분석</h4>';
      const stepNext = basketRoot.querySelector("[data-step-next]");
      if (stepNext) stepNext.innerHTML = "";
      resultBox.innerHTML = `${stepHead}${priorityHtml}${aiProgressHtml("AI가 담은 항목을 종합해 분석하는 중입니다…")}`;
      const progress = startAiProgress(resultBox, 35);
      runVerdictStep();
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), AI_ASK_TIMEOUT_MS);
        const res = await fetch(`${AI_SERVICE_BASE_URL}/api/ask`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question: buildBasketPrompt(analysisItems) }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (!res.ok) throw new Error(`status ${res.status}`);
        const data = await res.json();
        if (data.answer) data.answer = cleanAiAnswer(data.answer);
        const answerHtml = data.answer
          ? renderMarkdownLite(data.answer)
          : buildBasketFallback(analysisItems, "AI가 종합 분석 결과를 만들지 못했습니다.");
        basketAnalysisText = data.answer || "[AI 분석 누락] AI가 종합 분석 결과를 만들지 못해 사이트 자체 오류 데이터베이스 기준으로 원인·점검 항목을 안내했습니다.";
        resultBox.innerHTML = `${stepHead}${priorityHtml}${answerHtml}${renderAiSources(data.sources)}`;
      } catch {
        basketAnalysisText = "[AI 분석 누락] AI 서비스에 연결할 수 없어 사이트 자체 오류 데이터베이스 기준으로 원인·점검 항목을 안내했습니다.";
        resultBox.innerHTML = stepHead + priorityHtml + buildBasketFallback(analysisItems, "AI 서비스에 연결할 수 없었습니다.");
      } finally {
        progress.stop();
        combinedPending = false;
        setFinalRunState();
        const againBtn = basketRoot.querySelector("[data-basket-analyze]");
        if (againBtn) { againBtn.textContent = "자료를 바꿨다면 다시 분석"; againBtn.classList.replace("primary", "secondary"); }
        if (stepNext) stepNext.innerHTML = `<div class="step-next" role="status"><p><strong>1단계 종합 분석이 끝났습니다. 다음: 2단계 점검하고 체크하기</strong><br><span class="muted">위 분석${verdictFlow() ? "과 로그 규칙 판정" : ""}을 보고 권장 점검을 해 본 뒤 체크하고, 부품 교체·검사 결과를 답하세요.</span></p><button type="button" class="btn primary code-button" data-goto-check>2단계로 이동 ↓</button></div>`;
        showAnalysisDone(resultBox);
      }
    };
    renderBasket();
    // 덤프 분석기에서 '이 결과로 종합진단 계속하기'로 넘어온 경우: 담긴 자료로 바로 종합 분석을 시작한다.
    try {
      if (sessionStorage.getItem("pc_diagnosis_autorun") === "1") {
        sessionStorage.removeItem("pc_diagnosis_autorun");
        if (basketItems.length) setTimeout(startCombinedNow, 0);
      }
    } catch { /* 저장소를 못 쓰면 예전처럼 '종합 분석하기'를 누르면 된다 */ }
    diagnosticRoot.addEventListener("change", (event) => {
      const poSelect = event.target.closest("[data-po-key]");
      if (poSelect) {
        tlVerdictBridge?.setPo(poSelect.dataset.poKey, poSelect.value);
        const f = tlVerdictBridge?.verdict?.powerOffFollowup;
        const count = basketRoot.querySelector("[data-po-count]");
        if (f && count) count.textContent = `${f.questions.filter((q) => tlVerdictBridge.po[q.id]).length}/${f.questions.length} 답함`;
        return;
      }
      const checklist = event.target.closest("[data-checklist-id]");
      if (checklist) {
        checklistState[checklist.dataset.checklistId] = checklist.checked;
        checklist.closest(".diagnosis-check-item")?.classList.toggle("is-checked", checklist.checked);
        const items = getChecklistItems();
        const completed = items.filter((entry) => checklistState[entry.id]).length;
        const progress = basketRoot.querySelector(".diagnosis-checklist-head > span");
        if (progress) progress.textContent = `${completed}/${items.length} 완료`;
        return;
      }
      const swapInput = event.target.closest("[data-swap-key],[data-swap-date]");
      if (swapInput) {
        const key = swapInput.dataset.swapKey || swapInput.dataset.swapDate;
        const cur = { ...(swapState[key] || {}) };
        if (swapInput.dataset.swapKey) cur.result = swapInput.value; else cur.date = swapInput.value;
        delete cur.from; // 여기서 고친 답은 덤프 분석기에서 가져온 답이 아니다
        if (cur.result) swapState[key] = cur; else delete swapState[key];
        // 같은 질문이 진단 카트와 종합 판단 두 곳에 있을 수 있어 둘 다 맞춘다.
        diagnosticRoot.querySelectorAll(`[data-swap-key="${key}"]`).forEach((radio) => {
          radio.checked = (radio.value || "") === (cur.result || "");
          radio.closest(".swap-opt")?.classList.toggle("is-on", radio.checked);
          radio.closest(".swap-row")?.classList.toggle("is-answered", !!cur.result);
        });
        diagnosticRoot.querySelectorAll(`[data-swap-date="${key}"]`).forEach((input) => { if (input !== swapInput) input.value = cur.date || ""; });
        const section = basketRoot.querySelector("[data-swap-check]");
        if (section && swapInput.dataset.swapKey) {
          // 선택 표시·답 개수·좁힌 후보만 새로 그린다(열어 둔 '더 보기'와 스크롤 위치 유지).
          const card = section.querySelector(`[data-swap-key="${key}"]`)?.closest(".part-card");
          const done = card?.querySelector(".part-done");
          if (done) done.textContent = `확인 ${card.querySelectorAll(".swap-row.is-answered").length}/${card.querySelectorAll(".swap-row").length}`;
          const count = section.querySelector(".diagnosis-checklist-head > span");
          if (count) count.textContent = `${getSwapAnswers().length}개 답함`;
        }
        return;
      }
      const sessionSelect = event.target.closest("[data-session-load]");
      if (sessionSelect?.value) loadDiagnosisSession(sessionSelect.value);
    });
    diagnosticRoot.addEventListener("click", (event) => {
      if (event.target.closest("[data-basket-add-all-events]")) {
        if (!lastEventBasketBundle?.events?.length) return;
        const events = lastEventBasketBundle.events;
        const occurrences = events.flatMap((item) => item.occurrences || []).sort();
        const bundleItem = {
          key: `event:batch:${Date.now()}`,
          type: "event",
          title: `이벤트 뷰어 전체 분석 · ${lastEventBasketBundle.eventTypes || events.length}종 ${lastEventBasketBundle.totalRecords || occurrences.length}건`,
          summary: `이벤트 뷰어에서 읽은 ${lastEventBasketBundle.totalRecords || occurrences.length}건의 기록을 원본·발생 시각·XML 세부값과 함께 묶었습니다.`,
          causes: events.slice(0, 20).map((item) => `${item.source || "원본 미상"} ${item.id || "ID 미상"} · ${item.repeatCount || 1}회`),
          checks: [
            "이벤트 뷰어 기록의 발생 시각을 기준으로 HWiNFO 온도·전력·팬 로그를 ±5분 범위에서 비교",
            "오류·치명적 이벤트와 반복 횟수가 높은 원본부터 점검",
            "같은 시간대의 WHEA·Display·Disk·Kernel-Power 이벤트가 함께 발생했는지 확인",
            "저장장치·전원·그래픽 관련 오류가 반복되면 중요한 파일을 먼저 백업",
          ],
          timeStart: occurrences[0] || "",
          timeEnd: occurrences[occurrences.length - 1] || "",
          evidence: lastEventBasketBundle,
        };
        openBasketConfirm(bundleItem);
        return;
      }
      if (event.target.closest("[data-basket-add-all-logs]")) {
        if (!lastLogBasketBundle?.sessions?.length) return;
        const { sessions, verdict } = lastLogBasketBundle;
        const starts = sessions.map((s) => s.startTime).filter(Boolean).sort();
        const ends = sessions.map((s) => s.endTime).filter(Boolean).sort();
        const hotCount = sessions.filter((s) => s.thermalFault).length;
        const normalCount = sessions.filter((s) => s.abruptNormalEnd).length;
        const bundleItem = {
          key: `log:batch:${Date.now()}`,
          type: "log",
          title: `하드웨어 로그 전체 분석 · ${sessions.length}개 세션`,
          summary: verdict || `업로드한 ${sessions.length}개 로그 세션을 함께 묶었습니다. 세션별 분석 결과는 각 세션의 요약을 참고하세요.`,
          causes: sessions.map((s) => `${s.file}: ${s.summary}`),
          checks: [
            "세션별 종료 직전 온도·전압 상태(고온 종료/정상 범위 종료)를 비교",
            "반복되는 경고·분석 결론이 있는 세션부터 우선 점검",
            "세션 간 간격이 짧다면 재현 조건이 동일한지 확인",
          ],
          timeStart: starts[0] || "",
          timeEnd: ends[ends.length - 1] || "",
          evidence: lastLogBasketBundle,
          tone: hotCount > 0 ? "danger" : (normalCount === sessions.length && sessions.length >= 2 ? "warning" : "neutral"),
        };
        openBasketConfirm(bundleItem, true);
        return;
      }
      const addBtn = event.target.closest("[data-basket-add]");
      if (addBtn) {
        try {
          const item = JSON.parse(addBtn.dataset.basketItem);
          if (item.type === "log" || !basketItems.some((existing) => existing.key === item.key))
            openBasketConfirm(item, item.type === "log");
        } catch {
          // Ignore malformed payloads.
        }
        return;
      }
      const removeBtn = event.target.closest("[data-basket-remove]");
      if (removeBtn) {
        basketItems = basketItems.filter((item) => item.key !== removeBtn.dataset.basketRemove);
        writeBasket(basketItems);
        renderBasket();
        return;
      }
      if (event.target.closest("[data-session-save]")) {
        setSessionStatus(saveCurrentSession());
        return;
      }
      if (event.target.closest("[data-session-export]")) {
        setSessionStatus(exportCurrentSession());
        return;
      }
      if (event.target.closest("[data-session-new]")) {
        openConfirmDialog({
          title: "새 진단 시작",
          message: "현재 카트와 체크 상태를 비우고 새 진단을 시작할까요? 저장한 결과는 유지됩니다.",
          okLabel: "새로 시작",
          onConfirm: resetDiagnosisSession,
        });
        return;
      }
      const timeApply = event.target.closest("[data-time-apply]");
      if (timeApply) {
        try {
          timeAnalysisScope = JSON.parse(timeApply.dataset.timeApply);
          renderBasket();
          setSessionStatus("같은 시간대 기록을 종합 분석 대상으로 적용했습니다.");
        } catch {
          setSessionStatus("시간대 묶음을 적용하지 못했습니다.");
        }
        return;
      }
      if (event.target.closest("[data-time-skip]")) {
        timeAnalysisScope = null;
        renderBasket();
        setSessionStatus("시간 통합 없이 전체 항목을 분석합니다.");
        return;
      }
      if (event.target.closest("[data-goto-check]")) {
        const step = basketRoot.querySelector("[data-check-step-section]");
        step?.scrollIntoView({ behavior: "smooth", block: "start" });
        basketRoot.querySelector("#check-step-title")?.focus({ preventScroll: true });
        return;
      }
      if (event.target.closest("[data-basket-analyze]")) {
        runCombinedAnalysis();
        return;
      }
      if (event.target.closest("[data-final-run]")) {
        if (combinedPending || finalPending) return;
        const checked = getChecklistItems().filter((item) => checklistState[item.id]).length;
        if (!checked && !getSwapAnswers().length && !window.confirm("체크한 점검과 답한 교체·검사가 없습니다. 이대로 최종 결과를 볼까요?")) return;
        runFinalResult();
        return;
      }
      if (event.target.closest("[data-confirm-ok]")) {
        pendingConfirmAction?.();
        closeConfirmDialog();
        return;
      }
      if (event.target.closest("[data-confirm-cancel]") || event.target === confirmOverlay) {
        closeConfirmDialog();
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && confirmOverlay && !confirmOverlay.hidden) {
        closeConfirmDialog();
      }
    });

    codeInput.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        renderCodeResult(codeInput.value);
        suggestionsBox.hidden = true;
      }
      if (event.key === "Escape") {
        suggestionsBox.hidden = true;
      }
    });
    const xBtn = diagnosticRoot.querySelector("[data-code-input-x]");
    const syncX = () => { if (xBtn) xBtn.hidden = !codeInput.value; };
    codeInput.addEventListener("input", () => {
      renderSuggestions(codeInput.value);
      syncX();
    });
    xBtn?.addEventListener("click", () => {
      codeInput.value = "";
      suggestionsBox.hidden = true;
      suggestionsBox.innerHTML = "";
      syncX();
      codeInput.focus();
    });
    diagnosticRoot.querySelectorAll("[data-quick-code]").forEach((chip) => chip.addEventListener("click", () => {
      codeInput.value = chip.dataset.quickCode;
      suggestionsBox.hidden = true;
      renderCodeResult(codeInput.value);
      syncX();
    }));
    codeInput.addEventListener("focus", () => {
      renderSuggestions(codeInput.value);
    });
    let selectedLogFormat = "";
    const logFormatInfo = {
      dxdiag: { label: "dxdiag", extensions: ["txt", "log"], accept: ".txt,.log,text/plain" },
      msinfo32: { label: "msinfo32", extensions: ["txt", "log"], accept: ".txt,.log,text/plain" },
      crystaldiskinfo: { label: "CrystalDiskInfo", extensions: ["txt", "log"], accept: ".txt,.log,text/plain" },
      hwinfo: { label: "HWiNFO", extensions: ["csv", "txt", "log"], accept: ".csv,.txt,.log,text/csv,text/plain" },
    };
    const focusLogFormatPicker = () => {
      if (!logFormatPicker) return;
      logFormatPicker.scrollIntoView({ behavior: "smooth", block: "center" });
      logFormatPicker.classList.add("is-highlight");
      const firstButton = logFormatPicker.querySelector("[data-log-format]");
      if (firstButton) firstButton.focus({ preventScroll: true });
      setTimeout(() => logFormatPicker.classList.remove("is-highlight"), 1600);
    };
    const showLogFileError = (message) => {
      logResult.innerHTML = `<div class="log-alert log-alert--medium"><strong>파일 형식을 확인해 주세요</strong><p>${escapeEventText(message)}</p></div>`;
    };
    const isCompatibleLogFile = (file) => {
      if (!selectedLogFormat) return true;
      const info = logFormatInfo[selectedLogFormat];
      const extension = String(file.name || "").split(".").pop().toLowerCase();
      return info.extensions.includes(extension);
    };
    // HWiNFO를 한글 Windows에서 CSV로 로깅하면, "성능 제한 사유(Yes/No)" 같은
    // 일부 텍스트 값만 시스템 로캘(CP949/windows-949)로 저장되고 나머지는
    // UTF-8로 저장되는 경우가 있다(HWiNFO 자체의 알려진 인코딩 버그). 이런
    // 파일은 단일 인코딩으로는 절대 깨끗하게 디코딩되지 않는다 — UTF-8로
    // 읽으면 CP949 구간이 치환 문자로 깨지고, CP949로 읽으면 반대로 UTF-8
    // 한글 헤더가 깨진다. 그래서 UTF-8로 유효한 구간은 그대로 UTF-8로, 그
    // 사이에 낀 UTF-8로 무효한 바이트 구간만 CP949로 디코딩해 이어붙인다.
    const decodeMixedUtf8Cp949 = (buffer) => {
      try {
        const utf8Decoder = new TextDecoder("utf-8", { fatal: true });
        const fallbackDecoder = new TextDecoder("windows-949");
        const bytes = new Uint8Array(buffer);
        const len = bytes.length;
        const utf8SeqLen = (b) => {
          if (b < 0x80) return 1;
          if ((b & 0xE0) === 0xC0) return 2;
          if ((b & 0xF0) === 0xE0) return 3;
          if ((b & 0xF8) === 0xF0) return 4;
          return -1;
        };
        const isValidUtf8Seq = (start, seqLen) => {
          if (start + seqLen > len) return false;
          for (let k = 1; k < seqLen; k += 1) {
            if ((bytes[start + k] & 0xC0) !== 0x80) return false;
          }
          return true;
        };
        const parts = [];
        let runStart = 0;
        let i = 0;
        let hadInvalidRun = false;
        while (i < len) {
          const seqLen = utf8SeqLen(bytes[i]);
          if (seqLen === -1 || !isValidUtf8Seq(i, seqLen)) {
            hadInvalidRun = true;
            if (i > runStart) parts.push(utf8Decoder.decode(bytes.subarray(runStart, i)));
            // 무효 구간은 다음 ASCII 바이트(쉼표 등 구분자)가 나올 때까지로
            // 본다. CP949 바이트 중간에 우연히 "유효해 보이는" UTF-8 2바이트
            // 패턴이 섞여 있을 수 있어서, 그런 패턴만으로 구간을 끊으면
            // "아니요" 같은 6바이트 값의 중간에서 잘못 끊기는 문제가 있었다.
            let j = i + 1;
            while (j < len && bytes[j] >= 0x80) {
              j += 1;
            }
            parts.push(fallbackDecoder.decode(bytes.subarray(i, j)));
            runStart = j;
            i = j;
          } else {
            i += seqLen;
          }
        }
        if (len > runStart) parts.push(utf8Decoder.decode(bytes.subarray(runStart, len)));
        return hadInvalidRun ? parts.join("") : null;
      } catch {
        return null;
      }
    };
    const decodeHardwareFile = async (file) => {
      const buffer = await file.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      const utf8Text = new TextDecoder("utf-8").decode(buffer);
      // 1) 유효한 UTF-8(순수 ASCII인 영문 로그 포함)이면 그대로 쓴다. 점수 경쟁으로
      //    인코딩을 고르면, 영문 로그를 windows-949로 읽을 때 BOM이나 "°C"의 바이트가
      //    우연히 한글 몇십 글자로 해석돼 점수가 올라가 잘못 뽑히는 문제가 있었다.
      if (!/�/.test(utf8Text) && !/\u0000/.test(utf8Text)) return utf8Text;
      // 2) UTF-16(BOM 또는 NUL이 섞인 파일)
      if ((bytes[0] === 0xFF && bytes[1] === 0xFE) || (bytes[0] === 0xFE && bytes[1] === 0xFF)) {
        return new TextDecoder(bytes[0] === 0xFE ? "utf-16be" : "utf-16le").decode(buffer);
      }
      if ((utf8Text.match(/\u0000/g) || []).length > 4) return new TextDecoder("utf-16le").decode(buffer);
      // 3) 남은 바이트 패턴으로 인코딩을 판정한다.
      //    - 유효한 UTF-8 다바이트 조각이 있으면: HWiNFO 한글판처럼 UTF-8 헤더 사이에
      //      CP949 값이 섞인 파일 → 혼합 복원
      //    - UTF-8 조각은 없고 한글 2바이트 쌍(KS X 1001)이 많으면: CP949로 저장된 파일
      //    - 그 외(고립된 °, µ 같은 바이트만 있음): 영문 Windows의 ANSI(windows-1252)
      // 2바이트 UTF-8처럼 보이는 조합은 CP949 한글(0xC0~0xC8 시작)에서도 우연히 생겨
      // 순수 CP949 파일을 혼합으로 오판하게 되므로, 한글이 UTF-8로 저장될 때의
      // 3바이트 조합(0xE0~0xEF)만 "UTF-8 조각"의 증거로 센다.
      let utf8Multi = 0;
      let hangulPairs = 0;
      for (let i = 0; i < bytes.length; i += 1) {
        const b = bytes[i];
        if (b < 0x80) continue;
        if ((b & 0xF0) === 0xE0 && i + 2 < bytes.length && (bytes[i + 1] & 0xC0) === 0x80 && (bytes[i + 2] & 0xC0) === 0x80) {
          utf8Multi += 1;
          i += 2;
        } else if (b >= 0xB0 && b <= 0xC8 && bytes[i + 1] >= 0xA1 && bytes[i + 1] <= 0xFE) {
          hangulPairs += 1;
          i += 1;
        }
      }
      if (utf8Multi >= 5) {
        const mixedDecoded = decodeMixedUtf8Cp949(buffer);
        if (mixedDecoded) return mixedDecoded;
      }
      if (hangulPairs >= 20) return new TextDecoder("windows-949").decode(buffer);
      return new TextDecoder("windows-1252").decode(buffer);
    };
    // 재부팅 때문에 로그가 여러 개로 쪼개진 경우(게임 중 3번 재부팅 → HWiNFO
    // 파일 3개), 파일 하나씩만 볼 수 있으면 "이게 우연인지 반복되는 고장인지"를
    // 사람이 일일이 대조해야 한다. 여러 파일을 한 번에 받아 세션별로 분석한 뒤
    // 시작·종료 시각, 세션 간 간격, 종료 직전 상태(정상/과열)를 나란히 비교해
    // 재현성 여부를 자동으로 보여준다.
    const renderMultiLogAnalysis = (items) => {
      const sessions = items.map(({ file, report }) => {
        const startMs = report.quality?.startTime ? new Date(report.quality.startTime).getTime() : null;
        const endMs = report.quality?.endTime ? new Date(report.quality.endTime).getTime() : null;
        // 진단 제목 문자열을 그대로 비교하면 문구만 바뀌어도 연결이 깨지므로,
        // analyzeHardwareLog가 명시적으로 내려주는 boolean 플래그를 사용한다.
        const abruptNormal = report.abruptNormalEnd === true;
        const hot = report.thermalFault === true;
        return { file, report, startMs, endMs, abruptNormal, hot };
      }).sort((a, b) => (a.startMs ?? 0) - (b.startMs ?? 0));

      const fmt = (ms) => ms ? new Date(ms).toLocaleString("ko-KR", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "확인 불가";
      const allHwinfo = sessions.every((s) => s.report.source?.key === "hwinfo");
      const haveTimes = sessions.filter((s) => s.startMs && s.endMs);

      let summaryHtml = "";
      let verdict = "";
      if (allHwinfo && haveTimes.length >= 2) {
        const rows = sessions.map((s, i) => {
          const durationMin = s.startMs && s.endMs ? Math.round((s.endMs - s.startMs) / 60000) : null;
          const gapNote = i > 0 && sessions[i - 1].endMs && s.startMs
            ? ` · 이전 세션 종료 후 ${Math.round((s.startMs - sessions[i - 1].endMs) / 60000)}분 뒤 시작`
            : "";
          const endState = s.hot ? "종료 직전 고온" : s.abruptNormal ? "정상 범위에서 종료" : "판단 보류";
          return `<li><strong>세션 ${i + 1}</strong> (${escapeEventText(s.file.name)}) — ${fmt(s.startMs)} ~ ${fmt(s.endMs)}${durationMin !== null ? ` · 약 ${durationMin}분` : ""} · ${endState}${gapNote}</li>`;
        }).join("");
        const normalCount = sessions.filter((s) => s.abruptNormal).length;
        const hotCount = sessions.filter((s) => s.hot).length;
        if (normalCount === sessions.length && sessions.length >= 2) {
          verdict = `업로드한 ${sessions.length}개 세션 모두 온도·전압이 정상 범위인 채로 로그가 끊겼습니다. 우연이 아니라 반복되는 패턴이라는 뜻으로, 서서히 진행되는 발열보다 파워서플라이·전원 케이블·커넥터 접촉 불량 같은 "순간 전원 차단" 원인에 무게가 실립니다. 세션 길이가 짧은 경우(10분 내외)와 긴 경우(수 시간)에서 모두 발생했다면 특정 부하·발열 누적과 무관하다는 근거이기도 합니다.`;
        } else if (hotCount > 0 && normalCount > 0) {
          verdict = `세션마다 종료 직전 상태가 다릅니다(고온 종료 ${hotCount}회, 정상 범위 종료 ${normalCount}회). 한 가지 원인으로 단정하기보다 각 세션의 부하·게임·실행 시간대를 비교해, 발열 문제와 전원 문제가 섞여 있을 가능성을 확인하세요.`;
        } else {
          verdict = `세션별 종료 상태를 판단할 근거가 부족합니다. 각 세션의 개별 분석 결과를 아래에서 확인하세요.`;
        }
        summaryHtml = `
          <div class="log-alert log-alert--medium">
            <strong>다중 세션 비교 (${sessions.length}개 로그)</strong>
            <p>${verdict}</p>
            <ul class="mini-list" style="margin-top:.5rem">${rows}</ul>
          </div>
        `;
      } else {
        summaryHtml = `
          <div class="log-alert log-alert--low">
            <strong>다중 세션 비교</strong>
            <p>${sessions.length}개 파일을 각각 분석했습니다. ${allHwinfo ? "시간 정보를 읽지 못해 세션 간 비교는 생략합니다." : "HWiNFO 외의 형식이 섞여 있어 세션 비교 대신 개별 로그로만 분석합니다."}</p>
          </div>
        `;
      }

      // HWiNFO 로그가 정확히 2개면 수리 전후 비교로도 쓸 수 있게 수치 변화를 보여 준다.
      if (allHwinfo && haveTimes.length === 2 && sessions.length === 2 && sessions.every((s) => s.report.hwinfoRules)) {
        summaryHtml += window.ITSVC_HwinfoRules.renderCompare(sessions[0].report.hwinfoRules, sessions[1].report.hwinfoRules, { names: sessions.map((s) => s.file.name), intake: hwinfoIntake });
      }

      const individualHtml = sessions.map((s, i) => `
        <div style="margin-top:1.1rem;padding-top:1.1rem;border-top:1px solid var(--border)">
          <h4 style="margin:0 0 .5rem">${allHwinfo ? "세션" : "파일"} ${i + 1} · ${escapeEventText(s.file.name)}</h4>
          ${renderLogAnalysis(s.report, `${i + 1}-${s.file.name}`)}
        </div>
      `).join("");

      lastLogBasketBundle = {
        kind: "log-batch",
        sessions: sessions.map((s) => ({
          file: s.file.name,
          source: s.report.source?.label || "",
          summary: s.report.summary || "",
          startTime: s.startMs ? new Date(s.startMs).toISOString() : "",
          endTime: s.endMs ? new Date(s.endMs).toISOString() : "",
          abruptNormalEnd: s.abruptNormal,
          thermalFault: s.hot,
          alerts: (s.report.alerts || []).map((item) => `${item.title}: ${item.detail}`),
          diagnoses: (s.report.diagnoses || []).map((item) => `${item.title}: ${item.detail}`),
        })),
        verdict,
      };

      return summaryHtml + individualHtml + renderLogBatchButton();
    };
    const readAndRenderLogFile = async (file) => {
      if (!file) return;
      if (!isCompatibleLogFile(file)) {
        const info = logFormatInfo[selectedLogFormat];
        showLogFileError(`${info.label} 분석에는 ${info.extensions.map((extension) => `.${extension}`).join(", ")} 파일을 사용하세요. 다른 형식이라면 위에서 로그 종류를 먼저 바꾸세요.`);
        return;
      }
      currentHardwareLogMeta = { name: file.name, size: file.size, type: file.type };
      const text = await decodeHardwareFile(file);
      logInput.value = text;
      renderHardwareLog(text);
      if (lastLogReport && !lastLogReport.empty) showAnalysisDone(logResult);
    };
    const LOG_EXTENSIONS = ["csv", "txt", "log"];
    const hasLogExtension = (file) => LOG_EXTENSIONS.includes(String(file.name || "").split(".").pop().toLowerCase());
    // 파일 하나하나의 로그 종류를 내용으로 정한다. HWiNFO CSV는 첫 줄이 "Date,Time,..."이라
    // 이것으로 먼저 알아보고(다른 종류의 키워드가 센서 이름에 섞여 있어도 흔들리지 않게),
    // 나머지는 공용 판별기를 쓰되 판별하지 못하면 사용자가 고른 종류를 따른다.
    const pickLogFormat = (text) => {
      if (/^\s*"?(?:Date|날짜)"?\s*[,;\t]\s*"?(?:Time|시간)"?\s*[,;\t]/i.test(text.slice(0, 400))) return "hwinfo";
      const detected = detectHardwareLogSource(text);
      return detected.key !== "generic" ? detected.key : (selectedLogFormat || undefined);
    };
    const readAndRenderLogFiles = async (fileList) => {
      const files = Array.from(fileList || []).filter(Boolean);
      if (!files.length) return;
      if (files.length === 1) {
        await readAndRenderLogFile(files[0]);
        return;
      }
      const validFiles = files.filter(hasLogExtension);
      const rejected = files.filter((file) => !hasLogExtension(file));
      if (!validFiles.length) {
        showLogFileError("로그 분석에는 .csv, .txt, .log 파일을 사용하세요.");
        return;
      }
      if (validFiles.length === 1) {
        await readAndRenderLogFile(validFiles[0]);
        return;
      }
      // 파일이 여러 개면 textarea(단일 텍스트 입력)로는 표현이 안 되니 비우고
      // 안내만 남긴다. 각 파일은 analyzeHardwareLog를 그대로 재사용해 개별
      // 분석 정확도는 단일 파일 때와 동일하게 유지한다.
      logInput.value = "";
      currentHardwareLogMeta = null;
      logResult.innerHTML = `<p class="muted">${validFiles.length}개 파일을 분석하는 중입니다…</p>`;
      const items = [];
      for (const file of validFiles) {
        currentHardwareLogMeta = { name: file.name, size: file.size, type: file.type };
        const text = await decodeHardwareFile(file);
        const report = analyzeHardwareLog(text, pickLogFormat(text));
        items.push({ file, report });
      }
      currentHardwareLogMeta = null;
      const rejectedNote = rejected.length
        ? `<div class="log-alert log-alert--low"><strong>분석하지 않은 파일 ${rejected.length}개</strong><p>${rejected.map((file) => escapeEventText(file.name)).join(", ")} — .csv·.txt·.log 파일만 분석합니다.</p></div>`
        : "";
      logResult.innerHTML = rejectedNote + renderMultiLogAnalysis(items);
      logResult.insertAdjacentHTML("beforeend", renderFeedbackHtml("hwinfo"));
      items.slice(0, 5).forEach((item) => maybeSubmitLogSample(item.report));
      showAnalysisDone(logResult);
    };
    logInput.addEventListener("input", (event) => {
      currentHardwareLogMeta = null;
      renderHardwareLog(logInput.value);
      // 직접 타자 치는 중에는 띄우지 않고, 붙여넣기일 때만 알린다.
      if (event.inputType === "insertFromPaste" && lastLogReport && !lastLogReport.empty) showAnalysisDone(logResult);
    });
    logFileInput.addEventListener("change", async () => {
      await readAndRenderLogFiles(logFileInput.files);
    });
    logFileLabel.addEventListener("click", (event) => {
      if (selectedLogFormat) return;
      event.preventDefault();
      focusLogFormatPicker();
    });
    // 로그 종류를 선택하면 첨부 형식과 해당 분석 기준을 함께 바꾼다.
    diagnosticRoot.querySelectorAll("[data-log-format]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.logFormat;
        selectedLogFormat = key;
        const info = logFormatInfo[key];
        logFileInput.disabled = false;
        // 여러 종류의 로그(dxdiag+msinfo32+CrystalDiskInfo+HWiNFO)를 한 번에 고를 수 있도록 선택창은
        // 세 확장자를 모두 보여 준다. 여러 파일이면 파일마다 종류를 자동으로 판별한다.
        logFileInput.accept = ".csv,.txt,.log,text/csv,text/plain";
        logFileLabelText.textContent = `${info.label} 파일 첨부`;
        logFileLabel.classList.remove("is-disabled");
        logFileLabel.setAttribute("aria-disabled", "false");
        logSelectionStatus.textContent = `${info.label} 로그를 선택했습니다. ${info.extensions.map((extension) => `.${extension}`).join(", ")} 파일을 첨부하면 ${info.label} 전용 기준으로 분석합니다.`;
        diagnosticRoot.querySelectorAll("[data-log-format]").forEach((b) => {
          b.classList.toggle("is-active", b === btn);
          b.setAttribute("aria-pressed", b === btn ? "true" : "false");
        });
        // 이미 붙여넣은 텍스트가 있는 상태에서 로그 종류를 바꾸면, 바뀐 형식
        // 기준으로 즉시 다시 분석해 보여준다(형식만 바꾸고 재분석이 안 되는
        // 문제를 막기 위함).
        if (logInput.value.trim()) renderHardwareLog(logInput.value);
        const guide = diagnosticRoot.querySelector(`[data-log-guide="${key}"]`);
        if (!guide) return;
        guide.open = true;
        guide.scrollIntoView({ behavior: "smooth", block: "center" });
        guide.classList.add("is-highlight");
        setTimeout(() => guide.classList.remove("is-highlight"), 1600);
      });
    });

    logDrop.addEventListener("dragover", (event) => {
      event.preventDefault();
      logDrop.classList.add("dragover");
    });
    logDrop.addEventListener("dragleave", () => {
      logDrop.classList.remove("dragover");
    });
    logDrop.addEventListener("drop", async (event) => {
      event.preventDefault();
      logDrop.classList.remove("dragover");
      const files = event.dataTransfer && event.dataTransfer.files;
      if (!files || !files.length) return;
      if (!selectedLogFormat) {
        showLogFileError("파일을 첨부하기 전에 위에서 dxdiag, msinfo32, CrystalDiskInfo 또는 HWiNFO 중 하나를 선택하세요.");
        focusLogFormatPicker();
        return;
      }
      await readAndRenderLogFiles(files);
    });

    suggestionsBox.addEventListener("click", (event) => {
      const item = event.target.closest("[data-code-value]");
      if (!item) return;
      codeInput.value = item.dataset.codeValue;
      suggestionsBox.hidden = true;
      renderCodeResult(codeInput.value);
    });
    historyBox.addEventListener("click", (event) => {
      const item = event.target.closest("[data-code-value]");
      if (item) {
        codeInput.value = item.dataset.codeValue;
        suggestionsBox.hidden = true;
        renderCodeResult(codeInput.value);
        return;
      }
      if (event.target.closest("[data-history-clear]")) {
        openConfirmDialog({
          title: "최근 검색 비우기",
          message: "최근 검색한 오류 코드 목록이 모두 사라집니다. 비울까요?",
          okLabel: "비우기",
          onConfirm: () => {
            try {
              localStorage.removeItem(storageKey);
            } catch {
              // Ignore storage failures.
            }
            renderRecentHistory();
          },
        });
      }
    });

    diagnosticRoot.addEventListener("click", (event) => {
      const kindBtn = event.target.closest("[data-kind-key]");
      if (!kindBtn) return;
      selectedErrorKind = kindBtn.dataset.kindKey;
      refreshKindFilters();
      renderSuggestions(codeInput.value);
    });

    diagnosticRoot.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-symptom]");
      if (!btn) return;
      const symptom = data.symptoms.find((item) => item.id === btn.dataset.symptom);
      if (!symptom) return;
      selectedSymptomId = symptom.id;
      const box = diagnosticRoot.querySelector("[data-result-box]");
      box.innerHTML = `
        <p class="result-back-wrap"><button type="button" class="result-back" data-symptom-back>↑ 증상 목록으로</button></p>
        <h4>${symptom.title}</h4>
        ${symptom.overview ? `<p class="detail-overview">${symptom.overview}</p>` : ""}
        <p><strong>가능성 높은 원인</strong></p>
        <ul>${symptom.causes.map((value) => `<li>${value}</li>`).join("")}</ul>
        <p><strong>권장 점검 순서</strong></p>
        <ol>${symptom.checks.map((value) => `<li>${value}</li>`).join("")}</ol>
        <p><a href="${symptom.link}">자세한 가이드 열기</a></p>
        <div class="result-card-actions">
          ${buildAddToBasketButton({
            type: "symptom",
            key: symptom.id,
            title: symptom.title,
            summary: symptom.summary,
            causes: symptom.causes,
            checks: symptom.checks,
          })}
        </div>
        ${buildPowerInstabilityHints(symptom)}
      `;
      diagnosticRoot.querySelectorAll(".diag-card").forEach((card) => card.classList.toggle("active", card.dataset.symptom === symptom.id));
      // 결과 패널이 목록 아래로 쌓이는 화면(모바일 등)에서는 결과로 바로 이동한다.
      // 옆에 나란히 보이는 화면에서는 움직이지 않는다.
      const panel = box.closest(".result-panel") || box;
      const grid = diagnosticRoot.querySelector(".diag-grid");
      if (grid && panel.getBoundingClientRect().top >= grid.getBoundingClientRect().bottom - 8) {
        panel.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      }
    });
    diagnosticRoot.addEventListener("click", (event) => {
      if (!event.target.closest("[data-symptom-back]")) return;
      const target = diagnosticRoot.querySelector(".symptom-toolbar") || diagnosticRoot.querySelector(".diag-grid");
      target?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });

    // ── 미니덤프 분석 패널 ───────────────────────────────────────────
    (() => {
      const DMP_API = 'https://ai.itsvc.co.kr/api/minidump/analyze';
      const dropZone  = diagnosticRoot.querySelector('[data-dmp-drop]');
      const fileInput = diagnosticRoot.querySelector('[data-dmp-file]');
      const fileBtn   = diagnosticRoot.querySelector('[data-dmp-file-btn]');
      const resetBtn  = diagnosticRoot.querySelector('[data-dmp-reset]');
      const resultBox = diagnosticRoot.querySelector('[data-dmp-result]');
      if (!dropZone || !resultBox) return;

      const STOP_CODES = { '0x50': 'PAGE_FAULT_IN_NONPAGED_AREA', '0xd1': 'DRIVER_IRQL_NOT_LESS_OR_EQUAL', '0x116': 'VIDEO_TDR_FAILURE', '0x7e': 'SYSTEM_THREAD_EXCEPTION_NOT_HANDLED', '0x3b': 'SYSTEM_SERVICE_EXCEPTION', '0x124': 'WHEA_UNCORRECTABLE_ERROR', '0x133': 'DPC_WATCHDOG_VIOLATION', '0x24': 'NTFS_FILE_SYSTEM', '0xef': 'CRITICAL_PROCESS_DIED' };

      const setLoading = (on) => {
        resultBox.innerHTML = on
          ? '<p><span class="muted">🔍 덤프 파일을 분석하는 중입니다…</span></p>'
          : '';
      };

      const esc = (value) => String(value ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
      const fmtTime = (iso) => {
        const date = new Date(iso);
        return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("ko-KR");
      };
      // 서버 오류의 detail은 문자열일 수도, 객체({type, message})나 배열일 수도 있다.
      // 그대로 문자열로 바꾸면 "[object Object]"가 화면에 나온다.
      const errorText = (detail, fallback) => {
        if (!detail) return fallback;
        if (typeof detail === "string") return detail;
        if (Array.isArray(detail)) return detail.map((item) => item.msg || item.message || "").filter(Boolean).join(" ") || fallback;
        return detail.message || fallback;
      };

      const renderDmpCard = (d, fileName) => {
        const isApp = d.dumpKind === "application";
        const stopHex = d.stopCode ? `0x${d.stopCode.replace(/^0x/i, "").toUpperCase()}` : "";
        const stopName = d.stopCodeName || STOP_CODES[d.stopCode?.toLowerCase()] || "";
        const fault = d.faultingModule || "";
        const os = d.osBuild ? `Windows ${d.osBuild}` : "";
        const moduleCount = d.moduleCount || (d.modules || []).length;
        const chips = [
          os ? `<span class="log-focus-item">${esc(os)}</span>` : "",
          d.arch ? `<span class="log-focus-item">${esc(d.arch)}</span>` : "",
          d.dumpType ? `<span class="log-focus-item">${esc(d.dumpType)}</span>` : "",
          d.processName ? `<span class="log-focus-item">프로세스 ${esc(d.processName)}</span>` : "",
          moduleCount ? `<span class="log-focus-item">모듈 ${moduleCount}개</span>` : "",
          d.cpuCount ? `<span class="log-focus-item">CPU ${d.cpuCount}개</span>` : "",
        ].filter(Boolean).join("");

        let headHtml;
        if (isApp) {
          headHtml = `
            <div class="log-alert log-alert--medium">
              <strong>프로그램 크래시 덤프 · 예외 ${esc(d.exceptionCode || "?")}${d.exceptionName ? ` · ${esc(d.exceptionName)}` : ""}</strong>
              ${d.exceptionDesc ? `<p>${esc(d.exceptionDesc)}</p>` : ""}
              ${d.exceptionDetail ? `<p>${esc(d.exceptionDetail)}</p>` : ""}
              <p class="muted">BSOD(블루스크린) 덤프가 아니라 게임·앱이 스스로 종료되며 남긴 덤프라서 STOP 코드가 없습니다.</p>
            </div>`;
        } else if (d.stopCode) {
          headHtml = `
            <div class="log-alert log-alert--high">
              <strong>STOP 코드: ${esc(stopHex)}${stopName ? ` · ${esc(stopName)}` : ""}</strong>
              ${d.stopCodeDesc ? `<p>${esc(d.stopCodeDesc)}</p>` : ""}
              ${(d.paramNotes || []).map((note) => `<p>${esc(note)}</p>`).join("")}
            </div>`;
        } else {
          headHtml = `<div class="log-alert log-alert--medium"><strong>STOP 코드를 식별하지 못했습니다</strong><p>모듈 목록을 직접 확인하세요.</p></div>`;
        }

        const faultHtml = fault ? `
          <div class="log-alert log-alert--high" style="margin-top:.75rem">
            <strong>${isApp ? "예외가 발생한 모듈" : "원인 드라이버"}: <code>${esc(fault)}</code></strong>
            ${d.faultingModuleDesc ? `<p>${esc(d.faultingModuleDesc)}</p>` : ""}
            ${d.faultingModuleAction ? `<p style="margin-top:.3rem;font-weight:600">→ ${esc(d.faultingModuleAction)}</p>` : ""}
          </div>` : (d.faultingModuleNote ? `<p class="muted" style="margin-top:.6rem">${esc(d.faultingModuleNote)}</p>` : "");

        const facts = [
          d.crashTime ? `발생 시각: ${esc(fmtTime(d.crashTime))}` : "",
          typeof d.uptimeMinutes === "number" ? `부팅 후 ${esc(d.uptimeMinutes)}분 만에 발생` : "",
          d.stopParams && d.stopParams.length ? `STOP 매개변수: <code>${d.stopParams.map(esc).join(", ")}</code>` : "",
          d.gpuDrivers && d.gpuDrivers.length ? `로드된 그래픽 드라이버: ${d.gpuDrivers.map(esc).join(", ")}` : "",
        ].filter(Boolean);
        const factsHtml = facts.length ? `<ul class="mini-list log-mini-list" style="margin-top:.6rem">${facts.map((item) => `<li>${item}</li>`).join("")}</ul>` : "";

        const guideHref = d.stopCodeGuidePage || (d.stopCode ? { "0x116": "gpu-upgrade-guide.html", "0xef": "windows-bsod-critical-process.html" }[d.stopCode.toLowerCase()] : null);
        const guideHtml = guideHref ? `<div class="log-link-list" style="margin-top:.5rem"><a href="${esc(guideHref)}">이 STOP 코드 상세 가이드 보기</a></div>` : "";

        return `
          <div class="log-source log-source--high"><strong>${esc(fileName)}</strong><span>${isApp ? "프로그램 크래시 덤프" : "Windows 미니덤프"} · 서버 측 파싱</span></div>
          ${headHtml}
          ${faultHtml}
          ${factsHtml}
          ${chips ? `<div class="log-focus-list" style="margin-top:.5rem">${chips}</div>` : ""}
          ${guideHtml}`;
      };

      const renderDmpError = (msg) => {
        resultBox.innerHTML = `<div class="log-alert log-alert--medium"><strong>분석 실패</strong><p>${esc(msg)}</p></div>`;
        resetBtn.style.display = "";
      };

      // 여러 파일이면 같은 STOP 코드·드라이버가 반복되는지가 가장 중요한 정보라 표로 먼저 요약한다.
      const renderDmpBatch = (results, failures) => {
        const ok = results.filter((item) => item.data);
        const multi = results.length + failures.length > 1;
        let summaryHtml = "";
        if (multi) {
          const sorted = ok.slice().sort((x, y) => String(x.data.crashTime || "").localeCompare(String(y.data.crashTime || "")));
          const count = (pick) => {
            const map = new Map();
            ok.forEach(({ data }) => { const key = pick(data); if (key) map.set(key, (map.get(key) || 0) + 1); });
            return [...map.entries()].sort((x, y) => y[1] - x[1]);
          };
          const codes = count((data) => (data.stopCode ? `0x${data.stopCode.replace(/^0x/i, "").toUpperCase()}${data.stopCodeName ? ` ${data.stopCodeName}` : ""}` : data.exceptionCode ? `예외 ${data.exceptionCode}${data.exceptionName ? ` ${data.exceptionName}` : ""}` : ""));
          const faults = count((data) => data.faultingModule);
          const repeated = codes.filter(([, n]) => n > 1);
          const rows = sorted.map(({ name, data }) => `<tr><td>${esc(name)}</td><td>${data.crashTime ? esc(fmtTime(data.crashTime)) : "—"}</td><td>${esc(data.stopCode ? `0x${data.stopCode.replace(/^0x/i, "").toUpperCase()} ${data.stopCodeName || ""}` : data.exceptionCode ? `예외 ${data.exceptionCode} ${data.exceptionName || ""}` : "—")}</td><td>${typeof data.uptimeMinutes === "number" ? `${esc(data.uptimeMinutes)}분` : "—"}</td><td>${esc(data.faultingModule || (data.gpuDrivers && data.gpuDrivers.length ? `${data.gpuDrivers.join("/")} 드라이버 로드됨(원인 미특정)` : "—"))}</td></tr>`).join("");
          summaryHtml = `
            <div class="log-source log-source--high"><strong>덤프 ${ok.length}개 종합</strong><span>${failures.length ? `${failures.length}개는 분석하지 못함 · ` : ""}발생 시각순</span></div>
            ${repeated.length ? `<div class="log-alert log-alert--high"><strong>반복되는 오류</strong><p>${repeated.map(([label, n]) => `${esc(label)} ${n}회`).join(" · ")}${faults.filter(([, n]) => n > 1).length ? ` · 반복 지목 모듈: ${faults.filter(([, n]) => n > 1).map(([label, n]) => `${esc(label)} ${n}회`).join(", ")}` : ""}</p></div>` : `<p class="muted">같은 오류가 반복되지는 않았습니다.</p>`}
            <div style="overflow-x:auto"><table class="event-batch-table" style="width:100%;font-size:.82rem"><thead><tr><th>파일</th><th>발생 시각</th><th>오류</th><th>부팅 후</th><th>지목 모듈</th></tr></thead><tbody>${rows}</tbody></table></div>`;
        }
        const failHtml = failures.map(({ name, message }) => `<div class="log-alert log-alert--medium"><strong>${esc(name)} 분석 실패</strong><p>${esc(message)}</p></div>`).join("");
        const cards = results.filter((item) => item.data).map(({ name, data }) => multi ? `<details class="event-card-collapse"><summary><strong>${esc(name)}</strong></summary>${renderDmpCard(data, name)}</details>` : renderDmpCard(data, name)).join("");
        resultBox.innerHTML = `
          ${summaryHtml}
          ${failHtml}
          ${cards}
          <div class="result-card-actions" style="margin-top:.75rem">
            <a class="btn secondary code-button" href="minidump-analyzer.html" style="font-size:.8rem">이벤트 로그와 함께 종합 판정하기(상세 분석 페이지)</a>
          </div>`;
        resetBtn.style.display = "";
      };

      const analyzeOne = async (file) => {
        if (!file.name.toLowerCase().endsWith(".dmp")) return { name: file.name, error: ".dmp 파일이 아닙니다." };
        if (file.size > 64 * 1024 * 1024) return { name: file.name, error: "64 MB를 넘습니다. C:\\Windows\\Minidump\\ 폴더의 미니덤프를 사용하세요." };
        try {
          const fd = new FormData();
          fd.append("file", file, file.name);
          const res = await fetch(DMP_API, { method: "POST", body: fd });
          if (!res.ok) {
            const body = await res.json().catch(() => ({}));
            return { name: file.name, error: errorText(body.detail, `서버 오류 (HTTP ${res.status})`) };
          }
          return { name: file.name, data: await res.json() };
        } catch (e) {
          return { name: file.name, error: (e && e.message) || "서버에 연결할 수 없습니다." };
        }
      };

      const analyzeDmpFiles = async (fileList) => {
        const files = Array.from(fileList || []).filter(Boolean);
        if (!files.length) return;
        resetBtn.style.display = "none";
        const results = [];
        // 서버 부담을 줄이기 위해 두 개씩 동시에 보낸다.
        let next = 0;
        const worker = async () => {
          while (next < files.length) {
            const index = next++;
            resultBox.innerHTML = `<p><span class="muted">🔍 덤프 파일을 분석하는 중입니다… (${results.filter(Boolean).length}/${files.length})</span></p>`;
            results[index] = await analyzeOne(files[index]);
          }
        };
        await Promise.all([worker(), worker()]);
        const failures = results.filter((item) => item.error).map((item) => ({ name: item.name, message: item.error }));
        if (results.length === 1 && failures.length) { renderDmpError(failures[0].message); return; }
        renderDmpBatch(results, failures);
        showAnalysisDone(resultBox);
      };

      dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("drag-over"); });
      dropZone.addEventListener("dragleave", () => dropZone.classList.remove("drag-over"));
      dropZone.addEventListener("drop", (e) => { e.preventDefault(); dropZone.classList.remove("drag-over"); if (e.dataTransfer.files.length) analyzeDmpFiles(e.dataTransfer.files); });
      dropZone.addEventListener("click", () => fileInput.click());
      dropZone.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") fileInput.click(); });
      fileInput.addEventListener("change", () => { if (fileInput.files.length) analyzeDmpFiles(fileInput.files); });
      fileBtn.addEventListener("change", () => { if (fileBtn.files.length) analyzeDmpFiles(fileBtn.files); });
      resetBtn.addEventListener("click", () => {
        resultBox.innerHTML = "<p>덤프 파일을 선택하면 STOP 코드와 원인 드라이버가 표시됩니다.</p>";
        resetBtn.style.display = "none";
        fileInput.value = ""; fileBtn.value = "";
      });
    })();

    // ── 시간축 종합 리포트 ──────────────────────────────────────────────────────
    // HWiNFO 로그(온도·전력·전압) + 이벤트 로그(EVTX·텍스트·XML) + 덤프를 한 시간축에 겹쳐서,
    // "PC가 꺼지거나 블루스크린이 난 그 순간 부품 상태가 어땠는지"를 보여 준다. 각 자료를 따로 볼 때는
    // 보이지 않는, 시각이 겹쳐야만 나오는 근거를 만드는 것이 목적이다.
    // 시각 비교는 모두 브라우저의 시간대 기준이다(EVTX·덤프는 UTC로 기록되어 변환되고, HWiNFO는 PC 시각 그대로).
    (() => {
      const tlRoot = diagnosticRoot.querySelector("[data-timeline-report]");
      if (!tlRoot) return;
      const dropZone = tlRoot.querySelector("[data-timeline-drop]");
      const fileInput = tlRoot.querySelector("[data-timeline-file]");
      // DCOM 10016(권한 경고)처럼 거의 모든 PC에 반복해서 쌓이는 기록은 사건 원인 후보·요약에서 뺀다.
      // 같은 원본이라도 오류 수준(서비스 비정상 종료 등)은 남긴다. 이벤트 묶음 분석의 quiet 그룹과 같은 기준.
      const isRoutineGroup = (group) => (/DistributedCOM|^DCOM$/i.test(group.source) && String(group.id) === "10016")
        || (group.level >= 3 && NOISY_EVENT_SOURCE_PATTERN.test(group.source))
        || (group.level >= 3 && /DistributedCOM/i.test(group.source));
      // 파일별 처리 영수증. 상태는 색만이 아니라 기호·글자로도 구분한다.
      const RECEIPT_STATUS = { ok: ["✓", "성공", "#15803d"], partial: ["⚠", "부분 성공", "#b45309"], fail: ["✖", "실패", "#b91c1c"], skip: ["⏭", "건너뜀", "#6b7280"] };
      const renderReceipts = (receipts) => {
        if (!receipts || !receipts.length) return "";
        const count = (st) => receipts.filter((r) => r.status === st).length;
        const summary = ["ok", "partial", "fail", "skip"].filter((st) => count(st)).map((st) => `${RECEIPT_STATUS[st][1]} ${count(st)}`).join(" · ");
        const range = (r) => (Number.isFinite(r.startMs) ? (r.endMs && r.endMs !== r.startMs ? `${fmtFull(r.startMs)} ~ ${fmtFull(r.endMs)}` : fmtFull(r.startMs)) : "—");
        const rows = receipts.map((r) => {
          const [icon, label, color] = RECEIPT_STATUS[r.status] || RECEIPT_STATUS.fail;
          return `<tr><td>${esc(r.name)}<br><small class="muted">${esc(r.kind || "")}</small></td><td style="white-space:nowrap;color:${color};font-weight:600"><span aria-hidden="true">${icon}</span> ${label}</td><td>${esc(r.scope || "—")}</td><td>${r.excluded.length ? r.excluded.map(esc).join("<br>") : "—"}</td><td>${esc(range(r))}</td><td>${esc(r.where)}</td></tr>`;
        }).join("");
        const anyProblem = receipts.some((r) => r.status !== "ok");
        return `<details class="tl-receipts"${anyProblem ? " open" : ""}><summary><strong>파일별 처리 결과</strong> (${receipts.length}개 · ${esc(summary)})</summary>`
          + `<div style="overflow-x:auto"><table class="event-batch-table" style="width:100%;font-size:.84rem"><thead><tr><th scope="col">파일</th><th scope="col">상태</th><th scope="col">분석 범위</th><th scope="col">제외·참고</th><th scope="col">기간</th><th scope="col">처리 위치</th></tr></thead><tbody>${rows}</tbody></table></div>`
          + `<p class="muted" style="margin:.3rem 0 0">덤프(.dmp)만 분석 서버로 보내고 원본은 저장하지 않습니다. 이벤트 로그는 ‘다음 단계: 종합 분석·점검’으로 넘어갈 때만 서버로 보냅니다. 기간은 이 PC의 시각 그대로이며 시각 보정 전 값입니다.</p></details>`;
      };
      const offsetInput = tlRoot.querySelector("[data-timeline-offset]");
      const offsetMinInput = tlRoot.querySelector("[data-timeline-offset-min]");
      const resultBox = tlRoot.querySelector("[data-timeline-result]");
      const statusBox = tlRoot.querySelector("[data-timeline-status]");
      // 화면 읽기 프로그램에는 리포트 전체가 아니라 진행·완료·오류만 짧게 알린다(결과 상자는 aria-live 아님).
      const announce = (text) => { if (statusBox) { statusBox.textContent = ""; setTimeout(() => { statusBox.textContent = text; }, 50); } };
      const clearBtn = tlRoot.querySelector("[data-timeline-clear]");
      // ── Web Worker: EVTX 이진 파싱과 HWiNFO CSV 분석을 화면 스레드 밖에서 돌린다 ──
      // 같은 app-diagnostic-tool.js를 Worker 안에서 불러오면 document가 없어 파서만 돌려준다(파일 맨 앞쪽 참고).
      // 별도 파일 없이 Blob으로 만든다. Worker를 만들 수 없거나 실패하면 runInWorker가 null을 돌려주고, 호출한 쪽이 예전처럼 직접 처리한다.
      const diagScriptSrc = document.querySelector('script[src*="app-diagnostic-tool.js"]')?.src || "";
      // CPU 모델별 한계와 이상 패턴 규칙도 Worker에 함께 넣어, 화면에서 바로 분석할 때와 결과가 같게 한다.
      const workerScripts = ["cpu-temps.js", "hwinfo-rules.js"].map((name) => document.querySelector(`script[src*="${name}"]`)?.src).filter(Boolean).concat(diagScriptSrc);
      let parseWorker = null;
      let parseWorkerUrl = "";
      let workerBroken = !diagScriptSrc || typeof Worker === "undefined" || typeof Blob === "undefined";
      let workerSeq = 0;
      const workerJobs = new Map();
      let cancelRequested = false;
      let dumpAbort = null;
      const workerBoot = (srcs) => `self.window = self;
let api = null, bootError = "";
try { importScripts(...${JSON.stringify(srcs)}); api = self.__initDiagnosticTool({ data: {}, escapeEventText: (v) => String(v == null ? "" : v) }); } catch (e) { bootError = String((e && e.message) || e); }
self.onmessage = async (event) => {
  const { id, op, file, text, meta } = event.data || {};
  if (!api || !api.parseEvtxArrayBuffer) { self.postMessage({ id, error: bootError || "parser unavailable", broken: true }); return; }
  try {
    if (op === "evtx") {
      const parsed = api.parseEvtxArrayBuffer(await file.arrayBuffer());
      const total = parsed.records.length;
      const events = [];
      parsed.records.forEach((record, index) => {
        const ev = api.quickXmlEvent(record.xml, record.timeCreated);
        if (ev) { ev.rec = record.recordNumber; events.push(ev); }
        if (index % 1000 === 0) self.postMessage({ id, progress: { done: index, total } });
      });
      self.postMessage({ id, result: { events, records: total, errors: (parsed.errors || []).length } });
    } else if (op === "hwinfo") {
      api.setHardwareLogMeta(meta || null);
      let report;
      try { report = api.analyzeHardwareLog(text, "hwinfo"); } finally { api.setHardwareLogMeta(null); }
      self.postMessage({ id, result: report });
    } else {
      self.postMessage({ id, error: "unknown op" });
    }
  } catch (e) { self.postMessage({ id, error: String((e && e.message) || e) }); }
};`;
      const stopWorker = () => {
        if (parseWorker) { try { parseWorker.terminate(); } catch { /* 이미 종료됨 */ } }
        if (parseWorkerUrl) URL.revokeObjectURL(parseWorkerUrl);
        parseWorker = null;
        parseWorkerUrl = "";
      };
      const getWorker = () => {
        if (workerBroken) return null;
        if (parseWorker) return parseWorker;
        try {
          parseWorkerUrl = URL.createObjectURL(new Blob([workerBoot(workerScripts)], { type: "text/javascript" }));
          parseWorker = new Worker(parseWorkerUrl);
          parseWorker.onmessage = (event) => {
            const msg = event.data || {};
            const job = workerJobs.get(msg.id);
            if (!job) return;
            if (msg.progress) { job.onProgress?.(msg.progress); return; }
            workerJobs.delete(msg.id);
            if (msg.broken) { workerBroken = true; stopWorker(); }
            if (msg.error) job.reject(new Error(msg.error)); else job.resolve(msg.result);
          };
          parseWorker.onerror = (event) => {
            event.preventDefault?.();
            workerBroken = true;
            workerJobs.forEach((job) => job.reject(new Error("worker error")));
            workerJobs.clear();
            stopWorker();
          };
        } catch {
          workerBroken = true;
          stopWorker();
          return null;
        }
        return parseWorker;
      };
      // Worker 결과를 돌려준다. Worker를 못 쓰거나 Worker 안에서 실패하면 null(호출한 쪽이 직접 처리). 취소면 예외.
      const runInWorker = async (op, payload, onProgress) => {
        const worker = getWorker();
        if (!worker) return null;
        try {
          return await new Promise((resolve, reject) => {
            const id = ++workerSeq;
            workerJobs.set(id, { resolve, reject, onProgress });
            worker.postMessage({ id, op, ...payload });
          });
        } catch (error) {
          if (error?.cancelled || cancelRequested) throw Object.assign(new Error("취소"), { cancelled: true });
          return null;
        }
      };
      const cancelReading = () => {
        cancelRequested = true;
        stopWorker();
        workerJobs.forEach((job) => job.reject(Object.assign(new Error("취소"), { cancelled: true })));
        workerJobs.clear();
        dumpAbort?.abort();
      };
      const TL_DMP_API = "https://ai.itsvc.co.kr/api/minidump/analyze";
      const esc = (value) => escapeEventText(value);
      const MIN = 60000;
      const fmtClock = (ms, withDate) => new Date(ms).toLocaleString("ko-KR", withDate
        ? { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }
        : { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
      const fmtFull = (ms) => new Date(ms).toLocaleString("ko-KR", { year: "numeric", month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
      let model = null;
      let lastAnalysis = null;

      // ── 파일 읽기 ──────────────────────────────────────────────────────────
      const quickTextEvent = (block) => {
        if (/<Event[\s>]/i.test(block)) return quickXmlEvent(block, null);
        const fields = extractEventViewerFields(block);
        const time = parseSessionTime(fields.time);
        if (!fields.id || !time) return null;
        return { t: time.getTime(), id: String(fields.id), source: String(fields.source || ""), level: levelOf(fields.level), bugcheck: String(fields.bugcheckCode || "") };
      };
      const isHwinfoText = (text) => /^\s*"?(?:Date|날짜)"?\s*[,;\t]\s*"?(?:Time|시간)"?\s*[,;\t]/i.test(text.slice(0, 500));
      // 덤프는 서버로 올려 분석하는 네트워크 요청이라 파일마다 몇 초~십수 초가
      // 걸릴 수 있는데, 전부 끝날 때까지 "읽는 중입니다…" 문구가 그대로라 덤프가
      // 여러 개면(특히 EVTX와 함께) 화면이 멈춘 것처럼 보였다(실사용 화면에서
      // 발견). onProgress로 지금 몇 번째 파일을 처리 중인지 알려 호출한 쪽에서
      // 진행 상황을 보여줄 수 있게 한다.
      const readFiles = async (fileList, onProgress, onDetail) => {
        const files = Array.from(fileList || []).filter(Boolean);
        const next = { sessions: [], events: [], dumps: [], notes: [], receipts: [], sizes: { hwinfo: 0, events: 0, dumps: 0 } };
        // 파일별 처리 영수증: 무엇을 어디서(브라우저·서버) 얼마나 읽었고 무엇을 뺐는지 리포트 위에 표로 보여 준다.
        const BROWSER = "브라우저(전송 안 함)";
        for (const [fileIndex, file] of files.entries()) {
          const name = file.name || "파일";
          const ext = name.split(".").pop().toLowerCase();
          const eventsBefore = next.events.length;
          const receipt = { name, kind: "", status: "fail", scope: "", excluded: [], startMs: NaN, endMs: NaN, where: BROWSER };
          const fail = (why, status = "fail") => { receipt.status = status; receipt.excluded.push(why); next.notes.push(`${name}: ${why}`); };
          if (cancelRequested) { receipt.kind = ext ? ext.toUpperCase() : "파일"; receipt.where = "읽지 않음"; fail("분석을 취소함", "skip"); next.receipts[fileIndex] = receipt; continue; }
          onProgress?.(fileIndex + 1, files.length, name);
          try {
            if (ext === "dmp") {
              receipt.kind = "덤프(.dmp)";
              if (file.size > 64 * 1024 * 1024) { receipt.where = "전송 안 함"; fail("64MB를 넘어 건너뜀", "skip"); continue; }
              receipt.where = "분석 서버로 전송(원본 저장 안 함)";
              const form = new FormData();
              form.append("file", file, name);
              form.append("save_for_improvement", improveConsented("dump") ? "true" : "false");
              dumpAbort = new AbortController();
              const res = await fetch(TL_DMP_API, { method: "POST", body: form, signal: dumpAbort.signal }).finally(() => { dumpAbort = null; });
              if (!res.ok) {
                const body = await res.json().catch(() => ({}));
                const detail = body.detail;
                fail(typeof detail === "string" ? detail : detail?.message || `분석 서버 오류 (HTTP ${res.status})`);
                continue;
              }
              const data = await res.json();
              const t = data.crashTime ? Date.parse(data.crashTime) : NaN;
              if (Number.isNaN(t)) { receipt.scope = "분석됨"; fail("발생 시각을 읽지 못해 시간축에 올릴 수 없음", "partial"); continue; }
              next.dumps.push({ name, t, data, utc: hasExplicitZone(data.crashTime) });
              receipt.status = "ok";
              receipt.scope = `정지 코드 ${data.stopCode || "?"}${data.faultingModule ? ` · ${data.faultingModule}` : ""}`;
              receipt.startMs = t; receipt.endMs = t;
              next.sizes.dumps += 1;
            } else if (ext === "evtx") {
              receipt.kind = "이벤트 로그(.evtx)";
              receipt.where = "브라우저(다음 단계로 넘어갈 때만 서버로 전송)";
              if (file.size > 64 * 1024 * 1024) { fail("64MB를 넘어 건너뜀", "skip"); continue; }
              // 큰 EVTX는 화면이 멈추지 않도록 Web Worker에서 해석한다. Worker를 못 쓰면 예전처럼 여기서 처리한다.
              let parsedEvtx = await runInWorker("evtx", { file }, (p) => onDetail?.(`이벤트 해석 중 ${p.done.toLocaleString()} / ${p.total.toLocaleString()}건`, p.total ? p.done / p.total : 0));
              if (!parsedEvtx) {
                const parsed = parseEvtxArrayBuffer(await file.arrayBuffer());
                const events = [];
                parsed.records.forEach((record) => {
                  const event = quickXmlEvent(record.xml, record.timeCreated);
                  if (event) { event.rec = record.recordNumber; events.push(event); }
                });
                parsedEvtx = { events, records: parsed.records.length, errors: parsed.errors?.length || 0 };
              }
              const added = parsedEvtx.events.length;
              parsedEvtx.events.forEach((event) => next.events.push(event));
              if (!added) fail("이벤트를 읽지 못함");
              else {
                receipt.status = "ok";
                const unread = parsedEvtx.records - added + parsedEvtx.errors;
                if (unread > 0) { receipt.status = "partial"; receipt.excluded.push(`인식하지 못한 기록 ${unread.toLocaleString()}건`); }
              }
              next.sizes.events += added;
            } else if (["csv", "txt", "log", "xml"].includes(ext)) {
              const maxMiB = timelineLogLimitMiB(ext);
              receipt.kind = ext === "csv" ? "CSV" : "텍스트 로그";
              if (file.size > maxMiB * 1024 * 1024) { fail(`${maxMiB} MiB를 넘어 건너뜀. 오류 전후 구간을 별도 파일로 기록해 분석하세요.`, "skip"); continue; }
              const text = await decodeHardwareFile(file);
              if (isHwinfoText(text)) {
                onDetail?.("센서 기록 분석 중", 0.3);
                const meta = { name, size: file.size, type: file.type };
                let report = await runInWorker("hwinfo", { text, meta });
                if (!report) {
                  currentHardwareLogMeta = meta;
                  report = analyzeHardwareLog(text, "hwinfo");
                  currentHardwareLogMeta = null;
                }
                receipt.kind = "HWiNFO 센서 로그";
                if (!report.timeline) { fail("시간 열을 읽지 못해 시간축에 올릴 수 없음"); continue; }
                next.sessions.push({ name, report });
                const q = report.quality || {};
                receipt.status = "ok";
                receipt.scope = `${(q.acceptedRows || 0).toLocaleString()}/${(q.dataRows || 0).toLocaleString()}행`;
                if (q.droppedRows) { receipt.status = "partial"; receipt.excluded.push(`열 수가 모자란 행 ${q.droppedRows.toLocaleString()}개`); }
                if (q.columnChange) {
                  receipt.status = "partial";
                  const cc = q.columnChange;
                  receipt.excluded.push(`${cc.atText ? `${cc.atText}부터 ` : ""}열 구조 변경(${cc.from}→${cc.to}열)${cc.to > cc.from ? `, 새 센서 ${cc.to - cc.from}개 제외` : ""}`);
                }
                if (q.gapCount) receipt.excluded.push(`기록 공백 ${q.gapCount}곳(제외 아님, 참고)`);
                receipt.startMs = report.timeline.startMs; receipt.endMs = report.timeline.endMs;
                next.sizes.hwinfo += 1;
              } else {
                let added = 0;
                splitEventBlocks(text).forEach((block) => {
                  const event = quickTextEvent(block);
                  if (event) { next.events.push(event); added += 1; }
                });
                receipt.kind = "이벤트 텍스트";
                if (!added) fail(window.ITSVC_HwinfoRules?.detectWrongFile(text) || "HWiNFO 로그도 이벤트 기록도 아님(시간·ID를 읽지 못함)");
                else receipt.status = "ok";
                next.sizes.events += added;
              }
            } else {
              receipt.kind = ext ? `.${ext}` : "알 수 없음";
              receipt.where = "읽지 않음";
              fail("지원하지 않는 형식", "skip");
            }
          } catch (error) {
            if (cancelRequested || error?.cancelled) { cancelRequested = true; fail("분석을 취소함", "skip"); }
            else fail(`읽지 못함(${(error && error.message) || "오류"})`);
          } finally {
            next.receipts[fileIndex] = receipt;
          }
          for (let i = eventsBefore; i < next.events.length; i += 1) { next.events[i].file = fileIndex; next.events[i].fileName = name; }
        }
        // 같은 이벤트가 서로 다른 두 파일에 겹쳐 있을 때만 한 번으로 센다. 한 파일 안에서는 같은 시각·같은 ID의
        // 서로 다른 기록이 실제로 있으므로(예: 1초 안에 여러 번) 합치지 않는다.
        const firstFile = new Map();
        const dupByFile = {};
        next.events = next.events.filter((event) => {
          const key = `${event.t}|${event.source}|${event.id}|${event.rec ?? ""}`;
          if (!firstFile.has(key)) firstFile.set(key, event.file);
          const keep = firstFile.get(key) === event.file;
          if (!keep) dupByFile[event.file] = (dupByFile[event.file] || 0) + 1;
          return keep;
        }).sort((a, b) => a.t - b.t);
        // 이벤트 파일의 분석 범위·기간은 겹친 기록을 뺀 뒤에 센다.
        const perFile = {};
        next.events.forEach((event) => {
          const f = perFile[event.file] || (perFile[event.file] = { n: 0, min: Infinity, max: -Infinity });
          f.n += 1; if (event.t < f.min) f.min = event.t; if (event.t > f.max) f.max = event.t;
        });
        next.receipts.forEach((receipt, index) => {
          if (!receipt || !/이벤트/.test(receipt.kind) || receipt.status === "fail" || receipt.status === "skip") return;
          const f = perFile[index] || { n: 0 };
          receipt.scope = `이벤트 ${f.n.toLocaleString()}건`;
          if (f.n) { receipt.startMs = f.min; receipt.endMs = f.max; }
          if (dupByFile[index]) receipt.excluded.push(`다른 파일과 겹친 기록 ${dupByFile[index].toLocaleString()}건(한 번만 셈)`);
        });
        next.receipts = next.receipts.filter(Boolean);
        next.dumps.sort((a, b) => a.t - b.t);
        return next;
      };

      // ── 분석 ──────────────────────────────────────────────────────────────
      // @timeline-evidence:begin (timeline-evidence-check.cjs가 이 구간을 그대로 불러와 검사한다)
      const timelineLogLimitMiB = (extension) => /^(?:csv|log)$/i.test(extension) ? 64 : 40;
      const NEAR_MS = 90000; // 사건 직전에 끝난 로그를 "사건을 덮는 로그"로 채택하는 허용 간격(기존 값)
      const STALE_MS = 24 * 60 * MIN; // 이보다 오래 전에 끝난 로그는 "구간 밖"으로 본다
      const HEAT_KEYS = ["cpuTemp", "gpuTemp", "gpuHotspot", "vrmTemp", "diskTemp", "hddTemp", "chipsetTemp"];
      const RAIL_KEYS = ["psuMain12v", "psuMain5v", "gpu12vInput", "gpu8pinInput"];
      const bucketRange = (tl, from, to) => {
        const first = Math.max(0, Math.floor((from - tl.startMs) / tl.bucketMs));
        const last = Math.min(tl.count - 1, Math.floor((to - tl.startMs) / tl.bucketMs));
        return [first, last];
      };
      // 창(from~to)이 로그 끝 5분 안이면 원본 행 값(tail)으로, 아니면 버킷 값으로 계산한다.
      const tailIndexes = (tl, from, to) => {
        if (!tl.tail || !tl.tail.rel.length) return null;
        const abs = tl.tail.rel.map((r) => tl.endMs + r);
        if (from < abs[0]) return null;
        const picked = [];
        abs.forEach((t, i) => { if (t >= from && t <= to) picked.push(i); });
        return picked;
      };
      const seriesStat = (tl, key, from, to) => {
        const series = tl.series[key];
        if (!series) return null;
        const values = [];
        let lastAt = null; // 마지막 표본의 시각(원본 행이면 정확, 버킷이면 버킷 시작 시각)
        let lastAtKind = "";
        const picked = tailIndexes(tl, from, to);
        if (picked && tl.tail.series[key]) picked.forEach((i) => { const v = tl.tail.series[key][i]; if (v !== null && v !== undefined) { values.push(v); lastAt = tl.endMs + tl.tail.rel[i]; lastAtKind = "row"; } });
        else {
          const [first, last] = bucketRange(tl, from, to);
          for (let i = first; i <= last; i += 1) if (series.values[i] !== null && series.values[i] !== undefined) { values.push(series.values[i]); lastAt = tl.startMs + i * tl.bucketMs; lastAtKind = "bucket"; }
        }
        if (!values.length) return null;
        const lastValue = values[values.length - 1];
        const extreme = series.low ? Math.min(...values) : Math.max(...values);
        const [warn, crit] = series.thresholds || [];
        let level = "ok";
        if (warn !== undefined) {
          if (series.low) level = extreme <= crit ? "crit" : extreme <= warn ? "warn" : "ok";
          else level = extreme >= crit ? "crit" : extreme >= warn ? "warn" : "ok";
        }
        return { key, label: series.label, unit: series.unit, source: series.source, low: series.low, extreme, lastValue, level, warn, crit, samples: values.length, lastAt, lastAtKind, bucketMs: tl.bucketMs, min: Math.min(...values), max: Math.max(...values) };
      };
      const flagIn = (tl, kind, from, to) => {
        const picked = tailIndexes(tl, from, to);
        if (picked && tl.tail[kind]) return picked.some((i) => tl.tail[kind][i]);
        const [first, last] = bucketRange(tl, from, to);
        for (let i = first; i <= last; i += 1) if (tl[kind][i]) return true;
        return false;
      };
      const sourceIs = (event, pattern) => pattern.test(event.source);
      // 이벤트 뷰어 XML의 BugcheckCode는 10진수 문자열로 기록된다(예: 0x116 → "278").
      // 사이트의 다른 모든 곳(덤프 분석 결과, error-code-0x... 페이지)은 16진수
      // 표기를 쓰므로, 그대로 보여주면 "버그체크 278"처럼 찾아볼 수 없는 숫자가
      // 된다. 이미 0x 접두사나 16진 문자가 있으면 그대로 두고, 순수 숫자만 변환한다.
      const formatBugcheck = (raw) => {
        const trimmed = String(raw || "").trim();
        if (!trimmed || /^0x0*$|^0$/i.test(trimmed)) return "";
        if (/^0x[0-9a-f]+$/i.test(trimmed)) return trimmed.toLowerCase();
        if (/^\d+$/.test(trimmed)) return `0x${Number(trimmed).toString(16)}`;
        return trimmed;
      };

      // 재부팅 사건: Kernel-Power 41은 다음 부팅 때 기록되므로, 실제로 꺼진 순간은 "마지막으로 기록이 남은 시각 ~ 부팅 시각" 사이다.
      const findShutdownIncidents = (events) => {
        const incidents = [];
        const bootMarkers = events.filter((e) => (sourceIs(e, /kernel-general/i) && e.id === "12") || (sourceIs(e, /eventlog/i) && e.id === "6005"));
        events.filter((e) => sourceIs(e, /kernel-power/i) && e.id === "41").forEach((event) => {
          const nearBoot = bootMarkers.filter((m) => Math.abs(m.t - event.t) <= 3 * MIN).sort((a, b) => a.t - b.t)[0];
          const bootAt = nearBoot ? Math.min(nearBoot.t, event.t) : event.t;
          let lastLogged = null;
          for (let i = events.length - 1; i >= 0; i -= 1) {
            if (events[i].t < bootAt - 15000 && bootAt - events[i].t <= 24 * 60 * MIN) { lastLogged = events[i].t; break; }
          }
          const code = formatBugcheck(event.bugcheck);
          incidents.push({ kind: "shutdown", label: code ? `블루스크린 뒤 재부팅(버그체크 ${code})` : "예기치 않은 종료 뒤 재부팅(Kernel-Power 41)", from: lastLogged ?? bootAt - MIN, to: bootAt, loggedAt: event.t, exact: false, bugcheck: code });
        });
        return incidents;
      };

      const analyze = (data, offsetMs) => {
        const sessions = data.sessions.map((s) => {
          const timeline = s.report.timeline;
          const shift = timeline.absoluteTime ? 0 : offsetMs;
          return { ...s, shift, tl: { ...timeline, startMs: timeline.startMs + shift, endMs: timeline.endMs + shift } };
        });
        const incidents = [];
        data.dumps.forEach((dump) => incidents.push({ kind: "dump", label: dump.data.stopCode ? `블루스크린 덤프 ${String(dump.data.stopCode).replace(/^0x/i, "0x").toUpperCase().replace("0X", "0x")}${dump.data.stopCodeName ? ` ${dump.data.stopCodeName}` : ""}` : `프로그램 크래시 덤프${dump.data.exceptionName ? ` ${dump.data.exceptionName}` : ""}`, from: dump.t, to: dump.t, exact: true, dump }));
        findShutdownIncidents(data.events).forEach((incident) => {
          // 덤프와 같은 사건(10분 안)이면 덤프로 합친다.
          const twins = incidents.filter((other) => other.kind === "dump" && Math.abs(other.from - incident.to) <= 10 * MIN);
          const twin = twins[0];
          if (twin) { twin.merged = incident; twin.mergeCandidates = twins.length; return; }
          incidents.push(incident);
        });
        incidents.sort((a, b) => a.from - b.from);

        incidents.forEach((incident) => {
          incident.window = { from: incident.from - 5 * MIN, to: incident.to + 5 * MIN };
          incident.nearby = new Map();
          data.events.filter((e) => e.level <= 3 && e.t >= incident.window.from && e.t <= incident.window.to && !(sourceIs(e, /kernel-power/i) && e.id === "41")).forEach((e) => {
            const key = `${e.source}|${e.id}`;
            incident.nearby.set(key, { source: e.source, id: e.id, count: (incident.nearby.get(key)?.count || 0) + 1, level: Math.min(e.level, incident.nearby.get(key)?.level || 9) });
          });
          incident.nearby = [...incident.nearby.values()].sort((a, b) => a.level - b.level || b.count - a.count).slice(0, 6);
          // 근거 섹션용 원본 이벤트(공급자·ID·실제 시각·파일을 그대로 보존). 공급자가 다르면 같은 ID라도 별개 행이다.
          const windowEvents = data.events.filter((e) => e.level <= 3 && Number.isFinite(e.t) && e.t >= incident.window.from && e.t <= incident.window.to);
          incident.evidenceEventTotal = windowEvents.length;
          incident.evidenceEvents = windowEvents.slice(0, 40).map((e) => ({ t: e.t, source: e.source, id: e.id, level: e.level, fileName: e.fileName || "", rec: e.rec, utc: !!e.utc, rebootLogged: sourceIs(e, /kernel-power/i) && e.id === "41" }));
          // 세션별 커버리지 상태(센서 없음/구간 밖/사건 전 종료/값 없음/값 있음)
          incident.coverage = sessions.map((s) => ({ file: s.name, ...sessionCoverage(s, incident) }));
          // 이 사건을 덮는 HWiNFO 세션 찾기: 로그가 사건 구간의 끝을 지나 있거나, 사건 직전에 끝났으면 채택
          const coveringList = sessions.filter((s, i) => incident.coverage[i].reach);
          incident.hardwareSignals = [];
          if (coveringList.length === 1) {
            const session = coveringList[0];
            const observations = (session.report.hardwareSignals || []).flatMap((signal) =>
              signal.observations.map((point) => ({ ...point, t: point.t + session.shift, header: signal.header,
                source: signal.source, kind: signal.kind, file: session.name })));
            incident.hardwareSignals = observations.filter((point) => point.t >= incident.from - 5 * MIN && point.t <= incident.to)
              .sort((a, b) => b.t - a.t);
          }
          incident.hw = null;
          if (!coveringList.length) { incident.hwGap = sessions.length ? "range" : "none"; return; }
          // 덮는 로그가 둘 이상이면 어느 쪽이 맞는지 알 수 없으므로 임의로 첫 로그를 고르지 않는다.
          if (coveringList.length > 1) { incident.hwGap = "ambiguous"; incident.hwCandidates = coveringList.map((s) => s.name); return; }
          const covering = coveringList[0];
          const tl = covering.tl;
          const { preStart, preEnd, stats, supporting } = preStatsFor(tl, incident);
          const cleanStop = (covering.report.quality?.footerRows || 0) > 0;
          incident.hw = {
            file: covering.name, from: preStart, to: preEnd, stats, supporting, cleanStop,
            throttle: flagIn(tl, "throttle", preStart, preEnd), pmic: flagIn(tl, "pmic", preStart, preEnd),
            logEndedAtIncident: !cleanStop && tl.endMs >= incident.from - 90000 && tl.endMs <= incident.to + 90000,
            logEnd: tl.endMs,
          };
          const hot = stats.filter((s) => HEAT_KEYS.includes(s.key) && s.level !== "ok");
          const sag = stats.filter((s) => RAIL_KEYS.includes(s.key) && s.level !== "ok");
          incident.verdict = !stats.length && !incident.hw.throttle && !incident.hw.pmic ? "nodata" : hot.some((s) => s.level === "crit") || (hot.length && hot.some((s) => s.level === "warn") && incident.hw.throttle) ? "heat"
            : sag.length ? "voltage" : incident.hw.pmic ? "pmic" : incident.hw.throttle ? "throttle" : "clean";
        });

        // 이벤트 종류별로 "발생 시각의 온도"가 평소보다 높은지
        const heatKeyFor = (event) => (sourceIs(event, /display|nvlddmkm|livekernelevent|dxgkrnl/i) ? "gpuTemp" : sourceIs(event, /whea|kernel-power|kernel-processor/i) ? "cpuTemp" : sourceIs(event, /disk|stornvme|ntfs|storahci/i) ? "diskTemp" : null);
        const groups = new Map();
        data.events.filter((e) => e.level <= 3).forEach((e) => {
          const key = `${e.source}|${e.id}`;
          if (!groups.has(key)) groups.set(key, { source: e.source, id: e.id, times: [], level: e.level });
          groups.get(key).times.push(e.t);
        });
        const correlations = [];
        groups.forEach((group) => {
          const heatKey = heatKeyFor(group);
          if (!heatKey) return;
          const session = sessions.find((s) => s.tl.series[heatKey] && group.times.some((t) => t >= s.tl.startMs && t <= s.tl.endMs));
          if (!session) return;
          const series = session.tl.series[heatKey];
          const at = group.times.filter((t) => t >= session.tl.startMs && t <= session.tl.endMs).map((t) => series.values[Math.min(session.tl.count - 1, Math.floor((t - session.tl.startMs) / session.tl.bucketMs))]).filter((v) => v !== null && v !== undefined);
          const all = series.values.filter((v) => v !== null && v !== undefined);
          if (!at.length || !all.length) return;
          const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
          correlations.push({ group, label: series.label, unit: series.unit, atMean: mean(at), allMean: mean(all), n: at.length, total: group.times.length });
        });
        return { sessions, incidents, correlations, groups };
      };

      // 시간대 차이 감지: HWiNFO와 사건이 겹치지 않지만 정수 시간만큼 옮기면 겹치는 경우
      // 후보를 전부 모은다. 둘 이상이면 하나로 정할 수 없으므로 호출한 쪽이 모호함을 알려야 한다.
      // 이 함수는 어떤 보정도 적용하지 않는다(적용은 사용자가 버튼을 눌러 시간 보정 입력을 바꿀 때만).
      // 앵커 중 덤프 crashTime·EVTX 시각은 UTC가 명시된 경우 정확한 시각이고, Kernel-Power 41은 재부팅 때 기록된 시각이라 근사치다.
      const suggestOffsets = (data, offsetMs) => {
        const empty = { candidates: [], explicitUtcAnchors: 0, approxAnchors: 0 };
        const localSessions = data.sessions.filter((s) => !s.report.timeline.absoluteTime);
        if (!localSessions.length) return empty;
        const anchors = [
          ...data.dumps.map((d) => ({ t: d.t, utc: !!d.utc, approx: false })),
          ...data.events.filter((e) => /kernel-power/i.test(e.source) && e.id === "41").map((e) => ({ t: e.t, utc: !!e.utc, approx: true })),
        ].filter((a) => Number.isFinite(a.t));
        if (!anchors.length) return empty;
        const covers = (shiftMs) => localSessions.some((s) => anchors.some((a) => a.t >= s.report.timeline.startMs + shiftMs - 5 * MIN && a.t <= s.report.timeline.endMs + shiftMs + 5 * MIN));
        const base = { explicitUtcAnchors: anchors.filter((a) => a.utc && !a.approx).length, approxAnchors: anchors.filter((a) => a.approx).length };
        if (covers(offsetMs)) return { candidates: [], ...base };
        const candidates = [];
        for (let k = 1; k <= 14; k += 1) {
          for (const sign of [1, -1]) if (covers(sign * k * 60 * MIN)) candidates.push(sign * k);
        }
        return { candidates, ...base };
      };
      // 이전 호출부 호환: 후보가 정확히 하나일 때만 값을 돌려준다.
      const suggestOffset = (data, offsetMs) => {
        const { candidates } = suggestOffsets(data, offsetMs);
        return candidates.length === 1 ? candidates[0] : null;
      };

      // ── 근거 섹션 / 세션별 커버리지 ────────────────────────────────────────
      const fmtT = (ms) => (Number.isFinite(ms) ? fmtFull(ms) : "시각 정보 없음");
      const fmtGap = (ms) => {
        if (!Number.isFinite(ms)) return "알 수 없음";
        const s = Math.round(Math.abs(ms) / 1000);
        if (s < 60) return `${s}초`;
        if (s < 3600) return `${Math.floor(s / 60)}분 ${s % 60}초`;
        return `${Math.floor(s / 3600)}시간 ${Math.floor((s % 3600) / 60)}분`;
      };
      const preStatsFor = (tl, incident) => {
        const preEnd = Math.min(incident.to, tl.endMs);
        const preStart = Math.max(tl.startMs, preEnd - 2 * MIN);
        const primary = [...HEAT_KEYS, ...RAIL_KEYS, "cpuPower", "gpuPower"];
        const supporting = Object.keys(tl.series).filter((key) => !primary.includes(key));
        const read = (keys) => keys.map((key) => seriesStat(tl, key, preStart, preEnd)).filter(Boolean);
        return { preStart, preEnd, stats: read(primary), supporting: read(supporting) };
      };
      // 한 센서 로그(세션)가 한 사건에 대해 어떤 상태인지. reach=true이면 기존처럼 사건을 덮는 로그로 채택된다.
      const sessionCoverage = (s, incident) => {
        const tl = s.tl;
        if (![incident.from, incident.to, tl.startMs, tl.endMs].every(Number.isFinite)) return { state: "no-time", reach: false };
        if (tl.startMs > incident.to) return { state: "outside", side: "after", gapMs: tl.startMs - incident.to, reach: false };
        if (tl.endMs < incident.from) {
          const gapMs = incident.from - tl.endMs;
          if (gapMs > STALE_MS) return { state: "outside", side: "before", gapMs, reach: false };
          const reach = gapMs <= NEAR_MS;
          return { state: "ended-before", gapMs, lastSampleAt: tl.endMs, reach };
        }
        const readings = preStatsFor(tl, incident);
        const stats = readings.stats.concat(readings.supporting);
        if (!stats.length) return { state: "empty", reason: Object.keys(tl.series || {}).length ? "values" : "columns", reach: true, stats };
        return { state: "populated", reach: true, stats };
      };
      const COVERAGE_LABEL = {
        none: "센서 로그 없음", outside: "사건 구간 밖의 로그", "ended-before": "사건 전에 끝난 로그", empty: "센서 없음·값 없음",
        populated: "측정값 있음", ambiguous: "로그가 둘 이상이라 구분 불가", "no-time": "시각 정보 없음",
      };
      const coverageDetail = (c) => {
        if (c.state === "outside") return c.side === "after" ? `로그가 사건보다 ${fmtGap(c.gapMs)} 뒤에 시작합니다.` : `로그가 사건보다 ${fmtGap(c.gapMs)} 전에 끝났습니다(24시간 초과).`;
        if (c.state === "ended-before") return `로그 마지막 기록 ${fmtT(c.lastSampleAt)} · 사건 시작까지 ${fmtGap(c.gapMs)} 공백(측정).${c.reach ? "" : " 공백이 커서 사건 직전 값으로 쓰지 않습니다."}`;
        if (c.state === "empty") return c.reason === "columns" ? "이 로그에는 온도·전압·전력 센서 열이 없습니다." : "사건 직전 2분 구간에 값이 있는 센서가 없습니다.";
        if (c.state === "populated") return `${c.stats.length}개 센서 항목에 값이 있습니다.`;
        return "";
      };
      const sensorRows = (stats) => stats.map((s) => {
        const fmt = (v) => v.toFixed(s.unit === "V" ? 3 : 1);
        const at = s.lastAtKind === "bucket" ? `${fmtT(s.lastAt)} (≈${fmtGap(s.bucketMs)} 구간 시작 기준)` : fmtT(s.lastAt);
        return `<tr><td>${esc(s.label)}${s.source ? `<br><small class="muted">${esc(s.source)}</small>` : ""}</td><td>${esc(at)}</td><td>${esc(fmt(s.lastValue))}${esc(s.unit)}</td><td>${esc(fmt(s.min))}~${esc(fmt(s.max))}${esc(s.unit)}</td><td>${s.samples}</td></tr>`;
      }).join("");
      const sensorTable = (stats) => `<div style="overflow-x:auto"><table class="event-batch-table" style="width:100%;font-size:.84rem"><thead><tr><th>항목</th><th>마지막 표본 시각</th><th>마지막 값</th><th>구간 범위</th><th>표본 수</th></tr></thead><tbody>${sensorRows(stats)}</tbody></table></div>`;
      const fmtStop = (data) => (data.stopCode ? `${String(data.stopCode).replace(/^0x/i, "0x").toUpperCase().replace("0X", "0x")}${data.stopCodeName ? ` ${data.stopCodeName}` : ""}` : "");
      const LEVEL_NAME = { 1: "치명적", 2: "오류", 3: "경고", 4: "정보" };
      const hardwareSignalText = (point) => [fmtT(point.t), point.source, point.header,
        point.kind === "smart" ? "경고 관측" : `+${point.change} (누계 ${point.value})`, point.file].filter(Boolean).join(" · ");
      // 사실(기록·측정된 값)과 후보·해석을 따로 보여 준다. 이 안의 모든 사용자 유래 문자열은 esc를 거친다.
      const renderEvidenceSection = (incident, index, opts = {}) => {
        const facts = [];
        const dump = incident.dump;
        if (dump) {
          const stop = fmtStop(dump.data);
          facts.push(`덤프 파일 <strong>${esc(dump.name)}</strong> — ${stop ? `STOP 코드 <strong>${esc(stop)}</strong>` : "STOP 코드 없음(프로그램 크래시 덤프)"} · 기록 시각 ${esc(fmtT(dump.t))} · ${dump.utc ? "UTC 명시(브라우저 시간대로 변환)" : "시간대 표기 없음(브라우저 시간대로 해석)"}`);
          if (incident.mergeCandidates > 1) facts.push(`같은 시각대(±10분)에 덤프가 ${incident.mergeCandidates}개 있어 첫 덤프에 묶었습니다. 어느 덤프가 이 재부팅과 같은 사건인지는 확정하지 못했습니다.`);
        }
        const reboot = incident.merged || (incident.kind === "shutdown" ? incident : null);
        if (reboot) {
          facts.push(`Kernel-Power 41 기록 시각 ${esc(fmtT(reboot.loggedAt))} — 재부팅 뒤에 기록되는 이벤트라 전원이 끊긴 시각이 아닙니다.`);
          if (reboot.bugcheck) facts.push(`이벤트 기록의 BugcheckCode ${esc(reboot.bugcheck)}`);
          if (incident.kind === "shutdown") facts.push(`마지막 기록 ~ 재부팅 사이: ${esc(fmtT(incident.from))} ~ ${esc(fmtT(incident.to))} (실제 종료 시각은 이 사이 어딘가이며 알 수 없음)`);
        }
        const events = incident.evidenceEvents || [];
        const eventRows = events.map((e) => `<tr><td>${esc(fmtT(e.t))}</td><td>${esc(e.source || "공급자 미상")}</td><td>${esc(String(e.id))}</td><td>${esc(LEVEL_NAME[e.level] || "")}</td><td>${esc(e.fileName || "—")}${e.rec !== undefined ? ` #${esc(String(e.rec))}` : ""}${e.rebootLogged ? "<br><small class=\"muted\">재부팅 뒤 기록됨</small>" : ""}</td></tr>`).join("");
        const eventHtml = events.length
          ? `<details><summary>사건 ±5분 오류·경고 이벤트 ${incident.evidenceEventTotal}건 — 공급자·ID·기록 시각·원본 파일</summary><div style="overflow-x:auto"><table class="event-batch-table" style="width:100%;font-size:.84rem"><thead><tr><th>기록 시각</th><th>공급자</th><th>ID</th><th>수준</th><th>원본</th></tr></thead><tbody>${eventRows}</tbody></table></div>${incident.evidenceEventTotal > events.length ? `<p class="muted">앞의 ${events.length}건만 표시했습니다.</p>` : ""}</details>`
          : `<p class="muted">사건 ±5분 안에 오류·경고 이벤트 기록이 없습니다(이벤트 로그를 올리지 않았다면 이 결과는 "없음"이 아니라 "알 수 없음"입니다).</p>`;
        // 센서
        let sensorHtml;
        const cov = incident.coverage || [];
        if (!cov.length) sensorHtml = `<p>센서 로그(HWiNFO)를 올리지 않아 사건 직전 온도·전압 값이 없습니다.</p>`;
        else {
          const rows = cov.map((c) => `<tr><td>${esc(c.file)}</td><td><strong>${esc(COVERAGE_LABEL[c.state] || c.state)}</strong></td><td>${esc(coverageDetail(c))}</td></tr>`).join("");
          const amb = incident.hwGap === "ambiguous" ? `<p><strong>${esc(COVERAGE_LABEL.ambiguous)}:</strong> ${incident.hwCandidates.map(esc).join(", ")} — 어느 로그가 이 PC의 것인지 알 수 없어 판정에 쓰지 않았습니다.</p>` : "";
          const readings = incident.hw && (incident.hw.stats.length || incident.hw.supporting?.length)
            ? `<p>사건 직전 센서 표본(${esc(fmtT(incident.hw.from))} ~ ${esc(fmtT(incident.hw.to))}, 파일 ${esc(incident.hw.file)})</p>${incident.hw.stats.length ? sensorTable(incident.hw.stats) : ""}${incident.hw.supporting?.length ? `<details><summary>보조 측정값 ${incident.hw.supporting.length}개</summary>${sensorTable(incident.hw.supporting)}</details>` : ""}`
            : "";
          sensorHtml = `<div style="overflow-x:auto"><table class="event-batch-table" style="width:100%;font-size:.84rem"><thead><tr><th>센서 로그 파일</th><th>상태</th><th>내용</th></tr></thead><tbody>${rows}</tbody></table></div>${amb}${readings}`;
        }
        // 후보·해석: 사실이 아니며 시각이 가깝다는 이유로 부품을 지목하지 않는다.
        const cands = [];
        if (incident.hw && incident.verdict && incident.verdict !== "nodata" && opts.verdict && opts.verdict[incident.verdict]) cands.push(`센서 기준 후보: ${opts.verdict[incident.verdict][0]}`);
        if (incident.kind === "shutdown" || incident.merged) cands.push("재부팅 사건은 전원 공급·열·메모리·드라이버 등 여러 원인이 가능합니다. 이 자료만으로는 원인을 가릴 수 없습니다.");
        const chartLink = incident.hw ? ` <a href="#tl-chart-${index + 1}" data-tl-link>사건 주변 확대 그림으로 이동</a>` : "";
        const signals = incident.hardwareSignals || [];
        const signalHtml = signals.length ? `<details open><summary>사건 직전 SMART 경고·PCIe·WHEA 증가 (${signals.length}건)</summary><ul class="mini-list">${signals.slice(0, 20).map((point) => `<li>${esc(hardwareSignalText(point))}</li>`).join("")}</ul>${signals.length > 20 ? '<p class="muted">최근 20건을 표시합니다.</p>' : ""}</details>` : "";
        return `<div id="tl-ev-${index + 1}" data-tl-evidence><h5 style="margin:.6rem 0 .2rem">근거 자료 — 기록·측정된 사실${chartLink}</h5>${facts.length ? `<ul class="mini-list">${facts.map((f) => `<li>${f}</li>`).join("")}</ul>` : ""}${eventHtml}${sensorHtml}${signalHtml}<h5 style="margin:.6rem 0 .2rem">후보·해석 — 사실이 아닌 추정</h5>${cands.length ? `<ul class="mini-list">${cands.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : `<p class="muted">센서 근거가 없어 후보를 제시하지 않습니다.</p>`}<p class="muted">시각이 가깝다는 사실만으로 특정 부품을 고장으로 단정하지 않습니다. 교차 테스트로 확인하세요.</p></div>`;
      };
      const evidenceText = (incident) => {
        const lines = [];
        const dump = incident.dump;
        if (dump) lines.push(`  근거: 덤프 ${dump.name} STOP ${fmtStop(dump.data) || "없음"} (${fmtT(dump.t)})`);
        (incident.evidenceEvents || []).slice(0, 10).forEach((e) => lines.push(`  이벤트: ${e.source || "공급자 미상"} ${e.id} ${fmtT(e.t)}${e.fileName ? ` [${e.fileName}]` : ""}${e.rebootLogged ? " (재부팅 뒤 기록)" : ""}`));
        (incident.coverage || []).forEach((c) => lines.push(`  센서 ${c.file}: ${COVERAGE_LABEL[c.state] || c.state}${coverageDetail(c) ? ` — ${coverageDetail(c)}` : ""}`));
        (incident.hardwareSignals || []).slice(0, 20).forEach((point) => lines.push(`  상태 변화: ${hardwareSignalText(point)}`));
        (incident.hw?.supporting || []).forEach((stat) => lines.push(`  보조 측정: ${stat.label} ${stat.lastValue}${stat.unit} (${fmtT(stat.lastAt)})`));
        if (incident.hwGap === "ambiguous") lines.push(`  센서 로그 구분 불가: ${incident.hwCandidates.join(", ")}`);
        return lines;
      };
      const renderOffsetHint = (sug) => {
        const { candidates } = sug;
        if (!candidates.length) return "";
        const basis = sug.explicitUtcAnchors ? "덤프·이벤트 시각은 UTC가 명시되어 정확히 변환되었고, HWiNFO 시각은 시간대 표기가 없어 PC 현지 시각으로 해석했습니다." : "비교한 사건 시각 중 UTC가 명시된 것이 없거나 재부팅 이벤트(근사 시각)뿐입니다.";
        const fmtH = (h) => `${h > 0 ? "+" : ""}${h}시간`;
        const buttons = candidates.length <= 3 ? candidates.map((h) => `<button type="button" class="btn secondary code-button" data-timeline-apply-offset="${h}">${fmtH(h)} 보정해서 다시 분석</button>`).join(" ") : "";
        const lead = candidates.length === 1
          ? `PC 시간대가 브라우저와 다르다면 HWiNFO 시각을 ${fmtH(candidates[0])} 옮길 때 사건과 겹칩니다. 우연한 일치일 수 있으니 PC 시간대를 확인한 뒤 직접 적용하세요.`
          : candidates.length <= 3 ? `옮기면 겹치는 시간 후보가 ${candidates.length}개(${candidates.map(fmtH).join(", ")})라 하나로 정할 수 없습니다. PC 시간대를 확인해 맞는 것만 직접 적용하세요.`
            : `옮기면 겹치는 시간 후보가 ${candidates.length}개로 너무 많아 제안하지 않습니다. 위 '시각 보정·보고서·전송 설정'(펼쳐 두었습니다)의 시간 보정 칸에 직접 넣어 보세요.`;
        return `<div class="log-alert log-alert--medium" data-timeline-offset-hint><strong>HWiNFO 시각이 사건과 겹치지 않습니다(시간대 차이일 수도 있음)</strong><p>${esc(lead)}</p><p class="muted">${esc(basis)} 자동으로 적용하지 않았습니다.</p>${buttons ? `<p>${buttons}</p>` : ""}</div>`;
      };
      // @timeline-evidence:end

      // ── 그림(SVG) ─────────────────────────────────────────────────────────
      const LINE_COLORS = { cpuTemp: "#e5484d", gpuTemp: "#3e63dd", gpuHotspot: "#8e4ec6", vrmTemp: "#f76b15", diskTemp: "#12a594", hddTemp: "#a18072", chipsetTemp: "#978365" };
      const renderChart = (analysis, win, title) => {
        const W = 920;
        const left = 46;
        const right = 12;
        const plotW = W - left - right;
        const span = Math.max(win.to - win.from, 1);
        const x = (t) => left + ((t - win.from) / span) * plotW;
        const tempKeys = HEAT_KEYS.filter((key) => analysis.sessions.some((s) => s.tl.series[key]));
        const hasTemp = tempKeys.length > 0;
        let lo = Infinity;
        let hi = -Infinity;
        analysis.sessions.forEach((s) => tempKeys.forEach((key) => (s.tl.series[key]?.values || []).forEach((v, i) => {
          const t = s.tl.startMs + i * s.tl.bucketMs;
          if (v !== null && v !== undefined && t >= win.from && t <= win.to) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
        })));
        if (!Number.isFinite(lo)) { lo = 20; hi = 100; }
        lo = Math.floor((lo - 5) / 10) * 10;
        hi = Math.ceil((hi + 5) / 10) * 10;
        const tempTop = 22;
        const tempH = hasTemp ? 150 : 0;
        const y = (v) => tempTop + tempH - ((v - lo) / (hi - lo)) * tempH;
        const evTop = tempTop + tempH + (hasTemp ? 16 : 0);
        const evH = 46;
        const covTop = evTop + evH + 10;
        const H = covTop + 26;
        const parts = [];
        parts.push(`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}" style="width:100%;height:auto;display:block;background:var(--panel);border:1px solid var(--line);border-radius:10px">`);
        // 시간 눈금
        const ticks = 6;
        const dateFmt = span > 20 * 60 * MIN;
        for (let i = 0; i <= ticks; i += 1) {
          const t = win.from + (span * i) / ticks;
          parts.push(`<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${tempTop}" y2="${covTop + 14}" stroke="var(--line)" stroke-width="1" stroke-dasharray="2 4"/>`);
          parts.push(`<text x="${x(t).toFixed(1)}" y="${H - 4}" font-size="11" fill="var(--text-secondary)" text-anchor="${i === 0 ? "start" : i === ticks ? "end" : "middle"}">${esc(fmtClock(t, dateFmt))}</text>`);
        }
        if (hasTemp) {
          for (let v = lo; v <= hi; v += 10) {
            parts.push(`<line x1="${left}" x2="${W - right}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="var(--line)" stroke-width="1"/>`);
            parts.push(`<text x="${left - 6}" y="${(y(v) + 4).toFixed(1)}" font-size="11" fill="var(--text-secondary)" text-anchor="end">${v}°</text>`);
          }
          analysis.sessions.forEach((s) => tempKeys.forEach((key) => {
            const series = s.tl.series[key];
            if (!series) return;
            let path = "";
            let pen = false;
            series.values.forEach((v, i) => {
              const t = s.tl.startMs + i * s.tl.bucketMs;
              if (v === null || v === undefined || t < win.from - s.tl.bucketMs || t > win.to + s.tl.bucketMs) { pen = false; return; }
              path += `${pen ? "L" : "M"}${x(t).toFixed(1)} ${y(v).toFixed(1)} `;
              pen = true;
            });
            if (path) parts.push(`<path d="${path}" fill="none" stroke="${LINE_COLORS[key] || "#666"}" stroke-width="1.6" stroke-linejoin="round"><title>${esc(series.label)}${series.source ? ` · ${esc(series.source)}` : ""}</title></path>`);
          }));
        }
        // 이벤트 밀도(오류·치명적은 위, 경고는 아래)
        const bins = 120;
        const sev = new Array(bins).fill(0);
        const warn = new Array(bins).fill(0);
        analysis.allEvents.forEach((e) => {
          if (e.t < win.from || e.t > win.to || e.level > 3) return;
          const bin = Math.min(bins - 1, Math.floor(((e.t - win.from) / span) * bins));
          if (e.level <= 2) sev[bin] += 1; else warn[bin] += 1;
        });
        const binW = plotW / bins;
        const bar = (count) => Math.min(20, 4 + 3.2 * Math.log2(count + 1));
        for (let i = 0; i < bins; i += 1) {
          if (sev[i]) parts.push(`<rect x="${(left + i * binW).toFixed(1)}" y="${(evTop + 22 - bar(sev[i])).toFixed(1)}" width="${Math.max(binW - 0.6, 1.5).toFixed(1)}" height="${bar(sev[i]).toFixed(1)}" fill="#e5484d"><title>오류·치명적 이벤트 ${sev[i]}건 (${esc(fmtClock(win.from + (i * span) / bins, dateFmt))} 부근)</title></rect>`);
          if (warn[i]) parts.push(`<rect x="${(left + i * binW).toFixed(1)}" y="${(evTop + 24).toFixed(1)}" width="${Math.max(binW - 0.6, 1.5).toFixed(1)}" height="${(bar(warn[i]) * 0.9).toFixed(1)}" fill="#f5a524"><title>경고 이벤트 ${warn[i]}건 (${esc(fmtClock(win.from + (i * span) / bins, dateFmt))} 부근)</title></rect>`);
        }
        parts.push(`<text x="${left - 6}" y="${evTop + 16}" font-size="11" fill="var(--text-secondary)" text-anchor="end">오류</text>`);
        parts.push(`<text x="${left - 6}" y="${evTop + 38}" font-size="11" fill="var(--text-secondary)" text-anchor="end">경고</text>`);
        // HWiNFO 기록 범위
        analysis.sessions.forEach((s) => {
          const a = Math.max(x(s.tl.startMs), left);
          const b = Math.min(x(s.tl.endMs), W - right);
          if (b > a) parts.push(`<rect x="${a.toFixed(1)}" y="${covTop}" width="${(b - a).toFixed(1)}" height="10" rx="3" fill="#3e63dd" opacity="0.55"><title>HWiNFO 기록 ${esc(s.name)} (${esc(fmtFull(s.tl.startMs))} ~ ${esc(fmtFull(s.tl.endMs))})</title></rect>`);
        });
        parts.push(`<text x="${left - 6}" y="${covTop + 9}" font-size="11" fill="var(--text-secondary)" text-anchor="end">기록</text>`);
        // 사건선
        analysis.incidents.forEach((incident, index) => {
          const a = Math.max(win.from, Math.min(incident.from, win.to));
          const b = Math.max(win.from, Math.min(incident.to, win.to));
          const inside = incident.to >= win.from && incident.from <= win.to;
          if (!inside) return;
          if (b - a > 0) parts.push(`<rect x="${x(a).toFixed(1)}" y="${tempTop}" width="${Math.max(x(b) - x(a), 2).toFixed(1)}" height="${covTop + 14 - tempTop}" fill="#e5484d" opacity="0.10"/>`);
          parts.push(`<line x1="${x(incident.to).toFixed(1)}" x2="${x(incident.to).toFixed(1)}" y1="${tempTop - 4}" y2="${covTop + 14}" stroke="#e5484d" stroke-width="1.8"/>`);
          parts.push(`<text x="${x(incident.to).toFixed(1)}" y="${tempTop - 8}" font-size="11" font-weight="700" fill="#e5484d" text-anchor="middle">사건 ${index + 1}<title>${esc(incident.label)} · ${esc(fmtFull(incident.to))}</title></text>`);
        });
        parts.push("</svg>");
        const legend = tempKeys.map((key) => {
          const label = analysis.sessions.map((s) => s.tl.series[key]?.label).find(Boolean) || key;
          return `<span style="display:inline-flex;align-items:center;gap:.3rem;margin-right:.9rem"><i style="display:inline-block;width:14px;height:3px;background:${LINE_COLORS[key] || "#666"};border-radius:2px"></i>${esc(label)}</span>`;
        }).join("");
        return `<figure style="margin:.6rem 0 1rem"><figcaption style="font-weight:700;margin-bottom:.3rem">${esc(title)}</figcaption>${parts.join("")}<div class="muted" style="font-size:.82rem;margin-top:.3rem">${legend}<span style="margin-right:.9rem"><i style="display:inline-block;width:10px;height:10px;background:#e5484d;margin-right:.3rem"></i>오류·치명적 이벤트</span><span style="margin-right:.9rem"><i style="display:inline-block;width:10px;height:10px;background:#f5a524;margin-right:.3rem"></i>경고 이벤트</span><span><i style="display:inline-block;width:10px;height:10px;background:#3e63dd;opacity:.55;margin-right:.3rem"></i>HWiNFO 기록 구간</span></div></figure>`;
      };

      // ── 화면 ──────────────────────────────────────────────────────────────
      const LEVEL_BADGE = { ok: ["정상 범위", "#15803d"], warn: ["높음(주의)", "#b45309"], crit: ["기준 초과", "#b91c1c"] };
      const VERDICT = {
        nodata: ["사건 직전 센서 값이 없어 판단할 수 없습니다", "#6b7280", "로그는 사건 시각을 덮지만 온도·전압 센서 값이 비어 있습니다. HWiNFO 센서 선택을 확인하고 다시 기록해 보세요."],
        heat: ["종료 직전 고온이 확인됩니다", "#b91c1c", "사건 직전 2분 동안 온도가 기준을 넘었습니다. 발열(쿨러·써멀·통풍)을 1순위로 확인하세요."],
        voltage: ["종료 직전 전원 레일 전압이 처졌습니다", "#b91c1c", "사건 직전 12V·5V 등 전원 레일 전압이 규격 아래로 내려갔습니다. 파워서플라이·전원 케이블·커넥터를 우선 의심하세요."],
        pmic: ["메모리 전원부(PMIC) 이상 플래그가 있습니다", "#b91c1c", "RAM 전원 관리 칩이 전압 이상을 기록했습니다. 메모리 모듈과 XMP/EXPO 설정을 확인하세요."],
        throttle: ["전력·온도 제한(쓰로틀링)이 걸려 있었습니다", "#b45309", "사건 직전 성능 제한 플래그가 켜져 있었습니다. 열·전력 여유를 확인하세요."],
        clean: ["종료 직전 온도·전압·제한 플래그에 이상이 없습니다", "#15803d", "열이나 전압 처짐이 원인일 가능성은 낮습니다. 순간 전원 차단(PSU·케이블·콘센트), 메모리·PCIe 링크, 드라이버 쪽을 확인하세요. 단, 센서가 초 단위로 기록하지 못하는 아주 짧은 순간의 이상은 잡히지 않습니다."],
      };
      const statusRow = (stat) => {
        const [text, color] = LEVEL_BADGE[stat.level];
        const value = stat.low ? `최저 ${stat.extreme.toFixed(stat.unit === "V" ? 3 : 1)}${stat.unit}` : `최대 ${stat.extreme.toFixed(stat.unit === "V" ? 3 : 1)}${stat.unit}`;
        return `<tr><td>${esc(stat.label)}${stat.source ? `<br><small class="muted">${esc(stat.source)}</small>` : ""}</td><td>${esc(value)}</td><td>${esc(stat.lastValue.toFixed(stat.unit === "V" ? 3 : 1))}${esc(stat.unit)}</td><td style="color:${color};font-weight:700">${stat.warn === undefined ? "—" : text}</td></tr>`;
      };
      const buildText = (analysis, notes) => {
        const lines = ["[시간축 종합 리포트]"];
        lines.push(`HWiNFO 로그 ${analysis.sessions.length}개 · 이벤트 ${analysis.allEvents.length.toLocaleString()}건 · 덤프 ${analysis.dumps.length}개`);
        analysis.incidents.forEach((incident, i) => {
          lines.push("", `사건 ${i + 1}: ${incident.label} — ${incident.exact ? fmtFull(incident.to) : `${fmtFull(incident.from)} ~ ${fmtFull(incident.to)} 사이`}`);
          if (incident.hw) {
            lines.push(`  HWiNFO(${incident.hw.file}) 종료 직전 2분: ${incident.hw.stats.map((s) => `${s.label} ${s.low ? "최저" : "최대"} ${s.extreme}${s.unit}`).join(", ") || "값 없음"}`);
            lines.push(`  판단: ${VERDICT[incident.verdict][0]}`);
            if (incident.hw.logEndedAtIncident) lines.push("  HWiNFO 기록이 이 시각에 끊겼습니다(정상 종료 표식 없음).");
          } else lines.push(`  HWiNFO: ${incident.hwGap === "none" ? "올리지 않음" : incident.hwGap === "ambiguous" ? "덮는 로그가 둘 이상이라 구분할 수 없음" : "기록 범위 밖이라 비교할 수 없음"}`);
          evidenceText(incident).forEach((line) => lines.push(line));
          if (incident.nearby.length) lines.push(`  ±5분 이벤트: ${incident.nearby.map((n) => `${n.source} ${n.id} ${n.count}건`).join(", ")}`);
        });
        notes.forEach((note) => lines.push("", `※ ${note}`));
        return lines.join("\n");
      };

      // 사건이 많을 때 자세히 볼 사건 고르기: HWiNFO 기록과 겹친 사건 → 덤프가 있는 사건 → 최근 사건 순.
      // 사건 번호(no)는 시간 순서 그대로 두어 그림·근거·카트에서 같은 번호를 쓴다.
      const DETAIL_INCIDENTS = 12, OPEN_INCIDENTS = 3;
      const prioritizedIncidents = (analysis) => analysis.incidents
        .map((incident, i) => ({ incident, no: i + 1, rank: incident.hw && incident.verdict !== "nodata" ? 0 : incident.kind === "dump" ? 1 : 2 }))
        .sort((a, b) => a.rank - b.rank || b.incident.to - a.incident.to);
      const render = () => {
        if (!model) return;
        const offsetHours = Number(offsetInput.value || 0) || 0;
        const offsetMinutes = Math.max(-59, Math.min(59, Math.trunc(Number(offsetMinInput?.value || 0) || 0)));
        const offsetTotalMin = offsetHours * 60 + offsetMinutes;
        const offsetLabel = (() => {
          if (!offsetTotalMin) return "";
          const abs = Math.abs(offsetTotalMin), h = Math.floor(abs / 60), m = abs % 60;
          return `${offsetTotalMin > 0 ? "+" : "-"}${h ? `${h}시간` : ""}${h && m ? " " : ""}${m ? `${m}분` : ""}`;
        })();
        const analysis = analyze(model, offsetTotalMin * MIN);
        analysis.allEvents = model.events;
        analysis.dumps = model.dumps;
        lastAnalysis = analysis;
        const hints = [];
        const offsetHint = renderOffsetHint(suggestOffsets(model, offsetTotalMin * MIN));
        if (offsetHint) hints.push(offsetHint);
        if (offsetHint || offsetTotalMin) { const settings = tlRoot.querySelector("[data-tl-settings]"); if (settings) settings.open = true; } // 보정 칸을 바로 보이게
        const counts = `HWiNFO 로그 ${model.sessions.length}개 · 이벤트 ${model.events.length.toLocaleString()}건 · 덤프 ${model.dumps.length}개`;
        const notes = model.notes.slice();
        const html = [];
        html.push(`<div class="log-source log-source--high"><strong>시간축 종합 리포트</strong><span>${esc(counts)}${offsetLabel ? ` · HWiNFO 시각 ${offsetLabel} 보정` : ""}</span></div>`);
        const summaryAt = html.length; // '한눈에 보기'를 여기(맨 위)에 끼워 넣는다
        html.push(renderReceipts(model.receipts));
        const colChanged = model.sessions.filter((s) => s.report.quality?.columnChange);
        if (colChanged.length) {
          html.push(`<div class="log-alert log-alert--medium"><strong>⚠ 센서 구성이 기록 중에 바뀐 로그가 있습니다</strong><p>${colChanged.map((s) => {
            const cc = s.report.quality.columnChange;
            return esc(`${s.name}: ${cc.atText ? `${cc.atText}부터 ` : ""}열 수 ${cc.from}개 → ${cc.to}개(${cc.changedRows.toLocaleString()}개 행)${cc.to > cc.from ? ` · 새 센서 ${cc.to - cc.from}개는 이름이 없어 제외` : ""}`);
          }).join("<br>")}</p><p class="muted">기존 센서 값은 그대로 분석했습니다. 기록 중 장치가 연결·분리됐을 수 있으니 그 시각 전후 결과는 주의해서 보세요.</p></div>`);
        }
        html.push(...hints);
        const ruled = model.sessions.filter((s) => s.report.hwinfoRules);
        ruled.forEach((s) => html.push(window.ITSVC_HwinfoRules.render(s.report.hwinfoRules, { title: `HWiNFO 로그 이상 패턴 판정${ruled.length > 1 ? ` · ${s.name}` : ""}`, intake: hwinfoIntake })));
        if (!analysis.incidents.length) {
          html.push(`<div class="log-alert log-alert--low"><strong>재부팅·블루스크린 사건을 찾지 못했습니다</strong><p>이벤트 기록에 Kernel-Power 41이 없고 덤프도 없습니다. 증상이 있었던 날의 시스템 이벤트 로그(.evtx)와 덤프(.dmp)를 함께 올려 보세요.</p></div>`);
        }
        // 전체 요약
        const withHw = analysis.incidents.filter((i) => i.hw && i.verdict !== "nodata");
        const tally =(name) => withHw.filter((i) => i.verdict === name).length;
        if (analysis.incidents.length) {
          const summaryLines = [`사건 ${analysis.incidents.length}건 중 HWiNFO 기록으로 비교할 수 있는 것은 ${withHw.length}건입니다.`];
          if (withHw.length) {
            const bits = [];
            if (tally("heat")) bits.push(`고온 동반 ${tally("heat")}건`);
            if (tally("voltage")) bits.push(`전압 처짐 동반 ${tally("voltage")}건`);
            if (tally("pmic")) bits.push(`메모리 전원부 플래그 ${tally("pmic")}건`);
            if (tally("throttle")) bits.push(`쓰로틀링 동반 ${tally("throttle")}건`);
            if (tally("clean")) bits.push(`이상 없음 ${tally("clean")}건`);
            summaryLines.push(bits.join(" · "));
          }
          const cut = withHw.filter((i) => i.hw.logEndedAtIncident).length;
          if (cut) summaryLines.push(`HWiNFO 기록이 사건 시각에 그대로 끊긴 것이 ${cut}건입니다(PC가 그 순간 꺼졌다는 물증).`);
          const ranked = prioritizedIncidents(analysis);
          const focus = ranked.filter((x) => x.rank === 0).slice(0, 3).map((x) => `사건 ${x.no}`);
          if (focus.length) summaryLines.push(`먼저 볼 사건: ${focus.join(", ")} (센서 기록과 겹친 사건부터 아래에 펼쳐 두었습니다)`);
          else if (analysis.incidents.length > 1) summaryLines.push(`센서 기록과 겹친 사건이 없어, 덤프가 있는 사건과 최근 사건부터 아래에 보여 드립니다.`);
          const sends = vState.evtxFiles.length ? "요약과 이벤트 로그(.evtx)를 분석 서버로 보내 판정하고 바로 삭제합니다" : "요약을 AI 분석 서버로 보냅니다(저장하지 않음)";
          const verdictLink = `<p style="margin:.6rem 0 0"><button type="button" class="btn primary code-button" data-timeline-cart>다음 단계: 종합 분석·점검 →</button> <span class="muted" style="font-size:.84rem">1단계 종합 분석 → 2단계 점검·체크 → 3단계 최종 결과 순서로 이어집니다. ${esc(sends)}.</span></p>`;
          html.splice(summaryAt, 0, `<div class="log-alert log-alert--high"><strong>한눈에 보기</strong><p>${summaryLines.map(esc).join("<br>")}</p>${verdictLink}</div>`);
        }
        // 그림: HWiNFO 구간(있으면) 또는 사건 주변
        const all = [...model.events.map((e) => e.t), ...model.dumps.map((d) => d.t)];
        if (analysis.sessions.length) {
          const from = Math.min(...analysis.sessions.map((s) => s.tl.startMs));
          const to = Math.max(...analysis.sessions.map((s) => s.tl.endMs));
          html.push(renderChart(analysis, { from: from - 2 * MIN, to: to + 2 * MIN }, "HWiNFO 기록 구간의 온도와 이벤트"));
        }
        if (all.length && (!analysis.sessions.length || Math.max(...all) - Math.min(...all) > 30 * MIN)) {
          const from = Math.min(...all, ...analysis.sessions.map((s) => s.tl.startMs));
          const to = Math.max(...all, ...analysis.sessions.map((s) => s.tl.endMs));
          html.push(renderChart(analysis, { from, to }, "전체 기간의 이벤트와 사건"));
        }
        // 오류·경고 이벤트 요약: 어떤 이벤트가 몇 건, 언제 몰렸는지, 사건 시각과 겹치는지
        const allGroups = [...analysis.groups.values()].sort((a, b) => b.times.length - a.times.length);
        const routine = allGroups.filter(isRoutineGroup);
        const topGroups = allGroups.filter((group) => !isRoutineGroup(group)).slice(0, 6);
        const routineNote = routine.length
          ? `<details class="muted" style="margin:.4rem 0"><summary>반복되는 일반 Windows 이벤트 ${routine.reduce((sum, g) => sum + g.times.length, 0).toLocaleString()}건(${routine.length}종)은 직접 원인일 가능성이 낮아 우선순위에서 뺐습니다 — 목록 보기</summary><ul class="mini-list">${routine.map((g) => `<li>${esc(g.source)} ${esc(g.id)} · ${g.times.length.toLocaleString()}건</li>`).join("")}</ul></details>`
          : "";
        if (topGroups.length || routine.length) {
          html.push(`<details class="tl-event-groups" style="margin:.6rem 0"><summary style="cursor:pointer;font-weight:700">오류·경고 이벤트 요약 (${topGroups.length}종${routine.length ? ` · 일반 이벤트 ${routine.length}종 따로 정리` : ""})</summary>${routineNote}<ul class="mini-list">${topGroups.map((group) => {
            const first = group.times[0];
            const last = group.times[group.times.length - 1];
            const overlaps = analysis.incidents.map((incident, i) => ({ i, hit: group.times.some((t) => t >= incident.from - 10 * MIN && t <= incident.to + 10 * MIN) })).filter((o) => o.hit).map((o) => `사건 ${o.i + 1}`);
            const relation = overlaps.length ? `${overlaps.slice(0, 4).join("·")}의 ±10분 안에도 발생` : analysis.incidents.length ? "어떤 사건 시각과도 ±10분 안에 겹치지 않음(사건의 직접 원인이라기보다 같은 문제의 지속 신호일 수 있음)" : "";
            return `<li><strong>${esc(group.source)} ${esc(group.id)}</strong> ${group.times.length.toLocaleString()}건 · ${esc(fmtFull(first))}${last !== first ? ` ~ ${esc(fmtFull(last))}` : ""}${relation ? ` — ${esc(relation)}` : ""}</li>`;
          }).join("")}</ul></details>`);
        }
        // 사건별 카드
        const rankedCards = prioritizedIncidents(analysis);
        const cards = [];
        rankedCards.slice(0, DETAIL_INCIDENTS).forEach(({ incident, no }) => {
          const index = no - 1; // 사건 번호·그림 id는 시간 순서 그대로
          const when = incident.exact ? fmtFull(incident.to) : `${fmtFull(incident.from)} ~ ${fmtFull(incident.to)} 사이(재부팅 때 기록됨: ${fmtFull(incident.loggedAt || incident.to)})`;
          const twin = incident.merged ? `<p class="muted">같은 시각에 Kernel-Power 41도 기록되어 하나의 사건으로 묶었습니다.</p>` : "";
          let body;
          if (incident.hw) {
            const [title, color, advice] = VERDICT[incident.verdict];
            const logNote = incident.hw.logEndedAtIncident
              ? `<p><strong>HWiNFO 기록이 이 시각(${esc(fmtClock(incident.hw.logEnd))})에 그대로 끊겼습니다.</strong> 정상 종료 표식이 없으므로 로깅 중이던 PC가 그 순간 꺼진 것으로 볼 수 있습니다.</p>`
              : incident.hw.cleanStop ? `<p class="muted">HWiNFO는 사용자가 정상적으로 멈춘 로그(끝 행 있음)라, 마지막 시각이 사건 시각과 다를 수 있습니다.</p>` : "";
            const flagNote = [incident.hw.throttle ? "직전 2분 사이 전력·온도 제한(쓰로틀링) 플래그가 켜졌습니다." : "", incident.hw.pmic ? "메모리 전원부(PMIC) 이상 플래그가 켜졌습니다." : ""].filter(Boolean).join(" ");
            body = `
              <div class="log-alert" style="border-left:4px solid ${color}"><strong style="color:${color}">${esc(title)}</strong><p>${esc(advice)}</p>${flagNote ? `<p>${esc(flagNote)}</p>` : ""}</div>
              ${logNote}
              <div style="overflow-x:auto"><table class="event-batch-table" style="width:100%;font-size:.84rem"><thead><tr><th>항목</th><th>사건 직전 2분(${esc(fmtClock(incident.hw.from))}~${esc(fmtClock(incident.hw.to))})</th><th>마지막 값</th><th>판정</th></tr></thead><tbody>${incident.hw.stats.map(statusRow).join("")}</tbody></table></div>
              <div id="tl-chart-${index + 1}">${renderChart(analysis, { from: incident.window.from - 8 * MIN, to: incident.window.to + 2 * MIN }, `사건 ${index + 1} 주변 확대`)}</div>`;
          } else {
            body = `<p class="muted">${incident.hwGap === "none" ? "HWiNFO 로그를 올리지 않아 이 시각의 온도·전압은 알 수 없습니다. 증상이 재현될 때 HWiNFO 로깅을 켜 두고 다시 올려 보세요." : incident.hwGap === "ambiguous" ? "사건 시각을 덮는 HWiNFO 로그가 둘 이상이라 어느 것이 이 PC의 것인지 알 수 없어 비교하지 않았습니다." : "올린 HWiNFO 로그의 기록 범위 밖이라 이 시각의 온도·전압은 비교할 수 없습니다."}</p>`;
          }
          body += renderEvidenceSection(incident, index, { verdict: VERDICT });
          const nearby = incident.nearby.length ? `<p><strong>±5분 안의 오류·경고 이벤트</strong>: ${incident.nearby.map((n) => `${esc(n.source)} ${esc(n.id)}(${n.count}건)`).join(", ")}</p>` : `<p class="muted">±5분 안에 다른 오류·경고 이벤트는 없었습니다.</p>`;
          cards.push(`<section class="card" style="margin:.8rem 0;padding:.8rem 1rem"><h4 style="margin:0 0 .2rem">사건 ${index + 1} · ${esc(incident.label)}</h4><p class="muted" style="margin:0 0 .4rem">${esc(when)}</p>${twin}${body}${nearby}</section>`);
        });
        if (analysis.incidents.length > OPEN_INCIDENTS) html.push(`<p class="muted">사건이 ${analysis.incidents.length}건이라 <strong>센서 기록과 겹친 사건 → 덤프가 있는 사건 → 최근 사건</strong> 순으로 ${OPEN_INCIDENTS}건을 펼쳐 두었습니다. 사건 번호는 시간 순서입니다.</p>`);
        html.push(...cards.slice(0, OPEN_INCIDENTS));
        const restCards = cards.slice(OPEN_INCIDENTS);
        const others = rankedCards.slice(DETAIL_INCIDENTS).sort((a, b) => a.no - b.no);
        if (restCards.length || others.length) {
          const otherList = others.length
            ? `<p class="muted" style="margin:.6rem 0 .2rem">나머지 ${others.length}건(시각만 표시):</p><ul class="mini-list">${others.map(({ incident, no }) => `<li>사건 ${no} · ${esc(fmtFull(incident.to))} · ${esc(incident.label)}</li>`).join("")}</ul>`
            : "";
          html.push(`<details class="tl-more-incidents" style="margin:.6rem 0"><summary style="cursor:pointer;font-weight:700">다른 사건 ${restCards.length + others.length}건 더 보기</summary>${restCards.join("")}${otherList}</details>`);
        }
        // 이벤트-온도 상관
        const corr = analysis.correlations.filter((c) => c.n >= 3).sort((a, b) => (b.atMean - b.allMean) - (a.atMean - a.allMean)).slice(0, 6);
        if (corr.length) {
          html.push(`<h4>이벤트가 난 순간의 온도</h4><ul class="mini-list">${corr.map((c) => {
            const diff = c.atMean - c.allMean;
            const verdict = diff >= 8 ? "온도가 높을 때 몰려서 발생 — 발열과 관련 가능성" : diff <= 3 ? "평소 온도와 차이가 없음 — 발열과는 무관해 보임" : "약간 높은 편";
            return `<li><strong>${esc(c.group.source)} ${esc(c.group.id)}</strong> ${c.n.toLocaleString()}건 · ${esc(c.label)} ${c.atMean.toFixed(1)}${esc(c.unit)}(로그 평균 ${c.allMean.toFixed(1)}${esc(c.unit)}) — ${verdict}</li>`;
          }).join("")}</ul>`);
        }
        html.push(`<p class="muted" style="font-size:.84rem">한계: HWiNFO는 보통 1~2초 간격 기록이라 그보다 짧은 순간 이상은 보이지 않습니다. 재부팅 사건의 정확한 시각은 이벤트 로그가 알려 주지 못해 "마지막 기록~재부팅 사이"로 표시했습니다. 이 리포트는 근거를 겹쳐 보여 주는 도구이며 부품 고장을 확정하지 않습니다.</p>`);
        html.push(`<div class="result-card-actions" style="display:flex;flex-wrap:wrap;gap:.5rem"><button type="button" class="btn primary code-button" data-timeline-cart>다음 단계: 종합 분석·점검 →</button><button type="button" class="btn secondary code-button" data-timeline-print>인쇄·PDF 저장</button><button type="button" class="btn secondary code-button" data-timeline-copy>리포트 텍스트 복사</button></div><p class="muted" data-timeline-copy-status aria-live="polite"></p>`);
        resultBox.innerHTML = html.join("\n");
        resultBox.dataset.reportText = buildText(analysis, notes);
        clearBtn.hidden = false;
      };

      // ── 진단 카트(AI 종합 분석)에 담기 ─────────────────────────────────────────
      const cartItemFor = (analysis) => {
        const iso = (ms) => new Date(ms).toISOString();
        // 카트(AI 분석)에도 화면과 같은 기준으로 고른 사건을 넘긴다. 예전에는 가장 오래된 12건만 넘어가
        // HWiNFO 기록과 겹친 최근 사건이 빠질 수 있었다.
        const incidents = prioritizedIncidents(analysis).slice(0, DETAIL_INCIDENTS).map(({ incident, no }) => ({
          no,
          label: incident.label,
          timeKind: incident.exact ? "정확한 시각" : "마지막 기록~재부팅 사이",
          from: iso(incident.from),
          to: iso(incident.to),
          judgement: incident.hw ? VERDICT[incident.verdict][0] : (incident.hwGap === "none" ? "HWiNFO 로그 없음" : incident.hwGap === "ambiguous" ? "HWiNFO 로그가 둘 이상이라 구분 불가" : "HWiNFO 기록 범위 밖(비교 불가)"),
          hwinfoLogEndedAtIncident: incident.hw ? incident.hw.logEndedAtIncident : undefined,
          last2min: incident.hw ? incident.hw.stats.map((stat) => `${stat.label} ${stat.low ? "최저" : "최대"} ${stat.extreme}${stat.unit}(${stat.warn === undefined ? "기준 없음" : LEVEL_BADGE[stat.level][0]})`) : [],
          limitFlags: incident.hw ? [incident.hw.throttle ? "쓰로틀링 플래그" : "", incident.hw.pmic ? "메모리 전원부(PMIC) 플래그" : ""].filter(Boolean) : [],
          nearbyEvents: incident.nearby.map((n) => `${n.source} ${n.id} ${n.count}건`),
        }));
        const withHw = analysis.incidents.filter((incident) => incident.hw && incident.verdict !== "nodata");
        const worst = withHw.some((i) => i.verdict === "heat" || i.verdict === "voltage" || i.verdict === "pmic") ? "danger" : withHw.length ? "warning" : "neutral";
        const verdicts = [...new Set(withHw.map((i) => i.verdict))];
        const advice = verdicts.map((v) => VERDICT[v][2]);
        return {
          // 같은 리포트(같은 파일·같은 보정)는 같은 키 → 다시 눌러도 종합 분석을 또 돌리지 않는다. 내용이 바뀌면 새 키.
          key: `timeline:${(() => { const t = resultBox.dataset.reportText || String(Date.now()); let h = 2166136261; for (let i = 0; i < t.length; i += 1) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); })()}`,
          type: "log",
          title: `시간축 종합 리포트 · 사건 ${analysis.incidents.length}건`,
          summary: `HWiNFO ${analysis.sessions.length}개·이벤트 ${analysis.allEvents.length.toLocaleString()}건·덤프 ${analysis.dumps.length}개를 같은 시각으로 겹쳐 본 결과입니다. 사건 ${analysis.incidents.length}건 중 ${withHw.length}건은 HWiNFO 기록으로 사건 직전 상태를 확인했습니다.`,
          causes: incidents.slice(0, 8).map((incident) => `사건 ${incident.no} ${incident.label}: ${incident.judgement}${incident.hwinfoLogEndedAtIncident ? " (HWiNFO 기록이 사건 시각에 끊김)" : ""}`),
          checks: [...advice, "HWiNFO 기록이 없는 사건은 다음 재현 때 HWiNFO 로깅을 켜 두고 다시 비교", "같은 사건 시각 ±5분의 오류·경고 이벤트를 이벤트 뷰어에서 확인"],
          timeStart: analysis.incidents.length ? new Date(Math.min(...analysis.incidents.map((i) => i.from))).toISOString() : "",
          timeEnd: analysis.incidents.length ? new Date(Math.max(...analysis.incidents.map((i) => i.to))).toISOString() : "",
          tone: worst,
          evidence: {
            kind: "timeline-report",
            note: "HWiNFO(온도·전압·전력)·이벤트 로그·덤프를 같은 시각으로 대조한 사건별 결과. 사건 직전 2분 값은 HWiNFO 원본 행 기준.",
            counts: { hwinfoLogs: analysis.sessions.length, events: analysis.allEvents.length, dumps: analysis.dumps.length },
            incidents,
            // 화면의 '오류·경고 이벤트 요약'과 같은 목록. 사건이 없어도 어떤 오류가 반복됐는지(예: disk 153) 종합진단·AI가 알 수 있게 담는다.
            errorEvents: [...analysis.groups.values()].filter((group) => !isRoutineGroup(group)).sort((a, b) => b.times.length - a.times.length).slice(0, 10)
              .map((group) => `${group.source} ${group.id} ${group.times.length}건${group.level <= 2 ? " (오류)" : group.level === 3 ? " (경고)" : ""}`),
            eventTemperature: analysis.correlations.filter((c) => c.n >= 3).slice(0, 6).map((c) => `${c.group.source} ${c.group.id} ${c.n}건 · ${c.label} ${c.atMean.toFixed(1)}${c.unit} (로그 평균 ${c.allMean.toFixed(1)}${c.unit})`),
          },
        };
      };
      // ── 인쇄·PDF ──────────────────────────────────────────────────────────
      const printableHtml = () => {
        const clone = resultBox.cloneNode(true);
        clone.querySelectorAll(".result-card-actions, [data-timeline-copy-status], [data-timeline-apply-offset]").forEach((node) => node.remove());
        clone.querySelectorAll("a[data-tl-link]").forEach((node) => node.remove()); // 인쇄본에서는 쪽 이동 링크가 의미 없다
        clone.querySelectorAll("details").forEach((node) => node.setAttribute("open", "")); // 접힌 원본 기록도 인쇄에 포함
        const customer = (tlRoot.querySelector("[data-timeline-customer]")?.value || "").trim();
        const memo = (tlRoot.querySelector("[data-timeline-memo]")?.value || "").trim();
        const today = new Date().toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
        return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><title>PC 진단 시간축 종합 리포트</title><style>
          :root{--panel:#fff;--line:#d1d5db;--text:#111827;--text-secondary:#4b5563;--muted:#6b7280}
          body{font:13px/1.55 -apple-system,"Malgun Gothic","Noto Sans KR",sans-serif;color:#111827;margin:0;padding:18mm 14mm}
          h1{font-size:20px;margin:0 0 4px} h4{margin:14px 0 6px;font-size:14px} p{margin:4px 0}
          .meta{color:#4b5563;margin-bottom:10px} .meta div{margin:2px 0}
          .log-source{font-weight:700;margin:8px 0} .log-source span{color:#4b5563;font-weight:400;margin-left:8px}
          .log-alert{border:1px solid #d1d5db;border-left:4px solid #6b7280;border-radius:6px;padding:8px 10px;margin:8px 0;page-break-inside:avoid}
          .card{border:1px solid #d1d5db;border-radius:8px;padding:8px 12px;margin:10px 0;page-break-inside:avoid}
          table{width:100%;border-collapse:collapse;font-size:12px;margin:6px 0} th,td{border:1px solid #d1d5db;padding:4px 6px;text-align:left;vertical-align:top}
          th{background:#f3f4f6} small,.muted{color:#6b7280} ul{margin:4px 0;padding-left:18px} figure{margin:8px 0;page-break-inside:avoid}
          svg{max-width:100%;height:auto} footer{margin-top:16px;color:#6b7280;font-size:11px;border-top:1px solid #d1d5db;padding-top:6px}
          @media print{body{padding:0} @page{margin:14mm}}
        </style></head><body>
          <h1>PC 진단 시간축 종합 리포트</h1>
          <div class="meta"><div>작성일: ${esc(today)}</div>${customer ? `<div>사용자/장소: ${esc(customer)}</div>` : ""}${memo ? `<div>메모: ${esc(memo).replace(/\n/g, "<br>")}</div>` : ""}</div>
          ${clone.innerHTML}
          <footer>itsvc.co.kr 진단 도구가 HWiNFO·이벤트 로그·덤프를 같은 시각으로 겹쳐 만든 참고 자료입니다. 부품 고장을 확정하지 않으며, 교차 테스트로 확인해야 합니다.</footer>
        </body></html>`;
      };
      window.__timelineReportPrintHtml = printableHtml;
      window.__timelineBasketPrompt = () => buildBasketPrompt(basketItems);
      const printReport = () => {
        const frame = document.createElement("iframe");
        frame.setAttribute("aria-hidden", "true");
        frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
        document.body.appendChild(frame);
        const doc = frame.contentDocument;
        doc.open();
        doc.write(printableHtml());
        doc.close();
        setTimeout(() => {
          frame.contentWindow.focus();
          frame.contentWindow.print();
          setTimeout(() => frame.remove(), 3000);
        }, 300);
      };

      // ── 종합 판단(미니덤프 분석기와 같은 서버 판정) ────────────────────────────────
      // 덤프 분석 결과(이미 서버에서 받음)와 이벤트 로그(.evtx, 버튼을 누를 때만 서버로 보냄)로
      // /api/crash/verdict를 불러 종합 판단·BIOS 경고·전원 꺼짐 추가 문진·부품 교체·정상 여부 확인·A/S 안내를 보여 준다.
      let vState = { evtxFiles: [], dumps: [], evtxResult: null, verdict: null, po: {} };
      const apiBase = AI_SERVICE_BASE_URL;
      const postJson = async (path, body) => {
        const res = await fetch(`${apiBase}${path}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error(typeof b.detail === "string" ? b.detail : b.detail?.message || `분석 서버 오류 (HTTP ${res.status})`); }
        return res.json();
      };
      const verdictSymptoms = (base = null) => {
        const types = new Set(Array.isArray(base?.types) ? base.types : []);
        if (Object.keys(vState.po).length) types.add("power-off");
        return {
          ...(base || {}),
          types: [...types],
          swaps: getSwapAnswers().map((a) => ({ part: a.key, result: a.result, date: a.date || null })),
          powerOff: { ...vState.po },
        };
      };
      // 분석 서버 규칙 판정(카트의 1~3단계에서 씀). 이벤트 로그(.evtx)는 1단계에서 한 번만 보내고, 3단계에서는 읽은 결과를 다시 쓴다.
      const fetchVerdict = async (reuse) => {
        // 시간축 리포트가 카트에 없고 덤프 분석기에서 넘어온 자료만 있으면, 분석기가 받은 결과로 판정한다(파일 재전송 없음).
        const ctx = hasTimelineVerdict() ? null : readVerdictCtx();
        if (ctx) {
          if (!vState.ctxSeeded) {
            vState.ctxSeeded = true;
            Object.entries(ctx.po || {}).forEach(([key, value]) => { if (value && !vState.po[key]) vState.po[key] = value; });
          }
          vState.verdict = await postJson("/api/crash/verdict", { analysisTokens: ctx.analysisTokens || [], dumps: ctx.dumps || [], evtx: ctx.evtx || null, hardware: ctx.hardware || null, symptoms: verdictSymptoms(ctx.symptoms) });
          return vState.verdict;
        }
        if (!reuse || !vState.evtxResult) {
          vState.evtxResult = null;
          // 시스템 로그가 꺼짐·하드웨어 오류를 담으므로 System을 우선 보낸다(최대 1개).
          const file = vState.evtxFiles.find((f) => /system/i.test(f.name)) || vState.evtxFiles[0];
          if (file) {
            const form = new FormData();
            form.append("file", file, file.name);
            const res = await fetch(`${apiBase}/api/evtx/analyze`, { method: "POST", body: form });
            if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error(typeof b.detail === "string" ? b.detail : b.detail?.message || `이벤트 로그 분석 실패 (HTTP ${res.status})`); }
            vState.evtxResult = await res.json();
          }
        }
        vState.verdict = await postJson("/api/crash/verdict", { dumps: vState.dumps, evtx: vState.evtxResult, hardware: null, symptoms: verdictSymptoms() });
        return vState.verdict;
      };
      tlVerdictBridge = {
        available: () => vState.evtxFiles.length > 0 || vState.dumps.length > 0,
        run: fetchVerdict,
        get verdict() { return vState.verdict; },
        get po() { return vState.po; },
        setPo: (key, value) => { if (value) vState.po[key] = value; else delete vState.po[key]; },
      };
      if (!document.getElementById("tl-verdict-style")) {
        const style = document.createElement("style");
        style.id = "tl-verdict-style";
        style.textContent = `
          .tl-verdict-card { margin-top: 14px; padding: 14px 16px; border: 2px solid var(--accent-link); border-radius: 12px; background: var(--panel); }
          .tl-verdict-card h4 { margin: .2rem 0 .3rem; }
          .tl-v-warn { margin: 10px 0; padding: 10px 12px; border-radius: 10px; border: 1px solid #dc2626; background: color-mix(in srgb, #dc2626 8%, transparent); font-weight: 600; }
          .tl-v-box { margin: 10px 0; padding: 10px 12px; border: 1px dashed var(--accent-link); border-radius: 10px; }
          .tl-v-box.tl-v-ready { border-style: solid; background: color-mix(in srgb, var(--accent-link) 6%, transparent); }
          .tl-v-title { margin: 0 0 6px; font-weight: 700; }
          .tl-v-sub { margin: 12px 0 4px; font-weight: 700; }
          .tl-po-q { display: grid; grid-template-columns: 1fr minmax(11rem, 16rem); gap: 4px 12px; align-items: center; padding: 6px 0; border-bottom: 1px solid var(--line); font-size: .9rem; }
          .tl-po-q select { font: inherit; font-size: .86rem; width: 100%; }
          @media (max-width: 640px) { .tl-po-q { grid-template-columns: 1fr; } }
        `;
        document.head.appendChild(style);
      }
      const run = async (fileList) => {
        const files = Array.from(fileList || []);
        if (!files.length) return;
        cancelRequested = false;
        // 진행 표시는 한 번만 그리고 글자·막대 값만 바꾼다(취소 단추의 키보드 포커스가 사라지지 않도록).
        resultBox.innerHTML = `<div class="tl-progress" data-tl-progress><p><span data-tl-progress-text>🔍 ${files.length}개 파일을 읽는 중입니다…</span> <span class="muted" data-tl-progress-detail></span></p>`
          + `<progress max="${files.length}" value="0" aria-label="파일 읽기 진행" data-tl-progress-bar></progress>`
          + `<p><button type="button" class="btn secondary code-button" data-timeline-cancel>분석 취소</button> <span class="muted">큰 이벤트 로그·센서 기록은 화면이 멈추지 않도록 따로 처리합니다.</span></p></div>`;
        resultBox.setAttribute("aria-busy", "true");
        announce(`파일 ${files.length}개를 읽는 중입니다.`);
        const progressText = resultBox.querySelector("[data-tl-progress-text]");
        const progressDetail = resultBox.querySelector("[data-tl-progress-detail]");
        const progressBar = resultBox.querySelector("[data-tl-progress-bar]");
        let fileNo = 0;
        await new Promise((resolve) => setTimeout(resolve, 30));
        model = await readFiles(files, (index, total, name) => {
          fileNo = index;
          if (progressText) progressText.textContent = `🔍 파일을 읽는 중입니다… (${index}/${total}: ${name})${name.toLowerCase().endsWith(".dmp") ? " — 덤프는 분석 서버로 보내 몇 초 걸릴 수 있습니다" : ""}`;
          if (progressDetail) progressDetail.textContent = "";
          if (progressBar) progressBar.value = index - 1;
        }, (detail, fraction) => {
          if (progressDetail) progressDetail.textContent = detail;
          if (progressBar && fileNo) progressBar.value = fileNo - 1 + Math.max(0, Math.min(1, fraction || 0));
        });
        if (cancelRequested) {
          resultBox.removeAttribute("aria-busy");
          resultBox.innerHTML = `<div class="log-alert log-alert--low"><strong>분석을 취소했습니다</strong><p>파일을 다시 올리면 처음부터 분석합니다.</p></div>${renderReceipts(model.receipts)}`;
          announce("분석을 취소했습니다.");
          model = null;
          return;
        }
        vState = { evtxFiles: files.filter((f) => /\.evtx$/i.test(f.name || "")), dumps: model.dumps.map((d) => ({ ...d.data, fileName: d.name, modules: undefined })), evtxResult: null, verdict: null, po: {} };
        if (!model.sessions.length && !model.events.length && !model.dumps.length) {
          resultBox.innerHTML = `<div class="log-alert log-alert--medium"><strong>시간축에 올릴 자료가 없습니다</strong><p>${model.notes.map(esc).join("<br>") || "HWiNFO CSV, 이벤트 로그(.evtx·텍스트·XML), 덤프(.dmp)를 올려 주세요."}</p></div>${renderReceipts(model.receipts)}`;
          resultBox.removeAttribute("aria-busy");
          announce(`시간축에 올릴 자료가 없습니다. 파일 ${files.length}개를 모두 읽지 못했습니다.`);
          return;
        }
        render();
        resultBox.removeAttribute("aria-busy");
        showAnalysisDone(resultBox);
        const rc = model.receipts || [];
        const n = (st) => rc.filter((r) => r.status === st).length;
        const parts = [["ok", "성공"], ["partial", "부분 성공"], ["fail", "실패"], ["skip", "건너뜀"]].filter(([st]) => n(st)).map(([st, label]) => `${label} ${n(st)}개`);
        announce(`분석을 마쳤습니다. 파일 ${rc.length}개 중 ${parts.join(", ")}. 결과는 아래 시간축 종합 리포트에 있습니다.`);
      };
      dropZone.addEventListener("dragover", (e) => { e.preventDefault(); dropZone.classList.add("dragover"); });
      dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
      // 수집 폴더를 통째로 올리면 안쪽 파일까지 펼치고(최대 400개·4단계), README·바로가기·hardware.json처럼
      // 시간축에 올릴 수 없는 파일은 조용히 거른다(직접 고른 파일은 그대로 두어 '지원하지 않는 형식'으로 알린다).
      const TL_FOLDER_SKIP = /(^readme\.txt$|\.url$|\.json$|\.ini$|\.lnk$)/i;
      const collectDropped = async (dt) => {
        const fallback = [...(dt.files || [])];
        const entries = dt.items ? [...dt.items].map((item) => (item.webkitGetAsEntry ? item.webkitGetAsEntry() : null)) : [];
        if (!entries.length || entries.some((entry) => !entry) || !entries.some((entry) => entry.isDirectory)) return fallback;
        const out = [];
        const walk = async (entry, depth) => {
          if (out.length >= 400) return;
          if (entry.isFile) {
            await new Promise((resolve) => entry.file((file) => { if (!TL_FOLDER_SKIP.test(file.name)) out.push(file); resolve(); }, () => resolve()));
          } else if (entry.isDirectory && depth < 4) {
            const reader = entry.createReader();
            for (;;) {
              const batch = await new Promise((resolve) => reader.readEntries(resolve, () => resolve([])));
              if (!batch.length) break;
              for (const child of batch) await walk(child, depth + 1);
            }
          }
        };
        for (const entry of entries) await walk(entry, 0);
        return out;
      };
      dropZone.addEventListener("drop", async (e) => { e.preventDefault(); dropZone.classList.remove("dragover"); run(await collectDropped(e.dataTransfer)); });
      fileInput.addEventListener("change", () => { run(fileInput.files); fileInput.value = ""; });
      const folderInput = tlRoot.querySelector("[data-timeline-folder]");
      folderInput?.addEventListener("change", () => { run([...folderInput.files].filter((file) => !TL_FOLDER_SKIP.test(file.name)).slice(0, 400)); folderInput.value = ""; });
      offsetInput.addEventListener("change", render);
      offsetMinInput?.addEventListener("change", render);
      clearBtn.addEventListener("click", () => { model = null; resultBox.innerHTML = ""; clearBtn.hidden = true; vState = { evtxFiles: [], dumps: [], evtxResult: null, verdict: null, po: {} }; });
      tlRoot.addEventListener("click", async (event) => {
        if (event.target.closest("[data-timeline-cancel]")) { cancelReading(); return; }
        // 리포트 안 이동 링크: 주소(해시)를 바꾸지 않고, 접힌 곳 안에 있으면 펼친 뒤 그 위치로 스크롤한다.
        const jump = event.target.closest("a[data-tl-link]");
        if (jump) {
          const target = document.getElementById((jump.getAttribute("href") || "").slice(1));
          if (target) {
            event.preventDefault();
            for (let d = target.closest("details"); d; d = d.parentElement?.closest("details")) d.open = true;
            target.scrollIntoView({ behavior: "smooth", block: "start" });
          }
          return;
        }
        const apply = event.target.closest("[data-timeline-apply-offset]");
        if (apply) { offsetInput.value = apply.dataset.timelineApplyOffset; if (offsetMinInput) offsetMinInput.value = "0"; render(); return; }
        if (event.target.closest("[data-timeline-cart]")) {
          if (lastAnalysis) openBasketConfirm(cartItemFor(lastAnalysis), true);
          return;
        }
        if (event.target.closest("[data-timeline-print]")) {
          if (lastAnalysis) printReport();
          return;
        }
        if (event.target.closest("[data-timeline-copy]")) {
          const status = resultBox.querySelector("[data-timeline-copy-status]");
          try { await navigator.clipboard.writeText(resultBox.dataset.reportText || ""); status.textContent = "리포트 텍스트를 복사했습니다."; } catch { status.textContent = "복사하지 못했습니다. 브라우저 권한을 확인하세요."; }
        }
      });
      // 자체 점검(tests/analyzer-tests.html)이 화면 조작 없이 결과를 확인할 수 있게 열어 둔다.
      window.__timelineReportRun = run;
    })();

    renderRecentHistory();
    renderHardwareLog("");
    const applyHashMode = () => {
      const mode = window.location.hash.replace("#diagnostic-", "");
      if (mode && modePanels.some((panel) => panel.dataset.diagnosticPanel === mode)) {
        activateDiagnosticMode(mode);
      }
    };
    applyHashMode();
    // 특정 진단 방법 주소(#diagnostic-…)로 바로 들어온 방문자는 이미 고른 것이므로 시작 카드를 접어 본문이 위로 올라오게 한다.
    if (/^#diagnostic-/.test(window.location.hash)) diagnosticRoot.querySelector(".diag-start")?.setAttribute("hidden", "");
    // 네비게이션의 "진단" 드롭다운 항목(증상으로 찾기 등)은 전부 이 페이지 안의
    // 해시 링크다. 같은 문서 안에서 해시만 바뀌는 이동은 브라우저가 페이지를 다시
    // 불러오지 않아 이 아래의 초기 실행(applyHashMode 첫 호출)이 다시 돌지 않고,
    // hashchange 리스너가 없어 URL은 바뀌어도 탭이 그대로 있었다(실사용 화면에서
    // 발견 — 다른 페이지에서 들어올 때는 되는데 diagnostic.html 안에서 클릭하면
    // 안 됨). 해시가 바뀔 때마다 다시 적용한다.
    window.addEventListener("hashchange", applyHashMode);
    // 구글 사이트링크 검색창(schema.org SearchAction)이 diagnostic.html?code=...로
    // 연결되므로, 쿼리 파라미터로 들어오면 오류 코드 탭을 열고 바로 검색해준다.
    const queryCode = new URLSearchParams(window.location.search).get("code");
    if (queryCode) {
      activateDiagnosticMode("code");
      codeInput.value = queryCode;
      renderCodeResult(queryCode);
    }
  }

const boardRoot = document.querySelector("[data-board-root]");

if (boardRoot) {
    const parts = data.boardParts || [];
    if (parts.length) {
      boardRoot.innerHTML = renderBoardSection();
      const detailEl = boardRoot.querySelector("[data-board-detail]");
      const buttons = Array.from(boardRoot.querySelectorAll("[data-board-part]"));
      const findPart = (partId) => parts.find((item) => item.id === partId) || parts[0];
      const setPart = (part) => {
        if (!detailEl || !part) return;
        detailEl.innerHTML = renderBoardDetail(part);
        buttons.forEach((button) => button.classList.toggle("active", button.dataset.partId === part.id));
      };
      buttons.forEach((button) => {
        const part = findPart(button.dataset.partId);
        if (!part) return;
        button.addEventListener("mouseenter", () => setPart(part));
        button.addEventListener("focus", () => setPart(part));
        button.addEventListener("click", () => setPart(part));
      });
      setPart(parts[0]);
    }
  }
};

// ── 진단 도구 이용 흐름 측정(GA4, 2026-12-03) ─────────────────────────────
// 패널(증상·코드·부품·로그·이벤트·AI·덤프·종합) 별로 페이지당 한 번씩만 센다.
//   diag_start  : 그 패널의 입력칸·버튼·파일 선택을 처음 조작했을 때
//   diag_result : 그 패널의 결과 영역에 실제 결과가 처음 표시됐을 때(진행 중 문구·"AI 분석 누락" 안내는 제외)
// 입력한 글자·붙여넣은 로그·파일 이름·결과 문장은 보내지 않고 패널 종류(mode)만 보낸다.
(() => {
  if (typeof document === "undefined") return; // Web Worker 안에서 파서만 불러올 때는 건너뛴다
  const root = document.querySelector("[data-diagnostic-root]");
  if (!root) return;
  const track = (name, params) => {
    try {
      if (typeof window.gtag === "function") window.gtag("event", name, Object.assign({ page_path: location.pathname, transport_type: "beacon" }, params));
    } catch (error) { /* 측정 실패는 무시 */ }
  };
  const modeOf = (el) => {
    const panel = el && el.closest ? el.closest(".diagnostic-mode-panel") : null;
    return panel && panel.id ? panel.id.replace(/^diagnostic-/, "") : "";
  };
  const started = new Set();
  const done = new Set();
  const markStart = (event) => {
    const target = event.target;
    if (!target || !target.closest || !target.closest("input,textarea,select,button,label,[data-dmp-drop],[data-timeline-drop]")) return;
    const mode = modeOf(target);
    if (!mode || started.has(mode)) return;
    started.add(mode);
    track("diag_start", { mode });
  };
  ["input", "change", "drop", "click"].forEach((type) => root.addEventListener(type, markStart, true));

  const RESULT = "[data-code-result],[data-event-result],[data-log-result],[data-ai-result],[data-ai-log-summary-result],[data-timeline-result],[data-basket-analysis-result],[data-dmp-result],[data-result-box]";
  const REAL_MARKUP = "h2,h3,h4,article,ul,ol,table,[class*='card'],[class*='head']";
  const LOOSE_MODES = new Set(["ai", "combined"]); // 답변이 문단뿐일 수 있는 패널
  let timer = null;
  const scan = () => {
    timer = null;
    root.querySelectorAll(RESULT).forEach((box) => {
      const mode = modeOf(box);
      if (!mode || !started.has(mode) || done.has(mode) || box.hidden || box.closest("[hidden]")) return; // 조작 전부터 떠 있는 기본 결과는 세지 않는다
      if (box.querySelector(".ai-missing-notice")) return; // 실패해서 대체 안내를 보여 주는 경우
      const text = (box.textContent || "").trim();
      if (!text || /하는 중입니다/.test(text)) return;
      if (!(box.querySelector(REAL_MARKUP) || (LOOSE_MODES.has(mode) && text.length >= 60))) return;
      done.add(mode);
      track("diag_result", { mode, ok: 1 });
    });
  };
  new MutationObserver(() => { if (!timer) timer = setTimeout(scan, 500); }).observe(root, { childList: true, subtree: true });
})();
