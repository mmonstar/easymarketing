/* '내 가게'를 휴대폰 첫 화면 아이콘으로 두고 앱처럼 열기 (대표 2026-12-27 'A 글자 아이콘으로 만들기')
 * - 앱 설정은 worker/index.js의 /me/app.webmanifest 가 내보냄. 시험: tests/home-icon.test.mjs
 * - 아이폰은 사파리와 아이콘 앱의 저장 공간이 따로라, 시작 주소에 현황키(?a=)를 넣어야 로그인 없이 열림.
 *   안드로이드는 저장 공간을 함께 쓰고 앱 설정 주소가 구글로 가므로 현황키를 넣지 않음.
 * - 카카오톡 같은 앱 안 화면에서는 아이콘을 만들 수 없어 크롬·사파리로 먼저 넘김. */
(function (root) {
  // 실제 휴대폰(갤럭시·아이폰·카톡)에서 확인하면 true로. false면 예시 화면(?demo)과 #icon 주소에서만 보임
  const OPEN = false;
  const KEY = /^[0-9a-f]{12}$/, HIDE = 'gn_icon';
  // 어떤 휴대폰, 어떤 화면인지
  function where(ua, touch) {
    const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1), android = /Android/.test(ua);
    const inapp = /KAKAOTALK/i.test(ua) ? 'kakao' : /NAVER\(|Instagram|FBAN|FBAV|FB_IAB|Line\/|DaumApps|; wv\)/i.test(ua) ? 'app' : '';
    const br = inapp ? '' : ios ? (/CriOS/.test(ua) ? 'chrome' : /FxiOS|EdgiOS|Whale/i.test(ua) ? 'other' : 'safari')
      : android ? (/SamsungBrowser/.test(ua) ? 'samsung' : /Whale|EdgA|Firefox|OPR/i.test(ua) ? 'other' : 'chrome') : '';
    // 사파리는 판마다 단추 모양과 자리가 다름. iPhone OS 숫자는 18_6에 멈춰 있어 Version/ 숫자로 봄
    return { os: ios ? 'ios' : android ? 'android' : '', inapp, br, v: br === 'safari' ? +(/Version\/(\d+)/.exec(ua) || [])[1] || 0 : 0 };
  }
  const manifestUrl = (os, k, demo) => '/me/app.webmanifest' + (demo ? '?demo' : os === 'ios' && KEY.test(k || '') ? '?k=' + k : '');
  // 밖의 브라우저로 넘길 주소. 카톡 안과 밖은 저장 공간이 달라 현황키를 함께 보냄
  const pageUrl = (origin, k, demo) => origin + '/me/' + (demo ? '?demo' : KEY.test(k || '') ? '?k=' + k : '') + '#icon';
  // intent 주소에는 #icon을 넣을 수 없어 ?icon으로 보냄
  const chromeUrl = u => { const x = u.replace(/^https:\/\//, '').replace('#icon', ''); return 'intent://' + x + (x.includes('?') ? '&' : '?') + 'icon#Intent;scheme=https;package=com.android.chrome;end'; };
  const kakaoUrl = u => 'kakaotalk://web/openExternal?url=' + encodeURIComponent(u);
  const I = { down: '<path d="M4 8.5l8 8 8-8"/>', lines: '<path d="M4 6h16M4 12h16M4 18h10"/>', menu: '<path d="M4 6h16M4 12h16M4 18h16"/>', dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/>', vdots: '<path d="M12 5v.01M12 12v.01M12 19v.01" stroke-width="3.4"/>', plus: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>', home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>', share: '<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>' };
  // 그림은 '이렇게 생겼어요'만 보여 줌. 테두리나 바탕을 넣으면 단추인 줄 알고 누르심(대표 12-27 00:39)
  const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`, pic = n => I[n] ? `<span class="hi-p">${svg(n)}</span>` : '';
  const wj = t => t.replace(/’(?=[가-힣])/g, '’\u2060'); // ‘공유’와 ‘를’이 줄에서 떨어지지 않게
  const steps = L => '<ol class="hi-s">' + L.map((x, i) => `<li><b class="hi-n">${i + 1}</b><div><b>${wj(x[0])}</b>${x[2] ? `<small>${wj(x[2])}</small>` : ''}</div>${pic(x[1])}</li>`).join('') + '</ol>';
  const LAST = ['오른쪽 위 ‘추가’를 눌러요', '', '‘웹 앱으로 열기’는 켜진 그대로 두세요'];
  // 대표가 아이폰에서 실제로 하신 순서와 단추 이름(캡처 네 장, 12-27 00:50)
  const ADD = [['‘더 보기’를 눌러요', 'down', '맨 아래 오른쪽에 있는 아래로 향한 화살표예요'], ['‘홈 화면에 추가’를 눌러요', 'plus', '안 보이면 목록을 아래로 내려요'], LAST];
  const STEPS = {
    // 27: 주소 왼쪽 줄 세 개(애플 이름 '페이지 메뉴') → 공유. 대표 아이폰 화면 12-27 00:45. 26: 주소 오른쪽 점 세 개. 그 앞: 공유 그림이 바로 보임
    safari27: [['맨 아래 주소 왼쪽의 줄 세 개를 눌러요', 'lines', '줄 세 개가 없으면 점 세 개나 네모에 화살표가 있는 그림을 눌러요'], ['‘공유’를 눌러요', 'share', '바로 다음 것이 나오면 건너뛰세요'], ...ADD],
    safari26: [['맨 아래 주소 오른쪽의 점 세 개를 눌러요', 'dots', '점 세 개가 없으면 네모에 화살표가 있는 그림을 눌러요'], ['‘공유’를 눌러요', 'share', '바로 다음 것이 나오면 건너뛰세요'], ...ADD],
    safari18: [['맨 아래 가운데 ‘공유’ 그림을 눌러요', 'share', '네모에 화살표가 있는 그림이에요'], ['‘홈 화면에 추가’를 눌러요', 'plus', '안 보이면 목록을 아래로 내려요'], LAST],
    ioschrome: [['주소가 적힌 줄에서 ‘공유’ 그림을 눌러요', 'share', '네모에 화살표가 있는 그림이에요'], ['‘홈 화면에 추가’를 눌러요', 'plus', '안 보이면 목록을 위로 밀어요'], ['‘추가’를 눌러요', '']],
    samsung: [['휴대폰 맨 아래 줄 세 개를 눌러요', 'menu', '화면 맨 아래 오른쪽에 있어요'], ['‘현재 페이지 추가’를 눌러요', 'plus'], ['‘홈 화면’을 눌러요', ''], ['‘추가’를 눌러요', '', '한 번 더 나오면 또 눌러요']],
    chrome: [['휴대폰 오른쪽 맨 위 점 세 개를 눌러요', 'vdots', '주소가 적힌 줄 옆에 있어요'], ['‘홈 화면에 추가’를 눌러요', ''], ['‘설치’를 눌러요', '', '‘추가’라고 나오면 ‘추가’를 눌러요']],
    out_ios: [['휴대폰 맨 아래 오른쪽 ‘공유’ 그림을 눌러요', 'share', '네모에 화살표가 있는 그림이에요'], ['목록에서 ‘Safari’를 눌러요', '']],
    out_android: [['점 세 개를 눌러요', 'vdots', '휴대폰 화면 맨 아래나 맨 위에 있어요'], ['‘다른 브라우저로 열기’를 눌러요', '']],
  };
  // 진짜 단추를 가리키는 띠: [위·아래, 화살표 자리, 글]
  const POINT = { safari27: ['down', 'left', '이 아래 줄 세 개를 누르고<br>‘공유’를 누르세요'], safari26: ['down', 'right', '이 아래 점 세 개를 누르고<br>‘공유’를 누르세요'], safari18: ['down', 'mid', '이 아래 ‘공유’ 그림을 누르세요'], samsung: ['down', 'right', '이 아래 줄 세 개를 누르세요'], chrome: ['up', 'right', '이 위 점 세 개를 누르세요'] };
  const saf = w => 'safari' + (w.v && w.v < 26 ? 18 : w.v === 26 ? 26 : 27);
  const pointFor = w => w.inapp ? null : w.os === 'ios' ? (w.br === 'safari' ? POINT[saf(w)] : null) : POINT[w.br] || null;
  const stepsFor = w => w.inapp ? STEPS['out_' + w.os] : w.os === 'ios' ? (w.br === 'safari' ? STEPS[saf(w)] : STEPS.ioschrome) : w.br === 'samsung' ? STEPS.samsung : STEPS.chrome;
  root.GN_ICON = { OPEN, where, manifestUrl, pageUrl, chromeUrl, kakaoUrl, STEPS, stepsFor, pointFor };
  if (typeof document === 'undefined') return;

  const W = where(navigator.userAgent, navigator.maxTouchPoints || 0);
  const app = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const get = () => { try { return localStorage.getItem(HIDE) || ''; } catch (e) { return ''; } };
  const put = v => { try { localStorage.setItem(HIDE, v); } catch (e) {} };
  const until = d => new Date(Date.now() + d * 864e5).toISOString();
  let ready = null; // 안드로이드가 준비해 준 설치 창
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ready = e; });
  addEventListener('appinstalled', () => { ready = null; put('9999'); const d = document.getElementById('hi-done'); if (d) d.hidden = false; });
  const css = document.createElement('style');
  css.textContent = '.hi-c{margin:16px 0 0;padding:14px}.hi-c .hi-h img{width:56px;height:56px;border-radius:13px}.hi-c .hi-h h2{font-size:21px}.hi-c .hi-h p{margin:2px 0 0;font-size:16px}.hi-b{display:flex;gap:8px;align-items:center;margin-top:12px}.hi-b .btn{flex:1}.hi-b .hi-later{margin:0;padding:0 10px}'
    + '.hi-h{display:flex;gap:14px;align-items:center}.hi-h img{flex:none;width:72px;height:72px;border-radius:16px}.hi-h h2{margin:0;font-size:24px;line-height:1.3}.hi-later{display:block;margin:6px auto 0;min-height:48px;border:0;background:none;font-weight:700;font-size:17px;text-decoration:underline;cursor:pointer}'
    + '.hi-s{list-style:none;margin:0;padding:0}.hi-s li{display:flex;gap:12px;align-items:center;padding:14px 0;border-top:1.5px solid #eee5c9}.hi-s li:first-child{border-top:0}.hi-s li>div{flex:1}.hi-s li>div>b{display:block;font-weight:900;line-height:1.4}.hi-s small{display:block;font-size:16px;line-height:1.45;color:#444}'
    + '.hi-n{flex:none;width:38px;height:38px;border-radius:50%;background:var(--ink);color:#fff;text-align:center;line-height:38px;font-weight:900}.hi-p{flex:none;width:40px}.hi-p svg{display:block;width:40px;height:40px;fill:none;stroke:#141414;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}'
    + '.hi-at{position:fixed;left:0;right:0;z-index:6;background:var(--ink);color:#fff;display:flex;align-items:center;justify-content:flex-end;gap:12px;padding:12px 18px;font-weight:900;font-size:19px;line-height:1.35;text-align:right}.hi-at small{display:block;font-weight:500;font-size:16px}.hi-at.down{bottom:0}.hi-at.up{top:0}.hi-at svg{flex:none;width:44px;height:44px;fill:none;stroke:var(--y);stroke-width:3;stroke-linecap:round;stroke-linejoin:round;animation:hi-b 1s ease-in-out infinite alternate}.hi-at.up svg{rotate:180deg}.hi-at.left{flex-direction:row-reverse;padding-left:calc(29vw - 22px);text-align:left}.hi-at.mid{flex-direction:column;gap:2px;text-align:center}@keyframes hi-b{to{transform:translateY(5px)}}.hi-at.hit{background:var(--pinkt)}@media(prefers-reduced-motion:reduce){.hi-at svg{animation:none}}'
    + 'body.hi-on .tabs{display:none}body.hi-on.hi-up{padding-top:84px}';
  document.head.appendChild(css);
  // me/index.html 머리말이 화면을 열 때 넣음. 아이폰은 나중에 바꾼 주소를 안 쓰는 것으로 보여(대표 캡처 12-27 00:50에 ?demo가 빠져 있었음) 처음부터 맞는 주소여야 함
  let link = document.querySelector('link[rel=manifest]');
  const first = link ? link.getAttribute('href') : '', ios = W.os === 'ios' && !W.inapp;
  const saved = () => { try { return localStorage.getItem('gn_me') || ''; } catch (e) { return ''; } };
  const IMG = '<img src="/assets/icon/app-192.png" alt="가게나와 아이콘" width="72" height="72">';
  let K = '', DEMO = false, hidden = false; // hidden: 예시 가게는 이 화면에서만 숨기고, 다시 열면 또 보임
  Object.assign(root.GN_ICON, {
    app,
    // 지금 보는 가게에 맞춰 앱 설정 주소를 바꿈
    set(k, demo, tab) { K = k; DEMO = demo; const P = tab === 'icon' && !app() && pointFor(W); document.body.classList.toggle('hi-on', !!P); document.body.classList.toggle('hi-up', !!P && P[0] === 'up'); const u = manifestUrl(W.os, k, demo); if (!link) { link = document.createElement('link'); link.rel = 'manifest'; document.head.appendChild(link); }
      if (link.getAttribute('href') !== u) link.setAttribute('href', u);
      if (!ios || demo || tab !== 'icon' || app() || !KEY.test(k || '')) return;
      if (first !== u && saved() === k) return location.replace('/me/?icon'); // 방금 로그인했으면 맞는 앱 설정으로 다시 엶
      history.replaceState(null, '', '/me/?a=' + k + '&icon'); }, // 앱 설정을 못 읽어도 이 주소가 담기게
    // '내 가게' 첫 화면 카드. 이미 아이콘으로 열었거나, 두었거나, 나중에 한다고 하면 안 보임
    card() {
      if (!(OPEN || DEMO) || !W.os || app() || (DEMO ? hidden : get() > new Date().toISOString())) return '';
      return `<div class="card hi-c" id="hi-card"><div class="hi-h">${IMG}<div><h2>내 가게를 첫 화면에</h2><p>아이콘만 누르면 바로 열려요</p></div></div><div class="hi-b"><button class="btn p" type="button" data-hi="go">첫 화면에 두기</button><button class="hi-later" type="button" data-hi="later">다음에</button></div></div>`;
    },
    help() { return !(OPEN || DEMO) || !W.os || app() ? '' : `<div class="card"><div class="hi-h">${IMG}<h2>휴대폰 첫 화면에<br>내 가게 두기</h2></div><button class="btn" type="button" data-hi="go" style="width:100%;margin-top:14px">두는 방법 보기</button></div>`; },
    view() {
      const back = '<div class="row"><button class="btn" type="button" data-go="home">내 가게로 돌아가기</button></div>';
      if (app()) return `<div class="card"><h2>이미 아이콘으로 열었어요</h2><p style="margin:0">다음에도 휴대폰 첫 화면의 ‘내 가게’를 눌러 주세요.</p>${back}</div>`;
      if (!W.os) return `<div class="card"><h2>휴대폰에서 열어 주세요</h2><p style="margin:0">카톡으로 받은 내 가게 링크를 휴대폰에서 누르면 첫 화면에 두는 방법이 나와요.</p>${back}</div>`;
      const done = '<div class="card" id="hi-done" hidden style="background:#d8f5e8"><h2>다 됐어요</h2><p style="margin:0">이제 휴대폰 첫 화면에서 ‘내 가게’ 아이콘을 눌러 보세요.</p></div>';
      const list = `<div class="card">${steps(stepsFor(W))}</div>`;
      if (W.inapp) return `<div class="card"><div class="hi-h">${IMG}<h2>${W.os === 'ios' ? '사파리' : '크롬'}로 먼저<br>옮겨 갈게요</h2></div><p style="margin:12px 0 14px">${W.inapp === 'kakao' ? '카톡' : '이 앱'} 안에서는 아이콘을 만들 수 없어요.</p>${W.inapp === 'kakao' || W.os === 'android' ? '<button class="btn p" type="button" data-hi="out" style="width:100%">옮겨 가기</button>' : ''}</div><p class="sec">안 넘어가면 이렇게 해 주세요</p>${list}${back}`;
      const one = W.os === 'android' && W.br !== 'other' ? `<div class="card"><div class="hi-h">${IMG}<h2>거의 다 됐어요</h2></div><p style="margin:12px 0 14px">아래 단추를 누르고, 창이 뜨면 <b>설치</b>를 눌러 주세요.</p><button class="btn p" type="button" data-hi="install" style="width:100%">내 가게 아이콘 만들기</button></div><p class="sec" id="hi-man">창이 안 뜨면 이렇게 해 주세요</p>` : `<div class="card"><div class="hi-h">${IMG}<h2>이 순서대로<br>눌러 주세요</h2></div></div>`;
      const P = pointFor(W), at = P ? `<div class="hi-at ${P[0]} ${P[1]}" id="hi-at"><div>${wj(P[2])}<small>${P[0] === 'down' && W.os === 'ios' ? '주소만 보이면 주소를 한 번 누르세요' : '안 보이면 화면을 살짝 아래로 내리세요'}</small></div><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M5 13l7 7 7-7"/></svg></div>` : '';
      return at + done + one + list + `<button class="btn p" type="button" data-hi="done" style="width:100%">다 했어요</button>` + back;
    },
  });
  // 안내 그림이나 글을 누르시면 진짜 단추 쪽 띠를 눈에 띄게 함
  document.addEventListener('click', e => { const at = e.target.closest('.hi-s') && document.getElementById('hi-at'); if (!at) return; at.classList.add('hit'); setTimeout(() => at.classList.remove('hit'), 1500); });
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-hi]'); if (!b) return; const a = b.dataset.hi;
    if (a === 'later') { if (DEMO) hidden = true; else put('9999'); const c = document.getElementById('hi-card'); return c && c.remove(); }
    if (a === 'done') { if (DEMO) hidden = true; else put('9999'); return root.GN_ICON.goto('home'); }
    if (a === 'install') {
      if (ready) { const p = ready; ready = null; p.prompt(); const r = await p.userChoice.catch(() => ({})); if (r.outcome === 'accepted') return; }
      return document.getElementById('hi-man').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
    if (a === 'go') root.GN_ICON.goto('icon');
    if ((a === 'go' && W.inapp === 'kakao') || a === 'out') {
      if (!DEMO) put(until(1)); // 카톡 안에서는 됐는지 알 수 없어 하루만 숨김(두 주는 길어 다시 찾지 못하심, 대표 12-27 00:43)
      const u = pageUrl(location.origin, K, DEMO);
      location.href = W.os === 'android' ? chromeUrl(u) : kakaoUrl(u);
      if (W.os === 'android' && W.inapp === 'kakao') setTimeout(() => { if (document.visibilityState === 'visible') location.href = kakaoUrl(u); }, 1800); // 크롬이 없으면 기본 브라우저로
    }
  });
  // 아이콘으로 연 화면을 여섯 시간 넘게 덮어 두었으면 새로 불러옴(적던 글이 있으면 그대로)
  let hid = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') { hid = Date.now(); return; }
    if (app() && hid && Date.now() - hid > 6 * 36e5 && ![...document.querySelectorAll('input:not([type=checkbox]):not([type=file]),textarea')].some(x => x.value.trim())) location.reload();
  });
})(typeof window === 'undefined' ? globalThis : window);
