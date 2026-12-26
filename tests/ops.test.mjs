// 관리페이지 '자동으로 하는 일' 시험: 지금 하기, 자동·수동 바꾸기, 직접 보냄 표시, 서비스팀 전달 기록. 실행: node tests/ops.test.mjs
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
const env = { DB, ADMIN_KEY: 'admin-test' }, bg = [], ctx = { waitUntil(p) { bg.push(p); } };
const settle = async () => { while (bg.length) await bg.shift(); };
const call = d => api(JSON.stringify({ key: 'admin-test', ...d }), env, ctx);
let woke = []; globalThis.fetch = async (u, o) => { woke.push({ u: String(u), b: o && o.body }); return new Response('{}'); };
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1')`);

// 상태 읽기: 열쇠 없으면 AI·알림톡은 대표님이 함
let r = await call({ action: 'list' });
assert.ok(r.ok && r.auto, JSON.stringify(r).slice(0, 300));
assert.equal(r.auto.aiKeys, false); assert.equal(r.auto.alimKeys, false); assert.deepEqual(r.auto.alim, []);
// 관리자 키 없이는 못 함
r = await api(JSON.stringify({ action: 'runNow', job: 'backup' }), env, ctx); assert.ok(!r.ok);
r = await call({ action: 'runNow', job: 'zzz' }); assert.ok(!r.ok);
// 지금 하기 → 기록 남김 (이름·번호 없음)
r = await call({ action: 'runNow', job: 'mail' }); await settle();
assert.ok(r.ok && r.auto, JSON.stringify(r));
let log = sql.prepare('SELECT * FROM opslog').all();
assert.equal(log.length, 1); assert.match(log[0]['일'], /메일/);
// 열쇠 없으면 자동 바꾸기 거절
r = await call({ action: 'autoSet', job: 'alim', on: true }); assert.ok(!r.ok);
// 열쇠가 있으면 알림톡 자동·수동 전환
Object.assign(env, { SOLAPI_KEY: 'k', SOLAPI_SECRET: 's', KAKAO_PFID: 'PF1' });
r = await call({ action: 'autoSet', job: 'alim', on: true }); assert.ok(r.ok && r.auto.alimSwitch, JSON.stringify(r));
r = await call({ action: 'autoSet', job: 'alim', on: false }); assert.ok(r.ok && !r.auto.alimSwitch);
// AI: 수동으로 바꾸면 깨우지 않음
Object.assign(env, { BOT_KEY: 'b', CLAUDE_FIRE_URL: 'https://example.invalid/fire', CLAUDE_FIRE_TOKEN: 't' });
r = await call({ action: 'autoSet', job: 'ai', on: false }); assert.ok(r.ok && r.auto.aiManual, JSON.stringify(r));
assert.equal(sql.prepare("SELECT v FROM meta WHERE k='ai_manual'").get().v, '1');
r = await call({ action: 'autoSet', job: 'ai', on: true }); assert.ok(r.ok && !r.auto.aiManual);
// 못 간 알림톡을 직접 보냈다고 표시 → 두 번 눌러도 한 번만
sql.exec(`INSERT INTO alimtalk("키","접수번호","종류","상태","결과","시각") VALUES('weekly:GN-T-1:RP-1','GN-T-1','weekly','도착 못 함','x','2026-12-25 10:00:00')`);
r = await call({ action: 'opsDone', job: 'alim', id: 'weekly:GN-T-1:RP-1' }); assert.ok(r.ok, JSON.stringify(r));
r = await call({ action: 'opsDone', job: 'alim', id: 'weekly:GN-T-1:RP-1' }); assert.ok(!r.ok || r.already, JSON.stringify(r));
assert.equal(sql.prepare(`SELECT "상태" FROM alimtalk`).get()['상태'], '직접 보냄');
log = sql.prepare('SELECT * FROM opslog ORDER BY seq').all();
assert.equal(log.length, 6, JSON.stringify(log));
assert.ok(log.every(x => !/010|성함|사장님/.test(JSON.stringify(x))));
// 봇은 기록을 읽을 수 있음
{ const real = Date.now; Date.now = () => Date.parse('2027-01-03T00:00:00+09:00'); r = await api(JSON.stringify({ action: 'list', key: 'b', bot: 1 }), env, ctx); Date.now = real; } // 알린 날 뒤에는 모두 보임
assert.ok(r.ok && Array.isArray(r.opslog) && r.opslog.length === 6, JSON.stringify(r).slice(0, 300));
console.log('모두 통과');
