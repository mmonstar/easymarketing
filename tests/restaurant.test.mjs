// 음식점 컨셉: 맛집 AI노트 칸·키워드 단계·검색용 표시 (대표 2026-12-26 "그럼 진행 해"). 실행: node tests/restaurant.test.mjs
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
import { storePage } from '../worker/store-page.js';
import { ladderOut } from '../worker/cards.js';
import { fromApply, ldType } from '../worker/store-page.js';
env.ADMIN_KEY = 'admin-test';
sql.exec(`INSERT INTO meta(k,v) VALUES('live','1');
INSERT INTO apply("접수번호","가게이름","휴대폰","상태","현황키","체험시작일","업종","동네") VALUES('GN-T-1','시험식당','01012345678','체험 중','aaaaaaaaaa11','2027-01-04','식당','운중동');`);
const at = s => { Date.now = () => Date.parse(s + '+09:00'); };
const own = d => api(JSON.stringify({ k: 'aaaaaaaaaa11', ...d }), env, ctx), admin = d => api(JSON.stringify({ key: 'admin-test', ...d }), env, ctx);
at('2027-01-20T10:00:00');
// 1 맛집 AI노트 칸: 저장 → 다듬어서 돌려줌(자랑 3개, 손님 6개까지, 메뉴 이야기는 메뉴와 글이 다 있을 때만)
const base = { cat: '식당', items: [{ n: '고기 김치찌개', p: '10000' }], hours: '월~토 11:00~20:00', closed: '일요일 쉼', tel: '031-000-0000', parking: '가게 앞 3대', intro: '고기를 듬뿍 넣어요' };
let r = await own({ action: 'cardSave', data: { ...base, pride: [{ t: '고기가 많아요', d: '200g' }, { t: '', d: '빈 제목은 빠짐' }, { t: '김치를 담가요' }, { t: '넷' }, { t: '다섯' }], guests: ['점심 혼밥', '점심 혼밥', '데이트', '회식', '가족', '단체', '아이', '주차'], story: { n: '고기 김치찌개', d: '단골이 많이 시켜요' } } });
assert.ok(r.ok, JSON.stringify(r));
assert.deepEqual(r.card.pride.map(x => x.t), ['고기가 많아요', '김치를 담가요', '넷']);
assert.equal(r.card.guests.length, 6); assert.equal(r.card.guests[0], '점심 혼밥'); assert.equal(new Set(r.card.guests).size, 6);
assert.deepEqual(r.card.story, { n: '고기 김치찌개', d: '단골이 많이 시켜요' });
// 맛집 AI노트 칸을 안 보낸 저장(한 칸 고치기)은 그 칸을 지우지 않음
r = await own({ action: 'cardSave', data: { ...base, parking: '주차 안 돼요' } });
assert.equal(r.card.pride.length, 3); assert.equal(r.card.parking, '주차 안 돼요');
// 비워서 보내면 비움, 글만 있는 메뉴 이야기는 저장 안 함
r = await own({ action: 'cardSave', data: { ...base, pride: [], guests: [], story: { n: '', d: '메뉴 없음' } } });
assert.deepEqual([r.card.pride, r.card.guests, r.card.story], [[], [], null]);
await own({ action: 'cardSave', data: { ...base, pride: [{ t: '고기가 많아요', d: '한 그릇에 200g' }], guests: ['점심 혼밥'], story: { n: '고기 김치찌개', d: '단골이 많이 시켜요' } } });
assert.equal((await admin({ action: 'list' })).mats.length, 1); // 관리페이지 가게 보기
// 2 손님 화면: 채운 칸만, 검색용 표시는 식당이면 Restaurant와 메뉴
const c = (await own({ action: 'cardGet' })).card, o = fromApply({ 가게이름: '시험식당', 동네: '운중동', 업종: '식당' }, null, null, c);
let html = await storePage(o, 'card', true, 'https://gagenawa.co.kr/store/x').text();
assert.match(html, /어떤 손님에게 어울리나요/); assert.match(html, /이 가게의 특징/); assert.match(html, /고기 김치찌개 이야기/); assert.match(html, /사장님이 알려 준 내용을 가게나와가 정리해요. 손님 후기가 아니에요./); assert.match(html, /지금까지 글 3개/); assert.match(html, /10,000원/);
const ld = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1].replace(/\\u003c/g, '<'))['@graph'][0];
assert.equal(ld['@type'], 'Restaurant'); assert.equal(ld.hasMenu.hasMenuSection.hasMenuItem[0].name, '고기 김치찌개'); assert.equal(ld.hasMenu.hasMenuSection.hasMenuItem[0].description, '단골이 많이 시켜요');
assert.equal(ld.makesOffer, undefined); assert.match(ld.description, /고기가 많아요: 한 그릇에 200g/); assert.equal(ld.keywords, '점심 혼밥');
html = await storePage(fromApply({ 가게이름: '빈칸식당', 업종: '식당' }, null, null, { cat: '식당' }), 'card', true, 'x').text();
assert.doesNotMatch(html, /어떤 손님에게 어울리나요|이 가게의 특징| 이야기</); // 빈 칸은 그리지 않음
assert.deepEqual(['식당', '분식', '카페·빵·디저트', '반찬·김치', '떡볶이', '장어구이', '미용실'].map(ldType), ['Restaurant', 'Restaurant', 'CafeOrCoffeeShop', 'LocalBusiness', 'Restaurant', 'Restaurant', 'LocalBusiness']);
html = await storePage({ n: '시험반찬', cat: '반찬·김치', it: [['두부조림', '', '6,000원']] }, 'card', true, 'x').text();
assert.match(html, /"@type":"LocalBusiness"/); assert.match(html, /makesOffer/); // 반찬가게는 그대로
// 3 키워드 단계: 최근 2주 4번 이상 확인해 절반 넘게 나오면 '자리 잡음'
const Q = (a, b, c) => [{ q: '운중동 고기 많은 김치찌개', ok: a, lv: '하위' }, { q: '운중동 점심 맛집', ok: b, lv: '중위' }, { q: '판교 맛집', ok: c, lv: '상위' }];
assert.equal(await ladderOut(DB, 'GN-T-1', '2027-01-07'), null);
for (const [d, q] of [['2027-01-08', Q(true, true, false)], ['2027-01-11', Q(true, false, false)], ['2027-01-14', Q(true, true, false)]]) assert.ok((await admin({ action: 'exposeAdd', fields: { 접수번호: 'GN-T-1', 확인일: d, AI: '1', 질문: q } })).ok);
let L = await ladderOut(DB, 'GN-T-1', '2027-01-07');
assert.deepEqual(L.qs.map(x => x.st), ['도전 중', '도전 중', '도전 중']); // 3번은 아직 모자람
assert.equal(L.qs[0].lv, '하위');
await admin({ action: 'exposeAdd', fields: { 접수번호: 'GN-T-1', 확인일: '2027-01-17', AI: '1', 질문: Q(true, false, false) } });
L = await ladderOut(DB, 'GN-T-1', '2027-01-07');
assert.deepEqual(L.qs.map(x => [x.hit, x.n, x.st]), [[4, 4, '자리 잡음'], [2, 4, '도전 중'], [0, 4, '도전 중']]); // 2/4는 절반이라 아직
// 질문을 바꾸면 새 질문은 그 뒤 확인만 셈 (이전과 섞지 않음)
await admin({ action: 'exposeAdd', fields: { 접수번호: 'GN-T-1', 확인일: '2027-01-20', AI: '1', 질문: [{ q: '운중동 주차되는 백반집', ok: true, lv: '하위' }, { q: '운중동 점심 맛집', ok: true, lv: '중위' }, { q: 'x', ok: true, lv: '아무거나' }] } });
L = await ladderOut(DB, 'GN-T-1', '2027-01-07');
assert.deepEqual(L.qs.map(x => [x.q, x.n, x.st]), [['운중동 주차되는 백반집', 1, '도전 중'], ['운중동 점심 맛집', 5, '자리 잡음'], ['x', 1, '도전 중']]);
assert.equal(L.qs[2].lv, ''); // 모르는 단계 이름은 버림
r = await own({ action: 'status' }); assert.equal(r.ladder.qs.length, 3);
console.log('모두 통과');
