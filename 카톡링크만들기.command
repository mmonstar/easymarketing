#!/bin/bash
# 카톡으로 보낼 인터넷 주소 만들기 (Mac용)
cd "$(dirname "$0")" || exit 1
printf '\033]0;이지마케팅 카톡 링크\007'

pause() { echo; read -r -p "  엔터 키를 누르면 창이 닫힙니다..." _; }
say() { printf "%b\n" "$1"; }
G='\033[32m'; Y='\033[33m'; C='\033[36m'; R='\033[31m'; N='\033[0m'

# 1) 서버가 켜져 있는지 확인
if ! curl -fs --max-time 3 http://localhost:8787/api/health >/dev/null; then
  echo
  say "${Y}  [안내] 서버가 꺼져 있습니다. start.command 를 먼저 더블클릭해서 켜 둔 다음, 이 파일을 다시 실행해 주세요.${N}"
  pause; exit 1
fi

# 2) 외부 연결 프로그램(cloudflared) 준비 - 처음 한 번만 내려받음
EXE="tools/cloudflared"
if [ ! -x "$EXE" ]; then
  echo
  say "${C}  [1/2] 외부 연결 프로그램을 내려받고 있습니다 (처음 한 번만, 약 20MB)...${N}"
  case "$(uname -m)" in
    arm64) ARCH=arm64 ;;
    *)     ARCH=amd64 ;;
  esac
  TMP=$(mktemp -d)
  if curl -fL --progress-bar -o "$TMP/cf.tgz" \
       "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-darwin-$ARCH.tgz" \
     && tar -xzf "$TMP/cf.tgz" -C "$TMP" && [ -f "$TMP/cloudflared" ]; then
    mv "$TMP/cloudflared" "$EXE"
    chmod +x "$EXE"
    xattr -d com.apple.quarantine "$EXE" >/dev/null 2>&1
    rm -rf "$TMP"
  else
    rm -rf "$TMP"
    say "${R}  [오류] 내려받기에 실패했습니다. 인터넷 연결을 확인하고 다시 실행해 주세요.${N}"
    pause; exit 1
  fi
fi

# 3) 인터넷 주소 만들기
echo
say "${C}  [2/2] 카톡으로 보낼 인터넷 주소를 만들고 있습니다... (10~30초)${N}"
LOG="${TMPDIR:-/tmp}/ezm-share.log"
rm -f "$LOG"
"$EXE" tunnel --no-autoupdate --url http://localhost:8787 2>"$LOG" &
PID=$!
trap 'kill $PID >/dev/null 2>&1' EXIT

URL=""
for _ in $(seq 1 60); do
  sleep 0.5
  kill -0 $PID 2>/dev/null || break
  URL=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$LOG" 2>/dev/null | head -1)
  [ -n "$URL" ] && break
done

if [ -z "$URL" ]; then
  say "${R}  [오류] 주소를 만들지 못했습니다. 잠시 후 다시 실행해 주세요.${N}"
  pause; exit 1
fi

printf "%s" "$URL" | pbcopy

echo
say "${G}  ============================================================${N}"
say "${G}   카톡으로 보낼 주소 (이미 복사되어 있습니다. 카톡에 ⌘+V)${N}"
echo
say "${Y}     $URL${N}"
echo
say "   관리자 화면 : $URL/admin"
say "${G}  ============================================================${N}"
echo
echo "  * 이 창과 start.command 창을 둘 다 켜 두어야 거래처가 접속할 수 있습니다."
echo "  * 이 창을 닫으면 주소가 끊기고, 다시 실행하면 주소가 새로 바뀝니다."
echo "  * 맥이 잠자기에 들어가지 않게 해 주세요."
echo
open "$URL"

# 맥이 잠들지 않게 하면서 연결을 유지합니다.
caffeinate -i -w $PID
