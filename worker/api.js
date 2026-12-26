import { START_AT, COUNT_AT } from './store-page.js';
import { stash, queue, photoGet } from './photos.js';
import { alimProblems, alimOn, alimSend } from './alimtalk.js';
import { checkAdd, checkSend, checksOut, checkAnswer, checkUpdate } from './checks.js';
// 가게나와 신청·관리 서버 (Cloudflare Workers + D1)
// 구글 Apps Script Code.gs 버전 24와 같은 요청·응답 형식. 사진·메일·시트 백업은 files.js, 지도등록·업그레이드 양식은 maps.js.
// 설정: ADMIN_KEY(비밀값), FILES_URL(Apps Script 주소), HOST(가게 홈페이지 주소)
import { makePage, homeUpdate, page, openPages, isTest } from './pages.js';
import { gas, later, flush, backup, importAll, compare } from './files.js';
import { login, pinSet, pinPut, loginWays, kakaoLogin, smsSend, smsCheck, loginOf } from './login.js';
import { foundOut, foundOk, foundSet, foundFromKakao } from './found.js';
import { card, cardOut, exposeOut, exposeAdd, ladderOut } from './cards.js';
import { postsOut, noteWeeks, postSave, postSet, matPosts, baseFacts } from './posts.js';
import { sayInfo, sayPost, saysMine, sayReply, saySet } from './says.js';
import { mapGet, mapSave, mapUpdate, mapAsks, upGet, up, upOf } from './maps.js';
import { firstMonday, planOut, consentOut, changesOut, weeklyOut, consent, changeAnswer, planSet, changeAdd, changeUpdate, reportMake, reportSave, reportSend, reportList } from './plan.js';
const STATES = ['새 신청', '연락 완료', '체험 중', '유료', '보류', '해지'];
const CARD = '내 가게 카드', KINDS = [CARD, '기본 홈페이지', '지도 3곳 맞추기', '주간 리포트', '홈페이지 업그레이드', '쇼츠', '블로그', '기타'];
const STAGES = ['할 일', '자료 받는 중', '만드는 중', '사장님 확인', '넘김 완료'];
const PAY_STATES = ['예정', '입금 확인', '미입금'];
const REQ_STATES = ['새 요청', '답변 대기', '처리 중', '완료']; // 답변 대기: 결정할 것이 있거나 사장님 확인이 필요할 때만 (대표 2026-12-25)
const LINK = '링크가 맞지 않아요. 카톡으로 받은 링크를 다시 눌러 주세요';
const kst = (t = Date.now()) => new Date(t + 9 * 36e5).toISOString();
const now = () => kst().slice(0, 16).replace('T', ' ');
// 한 주(월요일 0시~일요일, 한국 시각): 노트 수정 주 1번과 월요일 리포트의 기준. 해가 바뀌는 주도 한 주
export const weekOf = d => { const t = Date.parse(d + 'T00:00:00Z'), w = (new Date(t).getUTCDay() + 6) % 7, m = new Date(t - w * 864e5).toISOString().slice(0, 10); return [m, new Date(Date.parse(m + 'T00:00:00Z') + 6 * 864e5).toISOString().slice(0, 10)]; };
// 내 가게의 노트 주별 수: 기본 정보 칸 + 이미 채운 칸(자랑·손님·메뉴 이야기) + 올린 글. 실제로 센 값만
async function noteOf(db, id, start) { const c = await cardOut(db, id); return noteWeeks(db, id, start, c ? baseFacts(c) : null, c ? matPosts(c) : []); }
// 오픈 요청 번호 받기 시작: 처리방침 안내를 올린 날에서 8일 뒤 0시 10분(플랜 스레드). 안내가 실제 화면에 보인 뒤에 정함.
// 정하기 전에는 번호를 받지 않음. meta open_phone_from('YYYY-MM-DD HH:MM')으로 정하고, check/index.html의 OPEN_PHONE_FROM도 같은 때로
export const OPEN_PHONE_FROM = '2027-01-03 00:10'; // 방침 안내 ③ 12-26 18:51 화면 확인(플랜 스레드)
// 쇼츠 대신 올리기 동의(대표 12-26 19:19 승인, 방침 안내 ⑤ 19:20 화면 확인). 이때 전에는 동의를 받지 않고 영상만 보내 드리는 신청으로 바꿈. me/index.html SHORTS_CONSENT_FROM과 같은 때로
export const SHORTS_CONSENT_FROM = '2027-01-03 00:10';
export const shortsText = (t, at = now()) => at < SHORTS_CONSENT_FROM && /^\[쇼츠 신청\]/.test(t) ? t.replace(/ · 가게나와가 올림 · 대신 올리기 동의\([^)]*\)/, ' · 영상만 받음') : t;
// 오픈 요청 보관: 안내를 마친 업종은 관리페이지에서 지우고, 늦어도 1년 뒤에는 저절로 지움(처리방침)
export const dropOldOpens = async db => { // 지운 줄이 있으면 시트 백업도 다시(시트에서도 지워지게)
  const r = await db.prepare('DELETE FROM opens WHERE "받은시각" < ?').bind(kst(Date.now() - 365 * 864e5).slice(0, 16).replace('T', ' ')).run();
  if (r.meta.changes) await db.prepare("INSERT INTO meta (k, v) VALUES ('dirty', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(Date.now() + '-drop').run(); };
const day = (n = 0) => kst(Date.now() + n * 864e5).slice(0, 10);
const s = (v, n = 200) => String(v == null ? '' : v).trim().slice(0, n);
const date = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : '';
const err = error => ({ ok: false, error });
const q = k => '"' + k + '"';
const rows = r => r.results.map(({ seq, ...o }) => o);

// 한 줄 넣기. 번호는 데이터베이스가 매기는 순번으로 만들어 동시에 들어와도 겹치지 않음
const insert = (db, t, idCol, pre, pad, o) => {
  const k = Object.keys(o);
  return db.batch([
    db.prepare(`INSERT INTO ${t} (${k.map(q)}) VALUES (${k.map(() => '?')})`).bind(...k.map(x => o[x])),
    db.prepare(`UPDATE ${t} SET ${q(idCol)} = ? || printf('%0${pad}d', seq) WHERE seq = last_insert_rowid() RETURNING ${q(idCol)} AS id`).bind(pre)
  ]).then(r => r[1].results[0].id);
};
// 내 가게 카드 한 칸 바꾸기 (사장님 확인 답 반영). 칸 이름은 checks.js FIELDS의 값만 옴
const CARD_COLS = ['전화', '영업시간', '쉬는날', '주차', '소개', '업종'];
async function setCard(db, a, col, v) {
  if (!CARD_COLS.includes(col)) throw new Error('카드 칸 오류');
  await db.prepare('INSERT OR IGNORE INTO cards ("접수번호","가게이름","최근수정") VALUES (?,?,?)').bind(a['접수번호'], a['가게이름'], now()).run();
  await db.prepare(`UPDATE cards SET "${col}" = ?, "최근수정" = ? WHERE "접수번호" = ?`).bind(String(v).slice(0, 120), now(), a['접수번호']).run();
}
async function throttle(db, k, max) {
  const t = Date.now();
  const r = await db.prepare('INSERT INTO throttle (k, n, exp) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN exp < ?3 THEN 1 ELSE n + 1 END, exp = CASE WHEN exp < ?3 THEN ?2 ELSE exp END RETURNING n').bind(k, t + 6e5, t).first();
  return r.n <= max;
}
const count = async (db, k) => ((await db.prepare('SELECT n FROM throttle WHERE k = ? AND exp > ?').bind(k, Date.now()).first()) || { n: 0 }).n;
// 오늘의 한 줄·카드 누름 (대표 2026-12-26 차별화 전략)
const TODAY_KINDS = ['쉬어요', '다 팔렸어요', '새로 나왔어요', '알려요'];
// 카드를 연 횟수(view)는 처리방침 안내 문장에 없어 세지 않음. 세려면 안내를 먼저 고칠 것
const EV_KINDS = { store_call: '전화', store_map: '길찾기', store_order: '주문', store_site: '홈페이지' };
export async function todayOut(db, id, pub) { // pub: 손님에게 보일 것만(올림, 끝날 안 지남)
  const r = await db.prepare(`SELECT * FROM todays WHERE "접수번호" = ? AND "상태" IN (${pub ? "'올림'" : "'확인 전', '올림'"}) AND "끝날" >= ? ORDER BY seq DESC LIMIT 1`).bind(String(id), day()).first();
  return r ? { kind: r['종류'], text: r['글'], until: r['끝날'], ...(pub ? {} : { state: r['상태'] }) } : null;
}
async function storeOfPath(db, p) { // '/store/가게' → 접수번호 (/c/번호는 /store/로 넘어가서 카드는 늘 /store/)
  p = String(p || ''); if (p.length > 120) return '';
  if (!p.startsWith('/store/')) return '';
  const r = await db.prepare(`SELECT "접수번호" FROM tasks WHERE substr("결과물링크", -length(?1)) = ?1 AND "종류" IN ('내 가게 카드', '기본 홈페이지') ORDER BY seq LIMIT 1`).bind(p.replace(/\/$/, '')).first();
  return r ? r['접수번호'] : '';
}
// 관리페이지 비밀번호: 대표가 직접 정한 쉬운 비밀번호. ADMIN_KEY는 서버끼리 쓰고, 이 비밀번호를 잊었을 때도 그대로 쓸 수 있음. 해시로만 저장
async function passHash(pass, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  return [...new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 100000 }, k, 256))].map(x => x.toString(16).padStart(2, '0')).join('');
}
let seen = ''; // 방금 맞은 비밀번호는 다시 계산하지 않음(메모리에만)
async function passOk(db, key) {
  const r = await db.prepare("SELECT v FROM meta WHERE k = 'admin_pass'").first();
  if (!r || typeof key !== 'string' || key.length > 100) return false;
  if (seen === r.v + key) return true;
  const [salt, h] = r.v.split(':'); if (await passHash(key, salt) !== h) return false;
  seen = r.v + key; return true;
}
async function passSet(db, d) {
  const p = String(d.pass || '').trim();
  if (p.length < 10 || p.length > 100) return err('10글자 이상으로 정해 주세요');
  if (/^[\d\s-]+$/.test(p) || /^(.)\1*$/.test(p)) return err('숫자만으로는 안 돼요. 단어를 섞어 주세요');
  const salt = crypto.randomUUID();
  await db.prepare("INSERT INTO meta (k, v) VALUES ('admin_pass', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(salt + ':' + await passHash(p, salt)).run();
  return { ok: true };
}
// Claude 예약 작업 전용 열쇠(BOT_KEY): 읽기와 작업·요청 기록만. 결제·상태·비밀번호·옮기기는 못 함
const BOT_COLS = {
  apply: ['접수번호', '가게이름', '동네', '주소', '업종', '대표상품', '부가서비스', '상태', '체험시작일', '유료전환일'],
  notes: ['번호', '받은시각', '가게이름', '문구', '사진', '처리'],
  tasks: ['작업번호', '접수번호', '가게이름', '종류', '제목', '단계', '마감일', '결과물링크', '메모', '완료일'],
  reqs: ['번호', '받은시각', '접수번호', '가게이름', '경로', '내용', '상태', '처리메모'],
  cards: ['접수번호', '가게이름', '업종', '상품', '영업시간', '쉬는날', '전화', '주차', '소개', '사진'],
  exposes: ['접수번호', '확인일', 'AI', '질문', '카카오맵', '네이버', '구글', '티맵', '메모'],
  changes: ['번호', '접수번호', '가게이름', '칸', '지금', '바꿀문장', '이유', '사실', '사장님확인', '상태', '제안일', '바꾼날'],
  plans: ['접수번호', '주차', '제목', '설명', '사장님할일'],
  reports: ['번호', '접수번호', '가게이름', '주차', '월요일', '상태', '내용'],
  opslog: ['시각', '일', '접수번호', '내용'], // 대표가 수동으로 처리한 기록
  checks: ['번호', '접수번호', '팀', '질문', '방식', '칸', '팀할일', '상태', '기한', '답', '답시각', '반영메모'] // 사장님 확인 요청
};
const BOT_OK = ['list', 'taskUpdate', 'reqUpdate', 'reqStart', 'changeAdd', 'reportList', 'reportMake', 'checkAdd', 'exposeAdd']; // checkAdd: 다른 팀 질문을 서비스팀이 넣기만(보내기·반영은 대표) · exposeAdd: 3일마다 확인한 결과 저장(대표 2026-12-26)
async function admin(env, key, action) {
  if (env.BOT_KEY && key === env.BOT_KEY) return BOT_OK.includes(action) ? 'bot' : false;
  if (await count(env.DB, 'adminbad') >= 20) return false;
  if (key && env.ADMIN_KEY && (key === env.ADMIN_KEY || await passOk(env.DB, key))) return true;
  await throttle(env.DB, 'adminbad', 20);
  return false;
}
async function byKey(db, k) {
  if (!/^[0-9a-f]{12}$/.test(String(k)) || await count(db, 'stbad') >= 200) return null;
  const a = await db.prepare('SELECT * FROM apply WHERE "현황키" = ?').bind(k).first();
  if (!a) await throttle(db, 'stbad', 200);
  return a;
}
function starter(id, store, addons) {
  const L = [[CARD, day(), ''], ['지도 3곳 맞추기', day(7), '']];
  if (/내 도메인|업그레이드/.test(addons)) L.push(['홈페이지 업그레이드', day(1), '']);
  if (/쇼츠/.test(addons)) L.push(['쇼츠', day(4), '1편'], ['쇼츠', day(7), '2편']);
  return L.map(l => ({ 접수번호: id, 가게이름: store, 종류: l[0], 제목: l[2], 단계: '할 일', 마감일: l[1] }));
}
const fee = t => 19900 + (/내 도메인|업그레이드/.test(t) ? 49000 : 0) + (/쇼츠/.test(t) ? 39000 : 0);

const joinAdd = (db, id, how, t) => db.prepare('INSERT INTO joins ("접수번호","가입시각","방법","서비스약관","대행위임","개인정보","소식받기") VALUES (?,?,?,?,?,?,?)').bind(id, now(), how, '동의', '동의', '동의', t.ad ? '동의' : '안 함').run();

const IDEA_KINDS = ['불편해요', '이런 기능이 있으면', '기타'];
const open = {
  // 우리 업종 오픈 요청(대표 12-26 18:36). 처리방침 안내 7일 뒤(OPEN_PHONE_FROM)부터 번호를 받고, 그 전에는 업종만 셈
  async openReq(db, d) {
    if (d.hp) return { ok: true };
    const cat = s(d.cat, 40);
    if (!cat) return err('업종을 골라 주세요');
    if (!await throttle(db, 'opall', 300)) return err('잠시 뒤 다시 시도해 주세요');
    const from = ((await db.prepare("SELECT v FROM meta WHERE k = 'open_phone_from'").first()) || {}).v || OPEN_PHONE_FROM;
    if (now() < from) { // 개인정보 없이 업종만
      await db.prepare('INSERT INTO opens ("받은시각","업종") VALUES (?,?)').bind(now(), cat).run();
      return { ok: true, phone: false };
    }
    const phone = String(d.phone || '').replace(/\D/g, ''), store = s(d.store, 60);
    if (!store) return err('가게 이름을 적어 주세요');
    if (!/^01[016789]\d{7,8}$/.test(phone)) return err('휴대폰 번호를 확인해 주세요');
    if (!d.consent) return err('연락처 수집·이용에 동의해 주세요');
    if (!await throttle(db, 'op' + phone, 5)) return err('잠시 뒤 다시 시도해 주세요');
    const same = await db.prepare('SELECT seq FROM opens WHERE "휴대폰" = ? AND "업종" = ?').bind(phone, cat).first();
    if (!same) {
      await db.prepare('INSERT INTO opens ("받은시각","가게이름","업종","동네","휴대폰","바라는점","동의") VALUES (?,?,?,?,?,?,?)').bind(now(), store, cat, s(d.dong, 40), phone, s(d.wish, 200), '동의 ' + now()).run();
      const n = (await db.prepare('SELECT count(*) AS n FROM opens WHERE "업종" = ?').bind(cat).first()).n;
      await later(db, 'mail', { subject: '오픈 요청: ' + cat + ' (' + n + '번째)', body: store + ' · ' + s(d.dong, 40) + '\n업종: ' + cat + '\n바라는 점: ' + (s(d.wish, 200) || '-') + '\n\n관리페이지 > 요청 탭 아래 \'우리 업종 오픈 요청\'에서 업종별로 볼 수 있어요.' });
    }
    return { ok: true, phone: true };
  },
  page, // 가게 홈페이지에 보일 내용
  pages: openPages, // 검색에 공개한 홈페이지 목록
  async apply(db, d, env) {
    if (d.hp) return { ok: true, id: 'GN-0' };
    const phone = String(d.phone || '').replace(/\D/g, ''), store = s(d.store, 60), addons = s(d.addons);
    if (!store) return err('가게 이름이 필요해요');
    if (!/^01[016789]\d{7,8}$/.test(phone)) return err('휴대폰 번호를 확인해 주세요');
    if (!d.consent) return err('개인정보 수집·이용에 동의해 주세요');
    if (!await throttle(db, 'ap' + phone, 5) || !await throttle(db, 'apall', 300)) return err('잠시 뒤 다시 시도해 주세요');
    // 새 가입 화면: 이미 등록된 가게(이름·주소 같음)는 새로 만들지 않고 알림만. 기존 정보·연락처는 보여 주지 않음
    if (d.source === '가입') {
      const nm = x => String(x || '').replace(/\s|\(.*?\)/g, '');
      const same = nm(d.addr) ? (await db.prepare(`SELECT "접수번호","가게이름","주소" FROM apply WHERE "상태" <> '해지' ORDER BY seq`).all()).results.filter(r => nm(r['가게이름']) === nm(d.store) && nm(r['주소']) === nm(d.addr)) : [];
      if (same.length) {
        await later(db, 'mail', { subject: '가입 시도: 이미 등록된 가게 ' + store, body: '기존 접수 ' + same.map(r => r['접수번호']).join(', ') + '\n시도한 분: ' + s(d.name, 30) + ' · ' + phone + '\n같은 사장님이면 관리페이지에서 \'내 가게 링크\'를 카톡으로 보내 주세요.' });
        return { ok: false, dup: true, error: '이미 등록된 가게예요' };
      }
    }
    const k = crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    const id = await insert(db, 'apply', '접수번호', 'GN-' + day().slice(5).replace('-', '') + '-', 3, {
      접수시각: now(), 경로: s(d.source, 30), 가게이름: store, 동네: s(d.dong, 40), 주소: s(d.addr, 120), 업종: s(d.cat, 40), 대표상품: s(d.products),
      홈페이지디자인: s(d.template, 40), 부가서비스: addons, 사장님성함: s(d.name, 30), 휴대폰: phone, 개인정보동의: '동의 ' + now(), 상태: '새 신청',
      체험시작일: '', 유료전환일: '', 담당메모: '', 최근수정: now(), 접수페이지: s(d.page, 80), 현황키: k });
    await taskAdd(db, { items: starter(id, store, addons) });
    // 신청 화면에서 약관(서비스·대행위임·개인정보)에 함께 동의하면 고객페이지 가입까지 한 번에
    const t = d.terms || {};
    if (t.svc && t.agent && t.priv) await joinAdd(db, id, '신청', t);
    if (/^\d{4}$/.test(String(d.pin || ''))) await pinPut(db, id, phone, String(d.pin), now()).catch(e => console.error('pin', e)); // 다른 기기에서 '내 가게' 열 때 쓰는 비밀번호
    await foundFromKakao(db, id, store, d.kk, now()).catch(e => console.error('found', e)); // 가입 화면이 카카오에서 받은 업종·전화·주소로 카드를 먼저 채움
    const home = await makePage(db, id, store, env.HOST).catch(e => { console.error('page', e); return ''; }); // 홈페이지 오류가 접수를 막지 않게
    await later(db, 'mail', { subject: '새 신청: ' + store, body: id + ' · ' + store + ' (' + s(d.dong, 40) + ')\n부가 서비스: ' + (addons || '없음') + '\n경로: ' + s(d.source, 30) + (home ? '\n\n맛집 AI노트를 만들었어요: ' + home : '') });
    return { ok: true, id, k };
  },
  async note(db, d, env) {
    d = { ...d, text: shortsText(String(d.text || '')) };
    let phone = String(d.phone || '').replace(/\D/g, ''), store = s(d.store, 60), who = d.k ? await byKey(db, d.k) : null;
    if (who) { phone = who['휴대폰']; store = store || who['가게이름']; }
    if (!/^01[016789]\d{7,8}$/.test(phone)) return err('휴대폰 번호를 확인해 주세요');
    if (!await throttle(db, 'nt' + phone, 20)) return err('잠시 뒤 다시 시도해 주세요');
    const photos = (Array.isArray(d.photos) ? d.photos : []).slice(0, 3).map(String).filter(b => b && b.length <= 2500000); let links = [], puts = [], got = [];
    if (photos.length) {
      const all = (await db.prepare('SELECT * FROM apply WHERE "휴대폰" = ? ORDER BY seq').bind(phone).all()).results; who = who || all.at(-1);
      const shorts = /쇼츠|숏츠|릴스|유튜브|영상/.test(d.text || ''), at = now().replace(':', '');
      puts = photos.map((b, i) => ({ root: shorts ? 'SHORTS' : 'HOME', id: who ? who['접수번호'] : '신청 전', store: who ? who['가게이름'] : store || '이름 모름',
        name: '요청사진_' + at + '_' + (i + 1) + '.jpg', b, also: !shorts && all.some(r => /쇼츠/.test(r['부가서비스'])) }));
      got = await Promise.all(puts.map(p => stash(env, p, true))); links = got.map(r => r.url); // 서버에 먼저 두고 바로 답함
    }
    const id = await insert(db, 'notes', '번호', 'N-', 4, { 받은시각: now(), 휴대폰: phone, 가게이름: store, 문구: s(d.text, 1000), 사진: links.join('\n') });
    for (let i = 0; i < got.length; i++) await queue(db, got[i], puts[i], 'notes', id);
    await later(db, 'mail', { subject: '사장님 요청: ' + store, body: s(d.text, 1000) + (links.length ? '\n사진 ' + links.length + '장\n' + links.join('\n') : '') });
    return { ok: true, id };
  },
  // 손님 한마디(대표 12-26 19:10): 가게 큐알로 연 화면. 누가 썼는지 알 수 있는 값은 받지 않음
  sayInfo: (db, d) => sayInfo(db, d, { now }),
  sayPost: (db, d) => sayPost(db, d, { now, insert, throttle, later }),
  async sayReply(db, d) {
    const a = await byKey(db, d.k); if (!a) return err(LINK);
    if (!await throttle(db, 'sr' + a['접수번호'], 20)) return err('잠시 뒤 다시 보내 주세요');
    const r = await sayReply(db, a['접수번호'], d, { now, later, store: a['가게이름'] });
    return r.ok ? { ok: true, says: await saysMine(db, a['접수번호'], weekOf(day())[0]) } : r;
  },
  async kakao(db, d) {
    const user = String(d.user || ''), text = s(d.text, 2000), media = (Array.isArray(d.media) ? d.media : []).filter(u => /^https:\/\/[^\s]+$/.test(String(u))).slice(0, 5);
    if (!/^[A-Za-z0-9_\-]{4,120}$/.test(user) || (!text && !media.length)) return err('형식 오류');
    if (!await throttle(db, 'kk' + user, 30) || !await throttle(db, 'kkall', 500)) return err('잠시 뒤');
    const a = await db.prepare(`SELECT "접수번호","가게이름" FROM reqs WHERE "카카오키" = ? AND "접수번호" <> '' ORDER BY seq DESC LIMIT 1`).bind(user).first()
      || (text && await db.prepare(`SELECT "접수번호","가게이름" FROM apply WHERE "가게이름" <> '' AND instr(?, "가게이름") > 0 ORDER BY seq DESC LIMIT 1`).bind(text).first()) || { 접수번호: '', 가게이름: '' };
    await insert(db, 'reqs', '번호', 'R-', 4, { 받은시각: now(), 접수번호: a['접수번호'], 가게이름: a['가게이름'], 경로: '카카오 채널', 내용: text + (media.length ? '\n' + media.join('\n') : ''), 상태: '새 요청', 최근수정: now(), 카카오키: user });
    await later(db, 'mail', { subject: '카톡 요청' + (a['가게이름'] ? ': ' + a['가게이름'] : ' (가게 연결 전)'), body: text + (media.length ? '\n사진·파일 ' + media.length + '개' : '') });
    return { ok: true };
  },
  async status(db, d) {
    const a = await byKey(db, d.k); if (!a) return err(LINK);
    const id = a['접수번호'], by = (t, w = '"접수번호"', v = id) => db.prepare(`SELECT * FROM ${t} WHERE ${w} = ? ORDER BY seq`).bind(v);
    const [all, notes, sent, tasks, reqs, pays, joins] = (await db.batch([by('apply', '"휴대폰"', a['휴대폰']), by('notes', '"휴대폰"', a['휴대폰']), by('sent'), by('tasks'), by('reqs'), by('pays'), by('joins')])).map(rows);
    const u = await upOf(db, id);
    // 고객관리 화면(진행·계획·리포트·카드 확인)은 대표 승인 뒤 meta 'planui'='1'로 켬
    const pui = !!(await db.prepare("SELECT 1 AS x FROM meta WHERE k = 'planui' AND v = '1'").first());
    const pick = (o, ks) => Object.fromEntries(ks.map(k => [k, o[k]])), j = joins.pop();
    return { ok: true, ...pick(a, ['접수번호', '접수시각', '가게이름', '동네', '주소', '업종', '대표상품', '홈페이지디자인', '상태', '체험시작일', '유료전환일']),
      부가서비스: all.map(r => r['부가서비스']).filter(Boolean),
      notes: notes.map(n => ({ 번호: n['번호'], 받은시각: n['받은시각'], 문구: n['문구'], 사진수: n['사진'] ? n['사진'].split('\n').length : 0, 처리: n['처리'] })),
      reports: sent.filter(r => r['종류'] === '주간 리포트').map(r => pick(r, ['보낸시각', '내용'])),
      이름: a['사장님성함'] || '', 전화끝: a['휴대폰'].slice(-4), 월요금: fee(all.map(r => r['부가서비스']).join(' ')),
      homepage: ((tasks.filter(t => (t['종류'] === CARD || /홈페이지/.test(t['종류'])) && /^https:\/\//.test(t['결과물링크'])).pop() || {})['결과물링크'] || '').replace(/^https:\/\/(gagenawa\.oposs\.workers\.dev|gagenawa\.pages\.dev|www\.gagenawa\.co\.kr)(?=\/)/, 'https://gagenawa.co.kr'),
      reqs: reqs.map(r => pick(r, ['번호', '받은시각', '경로', '내용', '상태', '처리메모'])), pays: pays.map(r => pick(r, ['결제예정일', '합계', '상태'])),
      upgrade: { need: all.some(r => /내 도메인|업그레이드/.test(r['부가서비스'])) || tasks.some(t => t['종류'] === '홈페이지 업그레이드'), sentAt: u ? u['보낸시각'] : '' },
      card: await cardOut(db, id), found: await foundOut(db, id), expose: await exposeOut(db, id), ladder: await ladderOut(db, id, day(-13)), note: await noteOf(db, id, a['체험시작일'] || String(a['접수시각'] || '').slice(0, 10)),
      asks: asksOf(tasks, reqs, pui ? await planOut(db, a, day()) : null, await mapAsks(db, id)), planUi: pui, test: await isTest(db, a['접수번호']), checks: await checksOut(db, id),
      tips: rows(await db.prepare('SELECT "번호" FROM tips WHERE "접수번호" = ? ORDER BY "번호"').bind(id).all()).map(t => +t['번호']),
      says: await saysMine(db, id, weekOf(day())[0]),
      line: await todayOut(db, id, false),
      lineUsed: (await db.prepare(`SELECT count(*) AS n FROM todays WHERE "접수번호" = ? AND substr("올린시각", 1, 10) BETWEEN ? AND ?`).bind(id, ...weekOf(day())).first()).n, // 노트 수정은 주 1번(대표 12-26 18:55 '노트만 주 1번으로'): 월~일(한국), 노트에 올린 한 줄만 셈
      plan: await planOut(db, a, day()), firstReport: a['체험시작일'] ? firstMonday(a['체험시작일']) : '',
      // 이번 주(지난 7일)에 끝낸 일과 하고 있는 일. 가게나와 안의 일 이름만
      week: tasks.filter(t => t['완료일'] >= day(-7) || (!t['완료일'] && ['만드는 중', '자료 받는 중', '사장님 확인'].includes(t['단계']))).slice(-5)
        .map(t => ({ t: t['제목'] || t['종류'], done: t['완료일'] || '', sub: t['완료일'] ? '' : { '만드는 중': '하고 있어요', '자료 받는 중': '자료를 기다리고 있어요', '사장님 확인': '사장님 확인을 기다리고 있어요' }[t['단계']] })), consent: await consentOut(db, id), changes: await changesOut(db, id), weekly: await weeklyOut(db, id), today: day(),
      가입: j ? { 방법: j['방법'], agent: j['대행위임'] === '동의', agentAt: j['대행위임'] === '동의' ? j['가입시각'] : '', 시각: j['가입시각'] } : null, ...await loginOf(db, id) };
  },
  async join(db, d) {
    const a = await byKey(db, d.k); if (!a) return err(LINK);
    const t = d.terms || {};
    if (!t.svc || !t.agent || !t.priv) return err('필수 항목에 동의해 주세요');
    if (!await throttle(db, 'jn' + a['접수번호'], 10)) return err('잠시 뒤 다시 눌러 주세요');
    await joinAdd(db, a['접수번호'], ({ kakao: '카카오', naver: '네이버' })[d.via] || '일반', t);
    return { ok: true };
  },
  async mapGet(db, d) { const a = await byKey(db, d.k); return a ? mapGet(db, a) : err(LINK); },
  async mapSave(db, d, env) { const a = await byKey(db, d.k); return a ? mapSave(db, a, d, { env, now, throttle }) : err(LINK); },
  async upGet(db, d) { const a = await byKey(db, d.k); return a ? upGet(db, a) : err(LINK); },
  login: (db, d) => login(db, d, { now, throttle }),
  async pinSet(db, d) { const a = await byKey(db, d.k); return a ? pinSet(db, a, d, { now, throttle }) : err(LINK); },
  // 비밀번호를 잊은 사장님: '내 가게' 링크를 다시 보내 달라는 요청 (가입 여부를 알 수 없게 답은 늘 같음)
  async linkAgain(db, d) {
    const phone = String(d.phone || '').replace(/\D/g, '');
    if (!/^01[016789]\d{7,8}$/.test(phone)) return err('휴대폰 번호를 확인해 주세요');
    if (!await throttle(db, 'la' + phone, 2) || !await throttle(db, 'laall', 50)) return { ok: true };
    const st = (await db.prepare(`SELECT "접수번호","가게이름" FROM apply WHERE "휴대폰" = ? AND "상태" <> '해지' ORDER BY seq`).bind(phone).all()).results;
    for (const a of st) await secured.reqAdd(db, { fields: { ...a, 경로: '내 가게 링크', 내용: "내 가게 링크를 카톡으로 다시 보내 주세요 (로그인 화면에서 요청). 관리페이지 가게 창 카톡 문구 '내 가게 링크'를 복사해 보내 주세요." } });
    if (st.length) await later(db, 'mail', { subject: '내 가게 링크 다시 보내기 요청: ' + st.map(a => a['가게이름']).join(', '), body: st.map(a => a['접수번호'] + ' ' + a['가게이름']).join('\n') });
    return { ok: true };
  },
  async consent(db, d) { const a = await byKey(db, d.k); return a ? consent(db, a, d, { now, throttle, later }) : err(LINK); },
  // 카드 확인 마지막 질문 '카드에 더 넣고 싶은 내용' (문구 틀 v3 1-6): 다듬은 뒤 공개 전에 다시 보여 드림. 요청 탭에 '카드 확인'으로
  async cardMore(db, d) {
    const a = await byKey(db, d.k); if (!a) return err(LINK);
    const text = s(d.text, 1000); if (!text) return { ok: true, none: true };
    if (!await throttle(db, 'cm' + a['접수번호'], 10)) return err('잠시 뒤 다시 시도해 주세요');
    await insert(db, 'reqs', '번호', 'R-', 4, { 받은시각: now(), 접수번호: a['접수번호'], 가게이름: a['가게이름'], 경로: '카드 확인', 내용: text, 상태: '새 요청', 최근수정: now() });
    await later(db, 'mail', { subject: '카드에 더 넣고 싶은 내용: ' + a['가게이름'], body: a['접수번호'] + '\n' + text + '\n\n다듬어서 공개 전에 사장님께 다시 보여 드려요.' });
    return { ok: true };
  },
  // '사장님 답변' 떠 있는 버튼 (대표 2026-12-25): 할 일은 카톡으로 알리고, 답은 여기서 '했어요'나 짧은 글로. 요청 탭과 그 작업 메모에 바로 붙고 대표 메일로 알림
  async ownerReply(db, d, env) {
    const a = await byKey(db, d.k); if (!a) return err(LINK);
    const id = a['접수번호'], text = s(d.text, 500), ref = s(d.ref, 12);
    // 인증번호: 답변·메모·메일에는 번호를 남기지 않고 codes에 10분만 둠
    const code = String(d.code || '').replace(/\D/g, '');
    if (d.code != null && !/^\d{4,8}$/.test(code)) return err('받은 숫자를 그대로 적어 주세요');
    if (!d.done && !text && !code) return err('했어요를 누르거나 짧게 적어 주세요');
    if (!await throttle(db, 'or' + id, 20)) return err('잠시 뒤 다시 시도해 주세요');
    const tk = /^T-\d+$/.test(ref) ? await db.prepare('SELECT * FROM tasks WHERE "작업번호" = ? AND "접수번호" = ?').bind(ref, id).first() : null;
    const label = tk ? (tk['제목'] || tk['종류']) : s(d.title, 60);
    if (code) { await db.prepare('DELETE FROM codes WHERE exp < ?').bind(Date.now()).run(); await db.prepare('INSERT INTO codes ("접수번호","작업번호","번호",exp) VALUES (?,?,?,?)').bind(id, ref, code, Date.now() + 6e5).run(); }
    const body = '[' + (ref || '답변') + (label ? ' ' + label : '') + '] ' + [code ? '인증번호를 보냈어요(관리페이지에서 10분 안에 꺼내기)' : '', d.done ? '했어요' : '', text].filter(Boolean).join(' · ');
    await insert(db, 'reqs', '번호', 'R-', 4, { 받은시각: now(), 접수번호: id, 가게이름: a['가게이름'], 경로: '사장님 답변', 내용: body, 상태: '새 요청', 최근수정: now() });
    if (tk) await db.prepare(`UPDATE tasks SET "메모" = CASE WHEN COALESCE("메모", '') = '' THEN ?1 ELSE "메모" || char(10) || ?1 END, "최근수정" = ?2 WHERE "작업번호" = ?3`).bind('사장님 ' + now() + ': ' + body.replace(/^\[[^\]]*\]\s*/, ''), now(), ref).run();
    await later(db, 'mail', { subject: '사장님 답변: ' + a['가게이름'] + (label ? ' · ' + label : ''), body: id + '\n' + body + '\n\n관리페이지 요청 탭에서 이어서 처리해 주세요.' });
    await wakeClaude(env, { 접수번호: id, 가게이름: a['가게이름'], 작업: ref, 할일: label, 답변: body, 받은시각: now() });
    return { ok: true, next: NEXT_SAY };
  },
  async checkAnswer(db, d, env) { const a = await byKey(db, d.k); return a ? checkAnswer(db, a, d, { env, now, throttle, setCard, stash, queue, later, wake: o => wakeClaude(env, o, '가게나와 사장님 확인 답') }) : err(LINK); },
  // 우리 가게 알리기 TIP '했어요' (대표 2026-12-26 시안 v2): 번호만 기록. 할 일 완료나 알림에는 쓰지 않음
  async tipDone(db, d) {
    const a = await byKey(db, d.k); if (!a) return err(LINK);
    const no = Math.round(+d.no);
    if (!(no >= 1 && no <= 12)) return err('형식 오류');
    if (!await throttle(db, 'tp' + a['접수번호'], 30)) return err('잠시 뒤 다시 눌러 주세요');
    await db.prepare('INSERT OR IGNORE INTO tips ("접수번호","번호","시각") VALUES (?,?,?)').bind(a['접수번호'], no, now()).run();
    return { ok: true };
  },
  // 오늘의 한 줄 (대표 2026-12-26): 사장님이 적으면 '확인 전'. 관리페이지에서 '카드에 올리기'를 눌러야 카드에 보임. off면 내림
  async todaySet(db, d, env) {
    const a = await byKey(db, d.k); if (!a) return err(LINK);
    const id = a['접수번호'];
    if (!await throttle(db, 'td' + id, 10)) return err('잠시 뒤 다시 보내 주세요');
    const down = () => db.prepare(`UPDATE todays SET "상태" = '내림' WHERE "접수번호" = ? AND "상태" IN ('확인 전', '올림')`).bind(id).run();
    if (d.off) { await down(); return { ok: true, line: null }; }
    const kind = TODAY_KINDS.includes(d.kind) ? d.kind : '알려요', text = s(d.text, 40), until = String(d.until || '');
    if (text.length < 2) return err('한 줄을 적어 주세요');
    if (!date(until) || until < day() || until > day(14)) return err('언제까지 보일지 골라 주세요 (2주 안)');
    await down();
    await db.prepare('INSERT INTO todays ("접수번호","가게이름","종류","글","끝날","상태","받은시각") VALUES (?,?,?,?,?,?,?)').bind(id, a['가게이름'], kind, text, until, '확인 전', now()).run();
    await later(db, 'mail', { subject: '오늘의 한 줄: ' + a['가게이름'], body: id + '\n[' + kind + '] ' + text + ' (' + until + '까지)\n\n관리페이지 할 일에서 \'카드에 올리기\'를 눌러 주세요.' });
    return { ok: true, line: await todayOut(db, id, false) };
  },
  // 카드에서 누른 수 (사람 정보 없이 숫자만). 측정 시작 전에는 받지 않음. 사장님 본인은 카드 쪽에서 아예 보내지 않음
  async ev(db, d) {
    if (Date.now() < COUNT_AT) return { ok: true };
    // 처리방침 안내에 '서버에서도 센다'는 문장을 넣은 뒤 대표 허락으로 meta evcount='1'일 때만 셈 (플랜 스레드 12-26)
    if (!await db.prepare("SELECT 1 AS x FROM meta WHERE k = 'evcount' AND v = '1'").first()) return { ok: true };
    const e = EV_KINDS[d.e]; if (!e) return err('형식 오류');
    const id = await storeOfPath(db, d.p); if (!id) return err('형식 오류');
    if (!await throttle(db, 'ev' + id, 300)) return { ok: true }; // 10분에 300번 넘게는 세지 않음
    await db.prepare('INSERT INTO evs ("접수번호","날","종류",n) VALUES (?,?,?,1) ON CONFLICT("접수번호","날","종류") DO UPDATE SET n = n + 1').bind(id, day(), e).run();
    return { ok: true };
  },
  // 개선 요청 (대표 2026-12-25 "문의 배너에 개선요청사항을 추가해줘 시스템이나 기능 요청 등"): 요청 표에 '개선 요청'으로 들어가고 대표 메일
  async idea(db, d, env) {
    const a = await byKey(db, d.k); if (!a) return err(LINK);
    const kind = IDEA_KINDS.includes(d.kind) ? d.kind : '기타', text = s(d.text, 1000);
    if (text.length < 2) return err('어떤 점인지 적어 주세요');
    if (!await throttle(db, 'id' + a['접수번호'], 5)) return err('잠시 뒤 다시 보내 주세요');
    const no = await insert(db, 'reqs', '번호', 'R-', 4, { 받은시각: now(), 접수번호: a['접수번호'], 가게이름: a['가게이름'], 경로: '개선 요청', 내용: '[' + kind + '] ' + text, 상태: '새 요청', 최근수정: now() });
    await later(db, 'mail', { subject: '개선 요청: ' + a['가게이름'], body: '[' + kind + '] ' + text });
    await wakeClaude(env, { 접수번호: a['접수번호'], 번호: no, 종류: kind, 내용: text }, '가게나와 개선 요청');
    return { ok: true };
  },
  // 수정 요청 (대표 2026-12-25 "그 리스트에서 수정 요청 그러면 그아래 수정 요청 리스트가 만들어져서 이력관리를 고객이 보게"): 보낸 요청 하나에 덧붙는 요청. 내용 앞 [번호]로 이어짐
  async reqFix(db, d, env) {
    const a = await byKey(db, d.k); if (!a) return err(LINK);
    const ref = String(d.ref || '').slice(0, 30), cancel = d.kind === '취소', text = s(d.text, 1000), at = now();
    if (!cancel && text.length < 2) return err('고칠 내용을 적어 주세요');
    if (!await throttle(db, 'rf' + a['접수번호'], 10)) return err('잠시 뒤 다시 보내 주세요');
    // 상태 기준 (대표 2026-12-25 "접수중일 때는 바로 수정으로 넘기고 … 처리중부터는 완료 후 수정이 진행"): 접수면 원래 요청을 바로 고치고, 처리 중·완료면 새 수정 요청으로 이어 받음
    const r = /^R-\d+$/.test(ref) ? await db.prepare('SELECT "상태","내용","경로" FROM reqs WHERE "번호" = ? AND "접수번호" = ?').bind(ref, a['접수번호']).first() : null;
    const n = /^N-\d+$/.test(ref) ? await db.prepare('SELECT "처리","문구" FROM notes WHERE "번호" = ? AND "휴대폰" = ?').bind(ref, a['휴대폰']).first() : null;
    const ok = r || n || (/^CQ-\d+$/.test(ref) ? await db.prepare('SELECT 1 FROM checks WHERE "번호" = ? AND "접수번호" = ?').bind(ref, a['접수번호']).first()
      : /^[A-Za-z0-9-]{2,30}$/.test(ref) && !/^[RN]-\d+$/.test(ref)); // 그 밖은 가게나와가 여쭌 일(작업·계획·지도 번호): 이 가게 링크로만 들어오므로 번호 모양만 봄
    if (!ok) return err('그 요청을 찾지 못했어요');
    const mail = (t, b) => later(db, 'mail', { subject: t + ': ' + a['가게이름'] + ' (' + ref + ')', body: b });
    const st = r ? r['상태'] : n ? (!n['처리'] ? '새 요청' : /^처리 중/.test(n['처리']) ? '처리 중' : '완료') : '완료';
    // 취소는 접수·답변 대기에서만 (대표 2026-12-25 "취소는 접수중 답변대기만 가능")
    if (cancel && st !== '새 요청' && st !== '답변 대기') return err('처리 중이거나 끝난 요청은 취소할 수 없어요. 바꿀 내용을 적어 주세요');
    if (r && st === '답변 대기') { // 사장님 답 → 원래 요청에 붙이고 다시 처리 중
      if (cancel) await db.prepare('UPDATE reqs SET "상태" = \'완료\', "처리메모" = ?, "최근수정" = ? WHERE "번호" = ?').bind('사장님이 취소했어요' + (text ? ' · ' + text : ''), at, ref).run();
      else await db.prepare('UPDATE reqs SET "내용" = ?, "상태" = \'처리 중\', "최근수정" = ? WHERE "번호" = ?').bind(r['내용'] + '\n↳ 사장님 답 (' + at.slice(5, 16) + '): ' + text, at, ref).run();
      await mail(cancel ? '요청 취소' : '사장님 답 옴', cancel ? text || '취소' : text);
      if (!cancel) await wakeClaude(env, { 접수번호: a['접수번호'], 번호: ref, 답: text }, '가게나와 요청 답변');
      return { ok: true, mode: cancel ? 'now' : 'answer' };
    }
    if (r && st === '새 요청') {
      const pre = r['경로'] === '수정 요청' ? (/^\[[A-Za-z0-9-]{2,30}\] ?/.exec(r['내용']) || [''])[0] : ''; // 어느 요청에 딸린 수정인지 잇는 번호는 남김
      if (cancel) await db.prepare('UPDATE reqs SET "상태" = \'완료\', "처리메모" = ?, "최근수정" = ? WHERE "번호" = ?').bind('사장님이 취소했어요' + (text ? ' · ' + text : ''), at, ref).run();
      else await db.prepare('UPDATE reqs SET "내용" = ?, "최근수정" = ? WHERE "번호" = ?').bind(pre + text + ' (사장님 수정 ' + at.slice(5, 16) + ')', at, ref).run();
      await mail(cancel ? '요청 취소' : '요청 바뀜', cancel ? text || '취소' : '전: ' + r['내용'] + '\n후: ' + text);
      return { ok: true, mode: 'now' };
    }
    if (n && !n['처리']) {
      if (cancel) await db.prepare('UPDATE notes SET "처리" = ? WHERE "번호" = ?').bind('사장님 취소 ' + at, ref).run();
      else await db.prepare('UPDATE notes SET "문구" = ? WHERE "번호" = ?').bind(text + ' (사장님 수정 ' + at.slice(5, 16) + ')', ref).run();
      await mail(cancel ? '요청 취소' : '요청 바뀜', cancel ? text || '취소' : '전: ' + n['문구'] + '\n후: ' + text);
      return { ok: true, mode: 'now' };
    }
    await insert(db, 'reqs', '번호', 'R-', 4, { 받은시각: at, 접수번호: a['접수번호'], 가게이름: a['가게이름'], 경로: '수정 요청', 내용: '[' + ref + '] ' + (cancel ? '취소해 주세요' + (text ? ' · ' + text : '') : text), 상태: '새 요청', 최근수정: at });
    await mail(cancel ? '취소 요청' : '수정 요청', text || '취소');
    return { ok: true, mode: 'after' };
  },
  async changeAnswer(db, d) { const a = await byKey(db, d.k); return a ? changeAnswer(db, a, d, { now, throttle, later }) : err(LINK); },
  async foundOk(db, d) { const a = await byKey(db, d.k); return a ? foundOk(db, a, d, throttle) : err(LINK); },
  loginWays, kakaoLogin, smsSend,
  smsCheck: (db, d) => smsCheck(db, d, { throttle }),
  cardGet: cardAny, cardPhoto: cardAny, cardDrop: cardAny, cardSave: cardAny,
  upPhoto: upAny, upDrop: upAny, upSave: upAny
};
async function cardAny(db, d, env) { const a = await byKey(db, d.k); return a ? card(db, a, d, { env, now, throttle }) : err(LINK); }
async function upAny(db, d, env) { const a = await byKey(db, d.k); return a ? up(db, a, d, { env, now, throttle, taskAdd }) : err(LINK); }

// 사장님께 여쭌 일: '사장님 확인' 단계 작업 + 이번 주 사장님 할 일. 답을 보낸 것은 replied
function asksOf(tasks, reqs, plan, maps = []) {
  const done = (ref, at = '') => reqs.find(r => r['경로'] === '사장님 답변' && String(r['받은시각']) >= at && (String(r['내용']).startsWith('[' + ref + ' ') || String(r['내용']).startsWith('[' + ref + ']')));
  const L = tasks.filter(t => !t['완료일'] && t['단계'] === '사장님 확인').map(t => ({ ref: t['작업번호'], t: t['제목'] || t['종류'], sub: '가게나와가 여쭌 일', kind: /인증번호/.test(t['제목'] || '') ? 'code' : '' })); // 작업 메모는 안쪽 기록이라 보이지 않음
  if (plan && plan.now && plan.now.owner) L.push({ ref: 'W' + plan.now.n, t: plan.now.owner, sub: plan.now.n + '주차 사장님 할 일' });
  L.unshift(...maps.map(m => ({ ref: m.ref, t: m.t, sub: m.lead, how: m.how, at: m.at, kind: m.ref === 'MN-ready' ? 'code' : '' }))); // 지도 인증 안내
  return L.map(({ at, ...x }) => { const r = done(x.ref, at); return { ...x, replied: r ? r['받은시각'] : '' }; });
}
// 답이 오면 Claude 예약 작업을 바로 시작 (대표 '반영해' 2026-12-25). CLAUDE_FIRE_URL·CLAUDE_FIRE_TOKEN(서버 비밀값)이 있을 때만.
// 성함·휴대폰 번호는 보내지 않음. 실패해도 답 저장은 그대로(대표 메일이 함께 감)
const NEXT_SAY = '받았어요. 가게나와가 이어서 처리하고, 끝나면 카톡으로 알려 드릴게요.';
async function wakeClaude(env, o, head = '가게나와 사장님 답변') {
  // 처리방침 안내 뒤 2027-01-02 00:10(한국)부터만 (대표 '1월 2일부터' 2026-12-25). 고객 화면에는 '가게나와 AI'로만 씀
  if (Date.now() < START_AT) return;
  if (await env.DB.prepare("SELECT 1 AS x FROM meta WHERE k = 'ai_manual' AND v = '1'").first()) return; // 대표가 수동으로 바꾸면 AI를 깨우지 않음(두 번 처리 막기)
  if (!env.CLAUDE_FIRE_URL || !env.CLAUDE_FIRE_TOKEN || !/^https:\/\/api\.anthropic\.com\//.test(env.CLAUDE_FIRE_URL)) return;
  try {
    await fetch(env.CLAUDE_FIRE_URL, { method: 'POST', signal: AbortSignal.timeout(5000), headers: { Authorization: 'Bearer ' + env.CLAUDE_FIRE_TOKEN, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'experimental-cc-routine-2026-04-01', 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: head + '\n' + Object.entries(o).map(([k, v]) => k + ': ' + String(v || '').slice(0, 600)).join('\n') }) });
  } catch (e) { console.error('wake', e && e.message); }
}
async function taskAdd(db, d) {
  const items = d.items;
  if (!Array.isArray(items) || !items.length || items.length > 200) return err('작업 목록 오류');
  const base = 'INSERT INTO tasks ("접수번호","가게이름","종류","제목","단계","마감일","만든시각","최근수정") VALUES (?,?,?,?,?,?,?,?)';
  await db.batch([...items.map(f => db.prepare(base).bind(s(f['접수번호'], 30), s(f['가게이름'], 60), KINDS.includes(f['종류']) ? f['종류'] : '기타', s(f['제목'], 100),
    STAGES.includes(f['단계']) ? f['단계'] : '할 일', date(f['마감일']), now(), now())),
    db.prepare(`UPDATE tasks SET "작업번호" = 'T-' || printf('%04d', seq) WHERE "작업번호" IS NULL`)]);
  return { ok: true, n: items.length };
}
// 고칠 수 있는 칸만 고침
async function rowUpdate(db, t, idCol, allowed, enums, d, missing = '그 번호가 없어요') {
  const f = {}, src = d.fields || {};
  for (const k of allowed) {
    if (src[k] === undefined) continue;
    if (enums[k] && !enums[k].includes(src[k])) return err(k + ' 값 오류');
    f[k] = enums[k] ? src[k] : /일$/.test(k) ? date(src[k]) : k === '결과물링크' ? (/^https:\/\//.test(String(src[k])) ? s(src[k], 500) : '') : s(src[k], 1000);
  }
  f['최근수정'] = now();
  const k = Object.keys(f);
  const r = await db.prepare(`UPDATE ${t} SET ${k.map(x => q(x) + ' = ?')} WHERE ${q(idCol)} = ?`).bind(...k.map(x => f[x]), String(d.id)).run();
  return r.meta.changes ? { ok: true } : err(missing);
}
// 대표가 수동으로 한 일 남기기 + 서비스팀(예약 작업) 깨우기. 접수번호와 일 이름만
const AUTO_JOBS = { backup: '시트 백업', mail: '메일·파일 보내기', photo: '사진 드라이브로 옮기기', ai: '가게나와 AI 답변 읽기', alim: '알림톡 보내기' };
async function opsLog(db, env, job, store, text) {
  await db.prepare('INSERT INTO opslog ("시각","일","접수번호","내용") VALUES (?,?,?,?)').bind(now(), AUTO_JOBS[job] || s(job, 30), s(store, 30), s(text, 200)).run();
  await wakeClaude(env, { 일: AUTO_JOBS[job] || job, 접수번호: store || '', 내용: text || '' }, '가게나와 관리페이지 수동 처리');
}
const secured = {
  // 맛집 AI노트 글(대표 12-26 18:49): 초안 저장, 올리기·내리기·지우기, 다음 주에 적을 것
  async postSave(db, d) { return postSave(db, d, now()); },
  async postSet(db, d) { return postSet(db, d, now()); },
  // 손님 한마디: 공개·내리기(까닭 필수)·지우기, 사장님 답 올리기
  async saySet(db, d) { return saySet(db, d, now()); },
  // 그 업종을 열고 안내를 마쳤으면 그 업종 요청을 모두 지움(처리방침 '안내를 마칠 때까지')
  async opensClear(db, d) {
    const cat = s(d.cat, 40); if (!cat) return err('업종을 골라 주세요');
    const r = await db.prepare('DELETE FROM opens WHERE "업종" = ?').bind(cat).run();
    return { ok: true, n: r.meta.changes };
  },
  // 자동 일을 지금 한 번 직접 돌림 (안 될 때 대표가 누름)
  async runNow(db, d, env) {
    if (!['backup', 'mail', 'photo'].includes(d.job)) return err('그 일은 여기서 돌릴 수 없어요');
    if (d.job === 'backup') { await flush(env); const r = await backup(env).catch(e => ({ error: String(e.message || e) })); if (r && r.error) return err('백업이 안 됐어요: ' + r.error); }
    else await flush(env);
    await opsLog(db, env, d.job, '', '지금 하기를 눌렀어요');
    return { ok: true, auto: await autoStatus(db, env) };
  },
  // 자동·수동 바꾸기: ai(사장님 답변을 AI가 먼저 읽기), alim(알림톡). 알림톡 켜기는 열쇠와 템플릿 번호가 있어야 함
  async autoSet(db, d, env) {
    const on = !!d.on, k = d.job === 'ai' ? 'ai_manual' : d.job === 'alim' ? 'alimtalk' : '';
    if (!k) return err('그 일은 바꿀 수 없어요');
    if (d.job === 'alim' && on && (!env.SOLAPI_KEY || !env.SOLAPI_SECRET || !env.KAKAO_PFID)) return err('알림톡 열쇠가 서버에 아직 없어요');
    const v = d.job === 'ai' ? (on ? '0' : '1') : (on ? '1' : '0');
    await db.prepare('INSERT INTO meta (k, v) VALUES (?1, ?2) ON CONFLICT(k) DO UPDATE SET v = ?2').bind(k, v).run();
    await opsLog(db, env, d.job, '', on ? '자동으로 바꿨어요' : '수동으로 바꿨어요');
    return { ok: true, auto: await autoStatus(db, env) };
  },
  // 자동이 못 한 일을 대표가 직접 처리했다고 표시 (예: 못 간 알림톡을 복사해서 보냄)
  async opsDone(db, d, env) {
    if (d.job === 'alim') {
      const r = await db.prepare(`UPDATE alimtalk SET "상태" = '직접 보냄' WHERE "키" = ? AND "상태" IN ('도착 못 함', '확인 안 됨', '실패')`).bind(String(d.id)).run();
      if (!r.meta.changes) return err('그 알림톡이 없어요');
      const x = await db.prepare('SELECT "접수번호","종류" FROM alimtalk WHERE "키" = ?').bind(String(d.id)).first();
      await opsLog(db, env, 'alim', x['접수번호'], (KINDS_AT[x['종류']] || x['종류']) + ' 알림톡을 직접 보냈어요');
      return { ok: true };
    }
    return err('그 일은 여기서 표시할 수 없어요');
  },
  passSet,
  // 드라이브로 옮기기 전의 사진(사업자등록증 포함)을 관리페이지에서 봄
  photoGet: (db, d, env) => photoGet(env, d),
  homeUpdate,
  // 인증번호 꺼내기: 한 번 보면 지움
  async codeTake(db, d) {
    const store = s(d.store, 30); // 지도 할 일 번호(MN-ready)는 가게마다 같아서 접수번호가 있어야 함
    if (!/^T-/.test(String(d.id)) && !store) return err('접수번호가 필요해요');
    await db.prepare('DELETE FROM codes WHERE exp < ?').bind(Date.now()).run();
    const r = await db.prepare('SELECT * FROM codes WHERE "작업번호" = ?1 AND (?2 = \'\' OR "접수번호" = ?2) ORDER BY seq DESC LIMIT 1').bind(String(d.id), store).first();
    if (!r) return err('받은 번호가 없거나 10분이 지났어요');
    await db.prepare('DELETE FROM codes WHERE "작업번호" = ? AND "접수번호" = ?').bind(String(d.id), r['접수번호']).run();
    return { ok: true, code: r['번호'] };
  },
  foundSet: (db, d) => foundSet(db, d.fields || {}, now()),
  exposeAdd: (db, d) => exposeAdd(db, d.fields || {}, { now, day, date, bot: d.bot }),
  // 고객관리 플랜: 계획·바꿀 문장·월요일 리포트 (보내기는 카톡 복사, 자동 발송 없음)
  planSet: (db, d) => planSet(db, d, now),
  changeAdd: (db, d) => changeAdd(db, d, now),
  changeUpdate: (db, d) => changeUpdate(db, d, now),
  reportList: (db, d) => reportList(db, d, { day }),
  reportMake: (db, d, env) => reportMake(db, d, { now, day, host: env.HOST }),
  reportSave: (db, d, env) => reportSave(db, d, { now, host: env.HOST }),
  // 사장님 확인 요청: 넣기(관리자·서비스팀) / 묶어 보내기(하루 한 번, 알림톡이 켜져 있으면 5번으로, 아니면 복사) / 반영
  checkAdd: (db, d) => checkAdd(db, d, { now, insert }),
  checkUpdate: (db, d) => checkUpdate(db, d, { now, setCard }),
  async checkSend(db, d, env) {
    const test = await isTest(db, s(d.id, 30));
    const r = await checkSend(db, d, { now, day, host: env.HOST, test });
    if (!r.ok) return r;
    const insertSent = f => insert(db, 'sent', '번호', 'S-', 5, { 보낸시각: now(), ...f });
    let alim = null;
    if (await alimOn(env, 'ask')) alim = await alimSend(env, { kind: 'ask', a: r.a, vars: { 가게이름: (test ? '(시험) ' : '') + r.a['가게이름'], 할일: '가게 정보 ' + r.n + '가지 확인', 기한: r.due ? md(r.due) + '까지' : '가능하실 때' }, ref: 'cq:' + r.ids.join(','), insertSent });
    if (!alim || !alim.ok) await insertSent({ 접수번호: r.a['접수번호'], 가게이름: r.a['가게이름'], 종류: '확인 부탁', 내용: r.kakao });
    return { ok: true, n: r.n, kakao: r.kakao, alim: !!(alim && alim.ok) };
  },
  reportSend: (db, d, env) => reportSend(db, d, { now, env, insertSent: f => insert(db, 'sent', '번호', 'S-', 5, { 보낸시각: now(), ...f }) }),
  // 관리페이지: 오늘의 한 줄을 카드에 올리기(on) / 안 올리기
  async todayPost(db, d) {
    const r = await db.prepare('SELECT * FROM todays WHERE seq = ?').bind(+d.seq || 0).first();
    if (!r) return err('그 한 줄이 없어요');
    if (!['확인 전', '올림'].includes(r['상태'])) return err('사장님이 이미 내렸거나 바꿨어요');
    await db.prepare('UPDATE todays SET "상태" = ?, "올린시각" = ? WHERE seq = ?').bind(d.on ? '올림' : '안 올림', d.on ? now() : '', r.seq).run();
    return { ok: true };
  },
  async list(db, d, env) {
    // Claude 예약 작업(봇 키)에는 필요한 칸만: 성함·휴대폰·현황키·결제·가입 동의·보낸 카톡·카카오 구분값은 주지 않음 (처리방침 약속)
    const T = d.bot ? BOT_COLS : { apply: '*', notes: '*', tasks: '*', pays: '*', sent: '*', reqs: '*', ups: '*', joins: '*', cards: '*', exposes: '*', consents: '*', plans: '*', reports: '*', changes: '*', checks: '*', todays: '*', mats: '*', opens: '*', posts: '*', says: '*' };
    // 처리방침에 알린 날(START_AT) 전에는 Claude 열쇠로 시험 가게(meta teststores) 것만 보임
    const T1 = `"접수번호" <> '' AND instr(',' || replace(COALESCE((SELECT v FROM meta WHERE k = 'teststores'), ''), ' ', '') || ',', ',' || "접수번호" || ',') > 0`;
    const W = t => !d.bot || Date.now() >= START_AT ? '' : t === 'notes' ? ` WHERE "휴대폰" IN (SELECT "휴대폰" FROM apply WHERE ${T1})` : ` WHERE ${T1}`;
    const K = Object.keys(T), r = await db.batch(K.map(t => db.prepare(`SELECT ${T[t] === '*' ? '*' : 'seq, ' + T[t].map(q).join(', ')} FROM ${t}${W(t)} ORDER BY seq`)));
    const stuck = d.bot ? null : await db.prepare("SELECT count(*) AS n, min(at) AS at FROM outbox WHERE op = 'photo' AND at < ?").bind(Date.now() - 36e5).first();
    const alimBad = d.bot ? [] : await alimProblems(db);
    // 관리페이지 '자동으로 하는 일': 실제로 켜져 있는 것만 자동으로 표시 (대표 12-25 "자동처리는 자동으로 표기하고, 내가 할일만 따로")
    const auto = d.bot ? null : await autoStatus(db, env);
    return { ok: true, states: STATES, ...(auto ? { auto } : {}), ...(alimBad.length ? { alimBad } : {}), ...(stuck && stuck.n ? { photoWait: { n: stuck.n, since: new Date(stuck.at + 9 * 36e5).toISOString().slice(0, 16).replace('T', ' ') } } : {}), ...Object.fromEntries(K.map((t, i) => [t, rows(r[i])])) };
  },
  async update(db, d) {
    const f = { ...(d.fields || {}) }, month1 = v => { const [y, m, n] = v.split('-').map(Number); return new Date(Date.UTC(y, m, n)).toISOString().slice(0, 10); } /* 한 달 뒤 같은 날 (대표 12-24: 한 달 무료) */;
    const a = await db.prepare('SELECT "체험시작일","유료전환일" FROM apply WHERE "접수번호" = ?').bind(String(d.id)).first();
    if (!a) return err('그 접수번호가 없어요');
    if (f['체험시작일'] !== undefined) { if (!date(f['체험시작일']) || isNaN(Date.parse(f['체험시작일']))) return err('날짜 형식 오류'); }
    else if (f['상태'] === '체험 중' && !a['체험시작일']) f['체험시작일'] = day();
    delete f['유료전환일'];
    if (f['체험시작일']) f['유료전환일'] = month1(f['체험시작일']);
    else if (f['상태'] === '유료' && !a['유료전환일']) f['유료전환일'] = day();
    if (f['상태'] === '해지') await db.prepare('DELETE FROM says WHERE "접수번호" = ?').bind(String(d.id)).run(); // 손님 한마디는 가게가 그만둘 때까지만 둠(처리방침)
    return rowUpdate(db, 'apply', '접수번호', ['상태', '체험시작일', '유료전환일', '담당메모', '부가서비스', '사장님성함', '홈페이지디자인'], { 상태: STATES }, { id: d.id, fields: f });
  },
  taskAdd,
  taskUpdate: (db, d) => rowUpdate(db, 'tasks', '작업번호', ['종류', '제목', '단계', '마감일', '결과물링크', '메모', '완료일'], { 단계: STAGES, 종류: KINDS }, d),
  payUpdate: (db, d) => rowUpdate(db, 'pays', '결제번호', ['상태', '입금일', '메모'], { 상태: PAY_STATES }, d),
  // 작업 시작 = 자동 '처리 중' (대표 2026-12-25 "접수중일때 너가 작업을 시작하면 바로 자동으로 처리중으로 바꿔"): 접수(새 요청)에 메모를 적는 등 상태 없이 손대면 처리 중으로. 이 뒤의 사장님 수정은 새 수정 요청이 됨
  async reqUpdate(db, d) {
    const f = { ...(d.fields || {}) };
    if (!f['상태'] && s(f['처리메모'], 1000)) { const r = await db.prepare('SELECT "상태" FROM reqs WHERE "번호" = ?').bind(String(d.id)).first(); if (r && r['상태'] === '새 요청') f['상태'] = '처리 중'; }
    return rowUpdate(db, 'reqs', '번호', ['상태', '처리메모', '접수번호', '가게이름'], { 상태: REQ_STATES }, { ...d, fields: f });
  },
  // 서비스팀(Claude)이 요청을 맡을 때 부름: 접수일 때만 처리 중으로 바꾸고, 이미 처리 중·완료면 그대로
  async reqStart(db, d) {
    const id = String(d.id);
    const r = /^N-\d+$/.test(id) ? await db.prepare('UPDATE notes SET "처리" = ? WHERE "번호" = ? AND ("처리" IS NULL OR "처리" = \'\')').bind('처리 중 ' + now(), id).run() // 사장님 글·사진: '처리 중 시각'을 적어 시작 표시
      : await db.prepare('UPDATE reqs SET "상태" = \'처리 중\', "최근수정" = ? WHERE "번호" = ? AND "상태" = \'새 요청\'').bind(now(), id).run();
    return { ok: true, started: !!r.meta.changes };
  },
  async payAdd(db, d) {
    // 요금은 부가세 포함(대표 2026-12-26). 합계가 오면 그것이 받을 돈이고 공급가·부가세는 그 안에서 나눔. 합계 없이 금액만 오면 예전처럼 금액=공급가
    const f = d.fields || {}, tot = Math.max(0, Math.round(+f['합계'] || 0)), amt = tot ? Math.round(tot / 1.1) : Math.max(0, Math.round(+f['금액'] || 0)), sum = tot || Math.round(amt * 1.1);
    if (!date(f['결제예정일'])) return err('결제일 오류');
    await insert(db, 'pays', '결제번호', 'P-', 4, { 접수번호: s(f['접수번호'], 30), 가게이름: s(f['가게이름'], 60), 결제예정일: f['결제예정일'], 금액: String(amt), 부가세: String(sum - amt),
      합계: String(sum), 상태: PAY_STATES.includes(f['상태']) ? f['상태'] : '예정', 입금일: date(f['입금일']), 메모: s(f['메모'], 300), 최근수정: now() });
    return { ok: true };
  },
  async sentAdd(db, d) {
    const f = d.fields || {}; if (!s(f['내용'], 5000)) return err('내용이 비었어요');
    await insert(db, 'sent', '번호', 'S-', 5, { 보낸시각: now(), 접수번호: s(f['접수번호'], 30), 가게이름: s(f['가게이름'], 60), 종류: s(f['종류'], 20), 내용: String(f['내용']).slice(0, 5000) });
    return { ok: true };
  },
  async reqAdd(db, d) {
    const f = d.fields || {}; if (!s(f['내용'], 2000)) return err('내용이 비었어요');
    await insert(db, 'reqs', '번호', 'R-', 4, { 받은시각: now(), 접수번호: s(f['접수번호'], 30), 가게이름: s(f['가게이름'], 60), 경로: s(f['경로'], 20), 내용: s(f['내용'], 2000), 상태: '새 요청', 최근수정: now() });
    return { ok: true };
  },
  async noteDone(db, d) {
    const r = await db.prepare('UPDATE notes SET "처리" = ? WHERE "번호" = ?').bind(d.done ? '반영 ' + now() : '', String(d.id)).run();
    return r.meta.changes ? { ok: true } : err('그 번호가 없어요');
  },
  mapList: async db => ({ ok: true, ask: true, maps: rows(await db.prepare('SELECT * FROM maps ORDER BY seq').all()) }),
  mapUpdate: (db, d) => mapUpdate(db, d, now),
  // 옮기기(moveIn): 시트 자료를 가져와 비교하고 똑같을 때만 새 서버를 켬. 되돌리기(moveBack): 시트에 백업한 뒤 Apps Script로 돌아감
  async moveIn(db, d, env) {
    if (await isLive(env)) return err('이미 옮겼어요');
    const r = await importAll(env);
    if (r.same) await setLive(db, '1');
    return { ...r, live: !!r.same };
  },
  async moveBack(db, d, env) {
    if (!await isLive(env)) return err('아직 옮기기 전이에요');
    await flush(env); await backup(env);
    const r = await compare(env);
    if (r.same) await setLive(db, '0');
    return { ...r, live: !r.same };
  },
  compare: (db, d, env) => compare(env)
};
const setLive = (db, v) => db.prepare("INSERT INTO meta (k, v) VALUES ('live', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(v).run();
const MOVE = { moveIn: 1, moveBack: 1, compare: 1 };
const READ = ['sayInfo', 'photoGet', 'codeTake', 'reportList', 'passSet', 'loginWays', 'cardGet', 'page', 'pages', 'status', 'list', 'mapGet', 'mapList', 'upGet', 'compare', 'moveIn', 'moveBack'];
// 저장한 뒤 메일·파일 보내기는 뒤에서 하고, 시트 백업이 필요하다고 표시
const KINDS_AT = { join: '가입 완료', first: '첫 점검 결과', card: '카드 확인 부탁', weekly: '주간 결과', ask: '사장님 확인 필요', done: '답변 처리 완료', apply: '신청 접수', made: '신청하신 일 완성' };
async function autoStatus(db, env) {
  const m = Object.fromEntries((await db.prepare("SELECT k, v FROM meta WHERE k IN ('backup', 'dirty', 'photoSweep', 'alimtalk') UNION ALL SELECT k, v FROM meta WHERE k = 'ai_manual' AND v = '1'").all()).results.map(x => [x.k, x.v]));
  const t = v => { const n = parseInt(String(v || ''), 10); return n ? new Date(n + 9 * 36e5).toISOString().slice(0, 16).replace('T', ' ') : ''; };
  const wait = (await db.prepare("SELECT count(*) AS n FROM outbox WHERE op IN ('mail', 'text', 'trash')").first()).n;
  const alim = []; for (const k of ['join', 'first', 'card', 'weekly', 'ask', 'done', 'apply', 'made']) if (await alimOn(env, k)) alim.push(k);
  return { backupAt: t(m.backup), backupBehind: !!m.dirty && m.dirty !== m.backup, mailWait: wait, sheet: !!env.FILES_URL,
    ai: Date.now() >= START_AT && !!env.CLAUDE_FIRE_URL && !!env.CLAUDE_FIRE_TOKEN && !m.ai_manual, aiManual: !!m.ai_manual, aiKeys: !!env.CLAUDE_FIRE_URL && !!env.CLAUDE_FIRE_TOKEN, aiFrom: '1월 2일 0시 10분',
    alim, alimKeys: !!env.SOLAPI_KEY && !!env.SOLAPI_SECRET && !!env.KAKAO_PFID, alimSwitch: m.alimtalk === '1',
    log: rows(await db.prepare('SELECT * FROM opslog ORDER BY seq DESC LIMIT 10').all()) };
}
// 알림톡 자동 발송 자리 (대표 12-25 문구 8종 '이대로 심사 준비'). 스위치·열쇠·템플릿 번호가 없으면 아무것도 안 함(alimOn).
// 같은 안내는 alimtalk 표의 키로 한 번만. 시험 가게에는 5번(확인 필요)을 보내지 않음. 3번(카드 확인)과 겹치는 카드 작업은 5번에서 뺌
const md = v => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(String(v || '')); return m ? +m[2] + '월 ' + +m[3] + '일' : ''; };
async function autoAlim(env, action, d, r) {
  const db = env.DB, A = id => db.prepare('SELECT * FROM apply WHERE "접수번호" = ?').bind(String(id)).first();
  const ins = f => insert(db, 'sent', '번호', 'S-', 5, { 보낸시각: now(), ...f });
  const go = async (kind, a, vars, ref) => { if (!a || !await alimOn(env, kind)) return null; if (b.test) vars.가게이름 = '(시험) ' + a['가게이름']; return alimSend(env, { kind, a, vars: { 가게이름: a['가게이름'], ...vars }, ref, insertSent: ins }); };
  const b = { test: false }, mark = async a => { b.test = !!a && await isTest(db, a['접수번호']); return a; };
  // 1 가입 완료
  if (action === 'apply' && d.source === '가입' && r.id) { const a = await mark(await A(r.id)); return go('join', a, { 완료예정: md(day(1)) + ' 오후 6시' }, 'join'); }
  // 2 첫 점검 결과 (그 가게의 첫 노출 점검 기록일 때)
  if (action === 'exposeAdd') {
    const f = d.fields || {}, a = await mark(await A(f['접수번호'])); if (!a) return;
    const n = (await db.prepare('SELECT count(*) AS n FROM exposes WHERE "접수번호" = ?').bind(a['접수번호']).first()).n; if (n !== 1) return;
    const ok = ['카카오맵', '네이버', '구글', '티맵'].filter(k => f[k] === '나와요').length;
    return go('first', a, { 나온수: f['AI'] === '' || f['AI'] == null ? '' : +f['AI'], 맞는수: ok, 다음할일: ok < 4 ? '지도 ' + (4 - ok) + '곳 바로잡기' : '카드 소개 다듬기' }, 'first');
  }
  // 3 카드 확인 부탁 (관리페이지에서 '내 가게 카드 완성'을 보낼 때)
  if (action === 'sentAdd' && (d.fields || {})['종류'] === '내 가게 카드 완성') {
    const a = await mark(await A(d.fields['접수번호'])); if (!a) return;
    const c = await cardOut(db, a['접수번호']) || {}, h = await db.prepare('SELECT * FROM homes WHERE "접수번호" = ?').bind(a['접수번호']).first() || {};
    const items = (c.items || []).map(i => i.n || i).filter(Boolean).join(', ') || a['대표상품'];
    return go('card', a, { 영업시간: c.hours || h['영업시간'] || '', 전화: c.tel || h['전화'] || '', 대표상품: items }, 'card');
  }
  // 6 답변 처리 완료 (사장님이 보낸 사진·글, 사장님 답변 요청을 처리했을 때)
  if (action === 'noteDone' && d.done) {
    const n = await db.prepare('SELECT * FROM notes WHERE "번호" = ?').bind(String(d.id)).first(); if (!n) return;
    const a = await mark(await db.prepare('SELECT * FROM apply WHERE "휴대폰" = ? ORDER BY seq DESC LIMIT 1').bind(n['휴대폰']).first());
    const k = n['사진'] ? n['사진'].split('\n').length : 0;
    return go('done', a, { 요청내용: n['문구'] || (k ? '사진 ' + k + '장' : ''), 처리결과: '반영했어요' }, 'note:' + n['번호']);
  }
  if (action === 'reqUpdate' && (d.fields || {})['상태'] === '완료') {
    const q = await db.prepare('SELECT * FROM reqs WHERE "번호" = ?').bind(String(d.id)).first();
    if (!q || !['사장님 답변', '카드 확인'].includes(q['경로'])) return;
    const a = await mark(await A(q['접수번호']));
    return go('done', a, { 요청내용: String(q['내용'] || '').replace(/^\[[^\]]*\]\s*/, ''), 처리결과: '처리했어요' }, 'req:' + q['번호']);
  }
  // 6 답변 처리 완료: 사장님 확인 요청을 대표·팀이 반영했을 때 (자동 반영은 화면에서 바로 알려 드려서 보내지 않음)
  if (action === 'checkUpdate' && ['apply', 'teamDone'].includes(d.op)) {
    const c = await db.prepare('SELECT * FROM checks WHERE "번호" = ?').bind(String(d.id)).first();
    if (!c || c['상태'] !== '반영함') return;
    const a = await mark(await A(c['접수번호']));
    return go('done', a, { 요청내용: c['질문'], 처리결과: '반영했어요' }, 'cq:' + c['번호']);
  }
  // 7 신청 접수 (홈페이지 만들기 신청을 처음 보낼 때)
  if (action === 'upSave' && r.first) { const a = await mark(await A(r.store)); return go('apply', a, { 서비스: '맞춤 홈페이지', 다음안내: '몇 시간 뒤 시안을 보내 드려요' }, 'up'); }
  // 8 신청하신 일 완성 (홈페이지·쇼츠 작업을 넘김 완료로)
  if (action === 'taskUpdate' && (d.fields || {})['단계'] === '넘김 완료') {
    const t = await db.prepare('SELECT * FROM tasks WHERE "작업번호" = ?').bind(String(d.id)).first();
    const svc = t && ({ '홈페이지 업그레이드': '맞춤 홈페이지', '쇼츠': '가게 쇼츠' })[t['종류']]; if (!svc) return;
    const a = await mark(await A(t['접수번호']));
    return go('made', a, { 서비스: svc, 완성일: md(t['완료일'] || day()) }, 'made:' + t['작업번호']);
  }
  // 5 사장님 확인 필요: 할 일이 새로 생길 수 있는 저장 뒤에 그 가게의 할 일을 보고, 아직 안 보낸 것만
  const sid = action === 'mapUpdate' ? d.id : ['taskUpdate', 'taskAdd'].includes(action) ? (d.fields || {})['접수번호'] || (d.id && ((await db.prepare('SELECT "접수번호" AS x FROM tasks WHERE "작업번호" = ?').bind(String(d.id)).first()) || {}).x) : '';
  if (sid) {
    const a = await mark(await A(sid)); if (!a || b.test || !await alimOn(env, 'ask')) return;
    const tasks = rows(await db.prepare('SELECT * FROM tasks WHERE "접수번호" = ? ORDER BY seq').bind(a['접수번호']).all()).filter(t => t['종류'] !== CARD && t['종류'] !== '기본 홈페이지');
    const reqs = rows(await db.prepare('SELECT * FROM reqs WHERE "접수번호" = ? ORDER BY seq').bind(a['접수번호']).all());
    for (const x of asksOf(tasks, reqs, null, await mapAsks(db, a['접수번호']))) {
      if (x.replied || /^W\d/.test(x.ref)) continue;
      const t = tasks.find(y => y['작업번호'] === x.ref);
      await go('ask', a, { 할일: x.t, 기한: t && t['마감일'] ? md(t['마감일']) + '까지' : '가능하실 때' }, 'ask:' + x.ref + ':' + (x.at || (t && t.seq) || ''));
    }
  }
}
async function after(env, ctx, action, r, d = {}) {
  if (!r.ok || READ.includes(action)) return r;
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('dirty', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(Date.now() + '-' + crypto.randomUUID()).run();
  ctx.waitUntil(flush(env));
  ctx.waitUntil(autoAlim(env, action, d, r).catch(e => console.error('알림톡 자동', action, String(e))));
  return r;
}
// 옮기기 전(live가 아님)에는 받은 요청을 그대로 Apps Script로 넘기고, 옮긴 뒤에는 여기서 처리함
export const isLive = async env => !!(await env.DB.prepare("SELECT 1 AS x FROM meta WHERE k = 'live' AND v = '1'").first());
export async function api(raw, env, ctx, auth = '') {
  let d; try { d = JSON.parse(raw); } catch (e) { return err('형식 오류'); }
  if (!d || typeof d !== 'object') return err('형식 오류');
  // Claude 전용 열쇠는 머리글(Authorization: Bearer)로도 받음: 열쇠를 Claude 설정의 '네트워크 비밀값'에 두면 Claude도 값을 볼 수 없음. 관리자 비밀번호는 머리글로 받지 않음
  if (d.key === undefined && env.BOT_KEY && auth) {
    const v = auth.replace(/^(\s*Bearer\b\s*)+/i, '').trim(); // 붙여 넣을 때 빈칸이나 Bearer가 빠지거나 겹쳐도 열쇠가 같으면 받음
    if (v === env.BOT_KEY) d.key = env.BOT_KEY;
    else console.log('Claude 열쇠가 다름: 길이', v.length, '(맞는 길이 ' + env.BOT_KEY.length + ')', /^[0-9a-f]*$/.test(v) ? '글자 종류 맞음' : '다른 글자 섞임'); // 값은 남기지 않음
  }
  if (!Object.hasOwn(MOVE, d.action) && !await isLive(env).catch(() => false)) {
    const r = await fetch(env.FILES_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: raw });
    return r.json().catch(() => err('서버 오류'));
  }
  return handle(d, env, ctx);
}
export async function scheduled(env) { if (await isLive(env)) { await env.DB.prepare('DELETE FROM codes WHERE exp < ?').bind(Date.now()).run(); /* 안 꺼낸 인증번호도 10분 뒤 지움 */ await dropOldOpens(env.DB); await flush(env); await backup(env); } }
// 처리방침에 알린 날(START_AT) 전에는 Claude 열쇠로 시험 가게 것만 보고 고침 (list는 안에서 거름)
async function botReach(db, d) {
  if (Date.now() >= START_AT || d.action === 'list') return true;
  const get = async (sql, id) => ((await db.prepare(sql).bind(String(id)).first()) || {}).x, f = d.fields || {};
  const to = f['접수번호'] === undefined ? null : String(f['접수번호']);
  const own = { changeAdd: () => to, checkAdd: () => to, exposeAdd: () => to, reportMake: () => d.id, taskUpdate: () => get('SELECT "접수번호" AS x FROM tasks WHERE "작업번호" = ?', d.id), reqUpdate: () => get('SELECT "접수번호" AS x FROM reqs WHERE "번호" = ?', d.id),
    reqStart: () => /^N-/.test(String(d.id)) ? get('SELECT a."접수번호" AS x FROM notes n JOIN apply a ON a."휴대폰" = n."휴대폰" WHERE n."번호" = ? ORDER BY a.seq DESC LIMIT 1', d.id) : get('SELECT "접수번호" AS x FROM reqs WHERE "번호" = ?', d.id) }[d.action];
  const id = own && await own(); // reportList는 여러 가게가 섞여 있어 그날까지 막음
  return !!id && await isTest(db, id) && (to === null || await isTest(db, to));
}
async function handle(d, env, ctx) {
  try {
    if (Object.hasOwn(open, d.action)) return await after(env, ctx, d.action, await open[d.action](env.DB, d, env), d);
    if (Object.hasOwn(secured, d.action)) {
      const who = await admin(env, d.key, d.action);
      if (!who) return err('관리자 키가 맞지 않아요');
      if (who === 'bot' && !await botReach(env.DB, d)) return err('1월 2일 전에는 시험 가게만 볼 수 있어요');
      return await after(env, ctx, d.action, await secured[d.action](env.DB, { ...d, bot: who === 'bot' }, env), d);
    }
    return err('알 수 없는 요청');
  } catch (e) { console.error(d.action, e); return err('서버 오류'); }
}
