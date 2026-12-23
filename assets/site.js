// 모든 페이지가 함께 쓰는 스크립트: Store 매니저 채팅, 맨 위로 버튼, 홈페이지 디자인 고르기(/how/)
document.body.insertAdjacentHTML('beforeend',`<button class="top" id="top" type="button" aria-label="맨 위로 가기"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7"/></svg></button>
<div class="cb" id="cb" role="dialog" aria-label="Store 매니저 채팅">
 <div class="cbh"><svg viewBox="0 0 40 40" aria-hidden="true"><path d="M20 2C11.7 2 5 8.6 5 16.8 5 27.6 20 38 20 38s15-10.4 15-21.2C35 8.6 28.3 2 20 2z" fill="#fff"/><path d="M12 13h16v9h-8l-4 3.5V22h-4z" fill="#ff2e7e"/><circle cx="16.5" cy="17.5" r="1.5" fill="#fff"/><circle cx="20" cy="17.5" r="1.5" fill="#fff"/><circle cx="23.5" cy="17.5" r="1.5" fill="#fff"/></svg><div>Store 매니저<small>신청, 사진·문구 보내기를 여기서</small></div><button type="button" id="cbx" aria-label="채팅 닫기">✕</button></div>
 <div class="cbl" id="cbl" aria-live="polite"></div>
 <form class="cbi" id="cbf"><label for="cbfile" title="사진 보내기" aria-label="사진 보내기">📷</label><input type="file" id="cbfile" accept="image/*" multiple><input type="text" id="cbt" placeholder="메시지 입력" aria-label="메시지 입력"><button type="submit">보내기</button></form>
 <p class="cbn">자주 묻는 건 바로 답하고, 나머지는 담당자가 확인해서 답해 드려요. 보내신 사진은 우리 가게 홈페이지에만 써요.</p>
</div>`);
{
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
// 디자인마다 다른 업종으로 내용을 채운 본보기. 두번째방앗간만 실제 가게(공개된 정보 기준, 사장님 확인 중)이고 나머지는 지어낸 예시라 화면에 '예시'라고 밝힌다
const ST={
 t3:{n:'나와반찬',tag:'시장 골목 반찬가게',ex:1,img:'banchan',alt:'반찬이 가득 담긴 진열대',story:'매일 아침 무치고 볶아서 그날 내놓아요.',lb:'오늘의 반찬',it:[['나물 3팩','시금치·고사리·콩나물','10,000원'],['멸치볶음','아이도 먹는 순한 맛','5,000원'],['열무김치 1kg','주 2회 담가요','12,000원'],['소고기미역국','2인분 포장','8,000원']],hr:'화~일 09:00~20:00',off:'월요일 쉼',ad:'시장 입구에서 걸어서 1분',fq:[['주문 예약 되나요?','전화로 하루 전에 말씀해 주시면 담아 둘게요.'],['명절 반찬도 하나요?','전과 나물 세트를 명절 일주일 전부터 받아요.']]},
 t2:{n:'나와 세무회계',tag:'동네 세무사 사무소',ex:1,img:'tax',alt:'계산기와 서류가 놓인 책상',story:'가게 사장님 세금 일정, 차근차근 같이 챙겨요.',lb:'맡아 드리는 일',it:[['장부 기장','매달 매출·비용 정리'],['부가가치세 신고','1월·7월'],['종합소득세 신고','5월'],['상속·증여 상담','예약 후 방문']],hr:'평일 09:00~18:00',off:'점심 12:00~13:00',ad:'구청 사거리 2층, 주차 가능',fq:[['처음 상담 때 뭘 가져가나요?','사업자등록증과 최근 신고서를 가져오시면 좋아요.'],['방문하지 않고도 되나요?','서류를 보내 주시면 전화로도 상담해요.']]},
 t1:{n:'두번째방앗간',tag:'판교도서관 앞 방앗간',img:'',story:'국산 참깨와 들깨만, 세 배 느리게 낮은 온도로 짜요.',lb:'파는 것',it:[['국산 참기름','국산 참깨 100% 저온압착'],['국산 들기름','국산 들깨 100% 저온압착'],['조미김'],['식혜·오미자차'],['답례품 세트','돌잔치·결혼식 대량 주문']],hr:'화~일 10:00~18:00',off:'월요일 쉼',ad:'경기 성남시 분당구 판교공원로1길 10',fq:[['답례품 대량 주문 되나요?','네, 전화로 상담해 드려요.'],['온라인으로도 살 수 있나요?','네이버 스마트스토어에서 주문할 수 있어요.']]},
 t4:{n:'나와머리',tag:'동네 1인 미용실',ex:1,img:'salon',alt:'밝은 미용실 의자와 거울',story:'한 분씩 예약받아 천천히 상담하고 잘라 드려요.',lb:'시술과 가격',it:[['커트','샴푸 포함','20,000원'],['뿌리 염색','약 1시간 30분','50,000원'],['볼륨펌','커트 포함','90,000원'],['두피 케어','약 40분','40,000원']],hr:'화~토 10:00~19:00',off:'일·월 쉼',ad:'역 2번 출구에서 걸어서 3분',fq:[['예약 없이 가도 되나요?','빈 시간이면 바로 해 드려요. 전화 먼저 주세요.'],['아이 커트도 하나요?','네, 7살부터 해 드려요.']]}
};
const TP=[
 ['t3','간판 요약형','노랑·검정으로 눈에 확 띄어요. 반찬가게로 보여 드려요','추천'],
 ['t2','벤토 타일형','정보가 칸칸이 정리돼요. 세무사 사무소로 보여 드려요',''],
 ['t1','장인 스토리형','가게 이야기를 진하게 담아요. 방앗간으로 보여 드려요',''],
 ['t4','산뜻 카드형','밝고 부드러운 느낌이에요. 미용실로 보여 드려요','']
];
let tpl=-1,view=0; // tpl -1 = 아직 안 고름. 고른 이름은 'gn_tpl'에 저장해 신청 화면(/check/)과 채팅이 같이 쓴다
const OIL='<svg viewBox="0 0 400 190" role="img" aria-label="참기름병과 참깨 그림"><rect width="400" height="190" fill="#2f2217"/><circle cx="292" cy="84" r="62" fill="#E3B04B" opacity=".16"/><g fill="#E3B04B"><path d="M96 58h20v18c0 8 14 12 14 28v58a8 8 0 0 1-8 8H90a8 8 0 0 1-8-8v-58c0-16 14-20 14-28z"/><path d="M160 74h16v14c0 7 12 10 12 24v50a8 8 0 0 1-8 8h-24a8 8 0 0 1-8-8v-50c0-14 12-17 12-24z" fill="#C98A2B"/></g><g fill="#F3E9D7"><rect x="93" y="46" width="26" height="13" rx="3"/><rect x="157" y="63" width="22" height="12" rx="3"/><rect x="86" y="116" width="40" height="30"/><rect x="151" y="122" width="34" height="26"/></g><g fill="#7A4E1D" font-family="Nanum Myeongjo,serif" font-weight="800" font-size="13" text-anchor="middle"><text x="106" y="136">참기름</text><text x="168" y="139" font-size="11">들기름</text></g><path d="M222 126h140c0 30-28 44-70 44s-70-14-70-44z" fill="#8A6239"/><ellipse cx="292" cy="126" rx="70" ry="15" fill="#F0DDB4"/><g fill="#C9A566">'+[[250,124],[266,130],[280,121],[296,132],[312,123],[328,130],[342,125],[288,127],[304,118],[262,119]].map((c,i)=>'<ellipse cx="'+c[0]+'" cy="'+c[1]+'" rx="4.5" ry="2.4" transform="rotate('+(i*37)+' '+c[0]+' '+c[1]+')"/>').join('')+'</g></svg>';
function page(k){
 const d=ST[k],nt='<div class="ex">'+(d.ex?'<b>예시</b> 실제 가게가 아니에요':'<b>실제 가게</b> 공개된 정보로 만든 시안, 내용 확인 중')+'</div>',
 ph='<div class="pic">'+(d.img?'<img src="/assets/sample/'+d.img+'.jpg" alt="'+d.alt+'" width="400" height="190">':OIL)+'</div>',
 it='<ul class="it">'+d.it.map(x=>'<li><span><b>'+x[0]+'</b>'+(x[1]?'<small>'+x[1]+'</small>':'')+'</span>'+(x[2]?'<i>'+x[2]+'</i>':'')+'</li>').join('')+'</ul>',
 fq=d.fq.map(f=>'<p class="fq" style="margin-top:8px"><b>'+f[0]+'</b>'+f[1]+'</p>').join(''),
 bt='<div class="bt"><span>전화하기</span><span>길찾기</span></div>',mp='<div class="mp"></div>',
 hr='<p><b>'+d.hr+'</b><br>'+d.off+'</p>',w='<div class="sp '+k+'">'+nt;
 if(k==='t1')return w+`<div class="hdr"><p class="k">${d.tag}</p><h4>${d.n}</h4><p class="story" style="margin-top:8px">${d.story}</p></div>${ph}<div class="s"><p class="k">${d.lb}</p>${it}</div><div class="s"><p class="k">영업시간</p>${hr}</div><div class="s"><p class="k">오시는 길</p><p style="margin-bottom:8px">${d.ad}</p>${mp}</div><div class="s"><p class="k">자주 묻는 질문</p>${fq}</div><div class="s">${bt}</div></div>`;
 if(k==='t2')return w+`<div class="g"><div class="w2"><p style="font-size:13px">${d.tag}</p><h4>${d.n}</h4><p>${d.story}</p></div><div class="pw">${ph}</div><div class="or"><b>상담 시간</b><p style="font-size:14px">${d.hr}<br>${d.off}</p></div><div class="w2"><b>${d.lb}</b>${it}</div><div class="w2"><b>오시는 길</b><p style="margin-bottom:8px">${d.ad}</p>${mp}</div><div class="w2"><b>자주 묻는 질문</b>${fq}</div><div class="w2">${bt}</div></div></div>`;
 if(k==='t3')return w+`<div class="hdr"><p style="font-weight:700">${d.tag}</p><h4>${d.n}</h4><p style="font-weight:700">${d.story}</p></div>${ph}<div class="s"><span class="lb">${d.lb}</span>${it}</div><div class="s"><span class="lb">영업시간</span>${hr}</div><div class="s"><span class="lb">위치</span><p style="margin-bottom:8px">${d.ad}</p>${mp}</div><div class="s"><span class="lb">자주 묻는 질문</span>${fq}</div><div class="s" style="border:0">${bt}</div></div>`;
 return w+`<div class="hdr"><p style="font-size:13px">${d.tag}</p><h4>${d.n}</h4><p>${d.story}</p></div>${ph}<div class="c s"><b>${d.lb}</b>${it}</div><div class="c s"><b>영업시간</b>${hr}</div><div class="c s"><b>오시는 길</b><p style="margin-bottom:8px">${d.ad}</p>${mp}</div><div class="c s"><b>자주 묻는 질문</b>${fq}</div><div class="s">${bt}</div></div>`;
}
const gal=document.getElementById('gal'),dlg=document.getElementById('dlg');
function drawGal(){
 if(!gal)return;
 const sx=gal.scrollLeft;
 gal.innerHTML=TP.map((t,i)=>{const on=i===tpl;return `<div class="tc${on?' sel':''}">${on?'<span class="ck">✓ 선택했어요</span>':''}<button type="button" class="big" data-t="${i}" aria-label="${t[1]} 크게 보기"><div class="th"><div>${page(t[0])}</div></div><em>${t[3]?t[3]+' · ':''}누르면 크게 보기</em><b>${t[1]}</b><span>${t[2]}</span></button><button type="button" class="pickb" data-p="${i}" aria-pressed="${on}">${on?'✓ 이 디자인으로 골랐어요':'이 디자인으로 할래요'}</button></div>`}).join('');gal.scrollLeft=sx;
 const pk=document.getElementById('picked');pk.hidden=tpl<0;if(tpl>=0)document.getElementById('pickedn').textContent=TP[tpl][1];
}
function pickTpl(i){tpl=i;try{localStorage.setItem('gn_tpl',TP[i][1])}catch(e){}drawGal();
 gal.querySelector('[data-p="'+i+'"]').focus({preventScroll:true});
 document.getElementById('picked').scrollIntoView({block:'nearest',behavior:reduce?'auto':'smooth'})}
if(gal){
gal.addEventListener('click',e=>{const p=e.target.closest('[data-p]');if(p)return pickTpl(+p.dataset.p);const b=e.target.closest('[data-t]');if(!b)return;view=+b.dataset.t;document.getElementById('dlgt').textContent=TP[view][1];document.getElementById('use').textContent=view===tpl?'✓ 고른 디자인이에요':'이 디자인으로 할래요';document.getElementById('dbody').innerHTML=page(TP[view][0]);dlg.showModal()});
document.getElementById('cls').addEventListener('click',()=>dlg.close());
document.getElementById('use').addEventListener('click',()=>{dlg.close();pickTpl(view)});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
}
try{tpl=TP.findIndex(t=>t[1]===localStorage.getItem('gn_tpl'))}catch(e){}
drawGal();
{
const cb=document.getElementById('cb'),cbl=document.getElementById('cbl'),fab=document.getElementById('fab'),inp=document.getElementById('cbt');
let mode='',A={};
const say=(h,c='bm')=>{const d=document.createElement('div');d.className=c;if(c==='um')d.textContent=h;else d.innerHTML=h;cbl.appendChild(d);cbl.scrollTop=cbl.scrollHeight;return d};
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const qr=a=>say('<div class="qr">'+a.map(x=>'<button type="button" data-q="'+esc(x)+'">'+esc(x)+'</button>').join('')+'</div>');
const menu=()=>{mode='';say('무엇을 도와드릴까요?');qr(['서비스 신청하기','부가 서비스 신청','사진·문구 보내기','내 가게 현황','궁금한 점'])};
function start(){if(cbl.children.length)return;say('안녕하세요, 가게나와 Store 매니저예요. 관리 페이지 없이 여기서 신청하고, 홍보할 사진과 문구도 보내실 수 있어요.');menu()}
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
  const r=await GN.apply({store:A.n,dong:A.d,template:A.tpl,addons:A.up,phone:A.p,consent:true,source:'채팅',hp:''});
  w.remove();
  if(!r.ok){say(esc(r.error||'접수하지 못했어요')+'. 다시 해 볼까요?');return qr(['서비스 신청하기','처음으로'])}
  A.done=r.id;
  if(A.up&&!A.tpl)say('<b>'+esc(A.up)+'</b> 신청이 접수됐어요. 접수번호 <b>'+esc(r.id)+'</b>. 담당자가 '+esc(A.p.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1-$2-$3'))+'로 연락드려 필요한 사진과 주소를 여쭤볼게요. 결제는 확인 뒤에 안내해요.');
  else say('<b>'+esc(A.n)+'</b> 신청이 접수됐어요. 접수번호 <b>'+esc(r.id)+'</b>. 오늘 안에 gagenawa.oposs.workers.dev/'+esc(A.n.replace(/\s/g,''))+' 홈페이지를 만들어 카톡으로 보내 드릴게요. 7일은 무료예요. 끝나기 3일 전에 계속 쓰실지 여쭤보고, 동의하신 경우에만 월 19,900원(부가세 별도)으로 이어져요. 홈페이지 포함, 도메인 구매비는 별도예요.');
  if(r.k)say('진행 상황은 <a href="/me/?k='+encodeURIComponent(r.k)+'">내 가게 현황</a>에서 언제든 볼 수 있어요. 같은 링크를 카톡으로도 보내 드려요.');
  qr(['사진·문구 보내기','부가 서비스 신청','처음으로']);
 }catch(e){w.remove();say('연결이 잠깐 끊겼어요. 다시 눌러 주세요.');qr(['다시 접수하기','처음으로'])}
}
async function sendNote(text){
 const fs=pend;pend=[];
 const w=say('보내는 중이에요…');
 try{const r=await GN.note({phone:A.p,k:GN.myKey(),store:A.n||'',text:text||'',files:fs});w.remove();
  if(!r.ok){say(esc(r.error||'보내지 못했어요'));return qr(['사진·문구 보내기','처음으로'])}
  say((fs.length?'사진 '+fs.length+'장':'')+(fs.length&&text?'과 ':'')+(text?'“'+esc(text)+'”':'')+' 받았어요. 홈페이지 소식에 올리고 AI가 읽는 언어로도 번역해 알려 줄게요. 반영되면 카톡으로 알려 드려요.');
  qr(['사진·문구 보내기','처음으로']);
 }catch(e){w.remove();say('연결이 잠깐 끊겼어요. 다시 보내 주세요.')}
}
function askPhone(next){mode='phone';A.next=next;say('연락드릴 휴대폰 번호를 알려 주세요. 접수 확인과 홈페이지 링크를 이 번호 카톡으로 보내 드려요.')}
function act(x){
 say(x,'um');
 if(x==='서비스 신청하기'){mode='name';A={p:A.p};return say('좋아요. 가게 이름이 뭐예요?')}
 if(x==='사진·문구 보내기'){if(live()&&!A.p&&!GN.myKey())return askPhone('photo');mode='photo';return say('홍보하고 싶은 사진은 아래 📷 버튼으로, 알리고 싶은 말은 그냥 적어 주세요. 예) “이번 주 들기름 새로 짰어요”')}
 if(x==='내 가게 현황'){mode='';const k=live()&&GN.myKey();if(k){say('<a href="/me/?k='+encodeURIComponent(k)+'">내 가게 현황 열기</a>. 신청 상태, 무료 체험 남은 날, 보낸 사진이 반영됐는지 볼 수 있어요.');return qr(['처음으로'])}say('신청하신 뒤 카톡으로 보내 드린 ‘내 가게 현황’ 링크를 누르면 볼 수 있어요. 아직 신청 전이면 먼저 신청해 주세요.');return qr(['서비스 신청하기','처음으로'])}
 if(x==='궁금한 점'){mode='';say('자주 묻는 질문이에요.');return qr(['얼마예요?','AI에 꼭 나와요?','처음으로'])}
 if(x==='얼마예요?'){say('7일은 무료예요. 끝나기 3일 전에 계속 쓰실지 여쭤보고, 동의하신 경우에만 월 19,900원(부가세 별도)으로 이어져요. 홈페이지와 지도등록 대행이 포함된 값이고 약정은 없어요. 우리 가게만의 도메인을 원하시면 구매비는 별도예요.');return qr(['서비스 신청하기','처음으로'])}
 if(x==='AI에 꼭 나와요?'){say('우리 가게가 AI 답에 나올 때까지 반복해서 처리해요. 매주 직접 물어보고, 안 나온 질문은 지도·홈페이지 정보를 보완해서 다시 확인해요. 그 과정과 결과를 매주 카톡으로 보여 드려요.');return qr(['서비스 신청하기','처음으로'])}
 if(x==='처음으로')return menu();
 if(x==='부가 서비스 신청'){mode='up';say('어떤 걸 더할까요? 기본 서비스(월 19,900원)와 따로 신청돼요. 모두 부가세 별도예요. 홈페이지 업그레이드는 원페이지 기준이고, 도메인 구매비와 페이지·기능 추가는 별도예요.');return qr(['내 도메인 + 전용 디자인 (월 49,000원)','쇼츠 제작 주 2회 (월 39,000원)','처음으로'])}
 if(/^(내 도메인|쇼츠 제작)/.test(x)){
  if(!live()){mode='';say('<b>'+esc(x)+'</b> 신청을 받았어요. 실제 서비스에서는 담당자가 채팅으로 필요한 사진과 원하는 주소를 여쭤보고 시작해요. 결제는 확인 뒤에 안내해요. (체험판이라 아직 접수되지 않아요. 카톡으로 “신청”이라고 남겨 주세요)');return qr(['사진·문구 보내기','처음으로'])}
  A.up=x;if(A.done){A.tpl='';return send()}
  if(!A.n){mode='upname';return say('어느 가게에 더할까요? 가게 이름과 동네를 적어 주세요. 예) 두번째방앗간 서판교')}
  return A.p?consent():askPhone('consent');
 }
 if(x==='디자인 바꾸기'){mode='tpl';say('어떤 디자인으로 바꿀까요?');return qr(TP.map(t=>t[1]))}
 if(x==='다시 접수하기')return send();
 if(x==='동의하고 신청'){mode='';return send()}
 if(x==='개인정보 안내 보기'){say(CONSENT);return qr(['동의하고 신청','처음으로'])}
 if(mode==='tpl'){const i=TP.findIndex(t=>t[1]===x);if(i>=0){A.tpl=x;tpl=i;try{localStorage.setItem('gn_tpl',x)}catch(e){}drawGal();
  if(live())return A.p?consent():askPhone('consent');
  mode='';say('<b>'+esc(A.n)+'</b> ('+esc(A.d)+') · 홈페이지 <b>'+esc(x)+'</b>로 신청할게요. 실제 서비스에서는 여기서 휴대폰 번호를 받고, 오늘 바로 gagenawa.oposs.workers.dev/'+esc(A.n.replace(/\s/g,''))+' 홈페이지를 만들어 채팅으로 보내 드려요. (체험판이라 아직 접수되지 않아요. 카톡으로 “신청”이라고 남겨 주세요)');return qr(['사진·문구 보내기','처음으로'])}}
 if(mode==='phone'){const p=x.replace(/\D/g,'');if(!GN.phoneOk(p))return say('010으로 시작하는 휴대폰 번호를 숫자로 적어 주세요. 예) 010-1234-5678');A.p=p;
  if(A.next==='photo'){mode='photo';if(pend.length)return sendNote('');return say('고마워요. 이제 사진은 📷 버튼으로, 알리고 싶은 말은 그냥 적어 주세요.')}
  return consent()}
 if(mode==='upname'){const m=x.trim().split(/\s+/);A.d=m.length>1?m.pop():'';A.n=m.join(' ');mode='';return A.p?consent():askPhone('consent')}
 if(mode==='name'){A.n=x;mode='dong';return say('어느 동네예요? 같은 이름 가게와 구별하려고 여쭤봐요.')}
 if(mode==='dong'){A.d=x;if(tpl>=0&&live()){A.tpl=TP[tpl][1];say('홈페이지는 고르신 <b>'+A.tpl+'</b> 디자인으로 넣을게요.');return A.p?consent():askPhone('consent')}mode='tpl';say('홈페이지 디자인을 골라 주세요. ‘하는 일’ 페이지에서 크게 볼 수 있어요.');return qr(TP.map(t=>t[1]))}
 if(mode==='photo'){if(live())return sendNote(x);say('“'+esc(x)+'” 받았어요. 홈페이지 맨 위 소식에 올리고, AI가 읽는 언어로도 번역해 알려 줄게요. 반영되면 바뀐 화면을 여기로 보내 드려요.');return qr(['사진·문구 보내기','처음으로'])}
 say('그 내용은 사람이 직접 확인해서 답해 드릴게요. 아래에서 골라 주셔도 돼요.');qr(['서비스 신청하기','부가 서비스 신청','사진·문구 보내기','궁금한 점'])
}
function consent(){mode='';say('<b>'+esc(A.n)+'</b>'+(A.d?' ('+esc(A.d)+')':'')+(A.tpl?' · 홈페이지 '+esc(A.tpl):'')+(A.up?' · '+esc(A.up):'')+' · '+esc(A.p.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1-$2-$3'))+'<br>이대로 신청할게요. 개인정보는 신청 접수와 안내 연락에만 써요.');qr(['동의하고 신청'].concat(A.tpl?['디자인 바꾸기']:[],['개인정보 안내 보기','처음으로']))}
cbl.addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(b)act(b.dataset.q)});
document.querySelectorAll('[data-up]').forEach(b=>b.addEventListener('click',()=>{openCb();act(b.dataset.up)}));
if(new URLSearchParams(location.search).has('chat'))openCb();
document.getElementById('cbf').addEventListener('submit',e=>{e.preventDefault();const v=inp.value.trim();if(!v)return;inp.value='';act(v)});
document.getElementById('cbfile').addEventListener('change',e=>{
 const fs=[...e.target.files].slice(0,live()?3:6);if(!fs.length)return;
 const d=document.createElement('div');d.className='um ph';fs.forEach(f=>{const im=document.createElement('img');im.alt='보낸 사진';im.src=URL.createObjectURL(f);d.appendChild(im)});cbl.appendChild(d);cbl.scrollTop=cbl.scrollHeight;e.target.value='';
 if(live()){pend=fs;if(!A.p&&!GN.myKey())return askPhone('photo');mode='photo';return sendNote('')}
 say('사진 '+fs.length+'장 받았어요. 홈페이지 사진 칸에 넣고, 어떤 상품인지 한 줄 적어 주시면 AI가 읽는 언어로도 번역해 알려 줄게요.');mode='photo';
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
