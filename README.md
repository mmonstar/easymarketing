# 이지마케팅 AI 검색 노출(GEO) 센터

거래처(사장님)가 대화형으로 가게 정보를 입력하고 무료 세팅을 신청하는 웹앱입니다.
신청 내용은 서버에 저장되고, 관리자 화면(`/admin`)에서 확인·관리합니다.

| 주소 | 용도 |
|---|---|
| `/` | 거래처용 화면. 이 주소를 카톡·문자로 보내면 됩니다 |
| `/admin` | 관리자 화면. `ADMIN_TOKEN`으로 로그인 |

## 구성

```
src/App.jsx        거래처 화면 (검색창 → 대화형 질문 → 신청 폼 → 완료)
src/Admin.jsx      관리자 화면 (신청 목록, 상태·메모, 블로그 초안, 쇼츠 대본, CSV)
src/lib/geo.js     첫 문장 분석, 질문 순서, 콘텐츠 초안 생성 (공통 로직)
src/config.js      회사 연락처, 개인정보 동의 문구 등 직접 바꿀 값
server/index.js    API 서버 + 화면 제공 (데이터: DATA_DIR/leads.json)
apps-script/       (선택) 신청 건을 구글 시트로도 받는 스크립트
```

## 배포 전에 바꿀 것

1. **`src/config.js`**: `contactPhone`, `contactKakao`, `contactEmail`에 실제 연락처를 넣습니다. 개인정보 동의 문구(`PRIVACY`)가 회사 방침과 맞는지 확인합니다.
2. **환경변수 `ADMIN_TOKEN`**: 관리자 비밀번호입니다. 12자 이상의 무작위 문자열로 정합니다. 설정하지 않으면 관리자 화면이 잠깁니다.
   만드는 방법: `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"`

## 윈도우에서 가장 쉽게 실행하기

1. `start.bat` 더블클릭 → 설치·비밀번호 생성·실행까지 자동으로 되고 거래처 화면이 열립니다.
2. `관리자열기.bat` 더블클릭 → 관리자 화면이 로그인된 상태로 열립니다.
3. `카톡링크만들기.bat` 더블클릭 → 거래처에게 보낼 인터넷 주소(https://….trycloudflare.com)가 만들어지고 복사됩니다.
   이 방식은 내 컴퓨터와 두 창이 켜져 있는 동안만 열리고, 실행할 때마다 주소가 바뀝니다. 계속 운영하려면 아래 '배포'를 하세요.

## 내 컴퓨터에서 실행 (명령어)

Node.js 18.18 이상이 필요합니다.

```bash
npm install
cp .env.example .env          # ADMIN_TOKEN 값 수정
npm run build
npm start                     # http://localhost:8787
```

화면을 고치면서 개발할 때는 터미널 두 개를 엽니다. 한쪽에서 `npm run dev:server`, 다른 쪽에서 `npm run dev`를 실행하고 http://localhost:5173 으로 접속합니다.

## 배포

데이터를 파일로 저장하기 때문에 **디스크가 유지되는 곳**에 올려야 합니다. Vercel이나 Netlify 같은 서버리스 호스팅은 파일이 지워지므로 맞지 않습니다.

### 방법 A. Railway (GitHub 연결, 가장 간단)

1. 이 폴더를 GitHub 저장소에 올립니다 (`.env`와 `data/`는 `.gitignore`로 제외되어 있습니다).
2. railway.com → New Project → Deploy from GitHub repo → 저장소를 선택합니다. `Dockerfile`을 자동으로 인식합니다.
3. 서비스 → **Variables**에 `ADMIN_TOKEN`을 추가합니다.
4. 서비스 → **Volumes** → Add Volume, Mount path에 `/app/data`를 넣습니다. **이 단계를 빠뜨리면 재배포할 때 신청 데이터가 사라집니다.**
5. Settings → Networking → Generate Domain을 누르면 주소가 생깁니다. 이지마케팅 도메인이 있다면 Custom Domain으로 연결합니다.

이후 GitHub에 push할 때마다 자동으로 다시 배포됩니다.

### 방법 B. 직접 운영하는 서버 (VPS 등)

Docker를 쓰는 경우:

```bash
git clone <저장소 주소> easymarketing-geo && cd easymarketing-geo
docker build -t easymarketing-geo .
docker run -d --name geo --restart unless-stopped \
  -p 8787:8787 -e ADMIN_TOKEN='여기에_비밀번호' \
  -v $(pwd)/data:/app/data easymarketing-geo
```

Docker 없이 실행하는 경우:

```bash
npm ci && npm run build
ADMIN_TOKEN='여기에_비밀번호' npx pm2 start server/index.js --name geo
```

앞단에는 Nginx나 Caddy를 두고 HTTPS를 붙이세요. 개인정보를 받기 때문에 **HTTPS는 필수**입니다.
Caddy 예시: `geo.example.com { reverse_proxy localhost:8787 }`

### 백업

모든 신청 데이터는 `data/leads.json` 파일 하나에 있습니다. 이 파일을 주기적으로 복사해 두면 됩니다. 관리자 화면의 **CSV 내려받기**로 엑셀 파일을 받아 둘 수도 있습니다.

## (선택) 구글 시트로도 받기

신청이 완료될 때마다 구글 시트에 한 줄씩 추가되게 할 수 있습니다.

1. 구글 시트를 새로 만들고 [확장 프로그램 → Apps Script]를 엽니다.
2. `apps-script/Code.gs` 내용을 붙여 넣고, `SECRET` 값을 정합니다.
3. [배포 → 새 배포 → 웹 앱], 실행 사용자 "나", 액세스 "모든 사용자"로 배포합니다.
4. 서버 환경변수에 `SHEETS_WEBHOOK_URL`(웹 앱 주소)과 `SHEETS_SECRET`(위에서 정한 값)을 넣습니다.

## 동작 방식

- 첫 문장에서 지역·업종·상호명을 자동으로 찾고, 찾은 내용은 다시 묻지 않습니다.
- 거래처가 입력하는 동안 **가게 정보만** 서버에 임시 저장됩니다. 그래서 중간에 그만둔 건도 관리자 화면에서 "작성 중"으로 보입니다. 성함과 연락처는 동의 후 신청할 때만 저장됩니다.
- 거래처 브라우저에도 진행 상황이 저장되어, 새로고침해도 이어서 입력할 수 있습니다.
- '이전 답변 수정' 버튼으로 직전 답변을 고칠 수 있습니다.
- 신청이 완료된 건은 거래처 화면에서 다시 덮어쓸 수 없습니다. 이후 상태(연락 완료 → 세팅 완료 → 유료 전환/종료)는 관리자 화면에서 바꿉니다.
- 서버는 입력값 길이를 제한하고, IP당 요청 수를 제한하며, CSV 수식 주입을 막습니다.
