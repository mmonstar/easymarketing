#!/bin/bash
# 가게나와를 https://gagenawa.ezyops.co.kr 로 여는 명령. 대표님이 서버에서 한 번 실행: sudo bash ~/services/gagenawa/server/open.sh
# 하는 일: 가게나와용 nginx 설정 파일 하나 추가, 인증서 발급(무료), nginx 설정 다시 읽기(재시작 아님).
# 분더할리샵과 다른 설정 파일은 건드리지 않음. 중간에 문제가 생기면 추가한 설정 파일을 빼고 원래대로 되돌림.
set -u
D=gagenawa.ezyops.co.kr; IP=59.10.16.39; CONF=${CONF:-/etc/nginx/conf.d/gagenawa.conf}; WEB=/var/www/gagenawa-acme; LE=${LE:-/etc/letsencrypt/live}/$D
OTHERS="https://bunder.ezyops.co.kr https://bunder-admin.ezyops.co.kr https://bunder-seller.ezyops.co.kr"
say() { echo "[가게나와] $*"; }
others() { for u in $OTHERS; do curl -s -o /dev/null -m 15 -w '%{http_code} ' "$u"; done; }
undo() { trap "" INT TERM HUP; say "문제: $1"; rm -f "$CONF"; nginx -t 2>/dev/null && systemctl reload nginx; say "추가한 설정을 빼고 되돌렸어요. 분더할리샵 상태: $(others)"; exit 1; }
[ "$(id -u)" = 0 ] || { say "앞에 sudo를 붙여 실행해 주세요"; exit 1; }
[ -e "$CONF" ] && { say "이미 설정 파일이 있어요: $CONF . 아무것도 바꾸지 않았어요"; exit 1; }
command -v certbot >/dev/null || { say "certbot이 없어요. 아무것도 바꾸지 않았어요"; exit 1; }
curl -fs -m 10 http://127.0.0.1:9201/api >/dev/null || { say "가게나와가 켜져 있지 않아요. 아무것도 바꾸지 않았어요"; exit 1; }
getent ahostsv4 $D | grep -q "^$IP " || { say "$D 주소가 아직 $IP 로 연결되지 않았어요. AWS에 넣은 뒤 몇 분 지나 다시 실행해 주세요. 아무것도 바꾸지 않았어요"; exit 1; }
nginx -t 2>/dev/null || { say "지금 nginx 설정에 이미 문제가 있어요. 아무것도 바꾸지 않았어요"; exit 1; }
BEFORE=$(others); say "시작 전 분더할리샵 상태: $BEFORE"
[ "$BEFORE" = "200 302 302 " ] || { say "분더할리샵이 평소와 달라서(평소 200 302 302) 멈췄어요. 아무것도 바꾸지 않았어요"; exit 1; }
mkdir -p $WEB

http_part() { cat <<N
# 가게나와 (server/open.sh가 만듦). 이 파일만 지우고 nginx를 다시 읽으면 없던 상태로 돌아감
# 고객 링크의 비밀 값(?k=...)이 기록에 남지 않게 주소 뒤쪽은 빼고 적음
log_format gagenawa '\$remote_addr [\$time_local] "\$request_method \$uri" \$status \$body_bytes_sent \$request_time';
limit_req_zone \$binary_remote_addr zone=gagenawa_api:10m rate=60r/m;
server {
    listen 80;
    server_name $D;
    access_log /var/log/nginx/gagenawa-access.log gagenawa;
    error_log /var/log/nginx/gagenawa-error.log crit;
    location /.well-known/acme-challenge/ { root $WEB; }
    location / { return 301 https://\$host\$request_uri; }
}
N
}
https_part() { cat <<N
server {
    listen 443 ssl http2;
    server_name $D;
    access_log /var/log/nginx/gagenawa-access.log gagenawa;
    error_log /var/log/nginx/gagenawa-error.log crit;
    ssl_certificate $LE/fullchain.pem;
    ssl_certificate_key $LE/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    client_max_body_size 12m;
    proxy_http_version 1.1;
    proxy_set_header Host \$host;
    proxy_set_header Connection "";
    proxy_set_header X-Forwarded-For \$remote_addr;
    proxy_read_timeout 90s;
    location / { proxy_pass http://127.0.0.1:9201; }
    location = /api { limit_req zone=gagenawa_api burst=40 nodelay; limit_req_status 429; proxy_pass http://127.0.0.1:9201; }
}
N
}
trap 'undo "중간에 멈춤"' INT TERM HUP
http_part > "$CONF"; nginx -t || undo "nginx 설정 검사 실패"
systemctl reload nginx || undo "nginx 다시 읽기 실패"
sleep 1
certbot certonly --webroot -w $WEB -d $D --cert-name $D -n --deploy-hook "systemctl reload nginx" || undo "인증서 발급 실패"
{ http_part; https_part; } > "$CONF"; nginx -t || undo "nginx 설정 검사 실패"
systemctl reload nginx || undo "nginx 다시 읽기 실패"
sleep 2
AFTER=$(others); [ "$AFTER" = "$BEFORE" ] || undo "분더할리샵 응답이 달라졌어요 ($BEFORE -> $AFTER)"
C=$(curl -s -o /dev/null -m 15 -w '%{http_code}' https://$D/); [ "$C" = 200 ] || undo "가게나와가 안 열려요 ($C)"
trap - INT TERM HUP
say "분더할리샵 상태 그대로: $AFTER"
say "끝났어요. https://$D 가 열려요"
