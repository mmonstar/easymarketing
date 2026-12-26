import { cardOut } from './cards.js';
import { postsOut } from './posts.js';
import { saysOut } from './says.js';
import { foundOut } from './found.js';
// 예전 이름 '기본 홈페이지'도 '내 가게 카드'와 같은 것으로 봄
const CARD = `"종류" IN ('내 가게 카드', '기본 홈페이지')`;
// 내 가게 카드 화면에 보일 자료 (Apps Script 버전 24의 홈페이지채우기·page_·pages_와 같은 규칙). 화면은 store-page.js가 그림
const s = (v, n = 200) => String(v ?? '').trim().slice(0, n);
const json = v => { try { return JSON.parse(v || '{}'); } catch (e) { return {}; } };
// 주소가 바뀌어도(예: 새 도메인) 같은 가게를 찾도록 /store/ 뒤쪽만 비교
const SAME = `substr("결과물링크", -length(?1)) = ?1`;
const HOME = ['전화', '영업시간', '쉬는날', '소개', '주차', '출처'];

// 신청이 오면 '내 가게 카드' 작업에 주소를 적고 '사장님 확인'으로 넘김. 이미 쓰는 이름이면 번호를 붙임
export async function makePage(db, id, store, host) {
  const base = store.replace(/[\s/?#%&\\.]/g, '') || id;
  for (const slug of [base, base + '-' + id.slice(-3), id]) {
    const path = '/store/' + encodeURIComponent(slug);
    const r = await db.prepare(`UPDATE tasks SET "결과물링크" = ?2 || ?1, "단계" = '사장님 확인' WHERE "접수번호" = ?3 AND ${CARD} AND "결과물링크" = '' AND NOT EXISTS (SELECT 1 FROM tasks WHERE ${SAME})`).bind(path, host, id).run();
    if (r.meta.changes) return host + path;
  }
  return '';
}

// 누구나 볼 수 있는 내용만 돌려줌. 이름·전화번호·현황키는 넣지 않음
export const isTest = async (db, id) => !!(await db.prepare("SELECT 1 AS x FROM meta WHERE k = 'teststores' AND instr(',' || replace(v, ' ', '') || ',', ',' || ? || ',') > 0").bind(String(id)).first());
// 오늘의 한 줄: 관리페이지에서 올렸고 끝날이 안 지난 것만 (손님에게 보이는 값만)
const todayOut = async (db, id) => { const r = await db.prepare(`SELECT "종류","글","끝날" FROM todays WHERE "접수번호" = ? AND "상태" = '올림' AND "끝날" >= ? ORDER BY seq DESC LIMIT 1`).bind(String(id), new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10)).first().catch(() => null); return r ? { kind: r['종류'], text: r['글'], until: r['끝날'] } : null; };
export async function page(db, d) {
  const none = { ok: false, error: '아직 없는 맛집 AI노트예요' }, slug = String(d.slug || '');
  if (!slug || slug.length > 80) return none;
  const t = await db.prepare(`SELECT "접수번호", "단계" FROM tasks WHERE ${SAME} AND ${CARD} ORDER BY seq LIMIT 1`).bind('/store/' + encodeURIComponent(slug)).first();
  if (!t) return none;
  const one = q => db.prepare(q).bind(t['접수번호']);
  const [a, x, i] = (await db.batch([one('SELECT "가게이름","동네","주소","업종","대표상품","홈페이지디자인","상태" FROM apply WHERE "접수번호" = ?'),
    one('SELECT "동의시각","자료" FROM maps WHERE "접수번호" = ?'), one('SELECT * FROM homes WHERE "접수번호" = ?')])).map(r => r.results[0]);
  if (!a || a['상태'] === '해지') return none;
  delete a['상태'];
  // 사장님이 지도등록 자료를 보냈으면 손님에게 보일 칸만 함께 (계정 아이디·예약 시간 같은 칸은 뺌)
  const m = x && x['동의시각'] ? json(x['자료']) : null, has = i && HOME.slice(0, 5).some(k => i[k]);
  // 검색 공개는 '넘김 완료'이고 사장님이 '검색에 공개해도 돼요'를 눌렀을 때만 (고객관리 플랜 2번)
  // 대표 승인 뒤 meta 'pubgate'='1'로 켬. 켜기 전에는 예전처럼 넘김 완료면 공개
  const gate = await db.prepare("SELECT 1 AS x FROM meta WHERE k = 'pubgate' AND v = '1'").first();
  const pub = gate ? await db.prepare('SELECT "공개동의" FROM consents WHERE "접수번호" = ?').bind(t['접수번호']).first() : { 공개동의: 'off' };
  // 시험 가게(meta 'teststores'에 접수번호, 쉼표로): 검색에 공개하지 않고 방문 측정만 함 (대표 12-25 "두번째 방아간은 말그대로 테스트야")
  const test = await isTest(db, t['접수번호']);
  return { ok: true, test, done: !test && t['단계'] === '넘김 완료' && !!(pub && pub['공개동의']), map: m && Object.fromEntries(['addr', 'addr2', 'tel', 'closed', 'parking', 'intro', 'site', 'items', 'hours'].map(k => [k, m[k]])),
    info: has ? { tel: i['전화'], hr: i['영업시간'], closed: i['쉬는날'], intro: i['소개'], parking: i['주차'] } : null, card: await cardOut(db, t['접수번호'], true), posts: await postsOut(db, t['접수번호'], true), says: await saysOut(db, t['접수번호']), no: +String(t['접수번호']).split('-').pop() || 0, found: await foundOut(db, t['접수번호'], true), page: a, today: await todayOut(db, t['접수번호'], true) };
}

// 검색에 공개한 홈페이지 주소와 완료일. 확인 전이거나 해지한 가게는 뺌
export async function openPages(db) {
  const r = await db.prepare(`SELECT t."결과물링크" AS url, t."완료일" AS done FROM tasks t LEFT JOIN apply a ON a."접수번호" = t."접수번호" LEFT JOIN consents c ON c."접수번호" = t."접수번호"
    WHERE t.${CARD} AND t."단계" = '넘김 완료' AND instr(t."결과물링크", '/store/') > 0 AND COALESCE(a."상태", '') <> '해지'
    AND instr(',' || replace(COALESCE((SELECT v FROM meta WHERE k = 'teststores'), ''), ' ', '') || ',', ',' || t."접수번호" || ',') = 0
    AND (NOT EXISTS (SELECT 1 FROM meta WHERE k = 'pubgate' AND v = '1') OR COALESCE(c."공개동의", '') <> '') ORDER BY t.seq`).all();
  return { ok: true, pages: r.results };
}

// 관리자: 지도 등에서 찾은 전화·영업시간 등을 적음 (시트 '홈페이지' 탭과 같은 칸)
export async function homeUpdate(db, d) {
  const a = await db.prepare('SELECT "가게이름" FROM apply WHERE "접수번호" = ?').bind(String(d.id)).first();
  if (!a) return { ok: false, error: '그 접수번호가 없어요' };
  const f = d.fields || {}, k = HOME.filter(x => f[x] !== undefined);
  if (!k.length) return { ok: false, error: '바꿀 내용이 없어요' };
  await db.prepare(`INSERT INTO homes ("접수번호","가게이름",${k.map(x => `"${x}"`)}) VALUES (?,?,${k.map(() => '?')}) ON CONFLICT("접수번호") DO UPDATE SET ${k.map(x => `"${x}" = excluded."${x}"`)}`)
    .bind(String(d.id), a['가게이름'], ...k.map(x => s(f[x]))).run();
  return { ok: true };
}
