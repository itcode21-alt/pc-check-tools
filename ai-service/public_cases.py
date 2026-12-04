"""공개된 글에서 원인이 한 가지로 가려진 수리 사례 요약.

수리 기록이 적은 초기에 참고용으로만 보여 준다.
- 한 가지 변경·검사로 원인이 가려졌고 이후 증상이 멈췄다고 글쓴이가 밝힌 글만 넣는다(예외: 0x1A 램 사례는 원인 스틱이 가려진 단계까지만 확인된 글이며 '한계'에 그렇게 적었다). 여러 부품을 한꺼번에 바꾼 글, 해결 안 된 글, 후기 없는 글은 넣지 않는다.
- 글을 복사하지 않고 한국어로 줄여 적었으며 출처 링크를 붙인다. 개인이 올린 글이라 사실 여부와 일반화는 보장되지 않는다.
- 순위·점수·적중률(수리 기록 집계)에는 쓰지 않는다. 우리가 직접 처리한 사례가 아니므로 '수리 기록'과 섞지 않는다.
"""
from typing import Optional

from repair_log_store import PARTS

CHECKED_ON = "2026-12-03"  # 사례에 checked_on이 있으면 그 날짜를 쓴다
MAX_SHOWN = 3

# {"code": "0x124", "part": PARTS 키, "symptom": 한 줄, "did": 한 일, "isolation": 어떻게 원인이 가려졌는지,
#  "limit": 이 글의 한계, "site": 사이트 이름, "url": 글 주소}
PUBLIC_CASES: list = [
    {"code": "0x133", "part": "storage", "symptom": "RAM을 늘린 뒤 30분~수 시간마다 DPC 워치독 블루스크린이 발생하고 화면이 멈춤(노트북)",
     "did": "쓰던 NVMe SSD를 M.2 SATA SSD로 바꾸자 블루스크린이 멈췄다고 함.",
     "isolation": "RAID/RST·AHCI 전환을 먼저 시험했지만 주기만 달라지고 계속됐고, 드라이브만 바꾸자 멈춤.",
     "limit": "SSD 모델 문제인지 보드의 M.2 소켓과의 호환 문제인지는 글쓴이도 확정하지 못했고, 교체 후 경과 기간은 적지 않음.",
     "site": "Dell 커뮤니티", "url": "https://www.dell.com/community/XPS/dpc-watchdog-violation-after-upgrade/m-p/6134728"},
    {"code": "0x116", "part": "cable", "symptom": "RTX 3080 Ti를 꽂으면 부팅 중이나 브라우저 실행 때 임의로 블루스크린. 같은 카드는 다른 PC 두 대에서는 정상",
     "did": "파워 교체, 전원 케이블 분리, BIOS 업데이트, 윈도우 재설치로는 소용없었고, 라이저 케이블을 빼고 보드에 카드를 직접 꽂자 정상 동작했다고 함.",
     "isolation": "같은 카드가 다른 PC에서 정상이었고, 다른 조치는 효과가 없다가 라이저를 뺀 것만 효과가 있었음.",
     "limit": "케이스 밖에서 부품을 다시 꽂으며 시험해 변수가 라이저 하나뿐은 아니고, 장기 안정성은 보고하지 않음.",
     "site": "Tom's Hardware 포럼", "url": "https://forums.tomshardware.com/threads/tdr-failure-with-3080ti.3728033/"},
    {"code": "0x133", "part": "software", "symptom": "RX 9070 XT에서 게임을 30~90분 하면 완전 멈춤과 DPC 워치독 블루스크린(덤프는 amdkmdag.sys 지목)",
     "did": "파워를 바꿔도 그대로였고, 그래픽 드라이버를 최신 버전에서 단계적으로 이전 버전까지 내리자 안정화됐다고 함(2026-05 글).",
     "isolation": "파워 교체는 효과가 없었고 드라이버 버전을 내렸을 때 안정화됨.",
     "limit": "'며칠째 안정'이라는 짧은 확인이고, GPU 전력 제한 변경 등 여러 시도 끝의 결과라 마지막 롤백만이 원인이라는 근거는 약함.",
     "site": "Microsoft Q&A", "url": "https://learn.microsoft.com/en-us/answers/questions/5858963/constant-dpc-watchdog-violation-while-playing-cert"},
    {"code": "0x1A", "part": "ram", "symptom": "램 4개(8GB×4)를 새로 꽂은 뒤 무작위로, 종료 버튼을 누르는 순간에도 MEMORY_MANAGEMENT 블루스크린",
     "did": "램을 한 개씩 따로 memtest86에 돌리자 3개는 통과했고 1개는 시작하자마자 오류 130개가 나와, 그 한 개를 판매처에 문의하겠다고 함.",
     "isolation": "같은 시험을 개별 스틱마다 반복해 한 개만 즉시 오류를 냈음.",
     "limit": "글쓴이가 그 스틱을 빼거나 교체한 뒤 블루스크린이 멈췄는지는 적지 않음(원인 스틱이 가려진 단계까지만 확인). 불량 스틱인지 슬롯 문제인지도 따로 구분하지 않음.",
     "site": "Tom's Hardware 포럼", "url": "https://forums.tomshardware.com/threads/bsod-memory_management.3789786/", "checked_on": "2026-12-04"},
]


def _code_int(code) -> Optional[int]:
    try:
        return int(code, 16) if isinstance(code, str) else int(code)
    except (TypeError, ValueError):
        return None


def public_cases_for(stop_codes: list) -> list:
    """분석된 정지 코드와 같은 코드의 사례를 최대 MAX_SHOWN개 돌려준다(원본 순서)."""
    wanted = {_code_int(c.get("code") if isinstance(c, dict) else c) for c in stop_codes or []}
    wanted.discard(None)
    out = []
    for case in PUBLIC_CASES:
        if _code_int(case["code"]) in wanted:
            out.append(dict(case, partLabel=PARTS[case["part"]], checkedOn=case.get("checked_on", CHECKED_ON)))
        if len(out) >= MAX_SHOWN:
            break
    return out
