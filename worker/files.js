// 드라이브 저장·알림 메일·구글 시트 백업은 기존 Apps Script의 'helper' 요청으로 맡김.
// FILES_URL이 없으면(시험판) 실제로 보내지 않고 성공한 것처럼 답함
import { sendPhoto, trashId, isLocal, sweep } from './photos.js';
import { alimCheck } from './alimtalk.js';
export async function gas(env, op, d) {
  if (!env.FILES_URL) return { ok: true, id: 'trial-' + crypto.randomUUID(), url: 'https://example.com/trial-photo', folder: 'https://example.com/trial-folder' };
  const r = await fetch(env.FILES_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ ...d, action: 'helper', op, key: env.ADMIN_KEY }) });
  const j = await r.json(); // 구글이 오류 화면(HTML)을 보내면 여기서 실패로 처리됨
  if (!j.ok) throw new Error(op + ': ' + j.error);
  return j;
}
// 메일과 글 파일은 먼저 저장해 두고 보냄. 실패하면 5분마다 다시 보내서 잃지 않음
// 사진(photo)은 횟수 제한 없이 계속 다시 보냄(서버에서 저절로 지우지 않음). 1시간 넘게 못 옮긴 사진은 관리페이지에 표시
export const later = (db, op, d) => db.prepare('INSERT INTO outbox (op, d, at) VALUES (?, ?, ?)').bind(op, JSON.stringify(d), Date.now()).run();
export async function flush(env) {
  const L = (await env.DB.prepare('SELECT seq, op, d FROM outbox WHERE lock < ? AND (tries < 2000 OR op = \'photo\') ORDER BY seq LIMIT 20').bind(Date.now()).all()).results;
  for (const o of L) {
    // 두 곳에서 같은 메일을 동시에 보내지 않게 1분 동안 맡아 둠
    const got = await env.DB.prepare('UPDATE outbox SET lock = ?1, tries = tries + 1 WHERE seq = ?2 AND lock < ?3').bind(Date.now() + 6e4, o.seq, Date.now()).run();
    if (!got.meta.changes) continue;
    try {
      const d = JSON.parse(o.d);
      if (o.op === 'photo') { await sendPhoto(env, d); await env.DB.prepare('DELETE FROM outbox WHERE seq = ?').bind(o.seq).run(); continue; }
      if (o.op === 'trash' && isLocal(d.id)) { d.id = await trashId(env, d.id); if (!d.id) { await env.DB.prepare('DELETE FROM outbox WHERE seq = ?').bind(o.seq).run(); continue; } }
      const r = await gas(env, o.op, d);
      if (o.op === 'text' && r.folder) await env.DB.prepare(`UPDATE ups SET "폴더" = ? WHERE "접수번호" = ? AND "폴더" = ''`).bind(r.folder, d.id).run();
      await env.DB.prepare('DELETE FROM outbox WHERE seq = ?').bind(o.seq).run();
    } catch (e) { console.error('outbox', o.op, String(e)); }
  }
  await sweep(env).catch(e => console.error('사진 정리', String(e)));
  await alimCheck(env).catch(e => console.error('알림톡 도착 확인', String(e)));
}

// 구글 시트 탭과 데이터베이스 표 짝. 번호 칸이 있는 표는 그 번호의 숫자를 순번으로 이어 씀
export const TABS = { apply: ['신청', '접수번호'], notes: ['사진문구', '번호'], tasks: ['작업', '작업번호'], pays: ['결제', '결제번호'], sent: ['보낸내역', '번호'], reqs: ['요청', '번호'], joins: ['가입'], maps: ['지도등록'], ups: ['업그레이드'], homes: ['홈페이지'], cards: ['가게카드'], exposes: ['노출점검'], founds: ['찾은정보'], logins: ['로그인'], consents: ['고객관리동의', '접수번호'], plans: ['고객관리계획'], reports: ['주간리포트', '번호'], changes: ['바꿀문장', '번호'], checks: ['사장님확인', '번호'], todays: ['오늘의한줄'], mats: ['맛집AI노트'], opens: ['오픈요청'], posts: ['노트글', '번호'], says: ['손님한마디', '번호'] }; // codes(인증번호)는 백업하지 않음. opens는 지우기·1년 삭제로 줄 수가 줄어듦(구글 쪽에서 줄어도 받고 시트에서도 지워져야 함). posts·says도 지우기·해지로 줄어듦
export const readAll = async db => {
  const T = Object.keys(TABS), r = await db.batch(T.map(t => db.prepare(`SELECT * FROM ${t} ORDER BY seq`)));
  return Object.fromEntries(T.map((t, i) => [t, r[i].results.map(({ seq, ...o }) => o)]));
};
export async function backup(env) {
  const m = Object.fromEntries((await env.DB.prepare("SELECT k, v FROM meta WHERE k IN ('dirty', 'backup')").all()).results.map(x => [x.k, x.v]));
  if (!m.dirty || m.dirty === m.backup) return false;
  const all = await readAll(env.DB);
  await gas(env, 'backup', { tabs: Object.fromEntries(Object.entries(TABS).map(([t, [n]]) => [n, all[t]])) });
  await env.DB.prepare("INSERT INTO meta (k, v) VALUES ('backup', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(m.dirty).run();
  return true;
}
// 구글 시트 → 데이터베이스
export async function importAll(env) {
  if (!env.FILES_URL) return { ok: false, error: '구글 시트와 연결되지 않은 시험판이에요' };
  const { tabs, salt, base } = await gas(env, 'dump', {}), db = env.DB;
  if (!salt) return { ok: false, error: '비밀번호 확인용 값을 받지 못했어요' };
  // 옮기기 전에는 시트가 원본이라, 전에 가져온 것은 비우고 새로 가져옴
  const st = Object.keys(TABS).map(t => db.prepare(`DELETE FROM ${t}`)), none = st.length;
  for (const [t, [n, idc]] of Object.entries(TABS)) {
    let seq = 0;
    for (const o of tabs[n] || []) {
      seq = Math.max(seq + 1, idc ? +(String(o[idc]).match(/(\d+)$/) || [0, 0])[1] : 0);
      const k = Object.keys(o).filter(x => x);
      st.push(db.prepare(`INSERT INTO ${t} (seq, ${k.map(x => '"' + x.replace(/"/g, '') + '"')}) VALUES (${['?', ...k.map(() => '?')]})`).bind(seq, ...k.map(x => o[x])));
    }
  }
  st.push(db.prepare("INSERT INTO meta (k, v) VALUES ('pin_salt', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(salt)); // 만들어 둔 비밀번호가 옮긴 뒤에도 맞게
  // 시트를 비운 뒤에도 옛 접수번호와 겹치지 않게: 새 번호는 적어도 base 다음부터 (AUTOINCREMENT가 지운 번호를 기억함)
  const top = Math.max(0, ...(tabs[TABS.apply[0]] || []).map(o => +(String(o['접수번호']).match(/(\d+)$/) || [0, 0])[1])), skip = +base > top;
  if (skip) st.push(db.prepare('INSERT INTO apply (seq) VALUES (?)').bind(+base), db.prepare('DELETE FROM apply WHERE seq = ?').bind(+base));
  await db.batch(st); // 하나라도 실패하면 전부 취소됨
  return { ...(await compare(env, tabs)), moved: st.length - none - 1 - (skip ? 2 : 0) };
}
export async function compare(env, tabs) {
  if (!env.FILES_URL) return { ok: false, error: '구글 시트와 연결되지 않은 시험판이에요' };
  tabs = tabs || (await gas(env, 'dump', {})).tabs;
  const all = await readAll(env.DB), diff = [], count = {};
  for (const [t, [n]] of Object.entries(TABS)) {
    const a = tabs[n] || [], b = all[t]; count[n] = [a.length, b.length];
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i] || {}, y = b[i] || {}, bad = [...new Set([...Object.keys(x), ...Object.keys(y)])].filter(k => String(x[k] ?? '') !== String(y[k] ?? ''));
      if (bad.length) diff.push({ 탭: n, 줄: i + 2, 칸: bad });
    }
  }
  return { ok: true, same: !diff.length, count, diff: diff.slice(0, 50) };
}
