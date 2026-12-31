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

// 초보자 표현과 기존 유입 검색어는 1순위가 정확해야 한다.
const FIRST = [
  ["컴퓨터 화면이 안 나와요", "hardware-no-display.html"],
  ["모니터가 안 나와요", "hardware-no-display.html"],
  ["파일을 지웠어요", "pc-storage-check.html"],
  ["소리가 안나요", "hardware-sound-not-working.html"],
  ["램 접촉불량 증상", "hardware-no-display.html"],
  ["램 접촉 불량", "hardware-no-display.html"],
  ["컴퓨터는 켜지는데 화면이 안 나와요", "hardware-no-display.html"],
  ["메인보드 냉납", "case-5600x-no-power-motherboard.html"],
  ["냉납", "case-5600x-no-power-motherboard.html"],
  ["SSD 상태 확인", "ssd-smart-health-guide.html"],
  ["SSD 수명", "ssd-tbw-calculator.html"],
  ["코일와인", "hardware-gpu-coil-whine.html"],
  ["그래픽카드 고주파", "hardware-gpu-coil-whine.html"],
  ["라이젠 내장 그래픽", "pc-display-check.html"],
  ["모니터 주사율", "hardware-monitor-refresh-rate-stuck.html"],
  ["144hz 안됨", "hardware-monitor-refresh-rate-stuck.html"],
  ["램 호환", "ram-upgrade-checker.html"],
  ["메모리 업그레이드", "ram-upgrade-checker.html"],
  ["컴퓨터가 느려졌어요", "windows-pc-slow.html"],
  ["느려진 PC", "windows-pc-slow.html"],
  ["블루스크린", "bluescreen-code-finder.html"],
  ["블루스크린 코드 확인", "bluescreen-find-stop-code-guide.html"],
  ["지운 파일 복구", "pc-storage-check.html"],
  ["삭제한 파일 복구", "pc-storage-check.html"],
  ["윈도우 업데이트 멈춤", "windows-update-fail-loop.html"],
  ["업데이트 100% 멈춤", "windows-update-fail-loop.html"],
  ["와이파이는 연결됐는데 인터넷이 안 돼요", "pc-network-check.html"],
  ["와이파이 인터넷 안됨", "pc-network-check.html"],
  ["인터넷 없음", "pc-network-check.html"],
  ["0x00000709", "error-code-0x00000709.html"],
  ["뱅가드 해결방법", "error-code-vanguard-error.html"],
  ["메이플 실행 안 될 때", "game-maplestory.html"],
  ["피파 실행 오류", "error-code-fconline-error.html"],
  ["스타크래프트 배틀넷 오류", "game-starcraft2.html"],
  ["팬은 도는데 화면이 안 나와요", "hardware-no-display.html"],
  ["본체는 켜지는데 화면이 안나옵니다", "hardware-no-display.html"],
  ["모니터 화면 안 나와요?", "hardware-no-display.html"],
  ["코일 와인 소음", "hardware-gpu-coil-whine.html"],
  ["coil whine", "hardware-gpu-coil-whine.html"],
  ["램 증설 가능 여부", "ram-upgrade-checker.html"],
  ["컴퓨터 너무 느려요", "windows-pc-slow.html"],
  ["메인보드 냉땜", "case-5600x-no-power-motherboard.html"],
  ["와이파이 연결됨 인터넷 없음", "pc-network-check.html"],
  ["영구 삭제된 파일 복원", "pc-storage-check.html"],
  ["Windows 11 업데이트 87%에서 멈췄어요", "windows-update-fail-loop.html"],
  ["노트북 배터리 교체 시기", "hardware-laptop-battery-drains-fast.html"],
  ["소리가 안 나와요", "hardware-sound-not-working.html"],
  ["USB 인식이 안돼요", "hardware-usb-not-detected.html"],
  ["디버그 LED 보는법", "hardware-no-display.html"],
  ["0x00000709 해결방법", "error-code-0x00000709.html"],
  ["윈도우 업데이트 후 인터넷 안됨", "windows-update-network-broken.html"],
];
let fail = 0;
for (const [q, want] of FIRST) {
  const actual = query(q, INDEX)[0]?.u;
  if (actual !== want || !fs.existsSync(path.join(ROOT, want.split(/[?#]/)[0]))) {
    console.error("첫 결과 불일치", q, actual, want);
    fail++;
  }
}
for (const [q, want] of CASES) {
  const top = query(q, INDEX).slice(0, 3).map((x) => x.u);
  const ok = top.includes(want);
  if (!ok) fail++;
  console.log(`${ok ? "✓" : "✗"} ${q} → ${top[0] || "(결과 없음)"}${ok ? "" : `  (기대: ${want})`}`);
}
console.log(`\n${CASES.length + FIRST.length - fail}/${CASES.length + FIRST.length} 통과`);
process.exit(fail ? 1 : 0);
