(() => {
  const form = document.querySelector("[data-search-results-form]");
  const input = document.querySelector("[data-search-results-input]");
  const summary = document.querySelector("[data-search-results-summary]");
  const list = document.querySelector("[data-search-results-list]");
  if (!form || !input || !summary || !list) return;
  if (typeof window.SEARCH_INDEX === "undefined" || typeof window.siteSearchQuery !== "function") {
    summary.textContent = "검색 기능을 불러오지 못했습니다. 새로고침해 주세요.";
    summary.classList.add("fail-note");
    return;
  }

  const CATEGORY_ORDER = ["증상", "오류코드", "이벤트", "게임 오류", "페이지"];

  const escapeHtml = (value) => String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");

  const getQuery = () => new URLSearchParams(window.location.search).get("q") || "";

  const render = (query) => {
    if (!query.trim()) {
      summary.textContent = "";
      list.innerHTML = `<p class="search-results-empty">찾고 싶은 증상, 오류 코드, 게임 오류를 입력해 주세요.</p>`;
      return;
    }
    const matches = window.siteSearchQuery(query, window.SEARCH_INDEX);
    document.title = `"${query}" 검색 결과 | PC 윈도우 진단 센터`;

    if (!matches.length) {
      summary.textContent = `"${query}"에 대한 검색 결과가 없습니다.`;
      list.innerHTML = `
        <div class="search-results-empty">
          <p>다시 찾을 때는 이렇게 넣어 보세요.</p>
          <ul>
            <li>오류 코드는 코드만: <code>800f081f</code>, <code>0x709</code>처럼 0x나 앞자리 0은 있어도 없어도 됩니다.</li>
            <li>코드가 없으면 화면에 뜬 문장 일부: 예) 원본 파일을 찾을 수 없음</li>
            <li>게임 오류는 게임 이름과 번호를 함께: 예) VAN 57, 메이플 실행 오류</li>
          </ul>
          <p><a href="error-codes-index.html">오류 코드 전체 목록에서 찾기 →</a></p>
          <p><a href="diagnostic.html">증상으로 진단하기 →</a></p>
          <p><a href="games-diagnostic.html">게임 오류 진단 →</a></p>
          <p><a href="minidump-analyzer.html">블루스크린 덤프 파일 분석하기 →</a></p>
          <p><a href="guides.html">전체 가이드 목록 보기 →</a></p>
        </div>
      `;
      return;
    }

    summary.textContent = `"${query}" 검색 결과 ${matches.length}건`;

    const groups = new Map();
    matches.forEach((item) => {
      if (!groups.has(item.c)) groups.set(item.c, []);
      groups.get(item.c).push(item);
    });
    const orderedCategories = [
      ...CATEGORY_ORDER.filter((c) => groups.has(c)),
      ...[...groups.keys()].filter((c) => !CATEGORY_ORDER.includes(c)),
    ];

    list.innerHTML = orderedCategories.map((category) => `
      <div class="search-results-group">
        <h2>${escapeHtml(category)} <span class="search-results-group-count">${groups.get(category).length}건</span></h2>
        <ul class="search-results-items">
          ${groups.get(category).map((item) => `
            <li><a href="${item.u}">${escapeHtml(item.t)}</a></li>
          `).join("")}
        </ul>
      </div>
    `).join("");
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = input.value.trim();
    const url = new URL(window.location.href);
    if (query) url.searchParams.set("q", query);
    else url.searchParams.delete("q");
    window.history.pushState({}, "", url);
    render(query);
  });

  window.addEventListener("popstate", () => {
    const query = getQuery();
    input.value = query;
    render(query);
  });

  const initialQuery = getQuery();
  input.value = initialQuery;
  render(initialQuery);
})();
