// 고객관리 플랜·사장님 답변 서버 시험 (메모리 데이터베이스). 실행: node tests/api-plan.test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { api } from '../worker/api.js';
const sql = new DatabaseSync(':memory:');
sql.exec(fs.readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
class St { constructor(q, a = []) { this.q = q; this.a = a; } bind(...a) { return new St(this.q, a.map(v => v === undefined ? null : typeof v === 'boolean' ? +v : v)); }
  x() { const s = sql.prepare(this.q); if (s.columns().length) return { results: s.all(...this.a).map(r => ({ ...r })), meta: { changes: 0 } }; return { results: [], meta: { changes: Number(s.run(...this.a).changes) } }; }
  async all() { return this.x(); } async run() { return this.x(); } async first() { return this.x().results[0] ?? null; } }
const DB = { prepare: q => new St(q), async batch(L) { sql.exec('BEGIN'); try { const r = L.map(s => s.x()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
const env = { DB, ADMIN_KEY: 'admin-test', BOT_KEY: 'bot-test' }, ctx = { waitUntil() {} };
const call = d => api(JSON.stringify(d), env, ctx);
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1'),('teststores','GN-T-1');
INSERT INTO apply("접수번호","가게이름","동네","업종","사장님성함","휴대폰","상태","체험시작일","유료전환일","현황키") VALUES('GN-T-1','시험방앗간','판교동','방앗간','홍길동','01011112222','체험 중','2026-12-21','2027-01-21','aaaaaaaaaaaa');
INSERT INTO tasks("작업번호","접수번호","가게이름","종류","제목","단계","결과물링크") VALUES('T-0001','GN-T-1','시험방앗간','내 가게 카드','','넘김 완료','https://x/store/%EC%8B%9C%ED%97%98');
INSERT INTO tasks("작업번호","접수번호","가게이름","종류","제목","단계") VALUES('T-0002','GN-T-1','시험방앗간','지도 3곳 맞추기','네이버 인증번호 받기','사장님 확인');`);

// 봇 키: 성함·휴대폰·현황키·결제·가입 기록이 없어야 함
const L = await call({ action: 'list', key: 'bot-test' });
assert.ok(L.ok && L.apply.length === 1);
const txt = JSON.stringify(L); sql.exec(`DELETE FROM meta WHERE k = 'teststores'`);
for (const w of ['홍길동', '01011112222', 'aaaaaaaaaaaa']) assert.ok(!txt.includes(w), '봇에 ' + w + ' 노출');
for (const t of ['pays', 'joins', 'sent']) assert.equal(L[t], undefined, '봇에 ' + t);
assert.equal((await call({ action: 'update', key: 'bot-test', id: 'GN-T-1', fields: { 상태: '해지' } })).ok, false);
assert.ok(JSON.stringify(await call({ action: 'list', key: 'admin-test' })).includes('홍길동'));

// 3일마다 확인한 결과: 봇 키로 저장, 1/2 전에는 시험 가게만, 실패한 날은 빈칸
{ const real = Date.now, ex = (id, AI) => call({ action: 'exposeAdd', key: 'bot-test', fields: { 접수번호: id, 확인일: '2026-12-29', AI, 질문: [{ q: '판교동 방앗간 추천해 줘', ok: false }], 메모: '시험' } });
  sql.exec(`INSERT INTO meta(k,v) VALUES('teststores','GN-T-1')`);
  sql.exec(`INSERT INTO apply("접수번호","가게이름","상태") VALUES('GN-T-8','다른가게','체험 중')`);
  Date.now = () => Date.parse('2026-12-29T09:00:00+09:00');
  assert.ok((await call({ action: 'exposeAdd', key: 'admin-test', fields: { 접수번호: 'GN-T-1', AI: 2, 카카오맵: '나와요', 네이버: '정보 다름' } })).ok);
  assert.ok((await ex('GN-T-1', '')).ok); const e = sql.prepare('SELECT * FROM exposes ORDER BY seq DESC LIMIT 1').get();
  assert.deepEqual([e['카카오맵'], e['네이버'], e['질문']], ['나와요', '정보 다름', '[]']); // 지도는 이어 쓰고, 실패한 날은 질문도 빈칸
  assert.equal((await ex('GN-T-8', 1)).ok, false);
  Date.now = () => Date.parse('2027-01-03T00:00:00+09:00'); assert.ok((await ex('GN-T-8', 1)).ok); Date.now = real;
  assert.deepEqual(sql.prepare('SELECT "AI" AS a FROM exposes ORDER BY seq').all().map(r => r.a), ['2', '', '1']);
  sql.exec(`DELETE FROM exposes; DELETE FROM apply WHERE "접수번호" = 'GN-T-8'; DELETE FROM meta WHERE k = 'teststores'`); }

// 인증번호: 답변·메모에 숫자가 남지 않고, 한 번 꺼내면 사라짐
let st = await call({ action: 'status', k: 'aaaaaaaaaaaa' });
assert.equal(st.asks[0].kind, 'code'); assert.equal(st.planUi, false);
assert.ok((await call({ action: 'ownerReply', k: 'aaaaaaaaaaaa', ref: 'T-0002', code: '482913' })).ok);
const after = JSON.stringify(await call({ action: 'list', key: 'admin-test' }));
assert.ok(!after.includes('482913'), '번호가 기록에 남음');
assert.equal((await call({ action: 'codeTake', key: 'admin-test', id: 'T-0002' })).code, '482913');
assert.equal((await call({ action: 'codeTake', key: 'admin-test', id: 'T-0002' })).ok, false);

// 공개 동의: 꺼져 있으면 예전처럼, 켜면 동의한 카드만
assert.equal((await call({ action: 'pages' })).pages.length, 1);
sql.exec(`INSERT INTO meta(k,v) VALUES('pubgate','1')`);
assert.equal((await call({ action: 'pages' })).pages.length, 0);
await call({ action: 'consent', k: 'aaaaaaaaaaaa', which: 'pub', v: true });
assert.equal((await call({ action: 'pages' })).pages.length, 1);

// 시험 가게: 검색 목록에서 빠지고, 카드는 noindex지만 방문 측정 표시는 넣음(1/2부터), 리포트 카톡에 (시험용)
sql.exec(`INSERT INTO meta(k,v) VALUES('teststores','GN-X-9, GN-T-1')`);
assert.equal((await call({ action: 'pages' })).pages.length, 0);
const pg = await call({ action: 'page', slug: '시험' });
assert.ok(pg.ok && pg.test && !pg.done);
const { storePage, GA_FROM } = await import('../worker/store-page.js');
const html = await storePage({ n: '시험방앗간' }, 'card', pg.done, 'https://x', pg.test);
const H = typeof html === 'string' ? html : await html.text();
assert.ok(H.includes('noindex'));
assert.equal(H.includes('googletagmanager'), Date.now() >= GA_FROM);
const { kakao } = await import('../worker/plan.js'), { isTest } = await import('../worker/pages.js');
assert.ok(await isTest(DB, 'GN-T-1')); assert.ok(!(await isTest(DB, 'GN-T-')));
assert.ok(kakao({ 가게이름: '시험방앗간' }, { test: 1, monday: '2027-01-11', week: 1 }).startsWith('[가게나와](시험용) 시험방앗간 1월 11일'));
sql.exec(`DELETE FROM meta WHERE k = 'teststores'`);

// 바꿀 문장: 쓰지 않는 말·남은 { }는 거부
assert.equal((await call({ action: 'changeAdd', key: 'admin-test', fields: { 접수번호: 'GN-T-1', 칸: '소개', 바꿀문장: '판교 최고 참기름' } })).ok, false);
assert.equal((await call({ action: 'changeAdd', key: 'admin-test', fields: { 접수번호: 'GN-T-1', 칸: '소개', 바꿀문장: '{동네} 방앗간' } })).ok, false);
assert.ok((await call({ action: 'changeAdd', key: 'admin-test', fields: { 접수번호: 'GN-T-1', 칸: '소개', 바꿀문장: '판교동에 있는 방앗간이에요.' } })).ok);
console.log('모두 통과');
