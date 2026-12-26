// 알림톡 연결 시험 (밖으로 실제 요청은 보내지 않음). 실행: node tests/alimtalk.test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { api } from '../worker/api.js';
import { fill, KINDS, alimOn } from '../worker/alimtalk.js';
const sql = new DatabaseSync(':memory:');
sql.exec(fs.readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
class St { constructor(q, a = []) { this.q = q; this.a = a; } bind(...a) { return new St(this.q, a.map(v => v === undefined ? null : typeof v === 'boolean' ? +v : v)); }
  x() { const s = sql.prepare(this.q); if (s.columns().length) return { results: s.all(...this.a).map(r => ({ ...r })), meta: { changes: 0 } }; return { results: [], meta: { changes: Number(s.run(...this.a).changes) } }; }
  async all() { return this.x(); } async run() { return this.x(); } async first() { return this.x().results[0] ?? null; } }
const DB = { prepare: q => new St(q), async batch(L) { sql.exec('BEGIN'); try { const r = L.map(s => s.x()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; } } };
const env = { DB, ADMIN_KEY: 'admin-test' }, bg = [], ctx = { waitUntil(p) { bg.push(p); } };
const settle = async () => { while (bg.length) await bg.shift(); };
const call = d => api(JSON.stringify(d), env, ctx);
let sent = [], list = {}; globalThis.fetch = async (u, o) => { if (String(u).includes('/messages/v4/list')) return new Response(JSON.stringify({ messageList: list }), { status: 200 }); sent.push({ u, o }); return new Response(JSON.stringify(mode === 'fail' ? { failedMessageList: [{ statusCode: '3104', statusMessage: '템플릿 불일치' }], groupInfo: {} } : { failedMessageList: [], groupInfo: { groupId: 'G1' } }), { status: 200 }); };
let mode = 'ok';
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1');
INSERT INTO apply("접수번호","가게이름","동네","업종","사장님성함","휴대폰","상태","체험시작일","유료전환일","현황키") VALUES('GN-T-1','두번째방앗간판교본점참기름전문','판교동','방앗간','홍길동','01011112222','체험 중','2026-12-01','2027-01-01','aaaaaaaaaaaa');
INSERT INTO reports("번호","접수번호","가게이름","주차","월요일","상태","내용","카톡") VALUES('RP-0001','GN-T-1','두번째방앗간',2,'2027-01-11','보낼 준비 됨','{"week":2,"monday":"2027-01-11","from":"2027-01-04","to":"2027-01-10","done":[{"t":"네이버·구글·카카오맵·티맵 영업시간을 모두 같은 시간으로 고쳤어요"}],"ai":{"hit":1,"of":5},"visits":{"state":"pending","view":18},"owner":{"t":"사진 보내기"}}','[가게나와] 글'),
('RP-0002','GN-T-1','두번째방앗간',3,'2027-01-18','보낼 준비 됨','{"week":3,"monday":"2027-01-18","ai":{"hit":1,"of":5},"visits":{"state":"pending","view":3}}','[가게나와] 글3');`);

// 글자 제한: 강조 내용 13자, 항목 23자, 헤더(#{주차}주차 결과예요) 16자
const f = fill('weekly', { 주차: 2, 가게이름: '두번째방앗간판교본점참기름전문', 한일: 'x'.repeat(40), 나온수: 1, 방문: '18명', 다음할일: 'a', 기간: '1월 4일~1월 10일' }, 'aaaaaaaaaaaa');
assert.equal([...f.variables['#{가게이름}']].length, 13); assert.equal([...f.variables['#{한일}']].length, 23); assert.ok(f.variables['#{한일}'].endsWith('…'));
assert.equal(KINDS.weekly.vars.주차, 9); assert.equal(KINDS.weekly.vars.나온수, 9);
assert.deepEqual(fill('ask', { 가게이름: 'a', 할일: '', 기한: 'b' }, 'aaaaaaaaaaaa').empty, ['할일']);

// 사장님 할 일이 없는 주: 다음 주 계획 제목이나 카드 문장 제안으로 '다음할일'을 채움 (비면 발송 보류되므로)
{ const { weeklyVars, nextShort } = await import('../worker/alimtalk.js');
  assert.equal(weeklyVars({ 가게이름: 'a' }, { week: 2, owner: { t: '' }, next: { text: '사진 늘리기: 가게 사진을 더 받아 카드에 넣어요' } }).다음할일, '사진 늘리기');
  assert.equal(nextShort({ change: 'CH-1', f: '소개', text: '긴 문장' }), '노트 소개를 바꿔요');
  assert.equal(nextShort({ change: 'CH-1', f: '영업시간' }), '노트 영업시간을 바꿔요');
  assert.equal(weeklyVars({ 가게이름: 'a' }, { week: 2, owner: { t: '사진 3장 보내기' }, next: { text: 'x: y' } }).다음할일, '사진 3장 보내기');
  assert.equal(nextShort(null), ''); }
// 1) 꺼져 있으면 예전처럼 복사 (밖으로 아무것도 안 나감)
let r = await call({ action: 'reportSend', key: 'admin-test', id: 'RP-0001' });
assert.ok(r.ok && !r.alim && r.kakao); assert.equal(sent.length, 0);
// 2) 스위치만 켜고 열쇠가 없으면 여전히 꺼짐
sql.exec(`UPDATE reports SET "상태" = '보낼 준비 됨' WHERE "번호" = 'RP-0001'; INSERT INTO meta(k,v) VALUES('alimtalk','1'), ('at_tpl','{"weekly":"KA01TPWEEKLY01"}')`);
assert.equal(await alimOn(env, 'weekly'), null);
// 3) 열쇠까지 있으면 읽고 누를 때 알림톡으로 (문자 대체 끔, 휴대폰 번호는 보낸 내역에 없음)
Object.assign(env, { SOLAPI_KEY: 'k', SOLAPI_SECRET: 's', KAKAO_PFID: 'PF1' });
r = await call({ action: 'reportSend', key: 'admin-test', id: 'RP-0001' });
assert.ok(r.ok && r.alim, JSON.stringify(r)); assert.equal(sent.length, 1);
const body = JSON.parse(sent[0].o.body).messages[0];
assert.equal(sent[0].u, 'https://api.solapi.com/messages/v4/send-many/detail');
assert.equal(body.kakaoOptions.disableSms, true); assert.equal(body.kakaoOptions.templateId, 'KA01TPWEEKLY01'); assert.equal(body.kakaoOptions.variables['#{키}'], 'aaaaaaaaaaaa');
assert.match(sent[0].o.headers.Authorization, /^HMAC-SHA256 apiKey=k, date=\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ, salt=[0-9a-f]{32}, signature=[0-9a-f]{64}$/);
const log = sql.prepare("SELECT * FROM sent").all();
assert.ok(log.some(x => x['종류'] === '알림톡 접수됨: 주간 결과')); assert.ok(!JSON.stringify(log).includes('01011112222'));
// 4) 같은 안내는 두 번 안 나감
sql.exec(`UPDATE reports SET "상태" = '보낼 준비 됨' WHERE "번호" = 'RP-0001'`);
r = await call({ action: 'reportSend', key: 'admin-test', id: 'RP-0001' });
assert.ok(!r.ok); assert.equal(sent.length, 1);
// 5) 빈 칸(다음 할 일 없음)이면 보내지 않고 보낸 내역에 '보류'
r = await call({ action: 'reportSend', key: 'admin-test', id: 'RP-0002' });
assert.ok(!r.ok && r.alimFail); assert.equal(sent.length, 1);
assert.ok(sql.prepare("SELECT * FROM sent").all().some(x => x['종류'] === '알림톡 보류: 주간 결과'));
// 복사해서 보내기로 바꿀 수 있음
r = await call({ action: 'reportSend', key: 'admin-test', id: 'RP-0002', copy: true });
assert.ok(r.ok && !r.alim);
// 6) 실패하면 '알림톡 실패'를 남기고 다시 보낼 수 있음
sql.exec(`INSERT INTO reports("번호","접수번호","가게이름","주차","월요일","상태","내용","카톡") VALUES('RP-0003','GN-T-1','두번째방앗간',4,'2027-01-25','보낼 준비 됨','{"week":4,"monday":"2027-01-25","done":[{"t":"카드 소개를 고쳤어요"}],"ai":{"hit":2},"visits":{"view":5},"owner":{"t":"답 주기"}}','글4')`);
mode = 'fail'; r = await call({ action: 'reportSend', key: 'admin-test', id: 'RP-0003' });
assert.ok(!r.ok && /템플릿 불일치/.test(r.error));
assert.equal(sql.prepare("SELECT \"상태\" AS s FROM reports WHERE \"번호\" = 'RP-0003'").get().s, '보낼 준비 됨');
mode = 'ok'; r = await call({ action: 'reportSend', key: 'admin-test', id: 'RP-0003' });
assert.ok(r.ok && r.alim);
// 7) 도착 확인: 4000이면 도착, 다른 코드면 '도착 못 함'으로 관리페이지 '할 일'에, 하루 넘게 모르면 '확인 안 됨'
const { alimCheck } = await import('../worker/alimtalk.js');
sql.exec(`UPDATE alimtalk SET "시각" = '${new Date(Date.now() - 12e4).toISOString()}' WHERE "상태" = '접수됨'`);
const keys = sql.prepare(`SELECT "키" AS k FROM alimtalk WHERE "상태" = '접수됨' ORDER BY "키"`).all().map(x => x.k);
assert.equal(keys.length, 2);
list = { M1: { status: 'COMPLETE', statusCode: '3104', reason: '카카오톡 미사용자' } };
assert.equal(await alimCheck(env), 2);
let L = await call({ action: 'list', key: 'admin-test' });
assert.equal(L.alimBad.length, 3, JSON.stringify(L.alimBad)); // 실패 1건 + 도착 못 함 2건
assert.ok(L.alimBad.some(x => x.상태 === '도착 못 함' && /미사용자/.test(x.결과) && x.가게이름));
sql.exec(`INSERT INTO alimtalk VALUES ('weekly:GN-T-1:X','GN-T-1','weekly','접수됨','G9','${new Date(Date.now() - 2 * 864e5).toISOString()}'), ('weekly:GN-T-1:Y','GN-T-1','weekly','접수됨','G8','${new Date(Date.now() - 12e4).toISOString()}')`);
list = {};
assert.equal(await alimCheck(env), 1);
assert.equal(sql.prepare(`SELECT "상태" AS s FROM alimtalk WHERE "키" = 'weekly:GN-T-1:X'`).get().s, '확인 안 됨');
list = { M2: { status: 'COMPLETE', statusCode: '4000' } };
await alimCheck(env);
assert.equal(sql.prepare(`SELECT "상태" AS s FROM alimtalk WHERE "키" = 'weekly:GN-T-1:Y'`).get().s, '도착');
// 8) 해지한 가게와 한도
const { alimSend } = await import('../worker/alimtalk.js');
const ins = async () => {};
const base = { kind: 'weekly', vars: { 주차: 1, 가게이름: 'a', 한일: 'b', 나온수: 1, 방문: 'c', 다음할일: 'd', 기간: 'e' }, insertSent: ins };
assert.ok((await alimSend(env, { ...base, a: { 접수번호: 'Z', 가게이름: 'a', 상태: '해지', 휴대폰: '01011112222', 현황키: 'aaaaaaaaaaaa' }, ref: 'q' })).held);
sql.exec(`INSERT INTO meta(k,v) VALUES('at_day','1')`);
const before = sent.length;
assert.ok((await alimSend(env, { ...base, a: { 접수번호: 'Z2', 가게이름: 'a', 상태: '체험 중', 휴대폰: '01011112222', 현황키: 'aaaaaaaaaaaa' }, ref: 'q' })).held);
assert.equal(sent.length, before);
assert.ok(!JSON.stringify(sql.prepare('SELECT * FROM alimtalk').all()).includes('0101111'));
// 9) 자동 자리: 5번(확인 필요)은 할 일이 생기면 한 번만, 시험 가게에는 안 보냄, 카드 작업은 5번에서 뺌
sql.exec(`DELETE FROM meta WHERE k = 'at_day'; UPDATE meta SET v = '{"weekly":"KA01TPWEEKLY01","ask":"KA01TPASK0001","card":"KA01TPCARD001","made":"KA01TPMADE001"}' WHERE k = 'at_tpl';
INSERT INTO tasks("작업번호","접수번호","가게이름","종류","제목","단계","마감일") VALUES('T-0009','GN-T-1','두번째방앗간','지도 3곳 맞추기','네이버 지도 본인 확인','할 일','2027-01-15'), ('T-0010','GN-T-1','두번째방앗간','내 가게 카드','','사장님 확인','');`);
await settle(); let n0 = sent.length;
await call({ action: 'taskUpdate', key: 'admin-test', id: 'T-0009', fields: { 단계: '사장님 확인' } }); await settle();
assert.equal(sent.length, n0 + 1, '5번 한 건');
const v5 = JSON.parse(sent.at(-1).o.body).messages[0].kakaoOptions;
assert.equal(v5.templateId, 'KA01TPASK0001'); assert.equal(v5.variables['#{할일}'], '네이버 지도 본인 확인'); assert.equal(v5.variables['#{기한}'], '1월 15일까지');
await call({ action: 'taskUpdate', key: 'admin-test', id: 'T-0009', fields: { 메모: 'x' } }); await settle();
assert.equal(sent.length, n0 + 1, '같은 할 일은 다시 안 감');
// 시험 가게: 5번 안 감, 3번(카드)은 (시험)을 붙여 감
sql.exec(`INSERT INTO meta(k,v) VALUES('teststores','GN-T-1'); UPDATE tasks SET "단계" = '할 일' WHERE "작업번호" = 'T-0009'; DELETE FROM alimtalk WHERE "종류" = 'ask'`);
await call({ action: 'taskUpdate', key: 'admin-test', id: 'T-0009', fields: { 단계: '사장님 확인' } }); await settle();
assert.equal(sent.length, n0 + 1, '시험 가게에 5번');
sql.exec(`INSERT INTO homes("접수번호","전화","영업시간") VALUES('GN-T-1','031-000-0000','매일 09:00~19:00'); UPDATE apply SET "대표상품" = '참기름, 들기름'`);
await call({ action: 'sentAdd', key: 'admin-test', fields: { 접수번호: 'GN-T-1', 가게이름: '두번째방앗간', 종류: '내 가게 카드 완성', 내용: '글' } }); await settle();
const v3 = JSON.parse(sent.at(-1).o.body).messages[0].kakaoOptions;
assert.equal(v3.templateId, 'KA01TPCARD001'); assert.ok(v3.variables['#{가게이름}'].startsWith('(시험)')); assert.equal(v3.variables['#{전화}'], '031-000-0000');
// 8번: 홈페이지 작업 넘김 완료
sql.exec(`INSERT INTO tasks("작업번호","접수번호","가게이름","종류","제목","단계") VALUES('T-0011','GN-T-1','두번째방앗간','홈페이지 업그레이드','','만드는 중')`);
await call({ action: 'taskUpdate', key: 'admin-test', id: 'T-0011', fields: { 단계: '넘김 완료' } }); await settle();
assert.equal(JSON.parse(sent.at(-1).o.body).messages[0].kakaoOptions.variables['#{서비스}'], '맞춤 홈페이지');
// 템플릿 번호가 없는 종류(join 등)는 안 감
const n1 = sent.length; await call({ action: 'noteDone', key: 'admin-test', id: 'N-0001', done: true }); await settle(); assert.equal(sent.length, n1);
console.log('모두 통과');
