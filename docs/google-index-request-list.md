# 구글 서치콘솔 색인 요청 목록

마지막 갱신: 2026-12-12(10건 접수, 할당량 초과 없음, 대기 없음). 상태 기록은 `docs/WORKLOG.md`의 "색인 요청" 항목과 함께 본다.

## 진행 방법
1. 서치콘솔(sc-domain:itsvc.co.kr) 상단 검색창에 아래 URL을 넣어 URL 검사를 한다.
2. 결과가 "URL이 Google에 등록되어 있음"이면 요청하지 않고 건너뛴다.
3. "등록되어 있지 않음"이면 "색인 생성 요청"을 누르고 약 30초 기다린다. "우선순위 크롤링 대기열에 추가"가 나오면 접수다.
4. "할당량 초과"가 나오면 즉시 멈추고, 그 URL을 다음 시도의 첫 번째로 남긴다. 하루에 접수되는 수는 6~9개 안팎이었다.
5. 함정: 성공 팝업이 떠 있으면 검색창 입력이 먹지 않는다. 팝업을 닫고, 검사 결과의 URL이 바뀐 것을 확인한 뒤 요청한다.

## 다음에 할 것
**▶ 지금 대기 목록(12/14 갱신, 미등록 먼저. "할당량 초과"가 뜨면 멈춘다)** — 첫 줄은 12/14 밤 검사로 미등록 확인, 나머지는 12/7 "발견됨" 자료라 검사 후 이미 등록이면 건너뛴다.

```
https://itsvc.co.kr/windows-remote-desktop-not-connecting.html
https://itsvc.co.kr/windows-sleep-resume-fail.html
https://itsvc.co.kr/windows-file-in-use-cannot-delete.html
https://itsvc.co.kr/hardware-keyboard-specific-keys-not-working.html
https://itsvc.co.kr/laptop-bios-entry-guide.html
https://itsvc.co.kr/windows-shell-multiple-apps-not-opening.html
https://itsvc.co.kr/remote-support.html
https://itsvc.co.kr/pc-recommendation.html
```

**▶ 12/12 진행(맥북 크롬, 10건 접수, 할당량 초과 없음) — 대기 없음**: `error-code-0x00000122`·`0x0000012b`·`0x00000135`·`0x00000144`·`1935`·`install-access-denied`·`print-spooler-not-responding`·`shell-extension-conflict`·`explorer-network-drive-freeze`(이상 미등록 9건)와 `game-poe2`(등록됨, 마지막 크롤링 12/10 < 12/12 수정) 접수.

**▶▶▶ 대기 목록(11/29 정리, 어느 장치에서든 이 순서로 진행)** — 11/29 오전 11:40~11:56 커밋으로 본문이 바뀐 페이지다. 11/29는 이미 10건을 접수해 할당량이 찰 가능성이 커서 **다음 날 이후**에 한다. 각 URL은 URL 검사 후 "페이지 색인 생성" 행을 펼쳐 **마지막 크롤링이 11/29 11:56 이전이면 요청**, 그 뒤면 건너뛴다(마지막 크롤링은 날짜만 보이는 경우가 많다. 날짜가 11/29이면 시각을 알 수 없으니 11/30 이후 검사에서 날짜가 11/30 이후인지로 판단한다). 이 목록은 요청할 때마다 접수한 것을 지워 나간다.
**목록 작성 규칙(고정, 사용자 지시 11/29)**: 대기 목록은 항상 전체 주소로, 한 줄에 하나씩 코드 블록에 적어 복사해 바로 붙여넣을 수 있게 한다. 순서는 오류 코드 4 → 게임 허브 8(`game-blackdesert`는 오늘 요청했으나 11:40 이후 수정본 반영 여부 불명) → `pc-storage-check`(11:56 커밋, 11/29 크롤링이 그 뒤였는지 불명) → 영문 `en/pc-storage-check` → 후순위 `error-codes-index`.
**11/30 진행(맥북, 앞 8건 + 이어서 3건 = 11건 접수, `game-diablo4`에서 "할당량 초과"로 중단)**: 앞 세션이 `error-code-0x800f0821`(크롤링 11/3)·`error-code-0x800f0983`(발견됨-미색인)·`error-code-2502`(10/27)·`error-code-2503`(발견됨-미색인)·`game-maplestory`(11/26)·`game-overwatch2`(11/23)·`game-valorant`(11/28)·`game-battlegrounds`(11/23)를 접수했다. 이어서 이 세션에서 `error-code-0x00000709`(URL 검사 결과 **Google에 등록되어 있지 않음** — 미등록 신규 취급으로 접수), `game-overwatch2`(앞 세션이 이미 접수한 것을 모르고 다시 접수 — 중복이라 할당량만 썼으니 다음엔 목록의 접수 기록을 먼저 읽을 것), `game-starcraft2`(마지막 크롤링 11/14)를 접수했고 `game-diablo4`(마지막 크롤링 11/23) 요청에서 **"할당량 초과"**가 떠 멈췄다. 이 세션 검사에서 이미 크롤링이 수정 뒤라 요청하지 않은 것: `error-code-0x800f0821`·`0x800f0983`·`2502`·`2503`(11/30 오후 1:16~1:20 크롤링), `game-maplestory`(11/30 1:20), `game-valorant`(11/30 1:24), `game-battlegrounds`(11/30 1:26 — 앞 세션 접수 뒤 크롤링됨), `game-blackdesert`(11/29 11:56). 마지막 크롤링은 `game-lostark` 11/24. **내일 첫 번째는 신규 `windows-shared-printer-not-working`(11/30 신규 가이드, 미등록 우선 규칙), 그다음 `game-diablo4`**(할당량에 걸린 URL) — 아래가 남은 목록(위에서부터).
**12/3 진행(맥북, 7건 접수, 할당량 초과 없음) — 대기 목록 완료**: `windows-shared-printer-not-working`(미등록 신규)·`game-diablo4`(크롤링 11/23)·`game-battlenet`(11/28, 11/29 12:27 카드 추가 이후 아님)·`game-aion2`(11/28)·`pc-storage-check`(11/29 01:59, 랜섬웨어 증상 추가 11:56 이전)·`en/pc-storage-check`(11/26)·`error-codes-index`(11/27) 접수. `game-lostark`는 크롤링 11/30 11:17이 본문 수정(11/29) 이후라 요청 불필요(11/30 13:11·19:18 커밋은 공통 파일 변경). **현재 대기 없음.** 새 페이지·본문 수정이 생기면 여기에 전체 URL 코드 블록으로 새로 적는다.
`game-battlenet`·`game-aion2`는 11/30 오후(카드 추가, 아이온2 카드 3개·배틀넷 1389)에 본문이 바뀌어 이번에 목록에 추가했다. 마지막 크롤링이 수정(11/30 13:11 이후)보다 앞설 때만 요청한다. 후순위(변경이 작음): 오류 코드 FAQ 스키마 27개·검토일 15개(11/29 정합성 수정)는 목록에 올리지 않았고 크롤링이 자연스럽게 따라오는지 보고 필요하면 따로 정리한다.
요청 후에는 아래 "접수 기록"에 날짜·URL을 한 줄로 남기고 `docs/WORKLOG.md`의 "색인 요청" 항목도 갱신한 뒤 푸시한다. 요청 불필요 판정은 마지막 **내용** 수정일 기준이며 `?v=` 토큰만 바뀐 커밋은 내용 수정이 아니다.

**12/4 진행(맥북, 4건 접수, `game-common`에서 "할당량 초과"로 중단)**: 접수된 것(순서): `game-steam`(마지막 크롤링 11/28)·`game-battlenet`(12/3)·`game-apex`(11/24)·`game-minecraft`(11/28). 12/3~12/4에 공식 문서 대조로 본문이 바뀐 게임 허브다. **12/4 저녁 이어서(맥북, 추가 7건 접수, 할당량 초과 없음 — 대기 목록 완료)**: `game-common`(12/4 앞서 접수)·`game-fconline`(크롤링 11/23)·`game-aion2`(12/3)·`game-specialforce`(11/24)·`game-dfo`(11/23)·`game-diablo4`(12/3)·`game-valorant`(11/30)·`game-battlenet`(12/4 00:40, 00:45 재수정 뒤라 재요청) 접수. `game-poe2`는 마지막 크롤링 12/4 19:40이 수정(12/4 00:13) 뒤라 요청 불필요. **현재 대기 없음.** 새 수정이 생기면 여기에 전체 URL 코드 블록으로 새로 적는다.
**12/4 밤 색인 보고서 분류(276개, 사용자 승인 후 진행)**: 발견됨 250(영문 이벤트 87·한국어 이벤트 76·오류 코드 36·윈도우/하드웨어 등 약 50, `about`·`beginner-guide`·`privacy`·`pricing` 포함 — 크롤링 순서 미배정이라 품질 거부 아님), 크롤링됨-미색인 15(`windows-11-26h2-update-guide`·`windbg-dump-analysis-guide`·`windows-dxgi-device-removed-error`·`windows-bitlocker-recovery-key`·`hardware-pawnio-driver-guide`·`hardware-game-lag-fps-drop`·`error-code-1603`·영문 이벤트 3 등), 표준 태그 대체 7, 404 2, noindex 1, 리디렉션 1. **방침**: 250개 전체 요청은 하지 않고 핵심만 요청, 나머지는 내부 링크·사이트맵으로 두고 1~2주 뒤 보고서 감소 확인. 영문 이벤트 87개는 6~8주 뒤 재비교 때 판단.
접수: `about`·`beginner-guide`(12/4, 둘 다 "발견됨"). 12/4 밤 목록의 나머지는 **12/6에 모두 처리**(아래 기록).
**12/6 진행(맥북, 10건 접수, 할당량 초과 없음) — 대기 목록 완료**: 접수 순서: `pricing`(발견됨-미등록)·`windows-bitlocker-recovery-key`·`windows-dxgi-device-removed-error`·`windbg-dump-analysis-guide`·`windows-11-26h2-update-guide`(위 4개는 "크롤링됨-현재 색인 생성 안 됨", 요청 전 본문 3,900~5,900자·내부 링크 20개 이상 확인), `windows-update-tracker`(크롤링 12/4 01:01 < 12/6 00:29 PxHlpa64.sys 항목 추가)·`news`(크롤링 11/21)·`minidump-analyzer`(11/28, 12/3~12/6 분석 안내 변경)·`remote-support`(11/28 접수했던 페이지가 다시 "발견됨"으로 돌아가 있어 재접수)·`windows-update-network-broken`(발견됨, 12/5 FAQ 추가). 요청 불필요: `privacy`(12/4 요청 뒤 "등록되어 있음"으로 확인)·`error-code-1603`(크롤링 12/5 05:23, 이미 색인됨). **현재 대기 없음.** 크롤링됨-미색인 페이지 중 영문 이벤트 3개는 6~8주 뒤 재비교에서 판단. 새 수정이 생기면 여기에 전체 URL 코드 블록으로 새로 적는다.
크롤링됨-미색인 15개는 요청 전에 본문이 얇거나 비슷하지 않은지 확인한다. 이벤트 해설·오류 코드 허브에서 개별 페이지로 가는 내부 링크도 점검할 것.
함정: 요청 직후 결과 창을 닫고 3초 기다린 뒤 검색창에 다음 URL을 넣어야 검사 대상이 바뀐다(바로 넣으면 이전 URL이 그대로 남음). 신규 미등록 페이지는 없었다.

## 접수 기록(최신 위)
**12/14 밤 진행(맥북 크롬, 2건 접수 후 "할당량 초과")**: `hardware-webcam-not-detected`·`windows-printer-add-freeze`(미등록). `windows-remote-desktop-not-connecting`에서 중단(다음 첫 번째).

**12/14 진행(맥북 크롬, 11건 접수 후 "할당량 초과")**: `cpu-temperature-limits`·`graphics-driver-guide`·`windows-activation-error`·`windows-black-screen-after-login`·`windows-game-connection-error`·`windows-install-failure`·`windows-login-screen-freeze`·`windows-11-24h2-update-fail`·`hardware-laptop-battery-drains-fast`·`hardware-fan-noise`·`hardware-microphone-not-detected`(모두 미등록). `hardware-webcam-not-detected`에서 중단(다음 첫 번째).

**12/13 진행(맥북 크롬, 1건 접수 후 "할당량 초과")**: 접수: `graphics-errors-guide`(미등록). `graphics-driver-guide`에서 중단(다음 첫 번째). `windows-printer-offline`은 이미 등록이라 건너뜀.

**12/11 낮 진행(맥북, 3건 접수, `windows-printer-offline`에서 "할당량 초과"로 중단)**: 접수: `windows-game-launch-error`·`error-code-fconline-error`·`windows-update-errors-guide`(셋 다 미등록). 이미 등록이라 건너뜀: `memtest86-usb-guide`·`error-code-c0000005`·`error-code-c0000142`·`error-code-suddenattack-error`. **다음 첫 번째: `windows-printer-offline`**.

**12/11 새벽(맥북, 12건 접수 후 "할당량 초과")**: 모두 미등록("발견됨" 또는 "알려지지 않은 URL") 오류 코드 — `c0000005`·`0xc000021a`·`0x00000124`·`c0000142`·`0xc000000e`·`0x8007007b`·`0x800704cf`·`app-cant-run-on-pc`·`0x8007274c`·`0xc0000225`·`easyanticheat-error`·`steam-connection-fail`.
**12/11 추가 진행(맥북, 3건 접수) — 대기 없음**: 본문 보강 배포 뒤 `hardware-sound-not-working`(마지막 크롤링 10/19)·`windows-phone-link-not-working`(10/3)·`windows-explorer-freeze`(8/13). 셋 다 접수 전 상태는 크롤링됨-미색인. 보강 효과는 색인 여부로 확인한다.
**12/11 진행(맥북, 8건 접수, 할당량 초과 없음) — 대기 없음**: `memtest86-usb-guide`(신규, 미등록)·`game-diablo4`·`error-code-battlenet-error`(크롤링 11/30)·`hardware-nvidia-app-install-error`(크롤링 12/10, 12/11 보강)·`memory-test-guide`(크롤링 11/13, JEDEC 안내)·`game-maplestory`(12/5)·`game-starcraft2`(11/30)·`game-suddenattack`(12/5)(마지막 셋은 12/11 첫 화면 개편). 건너뜀: `game-overwatch2`(12/7 요청 후 아직 크롤링 전).
**12/10 진행(맥북, 6건 접수, `game-diablo4`에서 "일일 할당량 초과"로 중단)**: 12/9 이후 본문이 바뀐 페이지를 확인해 접수: `game-steam`(크롤링 12/4, e84·e87 재작성)·`game-battlenet`(12/4, 문서 링크 교체)·`windows-disk-usage-100`(10/16, 공식 출처 추가)·`network-specific-website-not-loading`(11/12, 공식 출처 추가)·`game-fconline`(11/23, 카드 7개 넥슨 문서 기준)·`game-poe2`(12/4, 출시 문구). 건너뜀: `hardware-gamepad-controller-not-detected`("발견됨" 미색인 — 내부 링크 효과 비교를 위해 요청 안 함, 출처만 추가한 수정). 당시 대기 3건은 12/11에 처리(아래).
**12/9 진행(맥북, 5건 접수, 할당량 초과 없음) — 대기 없음**: `game-roblox`(크롤링 11/28, 12/7 오류 262)·`windows-update-tracker`(크롤링 12/7, 12/9 KB5135566 카드)·`news`(크롤링 12/7, 같은 변경)·`minidump-analyzer`(크롤링 12/6, 12/9 종합진단 연계 472줄)·`privacy`(크롤링 12/4, 12/9 개선 활용 동의 기본 해제). 크롬 확장 선택: 같은 이름 "MacBook Air"가 두 개일 때 deviceId `abb2…`(서치콘솔 접근 가능한 쪽)를 고른다.
**12/7 진행(맥북)**: 1차 `hardware-pawnio-driver-guide` 접수 후 할당량 초과. 2차(같은 날 다시 시도) `hardware-game-lag-fps-drop`(크롤링 11/16)·`windows-network-drive-error`(크롤링됨-미색인, 크롤링 10/4, 본문 5,745자)·`game-overwatch2`(크롤링 12/5, 12/7 BN-564 추가) 접수, `game-roblox`(크롤링 11/28, 12/7 오류 262 추가)에서 "할당량 초과"로 중단. 함정: 크롬 확장이 "Browser 2"에 붙으면 이 속성에 접근 불가이니 서치콘솔 로그인된 "MacBook Air"를 선택한다.
- 크롤링됨-미색인 16개 점검: 이미 요청한 6개(`windows-11-26h2-update-guide`·`windbg-dump-analysis-guide`·`windows-dxgi-device-removed-error`·`windows-bitlocker-recovery-key`·pawnio·game-lag), 12/5 크롤링 2개(`error-code-0x00000164`·`error-code-device-manager-code-28`, 이후 본문 변경 없음), 영문 3개(재비교 때 판단), 본문이 얇은 3개(`hardware-sound-not-working` 1,683자·`windows-phone-link-not-working` 1,795자·`windows-explorer-freeze` 2,351자 — 요청보다 본문 보강이 먼저), `upgrade-compatibility-test`(파일 없음, 7/23 크롤링 — 삭제된 옛 주소)는 요청하지 않았다.
**▶▶ 11/29 진행 결과(가장 먼저 볼 것) — 10건 접수, 할당량 초과 없음, 목록 완료**: `game-lol`·`game-blackdesert`·`games-diagnostic`·`nas-quickconnect-slow`·`event-dhcp-client-1001`·`guides`, 한국어 `pc-network-check`(마지막 크롤링 11/21 < 수정 11/24), 영문 `en/event-display-4101`(크롤링 11/6)·`en/event-whea-logger-18`(미등록)·`en/`(영문 홈, 미등록 "발견됨 - 현재 색인이 생성되지 않음")까지 접수. 요청 불필요(크롤링이 수정보다 뒤): `community-cases`(11/25), `pc-slow-check`·`pc-boot-check`·`pc-display-check`(11/27), `pc-storage-check`(11/29), `pc-input-check`(11/26), `en/event-whea-logger-19`(11/25). 남은 대기 목록 없음. 주의: URL 검사 직후 DOM에 이전 검사 결과가 남아 있어 헤더 URL과 상태를 함께 확인할 것(`en/event-whea-logger-18` 첫 읽기에서 한국어 페이지 결과가 섞임).

**▶▶ 11/28 진행 결과(가장 먼저 볼 것) — 11건 접수, `game-lol`에서 "할당량 초과"로 중단**: 접수된 것(순서): `windbg-dump-analysis-guide`·`windows-11-26h2-update-guide`(둘 다 미등록 신규), `game-minecraft`, `game-roblox`, `game-steam`, `remote-support`(**미등록**이었음), `game-common`, `minidump-analyzer`, `game-lineageclassic`, `game-battlenet`, `game-valorant`. 크롤링이 수정보다 뒤라 요청 불필요: `game-poe2`·`game-specialforce`(11/24 크롤링). **다음 시도의 순서(먼저 URL 검사로 마지막 크롤링 확인)**: `game-lol`(마지막 크롤링 11/18, 11/26 수정 — 요청 필요, 할당량 초과로 미접수) → `error-code-vanguard-error`(크롤링 11/16, 11/26 수정) → `game-blackdesert`(크롤링 11/24 20:20, 11/26 16:10 수정) → 아직 크롤링 날짜를 보지 않은 11/26~27 수정 페이지 `games-diagnostic`(11/26 16:21)·`nas-quickconnect-slow`(11/27)·`index`(11/26 08:19)·`event-dhcp-client-1001`(11/26 15:05) → `guides`·`community-cases`·한국어 `pc-*-check` 6개 → 3단계 영문 4개. 계정 함정: Chrome 확장이 두 브라우저로 연결되면 세션이 접근 권한 없는 쪽("Browser 2")을 쓸 수 있어 "이 속성에 액세스할 수 없습니다"가 뜬다 — `list_connected_browsers`로 확인해 권한 있는 쪽(Browser 1)을 `select_browser`로 고른다. `minidump-analyzer`는 11/27 수정 후 요청 완료.

**▶ 다음 요청 순서(11/26 정리, 가장 먼저 볼 것)** — 아래 순서대로 URL 검사하고 "할당량 초과"가 뜨면 즉시 멈춘다.
- **1단계(미등록 먼저)**: 11/26 확인 기준 미등록 페이지는 없다. 새로 만든 페이지가 없으므로 시작 전에 사이트맵 신규 URL만 한 번 훑어 본다.
- **2단계(수정 페이지, 마지막 크롤링이 수정일보다 앞설 때만 요청)** — 위에서부터:
  1. `game-minecraft` (11/26 0X803F8001 항목 추가, 이전 요청이 할당량 초과로 미접수였음)
  2. `game-roblox` (11/26 오류 529·773 추가)
  3. `game-steam` (11/26 로그인 e84·e87 추가)
  4. `game-poe2`, `game-lineageclassic`, `game-specialforce`, `game-common`
  5. `guides`, `remote-support`, `community-cases`(Worker 배포 뒤)
  6. 한국어 `pc-*-check` 6개
- **3단계(후순위)**: `en/event-whea-logger-19`, `en/event-whea-logger-18`, `en/event-display-4101`, `en/index`.
- 건너뛴 것(이미 크롤링이 수정 뒤): `game-battlenet`, `game-apex`, `game-aion2`, `hardware-no-power`, `en/pc-software-check`, `tools`(11/26 접수).

**11/26 결과 — 1단계(미등록) 완료, 2단계 첫 요청에서 "일일 할당량 초과"로 중단**: URL 검사로 확인한 결과 영문 자가진단 7개(`en/pc-storage-check`·`en/pc-boot-check`·`en/pc-slow-check`·`en/pc-input-check`·`en/pc-display-check`·`en/pc-network-check`·`en/pc-software-check`)와 한국어 `pc-software-check`가 모두 구글이 사이트맵으로 직접 크롤링해 "등록되어 있음"이 됐다. 따라서 **미등록 페이지는 더 없다(1단계 끝)**. 2단계 `game-battlenet` 요청에서 "일일 할당량을 초과하여 … 내일 다시 제출해 주세요"가 떠 접수된 것은 없다(메시지가 11/24의 "월별"과 달리 "일일"이므로 다음 날 다시 가능). **내일 이어서 할 2단계 순서(수정 페이지)**: `game-battlenet`, `game-apex`, `game-roblox`, `game-minecraft`, `game-aion2`, `game-poe2`, `game-lineageclassic`, `game-specialforce`, `game-steam`, `game-common`, `tools`, `guides`, `remote-support`, `community-cases`(Worker 배포 뒤), 오늘 바뀐 `minidump-analyzer`·`privacy`·`terms`·`index`·`loan-calculator`(구조화 데이터 오류 수정, 서치콘솔 '수정 확인'도 가능), `pc-slow-check`·`pc-input-check`·`pc-display-check`·`pc-network-check`·`pc-boot-check`, `hardware-no-power`, `windows-explorer-freeze`, 후순위 영문. 요청 버튼은 누른 뒤 1~2분 걸리므로 다른 곳을 누르지 않는다.

**11/26 진행 결과 — 11건 접수, `game-minecraft`에서 "할당량 초과"로 중단**: **1단계(미등록)는 모두 끝냈다.** 접수된 것: `en/pc-storage-check`·`en/pc-boot-check`·`en/pc-slow-check`·`en/pc-input-check`·`en/pc-display-check`·`en/pc-network-check`, 한국어 `pc-software-check`, `exchange-rate-calculator`, 그리고 URL 검사로 새로 찾은 미등록 2개 `windows-explorer-freeze`(11/24 수정)·`case-windows-setup-drive-not-found-ahci`(11/23 신규 사례). 2단계(수정 페이지)에서 `tools`(마지막 크롤링 11/22 < 11/26 수정)도 접수. 요청 불필요로 건너뛴 것(이미 등록, 마지막 크롤링이 마지막 내용 수정보다 뒤): `en/pc-software-check`, `game-battlenet`·`game-apex`·`game-roblox`·`game-aion2`(11/24 크롤링, 내용 수정 11/23), `hardware-no-power`(크롤링 11/24 03:17, 수정 00:42). **다음 시도의 첫 항목: `game-minecraft`**(마지막 크롤링 11/3, 내용 수정 11/23 01:30 — 요청 필요, 할당량 초과로 미접수). 그다음 크롤링 날짜를 확인할 2단계 후보: `game-poe2`·`game-lineageclassic`·`game-specialforce`(11/23 01:32), `game-steam`(01:43), `game-common`(01:50), `guides`(11/22), `remote-support`(11/20), `community-cases`(11/18), 한국어 `pc-*-check` 6개(11/21). 3단계(후순위): `en/event-whea-logger-19`·`en/event-whea-logger-18`·`en/event-display-4101`·`en/index`. 팁: 내용 수정일은 `?v=` 토큰만 바꾼 커밋을 빼고 봐야 한다(모든 HTML이 11/26 07:11에 토큰 갱신으로 바뀜). 서치콘솔은 URL 검사 후 "페이지 색인 생성" 행을 눌러 펼치면 "최근 크롤링" 날짜가 나온다.

**11/26 신규 도구 `exchange-rate-calculator`(1단계, 미요청)** — 새 페이지(환율 계산기). 기존 1단계 목록(영문 자가진단 7개 → 한국어 `pc-software-check`)과 함께 URL 검사로 등록 여부를 보고 미등록이면 요청한다. `privacy.html`은 시행일을 바꿨지만 본문 변화가 작아 요청하지 않는다.

**11/24 오후 확인 결과 — `local-ai-pc-spec-guide`·`ollama-model-picker`는 요청 불필요, 영문 자가진단은 "할당량 초과"로 또 중단**: URL 검사 결과 두 새 페이지 모두 "URL이 Google에 등록되어 있음"이고 마지막 크롤링이 11/23 오후 11:37~11:39로 마지막 수정(11/23 02:30)보다 뒤라 요청하지 않는다(사이트맵·크롤러가 스스로 수집). `en/pc-storage-check`는 "등록되어 있지 않음(발견됨 - 현재 색인이 생성되지 않음)"이라 "색인 생성 요청"을 눌렀고 실제 URL 테스트 약 40초 뒤 "일일 할당량을 초과하여 이 요청을 처리할 수 없습니다. 내일 다시 제출해 주세요"가 떠 접수되지 않았다. **다음 시도(내일 이후)의 순서는 그대로**: `en/pc-storage-check` → `en/pc-boot-check` → `en/pc-slow-check` → `en/pc-input-check` → `en/pc-display-check` → `en/pc-network-check` → `en/pc-software-check` → 한국어 `pc-software-check`. 이 목록을 모두 요청한 뒤에 2단계로 넘어간다. 팁: 크롬 확장(Browser 1)에서 주소창 `inspect?inspect_url=` 직접 이동은 개요로 튕기므로 서치콘솔 상단 검색창에 URL을 입력해 검사하고, 요청 뒤 팝업에 "할당량 초과"가 뜨면 닫고 중단한다.

**11/24 1단계(미등록 우선) 확인 결과 — 할당량 초과로 중단**: URL 검사로 확인한 결과, 신규 5개·11/15 계열 7개·`game-emulator` 등은 모두 "URL이 Google에 등록되어 있음"이라 요청이 필요 없었다. **등록되어 있지 않은 것은 영문 자가진단 6개뿐**이고, 사용자 지시로 영문 자가진단부터 요청하기로 했으나 `en/pc-storage-check`에서 "할당량 초과"가 떠 멈췄다(사용자도 중단 지시). 다음 시도의 순서(전부 미등록, 영문 자가진단 먼저): `en/pc-storage-check`, `en/pc-boot-check`, `en/pc-slow-check`, `en/pc-input-check`, `en/pc-display-check`, `en/pc-network-check`, `en/pc-software-check`(11/24 신규). 한국어 신규 `pc-software-check`(11/24)도 미등록일 가능성이 높아 1단계에 함께 넣는다(영문 먼저, 그다음 한국어 신규). 이 6개를 모두 요청한 뒤에야 2단계(수정 페이지: `game-battlenet` 이후 게임 허브, `tools`, `guides`, `pc-*-check` 한국어, `hardware-no-power`, `windows-explorer-freeze` 등)로 넘어간다. 서치콘솔은 새로 연결한 Chrome(Browser 1)에서 열렸고, 요청 버튼은 클릭 뒤 1~2분 실제 URL 테스트를 거치며 그 사이 화면 이동이 생기면 접수가 안 될 수 있으니 다른 곳을 누르지 말고 기다린다. 아직 확인하지 않은 신규 영문 페이지는 `en/pc-boot-check`가 포함돼 있다.

**11/23 밤 진행 결과·새 순서(월 할당량 초과로 중단)**: 신규·남은 항목과 게임 허브를 목록 순서대로 요청해 `game-diablo4`까지 처리(접수 또는 이미 등록)했고 `game-battlenet`에서 "할당량 초과"로 멈췄다. **원칙(사용자 결정): "URL이 Google에 등록되어 있지 않음" 페이지를 먼저 요청하고, 그다음에 수정된 페이지를 요청한다.**
- **1단계 — 미등록 가능성이 있는 페이지(먼저 URL 검사, 미등록이면 요청)**: 11/15에 만들었는데 요청 기록이 없는 7개 `regional-insurance-calculator`·`bluescreen-code-finder`·`printer-troubleshooting-wizard`·`payslip-deductions-guide`·`retirement-health-insurance-guide`·`printer-keeps-offline-fixed-ip-guide`·`bluescreen-find-stop-code-guide`. 앞서 처리한 신규 페이지(`game-emulator`·`ollama-model-picker`·`local-ai-pc-spec-guide`·`hardware-laptop-charge-led-no-boot`·`nas-setup-cost-guide`)도 서치콘솔에서 "등록됨/접수" 상태인지 한 번 더 확인한다.
- **2단계 — 수정된 페이지(등록은 돼 있고 마지막 크롤링이 변경일보다 앞설 때만 요청)**: `game-battlenet`, `game-apex`, `game-roblox`, `game-minecraft`, `game-aion2`, `game-poe2`, `game-lineageclassic`, `game-specialforce`, `game-steam`, `game-common`, `tools`, `guides`, `remote-support`, `community-cases`(Worker 배포 뒤).
- **3단계 — 후순위**: 영문 4개(`en/event-whea-logger-19`·`en/event-whea-logger-18`·`en/event-display-4101`·`en/index`).
- 개별 접수 여부는 서치콘솔 URL 검사에서 확인한다(처리한 항목: 신규 5개, `minidump-analyzer`·`event-display-4101`·`games-diagnostic`·`event-codes-index`, `game-maplestory`~`game-diablo4`).

**11/23 신규 도구 `ollama-model-picker`(1순위, 미요청)** — 새 페이지(Ollama 모델 추천). `local-ai-pc-spec-guide`와 같이 URL 검사 후 요청한다.

**11/23 신규 가이드 `local-ai-pc-spec-guide`(1순위, 미요청)** — 새 페이지(로컬 AI용 PC 사양). 배포 뒤 URL 검사로 확인하고 "등록되어 있지 않음"이면 요청한다. 네이버는 새 순위로 추가한다.

**11/23 게임 허브·오류 페이지 보강 21개(2순위, 미요청)** — 공식 문서 대조로 단계·수치·출처 링크를 바로잡은 페이지. URL 검사 후 마지막 크롤링이 11/23보다 앞서면 요청한다. 월 할당량이 이미 찬 상태일 수 있으니(위 11/22 항목 참고) 초과가 뜨면 즉시 멈추고 남은 순서를 이 항목에 적는다. 순서(조회가 많은 게임 먼저): `game-maplestory`, `error-code-maplestory-error`, `game-starcraft2`, `game-fconline`, `game-suddenattack`, `game-lol`, `game-valorant`, `game-lostark`, `game-blackdesert`, `game-dfo`, `game-battlegrounds`, `game-overwatch2`, `game-diablo4`, `game-battlenet`, `game-apex`, `game-roblox`, `game-minecraft`, `game-aion2`, `game-poe2`, `game-lineageclassic`, `game-specialforce`. 추가(11/23 밤): 신규 `game-emulator`(안드로이드 에뮬레이터 허브)는 신규 페이지라 최우선 요청 후보. 같은 날 `games-diagnostic`에 증상으로 찾기가 추가돼 본문이 크게 바뀌었으므로 함께 요청한다. 추가(11/23 오후): `game-steam`·`game-common`(Steam·Microsoft·Xbox·Discord·EA 문서 대조로 단계 변경). 11/23 저녁에는 `game-dfo`(카드 3개 추가)·`game-suddenattack`(카드 7개 추가)·`game-maplestory`(DirectX 11 카드 정정)·`game-overwatch2`·`game-diablo4`도 내용이 더 바뀌었다. 이미 요청한 허브라도 11/23 오후 추가 보강(`game-dfo`·`game-valorant`·`game-blackdesert`·`game-battlenet`·`game-overwatch2`·`game-diablo4`·`game-maplestory`)이 있어 URL 검사에서 마지막 크롤링이 이 시각보다 앞서면 다시 요청한다.

**11/22 신규 사무실 IT 3페이지(1순위)** — `office-it`(11/22)·`ransomware-first-hour-guide`(11/23) 접수 완료. **다음에 할 것: `nas-setup-cost-guide`**(11/23 요청 시 "월별 할당량 초과"로 미접수, 검사 결과는 "발견됨 - 현재 색인이 생성되지 않음, 참조 사이트맵 있음"). 다음 날 URL 검사 후 요청한다.

**11/22 이어서 할 것(월 할당량 초과로 남음)**: `minidump-analyzer`(마지막 크롤링 11/12, 요청 시 "월별 할당량 초과" 팝업으로 미접수 — 처리 방식 배지·서버 분석 안내·광고 제거분 반영용), `event-codes-index`(ID 칩·원본·의미 4열), `games-diagnostic`(게임 허브). 모두 URL 검사로 마지막 크롤링이 변경일보다 앞서는지 확인한 뒤 요청. 11/22 요청한 것(아래 완료 기록)은 다시 요청하지 않음. 계산기·분석기 도구 페이지는 11/22에 광고 코드를 뺐지만 본문 변화가 없어 별도 요청 안 함(구글이 재크롤링하면 반영). 서치콘솔 접속 주의: 이 세션에는 Chrome이 2개(Browser 2, MacBook Air) 연결돼 있고 **'Browser 2'는 속성 권한 없음**("이 속성에 액세스할 수 없습니다"), **'MacBook Air'가 권한 있음** → `list_connected_browsers` 후 `select_browser`로 MacBook Air 선택.

**11/21 신규 자가진단 6페이지(1순위)** — 완료(아래 완료 기록 11/21 참고). 자가진단 연결 박스가 추가된 증상 가이드 47곳은 본문 변화가 작아 요청하지 않음(구글이 스스로 재크롤링하는지 6~8주 뒤 Search Console 마지막 크롤링 날짜로 확인).

**11/21 근거 없는 메모리 문장 정정 3페이지(2순위)** — 완료(아래 완료 기록 11/21 참고).

**11/21 WHEA·Display 4101 점검 근거 추가(2순위)** — `event-whea-logger-19`·`event-whea-logger-18` 접수 완료. **다음에 할 것: `event-display-4101`**(11/21 할당량 초과로 미접수, 마지막 크롤링 11/5). URL 검사 후 마지막 크롤링이 11/21보다 앞서면 요청한다.
- 후순위(영문판 같은 내용 반영, 영문 75개 유지 기준으로 낮은 우선순위): `en/event-whea-logger-19`, `en/event-whea-logger-18`, `en/event-display-4101`
- 요청하지 않음: 같은 날 자가진단 박스만 덧붙인 오류 코드 페이지(0x1A·0x50·0x12B·0x7F·0x19·0x109·0xC2 등)는 본문 변화가 작아 제외.

**11/21 Windows 업데이트 상태 정정 2페이지(2순위)** — 완료(아래 완료 기록 11/21 참고).

**11/21 신규 가이드 `hardware-laptop-charge-led-no-boot`(1순위)** — 새 페이지. 병합·배포 뒤 URL 검사로 요청한다. 노트북 증상 검색 유입 확인용(수치 근거는 아직 없음).

**11/21 가이드 홈 메뉴 정리·카드 추가(2순위)** — `guides`(가이드 홈: 기본 점검 구역에 `ssd-smart-health-guide`·`parts-support` 카드 2개 추가, 상단 가이드 메뉴를 구분 단계로 축소). 요청 전 URL 검사로 마지막 크롤링이 11/21보다 앞서는지 확인한다. 우선순위는 `tools`보다 낮음. 메뉴만 바뀐 나머지 페이지는 본문 변화가 없어 요청하지 않음.

**11/20 점검으로 추가한 후보(구글 요청 기록에 없는 페이지)** — 모두 URL 검사부터 하고 이미 등록돼 있으면 건너뛴다. 11/14~16 요청 기록은 로컬 메모리에만 있어 이 저장소에서는 확인되지 않는다.
- 11/15에 만들었는데 이 저장소 기록에 요청이 없는 7개: `regional-insurance-calculator`, `bluescreen-code-finder`, `printer-troubleshooting-wizard`, `payslip-deductions-guide`, `retirement-health-insurance-guide`, `printer-keeps-offline-fixed-ip-guide`, `bluescreen-find-stop-code-guide`.
- 본문이 크게 바뀐 허브·도구 페이지(11/18~11/20 리디자인·기능 보강): `tools`(새 첫 화면·문구·카드 3개, 11/21에 증상별 자가진단 구획 추가와 "PC 문제 해결"·"PC 구성·업그레이드" 구획 분리·카드 3개 추가로 본문이 한 번 더 바뀜 — 이 후보 중 우선순위가 높음), `games-diagnostic`(게임 허브: 표시 N개/전체 N개·추가 요청 링크), `guides`(분류별 아코디언), `event-codes-index`(ID 칩·원본·의미 4열), `remote-support`(카카오 버튼 제거·판다), `minidump-analyzer`(처리 방식 배지·서버 분석 안내·실행 전 확인 안내), `community-cases`(리디자인, Worker 새 코드 배포 뒤에 요청하는 편이 낫다).
- 후순위: `en/index.html`(영문 홈 개편, 영문 75개 유지 결정 기준으로 낮은 우선순위).
- 요청하지 않음: 마크업만 바뀐 FAQ 아코디언 19개 페이지, OG 이미지·캐시 토큰만 바뀐 페이지(본문 텍스트 변화 없음).

**다음에 할 것**: 11/15 신규 7개 중 `regional-insurance-calculator`부터(11/21 오전 검사: "Google에는 아직 알려지지 않은 URL", 그때는 "할당량 초과"였고 11/21 오후에는 한도에 걸리지 않았으므로 다음 날 다시 시도), 이어서 `bluescreen-code-finder`, `printer-troubleshooting-wizard`, `payslip-deductions-guide`, `retirement-health-insurance-guide`, `printer-keeps-offline-fixed-ip-guide`, `bluescreen-find-stop-code-guide`, 그 다음 허브 7개. 나머지 대기 목록은 없음. 11/17 오류 코드 보강 페이지 재요청은 11/19에 모두 접수해서 대기 목록이 비었다. 새로 본문을 크게 고친 페이지가 생기면 여기에 적고, 아래 절차로 요청한다.
절차: URL 검사 → 마지막 크롤링이 변경일보다 앞서면 '색인 생성 요청'. '최근 크롤링' 날짜는 접힌 영역에 있어 JS로 `document.body.textContent`에서 '최근 크롤링' 뒤를 읽는다.
주의: 연결된 브라우저 번호는 세션마다 바뀐다. 이 속성 권한이 없는 계정이면 '이 속성에 액세스할 수 없습니다'가 뜨니 `list_connected_browsers`로 권한 있는 쪽을 고른다. 완료 팝업이 뜨기까지 40초쯤 걸리고, '오류 발생: 나중에 다시 시도' 팝업은 할당량 초과가 아니라 일시 오류라서 페이지를 새로 열어 한 번 더 하면 접수된다(0x80070005가 그랬다).

## 완료 기록
- 11/23 접수: `ransomware-first-hour-guide`(요청 전 "발견됨 - 현재 색인이 생성되지 않음", 요청 후 "색인 생성 요청됨" 확인). 이어서 `nas-setup-cost-guide`는 "월별 할당량 초과"로 미접수(첫 클릭은 반응이 없어 재클릭 후 팝업). 하루 1건 접수 패턴이 이어짐.
- 11/22 접수: `office-it`(요청 전 "알려지지 않은 URL", 크롤링 기록 없음, 요청 후 "색인 생성 요청됨" 확인). 이어서 `ransomware-first-hour-guide`는 "월별 할당량 초과"로 미접수. `nas-setup-cost-guide`는 검사하지 않음. 이 세션의 연결 브라우저(Browser 1)는 속성 권한이 있었음.
- 11/21 접수: `event-whea-logger-19`(요청 전 미등록·크롤링 기록 없음), `event-whea-logger-18`(마지막 크롤링 10/25). `event-display-4101`은 요청 시 "할당량 초과"로 미접수. 영문판 3개는 요청하지 않음. 참고: 속성 권한이 있는 브라우저는 새로 연결한 쪽이었고, 검사 URL을 직접 조립하면 404가 나므로 서치콘솔 검색창에 URL을 입력해야 한다.
- 11/17 접수: dm 45·24·43·28, `windows-bitlocker-recovery-key`, `windows-dxgi-device-removed-error`
- 11/18 접수: `windows-bootmgr-missing`, dm-39, `security-access-errors`, `windows-network-drive-error`, `game-lol`, `game-valorant`, `hardware-sound-not-working`, `error-code-lostark-error`, `windows-click-unresponsive`
- 이미 등록돼 요청 생략: dm-1·10·31·34·37·38·41, `device-manager-codes`, `common-error-codes`, `error-code-vanguard-error`, `game-overwatch2`, `event-viewer-guide`, `hardware-screen-flicker`, `network-connection-guide`, `game-poe2`, `windows-11-25h2-upgrade-issues`, `windows-update-tracker`
- 11/19 접수: `hardware-laptop-touchpad-not-working`, `error-code-0x0000007b`(화면에 '색인 생성 요청됨' 표시 확인, 완료 문구는 못 잡음)
- 11/19 사용자가 직접 요청: `news`(요청 시도 전 확인했더니 구글봇이 11/19 12:51에 크롤링한 기록이 있었음, 색인 상태는 아직 '등록되어 있지 않음')
- 11/19 이미 등록돼 생략: `error-codes-index`, `error-code-0x00000116`, `error-code-0x80070005`
- 11/19 재요청 접수: `error-code-0x80070422`, `error-code-0x80070020`(요청 전 미등록이었음). `error-code-0x80070057`은 할당량 초과로 미접수.
- 11/19 재요청 접수(2차): `error-code-0x80070057`, `0x8024402c`, `0x80240fff`, `0x80072efd`, `0x800f081f`, `0x800f0831`, `0x80073712`, `0x800b0101`, `0x80072f8f`, `0x8024a105`, `0x8007000d` 11개. `0x800705b4`에서 할당량 초과. 같은 날 앞서 접수한 `0x80070422`, `0x80070020` 포함하면 보강 오류 코드 13개 재요청 완료.
- 11/19 재요청 접수(3차): `error-code-0x800705b4`, `0x80070005`(첫 시도 일시 오류, 재시도로 접수), `0x80070002`, `0xc1900101`, `0x80070003`, `0x8007000e`, `0x80070070`, `0x80070490`, `0x80073cf9`, `0xc004c003`, `0x803f7001`, `0xc004f050` 12개. 할당량 초과 없음. 11/17 보강 오류 코드 재요청 전부 끝(0x80240034만 구글이 스스로 재크롤링해 생략).
- 11/19 접수: `windows-cpu-usage-100`(요청 전 '등록되어 있지 않음', 크롤링 기록 없음이었음. 11/19 실수 항목 추가 반영분)
- 11/20 접수(문서 대조로 본문을 고친 페이지 21개, 할당량 초과 없음): `error-code-0x0000000a`·`0x0000001e`·`0x0000003b`·`0x00000050`·`0x0000007e`·`0x0000009f`·`0x000000d1`, `0x0000001a`·`0x00000024`·`0x0000007b`·`0x000000ef`·`0x000000f4`·`0x00000116`·`0x00000133`·`0x000000c5`, `0x0000004e`·`0x000000ea`·`0x000000a5`·`0x00000074`·`0x000000ed`, `game-steam`. 마지막 크롤링은 모두 수정 이전(0x7B는 11/19)이었음. 이 세션은 연결 브라우저가 처음엔 권한 없는 쪽이었다가 사용자가 다시 연결한 뒤 권한 있는 쪽으로 바뀜.
- 11/20 접수: `windows-update-tracker`(11/20 00:30에 KB5132057 카드 추가, 요청 전 마지막 크롤링 11/13). 이로써 11/20까지 본문이 바뀐 페이지는 모두 요청 끝. 요청 직후 팝업이 늦게(약 50초) 떠서 클릭 뒤 한 번 더 기다려야 접수를 확인할 수 있었음.
- 11/20 접수: 11/18에 새로 만든 계산기 3개 `social-insurance-calculator`·`hourly-wage-converter`·`pc-power-cost-calculator`(요청 전 모두 '등록되어 있지 않음', 크롤링 기록 없음). 11/18에 만들고도 구글 요청이 빠져 있던 것을 11/20에 발견해 요청.
- 11/20 접수(블루스크린 4차 보강 11개, 할당량 초과 없음): `error-code-0x0000009c`·`error-code-0x00000077`·`error-code-0x0000007a`·`error-code-0x00000101`·`error-code-0x00000117`·`error-code-0x00000109`·`error-code-0x00000154`·`error-code-0x000000f2`·`error-code-0x00000080`·`error-code-0x0000002e`·`error-code-0x0000007f`. `0x80`은 첫 시도에 일시 '오류 발생'이 떠서 새로 열어 재시도로 접수. `0x2E`는 로딩이 늦어 첫 읽기가 빈 값이었음(요청 전에 결과 화면이 뜬 뒤 다시 읽음).
- 11/20 접수(계산기 기능 보강분): `salary-calculator`·`retirement-pay-calculator`(두 페이지 모두 요청 전 "발견됨 - 현재 색인이 생성되지 않음", 크롤링 기록 없음. 11/15에 만들고도 요청이 빠져 있었음). `loan-calculator`는 "할당량 초과"로 미접수, 오늘 요청 누계는 앞선 36개 + 2개에서 멈춤. 11/20에 이미 접수한 `social-insurance-calculator`·`hourly-wage-converter`·`pc-power-cost-calculator`는 그 뒤 본문을 더 고쳤지만 아직 크롤링 전이라 재요청하지 않음(크롤링 후에도 마지막 크롤링이 변경일보다 앞서면 재요청).
- 11/20 재시도 접수: `loan-calculator`(검사 결과가 "알려지지 않은 URL"에서 "발견됨 - 현재 색인이 생성되지 않음, 참조 사이트맵 있음"으로 바뀌어 있었고 요청 접수됨). 이어서 `weekly-holiday-pay-calculator`는 다시 "할당량 초과"(월별·일일 할당량 문구, 오늘 누계 36+3). 오늘은 여기서 중단.
- 11/21 접수: `weekly-holiday-pay-calculator`(요청 전 "알려지지 않은 URL", 크롤링 기록 없음). 이어서 `regional-insurance-calculator`는 "월별 할당량을 초과" 팝업으로 미접수. 11/20(loan 1건)과 11/21(weekly 1건)처럼 할당량이 풀려도 1건만 받고 다시 차는 패턴이라, 하루 여러 건이 아니라 **하루 1건씩** 시도하는 편이 효율적일 수 있음(월 단위 한도 가능성).
- 11/21 접수: `pc-boot-check`, `pc-display-check`(둘 다 요청 전 "URL이 Google에 등록되어 있지 않음", 크롤링 기록·참조 사이트맵 없음이었고, 요청 후 "색인 생성 요청됨 — 우선순위 크롤링 대기열에 추가" 확인). 이어서 `pc-network-check`는 "월 할당량 초과" 팝업으로 미접수(URL 검사는 같은 "알려지지 않은 URL" 상태). 하루에 약 2건 접수 뒤 멈추는 패턴이 이어지는 중.
- 11/21 접수(저녁, 서치콘솔 URL 검사 → 색인 생성 요청, 접수 팝업 확인, 월 할당량 초과 없음): 자가진단 `pc-slow-check`·`pc-storage-check`·`pc-input-check`(요청 전 모두 "URL이 Google에 등록되어 있지 않음", 크롤링 기록 없음). `pc-network-check`는 검사 화면에 이미 "색인 생성 요청됨"이 떠 있어 다시 요청하지 않음(앞서 할당량 초과 메시지가 났던 시도가 실제로는 접수된 것으로 보임). 같은 날 앞서 `pc-boot-check`·`pc-display-check`도 접수돼 자가진단 6페이지 모두 요청 끝.
- 11/21 재요청 접수(본문 정정 후 마지막 크롤링이 정정보다 앞섬): `error-code-0x00000139`(마지막 크롤링 11/03)·`error-code-0x000000be`(11/02)·`windows-update-tracker`(11/20 21:17)·`news`(11/19 00:51). `error-code-0x0000013a`는 요청 전 미등록이었음. 같은 날 접수 누계 8개(pc-slow·storage·input, 0x13a·0x139·0xbe, tracker, news)에서 멈춤(하루 6~9개 기준). `pc-slow-check` 첫 검사에서 "문제 발생 — 몇 시간 후 다시 시도" 일시 오류가 한 번 났고 같은 URL을 다시 검사하자 정상 처리됨.
- 11/22 접수(13개, 서치콘솔 URL 검사 → 색인 생성 요청, 접수 확인): 신규 `hardware-laptop-charge-led-no-boot`(요청 전 '알려지지 않은 URL'), 재요청 `event-display-4101`(마지막 크롤링 11/05)·`tools`(11/14)·`guides`(10/29)·`community-cases`(11/16, 첫 시도 '오류 발생' 일시 오류 후 재시도로 접수; Worker 새 코드 배포 후 반영분), 미등록이던 `remote-support`. 11/15 신규 7개 전부: `regional-insurance-calculator`·`bluescreen-code-finder`·`printer-troubleshooting-wizard`·`payslip-deductions-guide`·`retirement-health-insurance-guide`·`printer-keeps-offline-fixed-ip-guide`·`bluescreen-find-stop-code-guide`(모두 요청 전 '발견됨 - 현재 색인이 생성되지 않음', 크롤링 기록 없음). 14번째 `minidump-analyzer`에서 '월별 할당량 초과'로 중단. 11/20·21에는 하루 1~2건만 받았는데 11/22는 13건이 연속으로 접수돼 월 한도 초기화 직후일 가능성(확정 아님).
