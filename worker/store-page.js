// 맛집 AI노트(옛 이름 내 가게 카드, 저장 값은 그대로) 그리기: 신청 내용과 가게나와가 찾은 정보로 만듦. 디자인 4종은 '하는 일' 화면의 본보기와 같은 틀(assets/site.css .sp)
// 받은 정보만 보여 주고, 모르는 칸(영업시간, 전화 등)은 비워 둠. 사장님 휴대폰 번호는 공개하지 않음
export const TPL = { '간판 요약형': 't3', '벤토 타일형': 't2', '장인 스토리형': 't1', '산뜻 카드형': 't4' };
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const DAYS = [['mon', '월', 'Mo'], ['tue', '화', 'Tu'], ['wed', '수', 'We'], ['thu', '목', 'Th'], ['fri', '금', 'Fr'], ['sat', '토', 'Sa'], ['sun', '일', 'Su']];
// 요일별 시간 → { hr: '화~일 10:00~18:00', off: '월 쉼', ld: ['Tu-Su 10:00-18:00'] }. 시간이 같은 이웃 요일끼리 묶음
function hoursText(h) {
  const L = [];
  for (const [k, ko, en] of DAYS) {
    const v = h && Array.isArray(h[k]) ? h[k] : null, last = L.at(-1);
    if (!v) { L.push(null); continue; }
    if (last && last.v.join() === v.join()) Object.assign(last, { ko2: ko, en2: en }); else L.push({ v, ko, en });
  }
  const g = L.filter(Boolean);
  if (!g.length) return {};
  return { hr: (g.length === 1 && g[0].ko === '월' && g[0].ko2 === '일' ? '매일' : g[0].ko + (g[0].ko2 ? '~' + g[0].ko2 : '')) + ' ' + g[0].v.join('~') + g.slice(1).map(x => ', ' + x.ko + (x.ko2 ? '~' + x.ko2 : '') + ' ' + x.v.join('~')).join(''),
    off: DAYS.filter(([k]) => !Array.isArray(h[k])).map(x => x[1]).join('·'), ld: g.map(x => x.en + (x.en2 ? '-' + x.en2 : '') + ' ' + x.v.join('-')) };
}
// '화~일 10:00~18:00' → ['Tu-Su 10:00-18:00'] (이 모양이 아니면 AI용 정보에는 넣지 않음)
function hoursLd(s) {
  const en = d => (DAYS.find(x => x[1] === d) || [])[2], L = String(s || '').replace(/매일/g, '월~일').split(',').map(x => /^\s*([월화수목금토일])(?:~([월화수목금토일]))?\s+(\d{2}:\d{2})~(\d{2}:\d{2})\s*$/.exec(x));
  return L.every(Boolean) ? L.map(m => en(m[1]) + (m[2] ? '-' + en(m[2]) : '') + ' ' + m[3] + '-' + m[4]) : undefined;
}
// 신청 한 건 + 사장님이 보낸 지도등록 자료(m) + 지도 등에서 찾은 정보(i) → 화면에 넣을 내용. 겹치면 사장님이 보낸 값이 먼저. m과 i는 없을 수 있음
export function fromApply(a, m, i, c, f) {
  m = m || {}; i = i || {};
  if (f) { // 가게나와가 찾은 정보(2026-12-24): 사장님이 보낸 지도등록 자료(m)보다 뒤, 지도에서 찾아 적은 값(i)과 신청 내용보다 앞
    const o = fromApply(a, m, i, c), own = c || {}, has = v => Array.isArray(v) ? v.length : !!v;
    if (!has(own.cat) && f.cat) o.cat = f.cat;
    if (!m.addr && f.addr) o.ad = f.addr;
    if (!has(own.tel) && !m.tel && f.tel) o.tel = f.tel;
    if (!has(own.hours) && !(m.hours && Object.keys(m.hours).length) && f.hours) { o.hr = f.hours; o.ld = hoursLd(f.hours); o.off = own.closed || f.closed || ''; }
    if (!has(own.intro) && !m.intro && f.intro) o.story = f.intro;
    if (!has(own.items) && !(m.items || []).length && (f.items || []).length) o.it = f.items.filter(x => x && x.n).map(x => [x.n, '', x.p ? (/^\d+$/.test(x.p) ? Number(x.p).toLocaleString('ko-KR') + '원' : x.p) : '']);
    if (!m.site && /^https:\/\//.test(f.site || '')) o.shop = f.site;
    o.pay = f.pay || ''; o.tags = (f.tags || []).slice(0, 6); o.qa = (f.qa || []).filter(x => x && x.q && x.a).slice(0, 4);
    return o;
  }
  if (c) { // 내 가게 카드 (2026-12-24): 사장님이 직접 등록한 값이 가장 먼저
    const o = fromApply(a, m, i);
    const it = (c.items || []).filter(x => x && x.n).map(x => [x.n, '', x.p ? (/^\d+$/.test(x.p) ? Number(x.p).toLocaleString('ko-KR') + '원' : x.p) : '']);
    return Object.assign(o, { cat: c.cat || o.cat, it: it.length ? it : o.it, hr: c.hours || o.hr, ld: c.hours ? hoursLd(c.hours) : o.ld, off: c.closed || o.off,
      tel: c.tel || o.tel, story: c.intro || o.story, park: c.parking || o.park, pride: (c.pride || []).filter(x => x && x.t).slice(0, 3), guests: (c.guests || []).filter(Boolean).slice(0, 6), mstory: c.story && c.story.n && c.story.d ? c.story : null, photos: (c.photos || []).filter(u => (/^https:\/\/drive\.google\.com\/thumbnail\?id=[\w-]+&sz=w\d+$/.test(u) || /^\/photo\/Lp[0-9a-f]{32}\.jpg$/.test(u))).slice(0, 3) });
  }
  const h = hoursText(m.hours), items = (m.items || []).map(x => [x.n, '', x.p ? Number(x.p).toLocaleString('ko-KR') + '원' : '']);
  return { n: a['가게이름'], dong: a['동네'], cat: String(a['업종'] || '').split('+')[0], ad: [m.addr || a['주소'], m.addr2].filter(Boolean).join(' '),
    it: items.length ? items : String(a['대표상품'] || '').split(',').map(x => [x.trim()]).filter(x => x[0]),
    hr: h.hr || i.hr, ld: h.hr ? h.ld : hoursLd(i.hr), off: [h.off && h.off + '요일 쉼', m.closed || (h.hr ? '' : i.closed)].filter(Boolean).join(', '),
    tel: m.tel || i.tel, story: m.intro || i.intro, park: m.parking || i.parking, shop: m.site };
}

const OIL = '<svg viewBox="0 0 400 190" role="img" aria-label="참기름병 그림"><rect width="400" height="190" fill="#2f2217"/><circle cx="200" cy="90" r="70" fill="#E3B04B" opacity=".16"/><g fill="#E3B04B"><path d="M158 58h20v18c0 8 14 12 14 28v58a8 8 0 0 1-8 8h-32a8 8 0 0 1-8-8v-58c0-16 14-20 14-28z"/><path d="M222 74h16v14c0 7 12 10 12 24v50a8 8 0 0 1-8 8h-24a8 8 0 0 1-8-8v-50c0-14 12-17 12-24z" fill="#C98A2B"/></g><g fill="#F3E9D7"><rect x="155" y="46" width="26" height="13" rx="3"/><rect x="219" y="63" width="22" height="12" rx="3"/><rect x="148" y="116" width="40" height="30"/><rect x="213" y="122" width="34" height="26"/></g></svg>';

// 내 가게 카드 (2026-12-24 대표 승인): 모든 가게가 같은 심플한 모양. 사진 → 이름·업종 → 전화·길찾기 → 주소·영업시간·전화·주차 → 대표 상품
// 사진이 없을 때 넣는 업종 그림 (사진처럼 보이지 않는 그림만)
const ICON = [[/방앗간|참기름|들기름/, ''], [/카페|커피|베이커리|빵|디저트/, '☕'], [/미용|헤어|네일|뷰티/, '✂️'], [/반찬|도시락|김밥|분식/, '🍱'], [/라멘|국수|면|우동|중식|중국/, '🍜'], [/식당|한식|찌개|백반|국밥|탕|음식/, '🍲'], [/고기|구이|갈비|정육/, '🥩'], [/꽃|플라워/, '💐'], [/세무|법률|회계|사무소/, '📋'], [/병원|의원|약국|치과|한의원/, '🩺']];
function hero(o) {
  const t = (o.n || '') + (o.cat || ''), hit = ICON.find(x => x[0].test(t));
  if (hit && !hit[1]) return `<div class="ph art">${OIL}</div>`;
  return `<div class="ph art e"><span aria-hidden="true">${hit ? hit[1] : '🏪'}</span><b>${esc(o.n)}</b></div>`;
}
const TD_ICON = { '쉬어요': '🚪', '다 팔렸어요': '✅', '새로 나왔어요': '✨', '알려요': '📢' };
function cardBody(o, map) {
  const ph = o.photos || [], tel = o.tel ? o.tel.replace(/[^\d+]/g, '') : '';
  const pics = ph.length ? `<div class="ph n${Math.min(ph.length, 3)}">${ph.map((u, i) => `<img src="${esc(u)}" alt="${esc(o.n)} 사진 ${i + 1}" ${i ? 'loading="lazy"' : ''} referrerpolicy="no-referrer">`).join('')}</div>` : hero(o);
  const row = (ic, h) => h ? `<div class="ir"><i aria-hidden="true">${ic}</i><div>${h}</div></div>` : '';
  const act = [tel && `<a href="tel:${esc(tel)}" data-ev="store_call"><i aria-hidden="true">📞</i>전화</a>`, `<a href="${esc(map)}" data-ev="store_map"><i aria-hidden="true">🧭</i>길찾기</a>`, o.shop && /^https:\/\//.test(o.shop) ? (isOrder(o.shop) ? `<a href="${esc(o.shop)}" data-ev="store_order"><i aria-hidden="true">🛒</i>주문</a>` : `<a href="${esc(o.shop)}" data-ev="store_site"><i aria-hidden="true">🏠</i>홈페이지</a>`) : '', `<a href="#" data-share><i aria-hidden="true">↗</i>공유</a>`].filter(Boolean).join('');
  const mi = x => `<div class="mi"><span>${esc(x[0])}</span>${x[2] ? `<b>${esc(x[2])}</b>` : ''}</div>`, L = o.it || [];
  const it = L.length ? `<section class="mn"><h2>${ldType(o.cat) === 'LocalBusiness' ? '대표 상품' : '대표 메뉴'}</h2>${L.slice(0, 5).map(mi).join('')}${L.length > 5 ? `<details><summary>상품 ${L.length - 5}개 더 보기</summary>${L.slice(5).map(mi).join('')}</details>` : ''}</section>` : '';
  const fq = (o.fq || []).length ? `<section class="fq"><h2>손님이 자주 묻는 질문</h2>${o.fq.map((f, i) => `<details${i ? '' : ' open'}><summary>${esc(f[0])}</summary><p>${esc(f[1])}</p></details>`).join('')}</section>` : '';
  const story = o.story || (o.cat ? [o.dong && o.dong + '에 있는', o.cat + (/[가-힣]$/.test(o.cat) && (o.cat.charCodeAt(o.cat.length - 1) - 0xAC00) % 28 ? '이에요.' : '예요.')].filter(Boolean).join(' ') : '');
  const host = o.shop ? o.shop.replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '') : '';
  const td = o.today && o.today.text ? `<div class="td"><b>${esc(TD_ICON[o.today.kind] || '📢')} ${esc(o.today.text)}</b><span>${esc(+o.today.until.slice(5, 7) + '/' + +o.today.until.slice(8))}까지 알림</span></div>` : '';
  // 맛집 AI노트 칸(대표 12-26): 사장님이 답한 것만, 빈 칸은 그리지 않음
  const gs = (o.guests || []).length ? `<section class="mt"><h2>이런 손님께 좋아요</h2><div class="gs">${o.guests.map(g => `<span>${esc(g)}</span>`).join('')}</div></section>` : '';
  const pr = (o.pride || []).length ? `<section class="mt"><h2>우리 집 자랑</h2>${o.pride.map(x => `<div class="pr"><b>${esc(x.t)}</b>${x.d ? `<p>${esc(x.d)}</p>` : ''}</div>`).join('')}</section>` : '';
  const ms = o.mstory ? (() => { const hit = (o.it || []).find(x => x[0] === o.mstory.n); return `<section class="mt"><h2>메뉴 이야기</h2><div class="mi"><b>${esc(o.mstory.n)}</b>${hit && hit[2] ? `<b>${esc(hit[2])}</b>` : ''}</div><p class="s">${esc(o.mstory.d)}</p></section>`; })() : '';
  return `${td}${pics}<header class="hd"><h1>${esc(o.n)}</h1>${o.cat ? `<span class="c">${esc(o.cat)}</span>` : ''}${story ? `<p>${esc(story)}</p>` : ''}${(o.tags || []).length ? `<div class="tags">${o.tags.map(t => `<span>${esc(t)}</span>`).join('')}</div>` : ''}</header><nav class="act">${act}</nav>
  ${row('📍', o.ad && esc(o.ad))}${row('🕘', o.hr && `<b>${esc(o.hr)}</b>${o.off ? `<br><span class="s">${esc(o.off)}</span>` : ''}`)}${row('☎', o.tel && `<a href="tel:${esc(tel)}" data-ev="store_call">${esc(o.tel)}</a>`)}${row('🚗', o.park && esc(o.park))}${row('🌐', host && `<a href="${esc(o.shop)}">${esc(host)}</a>`)}${row('💳', o.pay && esc(o.pay))}
  ${gs}${pr}${ms}${it}${fq}<footer class="ai">AI가 읽는 가게 정보가 함께 들어 있어요 · <a href="/">가게나와</a></footer>`;
}
const CARD_CSS = `body{margin:0;background:#f2f2f2;font:16px/1.6 "Noto Sans KR",system-ui,sans-serif;color:#111;word-break:keep-all}.cd{max-width:560px;margin:0 auto;background:#fff;min-height:100vh}
.cd .ph{display:grid;gap:2px;height:240px;background:#eee}.cd .ph.n1{grid-template-columns:1fr}.cd .ph.n2{grid-template-columns:1fr 1fr}.cd .ph.n3{grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr}.cd .ph.n3 img:first-child{grid-row:1/3}
.cd .ph img{width:100%;height:100%;object-fit:cover;display:block}
.cd .hd{padding:18px 18px 12px;border-bottom:1px solid #eee}.cd h1{display:inline;font-size:26px;margin:0}.cd .c{color:#777;font-size:15px;margin-left:8px}.cd .hd p{margin:6px 0 0;color:#444}
.cd .act{display:flex;border-bottom:8px solid #f2f2f2}.cd .act a{flex:1;text-align:center;padding:12px 0;font-size:14px;font-weight:700;color:#111;text-decoration:none;border-right:1px solid #eee}.cd .act a:last-child{border:0}.cd .act i{display:block;font-style:normal;font-size:20px}
.cd .ir{display:flex;gap:12px;padding:12px 18px;border-bottom:1px solid #f0f0f0}.cd .ir i{font-style:normal;width:22px;text-align:center}.cd .ir a{color:#111}.cd .s{color:#666;font-size:15px}
.cd .mn{padding:14px 18px;border-top:8px solid #f2f2f2}.cd .mn h2{font-size:17px;margin:0 0 6px}.cd .mi{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #f0f0f0}.cd .mi:last-child{border:0}
.cd .ph.art{height:190px;background:#2f2217;display:block}.cd .ph.art svg{width:100%;height:100%;display:block}.cd .ph.e{background:linear-gradient(135deg,#fff3b0,#ffd9e6);display:flex;flex-direction:column;align-items:center;justify-content:center;height:170px}.cd .ph.e span{font-size:54px;line-height:1}.cd .ph.e b{font-size:20px;margin-top:6px}
.cd .tags{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.cd .tags span{font-size:13px;background:#f3f0ea;border-radius:20px;padding:2px 10px;color:#555}.cd .mn summary{color:#555;font-size:15px;padding:8px 0;cursor:pointer}
.cd .fq{padding:12px 18px;border-top:8px solid #f2f2f2}.cd .fq h2{font-size:17px;margin:0 0 4px}.cd .fq details{border-bottom:1px solid #f0f0f0;padding:9px 0}.cd .fq summary{font-weight:700;cursor:pointer}.cd .fq p{margin:4px 0 0;color:#444}
.cd .ai{font-size:12px;color:#777;padding:12px 18px 28px;background:#fafafa;border-top:1px solid #eee}.cd .ai a{color:#777}
.cd .td{background:#fff3b0;border-bottom:2px solid #111;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px}.cd .td b{font-size:17px}.cd .td span{font-size:13px;color:#555;white-space:nowrap}
.cd .mt{padding:14px 18px;border-top:8px solid #f2f2f2}.cd .mt h2{font-size:17px;margin:0 0 8px}.cd .gs{display:flex;flex-wrap:wrap;gap:6px}.cd .gs span{background:#ffd9e6;border-radius:10px;padding:4px 12px;font-weight:700;font-size:15px}.cd .pr{padding:8px 0;border-bottom:1px solid #f0f0f0}.cd .pr:last-child{border:0}.cd .pr p{margin:2px 0 0;color:#444}.cd .mt .mi{border:0;padding:4px 0}.cd .mt .s{margin:0}
.chk{background:#141414;color:#FFD43B;text-align:center;font:600 14px sans-serif;padding:8px 12px}`;

// o: 가게 내용, k: 디자인(t1~t4, card), ok: 승인이 끝나 '확인 전' 띠를 없애고 검색에 나오게 할지, url: 이 페이지 주소
// 방문 세기(고객관리 플랜 3번): 검색에 공개한 카드에서만, 2027-01-02 00:10(한국)부터 (처리방침 '7일 전' 안내에 맞춤). 광고 기능 끔.
// 사장님 본인(내 가게에 저장된 키가 있거나 ?me)은 세지 않음. 전화·길찾기·주문·홈페이지 누름은 store_call·store_map·store_order·store_site
// 카드 방문 측정 시작일 (한국 시각 0시). 바꿀 때는 여기만 고침 (plan.js가 가져다 씀)
export const MEASURE_DAY = '2027-01-02', START_AT = Date.parse(MEASURE_DAY + 'T00:10:00+09:00'); // 측정·가게나와 AI 켜는 시각
// 서버에서 버튼 누른 수를 세는 날. 그 안내 문장은 12-26 14:51에 올라가 7일을 채우려고 하루 늦음 (플랜 스레드)
export const COUNT_DAY = '2027-01-03', COUNT_AT = Date.parse(COUNT_DAY + 'T00:10:00+09:00');
export const GA_ID = 'G-ZJSXFFFZJG', GA_FROM = START_AT;
export const gaTag = (now = Date.now()) => now < GA_FROM ? '' : `<script>(function(){try{if(localStorage.getItem('gn_me')||/[?&]me\\b/.test(location.search))return}catch(e){}var s=document.createElement('script');s.async=1;s.src='https://www.googletagmanager.com/gtag/js?id=${GA_ID}';document.head.appendChild(s);window.dataLayer=window.dataLayer||[];function g(){dataLayer.push(arguments)}window.gtag=g;g('js',new Date());g('config','${GA_ID}',{allow_google_signals:false,allow_ad_personalization_signals:false,store:location.pathname});function b(e){try{navigator.sendBeacon('/api',JSON.stringify({action:'ev',e:e,p:location.pathname}))}catch(x){}}document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('[data-ev]');if(a){g('event',a.getAttribute('data-ev'),{store:location.pathname,transport_type:'beacon'});b(a.getAttribute('data-ev'))}})})()</script>`;
// 화면과 AI가 읽는 정보(JSON-LD)의 질문은 같은 목록 (최대 6개). 가격은 '37,800원'처럼 숫자일 때만 price로
// 주문을 받는 주소일 때만 '주문'(store_order), 그 밖의 가게 홈페이지는 '홈페이지'(store_site). 숫자가 부풀지 않게
const ORDER_HOSTS = /(^|\.)(smartstore\.naver\.com|brand\.naver\.com|shopping\.naver\.com|baemin\.(com|me)|coupangeats\.com|yogiyo\.co\.kr|gift\.kakao\.com|store\.kakao\.com|order\.kakao\.com|shopping\.kakao\.com|11st\.co\.kr|gmarket\.co\.kr|coupang\.com|idus\.com|kurly\.com)$/i;
export const isOrder = u => { try { return ORDER_HOSTS.test(new URL(u).hostname); } catch (e) { return false; } };
const FQ_MAX = 6;
// 검색용 표시(대표 12-26): 식당·분식·카페는 Restaurant 계열과 메뉴, 반찬가게와 그 밖은 LocalBusiness 그대로
export const ldType = cat => { const c = String(cat || ''); if (/반찬|도시락|정육|수산|방앗간|떡집|떡·|한과/.test(c)) return 'LocalBusiness'; if (/카페|커피|베이커리|빵|디저트|제과/.test(c)) return /카페|커피/.test(c) ? 'CafeOrCoffeeShop' : 'Bakery';
  return /식당|분식|음식|한식|중식|일식|양식|고기|찌개|국밥|장어|김밥|떡볶이|치킨|피자|면|국수|냉면|파스타|레스토랑|맛집|구이|탕|백반/.test(c) ? 'Restaurant' : 'LocalBusiness'; };
const won = v => { const m = /^([\d,]+)\s*원$/.exec(String(v || '').trim()); return m ? { price: m[1].replace(/,/g, ''), priceCurrency: 'KRW' } : {}; };
export function storePage(o, k, ok, url, test) {
  const tag = o.tag || [o.dong, o.cat].filter(Boolean).join(' ');
  const items = (o.it || []).map(x => x[0]).join(', '), when = [o.hr, o.off].filter(Boolean).join(', ');
  const fq = (o.fq || [...(o.qa || []).map(x => [x.q, x.a]), items && ['무엇을 파나요?', items + ' 등을 팔아요.'], o.ad && ['어디에 있나요?', o.ad + '에 있어요.'], o.hr && ['언제 여나요?', o.hr + '에 열어요.' + (o.off ? ' (' + o.off + ')' : '')], o.park && ['주차할 수 있나요?', o.park]].filter(Boolean)).slice(0, FQ_MAX);
  const map = 'https://map.kakao.com/?q=' + encodeURIComponent(o.ad || [o.dong, o.n].filter(Boolean).join(' '));
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': ldType(o.cat), name: o.n, url: url, description: [o.story || [tag, items].filter(Boolean).join(' · '), ...(o.pride || []).map(x => x.t + (x.d ? ': ' + x.d : ''))].filter(Boolean).join(' / ') || undefined,
      keywords: (o.guests || []).length ? o.guests.join(', ') : undefined,
      address: o.ad ? { '@type': 'PostalAddress', streetAddress: o.ad, addressCountry: 'KR' } : undefined, telephone: o.tel || undefined, openingHours: o.ld, sameAs: o.shop ? [o.shop] : undefined,
      paymentAccepted: o.pay || undefined,
      hasMenu: ldType(o.cat) !== 'LocalBusiness' && (o.it || []).length ? { '@type': 'Menu', hasMenuSection: { '@type': 'MenuSection', name: '대표 메뉴', hasMenuItem: o.it.map(x => Object.assign({ '@type': 'MenuItem', name: x[0], description: (o.mstory && o.mstory.n === x[0] ? o.mstory.d : x[1]) || undefined }, Object.keys(won(x[2])).length ? { offers: Object.assign({ '@type': 'Offer' }, won(x[2])) } : {})) } } : undefined,
      makesOffer: ldType(o.cat) === 'LocalBusiness' && (o.it || []).length ? o.it.map(x => Object.assign({ '@type': 'Offer', itemOffered: { '@type': 'Product', name: x[0], description: x[1] || undefined } }, won(x[2]))) : undefined },
    ...(fq.length ? [{ '@type': 'FAQPage', mainEntity: fq.map(f => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) }] : [])] };
  if (k === 'card') {
    const share = `<script>document.addEventListener('click',e=>{const a=e.target.closest('[data-share]');if(!a)return;e.preventDefault();const u=location.href;if(navigator.share)navigator.share({title:document.title,url:u}).catch(()=>{});else navigator.clipboard&&navigator.clipboard.writeText(u).then(()=>a.lastChild.textContent='복사됨')})</script>`;
    const h = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${ok ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}<title>${esc([o.n, tag].filter(Boolean).join(' · '))}</title><meta name="description" content="${esc([o.n, tag, items, o.ad].filter(Boolean).join('. '))}"><meta property="og:image" content="${esc(o.photos && o.photos[0] ? o.photos[0] : 'https://gagenawa.co.kr/assets/og-1.jpg')}"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;700;900&display=swap"><script type="application/ld+json">${JSON.stringify(Object.assign(ld, { '@graph': ld['@graph'].map(g => g['@type'] !== 'FAQPage' && o.photos && o.photos.length ? Object.assign(g, { image: o.photos }) : g) })).replace(/</g, '\\u003c')}</script><style>${CARD_CSS}</style>${ok || test ? gaTag() : ''}</head><body>${ok ? '' : '<div class="chk">사장님 확인 전 시안이에요</div>'}<main class="cd">${cardBody(Object.assign({}, o, { fq }), map)}</main>${share}</body></html>`;
    return new Response(h, { headers: { 'Content-Type': 'text/html; charset=utf-8', ...(ok ? {} : { 'X-Robots-Tag': 'noindex' }), 'Cache-Control': 'public, max-age=60' } });
  }
  const it = (o.it || []).length ? '<ul class="it">' + o.it.map(x => `<li><span><b>${esc(x[0])}</b>${x[1] ? `<small>${esc(x[1])}</small>` : ''}</span>${x[2] ? `<i>${esc(x[2])}</i>` : ''}</li>`).join('') + '</ul>' : '';
  const box = { t1: (l, c, x = '') => `<div class="s"><p class="k">${l}</p>${c}</div>`, t2: (l, c, x = 'w2') => `<div class="${x}"><b>${l}</b>${c}</div>`, t3: (l, c) => `<div class="s"><span class="lb">${l}</span>${c}</div>`, t4: (l, c) => `<div class="c s"><b>${l}</b>${c}</div>` }[k];
  const link = (h, t) => `<a href="${esc(h)}">${t}</a>`, shop = /^https:\/\//.test(o.shop || '');
  const bt = `<div class="bt">${o.tel ? link('tel:' + o.tel.replace(/[^\d+]/g, ''), '전화하기') : ''}${link(map, '길찾기')}${shop ? link(o.shop, '온라인 주문') : ''}</div>`;
  const hdr = `<p>${esc(tag)}</p><h4 role="heading" aria-level="1">${esc(o.n)}</h4>${o.story ? `<p class="story">${esc(o.story)}</p>` : ''}`;
  const pic = /방앗간|참기름|들기름/.test(o.n + o.cat + items) ? `<div class="pic">${OIL}</div>` : '';
  const parts = [it && box('파는 것', it), when && box('영업시간', `<p><b>${esc(o.hr)}</b>${o.off ? '<br>' + esc(o.off) : ''}</p>`, 'or w2'), o.ad && box('오시는 길', `<p>${esc(o.ad)}</p>${o.park ? `<p>주차: ${esc(o.park)}</p>` : ''}`),
    fq.length && box('자주 묻는 질문', fq.map(f => `<p class="fq" style="margin-top:8px"><b>${esc(f[0])}</b>${esc(f[1])}</p>`).join(''))].filter(Boolean).join('');
  const body = k === 't2' ? `<div class="g"><div class="w2">${hdr}</div>${pic && `<div class="pw w2">${pic}</div>`}${parts}<div class="w2">${bt}</div></div>` : `<div class="hdr">${hdr}</div>${pic}${parts}<div class="s" style="border:0">${bt}</div>`;
  const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${ok ? `<link rel="canonical" href="${url}">` : '<meta name="robots" content="noindex">'}<title>${esc([o.n, tag].filter(Boolean).join(' · '))}</title><meta name="description" content="${esc([o.n, tag, items, o.ad].filter(Boolean).join('. '))}"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Gothic+A1:wght@400;700;800&family=Nanum+Myeongjo:wght@800&family=Noto+Sans+KR:wght@400;700;900&display=swap"><link rel="stylesheet" href="/assets/site.css"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script><style>body{margin:0;padding:0;background:#efece4}.sp{max-width:560px;margin:0 auto;min-height:100vh;font-size:17px;line-height:1.6;word-break:keep-all}.sp .bt a{flex:1;display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:12px;font-weight:800;text-decoration:none;background:#141414;color:#fff}.sp .bt{display:flex;gap:8px}.sp.t1 .bt a{background:#E3B04B;color:#241A12}.sp.t2 .bt a{background:#E2552B}.sp.t3 .bt a{background:#141414;color:#FFD43B}.sp .pic svg{display:block;width:100%;height:auto}.cd .td{background:#fff3b0;border-bottom:2px solid #111;padding:12px 18px;display:flex;justify-content:space-between;align-items:center;gap:10px}.cd .td b{font-size:17px}.cd .td span{font-size:13px;color:#555;white-space:nowrap}
.chk{background:#141414;color:#FFD43B;text-align:center;font:600 14px sans-serif;padding:8px 12px}</style></head><body>${ok ? '' : '<div class="chk">사장님 확인 전 시안이에요</div>'}<main class="sp ${k}">${body}</main></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', ...(ok ? {} : { 'X-Robots-Tag': 'noindex' }), 'Cache-Control': 'public, max-age=60' } });
}
