// 찾은 정보: 가게나와가 카카오맵 등에서 찾은 가게 정보 (Apps Script 버전 24와 같은 요청·응답)
// 사장님이 '내 가게 카드'에 넣은 값이 항상 먼저. 사장님이 '고칠게요'를 누른 칸은 공개 카드에서 뺌
import { later } from './files.js';
const s = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n);
const err = error => ({ ok: false, error });
const J = v => { try { return JSON.parse(v || 'null'); } catch (e) { return null; } };
const list = (v, n) => { const x = J(v); return Array.isArray(x) ? x.slice(0, n) : []; };
const KEYS = { cat: '업종', addr: '주소', tel: '전화', hours: '영업시간', site: '사이트', pay: '결제', items: '상품', intro: '소개' };
const rowOf = (db, id) => db.prepare('SELECT * FROM founds WHERE "접수번호" = ?').bind(id).first();

export async function foundOut(db, id, pub) {
  const r = await rowOf(db, id); if (!r) return null;
  const ok = J(r['확인']) || {};
  const o = { cat: r['업종'], addr: r['주소'], tel: r['전화'], hours: r['영업시간'], closed: r['쉬는날'], site: /^https:\/\//.test(r['사이트']) ? r['사이트'] : '', pay: r['결제'],
    tags: r['키워드'].split(',').map(t => t.trim()).filter(Boolean).slice(0, 6), items: list(r['상품'], 12), intro: r['소개'], qa: list(r['질문'], 6), src: r['출처'], at: r['찾은시각'] };
  if (!pub) { o.ok = ok; return o; }
  for (const k in KEYS) if (ok[k] === 'fix') o[k] = k === 'items' ? [] : '';
  if (ok.hours === 'fix') o.closed = '';
  delete o.src; return o;
}
// 사장님이 찾은 정보 한 칸에 '맞아요'(ok) 또는 '고칠게요'(fix)
export async function foundOk(db, a, d, throttle) {
  const id = a['접수번호'];
  if (!Object.hasOwn(KEYS, String(d.f)) || !['ok', 'fix'].includes(d.v)) return err('다시 눌러 주세요');
  if (!await throttle(db, 'fo' + id, 60)) return err('잠시 뒤 다시 시도해 주세요');
  // 여러 칸을 빠르게 눌러도 빠지지 않게 데이터베이스 안에서 한 칸만 바꿈
  const r = await db.prepare(`UPDATE founds SET "확인" = json_set(CASE WHEN "확인" = '' THEN '{}' ELSE "확인" END, '$.' || ?1, ?2) WHERE "접수번호" = ?3`).bind(d.f, d.v, id).run();
  if (!r.meta.changes) return err('찾은 정보가 없어요');
  if (d.v === 'fix') await later(db, 'mail', { subject: '찾은 정보 고칠게요: ' + a['가게이름'], body: id + ' · ' + KEYS[d.f] + ' 칸을 사장님이 고친다고 했어요. 공개 카드에서는 그 칸을 뺐어요.' });
  return { ok: true, found: await foundOut(db, id) };
}
// 관리자가 한 가게의 찾은 정보를 넣거나 바꿈. 확인 기록은 그대로 둠
export async function foundSet(db, f, at) {
  const a = await db.prepare('SELECT "접수번호","가게이름" FROM apply WHERE "접수번호" = ?').bind(String(f['접수번호'])).first(); if (!a) return err('접수번호가 없어요');
  const arr = (v, n, m) => JSON.stringify((Array.isArray(v) ? v : []).slice(0, n).map(o => Object.fromEntries(m.map(([k, l]) => [k, s(o && o[k], l)]))).filter(o => o[m[0][0]]));
  const v = { 업종: s(f['업종'], 30), 주소: s(f['주소'], 120), 전화: s(f['전화'], 20), 영업시간: s(f['영업시간'], 80), 쉬는날: s(f['쉬는날'], 40), 사이트: s(f['사이트'], 200), 결제: s(f['결제'], 60),
    키워드: s(f['키워드'], 120), 상품: arr(f['상품'], 12, [['n', 50], ['p', 20]]), 소개: s(f['소개'], 160), 질문: arr(f['질문'], 6, [['q', 60], ['a', 200]]), 출처: s(f['출처'], 300), 찾은시각: at }, k = Object.keys(v);
  await db.prepare(`INSERT INTO founds ("접수번호","가게이름",${k.map(x => `"${x}"`)}) VALUES (?,?,${k.map(() => '?')}) ON CONFLICT("접수번호") DO UPDATE SET ${k.map(x => `"${x}" = excluded."${x}"`)}`).bind(a['접수번호'], a['가게이름'], ...k.map(x => v[x])).run();
  return { ok: true, found: await foundOut(db, a['접수번호']) };
}
// 가입 화면(카카오 장소 검색)에서 받은 값으로 첫 줄을 만듦
export async function foundFromKakao(db, id, store, kk, at) {
  if (!kk || typeof kk !== 'object') return;
  const pid = /^\d{3,15}$/.test(String(kk.id || '')) ? String(kk.id) : '', tel = String(kk.tel || '').replace(/[^\d-]/g, '').slice(0, 20);
  const cat = s(String(kk.full || '').split('>').map(x => x.trim()).filter(Boolean).pop(), 30);
  if (!pid && !tel && !cat) return;
  await db.prepare('INSERT INTO founds ("접수번호","가게이름","업종","주소","전화","출처","찾은시각","카카오ID","검색") VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id, store, cat, s(kk.addr, 120), tel, pid ? '카카오맵 장소 ' + pid + ' (가입 때)' : '가입 화면', at, pid, pid ? '대기' : '').run();
}
