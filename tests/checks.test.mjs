// 사장님 확인 요청 시험: 넣기→묶어 보내기(하루 한 번)→답(자동·대표·팀)→반영. 실제 발송 없음. 실행: node tests/checks.test.mjs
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
sql.exec(`INSERT INTO meta(k,v) VALUES('teststores','GN-T-1');
INSERT INTO apply("접수번호","가게이름","동네","업종","사장님성함","휴대폰","상태","현황키") VALUES('GN-T-1','시험떡집','판교','떡집','홍길동','01012345678','체험 중','aaaaaaaaaaa1'),('GN-T-2','다른집','판교','반찬','김','01099998888','체험 중','bbbbbbbbbbb2');
INSERT INTO cards("접수번호","가게이름","전화","쉬는날") VALUES('GN-T-1','시험떡집','031-000-2222','매주 일요일 휴무');`);
const own = d => api(JSON.stringify({ k: 'aaaaaaaaaaa1', ...d }), env, ctx);
// 넣기: 방식·내용 검사
let r = await call({ action: 'checkAdd', fields: { 접수번호: 'GN-T-1', how: 'pick', q: '전화번호', opts: ['하나'] } }); assert.ok(!r.ok);
r = await call({ action: 'checkAdd', fields: { 접수번호: 'GN-T-1', how: 'pick', q: '전화번호가 어느 것이 맞나요?', why: '손님이 거는 번호를 맞춰 둘게요.', opts: ['031-000-1111', '031-000-2222'], field: 'tel', team: '지도등록', teamTodo: true } }); assert.ok(r.ok, JSON.stringify(r)); const q1 = r.id;
r = await call({ action: 'checkAdd', fields: { 접수번호: 'GN-T-1', how: 'yesno', q: '일요일에 쉬시나요?', now: '매주 일요일 휴무', field: 'closed' } }); const q2 = r.id;
r = await call({ action: 'checkAdd', fields: { 접수번호: 'GN-T-1', how: 'photo', q: '대표 사진으로 쓸 떡 사진', team: '서비스 홍보' } }); const q3 = r.id;
r = await call({ action: 'checkAdd', fields: { 접수번호: 'GN-T-1', how: 'text', q: '주차는 어디에 하면 되나요?', field: 'parking', opts: ['가게 앞 ○○대', '근처 공영주차장'] } }); const q4 = r.id;
// 서비스팀 봇 키: 넣기는 되고 보내기·반영은 안 됨
Object.assign(env, { BOT_KEY: 'bot-1' }); const realNow = Date.now; Date.now = () => Date.parse('2027-01-03T00:00:00+09:00'); // 알린 날 뒤
r = await api(JSON.stringify({ action: 'checkAdd', key: 'bot-1', fields: { 접수번호: 'GN-T-2', how: 'yesno', q: '영업시간이 맞나요?', now: '9시~6시', field: 'hours' } }), env, ctx); assert.ok(r.ok, JSON.stringify(r));
r = await api(JSON.stringify({ action: 'checkSend', key: 'bot-1', id: 'GN-T-2' }), env, ctx); assert.ok(!r.ok);
r = await api(JSON.stringify({ action: 'checkUpdate', key: 'bot-1', id: q1, op: 'cancel' }), env, ctx); assert.ok(!r.ok); Date.now = realNow;
// 보내기 전에는 사장님 화면에 없고 답할 수 없음
r = await own({ action: 'status' }); assert.equal((r.checks || []).length, 0, JSON.stringify(r.checks));
r = await own({ action: 'checkAnswer', no: q2, yes: true }); assert.ok(!r.ok);
// 묶어 보내기: 4가지 한 번에, 주소는 맨 아래 한 줄, 시험 가게 표시
r = await call({ action: 'checkSend', id: 'GN-T-1' }); await settle();
assert.ok(r.ok && r.n === 4, JSON.stringify(r));
{ const st = await own({ action: 'status' }); assert.deepEqual(st.checks.find(c => c.no === q4).opts, ['가게 앞 ○○대', '근처 공영주차장']); } // 적기 질문의 추천 답 assert.match(r.kakao, /^\[가게나와\]\(시험용\) 시험떡집 사장님, 가게 정보 4가지/); assert.match(r.kakao, /\n\n▼ 확인하러 가기\nhttps:\/\/gagenawa\.co\.kr\/q\/aaaaaaaaaaa1$/);
assert.equal(sql.prepare(`SELECT count(*) AS n FROM sent WHERE "종류" = '확인 부탁'`).get().n, 1);
// 같은 날 두 번은 안 됨
await call({ action: 'checkAdd', fields: { 접수번호: 'GN-T-1', how: 'yesno', q: '가게 이름이 맞나요?', now: '시험떡집' } });
r = await call({ action: 'checkSend', id: 'GN-T-1' }); assert.ok(!r.ok && /오늘 이미/.test(r.error), JSON.stringify(r));
// 사장님 화면: 팀·칸 같은 안쪽 정보는 없음
r = await own({ action: 'status' }); assert.ok(r.checks, JSON.stringify(r).slice(0, 300)); assert.equal(r.checks.length, 4); assert.ok(!JSON.stringify(r.checks).includes('지도등록')); assert.ok(r.checks.every(c => c.open));
// 고르기(카드 전화) → 바로 카드에 넣고 지도팀 몫으로
r = await own({ action: 'checkAnswer', no: q1, pick: 0 }); assert.ok(r.ok && r.applied && r.state === '팀에 넘김', JSON.stringify(r));
assert.equal(sql.prepare(`SELECT "전화" FROM cards WHERE "접수번호" = 'GN-T-1'`).get()['전화'], '031-000-1111');
r = await own({ action: 'checkAnswer', no: q1, pick: 1 }); assert.ok(!r.ok); // 두 번은 안 됨
// 맞아요 → 바꾸지 않고 반영함
r = await own({ action: 'checkAnswer', no: q2, yes: true }); assert.ok(r.ok && r.state === '반영함');
assert.equal(sql.prepare(`SELECT "쉬는날" FROM cards WHERE "접수번호" = 'GN-T-1'`).get()['쉬는날'], '매주 일요일 휴무');
// 글 → 카드는 그대로, 대표가 보고 넣음
r = await own({ action: 'checkAnswer', no: q4, text: '가게 앞 공영주차장' }); assert.ok(r.ok && r.state === '답 옴' && !r.applied);
assert.equal(sql.prepare(`SELECT "주차" FROM cards WHERE "접수번호" = 'GN-T-1'`).get()['주차'], '');
// 사진 → 공개하지 않는 번호(Lx)로 저장, 답 옴
const store = new Map(); env.PHOTOS = { put: async (k, v) => store.set(k, v), get: async k => store.get(k), del: async k => store.delete(k) };
r = await own({ action: 'checkAnswer', no: q3, b: 'data:image/jpeg;base64,AAAA' }); assert.ok(r.ok && r.state === '답 옴', JSON.stringify(r));
assert.match(sql.prepare(`SELECT "답사진" FROM checks WHERE "번호" = ?`).get(q3)['답사진'], /^Lx[0-9a-f]{32}$/);
// 대표 반영: 글을 카드 주차에
r = await call({ action: 'checkUpdate', id: q4, op: 'apply', toCard: true }); assert.ok(r.ok, JSON.stringify(r));
assert.equal(sql.prepare(`SELECT "주차" FROM cards WHERE "접수번호" = 'GN-T-1'`).get()['주차'], '가게 앞 공영주차장');
// 팀 반영 확인
r = await call({ action: 'checkUpdate', id: q1, op: 'teamDone', memo: '지도 4곳 고침' }); assert.ok(r.ok);
assert.equal(sql.prepare(`SELECT "상태" FROM checks WHERE "번호" = ?`).get(q1)['상태'], '반영함');
// 다시 부탁 → 모아 둠으로
r = await call({ action: 'checkUpdate', id: q3, op: 'again', memo: '더 밝은 사진' }); assert.ok(r.ok);
assert.equal(sql.prepare(`SELECT "상태","답사진" FROM checks WHERE "번호" = ?`).get(q3)['상태'], '모아 둠');
// 관리페이지 list에 checks, 봇 list에는 정해 둔 칸만
r = await call({ action: 'list' }); assert.ok(r.checks && r.checks.length === 6, JSON.stringify(r.checks && r.checks.length));
r = await api(JSON.stringify({ action: 'list', key: 'bot-1', bot: 1 }), env, ctx); assert.ok(r.ok && r.checks && !('답사진' in r.checks[0]) && !('만든이' in r.checks[0]), JSON.stringify(r.checks && r.checks[0]));
// 다른 가게 링크로는 이 가게 질문에 답할 수 없음
sql.exec(`UPDATE checks SET "상태" = '보냄' WHERE "번호" = '${q3}'`);
r = await api(JSON.stringify({ action: 'checkAnswer', k: 'bbbbbbbbbbb2', no: q3, b: 'x' }), env, ctx); assert.ok(!r.ok);
// 1월 2일 전에는 AI를 깨우지 않음
assert.equal(woke.filter(w => /anthropic/.test(w.u)).length, 0);
console.log('모두 통과');
