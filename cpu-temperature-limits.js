// CPU 온도 한계 확인: 모델명과 측정 온도로 제조사 최대 작동 온도까지의 여유를 보여 준다.
// 데이터는 cpu-temps.js(제조사 공식 사양)이며, 입력은 브라우저 안에서만 처리한다.
(function () {
  "use strict";
  var data = window.ITSVC_CpuTemps;
  var model = document.getElementById("ct-model");
  var temp = document.getElementById("ct-measured");
  var load = document.getElementById("ct-load");
  var list = document.getElementById("ct-matches");
  var result = document.getElementById("ct-result");
  if (!data || !model || !result) return;
  var picked = null;

  var esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  };
  var card = function (tone, title, lines) {
    result.innerHTML = '<div class="card ct-verdict ct-verdict--' + tone + '"><h3>' + esc(title) + "</h3>" + lines.map(function (l) { return "<p>" + l + "</p>"; }).join("") + "</div>";
  };

  var render = function () {
    if (!picked) { result.innerHTML = ""; return; }
    if (!picked.t) {
      card("plain", picked.name + ": 비교할 공식 온도가 없습니다", [picked.tcaseOnly
        ? "Intel 공식 페이지에 케이스 표면 온도(TCASE)만 있습니다. 모니터링 프로그램의 코어 온도와 재는 위치가 달라 직접 비교할 수 없습니다."
        : "제조사 사양 표에서 최대 작동 온도 칸이 비어 있습니다. 추정값은 표시하지 않습니다. 노트북·휴대용 기기는 기기 제조사의 안내를 확인하세요."]);
      return;
    }
    var head = picked.name + "의 제조사 최대 작동 온도는 " + picked.t + "℃입니다";
    var value = parseFloat(temp.value);
    if (!isFinite(value) || value < 1 || value > 130) {
      card("plain", head, ["측정한 온도를 함께 넣으면 한계까지 남은 여유와 먼저 볼 것을 알려 드립니다."]);
      return;
    }
    var room = Math.round((picked.t - value) * 10) / 10;
    var gap = room === 0 ? "측정값 " + value + "℃는 <strong>공식 한계와 같습니다</strong>." : room > 0 ? "측정값 " + value + "℃는 한계보다 <strong>" + room + "℃ 낮습니다</strong>." : "측정값 " + value + "℃는 한계보다 <strong>" + Math.abs(room) + "℃ 높습니다</strong>.";
    var light = load.value === "light";
    if (room <= -3) {
      card("danger", head, [gap, "공식 한계를 넘긴 값입니다. 먼저 센서 이름이 CPU 온도(Package, Tdie 등)가 맞는지 확인하고, 맞다면 쿨러 밀착·팬/펌프 회전과 BIOS의 오버클럭·온도 한계 설정을 점검하세요."]);
    } else if (light && room <= 20) {
      card("warning", head, [gap, "가벼운 작업이나 대기 중에 이 정도라면 부스트보다 <strong>냉각 문제를 먼저 의심</strong>하세요. 잠깐 튀는 값이 아니라 계속 유지되는지, 뒤에서 CPU를 쓰는 프로그램이 없는지도 함께 확인합니다. (공식 문서가 아닌 일반 점검 기준입니다)"]);
    } else if (!light && room <= 10) {
      card("info", head, [gap, "게임·렌더링 같은 무거운 작업 중이라면 <strong>정상 부스트 동작일 수 있습니다</strong>. 온도만으로는 냉각 이상인지 확정할 수 없으니, 아래 '정상 부스트와 냉각 이상 구분하기'에서 클럭과 온도 변화를 확인하세요."]);
    } else {
      card("ok", head, [gap, "이 온도만으로는 한계에 걸렸다고 볼 근거가 없습니다. 꺼짐이나 재부팅이 있다면 전원·그래픽카드·이벤트 로그도 함께 확인하세요."]);
    }
  };

  var choose = function (m) {
    picked = m;
    model.value = m.name.replace(/^(Intel|AMD) /, "");
    list.hidden = true; list.innerHTML = "";
    render();
  };
  model.addEventListener("input", function () {
    picked = null; render();
    var query = model.value.trim();
    var hits = data.search(query, 10);
    if (!hits.length) {
      list.hidden = query.length < 3;
      list.innerHTML = query.length < 3 ? "" : '<p class="muted">표에서 찾지 못했습니다. 글자 하나(K, F, X3D 등)까지 같은 이름인지 확인하세요. PRO·제온·에픽·임베디드 제품은 아직 수록하지 않았습니다.</p>';
      return;
    }
    list.hidden = false;
    list.innerHTML = hits.map(function (m, i) { return '<button class="btn secondary ct-match" type="button" data-i="' + i + '">' + esc(m.name) + "</button>"; }).join("");
    Array.prototype.forEach.call(list.querySelectorAll("button"), function (b) {
      b.addEventListener("click", function () { choose(hits[+b.dataset.i]); });
    });
  });
  document.getElementById("ct-form").addEventListener("submit", function (event) {
    event.preventDefault();
    if (!picked) {
      var exact = data.find(model.value) || data.search(model.value, 1)[0];
      if (exact) { choose(exact); return; }
      model.dispatchEvent(new Event("input"));
    }
    render();
  });
  temp.addEventListener("input", render);
  load.addEventListener("change", render);
})();
