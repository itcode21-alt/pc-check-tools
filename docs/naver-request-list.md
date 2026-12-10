# 네이버 서치어드바이저 수집 요청 목록 (2026-12-11 갱신)

사용자가 직접 제출합니다(클로드 도구는 searchadvisor.naver.com 접속이 차단됨). 위에서부터 순서대로 제출하고, 안내 메시지(한도 등)가 뜨면 거기서 멈춘 뒤 날짜를 이 파일에 기록합니다. 한 번 요청한 페이지는 내용이 바뀌기 전에는 다시 요청하지 않습니다. 제외: `error-code-80070643`(noindex 리다이렉트), 캐시 토큰만 바뀐 페이지, `en/`, 관리자 페이지.

제출을 마친 1~15순위(목록상 220개 항목)와 지금까지의 요청 기록은 `docs/naver-request-submitted.md`에 있다. 이 파일에는 아직 제출하지 않은 것만 둔다. 제출한 항목은 이 파일에서 지우고 위 파일의 해당 순위 뒤에 날짜와 함께 옮긴다.

## 대기 목록

새로 만들거나 본문을 크게 고친 페이지가 생기면 여기에 순위를 새로 만들어 적는다. 신규 페이지를 먼저, 수정 페이지를 그다음에 둔다.

**목록 작성 규칙(고정, 사용자 지시 11/29)**: 대기 목록은 항상 `https://itsvc.co.kr/...html` 전체 주소로, 한 줄에 하나씩 코드 블록에 적어 복사해 바로 붙여넣을 수 있게 한다. 제출한 항목은 지운다.

**21순위 (12/10~12/11 변경, 신규 1개 + 수정 7개)**

```
https://itsvc.co.kr/memtest86-usb-guide.html
https://itsvc.co.kr/game-steam.html
https://itsvc.co.kr/game-battlenet.html
https://itsvc.co.kr/windows-disk-usage-100.html
https://itsvc.co.kr/hardware-gamepad-controller-not-detected.html
https://itsvc.co.kr/network-specific-website-not-loading.html
https://itsvc.co.kr/hardware-nvidia-app-install-error.html
https://itsvc.co.kr/memory-test-guide.html
```

## 요청 기록 (최근)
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
