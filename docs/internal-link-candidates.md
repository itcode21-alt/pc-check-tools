# 내부 링크 보강 후보 (구글 "발견됨 - 현재 색인이 생성되지 않음" 250개 기준)

작성: 2026-12-06. 서치콘솔 색인 보고서의 "발견됨" 250개 중 한국어 163개를 대상으로, 사이트 안의 다른 페이지에서 오는 링크 수를 셌다. 영문 이벤트 87개는 6~8주 뒤 재비교 때 판단하기로 해서 제외했다.

## 센 방법과 한계
- 각 HTML의 `<main>` 안에 있는 `href`만 센다. 모든 페이지에 같은 헤더·푸터 링크는 신호가 아니라서 뺐다. `sitemap.xml`도 센 것이 아니다.
- **맥락 링크** = 허브(`guides`·`error-codes-index`·`event-codes-index`·`index`·`common-error-codes`·`tools`·`diagnostic`·`community-cases`) 밖의 개별 페이지에서 오는 링크. 허브는 목록이라 연결이 얕다.
- 이 수치는 사이트 내부 링크의 **존재만** 본다. 링크가 늘면 구글이 크롤링 우선순위를 더 줄 수 있다는 것은 일반적으로 알려진 설명이고, 이 사이트에서 효과를 측정한 것은 아니다.
- 아래 "추천 연결 원천"은 주제 일치로 고른 **제안**이다. 적용 전에 원천 페이지 본문에서 자연스럽게 들어갈 자리가 있는지 확인하고, 없으면 억지로 넣지 않는다(저품질 방지 규칙).
- 12/4~12/6에 이미 색인 요청을 한 페이지는 후보에서 뺐다: `about`·`beginner-guide`·`privacy`·`pricing`·`remote-support`·`windows-update-network-broken`.

## 요약
| 분류 | 개수 | 맥락 링크 0~1개 |
|---|---|---|
| 이벤트(`event-*`) | 76 | **36** |
| 오류 코드(`error-code-*`) | 36 | **6** |
| 윈도우 가이드 | 22 | 0 |
| 하드웨어 가이드 | 19 | 0 |
| 기타 | 10 | 1 |

핵심: **이벤트 76개 중 36개는 `event-codes-index` 한 곳에서만 링크가 온다.** 윈도우·하드웨어 가이드는 서로 이미 2~7개씩 연결돼 있어 보강 우선순위가 낮다.

## 1순위: 오류 코드 6개 (맥락 링크 0~1개)
| 대상 | 현재 맥락 링크 | 추천 연결 원천(제안) |
|---|---|---|
| `error-code-fconline-error` | 0 | `game-fconline`, `game-common` |
| `error-code-0x8007274c` | 1 | `network-connection-guide`, `windows-update-network-broken` |
| `error-code-explorer-network-drive-freeze` | 1 | `windows-explorer-freeze`, `nas-drive-sync-fail` |
| `error-code-shell-extension-conflict` | 1 | `windows-explorer-freeze`, `windows-shell-multiple-apps-not-opening`, `windows-copy-paste-not-working` |
| `error-code-steam-connection-fail` | 1 | `game-steam`, `windows-game-connection-error` |
| `error-code-0x000000d8` | 1 | `error-code-0x000000d1`, `bluescreen-find-stop-code-guide` |

이어서 맥락 링크 2개인 `error-code-0x8007232b`·`error-code-0xc0000225`·`error-code-c0000005`·`error-code-install-access-denied`·`error-code-0x000000c2`·`error-code-0x000000fe`·`error-code-0x0000012b`도 후순위로 본다. `error-code-c0000005`는 검색 수요가 큰 코드라 위 6개 다음으로 우선한다.

## 2순위: 이벤트 36개 (허브 링크만 있음, 주제군별)
| 주제군 | 대상 | 추천 연결 원천(제안) |
|---|---|---|
| Kernel-Power·전원 | `event-kernel-power-109`·`-172`·`-577`, `event-kernel-processor-power-55` | `hardware-overheat-shutdown`, `windows-sleep-resume-fail`, `hardware-gaming-reboot`, `hardware-no-power` |
| 디스크·파일 시스템 | `event-disk-15`·`-52`, `event-ntfs-98`·`-137`, `event-stornvme-11`·`-129`, `event-volmgr-161`, `event-vss-8194` | `pc-storage-check`, `windows-startup-slow` |
| 서비스 | `event-service-7022`·`-7024`·`-7026`·`-7032`·`-7040`·`-7045` | `windows-startup-slow`, `windows-app-not-launching` |
| 인증서·보안 채널 | `event-schannel-36874`·`-36888` | `windows-certificate-not-recognized`, `network-specific-website-not-loading` |
| 설치(MSI) | `event-msiinstaller-1033`·`-11708` | `error-code-1603`, `error-code-1719`, `error-code-install-access-denied` |
| 하드웨어 오류 | `event-whea-logger-1` | `error-code-0x00000124`, `memory-test-guide` |
| 업데이트 | `event-windowsupdateclient-31` | `windows-update-errors-guide` |
| 로그인·프로필 | `event-user-profile-service-1530` | `windows-login-screen-freeze`, `windows-ms-account-login-fail` |
| 보안 | `event-defender-5007` | `ransomware-first-hour-guide` |
| 네트워크·장치 | `event-e1rexpress-27`, `event-deviceassociationservice-3502` | `network-connection-guide`, `hardware-wifi-disconnect`, `hardware-usb-not-detected` |
| 성능·기타 | `event-diagnostics-performance-200`, `event-time-service-158`, `event-distributedcom-10005`·`-10029`, `event-kernel-general-1`·`-12`·`-13`, `event-kernel-pnp-411` | 주제가 겹치는 원천을 본문에서 찾아 확인(자동 제안 없음) |

방법 제안: 새 문장을 만들기보다, 원천 페이지에 이미 있는 "함께 확인할 이벤트 ID" 같은 자리에 이벤트 해설 링크를 한 줄로 추가한다. `data.js`가 원본인 페이지는 `data.js`를 고치고 파생 파일을 다시 만든다(CLAUDE.md 4번).

## 3순위: 맥락 링크 2개 이하인 일반 가이드
| 대상 | 현재 맥락 링크 | 추천 연결 원천(제안) |
|---|---|---|
| `windows-10-support-ended-guide` | 2 | `windows-11-26h2-update-guide`, `guides` 소개 |
| `ram-ssd-price-surge-guide` | 2 | `ram-upgrade-checker`, `laptop-upgrade-guide` |
| `hardware-earphone-one-side-no-sound` | 2 | `hardware-sound-not-working` 관련 문단 |
| `hardware-gamepad-controller-not-detected` | 2 | `game-common`, `hardware-usb-not-detected` |
| `laptop-bios-entry-guide` | 2 | `bios-boot-guide` |
| `laptop-external-monitor-flicker` | 2 | `hardware-screen-flicker` |

## 적용 순서 제안
1. 1순위 6개 → 2. 이벤트 중 Kernel-Power·디스크·서비스군(검색 수요가 큰 편) → 3. 나머지 이벤트군 → 4. 3순위 일반 가이드.
2. 변경 후 `check-links`·`check-asset-versions` 등 CLAUDE.md 6번 점검을 통과해야 한다. 원천 페이지의 `dateModified`가 바뀌면 `rss.xml`을 다시 만든다.
3. 적용 1~2주 뒤 서치콘솔 색인 보고서의 "발견됨" 수(250)가 줄었는지 비교한다. 줄지 않으면 링크가 아니라 크롤링 우선순위나 품질 쪽을 의심한다.

## 적용 기록
**12/6 1순위 6개 적용(미커밋 → 커밋 시 갱신)**: 원천 12개 페이지의 사이드바 "관련 오류코드"(또는 "비슷한 오류"·"관련 Windows 문제") 목록에 `<li>` 한 줄씩 추가했다. 본문 문장은 건드리지 않았고 `dateModified`·캐시 토큰도 바꾸지 않았다. 맥락 링크 수(전 → 후):
| 대상 | 전 → 후 | 추가한 원천 |
|---|---|---|
| `error-code-shell-extension-conflict` | 1 → 5 | `windows-explorer-freeze`, `windows-taskbar-freeze`, `windows-shell-multiple-apps-not-opening`, `windows-copy-paste-not-working` |
| `error-code-explorer-network-drive-freeze` | 1 → 4 | `windows-explorer-freeze`, `windows-network-drive-error`, `nas-drive-sync-fail` |
| `error-code-0x8007274c` | 1 → 3 | `network-connection-guide`, `windows-update-network-broken` |
| `error-code-0x000000d8` | 1 → 3 | `error-code-0x000000d1`, `error-code-0x000000c5` |
| `error-code-steam-connection-fail` | 1 → 2 | `windows-game-connection-error` |
| `error-code-fconline-error` | 0 → 1 | `windows-game-launch-error` |

- 후보에 적었던 `game-fconline`·`game-steam`·`game-common`은 게임 허브 페이지라 쓰지 않았다. 허브는 `games-data.js`와 `game-*.html`을 함께 고쳐야 하고 사이드(`game-side`)가 생성된 구조라, 1순위 범위에서는 일반 가이드(`windows-game-launch-error` 등)에서 연결하는 쪽으로 대신했다. 허브에서 오류 코드 페이지로 거는 것은 별도 작업으로 남긴다.
- 후보에 적었던 `bluescreen-find-stop-code-guide`는 사이드바가 한 줄 형식이고 `0xD8`을 넣을 자연스러운 자리가 없어 `error-code-0x000000c5`로 대신했다.
- 점검: `check-links`(깨진 링크 0)·`check-asset-versions`·`check-page-data-sources`·`check-content-quality`·`check-rss-freshness` 통과.
- 효과 확인: 푸시·배포 1~2주 뒤 서치콘솔 색인 보고서에서 "발견됨" 수(12/4 기준 250)와 위 6개의 상태 변화를 비교한다.

**12/6 2순위(이벤트군) 적용(미커밋)**: 원천 22개 페이지 사이드바에 "🧾 관련 이벤트 기록" 블록(진단 도구 앞)을 만들어 주제가 맞는 이벤트 해설 1~3개씩 `<li>`로 연결했다. 본문·`dateModified`·토큰은 그대로. 이벤트 중 맥락 링크 0~1개: 36 → 21.
- 연결: Kernel-Power·프로세서 전원(과열 종료·절전 복귀·게임 재부팅·전원 안 켜짐), 디스크·NVMe(`hardware-nvme-delay`·`ssd-smart-health-guide`·`windows-disk-usage-100`), 서비스(`windows-startup-slow`·`windows-app-not-launching`), Schannel(인증서·특정 사이트), MSI(오류 1603·1719·install-access-denied), WHEA, 업데이트, 프로필, 네트워크·USB.
- 못 한 것: `ransomware-first-hour-guide`(사이드바 형식이 달라 `event-defender-5007` 보류), `pc-storage-check`(사이드바 없음 → `event-ntfs-98/-137`·`event-volmgr-161`·`event-vss-8194` 원천 없음), 시간·일반 커널·성능 이벤트(`event-time-service-158`·`event-kernel-general-*`·`event-diagnostics-performance-200`)는 맞는 원천이 없어 억지로 걸지 않음.
- 점검: `check-links`(0)·`check-asset-versions`·`check-page-data-sources`·`check-content-quality`·`check-rss-freshness` 통과(앞의 Node 오류는 재실행 시 사라짐).


**12/6 2순위 추가분(미커밋)**: `windbg-dump-analysis-guide`·`windows-bsod-critical-process` 사이드바에 `event-volmgr-161`, `ransomware-first-hour-guide`(한 줄 사이드바)에 `event-defender-5007`·`event-service-7045`를 "관련 이벤트 기록"으로 연결했다. 이벤트 중 맥락 링크 0~1개: 21 → 20(세 페이지는 0 → 1이라 아직 1개 상태).
- 나머지 이벤트(`event-ntfs-98`·`-137`, `event-vss-8194`, `event-service-7032`·`-7040`, `event-distributedcom-10029`, `event-diagnostics-performance-200`, `event-time-service-158`, `event-kernel-general-1`·`-12`·`-13` 등)는 사이트에 해당 주제를 다루는 가이드가 없고(전체 검색에서 본문 언급 0건) 억지로 걸면 저품질 위험이 있어 보류했다. 이들은 새 가이드(예: 종료·시간 동기화·볼륨 섀도 복사)를 만들 때 함께 연결한다.
- 점검 5종 통과.

**12/11 마저 보강(사용자 지시)**: 원천 페이지의 "같은 영역 기록" 링크 목록(이벤트 → 이벤트)과 사이드바(가이드·오류 코드 → 대상)에 링크를 추가했다(HTML 62개). 본문 문장·`dateModified`·토큰은 그대로.
- 본문 안 링크 0~1개: 이벤트 29 → 0. 맥락 링크 0개였던 `error-code-0x80073cf9`·`error-code-80070643`·`hardware-pawnio-driver-guide`도 2개. 남은 1개: `error-code-0x8007000e`, `hardware-laptop-charge-led-no-boot`(주제가 맞는 원천이 더 없음).
- `ram-ssd-price-surge-guide`는 원천(`ram-upgrade-checker`)에 사이드바가 없어 건너뜀. 2개인 오류 코드·가이드는 더 늘리지 않았다.
- 이번 집계에는 이벤트 → 이벤트 링크도 포함된다. 게임 허브(`game-*`)는 건드리지 않았다.
- 효과 확인: 12/25 전후 서치콘솔 "발견됨" 수(12/4 기준 239)와 비교.


**12/23 게임 허브 ↔ 상위 가이드·오류 코드 연결(커밋 9edd2eca1)**: 12/6에 '별도 작업'으로 남긴 허브 쪽 연결을 적용했다. 게임 허브(`game-*.html`)는 정적 HTML이 원본이고(`generate-game-pages.mjs`는 실행 금지) 사이드바가 `<aside class="game-side">`라, 기존 '다른 게임 오류' 목록과 같은 `game-side-list` 형식의 '관련 해결 가이드' 목록을 하나 더 넣었다(새 CSS 없음).
- 고른 기준: ① data.js `errorCodes[].gameHubs`가 그 허브를 가리키는 오류 상세(역방향: 스타·배틀넷→`error-code-battlenet-error`, FC→`error-code-fconline-error`, 메이플→`error-code-maplestory-error`, 발로란트·롤→`error-code-vanguard-error`, 롤→`error-code-lol-patch-error`, 에이펙스→`error-code-easyanticheat-error`, 스팀→`error-code-steam-connection-fail`, 서든·스페셜포스→`error-code-msvcp140`) ② 허브 카드 주제에 맞는 상위 가이드(실행 오류·서버 연결 오류·렉·그래픽 드라이버) ③ `game-common`. 본문에서 이미 거는 대상은 뺐다. `game-battlenet`에는 `game-starcraft2`도 넣었다(배틀넷 런처로 실행).
- 반대 방향: `windows-game-launch-error`(공통·메이플·FC·서든·에뮬레이터), `windows-game-connection-error`(공통·스타·로스트아크·오버워치2), `hardware-game-lag-fps-drop`(공통·배틀그라운드·검은사막), `hardware-gaming-reboot`(공통) 사이드바에 '🎮 게임별 오류 모음'. 이 4개 페이지는 이전까지 게임 허브로 가는 정적 링크가 0개였다.
- 남은 것: 맥락 링크 2개인 BSOD 정지 코드(0x0A·0x19·0x2E·0xBE·0xC2·0xC4·0xF7 등, 블루스크린 가이드에서만 링크)와 `game-dfo`·`game-diablo4`·`game-minecraft`·`game-poe2`(다른 게임 허브에서만 링크).
