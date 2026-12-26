// 짧은 주소 시험: /k/·/q/ 는 내 가게로, /c/번호 는 그 가게 카드로. 옛 주소는 계속 열림. 실행: node tests/short-url.test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import worker from '../worker/index.js';
import { api } from '../worker/api.js';
const sql = new DatabaseSync(':memory:');
sql.exec(fs.readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
class St { constructor(q, a = []) { this.q = q; this.a = a; } bind(...a) { return new St(this.q, a.map(v => v === undefined ? null : typeof v === 'boolean' ? +v : v)); }
  x() { const s = sql.prepare(this.q); if (s.columns().length) return { results: s.all(...this.a).map(r => ({ ...r })), meta: { changes: 0 } }; const r = s.run(...this.a); return { results: [], meta: { changes: Number(r.changes) } }; }
  async all() { return this.x(); } async run() { return this.x(); } async first() { return this.x().results[0] ?? null; } }
const DB = { prepare: q => new St(q), async batch(L) { sql.exec('BEGIN'); try { const r = L.map(s => s.x()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
const ASSETS = { fetch: async () => new Response(null, { status: 404 }) };
const env = { DB, ASSETS }, ctx = { waitUntil() {} };
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1');
INSERT INTO apply("접수번호","가게이름","휴대폰","상태","현황키") VALUES('GN-1224-011','두번째방앗간','01011112222','체험 중','aaaaaaaaaa11'),('GN-1225-012','해지한집','01033334444','해지','cccccccccc33');
INSERT INTO tasks("작업번호","접수번호","가게이름","종류","단계","결과물링크") VALUES('T-0001','GN-1224-011','두번째방앗간','기본 홈페이지','사장님 확인','https://gagenawa.oposs.workers.dev/store/%EB%91%90%EB%B2%88%EC%A7%B8%EB%B0%A9%EC%95%97%EA%B0%84'),
 ('T-0002','GN-1225-012','해지한집','내 가게 카드','사장님 확인','https://gagenawa.co.kr/store/%ED%95%B4%EC%A7%80');`);
const go = async (p, m = 'GET') => worker.fetch(new Request('https://gagenawa.co.kr' + p, { method: m }), env, ctx);
let r = await go('/k/aaaaaaaaaa11'); assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), '/me/?k=aaaaaaaaaa11');
r = await go('/q/aaaaaaaaaa11'); assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), '/me/?k=aaaaaaaaaa11#check');
r = await go('/k/aaaaaaaaaa1'); assert.notEqual(r.status, 302); // 12자리가 아니면 보내지 않음
r = await go('/k/AAAAAAAAAA11'); assert.notEqual(r.status, 302);
r = await go('/c/11'); assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), '/store/%EB%91%90%EB%B2%88%EC%A7%B8%EB%B0%A9%EC%95%97%EA%B0%84'); // 옛 주소로 저장돼 있어도 지금 주소 안에서
r = await go('/c/12'); assert.equal(r.status, 404); // 해지
r = await go('/c/99'); assert.equal(r.status, 404);
r = await go('/c/0'); assert.equal(r.status, 404);
r = await go('/c/11', 'POST'); assert.notEqual(r.status, 302);
// 옛 주소의 짧은 주소도 새 주소로
r = await worker.fetch(new Request('https://gagenawa.oposs.workers.dev/k/aaaaaaaaaa11'), env, ctx); assert.equal(r.status, 301); assert.equal(r.headers.get('Location'), 'https://gagenawa.co.kr/k/aaaaaaaaaa11');
// 서버가 따로 있으면 /c/ 는 서버에 물어봄
let asked = ''; const realFetch = globalThis.fetch; globalThis.fetch = async u => { asked = String(u); return new Response(null, { status: 302, headers: { Location: '/store/x' } }); };
r = await worker.fetch(new Request('https://gagenawa.co.kr/c/11'), { ...env, BACKEND: 'https://back.example' }, ctx); assert.equal(asked, 'https://back.example/c/11'); assert.equal(r.headers.get('Location'), '/store/x');
globalThis.fetch = realFetch;
// 사장님 화면의 카드 주소도 옛 주소 대신 지금 주소
const s = await api(JSON.stringify({ action: 'status', k: 'aaaaaaaaaa11' }), env, ctx);
assert.equal(s.homepage, 'https://gagenawa.co.kr/store/%EB%91%90%EB%B2%88%EC%A7%B8%EB%B0%A9%EC%95%97%EA%B0%84');
// 관리페이지 카톡 문구: 카드 /c/번호, 내 가게 /k/키, 옛 workers.dev 없음
const h = fs.readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8'), g = fs.readFileSync(new URL('../assets/gn-api.js', import.meta.url), 'utf8');
assert.match(h, /T\['내 가게 카드 완성'\]=[^\n]*\$\{cardUrl\(a\)\}`/); assert.match(g, /meUrl: k => location\.origin \+ '\/k\/'/);
console.log('short-url ok');
