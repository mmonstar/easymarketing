/* 관리자 '지도등록' 탭: 가게별·지도별로 할 일을 단계대로 처리. 단계와 문구는 assets/map-core.js 한 곳에 있고 대행 매뉴얼과 같다. index.html에서 vMaps로 부른다 */
(function(){
const G=GNMap,$=i=>document.getElementById(i),esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const W=['우리','사장님','기다림','끝'],WN={우리:'우리가 할 일',사장님:'사장님 차례',기다림:'심사 기다림',끝:'끝난 가게',늦음:'예정일 지남'};
const MANUAL='https://claude.ai/artifact/V8apFhZan8HKihx9XMM4Wj';
/* 카카오맵·티맵에 이미 나오는지 자동으로 찾아보기. 결과는 이 화면에만 잠깐 두고 저장하지 않는다(티맵 약관: 받은 데이터는 24시간까지). 네이버·구글은 직접 찾는다 */
const KJS='59f76370fc150deef759ae1c2e687070',AUTO=['kakao','tmap'],SEEN={},VN={맞음:'나와요',다름:'나와요(다른 곳 있음)',비슷:'확인 필요',없음:'안 나와요'};let kk=null,scanning=false,tmapOff='';
function kakaoPlaces(){return kk||(kk=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://dapi.kakao.com/v2/maps/sdk.js?appkey='+KJS+'&libraries=services&autoload=false';s.onload=()=>kakao.maps.load(()=>ok(new kakao.maps.services.Places()));s.onerror=()=>{kk=null;no(new Error('카카오맵에 연결하지 못했어요'))};document.head.append(s)}))}
const ask={async kakao(q){const p=await kakaoPlaces();return new Promise((ok,no)=>p.keywordSearch(q,(d,st)=>st===kakao.maps.services.Status.ERROR?no(new Error('카카오맵 검색이 안 됐어요')):ok((st===kakao.maps.services.Status.OK?d:[]).map(x=>({n:x.place_name,a:x.road_address_name||x.address_name,t:x.phone}))),{size:10}))},
 async tmap(q){const r=await(await fetch('/api/tmap',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:X.key,q})})).json();if(r.off)tmapOff=r.error;if(!r.ok)throw new Error(r.error);return r.list}};
async function look(s,k){const area=(String(s.addr||'').match(/[가-힣]+(시|군|구)(?=\s)/g)||[]).pop()||'';let r;
 try{if(X.demo)r={v:k==='kakao'?'맞음':'없음',list:k==='kakao'?[{n:s.name,a:s.addr,t:G.telFmt(s.tel),diff:[]}]:[]};
  else if(k==='tmap'&&tmapOff)throw new Error(tmapOff);
  else{r=G.match(s,await ask[k]((area+' '+s.name).trim()));if(r.v==='없음'&&area)r=G.match(s,await ask[k](s.name))}}
 catch(e){r={v:'',err:e.message||'찾아보지 못했어요',list:[]}}
 SEEN[s.id+k]=r}
const typing=()=>document.activeElement.closest('#xdlg input,#xdlg textarea');
/* 아직 안 끝난 가게를 하나씩 차례로 찾아본다. 이미 단계에서 답을 고른 지도는 건너뛴다 */
async function scan(){if(scanning)return;scanning=true;try{for(const s of S.slice())for(const k of AUTO){if(SEEN[s.id+k]||!s.name||G.state(s,k)==='완료'||(((s.prog||{})[k]||{}).steps||{}).find)continue;await look(s,k);if(!X.live())return;rows();if(dlg.open&&cid===s.id&&cm===k&&!typing())panel()}}finally{scanning=false}}
const seen=(s,k)=>{const r=SEEN[s.id+k];return r&&r.v&&['자료 대기','제출 준비'].includes(G.state(s,k))&&!(((s.prog||{})[k]||{}).steps||{}).find?`<br><span class="small">${VN[r.v]}</span>`:''};
function found(s,wait){if(!AUTO.includes(cm))return'';const r=SEEN[s.id+cm],n=cm==='kakao'?'카카오맵':'티맵',B='<button class="btn" data-xr="1">다시 찾아보기</button>';
 if(!r)return`<div class="wn">${n}에 나오는지 찾아보는 중이에요…</div>`;
 if(r.err)return`<div class="wn">자동 확인: ${esc(r.err)} ${B}</div>`;
 return`<div class="wn"><b>자동 확인: ${n}에 ${{맞음:'나와요. '+(s.tel?'이름, 주소, 전화가 모두 같아요':'이름과 주소가 같아요. 전화는 자료를 받은 뒤 비교해요'),다름:'나오는데 다른 곳이 있어요',비슷:'이름이 비슷한 곳이 있어요. 우리 가게인지 봐 주세요',없음:'안 나와요'}[r.v]}.</b>${r.list.map(x=>`<div>${esc(x.n)} · ${esc(x.a)} · ${esc(x.t||'전화 없음')}${x.diff.length?` <span class="late">다른 곳: ${x.diff.join(', ')}</span>`:''}</div>`).join('')}<div class="row" style="margin-top:4px">${B}<span class="small">${wait?'자료를 받으면 이어서 처리해요.':'맞는 답을 아래에서 눌러 주세요.'}</span></div></div>`}
let askOn=false,X=null,S=[],RAW=null,src=null,flt='',find='',cid='',cm='naver',T='',open='',Q=Promise.resolve(),save=['',''];const busy={};
const json=v=>{try{return JSON.parse(v||'{}')}catch(e){return{}}},cur=()=>S.find(s=>s.id===cid);
const ours=()=>{try{return json(localStorage.getItem('gn_map_ours'))}catch(e){return{}}};
const md=d=>d?+d.slice(5,7)+'/'+ +d.slice(8,10):'';
function stores(maps){const by=Object.fromEntries(maps.map(m=>[m.접수번호,m]));
 return X.apply.filter(a=>a.상태!=='해지').map(a=>{const m=by[a.접수번호]||{},d=json(m.자료),site=X.tasks.find(t=>t.접수번호===a.접수번호&&(t.종류==='내 가게 카드'||t.종류==='기본 홈페이지')&&t.결과물링크);
  return Object.assign({addr:a.주소,cat:a.업종},d,{askOn,id:a.접수번호,name:d.shop||a.가게이름,consentAt:m.동의시각||'',agreedAt:(X.joins||[]).filter(j=>j.접수번호===a.접수번호&&j.대행위임==='동의').map(j=>j.가입시각).pop()||'',cert:m.등록증||'',prog:json(m.진행),ours:ours(),site:d.site||(site?site.결과물링크:''),link:a.현황키?location.origin+'/me/map/?k='+a.현황키:''})})}
function demo(){return X.apply.slice(-12).map((a,i)=>({접수번호:a.접수번호,동의시각:i%4?G.addDays(T,-i)+' 10:00':'',등록증:i%4?'https://drive.google.com/':'',자료:i%4?JSON.stringify({addr:'경기 성남시 분당구 예시로 '+(i+1),cat:a.업종,tel:i%2?'0311234567':'01012345678',hours:Object.fromEntries(G.DAYS.map((d,j)=>[d[0],j===6?null:['09:00','19:00']])),items:[{n:'대표 상품',p:'5000'}],naverId:'sample',gmail:'sample@example.com',slot:'평일 오후'}):'{}',진행:JSON.stringify(i%3===2?Object.fromEntries(G.MAPS.map(m=>[m.k,{st:i%2?'완료':'심사 중',at:G.addDays(T,-1),next:i%2?'':G.addDays(T,i-7)}])):{})}))}
/* ctx = {el, apply, tasks, joins, reqs, demo, call, bg, toast, today, live} */
window.GNMapAdmin={async draw(ctx){X=ctx;T=ctx.today;
 if(src!==ctx.apply){if(!RAW)ctx.el.innerHTML='<p class="small">불러오는 중이에요…</p>';
  try{const r=ctx.demo?{ok:true,maps:demo()}:await ctx.call({action:'mapList'});if(!r.ok)throw new Error(r.error);
   for(const m of r.maps){const o=busy[m.접수번호]&&RAW&&RAW.find(x=>x.접수번호===m.접수번호);if(o)m.진행=o.진행} // 아직 저장 중인 가게는 화면 내용을 지킴
   RAW=r.maps;askOn=!!r.ask;src=ctx.apply}
  catch(e){if(ctx.live())ctx.el.innerHTML='<p class="err">지도등록 자료를 불러오지 못했어요. 위 새로고침을 눌러 주세요. ('+esc(e.message)+')</p>';return}}
 S=stores(RAW);if(ctx.live()){table();scan()}if(dlg.open&&!typing())panel()}};
function table(){const N=S.map(s=>[s,G.next(s,T),G.dates(s,T)]),c=k=>k==='늦음'?N.filter(x=>x[2].late).length:k?N.filter(x=>x[1].who===k).length:N.length;
 X.el.innerHTML=`<div class="tool">${['','늦음'].concat(W).map(k=>`<button type="button" class="btn ${flt===k?'p':''}" data-xf="${k}">${k?WN[k]:'전체'} ${c(k)}</button>`).join('')}<input type="search" id="xq" placeholder="가게 찾기" aria-label="가게 찾기" value="${esc(find)}"><button type="button" class="btn" data-xman="">대행 매뉴얼</button></div>
 <div class="wrap"><table><thead><tr><th>가게</th><th>지금 할 일</th><th>차례</th><th>신청일</th><th>처리 예정일</th><th>완료일</th>${G.MAPS.map(m=>`<th>${m.n}</th>`).join('')}<th>접수번호</th></tr></thead><tbody id="xb"></tbody></table></div>
 <div class="box" style="margin-top:10px"><h3>구글 자동 등록 준비</h3><p>구글에서 인증받고 60일이 넘은 가게가 하나 있어야 공식 자동 등록 기능을 신청할 수 있어요. 베타 첫 가게는 구글부터 등록하고, 그 가게 구글 정보에 홈페이지 주소를 넣어 주세요.</p><p>${gday()}</p></div>`;rows(N)}
function gday(){const d=S.map(s=>((s.prog||{}).google||{})).filter(p=>p.st==='완료'&&p.at).map(p=>p.at).sort()[0];return d?`<b>${G.googleApiDay(d)}부터 신청할 수 있어요.</b> (가장 먼저 완료한 가게: ${d})`:'아직 구글 등록을 마친 가게가 없어요.'}
const left=d=>d.done||d.left===null?'':d.late?`<b class="late">${-d.left}일 지남</b>`:d.left<0?'심사 중':d.left===0?'<b>오늘</b>':d.left+'일 남음';
const tag=(s,k)=>{const t=G.state(s,k),p=(s.prog||{})[k]||{};return`<span class="tag" data-s="${t}">${t}${t==='완료'&&p.at?' '+md(p.at):''}</span>`};
function rows(N){N=N||S.map(s=>[s,G.next(s,T),G.dates(s,T)]);$('xb').innerHTML=N.filter(x=>(!flt||(flt==='늦음'?x[2].late:x[1].who===flt))&&(!find||(x[0].name+x[0].id).includes(find)))
 .sort((a,b)=>W.indexOf(a[1].who)-W.indexOf(b[1].who)||(a[2].due||'9').localeCompare(b[2].due||'9')).map(([s,n,d])=>`<tr><td><a class="l" href="#" data-xo="${esc(s.id)}">${esc(s.name)}</a></td><td class="w">${esc(n.text)}</td><td>${n.who}</td><td>${d.req||'<span class="small">신청 전</span>'}</td><td>${d.due} <span class="small">${left(d)}</span></td><td>${d.done}</td>${G.MAPS.map(m=>`<td>${tag(s,m.k)}${seen(s,m.k)}</td>`).join('')}<td class="small">${esc(s.id)}</td></tr>`).join('')||'<tr><td colspan="11" class="small">해당하는 가게가 없어요.</td></tr>'}

const fd=(f,i)=>`<div class="fd"><b>${f[0]}${f[2]?`<small>${esc(f[2])}</small>`:''}</b><div class="${f[1]?'':'no'}">${esc(f[1])||'비어 있음'}</div>${f[1]?`<button class="btn" data-xc="${i}" aria-label="${f[0]} 복사">복사</button>`:'<span></span>'}</div>`;
const msg=(s,k)=>`<details class="c" open><summary>사장님께 보낼 카톡</summary><div class="msg">${esc(G.message(s,k))}</div><button class="btn" data-xg="${k}">카톡 문구 복사</button></details>`;
/* 단계 하나의 속: 할 일 → 여는 화면 → 붙여 넣을 내용 → 카톡 → 끝냈다는 버튼 */
function body(s,x,F){const p=(s.prog||{})[cm]||{},mi=G.missing(s,cm),C=x.copy?F.map((f,i)=>[f,i]).filter(y=>x.copy==='all'?y[0][0]!=='사장님 네이버 ID':x.copy.includes(y[0][0])):[],who=['위임','주인변경'].includes(x.msg)?'naver':x.msg==='구글초대'?'google':'';
 return `<ul>${x.do.map(d=>`<li>${esc(d)}</li>`).join('')}</ul>
 ${x.id==='find'?found(s):x.id==='data'&&cm!=='tmap'?found(s,1):''}
 ${x.id==='data'?`<div class="wn">아직 없는 것: <b>${esc(mi.join(', '))}</b></div>`:''}
 ${x.link||(x.cert&&/^(https:|L[px])/.test(s.cert))?`<div class="row">${x.link?`<a class="btn" href="${esc(x.link[1])}" target="_blank" rel="noopener">${esc(x.link[0])}</a>`:''}${x.cert&&/^https:/.test(s.cert)?`<a class="btn" href="${esc(s.cert)}" target="_blank" rel="noopener">사업자등록증 보기</a>`:''}${x.cert&&/^L[px][0-9a-f]{32}$/.test(s.cert)?`<button class="btn" data-xcert="${esc(s.cert)}">사업자등록증 보기</button>`:''}</div>`:''}
 ${C.length?`<div style="margin:6px 0">${C.map(y=>fd(...y)).join('')}</div>`:''}
 ${who?`<label class="ours">우리 ${who==='naver'?'네이버 아이디':'구글 이메일'} <input data-xu="${who}" value="${esc((s.ours||{})[who])}" autocomplete="off"><small>카톡 문구에 들어가요. 이 컴퓨터에만 저장돼요.</small></label>`:''}
 ${x.msg?msg(s,x.msg):''}${askOn&&x.id==='ask'||askOn&&['req','invite'].includes(x.id)?'<p class="small">보낸 뒤 바로 ‘안내를 보냈어요’를 눌러 주세요. 그때부터 사장님 화면에 할 일이 보여요.</p>':''}
 ${x.memo?`<label>보류 사유<textarea id="xmemo" maxlength="300">${esc(p.memo)}</textarea></label>`:''}
 ${askOn&&x.id==='submit'&&cm==='naver'&&G.askOf(s,cm)?`<div class="row"><button class="btn" data-xn="1">인증번호 꺼내기</button><b id="xcode" role="status"></b></div><p class="small">네이버 화면에서 인증번호 전송을 누르고, 사장님이 번호를 보냈다는 메일이 오면 꺼내요. 10분 안에 한 번만 볼 수 있어요.</p>`:''}
 ${x.auto?'':`<div class="row go">${x.pick?x.pick.map(o=>`<button class="btn p" data-xt="${x.id}" data-v="${o[0]}">${o[1]}</button>`).join(''):`<button class="btn p" data-xt="${x.id}">${x.btn||'했어요'}</button>`}</div>`}`}
// 사장님이 '내 가게'의 '사장님 답변'으로 보낸 말 중 아직 처리하지 않은 것
const ans=s=>{const L=(X.reqs||[]).filter(q=>q.접수번호===s.id&&q.경로==='사장님 답변'&&q.상태!=='완료');return L.length?`<div class="wn"><b>사장님 답변이 왔어요.</b>${L.slice(-3).map(q=>`<div>${esc(q.받은시각)} · ${esc(q.내용)}</div>`).join('')}</div>`:''};
function panel(){const s=cur();if(!s)return dlg.close();const m=G.MAPS.find(x=>x.k===cm),F=G.fields(s,cm),w=G.warnings(s),t=G.state(s,cm),p=(s.prog||{})[cm]||{},L=G.steps(s,cm),now=t==='완료'?null:L.find(x=>!x.done),d=G.dates(s,T),top=dlg.scrollTop;
 dlg.innerHTML=`<div class="row" style="justify-content:space-between"><h2 id="dn">${esc(s.name)}</h2><span class="row"><span id="xsv" class="psave ${save[1]}" role="status">${esc(save[0])}</span><button class="btn" data-xman="${cm}">매뉴얼</button><button class="btn" data-xa="x">닫기</button></span></div>
 <div class="xd"><div><small>신청일</small><b>${d.req||'신청 전'}</b></div><div><label for="xdue"><small>처리 예정일 ${left(d)}</small></label>${d.req?`<input type="date" id="xdue" value="${d.due}" ${d.done?'disabled':''}>`:'<b>-</b>'}</div><div><small>완료일</small><b>${d.done||'-'}</b></div></div>
 ${d.req?`<details class="c"><summary>${d.done?'완료 안내':'신청일·예정일 안내'} 카톡 보기</summary><div class="msg">${esc(G.message(s,d.done?'결과':'일정'))}</div><button class="btn" data-xg="${d.done?'결과':'일정'}">카톡 문구 복사</button></details>`:''}
 ${ans(s)}
 ${w.length?`<div class="wn">${w.map(esc).join('<br>')}</div>`:''}
 <div class="row xt" role="group" aria-label="지도">${G.MAPS.map(x=>`<button class="btn" data-xm="${x.k}" aria-pressed="${x.k===cm}">${x.n}<small>${G.state(s,x.k)}</small></button>`).join('')}</div>
 ${t==='완료'?`<p><b>${m.n} 등록을 끝냈어요.</b> ${p.at||''}</p>`:t==='심사 중'&&p.next?`<p>결과 확인할 날: <b>${p.next}</b>${p.next<=T?' <b class="late">오늘 확인하세요</b>':''}</p>`:''}
 <ol class="xs">${L.map(x=>{const on=now&&x.id===now.id,lab=x.pick&&x.got?(x.pick.find(o=>o[0]===x.got)||[])[1]:'';return`<li class="${x.done?'done':on?'now':''}" ${on?'aria-current="step"':''}><div class="hd"><b>${esc(x.t)}</b>${x.who==='사장님'?'<span class="tag">사장님이 하는 일</span>':''}${x.done&&!x.auto?`<span class="small">${esc(lab)} ${x.at}</span><button class="btn" data-xz="${x.id}" aria-label="${esc(x.t)} 되돌리기">되돌리기</button>`:x.done?'<span class="small">다 있어요</span>':on?'':`<button class="btn" data-xv="${x.id}" aria-expanded="${open===x.id}">${open===x.id?'접기':'미리 보기'}</button>`}</div>${on?body(s,x,F):open===x.id?`<ul>${x.do.map(y=>`<li>${esc(y)}</li>`).join('')}</ul>`:''}</li>`}).join('')}</ol>
 <details class="c" ${open==='all'?'open':''}><summary data-xall>${m.n}에 넣을 내용 모두 보기</summary><button class="btn" data-xa="all" style="margin-top:6px">전체 복사</button>${F.map(fd).join('')}</details>
 <details class="c"><summary>단계 없이 상태만 바꾸기</summary><p class="small">이미 등록돼 있거나 다른 곳에서 처리한 지도에 쓰세요.</p><div class="row">${G.STATES.map(x=>`<button class="btn" data-xs="${x}" aria-pressed="${t===x}">${x}</button>`).join('')}<button class="btn" data-xs="">이 지도 처음부터</button></div></details>`;dlg.scrollTop=top}

/* 대행 매뉴얼: 지도별 순서는 처리 화면과 같은 G.steps에서 만들어 늘 같다. 이 파일은 누구나 주소로 열 수 있으니 내부 이야기나 키는 적지 않는다(자세한 문서는 MANUAL 링크) */
const VARI=[['naver','지도에 없는 가게',{find:'없음'}],['naver','이미 있는 가게',{find:'있음',own:'모름'}],['kakao','',{}],['google','',{}],['google','다른 사람이 관리하는 가게',{find:'다른사람'}],['tmap','',{}]];
function manual(k){const L=(t,a,o)=>`<details class="c" ${o?'open':''}><summary><b>${t}</b></summary>${a}</details>`,ol=a=>`<ol>${a.map(x=>`<li>${x}</li>`).join('')}</ol>`;
 man.innerHTML=`<div class="row" style="justify-content:space-between"><h2 id="mn">지도등록 대행 매뉴얼</h2><button class="btn" data-xmc="1">닫기</button></div>
 <p>자료를 받은 날부터 ${G.DUE}일 안에 네 지도에 등록을 넣어요. 가게를 누르면 아래 순서가 단계로 나와요.</p>
 ${L('요청이 들어온 날',ol(['신청일과 처리 예정일을 보고, 안내 카톡을 복사해 보내요.','빠진 자료가 있으면 자료 안내 카톡을 보내요.','자료가 다 있는 지도부터 바로 넣어요. 하나가 막혀도 나머지는 먼저 해요.','사장님이 하실 일은 카톡으로 안내를 보내고, 했다는 답이 오면 이어서 마무리해요.','안내하고 3일 동안 답이 없으면 할 일에 다시 나와요. 한 번 더 여쭤봐요.','카카오맵을 먼저 넣고, 티맵은 나오는지 본 뒤 없을 때만 넣어요.']),!k)}
 ${L('지킬 것','<ul><li>네이버, 카카오, 구글 비밀번호는 받지 않아요.</li><li>지도 순위나 AI 노출은 약속하지 않아요. 약속하는 것은 등록을 넣는 날이에요.</li><li>지도 회사 심사에 며칠 더 걸릴 수 있다고 같이 알려요.</li><li>서비스를 그만두시면 7영업일 안에 관리 권한을 돌려드려요.</li></ul>',!k)}
 ${G.MAPS.map(m=>L(m.n,VARI.filter(v=>v[0]===m.k).map(([,t,o])=>{const st=G.steps({name:'가게',tel:'0311234567',prog:{[m.k]:{steps:Object.fromEntries(Object.entries(o).map(([a,b])=>[a,b+' '+T]))}}},m.k).filter(x=>x.id!=='data');return(t?`<h3>${t}</h3>`:'')+`<ol>${st.map(x=>`<li><b>${esc(x.t)}</b>${x.who==='사장님'?' <span class="tag">사장님이 하는 일</span>':''}<ul>${x.do.map(d=>`<li>${esc(d)}</li>`).join('')}</ul></li>`).join('')}</ol>`}).join(''),k===m.k)).join('')}
 ${L('보류됐을 때',ol(['결과 단계에서 ‘보류됐어요’를 눌러요. 사유를 적는 칸이 열려요.','네이버는 내 업체, 카카오는 매장 관리 이력, 구글은 비즈니스 프로필에서 사유를 봐요.','고쳐서 낸 뒤 ‘다시 냈어요’를 눌러요. 확인할 날이 새로 잡혀요.']))}
 ${L('모두 끝나면',ol(['완료일이 저절로 적히고 ‘내 가게’에도 보여요.','완료 안내 카톡을 복사해 보내요.','사업자등록증 사진은 저절로 휴지통으로 가고 30일 뒤 완전히 지워져요.']))}
 <p><a class="l" href="${MANUAL}" target="_blank" rel="noopener">자세한 매뉴얼 문서 열기</a> <span class="small">보류 사유 표, 티맵 키 넣는 법, 참고한 자료</span></p>`;
 if(!man.open)man.showModal();man.scrollTop=0;const o=k&&man.querySelector('details[open]');if(o)o.scrollIntoView({block:'start'})}
const man=document.createElement('dialog');man.id='xman';man.setAttribute('aria-labelledby','mn');document.body.append(man);
const dlg=document.createElement('dialog');dlg.id='xdlg';dlg.setAttribute('aria-labelledby','dn');document.body.append(dlg);
// 창이 떠 있으면 화면 아래 알림이 가려져서 창 안에 저장 상태를 보여 준다
const note=(t,c)=>{save=[t,c||''];const e=$('xsv');if(e){e.textContent=t;e.className='psave '+save[1]}};
const say=t=>{X.toast(t);note(t)};
const copy=async t=>{try{await navigator.clipboard.writeText(t);say('복사했어요')}catch(e){say('복사가 막혀 있어요. 글을 끌어서 복사해 주세요')}};
/* 화면에 먼저 반영하고 저장은 뒤에서 차례대로(관리자 bg: 실패하면 빨간 띠). 실패하면 서버에 있는 내용으로 되돌린다 */
function put(s,prog,body){let m=RAW.find(x=>x.접수번호===s.id);if(!m)RAW.push(m={접수번호:s.id});m.진행=JSON.stringify(prog);S=stores(RAW);if(dlg.open)panel();if(X.live())table();
 busy[s.id]=(busy[s.id]||0)+1;note('저장 중…');
 Q=Q.then(()=>X.bg(s.name+' 지도등록',Object.assign({action:'mapUpdate',id:s.id},body),true)).catch(e=>({ok:false})).then(r=>{busy[s.id]--;
  if(!r.ok){note('저장 안 됨. 다시 눌러 주세요','bad');src=null;if(X.live()||dlg.open)GNMapAdmin.draw(X);return}
  if(r.certRemoved){m.등록증='삭제';S=stores(RAW)}
  if(!busy[s.id])note(r.certRemoved?'✓ 저장됨. 네 곳 모두 끝나 사업자등록증 사진을 지웠어요':'✓ 저장됨 '+new Date().toTimeString().slice(0,5),'ok')})}
function putMap(s){const p=s.prog[cm];put(s,s.prog,{map:cm,st:p.st,at:p.at,next:p.next,memo:p.memo,steps:p.steps||{},ask:G.askOf(s,cm)})}
const clone=s=>Object.assign({},s,{prog:JSON.parse(JSON.stringify(s.prog||{}))});

document.addEventListener('input',e=>{if(e.target.id==='xq'){find=e.target.value.trim();rows()}});
document.addEventListener('change',e=>{const t=e.target;
 if(t.id==='xdue'&&/^\d{4}-\d\d-\d\d$/.test(t.value)){const s=clone(cur());s.prog._={req:G.dates(s,T).req,due:t.value};put(s,s.prog,{due:t.value})}
 else if(t.dataset&&t.dataset.xu){try{localStorage.setItem('gn_map_ours',JSON.stringify(Object.assign(ours(),{[t.dataset.xu]:t.value.trim()})))}catch(x){}S=stores(RAW);panel()}});
document.addEventListener('click',e=>{
 const ce=e.target.closest('[data-xcert]');if(ce){/* 드라이브로 옮기기 전(5분 안쪽)에는 서버에서 바로 받아 봄. 공개 주소는 없음 */
  const w=window.open('','_blank');X.call({action:'photoGet',id:ce.dataset.xcert}).then(r=>{if(!r.ok){w&&w.close();return say(r.error||'사진을 못 열었어요')}
   if(r.url){w.location=r.url;return}const i=w.document.createElement('img');i.src='data:image/jpeg;base64,'+r.b;i.style.maxWidth='100%';w.document.body.appendChild(i)});return}
 const mb=e.target.closest('[data-xman]');if(mb)return manual(mb.dataset.xman);
 if(e.target===man||e.target.closest('[data-xmc]'))return man.close();
 const o=e.target.closest('[data-xo],[data-xf]');
 if(o&&'xf' in o.dataset){flt=o.dataset.xf;return table()}
 if(o){e.preventDefault();cid=o.dataset.xo;const s=cur(),rank=k=>{const t=G.state(s,k),p=(s.prog||{})[k]||{};return t==='보류'||(t==='심사 중'&&p.next<=T)?0:t==='마무리'||t==='제출 준비'?1:t==='인증 대기'?2:t==='완료'?9:3};
  cm=G.MAPS.map(m=>m.k).sort((a,b)=>rank(a)-rank(b))[0];open='';note('');panel();dlg.showModal();dlg.scrollTop=0;return}
 if(e.target===dlg)return dlg.close();
 const b=e.target.closest('#xdlg button');if(!b)return;const d=b.dataset,F=G.fields(cur(),cm);
 if(d.xa==='x')dlg.close();else if(d.xa==='all')copy(F.filter(f=>f[1]&&f[0]!=='사장님 네이버 ID').map(f=>f[0]+': '+f[1]).join('\n'));else if(d.xc)copy(F[d.xc][1]);else if(d.xg)copy(G.message(cur(),d.xg));
 else if(d.xr){const s=cur(),k=cm;delete SEEN[s.id+k];if(k==='tmap')tmapOff='';panel();look(s,k).then(()=>{if(dlg.open)panel();if(X.live())rows()})}
 else if(d.xn){b.disabled=true;X.call({action:'codeTake',id:'MN-ready',store:cid}).catch(()=>({ok:false})).then(r=>{const e=$('xcode');b.disabled=false;if(e)e.textContent=r.ok?r.code:r.error||'가져오지 못했어요'})}
 else if(d.xm){cm=d.xm;open='';panel();dlg.querySelector(`[data-xm=${cm}]`).focus()}
 else if(d.xv){open=open===d.xv?'':d.xv;panel();dlg.querySelector(`[data-xv=${d.xv}]`).focus()}
 else if(d.xt){const s=clone(cur()),me=$('xmemo');G.tick(s,cm,d.xt,d.v,T);if(me)s.prog[cm].memo=me.value.trim().slice(0,300);putMap(s);const n=dlg.querySelector('.xs .now');if(n)n.scrollIntoView({block:'nearest'})}
 else if(d.xz){const s=clone(cur());G.untick(s,cm,d.xz);putMap(s)}
 else if('xs' in d){const s=clone(cur());if(d.xs)G.setState(s,cm,d.xs,T);else s.prog[cm]={st:'',at:'',next:'',memo:'',steps:{}};putMap(s)}});
})();
