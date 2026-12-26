// 모든 페이지가 함께 쓰는 스크립트: Store 매니저 채팅, 맨 위로 버튼, 쇼츠 영상, 신청 버튼 연결, 카톡 문의
const KAKAO_CHAT='https://pf.kakao.com/_xlHEkX/chat'; // 가게나와 카카오톡 채널 채팅방
const KTALK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.6c-.1.3.3.6.6.4l4.2-2.8c.5.1 1 .1 1.5.1 5.5 0 10-3.6 10-8S17.5 3 12 3z" fill="currentColor"/></svg>';
document.body.insertAdjacentHTML('beforeend',`<button class="top" id="top" type="button" aria-label="맨 위로 가기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7"/></svg></button>
<div class="cb" id="cb" role="dialog" aria-label="Store 매니저 채팅">
 <div class="cbh"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2C11.7 2 5 8.6 5 16.8 5 27.6 20 38 20 38s15-10.4 15-21.2C35 8.6 28.3 2 20 2z" fill="#fff"/><path d="M12 13h16v9h-8l-4 3.5V22h-4z" fill="#ff2e7e"/><circle cx="16.5" cy="17.5" r="1.5" fill="#fff"/><circle cx="20" cy="17.5" r="1.5" fill="#fff"/><circle cx="23.5" cy="17.5" r="1.5" fill="#fff"/></svg><div>Store 매니저<small>신청, 사진·문구 보내기를 여기서</small></div><button type="button" id="cbx" aria-label="채팅 닫기">✕</button></div>
 <div class="cbl" id="cbl" aria-live="polite"></div>
 <form class="cbi" id="cbf"><label for="cbfile" title="사진 보내기" aria-label="사진 보내기">📷</label><input type="file" id="cbfile" accept="image/*" multiple><input type="text" id="cbt" placeholder="메시지 입력" aria-label="메시지 입력"><button type="submit">보내기</button></form>
 <p class="cbn">자주 묻는 건 바로 답하고, 나머지는 담당자가 확인해서 답해 드려요. 보내신 사진은 내 가게를 알리는 데만 써요.</p>
</div>`);
{const f=document.querySelector('footer .w>div');if(f)f.insertAdjacentHTML('beforeend','<a class="kbtn" href="'+KAKAO_CHAT+'" target="_blank" rel="noopener">'+KTALK+'카톡으로 문의하기</a><p class="kn">남겨 주시면 담당자가 확인해서 답해 드려요.</p>')}
{
{
const cb=document.getElementById('cb'),cbl=document.getElementById('cbl'),fab=document.getElementById('fab'),inp=document.getElementById('cbt');
let mode='',A={};
const say=(h,c='bm')=>{const d=document.createElement('div');d.className=c;if(c==='um')d.textContent=h;else d.innerHTML=h;cbl.appendChild(d);cbl.scrollTop=cbl.scrollHeight;return d};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const qr=a=>say('<div class="qr">'+a.map(x=>'<button type="button" data-q="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>');
// 화면에 보이는 이름 → 접수 시트에 적는 이름(관리페이지가 이 이름으로 구분한다)
const UP={'홈페이지 만들기 (월 49,000원)':'내 도메인 + 전용 디자인 (월 49,000원)','가게 쇼츠 주 2회 (월 39,000원)':'쇼츠 제작 주 2회 (월 39,000원)'};
const menu=()=>{mode='';say('무엇을 도와드릴까요?');qr(['내 가게 등록하기','더 잘 알리기 신청','사진·문구 보내기','내 가게','궁금한 점','카톡으로 문의'])};
function start(){if(cbl.children.length)return;say('안녕하세요, 가게나와 Store 매니저예요. 홍보할 사진과 문구를 보내거나 궁금한 점을 물어보세요.');menu()}
function openCb(){cb.classList.add('on');fab.style.display='none';fab.setAttribute('aria-expanded','true');start();inp.focus()}
function closeCb(){cb.classList.remove('on');fab.style.display='';fab.setAttribute('aria-expanded','false');fab.focus()}
fab.addEventListener('click',openCb);document.querySelectorAll('[data-chat]').forEach(b=>b.addEventListener('click',openCb));
document.getElementById('cbx').addEventListener('click',closeCb);
cb.addEventListener('keydown',e=>{if(e.key==='Escape')closeCb()});
const live=()=>window.GN&&GN.live();
const CONSENT='개인정보 안내: 가게 이름·동네·휴대폰 번호를 신청 접수와 안내 연락에만 써요. 가입하지 않으면 6개월 뒤, 해지하면 바로 지워요. 동의는 선택이지만, 연락을 드려야 해서 신청에 꼭 필요해요.';
let pend=[];
async function send(){
 const w=say('접수하는 중이에요…');
 try{
  const r=await GN.apply({store:A.n,dong:A.d,addons:A.up,phone:A.p,consent:true,source:'채팅',hp:''});
  w.remove();
  if(!r.ok){say(esc(r.error||'접수하지 못했어요')+'. 다시 해 볼까요?');return qr(['내 가게 등록하기','처음으로'])}
  A.done=r.id;
  say('<b>'+esc(A.up)+'</b> 신청이 접수됐어요. 접수번호 <b>'+esc(r.id)+'</b>. 담당자가 '+esc(A.p.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1-$2-$3'))+'로 연락드려 필요한 사진과 주소를 여쭤볼게요. 결제는 확인 뒤에 안내해요.');
  if(r.k)say('진행 상황은 <a href="/me/?k='+encodeURIComponent(r.k)+'">내 가게</a>에서 언제든 볼 수 있어요. 같은 링크를 카톡으로도 보내 드려요.');
  qr(['사진·문구 보내기','더 잘 알리기 신청','처음으로']);
 }catch(e){w.remove();say('연결이 잠깐 끊겼어요. 다시 눌러 주세요.');qr(['다시 접수하기','처음으로'])}
}
async function sendNote(text){
 const fs=pend;pend=[];
 const w=say('보내는 중이에요…');
 try{const r=await GN.note({phone:A.p,k:GN.myKey(),store:A.n||'',text:text||'',files:fs});w.remove();
  if(!r.ok){say(esc(r.error||'보내지 못했어요'));return qr(['사진·문구 보내기','처음으로'])}
  say((fs.length?'사진 '+fs.length+'장':'')+(fs.length&&text?'과 ':'')+(text?'“'+esc(text)+'”':'')+' 받았어요. 내 가게 소식에 올리고 AI가 읽는 언어로도 번역해 알려 줄게요. 반영되면 카톡으로 알려 드려요.');
  qr(['사진·문구 보내기','처음으로']);
 }catch(e){w.remove();say('연결이 잠깐 끊겼어요. 다시 보내 주세요.')}
}
function askPhone(next){mode='phone';A.next=next;say('연락드릴 휴대폰 번호를 알려 주세요. 접수 확인을 이 번호 카톡으로 보내 드려요.')}
function act(x){
 say(x,'um');
 if(x==='내 가게 등록하기'){mode='';say('가게 이름과 주소로 찾고, 성함과 연락처만 넣으면 끝나요. <a href="/join/">내 가게 등록하기</a>');return qr(['얼마예요?','처음으로'])}
 if(x==='사진·문구 보내기'){if(live()&&!A.p&&!GN.myKey())return askPhone('photo');mode='photo';return say('홍보하고 싶은 사진은 아래 📷 버튼으로, 알리고 싶은 말은 그냥 적어 주세요. 예) “이번 주부터 굴국밥 시작했어요”')}
 if(x==='카톡으로 문의'){mode='';say('담당자와 카톡으로 바로 이야기할 수 있어요.<br><a class="kbtn s" href="'+KAKAO_CHAT+'" target="_blank" rel="noopener">'+KTALK+'카톡 채팅 열기</a>');return qr(['처음으로'])}
 if(x==='내 가게'){mode='';const k=live()&&GN.myKey();if(k){say('<a href="/me/?k='+encodeURIComponent(k)+'">내 가게 열기</a>. 신청 상태, 무료 체험 남은 날, 보낸 사진이 반영됐는지 볼 수 있어요.');return qr(['처음으로'])}say('신청하신 뒤 카톡으로 보내 드린 ‘내 가게’ 링크를 누르면 볼 수 있어요. 아직 신청 전이면 먼저 신청해 주세요.');return qr(['내 가게 등록하기','처음으로'])}
 if(x==='궁금한 점'){mode='';say('자주 묻는 질문이에요.');return qr(['얼마예요?','AI에 꼭 나와요?','맛집 AI노트가 뭐예요?','어떤 가게가 써요?','처음으로'])}
 if(x==='얼마예요?'){say('한 달은 무료예요. 끝나기 3일 전에 계속 쓰실지 여쭤보고, 동의하신 경우에만 월 19,900원(부가세 포함)으로 이어져요. 맛집 AI노트와 지도등록 대행이 포함된 값이고 약정은 없어요.');return qr(['내 가게 등록하기','처음으로'])}
 if(x==='AI에 꼭 나와요?'){say('꼭 나온다고 약속드리지는 않아요. AI의 답은 물을 때마다 달라질 수 있어요. 대신 좁은 말부터 하나씩 도전해요. 3일마다 직접 물어보고, 안 나온 질문은 지도 정보를 맞추고 맛집 AI노트에 정보를 더해서 다시 확인해요. 결과는 매주 카톡으로 그대로 알려 드려요.');return qr(['내 가게 등록하기','처음으로'])}
 if(x==='맛집 AI노트가 뭐예요?'){say('AI가 우리 가게를 알 수 있게 적는 정보 노트예요. 매주 업데이트해서 키워드를 넓혀 가요. 홈페이지가 아니에요. 손님에게 보여 줄 홈페이지가 필요하면 따로 만들어 드려요.');return qr(['내 가게 등록하기','처음으로'])}
 if(x==='어떤 가게가 써요?'){say('지금은 음식점에 집중하고 있어요. 식당, 분식, 카페, 베이커리, 반찬가게를 받아요.');return qr(['내 가게 등록하기','처음으로'])}
 if(x==='처음으로')return menu();
 if(x==='더 잘 알리기 신청'){mode='up';say('어떤 걸 더할까요? 기본 서비스(월 19,900원)와 따로 신청돼요. 모두 부가세가 포함된 금액이에요. 홈페이지는 다섯 페이지까지 들어 있고, 더 늘리면 별도 견적이에요. 도메인 구매비와 기능 추가는 별도예요.');return qr(['홈페이지 만들기 (월 49,000원)','가게 쇼츠 주 2회 (월 39,000원)','처음으로'])}
 if(UP[x]){
  if(!live()){mode='';say('<b>'+esc(x)+'</b> 신청을 받았어요. 실제 서비스에서는 담당자가 채팅으로 필요한 사진과 원하는 주소를 여쭤보고 시작해요. 결제는 확인 뒤에 안내해요. (체험판이라 아직 접수되지 않아요. 카톡으로 “신청”이라고 남겨 주세요)');return qr(['사진·문구 보내기','처음으로'])}
  A.up=UP[x];if(A.done){return send()}
  if(!A.n){mode='upname';return say('어느 가게에 더할까요? 가게 이름과 동네를 적어 주세요. 예) 나와식당 운중동')}
  return A.p?consent():askPhone('consent');
 }
 if(x==='다시 접수하기')return send();
 if(x==='동의하고 신청'){mode='';return send()}
 if(x==='개인정보 안내 보기'){say(CONSENT);return qr(['동의하고 신청','처음으로'])}
 if(mode==='phone'){const p=x.replace(/\D/g,'');if(!GN.phoneOk(p))return say('010으로 시작하는 휴대폰 번호를 숫자로 적어 주세요. 예) 010-1234-5678');A.p=p;
  if(A.next==='photo'){mode='photo';if(pend.length)return sendNote('');return say('고마워요. 이제 사진은 📷 버튼으로, 알리고 싶은 말은 그냥 적어 주세요.')}
  return consent()}
 if(mode==='upname'){const m=x.trim().split(/\s+/);A.d=m.length>1?m.pop():'';A.n=m.join(' ');mode='';return A.p?consent():askPhone('consent')}
 if(mode==='photo'){if(live())return sendNote(x);say('“'+esc(x)+'” 받았어요. 내 가게 소식에 올리고, AI가 읽는 언어로도 번역해 알려 줄게요. 반영되면 바뀐 화면을 여기로 보내 드려요.');return qr(['사진·문구 보내기','처음으로'])}
 say('그 내용은 사람이 직접 확인해서 답해 드릴게요. 아래에서 골라 주셔도 돼요.');qr(['내 가게 등록하기','더 잘 알리기 신청','사진·문구 보내기','궁금한 점'])
}
function consent(){mode='';say('<b>'+esc(A.n)+'</b>'+(A.d?' ('+esc(A.d)+')':'')+(A.up?' · '+esc(A.up):'')+' · '+esc(A.p.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1-$2-$3'))+'<br>이대로 신청할게요. 개인정보는 신청 접수와 안내 연락에만 써요.');qr(['동의하고 신청'].concat(A.tpl?['디자인 바꾸기']:[],['개인정보 안내 보기','처음으로']))}
cbl.addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(b)act(b.dataset.q)});
document.querySelectorAll('[data-up]').forEach(b=>b.addEventListener('click',()=>{openCb();act(b.dataset.up)}));
if(new URLSearchParams(location.search).has('chat'))openCb();
document.getElementById('cbf').addEventListener('submit',e=>{e.preventDefault();const v=inp.value.trim();if(!v)return;inp.value='';act(v)});
document.getElementById('cbfile').addEventListener('change',e=>{
 const fs=[...e.target.files].slice(0,live()?3:6);if(!fs.length)return;
 const d=document.createElement('div');d.className='um ph';fs.forEach(f=>{const im=document.createElement('img');im.alt='보낸 사진';im.src=URL.createObjectURL(f);d.appendChild(im)});cbl.appendChild(d);cbl.scrollTop=cbl.scrollHeight;e.target.value='';
 if(live()){pend=fs;if(!A.p&&!GN.myKey())return askPhone('photo');mode='photo';return sendNote('')}
 say('사진 '+fs.length+'장 받았어요. 어떤 메뉴인지 한 줄 적어 주시면 AI가 읽을 수 있게 글로 정리해서 맛집 AI노트에 더할게요.');mode='photo';
});
}
}
// 맨 위로 가기: 한 화면쯤 내려오면 보이고, 채팅창이 열려 있으면 숨긴다
(function(){
  const t=document.getElementById('top'), fab=document.getElementById('fab');
  const sync=()=>t.classList.toggle('on', scrollY>innerHeight*.8 && fab.getAttribute('aria-expanded')!=='true');
  addEventListener('scroll',sync,{passive:true});addEventListener('resize',sync);
  new MutationObserver(sync).observe(fab,{attributes:true,attributeFilter:['aria-expanded']});
  t.addEventListener('click',()=>scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
  sync();
})();

/* 쇼츠 영상: 누르면 재생, 한 번에 하나만 */
document.querySelectorAll('.vd').forEach(function(d){
  var v=d.querySelector('video');
  d.querySelector('.play').addEventListener('click',function(){d.classList.add('on');v.controls=true;v.play();v.focus()});
  v.addEventListener('play',function(){document.querySelectorAll('.vd video').forEach(function(o){if(o!==v)o.pause()})});
  v.addEventListener('ended',function(){v.controls=false;v.load();d.classList.remove('on')});
});

/* 이 휴대폰에서 이미 가입했으면 신청 버튼을 '내 가게' 화면으로 바로 잇는다 */
(function(){
  var k=window.GN&&GN.myKey&&GN.myKey();
  if(k)document.querySelectorAll('[data-me]').forEach(function(a){a.href=a.dataset.me});
  if(k)document.querySelectorAll('.mine span').forEach(function(x){x.remove()}); // 이미 들어와 있으면 '(로그인)'은 뺀다
})();
// 화면 안에 신청 버튼이 보이는 동안에는 아래 고정 버튼을 접어, 신청 버튼이 늘 하나만 보이게 한다
{const L=[...document.querySelectorAll('.incta')],bar=document.querySelector('.bar');
if(L.length&&bar&&'IntersectionObserver' in window){const on=new Set(),o=new IntersectionObserver(E=>{E.forEach(e=>e.isIntersecting?on.add(e.target):on.delete(e.target));bar.classList.toggle('slim',on.size>0)});L.forEach(x=>o.observe(x))}}
