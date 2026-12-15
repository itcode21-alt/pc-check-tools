# 구글 서치 콘솔 색인 요청 목록

마지막 갱신: 2026-12-15 · 대기 17개(1단계 1개, 2단계 16개)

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

### 1단계 · 미등록 페이지 (1개)
12/15에 새로 만든 해결 사례입니다. 12/15 요청은 "할당량 초과"로 실패해 다음 번 첫 번째입니다.

```
https://itsvc.co.kr/case-ram-one-stick-boot-bsod.html
```

### 2단계 · 등록된 뒤 본문이 바뀐 페이지 (16개)
12/15 사례 2차 추가분입니다. 요청 전에 마지막 크롤링이 12/15 04시보다 앞서는지 확인합니다.

```
https://itsvc.co.kr/error-code-0x0000009f.html
https://itsvc.co.kr/error-code-0x000000ef.html
https://itsvc.co.kr/error-code-0x00000154.html
https://itsvc.co.kr/hardware-dual-monitor-dp-not-detected.html
https://itsvc.co.kr/hardware-game-lag-fps-drop.html
https://itsvc.co.kr/hardware-gaming-reboot.html
https://itsvc.co.kr/hardware-gpu-coil-whine.html
https://itsvc.co.kr/hardware-no-display.html
https://itsvc.co.kr/hardware-screen-tearing.html
https://itsvc.co.kr/hardware-usb-not-detected.html
https://itsvc.co.kr/windows-11-upgrade-blocked.html
https://itsvc.co.kr/windows-black-screen-after-login.html
https://itsvc.co.kr/windows-display-driver-crash.html
https://itsvc.co.kr/windows-login-screen-freeze.html
https://itsvc.co.kr/windows-network-drive-error.html
https://itsvc.co.kr/windows-pc-slow.html
```

## 끝난 뒤 기록
1. 접수했거나 건너뛴 주소는 위 목록에서 지우고 "마지막 갱신"의 날짜·개수를 고칩니다.
2. 아래 "최근 접수"에 한 줄(날짜, 장치, 접수한 페이지, 멈춘 지점)을 더합니다. 줄이 많아지면 오래된 것은 기록 파일로 옮깁니다.
3. `docs/WORKLOG.md`에 한 줄을 남기고 커밋·푸시합니다. 푸시하지 않으면 다른 PC에서 보이지 않습니다.
4. 새 페이지를 만들면 1단계에, 본문을 크게 고치면 2단계에 전체 주소를 한 줄씩 적습니다.

## 최근 접수
- 12/15 윈도우 PC: 사용자가 직접 요청했으나 첫 주소(`case-ram-one-stick-boot-bsod`)에서 "할당량 초과"로 실패, 0건 접수. 같은 날 맥북에서 20건을 이미 접수한 뒤였음.
- 12/15 맥북: 대기 20개 전부 접수(미등록 8 + 수정 12), "할당량 초과" 없었음. FC 온라인 검사에서 "파싱할 수 없는 구조화된 데이터" 표시 확인.
- 12/14 밤 맥북: 2건 접수(`hardware-webcam-not-detected`·`windows-printer-add-freeze`), `windows-remote-desktop-not-connecting`에서 "할당량 초과".
- 12/14 맥북: 11건 접수(`cpu-temperature-limits`·`graphics-driver-guide` 등), `hardware-webcam-not-detected`에서 "할당량 초과".
- 12/13 맥북: 1건 접수(`graphics-errors-guide`), `graphics-driver-guide`에서 "할당량 초과".
