// 개선 요청·요청 수정 시험: 접수면 바로 고침, 처리 중이면 새 수정 요청, 남의 요청은 못 고침. 실행: node tests/reqs-fix.test.mjs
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
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1');
INSERT INTO apply("접수번호","가게이름","휴대폰","상태","현황키") VALUES('GN-T-1','시험떡집','01012345678','체험 중','aaaaaaaaaaa1'),('GN-T-2','다른집','01099998888','체험 중','bbbbbbbbbbb2');
INSERT INTO reqs("번호","받은시각","접수번호","가게이름","경로","내용","상태") VALUES('R-0001','2026-12-24 10:00','GN-T-1','시험떡집','카톡','휴무 안내 올려 주세요','새 요청'),('R-0002','2026-12-24 11:00','GN-T-1','시험떡집','카톡','전화번호 바꿔 주세요','처리 중'),('R-0003','2026-12-24 12:00','GN-T-2','다른집','카톡','남의 요청','새 요청');`);
const own = (d, k = 'aaaaaaaaaaa1') => api(JSON.stringify({ k, ...d }), env, ctx);
const row = n => sql.prepare('SELECT * FROM reqs WHERE "번호" = ?').get(n);
// 개선 요청
let r = await own({ action: 'idea', kind: '이런 기능이 있으면', text: '글씨가 컸으면' }); assert.ok(r.ok, JSON.stringify(r));
assert.equal(sql.prepare(`SELECT "내용" FROM reqs WHERE "경로" = '개선 요청'`).get()['내용'], '[이런 기능이 있으면] 글씨가 컸으면');
r = await own({ action: 'idea', text: '' }); assert.ok(!r.ok);
// 상태 목록에 번호가 나옴
r = await own({ action: 'status' }); assert.ok(r.reqs.every(x => x['번호']), JSON.stringify(r.reqs));
// 접수 상태: 바로 고침
r = await own({ action: 'reqFix', ref: 'R-0001', kind: '바꾸기', text: '휴무 안내 올려 주세요 (1/1)' }); assert.equal(r.mode, 'now');
assert.match(row('R-0001')['내용'], /^휴무 안내 올려 주세요 \(1\/1\) \(사장님 수정 /);
// 접수 상태 취소: 완료 + 취소 메모
r = await own({ action: 'reqFix', ref: 'R-0001', kind: '취소' }); assert.equal(r.mode, 'now');
assert.equal(row('R-0001')['상태'], '완료'); assert.match(row('R-0001')['처리메모'], /^사장님이 취소/);
// 처리 중: 새 수정 요청
r = await own({ action: 'reqFix', ref: 'R-0002', kind: '바꾸기', text: '새 번호는 031-111-2222' }); assert.equal(r.mode, 'after');
assert.equal(row('R-0002')['내용'], '전화번호 바꿔 주세요');
assert.equal(sql.prepare(`SELECT "내용" FROM reqs WHERE "경로" = '수정 요청'`).get()['내용'], '[R-0002] 새 번호는 031-111-2222');
// 접수 상태의 수정 요청을 다시 고쳐도 원래 요청과 이어짐
{ const f = sql.prepare(`SELECT "번호" FROM reqs WHERE "경로" = '수정 요청'`).get()['번호']; r = await own({ action: 'reqFix', ref: f, kind: '바꾸기', text: '새 번호는 031-111-3333' }); assert.equal(r.mode, 'now'); assert.match(row(f)['내용'], /^\[R-0002\] 새 번호는 031-111-3333 \(사장님 수정 /); }
// 남의 요청은 못 고침, 빈 글은 안 됨
r = await own({ action: 'reqFix', ref: 'R-0003', kind: '바꾸기', text: '바꿔 줘' }); assert.ok(!r.ok);
r = await own({ action: 'reqFix', ref: 'R-0002', kind: '바꾸기', text: '' }); assert.ok(!r.ok);
assert.equal(row('R-0003')['내용'], '남의 요청');
// 작업 시작 = 자동 처리 중: 접수 요청에 메모만 적어도 처리 중, 서비스팀 reqStart도 처리 중(접수일 때만)
sql.exec(`INSERT INTO reqs("번호","받은시각","접수번호","가게이름","경로","내용","상태") VALUES('R-0101','2026-12-25 10:00','GN-T-1','시험떡집','카톡','A','새 요청'),('R-0102','2026-12-25 10:00','GN-T-1','시험떡집','카톡','B','새 요청'),('R-0103','2026-12-25 10:00','GN-T-1','시험떡집','카톡','C','완료')`);
r = await call({ action: 'reqUpdate', id: 'R-0101', fields: { 처리메모: '보는 중' } }); assert.ok(r.ok, JSON.stringify(r)); assert.equal(row('R-0101')['상태'], '처리 중');
Object.assign(env, { BOT_KEY: 'bot-1' });
const bot = async d => { const real = Date.now; Date.now = () => Date.parse('2027-01-03T00:00:00+09:00'); try { return await api(JSON.stringify({ key: 'bot-1', ...d }), env, ctx); } finally { Date.now = real; } }; // 알린 날 뒤
r = await bot({ action: 'reqStart', id: 'R-0102' }); assert.ok(r.ok && r.started); assert.equal(row('R-0102')['상태'], '처리 중');
r = await bot({ action: 'reqStart', id: 'R-0103' }); assert.ok(r.ok && !r.started); assert.equal(row('R-0103')['상태'], '완료');
// 처리 중이 된 뒤 사장님 수정은 새 수정 요청
r = await own({ action: 'reqFix', ref: 'R-0102', kind: '바꾸기', text: 'B2로' }); assert.equal(r.mode, 'after'); assert.equal(row('R-0102')['내용'], 'B');
// 답변 대기: 사장님 답은 원래 요청에 붙고 처리 중으로, 처리 중·완료는 취소 안 됨
sql.exec(`INSERT INTO reqs("번호","받은시각","접수번호","가게이름","경로","내용","상태","처리메모") VALUES('R-0201','2026-12-25 10:00','GN-T-1','시험떡집','카톡','휴무 안내','답변 대기','19일도 쉬시나요?')`);
r = await own({ action: 'reqFix', ref: 'R-0201', kind: '바꾸기', text: '네 19일도 쉬어요' }); assert.equal(r.mode, 'answer');
assert.equal(row('R-0201')['상태'], '처리 중'); assert.match(row('R-0201')['내용'], /^휴무 안내\n↳ 사장님 답 \(.+\): 네 19일도 쉬어요$/);
r = await own({ action: 'reqFix', ref: 'R-0201', kind: '취소' }); assert.ok(!r.ok); assert.equal(row('R-0201')['상태'], '처리 중');
r = await own({ action: 'reqFix', ref: 'R-0103', kind: '취소' }); assert.ok(!r.ok);
r = await call({ action: 'reqUpdate', id: 'R-0201', fields: { 상태: '답변 대기' } }); assert.ok(r.ok);
r = await own({ action: 'reqFix', ref: 'R-0201', kind: '취소' }); assert.equal(r.mode, 'now'); assert.equal(row('R-0201')['상태'], '완료');
// 가게 잇기만으로는 처리 중이 안 됨, 사장님 글(N-)도 처리 중이면 원래 글 그대로 + 취소 안 됨
sql.exec(`INSERT INTO reqs("번호","받은시각","접수번호","가게이름","경로","내용","상태") VALUES('R-0301','2026-12-25 10:00','','','카톡','D','새 요청');
INSERT INTO notes("번호","받은시각","휴대폰","가게이름","문구","처리") VALUES('N-0301','2026-12-25 10:00','01012345678','시험떡집','사진 바꿔 주세요','')`);
r = await call({ action: 'reqUpdate', id: 'R-0301', fields: { 접수번호: 'GN-T-1', 가게이름: '시험떡집' } }); assert.ok(r.ok); assert.equal(row('R-0301')['상태'], '새 요청');
r = await call({ action: 'reqStart', id: 'N-0301' }); assert.ok(r.started);
const note = () => sql.prepare('SELECT * FROM notes WHERE "번호" = ?').get('N-0301');
assert.match(note()['처리'], /^처리 중 /);
r = await own({ action: 'reqFix', ref: 'N-0301', kind: '취소' }); assert.ok(!r.ok);
sql.exec('DELETE FROM throttle'); r = await own({ action: 'reqFix', ref: 'N-0301', kind: '바꾸기', text: '사진 2장 더' }); assert.equal(r.mode, 'after', JSON.stringify(r)); assert.equal(note()['문구'], '사진 바꿔 주세요');
await settle(); // Claude 전용 열쇠를 머리글로: 맞을 때만 봇 권한, 관리자 비밀번호는 머리글로 안 됨, 봇이 못 하는 일은 그대로 막힘
{ const H = (d, a) => api(JSON.stringify(d), env, ctx, a);
  // 알린 날(2027-01-02 00:10) 전에는 시험 가게 것만, 그 뒤에는 모두
  { const real = Date.now, at = x => { Date.now = () => Date.parse(x); }, ids = async () => { const r = await H({ action: 'list' }, 'Bearer bot-1'); return [r.apply.length, r.reqs.filter(x => x['접수번호'] !== 'GN-T-1').length, r.notes.filter(x => x['가게이름'] !== '시험떡집').length]; };
    sql.exec(`INSERT INTO notes("번호","받은시각","휴대폰","가게이름","문구") VALUES('N-9001','2026-12-25 10:00','01099998888','다른집','다른집 글'),('N-9002','2026-12-25 10:00','01012345678','시험떡집','시험 글')`);
    at('2027-01-02T00:09:00+09:00'); assert.deepEqual(await ids(), [0, 0, 0]);
    const none = await H({ action: 'list' }, 'Bearer bot-1'); assert.equal(none.reqs.length + none.notes.length, 0);
    sql.exec(`INSERT INTO meta(k,v) VALUES('teststores','GN-T-1')`);
    assert.deepEqual(await ids(), [1, 0, 0]); assert.ok((await H({ action: 'list' }, 'Bearer bot-1')).notes.some(x => x['번호'] === 'N-9002'));
    assert.equal((await H({ action: 'list', key: 'admin-test' })).apply.length, 2);
    { const R = "INSERT INTO reqs(\"번호\",\"접수번호\",\"내용\",\"상태\") VALUES", say = /1월 2일 전/;
      sql.exec(R + "('R-9001','GN-T-1','a','새 요청'),('R-9002','GN-T-2','b','새 요청'),('R-9003','','c','새 요청')");
      const B = d => H(d, 'Bearer bot-1');
      for (const d of [{ action: 'reqStart', id: 'R-9002' }, { action: 'reqStart', id: 'R-9003' }, { action: 'reqStart', id: 'N-9001' }, { action: 'reqStart', id: 'R-없음' }, { action: 'reqUpdate', id: 'R-9002', fields: { 처리메모: 'x' } }, { action: 'reqUpdate', id: 'R-9001', fields: { 접수번호: 'GN-T-2' } }, { action: 'reportList' }, { action: 'reportMake', id: 'GN-T-2' }, { action: 'checkAdd', fields: { 접수번호: 'GN-T-2' } }, { action: 'changeAdd', fields: { 접수번호: 'GN-T-2' } }, { action: 'taskUpdate', id: 'T-x', fields: {} }]) assert.match((await B(d)).error || '', say, JSON.stringify(d));
      assert.equal(row('R-9002')['상태'], '새 요청'); assert.ok((await B({ action: 'reqStart', id: 'R-9001' })).started); assert.ok((await B({ action: 'reqStart', id: 'N-9002' })).started);
      at('2027-01-02T00:10:00+09:00'); assert.ok((await B({ action: 'reqStart', id: 'R-9002' })).started); assert.ok((await B({ action: 'reportList' })).ok); }
    at('2027-01-02T00:10:00+09:00'); assert.equal((await H({ action: 'list' }, 'Bearer bot-1')).apply.length, 2); assert.ok((await ids())[2] > 0); Date.now = real; }
  const L = await H({ action: 'list' }, 'Bearer bot-1'); assert.ok(L.ok && !L.pays && !('휴대폰' in L.apply[0]), JSON.stringify(L).slice(0, 200));
  for (const a of ['', 'Bearer ', 'Bearer x', 'Bearer admin-test', 'admin-test', 'Bearer bot-1x', 'Bearerbot-1']) assert.ok(!(await H({ action: 'list' }, a)).ok, a);
  for (const a of ['bot-1', 'bearer bot-1', ' Bearer  Bearer bot-1 ']) assert.ok((await H({ action: 'list' }, a)).ok, a);
  assert.ok(!(await H({ action: 'update', id: 'GN-T-1', fields: { 상태: '유료' } }, 'Bearer bot-1')).ok);
  assert.ok((await H({ action: 'list', key: 'admin-test' }, 'Bearer bot-1')).pays); // 관리페이지에서 온 요청은 그대로
  const b = { ...env, BOT_KEY: undefined }; assert.ok(!(await api('{"action":"list"}', b, ctx, 'Bearer undefined')).ok); }
console.log('모두 통과');
