(() => {
  if (window.__itsvcGuideFeedback) return;
  window.__itsvcGuideFeedback = true;

  const pageCode = document.body?.dataset.pageCode || location.pathname.split("/").pop().replace(/\.html$/, "") || "unknown";
  const host = document.querySelector("[data-guide-feedback]");
  const sections = [...document.querySelectorAll("[data-guide-step], main h2, main h3")];
  if (!host || sections.length < 2) return;

  const emit = (name, params = {}) => {
    try { if (typeof window.gtag === "function") window.gtag("event", name, { page_code: pageCode, ...params }); } catch (_) {}
  };
  const steps = sections.slice(0, 8).map((el, i) => ({
    n: i + 1,
    label: (el.dataset.stepLabel || el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 80)
  })).filter(step => step.label);

  const render = (state = "idle") => {
    if (state === "idle") {
      host.innerHTML = '<div class="guide-feedback__question"><strong>이 가이드로 해결됐나요?</strong><div class="guide-feedback__actions"><button type="button" data-answer="resolved">해결됐어요</button><button type="button" data-answer="unresolved">아직 안 됐어요</button></div></div>';
      return;
    }
    if (state === "resolved") {
      host.innerHTML = '<p><strong>다행입니다.</strong> 같은 증상이 다시 생기면 이 페이지를 다시 확인해 보세요. <button type="button" class="guide-feedback__link" data-reset>답변 바꾸기</button></p>';
      return;
    }
    host.innerHTML = '<div><strong>어디서 막히셨나요?</strong><div class="guide-feedback__steps">' +
      steps.map(s => '<button type="button" data-step="'+s.n+'">'+s.n+'단계 · '+s.label+'</button>').join("") +
      '<button type="button" data-step="all_done">다 따라 했는데 그대로예요</button><button type="button" data-step="unknown">어느 단계인지 모르겠어요</button></div><button type="button" class="guide-feedback__link" data-reset>답변 바꾸기</button></div>';
  };

  const focusCta = (step, label) => {
    window.itsvcRepairContext = { pageCode, stuckStep: step, stuckStepLabel: label };
    emit("guide_stuck_step", { stuck_step: step, step_total: steps.length });
    const cta = document.querySelector(".repair-cta");
    if (cta) {
      cta.scrollIntoView({ behavior: "smooth", block: "center" });
      cta.classList.add("repair-cta--context");
      setTimeout(() => cta.classList.remove("repair-cta--context"), 1800);
    }
  };

  host.addEventListener("click", (event) => {
    const answer = event.target.closest("[data-answer]");
    if (answer) {
      const value = answer.dataset.answer;
      sessionStorage.setItem("itsvc_feedback:" + pageCode, value);
      emit("guide_feedback_answer", { answer: value });
      render(value);
      return;
    }
    const step = event.target.closest("[data-step]");
    if (step) {
      const n = step.dataset.step;
      const item = steps.find(s => String(s.n) === n);
      focusCta(n, item?.label || n);
      render("resolved");
      return;
    }
    if (event.target.closest("[data-reset]")) {
      sessionStorage.removeItem("itsvc_feedback:" + pageCode);
      emit("guide_feedback_change");
      render();
    }
  });

  const saved = sessionStorage.getItem("itsvc_feedback:" + pageCode);
  host.hidden = false;
  emit("guide_feedback_view", { step_total: steps.length });
  render(saved === "resolved" ? "resolved" : saved === "unresolved" ? "unresolved" : "idle");
})();