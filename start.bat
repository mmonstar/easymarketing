@echo off
chcp 65001 >nul
title 이지마케팅 GEO 서버
cd /d "%~dp0"

if not exist package.json (
  echo.
  echo  [안내] 이 파일을 package.json 이 있는 폴더 안에 넣고 다시 실행해 주세요.
  echo.
  pause
  exit /b
)

where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  [안내] Node.js 가 설치되어 있지 않습니다.
  echo         열리는 사이트에서 LTS 버전을 설치한 뒤, 이 파일을 다시 더블클릭하세요.
  echo.
  start "" https://nodejs.org
  pause
  exit /b
)

if not exist node_modules (
  echo.
  echo  [1/3] 필요한 프로그램을 설치하고 있습니다. 1~3분 걸립니다...
  call npm install
  if errorlevel 1 (
    echo.
    echo  [오류] 설치에 실패했습니다. 위의 빨간 글씨를 복사해서 보내주세요.
    pause
    exit /b
  )
)

echo.
echo  [2/3] 관리자 비밀번호를 확인하고 있습니다...
node -e "const fs=require('fs'),c=require('crypto');let s=fs.existsSync('.env')?fs.readFileSync('.env','utf8'):fs.readFileSync('.env.example','utf8');const m=s.match(/^ADMIN_TOKEN=(.*)$/m);let t=m?m[1].trim():'';if(!t||t.length<12||t.startsWith('change-me')){t=c.randomBytes(12).toString('hex');s=m?s.replace(/^ADMIN_TOKEN=.*$/m,'ADMIN_TOKEN='+t):s+'\nADMIN_TOKEN='+t+'\n';fs.writeFileSync('.env',s);}console.log('\n  ==========================================\n   관리자 비밀번호: '+t+'\n   (.env 파일에 저장되어 있습니다)\n  ==========================================');"
if errorlevel 1 (
  echo  [오류] 비밀번호 설정에 실패했습니다.
  pause
  exit /b
)

echo.
echo  [3/3] 화면을 만들고 있습니다...
call npm run build
if errorlevel 1 (
  echo.
  echo  [오류] 화면 만들기에 실패했습니다. 위의 글씨를 복사해서 보내주세요.
  pause
  exit /b
)

echo.
echo  ------------------------------------------------------------
echo   잠시 후 브라우저가 열립니다.
echo   거래처 화면 : http://localhost:8787
echo   관리자 화면 : http://localhost:8787/admin
echo   서버를 끄려면 이 창을 닫으세요.
echo  ------------------------------------------------------------
echo.
start "" cmd /c "timeout /t 3 >nul & start http://localhost:8787"
call npm start
pause
