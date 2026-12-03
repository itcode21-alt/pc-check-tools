# 익명화 진단 픽스처

원본 `.dmp`, `.evtx`, `hardware.json` 파일을 저장하지 않고, 개인정보와 장치 식별자를 제거한 정규화 JSON만 둡니다.

필수 필드:

- `id`: 케이스 식별자
- `dumps`: 미니덤프 분석 결과 배열
- `evtx`: 이벤트 로그 분석 결과 또는 `null`
- `expected`: 기대하는 `componentRisk.key` 집합
- `expectedHold`: 근거 부족으로 판정을 보류해야 하는지

추가할 때는 원본 파일 경로, 컴퓨터 이름, 사용자 이름, 시리얼, 파일 경로, IP, MAC 주소를 포함하지 않습니다.
