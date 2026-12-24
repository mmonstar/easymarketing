// 가게나와 사이트 워커: 정적 파일은 그대로 내보내고, /store/가게이름(내 가게 카드), /kakao, /api/tmap 만 처리합니다.
// /kakao = 카카오톡 채널 챗봇(챗봇 관리자센터) 스킬 주소.
// 사장님이 채널에 보낸 말·사진을 구글 시트 '요청' 탭에 저장하고 대표에게 알림 메일을 보냅니다.
// 카카오는 5초 안에 답을 받아야 해서, 먼저 '받았어요'로 답하고 저장은 뒤에서 합니다.
import { TPL, fromApply, storePage } from './store-page.js';
const API = 'https://script.google.com/macros/s/AKfycbw08okSrQ7a890nRCkGaZEAYYH2ckxcdjx5xtAMCd4w2apOgbNmggWFlQ0nWIYfcz6Zfw/exec';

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
const adminOk = new Map();
const json = o => new Response(JSON.stringify(o), { headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
async function isAdmin(key) {
  if (!key || key.length > 200) return false;
  const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].join();
  if (adminOk.get(h) > Date.now()) return true;
  // 아무것도 바꾸지 않는 요청으로 키만 확인(지도 이름이 비어 있어 저장되지 않음)
  const r = await (await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'mapUpdate', key, id: '', map: '' }) })).json();
  if (r.error !== '상태 값 오류') return false;
  adminOk.set(h, Date.now() + 36e5);
  return true;
}
async function tmap(request, env) {
  if (request.method !== 'POST') return json({ ok: false, error: '잘못된 요청이에요' });
  if (!env.TMAP_KEY) return json({ ok: false, off: true, error: '티맵 키를 아직 연결하지 않았어요. 지금은 직접 찾아봐 주세요.' });
  try {
    const b = await request.json(), q = String(b.q || '').trim().slice(0, 80);
    if (!q || !(await isAdmin(String(b.key || '')))) return json({ ok: false, error: '관리자 키를 확인해 주세요' });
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
const ask = body => fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body) }).then(r => r.json());
async function freshPage(slug, env) {
  const r = await ask({ action: 'page', slug });
  // 없는 주소는 저장하지 않음(아무 주소나 넣어 표가 커지는 것을 막음)
  const q = r.ok ? env.DB.prepare('INSERT INTO cache (k, v, at) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET v = ?2, at = ?3').bind(slug, JSON.stringify(r), Date.now())
    : env.DB.prepare('DELETE FROM cache WHERE k = ?').bind(slug);
  await q.run().catch(e => console.error('cache', e));
  return r;
}
async function store(url, env, ctx) {
  const say = (t, status) => new Response(t, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  let slug; try { slug = decodeURIComponent(url.pathname.slice(7)).replace(/\/$/, ''); } catch (e) { slug = ''; }
  if (!slug || slug.length > 80) return say('아직 없는 내 가게 카드예요', 404);
  const c = {}, old = await env.DB.prepare('SELECT v, at FROM cache WHERE k = ?').bind(slug).first().catch(() => null);
  // ?fresh: 사장님이 '내 가게 카드'를 저장한 직후 바로 새 내용으로 보이게 (구글 서버에 다시 물어봄)
  if (old && !url.searchParams.has('fresh')) {
    c.r = JSON.parse(old.v);
    if (old.at < Date.now() - 6e4) ctx.waitUntil(freshPage(slug, env).catch(e => console.error('page', e)));
  } else {
    try { c.r = await freshPage(slug, env); } catch (e) { return say('잠깐 연결이 안 돼요. 잠시 뒤 다시 열어 주세요', 503); }
  }
  if (!c.r.ok) return say('아직 없는 내 가게 카드예요', 404);
  // 내 가게 카드(2026-12-24 대표 승인): 모든 가게가 같은 심플한 모양
  return storePage(fromApply(c.r.page, c.r.map, c.r.info, c.r.card, c.r.found), 'card', c.r.done, ORIGIN + '/store/' + encodeURIComponent(slug));
}

// 검색 사이트에 알리기: sitemap.xml·robots.txt, 그리고 새로 공개한 홈페이지를 하루 한 번 IndexNow(빙·네이버 등)로 보냄. 무료.
// INDEXNOW는 비밀값이 아니라 같은 이름의 .txt로 누구나 볼 수 있어야 하는 확인용 글자입니다.
const INDEXNOW = 'gb1c07a03e0978944292057e87dda4546', ORIGIN = 'https://gagenawa.co.kr';
// 저장된 주소가 옛 주소여도 지금 쓰는 주소로 알림
const at = u => ORIGIN + u.slice(u.indexOf('/store/'));
async function openPages() {
  const r = await (await fetch(API, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'pages' }) })).json();
  return r.ok ? r.pages : [];
}
const text = (s, type) => new Response(s, { headers: { 'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'public, max-age=3600' } });
async function sitemap() {
  try {
    const L = await openPages();
    return text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + L.map(p => '<url><loc>' + at(p.url) + '</loc>' + (/^\d{4}-\d\d-\d\d$/.test(p.done) ? '<lastmod>' + p.done + '</lastmod>' : '') + '</url>\n').join('') + '</urlset>\n', 'application/xml');
  } catch (e) { return new Response('', { status: 503 }); }
}
async function ping(now) {
  const from = new Date(now + 9 * 36e5 - 864e5).toISOString().slice(0, 10); // 한국 날짜로 어제부터
  const urlList = (await openPages()).filter(p => p.done >= from).map(p => at(p.url));
  if (!urlList.length) return;
  const r = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: new URL(ORIGIN).host, key: INDEXNOW, keyLocation: ORIGIN + '/' + INDEXNOW + '.txt', urlList }) });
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

export default {
  async scheduled(event, env, ctx) { ctx.waitUntil(ping(event.scheduledTime)); },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if ((OLD.includes(url.hostname) || (url.hostname === 'gagenawa.co.kr' && url.protocol === 'http:')) && /^(GET|HEAD)$/.test(request.method) && !/^\/(api|kakao|assets)(\/|$)/.test(url.pathname)) return move(url);
    if (url.pathname.startsWith('/assets/video/')) return video(request, env);
    if (url.pathname === '/api/tmap') return tmap(request, env);
    if (url.pathname === '/sitemap.xml') return sitemap();
    if (url.pathname === '/robots.txt') return text('User-agent: *\nAllow: /\n\nSitemap: ' + ORIGIN + '/sitemap.xml\n', 'text/plain');
    if (url.pathname === '/' + INDEXNOW + '.txt') return text(INDEXNOW, 'text/plain');
    // 짧은 주소: /가게이름 → /store/가게이름
    if (request.method === 'GET' && /^\/[^/]*%[a-e][0-9a-f][^/]*\/?$/i.test(url.pathname)) return Response.redirect(url.origin + '/store' + url.pathname.replace(/\/$/, ''), 302);
    if (url.pathname.startsWith('/store/') && request.method === 'GET') {
      const r = await env.ASSETS.fetch(request);
      return r.status === 404 ? store(url, env, ctx) : r;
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
      ctx.waitUntil(fetch(API, {
        method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ action: 'kakao', user, text, media })
      }).catch(() => {}));
      return reply('받았어요. 담당자에게 바로 전달했고, 보내 주신 내용은 모두 저장돼요. 확인하고 답 드릴게요.\n\n처음 보내시면 가게 이름도 한 번 적어 주세요.');
    }
    return env.ASSETS.fetch(request);
  }
};
