# 네이버 서치어드바이저 수집 요청 목록 (2026-12-12 갱신)

사용자가 직접 제출합니다(클로드 도구는 searchadvisor.naver.com 접속이 차단됨). 위에서부터 순서대로 제출하고, 안내 메시지(한도 등)가 뜨면 거기서 멈춘 뒤 날짜를 이 파일에 기록합니다. 한 번 요청한 페이지는 내용이 바뀌기 전에는 다시 요청하지 않습니다. 제외: `error-code-80070643`(noindex 리다이렉트), 캐시 토큰만 바뀐 페이지, `en/`, 관리자 페이지.

제출을 마친 1~15순위(목록상 220개 항목)와 지금까지의 요청 기록은 `docs/naver-request-submitted.md`에 있다. 이 파일에는 아직 제출하지 않은 것만 둔다. 제출한 항목은 이 파일에서 지우고 위 파일의 해당 순위 뒤에 날짜와 함께 옮긴다.

## 대기 목록

새로 만들거나 본문을 크게 고친 페이지가 생기면 여기에 순위를 새로 만들어 적는다. 신규 페이지를 먼저, 수정 페이지를 그다음에 둔다.

**목록 작성 규칙(고정, 사용자 지시 11/29)**: 대기 목록은 항상 `https://itsvc.co.kr/...html` 전체 주소로, 한 줄에 하나씩 코드 블록에 적어 복사해 바로 붙여넣을 수 있게 한다. 제출한 항목은 지운다.

**1순위(먼저 제출): 바뀌었거나 제출 기록이 없는 주요 페이지 (5개)** — `game-poe2`는 12/12 정식 출시 반영(12/11 제출 뒤 본문 변경), `windows-update-tracker`는 12/9 제출 뒤 내용 갱신, 홈은 12/6 제출 뒤 검색 설명 변경, 진단 도구·문의 페이지는 제출 기록 없음.

```
https://itsvc.co.kr/game-poe2.html
https://itsvc.co.kr/windows-update-tracker.html
https://itsvc.co.kr/index.html
https://itsvc.co.kr/diagnostic.html
https://itsvc.co.kr/contact.html
```

**23순위: 제출 기록이 없는 오류 코드 페이지 (51개)**

```
https://itsvc.co.kr/error-code-c0000005.html
https://itsvc.co.kr/error-code-0xc000021a.html
https://itsvc.co.kr/error-code-0x00000124.html
https://itsvc.co.kr/error-code-0xc000000e.html
https://itsvc.co.kr/error-code-0x8007007b.html
https://itsvc.co.kr/error-code-0x800704cf.html
https://itsvc.co.kr/error-code-app-cant-run-on-pc.html
https://itsvc.co.kr/error-code-0x8007274c.html
https://itsvc.co.kr/error-code-0xc0000225.html
https://itsvc.co.kr/error-code-c000007b.html
https://itsvc.co.kr/error-code-0x80004005.html
https://itsvc.co.kr/error-code-0x00000019.html
https://itsvc.co.kr/error-code-0x0000005c.html
https://itsvc.co.kr/error-code-0x00000079.html
https://itsvc.co.kr/error-code-0x0000008e.html
https://itsvc.co.kr/error-code-0x0000009e.html
https://itsvc.co.kr/error-code-0x000000b4.html
https://itsvc.co.kr/error-code-0x000000c2.html
https://itsvc.co.kr/error-code-0x000000c4.html
https://itsvc.co.kr/error-code-0x000000d8.html
https://itsvc.co.kr/error-code-0x000000f7.html
https://itsvc.co.kr/error-code-0x000000fe.html
https://itsvc.co.kr/error-code-0x0000010e.html
https://itsvc.co.kr/error-code-0x00000119.html
https://itsvc.co.kr/error-code-0x00000122.html
https://itsvc.co.kr/error-code-0x0000012b.html
https://itsvc.co.kr/error-code-0x00000135.html
https://itsvc.co.kr/error-code-0x00000144.html
https://itsvc.co.kr/error-code-0x00000164.html
https://itsvc.co.kr/error-code-0x80070102.html
https://itsvc.co.kr/error-code-0x800704b3.html
https://itsvc.co.kr/error-code-0x80070570.html
https://itsvc.co.kr/error-code-0x80070718.html
https://itsvc.co.kr/error-code-0x8007232b.html
https://itsvc.co.kr/error-code-0xc000000f.html
https://itsvc.co.kr/error-code-1618.html
https://itsvc.co.kr/error-code-1719.html
https://itsvc.co.kr/error-code-1935.html
https://itsvc.co.kr/error-code-aw-snap.html
https://itsvc.co.kr/error-code-browser-not-responding.html
https://itsvc.co.kr/error-code-c0000022.html
https://itsvc.co.kr/error-code-device-manager-code-19.html
https://itsvc.co.kr/error-code-explorer-black-screen.html
https://itsvc.co.kr/error-code-explorer-network-drive-freeze.html
https://itsvc.co.kr/error-code-install-access-denied.html
https://itsvc.co.kr/error-code-modern-standby-resume-fail.html
https://itsvc.co.kr/error-code-print-spooler-not-responding.html
https://itsvc.co.kr/error-code-shell-extension-conflict.html
https://itsvc.co.kr/error-code-sysmain-disk-100.html
https://itsvc.co.kr/error-code-tiworker-disk-100.html
https://itsvc.co.kr/error-code-windows-audio-service-stopped.html
```

**24순위: 제출 기록이 없는 윈도우·하드웨어·노트북 가이드 (72개)**

```
https://itsvc.co.kr/hardware-amd-cpu-cooler-pressure-no-post.html
https://itsvc.co.kr/hardware-bluetooth-not-found.html
https://itsvc.co.kr/hardware-condensation-damage-guide.html
https://itsvc.co.kr/hardware-ddr5-dual-channel-xmp-issue.html
https://itsvc.co.kr/hardware-dual-monitor-dp-not-detected.html
https://itsvc.co.kr/hardware-earphone-one-side-no-sound.html
https://itsvc.co.kr/hardware-external-drive-not-detected.html
https://itsvc.co.kr/hardware-external-monitor-connect-blackout.html
https://itsvc.co.kr/hardware-fan-noise.html
https://itsvc.co.kr/hardware-game-lag-fps-drop.html
https://itsvc.co.kr/hardware-gaming-reboot.html
https://itsvc.co.kr/hardware-gpu-artifacts.html
https://itsvc.co.kr/hardware-gpu-coil-whine.html
https://itsvc.co.kr/hardware-gpu-not-detected.html
https://itsvc.co.kr/hardware-gpu-tdr-pcie-whea-combination.html
https://itsvc.co.kr/hardware-hdd-clicking-noise.html
https://itsvc.co.kr/hardware-keyboard-specific-keys-not-working.html
https://itsvc.co.kr/hardware-laptop-battery-drains-fast.html
https://itsvc.co.kr/hardware-laptop-battery-not-charging.html
https://itsvc.co.kr/hardware-laptop-touchpad-not-working.html
https://itsvc.co.kr/hardware-microphone-not-detected.html
https://itsvc.co.kr/hardware-monitor-color-abnormal.html
https://itsvc.co.kr/hardware-monitor-refresh-rate-stuck.html
https://itsvc.co.kr/hardware-no-display.html
https://itsvc.co.kr/hardware-nvme-delay.html
https://itsvc.co.kr/hardware-overheat-shutdown.html
https://itsvc.co.kr/hardware-print-spooler-stuck.html
https://itsvc.co.kr/hardware-rtx-50-driver-issues.html
https://itsvc.co.kr/hardware-screen-tearing.html
https://itsvc.co.kr/hardware-usb-not-detected.html
https://itsvc.co.kr/hardware-webcam-not-detected.html
https://itsvc.co.kr/hardware-wifi-disconnect.html
https://itsvc.co.kr/laptop-bios-entry-guide.html
https://itsvc.co.kr/laptop-external-monitor-flicker.html
https://itsvc.co.kr/laptop-upgrade-guide.html
https://itsvc.co.kr/windows-10-support-ended-guide.html
https://itsvc.co.kr/windows-11-24h2-update-fail.html
https://itsvc.co.kr/windows-11-upgrade-blocked.html
https://itsvc.co.kr/windows-activation-error.html
https://itsvc.co.kr/windows-app-not-launching.html
https://itsvc.co.kr/windows-auto-repair-loop.html
https://itsvc.co.kr/windows-black-screen-after-login.html
https://itsvc.co.kr/windows-browser-not-responding.html
https://itsvc.co.kr/windows-c-drive-storage-full.html
https://itsvc.co.kr/windows-certificate-not-recognized.html
https://itsvc.co.kr/windows-clean-boot-guide.html
https://itsvc.co.kr/windows-click-unresponsive.html
https://itsvc.co.kr/windows-copy-paste-not-working.html
https://itsvc.co.kr/windows-display-driver-crash.html
https://itsvc.co.kr/windows-file-in-use-cannot-delete.html
https://itsvc.co.kr/windows-game-connection-error.html
https://itsvc.co.kr/windows-game-launch-error.html
https://itsvc.co.kr/windows-install-failure.html
https://itsvc.co.kr/windows-kakaotalk-pc-not-launching.html
https://itsvc.co.kr/windows-keyboard-mouse-not-detected.html
https://itsvc.co.kr/windows-login-screen-freeze.html
https://itsvc.co.kr/windows-ms-account-login-fail.html
https://itsvc.co.kr/windows-network-drive-error.html
https://itsvc.co.kr/windows-pc-slow.html
https://itsvc.co.kr/windows-printer-add-freeze.html
https://itsvc.co.kr/windows-remote-desktop-not-connecting.html
https://itsvc.co.kr/windows-repair-tools-guide.html
https://itsvc.co.kr/windows-screen-off-despite-settings.html
https://itsvc.co.kr/windows-search-not-working.html
https://itsvc.co.kr/windows-shell-multiple-apps-not-opening.html
https://itsvc.co.kr/windows-sleep-resume-fail.html
https://itsvc.co.kr/windows-startup-slow.html
https://itsvc.co.kr/windows-storage-space-leak.html
https://itsvc.co.kr/windows-store-error.html
https://itsvc.co.kr/windows-taskbar-freeze.html
https://itsvc.co.kr/windows-update-errors-guide.html
https://itsvc.co.kr/windows-update-fail-loop.html
```

제출 기록이 없는 나머지 167개(이벤트 해설·NAS·계산기·소개 페이지 등)는 아직 목록에 넣지 않았다. "기록 없음"은 네이버가 수집하지 않았다는 뜻이 아니다(사이트맵·RSS로 이미 수집됐을 수 있다). 23·24순위를 넣기 전에 서치어드바이저에서 한두 개의 수집 상태를 확인하면 좋다.

## 요청 기록 (최근)
- 2026-12-12: `game-poe2`를 1순위 맨 위에 추가(정식 출시 반영). 대기 합계 128개.
- 2026-12-11 저녁: 대기 목록 정리 — 1순위 4개 추가, 23순위 51개·24순위 72개 유지(합계 127개, 중복·없는 파일·noindex 없음 확인).
- 2026-12-11: 21순위 남은 3개(`memtest86-usb-guide`·`hardware-nvidia-app-install-error`·`memory-test-guide`)를 제출 완료(사용자 확인). 21순위 완료, 남은 것은 23·24순위(급하지 않음).
- 2026-12-11: 서치어드바이저 "수집 요청 내역" 화면(사용자 캡처)으로 확인 — 21순위 중 5개(`game-steam`·`game-battlenet`·`windows-disk-usage-100`·`hardware-gamepad-controller-not-detected`·`network-specific-website-not-loading`)는 01:08~01:09에 이미 제출됨. 남은 3개.
- 2026-12-11: 본문 보강 3개(`hardware-sound-not-working`·`windows-phone-link-not-working`·`windows-explorer-freeze`)를 사용자가 제출 완료(이력은 `docs/naver-request-submitted.md`). 21순위 대기는 그대로.
- 2026-12-11: 게임 첫 화면 개선 5개(`game-starcraft2`·`game-maplestory`·`game-fconline`·`game-suddenattack`·`game-poe2`)를 제출 완료. 21순위의 `game-fconline`·`game-poe2`도 함께 해소되어 21순위는 5개 남음.
- 2026-12-10: 21순위에 `game-fconline`(FC 온라인 카드 4개 넥슨 문서 기준 수정)·`game-poe2`(출시 일정·문구) 2개 추가(제출 전, 총 7개). 링크만 바꾼 4개(`game-diablo4`·`game-overwatch2`·`windows-game-connection-error`·`error-code-battlenet-error`)는 의도적으로 제외.
- 2026-12-10: 21순위 5개(Steam·Battle.net 카드 보강, 증상 가이드 3개 공식 자료 추가)를 대기 목록에 추가(제출 전).
- 2026-12-09: 19순위 2개·20순위 3개를 모두 제출 완료(이력은 `docs/naver-request-submitted.md`). 대기 없음.
- 2026-12-07: 18순위 재수집 2개를 모두 제출 완료(자세한 이력은 `docs/naver-request-submitted.md`). 현재 대기 목록에 남은 항목 없음.
- 2026-12-07: 19순위 2개(`game-roblox`·`game-overwatch2`)를 대기 목록에 추가(제출 전).
- 2026-12-06: 18순위 5개를 모두 제출 완료(이력은 `docs/naver-request-submitted.md`). 19순위 2개는 대기.
- 2026-12-06: 17순위 게임 허브 19개와 후순위 오류 코드 12개를 모두 제출 완료(이력은 `docs/naver-request-submitted.md`).
- 2026-12-06: 16순위 11개를 모두 제출 완료(이력은 `docs/naver-request-submitted.md`).
- 2026-11-29: 14순위 4개·15순위 15개를 모두 제출 완료후순위 `error-codes-index`까지 모두 제출(총 220개, 이력은 `docs/naver-request-submitted.md`).
- 2026-11-26: 13순위 30개를 모두 제출 완료(자세한 이력은 `docs/naver-request-submitted.md`).
