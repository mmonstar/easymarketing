// 가게나와를 우분투 서버(도커)에서 돌리는 곳. 화면과 접수 처리는 worker/ 코드를 그대로 쓰고,
// Cloudflare가 해 주던 세 가지(정적 파일, D1 데이터베이스, 예약 실행)만 여기서 대신함. 추가 설치 없이 Node 24만 필요함.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { DatabaseSync, backup } from 'node:sqlite';
import worker from '../worker/index.js';

const ROOT = path.resolve(import.meta.dirname, '..'), DATA = process.env.DATA_DIR || '/data';
const secret = n => { try { return fs.readFileSync('/run/gagenawa/' + n, 'utf8').trim(); } catch (e) { return process.env[n]; } };

// ---- 데이터베이스(SQLite)를 D1과 같은 모양으로
fs.mkdirSync(DATA, { recursive: true });
const sql = new DatabaseSync(path.join(DATA, 'gagenawa.db'));
sql.exec('PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; PRAGMA busy_timeout = 5000;');
sql.exec(fs.readFileSync(path.join(ROOT, 'worker/schema.sql'), 'utf8'));
class Stmt {
  constructor(q, a = []) { this.q = q; this.a = a; }
  bind(...a) { return new Stmt(this.q, a.map(v => v === undefined ? null : typeof v === 'boolean' ? +v : v)); }
  exec() {
    const st = sql.prepare(this.q);
    if (st.columns().length) { const results = st.all(...this.a).map(r => ({ ...r })); return { success: true, results, meta: { changes: sql.prepare('SELECT changes() AS n').get().n } }; }
    return { success: true, results: [], meta: { changes: Number(st.run(...this.a).changes) } };
  }
  async all() { return this.exec(); }
  async run() { return this.exec(); }
  async first() { return this.exec().results[0] ?? null; }
}
const DB = {
  prepare: q => new Stmt(q),
  async batch(L) { // 하나라도 실패하면 전부 취소
    sql.exec('BEGIN IMMEDIATE');
    try { const r = L.map(s => s.exec()); sql.exec('COMMIT'); return r; } catch (e) { sql.exec('ROLLBACK'); throw e; }
  }
};

// ---- 정적 파일. 아래 목록에 있는 것만 내보냄(서버 코드·설정은 밖에서 볼 수 없음)
const OPEN = new Set(['index.html', 'admin', 'assets', 'care', 'check', 'event', 'guide', 'how', 'join', 'me', 'plus', 'pricing', 'privacy', 'sample', 'say', 'store']);
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json; charset=utf-8', svg: 'image/svg+xml', txt: 'text/plain; charset=utf-8',
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', gif: 'image/gif', ico: 'image/x-icon', mp4: 'video/mp4', woff2: 'font/woff2', woff: 'font/woff', pdf: 'application/pdf' };
const files = new Map();
(function walk(rel) {
  for (const e of fs.readdirSync(path.join(ROOT, rel), { withFileTypes: true })) {
    if (e.name.startsWith('.') || (!rel && !OPEN.has(e.name))) continue;
    const r = rel + e.name;
    if (e.isDirectory()) walk(r + '/');
    else if (e.isFile()) { const body = fs.readFileSync(path.join(ROOT, r)); files.set('/' + r, { body, type: TYPES[r.split('.').pop().toLowerCase()] || 'application/octet-stream', etag: '"' + createHash('sha256').update(body).digest('hex').slice(0, 20) + '"' }); }
  }
})('');
const lines = n => { try { return fs.readFileSync(path.join(ROOT, n), 'utf8').split('\n').filter(l => l.trim() && !l.trim().startsWith('#')); } catch (e) { return []; } };
const redirects = new Map(lines('_redirects').map(l => { const [a, b, c] = l.trim().split(/\s+/); return [a, [b, +c || 302]]; }));
const headerRules = []; // Cloudflare의 _headers와 같은 모양
for (const l of lines('_headers')) { if (/^\S/.test(l)) headerRules.push([new RegExp('^' + l.trim().split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$'), []]); else { const i = l.indexOf(':'); headerRules.at(-1)[1].push([l.slice(0, i).trim(), l.slice(i + 1).trim()]); } }
const go = (url, to, status) => { const u = new URL(to, url); if (!u.search) u.search = url.search; return new Response(null, { status, headers: { Location: u.origin === url.origin ? u.pathname + u.search : u.href } }); };
const ASSETS = {
  async fetch(request) {
    const url = new URL(request.url);
    let p; try { p = decodeURIComponent(url.pathname); } catch (e) { return new Response(null, { status: 400 }); }
    if (redirects.has(p)) return go(url, ...redirects.get(p));
    let f = files.get(p);
    if (f && p.endsWith('/index.html')) return go(url, encodeURI(p.slice(0, -10)), 307);
    if (f && p.endsWith('.html')) return go(url, encodeURI(p.slice(0, -5)), 307);
    if (!f && p.endsWith('/')) f = files.get(p + 'index.html');
    else if (!f) { f = files.get(p + '.html'); if (!f && files.has(p + '/index.html')) return go(url, encodeURI(p) + '/', 307); }
    if (!f) return new Response(null, { status: 404 });
    if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
    const h = new Headers({ 'Content-Type': f.type, ETag: f.etag, 'Cache-Control': 'public, max-age=0, must-revalidate' });
    for (const [re, L] of headerRules) if (re.test(p)) for (const [k, v] of L) h.set(k, v);
    if ((request.headers.get('If-None-Match') || '').replaceAll('W/', '').split(/,\s*/).includes(f.etag)) return new Response(null, { status: 304, headers: h });
    return new Response(request.method === 'HEAD' ? null : f.body, { headers: h });
  }
};

// 사진을 드라이브로 옮기기 전까지 두는 곳 (자료 폴더 안, 서버만 읽음). 번호 모양이 맞는 것만 다룸
const PDIR = path.join(DATA, 'photos'); fs.mkdirSync(PDIR, { recursive: true, mode: 0o700 });
const pf = id => { if (!/^L[px][0-9a-f]{32}$/.test(String(id))) throw new Error('사진 번호 오류'); return path.join(PDIR, id + '.jpg'); };
const PHOTOS = {
  async put(id, b64) { fs.writeFileSync(pf(id), Buffer.from(String(b64), 'base64'), { mode: 0o600 }); },
  async raw(id) { try { return fs.readFileSync(pf(id)); } catch (e) { return null; } },
  async get(id) { const b = await PHOTOS.raw(id); return b && b.toString('base64'); },
  async del(id) { try { fs.unlinkSync(pf(id)); } catch (e) {} },
  async list() { return fs.readdirSync(PDIR).filter(f => /^L[px][0-9a-f]{32}\.jpg$/.test(f)).map(f => ({ id: f.slice(0, -4), at: fs.statSync(path.join(PDIR, f)).mtimeMs })); }
};
const env = { DB, ASSETS, PHOTOS, HOST: process.env.HOST, FILES_URL: process.env.FILES_URL, ADMIN_KEY: secret('ADMIN_KEY'), TMAP_KEY: secret('TMAP_KEY'), BOT_KEY: secret('BOT_KEY'), CLAUDE_FIRE_URL: secret('CLAUDE_FIRE_URL'), CLAUDE_FIRE_TOKEN: secret('CLAUDE_FIRE_TOKEN'), SOLAPI_KEY: secret('SOLAPI_KEY'), SOLAPI_SECRET: secret('SOLAPI_SECRET'), KAKAO_PFID: secret('KAKAO_PFID'), SMS_FROM: secret('SMS_FROM') };
const pending = new Set();
const ctx = { waitUntil(p) { const q = Promise.resolve(p).catch(e => console.error('뒤에서 하는 일', e)).finally(() => pending.delete(q)); pending.add(q); } };

// ---- 요청 받기
const MAX = 12e6, packed = new Map(); // 사진 3장을 한 번에 보내는 요청까지 받음
const pack = (body, how, q) => how === 'br' ? zlib.brotliCompressSync(body, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: q } }) : zlib.gzipSync(body);
async function serve(q, r) {
  const t0 = Date.now(), host = /^[\w.:-]+$/.test(q.headers.host || '') ? q.headers.host : 'localhost';
  if (process.env.TEST === '1' && q.url.startsWith('/__scheduled')) { await worker.scheduled({ cron: '*' }, env, ctx); await copyDb(); return r.end('ok'); }
  let body, n = 0;
  if (!['GET', 'HEAD'].includes(q.method)) {
    const L = []; for await (const c of q) { n += c.length; if (n > MAX) { r.writeHead(413, { Connection: 'close' }).end(); return; } L.push(c); }
    body = Buffer.concat(L);
  }
  const raw = q.url.startsWith('/') ? q.url.replace(/^\/+/, '/') : '/';
  const headers = new Headers(); for (const [k, v] of Object.entries(q.headers)) if (typeof v === 'string') headers.set(k, v);
  const res = await worker.fetch(new Request((env.HOST || '').startsWith('https') ? 'https://' + host + raw : 'http://' + host + raw, { method: q.method, headers, body }), env, ctx);
  const h = Object.fromEntries(res.headers); let out = q.method === 'HEAD' || !res.body ? null : Buffer.from(await res.arrayBuffer());
  h['x-content-type-options'] ??= 'nosniff'; h['referrer-policy'] ??= 'strict-origin-when-cross-origin';
  // 서버로 바로 들어온 주소(터널 주소)는 검색에 뜨지 않게 함. 공식 주소는 Cloudflare 워커가 X-Gn-Edge를 붙여 보냄
  if (!q.headers['x-gn-edge'] && !(env.HOST || '').endsWith('//' + host)) h['x-robots-tag'] = 'noindex';
  if (out && out.length > 600 && res.status === 200 && /^(text\/|application\/(json|xml)|image\/svg)/.test(h['content-type'] || '')) {
    h.vary = 'Accept-Encoding';
    const how = /\bbr\b/.test(q.headers['accept-encoding'] || '') ? 'br' : /\bgzip\b/.test(q.headers['accept-encoding'] || '') ? 'gzip' : '';
    if (how) {
      const key = h.etag && how + h.etag; // 바뀌지 않는 파일은 한 번만 세게 압축해서 기억
      let z = key && packed.get(key); if (!z) { z = pack(out, how, key ? 9 : 4); if (key) packed.set(key, z); }
      out = z; h['content-encoding'] = how; if (h.etag) h.etag = 'W/' + h.etag;
    }
  }
  if (out) h['content-length'] = out.length;
  r.writeHead(res.status, h); r.end(out);
  const ms = Date.now() - t0;
  if (ms > 2000 || res.status >= 500) { // 주소 뒤 값(현황키)과 손님 정보는 기록하지 않고 요청 이름(action)만
    let act = ''; if (body && raw.startsWith('/api')) { const m = /"action"\s*:\s*"(\w{1,30})"/.exec(body.subarray(0, 4000).toString()); act = m ? m[1] : ''; }
    console.log(res.status, ms + 'ms', q.method, raw.split('?')[0].replace(/^\/photo\/.*/, '/photo/…'), act);
  }
}
const srv = http.createServer((q, r) => serve(q, r).catch(e => { console.error(e); if (!r.headersSent) r.writeHead(500); r.end(); }));
srv.requestTimeout = 60000; srv.listen(+process.env.PORT || 8080, () => console.log('가게나와 시작, 파일', files.size));

// ---- 예약 실행: 5분마다 메일·시트 백업, 밤 10시 검색 알림, 새벽 4시 40분 데이터베이스 사본
const kst = () => new Date(Date.now() + 9 * 36e5).toISOString();
let lastMin = '', busy = false;
async function copyDb() {
  const dir = process.env.BACKUP_DIR; if (!dir) return;
  const day = kst().slice(0, 10), tmp = path.join(dir, 'tmp.db'); fs.mkdirSync(dir, { recursive: true });
  await backup(sql, tmp);
  const c = new DatabaseSync(tmp); try { c.exec('PRAGMA secure_delete = ON; DELETE FROM codes; VACUUM'); } finally { c.close(); } // 인증번호는 사본에 남기지 않음
  fs.renameSync(tmp, path.join(dir, day + '.db'));
  const old = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
  for (const f of fs.readdirSync(dir)) if (/^\d{4}-\d\d-\d\d\.db$/.test(f) && f.slice(0, 10) < old) fs.unlinkSync(path.join(dir, f));
  console.log('데이터베이스 사본', day);
}
const timer = setInterval(async () => {
  const m = kst().slice(11, 16); if (m === lastMin || busy) return; lastMin = m; busy = true;
  try {
    if (+m.slice(3) % 5 === 0) await worker.scheduled({ cron: '*/5 * * * *', scheduledTime: Date.now() }, env, ctx);
    if (m === '22:00' && process.env.PING === '1') await worker.scheduled({ cron: '0 13 * * *', scheduledTime: Date.now() }, env, ctx);
    if (m === '04:40') await copyDb();
  } catch (e) { console.error('예약 실행', e); } finally { busy = false; }
}, 15000);
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, async () => { clearInterval(timer); srv.close(); srv.closeIdleConnections(); await Promise.race([Promise.all(pending), new Promise(f => setTimeout(f, 8000))]); sql.close(); process.exit(0); });
