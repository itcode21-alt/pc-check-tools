/* 검색 핵심 로직 공유 모듈 — 헤더 검색창(search.js)과 전체 검색 결과 페이지
   (search-results.html)가 동일한 매칭·정렬 규칙을 쓰도록 분리했다.
   search-index.js보다 뒤, search.js/search-results.html보다 앞에 로드할 것. */
window.siteSearchQuery = (() => {
  const normalize = (value) => String(value || "")
    .toLowerCase()
    .replace(/[._/·,:()[\]-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // "부팅이 안되요"/"충전이 안돼요"처럼 구어체로 검색해도 색인에 쓰인
  // "안됨" 표기와 매칭되도록 흔한 활용형을 정규화한다. 구체적인 형태부터
  // 순서대로 치환해야 넓은 패턴이 먼저 먹어치우지 않는다.
  const COLLOQUIAL_MAP = [
    [/안\s?되나요/g, "안됨"],
    [/안\s?돼나요/g, "안됨"],
    [/안\s?되네요/g, "안됨"],
    [/안\s?됩니다/g, "안됨"],
    [/안\s?되요/g, "안됨"],
    [/안\s?돼요/g, "안됨"],
    [/안\s?되고/g, "안됨"],
    [/안\s?돼/g, "안됨"],
    [/안\s?되/g, "안됨"],
  ];
  const applyColloquial = (value) => COLLOQUIAL_MAP.reduce((acc, [re, rep]) => acc.replace(re, rep), value);

  // 조사가 붙은 검색어("부팅이", "화면을")도 매칭되도록, 토큰 끝의 흔한
  // 조사를 뗀 변형도 함께 시도한다. 긴 조사부터 검사해야 짧은 조사가
  // 잘못 먼저 잘려나가지 않는다(예: "부터"를 "터"보다 먼저 검사).
  const PARTICLES = ["에서", "부터", "까지", "이랑", "하고", "으로", "에게", "한테", "보다", "마저", "조차", "이나", "은", "는", "이", "가", "을", "를", "도", "만", "의", "에", "로", "과", "와"]
    .sort((a, b) => b.length - a.length);
  const stripParticle = (token) => {
    for (const p of PARTICLES) {
      if (token.length > p.length + 1 && token.endsWith(p)) return token.slice(0, -p.length);
    }
    return null;
  };

  // 영문 약어를 한글 발음대로 쓰는 검색어(색인은 "bios"/"ssd" 같은 영문
  // 표기만 있음)도 매칭되도록 발음 표기 → 영문 약어 변환을 함께 시도한다.
  const PHONETIC_ACRONYMS = {
    "바이오스": "bios",
    "에스에스디": "ssd",
    "씨피유": "cpu",
    "시피유": "cpu",
    "지피유": "gpu",
    "하드디스크": "hdd",
    "피씨": "pc",
    "오에스": "os",
    "램": "ram",
  };

  // "화면 깨짐 현상"처럼 실제 검색어에는 흔히 붙지만 키워드 문구에는 거의
  // 안 쓰는 범용 단어들. 이런 단어까지 AND 조건에 포함시키면 "화면"+"깨짐"은
  // 이미 키워드에 있는데도 "현상" 하나 때문에 매칭이 통째로 실패했다
  // (2026-08-07 발견) — 이 목록에 있는 토큰은 매칭 요구조건에서 제외한다.
  const STOPWORDS = new Set(["현상", "증상", "문제", "경우", "때", "인가요", "일까요", "그런데", "혹시", "제발", "방법", "왜"]);

  // "해결방법"·"해결" 같은 말은 실제 검색어(네이버 키워드 1위 "0x00000709해결방법")에 자주 붙지만
  // 색인 키워드에는 없는 페이지가 많아 결과가 0건이 됐다(2026-12-27 확인). 다만 제목에 이 말이 있는
  // 페이지("스타크래프트 오류 해결방법")는 순위 신호이므로, 빼지 않고 "맞으면 점수만 더하는" 선택 단어로 둔다.
  const OPTIONAL_WORDS = new Set(["해결", "해결방법", "해결법", "해결책", "고치는법", "대처", "대처법", "조치"]);

  // 오류 코드처럼 보이는 토큰: 0x로 시작하는 16진수, 또는 숫자가 섞인 5자 이상 16진수(c0000142·800f081f).
  const isCodeToken = (t) => /^0x[0-9a-f]+$/.test(t) || (/^[0-9a-f]{5,}$/.test(t) && /\d/.test(t));

  // "0x00000709해결방법"처럼 오류 코드 뒤에 한글이 붙어 있으면 둘을 띄운다.
  // 0x 코드나 숫자가 든 5자 이상 16진수만 대상이라 "20초"·"fc온라인" 같은 표기는 그대로 둔다.
  const splitCodeHangul = (value) => value.replace(/\b(0x[0-9a-f]+|(?=[0-9a-f]*\d)[0-9a-f]{5,})(?=[가-힣])/gi, "$1 ");

  // 토큰 하나에 대해 원본·조사 뗀 형태·발음 표기 변환까지 모두 시도할
  // 변형 목록을 만든다.
  const expandVariants = (token) => {
    const variants = new Set([token]);
    const stripped = stripParticle(token);
    if (stripped) variants.add(stripped);
    for (const base of [...variants]) {
      if (PHONETIC_ACRONYMS[base]) variants.add(PHONETIC_ACRONYMS[base]);
    }
    // "0x709"처럼 앞자리 0을 뺀 짧은 표기도 색인의 표준형(0x00000709)과 맞도록 8자리로 채운 형태를 더한다.
    const hex = /^0x([0-9a-f]{1,7})$/.exec(token);
    if (hex) variants.add(`0x${hex[1].padStart(8, "0")}`);
    return [...variants];
  };

  // 토큰 변형 목록 배열로 색인을 훑어 점수를 매긴다. allowMissing개까지는 맞지 않는 토큰을 허용한다.
  // 각 원소는 변형 목록이며, optional 표시가 있는 원소는 맞지 않아도 탈락시키지 않는다.
  const runSearch = (tokenVariants, index, allowMissing = 0) => {
    const scored = [];
    for (const item of index) {
      const title = normalize(item.t);
      const searchable = normalize(`${item.t} ${item.k}`);
      // "cpu불량"처럼 붙여 쓴 검색어가 "cpu 불량"처럼 띄어 쓴 키워드와도
      // 매칭되도록, 공백을 지운 버전끼리도 마지막으로 한 번 더 비교한다.
      const searchableNoSpace = searchable.replace(/\s+/g, "");
      let missing = 0;
      let score = 0;
      for (const variants of tokenVariants) {
        let best = -1;
        for (const v of variants) {
          if (title === v) best = Math.max(best, 100);
          else if (title.startsWith(v)) best = Math.max(best, 50);
          // 숫자 토큰은 제목에 독립된 단어로 있을 때 더 높게 본다("VAN -1"이 "VAN -101"보다 먼저).
          else if (title.includes(v)) best = Math.max(best, /^\d+$/.test(v) && ` ${title} `.includes(` ${v} `) ? 30 : 20);
          else if (searchable.includes(v)) best = Math.max(best, 5);
          else if (v.length > 1 && searchableNoSpace.includes(v)) best = Math.max(best, 3);
        }
        if (best < 0) {
          if (variants.optional) continue;
          // 영문·숫자 토큰(dhcp, ip, 0x… 등)은 검색어의 핵심이라 빠진 단어로 허용하지 않는다
          // ("dhcp 서버에 연결할 수 없습니다"가 dhcp 없는 롤 서버 오류로 가던 문제, 2026-12-27).
          if (allowMissing && variants.required) { missing = allowMissing + 1; break; }
          missing += 1;
          if (missing > allowMissing) break;
          continue;
        }
        score += best;
      }
      if (missing <= allowMissing) scored.push({ item, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.map((s) => s.item);
  };

  // 증상을 문장으로 묻는 경우 제목의 일부 단어만 우연히 일치하는 결과보다
  // 직접 답하는 자료를 우선한다. 전체 구문이 맞을 때만 적용해 게임명·코드를 보존한다.
  // 제목은 실제 도착 페이지의 범위를 밝히고, 존재하는 색인 항목만 사용한다.
  const SYMPTOMS = [
    [/^(?:(?:컴퓨터|pc|본체|전원|팬|쿨러)(?:이|가|은|는)?(?:켜지는데|켜져있는데|들어오는데|돌아가는데|도는데|돌지만|켜지지만))?(?:컴퓨터|pc|노트북)?(?:모니터화면|모니터|화면)(?:이|가|은|는)?(?:안나옴|안나오네|안나오나|안나와|안나오는데|안나온다|안나옵니다|안나올|안나와서|안보여|안떠|안들어와|안켜짐|미출력|없음|없어)$/, [
      ["hardware-no-display", "전원은 켜지는데 화면이 안 나올 때"],
      ["pc-display-check"],
    ]],
    [/^(?:메인보드|보드)?(?:냉납|냉땜)(?:불량|사례|이란|원인)?$/, [
      ["case-5600x-no-power-motherboard", "메인보드 냉납 의심 사례 · 기울일 때만 켜졌던 PC"],
    ]],
    [/^(?:그래픽카드|글카|gpu)?(?:코일(?:와인|와이닝|휘인)|coilwhine|고주파)(?:소리|소음|증상|줄이기)?$/, [
      ["hardware-gpu-coil-whine", "그래픽카드 고주파 소음(코일와인)"],
    ]],
    [/^(?:amd)?(?:라이젠|ryzen)?(?:내장그래픽(?:카드)?|내장글카|igpu)(?:확인|유무|지원|화면안나옴)?$/, [
      ["pc-display-check", "라이젠 내장 그래픽 확인과 화면 자가진단"],
      ["hardware-no-display"],
    ]],
    [/^(?:(?:컴퓨터|노트북|피씨|pc|윈도우)(?:이|가|는|은)?(?:갑자기|너무|많이)?(?:느려짐|느려졌어|느려졌네|느려졌습니다|느려졌다|느려져|느립니다|느려|느림|버벅거려|버벅임)|느려진(?:컴퓨터|pc|노트북))$/, [
      ["windows-pc-slow"], ["pc-slow-check"],
    ]],
    [/^(?:(?:실수로)?(?:영구)?(?:지운|지워진|삭제한|삭제된|삭제|날린)?(?:파일|사진|문서|자료|폴더|데이터)(?:을|를)?(?:영구)?(?:삭제|지움)?(?:복구|복원|되살리기|살리기)|(?:파일|사진|문서|폴더)(?:을|를)?(?:지웠어|삭제했어|지워버렸어|삭제했습니다)|휴지통(?:비운후|삭제)?복구)(?:하기|하는법|프로그램)?$/, [
      ["pc-storage-check", "지운 파일 복구 전 확인 · 저장장치·자료 자가진단"],
    ]],
    [/^(?:(?:윈도우|윈도|windows|win)(?:10|11)?)?업데이트(?:가|중|설치중)?(?:\d{1,3}%(?:에서)?)?(?:멈춤|멈췄어|멈췄습니다|멈춰|정지|안끝남|멈춰있어|멈췄는데|무한로딩|멈춘경우)$/, [
      ["windows-update-fail-loop", "윈도우 업데이트가 멈추거나 반복 실패할 때"],
      ["windows-update-errors-guide"],
    ]],
    [/^(?:(?:와이파이|wifi)(?:는|가)?(?:연결(?:됐는데|되는데|됨|되어있는데|은되는데))?)?인터넷(?:이|만)?(?:없음|안됨|안돼|안되|안됩니다|연결안됨)$/, [
      ["pc-network-check", "인터넷 연결 문제 자가진단"], ["network-connection-guide"],
    ]],
    [/^(?:램|ram|메모리)(?:접촉불량|다시꽂기|재장착)$/, [
      ["hardware-no-display", "메모리 장착 상태 점검 · 화면이 안 나올 때"], ["case-ram-one-stick-boot-bsod"],
    ]],
    [/^(?:램|ram|메모리)(?:호환|호환성|업그레이드|추가|증설|사기전)(?:확인|가능여부)?$/, [
      ["ram-upgrade-checker"], ["parts-compatibility"],
    ]],
    [/^(?:노트북)?배터리(?:교체시기|수명확인|교체|수명)$/, [["hardware-laptop-battery-drains-fast"]]],
    [/^(?:메인보드)?디버그led(?:확인|보는법)?$/, [["hardware-no-display"]]],
    [/^(?:컴퓨터|pc|스피커)?소리(?:가)?(?:안남|안나|안나와|안나옴|안들려|안들림)$/, [["hardware-sound-not-working"]]],
    [/^usb(?:가|를)?(?:꽂았는데)?인식(?:이)?(?:안됨|안돼|안되|못함)$/, [["hardware-usb-not-detected"]]],
  ];
  const symptomMatches = (query, index) => {
    const phrase = normalize(query).replace(/[\s?!？！~]+/g, "")
      .replace(/^(?:갑자기|혹시|왜)/, "")
      .replace(/(?:해결방법|해결법|해결|증상|방법|어떻게하나요|요|때)$/, "");
    const rule = SYMPTOMS.find(([pattern]) => pattern.test(phrase));
    if (!rule) return [];
    return rule[1].flatMap(([page, title]) => {
      const hit = index.find((entry) => entry.u === page + ".html");
      return hit ? [title ? { ...hit, t: title } : hit] : [];
    });
  };

  // query와 index를 받아 관련도 점수 내림차순으로 정렬된 전체 매칭 결과를
  // 반환한다(개수 제한 없음 — 몇 개만 쓸지는 호출하는 쪽이 정한다).
  return function siteSearchQuery(query, index) {
    const direct = symptomMatches(query, index);
    if (direct.length) return direct;
    const rawTokens = normalize(splitCodeHangul(applyColloquial(String(query || "")))).split(" ").filter(Boolean);
    if (!rawTokens.length) return [];
    // 불용어를 뺀 나머지로 매칭하되, 전부 불용어뿐이면(예: 검색어가 "현상"
    // 하나) 원래 토큰 그대로 써서 결과가 통째로 사라지지 않게 한다.
    const meaningfulTokens = rawTokens.filter((t) => !STOPWORDS.has(t));
    const tokens = meaningfulTokens.length ? meaningfulTokens : rawTokens;
    // 선택 단어만으로 된 검색어("해결방법")는 그대로 필수 조건으로 쓴다.
    const hasRequired = tokens.some((t) => !OPTIONAL_WORDS.has(t));
    const toVariants = (t) => {
      const v = expandVariants(t);
      if (hasRequired && OPTIONAL_WORDS.has(t)) v.optional = true;
      return v;
    };
    const exact = runSearch(tokens.map(toVariants), index);
    if (exact.length || tokens.length < 2) return exact;

    // 결과가 0건일 때만 단계적으로 조건을 푼다(정확히 맞는 결과가 있으면 위에서 끝난다).
    // 1) 오류 코드가 들어 있으면 코드만으로 찾는다: "롤 응용프로그램 오류 0xc0000142",
    //    "0xC1900101-0x20017"(확장 코드는 색인에 없어도 앞의 코드 페이지로).
    const codes = tokens.filter(isCodeToken);
    for (const code of codes) {
      const byCode = runSearch([expandVariants(code)], index);
      if (byCode.length) return byCode;
    }
    // 2) 그래도 없으면 3단어 이상일 때 한 단어가 빠진 결과까지 허용한다("dhcp 서버를 찾을 수 없다").
    if (tokens.length >= 3) {
      return runSearch(tokens.map((t) => {
        const v = toVariants(t);
        if (/[a-z0-9]/.test(t)) v.required = true;
        return v;
      }), index, 1);
    }
    return [];
  };
})();
