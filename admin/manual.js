/* 가게나와 관리페이지 매뉴얼 (대표 12-25 "메뉴얼 플로팅 배너 만들고 메뉴얼도 넣어줘, 업데이트 하고 바뀔때 마다", "접기도 넣어줘")
 * 오른쪽 아래 떠 있는 '매뉴얼' 버튼 → 오른쪽 창. 제목만 보이게 접혀 있고, 하나를 펼치면 다른 것은 접힘. '모두 접기'.
 * 지금 보고 있는 탭의 설명이 먼저 펼쳐짐. 새로 바뀐 내용이 있으면 버튼에 빨간 점.
 *
 * ★ 관리페이지(admin/)나 거기서 쓰는 서버 기능을 바꾸면 이 파일도 함께 고칠 것:
 *   1) CHANGES 맨 위에 날짜와 바뀐 것 한 줄(대표가 읽는 쉬운 말)
 *   2) 해당 탭(SECTIONS)의 설명
 *   tests/manual.test.mjs가 탭마다 설명이 있는지, 바뀐 것 목록이 날짜순인지 확인함.
 */
(function () {
  const CHANGES = [
    ['2026-12-26', "요청 탭 아래 '우리 업종 오픈 요청'에 업종별 수가 모여요. 안내를 마치면 '안내 마침 · 지우기', 1년 지나면 저절로 지워요."],
    ['2026-12-26', "'내 가게 카드'를 '맛집 AI노트'로 불러요. 작업 종류·보낸 종류의 저장 이름은 '내 가게 카드' 그대로예요."],
    ['2026-12-26', "가게 보기에 맛집 AI노트 칸(이런 손님, 우리 집 자랑, 메뉴 이야기)이 보여요. 사장님이 '내 가게'에서 적어요."],
    ['2026-12-26', "새 가입은 식당·분식·카페·반찬가게만 받아요. 다른 업종은 '지금은 음식점만' 안내가 나와요. 기존 가게는 그대로예요."],
    ['2026-12-26', "사장님 '내 가게'에 키워드 단계(먼저·다음·도전, 자리 잡음)가 보여요. 노출 점검 질문에 단계가 있을 때만이에요."],
    ['2026-12-26', "할 일에 '오늘의 한 줄'이 생겼어요. 사장님이 적은 한 줄을 읽고 '카드에 올리기'를 누르면 카드 맨 위에 보이고 날짜가 지나면 내려가요."],
    ['2026-12-26', "사장님 '내 가게'의 카드 화면 맨 위와 요금 화면에 '내 가게 카드란?' 설명(우리 가게 명함)과 궁금한 점 4가지를 넣었어요."],
    ['2026-12-26', "사장님 '내 가게'에 '우리 가게 알리기 TIP' 12개가 생겼어요. 한 주에 하나만 보이고, '했어요'는 기록만 해요."],
    ['2026-12-26', '요금은 모두 부가세 포함이에요(기본 월 19,900원). 결제 표의 공급가·부가세는 그 안에서 나눠 보여요.'],
    ['2026-12-26', '3일마다 하는 노출 확인 결과를 가게나와 서비스팀이 바로 저장해요. 손으로 적지 않아도 가게 창 \'노출 점검\'과 내 가게에 나와요.'],
    ['2026-12-25', '카톡 복사 문구의 주소가 짧아졌어요(카드 /c/번호, 내 가게 /k/…). 옛 주소가 나오던 것도 고쳤고, 보낸 옛 주소도 열려요.'],
    ['2026-12-25', '사장님 화면 문의 칸 아래 \'개선 요청\'이 생겼고, 요청 탭에 상태(접수·처리 중·처리 완료)와 \'수정\'이 생겼어요. 일을 시작할 때 메모를 적거나 \'처리 중\'을 누르면 처리 중이 돼요.'],
    ['2026-12-25', '가게 창에 \'사장님께 확인할 것\'이 생겼어요. 다른 팀이 물을 것을 모아 두고, 가게별로 하루 한 번 카톡으로 묶어 보내요. 사장님이 내 가게에서 답하면 할 일에 떠요.'],
    ['2026-12-25', '매뉴얼 창 위의 \'모두 접기\'·\'닫기\' 단추 글자가 안 보이던 것을 고쳤어요.'],
    ['2026-12-25', '카톡 복사 문구의 주소가 맨 아래에 한 줄 띄워서 따로 나와요. 사장님 카톡에서 주소를 누르면 가게나와 노란 그림이 함께 보여요.'],
    ['2026-12-25', '할 일 탭이 둘로 나뉘었어요. 위 \'자동으로 하는 일\'은 보기만 하고, 아래 \'내가 할 일\'에는 자동으로 안 되는 일만 모여요.'],
    ['2026-12-25', '자동이 멈추면 \'지금 하기\'를 눌러요. 알림톡과 AI는 자동·수동을 바꿀 수 있고, 직접 한 일은 서비스팀에도 남아요.'],
    ['2026-12-25', '매뉴얼 버튼을 만들었어요. 탭마다 쓰는 법이 있고, 바뀐 것은 여기 맨 위에 적어요.'],
    ['2026-12-25', '월요일 확인 탭이 생겼어요. 주간 리포트를 읽고 카톡으로 보내요.'],
    ['2026-12-25', '사장님 답변이 요청 탭에 들어와요. 네이버 인증번호는 지도등록 탭의 \'인증번호 꺼내기\'로 한 번만 볼 수 있어요.'],
    ['2026-12-25', '사진이 서버에 먼저 저장돼요. 드라이브로 못 옮긴 사진이 있으면 할 일 맨 위에 빨간 상자가 떠요.'],
    ['2026-12-25', '알림톡 자동 발송 자리를 만들었어요. 지금은 꺼져 있어요(심사·충전 뒤 대표님 허락으로 켜요).'],
  ];
  const T = (h, L) => ({ h, L }); // 제목, 줄들 (줄은 쉬운 말 한 문장씩)
  const SECTIONS = {
    start: { t: '처음 여는 법', items: [
      T('관리자 키 넣기', ['처음 열면 관리자 키를 넣어요. 이 컴퓨터에만 기억돼요.', '키는 카톡이나 메모에 적지 마세요. 바꾸려면 위쪽 \'비밀번호 바꾸기\'를 눌러요.']),
      T('위 숫자 칸', ['숫자 칸을 누르면 그 목록으로 바로 가요(급한 일, 늦음, 새 요청 등).']),
      T('저장은 뒤에서', ['버튼을 누르면 화면에 먼저 바뀌고 저장은 뒤에서 해요.', '저장이 안 되면 빨간 띠가 떠요. \'서버 내용 다시 불러오기\'를 누르고 다시 해 주세요.']),
      T('원본은 서버', ['자료의 원본은 우리 서버예요. 구글 시트는 5분마다 덮어쓰는 백업이라 시트를 직접 고치면 사라져요.']),
    ] },
    today: { t: '할 일', items: [
      T('오늘의 한 줄', ['사장님이 \'내 가게\'에서 쉬는 날·다 팔림·새 상품을 한 줄로 적으면 할 일에 떠요.', '맞으면 \'카드에 올리기\', 이상하면 \'안 올리기\'를 눌러요. 올린 줄은 끝날이 지나면 저절로 내려가요.', '카드에 올린 한 줄은 월 2회 수정에 세요(대표 12-26). 이번 달 몇 번째인지 할 일에 보이고, 세 번째부터는 한 번 더 물어요. 안 올린 것·TIP으로 보낸 것은 세지 않아요.']),
      T('무엇이 보이나요', ['오늘 해야 할 일이 급한 일, 늦음, 오늘, 이번 주로 나뉘어 보여요.', '새 신청, 사장님이 보낸 사진·글, 마감이 다가온 작업이 모여요.']),
      T('자동으로 하는 일 (위, 접혀 있음)', ['시트 백업, 메일·파일 보내기, 사진 옮기기, 가게나와 AI, 알림톡이 지금 어떤지 보여요. 초록 \'자동\'은 저절로 되는 일이에요.', '보기만 하면 돼요. 멈춰 있으면 \'지금 하기\'를 눌러요. 두 번 눌러도 한 번만 해요.', '알림톡·AI는 \'자동으로\'·\'수동으로\' 단추로 바꿔요. 알림톡을 자동으로 바꿀 때는 비용이 든다고 한 번 더 물어요. 열쇠를 넣기 전에는 단추가 없어요.']),
      T('내가 할 일 (아래)', ['자동으로 안 되는 일만 모여요: 입금 확인, 새 신청, 사장님 답변, 월요일 확인, 기한이 다가온 작업.', '자동이 못 한 일도 여기로 와요. \'알림톡 못 감\'은 카톡을 복사해 보낸 뒤 \'직접 보냈어요\', \'사진 못 옮김\'·\'백업 밀림\'은 \'지금 하기\'.']),
      T('서비스팀에 전달', ['지금 하기, 자동·수동 바꾸기, 직접 보냈어요를 누르면 기록이 남고 가게나와 서비스팀이 읽어요. 접수번호와 한 일만 남고 이름·전화번호는 남지 않아요.', '1월 2일 0시 10분 전이나 열쇠를 넣기 전에는 기록으로만 남고, 그 뒤에는 누를 때마다 서비스팀에 바로 알려요.']),
    ] },
    checks: { t: '사장님께 확인할 것 (가게 창)', items: [
      T('언제 쓰나요', ['다른 팀이 일하다가 정보가 안 맞거나 사장님 확인이 필요할 때 써요. 예: 전화번호가 두 곳에서 다를 때.', '맡기신 일에 꼭 필요한 질문만 넣어요. 홈페이지·쇼츠 권유나 만족도 질문은 넣지 않아요(광고로 보일 수 있어요).']),
      T('모아 두기', ['가게 창 \'새 질문 모아 두기\'에서 물을 내용, 답 받는 방식(맞아요/달라요·고르기·글·사진), 반영할 카드 칸, 요청한 팀을 적어요.', '다른 팀(다른 프로젝트·창)은 관리자 열쇠 없이 가게나와 서비스팀에 말하면 서비스팀이 모아 둬요. 서비스팀은 넣기만 하고 보내기·반영은 못 해요.']),
      T('보내기', ['\'N가지 한 번에 보내기\'를 누르면 카톡 문구가 복사돼요. 사장님께 붙여 넣어 보내요. 알림톡이 켜지면 \'사장님 확인 필요\'로 저절로 가요.', '한 가게에 하루 한 번까지예요. 답이 없어도 다시 보내지 않고, 기한이 지나면 할 일에 \'확인 답 없음\'으로 떠요.']),
      T('답이 오면', ['\'맞아요\'는 그대로 두고, 보기에서 고른 전화·영업시간·쉬는 날·주차는 카드에 바로 들어가요.', '글·사진은 할 일 \'확인 답 옴\'에 떠요. \'카드에 넣기\' 또는 \'확인했어요\'를 눌러요. 다시 받아야 하면 \'다시 부탁\'.', '홈페이지·지도처럼 다른 팀이 고칠 것은 \'팀 반영 확인\'에 떠요. 그 팀이 고친 뒤 \'반영 확인\'을 눌러야 끝나요.', '1월 2일 0시 10분 전에는 가게나와 AI가 답을 읽지 않아요. 메일과 할 일을 보고 대표님이 처리해요.']),
    ] },
    tasks: { t: '작업', items: [
      T('단계 바꾸기', ['할 일 → 자료 받는 중 → 만드는 중 → 사장님 확인 → 넘김 완료 순서예요.', '\'사장님 확인\'으로 바꾸면 사장님 고객페이지의 \'사장님 답변\'에 그 일이 떠요.']),
      T('넘기기', ['홈페이지 업그레이드·쇼츠는 \'넘기기\'로 작업 지시서를 복사하고 그 프로젝트를 열어요.']),
      T('업그레이드 양식', ['양식을 받기 전에는 \'양식 카톡 복사\', 받은 뒤에는 \'양식 받음 · 보기\'로 내용과 사진 폴더를 봐요.']),
    ] },
    reqs: { t: '요청', items: [
      T('어디서 오나요', ['고객페이지 요청, 카카오 채널, 사장님 답변, 카드 확인이 모두 여기로 와요. 같은 내용이 대표님 메일로도 가요.']),
      T('사장님 답변', ['사장님이 \'했어요\'·글·사진으로 답하면 [작업번호]와 함께 들어와요. 그 작업 메모에도 붙어요.', '1월 2일 0시 10분부터는 가게나와 AI가 먼저 읽고 이어서 처리해요. 그 전에는 대표님이 메일을 보고 처리해요.']),
      T('네이버 인증번호', ['사장님이 보낸 번호는 기록에 남지 않고 10분 뒤 지워져요.', '지도등록 탭에서 그 가게를 열고 \'인증번호 꺼내기\'를 누르면 한 번만 보여요. 다시 누르면 없어요.']),
      T('상태와 사장님 화면', ['사장님 \'요청\' 탭에 새 요청=접수, 처리 중, 완료=처리 완료로 보여요. 처리 메모는 사장님 화면에 \'가게나와: …\'로 보여요.', '가게나와가 여쭌 일(사장님 답변·확인 요청)도 같은 목록에 \'가게나와 → 사장님\'으로 보여요.']),
      T('답변 대기', ['결정할 것이 있거나 사장님 확인이 필요할 때만 \'답변 대기\'로 바꾸고, 처리 메모에 여쭐 말을 적어요(사장님 화면에 보여요).', '사장님 요청 탭에 \'💬 답하기\'가 떠요. 답이 오면 원래 요청 아래에 \'↳ 사장님 답\'이 붙고 저절로 \'처리 중\'으로 돌아가요. 메일도 가요.', '그 밖의 요청은 답변 대기로 두지 않고 바로 처리해요.']),
      T('처리 순서 (수정·취소)', ['일을 시작하면 \'처리 중\'이 돼요: 대표님이 접수 요청에 처리 메모를 적거나 \'처리 중\'을 누를 때. 사장님 글·사진도 \'처리 중\' 단추가 있어요. 이때 내용이 기준이에요.', '가게나와 서비스팀(AI)이 요청을 맡아 시작해도 \'처리 중\'이 돼요(1월 2일 전에는 두번째방앗간만). 대표님이 직접 바꾸셔도 돼요.', '새 요청이 와도 AI가 저절로 알아채지는 않아요. AI에게 맡기실 때는 말씀해 주세요.', '\'새 요청\'인 동안 사장님이 고치면 원래 요청이 바로 바뀌어요(끝에 \'사장님 수정 날짜\'). 취소하면 완료가 되고 메모에 \'사장님이 취소했어요\'.', '사장님 취소는 접수·답변 대기일 때만 돼요. 처리 중·완료면 취소 단추가 없고 내용 수정만 돼요.', '\'처리 중\'·\'완료\' 뒤에 고치면 \'수정 요청\'이 새로 와요. 내용 앞 [R-번호]가 원래 요청이에요. 지금 처리를 끝낸 뒤 이어서 처리해요.', '바뀌거나 취소되면 메일로 전·후 내용이 가요. 지우는 단추는 없어요.']),
      T('개선 요청', ['사장님이 화면·기능에 바라는 점이에요. 경로 \'개선 요청\', 내용 앞에 [불편해요]·[이런 기능이 있으면]·[기타].', '반영하면 완료로 바꾸고 메모에 무엇을 바꿨는지 적어요.']),
      T('골라 보기', ['위 단추로 상태(접수·처리 중·처리 완료·취소됨)를, 드롭박스로 종류(개선 요청·수정 요청·카톡 등)와 가게를 골라 볼 수 있어요.']),
      T('처리 끝내기', ['상태를 \'완료\'로 바꿔요.']),
    ] },
    monday: { t: '월요일 확인', items: [
      T('순서', ['1. 가게를 눌러 \'초안 만들기\'를 눌러요. 숫자가 바뀌었으면 \'다시 채우기\'.', '2. 방문 숫자와 머리말, 사장님 할 일을 확인하고 \'저장\'.', '3. \'읽고 보내기\'를 누르면 카톡 글이 복사돼요. 카톡에 붙여 보내 주세요.']),
      T('숫자가 비면', ['숫자가 없으면 사장님 화면에 \'확인 중\'으로 보여요. 0명으로 적지 않아요.', '방문 세기는 1월 2일부터라 그 전 주는 \'아직 세기 전\'으로 보여요.']),
      T('바꿀 문장', ['쓰면 안 되는 말(최고, 1위, 효능 등)이나 남은 { }가 있으면 저장이 안 돼요.', '다른 업종 단어가 있으면 한 번 더 물어봐요. 같은 칸은 2주 동안 그대로 둬요.']),
      T('시험 가게', ['두번째방앗간은 시험 가게예요. 카톡 글 앞에 (시험용)이 붙고, 숫자는 고객 성과로 쓰지 않아요.']),
    ] },
    sent: { t: '보낸 내역', items: [
      T('카톡 복사 문구 모양', ['주소는 글 맨 아래에 한 줄 띄우고 주소만 한 줄로 나와요. 그대로 붙여 넣으면 사장님이 누르기 쉬워요.', '사장님 카톡에서는 주소 아래에 가게나와 노란 그림과 \'내 가게 · 가게나와\'가 보여요. 가게 이름이나 전화번호는 그림에 나오지 않아요.', '그림이 안 보이면 카톡이 예전 모양을 기억하고 있는 거예요. 잠시 뒤 다시 보내면 보여요.']),
      T('무엇이 남나요', ['복사해서 보낸 카톡과 알림톡이 모두 남아요. 가게 이름이나 단어로 찾을 수 있어요.', '알림톡은 \'접수됨\'(솔라피가 받음), \'보류\'(빈 칸·한도), \'실패\'로 나뉘어요.']),
    ] },
    money: { t: '결제·수익', items: [
      T('입금 확인', ['계좌이체가 들어오면 \'입금 확인\'을 눌러요. 결제일은 매달 유료 전환일과 같은 날이에요.']),
      T('무료 기간', ['가입하면 한 달 무료예요. 끝나기 3일 전에 여쭤보고, 동의하신 가게만 월 19,900원으로 바뀌어요.', '무료 종료 안내는 알림톡으로 보내지 않고 복사해서 보내요.']),
    ] },
    stores: { t: '고객', items: [
      T('가게 보기', ['가게를 누르면 신청 내용, 맛집 AI노트(옛 내 가게 카드), 노출 점검, 보낸 내역을 한 번에 봐요.', '\'고객페이지 열기\'로 사장님이 보는 화면을 그대로 볼 수 있어요.']),
      T('해지', ['해지한 가게는 할 일·작업에서 빠지고 카드도 안 보여요. 줄은 지우지 않아요.']),
    ] },
    maps: { t: '지도등록', items: [
      T('순서', ['사장님이 자료와 사업자등록증을 보내면 시작해요. 네이버·카카오맵·구글·티맵 네 곳을 하나씩 진행해요.', '네이버 지도와 스마트플레이스는 Claude가 열 수 없어 대표님이 직접 확인해요.']),
      T('사업자등록증', ['\'사업자등록증 보기\'로 봐요. 공개 주소가 없어 관리페이지에서만 열려요.', '네 곳이 모두 끝나면 등록증 사진은 저절로 지워져요.']),
      T('사장님 인증', ['인증이 필요하면 그 단계에서 사장님 할 일이 생기고, 사장님은 고객페이지에서 답해요.', '사장님이 번호를 보내면 \'인증번호 꺼내기\'로 봐요. 10분이 지나면 없어져요.']),
    ] },
  };
  const ORDER = ['start', 'today', 'tasks', 'reqs', 'monday', 'sent', 'money', 'stores', 'checks', 'maps'];
  window.GN_MANUAL = { CHANGES, SECTIONS, ORDER };
  if (typeof document === 'undefined') return;

  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SEEN = 'gn_manual_seen', newest = CHANGES[0] ? CHANGES[0][0] + '#' + CHANGES.length : '';
  const css = `#gnm-b{position:fixed;right:20px;bottom:20px;z-index:60;border:0;border-radius:999px;background:#16181d;color:#fff;font:700 15px/1 inherit;padding:14px 18px;box-shadow:0 6px 18px rgba(0,0,0,.18);cursor:pointer}
#gnm-b i{position:absolute;top:6px;right:8px;width:10px;height:10px;border-radius:50%;background:#e0245e;box-shadow:0 0 0 2px #fff}
#gnm{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);z-index:61;background:#fff;border-left:1px solid #dde1e7;box-shadow:-8px 0 24px rgba(0,0,0,.08);display:flex;flex-direction:column}
#gnm[hidden]{display:none}#gnm header{display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid #dde1e7}
#gnm header b{flex:1;font-size:17px}#gnm header{background:#16181d;color:#fff}
#gnm header button{border:1px solid #fff;background:#fff;color:#16181d;border-radius:8px;padding:7px 12px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;min-width:0;width:auto;height:auto;line-height:1.3} /* 관리페이지 공통 header 글자색(흰색)을 받아 글자가 안 보이던 것 고침 */
#gnm .gnm-body{overflow:auto;padding:8px 12px 80px}#gnm details{border-bottom:1px solid #eef0f4}#gnm details>summary{list-style:none;cursor:pointer;padding:13px 6px;font-weight:700;display:flex;align-items:center;gap:8px}
#gnm details>summary::-webkit-details-marker{display:none}#gnm details>summary:before{content:'▸';color:#5f6672;width:12px}#gnm details[open]>summary:before{content:'▾'}
#gnm details details>summary{font-weight:600;padding:9px 6px 9px 18px;font-size:14px}#gnm details details[open]>summary{color:#e0245e}
#gnm .gnm-in{padding:0 6px 8px 18px}#gnm ul{margin:0 0 8px 0;padding:0 0 0 36px;font-size:14px;line-height:1.6;color:#2b2f36}
#gnm .gnm-new{background:#fff6f8;border-radius:10px;margin:8px 0}#gnm .gnm-new ul{padding-left:24px}#gnm .gnm-d{color:#5f6672;font-size:12px;margin-right:6px}
#gnm .here{font-size:11px;font-weight:700;color:#e0245e;border:1px solid #e0245e;border-radius:999px;padding:1px 6px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const btn = document.createElement('button'); btn.id = 'gnm-b'; btn.type = 'button'; btn.textContent = '📖 매뉴얼'; btn.setAttribute('aria-controls', 'gnm');
  const box = document.createElement('aside'); box.id = 'gnm'; box.hidden = true; box.setAttribute('aria-label', '관리페이지 매뉴얼');
  document.body.append(btn, box);
  const seen = () => { try { return localStorage.getItem(SEEN) === newest; } catch (e) { return true; } };
  const dot = () => { const has = btn.querySelector('i'); if (!seen() && !has) btn.insertAdjacentHTML('beforeend', '<i title="새로 바뀐 내용이 있어요"></i>'); if (seen() && has) has.remove(); };
  const cur = () => { const b = document.querySelector('[data-tab][aria-selected="true"]'); return b ? b.dataset.tab : 'start'; };
  function draw() {
    const here = cur(), fresh = !seen();
    box.innerHTML = `<header><b>관리페이지 매뉴얼</b><button type="button" data-gnm-fold>모두 접기</button><button type="button" data-gnm-x aria-label="닫기">닫기</button></header><div class="gnm-body">
<details class="gnm-new" data-top ${fresh ? 'open' : ''}><summary>최근 바뀐 것 ${fresh ? '<span class="here">새로</span>' : ''}</summary><div class="gnm-in"><ul>${CHANGES.slice(0, 8).map(c => `<li><span class="gnm-d">${esc(c[0].slice(5).replace('-', '/'))}</span>${esc(c[1])}</li>`).join('')}</ul></div></details>
${ORDER.filter(k => SECTIONS[k]).map(k => `<details data-top data-k="${k}" ${!fresh && k === here ? 'open' : ''}><summary>${esc(SECTIONS[k].t)} ${k === here ? '<span class="here">지금 화면</span>' : ''}</summary><div class="gnm-in">${SECTIONS[k].items.map(it => `<details><summary>${esc(it.h)}</summary><ul>${it.L.map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>`).join('')}</div></details>`).join('')}</div>`;
    if (fresh) { try { localStorage.setItem(SEEN, newest); } catch (e) {} }
    dot();
  }
  // 하나를 펼치면 같은 층의 다른 것은 접힘
  box.addEventListener('toggle', e => { const d = e.target; if (!d.open || d.tagName !== 'DETAILS') return; const p = d.parentElement; p.querySelectorAll(':scope > details[open]').forEach(x => { if (x !== d) x.open = false; }); }, true);
  box.addEventListener('click', e => {
    if (e.target.closest('[data-gnm-x]')) { box.hidden = true; btn.hidden = false; return; }
    if (e.target.closest('[data-gnm-fold]')) box.querySelectorAll('details[open]').forEach(x => { x.open = false; });
  });
  btn.addEventListener('click', () => { draw(); box.hidden = false; btn.hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { box.hidden = true; btn.hidden = false; } });
  dot();
})();
