// cpu-temps.js(모델별 제조사 최대 작동 온도)의 값을 cpu-temperature-limits.html의 표로 옮긴다.
// 원본은 cpu-temps.js 한 곳이다. 값을 고친 뒤 실행한다. (--check: 표가 최신인지 검사만 한다)
import fs from "node:fs";
import vm from "node:vm";

const root = new URL("..", import.meta.url).pathname;
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync(root + "cpu-temps.js", "utf8"), ctx);
const data = ctx.window.ITSVC_CpuTemps;
const file = root + "cpu-temperature-limits.html";
const before = fs.readFileSync(file, "utf8");
const esc = (value) => String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// 모델이 많은 행은 등급(i9·i7…, Ryzen 9·7…)마다 줄을 나누고, 모델명은 하이픈에서 끊기지 않게 감싼다.
const tierOf = (m) => (m.match(/^(?:i|Core (?:Ultra )?X?|Ryzen (?:AI )?)(\d)(?=[ -])/) || [])[1] || "";
const modelCell = (models) => {
  const names = models.map((m) => m.replace(/^Core (?=i\d)|^Processor /, ""));
  const tag = (list) => list.map((m) => `<span>${esc(m)}</span>`).join(", ");
  if (names.length <= 10) return tag(names);
  const tiers = [];
  for (const name of names) {
    const last = tiers[tiers.length - 1];
    if (last && tierOf(last[0]) === tierOf(name)) last.push(name); else tiers.push([name]);
  }
  return tiers.map((list) => `<div>${tag(list)}</div>`).join("");
};

const table = (maker, kind) => {
  const rows = data.groups.filter((g) => g.maker === maker && g.kind === kind).map((g) => {
    const tcase = maker === "Intel" && kind === "d" && g.t === null;
    const temp = g.t ? `<strong>${g.t}℃</strong>` : tcase ? "비교 불가 (TCASE만 공개)" : "공식 표에 값 없음";
    return `            <tr><td>${esc(g.series)}</td><td class="ct-temp">${temp}</td><td>${modelCell(g.models)}</td></tr>`;
  });
  return `        <div class="table-wrap"><table class="ct-table ct-models">
          <thead><tr><th>제품군</th><th>최대 작동 온도</th><th>모델</th></tr></thead>
          <tbody>
${rows.join("\n")}
          </tbody>
        </table></div>`;
};
let after = before;
for (const [name, maker, kind] of [["intel-d", "Intel", "d"], ["amd-d", "AMD", "d"], ["intel-m", "Intel", "m"], ["amd-m", "AMD", "m"]]) {
  const re = new RegExp(`(<!-- ct:${name} -->)[\\s\\S]*?(<!-- /ct:${name} -->)`);
  if (!re.test(after)) throw new Error(`표 위치 표시를 찾지 못함: ${name}`);
  after = after.replace(re, (_, a, b) => `${a}\n${table(maker, kind)}\n        ${b}`);
}
const known = data.models.filter((m) => m.t).length;
after = after.replace(/(<span data-ct-count>)[^<]*/g, `$1${known.toLocaleString("ko-KR")}`);
if (process.argv.includes("--check")) {
  if (after !== before) { console.error("❌ cpu-temperature-limits.html의 표가 cpu-temps.js와 다릅니다. node scripts/build-cpu-temps-page.mjs 를 실행하세요."); process.exit(1); }
  console.log("✅ CPU 온도 표 최신");
} else {
  fs.writeFileSync(file, after);
  console.log(`CPU 온도 표 생성: 공식값 ${known}개, 전체 ${data.models.length}개`);
}
