#!/bin/bash
# 이지마케팅 GEO 서버 (Mac용) - 더블클릭하면 설치부터 실행까지 자동으로 됩니다.
cd "$(dirname "$0")" || exit 1
printf '\033]0;이지마케팅 GEO 서버\007'

# 맥에서 Node.js가 깔리는 위치를 찾을 수 있게 해 둡니다.
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

pause() { echo; read -r -p "  엔터 키를 누르면 창이 닫힙니다..." _; }

if [ ! -f package.json ]; then
  echo
  echo "  [안내] 이 파일을 package.json 이 있는 폴더 안에 넣고 다시 실행해 주세요."
  pause; exit 1
fi

if ! command -v node >/dev/null 2>&1; then
  echo
  echo "  [안내] Node.js 가 설치되어 있지 않습니다."
  echo "         열리는 사이트에서 LTS 버전(macOS 설치 파일)을 설치한 뒤, 이 파일을 다시 더블클릭하세요."
  open "https://nodejs.org"
  pause; exit 1
fi

if [ ! -d node_modules ]; then
  echo
  echo "  [1/3] 필요한 프로그램을 설치하고 있습니다. 1~3분 걸립니다..."
  if ! npm install; then
    echo
    echo "  [오류] 설치에 실패했습니다. 위의 빨간 글씨를 복사해서 보내주세요."
    pause; exit 1
  fi
fi

echo
echo "  [2/3] 관리자 비밀번호를 확인하고 있습니다..."
if ! node -e "const fs=require('fs'),c=require('crypto');let s=fs.existsSync('.env')?fs.readFileSync('.env','utf8'):fs.readFileSync('.env.example','utf8');const m=s.match(/^ADMIN_TOKEN=(.*)$/m);let t=m?m[1].trim():'';if(!t||t.length<12||t.startsWith('change-me')){t=c.randomBytes(12).toString('hex');s=m?s.replace(/^ADMIN_TOKEN=.*$/m,'ADMIN_TOKEN='+t):s+'\nADMIN_TOKEN='+t+'\n';fs.writeFileSync('.env',s);}console.log('\n  ==========================================\n   관리자 비밀번호: '+t+'\n   (.env 파일에 저장되어 있습니다)\n  ==========================================');"; then
  echo "  [오류] 비밀번호 설정에 실패했습니다."
  pause; exit 1
fi

echo
echo "  [3/3] 화면을 만들고 있습니다..."
if ! npm run build; then
  echo
  echo "  [오류] 화면 만들기에 실패했습니다. 위의 글씨를 복사해서 보내주세요."
  pause; exit 1
fi

echo
echo "  ------------------------------------------------------------"
echo "   잠시 후 브라우저가 열립니다."
echo "   거래처 화면 : http://localhost:8787"
echo "   관리자 화면 : http://localhost:8787/admin"
echo "   서버를 끄려면 이 창을 닫으세요."
echo "  ------------------------------------------------------------"
echo
(sleep 3; open "http://localhost:8787") &
npm start
pause
