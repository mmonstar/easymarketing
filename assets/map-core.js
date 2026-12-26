/* 가게나와 지도등록 도우미: 사장님이 보낸 자료 한 벌로 지도 4곳의 입력 문구와 다음 할 일을 만든다.
   화면(사장님 페이지·관리자)과 시험 코드가 같이 쓴다. 외부 서비스에 접속하지 않으며, 사장님이 주지 않은 사실은 지어내지 않는다.
   store = {id,name,addr,addr2,zip,tel,cat,hours:{mon:['09:00','19:00']|null,...},closed,items:[{n,p}],parking,way,intro,keywords:[],
            site,naverId,gmail,slot,cert,consentAt,has:{naver:'있음|없음|모름',...},prog:{_:{req,due},naver:{st,at,next,memo,steps:{단계:'[고른 답 ]날짜'}},...}}
   단계(steps)는 관리자 '지도등록' 화면과 대행 매뉴얼이 함께 쓰는 순서다. 순서를 바꾸면 매뉴얼도 고칠 것 */
(function (root) {
  const MAPS = [
    { k: 'naver', n: '네이버', url: 'https://new.smartplace.naver.com/', wait: 5 },
    { k: 'kakao', n: '카카오맵', url: 'https://business.kakao.com/', wait: 3 },
    { k: 'google', n: '구글', url: 'https://business.google.com/', wait: 5 },
    { k: 'tmap', n: '티맵', url: 'https://www.tmap.co.kr/my_tmap/my_map_tip/map_tip.do', wait: 10 }
  ];
  const DAYS = [['mon', '월'], ['tue', '화'], ['wed', '수'], ['thu', '목'], ['fri', '금'], ['sat', '토'], ['sun', '일']];
  const GDAY = { mon: 'MONDAY', tue: 'TUESDAY', wed: 'WEDNESDAY', thu: 'THURSDAY', fri: 'FRIDAY', sat: 'SATURDAY', sun: 'SUNDAY' };
  // 관리자가 고르는 상태. 비어 있으면 자료를 보고 '자료 대기' 또는 '제출 준비'로 자동 표시
  const STATES = ['심사 중', '인증 대기', '보류', '마무리', '완료'];
  const DUE = 7; // 처리 예정일: 신청일부터 며칠 뒤 (대표 결정 2026-12-23)
  const AREA = { 서울: '02', 경기: '031', 인천: '032', 강원: '033', 충남: '041', 충청남도: '041', 대전: '042', 충북: '043', 충청북도: '043', 세종: '044', 부산: '051', 울산: '052', 대구: '053', 경북: '054', 경상북도: '054', 경남: '055', 경상남도: '055', 전남: '061', 전라남도: '061', 광주: '062', 전북: '063', 전라북도: '063', 제주: '064' };
  const t = v => String(v == null ? '' : v).trim();
  const cut = (v, n) => { const a = [...t(v)]; return a.length <= n ? a.join('') : a.slice(0, n - 1).join('').trim() + '…'; };
  const digits = v => t(v).replace(/\D/g, '');

  function telKind(v) {
    const d = digits(v);
    if (!d) return '';
    if (/^01[016789]\d{7,8}$/.test(d)) return '휴대폰';
    if (/^050\d{8,9}$/.test(d)) return '안심번호';
    if (/^070\d{8}$/.test(d)) return '인터넷전화';
    if (/^(02\d{7,8}|0[3-6]\d\d{7,8})$/.test(d)) return '유선';
    if (/^1\d{7}$/.test(d)) return '대표번호';
    return '확인 필요';
  }
  function telFmt(v) {
    const d = digits(v);
    if (/^1\d{7}$/.test(d)) return d.slice(0, 4) + '-' + d.slice(4);
    const h = d.startsWith('02') ? 2 : /^050\d{9}$/.test(d) ? 4 : 3;
    return d.length < 9 ? t(v) : [d.slice(0, h), d.slice(h, -4), d.slice(-4)].join('-');
  }
  // 같은 시간인 요일을 묶어 '월~금 08:00~19:00' 처럼
  function hoursText(h) {
    if (!h) return '';
    const out = []; let i = 0;
    const key = d => h[d] ? h[d].join('~') : '';
    while (i < 7) {
      let j = i; while (j < 6 && key(DAYS[j + 1][0]) === key(DAYS[i][0])) j++;
      const v = key(DAYS[i][0]);
      if (v) out.push((i === j ? DAYS[i][1] : DAYS[i][1] + '~' + DAYS[j][1]) + ' ' + v);
      i = j + 1;
    }
    const off = DAYS.filter(d => !h[d[0]]).map(d => d[1]);
    if (out.length && off.length) out.push(off.join('·') + ' 휴무');
    return out.join(', ');
  }
  const items = s => (s.items || []).filter(x => t(x.n));
  const price = p => { const d = digits(p); return d ? (+d).toLocaleString('en-US') + '원' : ''; };
  const itemsText = s => items(s).map(x => [t(x.n), price(x.p)].filter(Boolean).join(' ')).join('\n');
  const dong = s => { const m = t(s.addr).match(/[가-힣0-9]+(시|군|구)(?=\s|$)/g); return m ? m[m.length - 1] : ''; };

  function describe(s, max) {
    const L = [], names = items(s).map(x => t(x.n)), h = hoursText(s.hours);
    if (t(s.intro)) L.push(t(s.intro).replace(/([^.!?])$/, '$1.'));
    L.push([dong(s) && dong(s) + '에 있는', t(s.cat), t(s.name) + '입니다.'].filter(Boolean).join(' '));
    if (names.length) L.push('대표 상품: ' + names.join(', ') + '.');
    if (h) L.push('영업시간: ' + h + (t(s.closed) ? ' (' + t(s.closed) + ')' : '') + '.');
    if (t(s.parking)) L.push('주차: ' + t(s.parking) + '.');
    if (t(s.way)) L.push('찾아오시는 길: ' + t(s.way).replace(/([^.!?])$/, '$1.'));
    let r = ''; // 문장 단위로 채워 중간에 끊기지 않게
    for (const x of L) { if ([...(r + ' ' + x)].length > max) continue; r = (r + ' ' + x).trim(); }
    return r;
  }
  // 티맵은 가운뎃점·말줄임표·그림문자가 있으면 제출이 막힌다
  const plain = v => t(v).replace(/[·ㆍ•]/g, ', ').replace(/…/g, '').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '').replace(/ {2,}/g, ' ').trim();
  const tags = s => [...new Set((s.keywords || []).concat(items(s).map(x => x.n), s.cat || []).map(x => t(x).replace(/\s+/g, '')).filter(Boolean))];

  /** 지도별 입력 칸. [칸 이름, 넣을 값, 참고] */
  function fields(s, k) {
    const nm = t(s.name), tel = telFmt(s.tel), kind = telKind(s.tel), addr = [t(s.addr), t(s.addr2)].filter(Boolean).join(' '), h = hoursText(s.hours);
    const hx = h + (t(s.closed) ? '\n' + t(s.closed) : '');
    if (k === 'naver') return [['업종 검색', t(s.cat), '바꾸면 입력한 내용이 지워지니 먼저 정확히 고르기'], ['업체명', nm], ['대표키워드', tags(s).slice(0, 5).join(', '), '5개까지'], ['전화번호', tel, kind === '휴대폰' ? '휴대폰은 인증번호 필요' : ''], ['주소', addr, '지도 핀 위치도 확인'], ['영업시간', hx], ['메뉴·상품', itemsText(s)], ['주차', t(s.parking)], ['찾아오는 길', t(s.way)], ['소개', describe(s, 1000)], ['홈페이지', t(s.site)], ['사장님 네이버 ID', t(s.naverId), '주인 권한을 넘길 때']];
    if (k === 'kakao') return [['사업자등록번호', '', '등록증을 보고 입력해 이미 있는 매장인지 먼저 조회'], ['매장명', nm], ['주소', addr], ['전화번호', tel], ['한 줄 소개', cut(t(s.intro) || describe(s, 50), 50), '50자까지'], ['태그', tags(s).filter(x => [...x].length <= 8).slice(0, 5).join(', '), '8자 이하로 5개까지'], ['영업시간', hx], ['상품·가격', itemsText(s), '추천 표시는 2개까지'], ['홈페이지', t(s.site)]];
    if (k === 'google') return [['비즈니스 이름', nm], ['카테고리', t(s.cat), '구글 목록에서 가장 가까운 것 고르기'], ['주소', addr], ['전화번호', tel], ['웹사이트', t(s.site)], ['영업시간', hx], ['설명', describe(s, 750), '750자까지'], ['초대할 사장님 이메일', t(s.gmail), '소유자는 사장님, 우리는 관리자']];
    const ok = kind === '유선' || kind === '인터넷전화';
    return [['업체명', plain(nm.replace(/^\s*(주식회사|\(주\)|㈜)\s*|\s*(주식회사|\(주\)|㈜)\s*$/g, '')), '주식회사는 빼기'], ['주소', plain(addr)], ['전화번호', ok ? tel : '', ok ? '' : '지역번호·070만 받음'], ['영업시간', plain(hx)], ['주차', plain(s.parking)], ['찾아가는 길', cut(plain(s.way), 500).replace(/…$/, ''), '500자까지'], ['소개글', plain(describe(s, 1000)), '1,000자까지'], ['기타요청', ok || !tel ? '' : '대표 전화 ' + tel, '']];
  }
  /** 이 지도에 내기 전에 꼭 있어야 하는 것 */
  function missing(s, k) {
    const m = [], need = (v, n) => { if (!t(v)) m.push(n); };
    if (!s.consentAt && !s.agreedAt) m.push('대행 동의');
    need(s.name, '가게 이름'); need(s.addr, '주소'); need(s.cat, '업종'); need(hoursText(s.hours), '영업시간');
    if (k === 'naver' || k === 'kakao') { need(s.tel, '전화번호'); need(s.cert, '사업자등록증'); }
    if (k === 'naver') { if (!items(s).length) m.push('상품·가격'); need(s.naverId, '네이버 ID'); }
    if (k === 'google') need(s.gmail, '구글 이메일');
    return m;
  }
  /** 미리 알아 둘 점 */
  function warnings(s) {
    const w = [], kind = telKind(s.tel), d = digits(s.tel), a = AREA[Object.keys(AREA).find(x => t(s.addr).startsWith(x))];
    if (kind === '확인 필요') w.push('전화번호 형식을 확인해 주세요.');
    if (kind === '유선' && a && !d.startsWith(a)) w.push('전화 지역번호가 주소 지역(' + a + ')과 달라요. 네이버에서 막힐 수 있어요.');
    if (['휴대폰', '안심번호', '대표번호'].includes(kind)) w.push('티맵은 이 번호를 전화 칸에 받지 않아 기타요청에 넣었어요.');
    if (/^(주식회사|\(주\)|㈜)/.test(t(s.name))) w.push('간판 이름과 같은지 확인해 주세요.');
    if (t(s.gmail) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t(s.gmail))) w.push('구글 이메일 형식을 확인해 주세요.');
    return w;
  }
  const P = (s, k) => (s.prog && s.prog[k]) || {};
  function state(s, k) { return P(s, k).st || (missing(s, k).length ? '자료 대기' : '제출 준비'); }
  function path(s, k) { const h = (s.has || {})[k] || '모름'; return h === '있음' ? '권한 받기' : h === '없음' ? '새로 등록' : '등록 여부 확인'; }
  // 영업일 더하기(주말만 뺌, 공휴일은 직접 조정)
  function addBiz(day, n) { const d = new Date(day + 'T00:00:00Z'); while (n > 0) { d.setUTCDate(d.getUTCDate() + 1); if (d.getUTCDay() % 6) n--; } return d.toISOString().slice(0, 10); }
  function addDays(day, n) { return new Date(Date.parse(day + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10); }
  function setState(s, k, st, today, wait) {
    const m = MAPS.find(x => x.k === k), p = Object.assign({}, P(s, k), { st, at: today });
    p.next = st === '심사 중' ? addBiz(today, wait || m.wait) : st === '보류' ? today : '';
    s.prog = Object.assign({}, s.prog, { [k]: p }); return s;
  }

  /* ---- 지도별 처리 순서 ----
     {id, t:제목, who:'우리|사장님', do:[할 일], link:[이름,주소], copy:'all'|[칸 이름], msg:카톡 종류, pick:[[값,버튼,상태]], sets:상태, wait:영업일} */
  const PICK = (s, k, id) => { const v = t((P(s, k).steps || {})[id]).split(' '); return v.length > 1 ? v[0] : ''; };
  const RESULT = [['승인', '승인됐어요', '마무리'], ['보류', '보류됐어요', '보류']];
  /* 사장님만 할 수 있는 일은 두 단계로 나눈다: ① 준비해서 카톡으로 안내(ask, 우리) ② 했다는 답 기다리기(who:'사장님'). 답이 오면 그다음은 우리가 마무리한다 */
  const TOLD = '안내를 보냈어요', wait = { sets: '인증 대기', btn: TOLD };
  function steps(s, k) {
    const q = encodeURIComponent([dong(s), t(s.name)].filter(Boolean).join(' ')), got = id => PICK(s, k, id), L = [];
    const add = (id, ti, o) => L.push(Object.assign({ id, t: ti, who: '우리', do: [] }, o));
    const redo = () => { if (got('result') === '보류') add('redo', k === 'google' ? '영상을 다시 올려 달라고 안내하기' : '보류 사유 고쳐서 다시 내기', { memo: 1, msg: k === 'google' ? '구글다시' : '', btn: k === 'google' ? '다시 올렸다고 답이 왔어요' : '다시 냈어요', do: [k === 'naver' ? '스마트플레이스 > 내 업체에서 보류 사유를 봐요.' : k === 'kakao' ? '매장관리 > 매장 관리 이력에서 사유를 봐요. 다시 낼 때는 전에 낸 서류도 모두 다시 붙여요.' : k === 'google' ? '비즈니스 프로필에서 안내를 읽어요. 영상에 간판, 거리, 계산대가 한 번에 이어서 나왔는지 봐요.' : '이름과 주소를 다시 확인하고 제보를 한 번 더 넣어요.', '아래에 사유를 적고, 고친 뒤 버튼을 눌러요. 확인할 날이 새로 잡혀요.'] }); };
    const data = () => add('data', '자료 확인', { auto: 1, do: ['대행 동의와 이 지도에 필요한 자료가 다 있는지 봐요. 다 있으면 저절로 표시돼요.'], msg: '자료' });
    if (k !== 'tmap') data(); // 티맵은 자료 없이 먼저 찾아보고, 맞으면 거기서 끝난다

    if (k === 'naver') {
      add('find', '네이버 지도에서 가게 찾기', { link: ['네이버 지도에서 찾아보기', 'https://map.naver.com/p/search/' + q], do: ['가게 이름으로 찾고, 안 나오면 전화번호로도 찾아요.', '이미 있는데 새로 넣으면 중복으로 보류돼요. 있던 가게를 지우면 리뷰도 같이 사라지니 지우지 마세요.'], pick: [['있음', '이미 있어요', ''], ['없음', '없어요', '']] });
      if (got('find') === '있음') {
        add('own', '지금 주인이 누구인지 여쭤보기', { msg: '주인', do: ['네이버에서 이 가게를 관리하는 아이디가 있는지 사장님께 물어봐요.'], pick: [['사장님', '사장님 아이디예요', ''], ['모름', '모르거나 다른 사람이에요', '']] });
        add('ask', '권한 넘기는 방법을 카톡으로 안내하기', { msg: got('own') === '모름' ? '주인변경' : '위임', do: ['우리 네이버 아이디를 적고 아래 문구를 복사해 보내요. 비밀번호는 받지 않아요.', '네이버 예약·주문을 쓰는 가게는 권한관리에 먼저 우리를 운영자로 넣어야 해요. 그 가게면 문구에 한 줄 더 적어요.'], ...wait });
        add('grant', '사장님이 권한 넘기기', { who: '사장님', msg: got('own') === '모름' ? '주인변경' : '위임', do: (got('own') === '모름' ? ['먼저 사장님 네이버 아이디로 주인 변경을 해요: 업체 찾기 > 전화번호로 조회 > 주인 변경. 가게 전화로 오는 자동 전화를 받으면 바로 바뀌어요.', '자동 전화는 3분 간격으로 3번까지예요. 안 되면 사업자등록증으로 신청하고, 영업일로 최대 5일 걸려요.'] : []).concat(['내 업체 > 가게 이름 > 더보기(⋯) > 주인 권한 위임에 우리 아이디를 넣어요.', '넘겼다는 답이 오면 바로 다음 단계로 가요.']), btn: '했다고 답이 왔어요' });
        add('accept', '등록 내역에서 권한 수락하기', { link: ['스마트플레이스 열기', 'https://new.smartplace.naver.com/'], do: ['우리 네이버 아이디로 들어가 ‘등록 내역’에서 수락해요. 1주일이 지나면 취소돼요.'], btn: '수락했어요', sets: '마무리' });
        add('fill', '틀린 내용 고치고 저장하기', { link: ['스마트플레이스 열기', 'https://new.smartplace.naver.com/'], copy: 'all', do: ['아래 내용과 다른 칸을 고쳐요.', '칸마다 저장 버튼을 눌러야 반영돼요.'], sets: '마무리' });
      } else {
        if (telKind(s.tel) === '휴대폰') {
          add('ask', '인증번호 받을 시간을 카톡으로 맞추기', { msg: '번호', do: ['대표 전화가 휴대폰이라, 등록을 넣는 중에 사장님 휴대폰으로 인증번호가 가요. 그 자리에서 넣어야 해서 미리 보내 둘 수 없어요.', '유선전화나 070 번호로 등록하면 이 단계가 없어요. 가게에 유선전화가 있는지 먼저 봐요.'], ...wait });
          add('ready', '지금 된다는 답 기다리기', { who: '사장님', msg: '번호', do: ['답이 오면 등록 화면을 열고 인증번호 전송을 눌러요.', '문자가 안 오면 1588-3821이 차단돼 있는지 봐 달라고 해요.'], btn: '지금 된다고 답이 왔어요' });
        }
        add('submit', '새로 등록 넣기', { link: ['스마트플레이스 열기', 'https://new.smartplace.naver.com/'], copy: 'all', cert: 1, do: ['우리 네이버 아이디로 들어가 업체 신규 등록을 눌러요.', '업종부터 정확히 골라요. 나중에 바꾸면 적은 내용이 지워져요.', '사업자등록증을 올리고 중복 조회를 해요. 우리 가게가 나오면 멈추고 앞 단계를 ‘이미 있어요’로 바꿔요.', '업체명은 간판이나 등록증 그대로 적어요. 지역 이름이나 홍보 글을 붙이면 보류돼요.', '지도 핀 위치를 확인하고 신청해요.'].concat(telKind(s.tel) === '휴대폰' ? ['인증번호 전송을 누르고, 사장님이 보내 주신 번호를 바로 넣어요. 번호는 어디에도 적어 두지 않아요.'] : []), btn: '신청을 넣었어요', sets: '심사 중' });
        add('result', '심사 결과 확인하기', { do: ['결과는 신청한 네이버 아이디의 이메일로 와요. 영업일로 2시간에서 5일 걸려요.'], pick: RESULT }); redo();
      }
      add('back', '주인 권한을 누가 가질지 정하기', { copy: ['사장님 네이버 ID'], do: ['사장님이 직접 들어가 볼 일이 없으면 우리가 계속 관리해요. 그만두실 때 7영업일 안에 돌려드려요.', '사장님이 리뷰 답글이나 예약을 직접 하시면 지금 넘겨요. 아래 순서예요.', '내 업체 > 가게 이름 > 더보기(⋯) > 주인 권한 위임에서 사장님 아이디를 넣어요.', '사장님이 1주일 안에 ‘등록 내역’에서 수락하면 끝나요.'], msg: '넘기기', pick: [['나중', '우리가 계속 관리해요', ''], ['넘김', '사장님이 수락했어요', '']] });
      add('check', '손님처럼 검색해서 확인하기', { link: ['네이버 지도에서 찾아보기', 'https://map.naver.com/p/search/' + q], do: ['승인 뒤 3시간쯤 지나면 나와요. 이름, 전화, 영업시간, 핀 위치를 봐요.'], btn: '잘 나와요. 완료', sets: '완료' });
    }

    if (k === 'kakao') {
      add('find', '사업자등록번호로 매장 조회하기', { link: ['카카오비즈니스 열기', 'https://business.kakao.com/'], cert: 1, do: ['우리 카카오계정으로 들어가 매장관리에서 사업자등록번호로 조회해요. 번호는 등록증을 보고 넣어요.', '카카오맵에서도 이름으로 한 번 찾아봐요.'], pick: [['있음', '이미 있어요', ''], ['없음', '없어요', '']] });
      add('submit', got('find') === '있음' ? '관리 권한 신청하기' : '새 매장으로 등록하기', { link: ['카카오비즈니스 열기', 'https://business.kakao.com/'], copy: 'all', cert: 1, do: [got('find') === '있음' ? '조회된 매장에서 ‘관리자 권한 등록하기’를 눌러요.' : '‘내 매장을 새로 등록할래요’를 누르고 아래 내용을 넣어요.', '사업자등록증을 붙이고 비즈니스 심사에 동의한 뒤 신청해요.', '서류를 더 달라고 하면 무엇인지 메모하고 사장님께 부탁해요.'], btn: '신청을 넣었어요', sets: '심사 중' });
      add('result', '심사 결과 확인하기', { do: ['결과는 신청한 카카오계정의 카톡으로 와요.'], pick: RESULT }); redo();
      add('fill', '소개·시간·상품 채우기', { copy: ['한 줄 소개', '태그', '영업시간', '상품·가격', '홈페이지'], do: ['매장관리에서 빈칸을 채워요. 추천 상품은 2개까지예요.', '사장님이 보내 준 사진이 있으면 같이 올려요.'] });
      add('check', '손님처럼 검색해서 확인하기', { link: ['카카오맵에서 찾아보기', 'https://map.kakao.com/?q=' + q], do: ['이름, 전화, 영업시간, 핀 위치를 봐요.'], btn: '잘 나와요. 완료', sets: '완료' });
    }

    if (k === 'google') {
      const g = got('find');
      add('find', '구글 지도에서 가게 찾기', { link: ['구글 지도에서 찾아보기', 'https://www.google.com/maps/search/?api=1&query=' + q], do: ['가게가 나오면 정보에 ‘비즈니스에 대한 소유권 주장’이 있는지 봐요.', '그 글이 없으면 이미 누가 관리하는 가게예요. 사장님 계정인지 먼저 여쭤봐요.'], pick: [['없음', '없어요', ''], ['주인없음', '있고, 주인이 없어요', ''], ['사장님', '사장님이 이미 관리해요', ''], ['다른사람', '다른 사람이 관리해요', '']] });
      if (g !== '사장님') {
        if (g === '다른사람') {
          add('req', '권한 요청 방법을 카톡으로 안내하기', { msg: '구글요청', do: ['사장님 구글 계정으로 직접 요청해야 해요. 아래 문구를 복사해 보내요.'], ...wait });
          add('sent', '사장님이 권한 요청 보내기', { who: '사장님', msg: '구글요청', do: ['‘액세스 요청’을 누르고 양식을 내요. 지금 관리하는 사람이 3일 안에 답해야 해요.'], btn: '요청했다고 답이 왔어요', sets: '심사 중', wait: 3 });
          add('got', '권한 요청 결과 확인하기', { msg: '구글결과', do: ['결과는 사장님 이메일로 와요. 아래 문구로 여쭤봐요.', '3일 동안 답이 없으면 확인 이메일의 ‘요청 보기’에서 ‘확인’을 누르고 직접 인증해요. 이 버튼이 없을 때도 있어요.', '거절되면 이의 신청을 하거나 구글 고객센터에 물어봐요.'], pick: [['허락', '허락됐어요', '마무리'], ['직접', '직접 인증해야 해요', '마무리']] });
        }
        if (g !== '다른사람' || got('got') === '직접') {
          add('ask', '가게 등록과 영상 찍는 법을 카톡으로 안내하기', { msg: '구글', copy: ['비즈니스 이름', '카테고리', '주소', '전화번호'], do: ['사장님이 그대로 넣으실 수 있게 아래 내용이 문구에 들어가요. 틀린 곳이 없는지 먼저 봐요.', '반드시 사장님 구글 계정으로 해요. 비밀번호는 받지 않아요.'], ...wait });
          add('video', '사장님이 등록하고 인증 영상 올리기', { who: '사장님', msg: '구글', do: ['영상은 구글 화면에서 바로 찍어야 해요. 미리 찍어 둔 영상은 올릴 수 없어서, 우리가 받아서 대신 올리지 못해요.', '막혔다고 하시면 화면을 캡처해 달라고 해요.', '다른 인증 방법이 나오면 그 안내대로 하시면 돼요.'], btn: '영상을 올렸다고 답이 왔어요', sets: '심사 중' });
          add('result', '인증 결과 확인하기', { msg: '구글결과', do: ['영업일로 최대 5일 걸려요. 결과는 사장님 구글 계정으로 와서 아래 문구로 여쭤봐요.'], pick: RESULT }); redo();
        }
      }
      add('invite', '관리자로 초대하는 방법을 카톡으로 안내하기', { msg: '구글초대', do: ['우리 구글 이메일을 적고 아래 문구를 복사해 보내요. 소유자는 계속 사장님이에요.'], ...wait });
      add('invited', '사장님이 우리를 관리자로 초대하기', { who: '사장님', msg: '구글초대', do: ['더보기(⋮) > 비즈니스 프로필 설정 > 사용자 및 액세스 권한 > 추가 > 우리 이메일 > 관리자.', '답이 오면 우리 이메일에서 초대를 수락해요. 7일 동안은 못 쓰는 기능이 일부 있어요.'], btn: '답을 받고 수락했어요', sets: '마무리' });
      add('fill', '소개·시간·홈페이지 채우기', { copy: ['웹사이트', '영업시간', '설명'], do: ['홈페이지 주소를 꼭 넣어요. 60일 뒤 구글 자동 등록을 신청할 때 필요해요.'], sets: '마무리' });
      add('check', '손님처럼 검색해서 확인하기', { link: ['구글 지도에서 찾아보기', 'https://www.google.com/maps/search/?api=1&query=' + q], do: ['이름, 전화, 영업시간, 핀 위치를 봐요.'], btn: '잘 나와요. 완료', sets: '완료' });
    }

    if (k === 'tmap') {
      const site = ['티맵 장소 화면 열기', 'https://www.tmap.co.kr/my_tmap/my_map_tip/map_tip.do'];
      add('find', '티맵에서 가게 찾기', { link: site, do: ['PC의 티맵 장소정보 제보 화면에서 가게 이름으로 찾아요. 로그인과 서류는 필요 없어요.', '등록한 적이 없어도 이미 나오는 가게가 많아요. 이름, 주소, 전화가 맞으면 여기서 끝나요.', '없으면 카카오맵 등록이 끝난 뒤 한 번 더 찾아보고, 그래도 없을 때 새로 제보해요.', '이름 뒤에 주차장이나 정문이 붙은 줄은 우리 가게가 아니에요.'], pick: [['맞음', '있고 다 맞아요. 완료', '완료'], ['있음', '있는데 틀린 곳이 있어요', ''], ['없음', '없어요', '']] });
      if (got('find') !== '맞음') {
      data();
      add('submit', got('find') === '있음' ? '틀린 정보 고쳐 달라고 하기' : '새 장소로 제보하기', { link: site, copy: 'all', do: [got('find') === '있음' ? '찾은 가게를 골라 정보 수정 요청을 눌러요.' : '도로명 주소로 위치를 찾고 업체 신규 등록을 눌러요.', '낸 뒤에는 되돌릴 수 없으니 이름과 주소를 한 번 더 봐요.'], btn: got('find') === '있음' ? '수정을 요청했어요' : '제보를 넣었어요', sets: '심사 중' });
      add('result', '티맵에서 나오는지 확인하기', { do: ['따로 연락이 오지 않아요. 1~2주 뒤 휴대폰 티맵에서 가게 이름으로 찾아봐요.'], pick: [['나와요', '잘 나와요. 완료', '완료'], ['보류', '아직 안 나와요', '보류']] }); redo();
      }
    }
    L.forEach(x => { const v = t((P(s, k).steps || {})[x.id]); x.done = x.auto ? !missing(s, k).length : !!v; x.at = v.split(' ').pop(); x.got = got(x.id); });
    return L;
  }
  const current = (s, k) => steps(s, k).find(x => !x.done);
  /** 단계 하나를 끝냈다고 표시. 상태와 확인할 날도 같이 바뀐다 */
  function tick(s, k, id, val, today) {
    const x = steps(s, k).find(y => y.id === id); if (!x || x.auto) return s;
    const o = (x.pick || []).find(y => y[0] === val); if (x.pick && !o) return s;
    const d = Object.assign({}, P(s, k).steps); let st = x.pick ? o[2] : x.sets;
    if (id === 'redo') { delete d.result; st = '심사 중'; } else d[id] = (x.pick ? val + ' ' : '') + today;
    s.prog = Object.assign({}, s.prog, { [k]: Object.assign({ st: '', at: '', next: '' }, P(s, k), { steps: d }) });
    return st ? setState(s, k, st, today, x.wait) : s;
  }
  /** 잘못 누른 단계 되돌리기: 그 단계와 뒤 단계를 지우고 상태를 다시 계산 */
  function untick(s, k, id) {
    const L = steps(s, k), i = L.findIndex(x => x.id === id), d = Object.assign({}, P(s, k).steps); if (i < 0) return s;
    L.slice(i).forEach(x => delete d[x.id]);
    s.prog = Object.assign({}, s.prog, { [k]: Object.assign({}, P(s, k), { st: '', at: '', next: '', steps: d }) });
    L.slice(0, i).forEach(x => { const st = x.pick ? (x.pick.find(y => y[0] === x.got) || [])[2] : x.sets; if (x.done && st) setState(s, k, st, x.at, x.wait); });
    return s;
  }
  /** 지도 검색 결과에서 우리 가게 찾기. list = [{n:이름, a:도로명주소, t:전화}]
      v: '맞음'(이름·주소·전화 모두 같음) | '다름'(우리 가게인데 diff가 다름) | '비슷'(이름만 비슷, 사람이 확인) | '없음' */
  function match(s, list) {
    const nz = v => t(v).toLowerCase().replace(/주식회사|\(주\)|㈜|[^0-9a-z가-힣]/g, ''), road = v => { const m = t(v).match(/([가-힣0-9.·]+(?:로|길))\s*(\d+(?:-\d+)?)/); return m ? m[1] + m[2] : ''; };
    const me = nz(s.name), ar = road(s.addr), tel = digits(s.tel), out = [];
    for (const x of list || []) {
      const n = nz(x.n); if (!me || !n || /(주차장|정문|후문|입구)$/.test(n) && !/(주차장|정문|후문|입구)$/.test(me)) continue;
      const name = n === me, near = name || (Math.min(n.length, me.length) > 1 && (n.includes(me) || me.includes(n))), a = !!ar && road(x.a) === ar, p = !!tel && digits(x.t) === tel;
      if (!near && !(a && p)) continue;
      // 전화를 아직 받지 않은 가게는 전화를 '다름'으로 치지 않는다
      const diff = [!name && '이름', !a && '주소', !!tel && !p && '전화'].filter(Boolean);
      out.push(Object.assign({}, x, { diff, v: a || p ? (diff.length ? '다름' : '맞음') : '비슷' }));
    }
    const R = ['맞음', '다름', '비슷']; out.sort((x, y) => R.indexOf(x.v) - R.indexOf(y.v));
    return { v: out.length ? out[0].v : '없음', list: out.slice(0, 5) };
  }
  /** 대행 요청의 날짜. 신청일은 사장님이 동의하고 자료를 처음 보낸 날, 완료일은 네 지도가 모두 끝난 날 */
  function dates(s, today) {
    const m = (s.prog && s.prog._) || {}, req = m.req || t(s.consentAt).slice(0, 10), ok = /^\d{4}-/.test(req), due = m.due || (ok ? addDays(req, DUE) : '');
    const all = MAPS.every(x => state(s, x.k) === '완료'), done = all ? MAPS.map(x => P(s, x.k).at || '').sort().pop() : '';
    // 우리 손을 떠나 심사 중이면 늦은 것이 아님
    const ours = MAPS.some(x => !['심사 중', '마무리', '완료'].includes(state(s, x.k))), left = due && today ? Math.round((Date.parse(due) - Date.parse(today)) / 864e5) : null;
    return { req: ok ? req : '', due, done, left, late: !done && ours && left !== null && left < 0 };
  }
  /** 가게 하나에서 가장 먼저 할 일. who: 우리 | 사장님 | 기다림 | 끝 */
  function next(s, today) {
    const r = first(s, today), wait = MAPS.some(m => state(s, m.k) === '자료 대기');
    if (wait && !r.text.startsWith('자료 받기')) r.text += ', 사장님께 빠진 자료 요청';
    return r;
  }
  function first(s, today) {
    const L = MAPS.map(m => ({ m, st: state(s, m.k), p: P(s, m.k) }));
    const f = st => L.filter(x => x.st === st), names = a => a.map(x => x.m.n).join('·');
    let a;
    if ((a = f('보류')).length) return { who: '우리', text: names(a) + ' 보류 사유 확인' };
    if ((a = f('심사 중').filter(x => x.p.next && x.p.next <= today)).length) return { who: '우리', text: names(a) + ' 결과 확인' };
    // 같은 단계끼리 묶어서. 사장님이 해야 넘어가는 단계는 '사장님 차례'로
    const ti = x => (current(s, x.m.k) || { t: '확인' }).t, own = x => (current(s, x.m.k) || {}).who === '사장님';
    const group = (a, who) => { const b = a.filter(x => ti(x) === ti(a[0])); return { who, text: (ti(a[0]).startsWith(names(b)) ? '' : names(b) + ' ') + ti(a[0]) + (a.length > b.length ? ' 외 ' + (a.length - b.length) + '곳' : '') }; };
    // 안내를 보내고 3일 동안 답이 없으면 다시 안내할 차례
    const told = f('인증 대기'), mine = told.filter(x => !own(x)), late = told.filter(x => own(x) && x.p.at && today && addDays(x.p.at, REMIND) <= today);
    const go = f('마무리').concat(mine, f('제출 준비'));
    if ((a = go.filter(x => !own(x))).length) return group(a, '우리');
    if ((a = late).length) return { who: '우리', text: names(a) + ' 안내에 답이 없어요. 다시 여쭤보기' };
    if ((a = told.filter(own)).length) return { who: '사장님', text: names(a) + ' 답 기다리기 (' + a[0].p.at.slice(5).replace('-', '/') + ' 안내)' };
    if ((a = go).length) return group(a, '사장님');
    if ((a = f('자료 대기')).length) return { who: '사장님', text: '자료 받기: ' + [...new Set(a.flatMap(x => missing(s, x.m.k)))].join(', ') };
    if ((a = f('심사 중')).length) return { who: '기다림', text: a.map(x => x.p.next).sort()[0] + ' 결과 확인' };
    return { who: '끝', text: '모두 등록 완료' };
  }
  /** 사장님께 보낼 카톡 문구 */
  const REMIND = 3; // 안내하고 답을 기다리는 날
  // 내 가게 화면 '사장님 답변'에서 보고 답할 수 있는 안내: 문구 → [답변 번호, 사장님께 보이는 제목]. 번호는 12자까지
  // 서버가 이 기능을 알면 mapList가 ask를 주고(s.askOn), 카톡 문구가 그 할 일로 바로 가는 링크로 바뀐다.
  const ASK = { 번호: ['MN-ready', '네이버 인증번호 알려 주기'], 위임: ['MN-grant', '네이버 관리 권한 넘기기'], 주인변경: ['MN-grant', '네이버 주인 확인하고 권한 넘기기'], 구글요청: ['MG-sent', '구글 지도 권한 요청하기'], 구글: ['MG-video', '구글에 가게 넣고 영상 찍기'], 구글초대: ['MG-invited', '구글에서 가게나와 초대하기'] };
  // 지금 사장님 차례인 할 일. 관리자가 저장할 때 함께 보내면 내 가게 화면에 나온다
  function askOf(s, k) {
    if (state(s, k) !== '인증 대기') return null;
    const L = steps(s, k); let x = L.find(y => !y.done);
    if (x && x.id === 'submit') x = L.find(y => y.id === 'ready') || x; // 등록을 넣는 동안에도 번호 칸이 열려 있어야 한다
    const a = x && x.who === '사장님' && ASK[x.msg], g = a && guide(s, x.msg);
    return g ? { ref: a[0], t: a[1], lead: g.lead, how: g.how } : null;
  }
  function guide(s, kind) { const g = message(s, kind, 'guide'); return g && g.how ? g : null; } // 내 가게 화면에 그 할 일을 보여 줄 때 쓴다: {lead 왜, how 순서}
  function message(s, kind, mode) {
    const hi = '안녕하세요, ' + t(s.name) + ' 사장님. 가게나와예요.\n';
    // 동의는 링크 화면이 필요할 때만 묻는다(가입 때 동의한 분께 다시 적지 않음)
    if (kind === '자료') return hi + '지도등록에 이것만 더 있으면 돼요.\n' + [...new Set(MAPS.flatMap(m => missing(s, m.k)))].filter(x => x !== '대행 동의').map(x => '- ' + x).join('\n') + '\n' + (t(s.link) ? '아래 링크에서 넣어 주세요.\n' + t(s.link) + '\n' : '보내 드린 ‘내 가게 화면’ 링크에서 넣어 주세요. ') + '네이버·구글 비밀번호는 받지 않아요.';
    // 사장님께 부탁하는 일 하나: 무엇을 왜(lead), 따라 할 순서(how). 내 가게 화면가 열리면 카톡에는 lead와 링크만 보내고 순서와 답하기는 그 화면에서 본다
    const me = t(s.link).replace('/me/map/', '/me/');
    const END = '다 하시면 이 카톡에 “했어요”라고 답해 주세요. 그다음은 저희가 이어서 마무리할게요.\n막히시면 그 화면을 캡처해 보내 주세요. 비밀번호는 보내지 마세요.';
    const task = (lead, how, end) => mode === 'guide' ? { lead, how } : (mode === 'link' || s.askOn) && me && ASK[kind]
      ? hi + lead + '\n\n아래 링크를 누르면 하실 일이 순서대로 나와요. 답변과 사진도 거기서 보내 주세요.\n' + me + '&ask=' + ASK[kind][0]
      : hi + lead + '\n\n' + how + '\n\n' + (end || END);
    const nid = t((s.ours || {}).naver) || '(우리 네이버 아이디)';
    const D = dates(s), md = v => v ? +v.slice(5, 7) + '월 ' + +v.slice(8, 10) + '일' : '';
    if (kind === '일정') return hi + '지도등록 신청을 잘 받았어요. 가게나와가 처리해 드릴게요.\n- 신청일: ' + md(D.req) + '\n- 처리 예정일: ' + md(D.due) + '\n예정일까지 네이버, 카카오맵, 구글, 티맵에 등록을 넣어 드려요. 그 뒤 지도 회사 확인에 며칠 더 걸릴 수 있어요.' + (t(s.link) ? '\n진행 상황은 여기서 보실 수 있어요.\n' + t(s.link).replace('/me/map/', '/me/') : '');
    if (kind === '주인') return hi + '네이버 지도에 가게가 이미 있어요. 혹시 네이버에서 이 가게를 관리하는 아이디가 있으세요?\n1. 제 아이디로 관리해요\n2. 다른 사람이 해 줬어요\n3. 잘 모르겠어요\n번호로 답해 주세요.';
    if (kind === '주인변경') return task('네이버 지도의 가게 정보를 저희가 고칠 수 있게 준비했어요. 사장님은 두 가지만 해 주세요. 5분쯤 걸려요.', '[1] 사장님 가게로 바꾸기 (가게 전화 옆에서)\n1. 네이버 스마트플레이스에 사장님 아이디로 로그인\n2. 업체 찾기 > 가게 전화번호로 조회 > 주인 변경\n3. 가게 전화로 오는 자동 전화 받고 안내대로 하기\n\n[2] 저희에게 권한 넘기기\n1. 내 업체 > 가게 이름 > 더보기(⋯) > 주인 권한 위임\n2. 아이디 칸에 넣기: ' + nid + '\n\n서비스를 그만두시면 권한은 돌려드려요. 전화를 받기 어려우시면 알려 주세요. 서류로 하는 방법을 안내해 드릴게요.');
    if (kind === '위임') return task('네이버 지도의 가게 정보를 저희가 고칠 수 있게 준비했어요. 사장님은 권한만 넘겨주세요. 3분쯤 걸려요.', '1. 네이버 스마트플레이스에 로그인 > 내 업체 > 가게 이름\n2. 더보기(⋯) > 주인 권한 위임\n3. 아이디 칸에 넣기: ' + nid + '\n\n서비스를 그만두시면 권한은 돌려드려요.');
    if (kind === '번호') return task('네이버 지도에 가게를 등록할 준비가 끝났어요. 등록할 때 사장님 휴대폰으로 네이버 인증번호가 한 번 가요.', '1. 5분쯤 휴대폰을 보실 수 있을 때 “지금 돼요”라고 답해 주세요.\n2. 저희가 바로 등록을 넣으면 네이버에서 문자가 와요.\n3. 문자에 온 번호를 적어 보내 주세요.', '이 카톡에 답해 주시면 돼요. 그다음은 저희가 이어서 마무리할게요. 저희가 먼저 말씀드린 때에 온 번호만 알려 주시고, 비밀번호는 보내지 마세요.');
    if (kind === '넘기기') return hi + '네이버 가게의 주인 권한을 사장님 아이디로 보내 드렸어요. 1주일 안에 네이버 스마트플레이스 > 등록 내역에서 ‘수락’을 눌러 주세요.';
    if (kind === '구글') { const F = Object.fromEntries(fields(s, 'google').map(x => [x[0], x[1]])); return task('구글 지도에 넣을 내용을 준비했어요. 구글은 가게 주인이 직접 확인해야 해서, 사장님 휴대폰으로 한 번만 해 주세요. 가게에서 10분쯤 걸려요.', '[1] ' + (PICK(s, 'google', 'find') === '없음' ? '가게 넣기\n1. https://business.google.com/add 열고 구글 계정으로 로그인\n2. ‘Google에 비즈니스 추가’ 누르기' : '사장님 가게라고 알리기\n1. 구글 지도 앱에서 가게 이름 검색\n2. 정보 > ‘비즈니스에 대한 소유권 주장’ > ‘지금 관리’ 누르기') + '\n3. 물어보면 이대로 넣기\n- 이름: ' + F['비즈니스 이름'] + '\n- 업종: ' + F['카테고리'] + '\n- 주소: ' + F['주소'] + '\n- 전화: ' + F['전화번호'] + '\n\n[2] 가게 영상 찍기\n1. ‘인증받기’ > ‘비즈니스 동영상’ > ‘녹화 시작’ 누르기\n2. 끊지 말고 30초 넘게 찍기: 거리와 간판 > 문 열고 들어가기 > 가게 안 > 계산대 열기\n3. ‘동영상 업로드’ 누르기\n사람 얼굴과 서류는 안 나오게 해 주세요. 미리 찍어 둔 영상은 올릴 수 없어요.'); }
    if (kind === '구글요청') return task('구글 지도의 가게를 지금 다른 분이 관리하고 있어요. 사장님이 권한을 요청해 주시면 돼요. 5분쯤 걸려요.', '1. https://business.google.com/add 열고 구글 계정으로 로그인\n2. 가게 이름으로 찾아 고르기: ' + t(s.name) + '\n3. ‘액세스 요청’을 누르고 빈칸 채워 보내기');
    if (kind === '구글결과') return task('구글에서 결과가 왔는지 확인해 주세요. 사장님 구글 이메일이나 구글 지도 앱 알림에 있어요.', '1. 됐다고 왔어요\n2. 안 됐다고 왔어요\n3. 아직 안 왔어요', '이 카톡에 번호로 답해 주세요. 그다음은 저희가 이어서 할게요.');
    if (kind === '구글다시') return task('구글에서 영상을 한 번 더 찍어 달라고 해요. ‘문제 검토’를 눌러 빠진 것을 보시고 다시 찍어 주세요.', '1. 거리와 간판(가게 이름이 보이게) > 문 열고 들어가기 > 가게 안 > 계산대 열기\n2. 처음에 찍은 것까지 모두 넣어 끊지 말고 30초 넘게\n3. ‘동영상 업로드’ 누르기');
    if (kind === '구글초대') return task((PICK(s, 'google', 'find') === '사장님' ? '구글 지도의 가게 정보를 저희가 고칠 수 있게 관리자로 초대해 주세요.' : '구글 지도 확인이 끝났어요. 저희가 정보를 채울 수 있게 관리자로 초대해 주세요.') + ' 3분쯤 걸려요.', '1. 구글에서 가게 이름 검색 > 더보기(⋮)\n2. 비즈니스 프로필 설정 > 사용자 및 액세스 권한 > 추가\n3. 이메일 칸에 넣기: ' + (t((s.ours || {}).google) || '(우리 구글 이메일)') + '\n4. 권한은 ‘관리자’로 고르기\n\n가게 주인은 계속 사장님이에요.');
    const done = MAPS.filter(m => state(s, m.k) === '완료').map(m => m.n), rest = MAPS.filter(m => state(s, m.k) !== '완료').map(m => m.n);
    return hi + (done.length ? (D.done ? md(D.done) + '에 ' : '') + done.join(', ') + ' 등록이 끝났어요. 가게 이름으로 검색해 보세요.' : '지도등록을 진행하고 있어요.') + (done.length && rest.length ? '\n' + rest.join(', ') + '도 끝나는 대로 알려 드릴게요.' : '');
  }
  /** 구글 공식 API(Business Information v1)로 보낼 모양. 승인 전이라 실제 전송 시험은 못 했음. 카테고리는 구글 목록 값(gcat)을 따로 받아야 함 */
  function googleLocation(s) {
    const time = v => { const [h, m] = v.split(':').map(Number); return m ? { hours: h, minutes: m } : { hours: h }; }, w = t(s.addr).split(/\s+/);
    const o = {
      languageCode: 'ko', title: t(s.name),
      storefrontAddress: { regionCode: 'KR', languageCode: 'ko', administrativeArea: w[0] || '', locality: w[1] || '', addressLines: [w.slice(2).join(' '), t(s.addr2)].filter(Boolean) },
      phoneNumbers: { primaryPhone: telFmt(s.tel) }, profile: { description: describe(s, 750) },
      regularHours: { periods: DAYS.filter(d => s.hours && s.hours[d[0]]).map(([d]) => { const [a, b] = s.hours[d], over = b <= a, i = DAYS.findIndex(x => x[0] === d); return { openDay: GDAY[d], openTime: time(a), closeDay: GDAY[over ? DAYS[(i + 1) % 7][0] : d], closeTime: time(b) }; }) }
    };
    if (t(s.zip)) o.storefrontAddress.postalCode = t(s.zip);
    if (t(s.gcat)) o.categories = { primaryCategory: { name: t(s.gcat) } };
    if (t(s.site)) o.websiteUri = t(s.site);
    return o;
  }
  // 구글 API 신청 가능일: 인증된 프로필이 60일 넘게 운영되어야 함
  const googleApiDay = verified => addDays(verified, 61);
  const api = { MAPS, DAYS, STATES, DUE, telKind, telFmt, hoursText, describe, fields, missing, warnings, state, path, setState, steps, current, tick, untick, match, dates, next, message, guide, askOf, googleLocation, googleApiDay, addBiz, addDays };
  if (typeof module !== 'undefined') module.exports = api; else root.GNMap = api;
})(typeof window !== 'undefined' ? window : globalThis);
