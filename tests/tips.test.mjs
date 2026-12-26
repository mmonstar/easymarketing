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
// TIP 코너(대표 2026-12-26 시안 v2): '했어요' 기록, 원고 지킬 것. 실행: node tests/tips.test.mjs
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1');
INSERT INTO apply("접수번호","가게이름","휴대폰","상태","현황키") VALUES('GN-T-1','시험떡집','01012345678','체험 중','aaaaaaaaaa11');`);
const own = d => api(JSON.stringify({ k: 'aaaaaaaaaa11', ...d }), env, ctx);
let r = await own({ action: 'tipDone', no: 4 }); assert.ok(r.ok, JSON.stringify(r));
r = await own({ action: 'tipDone', no: 4 }); assert.ok(r.ok); // 두 번 눌러도 한 줄
r = await own({ action: 'tipDone', no: 13 }); assert.ok(!r.ok);
r = await api(JSON.stringify({ action: 'tipDone', k: 'bbbbbbbbbb22', no: 1 }), env, ctx); assert.ok(!r.ok);
assert.equal(sql.prepare('SELECT count(*) AS n FROM tips').get().n, 1);
// 원고 지키기
const window = {}; new Function('window', fs.readFileSync(new URL('../assets/tips.js', import.meta.url), 'utf8'))(window);
const T = window.GN_TIPS, all = JSON.stringify(T.L);
assert.equal(T.L.length, 12); assert.deepEqual(T.L.filter(t => t.hold).map(t => t.no), [8, 10]); // 네이버 원문 확인 전
assert.ok(!/챗GPT|한 달에 두 번|한 주에 한 번|드신|맛있게|AI에 꼭|매출이 올라/.test(all), '쓰지 않기로 한 말');
assert.match(T.get(12).help, /3일마다 손님 질문 5개를 AI에 물어보고/); // 대표가 그대로 두기로 함
assert.deepEqual(T.WEEK, { 1: [4, 5], 3: [2] }); // 첫 달 짝(플랜 스레드)
assert.equal(T.word({ id: 'hair' }), '서비스'); assert.equal(T.word({ id: 'mill' }), '상품'); assert.equal(T.word({ id: 'food' }), '메뉴');
const h = fs.readFileSync(new URL('../me/index.html', import.meta.url), 'utf8');
assert.match(h, /가게나와가 사장님 가게를 더 잘 홍보할 수 있어요/); // 대표 12-26 "TIP 실행 시 가게나와가 더 잘 홍보 할수 있어요 이 부분도 표현"
assert.ok(!/alimtalk|action:'(?!tipDone)/.test(h.slice(h.indexOf('// ===== 우리 가게 알리기 TIP'), h.indexOf('function vHome('))), 'TIP은 알림톡으로 보내지 않음');
console.log('tips ok');
