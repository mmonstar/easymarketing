CREATE TABLE IF NOT EXISTS apply (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT UNIQUE, "접수시각" TEXT, "경로" TEXT, "가게이름" TEXT, "동네" TEXT, "주소" TEXT, "업종" TEXT, "대표상품" TEXT, "홈페이지디자인" TEXT, "부가서비스" TEXT, "사장님성함" TEXT, "휴대폰" TEXT, "개인정보동의" TEXT, "상태" TEXT, "체험시작일" TEXT, "유료전환일" TEXT, "담당메모" TEXT, "최근수정" TEXT, "접수페이지" TEXT, "현황키" TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS apply_key ON apply("현황키");
CREATE INDEX IF NOT EXISTS apply_phone ON apply("휴대폰");
CREATE TABLE IF NOT EXISTS notes (seq INTEGER PRIMARY KEY AUTOINCREMENT, "번호" TEXT UNIQUE, "받은시각" TEXT, "휴대폰" TEXT, "가게이름" TEXT, "문구" TEXT, "사진" TEXT DEFAULT '', "처리" TEXT DEFAULT '', "메모" TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS notes_phone ON notes("휴대폰");
CREATE TABLE IF NOT EXISTS tasks (seq INTEGER PRIMARY KEY AUTOINCREMENT, "작업번호" TEXT UNIQUE, "접수번호" TEXT, "가게이름" TEXT, "종류" TEXT, "제목" TEXT, "단계" TEXT, "마감일" TEXT, "결과물링크" TEXT DEFAULT '', "메모" TEXT DEFAULT '', "만든시각" TEXT, "최근수정" TEXT, "완료일" TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS tasks_store ON tasks("접수번호");
CREATE TABLE IF NOT EXISTS pays (seq INTEGER PRIMARY KEY AUTOINCREMENT, "결제번호" TEXT UNIQUE, "접수번호" TEXT, "가게이름" TEXT, "결제예정일" TEXT, "금액" TEXT, "부가세" TEXT, "합계" TEXT, "상태" TEXT, "입금일" TEXT DEFAULT '', "메모" TEXT DEFAULT '', "최근수정" TEXT);
CREATE INDEX IF NOT EXISTS pays_store ON pays("접수번호");
CREATE TABLE IF NOT EXISTS sent (seq INTEGER PRIMARY KEY AUTOINCREMENT, "번호" TEXT UNIQUE, "보낸시각" TEXT, "접수번호" TEXT, "가게이름" TEXT, "종류" TEXT, "내용" TEXT);
CREATE INDEX IF NOT EXISTS sent_store ON sent("접수번호");
CREATE TABLE IF NOT EXISTS reqs (seq INTEGER PRIMARY KEY AUTOINCREMENT, "번호" TEXT UNIQUE, "받은시각" TEXT, "접수번호" TEXT, "가게이름" TEXT, "경로" TEXT, "내용" TEXT, "상태" TEXT, "처리메모" TEXT DEFAULT '', "최근수정" TEXT, "카카오키" TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS reqs_store ON reqs("접수번호");
CREATE TABLE IF NOT EXISTS joins (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT, "가입시각" TEXT, "방법" TEXT, "서비스약관" TEXT, "대행위임" TEXT, "개인정보" TEXT, "소식받기" TEXT);
CREATE INDEX IF NOT EXISTS joins_store ON joins("접수번호");
CREATE TABLE IF NOT EXISTS throttle (k TEXT PRIMARY KEY, n INTEGER, exp INTEGER);
CREATE TABLE IF NOT EXISTS maps (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT UNIQUE, "가게이름" TEXT, "동의시각" TEXT, "자료" TEXT, "진행" TEXT, "등록증" TEXT, "최근수정" TEXT);
CREATE TABLE IF NOT EXISTS ups (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT UNIQUE, "가게이름" TEXT, "보낸시각" TEXT, "내용" TEXT, "답변" TEXT, "사진" TEXT, "폴더" TEXT, "최근수정" TEXT);
CREATE INDEX IF NOT EXISTS reqs_kakao ON reqs("카카오키");
CREATE TABLE IF NOT EXISTS outbox (seq INTEGER PRIMARY KEY AUTOINCREMENT, op TEXT, d TEXT, at INTEGER, tries INTEGER DEFAULT 0, lock INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT);
CREATE TABLE IF NOT EXISTS homes (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT UNIQUE, "가게이름" TEXT DEFAULT '', "전화" TEXT DEFAULT '', "영업시간" TEXT DEFAULT '', "쉬는날" TEXT DEFAULT '', "소개" TEXT DEFAULT '', "주차" TEXT DEFAULT '', "출처" TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS cache (k TEXT PRIMARY KEY, v TEXT, at INTEGER);
CREATE TABLE IF NOT EXISTS cards (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT UNIQUE, "가게이름" TEXT DEFAULT '', "업종" TEXT DEFAULT '', "상품" TEXT DEFAULT '[]', "영업시간" TEXT DEFAULT '', "쉬는날" TEXT DEFAULT '', "전화" TEXT DEFAULT '', "주차" TEXT DEFAULT '', "소개" TEXT DEFAULT '', "사진" TEXT DEFAULT '[]', "등록시각" TEXT DEFAULT '', "최근수정" TEXT DEFAULT '');
-- 맛집 AI노트 칸(대표 12-26 '진행 해'): 우리 집 자랑 [{t,d}] 3개, 이런 손님께 좋아요 [말] 6개, 메뉴 이야기 {n,d}. 사장님이 답한 사실만, 빈 칸은 공개 화면에 안 보임
CREATE TABLE IF NOT EXISTS mats (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT UNIQUE, "자랑" TEXT DEFAULT '[]', "손님" TEXT DEFAULT '[]', "메뉴이야기" TEXT DEFAULT '{}', "최근수정" TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS exposes (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT, "확인일" TEXT, "AI" TEXT, "질문" TEXT, "카카오맵" TEXT, "네이버" TEXT, "구글" TEXT, "티맵" TEXT, "메모" TEXT, "기록시각" TEXT);
CREATE INDEX IF NOT EXISTS exposes_store ON exposes("접수번호");
CREATE TABLE IF NOT EXISTS logins (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT UNIQUE, "휴대폰" TEXT, "비번" TEXT DEFAULT '', "만든시각" TEXT DEFAULT '', "최근로그인" TEXT DEFAULT '', "틀린횟수" TEXT DEFAULT '0', "카카오" TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS logins_phone ON logins("휴대폰");
CREATE TABLE IF NOT EXISTS founds (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT UNIQUE, "가게이름" TEXT, "업종" TEXT DEFAULT '', "주소" TEXT DEFAULT '', "전화" TEXT DEFAULT '', "영업시간" TEXT DEFAULT '', "쉬는날" TEXT DEFAULT '', "사이트" TEXT DEFAULT '', "결제" TEXT DEFAULT '', "키워드" TEXT DEFAULT '', "상품" TEXT DEFAULT '', "소개" TEXT DEFAULT '', "질문" TEXT DEFAULT '', "출처" TEXT DEFAULT '', "찾은시각" TEXT DEFAULT '', "확인" TEXT DEFAULT '', "카카오ID" TEXT DEFAULT '', "검색" TEXT DEFAULT '', "검색비용" TEXT DEFAULT '');
-- 고객관리 플랜 (2026-12-25): 카드 확인·공개 동의, 4주 계획, 주간 리포트, 바꿀 문장
CREATE TABLE IF NOT EXISTS consents (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT UNIQUE, "내용확인" TEXT DEFAULT '', "공개동의" TEXT DEFAULT '', "최근수정" TEXT DEFAULT '');
CREATE TABLE IF NOT EXISTS plans (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT, "주차" INTEGER, "제목" TEXT DEFAULT '', "설명" TEXT DEFAULT '', "사장님할일" TEXT DEFAULT '', "최근수정" TEXT DEFAULT '', UNIQUE("접수번호","주차"));
CREATE TABLE IF NOT EXISTS reports (seq INTEGER PRIMARY KEY AUTOINCREMENT, "번호" TEXT UNIQUE, "접수번호" TEXT, "가게이름" TEXT DEFAULT '', "주차" INTEGER, "월요일" TEXT, "상태" TEXT DEFAULT '초안', "내용" TEXT DEFAULT '{}', "카톡" TEXT DEFAULT '', "만든시각" TEXT DEFAULT '', "보낸시각" TEXT DEFAULT '', "최근수정" TEXT DEFAULT '', UNIQUE("접수번호","월요일"));
CREATE TABLE IF NOT EXISTS changes (seq INTEGER PRIMARY KEY AUTOINCREMENT, "번호" TEXT UNIQUE, "접수번호" TEXT, "가게이름" TEXT DEFAULT '', "칸" TEXT, "지금" TEXT DEFAULT '', "바꿀문장" TEXT DEFAULT '', "이유" TEXT DEFAULT '', "사실" TEXT DEFAULT '', "사장님확인" TEXT DEFAULT '', "상태" TEXT DEFAULT '제안', "제안일" TEXT DEFAULT '', "바꾼날" TEXT DEFAULT '', "최근수정" TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS changes_store ON changes("접수번호");
-- 휴대폰 인증번호: 몇 분만 두고, 관리페이지에서 한 번 꺼내면 지움 (대표 '시간 맞춰 번호 받기' 2026-12-25)
CREATE TABLE IF NOT EXISTS codes (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT, "작업번호" TEXT, "번호" TEXT, exp INTEGER);

-- 서버에 먼저 둔 사진(Lp/Lx 번호)과 드라이브로 옮긴 뒤의 번호 짝. 옛 링크(메일 등)가 드라이브 사진으로 이어지게 남김
CREATE TABLE IF NOT EXISTS photos ("번호" TEXT PRIMARY KEY, "드라이브" TEXT, "주소" TEXT DEFAULT '', "옮긴시각" TEXT DEFAULT '');

-- 알림톡 보낸 기록 (같은 안내가 두 번 나가지 않게, 키 = 종류:접수번호:리포트번호 등). 휴대폰 번호는 적지 않음
CREATE TABLE IF NOT EXISTS alimtalk ("키" TEXT PRIMARY KEY, "접수번호" TEXT, "종류" TEXT, "상태" TEXT, "결과" TEXT DEFAULT '', "시각" TEXT);

-- 대표가 자동 일을 수동으로 바꾸거나 직접 처리한 기록 (가게나와 서비스팀·예약 작업이 읽음). 성함·전화·답변 글은 적지 않음
CREATE TABLE IF NOT EXISTS opslog (seq INTEGER PRIMARY KEY AUTOINCREMENT, "시각" TEXT, "일" TEXT, "접수번호" TEXT DEFAULT '', "내용" TEXT DEFAULT '');
-- 사장님 확인 요청 (worker/checks.js)
CREATE TABLE IF NOT EXISTS checks (seq INTEGER PRIMARY KEY AUTOINCREMENT, "번호" TEXT UNIQUE, "접수번호" TEXT, "팀" TEXT DEFAULT '', "질문" TEXT DEFAULT '', "설명" TEXT DEFAULT '', "지금값" TEXT DEFAULT '', "방식" TEXT DEFAULT '', "보기" TEXT DEFAULT '[]', "칸" TEXT DEFAULT '', "팀할일" TEXT DEFAULT '', "상태" TEXT DEFAULT '모아 둠', "기한" TEXT DEFAULT '', "답" TEXT DEFAULT '', "답사진" TEXT DEFAULT '', "답시각" TEXT DEFAULT '', "보낸시각" TEXT DEFAULT '', "반영메모" TEXT DEFAULT '', "반영시각" TEXT DEFAULT '', "만든시각" TEXT DEFAULT '', "만든이" TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS checks_store ON checks("접수번호");
-- 우리 가게 알리기 TIP '했어요' 기록 (대표 2026-12-26). 기록만 하고 재촉·할 일 완료에는 쓰지 않음. 시트 백업 안 함
CREATE TABLE IF NOT EXISTS tips ("접수번호" TEXT, "번호" INTEGER, "시각" TEXT, PRIMARY KEY ("접수번호", "번호"));
-- 오늘의 한 줄 (대표 2026-12-26 차별화 전략): 사장님이 '내 가게'에서 적고, 관리페이지에서 '카드에 올리기'를 눌러야 카드 맨 위에 보임. 끝날이 지나면 저절로 안 보임
CREATE TABLE IF NOT EXISTS todays (seq INTEGER PRIMARY KEY AUTOINCREMENT, "접수번호" TEXT, "가게이름" TEXT DEFAULT '', "종류" TEXT DEFAULT '', "글" TEXT DEFAULT '', "끝날" TEXT DEFAULT '', "상태" TEXT DEFAULT '확인 전', "받은시각" TEXT DEFAULT '', "올린시각" TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS todays_store ON todays("접수번호");
-- 카드에서 누른 수 (전화·길찾기·주문·홈페이지·열어 봄). 사람 정보 없이 가게·날짜·종류별 숫자만. 측정 시작(START_AT) 뒤부터. 주간 리포트 첫 줄에 씀
CREATE TABLE IF NOT EXISTS evs ("접수번호" TEXT, "날" TEXT, "종류" TEXT, n INTEGER DEFAULT 0, PRIMARY KEY ("접수번호", "날", "종류"));
-- 우리 업종 오픈 요청(대표 12-26 18:36): 음식점이 아닌 사장님이 남김. 요청이 많은 업종부터 열고, 열면 먼저 안내(보내기 전 대표 확인). 가입·요금 없음
CREATE TABLE IF NOT EXISTS opens (seq INTEGER PRIMARY KEY AUTOINCREMENT, "받은시각" TEXT DEFAULT '', "가게이름" TEXT DEFAULT '', "업종" TEXT DEFAULT '', "동네" TEXT DEFAULT '', "휴대폰" TEXT DEFAULT '', "바라는점" TEXT DEFAULT '', "동의" TEXT DEFAULT '', "상태" TEXT DEFAULT '기다림');
-- 맛집 AI노트 글(대표 12-26 18:49): 날짜별 정보 글. 관리페이지에서 초안 → 확인 뒤 '올림'만 공개. 상태 '다음'은 내 가게의 '다음 주에 적을 것'(가게마다 하나)
CREATE TABLE IF NOT EXISTS posts (seq INTEGER PRIMARY KEY AUTOINCREMENT, "번호" TEXT UNIQUE, "접수번호" TEXT DEFAULT '', "날짜" TEXT DEFAULT '', "제목" TEXT DEFAULT '', "본문" TEXT DEFAULT '', "사실" TEXT DEFAULT '[]', "사진" TEXT DEFAULT '', "상태" TEXT DEFAULT '초안', "만든시각" TEXT DEFAULT '', "올린시각" TEXT DEFAULT '');
-- 손님 한마디(대표 12-26 19:10 '리뷰까지 넣어서 한번에 올려'): 가게 큐알로 손님이 남김. 이름·연락처·접속 주소는 저장하지 않음. 상태 확인 전 → 공개·내림(까닭 필수). 답은 확인 뒤 공개
CREATE TABLE IF NOT EXISTS says (seq INTEGER PRIMARY KEY AUTOINCREMENT, "번호" TEXT, "접수번호" TEXT DEFAULT '', "날짜" TEXT DEFAULT '', "메뉴" TEXT DEFAULT '', "고른말" TEXT DEFAULT '[]', "글" TEXT DEFAULT '', "혜택" TEXT DEFAULT '', "상태" TEXT DEFAULT '확인 전', "까닭" TEXT DEFAULT '', "답" TEXT DEFAULT '', "답상태" TEXT DEFAULT '', "받은시각" TEXT DEFAULT '', "공개시각" TEXT DEFAULT '');
CREATE INDEX IF NOT EXISTS says_store ON says("접수번호");
