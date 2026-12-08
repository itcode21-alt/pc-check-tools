@echo off
rem itsvc.co.kr log collector (read-only). Generated from assets/collect-pc-logs.ps1 by scripts/build-collect-bat.mjs - do not edit by hand.
rem Collects System/Application event logs, minidumps and a hardware summary into a Desktop folder,
rem then opens the folder and https://itsvc.co.kr/minidump-analyzer.html . Nothing is sent over the internet.
chcp 65001 >nul
set "ITSVC_DESK="
set "ITSVC_ARG=x%~1"
if /i "%ITSVC_ARG:~0,6%"=="xdesk=" set "ITSVC_DESK=%ITSVC_ARG:~6%"
net session >nul 2>&1
if %errorlevel%==0 goto run
rem Re-launch as administrator and pass this user's Desktop path; if declined, continue without admin rights.
powershell -NoProfile -Command "try { $d=[Environment]::GetFolderPath('Desktop'); Start-Process -FilePath '%~f0' -ArgumentList ('\"desk=' + $d + '\"') -Verb RunAs -ErrorAction Stop; exit 0 } catch { exit 1 }"
if %errorlevel%==0 exit /b
:run
powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText('%~f0',[Text.Encoding]::UTF8); $i=$s.IndexOf('#PS'+'-START'); & ([ScriptBlock]::Create($s.Substring($i))) -Pause -DesktopDir $env:ITSVC_DESK"
exit /b

#PS-START
# itsvc.co.kr 진단 수집 스크립트 (읽기 전용)
#
# 하는 일: 이 PC의 시스템 이벤트 로그, 미니덤프, 하드웨어 요약을 바탕화면의 폴더 하나로 모읍니다.
# 하지 않는 일: 인터넷으로 아무것도 전송하지 않고, 설정을 바꾸거나 파일을 삭제하지 않습니다.
# 끝나면 결과 폴더와 https://itsvc.co.kr/minidump-analyzer.html 이 열립니다. 폴더를 통째로 끌어다 놓으면 원인 분석을 받을 수 있습니다.
#
# 실행(가장 쉬움): itsvc-collect-logs.bat 을 더블클릭 → 권한 확인 창에서 "예".
#   (.bat 은 이 파일 내용을 그대로 담고 있습니다. scripts/build-collect-bat.mjs 가 이 파일로 만듭니다.)
# 직접 실행: 관리자 권한 PowerShell에서
#   powershell -NoProfile -ExecutionPolicy Bypass -File .\collect-pc-logs.ps1
# 옵션: -Days 14 (로그 기간, 기본 14일)  -OutDir "D:\수집" (저장 위치)  -Zip (보관용 압축도 만듦)  -NoOpen (폴더·분석 페이지를 열지 않음)
#
# 수집하지 않는 정보: 컴퓨터 이름, 사용자 이름, 시리얼 번호, MAC 주소, 개인 파일 내용, 브라우저 기록.
param(
    [int]$Days = 14,
    [string]$OutDir = "",
    [string]$DesktopDir = "",   # .bat 이 관리자 권한으로 다시 실행될 때 원래 사용자의 바탕화면 경로를 넘긴다
    [switch]$Zip,
    [switch]$NoZip,             # 예전 옵션(지금은 기본이 압축 안 함). 호환을 위해 남겨 둔다.
    [switch]$NoOpen,
    [switch]$Pause              # 끝난 뒤 창을 바로 닫지 않는다(.bat 더블클릭 실행용)
)

$ErrorActionPreference = 'Continue'
$notes = New-Object System.Collections.Generic.List[string]
function Note($m) { $notes.Add($m); Write-Host "  ! $m" -ForegroundColor Yellow }
function Step($m) { Write-Host "[..] $m" -ForegroundColor Cyan }

$isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if (-not $isAdmin) { Note "관리자 권한이 아닙니다. 미니덤프 복사와 디스크 SMART 상세가 빠질 수 있습니다. 관리자 권한으로 다시 실행하면 더 정확합니다(.bat 파일이면 권한 확인 창에서 '예')." }

$stamp = Get-Date -Format 'yyyyMMdd-HHmm'
if (-not $OutDir) {
    $desk = if ($DesktopDir -and (Test-Path -LiteralPath $DesktopDir -PathType Container)) { $DesktopDir } else { [Environment]::GetFolderPath('Desktop') }
    $OutDir = Join-Path $desk "itsvc-collect-$stamp"
}
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
Write-Host "저장 위치: $OutDir"

# ── 1) 시스템 이벤트 로그: 필터 없이 기간만 지정해 통째로 내보낸다 ──────────────
Step "시스템 이벤트 로그 내보내기 (최근 $Days 일)"
$evtxPath = Join-Path $OutDir 'System.evtx'
try {
    $ms = [int64]$Days * 24 * 60 * 60 * 1000
    & wevtutil.exe epl System "$evtxPath" "/q:*[System[TimeCreated[timediff(@SystemTime) <= $ms]]]" /ow:true 2>&1 | Out-Null
    if (-not (Test-Path $evtxPath)) { Note "System.evtx 를 만들지 못했습니다." }
} catch { Note "이벤트 로그 내보내기 실패: $($_.Exception.Message)" }

# Application Error 1000·Hang 1002·.NET 1026처럼 프로그램 충돌은 System 로그만으로
# 원인을 놓칠 수 있으므로 Application 로그도 같은 기간에 함께 내보낸다.
Step "응용 프로그램 이벤트 로그 내보내기 (최근 $Days 일)"
$appEvtxPath = Join-Path $OutDir 'Application.evtx'
try {
    & wevtutil.exe epl Application "$appEvtxPath" "/q:*[System[TimeCreated[timediff(@SystemTime) <= $ms]]]" /ow:true 2>&1 | Out-Null
    if (-not (Test-Path $appEvtxPath)) { Note "Application.evtx 를 만들지 못했습니다." }
} catch { Note "Application.evtx 내보내기 실패: $($_.Exception.Message)" }

# ── 2) 미니덤프 복사(최근 10개) ──────────────────────────────────────────────
Step "미니덤프 복사"
$dumpCount = 0; $newestDump = $null
try {
    $dumpDir = Join-Path $env:SystemRoot 'Minidump'
    if (Test-Path $dumpDir) {
        $dumps = Get-ChildItem $dumpDir -Filter *.dmp -ErrorAction Stop | Sort-Object LastWriteTime -Descending | Select-Object -First 10
        $dumpCount = @($dumps).Count
        if ($dumpCount -gt 0) {
            $dest = Join-Path $OutDir 'Minidump'
            New-Item -ItemType Directory -Force -Path $dest | Out-Null
            foreach ($d in $dumps) { Copy-Item $d.FullName $dest -ErrorAction SilentlyContinue }
            $newestDump = $dumps[0].LastWriteTime.ToString('s')
        }
    } else { Note "Minidump 폴더가 없습니다(덤프 생성이 꺼져 있거나 블루스크린이 없었을 수 있습니다)." }
} catch { Note "미니덤프를 읽지 못했습니다(관리자 권한 필요): $($_.Exception.Message)" }

# ── 3) 하드웨어 요약(JSON) ──────────────────────────────────────────────────
Step "하드웨어 정보 수집"
$hw = [ordered]@{ schema = 'itsvc-collect-v1'; collectedAt = (Get-Date).ToUniversalTime().ToString('s') + 'Z'; days = $Days; isAdmin = $isAdmin }

try {
    $os = Get-CimInstance Win32_OperatingSystem
    $hw.os = [ordered]@{ caption = $os.Caption; build = $os.BuildNumber; version = $os.Version
        lastBoot = $os.LastBootUpTime.ToUniversalTime().ToString('s') + 'Z'
        uptimeHours = [math]::Round(((Get-Date) - $os.LastBootUpTime).TotalHours, 1) }
} catch { Note "OS 정보 실패" }

try {
    $bios = Get-CimInstance Win32_BIOS; $bb = Get-CimInstance Win32_BaseBoard
    $hw.board = [ordered]@{ manufacturer = $bb.Manufacturer; product = $bb.Product }
    $hw.bios = [ordered]@{ vendor = $bios.Manufacturer; version = $bios.SMBIOSBIOSVersion
        date = if ($bios.ReleaseDate) { $bios.ReleaseDate.ToString('yyyy-MM-dd') } else { $null } }
} catch { Note "메인보드/BIOS 정보 실패" }

try {
    $hw.cpu = @(Get-CimInstance Win32_Processor | ForEach-Object { [ordered]@{ name = $_.Name.Trim(); cores = $_.NumberOfCores; threads = $_.NumberOfLogicalProcessors; maxMHz = $_.MaxClockSpeed } })
} catch { Note "CPU 정보 실패" }

try {
    $hw.memory = @(Get-CimInstance Win32_PhysicalMemory | ForEach-Object {
        [ordered]@{ capacityGB = [math]::Round($_.Capacity / 1GB, 0); speed = $_.Speed; configuredSpeed = $_.ConfiguredClockSpeed
            smbiosType = $_.SMBIOSMemoryType; manufacturer = ($_.Manufacturer | Out-String).Trim(); slot = $_.DeviceLocator } })
} catch { Note "메모리 정보 실패" }

# 그래픽카드: PCIe 링크 폭·속도까지 읽는다(x16 슬롯이 x8/x4로 잡히면 접촉·라이저 문제의 직접 증거)
try {
    $hw.gpu = @(Get-PnpDevice -Class Display -ErrorAction Stop | Where-Object { $_.Status -eq 'OK' } | ForEach-Object {
        $id = $_.InstanceId
        $prop = { param($k) (Get-PnpDeviceProperty -InstanceId $id -KeyName $k -ErrorAction SilentlyContinue).Data }
        $drv = Get-CimInstance Win32_VideoController | Where-Object { $_.PNPDeviceID -eq $id } | Select-Object -First 1
        [ordered]@{ name = $_.FriendlyName
            driverVersion = $drv.DriverVersion
            driverDate = if ($drv.DriverDate) { $drv.DriverDate.ToString('yyyy-MM-dd') } else { $null }
            link = [ordered]@{
                currentSpeed = & $prop 'DEVPKEY_PciDevice_CurrentLinkSpeed'
                maxSpeed = & $prop 'DEVPKEY_PciDevice_MaxLinkSpeed'
                currentWidth = & $prop 'DEVPKEY_PciDevice_CurrentLinkWidth'
                maxWidth = & $prop 'DEVPKEY_PciDevice_MaxLinkWidth' } } })
} catch { Note "그래픽 정보 실패" }

# 디스크: 상태 + (관리자 권한이면) 신뢰성 카운터
try {
    $hw.disks = @(Get-PhysicalDisk -ErrorAction Stop | ForEach-Object {
        $rel = $_ | Get-StorageReliabilityCounter -ErrorAction SilentlyContinue
        $letters = @(Get-Partition -DiskNumber $_.DeviceId -ErrorAction SilentlyContinue | Where-Object DriveLetter | ForEach-Object { "$($_.DriveLetter):" })
        [ordered]@{ diskNumber = $_.DeviceId; drives = $letters; model = $_.FriendlyName; mediaType = "$($_.MediaType)"; busType = "$($_.BusType)"
            health = "$($_.HealthStatus)"; operational = "$($_.OperationalStatus)"; sizeGB = [math]::Round($_.Size / 1GB, 0)
            wear = $rel.Wear; temperature = $rel.Temperature; powerOnHours = $rel.PowerOnHours
            readErrorsUncorrected = $rel.ReadErrorsUncorrected; writeErrorsUncorrected = $rel.WriteErrorsUncorrected
            readLatencyMax = $rel.ReadLatencyMax; writeLatencyMax = $rel.WriteLatencyMax; flushLatencyMax = $rel.FlushLatencyMax } })
    if (@($hw.disks | Where-Object { $null -ne $_.wear -or $null -ne $_.temperature }).Count -eq 0) { Note "디스크 SMART 상세(마모율·온도)를 읽지 못했습니다. 관리자 권한에서만 읽히는 경우가 많습니다." }
} catch { Note "디스크 정보 실패" }
try {
    $hw.volumes = @(Get-Volume -ErrorAction Stop | Where-Object DriveLetter | ForEach-Object {
        [ordered]@{ drive = "$($_.DriveLetter):"; sizeGB = [math]::Round($_.Size / 1GB, 1); freeGB = [math]::Round($_.SizeRemaining / 1GB, 1) } })
} catch { Note "드라이브 여유 공간 정보 실패" }
# 저장장치 관련 이벤트 로그 집계(최근 30일, 종류·횟수만)
$evList = @()
$eventsOk = $true
try {
    $since = (Get-Date).AddDays(-30).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ss.000Z')
    $xpath = "*[System[TimeCreated[@SystemTime>='$since'] and ((Provider[@Name='disk'] and (EventID=7 or EventID=9 or EventID=11 or EventID=51 or EventID=52 or EventID=153 or EventID=154 or EventID=157)) or (Provider[@Name='stornvme'] and (EventID=11 or EventID=129)) or (Provider[@Name='storahci'] and EventID=129) or ((Provider[@Name='Ntfs'] or Provider[@Name='Microsoft-Windows-Ntfs']) and (EventID=50 or EventID=55 or EventID=57 or EventID=140)))]]"
    $evList = @(Get-WinEvent -LogName System -FilterXPath $xpath -MaxEvents 3000 -ErrorAction Stop | Group-Object { "$($_.ProviderName)|$($_.Id)|" + [regex]::Match("$($_.Message)", 'Harddisk(\d+)').Groups[1].Value } | ForEach-Object {
        $p = $_.Name -split '\|'
        [pscustomobject]@{ provider = $p[0]; id = [int]$p[1]; disk = $p[2]; count = $_.Count; last = $_.Group[0].TimeCreated.ToString('yyyy-MM-dd') }
    })
} catch { if ($_.FullyQualifiedErrorId -notlike 'NoMatchingEventsFound*') { $eventsOk = $false } }
$hw.events = @($evList); $hw.eventsChecked = $eventsOk
if (-not $eventsOk) { Note "저장장치 관련 이벤트 로그를 읽지 못했습니다." }

# 전원/덤프 설정
try {
    $aspm = (& powercfg.exe /q SCHEME_CURRENT SUB_PCIEXPRESS ASPM 2>$null | Select-String -Pattern '0x[0-9a-fA-F]{8}' -AllMatches).Matches | ForEach-Object { [Convert]::ToInt32($_.Value, 16) }
    $plan = (& powercfg.exe /getactivescheme 2>$null) -replace '^.*\((.*)\).*$', '$1'
    $hb = (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Session Manager\Power' -ErrorAction SilentlyContinue).HiberbootEnabled
    $hw.power = [ordered]@{ plan = $plan; aspmAC = if ($aspm.Count -ge 1) { $aspm[-2] } else { $null }; aspmDC = if ($aspm.Count -ge 1) { $aspm[-1] } else { $null }; fastStartup = $hb }
} catch { Note "전원 설정 실패" }
try {
    $cc = Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\CrashControl' -ErrorAction Stop
    $hw.crashControl = [ordered]@{ dumpType = $cc.CrashDumpEnabled; autoReboot = $cc.AutoReboot; minidumpCount = $dumpCount; newestMinidump = $newestDump }
} catch { Note "덤프 설정 실패" }

$hw.notes = @($notes)
$json = $hw | ConvertTo-Json -Depth 6
[System.IO.File]::WriteAllText((Join-Path $OutDir 'hardware.json'), $json, (New-Object System.Text.UTF8Encoding($false)))

@"
itsvc.co.kr 수집 결과 ($stamp)
- System.evtx    : 시스템 이벤트 로그(최근 $Days 일, 필터 없음)
- Application.evtx: 응용 프로그램 이벤트 로그(최근 $Days 일, 필터 없음)
- Minidump\      : 블루스크린 덤프 $dumpCount 개
- hardware.json  : 하드웨어 요약(컴퓨터 이름·사용자 이름·시리얼·MAC 미포함)
올리는 방법: https://itsvc.co.kr/minidump-analyzer.html 을 열고 이 폴더를 통째로 끌어다 놓거나 '수집 결과 폴더 선택'으로 고르세요.
(함께 들어 있는 '분석 페이지 열기' 바로가기를 더블클릭해도 됩니다.)
HWiNFO 센서 기록(.csv)이 있으면 이 폴더에 복사해 넣고 폴더째 올리세요. 꺼지거나 멈춘 순간의 온도·전압·전력을 함께 봅니다.
"@ | Set-Content -Path (Join-Path $OutDir 'README.txt') -Encoding UTF8

# 분석 페이지 바로가기(.url). 업로드 화면은 이 파일을 분석 대상이 아니라 조용히 건너뛴다.
$leaf = Split-Path -Leaf $OutDir
$page = "https://itsvc.co.kr/minidump-analyzer.html#collected=$leaf"
try { "[InternetShortcut]`r`nURL=$page`r`n" | Set-Content -Path (Join-Path $OutDir '분석 페이지 열기.url') -Encoding ASCII } catch {}

# ── 4) 압축(선택) ────────────────────────────────────────────────────────────
# 분석 페이지는 압축 파일을 받지 않으므로 기본으로 만들지 않는다. 보관·전달용이 필요하면 -Zip.
if ($Zip -and -not $NoZip) {
    try { Compress-Archive -Path (Join-Path $OutDir '*') -DestinationPath "$OutDir.zip" -Force; Write-Host "압축: $OutDir.zip" } catch { Note "압축 실패: $($_.Exception.Message)" }
}
Write-Host "`n완료. 결과 폴더: $OutDir" -ForegroundColor Green
if ($notes.Count) { Write-Host "참고 사항 $($notes.Count)건은 hardware.json 의 notes 에 기록했습니다." -ForegroundColor Yellow }
Write-Host ''
Write-Host '다음 단계: 열린 분석 페이지에 이 폴더를 통째로 끌어다 놓으세요.' -ForegroundColor Cyan
Write-Host '          (페이지가 안 열리면 폴더 안의 "분석 페이지 열기"를 더블클릭하세요.)'
Write-Host '          HWiNFO 센서 기록(.csv)이 있으면 이 폴더에 넣고 같이 올리세요.'
if (-not $NoOpen) {
    try { Start-Process explorer.exe $OutDir } catch {}
    try { Start-Process $page } catch {}
}
if ($Pause) { Write-Host ''; Read-Host '엔터를 누르면 이 창이 닫힙니다' | Out-Null }
