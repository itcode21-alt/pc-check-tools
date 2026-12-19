# 구글 서치 콘솔 색인 요청 목록

마지막 갱신: 2026-12-20 · 1단계 3개, 2단계 7개 대기. 그다음 3단계(이벤트 해설) 2일차(8개)부터 이어서 진행(총 67개, 9일차까지)

이 파일 하나로 어느 PC에서든 이어서 할 수 있게 정리했습니다. 지난 기록은 [google-index-request-history.md](google-index-request-history.md)에 있습니다.

## 시작하기

**준비**: 맥북은 Claude 확장이 연결된 Chrome 프로필이 여러 개일 수 있습니다. "액세스할 수 없습니다"가 나오면 `list_connected_browsers`로 다른 프로필을 고릅니다. 서치 콘솔 속성 `sc-domain:itsvc.co.kr`에 권한이 있는 구글 계정으로 로그인한 브라우저. "이 속성에 액세스할 수 없습니다"가 나오면 계정이 다른 것입니다.

**직접 할 때**: GitHub에서 이 파일을 열고(휴대폰도 가능) 아래 코드 블록의 주소를 위에서부터 하나씩 복사해 씁니다.
https://github.com/itcode21-alt/pc-check-tools/blob/main/docs/google-index-request-list.md

**다른 PC의 클로드에게 맡길 때**: 그 PC에서 저장소를 열고 아래를 붙여 넣습니다. 서치 콘솔을 직접 누르려면 그 PC의 Chrome에 Claude 확장이 연결돼 있어야 합니다.

```
git pull 한 뒤 docs/google-index-request-list.md 를 읽고, 대기 목록을 1단계부터 순서대로 서치 콘솔에서 색인 요청해 줘. "할당량 초과"가 나오면 멈추고, 결과를 이 파일과 docs/WORKLOG.md 에 적은 뒤 커밋·푸시해 줘.
```

## 요청 방법
1. 서치 콘솔 상단 검색창에 주소를 넣고 Enter(URL 검사). 주소를 직접 조립한 검사 링크는 쓰지 않습니다.
2. 화면에 표시된 주소가 방금 넣은 주소인지 확인합니다.
3. 단계별 판단:
   - **1단계**: "URL이 Google에 등록되어 있음"이면 건너뜁니다. 아니면 "색인 생성 요청".
   - **2단계**: "페이지 색인 생성" 행을 펼쳐 **마지막 크롤링**이 아래 표의 수정 시각보다 앞설 때만 요청합니다.
4. 약 1~2분 기다려 "우선순위 크롤링 대기열에 추가" 안내가 나오면 접수입니다. 그동안 다른 곳을 누르지 않습니다.
5. 팝업을 닫고 3초쯤 뒤에 다음 주소를 넣습니다(바로 넣으면 이전 주소가 남습니다).
6. **"할당량 초과"가 나오면 그날은 멈춥니다.** 그 주소가 다음 번의 첫 번째입니다. 하루에 접수되는 수는 일정하지 않았습니다(12/12~14에 1~11건).
7. 순서는 바꾸지 않습니다. 1단계(미등록)를 모두 끝낸 뒤 2단계(수정 페이지)로 갑니다.

## 대기 목록

### 1단계 · 미등록 새 페이지
12/20 신규 3개입니다. 새 페이지를 만들면 여기에 전체 주소를 적습니다.

```
https://itsvc.co.kr/nvidia-driver-ssd-write-guide.html
https://itsvc.co.kr/used-pc-parts-check-guide.html
https://itsvc.co.kr/windows-11-without-tpm-problems.html
```

### 2단계 · 등록된 뒤 본문이 바뀐 페이지
12/20 수정 7개입니다(마지막 크롤링이 12/20보다 앞설 때만 요청). 본문을 크게 고치면 여기에 전체 주소를 적습니다.

```
https://itsvc.co.kr/event-tpm-wmi-1801.html
https://itsvc.co.kr/hardware-ddr5-dual-channel-xmp-issue.html
https://itsvc.co.kr/game-battlenet.html
https://itsvc.co.kr/game-valorant.html
https://itsvc.co.kr/windows-display-driver-crash.html
https://itsvc.co.kr/windows-11-upgrade-blocked.html
https://itsvc.co.kr/error-code-vanguard-error.html
```

### 3단계 · 한국어 이벤트 해설 (발견됨, 급하지 않음) — 하루 8개씩
12/16 서치콘솔 "발견됨" 보고서에서 한국어 이벤트 해설만 뽑아 검색 수요가 큰 순서로 나눴습니다. 영문 `en/` 86개는 요청하지 않습니다. 이미 등록돼 있으면 건너뛰고, "할당량 초과"가 뜨면 그날은 멈춥니다. 이 단계는 1·2단계를 모두 끝낸 뒤에 합니다.

**2일차 (8개)**

```
https://itsvc.co.kr/event-disk-52.html
https://itsvc.co.kr/event-ntfs-55.html
https://itsvc.co.kr/event-ntfs-137.html
https://itsvc.co.kr/event-ntfs-98.html
https://itsvc.co.kr/event-volmgr-161.html
https://itsvc.co.kr/event-volmgr-162.html
https://itsvc.co.kr/event-whea-logger-47.html
https://itsvc.co.kr/event-stornvme-11.html
```

**3일차 (8개)**

```
https://itsvc.co.kr/event-stornvme-129.html
https://itsvc.co.kr/event-nvlddmkm-153.html
https://itsvc.co.kr/event-bugcheck-1001.html
https://itsvc.co.kr/event-eventlog-6008.html
https://itsvc.co.kr/event-eventlog-6005.html
https://itsvc.co.kr/event-eventlog-6013.html
https://itsvc.co.kr/event-security-4625.html
https://itsvc.co.kr/event-security-4740.html
```

**4일차 (8개)**

```
https://itsvc.co.kr/event-defender-1116.html
https://itsvc.co.kr/event-defender-5007.html
https://itsvc.co.kr/event-kernel-power-109.html
https://itsvc.co.kr/event-kernel-power-172.html
https://itsvc.co.kr/event-kernel-power-577.html
https://itsvc.co.kr/event-tcpip-4199.html
https://itsvc.co.kr/event-dns-1014.html
https://itsvc.co.kr/event-schannel-36887.html
```

**5일차 (8개)**

```
https://itsvc.co.kr/event-schannel-36888.html
https://itsvc.co.kr/event-schannel-36874.html
https://itsvc.co.kr/event-wlan-autoconfig-10002.html
https://itsvc.co.kr/event-msiinstaller-1033.html
https://itsvc.co.kr/event-msiinstaller-11708.html
https://itsvc.co.kr/event-dotnet-runtime-1026.html
https://itsvc.co.kr/event-time-service-134.html
https://itsvc.co.kr/event-time-service-158.html
```

**6일차 (8개)**

```
https://itsvc.co.kr/event-tpm-wmi-1040.html
https://itsvc.co.kr/event-tpm-30.html
https://itsvc.co.kr/event-user-profile-service-1530.html
https://itsvc.co.kr/event-winmgmt-10.html
https://itsvc.co.kr/event-powershell-4104.html
https://itsvc.co.kr/event-security-1102.html
https://itsvc.co.kr/event-vss-8194.html
```

**7일차 (8개)**

```
https://itsvc.co.kr/event-volsnap-36.html
https://itsvc.co.kr/event-windowsupdateclient-31.html
https://itsvc.co.kr/event-service-7045.html
https://itsvc.co.kr/event-deviceassociationservice-3502.html
https://itsvc.co.kr/event-diagnostics-performance-200.html
https://itsvc.co.kr/event-distributedcom-10005.html
https://itsvc.co.kr/event-distributedcom-10029.html
https://itsvc.co.kr/event-driverframeworks-10110.html
```

**8일차 (8개)**

```
https://itsvc.co.kr/event-e1rexpress-27.html
https://itsvc.co.kr/event-e2fexpress-32.html
https://itsvc.co.kr/event-kernel-general-1.html
https://itsvc.co.kr/event-kernel-general-12.html
https://itsvc.co.kr/event-kernel-general-13.html
https://itsvc.co.kr/event-kernel-pnp-219.html
https://itsvc.co.kr/event-kernel-pnp-411.html
https://itsvc.co.kr/event-kernel-processor-power-55.html
```

**9일차 (8개)**

```
https://itsvc.co.kr/event-service-7011.html
https://itsvc.co.kr/event-service-7022.html
https://itsvc.co.kr/event-service-7024.html
https://itsvc.co.kr/event-service-7032.html
https://itsvc.co.kr/event-service-7040.html
https://itsvc.co.kr/event-winsrvext-100.html
https://itsvc.co.kr/event-info-boot.html
https://itsvc.co.kr/event-info-devices.html
```

**10일차 (3개)**

```
https://itsvc.co.kr/event-info-network.html
https://itsvc.co.kr/event-info-power-time-update.html
https://itsvc.co.kr/event-info-security-vbs.html
```

## 끝난 뒤 기록
1. 접수했거나 건너뛴 주소는 위 목록에서 지우고 "마지막 갱신"의 날짜·개수를 고칩니다.
2. 아래 "최근 접수"에 한 줄(날짜, 장치, 접수한 페이지, 멈춘 지점)을 더합니다. 줄이 많아지면 오래된 것은 기록 파일로 옮깁니다.
3. `docs/WORKLOG.md`에 한 줄을 남기고 커밋·푸시합니다. 푸시하지 않으면 다른 PC에서 보이지 않습니다.
4. 새 페이지를 만들면 1단계에, 본문을 크게 고치면 2단계에 전체 주소를 한 줄씩 적습니다.

## 최근 접수
- 12/19 맥북: 1단계 `case-5600x-no-power-motherboard`, 2단계 `windows-update-tracker`(마지막 크롤링 12/15 < 수정 12/19), 3단계 1일차 중 `event-service-7000`·`7009`·`7031`·`7023`·`7026`·`event-disk-9`·`event-disk-15` 7건 — 총 9건 접수. `event-distributedcom-10016`은 이미 등록돼 건너뜀. 할당량 초과 없음. 서치 콘솔은 두 번째 MacBook Air Chrome 프로필(`select_browser`)에서만 속성 권한이 있었음.
- 12/16 맥북(이어서): 3단계 1일차를 시도했으나 `event-distributedcom-10016`·`event-service-7000` 모두 "할당량 초과"로 0건 접수. 같은 날 앞서 3건(`game-valorant`·`game-lol`·`game-common`)과 12/16 새벽 2건을 접수한 뒤라 한도에 닿은 것으로 보임. 다음 첫 번째는 `event-distributedcom-10016`.
- 12/16 맥북: 2건 접수(`windows-login-screen-freeze`·`windows-network-drive-error`), 대기 목록 완료, "할당량 초과" 없음. `windows-pc-slow`는 마지막 크롤링(12/15 03:36)이 수정(12/15 03:01) 뒤라 건너뜀. `windows-remote-desktop-not-connecting`·`windows-sleep-resume-fail`·`hardware-keyboard-specific-keys-not-working`은 이미 등록되어 있음.
- 12/15 맥북(이어서): 디스플레이 드라이버 1건 접수, `windows-login-screen-freeze`에서 "할당량 초과"로 멈춤. 같은 날 접수한 14건이 일일 한도에 닿은 것으로 보임.
- 12/15 2차 사례분 13개 접수(램 사례·0x9F·0xEF·0x154·듀얼 모니터·프레임 드랍·게임 재부팅·그래픽 고주파·화면 안 나옴·화면 찢어짐·USB·Windows 11 업그레이드·로그인 후 검은 화면). 그래픽 고주파 페이지는 구글에 등록되지 않은 상태였음.
- 연결이 끊긴 뒤 맥북 Chrome의 다른 프로필로 잡혀 서치 콘솔 접근 불가. 남은 4개는 권한 있는 프로필에서 요청.
- 12/15 윈도우 PC: 사용자가 직접 요청했으나 첫 주소(`case-ram-one-stick-boot-bsod`)에서 "할당량 초과"로 실패, 0건 접수. 같은 날 맥북에서 20건을 이미 접수한 뒤였음.
- 12/15 맥북: 대기 20개 전부 접수(미등록 8 + 수정 12), "할당량 초과" 없었음. FC 온라인 검사에서 "파싱할 수 없는 구조화된 데이터" 표시 확인.
- 12/14 밤 맥북: 2건 접수(`hardware-webcam-not-detected`·`windows-printer-add-freeze`), `windows-remote-desktop-not-connecting`에서 "할당량 초과".
- 12/14 맥북: 11건 접수(`cpu-temperature-limits`·`graphics-driver-guide` 등), `hardware-webcam-not-detected`에서 "할당량 초과".
- 12/13 맥북: 1건 접수(`graphics-errors-guide`), `graphics-driver-guide`에서 "할당량 초과".
