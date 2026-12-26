// 맛집 AI노트 글(대표 2026-12-26 18:49). 실행: node tests/posts.test.mjs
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
INSERT INTO apply("접수번호","가게이름","휴대폰","상태","현황키","체험시작일","업종","동네") VALUES('GN-T-1','시험식당','01000000001','체험 중','aaaaaaaaaa11','2027-01-04','식당','운중동');
INSERT INTO tasks("작업번호","접수번호","가게이름","종류","단계","결과물링크") VALUES('T-1','GN-T-1','시험식당','내 가게 카드','넘김 완료','https://gagenawa.co.kr/store/test-food');`);
const at = s => { Date.now = () => Date.parse(s + '+09:00'); };
const own = d => api(JSON.stringify({ k: 'aaaaaaaaaa11', ...d }), env, ctx), admin = d => api(JSON.stringify({ key: 'admin-test', ...d }), env, ctx);
at('2027-01-05T10:00:00');
// 카드: 기본 정보 + 이미 채운 칸
let r = await own({ action: 'cardSave', data: { cat: '식당', items: [{ n: '고기 김치찌개', p: '10000' }], hours: '월~토 11:00~20:00', closed: '일요일 쉼', tel: '031-000-0000', parking: '가게 앞 3대', pride: [{ t: '고기가 많아요', d: '200g' }], guests: ['점심 혼밥', '가족'] } });
assert.ok(r.ok, JSON.stringify(r));
// 관리자만 글을 씀
assert.equal((await own({ action: 'postSave', id: 'GN-T-1', title: 'x', body: 'y' })).ok, false);
assert.match((await admin({ action: 'postSave', id: 'GN-T-1', title: '', body: 'y' })).error, /제목/);
assert.match((await admin({ action: 'postSave', id: 'GN-T-1', title: '빈 글' })).error, /본문/);
assert.equal((await admin({ action: 'postSave', id: 'GN-NONE', title: 'a', body: 'b' })).ok, false);
at('2027-01-12T10:00:00');
r = await admin({ action: 'postSave', id: 'GN-T-1', date: '2027-01-12', title: '혼자 점심 먹기에 어떤가요?', body: '1인분도 주문할 수 있어요.', facts: '1인분: 주문 가능\n혼자 앉는 자리: 4개\n이상한 줄', photo: 'https://evil.example/x.jpg' });
assert.ok(r.ok); assert.equal(r.no, 'NP-0001');
let row = sql.prepare('SELECT * FROM posts WHERE "번호" = ?').get('NP-0001');
assert.equal(row['상태'], '초안'); assert.deepEqual(JSON.parse(row['사실']), [['1인분', '주문 가능'], ['혼자 앉는 자리', '4개']]); assert.equal(row['사진'], ''); // 아무 주소 사진은 안 받음
// 초안은 공개 노트에 안 보임
let pg = await page(DB, { slug: 'test-food' }); assert.equal(pg.posts.length, 0);
const html = async () => (await storePage(Object.assign(fromApply(pg.page, pg.map, pg.info, pg.card, pg.found), { posts: pg.posts }), 'card', true, 'https://gagenawa.co.kr/store/test-food')).text();
let h = await html(); assert.doesNotMatch(h, /혼자 점심/); assert.match(h, /이 가게의 특징/); assert.match(h, /손님 후기가 아니에요/);
assert.match(h, /data-ev="store_call"/); assert.match(h, /data-ev="store_map"/);
// 올리면 보임(최근 것 먼저), 사실 표도
assert.ok((await admin({ action: 'postSet', no: 'NP-0001', op: 'pub' })).ok);
pg = await page(DB, { slug: 'test-food' }); assert.equal(pg.posts.length, 1); h = await html();
assert.match(h, /혼자 점심 먹기에 어떤가요\?/); assert.match(h, /혼자 앉는 자리<\/th><td>4개/); assert.match(h, /지금까지 글 3개/);
assert.ok(h.indexOf('혼자 점심') < h.indexOf('이 가게의 특징')); // 1/12 글이 1/5에 채운 칸보다 위
// 고치면 다시 초안
assert.ok((await admin({ action: 'postSave', id: 'GN-T-1', no: 'NP-0001', date: '2027-01-12', title: '혼자 점심 먹기에 어떤가요?', body: '1인분 주문돼요.', facts: [['1인분', '주문 가능']] })).ok);
assert.equal(sql.prepare('SELECT "상태" s FROM posts WHERE "번호"=?').get('NP-0001').s, '초안');
await admin({ action: 'postSet', no: 'NP-0001', op: 'pub' });
// 다음 주에 적을 것은 하나만
await admin({ action: 'postSave', id: 'GN-T-1', next: 1, title: '아이와 와도 괜찮은가요?', body: '아기 의자' });
await admin({ action: 'postSave', id: 'GN-T-1', next: 1, title: '단체 자리는요?', body: '', ex: ['○○명까지 앉을 수 있어요', '', 7] });
assert.equal(sql.prepare(`SELECT count(*) n FROM posts WHERE "상태"='다음'`).get().n, 1);
pg = await page(DB, { slug: 'test-food' }); assert.equal(pg.posts.length, 1); // '다음'은 공개 안 함
// 내 가게: 주마다 더한 것, 실제로 센 값만. 1주(1/4~)는 기본 정보 5칸 + 자랑 1 + 손님 2, 2주는 글 1편 사실 1줄, 3주는 없음
at('2027-01-19T10:00:00');
let st = await own({ action: 'status' });
assert.equal(st.note.total, 9); assert.equal(st.note.posts, 1); assert.deepEqual(st.note.next, { t: '단체 자리는요?', d: '', ex: ['○○명까지 앉을 수 있어요', '7'] });
assert.deepEqual(st.note.weeks.map(w => [w.w, w.n, w.total]), [[3, 0, 9], [2, 1, 9], [1, 8, 8]]);
assert.equal(st.note.weeks[0].list.length, 0); // 더한 것이 없는 주는 없다고
// 내리기·지우기
assert.ok((await admin({ action: 'postSet', no: 'NP-0001', op: 'off' })).ok);
pg = await page(DB, { slug: 'test-food' }); assert.equal(pg.posts.length, 0);
assert.ok((await admin({ action: 'postSet', no: 'NP-0001', op: 'del' })).ok); assert.equal((await admin({ action: 'postSet', no: 'NP-0001', op: 'pub' })).ok, false);
r = await admin({ action: 'list' }); assert.ok(Array.isArray(r.posts));
console.log('posts ok');
