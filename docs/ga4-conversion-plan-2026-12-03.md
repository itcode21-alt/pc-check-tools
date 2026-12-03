# GA4 전환 측정 준비 (2026-12-03)

범위: 기존 이벤트 구현 확인 → 퍼널 4단계 설계 → 중복 발생 확인 → 개인정보·로그 원문 전송 검증.
**1~5번 제안 중 1·2·4·5번은 같은 날 적용했습니다(아래 "6. 적용 결과").** 3번(시작 정의)은 코드 없이 이 문서로 정의했고, GA4 관리자 설정은 사용자 작업으로 남아 있습니다.
확인 방법: 소스 전수 검색(HTML 611개·JS) + 로컬 서버(`localhost`)에서 실제 클릭 뒤 `window.dataLayer`에 쌓인 gtag 호출을 읽음. 운영 GA4 화면(보고서·키 이벤트 설정)은 보지 못했습니다.

## 1. 기존 구현 현황

GA4 스니펫은 한 가지 측정 ID로 HTML 611개에 `gtag('config')`가 페이지당 1회 들어 있습니다(중복 config·중복 스크립트 로드 없음).
**GA 스니펫이 없는 색인 페이지 3개**: `error-code-0x0000010e`, `error-code-0x00000122`, `error-code-0x00000135`(원인은 확인하지 못함 — 세 파일 모두 마지막 수정 커밋이 같음). `search-results.html`은 noindex라 빠져 있어도 영향이 작고, 검색어가 URL에 실려 GA로 가지 않는 효과는 있음.

| 이벤트 | 위치 | 보내는 값 | 용도 |
|---|---|---|---|
| `repair_cta` | `repair-cta.js` | `cta_action`(kakao·remote_page·copy·banner·mobilebar_*·as_*) | 수리 문의 버튼 클릭 |
| `outbound_official` · `affiliate_click` | `repair-cta.js` | `link_domain` | 외부 공식 링크·쿠팡 |
| `tool_click` · `next_page_click` · `related_click` | `repair-cta.js` | `target_path`, `target_type`, `position` | 내부 이동 |
| `wizard_start/answer/step_try/step_same/result/solved/contact/contact_click/tool_click/guide_click` | `symptom-wizard.js`(자가진단 14페이지) | `wizard`, `node`, 단계 번호 | 자가진단 퍼널 |
| `analyzer_start/result/ai_click/remote_submit/save/kakao_copy/source_choice/empty_help/stage_add/cta_click/symptoms_only` | `minidump-analyzer.html` | 개수·종류·`top_category`·`confidence`·`contact` | 통합 분석기 퍼널 |
| `game_status_report` | `game-status.js` | `game` | 게임 접속 신고 |
| `res_check_compare` | `display-resolution-check.js` | 0/1 값 3개 | 해상도 점검 |

**측정이 없는 곳**: ① `diagnostic.html`(증상 검색·코드 검색·로그 붙여넣기·AI 질문·미니덤프·타임라인 패널, `app-diagnostic-tool.js`), ② `event-log-analyzer.html`. 메인 진단 도구가 통째로 빠져 있습니다.

## 2. 퍼널 4단계 설계

원칙: **새 이벤트 이름을 최소로** 쓰고, 이미 있는 이벤트를 단계에 대응시킨 뒤 빈 곳만 채웁니다. 같은 클릭에 이벤트 두 개를 보내면 중복이 되므로, 합쳐 보는 일은 코드가 아니라 GA4 "이벤트 만들기"(Admin → Events → Create event)에서 합니다.

| 단계 | 정의 | 기존 이벤트 | 빈 곳(제안) |
|---|---|---|---|
| ① 진단 시작 | 사용자가 **처음 입력·선택**을 한 순간(페이지 도착 아님) | 분석기 `analyzer_start`, 위저드 첫 `wizard_answer` | `wizard_start`는 **페이지 로드 때** 나가 도착 수라서 시작으로 쓰면 부풀려짐 → 첫 답변 이벤트로 대체. `diagnostic.html` 패널별 `diag_start { mode: symptom\|code\|log\|ai\|dump\|timeline }` 신설, `event-log-analyzer` 분석 실행 시 `diag_start { mode: evtx }` |
| ② 진단 완료 | 결과 화면이 **실제로 표시**된 순간 | `analyzer_result`, 위저드 `wizard_result`, `wizard_solved` | 허브 AI 요약 결과 표시 `diag_result { mode, ok: 1\|0 }`(오류도 구분). 분석기 재분석(`refine`·`symptomsOnly`·증거 추가)이 `analyzer_result`를 또 보내므로 `run_kind: first\|refine\|symptoms_only` 파라미터 추가 |
| ③ 원격 점검 클릭 | 원격 점검 안내·신청으로 가는 클릭 | `repair_cta`(`cta_action=remote_page`), `wizard_contact_click`(`action=remote`), `analyzer_cta_click` | 코드 변경 없이 GA4 이벤트 만들기: 조건 `event_name = repair_cta` AND `cta_action = remote_page` → `remote_click`. 위저드·분석기 것도 같은 방식 규칙으로 |
| ④ 신청 완료 | 서버가 접수(201/200 + `ok`)한 순간 | `analyzer_remote_submit`(접수 성공 때만 전송, 멱등 키로 재전송 방지) | 신청서는 분석기에만 있어 **카카오·전화 문의는 사이트 밖에서 끝나 완료를 잴 수 없음**. 대체 지표로 `repair_cta kakao`·`mobilebar_tel` 클릭을 "문의 의도"로 별도 집계 |

GA4 설정(관리자 화면에서 사용자가 직접):
- 키 이벤트 후보: `analyzer_remote_submit`(신청 완료, 가장 중요), `remote_click`(규칙으로 만든 뒤), `analyzer_result`(진단 완료).
- 맞춤 측정기준 등록: `cta_action`, `top_category`, `mode`, `run_kind`, `node`(등록 안 하면 보고서에서 파라미터를 못 봄).
- 퍼널 탐색 보고서: 도착 → `analyzer_start` → `analyzer_result` → `remote_click` → `analyzer_remote_submit`.

## 3. 중복 발생 확인

실제 클릭 시험(로컬 서버, `dataLayer` 기록):

| 시험 | 결과 |
|---|---|
| 위저드 `pc-boot-check`: 시작·답변 3회·결과 | `wizard_start` 1, `wizard_answer` 3, `wizard_result` 1 — 정상 |
| 위저드 결과의 카카오·요금 링크 클릭 | 클릭당 `wizard_contact_click` 1개만 — **중복 없음**(`repair-cta.js`의 링크 클릭 감지가 카카오·요금 링크를 걸러냄) |
| 오류 코드 페이지의 문의·복사·배너·모바일바·공식 링크·진단 도구·증상 링크 | 클릭당 이벤트 1개씩 — 중복 없음 |
| 페이지 로드 | `config` 1회 |

남은 부풀림 요인(코드 읽기로 확인, 실행해 보지는 않음):
1. 분석기 `analyzer_result`는 `analyze()`가 불릴 때마다 전송됨. `refine`(파일 추가)·`symptomsOnly`·evtx 재분석 때도 보내면서 `analyzer_start`는 시작 버튼에서만 보냄 → **결과 수 ≥ 시작 수**가 정상이 아님. `run_kind`로 구분 필요.
2. `wizard_start`는 로드 때 전송 → 도착 수. 시작으로 쓰면 이탈이 과소평가됨.
3. 신청서 중복은 `idempotencyKey`로 서버가 막고, 성공 뒤 버튼이 `disabled`로 남아 이벤트 중복 위험은 낮음.
4. GA4 자동 수집(향상된 측정)이 켜져 있으면 `click`(외부 링크)·`form_start`·`form_submit`이 우리 이벤트와 **별도로** 쌓임. 우리 이벤트와 합산하지 않도록 보고서에서 구분 필요(관리자 화면 확인 필요, 이번에는 못 봄).

## 4. 개인정보·로그 원문 전송 검증

**우리 코드가 보내는 파라미터 전수**를 읽었습니다.
- 이름·전화·이메일·검색어·붙여넣은 로그·파일명·덤프 내용·AI 답변·결과 문장: **전송 항목 없음.**
- 값은 개수, 0/1, 고정 식별자(`node`, `top_category`, `confidence`, `cta_type`), 도메인, 내부 경로, 문의 수단 종류(`contact`)뿐.
- 신청서의 이름·전화·이메일은 GA4 이벤트가 아니라 `ai.itsvc.co.kr/api/remote-inspection-requests`로만 전송(GA 호출 이전·이후 어디에도 들어가지 않음).
- `analyzer_empty_help`의 `step`은 버튼 글자의 앞 2자로, 고정 문구(번호)라 안전.

**주의가 필요한 곳 (코드가 직접 보내진 않지만 GA4가 자동 수집하는 값)**
| 위험 | 내용 | 정도 | 제안 |
|---|---|---|---|
| URL 해시 `#s=…` | `event-log-analyzer`의 공유 링크는 이벤트 원본·ID·횟수를 base64로 URL 해시에 담음(시각·본문은 안 담음). GA4의 `page_location`은 해시를 포함할 수 있어, 공유 링크로 열면 **개인 시스템의 이벤트 구성**이 GA로 갈 수 있음 | 낮음~보통(로그 원문은 아니지만 사용자별 정보) | 이 페이지에서만 `gtag('config', ID, { page_location: origin+pathname+search })`로 해시 제거 |
| URL 해시 `#n=…` | 위저드 진행 상태(노드 ID). 고정 식별자라 개인정보 아님 | 낮음 | 조치 불필요 |
| 향상된 측정의 폼 상호작용 | 신청서에 이름·전화 입력란이 있음. `form_start`·`form_submit`은 필드 값은 보내지 않지만 폼 이름·ID가 실림 | 낮음 | 관리자 화면에서 "폼 상호작용" 끄기 권장(확인 필요) |
| 사이트 검색 | `search-results.html`은 GA 스니펫이 없어 검색어가 URL로 GA에 가지 않음 | 안전 | 여기에 GA를 넣을 때 `q`를 제외하도록 주의 |

## 5. 제안 변경 (아직 적용하지 않음)

| # | 변경 | 규모 | 근거 |
|---|---|---|---|
| 1 | 색인 페이지 3개(`0x10e`·`0x122`·`0x135`)에 GA 스니펫 추가 | 작음 | 방문이 측정에서 빠져 있음 |
| 2 | `analyzer_result`에 `run_kind` 파라미터 추가 | 작음 | 완료 수 부풀림 방지 |
| 3 | `wizard_start`를 도착용으로 두고 퍼널의 시작은 첫 `wizard_answer`로 정의(문서화) | 코드 없음 | 시작 수 과대 |
| 4 | `diagnostic.html` 패널별 `diag_start`·`diag_result`, `event-log-analyzer`에 `diag_start` | 보통 | 메인 도구가 측정 밖 |
| 5 | `event-log-analyzer.html`의 `page_location`에서 `#s=` 제거 | 작음 | 4번 표 첫 줄 |
| 6 | GA4 관리자: `remote_click` 이벤트 만들기, 키 이벤트 지정, 맞춤 측정기준 등록, 폼 상호작용 끄기 | 사용자 작업 | 코드 변경 없이 가능 |

미확인: 운영 GA4 속성의 현재 설정(향상된 측정 항목, 키 이벤트, 이벤트 수), 모바일 실기기에서의 동작, 영문 페이지(`en/`)의 이벤트 중복.

## 6. 적용 결과 (2026-12-03)

| 제안 | 적용 내용 | 확인 |
|---|---|---|
| 1 GA 스니펫 | `error-code-0x0000010e`·`0x00000122`·`0x00000135` 머리말에 다른 페이지와 같은 스니펫 추가 | 로컬에서 `config` 1회·스크립트 1개 |
| 2 `run_kind` | `minidump-analyzer.html`의 `analyzer_result`에 `run_kind: first\|refine\|symptoms_only` 추가. "이벤트 로그만 분석" 버튼은 `analyzer_start`(`evtx_only: 1`)가 없어 시작 수가 비던 곳이라 함께 보냄 | 문법·콘솔 오류 없음(분석 서버가 없는 로컬이라 실제 분석 실행은 못 해 봄) |
| 4 `diag_start`·`diag_result` | `app-diagnostic-tool.js`(허브 8개 패널)와 `event-log-analyzer.js`(`mode: evtx`, `source: paste\|sample`). 허브는 패널별 **페이지당 한 번**: 시작 = 그 패널의 입력·버튼·파일을 처음 조작, 결과 = 조작 뒤 결과 영역에 실제 결과가 표시(진행 중 문구·"AI 분석 누락" 안내는 제외). 허브는 **성공만** 보내며(`ok:1`) 실패는 보내지 않음. 이벤트 로그 분석기는 `ok`가 0/1 | 오류 코드 패널: 시작·결과 각 1회, 같은 패널에서 두 번째 조회해도 추가 전송 없음. 탭 전환·로드 때는 전송 없음 |
| 5 해시 제거 | `event-log-analyzer.html`·`en/event-log-analyzer.html`의 `gtag(config)`에 `page_location`(해시 제외) 지정 | `#s=…`로 연 페이지에서 `config`의 `page_location`에 해시 없음 |

캐시 토큰: `app-diagnostic-tool.js?v=diag-ga-20261203`, `event-log-analyzer.js?v=ela-ga-20261203`. 링크·자산 버전·데이터 소스·콘텐츠 품질 검사 통과.
한계: 허브의 AI·덤프·타임라인·종합 패널은 실제 서버 응답이 필요해 로컬에서 결과 이벤트를 확인하지 못함(조작 감지와 결과 영역 감시는 같은 코드). GA4 관리자 설정(`remote_click` 이벤트 만들기, 키 이벤트, 맞춤 측정기준 `mode`·`run_kind`·`cta_action`·`top_category` 등록, 폼 상호작용 끄기)은 아직 안 함.
