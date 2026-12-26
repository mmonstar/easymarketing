import { photoRoute } from './photos.js';
// 가게나와 사이트 워커: 정적 파일은 그대로 내보내고, /api(접수·관리), /store/가게이름(내 가게 카드), /kakao, /api/tmap 을 처리합니다.
// /kakao = 카카오톡 채널 챗봇(챗봇 관리자센터) 스킬 주소.
// 사장님이 채널에 보낸 말·사진을 '요청'에 저장하고 대표에게 알림 메일을 보냅니다.
// 카카오는 5초 안에 답을 받아야 해서, 먼저 '받았어요'로 답하고 저장은 뒤에서 합니다.
import { api, isLive, scheduled } from './api.js';
import { TPL, fromApply, storePage } from './store-page.js';

function reply(text) {
  return new Response(JSON.stringify({ version: '2.0', template: { outputs: [{ simpleText: { text } }] } }),
    { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}

// 아이폰 사파리는 영상을 조각(Range)으로 요청하는데, 정적 파일 응답은 조각을 지원하지 않아 여기서 잘라 보냅니다.
async function video(request, env) {
  const res = await env.ASSETS.fetch(new Request(request.url, { method: request.method }));
  const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('Range') || '');
  const headers = new Headers(res.headers);
  headers.set('Accept-Ranges', 'bytes');
  if (!res.ok || request.method !== 'GET' || !m || (!m[1] && !m[2])) return new Response(res.body, { status: res.status, headers });
  const buf = await res.arrayBuffer(), size = buf.byteLength;
  const start = m[1] ? +m[1] : Math.max(0, size - m[2]);
  const end = m[1] && m[2] ? Math.min(+m[2], size - 1) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
  headers.set('Content-Range', `bytes ${start}-${end}/${size}`);
  headers.set('Content-Length', String(end - start + 1));
  return new Response(buf.slice(start, end + 1), { status: 206, headers });
}

// 관리자 '지도등록'에서 티맵에 가게가 나오는지 찾아봅니다. 티맵 키는 코드에 두지 않고 Cloudflare 비밀값 TMAP_KEY로만 둡니다.
// 관리자 키가 맞을 때만 답하고, 결과는 저장하지 않습니다(티맵 약관: 받은 데이터는 24시간까지만 사용).
const json = o => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
// 아무것도 바꾸지 않는 요청으로 관리자 키만 확인(지도 이름이 비어 있어 저장되지 않음)
const isAdmin = async (key, env, ctx) => !!key && key.length <= 200 && (await api(JSON.stringify({ action: 'mapUpdate', key, id: '', map: '' }), env, ctx)).error === '상태 값 오류';
async function tmap(request, env, ctx) {
  if (request.method !== 'POST') return json({ ok: false, error: '잘못된 요청이에요' });
  if (!env.TMAP_KEY) return json({ ok: false, off: true, error: '티맵 키를 아직 연결하지 않았어요. 지금은 직접 찾아봐 주세요.' });
  try {
    const b = await request.json(), q = String(b.q || '').trim().slice(0, 80);
    if (!q || !(await isAdmin(String(b.key || ''), env, ctx))) return json({ ok: false, error: '관리자 키를 확인해 주세요' });
    const r = await fetch('https://apis.openapi.sk.com/tmap/pois?' + new URLSearchParams({ version: '1', searchKeyword: q, searchType: 'all', count: '10', reqCoordType: 'WGS84GEO', resCoordType: 'WGS84GEO' }), { headers: { appKey: env.TMAP_KEY, Accept: 'application/json' } });
    if (r.status === 204) return json({ ok: true, list: [] }); // 결과 없음
    if (r.status === 429) return json({ ok: false, error: '오늘 티맵 무료 확인 횟수를 다 썼어요. 내일 다시 돼요.' });
    if (r.status === 401 || r.status === 403) return json({ ok: false, error: '티맵 키가 맞지 않거나 TMAP 무료 상품이 추가되지 않았어요.' });
    if (!r.ok) return json({ ok: false, error: '티맵이 답하지 않아요(' + r.status + ')' });
    const L = (((await r.json()).searchPoiInfo || {}).pois || {}).poi || [];
    return json({ ok: true, list: L.map(p => {
      const no = p.firstBuildNo ? p.firstBuildNo + (+p.secondBuildNo ? '-' + p.secondBuildNo : '') : '';
      return { n: p.name || '', a: [p.upperAddrName, p.middleAddrName, p.roadName || p.lowerAddrName, p.roadName ? no : p.firstNo].filter(Boolean).join(' '), t: p.telNo || '' };
    }) });
  } catch (e) { return json({ ok: false, error: '티맵을 찾아보지 못했어요. 다시 눌러 주세요.' }); }
}

// 신청하면 자동으로 생기는 내 가게 카드. 직접 만든 페이지(store/ 폴더)가 있으면 그것이 먼저 나옵니다.
// 가게 정보는 Cloudflare 데이터베이스(DB의 cache 표)에 기억해 두고 바로 보여 줌. 1분이 지났으면 보여 준 뒤에 뒤에서 구글 서버에 새로 물어 고쳐 둠.
const ask = (body, env, ctx) => api(JSON.stringify(body), env, ctx);
async function freshPage(slug, env, ctx) {
  const r = await ask({ action: 'page', slug }, env, ctx);
  if (r.error === '서버 오류') throw new Error('page'); // 잠깐 끊긴 것이니 저장해 둔 것을 지우지 않음
  // 없는 주소는 저장하지 않음(아무 주소나 넣어 표가 커지는 것을 막음)
  const q = r.ok ? env.DB.prepare('INSERT INTO cache (k, v, at) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = ?2, at = ?3').bind(slug, JSON.stringify(r), Date.now())
    : env.DB.prepare('DELETE FROM cache WHERE k = ?').bind(slug);
  await q.run().catch(e => console.error('cache', e));
  return r;
}
async function store(url, env, ctx) {
  const say = (t, status) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  let slug; try { slug = decodeURIComponent(url.pathname.slice(7)).replace(/\/$/, ''); } catch (e) { slug = ''; }
  if (!slug || slug.length > 80) return say('아직 없는 맛집 AI노트예요', 404);
  // 옮긴 뒤에는 데이터베이스에서 바로 읽으므로(0.1초 안쪽) 따로 기억하지 않음
  const c = {}, live = await isLive(env).catch(() => false), old = !live && await env.DB.prepare('SELECT v, at FROM cache WHERE k = ?').bind(slug).first().catch(() => null);
  // ?fresh: 사장님이 '내 가게 카드'를 저장한 직후 바로 새 내용으로 보이게 (구글 서버에 다시 물어봄)
  if (old && !url.searchParams.has('fresh')) {
    c.r = JSON.parse(old.v);
    if (old.at < Date.now() - 6e4) ctx.waitUntil(freshPage(slug, env, ctx).catch(e => console.error('page', e)));
  } else {
    try { c.r = await (live ? ask({ action: 'page', slug }, env, ctx) : freshPage(slug, env, ctx)); } catch (e) { return say('잠깐 연결이 안 돼요. 잠시 뒤 다시 열어 주세요', 503); }
  }
  if (!c.r.ok) return say('아직 없는 맛집 AI노트예요', 404);
  // 내 가게 카드(2026-12-24 대표 승인): 모든 가게가 같은 심플한 모양
  return storePage(Object.assign(fromApply(c.r.page, c.r.map, c.r.info, c.r.card, c.r.found), { today: c.r.today || null, posts: c.r.posts || [], says: c.r.says || null, no: c.r.no || 0 }), 'card', c.r.done, home(env) + '/store/' + encodeURIComponent(slug), c.r.test);
}

// 검색 사이트에 알리기: sitemap.xml·robots.txt, 그리고 새로 공개한 홈페이지를 하루 한 번 IndexNow(빙·네이버 등)로 보냄. 무료.
// INDEXNOW는 비밀값이 아니라 같은 이름의 .txt로 누구나 볼 수 있어야 하는 확인용 글자입니다.
const NAVER = 'naver497e26be9ba53cde81ab8b50b506d2fb.html';
const INDEXNOW = 'gb1c07a03e0978944292057e87dda4546', ORIGIN = 'https://gagenawa.co.kr';
const home = env => env.HOST || ORIGIN;
async function openPages(env, ctx) {
  const r = await ask({ action: 'pages' }, env, ctx);
  return r.ok ? r.pages : [];
}
// 저장된 주소가 옛 주소여도 지금 쓰는 주소로 알림
const at = (u, env) => home(env) + u.slice(u.indexOf('/store/'));
const text = (s, type) => new Response(s, { headers: { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
const PAGES = ['/', '/how/', '/care/', '/pricing/', '/plus/', '/guide/', '/guide/ai-search/', '/guide/map-hours/', '/guide/choose/']; // 가게나와 소개 화면. 검색에 나올 화면만 적음
const wrap = s => text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + s + '</urlset>\n', 'application/xml');
const own = env => PAGES.map(p => '<url><loc>' + home(env) + p + '</loc></url>\n').join('');
// 공개한 가게 주소는 서버가 알고 있어서 받아다 뒤에 붙임. 서버가 멈춰도 소개 화면 주소는 나감
async function edgeSitemap(env) {
  let s = '';
  try {
    const r = await fetch(env.BACKEND + '/sitemap.xml', { signal: AbortSignal.timeout(10000) });
    if (r.ok) s = ((await r.text()).match(/<url>.*?<\/url>/gs) || []).filter(u => u.includes('/store/')).map(u => u + '\n').join('');
  } catch (e) { console.error('사이트맵', String(e)); }
  return wrap(own(env) + s);
}
async function sitemap(env, ctx) {
  try {
    const L = await openPages(env, ctx);
    return wrap(own(env) + L.map(p => '<url><loc>' + at(p.url, env) + '</loc>' + (/^\d{4}-\d\d-\d\d$/.test(p.done) ? '<lastmod>' + p.done + '</lastmod>' : '') + '</url>\n').join(''));
  } catch (e) { return new Response('', { status: 503 }); }
}
async function ping(now, env, ctx) {
  const from = new Date(now + 9 * 36e5 - 864e5).toISOString().slice(0, 10); // 한국 날짜로 어제부터
  const urlList = (await openPages(env, ctx)).filter(p => p.done >= from).map(p => at(p.url, env));
  if (!urlList.length) return;
  const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(home(env)).host, key: INDEXNOW, keyLocation: home(env) + '/' + INDEXNOW + '.txt', urlList }) });
  console.log('IndexNow', r.status, urlList.length);
}

// 공식 주소는 gagenawa.co.kr 하나(2026-12-24 대표). 옛 주소와 www로 화면을 열면 같은 화면의 새 주소로 보냄. /api·/kakao는 옛 주소에서도 그대로 받음.
const OLD = ['gagenawa.oposs.workers.dev', 'www.gagenawa.co.kr', 'gagenawa.pages.dev'];
function move(url) {
  const to = ORIGIN + url.pathname + url.search;
  // 이 휴대폰에 저장된 '내 가게' 열쇠는 주소마다 따로라, 옛 주소에서 꺼내 새 주소로 함께 가져감
  if (/^\/me\/?$/.test(url.pathname) && !url.searchParams.has('k')) return new Response(`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="robots" content="noindex"><title>가게나와</title><script>var k='',q=new URLSearchParams(location.search);try{k=localStorage.getItem('gn_me')||''}catch(e){}if(/^[0-9a-f]{12}$/.test(k))q.set('k',k);q=q.toString();location.replace('${ORIGIN}/me/'+(q?'?'+q:'')+location.hash)</script><a href="${ORIGIN}/me/">내 가게로 가기</a></html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  return new Response(null, { status: 301, headers: { Location: to, 'Cache-Control': 'max-age=3600' } });
}

// 접수와 데이터는 우리 우분투 서버(BACKEND, Cloudflare Tunnel로 이어짐)가 맡고, 화면(정적 파일)은 여기서 바로 내보냄.
// 서버가 잠깐 멈춰도 화면은 그대로 열리고, 내 가게 카드는 마지막으로 보여 준 것을 대신 보여 줌. BACKEND가 비어 있으면 예전처럼 여기서 모두 처리.
async function backend(request, env, ctx, url) {
  const card = request.method === 'GET' && url.pathname.startsWith('/store/');
  const keep = card && new Request(url.origin + url.pathname); // ?fresh 같은 뒤 값은 빼고 한 장만 기억
  try {
    const h = new Headers(request.headers); h.set('X-Gn-Edge', '1');
    const body = request.method === 'GET' || request.method === 'HEAD' ? undefined : await request.arrayBuffer();
    const r = await fetch(env.BACKEND + url.pathname + url.search, { method: request.method, headers: h, body, redirect: 'manual', signal: AbortSignal.timeout(url.pathname === '/api' ? 60000 : url.pathname === '/kakao' ? 4000 : 10000) });
    if (r.status >= 500) throw new Error('서버 ' + r.status);
    if (card && r.status === 200) { const c = new Response(r.clone().body, r); c.headers.set('Cache-Control', 'public, max-age=604800'); c.headers.delete('Set-Cookie'); ctx.waitUntil(caches.default.put(keep, c).catch(() => {})); }
    if (card && r.status === 404) ctx.waitUntil(caches.default.delete(keep).catch(() => {})); // 해지한 가게는 기억에서도 지움
    return r;
  } catch (e) {
    console.error('서버 연결', url.pathname, String(e));
    if (url.pathname === '/kakao') return reply('잠깐 연결이 안 돼요. 잠시 뒤 한 번 더 보내 주세요.');
    if (url.pathname.startsWith('/api')) return json({ ok: false, error: '잠깐 연결이 안 돼요. 잠시 뒤 다시 눌러 주세요.' });
    const old = keep && await caches.default.match(keep).catch(() => null);
    if (old) { const c = new Response(old.body, old); c.headers.set('Cache-Control', 'no-store'); return c; }
    return new Response('잠깐 연결이 안 돼요. 잠시 뒤 다시 열어 주세요', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '60' } });
  }
}
const FAR = p => /^\/(api|api\/tmap|kakao|photo\/L[px][0-9a-f]{32}\.jpg|c\/\d{1,6}\/?)$/.test(p); // 서버에 먼저 둔 사진도 서버가 내보냄

// 카톡에 넣는 짧은 주소(대표 12-25 '이대로 바꾸기'). 옛 긴 주소도 그대로 열림
//  /k/현황키 → /me/?k=현황키 (내 가게), /q/현황키 → /me/?k=현황키#check (확인해 주세요). 비밀 12자리는 그대로라 짐작해서 열 수 없음
//  /h/번호 → 손님 한마디 남기는 화면(가게 안 큐알). 번호는 /c/와 같음
//  /c/번호 → 그 가게의 내 가게 카드(/store/이름). 번호는 접수번호 끝 숫자(GN-1224-011 → 11), 카드는 원래 누구나 보는 화면
function short(url) {
  const h = url.pathname.match(/^\/h\/(\d{1,6})\/?$/);
  if (h) return new Response(null, { status: 302, headers: { Location: '/say/?n=' + +h[1], 'Cache-Control': 'no-store' } });
  const m = url.pathname.match(/^\/([kq])\/([0-9a-f]{12})\/?$/);
  if (!m) return null;
  return new Response(null, { status: 302, headers: { Location: '/me/?k=' + m[2] + (m[1] === 'q' ? '#check' : ''), 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
}
async function cardNo(url, env) {
  const n = +url.pathname.split('/')[2], none = new Response('아직 없는 맛집 AI노트예요', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (!(n > 0)) return none;
  const t = await env.DB.prepare(`SELECT t."결과물링크" AS u FROM tasks t JOIN apply a ON a."접수번호" = t."접수번호"
    WHERE t."접수번호" LIKE ?1 AND t."종류" IN ('내 가게 카드', '기본 홈페이지') AND instr(t."결과물링크", '/store/') > 0 AND COALESCE(a."상태", '') <> '해지' ORDER BY t.seq LIMIT 1`).bind('%-' + String(n).padStart(3, '0')).first();
  return t ? new Response(null, { status: 302, headers: { Location: t.u.slice(t.u.indexOf('/store/')), 'Cache-Control': 'no-store' } }) : none;
}

// '내 가게'를 휴대폰 첫 화면 아이콘으로 앱처럼 여는 설정. 아이폰만 ?k=현황키로 부르고(assets/home-icon.js), 그때 시작 주소에 넣음
function appManifest(url) {
  const k = url.searchParams.get('k') || '', a = /^[0-9a-f]{12}$/.test(k) ? '?a=' + k : url.searchParams.has('demo') ? '?demo' : '';
  const icon = (n, purpose) => ({ src: '/assets/icon/app-' + n + '.png', sizes: n.replace(/\D/g, '') + 'x' + n.replace(/\D/g, ''), type: 'image/png', purpose });
  return new Response(JSON.stringify({ id: '/me/', name: '내 가게 · 가게나와', short_name: '내 가게', lang: 'ko', start_url: '/me/' + a, scope: '/me/', display: 'standalone', orientation: 'portrait', background_color: '#ffe14d', theme_color: '#ffe14d', icons: [icon('192', 'any'), icon('512', 'any'), icon('mask-512', 'maskable')] }),
    { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' } });
}

export default {
  // 5분마다: 못 보낸 메일·파일을 다시 보내고 시트에 백업. 하루 한 번(밤 10시): 새로 공개한 홈페이지를 검색 사이트에 알림
  async scheduled(event, env, ctx) { if (env.BACKEND) return; await (event.cron === '0 13 * * *' ? ping(event.scheduledTime, env, ctx) : scheduled(env)); },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if ((OLD.includes(url.hostname) || (url.hostname === 'gagenawa.co.kr' && url.protocol === 'http:')) && /^(GET|HEAD)$/.test(request.method) && !/^\/(api|kakao|assets)(\/|$)/.test(url.pathname)) return move(url);
    if (/^(GET|HEAD)$/.test(request.method)) { const r = short(url); if (r) return r; }
    if (url.pathname === '/me/app.webmanifest') return appManifest(url);
    if (url.pathname.startsWith('/assets/video/')) return video(request, env);
    if (env.BACKEND && url.pathname === '/sitemap.xml') return edgeSitemap(env);
    if (env.BACKEND && FAR(url.pathname)) return backend(request, env, ctx, url);
    if (/^\/c\/\d{1,6}\/?$/.test(url.pathname) && /^(GET|HEAD)$/.test(request.method)) return cardNo(url, env);
    if (url.pathname.startsWith('/photo/')) return photoRoute(url, env);
    if (url.pathname === '/api/tmap') return tmap(request, env, ctx);
    if (url.pathname === '/api') return json(request.method === 'POST' ? await api(await request.text(), env, ctx, request.headers.get('Authorization') || '') : { ok: true, service: '가게나와 접수' });
    if (url.pathname === '/sitemap.xml') return sitemap(env, ctx);
    if (url.pathname === '/robots.txt') return text('User-agent: *\nAllow: /\n\nSitemap: ' + home(env) + '/sitemap.xml\n', 'text/plain');
    if (url.pathname === '/' + INDEXNOW + '.txt') return text(INDEXNOW, 'text/plain');
    // 네이버 서치어드바이저 소유 확인 파일(대표 12-26 20:55 캡처). 지우면 등록이 풀림. 정적 파일로 두면 .html이 떨어진 주소로 넘어가서 여기서 내보냄
    if (url.pathname === '/' + NAVER) return text('naver-site-verification: ' + NAVER, 'text/html');
    // 짧은 주소: /가게이름 → /store/가게이름
    if (request.method === 'GET' && /^\/[^/]*%[a-e][0-9a-f][^/]*\/?$/i.test(url.pathname)) return Response.redirect(url.origin + '/store' + url.pathname.replace(/\/$/, ''), 302);
    if (url.pathname.startsWith('/store/') && request.method === 'GET') {
      const r = await env.ASSETS.fetch(request);
      return r.status !== 404 ? r : env.BACKEND ? backend(request, env, ctx, url) : store(url, env, ctx);
    }
    if (url.pathname === '/kakao') {
      if (request.method !== 'POST') return new Response('ok');
      let body;
      try { body = await request.json(); } catch (e) { return reply('잠깐 문제가 생겼어요. 다시 보내 주세요.'); }
      const ur = body.userRequest || {};
      const user = (ur.user && ur.user.id) || '';
      const text = String(ur.utterance || '').slice(0, 2000);
      // 사진은 카카오 이미지 주소로 옵니다(params 또는 말 자체가 주소)
      const p = (body.action && (body.action.params || body.action.detailParams)) || {};
      const media = Object.values(p).map(v => typeof v === 'string' ? v : (v && v.value) || '').filter(v => /^https?:\/\//.test(v));
      if (!user || (!text && !media.length)) return reply('받았어요.');
      ctx.waitUntil(api(JSON.stringify({ action: 'kakao', user, text, media }), env, ctx).catch(() => {}));
      return reply('받았어요. 담당자에게 바로 전달했고, 보내 주신 내용은 모두 저장돼요. 확인하고 답 드릴게요.\n\n처음 보내시면 가게 이름도 한 번 적어 주세요.');
    }
    return env.ASSETS.fetch(request);
  }
};
