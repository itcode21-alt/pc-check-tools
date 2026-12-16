"""덤프(.dmp) 분석 결과와 이벤트 로그(.evtx) 분석 결과를 엮어 종합 판단을 만든다.

규칙 기반 점수 엔진이다. 신호(덤프의 버그체크 코드, 이벤트 로그의 PCIe/디스크/전원 이벤트,
부팅 후 경과 시간)마다 가설별 가중치를 더하고, 가설의 점수 비중으로 가능성을, 서로 다른 출처가
얼마나 맞물리는지(그리고 시각이 겹치는지)로 근거 일치도를 정한다. 단일 신호로 부품을 확정하지
않으며, 판단 근거·한계·"더 정확히 하려면 필요한 자료"를 함께 돌려준다.
"""
import math
import re
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone
from typing import Optional

import cpu_board
import cpu_known_issues
import crash_insights
import hwinfo_logs
import case_library
import part_swaps
import power_off_checks
import service_advice

# ── 가설 ────────────────────────────────────────────────────────────────
HYPOTHESES = {
    "gpu_link": "그래픽카드 슬롯 접촉·라이저 케이블·PCIe 링크 신호 품질",
    "gpu_hw": "그래픽카드 자체 결함",
    "cpu_slot": "CPU의 PCIe 컨트롤러·메인보드 슬롯",
    "gpu_driver": "그래픽 드라이버 오류·충돌",
    "pcie_device": "오류가 난 PCIe 장치(SSD·확장 카드)의 접촉·링크 품질",
    "storage": "저장장치(SSD/HDD)·케이블·컨트롤러",
    "memory": "메모리(RAM)·XMP/오버클럭 설정",
    "power": "전원공급장치(PSU)·전원 공급 불안정",
    "power_ext": "외부 전원(콘센트·멀티탭·전원 케이블)·케이스 전원 버튼 배선",
    "thermal": "과열(CPU·그래픽 쿨링)로 인한 보호 종료·성능 제한",
    "cpu_hw": "CPU·메인보드 하드웨어 결함",
    "driver_generic": "특정 드라이버·소프트웨어 충돌",
}

DISPLAY_CODES = {0x116, 0x117, 0x119, 0x113, 0xEA}
GPU_MODULES = {"nvlddmkm.sys", "amdkmdag.sys", "amdkmdap.sys", "atikmdag.sys", "igdkmd64.sys", "igdkmd32.sys"}

_GPU = {"gpu_driver": 1.0, "gpu_hw": 0.6, "gpu_link": 0.6}
_DRV = {"driver_generic": 0.9}
CODE_WEIGHTS = {
    0x116: _GPU, 0x117: _GPU, 0x113: _GPU,
    0x119: {"gpu_driver": 0.9, "gpu_hw": 0.6, "gpu_link": 0.4},
    0xEA: {"gpu_driver": 1.0, "gpu_hw": 0.4},
    0x133: {"driver_generic": 0.7, "storage": 0.5, "gpu_driver": 0.3},
    0x124: {"cpu_hw": 1.2, "memory": 0.5}, 0x9C: {"cpu_hw": 1.2},
    0x101: {"cpu_hw": 1.0, "power": 0.4},
    0x1A: {"memory": 1.2}, 0x4E: {"memory": 1.2}, 0x2E: {"memory": 1.0},
    0x12B: {"memory": 1.0, "cpu_hw": 0.5}, 0x80: {"memory": 0.8, "cpu_hw": 0.5},
    0x50: {"memory": 0.9, "driver_generic": 0.6, "storage": 0.3},
    0xA: {"driver_generic": 0.9, "memory": 0.5}, 0xD1: {"driver_generic": 1.0, "memory": 0.4},
    0x139: {"driver_generic": 0.7, "memory": 0.6}, 0x109: {"driver_generic": 0.7, "memory": 0.6},
    0x13A: {"driver_generic": 0.7, "memory": 0.6},
    0x7A: {"storage": 1.2}, 0x77: {"storage": 1.2}, 0x24: {"storage": 1.2}, 0x7B: {"storage": 1.2},
    0xED: {"storage": 1.2}, 0xF4: {"storage": 1.0, "driver_generic": 0.3}, 0x154: {"storage": 1.1},
    0xEF: {"storage": 0.6, "driver_generic": 0.5},
    0x9F: {"power": 0.8, "driver_generic": 0.6},
    0xA5: {"cpu_hw": 0.6, "driver_generic": 0.6},
}
# 0x124(WHEA_UNCORRECTABLE_ERROR)는 매개변수 1이 오류 원천 종류다(Microsoft 문서: 0=머신 체크, 1=CMC, 2=CPE, 3=NMI,
# 4=PCI Express, 5=일반 하드웨어 오류, 6=INIT, 7=부트). 원천에 따라 의심 부품이 다르므로 코드 하나로 CPU를 몰지 않는다.
# 가중치 크기는 규칙 기반 추정이며 실제 사례로 보정되지 않았다(수리 기록의 적중률로 점검할 것).
WHEA_SOURCE_LABELS = {0: "머신 체크(MCE)", 1: "수정된 머신 체크(CMC)", 2: "수정된 플랫폼 오류(CPE)", 3: "NMI",
                      4: "PCI Express 오류", 5: "일반 하드웨어 오류", 6: "INIT", 7: "부트 오류"}
WHEA_SOURCE_WEIGHTS = {
    0: {"cpu_hw": 1.2, "memory": 0.5},                                      # 머신 체크: CPU·메모리·보드를 덤프만으로 가르기 어렵다
    4: {"gpu_link": 0.7, "pcie_device": 0.7, "cpu_slot": 0.4, "cpu_hw": 0.2},  # PCIe 오류: 장치(그래픽·SSD)·슬롯·링크 쪽
}
WHEA_OTHER_WEIGHTS = {"cpu_hw": 0.6, "memory": 0.4, "power": 0.3, "cpu_slot": 0.3}   # 그 밖의 원천: 한 부품으로 몰지 않는다
WHEA_CACHE_WEIGHTS = {"cpu_hw": 1.4, "memory": 0.2}                         # MCA가 CPU 캐시 오류(WinDbg 대조 3건)면 CPU 쪽을 더 본다


def _whea_source(d: dict):
    try:
        return int(str((d.get("stopParams") or [None])[0]), 16)
    except (TypeError, ValueError):
        return None


def whea_weights(d: dict) -> dict:
    """0x124 덤프 하나의 가설 가중치. 원천을 읽지 못하면 기존 고정 가중치를 그대로 쓴다."""
    src = _whea_source(d)
    if src is None:
        return CODE_WEIGHTS[0x124]
    mca = d.get("mca") or {}
    if src == 0 and mca.get("errorType") == "Cache":
        return WHEA_CACHE_WEIGHTS
    return WHEA_SOURCE_WEIGHTS.get(src, WHEA_OTHER_WEIGHTS)


for _c in (0x19, 0x1E, 0x3B, 0x7E, 0x8E, 0xF7, 0xBE, 0xC2, 0xC4, 0xC5, 0xCE, 0xD5, 0xD8, 0xDE, 0xFC, 0xC000021A):
    CODE_WEIGHTS.setdefault(_c, _DRV)

# 증상 문진(증상 선택) → 가설 사전 가중치. 증상은 로그와 달리 사람의 말이라 낮게 반영하고
# 근거 출처(cross) 계산에는 넣지 않는다.
SYMPTOM_LABELS = {
    "screen-off": "화면만 꺼지고 소리·동작은 계속됨", "power-off": "전원이 갑자기 꺼짐(블루스크린 없음)",
    "bsod": "블루스크린이 뜸", "reboot": "저절로 재부팅됨", "load": "게임·고부하 작업 중에만 발생",
    "early": "부팅 직후에 발생", "freeze": "멈춤·심한 느려짐",
}
SYMPTOM_WEIGHTS = {
    "screen-off": {"gpu_link": 0.8, "gpu_driver": 0.8, "gpu_hw": 0.6, "cpu_slot": 0.3},
    "power-off": {"power": 1.2, "thermal": 1.0, "cpu_hw": 0.6},
    "bsod": {"driver_generic": 0.6, "memory": 0.5, "storage": 0.3},
    "reboot": {"power": 0.8, "cpu_hw": 0.5, "memory": 0.4},
    "load": {"power": 0.8, "thermal": 0.8, "gpu_hw": 0.4},
    "early": {"gpu_link": 0.3, "storage": 0.6, "memory": 0.4, "power": 0.3},
    "freeze": {"storage": 0.8, "memory": 0.5, "thermal": 0.5},
}

EARLY_BOOT_MIN = 2.0              # 부팅 후 이 시간 안에 꺼진 '전원 차단'은 부팅 중 크래시로 본다
SHORT_UPTIME_MIN = 10.0          # 부팅 후 이 시간 안에 난 크래시는 "부팅 직후 재현"으로 본다
BURST_LEAD = timedelta(minutes=10)   # 폭주 구간 시작 전 이 시간 안의 크래시까지 연관으로 본다
BURST_TAIL = timedelta(minutes=10)

STEPS = {
    "gpu_link": [
        "BIOS에서 그래픽카드 슬롯(PCIe x16)의 링크 속도를 Auto에서 한 단계 낮은 세대(예: Gen5 → Gen4, 안 되면 Gen3)로 고정한 뒤 오류가 줄어드는지 확인합니다. 줄어들면 신호 품질 문제로 좁혀집니다.",
        "그래픽카드를 슬롯에서 뽑아 금색 접점을 닦고 다시 끝까지 꽂습니다. 수직 장착용 라이저 케이블을 쓰고 있다면 빼고 메인보드 슬롯에 직결해 다시 확인합니다.",
        "메인보드 BIOS를 최신 버전으로 올립니다(CPU 마이크로코드·PCIe 호환성 패치 포함).",
        "가능하면 다른 그래픽카드로, 또는 이 그래픽카드를 다른 PC에 꽂아 같은 오류가 나는지 교차 테스트합니다. 카드를 바꿔도 같은 슬롯에서 오류가 계속되면 CPU·메인보드 쪽, 카드가 바뀌면 그래픽카드 쪽입니다.",
        "위 방법으로도 오류가 남으면 판매처·제조사 A/S를 받으세요. 결과 화면을 텍스트로 저장해 함께 전달하면 증상 설명에 도움이 됩니다.",
    ],
    "gpu_driver": [
        "DDU로 기존 그래픽 드라이버를 완전히 제거한 뒤 제조사 최신 드라이버를 새로 설치합니다.",
        "HDMI/DP 케이블과 모니터 포트를 바꿔 보고, 전원 옵션의 'PCI Express 링크 상태 전원 관리'를 끕니다.",
        "GPU 온도와 VRAM 사용량을 모니터링하면서 같은 작업을 재현해 봅니다.",
        "그래도 반복되면 이벤트 뷰어의 WHEA-Logger 기록을 확인해 하드웨어 링크 문제 여부를 가립니다.",
    ],
    "pcie_device": [
        "오류가 난 장치(SSD·확장 카드)를 뽑았다가 다시 장착하고 접점을 확인합니다.",
        "BIOS·칩셋 드라이버를 최신으로 올립니다.",
        "다른 슬롯으로 옮겨 오류가 장치를 따라가는지 슬롯에 남는지 확인합니다.",
    ],
    "storage": [
        "CrystalDiskInfo로 SSD/HDD 상태(SMART)를 확인하고, 중요한 자료는 먼저 백업합니다.",
        "SATA/전원 케이블을 다시 꽂고, NVMe라면 장착 상태와 방열판 접촉을 확인합니다.",
        "SSD 펌웨어와 스토리지 드라이버를 최신으로 올린 뒤 chkdsk를 실행합니다.",
    ],
    "memory": [
        "BIOS에서 XMP/EXPO·오버클럭을 끄고 기본 클럭으로 재현 여부를 확인합니다.",
        "MemTest86으로 메모리를 여러 패스 검사합니다.",
        "램을 한 개씩 꽂아가며 특정 모듈·슬롯에서만 오류가 나는지 확인합니다.",
    ],
    "power": [
        "파워 정격 용량과 그래픽카드 권장 용량을 비교하고, 보조전원 케이블 연결 상태를 확인합니다.",
        "전원 케이블·멀티탭·벽면 콘센트를 바꿔 재현 여부를 확인합니다.",
        "가능하면 다른 파워로 교차 테스트합니다.",
    ],
    "cpu_hw": [
        "오버클럭·XMP 설정을 끄고 재현 여부를 확인합니다.",
        "CPU 온도와 쿨러 장착 상태를 점검하고 BIOS를 최신으로 올립니다.",
        "MemTest86로 메모리도 함께 검사한 뒤, 계속되면 A/S를 받으세요.",
        "가능하면 다른 파워로 먼저 바꿔 보고, 증상이 그대로면 다른 CPU 또는 다른 메인보드로 교차 테스트합니다(같은 CPU를 다른 PC에 꽂아 보는 방법도 있습니다).",
    ],
    "power_ext": [
        "멀티탭을 빼고 벽면 콘센트에 직접 꽂고, 파워의 AC 전원 케이블도 다른 것으로 바꿔 봅니다. 같은 콘센트·회로에 전열기·에어컨 같은 큰 부하가 함께 물려 있는지 확인합니다.",
        "케이스 전원·리셋 버튼 배선(F_PANEL)을 메인보드에서 뽑고, 드라이버로 PWR 핀 두 개를 잠깐 맞대 켠 상태로 재현 여부를 봅니다(버튼 눌림·배선 쇼트 배제).",
        "가능하면 다른 방·다른 회로의 콘센트나 UPS에 연결해 재현 여부를 확인합니다.",
    ],
    "thermal": [
        "HWiNFO 등으로 CPU·GPU 온도를 기록하면서 평소 꺼지던 작업을 재현해, 꺼지기 직전 온도가 높은지 확인합니다.",
        "케이스 팬 흐름과 CPU 쿨러 장착·서멀 상태, 먼지를 점검합니다.",
        "BIOS의 전력/온도 제한 설정을 기본값으로 되돌리고 재현 여부를 봅니다.",
    ],
    "driver_generic": [
        "최근 설치·업데이트한 드라이버와 프로그램을 확인해 제거·롤백해 봅니다.",
        "안전 모드에서 재현되는지 확인해 드라이버 문제인지 가립니다.",
        "덤프가 매번 같은 드라이버를 가리키는지 WinDbg로 정밀 분석합니다.",
    ],
}
STEPS["gpu_hw"] = STEPS["gpu_link"]

# 부품 교체·검사 질문에 이미 답한 항목과 같은 일을 시키는 점검 단계(답이 있으면 점검 순서에서 뺀다).
# 키가 '+'로 묶이면 모두 답했을 때만 뺀다(교차 테스트는 CPU·메인보드를 둘 다 바꿔 봐야 끝난다).
DONE_STEP_PATTERNS = {
    "outlet": r"벽면 콘센트에 직접|전원 케이블·멀티탭·벽면 콘센트를 바꿔",
    "panel": r"F_PANEL|케이스 밖\(박스 위\)에 최소 구성",
    "psu": r"^가능하면 다른 파워로 교차 테스트",
    "memtest": r"^MemTest86으로 메모리를 여러 패스",
    "memory": r"^램을 한 개씩 꽂아",
    "cputest": r"CPU 진단 도구\(Intel Processor Diagnostic Tool",
    "disktest": r"^CrystalDiskInfo로 SSD/HDD 상태",
    "temptest": r"^HWiNFO 등으로 CPU·GPU 온도를 기록",
    "cooling": r"케이스 팬 흐름과 CPU 쿨러 장착·서멀",
    "gpu": r"다른 그래픽카드로, 또는 이 그래픽카드를 다른 PC",
    "cpu+board": r"다른 메인보드에 CPU를 옮기거나, 다른 CPU를 이 보드에",
}


def drop_answered_steps(steps: list, swaps: list) -> list:
    """이미 답한 교체·검사와 같은 점검 단계를 뺀다. 다 빠지면 원래 목록을 그대로 둔다."""
    answered = {x.get("part") for x in swaps or [] if x.get("result")}
    pats = [re.compile(p) for k, p in DONE_STEP_PATTERNS.items() if all(part in answered for part in k.split("+"))]
    if not pats:
        return steps
    body = lambda t: re.sub(r"^\[[^\]]*\]\s*", "", t)
    kept = [t for t in steps if not any(p.search(body(t)) for p in pats)]
    return kept or steps
STEPS["cpu_slot"] = STEPS["gpu_link"]

# 핵심 프로세스 종료(0xEF) 덤프에서 프로세스 이름을 확인했을 때 덧붙이는 점검 단계(원인 순위와 별개의 공통 점검)
STEPS_CRITICAL_PROCESS = [
    "관리자 권한 명령 프롬프트에서 DISM /Online /Cleanup-Image /RestoreHealth를 실행한 뒤 sfc /scannow로 시스템 파일을 검사·복구합니다.",
    "chkdsk C: /scan으로 디스크 오류를 확인하고, CrystalDiskInfo로 저장장치 상태(SMART)도 함께 봅니다.",
    "크래시 직전에 설치·업데이트한 보안 프로그램, 최적화·튜닝 도구, 드라이버를 제거하거나 되돌려 재현되는지 확인합니다.",
    "같은 프로세스가 반복해서 끝나는지 덤프를 여러 개 비교하세요. 서로 다른 핵심 프로세스가 번갈아 끝난다면 메모리 검사(MemTest86)를 먼저 해 보세요.",
]

GUIDES = {
    "gpu_link": [["그래픽 드라이버 응답 없음·신호없음 가이드", "windows-display-driver-crash.html"],
                 ["WHEA-Logger 17 (PCIe 수정된 오류)", "event-whea-logger-17.html"],
                 ["VIDEO_TDR_FAILURE (0x116)", "error-code-0x00000116.html"]],
    "gpu_driver": [["그래픽 드라이버 응답 없음·신호없음 가이드", "windows-display-driver-crash.html"],
                   ["VIDEO_TDR_FAILURE (0x116)", "error-code-0x00000116.html"]],
    "pcie_device": [["WHEA-Logger 17 (PCIe 수정된 오류)", "event-whea-logger-17.html"]],
    "storage": [["Disk 7 (불량 블록)", "event-disk-7.html"], ["Ntfs 55 (파일 시스템 손상)", "event-ntfs-55.html"]],
    "memory": [["메모리 검사 가이드", "memory-test-guide.html"]],
    "power": [["Kernel-Power 41", "event-kernel-power-41.html"]],
    "power_ext": [["Kernel-Power 41", "event-kernel-power-41.html"]],
    "thermal": [["과열로 인한 종료 가이드", "hardware-overheat-shutdown.html"], ["Kernel-Power 41", "event-kernel-power-41.html"]],
    "cpu_hw": [["WHEA_UNCORRECTABLE_ERROR (0x124)", "error-code-0x00000124.html"], ["WHEA-Logger 18", "event-whea-logger-18.html"]],
    "driver_generic": [["블루스크린 증상 가이드", "diagnostic.html#diagnostic-symptom"]],
}
GUIDES["gpu_hw"] = GUIDES["gpu_link"]
GUIDES["cpu_slot"] = GUIDES["gpu_link"]

# 최상위 가설별 표제(확신도 높음/중간 표현, 낮음 표현)
HEADLINES = {
    "gpu_link": ("그래픽카드가 꽂힌 CPU 직결 PCIe 슬롯의 링크 불안정이 화면 신호 끊김(TDR 실패)의 유력한 원인입니다.",
                 "그래픽카드가 꽂힌 CPU 직결 PCIe 슬롯의 링크 불안정이 화면 신호 끊김(TDR 실패)의 원인으로 의심됩니다."),
    "gpu_hw": ("그래픽카드 또는 그 슬롯의 하드웨어 문제가 유력합니다.", "그래픽카드 하드웨어 문제가 의심됩니다."),
    "cpu_slot": ("CPU의 PCIe 컨트롤러 또는 메인보드 슬롯 문제가 유력합니다.", "CPU의 PCIe 컨트롤러 또는 메인보드 슬롯 문제가 의심됩니다."),
    "gpu_driver": ("그래픽 드라이버 응답 실패(TDR)가 반복되고 있으며, 드라이버·설정 쪽 원인이 유력합니다.",
                   "그래픽 드라이버 응답 실패(TDR)가 반복되고 있습니다. 하드웨어 링크 문제 여부는 이 자료만으로 판단하지 못했습니다."),
    "pcie_device": ("PCIe 링크 오류가 대량으로 기록됐습니다. 오류가 난 장치(슬롯)의 접촉·링크 문제가 유력합니다.",
                    "PCIe 링크 오류가 대량으로 기록됐습니다. 오류가 난 장치(슬롯)를 확인하세요."),
    "storage": ("저장장치(SSD/HDD) 또는 그 연결에 문제가 있을 가능성이 큽니다.", "저장장치 관련 오류가 확인됩니다. 저장장치 상태를 먼저 점검하세요."),
    "memory": ("메모리(RAM) 또는 메모리 설정 문제가 유력합니다.", "메모리 관련 오류 패턴이 보입니다. 메모리 검사를 먼저 해 보세요."),
    "power": ("전원 공급 불안정으로 인한 예기치 않은 종료 가능성이 큽니다.", "예기치 않은 종료 기록이 있어 전원 공급 문제를 의심할 수 있습니다."),
    "power_ext": ("파워 바깥쪽 전원(콘센트·멀티탭·전원 케이블)이나 케이스 전원 버튼 배선 문제가 유력합니다.",
                  "파워 바깥쪽 전원(콘센트·멀티탭·전원 케이블)이나 케이스 전원 버튼 배선 문제를 의심할 수 있습니다."),
    "thermal": ("과열로 인한 보호 종료 가능성이 큽니다.", "열 관련 신호가 있어 과열로 인한 종료를 의심할 수 있습니다."),
    "cpu_hw": ("치명적 하드웨어 오류 기록이 있습니다. CPU·메모리·메인보드 하드웨어 점검이 필요합니다.",
               "하드웨어 오류 기록이 있습니다. CPU·메모리·메인보드를 점검하세요."),
    "driver_generic": ("특정 드라이버·소프트웨어 충돌이 원인일 가능성이 있습니다.", "뚜렷한 하드웨어 신호는 없고 드라이버·소프트웨어 충돌이 의심됩니다."),
}


def _dt(v):
    if not v:
        return None
    try:
        return datetime.fromisoformat(v)
    except (TypeError, ValueError):
        return None


def _code(d: dict):
    try:
        raw = int(str(d.get("stopCode", "")), 16)
    except ValueError:
        return None
    low = raw & 0x0FFFFFFF   # 0x1000007E 같은 변형은 같은 계열(0x7E)로 본다
    return low if (raw & 0xF0000000) == 0x10000000 and low in CODE_WEIGHTS else raw


_KST = timezone(timedelta(hours=9))


def _routine_cluster(cuts: list) -> list:
    """가동 시간이 1시간 이상인 전원 차단이 연속 2시간 안에 3회 이상, 그리고 전체의 절반 이상 몰려 있으면 그 기록들을 돌려준다."""
    items = []
    for x in cuts:
        t = _dt(x.get("time"))
        up = x.get("uptimeMinutes")
        if t and t.tzinfo is not None and isinstance(up, (int, float)) and up >= 60:
            items.append((t.astimezone(_KST).hour, x))
    best = []
    for start in range(24):
        hit = [x for h, x in items if h in (start, (start + 1) % 24)]
        if len(hit) > len(best):
            best = hit
    return best if len(best) >= 3 and len(best) / max(len(cuts), 1) >= 0.5 else []


def _fmt(dt):
    """사이트 이용자 대부분이 한국이라 한국 시간(KST)으로 표기한다."""
    return dt.astimezone(_KST).strftime("%Y-%m-%d %H:%M") + " KST"


class _Scores:
    def __init__(self):
        self.score = defaultdict(float)
        self.reasons = defaultdict(list)
        self.sources = defaultdict(set)

    def add(self, hyp, w, source, reason=None):
        if w <= 0:
            return
        self.score[hyp] += w
        self.sources[hyp].add(source)
        if reason and reason not in self.reasons[hyp]:
            self.reasons[hyp].append(reason)


def build(dumps: list, evtx: Optional[dict], hardware: Optional[dict] = None, symptoms: Optional[dict] = None) -> dict:
    # 게임·앱이 죽으며 남긴 사용자 모드 덤프(dumpKind=application)에는 버그체크가 없다.
    # 블루스크린 원인 판정의 표본 수에 섞이면 "덤프 N개 중 …"이 부풀려지므로 따로 센다.
    all_dumps = list(dumps)
    app_dumps = [d for d in dumps if d.get("dumpKind") == "application"]
    dumps = [d for d in dumps if d.get("dumpKind") != "application"]
    n = len(dumps)
    sc = _Scores()
    evidence: list = []
    next_evidence: list = []
    timeline: list = []

    # ── 덤프 신호 ────────────────────────────────────────────────────
    codes = Counter()
    for d in dumps:
        c = _code(d)
        if c is not None:
            codes[c] += 1
    display_n = sum(v for c, v in codes.items() if c in DISPLAY_CODES)
    gpu_vendors = sorted({v for d in dumps for v in (d.get("gpuDrivers") or [])})
    cpu_count = next((d.get("cpuCount") for d in dumps if d.get("cpuCount")), None)

    for c, cnt in codes.items():
        factor = min(2.5, 1.0 + 0.5 * (cnt - 1))
        weights = CODE_WEIGHTS.get(c, {"driver_generic": 0.3})
        if c == 0x124:
            # 덤프마다 오류 원천이 다를 수 있어 덤프별 가중치의 평균을 쓴다(원천이 모두 같으면 단일 가중치와 같다).
            per = [whea_weights(d) for d in dumps if _code(d) == 0x124]
            keys = {h for w in per for h in w}
            weights = {h: sum(w.get(h, 0.0) for w in per) / max(len(per), 1) for h in keys}
            labels = Counter(WHEA_SOURCE_LABELS.get(_whea_source(d)) for d in dumps if _code(d) == 0x124 and _whea_source(d) is not None)
            if labels:
                evidence.append("0x124 오류 원천: " + ", ".join(f"{k} {v}건" for k, v in labels.most_common() if k))
        for hyp, w in weights.items():
            reason = f"버그체크 0x{c:X}가 덤프 {cnt}개에서 확인됨" if w >= 0.6 else None
            sc.add(hyp, w * factor, "dump", reason)

    if app_dumps:
        names = ", ".join(sorted({d.get("processName") or d.get("fileName") or "알 수 없는 프로그램" for d in app_dumps}))
        evidence.append(f"프로그램 크래시 덤프 {len(app_dumps)}개({names})는 블루스크린이 아니라 앱이 스스로 종료되며 남긴 것이라 시스템 원인 판정에서 제외했습니다.")
    if n:
        parts = ", ".join(f"0x{c:X} {v}건" for c, v in codes.most_common())
        evidence.append(f"덤프 {n}개의 버그체크: {parts}")
    if display_n:
        evidence.append(f"그래픽 관련 버그체크(0x116 계열)가 덤프 {n}개 중 {display_n}개 — 그래픽 드라이버가 응답하지 못했고 TDR 복구도 실패했습니다.")
    if gpu_vendors:
        evidence.append(f"덤프에서 확인된 그래픽 드라이버: {', '.join(gpu_vendors)}")

    # 핵심 프로세스 종료(0xEF): 어떤 프로세스가 끝났는지(덤프에 저장된 프로세스 이름). 이름은 정보일 뿐 원인 확정이 아니다.
    ef_dumps = [d for d in dumps if _code(d) == 0xEF and isinstance(d.get("crashProcess"), dict) and d["crashProcess"].get("name")]
    if ef_dumps:
        names = Counter(d["crashProcess"]["name"] for d in ef_dumps)
        listed = ", ".join(f"{nm} {c}건" for nm, c in names.most_common())
        confirmed = all(d["crashProcess"].get("sameAsParam1") for d in ef_dumps)
        evidence.append(
            f"핵심 프로세스 종료(0xEF) 덤프 {len(ef_dumps)}개에서 확인된 프로세스: {listed}"
            + ("" if confirmed else " (일부는 끝난 프로세스와 같은지 확인하지 못해 '크래시 당시 실행 중이던 프로세스' 기준)")
            + ". 프로세스 이름은 어디서 끝났는지를 알려 줄 뿐 원인 자체는 아닙니다.")
        if len(names) == 1 and len(ef_dumps) >= 2:
            evidence.append(f"같은 프로세스({next(iter(names))})가 덤프 {len(ef_dumps)}개에서 반복해서 끝났습니다. 우연이 아니라 그 프로세스와 연결된 조건이 있을 가능성이 높습니다.")

    # 호출 스택 분석(작은 메모리 덤프): 스택에 남은 값을 훑어 외부 드라이버가 있었는지 본다. 정밀 복원이 아니라 보조 근거다.
    stack_dumps = [d for d in dumps if d.get("stackModules") is not None]
    if stack_dumps:
        no_ext = [d for d in stack_dumps if not d.get("stackExternalModules") or d.get("faultInSystemModule")]
        if no_ext:
            unwound = [d for d in stack_dumps if d.get("stackMethod") == "unwind"]
            if len(unwound) == len(stack_dumps):
                how = "(모듈 이미지로 복원한 호출 스택 기준)"
            elif unwound:
                how = f"(복원한 호출 스택 {len(unwound)}개, 나머지는 스택에 남은 값을 훑은 결과)"
            else:
                how = "(스택에 남은 값을 훑은 결과라 정밀 복원은 아닙니다)"
            evidence.append(f"호출 스택 분석: 덤프 {len(stack_dumps)}개 중 {len(no_ext)}개에서 호출 스택에 Windows 기본 구성 요소만 나타나고 외부 드라이버는 보이지 않았습니다(STOP 코드 매개변수가 가리키는 드라이버는 별개){how}.")
            mem_like = [d for d in no_ext if CODE_WEIGHTS.get(_code(d), {}).get("memory", 0) >= 0.5]
            if mem_like:
                sc.add("memory", min(1.5, 0.4 * len(mem_like)), "dump",
                       f"메모리 관련 오류 코드가 외부 드라이버 없이 커널 내부에서 감지된 덤프가 {len(mem_like)}개")
        ext_counts = Counter(d["faultingModule"] for d in stack_dumps if d.get("faultingModule") and d.get("faultingModuleBasis"))
        for module, cnt in ext_counts.items():
            if cnt >= 2:
                hyp = "gpu_driver" if module.lower() in GPU_MODULES else "driver_generic"
                sc.add(hyp, min(2.5, 0.8 * cnt), "dump", f"호출 스택에서 같은 외부 드라이버({module})가 덤프 {cnt}개에서 반복해 나타남(원인 확정은 아님)")

    # 서로 다른 버그체크 코드가 번갈아 나오는데 어느 것도 같은 외부 드라이버를 가리키지 않으면 메모리(또는 CPU) 오류의 전형적인 양상이다.
    # 드라이버 문제는 보통 같은 모듈이 반복해서 나타난다. (실제 메모리 불량 사례: 0x7E·0x1E·0x1A가 모두 커널 메모리 관리자 안에서 발생)
    if n >= 3 and len(codes) >= 3 and all(d.get("stackModules") is not None for d in dumps)             and not any(d.get("faultingModule") and d.get("faultingModuleBasis") for d in dumps):
        evidence.append(f"덤프 {n}개의 버그체크 코드가 {len(codes)}가지로 서로 다르고, 어느 것도 외부 드라이버를 가리키지 않습니다. "
                        "코드와 프로세스가 매번 달라지는 것은 메모리 오류에서 흔한 양상입니다(드라이버 문제는 같은 모듈이 반복해서 나타나는 경우가 많습니다).")
        sc.add("memory", 2.0, "dump", f"서로 다른 버그체크 코드 {len(codes)}가지가 번갈아 나오고 외부 드라이버 근거가 없음")
        sc.add("cpu_hw", 0.8, "dump", "같은 양상은 CPU·메인보드 불안정에서도 나타남(메모리 검사로 먼저 가르세요)")

    # 같은 실패 버킷(WinDbg 방식 근사)이 반복되면 같은 지점에서 되풀이되는 크래시다.
    buckets = Counter(d["failureBucket"] for d in dumps if d.get("failureBucket"))
    for b, cnt in buckets.items():
        if cnt >= 2:
            evidence.append(f"같은 실패 버킷({b})이 덤프 {cnt}개에서 반복됩니다 — 같은 지점에서 되풀이되는 크래시입니다.")
    # WinDbg가 '한 비트 메모리 손상'으로 분류하는 형태(손상된 PTE에서 켜진 비트가 하나뿐). 자체 덤프 1건 근거라 점수는 코드 가중치 수준으로만 더한다.
    one_bit = [d for d in dumps if d.get("memoryCorruptor") == "ONE_BIT"]
    if one_bit:
        evidence.append(f"덤프 {len(one_bit)}개에서 손상된 메모리 관리 구조(PTE)의 값이 한 비트만 켜진 모양입니다. WinDbg가 '한 비트 메모리 손상'으로 분류하는 형태로, 메모리(RAM) 하드웨어 문제를 가리키는 신호입니다(드라이버 문제의 전형은 아닙니다).")
        sc.add("memory", 1.2, "dump", f"손상된 PTE가 한 비트 차이인 덤프가 {len(one_bit)}개(WinDbg의 한 비트 메모리 손상 분류와 같은 형태)")
    # 커널 메모리 관리자(nt!Mi*) 안에서 난 크래시가 여러 개면 메모리 오류를 의심할 만하다(메모리 불량 사례 1건과 일반 지식에 근거한 약한 신호).
    mm = [d for d in dumps if str(d.get("faultingSymbol") or "").startswith("nt!Mi") or "nt!Mi" in str(d.get("failureBucket") or "")]
    if len(mm) >= 2:
        evidence.append(f"덤프 {len(mm)}개의 문제 위치가 Windows 커널 메모리 관리자(nt!Mi…) 함수 안입니다. 메모리 관리 구조가 손상됐을 때 흔한 모양이라 메모리 검사를 권합니다(드라이버가 원인이라는 근거는 아닙니다).")
        sc.add("memory", min(1.2, 0.6 * len(mm)), "dump", f"문제 위치가 커널 메모리 관리자 함수 안인 덤프가 {len(mm)}개")

    # 발생 시각·부팅 후 경과 시간
    dump_times = []
    for d in dumps:
        t = _dt(d.get("crashTime"))
        if t:
            dump_times.append(t)
            up = d.get("uptimeMinutes")
            c = _code(d)
            label = f"덤프 크래시 0x{c:X}" if c is not None else "덤프 크래시"
            if isinstance(up, (int, float)):
                label += f" (부팅 후 {up:g}분)"
            timeline.append({"time": t.isoformat(), "kind": "dump", "label": label})
    uptimes = [d.get("uptimeMinutes") for d in dumps if isinstance(d.get("uptimeMinutes"), (int, float))]
    short = [u for u in uptimes if u <= SHORT_UPTIME_MIN]
    persistent = bool(uptimes) and len(short) >= 2 or (len(uptimes) >= 2 and len(short) / len(uptimes) >= 0.5)
    if uptimes and short:
        evidence.append(
            f"크래시 {len(uptimes)}건 중 {len(short)}건이 부팅 후 {SHORT_UPTIME_MIN:g}분 안에 발생했습니다"
            f"(부팅 후 경과: {', '.join(f'{u:g}분' for u in sorted(uptimes))}). "
            + ("시간이 지나며 쌓이는 문제(누수·발열)보다 부팅 직후부터 재현되는 지속적인 조건(링크·연결·설정)에 무게가 실립니다."
               if persistent else "일부는 부팅 직후에 발생했습니다."))

    # ── 이벤트 로그 신호 ─────────────────────────────────────────────
    storms, gpu_storms, fatal = [], [], []
    log_start = log_end = None
    log_crashes = []
    if evtx:
        rng = evtx.get("timeRange") or {}
        log_start, log_end = _dt(rng.get("start")), _dt(rng.get("end"))
        if log_start and log_end:
            timeline.append({"time": log_start.isoformat(), "kind": "log-start", "label": "이벤트 로그 기록 시작"})
            timeline.append({"time": log_end.isoformat(), "kind": "log-end", "label": "이벤트 로그 기록 끝"})
        for item in (evtx.get("bugchecks") or []) + (evtx.get("kernelPower41") or []):
            t = _dt(item.get("time"))
            if t:
                log_crashes.append(t)
                timeline.append({"time": t.isoformat(), "kind": "log-crash", "label": "로그에 기록된 비정상 종료"})

        for w in evtx.get("wheaDevices", []):
            cnt = w.get("count", 0)
            if w.get("eventId") == 17 and cnt >= 100:
                storms.append(w)
                mag = min(3.0, 1.0 + math.log10(cnt / 100.0))
                quality = (w.get("linkQualityHits", 0) / cnt) if cnt else 0
                if quality < 0.3:
                    mag *= 0.5
                bits = ", ".join(f"{b['name']} {b['count']:,}건" for b in (w.get("correctable") or [])[:4])
                evidence.append(f"이벤트 로그: {w['role']}({w['bdf']})에서 수정된 PCIe 오류 {cnt:,}건, 최고 분당 {w.get('peakPerMinute')}건. 내역: {bits}")
                if w.get("roleKind") == "cpu-x16":
                    gpu_storms.append(w)
                    sc.add("gpu_link", 2.0 * mag, "evtx", "같은 슬롯에서 수신 오류·재전송 오류가 대량으로 반복됨(링크 신호 품질 문제의 전형적인 패턴)")
                    sc.add("gpu_hw", 1.0 * mag, "evtx", "링크 오류는 카드 쪽 송수신부 문제로도 생길 수 있어 교차 테스트가 필요합니다.")
                    sc.add("cpu_slot", 1.0 * mag, "evtx", "이 슬롯은 칩셋이 아니라 CPU에 직결돼 있어 CPU나 슬롯 쪽 문제일 수도 있습니다.")
                else:
                    sc.add("pcie_device", 2.0 * mag, "evtx", f"{w['role']}({w['bdf']})에서 수정된 오류 {cnt:,}건")
                for b in w.get("bursts", [])[:3]:
                    s0, e0 = _dt(b.get("start")), _dt(b.get("end"))
                    if s0:
                        timeline.append({"time": s0.isoformat(), "kind": "burst", "label": f"PCIe 오류 폭주 시작 ({b.get('count'):,}건)"})
            if w.get("eventId") in (18, 20) or w.get("uncorrectable"):
                fatal.append(w)
                sc.add("cpu_hw", min(3.0, 2.0 + math.log10(max(cnt, 1))), "evtx", "치명적/수정 불가 하드웨어 오류(WHEA) 기록")

        cats = evtx.get("categoryCounts") or {}
        for key, base, cap, hyp, label in (
            ("storage", 1.0, 2.5, "storage", "디스크·NTFS 관련 오류 이벤트"),
            ("memory", 1.2, 2.5, "memory", "메모리 관련 WHEA 오류 이벤트"),
            ("display", 0.8, 2.0, "gpu_driver", "디스플레이/그래픽 드라이버 오류 이벤트"),
            ("thermal", 0.8, 2.0, "thermal", "CPU 열·전력 제한 이벤트(Kernel-Processor-Power 37)"),
        ):
            cnt = cats.get(key, 0)
            if cnt:
                sc.add(hyp, min(cap, base + 0.5 * math.log10(cnt + 1) * 2), "evtx", f"{label} {cnt}건")
                evidence.append(f"이벤트 로그: {label} {cnt:,}건")
        # 전원 차단 근거는 종료 종류를 구분해서 센다. 사용자가 전원 버튼으로 끈 경우는 제외한다.
        ss0 = evtx.get("shutdownSummary") or {}
        if ss0.get("count"):
            n_cut = (ss0.get("kinds") or {}).get("power-cut", 0)
            cuts = [x for x in (evtx.get("shutdowns") or []) if x.get("kind") == "power-cut"]
            # 부팅 후 2분 안에 꺼진 '전원 차단'은 전원 문제보다 부팅 중 블루스크린(덤프 생성 전)일 가능성이 크다.
            # 단, 전원이 끊기면 마지막 기록이 남지 않아 가동 시간이 실제보다 짧게 잡힌다(HWiNFO 기록과 대조해 확인).
            # 그래서 덤프 생성 실패 기록(volmgr 162)이 함께 있을 때만 부팅 중 크래시로 다시 분류한다.
            early = [x for x in cuts if isinstance(x.get("uptimeMinutes"), (int, float)) and x["uptimeMinutes"] <= EARLY_BOOT_MIN]
            vol = next((e0.get("count", 0) for e0 in (evtx.get("notable") or []) if e0.get("provider") == "volmgr" and e0.get("id") == 162), 0)
            if early and not vol:
                evidence.append(f"이벤트 로그: '전원 차단' 종료 중 {len(early)}회는 부팅 후 {EARLY_BOOT_MIN:g}분 안에 꺼진 것으로 계산됐습니다. "
                                "다만 전원이 끊기면 마지막 기록이 남지 않아 실제 가동 시간은 이보다 길 수 있고, 덤프 생성 실패 기록(volmgr 162)도 없어 전원 차단으로 그대로 셌습니다.")
                early = []
            if early:
                n_cut -= len(early)
                evidence.append(f"이벤트 로그: '전원 차단'으로 분류된 종료 중 {len(early)}회는 부팅 후 {EARLY_BOOT_MIN:g}분 안에 꺼졌습니다. 전원 문제보다 부팅 중 블루스크린이 덤프를 남기기 전에 끝난 것일 수 있습니다"
                                + (f"(덤프 생성 실패 기록 volmgr 162가 {vol}건 있습니다)." if vol else "."))
                sc.add("memory", 0.6, "evtx", "부팅 직후(2분 이내)에 반복해서 꺼짐")
                sc.add("cpu_hw", 0.3, "evtx", None)
            # 같은 시각대(2시간)에 가동 시간이 긴 채로 반복해서 끊기는 기록은 PC 고장이 아니라 전원을 끄는 사용 패턴일 수 있다.
            routine = _routine_cluster([x for x in cuts if x not in early])
            if routine:
                n_cut -= len(routine)
                hrs = sorted({_dt(x["time"]).astimezone(_KST).hour for x in routine})
                evidence.append(f"이벤트 로그: '전원 차단' {len(routine)}회가 한국 시간 {hrs[0]}시~{hrs[-1] + 1}시 사이에 몰려 있고 가동 시간이 깁니다. "
                                "퇴근 때 전원을 끄거나 건물·멀티탭 전원이 차단되는 패턴일 수 있어 전원 불량 근거에서 뺐습니다. 의도한 종료라면 문제가 아닙니다.")
            n_cut = max(0, n_cut)
        else:
            n_cut = len([k for k in (evtx.get("kernelPower41") or []) if not k.get("bugcheckCode")])
            if n_cut:
                evidence.append(f"이벤트 로그: 블루스크린 없이 예기치 않게 종료된 기록 {n_cut}건")
        if n_cut:
            weight = 0.5 if n_cut == 1 else min(2.5, 1.0 + 0.6 * math.log10(n_cut + 1) * 2)
            raw_cut = len([k for k in (evtx.get("kernelPower41") or []) if not k.get("bugcheckCode")])
            merged_note = f"(Kernel-Power 41 기록은 {raw_cut}건이며, 15분 안에 이어진 기록은 한 번의 종료로 묶어 셌습니다)" if raw_cut > n_cut else ""
            sc.add("power", weight, "evtx", f"블루스크린 없이 전원이 끊긴 기록(Kernel-Power 41) {n_cut}회{merged_note}")
            # 블루스크린도 WHEA도 없이 전원이 끊기는 것은 PSU뿐 아니라 CPU·메인보드 불안정에서도 나타난다. 로그만으로는 구분되지 않는다.
            sc.add("cpu_hw", weight * 0.7, "evtx", "전원이 끊기는 종료는 CPU·메인보드의 불안정(전압·접촉 이상)에서도 같은 모양으로 기록됩니다.")

    # ── 하드웨어 사실(수집 스크립트) ───────────────────────────────────
    hsig = (hardware or {}).get("signals") or {}
    if hsig.get("gpuLinkDegraded"):
        sc.add("gpu_link", 3.0, "hw", f"그래픽카드 PCIe 링크가 {hsig.get('gpuLinkText', '')}로 저하돼 협상됨(직접 증거)")
        sc.add("cpu_slot", 1.0, "hw", None)
        sc.add("gpu_hw", 0.5, "hw", None)
        evidence.append(f"하드웨어 수집: 그래픽카드 PCIe 링크 폭이 최대치보다 낮게 잡혀 있습니다({hsig.get('gpuLinkText', '')}). 슬롯 접촉·라이저·슬롯 문제의 직접 증거입니다(부하 상태에서 재확인 권장).")
    if hsig.get("diskFailing"):
        sc.add("storage", 3.0, "hw", "디스크 건강 경고(상태·오류·마모율) 확인됨")
        evidence.append("하드웨어 수집: 저장장치에서 건강 경고가 확인됩니다. 백업을 먼저 하세요.")
    if hsig.get("xmpLikely") and sc.score.get("memory"):
        sc.add("memory", 0.4, "hw", "메모리가 XMP/EXPO 프로파일(추정)로 동작 중")
    if hsig.get("mixedDimms") and sc.score.get("memory"):
        sc.add("memory", 0.4, "hw", "용량이 다른 메모리 모듈이 혼용됨")
    if hsig.get("aspmOn") and (display_n or sc.score.get("gpu_link")):
        evidence.append("하드웨어 수집: PCIe 링크 상태 전원 관리(ASPM)가 켜져 있습니다. 화면 출력 끊김이 있다면 '해제'로 바꿔 재현 여부를 확인하세요.")
    for t in (hardware or {}).get("nextEvidence") or []:
        next_evidence.append(t)
    if hsig.get("biosAgeYears") and hsig["biosAgeYears"] >= 2:
        next_evidence.append(f"BIOS가 {hsig['biosAgeYears']:g}년 전 버전입니다. 제조사 최신 BIOS로 올린 뒤 재확인하세요.")

    # ── 증상 문진(증상) ──────────────────────────────────────────────
    sym_types = [t for t in ((symptoms or {}).get("types") or []) if t in SYMPTOM_WEIGHTS]
    if sym_types:
        for t in sym_types:
            for hyp, w in SYMPTOM_WEIGHTS[t].items():
                sc.add(hyp, w, "symptom", None)
        per_day = (symptoms or {}).get("perDay")
        freq = f", 하루 약 {per_day:g}회" if isinstance(per_day, (int, float)) and per_day > 0 else ""
        evidence.append("증상 문진: " + ", ".join(SYMPTOM_LABELS[t] for t in sym_types) + freq)

    # ── 종료 분석: 꺼질 때마다 직전 10분 기록을 대조 ───────────────────────
    sd_link = False
    ss = (evtx or {}).get("shutdownSummary") or {}
    n_sd = ss.get("count", 0)
    if n_sd:
        kind_ko = {"bsod": "블루스크린 후 재시작", "power-cut": "블루스크린 없이 전원 차단", "power-button": "전원 버튼 강제 종료", "unknown": "원인 미상"}
        kinds = ", ".join(f"{kind_ko.get(k, k)} {v}회" for k, v in (ss.get("kinds") or {}).items())
        per_day = f", 하루 평균 {ss['perDay']}회" if ss.get("perDay") else ""
        span_txt = f"꺼지던 기간 {ss['activeDays']}일" if ss.get("activeDays") and ss.get("quietDays", 0) >= 1 else f"기간 {ss.get('spanDays')}일"
        evidence.append(f"이벤트 로그의 예기치 않은 종료 {n_sd}회({span_txt}{per_day}): {kinds}")
        if ss.get("quietDays", 0) >= 1:
            gaps = (evtx or {}).get("offGaps") or []
            gap_txt = ""
            if gaps:
                g0 = gaps[-1]
                g_end = _dt(g0.get("end"))
                gap_txt = (f" 마지막 종료 뒤 정상 종료 상태로 {g0['hours']:g}시간 꺼져 있다가 "
                           f"{g_end.astimezone(timezone(timedelta(hours=9))).strftime('%m/%d %H:%M') if g_end else ''}에 다시 켜졌습니다(수리·부품 교체 구간일 수 있음).")
            evidence.append(f"마지막 예기치 않은 종료 이후 로그 끝까지 {ss['quietDays']:g}일 동안 예기치 않은 종료가 없습니다.{gap_txt}"
                            " 이 기간 동안 PC를 켜 둔 시간이 충분한지(켜진 부팅 횟수·사용 시간)는 로그의 부팅 기록으로 함께 확인하세요.")
        wp = ss.get("withPrecursor") or {}
        if n_sd >= 2:
            g = wp.get("pcie_gpu", 0)
            if g and g / n_sd >= 0.5:
                sc.add("gpu_link", 3.0 * g / n_sd, "time", "종료 직전 10분 안에 GPU 슬롯 PCIe 오류가 반복해서 기록됨")
                sc.add("gpu_hw", 1.0 * g / n_sd, "time", None)
                evidence.append(f"종료 {n_sd}회 중 {g}회는 직전 10분 안에 GPU 슬롯의 PCIe 오류가 기록됐습니다 — 오류와 종료가 시간상 연결됩니다.")
                sd_link = True
            elif storms and g == 0:
                evidence.append("PCIe 오류 폭주는 있지만 종료 직전 10분에는 해당 기록이 없습니다. 이 오류가 종료의 직접 원인이라는 근거는 약합니다.")
            po = wp.get("pcie_other", 0)
            if po and po / n_sd >= 0.5:
                sc.add("pcie_device", 2.5 * po / n_sd, "time", "종료 직전 10분 안에 다른 PCIe 장치 오류가 반복해서 기록됨")
                evidence.append(f"종료 {n_sd}회 중 {po}회는 직전 10분 안에 GPU 슬롯 외 PCIe 장치 오류가 기록됐습니다.")
                sd_link = True
            for cat, hyp, label in (("display", "gpu_driver", "그래픽 드라이버 오류"), ("storage", "storage", "디스크 오류"),
                                    ("memory", "memory", "메모리 오류"), ("thermal", "thermal", "CPU 열·전력 제한"),
                                    ("cpu_hw", "cpu_hw", "하드웨어 오류(WHEA)")):
                c = wp.get(cat, 0)
                if c and c / n_sd >= 0.5:
                    sc.add(hyp, 2.0 * c / n_sd, "time", f"종료 직전 10분 안에 {label} 기록이 반복됨")
                    evidence.append(f"종료 {n_sd}회 중 {c}회는 직전 10분 안에 {label} 기록이 있었습니다.")
                    sd_link = True
            kinds_d = ss.get("kinds") or {}
            if ss.get("noPrecursor", 0) / n_sd >= 0.7 and (n_cut + kinds_d.get("power-button", 0)) / n_sd >= 0.5:
                sc.add("power", 2.0, "evtx", "종료 직전에 남은 오류 기록 없이 전원이 끊긴 경우가 다수")
                sc.add("thermal", 0.8, "evtx", "오류 기록 없이 갑자기 꺼지는 패턴은 과열 보호 종료에서도 나타남")
                sc.add("cpu_hw", 1.5, "evtx", "오류 기록 없이 갑자기 꺼지는 패턴은 CPU·메인보드 하드웨어 불량에서도 나타남(전원공급장치와 로그만으로 구분 불가)")
                evidence.append("종료 대부분이 직전 오류 기록 없이 갑자기 꺼졌습니다(전원 공급·과열 보호 종료에서 흔한 형태).")
            if ss.get("uptimeConsistent") and ss.get("medianUptimeMin"):
                sc.add("thermal", 1.0, "evtx", "일정한 가동 시간 뒤에 반복해서 꺼짐")
                sc.add("power", 0.6, "evtx", None)
                evidence.append(f"가동 시간 중앙값 약 {ss['medianUptimeMin']:g}분으로 비슷한 시점에 반복해서 꺼집니다(열·부하가 쌓이는 패턴일 수 있음).")
            hrs = ss.get("hourKst") or []
            if n_sd >= 4 and len(hrs) == 24:
                best = max(range(24), key=lambda h: hrs[h] + hrs[(h + 1) % 24])
                conc = (hrs[best] + hrs[(best + 1) % 24]) / n_sd
                if conc >= 0.6:
                    evidence.append(f"종료의 {conc*100:.0f}%가 한국 시간 {best}시~{(best + 2) % 24}시 사이에 몰려 있습니다. 그 시간대에 실행되는 작업·예약 작업을 확인해 보세요.")

    # ── 시간 정합: 덤프/로그 크래시가 오류 폭주 구간과 겹치는가 ──────────
    windows = []
    for w in gpu_storms + [s for s in storms if s not in gpu_storms]:
        for b in w.get("bursts", []):
            s0, e0 = _dt(b.get("start")), _dt(b.get("end"))
            if s0 and e0:
                windows.append((s0 - BURST_LEAD, e0 + BURST_TAIL))

    def _linked(times):
        return [t for t in times if t.tzinfo is not None and any(a <= t <= b for a, b in windows)] if windows else []

    linked = _linked(dump_times) + _linked(log_crashes)
    time_linked = bool(linked) or sd_link
    overlap_window = bool(log_start and log_end and dump_times and
                          any(log_start - timedelta(minutes=5) <= t <= log_end + timedelta(minutes=5) for t in dump_times))
    if storms and dump_times and log_start and log_end:
        if linked:
            evidence.append(f"덤프·로그 크래시 {len(linked)}건이 PCIe 오류 폭주 구간 전후 10분 안에 있습니다 — 폭주와 크래시가 시간상 연결됩니다.")
            for hyp in ("gpu_link", "pcie_device"):
                if hyp in sc.score:
                    sc.add(hyp, 1.5, "time", "크래시 시각이 오류 폭주 구간과 겹침")
        elif sd_link:
            pass
        elif not overlap_window:
            last_dump = max(dump_times)
            gap = log_start - last_dump
            rel = ("이후" if gap.total_seconds() > 0 else "이전")
            days = abs(gap.total_seconds()) / 86400
            evidence.append(
                f"이벤트 로그 기록({_fmt(log_start)} ~ {_fmt(log_end)})은 가장 늦은 덤프({_fmt(last_dump)})보다 약 {days:.1f}일 {rel}입니다. "
                "같은 슬롯의 링크 문제가 이후에도 지속된다는 근거이지, 각 크래시 직전에 오류 폭주가 있었다는 직접 근거는 아닙니다.")
            next_evidence.append("다음 크래시 직후 이벤트 로그(.evtx)를 다시 내보내 올려 주세요. 크래시 직전에 PCIe 오류가 폭주했는지 확인되면 원인을 확정 수준으로 좁힐 수 있습니다.")
        else:
            evidence.append("이벤트 로그 기간 안에 덤프 크래시가 있으나 PCIe 오류 폭주 구간과는 10분 이상 떨어져 있습니다.")
    if not storms and dump_times and log_start and log_end and not overlap_window:
        # PCIe 폭주가 없어도, 덤프와 이벤트 로그가 서로 다른 기간이면 같은 사건으로 엮어 말하지 않는다.
        evidence.append(
            f"덤프 크래시 시각({_fmt(min(dump_times))}{'' if len(dump_times) == 1 else ' ~ ' + _fmt(max(dump_times))})이 "
            f"이벤트 로그 기록 기간({_fmt(log_start)} ~ {_fmt(log_end)}) 밖입니다. 두 자료가 같은 사건이 아닐 수 있어, "
            "이벤트 로그에서 나온 근거를 이 덤프의 원인으로 직접 연결하지는 않았습니다.")
        next_evidence.append("덤프가 만들어진 시점 전후(앞뒤 하루 정도)의 시스템 이벤트 로그(.evtx)를 내보내 함께 올려 주세요. 같은 시각의 기록이 있어야 덤프와 로그를 엮어 판단할 수 있습니다.")
    if persistent:
        for hyp in ("gpu_link", "gpu_hw", "cpu_slot", "pcie_device", "power", "memory"):
            if sc.score.get(hyp):
                sc.add(hyp, 0.5, "uptime", "부팅 직후에도 크래시가 재현됨(누적형이 아닌 지속 조건형)")

    if evtx and evtx.get("totalEvents", 0) >= 50 and evtx.get("distinctProviders") == 1:
        next_evidence.append(
            "이 이벤트 로그에는 한 종류의 제공자 기록만 들어 있어 필터링해서 내보낸 것으로 보입니다. "
            "PC가 꺼진 기록(Kernel-Power 41, EventLog 6008)과 오류 시각을 대조하려면, 시스템 로그 전체를 최근 1~2주 범위로 내보내 올려 주세요.")

    if evtx is None and display_n:
        next_evidence.append("이벤트 로그(.evtx)를 함께 올리면 PCIe 링크 오류 여부를 확인해 하드웨어 문제와 드라이버 문제를 가릴 수 있습니다.")
    if n == 1:
        next_evidence.append("같은 증상 때의 덤프를 3개 이상 올리면 반복되는 패턴을 더 신뢰할 수 있습니다.")
    if evtx and not n:
        next_evidence.append("같은 증상 때 생성된 덤프(.dmp)를 함께 올리면 크래시 종류까지 엮어 판단합니다.")

    # ── 부품 교체·검사 결과, HWiNFO 기록, CPU·보드 모델 ─────────────────
    sym_d = symptoms if isinstance(symptoms, dict) else {}
    po_ans = power_off_checks.normalize(sym_d.get("powerOff"))
    po_steps: list = []
    po_sig = power_off_checks.apply(sc, po_ans, evidence, po_steps)
    swaps = part_swaps.normalize(sym_d.get("swaps"))
    extra_limits = part_swaps.apply(sc, swaps, evtx, dumps, evidence, next_evidence)
    hwinfo = hwinfo_logs.apply(sc, hwinfo_logs.normalize(sym_d.get("hwinfo")), evtx, evidence, extra_limits)
    similar_cases = case_library.match(evtx, hwinfo, swaps)
    for m in similar_cases:
        evidence.append(case_library.evidence_line(m))
    cpu_model, board_model = cpu_known_issues.models(hardware, symptoms)
    known = cpu_known_issues.check(cpu_model, board_model) if (cpu_model or board_model) else None
    for it in (known or {}).get("issues", []):
        evidence.append(f"CPU 알려진 문제: {cpu_model} → {it['title']}")
        if it["signal"] in ("cpu", "both") and sc.score.get("cpu_hw", 0) > 0:
            sc.add("cpu_hw", 1.0, "known", f"제조사가 인정한 결함이 있는 CPU 모델({it['title']})")
    for t in (known or {}).get("notes", []):
        evidence.append("모델 확인: " + t)
    if (((evtx or {}).get("shutdownSummary") or {}).get("kinds") or {}).get("power-cut") and not any("HWiNFO 기록이 끊긴 시각" in t for t in extra_limits):
        extra_limits.append("블루스크린 없이 전원이 끊기면 직전 기록이 디스크에 남지 않습니다. 이벤트 로그의 종료 시각과 부팅 후 경과 시간은 추정값이며 실제보다 이를(짧을) 수 있습니다.")
    swap_view = {
        "swaps": [{"part": x["part"], "result": x["result"], "date": x["date"].isoformat() if x["date"] else None} for x in swaps],
        "knownIssues": known, "hwinfoSummary": hwinfo, "similarCases": similar_cases,
        "powerOffFollowup": power_off_checks.followup(evtx, symptoms, po_ans),
    }
    bios_warn = power_off_checks.bios_risk(evtx, symptoms, po_ans)

    def _finish(v: dict) -> dict:
        # BIOS 업데이트 안내는 꺼짐 근거가 있으면 안전하게 바꾼 뒤 설명 계층을 붙인다(요약 카드도 바뀐 단계를 쓰게).
        if bios_warn:
            power_off_checks.guard_bios(v, bios_warn)
        out = crash_insights.derive(v, all_dumps, evtx, hardware, symptoms, sc, STEPS, HYPOTHESES)
        if bios_warn:
            for hh in out.get("hardwareHypotheses") or []:
                hh["evidenceChecklist"] = [c for c in hh.get("evidenceChecklist") or [] if c.get("id") != "cpu_bios_new"]
            card = out.get("summaryCard")
            if isinstance(card, dict):
                card["warnings"] = ["⚠ " + bios_warn] + list(card.get("warnings") or [])
        return out

    # ── 순위·확신도 ──────────────────────────────────────────────────
    # 증상(사람의 말)만으로 점수를 받은 가설은 순위에서 제외한다. 증상은 근거가 있는 가설의 가중치만 조정한다.
    ranked = sorted(((h, v) for h, v in sc.score.items() if sc.sources[h] - {"symptom"}), key=lambda kv: -kv[1])
    total = sum(v for _, v in ranked) or 1.0
    # 교체·검사 체크리스트는 '해 볼 것' 안내라 진단이 아니므로, 근거 있는 후보가 없으면 증상 점수로라도 순서를 정해 보여 준다.
    swap_checklist = part_swaps.suggest(swaps, ranked or sorted(sc.score.items(), key=lambda kv: -kv[1]))
    limitations = [
        ("덤프는 헤더(버그체크 코드·매개변수)·드라이버 목록과 호출 스택(모듈 이미지로 복원하거나 스택에 남은 값을 훑은 결과)을 읽었습니다. WinDbg !analyze의 전체 규칙을 쓴 것은 아니라 원인 드라이버 판정은 후보 수준입니다."
         if stack_dumps else
         "덤프는 헤더(버그체크 코드·매개변수)와 드라이버 목록만 읽었고, 호출 스택 기반의 원인 드라이버 분석(WinDbg !analyze)은 하지 않았습니다."),
        "이벤트 로그에 포함된 기간 밖의 상황은 알 수 없습니다.",
        "점수는 규칙 기반 추정치이며 부품 고장 확률이 아닙니다. 교차 테스트로 확인하세요.",
    ] + extra_limits

    if not ranked or ranked[0][1] < 1.0:
        return _finish({
            "headline": "업로드한 자료만으로는 뚜렷한 원인 패턴이 확인되지 않았습니다.", "level": "info", "confidence": "낮음",
            "causes": [], "steps": ["같은 증상이 반복될 때 새로 생긴 덤프와 이벤트 로그를 함께 올려 비교하세요."] + (STEPS_CRITICAL_PROCESS if ef_dumps else []),
            "evidence": evidence, "limitations": limitations, "guides": [], "nextEvidence": next_evidence,
            "timeline": _sorted_timeline(timeline), "scores": [], "timeLinked": time_linked,
            "hardwareSummary": (hardware or {}).get("summary"),
            "context": {"dumpCount": n, "cpuCount": cpu_count, "hasEvtx": bool(evtx), "hasHardware": bool(hardware), "hasSymptoms": bool(sym_types), "hasSwaps": bool(swaps)},
            "swapChecklist": swap_checklist,
            **swap_view,
        })

    top, top_score = ranked[0]
    share = top_score / total
    srcs = sc.sources[top]
    cross = len(srcs & {"dump", "evtx", "time", "hw", "swap"}) >= 2
    if cross and share >= 0.3 and time_linked:
        confidence = "높음"
    elif (cross and share >= 0.3) or (share >= 0.4 and top_score >= 4.0):
        confidence = "중간"
    else:
        confidence = "낮음"
    # 같은 출처만으로는 '높음'을 주지 않는다.
    level = "critical" if (confidence == "높음" or top_score >= 6.0 and top in ("gpu_link", "cpu_hw", "pcie_device")) else ("warning" if top_score >= 2.5 else "info")

    def _like(s):
        r = s / total
        return "높음" if r >= 0.35 else ("중간" if r >= 0.15 else "낮음")

    causes = []
    for hyp, s in ranked[:5]:
        reasons = list(sc.reasons[hyp])
        if not reasons:
            reasons = ["관련 신호가 약하게 확인됨"]
        causes.append({"title": HYPOTHESES[hyp], "likelihood": _like(s), "reasons": reasons[:4]})

    # 확정 표현은 '높음', 또는 두 출처가 맞물리고 시각도 겹칠 때만 쓴다.
    idx = 0 if (confidence == "높음" or (confidence == "중간" and cross and time_linked)) else 1
    headline = HEADLINES[top][idx]
    psu_tried = any(x["part"] == "psu" for x in swaps)
    ambiguous_power = top == "power" and not psu_tried and any(h == "cpu_hw" and v / total >= 0.2 for h, v in ranked[1:3])
    if ambiguous_power:
        # 같은 증거(전원이 끊긴 종료)가 PSU와 CPU·메인보드 모두와 맞는다. 하나로 단정하지 않는다.
        headline = ("블루스크린 없이 전원이 끊기는 종료가 반복됩니다. 이 기록만으로는 전원공급장치와 CPU·메인보드를 구분할 수 없어, "
                    "교차 테스트(다른 파워·다른 CPU/보드)로 가려야 합니다.")
    if top == "gpu_driver" and display_n < 2:
        # "반복되고 있습니다"는 같은 오류가 2건 이상일 때만 쓸 수 있는 표현이다.
        headline = headline.replace("가 반복되고 있으며", "가 확인되었으며").replace("가 반복되고 있습니다", "가 확인되었습니다(덤프 1건)")
    if top == "gpu_link" and cross and not time_linked and dump_times and log_start:
        headline += " (로그 기록 시각이 크래시와 겹치지 않아 확정 수준은 아닙니다.)"

    steps = list(STEPS.get(top, []))
    excluded = part_swaps.excluded(swaps)
    cvb = cpu_board.assess(dumps, evtx, swaps, known, hwinfo, [h for h, _ in ranked[:3]], po_sig)
    if excluded and top in ("cpu_hw", "power_ext"):
        # 교체·검사로 다른 부품을 걸러 낸 뒤 남은 후보를 그대로 말한다. CPU·메인보드는 둘 중 어느 쪽인지 따로 가린다.
        repeated = {x["part"] for x in swaps if x.get("result") == "repeated"}
        ext_left = [name for key, name in (("outlet", "콘센트·멀티탭·전원 케이블"), ("panel", "케이스 전원 버튼 배선")) if key not in repeated]
        remaining = "CPU·메인보드" + (f"와 파워 바깥쪽 전원({'·'.join(ext_left)})" if ext_left else "")
        headline = f"교체·검사로 확인한 부품({', '.join(excluded)})을 빼도 증상이 반복됩니다. 남은 후보는 {remaining}입니다."
        if cvb:
            headline += " " + cvb["text"].split(" 교차 테스트 전의")[0]
        steps = (STEPS["power_ext"][:2] + cpu_board.TESTS) if top == "power_ext" else (cpu_board.TESTS[:3] + STEPS["power_ext"][:2] + cpu_board.TESTS[3:])
    elif top == "cpu_hw" and cvb:
        steps = steps + [t for t in cpu_board.TESTS if t not in steps]
    if po_steps:
        # 추가 문진 답에서 나온 맞춤 점검을 맨 앞에 둔다(가장 구체적인 단서).
        steps = po_steps + [t for t in steps if t not in po_steps]
    seen = set(steps)
    if ambiguous_power:
        cross = STEPS["cpu_hw"][-1]   # 헤드라인이 교차 테스트를 안내하므로 그 단계를 반드시 목록에 넣는다
        if cross not in seen:
            steps.append(f"[함께 확인 · {HYPOTHESES['cpu_hw']}] {cross}")
            seen.add(cross)
    if ef_dumps:
        for t in STEPS_CRITICAL_PROCESS:
            if t not in seen:
                steps.append(f"[핵심 프로세스 종료 점검] {t}")
                seen.add(t)
    for hyp, s in ranked[1:4]:
        if s / total >= 0.2 and STEPS.get(hyp):
            extra = STEPS[hyp][0]
            if extra not in seen:
                steps.append(f"[함께 확인 · {HYPOTHESES[hyp]}] {extra}")
                seen.add(extra)
    steps = drop_answered_steps(steps, swaps)
    guides = []
    for hyp, _ in ranked[:3]:
        for g in GUIDES.get(hyp, []):
            if g not in guides:
                guides.append(g)

    return _finish({
        "headline": headline, "level": level, "confidence": confidence,
        "causes": causes, "steps": steps, "evidence": evidence,
        "limitations": limitations, "guides": guides[:4], "nextEvidence": next_evidence,
        "timeline": _sorted_timeline(timeline),
        "scores": [{"key": h, "title": HYPOTHESES[h], "score": round(s, 1), "share": round(s / total * 100)} for h, s in ranked[:6] if round(s / total * 100) >= 1],
        "timeLinked": time_linked,
        "hardwareSummary": (hardware or {}).get("summary"),
        "cpuVsBoard": cvb, "swapChecklist": swap_checklist,
        "serviceAdvice": service_advice.advise(ranked, confidence, swaps, cvb, symptoms, evtx, hwinfo, dumps),
            "context": {"dumpCount": n, "cpuCount": cpu_count, "hasEvtx": bool(evtx), "hasHardware": bool(hardware), "hasSymptoms": bool(sym_types), "hasSwaps": bool(swaps)},
            **swap_view,
    })


def _sorted_timeline(items):
    def key(x):
        t = _dt(x["time"])
        return t.timestamp() if t else 0
    return sorted(items, key=key)
