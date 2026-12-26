// '내 가게 카드'(사장님이 직접 등록하는 가게 정보)와 노출점검 결과 (Apps Script 버전 24와 같은 요청·응답)
import { gas, later } from './files.js';
import { stash, queue, isLocal, localPath, resolveId } from './photos.js';
import { foundOut } from './found.js';
const STATES = ['나와요', '정보 다름', '안 나와요', '확인 중'];
const LV = ['하위', '중위', '상위']; // 키워드 단계(대표 12-26): 하위 동네+메뉴+장점, 중위 동네+상황, 상위 동네 맛집
const s = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n);
const err = error => ({ ok: false, error });
const arr = v => { try { const x = JSON.parse(v || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
const photoUrl = id => isLocal(id) ? localPath(id) : 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w1000';
const rowOf = (db, id) => db.prepare('SELECT * FROM cards WHERE "접수번호" = ?').bind(id).first();
const obj = v => { try { const x = JSON.parse(v || '{}'); return x && typeof x === 'object' && !Array.isArray(x) ? x : {}; } catch (e) { return {}; } };
// 맛집 AI노트 칸: 빈 것은 빼고 돌려줌
export async function matOut(db, id) {
  const m = await db.prepare('SELECT * FROM mats WHERE "접수번호" = ?').bind(id).first();
  const st = m ? obj(m['메뉴이야기']) : {};
  return { pride: m ? arr(m['자랑']).filter(x => x && x.t) : [], guests: m ? arr(m['손님']).filter(Boolean) : [], story: st.n && st.d ? { n: st.n, d: st.d } : null, matAt: m ? String(m['최근수정'] || '').slice(0, 10) : '' };
}
const matIn = f => ({
  pride: (Array.isArray(f.pride) ? f.pride : []).map(x => ({ t: s(x && x.t, 30), d: s(x && x.d, 80) })).filter(x => x.t).slice(0, 3),
  guests: [...new Set((Array.isArray(f.guests) ? f.guests : []).map(x => s(x, 20)).filter(Boolean))].slice(0, 6),
  story: f.story && s(f.story.n, 40) && s(f.story.d, 200) ? { n: s(f.story.n, 40), d: s(f.story.d, 200) } : {}
});

// pub: 공개 화면용(등록했거나 사진이 있을 때만, 사진은 주소로)
export async function cardOut(db, id, pub) {
  const r = await rowOf(db, id);
  if (!r || (pub && !r['등록시각'] && !arr(r['사진']).length)) return null;
  return { ...await matOut(db, id), cat: r['업종'], items: arr(r['상품']), hours: r['영업시간'], closed: r['쉬는날'], tel: r['전화'], parking: r['주차'], intro: r['소개'],
    photos: arr(r['사진']).map(p => pub ? photoUrl(p) : { id: p, url: photoUrl(p) }), at: r['등록시각'], edited: r['최근수정'] };
}
export async function card(db, a, d, { env, now, throttle }) {
  const id = a['접수번호'], make = () => db.prepare('INSERT OR IGNORE INTO cards ("접수번호","가게이름","최근수정") VALUES (?,?,?)').bind(id, a['가게이름'], now()).run();
  if (d.action === 'cardGet') return { ok: true, card: await cardOut(db, id), found: await foundOut(db, id) };
  if (!await throttle(db, 'cd' + id, 60)) return err('잠시 뒤 다시 시도해 주세요');
  if (d.action === 'cardPhoto') {
    const b = String(d.b || ''), full = err('사진은 3장까지 넣을 수 있어요');
    if (!b) return err('사진을 다시 골라 주세요');
    if (b.length > 2500000) return err('사진이 너무 커요');
    await make();
    if (arr((await rowOf(db, id))['사진']).length >= 3) return full;
    const put = { root: 'HOME', id, store: a['가게이름'], name: '내가게카드_' + Date.now() + '.jpg', b, open: true }; // open: 공개 카드에 보이게
    const f = await stash(env, put, true); // 서버에 먼저 두고 바로 답함, 드라이브는 뒤에서
    // 여러 장이 동시에 와도 3장을 넘거나 빠지지 않게 데이터베이스 안에서 바로 덧붙임
    const r = await db.prepare(`UPDATE cards SET "사진" = json_insert("사진", '$[#]', ?1), "최근수정" = ?2 WHERE "접수번호" = ?3 AND json_array_length("사진") < 3`).bind(f.id, now(), id).run();
    if (!r.meta.changes) { await later(db, 'trash', { id: f.id }); return full; }
    await queue(db, f, put, 'cards', id);
    return { ok: true, id: f.id, url: photoUrl(f.id) };
  }
  if (d.action === 'cardDrop') {
    const pid = await resolveId(db, String(d.id)), r = await db.prepare(`UPDATE cards SET "사진" = (SELECT json_group_array(value) FROM json_each(cards."사진") WHERE value <> ?1), "최근수정" = ?2 WHERE "접수번호" = ?3 AND EXISTS (SELECT 1 FROM json_each(cards."사진") WHERE value = ?1)`).bind(pid, now(), id).run();
    if (r.meta.changes) await later(db, 'trash', { id: pid });
    return { ok: true };
  }
  const f = d.data || {}, items = (Array.isArray(f.items) ? f.items : []).slice(0, 8).map(i => ({ n: s(i && i.n, 40), p: s(i && i.p, 20) })).filter(i => i.n);
  await make();
  const first = !(await rowOf(db, id))['등록시각'], v = { 업종: s(f.cat, 30), 상품: JSON.stringify(items), 영업시간: s(f.hours, 80), 쉬는날: s(f.closed, 40), 전화: s(f.tel, 20), 주차: s(f.parking, 60), 소개: s(f.intro, 120), 최근수정: now() };
  if (first) v['등록시각'] = now();
  const k = Object.keys(v);
  await db.prepare(`UPDATE cards SET ${k.map(x => `"${x}" = ?`)} WHERE "접수번호" = ?`).bind(...k.map(x => v[x]), id).run();
  const m = matIn(f), keep = !['pride', 'guests', 'story'].some(x => x in f); // 맛집 AI노트 칸을 안 보낸 저장(한 칸 고치기 등)은 그 칸을 그대로 둠
  if (!keep) await db.prepare('INSERT INTO mats ("접수번호","자랑","손님","메뉴이야기","최근수정") VALUES (?1,?2,?3,?4,?5) ON CONFLICT("접수번호") DO UPDATE SET "자랑" = ?2, "손님" = ?3, "메뉴이야기" = ?4, "최근수정" = ?5')
    .bind(id, JSON.stringify(m.pride), JSON.stringify(m.guests), JSON.stringify(m.story), now()).run();
  await later(db, 'mail', { subject: '맛집 AI노트 ' + (first ? '등록' : '수정') + ': ' + a['가게이름'], body: id + '\n업종: ' + v['업종'] + '\n상품: ' + (items.map(i => i.n + (i.p ? ' ' + i.p : '')).join(', ') || '-') + '\n주차: ' + v['주차'] + '\n영업시간: ' + v['영업시간'] + '\n소개: ' + v['소개'] + '\n자랑: ' + (m.pride.map(x => x.t + (x.d ? ' - ' + x.d : '')).join(' / ') || '-') + '\n이런 손님: ' + (m.guests.join(', ') || '-') + '\n메뉴 이야기: ' + (m.story.n ? m.story.n + ' - ' + m.story.d : '-') });
  return { ok: true, card: await cardOut(db, id) };
}
export async function exposeOut(db, id) {
  const r = await db.prepare('SELECT *, (SELECT count(*) FROM exposes WHERE "접수번호" = ?1) AS n FROM exposes WHERE "접수번호" = ?1 ORDER BY seq DESC LIMIT 1').bind(id).first();
  return r && { day: r['확인일'], ai: r['AI'] === '' ? null : +r['AI'], qs: arr(r['질문']), maps: { kakao: r['카카오맵'], naver: r['네이버'], google: r['구글'], tmap: r['티맵'] }, memo: r['메모'], n: r.n };
}
// 지도 칸을 보내지 않으면 지난번 값을 이어 씀. 봇이 AI 수를 비우면(검색 실패) 질문도 비워 0개로 보이지 않게 함
export async function exposeAdd(db, f, { now, day, date, bot }) {
  if (!await db.prepare('SELECT 1 AS x FROM apply WHERE "접수번호" = ?').bind(String(f['접수번호'])).first()) return err('접수번호가 없어요');
  const ai = f['AI'] === '' || f['AI'] == null ? '' : Math.max(0, Math.min(5, +f['AI'] || 0)), st = v => STATES.includes(v) ? v : '';
  const last = await db.prepare('SELECT * FROM exposes WHERE "접수번호" = ? ORDER BY seq DESC LIMIT 1').bind(String(f['접수번호'])).first() || {}, mp = k => st(f[k] === undefined ? last[k] : f[k]);
  const q = (Array.isArray(f['질문']) && !(bot && ai === '') ? f['질문'] : []).slice(0, 5).map(x => ({ q: s(x && x.q, 80), ok: !!(x && x.ok), ...(LV.includes(x && x.lv) ? { lv: x.lv } : {}) }));
  await db.prepare('INSERT INTO exposes ("접수번호","확인일","AI","질문","카카오맵","네이버","구글","티맵","메모","기록시각") VALUES (?,?,?,?,?,?,?,?,?,?)')
    .bind(String(f['접수번호']), date(f['확인일']) || day(), String(ai), JSON.stringify(q), mp('카카오맵'), mp('네이버'), mp('구글'), mp('티맵'), s(f['메모'], 300), now()).run();
  return { ok: true };
}

// 키워드 단계: 최근 2주(14일) 확인에서 질문마다 나온 횟수. 4번 이상 확인했고 절반 넘게 나오면 '자리 잡음', 아니면 '도전 중'
// 질문은 가장 최근 확인의 것만. 질문을 바꾸면 그 질문이 들어간 확인만 세므로 이전과 섞이지 않음. 순위는 보장하지 않음
export async function ladderOut(db, id, from) {
  const L = (await db.prepare('SELECT "확인일","질문" FROM exposes WHERE "접수번호" = ? AND "확인일" >= ? ORDER BY seq').bind(id, from).all()).results || [];
  const sets = L.map(r => arr(r['질문'])).filter(q => q.length);
  if (!sets.length) return null;
  const qs = sets[sets.length - 1].map(x => {
    const seen = sets.map(set => set.find(y => y.q === x.q)).filter(Boolean), hit = seen.filter(y => y.ok).length;
    return { q: x.q, lv: x.lv || '', n: seen.length, hit, st: seen.length >= 4 && hit * 2 > seen.length ? '자리 잡음' : '도전 중' };
  });
  return { from, qs };
}
