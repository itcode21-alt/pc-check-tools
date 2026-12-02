# 네이버 서치어드바이저 수집 요청 목록 (2026-12-03 갱신)

사용자가 직접 제출합니다(클로드 도구는 searchadvisor.naver.com 접속이 차단됨). 위에서부터 순서대로 제출하고, 안내 메시지(한도 등)가 뜨면 거기서 멈춘 뒤 날짜를 이 파일에 기록합니다. 한 번 요청한 페이지는 내용이 바뀌기 전에는 다시 요청하지 않습니다. 제외: `error-code-80070643`(noindex 리다이렉트), 캐시 토큰만 바뀐 페이지, `en/`, 관리자 페이지.

제출을 마친 1~15순위(목록상 220개 항목)와 지금까지의 요청 기록은 `docs/naver-request-submitted.md`에 있다. 이 파일에는 아직 제출하지 않은 것만 둔다. 제출한 항목은 이 파일에서 지우고 위 파일의 해당 순위 뒤에 날짜와 함께 옮긴다.

## 대기 목록

새로 만들거나 본문을 크게 고친 페이지가 생기면 여기에 순위를 새로 만들어 적는다. 신규 페이지를 먼저, 수정 페이지를 그다음에 둔다.

**목록 작성 규칙(고정, 사용자 지시 11/29)**: 대기 목록은 항상 `https://itsvc.co.kr/...html` 전체 주소로, 한 줄에 하나씩 코드 블록에 적어 복사해 바로 붙여넣을 수 있게 한다. 제출한 항목은 지운다.

### 16순위 (12/3 정리, 신규 1·수정 5, 11/29 15순위 제출 이후 변경분)
신규 1개(첫 줄) + 본문이 크게 바뀐 5개. `error-code-0x00000709`는 네이버 검색 키워드 상위(0x00000709해결방법)라 11/30에 호스트·클라이언트 OS별 단계로 다시 썼다. `game-aion2`·`game-battlenet`은 11/29 12:27 카드 추가, `pricing`·`remote-support`는 11/29 요금·원격 점검 문구 변경.
```
https://itsvc.co.kr/windows-shared-printer-not-working.html
https://itsvc.co.kr/error-code-0x00000709.html
https://itsvc.co.kr/game-aion2.html
https://itsvc.co.kr/game-battlenet.html
https://itsvc.co.kr/pricing.html
https://itsvc.co.kr/remote-support.html
```
후순위(링크 추가·소폭 수정, 위를 마친 뒤): `index`는 증상 칩·원격 문구 수정, 나머지는 새 프린터 가이드 링크 추가, `error-code-0x0000001e`는 FAQ 정합성 수정.
```
https://itsvc.co.kr/windows-printer-offline.html
https://itsvc.co.kr/printer-troubleshooting-wizard.html
https://itsvc.co.kr/guides.html
https://itsvc.co.kr/index.html
https://itsvc.co.kr/error-code-0x0000001e.html
```

## 요청 기록 (최근)
- 2026-11-29: 14순위 4개·15순위 15개를 모두 제출 완료후순위 `error-codes-index`까지 모두 제출(총 220개, 이력은 `docs/naver-request-submitted.md`).
- 2026-11-26: 13순위 30개를 모두 제출 완료(자세한 이력은 `docs/naver-request-submitted.md`).
