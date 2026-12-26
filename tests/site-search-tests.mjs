// 사이트 검색(search-core.js) 회귀 테스트: node tests/site-search-tests.mjs
// 오류 코드 표기 변형, 실제 네이버·구글 검색어(군말이 붙은 형태)가 대표 페이지로 닿는지 확인한다.
// 기대 페이지가 첫 3개 결과 안에 있으면 통과. 모호한 입력(예: 숫자만)은 여기서 검사하지 않는다.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, "search-index.js"), "utf8"), sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, "search-core.js"), "utf8"), sandbox);
const query = sandbox.window.siteSearchQuery;
const INDEX = sandbox.window.SEARCH_INDEX;

const CASES = [
  // 표기 변형
  ["0x800f081f", "error-code-0x800f081f.html"],
  ["800F081F", "error-code-0x800f081f.html"],
  ["0X800F081F", "error-code-0x800f081f.html"],
  ["0x0000009F", "error-code-0x0000009f.html"],
  ["9F", "error-code-0x0000009f.html"],
  ["0x9f", "error-code-0x0000009f.html"],
  ["DRIVER_POWER_STATE_FAILURE", "error-code-0x0000009f.html"],
  ["driver power state failure", "error-code-0x0000009f.html"],
  ["CBS_E_SOURCE_MISSING", "error-code-0x800f081f.html"],
  ["원본 파일을 찾을 수 없음", "error-code-0x800f081f.html"],
  ["0x709", "error-code-0x00000709.html"],
  ["0x7b", "error-code-0x0000007b.html"],
  ["0xC1900101-0x20017", "error-code-0xc1900101.html"],
  ["C1900101 20017", "error-code-0xc1900101.html"],
  ["Kernel-Power 41", "event-kernel-power-41.html"],
  ["이벤트 41", "event-kernel-power-41.html"],
  ["코드 43", "error-code-device-manager-code-43.html"],
  ["장치 코드 43", "error-code-device-manager-code-43.html"],
  // 실제 검색어(네이버 서치어드바이저 키워드 TOP30 등)
  ["0x00000709해결방법", "error-code-0x00000709.html"],
  ["0x00000709 해결방법", "error-code-0x00000709.html"],
  ["롤 응용프로그램 오류 0xc0000142", "error-code-c0000142.html"],
  ["0xc0000142 해결방법", "error-code-c0000142.html"],
  ["0xc000007b 해결", "error-code-c000007b.html"],
  ["0x80070035", "error-code-0x80070035.html"],
  ["라이엇 뱅가드 오류", "error-code-vanguard-error.html"],
  // VAN 코드는 뱅가드 페이지의 코드별 앵커로(2026-12-27 결정)
  ["VAN 57", "error-code-vanguard-error.html#van-57"],
  ["VAN57", "error-code-vanguard-error.html#van-57"],
  ["van-57", "error-code-vanguard-error.html#van-57"],
  ["뱅가드 57", "error-code-vanguard-error.html#van-57"],
  ["VAN 9001", "error-code-vanguard-error.html#van-9001"],
  ["VAN -1", "error-code-vanguard-error.html#van-m1"],
  ["VAN 135", "error-code-vanguard-error.html#van-133"],
  ["메이플 실행 오류", "error-code-maplestory-error.html"],
  ["세마포 제한시간", "error-code-0x80070079.html"],
  ["dhcp 서버를 찾을 수 없다", "event-dhcp-client-1001.html"],
  ["DHCP 서버를 찾을 수 없음", "event-dhcp-client-1001.html"],
  ["ip 주소를 받지 못함", "event-dhcp-client-1001.html"],
  ["169.254", "event-dhcp-client-1001.html"],
  ["dhcp 서버에 연결할 수 없습니다", "event-dhcp-client-1001.html"],
  ["critical process died", "windows-bsod-critical-process.html"],
  ["윈도우 업데이트 후 인터넷 안됨", "windows-update-network-broken.html"],
];

let fail = 0;
for (const [q, want] of CASES) {
  const top = query(q, INDEX).slice(0, 3).map((x) => x.u);
  const ok = top.includes(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${q} → ${top[0] || "(결과 없음)"}${ok ? "" : `  (기대: ${want})`}`);
}
console.log(`\n${CASES.length - fail}/${CASES.length} 통과`);
process.exit(fail ? 1 : 0);
