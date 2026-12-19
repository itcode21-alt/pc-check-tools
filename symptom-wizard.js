(() => {
  // 증상별 자가진단 공용 엔진 (2026-11-21)
  // 데이터(질문 흐름·단계)는 wizard-*.js가 window.ITSVC_WIZARD.nodes로 제공합니다.
  // 각 결과의 단계는 "직접 해보시겠어요?"를 먼저 묻고, 해본다면 준비물과 자세한 방법을 보여 줍니다.
  // 어렵다고 하거나 준비물이 없거나 limit 단계(분해·교체 시험 등)에 닿으면 문의·수리 요청으로 연결합니다.
  // 화면 구성(4단계 진행 막대, 선택 칩, 단계 목록, 체크리스트, 결과 카드)은 리디자인 시안(SelfCheckFlow)을 따르되,
  // 시안의 원인 후보 퍼센트는 예시 값이라 근거가 없어 넣지 않았습니다. 스타일은 symptom-wizard.css에 있습니다.
  // 입력은 브라우저에서만 처리되며 어디로도 전송하지 않습니다.
  const KAKAO_URL = "https://pf.kakao.com/_xgExbWX/chat";
  const VISIT = "visit";
  const REMOTE = "remote";
  const NODES = (window.ITSVC_WIZARD && window.ITSVC_WIZARD.nodes) || null;
  if (!NODES) return;
  // ── 화면 문구 (한국어 기본값) ─────────────────────────────────────────
  // 영문판은 wizard-ui-en.js가 window.ITSVC_WIZARD_UI로 같은 키를 덮어씁니다. 영문판은 한국 한정 서비스
  // (카카오톡·방문 출장·원격 점검·요금 안내)를 보여 주지 않으므로 noContact를 켭니다.
  const UI = Object.assign({
    lang: "ko",
    noContact: false,
    stages: ["증상 선택", "확인 질문", "직접 해 보기", "결과"],
    stagesLabel: "진행 단계",
    trailLabel: "지금까지 선택",
    pickNo: "증상 선택",
    qNo: (n) => `확인 질문 ${n}`,
    linkSub: "다른 자가진단 페이지로 이동합니다",
    sumSymptom: "[증상]", sumResult: "[진단 결과]", sumDid: "[해본 것]", sumNone: "(아직 없음)",
    sumHard: "[직접 하기 어려운 단계]", causeWhy: "확인하는 이유:", resumeText: "이전에 하던 자가진단이 있어요.", resumeBtn: "이어서 하기", resumeNew: "처음부터 다시", resumeNote: "이 기기 브라우저에만 저장되며 7일 뒤 지워져요.", sumSkip: "[해당 없어 건너뜀]", skipBtn: "해당 없음 · 건너뛰기", railSkipped: "해당 없어 건너뜀", sumRest: "[아직 확인하지 못한 원인 후보]", sumFinal: "[결과] 그대로입니다.",
    sumHeader: "[itsvc 자가진단 결과]", sumPage: "[진단 페이지]", sumPartial: "[상태] 진단을 끝까지 하지 않고 지금까지의 내용만 정리했습니다.",
    progBtn: "지금까지 요약 복사", kakaoCopyBtn: "요약 복사하고 카카오톡 열기",
    copiedKakao: "진단 요약이 복사됐어요. 카카오톡 채팅창에 붙여넣어 주세요.",
    sumPrivacy: "요약에는 개인정보가 들어가지 않습니다. 보내기 전에 내용을 확인해 주세요.",
    limitCause: "분해·부품 교체가 필요한 원인(부품 불량 등)",
    causeTag: { cur: "지금 확인 중", next: "다음에 확인", lowered: "가능성 낮아짐" },
    causeHard: "직접 확인이 어려움",
    causesTitle: "먼저 확인할 원인 후보",
    causesLeft: (n) => `${n}개 남음`,
    causesHint: "쉽고 빠르게 확인할 수 있는 것부터 순서대로 보여 드립니다.",
    causesNote: "원인을 확정하는 것이 아닙니다. 해 봐서 안 된 원인도 완전히 배제하지 않고 '가능성 낮아짐'으로만 표시합니다.",
    termsTitle: (n) => `낯선 용어 풀이 ${n}개`,
    toolboxLabel: "사이트 도구로 더 쉽게 해 보세요",
    toolboxNote: "새 창으로 열려서 지금 단계는 그대로 남아 있어요.",
    lvLimit: "방문 권장",
    lvKey: null,
    guidesTitle: "자세한 방법은 이 가이드에",
    helpStuck: "따라 하다 막혔나요?",
    helpKakao: "카카오톡 문의",
    railLimit: "맡기는 단계", railDone: "해 봤지만 그대로", railCur: "지금 단계", railPro: "전문 점검",
    railNext: "다음 단계", railNextWith: (m, l) => `다음 단계 · ${l ? l + " · " : ""}${m}`,
    railAria: "단계 목록", railHead: "진행 상황",
    railTotal: (txt, long, lv) => `${lv ? "난이도: " + lv + ". " : ""}전부 하면 ${txt}입니다${long ? "(오래 걸리는 단계 포함)" : ""}. 시간은 대략의 추정이에요. 필요한 단계만 골라 하거나 중간에 멈춰도 돼요.`,
    railNote: "막히면 언제든 '도움이 필요해요'를 눌러 문의로 넘어갈 수 있어요.",
    resultNo: "진단 결과",
    memAsk: "메모리(RAM)가 몇 개 꽂혀 있나요?",
    memHint: "본체를 열면 메인보드에 길쭉한 막대 모양이 보입니다. 개수에 따라 시험 방법이 달라집니다. 열어 보기 어렵다면 세 번째를 고르세요.",
    memOpts: ["2개 이상 꽂혀 있다", "1개만 꽂혀 있다", "모르겠다 / 열어 보기 어렵다"],
    gpuAsk: "CPU에 내장 그래픽이 있나요?",
    gpuHint: "내장 그래픽이 있으면 그래픽카드를 빼고 메인보드 포트로 시험할 수 있고, 없으면 시험용 그래픽카드가 필요합니다.",
    gpuHelpTitle: "내장 그래픽이 있는지 확인하는 방법",
    gpuHelpHtml: `<p><strong>윈도우가 켜질 때</strong></p>
            <ul class="mini-list">
              <li>작업 관리자(Ctrl+Shift+Esc) → 성능 탭에 'GPU' 항목이 둘 이상이고 그중 하나가 Intel UHD·Intel Iris·AMD Radeon Graphics처럼 보이면 내장 그래픽이 있는 것입니다.</li>
              <li>장치 관리자 → 디스플레이 어댑터에 내장 그래픽 이름이 보이는지 봅니다. 다만 BIOS에서 꺼 두면 보이지 않을 수 있습니다.</li>
              <li>설정 > 시스템 > 정보의 '프로세서'에서 CPU 모델명을 확인한 뒤 아래 제조사 사양으로 조회합니다.</li>
            </ul>
            <p><strong>CPU 모델명으로 확인하기</strong></p>
            <ul class="mini-list">
              <li>인텔: 모델명 끝에 F가 붙으면(예: 12400F, 13400KF) 내장 그래픽이 없습니다. 인텔 공식 제품 사양(ARK)의 'Processor Graphics' 항목에서도 확인할 수 있습니다.</li>
              <li>AMD: 제조사 공식 제품 사양의 'Graphics Model' 항목에서 확인합니다. 'Discrete Graphics Card Required' 같은 문구가 있으면 내장 그래픽이 없는 모델입니다. 모델마다 다르니 모델명으로 반드시 조회하세요.</li>
            </ul>
            <p><strong>윈도우가 켜지지 않을 때</strong></p>
            <ul class="mini-list">
              <li>구매 내역, 제품 박스, 견적서에서 CPU 모델명을 찾아 위 방법으로 조회합니다.</li>
              <li>CPU 표면에도 모델명이 인쇄되어 있지만 쿨러를 빼야 보이므로 권하지 않습니다.</li>
              <li>메인보드 뒷면에 HDMI·DP 같은 모니터 포트가 있는지 봅니다. 포트가 없으면 내장 그래픽 출력을 쓸 수 없습니다. 포트가 있어도 CPU가 내장 그래픽이 없는 모델이면 화면이 나오지 않으니, 모델명 확인과 함께 보세요.</li>
            </ul>`,
    gpuOpts: ["내장 그래픽이 있다", "내장 그래픽이 없다", "모르겠다"],
    warnLead: "이럴 땐 직접 하지 마세요.",
    solvedAlt: "엄지를 든 아이티판다",
    solvedTitle: "해결되어 다행입니다",
    solvedText: (n) => `${n ? `${n}단계를 해 본 뒤 해결하셨습니다. ` : ""}같은 증상이 다시 생기면 아래 가이드를 참고하세요. 반복된다면 부품 상태를 확인해 보는 것이 좋습니다.`,
    contactDone: (n) => (n ? `${n}단계를 해 봤습니다` : "아직 해 본 단계가 없습니다"),
    contactTitle: "직접 확인하기 어려운 부분은 맡겨 주세요",
    contactHard: "직접 하기 어려운 단계는 무리하지 않으셔도 됩니다. 아래에서 문의·수리 요청을 하실 수 있습니다. ",
    contactRest: "아직 확인하지 못한 원인 후보",
    contactLead: "",
    contactCopyHint: "아래 요약을 복사해 카카오톡에 붙여넣으면 상담이 빨라집니다.",
    copyBtn: "증상 요약 복사", copied: "복사했습니다.", copyFail: "복사하지 못했습니다. 위 내용을 직접 선택해 복사해 주세요.",
    remoteBtn: "원격 점검 안내", kakaoBtn: "카카오톡으로 증상 보내기", pricingBtn: "요금 안내",
    limitNo: "여기부터는 맡기는 단계입니다", limitBtn: "문의·수리 요청으로 가기", solvedBtn: "해결됐어요",
    stepNo: (i, n) => `단계 ${i} / ${n}`, doing: " · 따라 해 보세요",
    spareTip: "점검용 부품 팁",
    spareNote: "시험용이므로 정상 동작이 확인된 것을 쓰고, 규격이 같은지 먼저 확인하세요.",
    toolsLabel: "준비물", toolsNone: "별도 공구나 부품 없이 할 수 있습니다.",
    why: "왜 확인하나요?",
    askTools: "준비물이 있고 직접 해보시겠어요?", ask: "이 단계를 직접 해보시겠어요?",
    yesTools: "준비돼 있어요, 해볼게요", yes: "직접 해볼게요",
    noTools: "준비물이 없어요, 문의할게요", hardBtn: "도움이 필요해요, 문의할게요",
    askFoot: "직접 해볼 수 있는 범위와 가지고 있는 공구는 사람마다 다릅니다. 무리하지 않으셔도 됩니다. 소요 시간과 난이도는 작업 성격을 보고 정한 대략의 예상입니다.",
    howTitle: "따라 하기", howCount: (on, n) => `${on} / ${n} 완료`,
    askDone: "해보셨나요?", sameBtn: "해봤는데 그대로예요", hardBtn2: "도움이 필요해요",
    noteLabel: "참고", readLabel: "해 본 뒤 이렇게 읽어요",
    hardNoTools: (t, tools) => `${t} (준비물이 없음: ${tools})`,
    hardDoing: (t) => `${t} (하다가 어려워짐)`,
    entryLabel: "증상 가이드에서 바로 이동",
    iconRules: null,
  }, window.ITSVC_WIZARD_UI || {});
  // 단계별 원인 후보·예상 시간·난이도(wizard-meta.js). 없으면 해당 표시만 생략합니다.
  const META = window.ITSVC_WIZARD_META || {};
  const metaOf = (st) => (st && META[st.t]) || null;
  const TOOLS = window.ITSVC_WIZARD_TOOLS || {};
  const GLOSS = (window.ITSVC_WIZARD_GLOSSARY || []).map((g) => {
    try { return { n: g.n, re: new RegExp(g.p), d: g.d }; } catch (error) { return null; }
  }).filter(Boolean);

  // ── GA4 측정 (2026-11-21) ───────────────────────────────────────────
  // 방문자가 자가진단을 어디까지 따라 하고, 어디서 해결·문의로 갈라지는지 보기 위한 이벤트다.
  // 보내는 값은 자가진단 종류, 질문·결과 id, 단계 번호, 이동 종류뿐이다.
  // 고른 답의 문구, 증상 요약, 복사한 내용, 개인정보는 보내지 않는다.
  //   wizard_start         : 자가진단 시작(entry=direct|guide, from_path=같은 사이트 안 이전 페이지 경로)
  //   wizard_answer        : 질문에 답함(node, answer_index)
  //   wizard_result        : 결과 화면에 도달(node)
  //   wizard_step_try      : "직접 해볼게요" 선택(node, step_index, step_total)
  //   wizard_step_same     : "해봤는데 그대로예요" 선택
  //   wizard_step_skip     : "해당 없음 · 건너뛰기" 선택(node, step_index, step_total)
  //   wizard_solved        : "해결됐어요" 선택(steps_done = 그대로였던 단계 수)
  //   wizard_contact       : 문의 안내 화면 도달(reason=hard|notools|hard_doing|limit|exhausted)
  //   wizard_contact_click : 문의 관련 클릭(action=kakao|copy|remote|pricing, place=result|step)
  //   wizard_guide_click   : 결과 화면의 가이드 링크 클릭(target_path)
  //   wizard_tool_click    : 단계 카드의 사이트 도구 버튼 클릭(tool_path)
  const WIZ = ((window.location.pathname.split("/").pop() || "").replace(/^pc-/, "").replace(/-check(\.html)?$/, "")) || "unknown";
  const track = (name, params) => {
    try {
      if (typeof window.gtag === "function") {
        window.gtag("event", name, Object.assign({ wizard: WIZ, page_path: window.location.pathname, transport_type: "beacon", lang: UI.lang }, params));
      }
    } catch (error) { /* 측정 실패는 무시 */ }
  };

  const CTA = {
    [VISIT]: {
      lead: "직접 확인해도 해결되지 않으면 방문 점검을 문의해 주세요. 윈도우가 켜지지 않는 상태라면 원격 연결을 쓰기 어렵습니다. 노트북은 접수 가능 여부와 요금을 먼저 문의해 주세요.",
      price: "방문 출장비 3만원 (고양·파주 4만원, 인천 검단·청라·김포 기준) · 요금 기준은 요금 안내 페이지에서 확인할 수 있습니다.",
      help: { href: "pricing.html", text: "방문 점검 요금 보기" },
    },
    [REMOTE]: {
      lead: "윈도우가 실행되는 증상이라 원격 점검으로 먼저 원인을 확인해 볼 수 있습니다.",
      price: "원격 점검 30분 1만원 · 추가 시간은 30분당 1만원(동의 후 진행)입니다.",
      help: { href: "remote-support.html", text: "도움이 필요해요 (원격 점검)" },
    },
  };

  const STAGES = UI.stages;

  // 증상 선택 화면의 아이콘(선 그림, 장식용). 선택지 문구의 낱말로 고릅니다.
  const ICON = {
    monitor: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
    power: '<path d="M12 3v9"/><path d="M6.3 6.8a8 8 0 1 0 11.4 0"/>',
    wifi: '<path d="M2 9a15 15 0 0 1 20 0"/><path d="M5.5 12.5a10 10 0 0 1 13 0"/><path d="M9 16a5 5 0 0 1 6 0"/><path d="M12 19.5h.01"/>',
    speaker: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    camera: '<rect x="3" y="7" width="18" height="12" rx="2"/><circle cx="12" cy="13" r="3"/><path d="M8 7l1.5-2h5L16 7"/>',
    keyboard: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    pointer: '<path d="M5 3l14 7-6 2-2 6L5 3z"/>',
    usb: '<path d="M12 3v14"/><circle cx="12" cy="19" r="2"/><path d="M12 9l-4-2v3M12 12l4-2V7"/>',
    drive: '<rect x="3" y="6" width="18" height="12" rx="2"/><path d="M3 14h18M7 16.5h.01"/>',
    fan: '<circle cx="12" cy="12" r="2"/><path d="M12 10c0-4 1-6 4-6 0 3-1 5-4 6zM14 12c4 0 6 1 6 4-3 0-5-1-6-4zM12 14c0 4-1 6-4 6 0-3 1-5 4-6zM10 12c-4 0-6-1-6-4 3 0 5 1 6 4z"/>',
    thermo: '<path d="M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0z"/>',
    battery: '<rect x="2" y="8" width="17" height="8" rx="2"/><path d="M22 11v2M6 11v2"/>',
    bluetooth: '<path d="M7 7l10 10-5 4V3l5 4L7 17"/>',
    gauge: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>',
    laptop: '<rect x="5" y="5" width="14" height="10" rx="1.5"/><path d="M2 19h20"/>',
    tower: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M10 7h4M12 17h.01"/>',
    loop: '<path d="M20 11a8 8 0 0 0-14-4M4 4v4h4M4 13a8 8 0 0 0 14 4M20 20v-4h-4"/>',
    out: '<path d="M7 17L17 7M9 7h8v8"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01"/>',
    pulse: '<path d="M3 12h4l3-7 4 14 3-7h4"/>',
    grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    dual: '<rect x="2" y="5" width="12" height="9" rx="1.5"/><rect x="10" y="9" width="12" height="9" rx="1.5"/>',
    contrast: '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor"/>',
    moon: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    chip: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    gamepad: '<path d="M7 6h10a4 4 0 0 1 4 4v3a3 3 0 0 1-5.2 2L14.5 13h-5l-1.3 2A3 3 0 0 1 3 13v-3a4 4 0 0 1 4-4z"/><path d="M7 10v3M5.5 11.5h3M16 11h.01M18 12.5h.01"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    block: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
    folder: '<path d="M3 6h6l2 2h10v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    pie: '<path d="M12 3a9 9 0 1 0 9 9h-9z"/><path d="M15 3.6A9 9 0 0 1 20.4 9H15z"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    key: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 15l3-6 3 6M10 13h4"/>',
    touchpad: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 15h18M12 15v4"/>',
    headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
    bolt: '<path d="M13 2L4 14h7l-1 8 9-12h-7z"/>',
    plug: '<path d="M9 2v6M15 2v6M6 8h12v4a6 6 0 0 1-12 0zM12 18v4"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  };
  const ICON_RULES = [
    [/데스크탑/, "tower"], [/^노트북$/, "laptop"],
    [/화면|모니터|색이|주사율|검은 화면|그래픽/, "monitor"],
    [/소리|스피커|이어폰/, "speaker"], [/마이크/, "mic"], [/웹캠|카메라/, "camera"],
    [/키보드|키가|키만/, "keyboard"], [/마우스|터치패드/, "pointer"], [/블루투스/, "bluetooth"],
    [/USB|외장|전면/, "usb"], [/하드디스크|SSD|HDD|디스크|드라이브|저장|파일|자료/, "drive"],
    [/와이파이|인터넷|네트워크|사이트|서버|공유|접속/, "wifi"],
    [/팬|소음|고주파/, "fan"], [/뜨겁|과열|온도/, "thermo"], [/배터리|충전/, "battery"],
    [/느려|느리|프레임|끊긴다|오래 걸린다/, "gauge"],
    [/윈도우로 들어가지|부팅|복구/, "loop"],
    [/전원|켜지|안 켜|꺼진다|꺼지|반응/, "power"],
  ];
  const RULES = UI.iconRules ? UI.iconRules.map(([src, key]) => [new RegExp(src, "i"), key]) : ICON_RULES;
  const iconKey = (text) => {
    for (const [re, key] of RULES) if (re.test(text)) return key;
    return "help";
  };
  const svgIcon = (key) => `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[key]}</svg>`;
  // 선택지 한 개: [아이콘 또는 번호 타일] [문구] [화살표]
  const optionHtml = (label, attrs, i, withIcon, sub, isLink, icon) =>
    `<button type="button" class="bc-option${withIcon ? " bc-option--icon" : ""}" ${attrs}><span class="bc-option-tile" aria-hidden="true">${withIcon ? svgIcon(isLink ? "out" : icon && ICON[icon] ? icon : iconKey(label)) : i + 1}</span><span class="bc-option-body"><span class="bc-option-t">${esc(label)}</span>${sub ? `<span class="bc-option-sub">${esc(sub)}</span>` : ""}</span><span class="bc-option-go" aria-hidden="true">›</span></button>`;
  const WARN_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l10 18H2z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M12 10v5M12 18v.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  const root = document.querySelector("[data-boot-check]");
  if (!root) return;
  root.classList.add("bc-wizard");
  const stage = root.querySelector("[data-stage]");
  const trail = root.querySelector("[data-trail]");
  const backBtn = root.querySelector("[data-back]");
  const resetBtn = root.querySelector("[data-reset]");

  // 4단계 진행 막대(증상 선택 → 확인 질문 → 직접 해 보기 → 결과)
  const stagesEl = document.createElement("ol");
  stagesEl.className = "bc-stages";
  stagesEl.setAttribute("aria-label", UI.stagesLabel);
  root.insertBefore(stagesEl, trail);
  const updateStages = (idx) => {
    stagesEl.innerHTML = STAGES.map((name, i) =>
      `<li class="${i < idx ? "is-done" : i === idx ? "is-cur" : ""}"${i === idx ? ' aria-current="step"' : ""}><span class="bc-stage-bar"></span><span class="bc-stage-name">${i + 1} ${name}</span></li>`
    ).join("");
  };

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  let history = [];
  let lastSummary = "";
  let current = "start";

  // 결과 화면 상태
  let stepIdx = 0;
  let phase = "ask"; // ask(해보시겠어요?) | doing(자세한 방법)
  let outcome = null; // null | solved | contact
  let doneSteps = []; // 해본 단계 제목(해 봤지만 그대로였던 단계)
  let skipped = []; // 해당 없어 건너뛴 단계 {i: 단계 번호(0부터), t: 제목}
  const isSkipped = (i) => skipped.some((s) => s.i === i);
  let hardStep = null; // 어렵다고 한 단계
  let memCount = null; // multi | single (메모리가 걸린 결과에서만 묻는다)
  let gpuKind = null; // igpu | noigpu | unknown (그래픽이 걸린 결과에서만 묻는다)

  // 나중에 이어서 하기: 진행 상태를 이 기기 브라우저(localStorage)에만 7일 저장한다. 서버로 보내지 않는다.
  const SAVE_KEY = "itsvc_wizard_" + window.location.pathname;
  const SAVE_DAYS = 7;
  let restore = null;
  const clearSaved = () => { try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* 무시 */ } };
  const saveProgress = () => {
    try {
      if (outcome) { clearSaved(); return; }
      if (!history.length) return; // 처음 화면(안내 배너가 떠 있는 동안)에서는 저장본을 건드리지 않는다
      localStorage.setItem(SAVE_KEY, JSON.stringify({ t: Date.now(), history, current, stepIdx, doneSteps, skipped, memCount, gpuKind }));
    } catch (e) { /* 저장 공간이 막혀 있어도 진단은 계속된다 */ }
  };
  const loadSaved = () => {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
      if (!d || !Array.isArray(d.history) || !d.history.length || !NODES[d.current]) return null;
      if (Date.now() - d.t > SAVE_DAYS * 86400000) { clearSaved(); return null; }
      if (!d.history.every((h) => h && NODES[h.id])) return null;
      return d;
    } catch (e) { return null; }
  };

  function renderTrail() {
    if (!history.length) {
      trail.hidden = true;
      trail.innerHTML = "";
      return;
    }
    trail.hidden = false;
    trail.innerHTML = `<span class="bc-trail-label">${esc(UI.trailLabel)}</span>` + history.map((h) => `<span class="bc-chip">${esc(h.a)}</span>`).join("");
  }

  function renderQuestion(node) {
    updateStages(history.length === 0 ? 0 : 1);
    const hint = node.hint ? `<p class="bc-hint">${esc(node.hint)}</p>` : "";
    const first = history.length === 0 || !!node.symptom;
    const opts = node.options
      .map((o, i) => optionHtml(o.t, `data-idx="${i}"${o.href ? ' data-link="1"' : ""}`, i, first, o.href ? UI.linkSub : o.d || "", !!o.href, o.icon))
      .join("");
    const mascot = first ? `<img class="bc-mascot" src="/assets/brand/logo-head.webp" width="56" height="56" alt="" loading="lazy">` : "";
    stage.innerHTML = `<section class="bc-panel bc-panel--pick${first ? " is-first" : ""}"><div class="bc-pick-head">${mascot}<div><p class="bc-qno">${first ? UI.pickNo : UI.qNo(history.length)}</p><h3 class="bc-q" tabindex="-1" data-focus>${esc(node.q)}</h3>${hint}</div></div><div class="bc-options${first ? " bc-options--grid" : ""}">${opts}</div></section>`;
    stage.querySelectorAll(".bc-option").forEach((btn) => {
      btn.addEventListener("click", () => {
        const o = node.options[Number(btn.dataset.idx)];
        track("wizard_answer", { node: current, answer_index: Number(btn.dataset.idx) + 1 });
        if (o.href) { window.location.href = o.href; return; }
        history.push({ id: current, a: o.t });
        current = o.next;
        render();
      });
    });
  }

  function summaryText(node, remaining, partial) {
    const symptom = history.map((h) => h.a).join(" → ");
    const done = doneSteps.map((t, i) => `${i + 1}. ${t}`);
    const hard = hardStep ? `\n${UI.sumHard} ${hardStep}` : "";
    const skip = skipped.length && UI.sumSkip ? `\n${UI.sumSkip}\n${skipped.map((s) => `- ${s.t}`).join("\n")}` : "";
    const rest = remaining && remaining.length ? `\n${UI.sumRest} ${remaining.join(", ")}` : "";
    const head = UI.sumHeader ? `${UI.sumHeader}\n` : "";
    const page = UI.sumPage ? `\n${UI.sumPage} ${location.origin}${location.pathname}` : "";
    return `${head}${UI.sumSymptom} ${symptom}\n${UI.sumResult} ${node.title}\n${UI.sumDid}\n${done.length ? done.join("\n") : UI.sumNone}${hard}${skip}${rest}${page}\n${partial && UI.sumPartial ? UI.sumPartial : UI.sumFinal}`;
  }

  // 원인 후보: 퍼센트나 가능성 등급 없이 "확인 순서"로만 보여 준다(쉽고 빠르게 확인할 수 있는 것부터).
  // 해 봤는데 그대로인 단계의 원인은 배제하지 않고 "가능성 낮아짐"으로만 표시한다.
  function causeCandidates(steps) {
    const list = [];
    const byName = {};
    steps.forEach((st, i) => {
      if (st.limit) { list.push({ name: UI.limitCause, idxs: [i], limit: true }); return; }
      const m = metaOf(st);
      if (!m || !m.c) return;
      if (byName[m.c]) byName[m.c].idxs.push(i);
      else { const c = { name: m.c, idxs: [i], why: m.w || "" }; byName[m.c] = c; list.push(c); }
    });
    list.forEach((c) => {
      c.state = c.idxs.every((i) => i < stepIdx && !isSkipped(i)) ? "lowered" : c.idxs.includes(stepIdx) ? "cur" : "next";
    });
    return list;
  }

  function causePanelHtml(cands) {
    if (cands.length < 2) return "";
    const open = cands.filter((c) => c.state !== "lowered").length;
    const TAG = UI.causeTag;
    // 앞쪽 3개 원인 후보에는 그 원인을 확인하는 단계의 '왜 확인하나요?' 설명(wizard-meta.js의 w)을 한 줄로 덧붙인다.
    const rows = cands.map((c, i) => `<li class="bc-cause is-${c.state}${c.limit ? " is-limit" : ""}"><span class="bc-cause-no" aria-hidden="true">${i + 1}</span><span class="bc-cause-name">${esc(c.name)}${UI.causeWhy && c.why && i < 3 && !c.limit && c.state !== "lowered" ? `<small class="bc-cause-why"><b>${esc(UI.causeWhy)}</b> ${esc(c.why)}</small>` : ""}</span><span class="bc-cause-tag">${c.limit && c.state !== "lowered" ? UI.causeHard : TAG[c.state]}</span></li>`).join("");
    // 좁은 화면에서는 접어 두어 '지금 해 볼 단계'가 먼저 보이게 하고, 넓은 화면에서는 펼쳐 둔다.
    const openAttr = window.matchMedia && window.matchMedia("(min-width: 681px)").matches ? " open" : "";
    return `<details class="bc-causes" data-causes aria-label="${esc(UI.causesTitle)}"${openAttr}><summary class="bc-causes-head"><h4>${esc(UI.causesTitle)} <span>${esc(UI.causesLeft(open))}</span></h4><span class="bc-hint">${esc(UI.causesHint)}</span></summary><ol class="bc-causes-list">${rows}</ol><p class="bc-causes-note">${esc(UI.causesNote)}</p></details>`;
  }

  // 단계 글에 나온 낯선 용어를 찾아 쉬운 풀이를 보여 준다(최대 5개).
  function termsHtml(st) {
    const text = [st.t, ...(st.how || []), st.note || "", ...(st.tools || [])].join(" ");
    const found = GLOSS.filter((g) => g.re.test(text)).slice(0, 5);
    if (!found.length) return "";
    return `<details class="bc-terms"><summary>${esc(UI.termsTitle(found.length))}</summary><dl>${found.map((g) => `<dt>${esc(g.n)}</dt><dd>${esc(g.d)}</dd>`).join("")}</dl></details>`;
  }

  // 사이트 안의 점검 도구·가이드로 이어 주는 버튼(새 창으로 열어 지금 단계가 그대로 남게 한다).
  function toolHtml(st) {
    const m = metaOf(st);
    const t = m && m.t ? TOOLS[m.t] : null;
    if (!t) return "";
    return `<div class="bc-toolbox"><span class="bc-toolbox-label">${esc(UI.toolboxLabel)}</span><a class="bc-btn bc-btn--ghost" href="${esc(t.h)}" target="_blank" rel="noopener noreferrer">${esc(t.t)} ↗</a><span class="bc-toolbox-d">${esc(t.d)} ${esc(UI.toolboxNote)}</span></div>`;
  }

  function levelBadges(st) {
    const lvAttr = (v) => (UI.lvKey && UI.lvKey[v]) || v;
    if (st.limit) return `<span class="bc-lv" data-lv="${esc(lvAttr(UI.lvLimit))}">${esc(UI.lvLimit)}</span>`;
    const m = metaOf(st);
    if (!m) return "";
    return `<span class="bc-lv" data-lv="${esc(lvAttr(m.l))}">${esc(m.l)}</span><span class="bc-badge">${esc(m.m)}</span>`;
  }

  function guidesHtml(node) {
    if (!node.guides || !node.guides.length) return "";
    return `<section class="bc-guides"><h4>${esc(UI.guidesTitle)}</h4><div class="link-list">${node.guides.map((g) => `<a href="${esc(g.href)}">${esc(g.t)}</a>`).join("")}</div></section>`;
  }

  function helpHtml(node) {
    if (UI.noContact) return "";
    const cta = CTA[node.mode];
    return `<div class="bc-help"><span class="bc-help-t">${esc(UI.helpStuck)}</span><span class="bc-help-a"><a class="bc-btn bc-btn--dark" href="${cta.help.href}">${esc(cta.help.text)}</a><a class="bc-btn bc-btn--kakao" href="${KAKAO_URL}" target="_blank" rel="noopener noreferrer">${esc(UI.helpKakao)}</a></span></div>`;
  }

  // 단계별 예상 시간(wizard-meta의 m, 실측이 아닌 작업 성격 기준 추정)을 합산한다. "30분 이상"은 30분으로 더하고 이상 표시를 붙인다.
  function totalMinutes(steps) {
    let sum = 0, plus = false;
    const lv = {};
    steps.forEach((st) => {
      if (st.limit) return;
      const m = metaOf(st);
      if (!m || !m.m) return;
      const h = /(\d+)\s*시간/.exec(m.m);
      const n = /(\d+)\s*분/.exec(m.m);
      sum += h ? Number(h[1]) * 60 : n ? Number(n[1]) : 0;
      if (/이상/.test(m.m)) plus = true;
      if (m.l) lv[m.l] = (lv[m.l] || 0) + 1;
    });
    const lvTxt = ["쉬움", "보통", "주의"].filter((k) => lv[k]).map((k) => `${k} ${lv[k]}개`).join(" · ");
    return { sum, plus, lvTxt };
  }
  function formatMinutes(min, plus) {
    const h = Math.floor(min / 60), r = min % 60;
    const txt = h ? `약 ${h}시간${r ? ` ${r}분` : ""}` : `약 ${min}분`;
    return plus ? `${txt} 이상` : txt;
  }

  function railHtml(steps, curIdx) {
    const items = steps.map((st, i) => {
      const skip = i < curIdx && isSkipped(i);
      const done = i < curIdx && !skip;
      const cur = i === curIdx;
      const label = st.limit ? UI.railLimit : st.t;
      const mm = metaOf(st);
      const meta = skip ? UI.railSkipped : done ? UI.railDone : cur ? UI.railCur : st.limit ? UI.railPro : mm ? UI.railNextWith(mm.m, mm.l) : UI.railNext;
      const mark = skip ? "–" : done ? "✓" : st.limit ? "!" : String(i + 1);
      return `<li class="bc-rail-item${done ? " is-done" : ""}${skip ? " is-skipped" : ""}${cur ? " is-cur" : ""}${st.limit ? " is-limit" : ""}"${cur ? ' aria-current="step"' : ""}><span class="bc-rail-mark" aria-hidden="true">${mark}</span><span class="bc-rail-text"><span class="bc-rail-title">${esc(label)}</span><span class="bc-rail-meta">${meta}</span></span></li>`;
    }).join("");
    const pct = steps.length ? Math.round((Math.min(curIdx, steps.length) / steps.length) * 100) : 0;
    const tot = UI.railTotal ? totalMinutes(steps) : { sum: 0, plus: false, lvTxt: "" };
    const totalHtml = tot.sum ? `<p class="bc-rail-total">${esc(UI.railTotal(formatMinutes(tot.sum, tot.plus), tot.plus, tot.lvTxt))}</p>` : "";
    return `<aside class="bc-rail" aria-label="${esc(UI.railAria)}"><div class="bc-rail-card"><div class="bc-rail-head"><span>${esc(UI.railHead)}</span><b>${Math.min(curIdx, steps.length)} / ${steps.length}</b></div><div class="bc-progress" role="progressbar" aria-label="${esc(UI.railHead)}" aria-valuemin="0" aria-valuemax="${steps.length}" aria-valuenow="${doneSteps.length}"><div style="width:${pct}%"></div></div>${totalHtml}<ol class="bc-rail-list">${items}</ol></div><div class="bc-rail-note"><img src="/assets/brand/logo-head.webp" width="40" height="40" alt="" loading="lazy"><span>${esc(UI.railNote)}</span></div></aside>`;
  }

  function renderResult(node) {
    updateStages(outcome ? 3 : 2);
    saveProgress();
    const head = `<header class="bc-result-head"><p class="bc-qno">${esc(UI.resultNo)}</p><h3 class="bc-q" tabindex="-1" data-focus>${esc(node.title)}</h3><p class="bc-lead">${esc(node.lead)}</p></header>`;

    if (node.memory && memCount === null) {
      stage.innerHTML = `<section class="bc-panel">${head}
        <div class="bc-step"><p class="bc-ask"><strong>${esc(UI.memAsk)}</strong></p>
          <p class="bc-hint">${esc(UI.memHint)}</p>
          <div class="bc-options">${optionHtml(UI.memOpts[0], 'data-mem="multi"', 0, false)}${optionHtml(UI.memOpts[1], 'data-mem="single"', 1, false)}${optionHtml(UI.memOpts[2], 'data-mem="single"', 2, false)}</div></div></section>`;
      stage.querySelectorAll("[data-mem]").forEach((b) => b.addEventListener("click", () => { memCount = b.dataset.mem; renderResult(node); }));
      return;
    }
    if (node.igpu && gpuKind === null) {
      stage.innerHTML = `<section class="bc-panel">${head}
        <div class="bc-step"><p class="bc-ask"><strong>${esc(UI.gpuAsk)}</strong></p>
          <p class="bc-hint">${esc(UI.gpuHint)}</p>
          <details class="faq-item"><summary>${esc(UI.gpuHelpTitle)}</summary>
            ${UI.gpuHelpHtml}
          </details>
          <div class="bc-options">${optionHtml(UI.gpuOpts[0], 'data-gpu="igpu"', 0, false)}${optionHtml(UI.gpuOpts[1], 'data-gpu="noigpu"', 1, false)}${optionHtml(UI.gpuOpts[2], 'data-gpu="unknown"', 2, false)}</div></div></section>`;
      stage.querySelectorAll("[data-gpu]").forEach((b) => b.addEventListener("click", () => { gpuKind = b.dataset.gpu; renderResult(node); }));
      return;
    }
    const steps = node.steps.filter((st) => (!st.only || st.only === memCount) && (!st.onlyGpu || st.onlyGpu === gpuKind || gpuKind === "unknown"));
    const warn = node.warn ? `<div class="bc-warn" role="note">${WARN_ICON}<span><b>${esc(UI.warnLead)}</b> ${esc(node.warn)}</span></div>` : "";
    const cands = causeCandidates(steps);
    const remaining = cands.filter((c) => c.state !== "lowered").map((c) => c.name);
    const focusHead = () => { const f = stage.querySelector("[data-focus]"); if (f) f.focus(); };

    if (outcome === "solved") {
      stage.innerHTML = `<section class="bc-solved"><img src="/assets/brand/panda-thumbs-up.webp" width="150" height="150" alt="${esc(UI.solvedAlt)}" loading="lazy">
        <div class="bc-solved-body"><h3 class="bc-q" tabindex="-1" data-focus>${esc(UI.solvedTitle)}</h3>
          <p>${esc(UI.solvedText(doneSteps.length))}</p>
          <p class="bc-solved-for">${esc(node.title)}</p></div></section>
        ${guidesHtml(node)}`;
      return;
    }

    if (outcome === "contact") {
      const cta = UI.noContact ? { lead: UI.contactLead, price: "" } : CTA[node.mode];
      const remoteBtn = !UI.noContact && node.mode === REMOTE ? `<a class="bc-btn bc-btn--brand" href="remote-support.html">${esc(UI.remoteBtn)}</a>` : "";
      const contactBtns = UI.noContact ? "" : `<div class="bc-result-actions">
            ${remoteBtn}
            <a class="bc-btn bc-btn--kakao" href="${KAKAO_URL}" target="_blank" rel="noopener noreferrer">${esc(UI.kakaoBtn)}</a>
            <a class="bc-btn bc-btn--ghost" href="pricing.html">${esc(UI.pricingBtn)}</a>
          </div>`;
      stage.innerHTML = `<article class="bc-result-card bc-cta">
          <p class="bc-result-eyebrow">${esc(UI.contactDone(doneSteps.length))}</p>
          <h3 class="bc-result-title" tabindex="-1" data-focus>${esc(UI.contactTitle)}</h3>
          <p class="bc-result-lead">${hardStep ? esc(UI.contactHard) : ""}${esc(cta.lead)}</p>
          ${doneSteps.length ? `<ol class="bc-result-done">${doneSteps.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>` : ""}
          ${remaining.length ? `<p class="bc-result-rest"><b>${esc(UI.contactRest)}</b> ${remaining.map((n) => esc(n)).join(" · ")}</p>` : ""}
          ${cta.price ? `<p class="bc-result-price">${esc(cta.price)}</p>` : ""}
          <p class="bc-result-copyhint">${esc(UI.contactCopyHint)}</p>
          <pre class="bc-summary" data-summary>${esc(summaryText(node, remaining))}</pre>
          <div class="bc-result-actions"><button class="bc-btn bc-btn--ghost" type="button" data-copy>${esc(UI.copyBtn)}</button>${UI.noContact || !UI.kakaoCopyBtn ? "" : `<button class="bc-btn bc-btn--kakao" type="button" data-sum-kakao data-place="result">${esc(UI.kakaoCopyBtn)}</button>`}<span class="bc-copy-msg" data-copy-msg aria-live="polite"></span></div>
          ${UI.noContact || !UI.sumPrivacy ? "" : `<p class="bc-hint">${esc(UI.sumPrivacy)}</p>`}
          ${contactBtns}
        </article>
        ${warn}
        ${guidesHtml(node)}`;
      lastSummary = summaryText(node, remaining);
      stage.querySelector("[data-copy]").addEventListener("click", async () => {
        const msg = stage.querySelector("[data-copy-msg]");
        try {
          await navigator.clipboard.writeText(stage.querySelector("[data-summary]").textContent);
          msg.textContent = UI.copied;
        } catch {
          msg.textContent = UI.copyFail;
        }
      });
      return;
    }

    const cur = steps[stepIdx];
    const go = (state, reason) => {
      outcome = state;
      if (state === "solved") track("wizard_solved", { node: current, steps_done: doneSteps.length, step_index: stepIdx + 1 });
      else track("wizard_contact", { node: current, reason: reason || "unknown", steps_done: doneSteps.length, step_index: stepIdx + 1 });
      renderResult(node);
      focusHead();
    };
    // 해당 없는 단계는 '해 본 단계'로 세지 않고 건너뛴 단계로만 기록한 뒤 다음 단계로 넘어간다.
    const skipStep = () => {
      track("wizard_step_skip", { node: current, step_index: stepIdx + 1, step_total: steps.length });
      skipped.push({ i: stepIdx, t: cur.t });
      stepIdx += 1;
      phase = "ask";
      if (stepIdx >= steps.length) go("contact", "exhausted");
      else { renderResult(node); const f = stage.querySelector(".bc-step"); if (f) f.scrollIntoView({ block: "nearest" }); }
    };
    // 진행 중에도 지금까지의 요약을 복사해 문의할 수 있게 한다(끝까지 하지 않아도 됨).
    const sumBar = () => {
      if (UI.noContact || !UI.progBtn) return "";
      lastSummary = summaryText(node, cands.filter((c) => c.state !== "lowered").map((c) => c.name), true);
      return `<div class="bc-sumbar"><div class="bc-result-actions"><button class="bc-btn bc-btn--ghost" type="button" data-sum-copy data-place="step">${esc(UI.progBtn)}</button><button class="bc-btn bc-btn--kakao" type="button" data-sum-kakao data-place="step">${esc(UI.kakaoCopyBtn)}</button><span class="bc-copy-msg" data-sum-msg aria-live="polite"></span></div><p class="bc-hint">${esc(UI.sumPrivacy)}</p></div>`;
    };
    const wrap = (main) => `${head}${warn}<div class="bc-layout">${railHtml(steps, stepIdx)}<div class="bc-main">${causePanelHtml(cands)}${main}</div></div>${sumBar()}`;

    // 한계 단계: 직접 하기보다 맡기는 단계
    if (cur.limit) {
      stage.innerHTML = wrap(`<article class="bc-step bc-step--limit"><div class="bc-step-meta"><span class="bc-step-no">${esc(UI.limitNo)}</span>${levelBadges(cur)}</div><p class="bc-step-title">${esc(cur.t)}</p>
          <div class="bc-actions"><button class="bc-btn bc-btn--brand" type="button" data-contact>${esc(UI.limitBtn)}</button><button class="bc-btn bc-btn--green" type="button" data-solved>${esc(UI.solvedBtn)}</button></div></article>
        ${guidesHtml(node)}${helpHtml(node)}`);
      stage.querySelector("[data-contact]").addEventListener("click", () => go("contact", "limit"));
      stage.querySelector("[data-solved]").addEventListener("click", () => go("solved"));
      return;
    }

    const stepNo = UI.stepNo(stepIdx + 1, steps.length);
    const needs = (cur.needs ? `<span class="bc-badge">${esc(cur.needs)}</span>` : "") + levelBadges(cur);
    const spareHtml = cur.spare
      ? `<p class="bc-spare"><b>${esc(UI.spareTip)}</b> ${esc(cur.spare)} ${esc(UI.spareNote)}</p>`
      : "";
    const toolsHtml = (cur.tools && cur.tools.length
      ? `<div class="bc-tools"><b>${esc(UI.toolsLabel)}</b><ul class="mini-list">${cur.tools.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`
      : `<p class="bc-tools bc-tools--none"><b>${esc(UI.toolsLabel)}</b> ${esc(UI.toolsNone)}</p>`) + spareHtml;
    const curMeta = metaOf(cur);
    const stepHead = `<header class="bc-step-head"><div class="bc-step-meta"><span class="bc-step-no">${stepNo}${phase === "doing" ? esc(UI.doing) : ""}</span>${needs}</div><h4 class="bc-step-title">${esc(cur.t)}</h4>${curMeta && curMeta.w ? `<p class="bc-why"><b>${esc(UI.why)}</b> ${esc(curMeta.w)}</p>` : ""}</header>`;

    if (phase === "ask") {
      const hasTools = !!(cur.tools && cur.tools.length);
      const question = hasTools ? UI.askTools : UI.ask;
      const yes = hasTools ? UI.yesTools : UI.yes;
      const noTools = hasTools ? `<button class="bc-btn bc-btn--ghost" type="button" data-notools>${esc(UI.noTools)}</button>` : "";
      stage.innerHTML = wrap(`<article class="bc-step">${stepHead}${toolsHtml}${toolHtml(cur)}
          <p class="bc-ask">${esc(question)}</p>
          <div class="bc-actions"><button class="bc-btn bc-btn--brand" type="button" data-try>${esc(yes)}</button>${noTools}<button class="bc-btn bc-btn--ghost" type="button" data-hard>${esc(UI.hardBtn)}</button>${UI.skipBtn ? `<button class="bc-btn bc-btn--ghost" type="button" data-skip>${esc(UI.skipBtn)}</button>` : ""}</div>
          <p class="bc-hint">${esc(UI.askFoot)}</p></article>
        ${guidesHtml(node)}${helpHtml(node)}`);
      stage.querySelector("[data-try]").addEventListener("click", () => { track("wizard_step_try", { node: current, step_index: stepIdx + 1, step_total: steps.length }); phase = "doing"; renderResult(node); const f = stage.querySelector(".bc-step"); if (f) f.scrollIntoView({ block: "nearest" }); });
      stage.querySelector("[data-hard]").addEventListener("click", () => { hardStep = cur.t; go("contact", "hard"); });
      stage.querySelector("[data-skip]")?.addEventListener("click", skipStep);
      const nt = stage.querySelector("[data-notools]");
      if (nt) nt.addEventListener("click", () => { hardStep = UI.hardNoTools(cur.t, cur.tools.join(", ")); go("contact", "notools"); });
      return;
    }

    // doing: 자세한 방법(체크리스트)
    const how = cur.how.map((h, i) => `<li><button type="button" role="checkbox" aria-checked="false" class="bc-sub" data-sub="${i}"><span class="bc-box" aria-hidden="true"></span><span class="bc-sub-text">${esc(h)}</span></button></li>`).join("");
    const note = cur.note ? `<div class="bc-note"><b>${esc(UI.noteLabel)}</b> ${esc(cur.note)}</div>` : "";
    const readHtml = curMeta && curMeta.r ? `<details class="bc-read" data-read><summary><b>${esc(UI.readLabel)}</b></summary><span>${esc(curMeta.r)}</span></details>` : "";
    stage.innerHTML = wrap(`<article class="bc-step">${stepHead}${toolsHtml}${toolHtml(cur)}
        <div class="bc-how-head"><h5>${esc(UI.howTitle)}</h5><span class="bc-how-count" data-sub-count>${esc(UI.howCount(0, cur.how.length))}</span></div>
        <ol class="bc-how">${how}</ol>${note}${readHtml}${termsHtml(cur)}
        <p class="bc-ask">${esc(UI.askDone)}</p>
        <div class="bc-actions"><button class="bc-btn bc-btn--green" type="button" data-solved>${esc(UI.solvedBtn)}</button><button class="bc-btn bc-btn--brand" type="button" data-same>${esc(UI.sameBtn)}</button><button class="bc-btn bc-btn--ghost" type="button" data-hard>${esc(UI.hardBtn2)}</button>${UI.skipBtn ? `<button class="bc-btn bc-btn--ghost" type="button" data-skip>${esc(UI.skipBtn)}</button>` : ""}</div></article>
      ${guidesHtml(node)}${helpHtml(node)}`);
    stage.querySelectorAll("[data-sub]").forEach((b) => b.addEventListener("click", () => {
      b.setAttribute("aria-checked", b.getAttribute("aria-checked") === "true" ? "false" : "true");
      const total = stage.querySelectorAll("[data-sub]").length;
      const on = stage.querySelectorAll('[data-sub][aria-checked="true"]').length;
      stage.querySelector("[data-sub-count]").textContent = UI.howCount(on, total);
      // 따라 하기를 모두 마치면 결과 읽는 법을 펼쳐 바로 비교할 수 있게 한다.
      const readBox = stage.querySelector("[data-read]");
      if (readBox && on === total) readBox.open = true;
    }));
    stage.querySelector("[data-same]").addEventListener("click", () => {
      track("wizard_step_same", { node: current, step_index: stepIdx + 1, step_total: steps.length });
      doneSteps.push(cur.t);
      stepIdx += 1;
      phase = "ask";
      if (stepIdx >= steps.length) go("contact", "exhausted");
      else { renderResult(node); const f = stage.querySelector(".bc-step"); if (f) f.scrollIntoView({ block: "nearest" }); }
    });
    stage.querySelector("[data-solved]").addEventListener("click", () => go("solved"));
    stage.querySelector("[data-hard]").addEventListener("click", () => { hardStep = UI.hardDoing(cur.t); go("contact", "hard_doing"); });
    stage.querySelector("[data-skip]")?.addEventListener("click", skipStep);
  }

  function render() {
    const node = NODES[current];
    stepIdx = 0;
    phase = "ask";
    outcome = null;
    doneSteps = [];
    skipped = [];
    hardStep = null;
    memCount = null;
    gpuKind = null;
    if (restore && restore.current === current) {
      stepIdx = restore.stepIdx; doneSteps = restore.doneSteps; skipped = restore.skipped;
      memCount = restore.memCount; gpuKind = restore.gpuKind;
    }
    restore = null;
    if (node.options) renderQuestion(node);
    else {
      track("wizard_result", { node: current });
      renderResult(node);
    }
    renderTrail();
    saveProgress();
    backBtn.disabled = history.length === 0;
    resetBtn.hidden = history.length === 0;
    const focusEl = stage.querySelector("[data-focus]");
    if (focusEl && history.length) focusEl.focus({ preventScroll: false });
  }

  backBtn.addEventListener("click", () => {
    const last = history.pop();
    if (last) current = last.id;
    render();
  });
  resetBtn.addEventListener("click", () => {
    history = [];
    current = "start";
    render();
  });

  // 진행 중 요약 복사 / 요약 복사 후 카카오톡 열기. 카카오톡 채널은 문구를 미리 채울 수 없어 복사 후 붙여넣기 방식이다.
  stage.addEventListener("click", async (event) => {
    const btn = event.target && event.target.closest ? event.target.closest("[data-sum-copy], [data-sum-kakao]") : null;
    if (!btn) return;
    const kakao = btn.hasAttribute("data-sum-kakao");
    const place = btn.getAttribute("data-place") || "step";
    const msg = stage.querySelector("[data-sum-msg], [data-copy-msg]");
    track("wizard_contact_click", { node: current, action: kakao ? "kakao_copy" : "copy", place });
    // 팝업 차단을 피하려고 클릭 직후 같은 동작 안에서 창을 먼저 연다.
    const win = kakao ? window.open(KAKAO_URL, "_blank", "noopener,noreferrer") : null;
    let ok = false;
    try { await navigator.clipboard.writeText(lastSummary); ok = true; } catch { ok = false; }
    if (msg) msg.textContent = ok ? (kakao ? UI.copiedKakao : UI.copied) : UI.copyFail;
  });

  // 문의·가이드 링크 클릭 측정(결과 화면 안의 링크와 복사 버튼)
  stage.addEventListener("click", (event) => {
    const el = event.target && event.target.closest ? event.target.closest("a[href], [data-copy]") : null;
    if (!el) return;
    if (el.matches("[data-copy]")) { track("wizard_contact_click", { node: current, action: "copy", place: "result" }); return; }
    const href = el.getAttribute("href") || "";
    const place = el.closest(".bc-cta") ? "result" : "step";
    if (el.closest(".bc-toolbox")) track("wizard_tool_click", { node: current, tool_path: href.split("#")[0] });
    else if (href.indexOf("pf.kakao.com") !== -1) track("wizard_contact_click", { node: current, action: "kakao", place });
    else if (/^remote-support/.test(href)) track("wizard_contact_click", { node: current, action: "remote", place });
    else if (/^pricing/.test(href)) track("wizard_contact_click", { node: current, action: "pricing", place });
    else if (el.closest(".link-list")) track("wizard_guide_click", { node: current, target_path: href.split("#")[0] });
  });

  // 증상 가이드에서 #n=노드이름 으로 들어오면 해당 질문·결과에서 바로 시작합니다.
  const entry = /[#&]n=([A-Za-z0-9_]+)/.exec(window.location.hash || "");
  if (entry && NODES[entry[1]] && entry[1] !== "start") {
    history = [{ id: "start", a: UI.entryLabel }];
    current = entry[1];
  }

  // 같은 사이트 안에서 온 경우에만 이전 페이지 경로를 보낸다(외부 주소는 보내지 않음)
  let fromPath = "none";
  try {
    if (document.referrer) {
      const ref = new URL(document.referrer);
      if (ref.hostname === window.location.hostname) fromPath = ref.pathname;
      else fromPath = "external";
    }
  } catch (error) { /* 무시 */ }
  track("wizard_start", { entry: history.length ? "guide" : "direct", start_node: current, from_path: fromPath });

  const saved = history.length ? null : loadSaved();
  if (saved) {
    const bar = document.createElement("div");
    bar.className = "bc-resume";
    bar.setAttribute("role", "region");
    bar.setAttribute("aria-label", UI.resumeText);
    bar.innerHTML = `<p><strong>${esc(UI.resumeText)}</strong> <span>${esc(UI.resumeNote)}</span></p><div class="bc-resume-btns"><button class="bc-btn bc-btn--brand" type="button" data-resume>${esc(UI.resumeBtn)}</button><button class="bc-btn bc-btn--ghost" type="button" data-resume-new>${esc(UI.resumeNew)}</button></div>`;
    stage.parentNode.insertBefore(bar, stage);
    bar.querySelector("[data-resume]").addEventListener("click", () => {
      track("wizard_resume", { node: saved.current, step_index: (saved.stepIdx || 0) + 1 });
      history = saved.history; current = saved.current; restore = saved;
      bar.remove(); render();
      const f = stage.querySelector("[data-focus]"); if (f) f.focus();
    });
    bar.querySelector("[data-resume-new]").addEventListener("click", () => { clearSaved(); bar.remove(); });
  }
  render();
})();
