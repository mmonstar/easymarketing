/**
 * 가게나와 신청 접수 + 관리 어드민 서버 (구글 Apps Script 웹 앱, 무료)
 *
 * 저장: 이 스크립트가 만든 구글 시트 '가게나와_신청관리' 의 탭
 *   - 신청: 서비스·부가 서비스 신청 한 줄씩
 *   - 사진문구: Store 매니저 채팅으로 받은 문구와 사진(드라이브 폴더 링크)
 * 관리자 키: 프로젝트 설정 > 스크립트 속성 ADMIN_KEY (setup()이 처음 한 번 만들어 줌)
 *
 * 처음 한 번: 편집기에서 setup 실행 → 권한 허용 → 실행 로그에 나온 관리자 키를 대표님만 보관
 * 배포: 배포 > 새 배포 > 웹 앱 / 실행: 나 / 액세스: 모든 사용자 → 나온 /exec 주소를 사이트에 넣음
 */

const SHEET_APPLY = '신청';
const SHEET_NOTE = '사진문구';
const APPLY_COLS = ['접수번호', '접수시각', '경로', '가게이름', '동네', '주소', '업종', '대표상품', '홈페이지디자인', '부가서비스',
  '사장님성함', '휴대폰', '개인정보동의', '상태', '체험시작일', '유료전환일', '담당메모', '최근수정', '접수페이지', '현황키'];
const NOTE_COLS = ['번호', '받은시각', '휴대폰', '가게이름', '문구', '사진', '처리', '메모'];
const STATES = ['새 신청', '연락 완료', '체험 중', '유료', '보류', '해지'];
// 제작·결제 관리 (2026-12-23 추가, 탭이 없으면 처음 쓸 때 자동으로 만듦)
const SHEET_TASK = '작업';
const SHEET_PAY = '결제';
const TASK_COLS = ['작업번호', '접수번호', '가게이름', '종류', '제목', '단계', '마감일', '결과물링크', '메모', '만든시각', '최근수정', '완료일'];
const PAY_COLS = ['결제번호', '접수번호', '가게이름', '결제예정일', '금액', '부가세', '합계', '상태', '입금일', '메모', '최근수정'];
const KINDS = ['기본 홈페이지', '지도 3곳 맞추기', '주간 리포트', '홈페이지 업그레이드', '쇼츠', '블로그', '기타'];
const STAGES = ['할 일', '자료 받는 중', '만드는 중', '사장님 확인', '넘김 완료'];
const PAY_STATES = ['예정', '입금 확인', '미입금'];
// 보낸 내역(카톡으로 보낸 리포트·안내를 그대로 저장)과 요청(카톡·전화로 받은 요청 기록)
const SHEET_SENT = '보낸내역';
const SHEET_REQ = '요청';
const SENT_COLS = ['번호', '보낸시각', '접수번호', '가게이름', '종류', '내용'];
const REQ_COLS = ['번호', '받은시각', '접수번호', '가게이름', '경로', '내용', '상태', '처리메모', '최근수정', '카카오키'];
const REQ_STATES = ['새 요청', '처리 중', '완료'];
// 새 신청·사장님 요청이 오면 알림 메일을 받을 주소: 스크립트 속성 NOTIFY_EMAIL (비워 두면 안 보냄)
function notify_(subject, body) {
  try {
    const to = PropertiesService.getScriptProperties().getProperty('NOTIFY_EMAIL');
    if (to) MailApp.sendEmail(to, '[가게나와] ' + subject, body + '\n\n관리자: https://gagenawa.oposs.workers.dev/admin/');
  } catch (x) { }
}

function setup() {
  const p = PropertiesService.getScriptProperties();
  let id = p.getProperty('SHEET_ID');
  if (!id) {
    const ss = SpreadsheetApp.create('가게나와_신청관리');
    id = ss.getId();
    p.setProperty('SHEET_ID', id);
    const a = ss.getSheets()[0]; a.setName(SHEET_APPLY);
    a.appendRow(APPLY_COLS); a.setFrozenRows(1);
    a.getRange('A:T').setNumberFormat('@'); // 날짜·번호가 바뀌지 않게 모두 글자로
    const n = ss.insertSheet(SHEET_NOTE); n.appendRow(NOTE_COLS); n.setFrozenRows(1);
    n.getRange('A:H').setNumberFormat('@');
  }
  // 현황키 칸이 없으면 추가 (2026-12-21 추가)
  const sa = SpreadsheetApp.openById(id).getSheetByName(SHEET_APPLY);
  if (sa.getRange(1, APPLY_COLS.length).getDisplayValue() !== '현황키') {
    sa.getRange(1, APPLY_COLS.length).setValue('현황키');
    sa.getRange(1, APPLY_COLS.length, sa.getMaxRows(), 1).setNumberFormat('@');
  }
  if (!p.getProperty('PHOTO_FOLDER')) p.setProperty('PHOTO_FOLDER', DriveApp.createFolder('가게나와_받은사진').getId());
  if (!p.getProperty('ADMIN_KEY')) p.setProperty('ADMIN_KEY', Utilities.getUuid().replace(/-/g, '').slice(0, 16));
  Logger.log('시트: https://docs.google.com/spreadsheets/d/' + id);
  Logger.log('관리자 키: ' + p.getProperty('ADMIN_KEY'));
}

function ss_() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SHEET_ID')); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function s_(v, n) { return String(v == null ? '' : v).trim().slice(0, n || 200).replace(/^[=+\-@]/, "'$&"); }
function now_() { return Utilities.formatDate(new Date(), 'Asia/Seoul', 'yyyy-MM-dd HH:mm'); }
function day_(d) { return Utilities.formatDate(d, 'Asia/Seoul', 'yyyy-MM-dd'); }

function doGet() { return out_({ ok: true, service: '가게나와 접수' }); }

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, error: '형식 오류' }); }
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    if (/^map(Get|Save|List|Update)$/.test(d.action)) return out_(map_(d));
    if (d.action === 'apply') return out_(apply_(d));
    if (d.action === 'note') return out_(note_(d));
    if (d.action === 'status') return out_(status_(d));
    if (d.action === 'kakao') return out_(kakao_(d));
    if (['list', 'update', 'noteDone', 'taskAdd', 'taskUpdate', 'payAdd', 'payUpdate', 'sentAdd', 'reqAdd', 'reqUpdate'].indexOf(d.action) >= 0) {
      if (!admin_(d.key)) return out_({ ok: false, error: '관리자 키가 맞지 않아요' });
      if (d.action === 'list') return out_(list_());
      if (d.action === 'update') return out_(update_(d));
      if (d.action === 'taskAdd') return out_(taskAdd_(d.items || []));
      if (d.action === 'taskUpdate') return out_(rowUpdate_(SHEET_TASK, TASK_COLS, d));
      if (d.action === 'payAdd') return out_(payAdd_(d.fields || {}));
      if (d.action === 'payUpdate') return out_(rowUpdate_(SHEET_PAY, PAY_COLS, d));
      if (d.action === 'sentAdd') return out_(sentAdd_(d.fields || {}));
      if (d.action === 'reqAdd') return out_(reqAdd_(d.fields || {}));
      if (d.action === 'reqUpdate') return out_(rowUpdate_(SHEET_REQ, REQ_COLS, d));
      return out_(noteDone_(d));
    }
    return out_({ ok: false, error: '알 수 없는 요청' });
  } finally { lock.releaseLock(); }
}

// 같은 번호 짧은 시간 반복 접수 막기
function throttle_(k, max) {
  const c = CacheService.getScriptCache(), n = +(c.get(k) || 0);
  if (n >= max) return false;
  c.put(k, String(n + 1), 600); return true;
}

function admin_(key) {
  const c = CacheService.getScriptCache(), bad = +(c.get('adminbad') || 0);
  if (bad >= 20) return false; // 10분에 20번 틀리면 잠깐 잠금
  const ok = key && key === PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  if (!ok) c.put('adminbad', String(bad + 1), 600);
  return ok;
}

function apply_(d) {
  if (d.hp) return { ok: true, id: 'GN-0' }; // 봇이 채운 숨은 칸
  const phone = String(d.phone || '').replace(/\D/g, '');
  if (!s_(d.store)) return { ok: false, error: '가게 이름이 필요해요' };
  if (!/^01[016789]\d{7,8}$/.test(phone)) return { ok: false, error: '휴대폰 번호를 확인해 주세요' };
  if (!d.consent) return { ok: false, error: '개인정보 수집·이용에 동의해 주세요' };
  if (!throttle_('ap' + phone, 5) || !throttle_('apall', 300)) return { ok: false, error: '잠시 뒤 다시 시도해 주세요' };
  const sh = ss_().getSheetByName(SHEET_APPLY);
  const k = Utilities.getUuid().replace(/-/g, '').slice(0, 12);
  const id = 'GN-' + Utilities.formatDate(new Date(), 'Asia/Seoul', 'MMdd') + '-' + String(sh.getLastRow()).padStart(3, '0');
  sh.appendRow([id, now_(), s_(d.source, 30), s_(d.store, 60), s_(d.dong, 40), s_(d.addr, 120), s_(d.cat, 40), s_(d.products), s_(d.template, 40),
    s_(d.addons), s_(d.name, 30), "'" + phone, '동의 ' + now_(), '새 신청', '', '', '', now_(), s_(d.page, 80), k]);
  try { taskAdd_(starter_(id, s_(d.store, 60), s_(d.addons))); } catch (x) { } // 작업 탭 오류가 접수를 막지 않게
  notify_('새 신청: ' + s_(d.store, 60), id + ' · ' + s_(d.store, 60) + ' (' + s_(d.dong, 40) + ')\n부가 서비스: ' + (s_(d.addons) || '없음') + '\n경로: ' + s_(d.source, 30));
  return { ok: true, id: id, k: k };
}

function note_(d) {
  let phone = String(d.phone || '').replace(/\D/g, '');
  if (d.k) { const a = byKey_(d.k); if (a) { phone = a['휴대폰']; if (!d.store) d.store = a['가게이름']; } }
  if (!/^01[016789]\d{7,8}$/.test(phone)) return { ok: false, error: '휴대폰 번호를 확인해 주세요' };
  if (!throttle_('nt' + phone, 20)) return { ok: false, error: '잠시 뒤 다시 시도해 주세요' };
  const photos = (d.photos || []).slice(0, 3), links = [];
  if (photos.length) {
    const folder = DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty('PHOTO_FOLDER'));
    photos.forEach((b, i) => {
      if (String(b).length > 2500000) return; // 약 1.8MB 넘는 건 건너뜀
      const f = folder.createFile(Utilities.newBlob(Utilities.base64Decode(b), 'image/jpeg', phone.slice(-4) + '_' + Date.now() + '_' + i + '.jpg'));
      links.push(f.getUrl());
    });
  }
  const sh = ss_().getSheetByName(SHEET_NOTE);
  const id = 'N-' + String(sh.getLastRow()).padStart(4, '0');
  sh.appendRow([id, now_(), "'" + phone, s_(d.store, 60), s_(d.text, 1000), links.join('\n'), '', '']);
  notify_('사장님 요청: ' + s_(d.store, 60), s_(d.text, 1000) + (links.length ? '\n사진 ' + links.length + '장\n' + links.join('\n') : ''));
  return { ok: true, id: id };
}

// 사장님 현황: 카톡으로 받은 비밀 링크의 현황키로만 열림. 전화번호·메모는 돌려주지 않음
function byKey_(k) {
  if (!/^[0-9a-f]{12}$/.test(String(k))) return null;
  return rows_(SHEET_APPLY).filter(r => r['현황키'] === k)[0] || null;
}

function status_(d) {
  const c = CacheService.getScriptCache(), bad = +(c.get('stbad') || 0);
  if (bad >= 200) return { ok: false, error: '잠시 뒤 다시 열어 주세요' };
  const a = byKey_(d.k);
  if (!a) { c.put('stbad', String(bad + 1), 600); return { ok: false, error: '링크가 맞지 않아요. 카톡으로 받은 링크를 다시 눌러 주세요' }; }
  const all = rows_(SHEET_APPLY).filter(r => r['휴대폰'] === a['휴대폰']);
  const notes = rows_(SHEET_NOTE).filter(n => n['휴대폰'] === a['휴대폰']).map(n => ({ 받은시각: n['받은시각'], 문구: n['문구'], 사진수: n['사진'] ? n['사진'].split('\n').length : 0, 처리: n['처리'] }));
  return { ok: true, 접수번호: a['접수번호'], 접수시각: a['접수시각'], 가게이름: a['가게이름'], 동네: a['동네'], 업종: a['업종'], 대표상품: a['대표상품'],
    홈페이지디자인: a['홈페이지디자인'], 상태: a['상태'], 체험시작일: a['체험시작일'], 유료전환일: a['유료전환일'],
    부가서비스: all.map(r => r['부가서비스']).filter(Boolean), notes: notes,
    reports: rows_(SHEET_SENT).filter(r => r['접수번호'] === a['접수번호'] && r['종류'] === '주간 리포트').map(r => ({ 보낸시각: r['보낸시각'], 내용: r['내용'] })) };
}

function rows_(name) {
  const v = (ss_().getSheetByName(name) || sheet_(name)).getDataRange().getDisplayValues(), h = v.shift();
  return v.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]])));
}

function list_() { [SHEET_TASK, SHEET_PAY, SHEET_SENT, SHEET_REQ].forEach(sheet_); return { ok: true, states: STATES, apply: rows_(SHEET_APPLY), notes: rows_(SHEET_NOTE), tasks: rows_(SHEET_TASK), pays: rows_(SHEET_PAY), sent: rows_(SHEET_SENT), reqs: rows_(SHEET_REQ) }; }

// ── 제작 작업·결제 기록
function sheet_(name) {
  const ss = ss_(); let sh = ss.getSheetByName(name);
  if (!sh) {
    const cols = { [SHEET_TASK]: TASK_COLS, [SHEET_PAY]: PAY_COLS, [SHEET_SENT]: SENT_COLS, [SHEET_REQ]: REQ_COLS }[name];
    sh = ss.insertSheet(name); sh.appendRow(cols); sh.setFrozenRows(1);
    sh.getRange(1, 1, 1000, cols.length).setNumberFormat('@'); // 날짜·번호를 글자 그대로
  }
  return sh;
}
function date_(v) { return /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? String(v) : ''; }
// 신청이 들어오면 만들 기본 작업: 기본 홈페이지(당일), 지도 3곳(7일), 업그레이드(14일), 쇼츠 1·2편(4·7일)
function starter_(id, store, addons) {
  const t = new Date(), d = n => day_(new Date(t.getTime() + n * 864e5)), L = [['기본 홈페이지', d(0), ''], ['지도 3곳 맞추기', d(7), '']];
  if (/내 도메인|업그레이드/.test(addons)) L.push(['홈페이지 업그레이드', d(14), '']);
  if (/쇼츠/.test(addons)) L.push(['쇼츠', d(4), '1편'], ['쇼츠', d(7), '2편']);
  return L.map(l => ({ 접수번호: id, 가게이름: store, 종류: l[0], 제목: l[2], 단계: '할 일', 마감일: l[1] }));
}
function taskAdd_(items) {
  if (!Array.isArray(items) || !items.length || items.length > 200) return { ok: false, error: '작업 목록 오류' };
  const sh = sheet_(SHEET_TASK); let n = sh.getLastRow();
  const rows = items.map(f => {
    const kind = KINDS.indexOf(f['종류']) >= 0 ? f['종류'] : '기타', st = STAGES.indexOf(f['단계']) >= 0 ? f['단계'] : '할 일';
    return ['T-' + String(n++).padStart(4, '0'), s_(f['접수번호'], 30), s_(f['가게이름'], 60), kind, s_(f['제목'], 100), st, date_(f['마감일']), '', '', now_(), now_(), ''];
  });
  sh.getRange(sh.getLastRow() + 1, 1, rows.length, TASK_COLS.length).setValues(rows);
  return { ok: true, n: rows.length };
}
function payAdd_(f) {
  const sh = sheet_(SHEET_PAY), st = PAY_STATES.indexOf(f['상태']) >= 0 ? f['상태'] : '예정';
  if (!date_(f['결제예정일'])) return { ok: false, error: '결제일 오류' };
  const amt = Math.max(0, Math.round(+f['금액'] || 0));
  sh.appendRow(['P-' + String(sh.getLastRow()).padStart(4, '0'), s_(f['접수번호'], 30), s_(f['가게이름'], 60), f['결제예정일'], String(amt), String(Math.round(amt * .1)), String(Math.round(amt * 1.1)), st, date_(f['입금일']), s_(f['메모'], 300), now_()]);
  return { ok: true };
}
function sentAdd_(f) {
  const sh = sheet_(SHEET_SENT);
  if (!s_(f['내용'], 5000)) return { ok: false, error: '내용이 비었어요' };
  // 내용은 수식으로 읽히지 않게 앞에 ' 를 붙여 저장
  sh.appendRow(['S-' + String(sh.getLastRow()).padStart(5, '0'), now_(), s_(f['접수번호'], 30), s_(f['가게이름'], 60), s_(f['종류'], 20), "'" + String(f['내용']).slice(0, 5000)]);
  return { ok: true };
}
function reqAdd_(f) {
  const sh = sheet_(SHEET_REQ);
  if (!s_(f['내용'], 2000)) return { ok: false, error: '내용이 비었어요' };
  sh.appendRow(['R-' + String(sh.getLastRow()).padStart(4, '0'), now_(), s_(f['접수번호'], 30), s_(f['가게이름'], 60), s_(f['경로'], 20), s_(f['내용'], 2000), '새 요청', '', now_()]);
  return { ok: true };
}
// 카카오톡 채널 챗봇으로 받은 말 (사이트 워커 /kakao 가 전달). 같은 카카오 사용자는 전에 연결한 가게로 자동 연결
function kakao_(d) {
  const user = String(d.user || ''), text = s_(d.text, 2000);
  const media = (Array.isArray(d.media) ? d.media : []).filter(u => /^https:\/\/[^\s]+$/.test(String(u))).slice(0, 5);
  if (!/^[A-Za-z0-9_\-]{4,120}$/.test(user) || (!text && !media.length)) return { ok: false, error: '형식 오류' };
  if (!throttle_('kk' + user, 30) || !throttle_('kkall', 500)) return { ok: false, error: '잠시 뒤' };
  const sh = sheet_(SHEET_REQ), prev = rows_(SHEET_REQ).filter(r => r['카카오키'] === user && r['접수번호']).pop();
  let id = prev ? prev['접수번호'] : '', name = prev ? prev['가게이름'] : '';
  if (!id && text) { const a = rows_(SHEET_APPLY).filter(r => r['가게이름'] && text.indexOf(r['가게이름']) >= 0).pop(); if (a) { id = a['접수번호']; name = a['가게이름']; } }
  sh.appendRow(['R-' + String(sh.getLastRow()).padStart(4, '0'), now_(), id, name, '카카오 채널', text + (media.length ? '\n' + media.join('\n') : ''), '새 요청', '', now_(), user]);
  notify_('카톡 요청' + (name ? ': ' + name : ' (가게 연결 전)'), text + (media.length ? '\n사진·파일 ' + media.length + '개' : ''));
  return { ok: true };
}
// 작업·결제·요청 한 줄 고치기 (고칠 수 있는 칸만)
function rowUpdate_(name, cols, d) {
  const sh = sheet_(name), ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getDisplayValues().flat();
  const i = ids.indexOf(String(d.id));
  if (i < 0) return { ok: false, error: '그 번호가 없어요' };
  const f = d.fields || {}, row = i + 2, col = k => cols.indexOf(k) + 1;
  const ok = name === SHEET_TASK ? ['종류', '제목', '단계', '마감일', '결과물링크', '메모', '완료일'] : name === SHEET_REQ ? ['상태', '처리메모', '접수번호', '가게이름'] : ['상태', '입금일', '메모'];
  for (const k of Object.keys(f)) {
    if (ok.indexOf(k) < 0) continue;
    let v = f[k];
    if (k === '단계' && STAGES.indexOf(v) < 0) return { ok: false, error: '단계 값 오류' };
    if (k === '종류' && KINDS.indexOf(v) < 0) return { ok: false, error: '종류 값 오류' };
    if (k === '상태' && (name === SHEET_REQ ? REQ_STATES : PAY_STATES).indexOf(v) < 0) return { ok: false, error: '상태 값 오류' };
    if (/일$/.test(k)) v = date_(v);
    else if (k === '결과물링크') v = /^https:\/\//.test(String(v)) ? s_(v, 500) : '';
    else v = s_(v, 1000);
    sh.getRange(row, col(k)).setValue(v);
  }
  sh.getRange(row, col('최근수정')).setValue(now_());
  return { ok: true };
}

function update_(d) {
  const sh = ss_().getSheetByName(SHEET_APPLY), ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues().flat();
  const i = ids.indexOf(d.id);
  if (i < 0) return { ok: false, error: '그 접수번호가 없어요' };
  const row = i + 2, col = k => APPLY_COLS.indexOf(k) + 1;
  const f = d.fields || {};
  if (f['상태'] !== undefined) {
    if (STATES.indexOf(f['상태']) < 0) return { ok: false, error: '상태 값 오류' };
    sh.getRange(row, col('상태')).setValue(f['상태']);
    // 체험 중으로 바꾸면 오늘을 체험 시작일로, 7일 뒤를 유료 전환일로
    if (f['상태'] === '체험 중' && !sh.getRange(row, col('체험시작일')).getDisplayValue()) {
      const t = new Date(); sh.getRange(row, col('체험시작일')).setValue(day_(t));
      sh.getRange(row, col('유료전환일')).setValue(day_(new Date(t.getTime() + 7 * 864e5)));
    }    // 체험 없이 바로 유료로 바꾸면 오늘을 결제 시작일로 (매달 같은 날 결제)
    if (f['상태'] === '유료' && !sh.getRange(row, col('유료전환일')).getDisplayValue()) sh.getRange(row, col('유료전환일')).setValue(day_(new Date()));
  }
  if (f['체험시작일'] !== undefined) {
    const t = new Date(f['체험시작일'] + 'T00:00:00+09:00');
    if (isNaN(t)) return { ok: false, error: '날짜 형식 오류' };
    sh.getRange(row, col('체험시작일')).setValue(day_(t));
    sh.getRange(row, col('유료전환일')).setValue(day_(new Date(t.getTime() + 7 * 864e5)));
  }
  ['담당메모', '부가서비스', '사장님성함', '홈페이지디자인'].forEach(k => { if (f[k] !== undefined) sh.getRange(row, col(k)).setValue(s_(f[k], 1000)); });
  sh.getRange(row, col('최근수정')).setValue(now_());
  return { ok: true };
}

function noteDone_(d) {
  const sh = ss_().getSheetByName(SHEET_NOTE), ids = sh.getRange(2, 1, Math.max(sh.getLastRow() - 1, 1), 1).getValues().flat();
  const i = ids.indexOf(d.id);
  if (i < 0) return { ok: false, error: '그 번호가 없어요' };
  sh.getRange(i + 2, 7).setValue(d.done ? '반영 ' + now_() : '');
  return { ok: true };
}

// 편집기에서 한 번 실행: 알림 메일을 이 계정 주소로 켜고 시험 메일 1통 보냄
function 알림켜기() {
  const me = Session.getEffectiveUser().getEmail();
  PropertiesService.getScriptProperties().setProperty('NOTIFY_EMAIL', me);
  MailApp.sendEmail(me, '[가게나와] 알림 켜짐', '새 신청, 사장님 요청, 카톡 요청이 오면 이 주소로 알려 드려요.\n\n관리자: https://gagenawa.oposs.workers.dev/admin/');
  return me;
}

/**
 * 가게나와 지도등록 서버 (기존 '가게나와 신청접수 서버' Apps Script에 파일로 추가, 무료)
 * 기존 Code.gs의 ss_, s_, now_, rows_, byKey_, admin_, throttle_, notify_ 를 같이 쓴다.
 *
 * Code.gs doPost 에 넣을 줄 (관리자 확인 목록보다 위):
 *   if (/^map(Get|Save|List|Update)$/.test(d.action)) return out_(map_(d));
 */
const SHEET_MAP = '지도등록';
const MAP_COLS = ['접수번호', '가게이름', '동의시각', '자료', '진행', '등록증', '최근수정'];
const MAP_KEYS = ['naver', 'kakao', 'google', 'tmap'];
const MAP_STATES = ['', '심사 중', '인증 대기', '보류', '마무리', '완료'];
const MAP_DUE = 7; // 처리 예정일: 신청일부터 며칠 뒤
const MAP_TEXT = { addr: 120, addr2: 60, zip: 10, tel: 20, cat: 40, closed: 60, parking: 100, way: 500, intro: 100, naverId: 40, gmail: 80, slot: 60, site: 200 };

function mapSheet_() {
  const ss = ss_(); let sh = ss.getSheetByName(SHEET_MAP);
  if (!sh) { sh = ss.insertSheet(SHEET_MAP); sh.appendRow(MAP_COLS); sh.setFrozenRows(1); sh.getRange(1, 1, 1000, MAP_COLS.length).setNumberFormat('@'); }
  return sh;
}
function mapRow_(sh, id) {
  const v = sh.getDataRange().getDisplayValues();
  for (let i = 1; i < v.length; i++) if (v[i][0] === id) return { n: i + 1, r: Object.fromEntries(MAP_COLS.map((k, j) => [k, v[i][j]])) };
  return null;
}
function mapFolder_() { // 사업자등록증만 따로 두는 비공개 폴더
  const p = PropertiesService.getScriptProperties(); let id = p.getProperty('CERT_FOLDER');
  if (!id) { id = DriveApp.createFolder('가게나와_등록증_등록후삭제').getId(); p.setProperty('CERT_FOLDER', id); }
  return DriveApp.getFolderById(id);
}
function mapTrash_(url) {
  const m = String(url || '').match(/[-\w]{25,}/);
  if (m) try { DriveApp.getFileById(m[0]).setTrashed(true); return true; } catch (x) { }
  return false;
}
function map_(d) {
  if (d.action === 'mapGet') return mapGet_(d);
  if (d.action === 'mapSave') return mapSave_(d);
  if (!admin_(d.key)) return { ok: false, error: '관리자 키가 맞지 않아요' };
  return d.action === 'mapList' ? { ok: true, maps: mapRows_() } : mapUpdate_(d);
}
function mapRows_() { mapSheet_(); return rows_(SHEET_MAP); }

// 비밀 링크의 현황키로 가게 찾기. 틀린 키가 너무 많이 들어오면 잠깐 막음
function mapStore_(k) {
  const c = CacheService.getScriptCache(), bad = +(c.get('stbad') || 0);
  if (bad >= 200) return null;
  const a = byKey_(k);
  if (!a) c.put('stbad', String(bad + 1), 600);
  return a;
}
function mapJson_(v) { try { return JSON.parse(v || '{}'); } catch (e) { return {}; } }
// 대행 요청의 신청일·처리 예정일·완료일. 진행 칸의 '_'에 신청일과 예정일을 두고, 완료일은 네 지도가 모두 끝난 날
function mapReq_(r, g) {
  const m = g._ || {}, req = m.req || String(r['동의시각'] || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(req)) return { req: '', due: m.due || '', done: '' };
  const due = m.due || new Date(Date.parse(req + 'T00:00:00Z') + MAP_DUE * 864e5).toISOString().slice(0, 10);
  const all = MAP_KEYS.every(k => g[k] && g[k].st === '완료');
  return { req: req, due: due, done: all ? MAP_KEYS.map(k => g[k].at || '').sort().pop() : '' };
}
// 사장님 화면 채우기: 전에 보낸 자료 또는 신청 때 적은 내용. 등록증 주소와 메모는 돌려주지 않음
function mapGet_(d) {
  const a = mapStore_(d.k);
  if (!a) return { ok: false, error: '링크가 맞지 않아요. 카톡으로 받은 링크를 다시 눌러 주세요' };
  const x = mapRow_(mapSheet_(), a['접수번호']), g = x ? mapJson_(x.r['진행']) : {};
  const data = x && x.r['동의시각'] ? mapJson_(x.r['자료']) : null;
  return { ok: true, name: a['가게이름'], addr: a['주소'], cat: a['업종'], products: a['대표상품'], data: data, sentAt: x ? x.r['동의시각'] : '', dates: x ? mapReq_(x.r, g) : null, cert: !!(x && x.r['등록증']),
    states: Object.fromEntries(MAP_KEYS.map(k => [k, (g[k] && g[k].st) || ''])) };
}

// 사장님이 비밀 링크에서 보낸 자료
function mapSave_(d) {
  const a = mapStore_(d.k);
  if (!a) return { ok: false, error: '링크가 맞지 않아요. 카톡으로 받은 링크를 다시 눌러 주세요' };
  if (!throttle_('mp' + a['접수번호'], 10)) return { ok: false, error: '잠시 뒤 다시 시도해 주세요' };
  if (!d.consent) return { ok: false, error: '지도등록 대행 동의가 필요해요' };
  const f = d.data || {}, o = { shop: s_((d.data || {}).name, 60) };
  Object.keys(MAP_TEXT).forEach(k => { o[k] = s_(f[k], MAP_TEXT[k]); });
  o.items = (Array.isArray(f.items) ? f.items : []).slice(0, 10).map(x => ({ n: s_(x && x.n, 40), p: String((x && x.p) || '').replace(/\D/g, '').slice(0, 9) })).filter(x => x.n);
  o.keywords = (Array.isArray(f.keywords) ? f.keywords : []).slice(0, 5).map(x => s_(x, 20)).filter(Boolean);
  o.hours = {};
  ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'].forEach(k => { const h = (f.hours || {})[k]; o.hours[k] = Array.isArray(h) && h.length === 2 && h.every(x => /^([01]\d|2[0-4]):[0-5]\d$/.test(x)) ? h : null; });
  o.has = {};
  MAP_KEYS.forEach(k => { const h = (f.has || {})[k]; o.has[k] = h === '있음' || h === '없음' ? h : '모름'; });

  const sh = mapSheet_(), old = mapRow_(sh, a['접수번호']);
  let cert = old ? old.r['등록증'] : '';
  if (d.cert) {
    if (String(d.cert).length > 2500000) return { ok: false, error: '사진이 너무 커요. 다시 찍어 주세요' };
    const file = mapFolder_().createFile(Utilities.newBlob(Utilities.base64Decode(d.cert), 'image/jpeg', a['접수번호'] + '_등록증.jpg'));
    mapTrash_(cert); cert = file.getUrl(); // 다시 보내면 이전 사진은 지움
  }
  // 신청일은 처음 보낸 날로 고정. 나중에 고쳐 보내도 바뀌지 않음
  const at = now_(), g = old ? mapJson_(old.r['진행']) : {}, q = mapReq_(old && old.r['동의시각'] ? old.r : { '동의시각': at }, g);
  g._ = { req: q.req, due: q.due };
  const row = [a['접수번호'], a['가게이름'], at, JSON.stringify(o), JSON.stringify(g), cert, at];
  if (old) sh.getRange(old.n, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
  notify_('지도등록 자료: ' + a['가게이름'], a['접수번호'] + ' · ' + a['가게이름'] + ' 사장님이 지도등록 자료를 ' + (old ? '고쳐' : '') + ' 보냈어요. 처리 예정일은 ' + q.due + '예요.');
  return { ok: true, dates: q };
}
// 관리자: 지도 하나의 상태 바꾸기. 네 곳이 모두 완료되면 사업자등록증을 휴지통으로(드라이브가 30일 뒤 완전히 지움)
function mapUpdate_(d) {
  const sh = mapSheet_(), id = String(d.id); let x = mapRow_(sh, id);
  const day = v => /^\d{4}-\d{2}-\d{2}$/.test(String(v || '')) ? v : '';
  if (d.due !== undefined) { // 처리 예정일 바꾸기
    if (!x || !day(d.due)) return { ok: false, error: '날짜를 확인해 주세요' };
    const p = mapJson_(x.r['진행']); p._ = { req: mapReq_(x.r, p).req, due: d.due };
    sh.getRange(x.n, MAP_COLS.indexOf('진행') + 1).setValue(JSON.stringify(p)); sh.getRange(x.n, MAP_COLS.length).setValue(now_());
    return { ok: true };
  }
  if (MAP_KEYS.indexOf(d.map) < 0 || MAP_STATES.indexOf(d.st) < 0) return { ok: false, error: '상태 값 오류' };
  if (!x) { // 자료를 받기 전에 상태부터 적는 가게
    const a = rows_(SHEET_APPLY).filter(r => r['접수번호'] === id)[0];
    if (!a) return { ok: false, error: '그 접수번호가 없어요' };
    sh.appendRow([id, a['가게이름'], '', '{}', '{}', '', now_()]); x = mapRow_(sh, id);
  }
  const g = mapJson_(x.r['진행']);
  // 끝낸 단계. 값은 '날짜' 또는 '고른 답 날짜'. 단계를 안 보내면 전에 저장한 것을 지킴
  const steps = {};
  Object.keys(d.steps || {}).slice(0, 20).forEach(k => { if (/^[a-z]{1,12}$/.test(k)) steps[k] = s_(d.steps[k], 30); });
  g[d.map] = { st: d.st, at: day(d.at), next: day(d.next), memo: s_(d.memo, 300), steps: d.steps ? steps : (g[d.map] || {}).steps || {} };
  let cert = x.r['등록증'], removed = false;
  if (cert && cert.indexOf('삭제') !== 0 && MAP_KEYS.every(k => g[k] && g[k].st === '완료')) { removed = mapTrash_(cert); if (removed) cert = '삭제 ' + now_(); }
  sh.getRange(x.n, MAP_COLS.indexOf('진행') + 1, 1, 3).setValues([[JSON.stringify(g), cert, now_()]]);
  return { ok: true, certRemoved: removed };
}
