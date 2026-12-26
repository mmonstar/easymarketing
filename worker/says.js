// 손님 한마디(대표 12-26 19:10 '리뷰까지 넣어서 한번에 올려'): 가게 안 큐알(/h/번호)로 손님이 직접 남기는 글.
// 지킬 것: 이름·연락처·접속 주소는 받지도 저장하지도 않음. 혜택을 받고 쓴 글은 맨 앞에 밝힘(공정위 안내서). 나쁜 평이라는 까닭으로 내리지 않음(HIDE의 네 가지 까닭만).
// 다른 곳(네이버·카카오맵·구글)의 후기는 옮겨 적지 않고 링크만. 별점과 검색용 별점 표시(Review·AggregateRating)는 넣지 않음(구글 안내: 가게가 관리하는 자기 후기는 대상이 아님)
// 표 says: 번호(SY-0001), 접수번호, 날짜, 메뉴, 고른말(JSON), 글, 혜택('받음'·''), 상태(확인 전·공개·내림), 까닭, 답, 답상태(''·확인 전·공개), 받은시각, 공개시각
const s = (v, n = 200) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const arr = v => { try { const x = JSON.parse(v || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
const err = error => ({ ok: false, error });
export const HIDE = ['욕설', '개인정보', '다른 가게나 광고', '같은 글 반복'];
// 직접 쓰는 한마디를 받기 시작하는 때: 처리방침 안내 7일 뒤. 그 전에는 메뉴와 고른 말만(사람과 이어지지 않음). meta says_text_from('YYYY-MM-DD HH:MM')으로 바꿀 수 있음
export const TEXT_FROM = '2027-01-03 00:10';
const textFrom = async db => ((await db.prepare("SELECT v FROM meta WHERE k = 'says_text_from'").first()) || {}).v || TEXT_FROM;

// 고를 말: 업종에 맞게, 좋은 말과 아쉬운 말을 함께. b: 아쉬운 말
const g = (good, bad) => [...good.map(t => ({ t })), ...bad.map(t => ({ t, b: 1 }))];
const SETS = {
  cafe: { q: '무엇을 드셨나요?', ex: '예: 창가 자리가 조용해서 오래 있었어요.', tags: g(['음료가 맛있어요', '디저트가 맛있어요', '조용해요', '오래 있기 편해요'], ['오래 기다렸어요', '시끄러워요', '자리가 좁아요']) },
  banchan: { q: '무엇을 사셨나요?', ex: '예: 멸치볶음이 짜지 않아서 아이도 잘 먹어요.', tags: g(['간이 맞아요', '재료가 신선해요', '종류가 많아요', '양이 많아요'], ['간이 세요', '종류가 적어요', '찾는 것이 없었어요']) },
  snack: { q: '무엇을 드셨나요?', ex: '예: 포장해 갔는데 집에서도 따뜻했어요.', tags: g(['양이 많아요', '간이 맞아요', '금방 나와요', '포장하기 편해요'], ['오래 기다렸어요', '간이 세요', '자리가 좁아요']) },
  food: { q: '무엇을 드셨나요?', ex: '예: 혼자 갔는데 편하게 먹고 왔어요.', tags: g(['양이 많아요', '간이 맞아요', '재료가 신선해요', '금방 나와요', '혼자 먹기 편해요'], ['오래 기다렸어요', '간이 세요', '자리가 좁아요']) }
};
export const kindOf = cat => { const c = String(cat || ''); return /반찬|도시락/.test(c) ? 'banchan' : /카페|커피|베이커리|빵|디저트/.test(c) ? 'cafe' : /분식|김밥|떡볶이/.test(c) ? 'snack' : 'food'; };
const BAD = new Set(Object.values(SETS).flatMap(x => x.tags.filter(t => t.b).map(t => t.t)));
// 전화번호·메일·주민번호처럼 보이는 글은 관리페이지에 먼저 표시
export const looksPrivate = t => /(\d[\s.-]?){8,}|[\w.+-]+@[\w-]+\.\w+/.test(String(t || ''));

// /h/번호 → 가게. 해지한 가게와 노트가 없는 가게는 열리지 않음
async function shop(db, n) {
  if (!/^\d{1,6}$/.test(String(n || '')) || !+n) return null;
  return db.prepare(`SELECT a."접수번호" AS id, a."가게이름" AS name, a."업종" AS cat, a."대표상품" AS goods, c."업종" AS ccat, c."상품" AS items FROM tasks t JOIN apply a ON a."접수번호" = t."접수번호" LEFT JOIN cards c ON c."접수번호" = a."접수번호"
    WHERE t."접수번호" LIKE ?1 AND t."종류" IN ('내 가게 카드', '기본 홈페이지') AND instr(t."결과물링크", '/store/') > 0 AND COALESCE(a."상태", '') <> '해지' ORDER BY t.seq LIMIT 1`).bind('%-' + String(+n).padStart(3, '0')).first();
}
const menuOf = a => { const L = arr(a.items).map(x => s(x && x.n, 30)).filter(Boolean); return (L.length ? L : String(a.goods || '').split(',').map(x => s(x, 30)).filter(Boolean)).slice(0, 8); };

// 손님 화면에 보일 것: 가게 이름, 메뉴, 고를 말
export async function sayInfo(db, d, { now }) {
  const a = await shop(db, d.n); if (!a) return err('가게를 찾지 못했어요. 큐알을 다시 찍어 주세요');
  const S = SETS[kindOf(a.ccat || a.cat)];
  return { ok: true, name: a.name, menu: menuOf(a), q: S.q, ex: S.ex, tags: S.tags.map(t => t.t), text: now() >= await textFrom(db) };
}
export async function sayPost(db, d, { now, insert, throttle, later }) {
  if (d.hp) return { ok: true };
  const a = await shop(db, d.n); if (!a) return err('가게를 찾지 못했어요. 큐알을 다시 찍어 주세요');
  const S = SETS[kindOf(a.ccat || a.cat)], menu = menuOf(a).includes(d.menu) ? d.menu : '', tags = S.tags.map(t => t.t).filter(t => Array.isArray(d.tags) && d.tags.includes(t));
  const text = now() >= await textFrom(db) ? s(d.text, 100) : '';
  if (!tags.length && text.length < 2) return err('기억나는 점을 하나 골라 주세요');
  // 도배 막기: 가게별 횟수만 셈(누가 썼는지는 모름)
  if (!await throttle(db, 'sy' + a.id, 30) || !await throttle(db, 'syall', 300)) return err('지금은 글이 많이 들어오고 있어요. 10분 뒤에 다시 남겨 주세요');
  // 직접 쓴 글이 있으면 욕설·개인정보를 확인한 뒤 공개. 고른 말만 있으면 바로 셈
  await insert(db, 'says', '번호', 'SY-', 4, { 접수번호: a.id, 날짜: now().slice(0, 10), 메뉴: menu, 고른말: JSON.stringify(tags), 글: text, 혜택: d.perk ? '받음' : '', 상태: text ? '확인 전' : '공개', 받은시각: now(), 공개시각: text ? '' : now() });
  if (text && await throttle(db, 'sym' + a.id, 1)) await later(db, 'mail', { subject: '손님 한마디: ' + a.name, body: a.id + '\n손님이 한마디를 남겼어요.\n\n관리페이지 할 일에서 읽고 공개해 주세요. 욕설이나 개인정보가 아니면 아쉬운 말도 그대로 공개해요.' });
  return { ok: true, wait: !!text };
}

const row = r => ({ no: r['번호'], date: r['날짜'], menu: r['메뉴'], tags: arr(r['고른말']), text: r['글'], perk: !!r['혜택'], reply: r['답상태'] === '공개' ? r['답'] : '' });
// 노트에 보일 것: 공개한 것만. 고른 말은 사람 수, 글은 최근 것 먼저. 아쉬운 말도 같은 규칙으로
export async function saysOut(db, id) {
  const L = (await db.prepare(`SELECT * FROM says WHERE "접수번호" = ? AND "상태" = '공개' ORDER BY seq DESC LIMIT 1000`).bind(id).all()).results.map(row), m = new Map();
  for (const x of L) for (const t of x.tags) m.set(t, (m.get(t) || 0) + 1);
  return { n: L.length, perk: L.filter(x => x.perk).length, tags: [...m].sort((a, b) => b[1] - a[1]), list: L.filter(x => x.text).slice(0, 50) };
}
// 내 가게: 이번 주 수, 답을 기다리는 글, 가장 많은 말
export async function saysMine(db, id, from) {
  const all = (await db.prepare(`SELECT * FROM says WHERE "접수번호" = ? AND "상태" <> '내림' ORDER BY seq DESC LIMIT 1000`).bind(id).all()).results, o = await saysOut(db, id);
  return { n: o.n, week: all.filter(r => r['상태'] === '공개' && r['날짜'] >= from).length, wait: all.filter(r => r['상태'] === '확인 전').length, tags: o.tags.slice(0, 6), top: (o.tags.find(t => !BAD.has(t[0]) && t[1] >= 3) || [])[0] || '',
    list: all.filter(r => r['상태'] === '공개' && r['글']).slice(0, 20).map(r => ({ ...row(r), reply: r['답'], rs: r['답상태'] })) };
}
// 사장님 답: 관리페이지에서 확인한 뒤 공개
export async function sayReply(db, id, d, { now, later, store }) {
  const text = s(d.text, 150); if (text.length < 2) return err('답을 적어 주세요');
  const r = await db.prepare(`UPDATE says SET "답" = ?, "답상태" = '확인 전' WHERE "번호" = ? AND "접수번호" = ? AND "상태" = '공개' AND "글" <> ''`).bind(text, s(d.no, 20), id).run();
  if (!r.meta.changes) return err('그 글을 찾지 못했어요');
  await later(db, 'mail', { subject: '손님 한마디에 답: ' + store, body: id + '\n' + text + '\n\n관리페이지 할 일에서 확인하고 올려 주세요.' });
  return { ok: true };
}
// 관리자: 글 공개(pub)·내리기(hide, 까닭 네 가지만)·지우기(del, 쓴 손님이 부탁했을 때), 답 올리기(reply)·답 안 올리기(noreply)
export async function saySet(db, d, now) {
  const no = s(d.no, 20), run = (q, ...a) => db.prepare(q).bind(...a, no).run();
  let r;
  if (d.op === 'pub') r = await run(`UPDATE says SET "상태" = '공개', "까닭" = '', "공개시각" = ? WHERE "번호" = ?`, now);
  else if (d.op === 'hide') { if (!HIDE.includes(d.why)) return err('내리는 까닭을 골라 주세요. 아쉬운 평이라는 까닭으로는 내리지 않아요'); r = await run(`UPDATE says SET "상태" = '내림', "까닭" = ? WHERE "번호" = ?`, d.why); }
  else if (d.op === 'del') r = await run(`DELETE FROM says WHERE "번호" = ?`);
  else if (d.op === 'reply') r = await run(`UPDATE says SET "답상태" = '공개' WHERE "답" <> '' AND "번호" = ?`);
  else if (d.op === 'noreply') r = await run(`UPDATE says SET "답" = '', "답상태" = '' WHERE "번호" = ?`);
  else return err('형식 오류');
  return r.meta.changes ? { ok: true } : err('그 글을 찾지 못했어요');
}
