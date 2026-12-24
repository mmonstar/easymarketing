// 내 가게 로그인: 휴대폰 번호 + 비밀번호 4자리 (Apps Script 버전 19와 같은 요청·응답). 비밀번호는 해시로만 저장.
// 카카오·문자는 Apps Script와 똑같이 아직 꺼 둠. 켤 때 여기에 만들 것.
const err = (error, more) => ({ ok: false, error, ...more });
const digits = v => String(v || '').replace(/\D/g, ''), PHONE = /^01[016789]\d{7,8}$/;
async function hash(db, id, pin) {
  const get = () => db.prepare("SELECT v FROM meta WHERE k = 'pin_salt'").first();
  let salt = await get();
  if (!salt) { await db.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('pin_salt', ?)").bind(crypto.randomUUID()).run(); salt = await get(); }
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(id + ':' + pin + ':' + salt.v));
  return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
}
export async function loginOf(db, id) {
  const r = await db.prepare('SELECT "비번","카카오" FROM logins WHERE "접수번호" = ?').bind(id).first() || {};
  return { pin: !!r['비번'], kakao: !!r['카카오'] };
}
export const pinPut = async (db, id, phone, pin, at) => db.prepare(`INSERT INTO logins ("접수번호","휴대폰","비번","만든시각") VALUES (?,?,?,?)
  ON CONFLICT("접수번호") DO UPDATE SET "휴대폰" = excluded."휴대폰", "비번" = excluded."비번", "만든시각" = excluded."만든시각", "최근로그인" = '', "틀린횟수" = '0'`).bind(id, phone, await hash(db, id, pin), at).run();
// 카톡으로 받은 링크로 들어온 사장님이 비밀번호를 만들거나 바꿈 (잠긴 것도 풀림)
export async function pinSet(db, a, d, { now, throttle }) {
  const pin = String(d.pin || '');
  if (!/^\d{4}$/.test(pin)) return err('숫자 4자리로 정해 주세요');
  if (/^(\d)\1{3}$|^(0123|1234|2345|3456|4567|5678|6789|9876|4321)$/.test(pin)) return err('너무 쉬운 번호예요. 다른 숫자로 정해 주세요');
  if (!await throttle(db, 'ps' + a['접수번호'], 10)) return err('잠시 뒤 다시 해 주세요');
  await pinPut(db, a['접수번호'], digits(a['휴대폰']), pin, now());
  return { ok: true };
}
export async function login(db, d, { now, throttle }) {
  const phone = digits(d.phone), pin = String(d.pin || '');
  if (!PHONE.test(phone)) return err('휴대폰 번호를 확인해 주세요');
  if (!/^\d{4}$/.test(pin)) return err('비밀번호 숫자 4자리를 넣어 주세요');
  if (!await throttle(db, 'lg' + phone, 5) || !await throttle(db, 'lgall', 300)) return err('여러 번 틀렸어요. 10분 뒤 다시 해 주세요');
  const mine = (await db.prepare(`SELECT * FROM logins WHERE "휴대폰" = ? AND "비번" <> '' ORDER BY seq`).bind(phone).all()).results, stores = [];
  if (!mine.length) return err('이 번호로 만든 비밀번호가 없어요. 카톡으로 받은 링크로 들어와서 비밀번호를 만들어 주세요', { nopin: true });
  for (const x of mine) {
    const id = x['접수번호'];
    if (+(x['틀린횟수'] || 0) >= 20) continue;
    if (x['비번'] === await hash(db, id, pin)) {
      const a = await db.prepare(`SELECT "가게이름","동네","현황키" FROM apply WHERE "접수번호" = ? AND "상태" <> '해지'`).bind(id).first();
      if (a && a['현황키']) stores.push({ name: a['가게이름'], dong: a['동네'], k: a['현황키'] });
      await db.prepare(`UPDATE logins SET "최근로그인" = ?, "틀린횟수" = '0' WHERE "접수번호" = ?`).bind(now(), id).run();
    } else await db.prepare(`UPDATE logins SET "틀린횟수" = CAST(CAST("틀린횟수" AS INTEGER) + 1 AS TEXT) WHERE "접수번호" = ?`).bind(id).run();
  }
  if (stores.length) return { ok: true, stores };
  return err(mine.every(x => +(x['틀린횟수'] || 0) >= 19) ? '여러 번 틀려서 잠겼어요. 카톡으로 받은 링크로 들어와 비밀번호를 다시 만들어 주세요' : '휴대폰 번호나 비밀번호가 맞지 않아요');
}
export const loginWays = async () => ({ ok: true, pin: true, kakao: '', sms: false });
export const kakaoLogin = async () => err('카카오 로그인은 아직 준비 중이에요');
export const smsSend = async () => err('문자 인증은 아직 준비 중이에요');
export async function smsCheck(db, d, { throttle }) {
  return err(await throttle(db, 'sv' + digits(d.phone), 5) ? '인증번호가 맞지 않아요' : '여러 번 틀렸어요. 10분 뒤 다시 해 주세요');
}
