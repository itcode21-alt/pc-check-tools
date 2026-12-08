// assets/collect-pc-logs.ps1 → assets/itsvc-collect-logs.bat
//
// 로그 수집을 디스크 건강 점검(itsvc-disk-check.bat)처럼 "내려받아 더블클릭"으로 끝내기 위한 .bat을 만든다.
// .bat 앞부분은 관리자 권한으로 다시 실행하고(원래 사용자의 바탕화면 경로를 넘김), 뒷부분(#PS-START 아래)에
// 담은 .ps1 내용을 PowerShell로 실행한다. 두 파일의 내용이 어긋나지 않도록 .bat은 손으로 고치지 말고 이 스크립트로 만든다.
// scripts/check-derived-freshness.mjs가 커밋 전에 일치 여부를 검사한다.
//
// 사용법
//   node scripts/build-collect-bat.mjs            assets/itsvc-collect-logs.bat을 다시 만든다
//   node scripts/build-collect-bat.mjs --out X    다른 경로에 만든다(검사용)
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const outIdx = args.indexOf("--out");
const out = outIdx >= 0 ? args[outIdx + 1] : join(root, "assets/itsvc-collect-logs.bat");

export function buildCollectBat() {
  const ps = readFileSync(join(root, "assets/collect-pc-logs.ps1"), "utf8").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  // cmd.exe가 읽는 앞부분은 ASCII만 쓴다(chcp 65001 전에 읽히는 줄이 있어서).
  const head = [
    "@echo off",
    "rem itsvc.co.kr log collector (read-only). Generated from assets/collect-pc-logs.ps1 by scripts/build-collect-bat.mjs - do not edit by hand.",
    "rem Collects System/Application event logs, minidumps and a hardware summary into a Desktop folder,",
    "rem then opens the folder and https://itsvc.co.kr/minidump-analyzer.html . Nothing is sent over the internet.",
    "chcp 65001 >nul",
    'set "ITSVC_DESK="',
    // 인자가 없을 때도 변수가 비지 않게 앞에 x를 붙인다(빈 변수의 부분 문자열은 cmd 구문 오류가 난다).
    'set "ITSVC_ARG=x%~1"',
    'if /i "%ITSVC_ARG:~0,6%"=="xdesk=" set "ITSVC_DESK=%ITSVC_ARG:~6%"',
    "net session >nul 2>&1",
    "if %errorlevel%==0 goto run",
    "rem Re-launch as administrator and pass this user's Desktop path; if declined, continue without admin rights.",
    `powershell -NoProfile -Command "try { $d=[Environment]::GetFolderPath('Desktop'); Start-Process -FilePath '%~f0' -ArgumentList ('\\"desk=' + $d + '\\"') -Verb RunAs -ErrorAction Stop; exit 0 } catch { exit 1 }"`,
    "if %errorlevel%==0 exit /b",
    ":run",
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=[IO.File]::ReadAllText('%~f0',[Text.Encoding]::UTF8); $i=$s.IndexOf('#PS'+'-START'); & ([ScriptBlock]::Create($s.Substring($i))) -Pause -DesktopDir $env:ITSVC_DESK"`,
    "exit /b",
    "",
    "#PS-START",
  ];
  return (head.join("\n") + "\n" + ps).replace(/\n/g, "\r\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  writeFileSync(out, buildCollectBat(), "utf8");
  console.log(`✓ ${out}`);
}
