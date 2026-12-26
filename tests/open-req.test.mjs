// 우리 업종 오픈 요청(대표 2026-12-26). 실행: node tests/open-req.test.mjs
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
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1');`);
const sent = []; env.FILES_URL = 'https://files.test/'; globalThis.fetch = async (u, o) => { const b = JSON.parse(o.body); if (b.op === 'mail' || b.subject) sent.push(b); return new Response(JSON.stringify({ ok: true })); };
const mails = () => sent.map(b => ({ data: JSON.stringify(b) }));
const at = t => { Date.now = () => Date.parse(t + '+09:00'); };
const pub = d => api(JSON.stringify(d), env, ctx), admin = d => api(JSON.stringify({ key: 'admin-test', ...d }), env, ctx);
const ok = { action: 'openReq', store: '나와꽃집', cat: '꽃·식물', dong: '운중동', phone: '010-0000-0003', wish: '예약이 늘었으면', consent: true };
// 번호 받기 전(처리방침 안내 7일): 업종만 세고 번호·이름은 버림, 메일 없음
at('2026-12-28T10:00:00');
let r0 = await pub(ok); assert.deepEqual(r0, { ok: true, phone: false });
let r1 = sql.prepare('SELECT * FROM opens').get(); assert.equal(r1['업종'], '꽃·식물'); assert.equal(r1['휴대폰'], ''); assert.equal(r1['가게이름'], '');
assert.equal((await pub({ action: 'openReq', cat: '' })).ok, false);
// 1년 지난 요청은 저절로 지움
at('2027-12-28T10:01:00'); await scheduled(env); assert.equal(sql.prepare('SELECT count(*) n FROM opens').get().n, 0);
assert.match(sql.prepare("SELECT v FROM meta WHERE k='dirty'").get().v, /-drop$/); // 시트 백업도 다시
at('2027-01-03T10:00:00'); sql.exec("INSERT INTO meta(k,v) VALUES('open_phone_from','2027-01-03 00:10')");
// 빈칸·동의 없음은 받지 않음
assert.equal((await pub({ ...ok, store: '' })).ok, false);
assert.equal((await pub({ ...ok, cat: '' })).ok, false);
assert.equal((await pub({ ...ok, phone: '0311234567' })).ok, false);
assert.match((await pub({ ...ok, consent: false })).error, /동의/);
assert.equal(sql.prepare('SELECT count(*) n FROM opens').get().n, 0);
// 받으면 한 줄, 메일 한 통(업종 몇 번째인지)
let r = await pub(ok); assert.equal(r.phone, true); assert.ok(r.ok, JSON.stringify(r));
let row = sql.prepare('SELECT * FROM opens').get();
assert.equal(row['휴대폰'], '01000000003'); assert.equal(row['업종'], '꽃·식물'); assert.equal(row['상태'], '기다림'); assert.match(row['동의'], /^동의 /);

assert.equal(mails().length, 1); assert.match(mails()[0].data, /꽃·식물 \(1번째\)/);
// 같은 번호·같은 업종은 한 번만
r = await pub(ok); assert.ok(r.ok);
assert.equal(sql.prepare('SELECT count(*) n FROM opens').get().n, 1); assert.equal(mails().length, 1);
// 다른 사람이 같은 업종 → 2번째
await pub({ ...ok, store: '두번째꽃집', phone: '01000000004' });
assert.match(mails()[1].data, /2번째/);
// 봇 칸이 차 있으면 조용히 버림
r = await pub({ ...ok, phone: '01000000005', hp: 'x' }); assert.ok(r.ok);
assert.equal(sql.prepare('SELECT count(*) n FROM opens').get().n, 2);
// 관리페이지 목록에 opens
r = await admin({ action: 'list' }); assert.equal(r.opens.length, 2);
// 안내 마침 · 지우기: 그 업종만 지움
await pub({ ...ok, cat: '미용실', phone: '01000000006' });
r = await admin({ action: 'opensClear', cat: '꽃·식물' }); assert.equal(r.n, 2);
assert.deepEqual(sql.prepare('SELECT "업종" FROM opens').all().map(x => x['업종']), ['미용실']);
console.log('open-req ok');
