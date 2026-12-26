// 수리 의뢰 블록 (2026-10-27)
//
// 콘텐츠 페이지 본문 끝에 "카카오톡으로 증상 보내기" 블록을 넣는다.
// - 오류코드·증상 상세 페이지는 app.js가 본문을 다시 그리므로 DOMContentLoaded 이후에 넣는다.
// - 본문하단 광고(.ad-unit, slot 1101059097)가 본문 안에 있으면 그 "위"에 넣는다.
//   상세 페이지처럼 광고가 본문 section 바깥(main 직속)에 있으면 본문 끝에 넣는 것만으로 광고 위가 된다.
// - 계산기·정책 페이지 등은 스크립트 태그에 data-banner-only를 붙여 상단 띠배너만 보여준다 (scripts/apply-repair-cta.py).
// - 상단 띠배너(2026-11-17)는 이 스크립트가 들어간 모든 페이지에 뜬다. 닫으면 그 탭 세션 동안 숨긴다.
// - 연락처·가격·지역은 아래 REPAIR 값만 고치면 전 페이지에 반영된다.
(() => {
  const feedbackScript = document.createElement("script");
  feedbackScript.src = "guide-feedback.js?v=feedback-20261204a";
  feedbackScript.defer = true;
  document.head.append(feedbackScript);

  if (window.__itsvcRepairCta) return;
  window.__itsvcRepairCta = true;

  // data-banner-only로 로드됐으면 하단 의뢰 블록은 넣지 않는다.
  const selfScript = document.currentScript || document.querySelector('script[src*="repair-cta.js"]');
  const bannerOnly = !!(selfScript && selfScript.hasAttribute("data-banner-only"));
  const pageName = location.pathname.split("/").pop() || "index.html";

  // ── 수리 의뢰 블록 (2026-10-27) ─────────────────────────────────────
  const REPAIR = {
    kakaoUrl: "https://pf.kakao.com/_xgExbWX/chat",
    remoteUrl: "remote-support.html",
    // 전화 문의 번호(예: "010-0000-0000"). 비워 두면 모바일 하단 고정 바에서 전화 버튼을 숨긴다. 번호가 바뀌면 여기만 고친다.
    phone: "0505-700-8253",
    remotePrice: "30분 1만원",
    visitPrice: "3만원 (원거리 4만원)",
    areas: "인천 검단구·서해구 청라, 김포, 고양, 파주",
  };

  // 하드웨어 가이드 → 관련 부품 A/S 안내(parts-support.html#앵커). 목록에 없는 페이지에는 붙이지 않는다.
  const PART_LABEL = { cpu: "CPU", board: "메인보드", gpu: "그래픽카드", memory: "메모리", storage: "SSD·HDD", psu: "파워", monitor: "모니터" };
  const HARDWARE_PARTS = {
    "hardware-amd-cpu-cooler-pressure-no-post": ["cpu", "board"],
    "hardware-ddr5-dual-channel-xmp-issue": ["memory", "board"],
    "hardware-dual-monitor-dp-not-detected": ["gpu", "monitor"],
    "hardware-external-drive-not-detected": ["storage"],
    "hardware-external-monitor-connect-blackout": ["monitor"],
    "hardware-game-lag-fps-drop": ["gpu"],
    "hardware-gaming-reboot": ["psu", "gpu"],
    "hardware-gpu-artifacts": ["gpu"],
    "hardware-gpu-coil-whine": ["gpu"],
    "hardware-gpu-not-detected": ["gpu", "board"],
    "hardware-gpu-tdr-pcie-whea-combination": ["gpu", "board"],
    "hardware-hdd-clicking-noise": ["storage"],
    "hardware-monitor-color-abnormal": ["monitor"],
    "hardware-monitor-refresh-rate-stuck": ["monitor"],
    "hardware-no-display": ["gpu", "monitor", "memory"],
    "hardware-no-power": ["psu", "board"],
    "hardware-nvidia-app-install-error": ["gpu"],
    "hardware-nvme-delay": ["storage", "board"],
    "hardware-overheat-shutdown": ["cpu", "gpu"],
    "hardware-rtx-50-driver-issues": ["gpu"],
    "hardware-screen-flicker": ["monitor", "gpu"],
    "hardware-screen-tearing": ["monitor", "gpu"],
  };

  const ensureRepairStyle = () => {
    if (document.getElementById("repair-cta-style")) return;
    const style = document.createElement("style");
    style.id = "repair-cta-style";
    style.textContent = `
.repair-cta{margin:32px 0 8px;padding:22px 22px 18px;border:1px solid var(--line,#dadce0);border-left:4px solid var(--accent-link,#1967d2);
  border-radius:10px;background:var(--panel-strong,#f5f5f7);color:var(--text,#202124)}
.repair-cta__eyebrow{margin:0 0 6px;font-size:.8rem;font-weight:700;letter-spacing:.04em;color:var(--accent-link,#1967d2)}
.repair-cta p.repair-cta__title{color:var(--text,#202124);margin:0 0 8px;font-size:1.2rem;font-weight:800;line-height:1.4}
.repair-cta__desc{margin:0 0 14px;color:var(--text-secondary,#5f6368);line-height:1.65}
.repair-cta__plans{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0 0 16px;padding:0;list-style:none}
.repair-cta .repair-cta__plans li{margin:0;min-width:0;padding:12px 14px;border:1px solid var(--line,#dadce0);border-radius:8px;background:var(--panel,#fff)}
.repair-cta__plans b{display:block;margin-bottom:2px}
.repair-cta__plans span{display:block;font-size:.9rem;color:var(--text-secondary,#5f6368);line-height:1.5}
.repair-cta__plans em{font-style:normal;font-weight:700;color:var(--text,#202124)}
.repair-cta__actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.repair-cta__kakao{display:inline-flex;align-items:center;gap:8px;padding:11px 18px;border-radius:8px;background:#FEE500;color:#191919!important;
  font-weight:800;text-decoration:none!important}
.repair-cta__copy{padding:10px 14px;border-radius:8px;border:1px solid var(--line,#dadce0);background:var(--panel,#fff);color:var(--text,#202124);
  font:inherit;font-weight:600;cursor:pointer}
.repair-cta__kakao:focus-visible,.repair-cta__copy:focus-visible{outline:2px solid var(--accent-link,#1967d2);outline-offset:2px}
.repair-cta__more{font-weight:600;color:var(--accent-link,#1967d2)}
.repair-cta__hint{margin:10px 0 0;font-size:.85rem;color:var(--muted,#9aa0a6)}
.repair-cta__parts{margin:12px 0 0;font-size:.9rem;color:var(--text-secondary,#5f6368);line-height:1.7}
.repair-cta__parts a{font-weight:600;color:var(--accent-link,#1967d2)}
.repair-cta__fallback{margin:12px 0 0}
.repair-cta__fallback p{margin:0 0 6px;font-size:.88rem;color:var(--text-secondary,#5f6368)}
.repair-cta__fallback textarea{width:100%;min-height:150px;box-sizing:border-box;padding:10px;border:1px solid var(--line,#dadce0);border-radius:8px;
  background:var(--panel,#fff);color:var(--text,#202124);font:inherit;font-size:.9rem;line-height:1.5}
.cta-topbar{display:flex;align-items:center;justify-content:center;gap:10px;position:relative;padding:9px 44px 9px 16px;border-bottom:1px solid var(--line,#dadce0);
  background:var(--panel-strong,#f5f5f7);color:var(--text,#202124);font-size:.92rem;line-height:1.45;text-align:center}
.cta-topbar__link{font-weight:800;color:var(--accent-link,#1967d2);text-decoration:none;white-space:nowrap}
.cta-topbar__link:hover{text-decoration:underline}
.cta-topbar__close{position:absolute;right:8px;top:50%;transform:translateY(-50%);width:32px;height:32px;padding:0;border:0;border-radius:6px;background:transparent;
  color:var(--text-secondary,#5f6368);font-size:20px;line-height:1;cursor:pointer}
.cta-topbar__close:hover{background:rgba(128,128,128,.18)}
.cta-topbar__link:focus-visible,.cta-topbar__close:focus-visible{outline:2px solid var(--accent-link,#1967d2);outline-offset:2px}
@media (max-width:560px){.cta-topbar{font-size:.86rem;padding:8px 40px 8px 12px}.repair-cta__plans{grid-template-columns:1fr}.repair-cta__kakao,.repair-cta__copy{width:100%;justify-content:center}}
@media print{.cta-topbar,.repair-cta{display:none!important}}
.guide-summary{margin:16px 0 20px;padding:16px 18px;border:1px solid var(--line,#dadce0);border-left:4px solid var(--accent-link,#1967d2);border-radius:10px;background:var(--panel-strong,#f5f5f7);color:var(--text,#202124)}
.guide-summary__eyebrow{margin:0 0 8px;font-size:.8rem;font-weight:700;letter-spacing:.04em;color:var(--accent-link,#1967d2)}
.guide-summary dl{display:grid;gap:8px;margin:0}
.guide-summary dl>div{display:grid;grid-template-columns:110px 1fr;gap:10px;align-items:baseline}
.guide-summary dt{font-weight:700;font-size:.9rem;color:var(--text-secondary,#5f6368)}
.guide-summary dd{margin:0;line-height:1.6}
.guide-summary__risk{display:inline-block;padding:1px 10px;border-radius:999px;font-weight:700;font-size:.85rem}
.guide-summary__risk--low{background:#dcfce7;color:#166534}.guide-summary__risk--mid{background:#fef3c7;color:#92400e}.guide-summary__risk--high{background:#fee2e2;color:#991b1b}
.guide-summary__note{margin:10px 0 0;font-size:.8rem;color:var(--muted,#9aa0a6);line-height:1.5}
.cta-mobilebar{display:none}
@media (max-width:720px){
  .guide-summary dl>div{grid-template-columns:1fr;gap:2px}
  .cta-mobilebar{position:fixed;left:0;right:0;bottom:0;z-index:60;display:flex;gap:8px;padding:8px 10px calc(8px + env(safe-area-inset-bottom));background:var(--panel-strong,#f5f5f7);border-top:1px solid var(--line,#dadce0);box-shadow:0 -2px 10px rgba(0,0,0,.08)}
  .cta-mobilebar__btn{flex:1 1 0;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:8px;border:1px solid var(--line,#dadce0);background:var(--panel,#fff);color:var(--text,#202124)!important;font-weight:700;font-size:.9rem;text-decoration:none!important}
  .cta-mobilebar__btn--kakao{background:#FEE500;border-color:#FEE500;color:#191919!important}
  .cta-mobilebar__btn--main{background:var(--accent-link,#1967d2);border-color:var(--accent-link,#1967d2);color:#fff!important}
  body.has-mobilebar{padding-bottom:64px}
}
@media print{.cta-mobilebar,.guide-summary{display:none!important}}
@media (prefers-color-scheme:dark){.guide-summary__risk--low{background:#14532d;color:#bbf7d0}.guide-summary__risk--mid{background:#451a03;color:#fde68a}.guide-summary__risk--high{background:#450a0a;color:#fecaca}}
`;
    document.head.append(style);
  };

  const track = (action) => {
    try {
      if (typeof window.gtag === "function") {
        window.gtag("event", "repair_cta", { cta_action: action, page_path: location.pathname });
      }
    } catch (error) { /* 측정 실패는 무시 */ }
  };

  // 진단 도구에 결과가 떠 있으면 그 텍스트도 문의 내용에 넣는다(펼쳐진 결과 영역만, 최대 1200자).
  // 빈 상태 안내("코드를 입력하면 …")와 검색 실패 안내는 제목·목록·카드 없이 <p>만 있어서 결과로 보지 않는다.
  const RESULT_SELECTOR = "[data-code-result],[data-event-result],[data-log-result],[data-ai-result],[data-timeline-result],[data-basket-analysis-result],[data-dmp-result]";
  const REAL_RESULT_MARKUP = "h2,h3,h4,article,ul,ol,table,[class*='card'],[class*='head']";
  const collectResultText = () => {
    const texts = [];
    document.querySelectorAll(RESULT_SELECTOR).forEach((el) => {
      if (el.hidden || el.closest("[hidden]") || !el.querySelector(REAL_RESULT_MARKUP)) return;
      const clone = el.cloneNode(true);
      clone.querySelectorAll("button, script, style, .result-card-actions, [hidden]").forEach((node) => node.remove());
      clone.querySelectorAll("li").forEach((li) => li.prepend("• "));
      clone.querySelectorAll("h2, h3, h4, p, li, tr, article, section, div").forEach((node) => node.append("\n"));
      const text = (clone.textContent || "").split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter((line) => line.length > 1).join("\n");
      if (text) texts.push(text);
    });
    const joined = texts.filter((text, i) => !texts.some((other, j) => j !== i && other.length > text.length && other.includes(text))).join("\n");
    return joined.length > 1200 ? `${joined.slice(0, 1200)}…` : joined;
  };

  const buildMessage = () => {
    const feedback = window.itsvcRepairContext || {};
    const lines = [
      "[itsvc.co.kr 문의 참고]",
      `페이지: ${document.title.trim()}`,
      `주소: ${location.href}`,
    ];
    const result = collectResultText();
    if (feedback.pageCode) lines.push("페이지 코드:", feedback.pageCode);
    if (feedback.stuckStep) lines.push("막힌 단계:", feedback.stuckStepLabel || feedback.stuckStep);
    if (result) lines.push("진단 결과:", result);
    lines.push("증상: ", "언제부터: ", "지역(방문 희망 시): ");
    return lines.join("\n");
  };

  // 클립보드 API → 구형 execCommand 순으로 시도하고, 둘 다 안 되면 false를 돌려준다.
  const copyText = async (text) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) { /* 아래 방법으로 이어서 시도 */ }
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.cssText = "position:fixed;top:0;left:0;opacity:0";
    document.body.append(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand("copy"); } catch (error) { ok = false; }
    area.remove();
    return ok;
  };

  const partsLinksHtml = () => {
    const parts = HARDWARE_PARTS[pageName.replace(/\.html$/, "")];
    if (!parts) return "";
    const links = parts.map((key) => `<a href="parts-support.html#${key}" data-as-link="${key}">${PART_LABEL[key]}</a>`).join(" · ");
    return `<p class="repair-cta__parts">부품 고장이 의심되면 제조사 공식 A/S부터 확인하세요: ${links} 안내</p>`;
  };


  // ── 증상 분류(2026-11-26) ──────────────────────────────────────────────
  // 페이지 이름으로 증상 유형을 나눠 하단 CTA와 상단 요약 카드의 문구·링크를 고른다.
  // 위험도·원격 가능 여부는 데이터가 아니라 유형별 일반 기준을 보여 주는 참고 표시다(카드 하단에 그렇게 밝힌다).
  const pageKey = pageName.replace(/\.html$/, "");
  const classify = () => {
    if (/^game-|(battlenet|fconline|lol|lostark|maplestory|steam|suddenattack|vanguard|easyanticheat|dxgi)/.test(pageKey) || pageKey === "windows-game-launch-error") return "game";
    if (/^hardware-(no-power|no-display|laptop-charge|laptop-battery|condensation|overheat|ddr5|amd-cpu|gpu-not|psu)|^laptop-|bootmgr|auto-repair/.test(pageKey)) return "visit";
    if (/(hdd|ssd|nvme|external-drive|disk|storage|bitlocker|nas-)/.test(pageKey)) return "storage";
    if (/^error-code-0x0000|bsod|bugcheck|critical-process|whea|kernel-power|tdr|c000021a|c0000005/.test(pageKey)) return "bsod";
    if (/^windows-(store|ms-account|activation|update|app-|install|search|copy|kakaotalk|certificate|phone|shell|11|10|clean-boot)/.test(pageKey)) return "software";
    if (/^(network|windows-printer|windows-remote)|dns|wifi|internet/.test(pageKey)) return "remote";
    return "general";
  };
  const PROFILES = {
    bsod: { title: "블루스크린은 덤프로 원인부터 좁힙니다", desc: "미니덤프 분석기로 정지 코드와 문제 모듈을 먼저 확인하고, 반복되면 원격 점검으로 드라이버·설정을 봅니다.", tool: ["minidump-analyzer.html", "미니덤프 분석기"], risk: "주의", remote: "가능(하드웨어 교체가 필요하면 방문)", wizard: ["pc-boot-check.html", "컴퓨터 안 켜질 때 자가진단"] },
    visit: { title: "하드웨어 점검이 필요하다면 방문 점검", desc: "전원·화면·부팅 문제는 부품 확인이 필요한 경우가 많습니다. 먼저 카카오톡으로 증상을 보내 주시면 원격으로 가능한지 방문이 필요한지 안내합니다.", tool: ["pc-boot-check.html", "컴퓨터 안 켜질 때 자가진단"], risk: "전문가 권장", remote: "제한적(방문 점검 권장)", wizard: ["pc-boot-check.html", "컴퓨터 안 켜질 때 자가진단"] },
    storage: { title: "자료가 걸려 있다면 백업 먼저, 점검은 전문가에게", desc: "저장장치 이상은 계속 쓸수록 자료가 상할 수 있습니다. 중요한 파일을 먼저 다른 곳에 복사한 뒤 상태를 확인하세요. 혼자 어렵다면 상담해 드립니다.", tool: ["ssd-health-check.html", "SSD 건강 판정"], risk: "전문가 권장", remote: "가능(자료 백업·상태 확인) · 불량이면 교체 방문", wizard: ["pc-storage-check.html", "저장장치·자료 자가진단"] },
    game: { title: "게임 오류는 드라이버·설정 원격 점검", desc: "게임별 오류 안내를 따라 해도 안 되면 그래픽 드라이버, 보안 프로그램, 런처 설정을 원격으로 함께 확인합니다.", tool: ["games-diagnostic.html", "게임 오류 진단 센터"], risk: "낮음", remote: "가능", wizard: ["pc-software-check.html", "Windows·프로그램 자가진단"] },
    software: { title: "프로그램·설정 문제는 원격 점검으로 빠르게", desc: "프로그램 실행, 업데이트, 계정 문제는 화면을 함께 보며 원인을 찾는 것이 가장 빠릅니다. 원격 점검은 30분 단위로 진행합니다.", tool: ["pc-software-check.html", "Windows·프로그램 자가진단"], risk: "낮음", remote: "가능", wizard: ["diagnostic.html", "PC 진단 도구"] },
    remote: { title: "설정·인터넷 문제는 원격 점검으로 빠르게", desc: "설정과 연결 문제는 화면을 함께 보며 원인을 찾는 것이 가장 빠릅니다. 원격 점검은 30분 단위로 진행합니다.", tool: ["pc-network-check.html", "인터넷·네트워크 자가진단"], risk: "낮음", remote: "가능", wizard: ["pc-software-check.html", "Windows·프로그램 자가진단"] },
    general: { title: "직접 해결이 어렵다면 원격 점검 30분 1만원", desc: "", tool: ["diagnostic.html", "PC 진단 도구"], risk: "낮음", remote: "가능", wizard: ["pc-software-check.html", "Windows·프로그램 자가진단"] },
  };
  const profile = () => PROFILES[classify()];

  const escapeHtml = (value) => String(value == null ? "" : value).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const clip = (text, max) => { const t = String(text || "").replace(/\s+/g, " ").trim(); return t.length > max ? t.slice(0, max - 1) + "…" : t; };

  const makeSummaryCard = () => {
    const data = window.SITE_DATA || {};
    // 오류 코드 페이지는 연결된 증상이 아니라 그 코드 자신의 원인·점검을 요약한다(증상 데이터는 다른 원인을 말할 수 있음).
    const pageCode = (document.querySelector("[data-error-code-page]") || {}).getAttribute ? document.querySelector("[data-error-code-page]").getAttribute("data-error-code-page") : "";
    const codeItem = pageCode && (data.errorCodes || []).find((e) => String(e.code).toLowerCase() === pageCode.toLowerCase());
    const item = codeItem || (data.symptoms && data.symptoms[0]) || (data.errorCodes && data.errorCodes[0]);
    if (!item) return null;
    const causes = (item.causes || []).slice(0, 2).map((c) => clip(c, 70));
    const first = (item.checks || [])[0];
    if (!causes.length && !first) return null;
    const p = profile();
    const card = document.createElement("aside");
    card.className = "guide-summary";
    card.setAttribute("aria-label", "한눈에 보는 요약");
    const toolHref = p.tool[0] === pageName ? null : p.tool;
    card.innerHTML = `<p class="guide-summary__eyebrow">한눈에 보는 요약</p>
      <dl>
        ${causes.length ? `<div><dt>예상 원인</dt><dd>${causes.map(escapeHtml).join(" · ")}</dd></div>` : ""}
        ${first ? `<div><dt>가장 먼저 할 일</dt><dd>${escapeHtml(clip(first, 130))}</dd></div>` : ""}
        <div><dt>위험도</dt><dd><span class="guide-summary__risk guide-summary__risk--${p.risk === "낮음" ? "low" : p.risk === "주의" ? "mid" : "high"}">${p.risk}</span></dd></div>
        <div><dt>원격 점검</dt><dd>${escapeHtml(p.remote)}</dd></div>
        ${toolHref ? `<div><dt>관련 진단 도구</dt><dd><a href="${toolHref[0]}">${toolHref[1]}</a>${p.wizard && p.wizard[0] !== toolHref[0] ? ` · <a href="${p.wizard[0]}">${p.wizard[1]}</a>` : ""}</dd></div>` : ""}
      </dl>
      <p class="guide-summary__note">위험도와 원격 점검 가능 여부는 증상 유형별 일반 기준의 참고 표시이며, 실제 상태에 따라 달라질 수 있습니다.</p>`;
    return card;
  };

  const placeSummary = () => {
    const section = document.querySelector("[data-symptom-detail-page], [data-error-code-page]");
    if (!section || section.querySelector(".guide-summary")) return;
    const card = makeSummaryCard();
    if (!card) return;
    ensureRepairStyle();
    // 게임 오류 상세는 위쪽에 '먼저 해 볼 것'이 있으므로 요약 카드를 한눈에 보기 아래에 둔다.
    const afterQuick = section.querySelector(".lead + .quick-answer") && section.querySelector(".code-glance");
    const anchor = afterQuick || section.querySelector(".lead") || section.querySelector("h2");
    if (anchor) anchor.after(card);
    else section.prepend(card);
  };

  // 모바일 하단 고정 바: 전화(번호가 있을 때)·카카오톡·원격 점검 신청. 입력이 많은 분석 도구 화면은 가리지 않도록 제외한다.
  const placeMobileBar = () => {
    if (document.querySelector(".cta-mobilebar") || pageName === REPAIR.remoteUrl) return;
    ensureRepairStyle();
    const bar = document.createElement("nav");
    bar.className = "cta-mobilebar";
    bar.setAttribute("aria-label", "빠른 문의");
    const remoteHref = document.getElementById("remote-card") ? "#remote-card" : REPAIR.remoteUrl;
    bar.innerHTML = `${REPAIR.phone ? `<a class="cta-mobilebar__btn" href="tel:${REPAIR.phone.replace(/[^\d+]/g, "")}" data-mb="tel">전화 문의</a>` : ""}<a class="cta-mobilebar__btn cta-mobilebar__btn--kakao" href="${REPAIR.kakaoUrl}" target="_blank" rel="noopener" data-mb="kakao">카카오톡</a><a class="cta-mobilebar__btn cta-mobilebar__btn--main" href="${remoteHref}" data-mb="remote">원격 점검 신청</a>`;
    bar.addEventListener("click", (event) => { const a = event.target.closest("[data-mb]"); if (a) track(`mobilebar_${a.dataset.mb}`); });
    document.body.append(bar);
    document.body.classList.add("has-mobilebar");
  };

  const makeRepairCta = () => {
    const box = document.createElement("aside");
    box.className = "repair-cta";
    box.setAttribute("aria-label", "수리 의뢰");
    box.innerHTML = `
      <img class="repair-cta__panda" src="assets/brand/logo-head.webp" width="84" height="84" alt="" loading="lazy">
      <p class="repair-cta__eyebrow">수리 의뢰</p>
      <p class="repair-cta__title">${profile().title}</p>
      <p class="repair-cta__desc">${profile().desc ? escapeHtml(profile().desc) + "<br><br>" : ""}이 사이트는 PC 출장 수리 기사 <b>아이티에스</b>가 운영합니다. 먼저 원격으로 점검하고, 부품 교체가 필요하면 방문해서 수리합니다.</p>
      <ul class="repair-cta__plans">
        <li><b>원격 점검 · 전국</b><span>30분 단위 점검</span><span><em>${REPAIR.remotePrice}</em></span></li>
        <li><b>방문 수리</b><span>${REPAIR.areas}</span><span>출장비 <em>${REPAIR.visitPrice}</em></span></li>
      </ul>
      <div class="repair-cta__actions">
        <a class="repair-cta__kakao" href="${REPAIR.kakaoUrl}" target="_blank" rel="noopener">카카오톡으로 증상 보내기</a>
        <button type="button" class="repair-cta__copy">증상 복사</button>
        ${profile().tool && profile().tool[0] !== pageName ? `<a class="repair-cta__more" href="${profile().tool[0]}">${profile().tool[1]} →</a>` : ""}
        <a class="repair-cta__more" href="${REPAIR.remoteUrl}" data-remote-link>원격지원 안내 →</a>
        <a class="repair-cta__more" href="pricing.html">요금 자세히 보기 →</a>
      </div>
      <p class="repair-cta__hint">"증상 복사"를 누른 뒤 카카오톡 채팅창에 붙여 넣으면 보고 계신 페이지와 진단 결과가 그대로 전달됩니다.</p>
      ${partsLinksHtml()}`;

    box.querySelector(".repair-cta__kakao").addEventListener("click", () => track("kakao"));
    box.querySelector("[data-remote-link]").addEventListener("click", () => {
      track("remote_page");
      // GA4 이벤트 만들기로는 매개변수 조건 이벤트를 못 만들어 원격 점검 안내 클릭을 직접 전송(주요 이벤트 후보).
      try { if (typeof window.gtag === "function") window.gtag("event", "remote_click", { cta_action: "remote_page", page_path: location.pathname }); } catch (error) { /* 측정 실패는 무시 */ }
    });
    box.querySelectorAll("[data-as-link]").forEach((link) => link.addEventListener("click", () => track(`as_${link.dataset.asLink}`)));

    const copyBtn = box.querySelector(".repair-cta__copy");
    copyBtn.addEventListener("click", async () => {
      track("copy");
      const message = buildMessage();
      const ok = await copyText(message);
      box.querySelector(".repair-cta__fallback")?.remove();
      if (ok) {
        copyBtn.textContent = "복사됨 ✓";
      } else {
        const fallback = document.createElement("div");
        fallback.className = "repair-cta__fallback";
        fallback.setAttribute("role", "status");
        fallback.innerHTML = `<p>자동 복사가 되지 않았습니다. 아래 내용을 직접 선택해 복사한 뒤 카카오톡 채팅창에 붙여 넣어 주세요.</p><textarea readonly aria-label="문의 내용"></textarea>`;
        const area = fallback.querySelector("textarea");
        area.value = message;
        box.append(fallback);
        area.focus();
        area.select();
        copyBtn.textContent = "직접 복사해 주세요";
      }
      setTimeout(() => { copyBtn.textContent = "증상 복사"; }, 2500);
    });
    return box;
  };

  // ── 상단 띠배너 (2026-11-17) ────────────────────────────────────────
  // 닫으면 같은 탭 세션에서는 다시 뜨지 않는다. 저장소를 못 쓰는 환경에서는 그 화면에서만 숨긴다.
  const BANNER_KEY = "itsvc_cta_topbar_closed";
  const bannerClosed = () => { try { return sessionStorage.getItem(BANNER_KEY) === "1"; } catch (error) { return false; } };
  const rememberBannerClosed = () => { try { sessionStorage.setItem(BANNER_KEY, "1"); } catch (error) { /* 저장 불가 — 무시 */ } };

  const placeBanner = () => {
    if (pageName === REPAIR.remoteUrl || document.querySelector(".cta-topbar") || bannerClosed()) return;
    ensureRepairStyle();
    const bar = document.createElement("div");
    bar.className = "cta-topbar";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", "원격 점검 안내");
    bar.innerHTML = `<span><span class="cta-topbar__extra">직접 해결이 어렵다면 </span><b>원격 점검 30분 1만원</b><span class="cta-topbar__extra"> · 전국 어디서나 가능</span></span><a class="cta-topbar__link" href="${REPAIR.remoteUrl}"><span class="cta-topbar__extra">원격지원&nbsp;</span>안내<span class="cta-topbar__extra">&nbsp;보기</span>&nbsp;→</a><button type="button" class="cta-topbar__close" aria-label="안내 닫기">×</button>`;
    bar.querySelector(".cta-topbar__link").addEventListener("click", () => track("banner"));
    bar.querySelector(".cta-topbar__close").addEventListener("click", () => {
      rememberBannerClosed();
      bar.remove();
      track("banner_close");
    });
    const header = document.querySelector("body > header, body > .site-header");
    if (header) header.before(bar);
    else document.body.prepend(bar);
  };

  const place = () => {
    const container = document.querySelector("main > .section, main > article.section, main > section");
    if (!container || container.querySelector(".repair-cta")) return;
    ensureRepairStyle();
    const cta = makeRepairCta();
    const bottomAd = Array.from(container.children).reverse()
      .find((el) => el.classList.contains("ad-unit") && el.querySelector('ins[data-ad-slot="1101059097"]'));
    if (bottomAd) bottomAd.before(cta);
    else container.append(cta);
    placeRelated(container, cta);
  };

  // ── 함께 볼 가이드 (2026-11-27) ────────────────────────────────────────
  // 본문 끝(수리 의뢰 블록 바로 아래, 하단 광고 위)에 같은 주제의 가이드 3개를 카드로 보여 준다. 방문당 페이지뷰를 늘리는 것이 목적이다.
  // 관련 글은 scripts/build-related-guides.mjs가 미리 계산한 related-guides.js(광고가 붙은 충실한 페이지만 대상)에서 읽는다.
  // 데이터 파일은 블록이 화면 근처에 올 때만 내려받아, 본문만 읽고 떠나는 방문자에게는 추가 전송이 없다.
  // 이미 "관련 글" 카드가 있는 페이지(증상 상세)에는 넣지 않는다. 카드 모양은 기존 .related-guide-* 스타일을 그대로 쓴다.
  const RELATED_LABEL = { "error-code": "오류 코드", event: "이벤트 해설", game: "게임 오류", hardware: "하드웨어 증상", windows: "윈도우 가이드", network: "네트워크", nas: "NAS" };
  const relatedLabel = (file) => RELATED_LABEL[(/^(error-code|event|game|hardware|windows|network|nas)-/.exec(file) || [])[1]] || "가이드";
  const loadRelatedData = () => new Promise((resolve) => {
    if (window.RELATED_GUIDES) return resolve(window.RELATED_GUIDES);
    const el = document.createElement("script");
    el.src = "related-guides.js";
    el.async = true;
    el.onload = () => resolve(window.RELATED_GUIDES || null);
    el.onerror = () => resolve(null);
    document.head.appendChild(el);
  });
  const placeRelated = (container, anchor) => {
    if (container.querySelector(".related-guide-grid, .related-guides")) return;
    const holder = document.createElement("section");
    holder.className = "related-guides";
    holder.style.margin = "28px 0 8px";
    anchor.after(holder);
    const show = () => loadRelatedData().then((data) => {
      const list = data && data.links && data.links[pageName];
      if (!list || !list.length || holder.childElementCount) return;
      const cards = list.filter((f) => data.titles && data.titles[f]).map((f) =>
        `<a class="related-guide-link" href="${escapeHtml(f)}"><strong>${escapeHtml(data.titles[f])}</strong><span>${escapeHtml(relatedLabel(f))}</span></a>`).join("");
      if (!cards) return;
      holder.innerHTML = `<h3>함께 볼 가이드</h3><div class="related-guide-grid">${cards}</div>`;
    });
    if ("IntersectionObserver" in window) {
      const io = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) { io.disconnect(); show(); }
      }, { rootMargin: "900px 0px" });
      io.observe(holder);
    } else {
      show();
    }
    holder.addEventListener("click", (event) => {
      const a = event.target.closest && event.target.closest("a");
      if (!a) return;
      const position = Array.from(holder.querySelectorAll("a")).indexOf(a) + 1;
      sendEvent("related_click", { position, target_path: "/" + a.getAttribute("href") });
    });
  };

  // ── 본문 링크 클릭 측정 (2026-11-17) ──────────────────────────────────
  // 방문자가 "해결에 쓸 만한 다음 행동"을 했는지 GA4에서 구분하기 위한 이벤트다.
  // 수집하는 값은 이동 종류·도메인·내부 경로뿐이며 검색어·입력값·개인정보는 보내지 않는다.
  //   outbound_official : 본문의 외부 링크(공식 문서·고객센터 등)
  //   affiliate_click   : 쿠팡 파트너스 링크
  //   tool_click        : 진단 도구로 이동
  //   next_page_click   : 다른 오류·게임·증상 가이드로 이동
  // 수리 문의(카카오·복사)는 위의 repair_cta 이벤트가 따로 담당한다.
  const sendEvent = (name, params) => {
    try {
      if (typeof window.gtag === "function") {
        window.gtag("event", name, Object.assign({ page_path: location.pathname, transport_type: "beacon" }, params));
      }
    } catch (error) { /* 측정 실패는 무시 */ }
  };

  const classifyInternal = (path) => {
    const file = path.replace(/^\//, "").replace(/\.html$/, "");
    // 진단·점검 도구 전체를 tool_click으로 센다(자가진단 7종·SSD·분석기·해상도 점검 포함, 2026-12-10).
    if (/^(diagnostic|minidump-analyzer|event-log-analyzer|ssd-health-check|display-resolution-check|pc-[a-z]+-check)$/.test(file)) return "tool_click";
    if (/^(error-code|event)-/.test(file)) return "next_page_click:error_code";
    if (/^game-/.test(file)) return "next_page_click:game";
    if (/^(hardware|windows|network|nas|laptop)-/.test(file)) return "next_page_click:symptom";
    if (/-guide$/.test(file)) return "next_page_click:guide";
    return null;
  };

  document.addEventListener("click", (event) => {
    const link = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!link || !link.closest("main")) return;
    // 수리 안내 상자의 문의 링크는 repair_cta가 따로 세므로 제외하되, 상자 안의 도구 링크만 tool_click으로 센다.
    const inCta = !!link.closest(".repair-cta");
    let url;
    try { url = new URL(link.getAttribute("href"), location.href); } catch (error) { return; }
    if (url.protocol !== "http:" && url.protocol !== "https:") return;

    if (url.hostname !== location.hostname) {
      if (inCta) return;
      if (/(^|\.)kakao\.com$/.test(url.hostname)) return;
      if (/(^|\.)coupang\.com$/.test(url.hostname) || /(^|\.)link\.coupang\.com$/.test(url.hostname)) {
        sendEvent("affiliate_click", { link_domain: url.hostname });
      } else {
        sendEvent("outbound_official", { link_domain: url.hostname });
      }
      return;
    }
    if (url.pathname === location.pathname) return;
    const kind = classifyInternal(url.pathname);
    if (!kind) return;
    if (inCta && kind !== "tool_click") return;
    const [name, target] = kind.split(":");
    // place: 링크가 놓인 자리(cta=하단 수리 상자, summary=첫 화면 요약, body=본문)
    const place = inCta ? "cta" : (link.closest(".guide-summary") ? "summary" : "body");
    sendEvent(name, target ? { target_type: target, target_path: url.pathname } : { target_path: url.pathname, place });
  }, true);

  const init = () => {
    placeBanner();
    if (!bannerOnly) {
      placeSummary();
      place();
      placeMobileBar();
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();

// 본문에 이름만 적힌 점검 프로그램 뒤에 제작사 공식 다운로드 페이지 링크를 붙인다(파일은 이 사이트에 올리지 않는다).
// 주소는 2026-12-11에 열림을 확인했다. MemTest86과 MemTest86+는 다른 프로그램이다.
// MemTest86 무료판에도 UEFI 부팅·멀티코어·Row Hammer 검사가 있다(memtest86.com/compare.html 확인).
(() => {
  if (/^en/i.test(document.documentElement.lang || "")) return;
  const TOOLS = [
    { name: "DDU", re: /DDU(?:\s*\(Display Driver Uninstaller\))?|Display Driver Uninstaller(?:\s*\(DDU\))?/, url: "https://www.wagnardsoft.com/display-driver-uninstaller-ddu" },
    { name: "CrystalDiskInfo", re: /CrystalDiskInfo|크리스탈\s?디스크\s?인포/, url: "https://crystalmark.info/en/software/crystaldiskinfo/" },
    // "HWiNFO 로그·기록·시각"은 프로그램이 아니라 올린 자료를 가리키는 말이라 링크를 붙이지 않는다
    // (분석 결과에서 "HWiNFO [공식 다운로드] 기록이 이 시각에 끊겼습니다"처럼 판정 문장이 갈라지던 문제).
    { name: "HWiNFO", re: /HWiNFO(?:64)?(?!64|\s*(?:센서 로그|로그|기록|시각|구간|시간별|CSV))/, url: "https://www.hwinfo.com/download/" },
    { name: "MemTest86", re: /MemTest86(?!\+)/i, url: "https://www.memtest86.com/download.htm", label: "무료판 다운로드(일반 점검에 충분) ↗", guide: "memtest86-usb-guide.html" },
    { name: "MemTest86+", re: /MemTest86\+/i, url: "https://memtest.org/" },
    { name: "CPU-Z", re: /CPU-Z/, url: "https://www.cpuid.com/softwares/cpu-z.html" },
    // 아래 항목은 2026-12-15에 제작사 페이지가 열리는 것을 확인했다(IPDT 4.5).
    { name: "Intel Processor Diagnostic Tool", re: /Intel Processor Diagnostic Tool|인텔 프로세서 진단 도구/, url: "https://www.intel.com/content/www/us/en/download/15951/intel-processor-diagnostic-tool.html" },
    { name: "OCCT", re: /OCCT/, url: "https://www.ocbase.com/download" },
    { name: "BlueScreenView", re: /BlueScreenView/, url: "https://www.nirsoft.net/utils/blue_screen_view.html" },
    { name: "ShellExView", re: /ShellExView/, url: "https://www.nirsoft.net/utils/shexview.html" },
    { name: "WinDbg", re: /WinDbg(?: Preview)?(?!\s*(?:Preview|방식|대조|의|와|가|!analyze|덤프 분석 가이드))/, url: "https://learn.microsoft.com/windows-hardware/drivers/debugger/" },
    { name: "Autoruns", re: /Autoruns/, url: "https://learn.microsoft.com/sysinternals/downloads/autoruns" },
    { name: "Process Explorer", re: /Process Explorer/, url: "https://learn.microsoft.com/sysinternals/downloads/process-explorer" },
    { name: "Process Monitor", re: /Process Monitor/, url: "https://learn.microsoft.com/sysinternals/downloads/procmon" },
    { name: "Visual C++ 재배포 패키지", once: true, re: /Visual C\+\+ 재배포(?: 가능)?(?: 패키지)?/, url: "https://learn.microsoft.com/cpp/windows/latest-supported-vc-redist" },
    { name: "DirectX 최종 사용자 런타임", once: true, re: /DirectX 최종 사용자(?: 웹)? 런타임/, url: "https://www.microsoft.com/download/details.aspx?id=35" },
    { name: "미디어 생성 도구", once: true, re: /Media Creation Tool(?:\s*\(미디어 생성 도구\))?|미디어 생성 도구(?:\s*\(Media Creation Tool\))?/, url: "https://www.microsoft.com/software-download/windows11" },
    { name: "PC 상태 확인 앱", once: true, re: /PC 상태 (?:확인|검사)(?:\s*\(PC Health Check\))?['’]? 앱|PC Health Check(?: 앱)?/, url: "https://support.microsoft.com/windows/how-to-use-the-pc-health-check-app-9c8abd9b-03ba-4e67-81ef-36f37caa7844" },
    { name: "MSI Afterburner", re: /MSI Afterburner/, url: "https://www.msi.com/Landing/afterburner/graphics-cards" },
    { name: "GPU-Z", re: /GPU-Z/, url: "https://www.techpowerup.com/gpuz/" },
    { name: "HWMonitor", re: /HWMonitor/, url: "https://www.cpuid.com/softwares/hwmonitor.html" },
    { name: "FurMark", re: /FurMark/, url: "https://geeks3d.com/furmark/" },
    { name: "3DMark", re: /3DMark/, url: "https://benchmarks.ul.com/3dmark" },
    { name: "Cinebench", re: /Cinebench(?! R\d)/, url: "https://www.maxon.net/en/downloads/cinebench-downloads" },
    { name: "SeaTools", re: /SeaTools/, url: "https://www.seagate.com/support/downloads/seatools/" },
    { name: "Samsung Magician", re: /Samsung Magician|삼성 매지션/, url: "https://semiconductor.samsung.com/consumer-storage/support/tools/" },
    { name: "Crucial Storage Executive", re: /Crucial Storage Executive/, url: "https://www.crucial.com/support/storage-executive" },
    { name: "AMD Cleanup Utility", re: /AMD Cleanup Utility|AMD 정리 (?:유틸리티|도구)/, url: "https://www.amd.com/en/resources/support-articles/faqs/GPU-601.html" },
    { name: "Argus Monitor", re: /Argus Monitor/, url: "https://www.argusmonitor.com/" },
  ];
  const SKIP = "a, button, h1, h2, summary, label, script, style, textarea, select, option, code, pre, nav, aside.guide-summary, .toc, [data-no-dl]";
  const scopeOf = (el) => el.closest(".game-err-card, section, article, main") || document.body;
  const link = (tool) => {
    const a = document.createElement("a");
    a.className = "dl-link";
    a.href = tool.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.setAttribute("data-dl", tool.name);
    a.setAttribute("aria-label", `${tool.name} 공식 다운로드(새 창)`);
    a.textContent = tool.label || "공식 다운로드 ↗";
    return a;
  };
  const apply = (root) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    TOOLS.forEach((tool) => {
      for (let i = 0; i < nodes.length; i += 1) {
        const node = nodes[i];
        const parent = node.parentElement;
        if (!parent || !node.isConnected || parent.closest(SKIP)) continue;
        const match = tool.re.exec(node.nodeValue);
        if (!match) continue;
        // once: 본문 곳곳에 되풀이되는 이름은 페이지에 한 번만(게임 오류 카드는 카드마다)
        const scope = tool.once && !parent.closest(".game-err-card") ? root : scopeOf(parent);
        if (scope.querySelector(`a[data-dl="${tool.name}"], a[href="${tool.url}"]`)) continue;
        const rest = node.splitText(match.index + match[0].length);
        nodes.splice(i + 1, 0, rest);
        parent.insertBefore(document.createTextNode(" "), rest);
        parent.insertBefore(link(tool), rest);
        if (tool.guide && !location.pathname.endsWith("/" + tool.guide)) {
          const how = document.createElement("a");
          how.className = "dl-link";
          how.href = tool.guide;
          how.textContent = "USB 만드는 법";
          parent.insertBefore(document.createTextNode(" "), rest);
          parent.insertBefore(how, rest);
        }
      }
    });
  };
  const start = () => {
    const root = document.getElementById("content") || document.querySelector("main");
    if (!root) return;
    if (!document.getElementById("dl-link-style")) {
      const style = document.createElement("style");
      style.id = "dl-link-style";
      style.textContent = ".dl-link{display:inline-block;padding:0 8px;border:1px solid var(--line,#dadce0);border-radius:999px;font-size:.82em;font-weight:700;text-decoration:none}";
      document.head.appendChild(style);
    }
    let timer = 0;
    const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(run, 200); });
    const run = () => {
      observer.disconnect();
      apply(root);
      observer.observe(root, { childList: true, subtree: true });
    };
    run();
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(start, 0), { once: true });
  else setTimeout(start, 0);
})();
