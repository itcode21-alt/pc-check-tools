// 오류 코드 페이지 콘텐츠 품질 감사 규칙(읽기 전용). scripts/audit-stale-content.mjs --quality 에서 불러 쓴다.
//
// 원칙: 파일을 고치지 않는다. 자동 판정은 오탐이 있을 수 있으므로 모든 발견 항목에
// 파일 · 문제 문장 · 발견 근거 · 심각도 · 수정 제안을 함께 남겨 사람이 읽고 판단하게 한다.
//
// 규칙(번호는 2026-12-03 작업 지시서와 같다)
//   A 원인 단정형 표현        B 주제와 무관한 공통 문구      C 오류 코드·제목 불일치
//   D 증상 분류 불일치        E 위험한 해결 방법의 사전 경고 누락
//   F 반복 문단·중복 콘텐츠   G 내부 링크 오류
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";

const decode = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, " ");
const strip = (h) => decode(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
const SEV = { 높음: 0, 보통: 1, 낮음: 2 };

export function runQualityRules(root) {
  const read = (f) => readFileSync(join(root, f), "utf8");
  const ctx = { window: {} };
  vm.createContext(ctx);
  vm.runInContext(read("data.js"), ctx);
  const data = ctx.window.SITE_DATA;

  const findings = [];
  const stats = {};
  const add = (rule, file, sentence, evidence, severity, suggestion) =>
    findings.push({ rule, file, sentence: String(sentence).replace(/\s+/g, " ").trim().slice(0, 220), evidence, severity, suggestion });

  // --- 대상 페이지 ---
  const pageToEntry = new Map();
  for (const e of data.errorCodes) {
    const p = e.detailPage || e.link;
    if (p && p.endsWith(".html")) pageToEntry.set(p, e);
  }
  const allFiles = readdirSync(root).filter((f) => f.endsWith(".html"));
  const pages = allFiles
    .filter((f) => /^error-code-.*\.html$/.test(f))
    .filter((f) => { const h = read(f); return !(/http-equiv="refresh"/.test(h) && /noindex/.test(h)); })
    .sort();

  // 본문 문단(p·li) 추출
  const paragraphsOf = (html) => {
    const main = (html.match(/<main[\s\S]*?<\/main>/) || [html])[0];
    return [...main.matchAll(/<(p|li)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => strip(m[2])).filter((t) => t.length >= 12);
  };
  const info = new Map(); // file -> { html, paras, entry }
  for (const f of pages) { const html = read(f); info.set(f, { html, paras: paragraphsOf(html), entry: pageToEntry.get(f) }); }

  // 한 페이지가 가진 "검사 대상 문장" = data.js의 점검·다음 단계·FAQ + 정적 본문 문단
  const textsOf = (f) => {
    const { entry, paras } = info.get(f);
    const out = paras.map((t) => ({ t, src: "본문" }));
    if (entry) {
      for (const c of entry.checks || []) out.push({ t: c, src: "data.js checks" });
      for (const d of entry.decisionSteps || []) out.push({ t: `${d.condition} → ${d.action}`, src: "data.js decisionSteps" });
      for (const q of entry.faq || []) out.push({ t: q.a, src: "data.js faq" });
    }
    return out;
  };
  const sentencesOf = (t) => t.split(/(?<=[.!?。])\s+|(?<=다\.)\s*/).map((s) => s.trim()).filter(Boolean);

  // ===== A. 원인 단정형 =====
  const HEDGE = /가능성|수 있|일 수|것으로 보|의심|보통|대개|흔히/;
  const ASSERT = /(원인(입니다|이었습니다|이다|이었다)|때문입니다|문제입니다|문제였습니다|해결됩니다|해결된 것입니다)\.?$/;
  const COND = /(면|다면|으면|되었다면|때)[^.]{0,80}$/;
  const STRONG = /무조건|반드시 .*원인|100%|확실히|틀림없/;
  for (const f of pages) {
    const seen = new Set();
    for (const { t, src } of textsOf(f)) {
      if (/^공식 문서가 알려 주는 것/.test(t)) continue; // 공식 문서 내용을 옮긴 문장
      for (const s of sentencesOf(t)) {
        if (!ASSERT.test(s) || HEDGE.test(s) || seen.has(s)) continue;
        if (!/원인|때문|문제/.test(s)) continue;
        seen.add(s);
        const conditional = /(되면|없으면|사라지면|된다면|으면|이면|다면|해결되면|실행되면)/.test(s);
        add("A 원인 단정", f, s,
          conditional ? `한 가지 조치·관찰 결과(조건)만으로 원인을 확정하는 서술(${src})` : `원인을 단정형으로 서술(개요성 문장일 수 있어 오탐 가능, ${src})`,
          STRONG.test(s) ? "높음" : conditional ? "보통" : "낮음",
          "'~일 가능성이 높습니다' '~였을 수 있습니다'로 바꾸거나, 공식 문서 근거가 있으면 출처를 밝히고 '공식 문서가 알려 주는 것:'으로 구분");
      }
    }
  }

  // ===== B. 주제와 무관한 공통 문구 =====
  const topicOf = (e, f) => `${e?.code || ""} ${e?.title || ""} ${f}`;
  const isUpdateTopic = (s) => /업데이트|update|0x8024|0x8007|0x800f|0xc1900|windows-update/i.test(s);
  const APP_TOPIC = /브라우저|크롬|chrome|edge|엣지|게임|안티치트|anticheat|넷프로텍트|넥슨|발로란트|롤|프린터|인쇄|와이파이|wifi|블루투스|bluetooth|소리|사운드|스토어|store|앱|app|프로그램|launcher|런처/i;
  const OS_RECOVERY = /DISM|SFC|시스템 복원|설치 미디어|초기화|클린 설치/;
  const WIN_UPDATE_STEP = /(윈도우|Windows)[^.]{0,12}(최신|업데이트)[^.]{0,20}(업데이트|시도)/;
  for (const f of pages) {
    const { entry } = info.get(f);
    const topic = topicOf(entry, f);
    const seen = new Set();
    for (const { t, src } of textsOf(f)) {
      for (const s of sentencesOf(t)) {
        if (seen.has(s)) continue;
        if (!isUpdateTopic(topic) && WIN_UPDATE_STEP.test(s)) {
          seen.add(s);
          add("B 공통 문구", f, s, `Windows 업데이트가 주제가 아닌 항목에 업데이트 점검이 들어 있음(${src})`, /원인/.test(s) ? "보통" : "낮음",
            "주제에 맞는 점검으로 교체하거나, 업데이트가 실제로 관련된 근거(공식 문서)를 붙이기");
        } else if (APP_TOPIC.test(topic) && !/windows|윈도우|0x/i.test(entry?.code || "") && OS_RECOVERY.test(s)) {
          seen.add(s);
          add("B 공통 문구", f, s, `앱·게임·브라우저 계열 항목에 OS 복구 문구(DISM·SFC·설치 미디어·초기화 등)가 들어 있음(${src})`, "낮음",
            "해당 문단이 템플릿 공통 문구라면 이 항목에서는 빼고 주제별 다음 단계로 교체");
        }
      }
    }
  }

  // ===== C. 오류 코드·제목 불일치 =====
  // 공식 Bug Check 이름(Microsoft Learn 버그 체크 코드 참조에 실린 이름). 이 표와 다르면 높음으로 본다.
  const BUGCHECK = {
    "0xA": "IRQL_NOT_LESS_OR_EQUAL", "0x19": "BAD_POOL_HEADER", "0x1A": "MEMORY_MANAGEMENT", "0x1E": "KMODE_EXCEPTION_NOT_HANDLED",
    "0x24": "NTFS_FILE_SYSTEM", "0x3B": "SYSTEM_SERVICE_EXCEPTION", "0x50": "PAGE_FAULT_IN_NONPAGED_AREA", "0x77": "KERNEL_STACK_INPAGE_ERROR",
    "0x7A": "KERNEL_DATA_INPAGE_ERROR", "0x7B": "INACCESSIBLE_BOOT_DEVICE", "0x7E": "SYSTEM_THREAD_EXCEPTION_NOT_HANDLED",
    "0x8E": "KERNEL_MODE_EXCEPTION_NOT_HANDLED", "0x9C": "MACHINE_CHECK_EXCEPTION", "0x9E": "USER_MODE_HEALTH_MONITOR",
    "0xA5": "ACPI_BIOS_ERROR", "0xBE": "ATTEMPTED_WRITE_TO_READONLY_MEMORY", "0xC2": "BAD_POOL_CALLER", "0xC4": "DRIVER_VERIFIER_DETECTED_VIOLATION",
    "0xC5": "DRIVER_CORRUPTED_EXPOOL", "0xD1": "DRIVER_IRQL_NOT_LESS_OR_EQUAL", "0xD8": "DRIVER_USED_EXCESSIVE_PTES", "0xEA": "THREAD_STUCK_IN_DEVICE_DRIVER",
    "0xEF": "CRITICAL_PROCESS_DIED", "0xF2": "HARDWARE_INTERRUPT_STORM", "0xF7": "DRIVER_OVERRAN_STACK_BUFFER", "0xFE": "BUGCODE_USB_DRIVER",
    "0x116": "VIDEO_TDR_FAILURE", "0x117": "VIDEO_TDR_TIMEOUT_DETECTED", "0x124": "WHEA_UNCORRECTABLE_ERROR", "0x133": "DPC_WATCHDOG_VIOLATION",
    "0x135": "REGISTRY_FILTER_DRIVER_EXCEPTION", "0x139": "KERNEL_SECURITY_CHECK_FAILURE", "0x13A": "KERNEL_MODE_HEAP_CORRUPTION", "0x154": "UNEXPECTED_STORE_EXCEPTION",
  };
  const norm = (c) => { const m = String(c).match(/^0x0*([0-9a-f]+)$/i); return m ? `0x${m[1].toUpperCase()}` : null; };
  const codeCount = new Map();
  stats.bugcheckChecked = 0; stats.hexPages = 0;
  for (const f of pages) {
    const { entry, html } = info.get(f);
    if (!entry) { add("C 코드·제목", f, f, "data.js errorCodes에 연결된 항목이 없는 페이지", "보통", "data.js 항목 연결 또는 페이지 정리"); continue; }
    const title = (html.match(/<title>([^<]*)<\/title>/) || [, ""])[1];
    const h1 = strip((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [, ""])[1]);
    const nc = norm(entry.code);
    if (nc) {
      codeCount.set(nc, [...(codeCount.get(nc) || []), f]);
      // 파일명 코드와 data.js 코드가 같은가
      const fm = f.match(/^error-code-(0x[0-9a-f]+)\.html$/i);
      if (fm && norm(fm[1]) !== nc) add("C 코드·제목", f, `${f} ↔ code ${entry.code}`, "파일명의 코드와 data.js 항목의 코드가 다름", "높음", "파일명·항목 연결 확인");
      // 제목에 다른 코드가 섞였는가
      const others = [...new Set([...(title + " " + h1).matchAll(/0x[0-9a-f]{3,8}/gi)].map((m) => norm(m[0])))].filter((c) => c && c !== nc);
      if (others.length) add("C 코드·제목", f, h1 || title, `제목·H1에 다른 코드(${others.join(", ")})가 들어 있음(이 페이지 코드 ${nc})`, "높음", "제목을 이 페이지의 코드에 맞게 수정");
      stats.hexPages++;
      if (BUGCHECK[nc]) {
        stats.bugcheckChecked++;
        const names = [entry.title, h1, title].join(" ");
        if (!names.toUpperCase().includes(BUGCHECK[nc])) add("C 코드·제목", f, entry.title, `공식 Bug Check 이름은 ${BUGCHECK[nc]}인데 제목·H1에 없음`, "높음", `제목에 ${BUGCHECK[nc]}를 넣거나 항목이 다른 코드인지 확인`);
        const wrong = Object.entries(BUGCHECK).filter(([c, n]) => c !== nc && names.toUpperCase().includes(n) && !BUGCHECK[nc].includes(n) && !n.includes(BUGCHECK[nc]));
        if (wrong.length) add("C 코드·제목", f, entry.title, `${nc}(${BUGCHECK[nc]}) 페이지 제목에 다른 코드 이름(${wrong.map((w) => w[1]).join(", ")})이 들어 있음`, "높음", "제목 정정");
      }
    }
  }
  for (const [c, fs] of codeCount) if (fs.length > 1) add("C 코드·제목", fs[0], c, `같은 코드가 여러 페이지에 있음: ${fs.join(", ")}`, "보통", "병합 또는 canonical 정리");

  // ===== D. 증상 분류 불일치 =====
  const indexHtml = read("error-codes-index.html");
  const STOP_TOKENS = new Set(["블루스크린", "오류", "실행", "증상", "문제", "안됨", "불가", "없음", "윈도우", "코드"]);
  const groups = [...indexHtml.matchAll(/<h3 id="group-([^"]+)">([\s\S]*?)<\/h3>\s*<ul[^>]*>([\s\S]*?)<\/ul>/g)].map((m) => ({
    slug: m[1], heading: strip(m[2]).replace(/\(.*?\)/g, "").replace(/·/g, " ").trim(), links: [...m[3].matchAll(/href="([^"]+)"/g)].map((x) => x[1]),
  }));
  for (const g of groups) {
    const tokens = (g.heading.match(/[A-Za-z]{3,}|[가-힣]{2,}/g) || []).filter((w) => !STOP_TOKENS.has(w)).map((w) => w.toLowerCase());
    const misfit = [];
    const nameLike = (g.heading.match(/[A-Za-z]{3,}/g) || []).length >= 2; // 'Critical Process Died'처럼 특정 오류 이름을 제목으로 쓴 그룹만 대조한다
    for (const link of g.links) {
      const e = pageToEntry.get(link);
      if (!e) continue;
      const rel = e.relatedSymptom;
      if (rel && rel !== `${g.slug}.html`) add("D 증상 분류", link, e.title, `목록 그룹(${g.slug})과 data.js relatedSymptom(${rel})이 다름`, "보통", "그룹 소속 또는 relatedSymptom 중 맞는 쪽으로 통일");
      const text = `${e.code} ${e.title} ${e.overview || ""} ${e.summary || ""}`.toLowerCase();
      if (nameLike && tokens.length && !tokens.some((w) => text.includes(w))) misfit.push(link);
    }
    if (misfit.length >= 3 || (g.links.length && misfit.length / g.links.length >= 0.5)) {
      add("D 증상 분류", "error-codes-index.html", `${g.heading} 그룹: ${misfit.length}/${g.links.length}개 항목`,
        `그룹 제목의 핵심어(${tokens.join("·")})가 항목 제목·개요에 없음: ${misfit.slice(0, 12).map((l) => l.replace(/^error-code-|\.html$/g, "")).join(", ")}${misfit.length > 12 ? " …" : ""}`,
        misfit.length / g.links.length >= 0.6 ? "보통" : "낮음",
        "그룹 제목이 특정 오류 이름인데 목록에는 다른 계열 코드가 섞여 있음. 제목을 포괄적인 이름(예: 블루스크린 정지 코드)으로 바꾸거나 해당 코드 계열(EF·C000021A·9E)만 이 그룹에 두고 나머지는 별도 그룹으로 분리 검토. 제목·그룹 소속만 바뀌므로 URL은 그대로");
    }
  }

  // ===== E. 위험한 해결 방법의 사전 경고 누락 =====
  const RISK = [
    { re: /diskpart|clean all|파티션\s*(삭제|분할|포맷)|(포맷|초기화|(?<!드라이버를 )(?<!드라이버 )클린 설치)(을|를)?\s*(진행|하세요|해 보세요|해보세요|합니다)|이 PC 초기화(를|를 )?(실행|선택)|Reset this PC/i, tier: "높음", label: "데이터 삭제 가능" },
    { re: /bcdedit|bootrec \/(fixmbr|fixboot|rebuildbcd)/i, tier: "높음", label: "부팅 구성 변경" },
    { re: /레지스트리|regedit|\bHKEY_/i, tier: "보통", label: "레지스트리 편집" },
    { re: /BIOS 업데이트|바이오스 업데이트|BIOS 플래시|CMOS 초기화|CMOS 배터리|\bBIOS\b.*초기화/i, tier: "보통", label: "펌웨어·BIOS 변경" },
    { re: /chkdsk[^.]*\/[rf]\b/i, tier: "보통", label: "디스크 검사·복구(장시간·데이터 영향)" },
  ];
  const WARN = /백업|복원 지점|되돌릴 수 없|되돌리기 어려|삭제됩니다|지워집니다|데이터가 사라|주의|신중|전원을 끄지|끄지 마|꺼지지|전문가|확신이 없|먼저 .*보관/;
  const TEMPLATE_WARN = /되돌리기 어려운 작업 전에는/;
  for (const f of pages) {
    const { paras, html } = info.get(f);
    const items = textsOf(f).filter((x) => x.src !== "data.js faq");
    const pageWarn = paras.some((p) => WARN.test(p) && !TEMPLATE_WARN.test(p)); // 템플릿 공통 경고는 구체적 경고로 보지 않는다
    const seen = new Set();
    for (const { t, src } of items) {
      for (const r of RISK) {
        if (!r.re.test(t) || seen.has(t)) continue;
        // 부정·안내 문맥("~하지 마세요", "사용하지 않는")은 위험 권고가 아니므로 제외
        if (/드라이버[^.]{0,30}클린 설치/.test(t) && !/포맷|diskpart|파티션/.test(t)) continue;
        if (/하지 마|하지 말|하지 않는 것|피하세요|금지|권장하지|미루세요|먼저 시도하면|뒤로 미루/.test(t)) continue;
        if (WARN.test(t)) continue; // 같은 항목 안에 경고가 있음
        seen.add(t);
        add("E 위험 경고 누락", f, t, `${r.label} 가능한 조치(${r.re.source.slice(0, 30)}…)가 있는데 같은 항목에 사전 경고가 없음(${src})${pageWarn ? "; 페이지 다른 곳에 구체 경고는 있음" : "; 페이지 어디에도 구체 경고 없음"}`,
          pageWarn ? "낮음" : r.tier, "해당 단계 바로 앞에 '중요한 파일을 먼저 백업하세요/되돌리기 어렵습니다' 같은 한 줄 경고 추가");
      }
    }
  }

  // ===== F. 반복 문단·중복 콘텐츠 =====
  const normPara = (p, e) => {
    let s = p;
    if (e) for (const k of [e.code, e.title].filter(Boolean)) s = s.split(String(k)).join("⟨코드⟩");
    return s.replace(/0x[0-9a-f]{3,8}/gi, "⟨코드⟩").replace(/\s+/g, " ").trim();
  };
  const paraPages = new Map();
  for (const f of pages) {
    const { paras, entry } = info.get(f);
    for (const p of new Set(paras.map((x) => normPara(x, entry)))) {
      if (p.length < 30) continue;
      if (!paraPages.has(p)) paraPages.set(p, []);
      paraPages.get(p).push(f);
    }
  }
  const REPEAT_MIN = 8;
  const commonParas = new Set();
  for (const [p, fs] of paraPages) {
    if (fs.length < REPEAT_MIN) continue;
    commonParas.add(p);
    add("F 반복 문단", fs[0], p, `같은 문단이 ${fs.length}개 오류 코드 페이지에 반복됨(예: ${fs.slice(0, 3).join(", ")})`, fs.length >= 25 ? "보통" : "낮음",
      "항목별로 다른 내용으로 바꾸거나, 정말 공통 안내라면 한 곳(공용 박스)으로 모으고 본문에서는 빼기. 애드센스 '반복 콘텐츠' 위험 완화");
  }
  const shingles = (f) => {
    const { paras, entry } = info.get(f);
    const words = paras.map((p) => normPara(p, entry)).filter((p) => !commonParas.has(p)).join(" ").split(/\s+/);
    const set = new Set();
    for (let i = 0; i + 3 < words.length; i++) set.add(words.slice(i, i + 4).join(" "));
    return set;
  };
  const sh = new Map(pages.map((f) => [f, shingles(f)]));
  for (let i = 0; i < pages.length; i++) for (let j = i + 1; j < pages.length; j++) {
    const a = sh.get(pages[i]), b = sh.get(pages[j]);
    if (a.size < 30 || b.size < 30) continue;
    let inter = 0; for (const x of a) if (b.has(x)) inter++;
    const jac = inter / (a.size + b.size - inter);
    if (jac >= 0.5) add("F 중복 콘텐츠", pages[i], `${pages[i]} ↔ ${pages[j]}`, `공통 문단을 뺀 본문의 4단어 조각 유사도 ${(jac * 100).toFixed(0)}%`, jac >= 0.7 ? "높음" : "보통", "병합(301·canonical) 또는 한쪽 본문을 항목 고유 내용으로 보강");
  }

  // ===== G. 내부 링크 오류 =====
  const jsBlob = readdirSync(root).filter((x) => x.endsWith(".js") && x !== "search-index.js").map((x) => read(x)).join("\n");
  const jsHasId = (a) => jsBlob.includes(`id="${a}`) || jsBlob.includes(`id=\\"${a}`);
  const idCache = new Map();
  const idsOf = (file) => { if (!idCache.has(file)) idCache.set(file, new Set([...read(file).matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]))); return idCache.get(file); };
  for (const f of pages) {
    const { html } = info.get(f);
    const body = html.replace(/<script[\s\S]*?<\/script>/g, "");
    for (const m of body.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
      const href = decode(m[1]);
      if (/^(https?:|mailto:|tel:|javascript:|\/\/)/.test(href)) continue;
      const [path, anchor] = href.replace(/^\.?\//, "").split("#");
      const target = path === "" ? f : path.split("?")[0];
      if (!target.endsWith(".html") && path !== "") continue;
      if (!existsSync(join(root, target))) { add("G 내부 링크", f, `${strip(m[2])} → ${href}`, "대상 파일이 없음", "높음", "링크 수정 또는 제거"); continue; }
      if (anchor && !/=/.test(anchor) && !idsOf(target).has(anchor) && !jsHasId(anchor)) // '#n=…'은 진단 도구가 읽는 상태값이라 id가 아님
       add("G 내부 링크", f, `${strip(m[2])} → ${href}`, `대상 페이지에 #${anchor} 앵커가 없음`, "보통", "앵커 id 확인");
      // 링크 글자의 코드와 대상 페이지 코드 대조
      const lt = strip(m[2]);
      const lc = lt.match(/^(0x[0-9a-f]{3,8})\b/i);
      const tf = target.match(/^error-code-(0x[0-9a-f]+)\.html$/i);
      if (lc && tf && norm(lc[1]) !== norm(tf[1])) add("G 내부 링크", f, `${lt.slice(0, 50)} → ${target}`, `링크 글자의 코드(${norm(lc[1])})와 대상 페이지 코드(${norm(tf[1])})가 다름`, "높음", "링크 대상 또는 글자 수정");
    }
  }
  // data.js의 link·detailPage·relatedSymptom 대상 확인
  for (const e of data.errorCodes) for (const k of ["link", "detailPage", "relatedSymptom"]) {
    const v = e[k];
    if (v && /\.html$/.test(v) && !existsSync(join(root, v))) add("G 내부 링크", String(e.detailPage || e.link || e.code), `${e.code}.${k} = ${v}`, "data.js가 가리키는 파일이 없음", "높음", "data.js 수정 후 파생 파일 재생성");
  }

  findings.sort((a, b) => SEV[a.severity] - SEV[b.severity] || a.rule.localeCompare(b.rule) || a.file.localeCompare(b.file));
  return { findings, pageCount: pages.length, stats: { ...stats, groups: groups.length } };
}

export function renderMarkdown({ findings, pageCount, stats }, date) {
  const byRule = {};
  for (const f of findings) (byRule[f.rule] ||= []).push(f);
  const sev = (s) => findings.filter((f) => f.severity === s).length;
  let out = `# 오류 코드 페이지 콘텐츠 감사 (${date})\n\n- 대상: error-code-*.html ${pageCount}개(이동용 noindex 페이지 제외) + error-codes-index.html\n- 발견: ${findings.length}건 (높음 ${sev("높음")} · 보통 ${sev("보통")} · 낮음 ${sev("낮음")})\n- **읽기 전용 감사입니다.** 자동 규칙이라 오탐이 있을 수 있으며, 어떤 항목도 자동으로 고치지 않았습니다.\n- 점검 범위(0건이어도 검사했다는 뜻): 16진수 코드 페이지 ${stats.hexPages}개, 그중 공식 Bug Check 이름 대조 ${stats.bugcheckChecked}개, 목록 그룹 ${stats.groups}개\n\n`;
  out += "| 규칙 | 건수 | 높음 | 보통 | 낮음 |\n|---|---|---|---|---|\n";
  for (const [r, list] of Object.entries(byRule).sort()) out += `| ${r} | ${list.length} | ${list.filter((x) => x.severity === "높음").length} | ${list.filter((x) => x.severity === "보통").length} | ${list.filter((x) => x.severity === "낮음").length} |\n`;
  for (const [r, list] of Object.entries(byRule).sort()) {
    out += `\n## ${r} (${list.length}건)\n`;
    for (const f of list) out += `\n- **[${f.severity}] ${f.file}**\n  - 문제 문장: ${f.sentence}\n  - 발견 근거: ${f.evidence}\n  - 수정 제안: ${f.suggestion}\n`;
  }
  return out;
}
