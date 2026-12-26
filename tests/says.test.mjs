// 손님 한마디(대표 2026-12-26 19:10). 실행: node tests/says.test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { api, scheduled } from '../worker/api.js';
const sql = new DatabaseSync(':memory:');
sql.exec(fs.readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
class St { constructor(q, a = []) { this.q = q; this.a = a; } bind(...a) { return new St(this.q, a.map(v => v === undefined ? null : typeof v === 'boolean' ? +v : v)); }
  x() { const s = sql.prepare(this.q); if (s.columns().length) return { results: s.all(...this.a).map(r => ({ ...r })), meta: { changes: 0 } }; const r = s.run(...this.a); return { results: [], meta: { changes: Number(r.changes) } }; }
  async all() { return this.x(); } async run() { return this.x(); } async first() { return this.x().results[0] ?? null; } }
const DB = { prepare: q => new St(q), async batch(L) { sql.exec('BEGIN'); try { const r = L.map(s => s.x()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
const ASSETS = { fetch: async () => new Response(null, { status: 404 }) };
const env = { DB, ASSETS }, ctx = { waitUntil() {} };
env.ADMIN_KEY = 'admin-test';
import { storePage, fromApply } from '../worker/store-page.js';
import { page } from '../worker/pages.js';
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1');
INSERT INTO apply("접수번호","가게이름","휴대폰","상태","현황키","체험시작일","업종","동네") VALUES('GN-1226-013','시험식당','01000000001','체험 중','aaaaaaaaaa11','2027-01-04','식당','운중동');
INSERT INTO tasks("작업번호","접수번호","가게이름","종류","단계","결과물링크") VALUES('T-1','GN-1226-013','시험식당','내 가게 카드','넘김 완료','https://gagenawa.co.kr/store/test-food');`);
import worker from '../worker/index.js';
const at = s => { Date.now = () => Date.parse(s + '+09:00'); };
const pub = d => api(JSON.stringify(d), env, ctx), own = d => pub({ k: 'aaaaaaaaaa11', ...d }), admin = d => pub({ key: 'admin-test', ...d });
const all = () => sql.prepare('SELECT * FROM says ORDER BY seq').all();
at('2026-12-28T10:00:00');
assert.ok((await own({ action: 'cardSave', data: { cat: '식당', items: [{ n: '고기 김치찌개', p: '10000' }], hours: '월~토 11:00~20:00', tel: '031-000-0000' } })).ok);
// 큐알 주소 → 남기는 화면
let r = await worker.fetch(new Request('https://gagenawa.co.kr/h/13'), env, ctx); assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), '/say/?n=13');
// 가게 정보: 이름·메뉴·고를 말만. 아쉬운 말도 있음
r = await pub({ action: 'sayInfo', n: '13' }); assert.equal(r.name, '시험식당'); assert.deepEqual(r.menu, ['고기 김치찌개']); assert.ok(r.tags.includes('오래 기다렸어요')); assert.equal(r.text, false);
assert.deepEqual(Object.keys(r).sort(), ['ex', 'menu', 'name', 'ok', 'q', 'tags', 'text']);
for (const n of ['99', '0', '', '%', "1' OR 1"]) assert.equal((await pub({ action: 'sayInfo', n })).ok, false);
// 처리방침 안내 7일 전: 직접 쓴 글은 저장하지 않음, 고른 말은 바로 셈
r = await pub({ action: 'sayPost', n: 13, menu: '없는 메뉴', tags: ['양이 많아요', '지어낸 말'], text: '몰래 쓴 글' }); assert.deepEqual(r, { ok: true, wait: false });
let L = all(); assert.equal(L[0]['글'], ''); assert.equal(L[0]['메뉴'], ''); assert.equal(L[0]['고른말'], '["양이 많아요"]'); assert.equal(L[0]['상태'], '공개'); assert.equal(L[0]['번호'], 'SY-0001');
assert.match((await pub({ action: 'sayPost', n: 13, tags: [], text: '글만' })).error, /골라/);
at('2027-01-03T00:09:00'); assert.equal((await pub({ action: 'sayInfo', n: 13 })).text, false);
at('2027-01-03T00:10:00'); assert.equal((await pub({ action: 'sayInfo', n: 13 })).text, true);
// 직접 쓴 글은 확인 전에는 노트에 안 보임
at('2027-01-05T13:00:00');
assert.equal((await pub({ action: 'sayPost', n: 13, menu: '고기 김치찌개', tags: ['오래 기다렸어요'], text: '20분 기다렸어요 <b>x</b>' })).wait, true);
assert.ok((await pub({ action: 'sayPost', n: 13, tags: ['양이 많아요'], text: '고기가 많아요', perk: true })).ok);
assert.ok((await pub({ action: 'sayPost', n: 13, tags: ['양이 많아요'], text: '봇', hp: 'x' })).ok); assert.equal(all().length, 3); // 봇 칸
const html = async () => { const p = await page(DB, { slug: 'test-food' }); return (await storePage(Object.assign(fromApply(p.page, p.map, p.info, p.card, p.found), { posts: p.posts, says: p.says, no: p.no }), 'card', true, 'https://gagenawa.co.kr/store/test-food')).text(); };
let h = await html(); assert.match(h, /손님 한마디/); assert.doesNotMatch(h, /20분 기다렸어요/); assert.doesNotMatch(h, /손님 후기가 아니에요/);
// 관리자만 공개. 내릴 때는 까닭 네 가지만(나쁜 평이라고 내릴 수 없음)
assert.equal((await own({ action: 'saySet', no: 'SY-0002', op: 'pub' })).ok, false);
assert.match((await admin({ action: 'saySet', no: 'SY-0002', op: 'hide', why: '나쁜 평' })).error, /까닭/);
assert.ok((await admin({ action: 'saySet', no: 'SY-0002', op: 'pub' })).ok); assert.ok((await admin({ action: 'saySet', no: 'SY-0003', op: 'pub' })).ok);
h = await html(); assert.match(h, /20분 기다렸어요 &lt;b&gt;x/); assert.match(h, /<li><b class="pk">혜택을 받고 남긴 글<\/b>/); assert.match(h, /남긴 것 3개예요/); assert.match(h, /양이 많아요<\/dt><dd>2번/);
assert.doesNotMatch(h, /aggregateRating|"Review"/); // 자기 후기 별점 표시는 넣지 않음
// 사장님 답: 확인 전에는 안 보임, 올리면 보임. 다른 가게 글에는 못 달음
r = await own({ action: 'status' }); assert.equal(r.says.n, 3); assert.equal(r.says.wait, 0); assert.equal(r.says.list.length, 2);
r = await own({ action: 'sayReply', no: 'SY-0002', text: '1시 이후가 덜 붐벼요.' }); assert.ok(r.ok); assert.equal(r.says.list.find(x => x.no === 'SY-0002').rs, '확인 전');
assert.doesNotMatch(await html(), /덜 붐벼요/); assert.ok((await admin({ action: 'saySet', no: 'SY-0002', op: 'reply' })).ok); assert.match(await html(), /사장님 답<\/b> 1시 이후가 덜 붐벼요/);
assert.equal((await own({ action: 'sayReply', no: 'SY-0099', text: '답이에요' })).ok, false);
// 내린 글은 수에서도 빠짐
assert.ok((await admin({ action: 'saySet', no: 'SY-0003', op: 'hide', why: '개인정보' })).ok); assert.match(await html(), /남긴 것 2개예요/);
// 저장하는 칸에 사람을 가려낼 값이 없음
assert.deepEqual(Object.keys(all()[0]), ['seq', '번호', '접수번호', '날짜', '메뉴', '고른말', '글', '혜택', '상태', '까닭', '답', '답상태', '받은시각', '공개시각']);
// 도배: 10분에 30번 넘으면 막음
for (let i = 0; i < 40; i++) r = await pub({ action: 'sayPost', n: 13, tags: ['양이 많아요'] }); assert.match(r.error, /10분 뒤/);
// 관리 목록에 있고, 해지하면 지워짐
assert.ok(Array.isArray((await admin({ action: 'list' })).says));
assert.ok((await admin({ action: 'update', id: 'GN-1226-013', fields: { 상태: '해지' } })).ok); assert.equal(all().length, 0); assert.equal((await pub({ action: 'sayInfo', n: 13 })).ok, false);
console.log('says ok');
