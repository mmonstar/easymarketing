// 카카오 알림톡 자동 발송 (솔라피). 기본은 꺼짐 (대표 12-25 "카톡 유료 서비스 승인되면 바로 자동으로 할거야").
// 켜는 조건이 모두 맞아야 보냄: meta alimtalk='1', 서버 비밀값 SOLAPI_KEY·SOLAPI_SECRET·KAKAO_PFID(대표가 직접 넣음),
// meta at_tpl에 심사 통과한 템플릿 번호({"weekly":"KA01TP..."}). 하나라도 없으면 지금처럼 복사해서 보냄.
// 문구 원본: /mnt/project-files/customer-plan/20261225_알림톡_템플릿/알림톡_문구.md (아이템리스트형, 버튼 주소 /me/?k=#{키}, 문자 대체 발송 끔)
// 무료 종료 안내는 알림톡으로 보내지 않음(카카오 심사 안내가 금지 예로 듦) → 여기에 없음.

// 칸마다 글자 제한 (헤더 16, 강조 내용 13, 항목 내용 23). 앞뒤 고정 글자를 뺀 만큼만 넣고 넘치면 자름
const H = 16, HL = 13, IT = 23, BODY = 40;
const fit = (tpl, v) => tpl.length - ('#{' + v + '}').length; // 그 칸의 고정 글자 수
export const KINDS = {
  join: { name: '가입 완료', vars: { 가게이름: HL, 완료예정: IT - fit('#{완료예정}까지', '완료예정') } },
  first: { name: '첫 점검 결과', vars: { 가게이름: HL, 나온수: IT - fit('질문 5개 중 #{나온수}개에 나와요', '나온수'), 맞는수: IT - fit('4곳 중 #{맞는수}곳이 맞아요', '맞는수'), 다음할일: IT } },
  card: { name: '카드 확인 부탁', vars: { 가게이름: HL, 영업시간: IT, 전화: IT, 대표상품: IT } },
  weekly: { name: '주간 결과', vars: { 주차: H - fit('#{주차}주차 결과예요', '주차'), 가게이름: HL, 한일: IT, 나온수: IT - fit('질문 5개 중 #{나온수}개에 나와요', '나온수'), 방문: IT, 다음할일: IT, 기간: BODY } },
  ask: { name: '사장님 확인 필요', vars: { 가게이름: HL, 할일: IT, 기한: IT } },
  done: { name: '답변 처리 완료', vars: { 가게이름: HL, 요청내용: IT, 처리결과: IT } },
  apply: { name: '신청 접수', vars: { 가게이름: HL, 서비스: IT, 다음안내: IT } },
  made: { name: '신청하신 일 완성', vars: { 가게이름: HL, 서비스: IT, 완성일: IT } },
};
const cut = (v, n) => { const s = String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); return [...s].length <= n ? s : [...s].slice(0, n - 1).join('') + '…'; };

// 켜져 있는지와 그 종류의 템플릿 번호 (켜져 있지 않으면 null)
export async function alimOn(env, kind) {
  if (!env.SOLAPI_KEY || !env.SOLAPI_SECRET || !env.KAKAO_PFID || !KINDS[kind]) return null;
  const m = Object.fromEntries((await env.DB.prepare("SELECT k, v FROM meta WHERE k IN ('alimtalk', 'at_tpl')").all()).results.map(x => [x.k, x.v]));
  if (m.alimtalk !== '1') return null;
  let t = {}; try { t = JSON.parse(m.at_tpl || '{}'); } catch (e) {}
  return /^[\w-]{6,40}$/.test(t[kind] || '') ? t[kind] : null;
}

// 변수 채우기: 빈 칸이 있으면 보내지 않고 이유를 돌려줌
export function fill(kind, vars, key) {
  const K = KINDS[kind], out = {}, empty = [];
  for (const [v, n] of Object.entries(K.vars)) { const x = cut(vars[v], n); if (!x) empty.push(v); out['#{' + v + '}'] = x; }
  if (!/^[\w-]{8,64}$/.test(String(key || ''))) empty.push('키');
  out['#{키}'] = String(key || '');
  return { variables: out, empty };
}

async function sign(env) {
  const date = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'), salt = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(env.SOLAPI_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const s = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(date + salt)))].map(b => b.toString(16).padStart(2, '0')).join('');
  return `HMAC-SHA256 apiKey=${env.SOLAPI_KEY}, date=${date}, salt=${salt}, signature=${s}`;
}

// 보내기. ref는 같은 안내가 두 번 나가지 않게 하는 이름(예: 리포트 번호). 결과는 '보낸 내역'에 남김(휴대폰 번호는 적지 않음)
// 돌려주는 값: {ok:true} 보냄 / {off:true} 꺼져 있음(복사해서 보내기) / {held:true} 빈 칸 / {dup:true} 이미 보냄 / {ok:false} 실패
export async function alimSend(env, { kind, a, vars, ref, insertSent }) {
  const db = env.DB, tpl = await alimOn(env, kind);
  if (!tpl) return { ok: false, off: true };
  const K = KINDS[kind], { variables, empty } = fill(kind, vars, a['현황키']), log = (종류, 내용) => insertSent({ 접수번호: a['접수번호'], 가게이름: a['가게이름'], 종류, 내용 });
  if (empty.length) { await log('알림톡 보류: ' + K.name, '빈 칸이 있어 보내지 않았어요: ' + empty.join(', ')); return { ok: false, held: true, error: '빈 칸이 있어 보내지 않았어요: ' + empty.join(', ') }; }
  if (a['상태'] === '해지') return { ok: false, held: true, error: '해지한 가게예요' };
  // 보내는 양 한도(meta at_day, at_month로 바꿀 수 있음, 기본 하루 50건·한 달 500건). 넘으면 보내지 않고 보류
  const lim = Object.fromEntries((await db.prepare("SELECT k, v FROM meta WHERE k IN ('at_day', 'at_month')").all()).results.map(x => [x.k, +x.v]));
  const kst = new Date(Date.now() + 9 * 36e5).toISOString(), cnt = async p => (await db.prepare(`SELECT count(*) AS n FROM alimtalk WHERE "상태" <> '실패' AND substr(datetime("시각", '+9 hours'), 1, ?) = ?`).bind(p.length, p).first()).n;
  if (await cnt(kst.slice(0, 10)) >= (lim.at_day || 50) || await cnt(kst.slice(0, 7)) >= (lim.at_month || 500)) { await log('알림톡 보류: ' + K.name, '보내는 양 한도를 넘었어요'); return { ok: false, held: true, error: '알림톡 보내는 양 한도(하루·한 달)를 넘었어요' }; }
  const to = String(a['휴대폰'] || '').replace(/\D/g, '');
  if (!/^01\d{8,9}$/.test(to)) { await log('알림톡 보류: ' + K.name, '휴대폰 번호가 맞지 않아요'); return { ok: false, held: true, error: '휴대폰 번호가 맞지 않아요' }; }
  const key = kind + ':' + a['접수번호'] + ':' + String(ref || '');
  const got = await db.prepare('INSERT OR IGNORE INTO alimtalk ("키","접수번호","종류","상태","시각") VALUES (?,?,?,?,?)').bind(key, a['접수번호'], kind, '보내는 중', new Date().toISOString()).run();
  if (!got.meta.changes) return { ok: false, dup: true, error: '이미 보낸 안내예요' };
  const shown = Object.entries(variables).filter(([k]) => k !== '#{키}').map(([k, v]) => k.slice(2, -1) + ': ' + v).join('\n');
  let res, why = '';
  try {
    const r = await fetch('https://api.solapi.com/messages/v4/send-many/detail', { method: 'POST', headers: { Authorization: await sign(env), 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ to, ...(env.SMS_FROM ? { from: env.SMS_FROM } : {}), kakaoOptions: { pfId: env.KAKAO_PFID, templateId: tpl, variables, disableSms: true } }] }), signal: AbortSignal.timeout(15000) });
    res = await r.json().catch(() => ({}));
    if (!r.ok) why = res.errorMessage || res.errorCode || 'HTTP ' + r.status;
    else if ((res.failedMessageList || []).length) why = res.failedMessageList.map(f => f.statusMessage || f.statusCode).join(', ');
  } catch (e) { why = String(e.message || e).slice(0, 120); }
  if (why) {
    // 실패하면 다시 보낼 수 있게 이름을 바꿔 둠
    await db.prepare('UPDATE alimtalk SET "키" = ?, "상태" = ?, "결과" = ? WHERE "키" = ?').bind(key + ':실패:' + Date.now(), '실패', why, key).run();
    await log('알림톡 실패: ' + K.name, why + '\n' + shown);
    return { ok: false, error: '알림톡을 못 보냈어요: ' + why };
  }
  // 솔라피가 받은 것까지만 확인됨. 실제 도착은 alimCheck가 뒤에서 확인함
  await db.prepare('UPDATE alimtalk SET "상태" = ?, "결과" = ? WHERE "키" = ?').bind('접수됨', (res.groupInfo && res.groupInfo.groupId) || '', key).run();
  await log('알림톡 접수됨: ' + K.name, shown);
  return { ok: true };
}

// 도착 확인 (outbox와 함께 5분마다): 접수된 지 1분 넘은 것을 솔라피 메시지 목록으로 확인.
// 문자 대체 발송을 껐으므로 못 간 카톡은 여기서만 알 수 있음 → '도착 못 함'은 관리페이지 '할 일'에 띄움. 하루가 지나도 모르면 '확인 안 됨'
export async function alimCheck(env, now = Date.now()) {
  // 기록은 1년만 둠 (휴대폰 번호는 원래 적지 않음)
  await env.DB.prepare('DELETE FROM alimtalk WHERE "시각" < ?').bind(new Date(now - 365 * 864e5).toISOString()).run();
  if (!env.SOLAPI_KEY || !env.SOLAPI_SECRET) return 0;
  const db = env.DB, L = (await db.prepare(`SELECT * FROM alimtalk WHERE "상태" = '접수됨' AND "결과" <> '' ORDER BY "시각" LIMIT 20`).all()).results;
  let n = 0;
  for (const x of L) {
    const age = now - Date.parse(x['시각']);
    if (age < 6e4) continue;
    let st = null, why = '';
    try {
      const r = await fetch('https://api.solapi.com/messages/v4/list?groupId=' + encodeURIComponent(x['결과']), { headers: { Authorization: await sign(env) }, signal: AbortSignal.timeout(15000) });
      const j = await r.json().catch(() => ({})), m = Object.values(j.messageList || {})[0];
      if (m && m.status === 'COMPLETE') { st = m.statusCode === '4000' ? '도착' : '도착 못 함'; why = m.reason || m.statusMessage || m.statusCode || ''; }
    } catch (e) { console.error('알림톡 도착 확인', String(e)); }
    if (!st && age > 864e5) { st = '확인 안 됨'; why = '하루가 지나도 도착 결과가 없어요'; }
    if (!st) continue;
    await db.prepare('UPDATE alimtalk SET "상태" = ?, "결과" = ? WHERE "키" = ?').bind(st, x['결과'] + (why ? ' · ' + why : ''), x['키']).run();
    n++;
  }
  return n;
}
// 관리페이지 '할 일'에 띄울 것: 최근 14일 안에 못 갔거나 모르는 알림톡
export async function alimProblems(db, now = Date.now()) {
  return (await db.prepare(`SELECT l."키", l."접수번호", a."가게이름", l."종류", l."상태", l."결과", l."시각" FROM alimtalk l LEFT JOIN apply a ON a."접수번호" = l."접수번호"
    WHERE l."상태" IN ('도착 못 함', '확인 안 됨', '실패') AND l."시각" > ? ORDER BY l."시각" DESC LIMIT 30`).bind(new Date(now - 14 * 864e5).toISOString()).all()).results
    .map(x => ({ ...x, 종류: (KINDS[x['종류']] || {}).name || x['종류'], 시각: new Date(Date.parse(x['시각']) + 9 * 36e5).toISOString().slice(0, 16).replace('T', ' ') })); // 한국 시각
}

// 주간 리포트 내용 → 4번(주간 결과) 변수
// 다음 주에 할 일을 23자 안의 짧은 말로: 노트 문장 제안이면 '노트 소개를 바꿔요', 아니면 계획 제목(':' 앞)만
const eul = w => { w = String(w || ''); const c = w.charCodeAt(w.length - 1) - 0xAC00; return w + (c >= 0 && c < 11172 && c % 28 ? '을' : '를'); };
export function nextShort(n) {
  if (!n) return '';
  if (Array.isArray(n)) n = n[0] && typeof n[0] === 'object' ? { text: n[0].t || n[0].text } : { text: n[0] };
  if (n.change && n.f) return '노트 ' + eul(n.f) + ' 바꿔요';
  return String(n.text || '').split(/[:：]/)[0].trim();
}
export function weeklyVars(a, b) {
  const md = v => v ? +v.slice(5, 7) + '월 ' + +v.slice(8) + '일' : '';
  const v = b.visits || {};
  return { 주차: b.week, 가게이름: a['가게이름'], 한일: (b.done && b.done[0] && b.done[0].t) || '', 나온수: b.ai && b.ai.hit != null ? b.ai.hit : '',
    방문: v.state === 'before' ? '1월 2일부터 세기 시작해요' : v.view != null ? v.view + '명이 노트를 봤어요' : '확인 중이에요',
    다음할일: (b.owner && b.owner.t) || nextShort(b.next), 기간: b.from && b.to ? md(b.from) + '~' + md(b.to) : md(b.monday) };
}
