// 지도등록과 홈페이지 업그레이드 양식 (Apps Script 버전 17과 같은 요청·응답)
import { gas, later } from './files.js';
import { stash, queue, resolveId } from './photos.js';
const MAP_KEYS = ['naver', 'kakao', 'google', 'tmap'];
const MAP_STATES = ['', '심사 중', '인증 대기', '보류', '마무리', '완료'];
const MAP_DUE = 7;
const MAP_TEXT = { addr: 120, addr2: 60, zip: 10, tel: 20, cat: 40, closed: 60, parking: 100, way: 500, intro: 100, naverId: 40, gmail: 80, slot: 60, site: 200 };
const UP_KINDS = { front: ['가게앞', 4], in: ['가게안', 4], item: ['대표상품', 8], hand: ['일하는모습', 4], logo: ['로고', 2], menu: ['메뉴판', 6], cap: ['참고화면', 3] };
const UP_LIST = ['goal', 'site', 'mood', 'color', 'avoid', 'nophoto', 'menuHow', 'off', 'park', 'dom', 'sam', 'later', 'kind', 'good', 'way'];
const UP_TEXT = { menu: 1500, tel: 40, hr: 200, d1: 200, ask: 1000, say: 1500, ref: 300 };
const s = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n);
const err = error => ({ ok: false, error });
const json = v => { try { return JSON.parse(v || '{}'); } catch (e) { return {}; } };
const list = v => Array.isArray(v) ? v : [];
const day = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : '';
const WAIT = '잠시 뒤 다시 시도해 주세요';
const mapOf = (db, id) => db.prepare('SELECT * FROM maps WHERE "접수번호" = ?').bind(id).first();
export const upOf = (db, id) => db.prepare('SELECT * FROM ups WHERE "접수번호" = ?').bind(id).first();

function mapReq(r, g) {
  const m = g._ || {}, req = m.req || String(r['동의시각'] || '').slice(0, 10);
  if (!day(req)) return { req: '', due: m.due || '', done: '' };
  const due = m.due || new Date(Date.parse(req + 'T00:00:00Z') + MAP_DUE * 864e5).toISOString().slice(0, 10);
  return { req, due, done: MAP_KEYS.every(k => g[k] && g[k].st === '완료') ? MAP_KEYS.map(k => g[k].at || '').sort().pop() : '' };
}
export async function mapGet(db, a) {
  const x = await mapOf(db, a['접수번호']), g = x ? json(x['진행']) : {};
  return { ok: true, name: a['가게이름'], addr: a['주소'], cat: a['업종'], products: a['대표상품'], data: x && x['동의시각'] ? json(x['자료']) : null, sentAt: x ? x['동의시각'] : '', dates: x ? mapReq(x, g) : null,
    cert: !!(x && x['등록증']), states: Object.fromEntries(MAP_KEYS.map(k => [k, (g[k] && g[k].st) || ''])) };
}
export async function mapSave(db, a, d, { env, now, throttle }) {
  const id = a['접수번호'];
  if (!await throttle(db, 'mp' + id, 10)) return err(WAIT);
  if (!d.consent) return err('지도등록 대행 동의가 필요해요');
  const f = d.data || {}, o = { shop: s(f.name, 60) };
  for (const k in MAP_TEXT) o[k] = s(f[k], MAP_TEXT[k]);
  o.items = list(f.items).slice(0, 10).map(x => ({ n: s(x && x.n, 40), p: String((x && x.p) || '').replace(/\D/g, '').slice(0, 9) })).filter(x => x.n);
  o.keywords = list(f.keywords).slice(0, 5).map(x => s(x, 20)).filter(Boolean);
  o.hours = {}; o.has = {};
  for (const k of ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']) { const h = (f.hours || {})[k]; o.hours[k] = Array.isArray(h) && h.length === 2 && h.every(x => /^([01]\d|2[0-4]):[0-5]\d$/.test(x)) ? h : null; }
  for (const k of MAP_KEYS) { const h = (f.has || {})[k]; o.has[k] = h === '있음' || h === '없음' ? h : '모름'; }
  const old = await mapOf(db, id); let cert = old ? old['등록증'] : '';
  if (d.cert) {
    if (String(d.cert).length > 2500000) return err('사진이 너무 커요. 다시 찍어 주세요');
    var certPut = { root: 'CERT', name: id + '_등록증.jpg', b: String(d.cert) }, certF = await stash(env, certPut, false); // 등록증: 공개 주소로 열리지 않음
    if (cert && !cert.startsWith('삭제')) await later(db, 'trash', { id: cert });
    cert = certF.url;
  }
  const at = now(), g = old ? json(old['진행']) : {}, dates = mapReq(old && old['동의시각'] ? old : { 동의시각: at }, g);
  g._ = { req: dates.req, due: dates.due };
  await db.prepare('INSERT INTO maps ("접수번호","가게이름","동의시각","자료","진행","등록증","최근수정") VALUES (?1,?2,?3,?4,?5,?6,?3) ON CONFLICT("접수번호") DO UPDATE SET "가게이름"=?2,"동의시각"=?3,"자료"=?4,"진행"=?5,"등록증"=?6,"최근수정"=?3')
    .bind(id, a['가게이름'], at, JSON.stringify(o), JSON.stringify(g), cert).run();
  if (certF) await queue(db, certF, certPut, 'maps', id);
  await later(db, 'mail', { subject: '지도등록 자료: ' + a['가게이름'], body: id + ' · ' + a['가게이름'] + ' 사장님이 지도등록 자료를 ' + (old ? '고쳐' : '') + ' 보냈어요. 처리 예정일은 ' + dates.due + '예요.' });
  return { ok: true, dates };
}
export async function mapAsks(db, id) {
  const x = await mapOf(db, id), g = x ? json(x['진행']) : {};
  return MAP_KEYS.map(k => (g[k] || {}).ask).filter(Boolean);
}
export async function mapUpdate(db, d, now) {
  const id = String(d.id); let x = await mapOf(db, id);
  if (d.due !== undefined) {
    if (!x || !day(d.due)) return err('날짜를 확인해 주세요');
    const p = json(x['진행']); p._ = { req: mapReq(x, p).req, due: d.due };
    await db.prepare('UPDATE maps SET "진행" = ?, "최근수정" = ? WHERE "접수번호" = ?').bind(JSON.stringify(p), now(), id).run();
    return { ok: true };
  }
  if (!MAP_KEYS.includes(d.map) || !MAP_STATES.includes(d.st)) return err('상태 값 오류');
  if (!x) {
    const a = await db.prepare('SELECT "가게이름" FROM apply WHERE "접수번호" = ?').bind(id).first();
    if (!a) return err('그 접수번호가 없어요');
    await db.prepare(`INSERT INTO maps ("접수번호","가게이름","동의시각","자료","진행","등록증","최근수정") VALUES (?,?,'','{}','{}','',?)`).bind(id, a['가게이름'], now()).run();
    x = await mapOf(db, id);
  }
  const g = json(x['진행']), steps = {};
  for (const k of Object.keys(d.steps || {}).slice(0, 20)) if (/^[a-z]{1,12}$/.test(k)) steps[k] = s(d.steps[k], 30);
  const old = (g[d.map] || {}).ask;
  g[d.map] = { st: d.st, at: day(d.at), next: day(d.next), memo: s(d.memo, 300), steps: d.steps ? steps : (g[d.map] || {}).steps || {} };
  // 지금 사장님 차례인 할 일: 고객페이지 '사장님 답변'에 나온다. 같은 할 일을 다시 저장하면 처음 안내한 시각을 지킨다
  const k0 = d.ask && /^M[NG]-[a-z]{1,9}$/.test(d.ask.ref) && d.st === '인증 대기' ? d.ask : null;
  if (k0) g[d.map].ask = { ref: k0.ref, t: s(k0.t, 60), lead: s(k0.lead, 300), how: s(k0.how, 1200), at: old && old.ref === k0.ref ? old.at : now() };
  let cert = x['등록증'], certRemoved = false;
  if (cert && !cert.startsWith('삭제') && MAP_KEYS.every(k => g[k] && g[k].st === '완료')) { await later(db, 'trash', { id: cert }); certRemoved = true; cert = '삭제 ' + now(); }
  await db.prepare('UPDATE maps SET "진행" = ?, "등록증" = ?, "최근수정" = ? WHERE "접수번호" = ?').bind(JSON.stringify(g), cert, now(), id).run();
  return { ok: true, certRemoved };
}

export async function upGet(db, a) {
  // 전화·영업시간은 지도등록 자료, 없으면 '홈페이지' 표 값으로 미리 채움
  const id = a['접수번호'], [x, mr, h0] = await Promise.all([upOf(db, id), mapOf(db, id), db.prepare('SELECT * FROM homes WHERE "접수번호" = ?').bind(id).first()]);
  const m = mr && mr['동의시각'] ? json(mr['자료']) : {}, h = h0 || {};
  return { ok: true, name: a['가게이름'], addr: a['주소'] || a['동네'], cat: a['업종'], tel: m.tel || h['전화'] || '', hr: h['영업시간'] || '', closed: m.closed || h['쉬는날'] || '', hours: m.hours || null, products: a['대표상품'], sentAt: x ? x['보낸시각'] : '', data: x && x['보낸시각'] ? json(x['답변']) : null, photos: x ? json(x['사진']) : {} };
}
const upMake = (db, a, now) => db.prepare(`INSERT OR IGNORE INTO ups ("접수번호","가게이름","보낸시각","내용","답변","사진","폴더","최근수정") VALUES (?,?,'','','{}','{}','',?)`).bind(a['접수번호'], a['가게이름'], now()).run();
export async function up(db, a, d, { env, now, throttle, taskAdd }) {
  const id = a['접수번호'];
  if (!await throttle(db, 'up' + id, 120)) return err(WAIT);
  if (d.action === 'upPhoto') {
    const K = Object.hasOwn(UP_KINDS, d.kind) && UP_KINDS[d.kind], b = String(d.b || ''), full = K && err('여기는 ' + K[1] + '장까지 들어가요');
    if (!K || !b) return err('사진을 다시 골라 주세요');
    if (b.length > 2500000) return err('사진이 너무 커요');
    await upMake(db, a, now);
    if ((json((await upOf(db, id))['사진'])[d.kind] || []).length >= K[1]) return full;
    const put = { root: 'HOME', id, store: a['가게이름'], name: K[0] + '_' + Date.now() + '.jpg', b }, f = await stash(env, put, true), p = '$.' + d.kind;
    // 사진 여러 장이 동시에 와도 하나도 빠지지 않게 데이터베이스 안에서 바로 덧붙임
    const r = await db.prepare(`UPDATE ups SET "사진" = json_set("사진", ?1, json_insert(json(coalesce(json_extract("사진", ?1), '[]')), '$[#]', ?2)), "폴더" = ?3, "최근수정" = ?4 WHERE "접수번호" = ?5 AND coalesce(json_array_length("사진", ?1), 0) < ?6`).bind(p, f.id, f.folder, now(), id, K[1]).run();
    if (!r.meta.changes) { await later(db, 'trash', { id: f.id }); return full; }
    await queue(db, f, put, 'ups', id);
    return { ok: true, id: f.id };
  }
  if (d.action === 'upDrop') {
    const kind = Object.hasOwn(UP_KINDS, d.kind) ? d.kind : '', pid = await resolveId(db, String(d.id));
    const r = kind && await db.prepare(`UPDATE ups SET "사진" = json_set("사진", ?1, json((SELECT json_group_array(value) FROM json_each("사진", ?1) WHERE value <> ?2))), "최근수정" = ?3 WHERE "접수번호" = ?4 AND EXISTS (SELECT 1 FROM json_each("사진", ?1) WHERE value = ?2)`).bind('$.' + kind, pid, now(), id).run();
    if (r && r.meta.changes) await later(db, 'trash', { id: pid });
    return { ok: true };
  }
  if (!d.agree) return err('사진을 써도 되는지 표시해 주세요');
  const f = d.data || {}, o = {};
  for (const k of UP_LIST) o[k] = list(f[k]).slice(0, 10).map(v => s(v, 40));
  for (const k in UP_TEXT) o[k] = s(f[k], UP_TEXT[k]);
  o.refs = list(f.refs).slice(0, 2).map(r => ({ u: s(r && r.u, 300), l: list(r && r.l).slice(0, 8).map(v => s(v, 40)) }));
  await upMake(db, a, now);
  const x = await upOf(db, id), again = !!x['보낸시각'], text = s(d.text, 6000), at = now();
  await db.prepare('UPDATE ups SET "보낸시각" = ?1, "내용" = ?2, "답변" = ?3, "최근수정" = ?1 WHERE "접수번호" = ?4').bind(at, text, JSON.stringify(o), id).run();
  await later(db, 'text', { root: 'HOME', id, store: a['가게이름'], name: '고객 답변.txt', text: at + ' 받음\n\n' + text });
  const mine = () => db.prepare(`SELECT "작업번호","메모" FROM tasks WHERE "접수번호" = ? AND "종류" = '홈페이지 업그레이드' ORDER BY seq DESC LIMIT 1`).bind(id).first();
  let t = await mine();
  if (!t) { await taskAdd(db, { items: [{ 접수번호: id, 가게이름: a['가게이름'], 종류: '홈페이지 업그레이드', 단계: '할 일', 마감일: new Date(Date.now() + (24 + 9) * 36e5).toISOString().slice(0, 10) }] }); t = await mine(); }
  const memo = String(t['메모'] || '').split(' / ').filter(m => m && !m.includes('고객 양식 받음')).concat('고객 양식 받음 ' + at.slice(0, 10) + (d.fee ? ' (요금 안내 확인)' : '') + (text.includes('1월 6개월 무료 이벤트') ? ' · 1월 이벤트 신청(10곳 안인지 확인)' : '')).join(' / ');
  await db.prepare('UPDATE tasks SET "메모" = ?, "최근수정" = ? WHERE "작업번호" = ?').bind(memo, at, t['작업번호']).run();
  await later(db, 'mail', { subject: '홈페이지 신청 ' + (again ? '고침' : '도착') + ': ' + a['가게이름'], body: id + '\n\n' + text + (x['폴더'] ? '\n\n사진 폴더: ' + x['폴더'] : '') });
  return { ok: true, sentAt: at, first: !again, store: id }; // first·store: 알림톡 7번(신청 접수)용
}
