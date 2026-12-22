(() => {
  // 영업시간이 바뀌면 여기, 매장 목록, 검색용 정보(ld+json) 세 곳을 함께 고칩니다. [분 단위: 일, 월~목, 금~토]
  const T = {a:[[720,1320],[660,1320],[660,1380]], b:[[720,1290],[660,1290],[660,1350]], c:[[660,1320],[660,1320],[660,1380]]};
  const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const fmt = new Intl.DateTimeFormat('en-US', {timeZone:'America/Chicago', hourCycle:'h23', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit'});
  const clock = m => `${Math.floor(m/60)%12||12}${m%60?':'+String(m%60).padStart(2,'0'):''} ${m<720?'am':'pm'}`;
  // 추수감사절(11월 넷째 목요일)과 크리스마스는 휴무
  const closed = d => (d.getUTCMonth()===11 && d.getUTCDate()===25) || (d.getUTCMonth()===10 && d.getUTCDay()===4 && d.getUTCDate()>21 && d.getUTCDate()<29);
  const status = (k, now) => {
    const p = Object.fromEntries(fmt.formatToParts(now).map(x => [x.type, x.value])), mins = +p.hour*60 + +p.minute;
    for (let i = 0; i < 8; i++) {
      const d = new Date(Date.UTC(+p.year, p.month-1, +p.day+i)), w = d.getUTCDay();
      if (closed(d)) continue;
      const h = T[k][w===0 ? 0 : w<5 ? 1 : 2];
      if (i === 0 && mins >= h[1]-15) continue;
      if (i === 0 && mins >= h[0]) return `Open now. Last order ${clock(h[1]-15)}`;
      return `Opens ${i===0?'today':i===1?'tomorrow':DAYS[w]} at ${clock(h[0])}`;
    }
    return '';
  };
  if (typeof document === 'undefined') { globalThis.status = status; return; }
  const show = () => document.querySelectorAll('[data-hours]').forEach(el => { try { el.textContent = status(el.dataset.hours, new Date()); } catch { el.textContent = ''; } });
  show(); setInterval(show, 60000);
})();

// PC: 위쪽 메뉴가 보이는 동안에는 떠 있는 메뉴를 숨깁니다
(() => {
  const bar = document.querySelector('.bar'), quick = document.querySelector('.quick');
  if (bar && quick && 'IntersectionObserver' in window)
    new IntersectionObserver(([e]) => quick.classList.toggle('away', e.isIntersecting)).observe(bar);
})();

// 움직임: 첫 화면의 김, 천, 영상. "Pause motion" 버튼으로 모두 멈출 수 있습니다
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches || navigator.connection?.saveData;
  const root = document.documentElement, buttons = document.querySelectorAll('.still'), clips = document.querySelectorAll('.clip video');
  let on = !reduce; const seen = new Set();
  const cover = document.querySelector('.cover'); let steam = null;
  if (cover) {
    const c = document.createElement('canvas'); c.className = 'steam'; c.setAttribute('aria-hidden', 'true');
    cover.querySelector('img').after(c);
    const g = c.getContext('2d'), puff = document.createElement('canvas'); puff.width = puff.height = 128;
    const p = puff.getContext('2d'), r = p.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,250,240,.5)'); r.addColorStop(.45, 'rgba(255,250,240,.18)'); r.addColorStop(1, 'rgba(255,250,240,0)');
    p.fillStyle = r; p.fillRect(0, 0, 128, 128);
    const N = 54, bits = Array.from({length: N}, (_, i) => ({x: Math.random(), s: Math.random(), t: i / N, v: .75 + Math.random() * .5}));
    let raf = 0, last = 0;
    const draw = now => {
      const dt = Math.min(50, now - (last || now)) / 1000; last = now;
      const w = c.clientWidth, h = c.clientHeight, phone = w <= 700, H = phone ? 340 : h;
      if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
      g.clearRect(0, 0, w, h);
      for (const b of bits) {
        b.t += dt * b.v / 9; if (b.t > 1) { b.t -= 1; b.x = Math.random(); b.s = Math.random(); }
        const size = (phone ? 70 : 130) * (.6 + b.t * 2.1), sway = Math.sin(now / 1700 + b.s * 9 + b.t * 5) * (14 + b.t * 60);
        const x = w * (phone ? .12 + b.x * .76 : .46 + b.x * .42) + sway, y = H * (.92 - b.t * .85);
        g.globalAlpha = Math.sin(Math.PI * b.t) * .62;
        g.save(); g.translate(x, y); g.rotate(b.s * 6 + b.t); g.scale(.62, 1.25); g.drawImage(puff, -size / 2, -size / 2, size, size); g.restore();
      }
      raf = requestAnimationFrame(draw);
    };
    steam = run => { cancelAnimationFrame(raf); last = 0; if (run) raf = requestAnimationFrame(draw); };
    const b = document.createElement('button'); b.type = 'button'; b.className = 'still'; cover.append(b);
  }
  const all = () => document.querySelectorAll('.still');
  const apply = () => {
    root.classList.toggle('stopped', !on);
    all().forEach(b => { b.removeAttribute('aria-pressed'); b.textContent = on ? 'Pause motion' : 'Play motion'; });
    clips.forEach(v => on && seen.has(v) ? v.play().catch(() => {}) : v.pause());
    if (steam) steam(on && seen.has(cover));
  };
  all().forEach(b => b.addEventListener('click', () => { on = !on; apply(); }));
  clips.forEach(v => {
    const a = +v.dataset.from, z = +v.dataset.to; if (!z) return;
    v.addEventListener('loadedmetadata', () => { v.currentTime = a; });
    v.addEventListener('timeupdate', () => { if (v.currentTime > z || v.currentTime < a - 1) v.currentTime = a; });
  });
  const io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); apply(); }, {rootMargin: '80px'});
  clips.forEach(v => io.observe(v)); if (cover) io.observe(cover);
  apply();
})();

// 베스트 메뉴 탭: 누르거나 화살표 키로 바꿉니다
(() => {
  const list = document.querySelector('.tabs'); if (!list) return;
  const tabs = [...list.querySelectorAll('[role=tab]')];
  const show = n => tabs.forEach((t, i) => {
    t.setAttribute('aria-selected', i === n); t.tabIndex = i === n ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = i !== n;
  });
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => show(i));
    t.addEventListener('keydown', e => {
      const n = {ArrowRight: (i + 1) % tabs.length, ArrowLeft: (i + tabs.length - 1) % tabs.length, Home: 0, End: tabs.length - 1}[e.key];
      if (n === undefined) return;
      e.preventDefault(); show(n); tabs[n].focus();
    });
  });
  list.hidden = false; show(0);
})();
