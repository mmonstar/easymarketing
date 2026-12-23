// 기본 제공형 홈페이지: 신청 내용으로 바로 만듦. 디자인 4종은 사이트 '하는 일' 화면의 본보기와 같은 틀(assets/site.css .sp)
// 받은 정보만 보여 주고, 모르는 칸(영업시간, 전화 등)은 비워 둠. 사장님 휴대폰 번호는 공개하지 않음
const TPL = { '간판 요약형': 't3', '벤토 타일형': 't2', '장인 스토리형': 't1', '산뜻 카드형': 't4' };
const esc = x => String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const s = (v, n) => String(v ?? '').trim().slice(0, n);
const TABLE = 'CREATE TABLE IF NOT EXISTS pages (slug TEXT PRIMARY KEY, id TEXT UNIQUE, tpl TEXT, data TEXT, ok INTEGER DEFAULT 0, at TEXT)';

export async function makePage(db, id, host) {
  const a = await db.prepare('SELECT * FROM apply WHERE "접수번호" = ?').bind(id).first();
  await db.prepare(TABLE).run();
  const base = a['가게이름'].replace(/[\s/?#%&\\.]/g, '') || id;
  const data = { n: a['가게이름'], dong: a['동네'], cat: a['업종'].split('+')[0], ad: a['주소'], it: a['대표상품'].split(',').map(x => [x.trim()]).filter(x => x[0]) };
  const tpl = TPL[a['홈페이지디자인']] || 't3';
  let slug = '';
  for (const t of [base, base + '-' + id.slice(-3), id]) {
    const r = await db.prepare("INSERT OR IGNORE INTO pages (slug, id, tpl, data, at) VALUES (?, ?, ?, ?, datetime('now', '+9 hours'))").bind(t, id, tpl, JSON.stringify(data)).run();
    if (r.meta.changes) { slug = t; break; }
  }
  if (!slug) return '';
  const url = host + '/store/' + encodeURIComponent(slug);
  await db.prepare(`UPDATE tasks SET "결과물링크" = ?, "단계" = '사장님 확인' WHERE "접수번호" = ? AND "종류" = '기본 홈페이지'`).bind(url, id).run();
  return url;
}

// 관리자: 확인된 정보로 채우기. ok: true면 '확인 전' 띠를 없앰
export async function pageUpdate(db, d) {
  const p = await db.prepare('SELECT * FROM pages WHERE id = ?').bind(String(d.id)).first();
  if (!p) return { ok: false, error: '그 가게 홈페이지가 없어요' };
  const o = JSON.parse(p.data), f = d.fields || {};
  for (const [k, n] of Object.entries({ tag: 60, story: 200, hr: 60, off: 60, ad: 120, tel: 20, shop: 200 })) if (f[k] !== undefined) o[k] = s(f[k], n);
  const pair = (v, m) => (Array.isArray(v) ? v : []).slice(0, 12).map(x => (Array.isArray(x) ? x : [x]).slice(0, m).map(y => s(y, 200))).filter(x => x[0]);
  if (f.it) o.it = pair(f.it, 3);
  if (f.fq) o.fq = pair(f.fq, 2).filter(x => x[1]);
  const tpl = TPL[f.tpl] || p.tpl;
  await db.prepare('UPDATE pages SET data = ?, tpl = ?, ok = ? WHERE id = ?').bind(JSON.stringify(o), tpl, d.confirmed === undefined ? p.ok : d.confirmed ? 1 : 0, p.id).run();
  return { ok: true };
}

const OIL = '<svg viewBox="0 0 400 190" role="img" aria-label="참기름병 그림"><rect width="400" height="190" fill="#2f2217"/><circle cx="200" cy="90" r="70" fill="#E3B04B" opacity=".16"/><g fill="#E3B04B"><path d="M158 58h20v18c0 8 14 12 14 28v58a8 8 0 0 1-8 8h-32a8 8 0 0 1-8-8v-58c0-16 14-20 14-28z"/><path d="M222 74h16v14c0 7 12 10 12 24v50a8 8 0 0 1-8 8h-24a8 8 0 0 1-8-8v-50c0-14 12-17 12-24z" fill="#C98A2B"/></g><g fill="#F3E9D7"><rect x="155" y="46" width="26" height="13" rx="3"/><rect x="219" y="63" width="22" height="12" rx="3"/><rect x="148" y="116" width="40" height="30"/><rect x="213" y="122" width="34" height="26"/></g></svg>';

export async function servePage(request, env) {
  const none = new Response('아직 없는 홈페이지예요', { status: 404 });
  let slug;
  try { slug = decodeURIComponent(new URL(request.url).pathname.slice(7)).replace(/\/$/, ''); } catch (e) { return none; }
  const p = await env.DB.prepare('SELECT * FROM pages WHERE slug = ?').bind(slug).first().catch(() => null);
  if (!p) return none;
  const o = JSON.parse(p.data), k = p.tpl, tag = o.tag || [o.dong, o.cat].filter(Boolean).join(' ');
  const items = (o.it || []).map(x => x[0]).join(', '), when = [o.hr, o.off].filter(Boolean).join(', ');
  const fq = o.fq || [items && ['무엇을 파나요?', items + ' 등을 팔아요.'], o.ad && ['어디에 있나요?', o.ad + '에 있어요.'], when && ['언제 여나요?', when + '이에요.']].filter(Boolean);
  const map = 'https://map.kakao.com/?q=' + encodeURIComponent(o.ad || [o.dong, o.n].filter(Boolean).join(' '));
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'LocalBusiness', name: o.n, url: env.HOST + '/store/' + encodeURIComponent(p.slug), description: o.story || [tag, items].filter(Boolean).join(' · ') || undefined,
      address: o.ad ? { '@type': 'PostalAddress', streetAddress: o.ad, addressCountry: 'KR' } : undefined, telephone: o.tel || undefined, openingHours: undefined, sameAs: o.shop ? [o.shop] : undefined,
      makesOffer: (o.it || []).length ? o.it.map(x => ({ '@type': 'Offer', itemOffered: { '@type': 'Product', name: x[0], description: x[1] || undefined } })) : undefined },
    ...(fq.length ? [{ '@type': 'FAQPage', mainEntity: fq.map(f => ({ '@type': 'Question', name: f[0], acceptedAnswer: { '@type': 'Answer', text: f[1] } })) }] : [])] };
  const it = (o.it || []).length ? '<ul class="it">' + o.it.map(x => `<li><span><b>${esc(x[0])}</b>${x[1] ? `<small>${esc(x[1])}</small>` : ''}</span>${x[2] ? `<i>${esc(x[2])}</i>` : ''}</li>`).join('') + '</ul>' : '';
  const box = { t1: (l, c, x = '') => `<div class="s"><p class="k">${l}</p>${c}</div>`, t2: (l, c, x = 'w2') => `<div class="${x}"><b>${l}</b>${c}</div>`, t3: (l, c) => `<div class="s"><span class="lb">${l}</span>${c}</div>`, t4: (l, c) => `<div class="c s"><b>${l}</b>${c}</div>` }[k];
  const link = (h, t) => `<a href="${esc(h)}">${t}</a>`, shop = /^https:\/\//.test(o.shop || '');
  const bt = `<div class="bt">${o.tel ? link('tel:' + o.tel.replace(/[^\d+]/g, ''), '전화하기') : ''}${link(map, '길찾기')}${shop ? link(o.shop, '온라인 주문') : ''}</div>`;
  const hdr = `<p>${esc(tag)}</p><h4 role="heading" aria-level="1">${esc(o.n)}</h4>${o.story ? `<p class="story">${esc(o.story)}</p>` : ''}`;
  const pic = /방앗간|참기름|들기름/.test(o.n + o.cat + items) ? `<div class="pic">${OIL}</div>` : '';
  const parts = [it && box('파는 것', it), when && box('영업시간', `<p><b>${esc(o.hr)}</b>${o.off ? '<br>' + esc(o.off) : ''}</p>`, 'or w2'), o.ad && box('오시는 길', `<p>${esc(o.ad)}</p>`),
    fq.length && box('자주 묻는 질문', fq.map(f => `<p class="fq" style="margin-top:8px"><b>${esc(f[0])}</b>${esc(f[1])}</p>`).join(''))].filter(Boolean).join('');
  const body = k === 't2' ? `<div class="g"><div class="w2">${hdr}</div>${pic && `<div class="pw w2">${pic}</div>`}${parts}<div class="w2">${bt}</div></div>` : `<div class="hdr">${hdr}</div>${pic}${parts}<div class="s" style="border:0">${bt}</div>`;
  const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc([o.n, tag].filter(Boolean).join(' · '))}</title><meta name="description" content="${esc([o.n, tag, items, o.ad].filter(Boolean).join('. '))}"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Black+Han+Sans&family=Gothic+A1:wght@400;700;800&family=Nanum+Myeongjo:wght@800&family=Noto+Sans+KR:wght@400;700;900&display=swap"><link rel="stylesheet" href="/assets/site.css"><script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script><style>body{margin:0;padding:0;background:#efece4}.sp{max-width:560px;margin:0 auto;min-height:100vh;font-size:17px;line-height:1.6;word-break:keep-all}.sp .bt a{flex:1;display:flex;align-items:center;justify-content:center;min-height:52px;border-radius:12px;font-weight:800;text-decoration:none;background:#141414;color:#fff}.sp .bt{display:flex;gap:8px}.sp.t1 .bt a{background:#E3B04B;color:#241A12}.sp.t2 .bt a{background:#E2552B}.sp.t3 .bt a{background:#141414;color:#FFD43B}.sp .pic svg{display:block;width:100%;height:auto}.chk{background:#141414;color:#FFD43B;text-align:center;font:600 14px sans-serif;padding:8px 12px}</style></head><body>${p.ok ? '' : '<div class="chk">사장님 확인 전 시안이에요</div>'}<main class="sp ${k}">${body}</main></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' } });
}
