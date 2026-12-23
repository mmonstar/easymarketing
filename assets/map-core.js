/* 가게나와 지도등록 도우미: 사장님이 보낸 자료 한 벌로 지도 4곳의 입력 문구와 다음 할 일을 만든다.
   화면(사장님 페이지·관리자)과 시험 코드가 같이 쓴다. 외부 서비스에 접속하지 않으며, 사장님이 주지 않은 사실은 지어내지 않는다.
   store = {id,name,addr,addr2,zip,tel,cat,hours:{mon:['09:00','19:00']|null,...},closed,items:[{n,p}],parking,way,intro,keywords:[],
            site,naverId,gmail,slot,cert,consentAt,has:{naver:'있음|없음|모름',...},prog:{naver:{st,at,next,memo},...}} */
(function (root) {
  const MAPS = [
    { k: 'naver', n: '네이버', url: 'https://new.smartplace.naver.com/', wait: 5 },
    { k: 'kakao', n: '카카오맵', url: 'https://business.kakao.com/', wait: 3 },
    { k: 'google', n: '구글', url: 'https://business.google.com/', wait: 5 },
    { k: 'tmap', n: '티맵', url: 'https://www.tmapmobility.com/service/place/biz', wait: 10 }
  ];
  const DAYS = [['mon', '월'], ['tue', '화'], ['wed', '수'], ['thu', '목'], ['fri', '금'], ['sat', '토'], ['sun', '일']];
  const GDAY = { mon: 'MONDAY', tue: 'TUESDAY', wed: 'WEDNESDAY', thu: 'THURSDAY', fri: 'FRIDAY', sat: 'SATURDAY', sun: 'SUNDAY' };
  // 관리자가 고르는 상태. 비어 있으면 자료를 보고 '자료 대기' 또는 '제출 준비'로 자동 표시
  const STATES = ['심사 중', '인증 대기', '보류', '완료'];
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
    if (k === 'naver') return [['업종 검색', t(s.cat), '바꾸면 입력한 내용이 지워지니 먼저 정확히 고르기'], ['업체명', nm], ['대표키워드', tags(s).slice(0, 5).join(', '), '5개까지'], ['전화번호', tel, kind === '휴대폰' ? '휴대폰은 인증번호 필요' : ''], ['주소', addr, '지도 핀 위치도 확인'], ['영업시간', hx], ['메뉴·상품', itemsText(s)], ['주차', t(s.parking)], ['찾아오는 길', t(s.way)], ['소개', describe(s, 1000)], ['홈페이지', t(s.site)]];
    if (k === 'kakao') return [['사업자등록번호', '', '등록증을 보고 입력해 이미 있는 매장인지 먼저 조회'], ['매장명', nm], ['주소', addr], ['전화번호', tel], ['한 줄 소개', cut(t(s.intro) || describe(s, 50), 50), '50자까지'], ['태그', tags(s).filter(x => [...x].length <= 8).slice(0, 5).join(', '), '8자 이하로 5개까지'], ['영업시간', hx], ['상품·가격', itemsText(s), '추천 표시는 2개까지'], ['홈페이지', t(s.site)]];
    if (k === 'google') return [['비즈니스 이름', nm], ['카테고리', t(s.cat), '구글 목록에서 가장 가까운 것 고르기'], ['주소', addr], ['전화번호', tel], ['웹사이트', t(s.site)], ['영업시간', hx], ['설명', describe(s, 750), '750자까지'], ['초대할 사장님 이메일', t(s.gmail), '소유자는 사장님, 우리는 관리자']];
    const ok = kind === '유선' || kind === '인터넷전화';
    return [['업체명', plain(nm.replace(/^\s*(주식회사|\(주\)|㈜)\s*|\s*(주식회사|\(주\)|㈜)\s*$/g, '')), '주식회사는 빼기'], ['주소', plain(addr)], ['전화번호', ok ? tel : '', ok ? '' : '지역번호·070만 받음'], ['영업시간', plain(hx)], ['주차', plain(s.parking)], ['찾아가는 길', cut(plain(s.way), 500).replace(/…$/, ''), '500자까지'], ['소개글', plain(describe(s, 1000)), '1,000자까지'], ['기타요청', ok || !tel ? '' : '대표 전화 ' + tel, '']];
  }
  /** 이 지도에 내기 전에 꼭 있어야 하는 것 */
  function missing(s, k) {
    const m = [], need = (v, n) => { if (!t(v)) m.push(n); };
    if (!s.consentAt) m.push('대행 동의');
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
  function setState(s, k, st, today) {
    const m = MAPS.find(x => x.k === k), p = Object.assign({}, P(s, k), { st, at: today });
    p.next = st === '심사 중' ? addBiz(today, m.wait) : st === '보류' ? today : '';
    s.prog = Object.assign({}, s.prog, { [k]: p }); return s;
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
    if ((a = f('제출 준비')).length) return { who: '우리', text: names(a) + ' ' + (a.length === 1 ? path(s, a[0].m.k) : '제출') };
    if ((a = f('인증 대기')).length) return { who: '사장님', text: names(a) + ' 인증' + (t(s.slot) ? ' (' + t(s.slot) + ')' : ' 시간 잡기') };
    if ((a = f('자료 대기')).length) return { who: '사장님', text: '자료 받기: ' + [...new Set(a.flatMap(x => missing(s, x.m.k)))].join(', ') };
    if ((a = f('심사 중')).length) return { who: '기다림', text: a.map(x => x.p.next).sort()[0] + ' 결과 확인' };
    return { who: '끝', text: '모두 등록 완료' };
  }
  /** 사장님께 보낼 카톡 문구 */
  function message(s, kind) {
    const hi = '안녕하세요, ' + t(s.name) + ' 사장님. 가게나와예요.\n';
    if (kind === '자료') return hi + '지도등록에 이것만 더 있으면 돼요.\n' + [...new Set(MAPS.flatMap(m => missing(s, m.k)))].map(x => '- ' + x).join('\n') + '\n' + (t(s.link) ? '아래 링크에서 넣어 주세요.\n' + t(s.link) + '\n' : '보내 드린 ‘내 가게 현황’ 링크에서 넣어 주세요. ') + '네이버·구글 비밀번호는 받지 않아요.';
    if (kind === '인증') return hi + '지도등록 마지막 확인이 남았어요. 10분쯤 통화하면서 같이 해요.\n- 네이버: 가게 전화로 오는 인증 전화 받기\n- 구글: 휴대폰으로 간판, 가게 안, 계산대를 한 번에 이어서 30초 이상 찍기\n편하신 시간을 알려 주세요.' + (t(s.slot) ? '\n(적어 주신 시간: ' + t(s.slot) + ')' : '');
    const done = MAPS.filter(m => state(s, m.k) === '완료').map(m => m.n), rest = MAPS.filter(m => state(s, m.k) !== '완료').map(m => m.n);
    return hi + (done.length ? done.join(', ') + '에 가게 등록이 끝났어요. 가게 이름으로 검색해 보세요.' : '지도등록을 진행하고 있어요.') + (done.length && rest.length ? '\n' + rest.join(', ') + '도 끝나는 대로 알려 드릴게요.' : '');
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
  const api = { MAPS, DAYS, STATES, telKind, telFmt, hoursText, describe, fields, missing, warnings, state, path, setState, next, message, googleLocation, googleApiDay, addBiz, addDays };
  if (typeof module !== 'undefined') module.exports = api; else root.GNMap = api;
})(typeof window !== 'undefined' ? window : globalThis);
