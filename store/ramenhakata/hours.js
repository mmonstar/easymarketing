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
