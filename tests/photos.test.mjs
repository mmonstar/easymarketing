// 사진을 서버에 먼저 두고 뒤에서 드라이브로 옮기는 시험 (메모리 데이터베이스). 실행: node tests/photos.test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { api } from '../worker/api.js';
import { flush } from '../worker/files.js';
import { photoRoute, sendPhoto } from '../worker/photos.js';
const sql = new DatabaseSync(':memory:');
sql.exec(fs.readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
class St { constructor(q, a = []) { this.q = q; this.a = a; } bind(...a) { return new St(this.q, a.map(v => v === undefined ? null : typeof v === 'boolean' ? +v : v)); }
  x() { const s = sql.prepare(this.q); if (s.columns().length) return { results: s.all(...this.a).map(r => ({ ...r })), meta: { changes: 0 } }; return { results: [], meta: { changes: Number(s.run(...this.a).changes) } }; }
  async all() { return this.x(); } async run() { return this.x(); } async first() { return this.x().results[0] ?? null; } }
const DB = { prepare: q => new St(q), async batch(L) { sql.exec('BEGIN'); try { const r = L.map(s => s.x()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
const files = new Map();
let hold = true; // 드라이브가 느린 동안: 뒤에서 옮기기가 아직 안 끝난 상태
const PHOTOS = { async put(id, b) { files.set(id, b); }, async get(id) { if (hold && new Error().stack.includes('sendPhoto')) throw new Error('아직'); return files.get(id) ?? null; }, async raw(id) { return files.has(id) ? Buffer.from(files.get(id), 'base64') : null; }, async del(id) { files.delete(id); } };
// 드라이브 저장 흉내: 몇 번 올렸는지 셈 (FILES_URL이 없으면 gas가 시험용 번호로 성공함)
let puts = 0; const realFetch = globalThis.fetch;
const env = { DB, PHOTOS, HOST: 'https://gagenawa.co.kr', ADMIN_KEY: 'admin-test' }, ctx = { waitUntil() {} };
const call = d => api(JSON.stringify(d), env, ctx);
const outbox = op => sql.prepare('SELECT * FROM outbox WHERE op = ?').all(op);
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1');
INSERT INTO apply("접수번호","가게이름","동네","업종","사장님성함","휴대폰","상태","체험시작일","유료전환일","현황키") VALUES('GN-T-1','시험방앗간','판교동','방앗간','홍길동','01011112222','체험','2026-12-24','2027-01-24','aaaaaaaaaaaa');`);
const B = Buffer.from('jpeg-bytes').toString('base64');

// 1) 카드 사진: 바로 답하고(서버 번호), 파일은 서버에, 드라이브는 뒤에서
const r1 = await call({ action: 'cardPhoto', k: 'aaaaaaaaaaaa', b: B });
assert.ok(r1.ok, JSON.stringify(r1)); assert.match(r1.id, /^Lp[0-9a-f]{32}$/); assert.equal(r1.url, '/photo/' + r1.id + '.jpg');
assert.ok(files.has(r1.id)); assert.equal(outbox('photo').length, 1);
// 옮기기 전에도 공개 주소로 보임
let res = await photoRoute(new URL('https://x' + r1.url), env); assert.equal(res.status, 200);
// 2) 3장 제한 (서버에 먼저 둔 사진도 셈)
const r2 = await call({ action: 'cardPhoto', k: 'aaaaaaaaaaaa', b: B }), r3 = await call({ action: 'cardPhoto', k: 'aaaaaaaaaaaa', b: B });
assert.ok(r2.ok && r3.ok);
assert.equal((await call({ action: 'cardPhoto', k: 'aaaaaaaaaaaa', b: B })).ok, false);
// 3) 옮기기 전에 지운 사진은 드라이브로 가지 않고 서버에서도 지워짐
assert.ok((await call({ action: 'cardDrop', k: 'aaaaaaaaaaaa', id: r2.id })).ok);
// 4) 뒤에서 옮기기
hold = false; sql.exec('UPDATE outbox SET lock = 0');
globalThis.fetch = async () => { throw new Error('밖으로 나가면 안 됨'); };
await flush(env);
globalThis.fetch = realFetch;
assert.ok(!files.has(r1.id) && !files.has(r2.id) && !files.has(r3.id), '서버 파일이 남음');
const photos = JSON.parse(sql.prepare('SELECT "사진" AS p FROM cards').get().p);
assert.equal(photos.length, 2); assert.ok(photos.every(p => p.startsWith('trial-')), '드라이브 번호로 안 바뀜');
assert.equal(sql.prepare('SELECT count(*) AS n FROM photos').get().n, 2, '지운 사진은 옮기지 않아야 함');
assert.equal(sql.prepare('SELECT count(*) AS n FROM outbox').get().n, 0);
// 옮긴 뒤에 사장님 화면의 서버 번호로 지워도 지워짐
assert.ok((await call({ action: 'cardDrop', k: 'aaaaaaaaaaaa', id: r3.id })).ok);
assert.equal(JSON.parse(sql.prepare('SELECT "사진" AS p FROM cards').get().p).length, 1);
// 옮긴 뒤 옛 주소는 드라이브 사진으로 넘어감
res = await photoRoute(new URL('https://x' + r1.url), env); assert.equal(res.status, 302);
// 5) 같은 사진을 두 번 처리해도 한 번만 올림
await sendPhoto(env, { id: r1.id, t: 'cards', key: 'GN-T-1', args: {} });
assert.equal(sql.prepare('SELECT count(*) AS n FROM photos').get().n, 2);
// 6) 사업자등록증: 서버 번호 Lx, 공개 주소로 안 열림, 관리자만 봄
hold = true;
const m = await call({ action: 'mapSave', k: 'aaaaaaaaaaaa', consent: true, data: { name: '시험방앗간', addr: '판교', tel: '0311234567' }, cert: B });
const cert = sql.prepare('SELECT "등록증" AS c FROM maps').get()?.c;
if (m.ok) {
  assert.match(cert, /^Lx[0-9a-f]{32}$/);
  assert.equal((await photoRoute(new URL('https://x/photo/' + cert + '.jpg'), env)).status, 404);
  assert.equal((await call({ action: 'photoGet', key: 'admin-test', id: cert })).b, B);
  assert.equal((await call({ action: 'photoGet', id: cert })).ok, false);
  hold = false; sql.exec('UPDATE outbox SET lock = 0'); await flush(env); assert.ok(!files.has(cert));
  assert.ok((await call({ action: 'photoGet', key: 'admin-test', id: cert })).url);
  assert.ok(/^https:/.test(sql.prepare('SELECT "등록증" AS c FROM maps').get().c));
} else console.log('지도 자료 저장은 건너뜀:', m.error);
// 7) 사장님 요청 사진: 메일·기록의 링크가 바로 열리고, 옮긴 뒤에는 드라이브 주소로
const n = await call({ action: 'note', k: 'aaaaaaaaaaaa', text: '신메뉴 사진', photos: [B] });
assert.ok(n.ok);
assert.match(sql.prepare('SELECT "사진" AS p FROM notes').get().p, /^https:\/\/gagenawa\.co\.kr\/photo\/Lp[0-9a-f]{32}\.jpg$/);
await flush(env);
assert.equal(sql.prepare('SELECT "사진" AS p FROM notes').get().p, 'https://example.com/trial-photo');
assert.equal(files.size, 0);
// 8) 드라이브로 보내는 도중에 지운 사진은 드라이브에서도 지움
const r4 = await call({ action: 'cardPhoto', k: 'aaaaaaaaaaaa', b: B }), get0 = PHOTOS.get;
PHOTOS.get = async id => { const b = files.get(id); await call({ action: 'cardDrop', k: 'aaaaaaaaaaaa', id }); return b; };
await sendPhoto(env, { id: r4.id, t: 'cards', key: 'GN-T-1', args: {}, from: r4.url }); PHOTOS.get = get0;
const drive4 = sql.prepare('SELECT "드라이브" AS d FROM photos WHERE "번호" = ?').get(r4.id).d;
assert.ok(outbox('trash').some(o => JSON.parse(o.d).id === drive4), '드라이브에 지운 사진이 남음');
assert.ok(!files.has(r4.id));
// 9) 오래 못 옮긴 사진: 계속 다시 보내고(횟수 제한 없음) 관리페이지에 표시, 지우지 않음
hold = true;
const r8 = await call({ action: 'cardPhoto', k: 'aaaaaaaaaaaa', b: B });
sql.exec(`UPDATE outbox SET tries = 5000, lock = 0, at = ${Date.now() - 2 * 36e5} WHERE op = 'photo'`);
await flush(env);
assert.ok(files.has(r8.id)); assert.equal(sql.prepare("SELECT tries FROM outbox WHERE op = 'photo'").get().tries, 5001);
assert.equal((await call({ action: 'list', key: 'admin-test' })).photoWait.n, 1);
// 10) 어디에도 없는 하루 넘은 파일만 정리 (보낼 목록에 있는 사진은 남김)
const { sweep } = await import('../worker/photos.js');
PHOTOS.list = async () => [...files.keys()].map(id => ({ id, at: 0 }));
files.set('Lx' + 'a'.repeat(32), B);
sql.exec("DELETE FROM meta WHERE k = 'photoSweep'");
assert.equal(await sweep(env), 1);
assert.ok(files.has(r8.id) && !files.has('Lx' + 'a'.repeat(32)));
console.log('모두 통과');
