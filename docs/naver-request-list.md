# 네이버 서치어드바이저 수집 요청 목록 (2026-12-25 갱신)

사용자가 직접 제출합니다(클로드 도구는 searchadvisor.naver.com 접속이 차단됨). **위에서부터 순서대로** 제출하고, 한도 안내가 뜨면 거기서 멈춘 뒤 어디까지 했는지 알려 주면 됩니다.

| 묶음 | 내용 | 개수 | 급한 정도 |
|---|---|---|---|
| 6 | 본문 보강(BitLocker 복구 키 영상, 뱅가드 오류 제목·코드 목록, 메인보드 냉납 사례 영상, 업데이트 제거 안내, 공유 프린터 0x00000709) | 5 | 먼저 |
| 7 | 제목·설명 변경(스타·FC·오버워치·검은사막·로스트아크·파워 테스트·서든) | 7 | 6번 다음 |
| 5 | 제출 기록이 없는 오류 코드(`0x00000079`부터 이어서) | 38 | 급하지 않음 |

합계 50개. 하루에 들어가는 수는 일정하지 않았다(11/17 8개에서 한도, 11/19 하루 50개).

## 대기 목록

**6. 본문 보강 (5개)** — 먼저

```
https://itsvc.co.kr/windows-bitlocker-recovery-key.html
https://itsvc.co.kr/error-code-vanguard-error.html
https://itsvc.co.kr/case-5600x-no-power-motherboard.html
https://itsvc.co.kr/windows-update-errors-guide.html
https://itsvc.co.kr/error-code-0x00000709.html
```

**7. 제목·설명 변경 (7개)** — 6번 다음에

```
https://itsvc.co.kr/game-starcraft2.html
https://itsvc.co.kr/game-fconline.html
https://itsvc.co.kr/game-overwatch2.html
https://itsvc.co.kr/game-blackdesert.html
https://itsvc.co.kr/game-lostark.html
https://itsvc.co.kr/psu-tester-guide.html
https://itsvc.co.kr/game-suddenattack.html
```

**5. 제출 기록이 없는 오류 코드 (38개)** — `error-code-0x00000079`부터 이어서(12/20 한도 초과로 중단)

```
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

"제출 기록 없음"은 네이버가 수집하지 않았다는 뜻이 아니다(사이트맵·RSS로 이미 수집됐을 수 있다). 5번을 넣기 전에 서치어드바이저에서 한두 개의 수집 상태를 확인해, 이미 수집돼 있으면 건너뛰어도 된다.

**넣지 않은 것**: 12/19 자가진단·진단 화면 개편(`diagnostic`·`pc-*-check` 등, 화면 동작 위주)·`minidump-analyzer`(푸터 교체)·`tools`(카드 3줄)·`community-cases`·`privacy`(문구 소폭), 링크 삭제·개수 표시만 바뀐 게임 허브 7개(12/13 `game-diablo4` 등), 카드 1개만 늘어난 `tools`, 화면 동작만 바뀐 `diagnostic`·`minidump-analyzer`, 제출 기록이 없는 이벤트 해설·NAS·계산기·소개 페이지.

## 관리 규칙

- 대기 목록은 항상 `https://itsvc.co.kr/...html` 전체 주소로, 한 줄에 하나씩 코드 블록에 적는다(사용자 지시 11/29).
- 제출한 항목은 여기서 지우고 `docs/naver-request-submitted.md`에 날짜와 함께 옮긴다. 내용이 바뀌기 전에는 다시 요청하지 않는다.
- 신규 페이지를 먼저, 수정 페이지를 그다음에 둔다.
- 제외: `error-code-80070643`(noindex 리다이렉트), 캐시 토큰만 바뀐 페이지, `en/`, 관리자 페이지.

## 요청 기록 (최근)
- 2026-12-23: 7묶음(제목·설명 변경 7개) 추가. 대기 합계 48개.
- 2026-12-20: 4묶음 29개와 5묶음 앞 12개(`0xc000021a`~`0x0000005c`) 제출 완료(사용자 확인). `error-code-0x00000079`에서 한도 초과로 중단(다음 첫 번째). 대기 합계 38개. 이날 제출은 6묶음 16개를 더해 57개.
- 2026-12-20: 6묶음 16개 제출 완료(사용자 확인). 대기 합계 79개(4·5묶음, 급하지 않음).
- 2026-12-20: 6묶음에 12/20 신규 3개·수정 7개 추가(6→16개), 4묶음에 있던 2개는 6묶음으로 옮김(31→29개). 대기 합계 95개.
- 2026-12-16: 4묶음 앞 15개(`hardware-amd-cpu-cooler-pressure-no-post`~`hardware-laptop-battery-not-charging`)를 제출 완료. `hardware-laptop-touchpad-not-working`에서 한도 초과로 중단(다음 첫 번째). 대기 합계 81개(4묶음 31 + 5묶음 50).
- 2026-12-16: 1·2묶음 15개도 제출 완료(사용자 확인). 대기 합계 96개(4·5묶음, 급하지 않음).
- 2026-12-16: 3묶음 20개 제출 완료(사용자 확인).
- 2026-12-16: 1묶음에 12/14 제출 이후 본문이 바뀐 10개(`windows-update-tracker`·`hardware-game-lag-fps-drop`·`game-lol`·`game-common`·`hardware-gaming-reboot`·`hardware-screen-flicker`·`windows-disk-usage-100`·`error-code-0x00000154`·`error-code-0x000000ef`·`game-valorant`) 추가. 합계 131개. 링크·토큰만 바뀐 페이지는 제외.
- 2026-12-14: 1묶음 9개 제출 완료(사용자 확인). 대기 120개(급하지 않음).
- 2026-12-14: 1묶음에 `game-fconline`·`game-poe2`(공식 공지 카드 추가) 2개 추가. 대기 합계 129개.
- 2026-12-13: 묶음 5개로 다시 정리(합계 127개). 새 페이지 1개와 오늘 고친 페이지를 맨 위로, `beginner-guide`·`windows-update-tracker`·`graphics-driver-guide` 추가. 중복·없는 파일·noindex 없음 확인. 이전의 23·24순위는 1~5번으로 나뉨.
- 2026-12-12: 1순위 5개 제출 완료(사용자 확인). 대기 123개(23순위 51·24순위 72, 급하지 않음).
- 2026-12-12: `game-poe2`를 1순위 맨 위에 추가(정식 출시 반영). 대기 합계 128개.
- 2026-12-11 저녁: 대기 목록 정리 — 1순위 4개 추가, 23순위 51개·24순위 72개 유지(합계 127개, 중복·없는 파일·noindex 없음 확인).
- 2026-12-11: 21순위 남은 3개(`memtest86-usb-guide`·`hardware-nvidia-app-install-error`·`memory-test-guide`)를 제출 완료(사용자 확인). 21순위 완료, 남은 것은 23·24순위(급하지 않음).
- 2026-12-11: 서치어드바이저 "수집 요청 내역" 화면(사용자 캡처)으로 확인 — 21순위 중 5개(`game-steam`·`game-battlenet`·`windows-disk-usage-100`·`hardware-gamepad-controller-not-detected`·`network-specific-website-not-loading`)는 01:08~01:09에 이미 제출됨. 남은 3개.
- 2026-12-11: 본문 보강 3개(`hardware-sound-not-working`·`windows-phone-link-not-working`·`windows-explorer-freeze`)를 사용자가 제출 완료(이력은 `docs/naver-request-submitted.md`). 21순위 대기는 그대로.
- 2026-12-11: 게임 첫 화면 개선 5개(`game-starcraft2`·`game-maplestory`·`game-fconline`·`game-suddenattack`·`game-poe2`)를 제출 완료. 21순위의 `game-fconline`·`game-poe2`도 함께 해소되어 21순위는 5개 남음.

이전 기록은 `docs/naver-request-submitted.md`의 "요청 기록"에 있다.
