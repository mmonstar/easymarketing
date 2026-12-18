#!/bin/bash
# 관리자 화면 열기 (Mac용) - 로그인된 상태로 관리자 화면을 엽니다.
cd "$(dirname "$0")" || exit 1

pause() { echo; read -r -p "  엔터 키를 누르면 창이 닫힙니다..." _; }

TOKEN=""
if [ -f .env ]; then
  TOKEN=$(grep -m1 '^ADMIN_TOKEN=' .env | cut -d= -f2- | tr -d '\r' | xargs)
fi

if [ -z "$TOKEN" ]; then
  echo
  echo "  [안내] 관리자 비밀번호가 아직 없습니다. 먼저 start.command 를 더블클릭해서 서버를 켜 주세요."
  pause; exit 1
fi

if ! curl -fs --max-time 3 http://localhost:8787/api/health >/dev/null; then
  echo
  echo "  [안내] 서버가 꺼져 있습니다. start.command 를 먼저 더블클릭해서 켜 둔 다음, 이 파일을 다시 실행해 주세요."
  pause; exit 1
fi

open "http://localhost:8787/admin#t=$TOKEN"
echo "  관리자 화면을 열었습니다. 이 창은 닫아도 됩니다."
exit 0
