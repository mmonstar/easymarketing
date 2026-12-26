import { alimOn, alimSend, weeklyVars } from './alimtalk.js';
import { isTest } from './pages.js';
// 고객관리 플랜 (대표 확정 2026-12-25): 4주 계획, 주간 리포트, 바꿀 문장 전과 후, 카드 확인·검색 공개 동의
// 리포트는 서버가 초안을 채우고 사람이 관리페이지에서 읽고 보냄. 숫자가 없으면 0이 아니라 '아직 세기 전'·'확인 중'.
import '../assets/cat-kit.js';
const CAT = globalThis.GN_CAT;
const s = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n);
const err = error => ({ ok: false, error });
const J = (v, d) => { try { const x = JSON.parse(v || ''); return x == null ? d : x; } catch (e) { return d; } };
const D = v => new Date(v + 'T00:00:00Z');
const ymd = t => new Date(t).toISOString().slice(0, 10);
const add = (v, n) => ymd(D(v).getTime() + n * 864e5);
const isDay = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) && !isNaN(D(v));
// 카드 방문 측정을 켜는 날 (처리방침 공지 7일 뒤). 이 날 전의 주는 '아직 세기 전'
// 측정 시작일은 한 곳(store-page.js MEASURE_DAY)에서만 정함
export { MEASURE_DAY as MEASURE_FROM } from './store-page.js';
import { MEASURE_DAY as MEASURE_FROM, COUNT_DAY } from './store-page.js';
export const REPORT_STATES = ['초안', '보낼 준비 됨', '확인 필요', '보냈어요'];
const CHANGE_STATES = ['제안', '바꾸지 않기', '바꿈', '취소'];
const BAN = ['혈관에 좋', '치매', '예방', '면역력', '항암', '완치', '1위', '최고', '유일한', '무조건', '보장', '극찬', '만족도', '다른 집'];
const FIELDS = { 소개: 'intro', 상품: 'items', 질문: 'qa', 영업시간: 'hours', 쉬는날: 'closed', 주차: 'parking' };
// 기본 4주 계획 (플랜 문서 '첫 한 달')
const WEEKS = [
  ['틀린 정보 찾기', '지도 네 곳과 AI 답을 확인하고 틀린 곳을 고치기 시작해요.', '대표 상품 3개와 사진 보내기'],
  ['AI에 알려 주기', 'AI가 모르는 내용을 내 가게 카드에 넣어요.', '카드 보고 두 가지 답하기'],
  ['손님 반응 보기', '카드를 본 사람과 전화 누름을 보고 소개글을 고쳐요.', '손님이 자주 묻는 질문 하나 알려 주기'],
  ['처음과 비교하기', '한 달 동안 달라진 점을 보여 드려요.', '계속 쓸지 답하기']
];
// 1주차 리포트 = 무료 시작일에서 4일 이상 지난 첫 월요일
export function firstMonday(start) { let t = D(start).getTime() + 4 * 864e5; while (new Date(t).getUTCDay() !== 1) t += 864e5; return ymd(t); }
export const weekOf = (start, monday) => 1 + Math.round((D(monday) - D(firstMonday(start))) / (7 * 864e5));
export function thisMonday(today) { let t = D(today).getTime(); while (new Date(t).getUTCDay() !== 1) t -= 864e5; return ymd(t); }

export async function planOut(db, a, today) {
  const start = a['체험시작일'];
  if (!isDay(start)) return null;
  const rows = (await db.prepare('SELECT * FROM plans WHERE "접수번호" = ? ORDER BY "주차"').bind(a['접수번호']).all()).results;
  const n = Math.max(4, ...rows.map(r => +r['주차'] || 0));
  const weeks = [];
  for (let i = 1; i <= n; i++) {
    const r = rows.find(x => +x['주차'] === i), d = WEEKS[i - 1] || ['', '', ''], from = add(start, (i - 1) * 7);
    weeks.push({ n: i, from, title: r ? r['제목'] : d[0], desc: r ? r['설명'] : d[1], owner: r ? r['사장님할일'] : d[2],
      state: today >= add(from, 7) ? 'done' : today >= from ? 'now' : 'next' });
  }
  const end = a['유료전환일'];
  return { start, end, ask: isDay(end) ? add(end, -3) : '', weeks, now: weeks.find(w => w.state === 'now') || null };
}
export async function consentOut(db, id) {
  const r = await db.prepare('SELECT * FROM consents WHERE "접수번호" = ?').bind(id).first();
  return { ok: r ? r['내용확인'] : '', pub: r ? r['공개동의'] : '' };
}
const changeRow = c => ({ id: c['번호'], f: c['칸'], now: c['지금'], next: c['바꿀문장'], why: c['이유'], fact: c['사실'] === '1', state: c['상태'], ownerOk: c['사장님확인'], at: c['제안일'], done: c['바꾼날'] });
export async function changesOut(db, id) {
  return (await db.prepare(`SELECT * FROM changes WHERE "접수번호" = ? AND "상태" <> '취소' ORDER BY seq`).bind(id).all()).results.map(changeRow);
}
export async function weeklyOut(db, id) {
  return (await db.prepare(`SELECT * FROM reports WHERE "접수번호" = ? AND "상태" = '보냈어요' ORDER BY "월요일"`).bind(id).all()).results
    .map(r => ({ id: r['번호'], week: +r['주차'], monday: r['월요일'], sent: r['보낸시각'], ...J(r['내용'], {}) }));
}

// 사장님: 카드 확인 두 가지 (내용이 맞아요 / 검색에 공개해도 돼요)
export async function consent(db, a, d, { now, throttle, later }) {
  const id = a['접수번호'], col = { ok: '내용확인', pub: '공개동의' }[d.which];
  if (!col) return err('다시 눌러 주세요');
  if (!await throttle(db, 'cs' + id, 30)) return err('잠시 뒤 다시 시도해 주세요');
  const v = d.v ? now() : '';
  await db.prepare(`INSERT INTO consents ("접수번호","${col}","최근수정") VALUES (?1, ?2, ?3) ON CONFLICT("접수번호") DO UPDATE SET "${col}" = ?2, "최근수정" = ?3`).bind(id, v, now()).run();
  await later(db, 'mail', { subject: (col === '공개동의' ? (v ? '검색 공개 동의: ' : '검색 공개 취소: ') : (v ? '카드 내용 확인: ' : '카드 내용 확인 취소: ')) + a['가게이름'], body: id + ' · 사장님이 내 가게 화면에서 눌렀어요.' });
  return { ok: true, consent: await consentOut(db, id) };
}
// 사장님: 바꿀 문장에 '이 문장은 바꾸지 마세요'(no) 또는 사실이 든 문장에 '맞아요, 바꿔 주세요'(yes)
export async function changeAnswer(db, a, d, { now, throttle, later }) {
  const id = a['접수번호'];
  if (!await throttle(db, 'ch' + id, 30)) return err('잠시 뒤 다시 시도해 주세요');
  const c = await db.prepare(`SELECT * FROM changes WHERE "번호" = ? AND "접수번호" = ? AND "상태" = '제안'`).bind(String(d.id), id).first();
  if (!c) return err('이미 처리된 문장이에요');
  if (d.v === 'no') await db.prepare(`UPDATE changes SET "상태" = '바꾸지 않기', "최근수정" = ? WHERE "번호" = ?`).bind(now(), c['번호']).run();
  else if (d.v === 'yes') await db.prepare(`UPDATE changes SET "사장님확인" = ?, "최근수정" = ? WHERE "번호" = ?`).bind(now(), now(), c['번호']).run();
  else return err('다시 눌러 주세요');
  await later(db, 'mail', { subject: (d.v === 'no' ? '바꿀 문장 거절: ' : '바꿀 문장 확인: ') + a['가게이름'], body: id + '\n지금: ' + c['지금'] + '\n바꿀 문장: ' + c['바꿀문장'] });
  return { ok: true, changes: await changesOut(db, id) };
}

// 관리자: 계획 고치기 (주차마다 제목·설명·사장님 할 일)
export async function planSet(db, d, now) {
  const id = String(d.id), L = Array.isArray(d.weeks) ? d.weeks.slice(0, 12) : [];
  if (!await db.prepare('SELECT 1 AS x FROM apply WHERE "접수번호" = ?').bind(id).first()) return err('접수번호가 없어요');
  await db.batch(L.filter(w => +w.n >= 1).map(w => db.prepare(`INSERT INTO plans ("접수번호","주차","제목","설명","사장님할일","최근수정") VALUES (?1,?2,?3,?4,?5,?6)
    ON CONFLICT("접수번호","주차") DO UPDATE SET "제목" = ?3, "설명" = ?4, "사장님할일" = ?5, "최근수정" = ?6`).bind(id, +w.n, s(w.title, 40), s(w.desc, 200), s(w.owner, 80), now())));
  return { ok: true };
}
// 업종 정하기: 사장님 카드 → 찾은 정보 → 가입 값
async function catOf(db, a) {
  const [c, f] = await db.batch([db.prepare('SELECT "업종","상품","소개","영업시간","쉬는날","주차" FROM cards WHERE "접수번호" = ?').bind(a['접수번호']), db.prepare('SELECT "업종","상품","소개" FROM founds WHERE "접수번호" = ?').bind(a['접수번호'])]);
  const card = c.results[0] || {}, found = f.results[0] || {};
  return { g: CAT.of(card['업종'], found['업종'], a['업종']), card, found, items: [...J(card['상품'], []), ...J(found['상품'], [])] };
}
// 관리자: 바꿀 문장 넣기. 다른 업종 단어가 있으면 force 없이는 저장하지 않음
export async function changeAdd(db, d, now) {
  const f = d.fields || {}, id = String(f['접수번호'] || '');
  const a = await db.prepare('SELECT * FROM apply WHERE "접수번호" = ?').bind(id).first();
  if (!a) return err('접수번호가 없어요');
  if (!Object.hasOwn(FIELDS, f['칸'])) return err('칸을 골라 주세요');
  const next = s(f['바꿀문장'], 200); if (!next) return err('바꿀 문장이 비었어요');
  // 문구 틀 검수표(서비스 홍보 v2) 3·4·5·11번: 효능·과장·비방 말과 채우지 않은 { }는 저장하지 않음 (force로도 못 넘김)
  const ban = BAN.filter(w => next.includes(w));
  if (/[{}]/.test(next)) return err('채우지 않은 { }가 남아 있어요');
  if (ban.length) return { ok: false, ban, error: '쓰지 않는 말이 있어요: ' + ban.join(', ') };
  const { g, card, found, items } = await catOf(db, a);
  const bad = CAT.lint(next, g, items);
  if (bad.length && !d.force) return { ok: false, lint: bad, cat: g.name || '모름', error: `'${g.name || '업종 모름'}' 가게에 다른 업종 단어(${bad.join(', ')})가 있어요` };
  // 같은 칸은 바꾼 뒤 2주 동안 그대로 둠 (틀린 정보 고치기는 force로)
  const hold = await db.prepare(`SELECT "바꾼날" FROM changes WHERE "접수번호" = ? AND "칸" = ? AND "상태" = '바꿈' AND "바꾼날" > ? ORDER BY seq DESC LIMIT 1`).bind(id, f['칸'], add(now().slice(0, 10), -14)).first();
  if (hold && !d.force) return { ok: false, hold: hold['바꾼날'], error: `이 칸은 ${hold['바꾼날']}에 바꿨어요. 2주 동안 그대로 두기로 했어요 (틀린 정보면 그래도 넣기)` };
  const cur = s(f['지금'], 200) || s(f['칸'] === '소개' ? (card['소개'] || found['소개']) : card[f['칸']] || '', 200);
  // 영업시간·가격·메뉴·원산지 같은 사실이 들어가면 사장님 확인 뒤에만 바꿈
  const fact = f['사실'] != null ? (f['사실'] ? '1' : '') : (/\d|원|산|시|국산|수입|가격|메뉴/.test(next) || ['상품', '영업시간', '쉬는날', '주차'].includes(f['칸']) ? '1' : '');
  const r = await db.batch([db.prepare(`INSERT INTO changes ("접수번호","가게이름","칸","지금","바꿀문장","이유","사실","상태","제안일","최근수정") VALUES (?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, a['가게이름'], f['칸'], cur, next, s(f['이유'], 200), fact, '제안', now(), now()),
    db.prepare(`UPDATE changes SET "번호" = 'CH-' || printf('%04d', seq) WHERE seq = last_insert_rowid() RETURNING "번호" AS id`)]);
  return { ok: true, id: r[1].results[0].id, lint: bad, fact: !!fact };
}
// 관리자: 바꾼 뒤 '바꿈' (사장님이 거절했거나 사실인데 확인 전이면 막음). 소개 칸은 카드에도 반영
export async function changeUpdate(db, d, now) {
  const c = await db.prepare('SELECT * FROM changes WHERE "번호" = ?').bind(String(d.id)).first();
  if (!c) return err('그 번호가 없어요');
  const st = d.state; if (!CHANGE_STATES.includes(st)) return err('상태 값 오류');
  if (st === '바꿈') {
    if (c['상태'] === '바꾸지 않기') return err('사장님이 바꾸지 말라고 한 문장이에요');
    if (c['사실'] === '1' && !c['사장님확인']) return err('사실이 들어간 문장이라 사장님 확인 뒤에 바꿀 수 있어요');
    // 말투·순서만 바꾸는 문장도 리포트로 '지금'과 '바꿀 문장'을 먼저 보여 드린 뒤에 (문구 틀 v2 '바로 공개해도 되나')
    if (c['사실'] !== '1' && !c['사장님확인'] && !d.force && !await db.prepare(`SELECT 1 AS x FROM reports WHERE "접수번호" = ? AND "상태" = '보냈어요' AND instr("내용", ?) > 0`).bind(c['접수번호'], '"change":"' + c['번호'] + '"').first())
      return err('아직 리포트로 사장님께 보여 드리기 전이에요');
    if (c['칸'] === '소개') await db.prepare(`INSERT INTO cards ("접수번호","가게이름","소개","최근수정") VALUES (?1,?2,?3,?4) ON CONFLICT("접수번호") DO UPDATE SET "소개" = ?3, "최근수정" = ?4`).bind(c['접수번호'], c['가게이름'], c['바꿀문장'].slice(0, 120), now()).run();
  }
  await db.prepare(`UPDATE changes SET "상태" = ?, "바꾼날" = ?, "최근수정" = ? WHERE "번호" = ?`).bind(st, st === '바꿈' ? now().slice(0, 10) : c['바꾼날'], now(), c['번호']).run();
  return { ok: true };
}

// 첫 줄: 실제 통화가 아니라 단추를 누른 수. 0·빈 칸은 빼고, 모두 없으면 첫 줄 없음. 숫자는 서버가 셌든 사람이 GA 값을 넣었든 같은 문장. 지난주와 비교하는 말은 넣지 않음
export const reachOf = v => { const rc = v ? [['전화', v.call], ['길찾기', v.way], ['주문', v.order], ['홈페이지', v.site]].filter(x => x[1] > 0) : []; return rc.length ? '손님이 카드에서 ' + rc.map(x => x[0] + ' ' + x[1] + '번').join(', ') + ' 눌렀어요' : ''; };
const headOf = (v, base) => { const t = [reachOf(v), base].filter(Boolean).join('. '); return t ? t + '.' : ''; };
// 리포트 초안 채우기
export async function draft(db, a, monday, today) {
  const id = a['접수번호'], start = a['체험시작일'];
  if (!isDay(start)) return err('무료 시작일이 없어요');
  if (monday < firstMonday(start)) return err('아직 첫 리포트 전이에요 (' + firstMonday(start) + ')');
  const week = weekOf(start, monday), from = add(monday, -9), to = add(monday, -3), prevFrom = add(from, -7);
  const q = (sql, ...v) => db.prepare(sql).bind(...v);
  const [tasks, ex, ch] = (await db.batch([q('SELECT * FROM tasks WHERE "접수번호" = ? ORDER BY seq', id), q('SELECT * FROM exposes WHERE "접수번호" = ? AND "확인일" >= ? AND "확인일" <= ? ORDER BY seq', id, prevFrom, to),
    q(`SELECT * FROM changes WHERE "접수번호" = ? AND "상태" IN ('제안','바꿈') ORDER BY seq`, id)])).map(r => r.results);
  // 한 일: 지난 월요일~어제 끝난 작업, 바꾼 문장 / 기다리는 일: 사장님 확인·자료 받는 중
  const last = add(monday, -7), name = t => t['제목'] ? t['종류'] + ' ' + t['제목'] : t['종류'];
  const done = [
    ...tasks.filter(t => t['완료일'] >= last && t['완료일'] < monday).map(t => ({ t: name(t) + '을 끝냈어요', sub: s(t['메모'], 80) })),
    ...ch.filter(c => c['상태'] === '바꿈' && c['바꾼날'] >= last && c['바꾼날'] < monday).map(c => ({ t: '카드 ' + c['칸'] + '을 바꿨어요', sub: '“' + c['지금'] + '” → “' + c['바꿀문장'] + '”' })),
    ...tasks.filter(t => !t['완료일'] && ['자료 받는 중', '사장님 확인'].includes(t['단계'])).map(t => ({ t: name(t), sub: t['단계'] === '사장님 확인' ? '사장님 확인을 기다리고 있어요' : '자료를 기다리고 있어요', wait: true }))
  ];
  // AI: 이번 주(토~금) 확인 결과를 질문마다 모음. 확인이 없으면 null
  const pack = L => { if (!L.length) return null; const m = new Map(); for (const e of L) for (const x of J(e['질문'], [])) { const o = m.get(x.q) || { q: x.q, hit: 0, n: 0 }; o.n++; if (x.ok) o.hit++; m.set(x.q, o); }
    const qs = [...m.values()]; return { qs, hit: qs.filter(x => x.hit).length, of: qs.length || 5, checks: L.length }; };
  const cur = pack(ex.filter(e => e['확인일'] >= from)), prev = pack(ex.filter(e => e['확인일'] < from));
  const ai = cur ? { ...cur, prev: prev ? prev.hit : null } : null;
  // 방문: 측정 시작 전이거나 7일을 다 못 센 주는 'before', 그 뒤는 숫자를 넣을 때까지 'pending'
  const visits = { state: from >= MEASURE_FROM ? 'pending' : 'before', from, to, view: null, call: null, way: null, order: null, site: null }; // order=주문 단추(store_order), site=홈페이지 단추(store_site). 따로 셈
  // 카드에서 누른 수(evs, 우리 서버가 셈)로 자동 채움 (대표 12-26 차별화 전략: 리포트 첫 줄을 손님 연락 수로). 하나도 없으면 빈 칸 그대로('확인 필요'), 0명으로 적지 않음
  // 서버 숫자가 7일을 다 못 채운 주(1/11 리포트)는 자동으로 채우지 않고 GA 숫자를 넣음
  if (visits.state === 'pending' && from >= COUNT_DAY) {
    const ev = (await db.prepare('SELECT "종류" AS k, sum(n) AS n FROM evs WHERE "접수번호" = ? AND "날" >= ? AND "날" <= ? GROUP BY "종류"').bind(id, from, to).all()).results;
    const m = Object.fromEntries(ev.map(x => [x.k, +x.n || 0]));
    // view(본 사람 수)는 GA 사람 수로만 채움. 연 횟수는 opens에 따로 (플랜 스레드 12-26: 사람 수가 부풀지 않게)
    if (ev.length) Object.assign(visits, { call: m['전화'] || 0, way: m['길찾기'] || 0, order: m['주문'] || 0, site: m['홈페이지'] || 0, opens: m['열어 봄'] || 0, auto: 1 });
  }
  const p = await planOut(db, a, monday), w = p && p.weeks.find(x => x.n === week + 1);
  const ch0 = ch.find(c => c['상태'] === '제안');
  const next = ch0 ? { change: ch0['번호'], why: s(ch0['이유'], 120), now: ch0['지금'], text: ch0['바꿀문장'], f: ch0['칸'] } : { text: w ? w.title + ': ' + w.desc : '' };
  const cw = p && p.weeks.find(x => x.n === week);
  const owner = { t: cw ? cw.owner : '' };
  // 실제 통화가 아니라 단추를 누른 수. 0인 것은 빼고, 모두 0이면 첫 줄에 넣지 않음(숫자 칸에는 0)
  const base = [done.filter(x => !x.wait).length ? '이번 주 ' + done.filter(x => !x.wait).length + '가지를 했어요' : '', ai ? 'AI 질문 ' + ai.of + '개 중 ' + ai.hit + '개에 나왔어요' : ''].filter(Boolean).join('. ');
  const headline = headOf(visits, base);
  const body = { week, monday, from, to, headline, base, done, ai, visits, next, owner };
  return { ok: true, body, state: need(body) };
}
// 숫자가 빈 칸이 있으면 '확인 필요' (방문 측정 전 주는 괜찮음)
const need = b => (!b.ai || (b.visits && b.visits.state === 'pending' && b.visits.view == null)) ? '확인 필요' : '보낼 준비 됨';
export function kakao(a, b, host) {
  const md = v => +v.slice(5, 7) + '월 ' + +v.slice(8) + '일';
  return `[가게나와]${b.test ? '(시험용)' : ''} ${a['가게이름']} ${md(b.monday)} 소식이 도착했어요.\n${b.week}주차에 한 일과 결과, 다음 주 계획을 내 가게에서 볼 수 있어요.\n\n▼ 내 가게에서 보기\n${host || 'https://gagenawa.co.kr'}/me/`; // 주소는 맨 아래 한 줄 띄우고 주소만
}
export async function reportMake(db, d, { now, day, host }) {
  const a = await db.prepare('SELECT * FROM apply WHERE "접수번호" = ?').bind(String(d.id)).first();
  if (!a) return err('접수번호가 없어요');
  const monday = isDay(d.monday) ? d.monday : thisMonday(day());
  const old = await db.prepare('SELECT * FROM reports WHERE "접수번호" = ? AND "월요일" = ?').bind(a['접수번호'], monday).first();
  if (old && old['상태'] === '보냈어요') return err('이미 보낸 리포트예요');
  const r = await draft(db, a, monday, day()); if (!r.ok) return r;
  if (await isTest(db, a['접수번호'])) r.body.test = 1; // 시험 가게: 리포트·카톡에 '시험용', 숫자를 고객 성과로 쓰지 않음
  if (old) { // 다시 채울 때 사람이 넣은 방문 숫자·사장님 할 일·머리말은 그대로
    const o = J(old['내용'], {});
    if (o.visits && o.visits.view != null) r.body.visits = o.visits.auto ? { ...r.body.visits, view: o.visits.view, prevView: o.visits.prevView } : o.visits; // 사람이 넣은 본 사람 수는 지키고, 누른 수는 새로 셈
    if (o.owner && o.owner.t) r.body.owner = o.owner;
    if (o.headline && o.edited) { r.body.headline = o.headline; r.body.edited = 1; }
    await db.prepare('UPDATE reports SET "주차" = ?, "내용" = ?, "카톡" = ?, "상태" = ?, "최근수정" = ? WHERE "번호" = ?').bind(r.body.week, JSON.stringify(r.body), kakao(a, r.body, host), need(r.body), now(), old['번호']).run();
    return { ok: true, id: old['번호'], body: r.body, state: need(r.body) };
  }
  const x = await db.batch([db.prepare('INSERT INTO reports ("접수번호","가게이름","주차","월요일","상태","내용","카톡","만든시각","최근수정") VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(a['접수번호'], a['가게이름'], r.body.week, monday, r.state, JSON.stringify(r.body), kakao(a, r.body, host), now(), now()),
    db.prepare(`UPDATE reports SET "번호" = 'RP-' || printf('%04d', seq) WHERE seq = last_insert_rowid() RETURNING "번호" AS id`)]);
  return { ok: true, id: x[1].results[0].id, body: r.body, state: r.state };
}
// 관리자: 사람이 고친 내용 저장 (방문 숫자, 머리말, 사장님 할 일, 한 일)
export async function reportSave(db, d, { now, host }) {
  const r = await db.prepare('SELECT * FROM reports WHERE "번호" = ?').bind(String(d.id)).first();
  if (!r) return err('그 리포트가 없어요');
  if (r['상태'] === '보냈어요') return err('이미 보낸 리포트예요');
  const b = J(r['내용'], {}), f = d.fields || {}, n = v => v === '' || v == null ? null : Math.max(0, Math.round(+v)) || (+v === 0 ? 0 : null);
  if (f.visits) for (const k of ['view', 'call', 'way', 'order', 'site', 'prevView']) if (k in f.visits) { b.visits[k] = n(f.visits[k]); if (k !== 'view' && k !== 'prevView') delete b.visits.auto; }
  if (f.visits && !b.edited && b.base != null && f.headline == null) b.headline = headOf(b.visits, b.base); // 사람이 넣은 GA 숫자로도 첫 줄을 만듦
  if (f.headline != null) { b.headline = s(f.headline, 120); b.edited = 1; }
  if (f.owner != null) b.owner = { t: s(f.owner, 80) };
  if (Array.isArray(f.done)) b.done = f.done.slice(0, 8).map(x => ({ t: s(x.t, 60), sub: s(x.sub, 100), wait: !!x.wait })).filter(x => x.t);
  const a = await db.prepare('SELECT * FROM apply WHERE "접수번호" = ?').bind(r['접수번호']).first();
  await db.prepare('UPDATE reports SET "내용" = ?, "카톡" = ?, "상태" = ?, "최근수정" = ? WHERE "번호" = ?').bind(JSON.stringify(b), kakao(a, b, host), need(b), now(), r['번호']).run();
  return { ok: true, body: b, state: need(b) };
}
// 관리자: 읽고 보내기. 숫자가 빈 리포트는 force 없이 멈춤. 보내면 '내 가게'에 보이고 보낸 내역에 남음
export async function reportSend(db, d, { now, insertSent, env }) {
  const r = await db.prepare('SELECT * FROM reports WHERE "번호" = ?').bind(String(d.id)).first();
  if (!r) return err('그 리포트가 없어요');
  if (r['상태'] === '보냈어요') return err('이미 보냈어요');
  const b = J(r['내용'], {});
  if (need(b) === '확인 필요' && !d.force) return { ok: false, need: true, error: !b.ai ? '이번 주 AI 확인 결과가 없어요' : '방문 숫자가 비어 있어요. 숫자를 넣거나 \'확인 중\'으로 보내기를 눌러 주세요' };
  // 알림톡이 켜져 있으면(심사·충전·대표 확인 뒤) 관리자가 읽고 누른 이때 자동으로 보냄. 꺼져 있거나 d.copy면 예전처럼 복사
  let alim = false;
  if (env && !d.copy && await alimOn(env, 'weekly')) {
    const a = await db.prepare('SELECT * FROM apply WHERE "접수번호" = ?').bind(r['접수번호']).first();
    const v = weeklyVars(a, b); if (b.test) v.가게이름 = '(시험) ' + v.가게이름;
    const s = await alimSend(env, { kind: 'weekly', a, vars: v, ref: r['번호'], insertSent });
    if (!s.ok) return { ok: false, alimFail: true, error: s.error + '. 카톡 글을 복사해서 보낼 수도 있어요' };
    alim = true;
  }
  await db.prepare(`UPDATE reports SET "상태" = '보냈어요', "보낸시각" = ?, "최근수정" = ? WHERE "번호" = ?`).bind(now(), now(), r['번호']).run();
  if (!alim) await insertSent({ 접수번호: r['접수번호'], 가게이름: r['가게이름'], 종류: '주간 리포트 카톡', 내용: r['카톡'] });
  return { ok: true, kakao: r['카톡'], alim };
}
// 관리자: 이번 주 월요일 리포트 목록 (무료 중이거나 이용 중인 가게)
export async function reportList(db, d, { day }) {
  const monday = isDay(d.monday) ? d.monday : thisMonday(day());
  const [ap, rp] = await db.batch([db.prepare(`SELECT * FROM apply WHERE "상태" IN ('체험 중','유료') AND "체험시작일" <> '' ORDER BY seq`), db.prepare('SELECT * FROM reports WHERE "월요일" = ?').bind(monday)]);
  const L = ap.results.filter(a => isDay(a['체험시작일']) && monday >= firstMonday(a['체험시작일'])).map(a => {
    const r = rp.results.find(x => x['접수번호'] === a['접수번호']);
    return { id: a['접수번호'], store: a['가게이름'], week: weekOf(a['체험시작일'], monday), report: r ? { id: r['번호'], state: r['상태'], body: J(r['내용'], {}), kakao: r['카톡'], sent: r['보낸시각'] } : null };
  });
  return { ok: true, monday, list: L, measureFrom: MEASURE_FROM };
}
