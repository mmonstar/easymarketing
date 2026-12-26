// 관리페이지 '월요일 확인' (고객관리 플랜 4번, 대표 확정 2026-12-25)
// 서버가 채운 리포트 초안을 사람이 읽고, 빈 숫자를 넣고, '읽고 보내기'를 누르면 카톡 글이 복사되고 사장님 '내 가게'에 보임.
// 시험 2주는 카톡을 손으로 붙여 보냄(자동 발송 없음). 숫자가 없으면 0이 아니라 '확인 중'.
(function (G) {
  const esc = x => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const md = s => s ? (+s.slice(5, 7)) + '/' + (+s.slice(8, 10)) : '';
  let S = { monday: '', list: [], open: '', ch: null, busy: false };
  const demoList = t => ({ ok: true, monday: t, measureFrom: '2027-01-02', list: [
    { id: 'GN-1224-011', store: '두번째방앗간', week: 1, report: { id: 'RP-0001', state: '확인 필요', kakao: '[가게나와] 두번째방앗간 ' + md(t) + ' 소식이 도착했어요.\n1주차에 한 일과 결과, 다음 주 계획을 내 가게에서 볼 수 있어요.\n\n▼ 내 가게에서 보기\nhttps://gagenawa.co.kr/me/',
      body: { week: 1, monday: t, from: '', to: '', headline: 'AI 질문 5개 중 1개에 나왔어요.', done: [{ t: '지도 네 곳 정보를 확인했어요', sub: '카카오맵 업종을 바로잡았어요' }], ai: { qs: [{ q: '판교 참기름 파는 곳', hit: 1, n: 2 }, { q: '판교동 방앗간', hit: 0, n: 2 }], hit: 1, of: 5, checks: 2, prev: null },
        visits: { state: 'pending', view: null, call: null, way: null }, next: { change: 'CH-0001', why: '동네와 업종이 먼저 나오게', now: '국산 참깨와 들깨로 참기름·들기름을 짜요.', text: '판교동에 있는 방앗간이에요. 국산 참깨와 들깨로 참기름과 들기름을 매장에서 직접 짜요.' }, owner: { t: '대표 상품 3개와 사진 보내기' } } } },
    { id: 'GN-1226-013', store: '나와반찬', week: 1, report: null }] });
  async function load(o) {
    S.busy = true;
    const r = o.demo ? demoList(S.monday || mon(o.today)) : await o.call({ action: 'reportList', monday: S.monday || undefined });
    S.busy = false;
    if (!r.ok) return o.toast('불러오지 못했어요: ' + r.error);
    S.monday = r.monday; S.list = r.list; S.measureFrom = r.measureFrom; paint(o);
  }
  const mon = t => { const d = new Date(t + 'T00:00:00Z'); while (d.getUTCDay() !== 1) d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); };
  const STC = { '초안': '', '보낼 준비 됨': 'ok', '확인 필요': 'hot', '보냈어요': 'done' };
  function detail(x) {
    const r = x.report; if (!r) return '';
    const b = r.body || {}, v = b.visits || {}, ai = b.ai, sent = r.state === '보냈어요';
    const num = (k, l) => `<label class="ours" style="display:inline-block;margin-right:10px">${l}<br><input data-mv="${k}" inputmode="numeric" value="${v[k] == null ? '' : v[k]}" placeholder="${v.state === 'before' ? '세기 전' : '확인 중'}" ${sent ? 'disabled' : ''} style="width:90px"></label>`;
    return `<div class="card" style="margin:8px 0;padding:12px;border:2px solid var(--ink)">
      <p class="small">${esc(x.store)} · ${b.week}주차 · 집계 ${md(b.from)}~${md(b.to)} · ${esc(r.id)}</p>
      ${b.test ? '<p style="color:#b45309;margin:4px 0"><b>시험 가게예요.</b> 카톡에 (시험용)이 붙고, 숫자는 고객 성과로 쓰지 않아요.</p>' : ''}
      <label>머리말<br><input data-mh value="${esc(b.headline || '')}" ${sent ? 'disabled' : ''} style="width:100%"></label>
      <h4>이번 주에 한 일</h4>${(b.done || []).length ? '<ul>' + b.done.map(d => `<li>${d.wait ? '⏳ ' : '✓ '}${esc(d.t)}${d.sub ? ' <span class="small">' + esc(d.sub) + '</span>' : ''}</li>`).join('') + '</ul>' : '<p class="small">끝낸 작업이 없어요. 작업 탭에서 완료일을 넣었는지 확인해 주세요.</p>'}
      <h4>AI 확인</h4>${ai ? `<p>질문 ${ai.of}개 중 <b>${ai.hit}개</b> (확인 ${ai.checks}번${ai.prev != null ? ', 지난주 ' + ai.prev + '개' : ''})</p><ul>${ai.qs.map(q => `<li>${esc(q.q)} · ${q.n}번 중 ${q.hit}번</li>`).join('')}</ul>` : '<p class="hot">이번 주 점검 기록이 없어요. 고객 창에서 노출 점검을 넣고 다시 채워 주세요.</p>'}
      <h4>손님 반응 (카드 방문)</h4>${v.state === 'before' ? '<p class="small">방문 세기 시작(' + esc(S.measureFrom) + ') 전 주예요. 사장님 화면에는 \'아직 세기 전\'으로 보여요.</p>' : ''}${num('view', '본 사람')}${num('call', '전화')}${num('way', '길찾기')}${num('order', '주문 (store_order)')}${num('site', '홈페이지 (store_site)')}
      <h4>다음 주에 바꿀 것</h4>${b.next && b.next.text ? `<p>${b.next.change ? '<b>' + esc(b.next.change) + '</b> ' : ''}${b.next.now != null && b.next.change ? '지금: ' + esc(b.next.now) + '<br>바꿀 문장: ' : ''}<b>${esc(b.next.text)}</b></p>` : '<p class="small">없어요</p>'}
      <label>사장님 할 일 (하나만)<br><input data-mo value="${esc((b.owner || {}).t || '')}" ${sent ? 'disabled' : ''} style="width:100%"></label>
      <h4>보낼 카톡</h4><pre style="white-space:pre-wrap;background:#f6f6f6;padding:8px;border-radius:6px">${esc(r.kakao)}</pre>
      ${sent ? `<p>✓ ${esc(r.sent || '')}에 보냈어요</p>` : `<div class="row"><button class="btn" type="button" data-mact="save">저장</button><button class="btn" type="button" data-mact="make">다시 채우기</button><button class="btn p" type="button" data-mact="send">읽고 보내기</button></div>
      <p class="small">'읽고 보내기'를 누르면 카톡 글이 복사되고, 사장님 '내 가게'에 리포트가 보이고, 보낸 내역에 남아요. 카톡에 붙여서 보내 주세요.</p>`}</div>`;
  }
  // 바꿀 문장 넣기: 다른 업종 단어·쓰지 않는 말·같은 칸 2주는 서버가 막음
  function changeForm(x) {
    return `<details style="margin:6px 0"><summary>바꿀 문장 넣기</summary><div class="ours" style="padding:8px 0">
      <select data-cf="칸">${['소개', '질문', '상품', '영업시간', '쉬는날', '주차'].map(k => `<option>${k}</option>`).join('')}</select>
      <input data-cf="지금" placeholder="지금 문장 (비우면 카드 값)" style="width:100%;margin:4px 0"><input data-cf="바꿀문장" placeholder="바꿀 문장" style="width:100%;margin:4px 0"><input data-cf="이유" placeholder="바꾸는 이유" style="width:100%;margin:4px 0">
      <button class="btn" type="button" data-mact="chadd">넣기</button> <span class="small" data-cmsg></span></div></details>`;
  }
  function paint(o) {
    const L = S.list, el = o.el;
    el.innerHTML = `<div class="row" style="align-items:center;gap:8px"><h2 style="margin:0">월요일 확인</h2><input type="date" id="m-day" value="${esc(S.monday)}"><button class="btn" type="button" data-mact="reload">불러오기</button></div>
      <p class="small">무료 중·이용 중이고 첫 리포트 날이 지난 가게만 나와요. 숫자가 비면 '확인 필요'예요. 시험 2주는 카톡을 복사해서 보내요.</p>
      <table><thead><tr><th>가게</th><th>주차</th><th>상태</th><th></th></tr></thead><tbody>${L.map(x => `<tr data-mid="${esc(x.id)}"><td>${esc(x.store)}<br><span class="small">${esc(x.id)}</span></td><td>${x.week}주차</td><td>${x.report ? `<span class="${STC[x.report.state] || ''}">${esc(x.report.state)}</span>` : '초안 없음'}</td>
        <td>${x.report ? `<button class="btn" type="button" data-mact="open">${S.open === x.id ? '닫기' : '읽기'}</button>` : '<button class="btn p" type="button" data-mact="make">초안 만들기</button>'}</td></tr>
        ${S.open === x.id ? `<tr data-mid="${esc(x.id)}"><td colspan="4">${detail(x)}${changeForm(x)}</td></tr>` : ''}`).join('') || '<tr><td colspan="4">이번 주 리포트를 보낼 가게가 없어요.</td></tr>'}</tbody></table>`;
  }
  async function act(o, b) {
    const tr = b.closest('[data-mid]'), id = tr && tr.dataset.mid, x = S.list.find(y => y.id === id), a = b.dataset.mact;
    const box = tr ? tr : o.el, q = s => box.querySelector(s);
    if (a === 'reload') { S.monday = (o.el.querySelector('#m-day') || {}).value || S.monday; S.open = ''; return load(o); }
    if (a === 'open') { S.open = S.open === id ? '' : id; return paint(o); }
    const run = async (body, ok) => { b.disabled = true; const r = o.demo ? { ok: true } : await o.call(body); b.disabled = false; if (!r.ok) { o.toast(r.error || '안 됐어요'); return r; } if (ok) o.toast(ok); return r; };
    if (a === 'make') { const r = await run({ action: 'reportMake', id, monday: S.monday }, '초안을 채웠어요'); if (r.ok) { S.open = id; await load(o); } return; }
    if (a === 'save' || a === 'send') {
      const vs = {}; box.querySelectorAll('[data-mv]').forEach(i => { vs[i.dataset.mv] = i.value.trim(); });
      const fields = { visits: vs, headline: q('[data-mh]').value.trim(), owner: q('[data-mo]').value.trim() };
      const s = await run({ action: 'reportSave', id: x.report.id, fields }, a === 'save' ? '저장했어요' : '');
      if (!s.ok || a === 'save') return load(o);
      let r = await run({ action: 'reportSend', id: x.report.id });
      if (!r.ok && r.need) { if (!confirm(r.error + '\n\n빈 숫자는 사장님 화면에 \'확인 중\'으로 보여요. 이대로 보낼까요?')) return; r = await run({ action: 'reportSend', id: x.report.id, force: true }); }
      if (!r.ok && r.alimFail && confirm(r.error + '\n\n카톡 글을 복사해서 직접 보낼까요?')) r = await run({ action: 'reportSend', id: x.report.id, force: true, copy: true });
      if (r.ok && r.alim) { o.toast('알림톡으로 보냈어요. 보낸 내역에 남겼어요'); load(o); return; }
      if (r.ok) { try { await navigator.clipboard.writeText(r.kakao || x.report.kakao); o.toast('카톡 글을 복사했어요. 카톡에 붙여서 보내 주세요'); } catch (e) { o.toast('보냈어요. 카톡 글은 위 상자에서 복사해 주세요'); } load(o); }
      return;
    }
    if (a === 'chadd') {
      const f = {}; box.querySelectorAll('[data-cf]').forEach(i => { f[i.dataset.cf] = i.value.trim(); }); f['접수번호'] = id;
      const msg = q('[data-cmsg]');
      let r = o.demo ? { ok: true, id: 'CH-0009' } : await o.call({ action: 'changeAdd', fields: f });
      if (!r.ok && (r.lint || r.hold) && confirm(r.error + '\n\n그래도 넣을까요? (틀린 정보 고치기일 때만)')) r = await o.call({ action: 'changeAdd', fields: f, force: true });
      msg.textContent = r.ok ? r.id + ' 넣었어요' + (r.fact ? ' · 사실이 들어 있어 사장님 확인 뒤에 바꿔요' : '') : (r.error || '안 됐어요');
    }
  }
  G.GNMonday = {
    draw(o) {
      if (!o.el._mon) { o.el._mon = 1; }
      if (!S.monday) S.monday = mon(o.today);
      o.el.onclick = e => { const b = e.target.closest('[data-mact]'); if (b) act(o, b); };
      if (S.list.length && !o.reload) paint(o); else load(o);
    }
  };
})(window);
