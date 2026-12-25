/* 가게나와 관리페이지 매뉴얼 (대표 12-25 "메뉴얼 플로팅 배너 만들고 메뉴얼도 넣어줘, 업데이트 하고 바뀔때 마다", "접기도 넣어줘")
 * 오른쪽 아래 떠 있는 '매뉴얼' 버튼 → 오른쪽 창. 제목만 보이게 접혀 있고, 하나를 펼치면 다른 것은 접힘. '모두 접기'.
 * 지금 보고 있는 탭의 설명이 먼저 펼쳐짐. 새로 바뀐 내용이 있으면 버튼에 빨간 점.
 *
 * ★ 관리페이지(admin/)나 거기서 쓰는 서버 기능을 바꾸면 이 파일도 함께 고칠 것:
 *   1) CHANGES 맨 위에 날짜와 바뀐 것 한 줄(대표가 읽는 쉬운 말)
 *   2) 해당 탭(SECTIONS)의 설명
 *   tests/manual.test.mjs가 탭마다 설명이 있는지, 바뀐 것 목록이 날짜순인지 확인함.
 */
(function () {
  const CHANGES = [
    ['2026-12-25', '매뉴얼 창 위의 \'모두 접기\'·\'닫기\' 단추 글자가 안 보이던 것을 고쳤어요.'],
    ['2026-12-25', '카톡 복사 문구의 주소가 맨 아래에 한 줄 띄워서 따로 나와요. 사장님 카톡에서 주소를 누르면 가게나와 노란 그림이 함께 보여요.'],
    ['2026-12-25', '할 일 탭이 둘로 나뉘었어요. 위 \'자동으로 하는 일\'은 보기만 하고, 아래 \'내가 할 일\'에는 자동으로 안 되는 일만 모여요.'],
    ['2026-12-25', '자동이 멈추면 \'지금 하기\'를 눌러요. 알림톡과 AI는 자동·수동을 바꿀 수 있고, 직접 한 일은 서비스팀에도 남아요.'],
    ['2026-12-25', '매뉴얼 버튼을 만들었어요. 탭마다 쓰는 법이 있고, 바뀐 것은 여기 맨 위에 적어요.'],
    ['2026-12-25', '월요일 확인 탭이 생겼어요. 주간 리포트를 읽고 카톡으로 보내요.'],
    ['2026-12-25', '사장님 답변이 요청 탭에 들어와요. 네이버 인증번호는 지도등록 탭의 \'인증번호 꺼내기\'로 한 번만 볼 수 있어요.'],
    ['2026-12-25', '사진이 서버에 먼저 저장돼요. 드라이브로 못 옮긴 사진이 있으면 할 일 맨 위에 빨간 상자가 떠요.'],
    ['2026-12-25', '알림톡 자동 발송 자리를 만들었어요. 지금은 꺼져 있어요(심사·충전 뒤 대표님 허락으로 켜요).'],
  ];
  const T = (h, L) => ({ h, L }); // 제목, 줄들 (줄은 쉬운 말 한 문장씩)
  const SECTIONS = {
    start: { t: '처음 여는 법', items: [
      T('관리자 키 넣기', ['처음 열면 관리자 키를 넣어요. 이 컴퓨터에만 기억돼요.', '키는 카톡이나 메모에 적지 마세요. 바꾸려면 위쪽 \'비밀번호 바꾸기\'를 눌러요.']),
      T('위 숫자 칸', ['숫자 칸을 누르면 그 목록으로 바로 가요(급한 일, 늦음, 새 요청 등).']),
      T('저장은 뒤에서', ['버튼을 누르면 화면에 먼저 바뀌고 저장은 뒤에서 해요.', '저장이 안 되면 빨간 띠가 떠요. \'서버 내용 다시 불러오기\'를 누르고 다시 해 주세요.']),
      T('원본은 서버', ['자료의 원본은 우리 서버예요. 구글 시트는 5분마다 덮어쓰는 백업이라 시트를 직접 고치면 사라져요.']),
    ] },
    today: { t: '할 일', items: [
      T('무엇이 보이나요', ['오늘 해야 할 일이 급한 일, 늦음, 오늘, 이번 주로 나뉘어 보여요.', '새 신청, 사장님이 보낸 사진·글, 마감이 다가온 작업이 모여요.']),
      T('자동으로 하는 일 (위, 접혀 있음)', ['시트 백업, 메일·파일 보내기, 사진 옮기기, 가게나와 AI, 알림톡이 지금 어떤지 보여요. 초록 \'자동\'은 저절로 되는 일이에요.', '보기만 하면 돼요. 멈춰 있으면 \'지금 하기\'를 눌러요. 두 번 눌러도 한 번만 해요.', '알림톡·AI는 \'자동으로\'·\'수동으로\' 단추로 바꿔요. 알림톡을 자동으로 바꿀 때는 비용이 든다고 한 번 더 물어요. 열쇠를 넣기 전에는 단추가 없어요.']),
      T('내가 할 일 (아래)', ['자동으로 안 되는 일만 모여요: 입금 확인, 새 신청, 사장님 답변, 월요일 확인, 기한이 다가온 작업.', '자동이 못 한 일도 여기로 와요. \'알림톡 못 감\'은 카톡을 복사해 보낸 뒤 \'직접 보냈어요\', \'사진 못 옮김\'·\'백업 밀림\'은 \'지금 하기\'.']),
      T('서비스팀에 전달', ['지금 하기, 자동·수동 바꾸기, 직접 보냈어요를 누르면 기록이 남고 가게나와 서비스팀이 읽어요. 접수번호와 한 일만 남고 이름·전화번호는 남지 않아요.', '1월 2일 0시 10분 전이나 열쇠를 넣기 전에는 기록으로만 남고, 그 뒤에는 누를 때마다 서비스팀에 바로 알려요.']),
    ] },
    tasks: { t: '작업', items: [
      T('단계 바꾸기', ['할 일 → 자료 받는 중 → 만드는 중 → 사장님 확인 → 넘김 완료 순서예요.', '\'사장님 확인\'으로 바꾸면 사장님 고객페이지의 \'사장님 답변\'에 그 일이 떠요.']),
      T('넘기기', ['홈페이지 업그레이드·쇼츠는 \'넘기기\'로 작업 지시서를 복사하고 그 프로젝트를 열어요.']),
      T('업그레이드 양식', ['양식을 받기 전에는 \'양식 카톡 복사\', 받은 뒤에는 \'양식 받음 · 보기\'로 내용과 사진 폴더를 봐요.']),
    ] },
    reqs: { t: '요청', items: [
      T('어디서 오나요', ['고객페이지 요청, 카카오 채널, 사장님 답변, 카드 확인이 모두 여기로 와요. 같은 내용이 대표님 메일로도 가요.']),
      T('사장님 답변', ['사장님이 \'했어요\'·글·사진으로 답하면 [작업번호]와 함께 들어와요. 그 작업 메모에도 붙어요.', '1월 2일 0시 10분부터는 가게나와 AI가 먼저 읽고 이어서 처리해요. 그 전에는 대표님이 메일을 보고 처리해요.']),
      T('네이버 인증번호', ['사장님이 보낸 번호는 기록에 남지 않고 10분 뒤 지워져요.', '지도등록 탭에서 그 가게를 열고 \'인증번호 꺼내기\'를 누르면 한 번만 보여요. 다시 누르면 없어요.']),
      T('처리 끝내기', ['상태를 \'완료\'로 바꿔요. 처리 메모는 대표님만 봐요.']),
    ] },
    monday: { t: '월요일 확인', items: [
      T('순서', ['1. 가게를 눌러 \'초안 만들기\'를 눌러요. 숫자가 바뀌었으면 \'다시 채우기\'.', '2. 방문 숫자와 머리말, 사장님 할 일을 확인하고 \'저장\'.', '3. \'읽고 보내기\'를 누르면 카톡 글이 복사돼요. 카톡에 붙여 보내 주세요.']),
      T('숫자가 비면', ['숫자가 없으면 사장님 화면에 \'확인 중\'으로 보여요. 0명으로 적지 않아요.', '방문 세기는 1월 2일부터라 그 전 주는 \'아직 세기 전\'으로 보여요.']),
      T('바꿀 문장', ['쓰면 안 되는 말(최고, 1위, 효능 등)이나 남은 { }가 있으면 저장이 안 돼요.', '다른 업종 단어가 있으면 한 번 더 물어봐요. 같은 칸은 2주 동안 그대로 둬요.']),
      T('시험 가게', ['두번째방앗간은 시험 가게예요. 카톡 글 앞에 (시험용)이 붙고, 숫자는 고객 성과로 쓰지 않아요.']),
    ] },
    sent: { t: '보낸 내역', items: [
      T('카톡 복사 문구 모양', ['주소는 글 맨 아래에 한 줄 띄우고 주소만 한 줄로 나와요. 그대로 붙여 넣으면 사장님이 누르기 쉬워요.', '사장님 카톡에서는 주소 아래에 가게나와 노란 그림과 \'내 가게 · 가게나와\'가 보여요. 가게 이름이나 전화번호는 그림에 나오지 않아요.', '그림이 안 보이면 카톡이 예전 모양을 기억하고 있는 거예요. 잠시 뒤 다시 보내면 보여요.']),
      T('무엇이 남나요', ['복사해서 보낸 카톡과 알림톡이 모두 남아요. 가게 이름이나 단어로 찾을 수 있어요.', '알림톡은 \'접수됨\'(솔라피가 받음), \'보류\'(빈 칸·한도), \'실패\'로 나뉘어요.']),
    ] },
    money: { t: '결제·수익', items: [
      T('입금 확인', ['계좌이체가 들어오면 \'입금 확인\'을 눌러요. 결제일은 매달 유료 전환일과 같은 날이에요.']),
      T('무료 기간', ['가입하면 한 달 무료예요. 끝나기 3일 전에 여쭤보고, 동의하신 가게만 월 19,900원으로 바뀌어요.', '무료 종료 안내는 알림톡으로 보내지 않고 복사해서 보내요.']),
    ] },
    stores: { t: '고객', items: [
      T('가게 보기', ['가게를 누르면 신청 내용, 내 가게 카드, 노출 점검, 보낸 내역을 한 번에 봐요.', '\'고객페이지 열기\'로 사장님이 보는 화면을 그대로 볼 수 있어요.']),
      T('해지', ['해지한 가게는 할 일·작업에서 빠지고 카드도 안 보여요. 줄은 지우지 않아요.']),
    ] },
    maps: { t: '지도등록', items: [
      T('순서', ['사장님이 자료와 사업자등록증을 보내면 시작해요. 네이버·카카오맵·구글·티맵 네 곳을 하나씩 진행해요.', '네이버 지도와 스마트플레이스는 Claude가 열 수 없어 대표님이 직접 확인해요.']),
      T('사업자등록증', ['\'사업자등록증 보기\'로 봐요. 공개 주소가 없어 관리페이지에서만 열려요.', '네 곳이 모두 끝나면 등록증 사진은 저절로 지워져요.']),
      T('사장님 인증', ['인증이 필요하면 그 단계에서 사장님 할 일이 생기고, 사장님은 고객페이지에서 답해요.', '사장님이 번호를 보내면 \'인증번호 꺼내기\'로 봐요. 10분이 지나면 없어져요.']),
    ] },
  };
  const ORDER = ['start', 'today', 'tasks', 'reqs', 'monday', 'sent', 'money', 'stores', 'maps'];
  window.GN_MANUAL = { CHANGES, SECTIONS, ORDER };
  if (typeof document === 'undefined') return;

  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const SEEN = 'gn_manual_seen', newest = CHANGES[0] ? CHANGES[0][0] + '#' + CHANGES.length : '';
  const css = `#gnm-b{position:fixed;right:20px;bottom:20px;z-index:60;border:0;border-radius:999px;background:#16181d;color:#fff;font:700 15px/1 inherit;padding:14px 18px;box-shadow:0 6px 18px rgba(0,0,0,.18);cursor:pointer}
#gnm-b i{position:absolute;top:6px;right:8px;width:10px;height:10px;border-radius:50%;background:#e0245e;box-shadow:0 0 0 2px #fff}
#gnm{position:fixed;top:0;right:0;bottom:0;width:min(440px,100vw);z-index:61;background:#fff;border-left:1px solid #dde1e7;box-shadow:-8px 0 24px rgba(0,0,0,.08);display:flex;flex-direction:column}
#gnm[hidden]{display:none}#gnm header{display:flex;align-items:center;gap:8px;padding:14px 16px;border-bottom:1px solid #dde1e7}
#gnm header b{flex:1;font-size:17px}#gnm header{background:#16181d;color:#fff}
#gnm header button{border:1px solid #fff;background:#fff;color:#16181d;border-radius:8px;padding:7px 12px;font:inherit;font-size:14px;font-weight:700;cursor:pointer;min-width:0;width:auto;height:auto;line-height:1.3} /* 관리페이지 공통 header 글자색(흰색)을 받아 글자가 안 보이던 것 고침 */
#gnm .gnm-body{overflow:auto;padding:8px 12px 80px}#gnm details{border-bottom:1px solid #eef0f4}#gnm details>summary{list-style:none;cursor:pointer;padding:13px 6px;font-weight:700;display:flex;align-items:center;gap:8px}
#gnm details>summary::-webkit-details-marker{display:none}#gnm details>summary:before{content:'▸';color:#5f6672;width:12px}#gnm details[open]>summary:before{content:'▾'}
#gnm details details>summary{font-weight:600;padding:9px 6px 9px 18px;font-size:14px}#gnm details details[open]>summary{color:#e0245e}
#gnm .gnm-in{padding:0 6px 8px 18px}#gnm ul{margin:0 0 8px 0;padding:0 0 0 36px;font-size:14px;line-height:1.6;color:#2b2f36}
#gnm .gnm-new{background:#fff6f8;border-radius:10px;margin:8px 0}#gnm .gnm-new ul{padding-left:24px}#gnm .gnm-d{color:#5f6672;font-size:12px;margin-right:6px}
#gnm .here{font-size:11px;font-weight:700;color:#e0245e;border:1px solid #e0245e;border-radius:999px;padding:1px 6px}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const btn = document.createElement('button'); btn.id = 'gnm-b'; btn.type = 'button'; btn.textContent = '📖 매뉴얼'; btn.setAttribute('aria-controls', 'gnm');
  const box = document.createElement('aside'); box.id = 'gnm'; box.hidden = true; box.setAttribute('aria-label', '관리페이지 매뉴얼');
  document.body.append(btn, box);
  const seen = () => { try { return localStorage.getItem(SEEN) === newest; } catch (e) { return true; } };
  const dot = () => { const has = btn.querySelector('i'); if (!seen() && !has) btn.insertAdjacentHTML('beforeend', '<i title="새로 바뀐 내용이 있어요"></i>'); if (seen() && has) has.remove(); };
  const cur = () => { const b = document.querySelector('[data-tab][aria-selected="true"]'); return b ? b.dataset.tab : 'start'; };
  function draw() {
    const here = cur(), fresh = !seen();
    box.innerHTML = `<header><b>관리페이지 매뉴얼</b><button type="button" data-gnm-fold>모두 접기</button><button type="button" data-gnm-x aria-label="닫기">닫기</button></header><div class="gnm-body">
<details class="gnm-new" data-top ${fresh ? 'open' : ''}><summary>최근 바뀐 것 ${fresh ? '<span class="here">새로</span>' : ''}</summary><div class="gnm-in"><ul>${CHANGES.slice(0, 8).map(c => `<li><span class="gnm-d">${esc(c[0].slice(5).replace('-', '/'))}</span>${esc(c[1])}</li>`).join('')}</ul></div></details>
${ORDER.filter(k => SECTIONS[k]).map(k => `<details data-top data-k="${k}" ${!fresh && k === here ? 'open' : ''}><summary>${esc(SECTIONS[k].t)} ${k === here ? '<span class="here">지금 화면</span>' : ''}</summary><div class="gnm-in">${SECTIONS[k].items.map(it => `<details><summary>${esc(it.h)}</summary><ul>${it.L.map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>`).join('')}</div></details>`).join('')}</div>`;
    if (fresh) { try { localStorage.setItem(SEEN, newest); } catch (e) {} }
    dot();
  }
  // 하나를 펼치면 같은 층의 다른 것은 접힘
  box.addEventListener('toggle', e => { const d = e.target; if (!d.open || d.tagName !== 'DETAILS') return; const p = d.parentElement; p.querySelectorAll(':scope > details[open]').forEach(x => { if (x !== d) x.open = false; }); }, true);
  box.addEventListener('click', e => {
    if (e.target.closest('[data-gnm-x]')) { box.hidden = true; btn.hidden = false; return; }
    if (e.target.closest('[data-gnm-fold]')) box.querySelectorAll('details[open]').forEach(x => { x.open = false; });
  });
  btn.addEventListener('click', () => { draw(); box.hidden = false; btn.hidden = true; });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !box.hidden) { box.hidden = true; btn.hidden = false; } });
  dot();
})();
