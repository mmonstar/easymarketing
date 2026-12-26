// 맛집 AI노트 글(대표 12-26 18:49 '카톡 문구까지 모두 바꾸기'): 공개 노트를 날짜별 정보 글로.
// 글은 사장님이 확인한 사실만. 관리페이지에서 초안을 쓰고 확인 뒤 '올림'으로 바꿔야 공개 노트와 내 가게에 보임.
// 표 posts: 번호(NP-0001), 접수번호, 날짜(적은 날, YYYY-MM-DD), 제목, 본문, 사실(JSON [[이름,값],…]), 사진(주소), 상태(초안·올림·다음), 만든시각, 올린시각
// 상태 '다음'은 가게마다 하나: 내 가게의 '다음 주에 적을 것'(제목=물을 말, 본문=설명)
const s = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n);
const arr = v => { try { const x = JSON.parse(v || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } };
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const PHOTO = u => /^https:\/\/drive\.google\.com\/thumbnail\?id=[\w-]+&sz=w\d+$/.test(u) || /^\/photo\/Lp[0-9a-f]{32}\.jpg$/.test(u);
const factsIn = v => (Array.isArray(v) ? v : String(v || '').split('\n').map(l => l.split(/[:：]/))).map(x => [s(x[0], 30), s(Array.isArray(x) ? x.slice(1).join(':') : '', 60)]).filter(x => x[0] && x[1]).slice(0, 8);
const out = r => ({ no: r['번호'], date: r['날짜'], title: r['제목'], body: r['본문'], facts: arr(r['사실']), photo: r['사진'] || '', st: r['상태'], made: r['만든시각'], pub: r['올린시각'] });

// pub: 공개 화면용(올린 글만, 최근 것 먼저)
export async function postsOut(db, id, pub) {
  const L = (await db.prepare(`SELECT * FROM posts WHERE "접수번호" = ? ${pub ? `AND "상태" = '올림'` : ''} ORDER BY "날짜" DESC, seq DESC`).bind(id).all()).results.map(out);
  return pub ? L.filter(p => p.st === '올림') : L;
}

// 이미 채운 칸(자랑·어울리는 손님·메뉴 이야기)을 글로 옮겨 보임. 날짜는 지어내지 않고 저장된 날짜(mats 최근수정, 없으면 카드 최근수정)
export function matPosts(c) {
  if (!c) return [];
  const date = c.matAt || String(c.edited || c.at || '').slice(0, 10), L = [];
  if (!DATE.test(date)) return L;
  if ((c.pride || []).length) L.push({ date, title: '이 가게의 특징', body: c.pride.map(x => x.t + (x.d ? ' (' + x.d + ')' : '')).join('. ') + '.', facts: [], n: c.pride.length, items: c.pride.map(x => x.t), mat: 1 });
  if ((c.guests || []).length) L.push({ date, title: '어떤 손님에게 어울리나요?', body: '', facts: [['어울리는 손님', c.guests.join(', ')]], n: c.guests.length, items: c.guests, mat: 1 });
  if (c.story && c.story.n && c.story.d) L.push({ date, title: c.story.n + ' 이야기', body: c.story.d, facts: [], n: 1, items: [c.story.n], mat: 1 });
  return L;
}
// 가게 기본 정보 칸 중 채운 것 (내 가게 1주의 '가게 기본 정보 N개')
export function baseFacts(c) {
  const items = [c.hours && '영업시간', c.closed && '쉬는 날', c.tel && '전화', c.parking && '주차', (c.items || []).length && '메뉴와 값', c.intro && '소개'].filter(Boolean);
  return { n: items.length, items };
}

// 내 가게: 체험 시작일부터 주마다 더한 것. 숫자는 실제로 센 값만(기본 정보 칸, 옮긴 칸의 항목, 올린 글의 사실 줄. 사실이 없는 글은 1개)
export async function noteWeeks(db, id, start, base, extra) {
  const P = [...(extra || []), ...(await postsOut(db, id, true)).slice().reverse()].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0), next = await db.prepare(`SELECT * FROM posts WHERE "접수번호" = ? AND "상태" = '다음' ORDER BY seq DESC LIMIT 1`).bind(id).first();
  const t0 = DATE.test(start || '') ? Date.parse(start + 'T00:00:00Z') : P.length ? Date.parse(P[0].date + 'T00:00:00Z') : null;
  const wk = d => t0 == null ? 1 : Math.max(1, Math.floor((Date.parse(d + 'T00:00:00Z') - t0) / 6048e5) + 1);
  const W = new Map();
  if (base && base.n) W.set(1, [{ title: '가게 기본 정보', n: base.n, items: base.items }]);
  for (const p of P) { const w = wk(p.date); if (!W.has(w)) W.set(w, []); W.get(w).push({ title: p.title, n: p.n || p.facts.length || 1, items: p.items || p.facts.map(f => f[0]) }); }
  const last = W.size ? Math.max(...W.keys()) : 0, now = t0 == null ? last : Math.max(last, wk(new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10)));
  let total = 0; const weeks = [];
  for (let w = 1; w <= now; w++) { const L = W.get(w) || []; const n = L.reduce((a, x) => a + x.n, 0); total += n; weeks.push({ w, n, total, list: L }); }
  return { weeks: weeks.reverse(), total, posts: P.filter(p => !p.mat).length, next: next ? { t: next['제목'], d: next['본문'], ex: (() => { try { const a = JSON.parse(next['사실'] || '[]'); return Array.isArray(a) ? a.filter(x => typeof x === 'string') : []; } catch { return []; } })() } : null };
}

// 관리자: 초안 저장(새로 또는 고치기). 올린 글을 고치면 다시 초안이 됨(확인 뒤 다시 올림)
export async function postSave(db, d, now) {
  const id = s(d.id, 30), title = s(d.title, 60);
  if (!await db.prepare('SELECT 1 AS x FROM apply WHERE "접수번호" = ?').bind(id).first()) return { ok: false, error: '가게를 찾지 못했어요' };
  if (d.next) { // 다음 주에 적을 것: 가게마다 하나만
    await db.prepare(`DELETE FROM posts WHERE "접수번호" = ? AND "상태" = '다음'`).bind(id).run();
    const ex = JSON.stringify((Array.isArray(d.ex) ? d.ex : []).map(x => s(x, 60)).filter(Boolean).slice(0, 3)); // 답 예시(추천 먼저, 대표 12-26 19:23)
    if (title) await db.prepare(`INSERT INTO posts ("번호","접수번호","날짜","제목","본문","사실","상태","만든시각") VALUES (?,?,?,?,?,?,'다음',?)`).bind('NX-' + id, id, now.slice(0, 10), title, s(d.body, 200), ex, now).run();
    return { ok: true };
  }
  const date = DATE.test(d.date || '') ? d.date : now.slice(0, 10), body = s(d.body, 600), facts = JSON.stringify(factsIn(d.facts)), photo = PHOTO(String(d.photo || '')) ? d.photo : '';
  if (!title) return { ok: false, error: '제목을 적어 주세요' };
  if (!body && facts === '[]') return { ok: false, error: '본문이나 사실 표를 적어 주세요' };
  if (d.no) {
    const r = await db.prepare(`UPDATE posts SET "날짜"=?,"제목"=?,"본문"=?,"사실"=?,"사진"=?,"상태"='초안',"올린시각"='' WHERE "번호" = ? AND "접수번호" = ? AND "상태" <> '다음'`).bind(date, title, body, facts, photo, s(d.no, 20), id).run();
    return r.meta.changes ? { ok: true, no: d.no } : { ok: false, error: '글을 찾지 못했어요' };
  }
  const n = ((await db.prepare(`SELECT max(CAST(substr("번호", 4) AS INTEGER)) AS n FROM posts WHERE "번호" LIKE 'NP-%'`).first()) || {}).n || 0;
  const no = 'NP-' + String(n + 1).padStart(4, '0');
  await db.prepare(`INSERT INTO posts ("번호","접수번호","날짜","제목","본문","사실","사진","상태","만든시각") VALUES (?,?,?,?,?,?,?,'초안',?)`).bind(no, id, date, title, body, facts, photo, now).run();
  return { ok: true, no };
}
// 관리자: 사장님 확인 뒤 올리기(on) / 내리기 / 지우기
export async function postSet(db, d, now) {
  const no = s(d.no, 20);
  const r = d.op === 'del' ? await db.prepare(`DELETE FROM posts WHERE "번호" = ?`).bind(no).run()
    : await db.prepare(`UPDATE posts SET "상태" = ?, "올린시각" = ? WHERE "번호" = ? AND "상태" <> '다음'`).bind(d.op === 'pub' ? '올림' : '초안', d.op === 'pub' ? now : '', no).run();
  return r.meta.changes ? { ok: true } : { ok: false, error: '글을 찾지 못했어요' };
}
