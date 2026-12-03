"""정지 코드별 Microsoft Learn 공식 문서 요약.

수리 기록이 적은 초기에도 근거 있는 참고 정보를 보여 주기 위한 층이다.
- 문서 내용을 한국어로 줄여 옮긴 것이며 문서에 없는 말은 넣지 않았다(2026-12-03 문서를 직접 읽고 작성).
- 순위·점수·적중률에는 쓰지 않는다. 화면에서 "공식 문서 요약"으로 따로 보여 준다.
- 커뮤니티 글은 여러 부품을 한꺼번에 바꾼 경우가 많아 해결 원인을 가릴 수 없어 넣지 않았다.
"""
from typing import Optional

BASE = "https://learn.microsoft.com/en-us/windows-hardware/drivers/debugger/"

OFFICIAL_REFS = {
    0x124: {
        "name": "WHEA_UNCORRECTABLE_ERROR", "url": BASE + "bug-check-0x124---whea-uncorrectable-error",
        "summary": "치명적인 하드웨어 오류가 발생했음을 뜻합니다.",
        "causes": ["보통 물리적인 하드웨어 문제입니다. 문서가 드는 원인은 열, 불량 하드웨어, 메모리, 고장 났거나 고장 나는 중인 프로세서입니다.",
                   "하드웨어 문제를 드라이버가 일으키는 경우도 있지만 가능성은 낮다고 합니다.",
                   "매개변수 1은 오류 원천 종류, 매개변수 2는 WHEA_ERROR_RECORD 구조체 주소이며 이 기록은 시스템 이벤트 로그에 들어 있습니다."],
        "steps": ["오버클럭을 켰다면 끄세요.", "팬 같은 냉각이 정상인지 확인하세요.", "시스템 진단으로 메모리에 불량이 없는지 확인하세요."],
    },
    0x116: {
        "name": "VIDEO_TDR_FAILURE", "url": BASE + "bug-check-0x116---video-tdr-failure",
        "summary": "디스플레이 드라이버를 초기화해 시간 초과에서 복구하려던 시도가 실패했음을 뜻합니다.",
        "causes": ["GPU의 TDR(시간 초과 감지·복구)이 드라이버를 초기화하려 하는데, 드라이버 스레드가 짧은 제한 시간(기본 2초) 안에 끝나지 않으면 발생합니다.",
                   "1분 안에 TDR이 5번을 넘어도 발생할 수 있습니다.",
                   "하드웨어 원인으로는 오버클럭, 냉각, 전원, 불량 부품이 문서에 나옵니다."],
        "steps": ["이벤트 뷰어 시스템 로그에서 장치나 드라이버를 가리키는 다른 오류를 확인하세요.", "블루스크린에 드라이버 이름이 나오면 끄거나 제조사 업데이트를 확인하세요.",
                  "디스플레이 드라이버와 DirectX·OpenGL 같은 그래픽 소프트웨어를 업데이트하세요.", "새로 단 하드웨어가 설치된 Windows와 호환되는지 확인하세요.",
                  "Windows 메모리 진단을 돌리고 시스템 로그의 MemoryDiagnostics-Results를 확인하세요.", "시스템 제조사가 제공하는 하드웨어 진단을 실행하세요.", "안전 모드로 문제를 가려 볼 수 있습니다."],
    },
    0x133: {
        "name": "DPC_WATCHDOG_VIOLATION", "url": BASE + "bug-check-0x133-dpc-watchdog-violation",
        "summary": "오래 걸리는 단일 DPC가 있거나 시스템이 DISPATCH_LEVEL 이상 IRQL에 오래 머물러 감시 장치가 작동했음을 뜻합니다.",
        "causes": ["일반적으로 특정 조건에서 제한 시간 안에 작업을 끝내지 못하는 드라이버 코드 때문입니다.",
                   "매개변수 1이 0이면 단일 DPC·ISR이 허용 시간을 넘긴 것이고, 1이면 DISPATCH_LEVEL 이상에서 누적으로 오래 머문 것입니다.",
                   "정확한 원인을 찾으려면 Windows 디버거, 프로그래밍 경험, 해당 모듈의 소스 코드가 필요합니다."],
        "steps": ["블루스크린에 드라이버 이름이 나오면 끄거나 제조사 업데이트를 확인하세요.", "이벤트 뷰어 시스템 로그에서 장치나 드라이버를 가리키는 다른 오류를 확인하세요.", "새로 단 하드웨어가 설치된 Windows와 호환되는지 확인하세요."],
    },
    0x50: {
        "name": "PAGE_FAULT_IN_NONPAGED_AREA", "url": BASE + "bug-check-0x50--page-fault-in-nonpaged-area",
        "summary": "유효하지 않은 시스템 메모리를 참조했음을 뜻합니다. 보통 주소가 잘못됐거나 이미 해제된 메모리를 가리킵니다.",
        "causes": ["불량 시스템 서비스나 드라이버가 원인일 수 있고, 백신 소프트웨어나 손상된 NTFS 볼륨도 원인이 될 수 있습니다.",
                   "불량 하드웨어를 새로 설치했거나 설치된 하드웨어가 고장 난 경우도 있으며, 보통 불량 RAM(주 메모리·L2 캐시·비디오 RAM)입니다."],
        "steps": ["블루스크린과 같은 시각의 시스템 로그 오류를 확인하세요.", "드라이버 이름이 보이면 제조사 업데이트를 확인하세요.", "시스템 서비스나 백신을 끄고 오류가 멈추는지 확인한 뒤, 멈추면 제조사에 업데이트를 문의하세요.",
                  "NTFS 손상이 의심되면 chkdsk /f /r을 실행하세요(시스템 파티션은 재시작 후 검사가 시작됩니다).", "Windows 메모리 진단을 돌리고 MemoryDiagnostics-Results를 확인하세요.",
                  "하드웨어를 새로 달았다면 빼 보고, 기존 하드웨어가 고장 났다면 제조사 진단을 돌리세요."],
    },
    0x1A: {
        "name": "MEMORY_MANAGEMENT", "url": BASE + "bug-check-0x1a--memory-management",
        "summary": "심각한 메모리 관리 오류가 발생했음을 뜻합니다.",
        "causes": ["매개변수 1이 정확한 위반 종류를 알려 줍니다. 예를 들어 0x403은 페이지 테이블과 PFN이 어긋난 경우로 하드웨어 문제일 가능성이 있다고 표에 적혀 있습니다."],
        "steps": ["!analyze 디버거 확장으로 원인 단서를 찾을 수 있습니다.", "Windows 메모리 진단 도구로 실제 메모리 모듈을 검사하세요."],
    },
    0xA: {
        "name": "IRQL_NOT_LESS_OR_EQUAL", "url": BASE + "bug-check-0xa--irql-not-less-or-equal",
        "summary": "Windows나 커널 모드 드라이버가 높아진 IRQL에서 잘못된 주소의 페이지 가능 메모리에 접근했음을 뜻합니다.",
        "causes": ["보통 부적절한 주소를 쓰는 커널 모드 드라이버 때문이며 잘못된 포인터나 페이지 가능 여부 문제입니다.",
                   "결함 있는 드라이버·시스템 서비스·BIOS를 설치한 뒤에 흔히 나타나고, Windows 업그레이드 때는 호환되지 않는 드라이버·서비스·백신·백업 도구가 원인일 수 있습니다.",
                   "이미 해제된 메모리를 쓰거나 비트가 뒤집힌 경우의 잘못된 포인터일 수도 있습니다."],
        "steps": ["새로 단 하드웨어가 있으면 빼서 재발하는지 보고, 기존 하드웨어가 고장 났다면 제거·교체 후 제조사 진단을 돌리세요.",
                  "시스템 서비스를 끄고 사라지는지 확인한 뒤 제조사에 업데이트를 문의하세요.", "백신을 끄고 확인한 뒤 해결되면 제조사 업데이트를 확인하세요.",
                  "이벤트 뷰어 시스템 로그에서 같은 시각의 오류를 확인하세요."],
    },
    0xD1: {
        "name": "DRIVER_IRQL_NOT_LESS_OR_EQUAL", "url": BASE + "bug-check-0xd1--driver-irql-not-less-or-equal",
        "summary": "커널 모드 드라이버가 IRQL이 너무 높은 상태에서 페이지 가능 메모리에 접근하려 했음을 뜻합니다.",
        "causes": ["정확한 원인을 찾으려면 Windows 디버거, 프로그래밍 경험, 해당 모듈의 소스 코드가 필요합니다.",
                   "책임 드라이버를 알 수 있으면 이름이 블루스크린에 표시되고 KiBugCheckDriver에 저장됩니다."],
        "steps": ["이벤트 뷰어 시스템 로그에서 장치나 드라이버를 가리키는 다른 오류를 확인하세요.", "드라이버 이름이 나오면 끄거나 제조사 업데이트를 확인하세요.", "새로 단 하드웨어가 설치된 Windows와 호환되는지 확인하세요."],
    },
    0x3B: {
        "name": "SYSTEM_SERVICE_EXCEPTION", "url": BASE + "bug-check-0x3b--system-service-exception",
        "summary": "권한 없는 코드에서 권한 있는 코드로 넘어가는 루틴을 실행하는 중 예외가 발생했음을 뜻합니다.",
        "causes": ["널 포인터 참조나 임의의 잘못된 주소 접근에서 발생할 수 있고, 너무 일찍 해제된 메모리나 손상된 데이터 구조가 원인일 수 있습니다.",
                   "매개변수 1이 예외 코드이며, 흔한 값은 0x80000003(중단점)과 0xC0000005(메모리 접근 위반)입니다."],
        "steps": ["최근 추가한 장치 드라이버나 시스템 서비스를 제거하거나 업데이트하세요.", "장치 관리자에서 느낌표가 붙은 장치와 해당 드라이버의 이벤트를 확인하세요.",
                  "이벤트 뷰어 시스템 로그에서 같은 시각의 오류를 확인하세요.", "하드웨어를 새로 달았다면 빼거나 교체하고 제조사 패치를 확인하세요."],
    },
}


def official_ref(code) -> Optional[dict]:
    """'0x124'·'0X00000124' 같은 문자열이나 정수로 찾는다. 없으면 None."""
    try:
        value = int(code, 16) if isinstance(code, str) else int(code)
    except (TypeError, ValueError):
        return None
    ref = OFFICIAL_REFS.get(value)
    return dict(ref, code="0x%X" % value) if ref else None


def official_refs_for(stop_codes: list) -> list:
    out, seen = [], set()
    for item in stop_codes or []:
        ref = official_ref(item.get("code") if isinstance(item, dict) else item)
        if ref and ref["code"] not in seen:
            seen.add(ref["code"])
            out.append(ref)
    return out
