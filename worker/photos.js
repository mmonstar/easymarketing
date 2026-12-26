// 사진은 서버 자료 폴더(/data/photos)에 먼저 두고 바로 답함 (대표 12-25 "구글시트가 느리면 DB를 만들어서 처리해").
// 구글 드라이브로는 outbox가 뒤에서 보내고, 저장된 것을 확인한 뒤에 표의 번호를 드라이브 번호로 바꾸고 서버 파일을 지움.
// 데이터베이스에는 사진을 넣지 않고 번호만 남김(매일 만드는 사본이 커지지 않게).
// 번호: Lp…(손님 화면·메일 링크로 열려도 되는 사진), Lx…(사업자등록증처럼 관리자만 보는 사진, 공개 주소로 열리지 않음)
// env.PHOTOS가 없으면(Cloudflare만 쓰는 예전 방식·시험판) 예전처럼 바로 구글에 저장함
import { gas, later } from './files.js';

export const isLocal = id => /^L[px][0-9a-f]{32}$/.test(String(id || ''));
export const localPath = id => '/photo/' + id + '.jpg';
export const driveThumb = id => 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w1000';

// 사진이 들어갈 수 있는 곳만 (표, 찾는 칸, 사진 칸, 바꿀 값: 드라이브 번호 id 또는 주소 url)
const REFS = {
  cards: ['접수번호', '사진', 'id'],
  ups: ['접수번호', '사진', 'id'],
  maps: ['접수번호', '등록증', 'url'],
  notes: ['번호', '사진', 'url'],
  checks: ['번호', '답사진', 'id'], // 사장님 확인 요청에 보낸 사진(공개 안 함)
};

// 사진을 받아 둠. 돌려주는 id를 표에 적은 뒤에 queue()를 불러야 함(먼저 부르면 뒤에서 '안 쓰는 사진'으로 보고 지울 수 있음)
export async function stash(env, put, pub) {
  if (!env.PHOTOS) { const f = await gas(env, 'put', put); return { id: f.id, url: f.url, folder: f.folder || '', local: false }; }
  const id = 'L' + (pub ? 'p' : 'x') + crypto.randomUUID().replace(/-/g, '');
  await env.PHOTOS.put(id, String(put.b));
  return { id, url: pub ? (env.HOST || 'https://gagenawa.co.kr') + localPath(id) : id, folder: '', local: true };
}
export async function queue(db, f, put, t, key) {
  if (!f.local) return;
  const { b, ...args } = put;
  await later(db, 'photo', { id: f.id, args, t, key, from: f.url });
}

// outbox에서 부름: 아직 표에 남아 있는 사진만 드라이브로 보냄
export async function sendPhoto(env, d) {
  const db = env.DB, R = REFS[d.t];
  if (!R || !isLocal(d.id)) return;
  const [k, c, to] = R;
  const done = await db.prepare('SELECT "드라이브" AS id, "주소" AS url FROM photos WHERE "번호" = ?').bind(d.id).first();
  const still = await db.prepare(`SELECT 1 AS x FROM ${d.t} WHERE "${k}" = ? AND instr("${c}", ?) > 0`).bind(String(d.key), d.id).first();
  if (!still && !done) { await env.PHOTOS.del(d.id); return; } // 보내기 전에 지웠거나 3장이 넘어 빠진 사진
  let f = done;
  if (!f) {
    const b = await env.PHOTOS.get(d.id);
    if (!b) { console.error('사진 파일 없음', d.t); return; }
    const g = await gas(env, 'put', { ...d.args, b });
    if (!g || !g.id) throw new Error('드라이브 저장 확인 안 됨');
    f = { id: g.id, url: g.url };
    // 먼저 짝을 적어 두어, 아래에서 실패해 다시 하더라도 드라이브에 두 번 올리지 않음
    await db.prepare('INSERT OR IGNORE INTO photos ("번호","드라이브","주소","옮긴시각") VALUES (?,?,?,?)').bind(d.id, f.id, f.url || '', new Date().toISOString()).run();
    if (d.t === 'ups' && g.folder) await db.prepare(`UPDATE ups SET "폴더" = ? WHERE "접수번호" = ? AND "폴더" = ''`).bind(g.folder, String(d.key)).run();
  }
  const from = d.t === 'notes' ? d.from : d.id, val = to === 'id' ? f.id : f.url;
  await db.prepare(`UPDATE ${d.t} SET "${c}" = replace("${c}", ?1, ?2) WHERE "${k}" = ?3 AND instr("${c}", ?4) > 0`).bind(from, val, String(d.key), d.id).run();
  await env.PHOTOS.del(d.id);
  // 드라이브로 보내는 사이에 지운 사진(또는 새로 바꾼 등록증)은 드라이브에도 남기지 않음
  if (!await db.prepare(`SELECT 1 AS x FROM ${d.t} WHERE "${k}" = ? AND instr("${c}", ?) > 0`).bind(String(d.key), val).first()) await later(db, 'trash', { id: f.id });
}

// outbox의 'trash': 서버에만 있는 사진은 서버에서 지움, 이미 옮긴 사진은 드라이브 번호로 바꿔 지움
export async function trashId(env, id) {
  if (!isLocal(id)) return id;
  await env.PHOTOS?.del(id);
  const m = await env.DB.prepare('SELECT "드라이브" AS id FROM photos WHERE "번호" = ?').bind(id).first();
  return m ? m.id : null;
}

// 사장님 화면이 가진 서버 번호(Lp…)로 지우기를 눌렀는데 이미 옮겼으면 드라이브 번호로 바꿔 줌
export async function resolveId(db, id) {
  if (!isLocal(id)) return id;
  const m = await db.prepare('SELECT "드라이브" AS id FROM photos WHERE "번호" = ?').bind(id).first();
  return m ? m.id : id;
}

// /photo/Lp….jpg: 옮기기 전에는 서버 파일, 옮긴 뒤에는 드라이브 사진으로 넘김. Lx(등록증 등)는 열지 않음
export async function photoRoute(url, env) {
  const m = /^\/photo\/(Lp[0-9a-f]{32})\.jpg$/.exec(url.pathname);
  const no = () => new Response('없는 사진이에요', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  if (!m) return no();
  const raw = env.PHOTOS && await env.PHOTOS.raw(m[1]);
  if (raw) return new Response(raw, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=300', 'X-Robots-Tag': 'noindex' } });
  const d = await env.DB.prepare('SELECT "드라이브" AS id FROM photos WHERE "번호" = ?').bind(m[1]).first();
  return d ? Response.redirect(driveThumb(d.id), 302) : no();
}

// 정리: 저장 직후 서버가 꺼지는 등으로 어느 표·보낼 목록에도 없는 파일이 하루 넘게 남으면 지움 (한 시간에 한 번)
// 보낼 목록(outbox 'photo')에 있는 사진은 못 옮겼더라도 지우지 않음
export async function sweep(env, now = Date.now()) {
  if (!env.PHOTOS || !env.PHOTOS.list) return 0;
  const db = env.DB, last = await db.prepare("SELECT v FROM meta WHERE k = 'photoSweep'").first();
  if (last && now - +last.v < 36e5) return 0;
  await db.prepare("INSERT INTO meta (k, v) VALUES ('photoSweep', ?1) ON CONFLICT(k) DO UPDATE SET v = ?1").bind(String(now)).run();
  let n = 0;
  for (const f of await env.PHOTOS.list()) {
    if (!isLocal(f.id) || now - f.at < 864e5) continue;
    const q = await db.prepare(`SELECT 1 AS x FROM outbox WHERE op = 'photo' AND instr(d, ?1) > 0
      UNION ALL SELECT 1 FROM cards WHERE instr("사진", ?1) > 0 UNION ALL SELECT 1 FROM ups WHERE instr("사진", ?1) > 0
      UNION ALL SELECT 1 FROM maps WHERE instr("등록증", ?1) > 0 UNION ALL SELECT 1 FROM notes WHERE instr("사진", ?1) > 0
      UNION ALL SELECT 1 FROM checks WHERE instr("답사진", ?1) > 0 LIMIT 1`).bind(f.id).first();
    if (!q) { await env.PHOTOS.del(f.id); n++; }
  }
  if (n) console.log('어디에도 없는 사진 파일 정리', n);
  return n;
}

// 관리자: 옮기기 전의 사진(등록증 포함)을 직접 봄
export async function photoGet(env, d) {
  if (!isLocal(d.id)) return { ok: false, error: '그 사진이 없어요' };
  const b = env.PHOTOS && await env.PHOTOS.get(d.id);
  if (b) return { ok: true, b };
  const m = await env.DB.prepare('SELECT "드라이브" AS id, "주소" AS url FROM photos WHERE "번호" = ?').bind(d.id).first();
  return m ? { ok: true, url: m.url || driveThumb(m.id) } : { ok: false, error: '그 사진이 없어요' };
}
