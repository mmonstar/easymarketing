// 오늘의 한 줄·카드 누름·장사 달력 (대표 2026-12-26 차별화 전략). 실행: node tests/today.test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { api } from '../worker/api.js';
const sql = new DatabaseSync(':memory:');
sql.exec(fs.readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
class St { constructor(q, a = []) { this.q = q; this.a = a; } bind(...a) { return new St(this.q, a.map(v => v === undefined ? null : typeof v === 'boolean' ? +v : v)); }
  x() { const s = sql.prepare(this.q); if (s.columns().length) return { results: s.all(...this.a).map(r => ({ ...r })), meta: { changes: 0 } }; const r = s.run(...this.a); return { results: [], meta: { changes: Number(r.changes) } }; }
  async all() { return this.x(); } async run() { return this.x(); } async first() { return this.x().results[0] ?? null; } }
const DB = { prepare: q => new St(q), async batch(L) { sql.exec('BEGIN'); try { const r = L.map(s => s.x()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
const ASSETS = { fetch: async () => new Response(null, { status: 404 }) };
const env = { DB, ASSETS }, ctx = { waitUntil() {} };
import { draft } from '../worker/plan.js';
import { storePage } from '../worker/store-page.js';
import { page } from '../worker/pages.js';
env.ADMIN_KEY = 'admin-test';
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1');
INSERT INTO apply("접수번호","가게이름","휴대폰","상태","현황키","체험시작일","업종") VALUES('GN-T-1','시험떡집','01012345678','체험 중','aaaaaaaaaa11','2027-01-04','방앗간');
INSERT INTO tasks("작업번호","접수번호","가게이름","종류","단계","결과물링크") VALUES('T-0001','GN-T-1','시험떡집','내 가게 카드','넘김 완료','https://gagenawa.co.kr/store/test-mill');`);
const real = Date.now, at = s => { Date.now = () => Date.parse(s + '+09:00'); };
const own = d => api(JSON.stringify({ k: 'aaaaaaaaaa11', ...d }), env, ctx), admin = d => api(JSON.stringify({ key: 'admin-test', ...d }), env, ctx);
at('2027-01-20T10:00:00');
// 1 오늘의 한 줄: 적으면 '확인 전', 손님 카드에는 안 보임 → 관리페이지에서 올리면 보임 → 끝날 지나면 안 보임
let r = await own({ action: 'todaySet', kind: '쉬어요', text: '내일은 쉬어요', until: '2027-01-21' }); assert.ok(r.ok, JSON.stringify(r)); assert.equal(r.line.state, '확인 전');
assert.ok(!(await own({ action: 'todaySet', kind: '쉬어요', text: '아', until: '2027-01-21' })).ok); // 너무 짧음
assert.ok(!(await own({ action: 'todaySet', kind: '쉬어요', text: '내일은 쉬어요', until: '2027-02-20' })).ok); // 2주 넘음
assert.ok(!(await api(JSON.stringify({ action: 'todaySet', k: 'bbbbbbbbbb22', text: '내일은 쉬어요', until: '2027-01-21' }), env, ctx)).ok); // 남의 키
assert.equal((await page(DB, { slug: 'test-mill' })).today, null);
const seq = sql.prepare("SELECT seq FROM todays WHERE \"상태\" = '확인 전'").get().seq;
assert.ok(!(await api(JSON.stringify({ action: 'todayPost', seq, on: true }), env, ctx)).ok); // 관리자만
r = await admin({ action: 'list' }); assert.equal(r.todays.length, 1);
assert.ok((await admin({ action: 'todayPost', seq, on: true })).ok);
let pg = await page(DB, { slug: 'test-mill' }); assert.deepEqual(pg.today, { kind: '쉬어요', text: '내일은 쉬어요', until: '2027-01-21' });
const html = await storePage({ n: '시험떡집', today: pg.today }, 'card', false, 'x').text(); assert.match(html, /🚪 내일은 쉬어요/); assert.match(html, /1\/21까지 알림/);
r = await own({ action: 'status' }); assert.equal(r.line.state, '올림');
at('2027-01-22T09:00:00'); assert.equal((await page(DB, { slug: 'test-mill' })).today, null); // 끝날 지나면 저절로
at('2027-01-20T10:00:00');
assert.ok((await own({ action: 'todaySet', off: 1 })).ok); assert.equal((await page(DB, { slug: 'test-mill' })).today, null); // 사장님이 내림
// 2 카드 누름: 측정 시작 전, 스위치(evcount) 꺼짐에는 세지 않고, 뒤에는 가게·날짜·종류별 숫자만
at('2027-01-05T10:00:00'); await api(JSON.stringify({ action: 'ev', e: 'store_call', p: '/store/test-mill' }), env, ctx); assert.equal(sql.prepare('SELECT count(*) AS n FROM evs').get().n, 0);
sql.exec("INSERT INTO meta(k,v) VALUES('evcount','1')");
at('2027-01-01T10:00:00'); await api(JSON.stringify({ action: 'ev', e: 'store_call', p: '/store/test-mill' }), env, ctx);
assert.equal(sql.prepare('SELECT count(*) AS n FROM evs').get().n, 0);
at('2027-01-02T12:00:00'); await api(JSON.stringify({ action: 'ev', e: 'store_call', p: '/store/test-mill' }), env, ctx); assert.equal(sql.prepare('SELECT count(*) AS n FROM evs').get().n, 0); // 서버 세기는 1/3 0시 10분부터
for (const [d, e, n] of [['2027-01-07', 'store_call', 3], ['2027-01-08', 'store_map', 2], ['2027-01-12', 'store_call', 1]]) { at(d + 'T12:00:00'); for (let i = 0; i < n; i++) assert.ok((await api(JSON.stringify({ action: 'ev', e, p: '/store/test-mill' }), env, ctx)).ok); }
assert.ok(!(await api(JSON.stringify({ action: 'ev', e: 'hack', p: '/store/test-mill' }), env, ctx)).ok);
assert.ok(!(await api(JSON.stringify({ action: 'ev', e: 'view', p: '/store/test-mill' }), env, ctx)).ok); // 연 횟수는 처리방침 안내에 없어 안 셈
assert.ok(!(await api(JSON.stringify({ action: 'ev', e: 'store_call', p: '/store/none' }), env, ctx)).ok);
assert.deepEqual(Object.keys(sql.prepare('SELECT * FROM evs LIMIT 1').get()).sort(), ['n', '날', '접수번호', '종류'].sort()); // 사람 정보 칸 없음
// 3 리포트: 1/11 리포트(1/2~1/8)는 서버 세기 시작(1/3) 전이 섞여 자동으로 안 채움 → 사람이 GA 값을 넣으면 그 숫자로 첫 줄
at('2027-01-11T08:00:00');
const a = sql.prepare("SELECT * FROM apply WHERE \"접수번호\" = 'GN-T-1'").get();
const d = await draft(DB, { ...a }, '2027-01-11', '2027-01-11'); assert.ok(d.ok, JSON.stringify(d));
assert.equal(d.body.visits.call, null); assert.ok(!d.body.visits.auto); assert.ok(!/카드에서/.test(d.body.headline));
sql.exec("INSERT INTO exposes(\"접수번호\",\"확인일\",\"질문\") VALUES('GN-T-1','2027-01-06','[]')");
let mk = await admin({ action: 'reportMake', id: 'GN-T-1', monday: '2027-01-11' }); assert.ok(mk.ok, JSON.stringify(mk));
let sv = await admin({ action: 'reportSave', id: mk.id, fields: { visits: { view: 12, call: 4, way: 1, order: 0 } } }); assert.ok(sv.ok, JSON.stringify(sv));
assert.match(sv.body.headline, /^손님이 카드에서 전화 4번, 길찾기 1번 눌렀어요\./);
// 1/18 리포트(1/9~1/15)부터 서버 숫자로 자동 채움 (1/12 전화 1번)
const d1 = await draft(DB, { ...a }, '2027-01-18', '2027-01-18');
assert.equal(d1.body.visits.call, 1); assert.equal(d1.body.visits.way, 0); assert.equal(d1.body.visits.view, null); assert.equal(d1.body.visits.auto, 1); // 본 사람 수는 GA로만
assert.match(d1.body.headline, /^손님이 카드에서 전화 1번 눌렀어요\./); assert.ok(!/길찾기|주문|홈페이지|늘었|줄었/.test(d1.body.headline)); // 0인 것은 빼고, 비교하는 말 없음
// 모두 0이면 첫 줄 없음, 숫자 칸에는 0
sql.exec("INSERT INTO evs VALUES('GN-T-1','2027-02-02','열어 봄',4)"); const d0 = await draft(DB, { ...a }, '2027-02-08', '2027-02-08'); assert.equal(d0.body.visits.call, 0); assert.ok(!/카드에서/.test(d0.body.headline));
// 숫자가 하나도 없는 주는 빈 칸 그대로(0명으로 적지 않음)
const d2 = await draft(DB, { ...a }, '2027-01-25', '2027-01-25'); assert.equal(d2.body.visits.view, null); assert.ok(!/카드에서/.test(d2.body.headline));
Date.now = real;
// 4 장사 달력: 업종별로 3주 전부터, 지난 날은 안 보임
const S = {}; new Function('window', fs.readFileSync(new URL('../assets/season.js', import.meta.url), 'utf8'))(S); const G = S.GN_SEASON;
assert.equal(G.next('mill', '2027-01-16'), null); assert.equal(G.next('mill', '2027-01-17').id, 'seol'); assert.equal(G.next('mill', '2027-01-17').left, 21);
assert.equal(G.next('law', '2027-01-20').t, '설 연휴 영업 안내'); // 맞는 업종이 없으면 공통
assert.equal(G.next('law', '2027-02-08'), null); assert.equal(G.next('flower', '2027-02-08').id, 'grad');
const all = JSON.stringify(G.L); assert.ok(!/매출이 오|꼭 나와|보장|챗GPT/.test(all), '약속하는 말 금지');
const cats = new Set(); fs.readFileSync(new URL('../assets/cat-kit.js', import.meta.url), 'utf8').replace(/id: '([a-z]+)'/g, (m, x) => cats.add(x));
for (const e of G.L) for (const k of Object.keys(e.g)) assert.ok(k === 'all' || cats.has(k), '없는 업종 ' + k);
console.log('today ok');
// 5 노트 수정 주 1번에 셈(대표 12-26 18:55 '노트만 주 1번으로'): 노트에 올린 것만, 월~일(한국)
{ Date.now = () => Date.parse('2027-01-20T10:00:00+09:00'); const st = await api(JSON.stringify({ action: 'status', k: 'aaaaaaaaaa11' }), env, ctx); assert.equal(st.lineUsed, 1); Date.now = real; }
// 해가 바뀌는 주(12/28 월 ~ 1/3 일)도 한 주. 다음 월요일에는 0번
{ const n0 = sql.prepare('SELECT count(*) n FROM todays').get().n;
  sql.exec(`INSERT INTO todays ("접수번호","올린시각","상태") SELECT "접수번호", '2026-12-28 09:00', '올림' FROM todays LIMIT 1`);
  const st = async t => { Date.now = () => Date.parse(t + '+09:00'); const r = await api(JSON.stringify({ action: 'status', k: 'aaaaaaaaaa11' }), env, ctx); Date.now = real; return r.lineUsed; };
  assert.equal(await st('2026-12-27T23:59:00'), 0); assert.equal(await st('2027-01-03T23:00:00'), 1); assert.equal(await st('2027-01-04T00:05:00'), 0);
  assert.ok(sql.prepare('SELECT count(*) n FROM todays').get().n > n0); }
import { weekOf } from '../worker/api.js';
assert.deepEqual(weekOf('2027-01-01'), ['2026-12-28', '2027-01-03']); assert.deepEqual(weekOf('2027-01-04'), ['2027-01-04', '2027-01-10']); assert.deepEqual(weekOf('2027-01-10'), ['2027-01-04', '2027-01-10']);
console.log('lineUsed ok');
