@echo off
chcp 65001 >nul
cd /d "%~dp0"
set TOKEN=
if exist .env (
  for /f "tokens=1,* delims==" %%a in ('findstr /b "ADMIN_TOKEN=" .env') do set TOKEN=%%b
)
if "%TOKEN%"=="" (
  echo.
  echo  [안내] 관리자 비밀번호가 아직 없습니다. 먼저 start.bat 을 더블클릭해서 서버를 켜 주세요.
  echo.
  pause
  exit /b
)
powershell -NoProfile -Command "try { Invoke-WebRequest -UseBasicParsing http://localhost:8787/api/health -TimeoutSec 3 | Out-Null; exit 0 } catch { exit 1 }"
if errorlevel 1 (
  echo.
  echo  [안내] 서버가 꺼져 있습니다. start.bat 을 먼저 더블클릭해서 켜 둔 다음, 이 파일을 다시 실행해 주세요.
  echo.
  pause
  exit /b
)
start "" "http://localhost:8787/admin#t=%TOKEN%"
