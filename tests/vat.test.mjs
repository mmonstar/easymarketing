// 짧은 주소 시험: /k/·/q/ 는 내 가게로, /c/번호 는 그 가게 카드로. 옛 주소는 계속 열림. 실행: node tests/short-url.test.mjs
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
sql.exec("INSERT INTO meta(k,v) VALUES('live','1')");
// 요금 부가세 포함(대표 2026-12-26): 합계 19,900원 = 공급가 18,091원 + 부가세 1,809원. 실행: node tests/vat.test.mjs
const call = d => api(JSON.stringify({ key: 'admin-test', ...d }), { ...env, ADMIN_KEY: 'admin-test' }, ctx);
let r = await call({ action: 'payAdd', fields: { 접수번호: 'GN-T-1', 가게이름: '시험', 결제예정일: '2027-02-04', 금액: 18091, 부가세: 1809, 합계: 19900 } }); assert.ok(r.ok, JSON.stringify(r));
let p = sql.prepare('SELECT * FROM pays ORDER BY seq DESC LIMIT 1').get();
assert.equal(p['합계'], '19900'); assert.equal(p['금액'], '18091'); assert.equal(p['부가세'], '1809');
// 업그레이드 더하면 68,900원 그대로
r = await call({ action: 'payAdd', fields: { 접수번호: 'GN-T-1', 결제예정일: '2027-03-04', 합계: 68900 } }); p = sql.prepare('SELECT * FROM pays ORDER BY seq DESC LIMIT 1').get();
assert.equal(+p['금액'] + +p['부가세'], 68900); assert.equal(p['합계'], '68900');
// 관리페이지 계산도 같은 식
const h = fs.readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
assert.ok(!/\*\(1\+VAT\)/.test(h), '관리페이지에 부가세를 더하는 계산이 남아 있어요');
for (const f of ['me/index.html', 'check/index.html', 'join/index.html', 'me/map/index.html', 'me/upgrade/index.html', 'admin/index.html']) assert.ok(!/부가세 별도|53,900|42,900|21,890/.test(fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8')), f);
console.log('vat ok');
