// 사장님 확인 요청 (대표 2026-12-25 "다른팀에서 내용이 안맞거나 사장님 확인이 필요할 경우 카톡으로 확인 받을 내용을 보내서 입력하게 해야 해 그리고 반영")
// 흐름: 모아 둠(관리페이지·서비스팀) → 가게별로 묶어 하루 한 번 카톡(보냄) → 사장님이 내 가게에서 답(답 옴) → 반영함 / 팀에 넘김 → 반영함
// 자동으로 넣는 것: '맞아요'(그대로 둠) · 보기에서 고른 카드 전화·영업시간·쉬는날·주차. 글·사진·다른 칸은 대표가 보고 넣음.
// 답이 오기 전에는 아무것도 바꾸지 않음. 기한이 지나도 저절로 반영하거나 다시 보내지 않음(관리페이지 할 일에 뜸).
export const HOW = { yesno: '맞아요/달라요', pick: '고르기', text: '글로 적기', photo: '사진' };
export const FIELDS = { tel: '전화', hours: '영업시간', closed: '쉬는날', parking: '주차', intro: '소개', cat: '업종' }; // 내 가게 카드 칸
const AUTO = ['tel', 'hours', 'closed', 'parking']; // 고르기 답이면 바로 넣는 칸
export const TEAMS = ['가게나와', '지도등록', '홈페이지 업그레이드', '서비스 홍보', 'Google 계정관리', '쇼츠'];
const OPEN = ['보냄']; // 사장님이 답할 수 있는 상태
const J = (v, d) => { try { return JSON.parse(v); } catch (e) { return d; } };
const s = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n);
const err = error => ({ ok: false, error });
const rows = r => r.results.map(({ seq, ...o }) => o);
const eul = w => { w = String(w || ''); const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? '을' : '를'); };

// 넣기: 관리자 또는 서비스팀 봇 키(넣기만). 질문은 짧게.
export async function checkAdd(db, d, { now, insert }) {
  const f = d.fields || {}, id = s(f['접수번호'], 30);
  const a = await db.prepare('SELECT "접수번호","가게이름" FROM apply WHERE "접수번호" = ?').bind(id).first();
  if (!a) return err('그 가게가 없어요');
  const how = Object.hasOwn(HOW, f.how) ? f.how : '', q = s(f.q, 60);
  if (!how) return err('답 받는 방식을 골라 주세요');
  if (!q) return err('물을 내용을 적어 주세요');
  const opts = how === 'pick' || how === 'text' ? (Array.isArray(f.opts) ? f.opts : []).map(x => s(x, 40)).filter(Boolean).slice(0, how === 'pick' ? 5 : 3) : []; // 적기는 보기를 추천 답으로 보여 줌
  if (how === 'pick' && opts.length < 2) return err('보기를 두 개 이상 적어 주세요');
  const field = Object.hasOwn(FIELDS, f.field) ? f.field : '';
  const team = TEAMS.includes(f.team) ? f.team : '가게나와';
  const teamTodo = f.teamTodo && team !== '가게나와' ? team : '';
  const no = await insert(db, 'checks', '번호', 'CQ-', 4, { 접수번호: id, 팀: team, 질문: q, 설명: s(f.why, 80), 지금값: s(f.now, 80), 방식: how, 보기: JSON.stringify(opts),
    칸: field, 팀할일: teamTodo, 상태: '모아 둠', 기한: /^\d{4}-\d\d-\d\d$/.test(f.due || '') ? f.due : '', 만든시각: now(), 만든이: d.bot ? '서비스팀' : '대표' });
  return { ok: true, id: no };
}

// 가게별로 묶어 보내기: 모아 둔 질문을 한 번에. 같은 가게에 하루 한 번까지(카카오 '신청 한 번에 한 번' 원칙, 건당 비용).
export async function checkSend(db, d, { now, day, host, test }) {
  const id = s(d.id, 30);
  const a = await db.prepare('SELECT * FROM apply WHERE "접수번호" = ?').bind(id).first();
  if (!a) return err('그 가게가 없어요');
  if (!a['현황키']) return err('이 가게는 내 가게 링크가 없어요');
  const L = rows(await db.prepare(`SELECT * FROM checks WHERE "접수번호" = ? AND "상태" = '모아 둠' ORDER BY seq`).bind(id).all());
  if (!L.length) return err('보낼 질문이 없어요');
  const today = day();
  if (await db.prepare(`SELECT 1 AS x FROM checks WHERE "접수번호" = ? AND substr("보낸시각", 1, 10) = ?`).bind(id, today).first()) return err('오늘 이미 이 가게에 확인 카톡을 보냈어요. 내일 함께 보내 주세요');
  const t = now();
  await db.batch(L.map(c => db.prepare(`UPDATE checks SET "상태" = '보냄', "보낸시각" = ? WHERE "번호" = ? AND "상태" = '모아 둠'`).bind(t, c['번호'])));
  const due = L.map(c => c['기한']).filter(Boolean).sort()[0] || '';
  const url = (host || 'https://gagenawa.co.kr') + '/q/' + encodeURIComponent(a['현황키']);
  const kakao = `[가게나와]${test ? '(시험용)' : ''} ${a['가게이름']} 사장님, 가게 정보 ${L.length}가지만 확인해 주세요.\n누르고 고르시면 돼요. 1분이면 끝나요.${due ? '\n' + (+due.slice(5, 7)) + '월 ' + (+due.slice(8)) + '일까지 알려 주시면 고마워요.' : ''}\n\n▼ 확인하러 가기\n${url}`;
  return { ok: true, n: L.length, kakao, due, a, ids: L.map(c => c['번호']) };
}

// 사장님 화면에 보여 줄 것: 보낸 질문과 답한 질문(팀·칸·만든이 같은 안쪽 정보는 빼고)
export async function checksOut(db, id) {
  const L = rows(await db.prepare(`SELECT * FROM checks WHERE "접수번호" = ? AND "상태" IN ('보냄','답 옴','반영함','팀에 넘김') ORDER BY seq DESC LIMIT 20`).bind(id).all());
  return L.map(c => ({ no: c['번호'], q: c['질문'], why: c['설명'], now: c['지금값'], how: c['방식'], opts: J(c['보기'], []), open: OPEN.includes(c['상태']),
    answer: c['답'] ? (c['방식'] === 'photo' ? '사진을 보냈어요' : c['답']) : '', at: c['답시각'] || '', done: c['상태'] === '반영함' })).reverse();
}

// 사장님 답 (내 가게 링크로). 정해 둔 경우만 바로 반영하고 나머지는 대표·팀 몫.
export async function checkAnswer(db, a, d, { env, now, throttle, setCard, stash, queue, later, wake }) {
  const id = a['접수번호'], no = s(d.no, 12);
  const c = await db.prepare('SELECT * FROM checks WHERE "번호" = ? AND "접수번호" = ?').bind(no, id).first();
  if (!c) return err('그 질문을 찾지 못했어요');
  if (!OPEN.includes(c['상태'])) return err('이미 답해 주셨어요');
  if (!await throttle(db, 'cq' + id, 30)) return err('잠시 뒤 다시 시도해 주세요');
  const how = c['방식'], opts = J(c['보기'], []);
  let ans = '', pic = '', auto = '';
  if (how === 'yesno') {
    if (d.yes === true) { ans = '맞아요'; auto = 'same'; }
    else { ans = s(d.text, 200); if (!ans) return err('맞는 내용을 적어 주세요'); ans = '달라요: ' + ans; }
  } else if (how === 'pick') {
    const i = Number.isInteger(d.pick) ? d.pick : -1;
    if (i >= 0 && i < opts.length) { ans = opts[i]; if (AUTO.includes(c['칸'])) auto = 'card'; }
    else { ans = s(d.text, 200); if (!ans) return err('하나를 고르거나 맞는 내용을 적어 주세요'); ans = '직접 적음: ' + ans; }
  } else if (how === 'text') {
    ans = s(d.text, 500); if (!ans) return err('짧게라도 적어 주세요');
  } else if (how === 'photo') {
    const b = String(d.b || '');
    if (!b) return err('사진을 골라 주세요');
    if (b.length > 2500000) return err('사진이 너무 커요');
    const put = { root: 'HOME', id, store: a['가게이름'], name: '확인요청_' + no + '_' + Date.now() + '.jpg', b };
    const f = await stash(env, put, false); // 공개하지 않음. 대표가 보고 카드에 넣음
    pic = f.id; ans = '사진 1장';
    await db.prepare('UPDATE checks SET "답사진" = ? WHERE "번호" = ?').bind(pic, no).run();
    await queue(db, f, put, 'checks', no);
  }
  const t = now();
  let state = '답 옴', memo = '';
  if (auto === 'same') { state = c['팀할일'] ? '팀에 넘김' : '반영함'; memo = '맞다고 하셔서 그대로 둠'; }
  if (auto === 'card') { await setCard(db, a, FIELDS[c['칸']], ans); state = c['팀할일'] ? '팀에 넘김' : '반영함'; memo = '카드 ' + FIELDS[c['칸']] + '에 넣음 (자동)'; }
  const r = await db.prepare(`UPDATE checks SET "답" = ?, "답시각" = ?, "상태" = ?, "반영메모" = ? WHERE "번호" = ? AND "상태" = '보냄'`).bind(ans, t, state, memo, no).run();
  if (!r.meta.changes) return err('이미 답해 주셨어요');
  await later(db, 'mail', { subject: '사장님 확인 답: ' + a['가게이름'] + ' · ' + c['질문'], body: id + ' ' + no + '\n질문: ' + c['질문'] + '\n답: ' + ans + '\n처리: ' + (memo || '관리페이지에서 보고 반영해 주세요') + (c['팀할일'] ? '\n' + c['팀할일'] + ' 팀이 고칠 것' : '') });
  await wake({ 접수번호: id, 가게이름: a['가게이름'], 확인요청: no, 질문: c['질문'], 답: ans, 처리: memo || '대표 확인 필요', 팀: c['팀할일'] || '', 받은시각: t });
  return { ok: true, state, applied: !!memo, next: memo ? '고맙습니다. 바로 반영했어요.' : '고맙습니다. 가게나와가 확인하고 반영할게요.' };
}

// 관리자: 답을 보고 반영 / 팀이 반영했음 / 취소 / 다시 부탁(보냄으로 되돌려 사장님이 다시 답하게)
export async function checkUpdate(db, d, { now, setCard }) {
  const c = await db.prepare('SELECT * FROM checks WHERE "번호" = ?').bind(s(d.id, 12)).first();
  if (!c) return err('그 번호가 없어요');
  const st = c['상태'], t = now(), note = s(d.memo, 120);
  const set = (v, m) => db.prepare('UPDATE checks SET "상태" = ?, "반영메모" = ?, "반영시각" = ? WHERE "번호" = ? AND "상태" = ?').bind(v, m, t, c['번호'], st).run();
  if (d.op === 'apply') {
    if (st !== '답 옴') return err('답이 온 질문만 반영할 수 있어요');
    let m = note || '확인하고 반영함';
    if (d.toCard && c['칸'] && c['방식'] !== 'photo') {
      const v = s(d.value != null ? d.value : String(c['답']).replace(/^(달라요|직접 적음): /, ''), 120);
      if (!v) return err('넣을 값을 적어 주세요');
      const a = await db.prepare('SELECT * FROM apply WHERE "접수번호" = ?').bind(c['접수번호']).first();
      await setCard(db, a, FIELDS[c['칸']], v); m = '카드 ' + FIELDS[c['칸']] + '에 넣음: ' + v;
    }
    const r = await set(c['팀할일'] ? '팀에 넘김' : '반영함', m);
    return r.meta.changes ? { ok: true } : err('다른 곳에서 먼저 바뀌었어요');
  }
  if (d.op === 'teamDone') {
    if (st !== '팀에 넘김') return err('팀에 넘긴 질문만 표시할 수 있어요');
    const r = await set('반영함', (c['반영메모'] ? c['반영메모'] + ' · ' : '') + c['팀할일'] + ' 반영 확인' + (note ? ': ' + note : ''));
    return r.meta.changes ? { ok: true } : err('다른 곳에서 먼저 바뀌었어요');
  }
  if (d.op === 'cancel') {
    if (!['모아 둠', '보냄'].includes(st)) return err('답이 오기 전 질문만 취소할 수 있어요');
    const r = await set('취소', note || '취소');
    return r.meta.changes ? { ok: true } : err('다른 곳에서 먼저 바뀌었어요');
  }
  if (d.op === 'again') {
    if (st !== '답 옴') return err('답이 온 질문만 다시 부탁할 수 있어요');
    const r = await db.prepare(`UPDATE checks SET "상태" = '모아 둠', "답" = '', "답사진" = '', "답시각" = '', "보낸시각" = '', "반영메모" = ? WHERE "번호" = ? AND "상태" = '답 옴'`).bind('다시 부탁 ' + t + (note ? ': ' + note : ''), c['번호']).run();
    return r.meta.changes ? { ok: true } : err('다른 곳에서 먼저 바뀌었어요');
  }
  return err('알 수 없는 처리예요');
}
export const checkKakaoDone = (store, q, how) => ({ 요청내용: s(q, 23), 처리결과: how });
export { eul };
