/* 관리자 '지도등록' 탭: 가게별·지도별 진행, 입력 문구 복사, 카톡 문구. 관리자 화면(index.html)에서 vMaps로 부른다 */
(function(){
const G=GNMap,$=i=>document.getElementById(i),esc=x=>String(x==null?'':x).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const W=['우리','사장님','기다림','끝'],WN={우리:'우리가 할 일',사장님:'사장님 차례',기다림:'심사 기다림',끝:'끝난 가게'};
let X=null,S=null,RAW=null,src=null,flt='',find='',cur=null,cm='naver',T='';
const json=v=>{try{return JSON.parse(v||'{}')}catch(e){return{}}};
function stores(maps){const by=Object.fromEntries(maps.map(m=>[m.접수번호,m]));
 return X.apply.filter(a=>a.상태!=='해지').map(a=>{const m=by[a.접수번호]||{},d=json(m.자료),site=X.tasks.find(t=>t.접수번호===a.접수번호&&t.종류==='기본 홈페이지'&&t.결과물링크);
  return Object.assign({addr:a.주소,cat:a.업종},d,{id:a.접수번호,name:d.shop||a.가게이름,consentAt:m.동의시각||'',cert:m.등록증||'',prog:json(m.진행),site:d.site||(site?site.결과물링크:''),link:a.현황키?location.origin+'/me/map/?k='+a.현황키:''})})}
function demo(){return X.apply.slice(-12).map((a,i)=>({접수번호:a.접수번호,동의시각:i%4?T:'',등록증:i%4?'https://drive.google.com/':'',자료:i%4?JSON.stringify({addr:'경기 성남시 분당구 예시로 '+(i+1),cat:a.업종,tel:'0311234567',hours:Object.fromEntries(G.DAYS.map((d,j)=>[d[0],j===6?null:['09:00','19:00']])),items:[{n:'대표 상품',p:'5000'}],naverId:'sample',gmail:'sample@example.com',slot:'평일 오후'}):'{}',진행:JSON.stringify(i%3===2?Object.fromEntries(G.MAPS.map(m=>[m.k,{st:i%2?'완료':'심사 중',next:i%2?'':G.addDays(T,i-7)}])):{})}))}
/* ctx = {el, apply, tasks, demo, call, toast, today} */
window.GNMapAdmin={async draw(ctx){X=ctx;T=ctx.today;
 if(src!==ctx.apply){ctx.el.innerHTML='<p class="small">불러오는 중이에요…</p>';
  try{const r=ctx.demo?{ok:true,maps:demo()}:await ctx.call({action:'mapList'});if(!r.ok)throw new Error(r.error);RAW=r.maps;src=ctx.apply}
  catch(e){if(ctx.live())ctx.el.innerHTML='<p class="err">지도등록 자료를 불러오지 못했어요. 위 새로고침을 눌러 주세요. ('+esc(e.message)+')</p>';return}}
 if(RAW){const keep=S&&Object.fromEntries(S.map(x=>[x.id,x.prog]));S=stores(RAW);if(keep)S.forEach(x=>{if(keep[x.id])x.prog=keep[x.id]})}
 if(ctx.live())table()}};
function table(){const N=S.map(s=>[s,G.next(s,T)]);
 X.el.innerHTML=`<div class="tool">${[''].concat(W).map(k=>`<button type="button" class="btn ${flt===k?'p':''}" data-xf="${k}">${k?WN[k]:'전체'} ${k?N.filter(x=>x[1].who===k).length:N.length}</button>`).join('')}<input type="search" id="xq" placeholder="가게 찾기" aria-label="가게 찾기" value="${esc(find)}"></div>
 <div class="wrap"><table><thead><tr><th>가게</th><th>지금 할 일</th><th>차례</th>${G.MAPS.map(m=>`<th>${m.n}</th>`).join('')}<th>접수번호</th></tr></thead><tbody id="xb"></tbody></table></div>
 <div class="box" style="margin-top:10px"><h3>구글 자동 등록 준비</h3><p>구글에서 인증받고 60일이 넘은 가게가 하나 있어야 공식 자동 등록 기능을 신청할 수 있어요. 베타 첫 가게는 구글부터 등록하고, 그 가게 구글 정보에 홈페이지 주소를 넣어 주세요.</p><p>${gday()}</p></div>`;rows(N)}
function gday(){const d=S.map(s=>((s.prog||{}).google||{})).filter(p=>p.st==='완료'&&p.at).map(p=>p.at).sort()[0];return d?`<b>${G.googleApiDay(d)}부터 신청할 수 있어요.</b> (가장 먼저 완료한 가게: ${d})`:'아직 구글 등록을 마친 가게가 없어요.'}
function rows(N){N=N||S.map(s=>[s,G.next(s,T)]);$('xb').innerHTML=N.filter(x=>(!flt||x[1].who===flt)&&(!find||(x[0].name+x[0].id).includes(find))).sort((a,b)=>W.indexOf(a[1].who)-W.indexOf(b[1].who)).map(([s,n])=>`<tr><td><a class="l" href="#" data-xo="${esc(s.id)}">${esc(s.name)}</a></td><td class="w">${esc(n.text)}</td><td>${n.who}</td>${G.MAPS.map(m=>{const t=G.state(s,m.k);return`<td><span class="tag" data-s="${t}">${t}</span></td>`}).join('')}<td class="small">${esc(s.id)}</td></tr>`).join('')||'<tr><td colspan="8" class="small">해당하는 가게가 없어요.</td></tr>'}
function panel(){const s=cur,m=G.MAPS.find(x=>x.k===cm),F=G.fields(s,cm),mi=G.missing(s,cm),w=G.warnings(s),t=G.state(s,cm),p=(s.prog||{})[cm]||{};
 dlg.innerHTML=`<div class="row" style="justify-content:space-between"><h2 id="dn">${esc(s.name)}</h2><button class="btn" data-xa="x">닫기</button></div>
 <p style="margin:4px 0">지금 할 일: <b>${esc(G.next(s,T).text)}</b></p>
 ${w.length?`<div class="wn">${w.map(esc).join('<br>')}</div>`:''}
 <div class="row" role="group" aria-label="지도">${G.MAPS.map(x=>`<button class="btn" data-xm="${x.k}" aria-pressed="${x.k===cm}">${x.n} · ${G.state(s,x.k)}</button>`).join('')}</div>
 ${/^https:/.test(s.cert)?`<p><a class="l" href="${esc(s.cert)}" target="_blank" rel="noopener">사업자등록증 사진 보기</a></p>`:''}
 <h3>${m.n}에 넣을 내용 (${G.path(s,cm)})</h3>
 ${mi.length?`<div class="wn">아직 없는 것: <b>${esc(mi.join(', '))}</b></div>`:''}
 <div class="row"><a class="btn" style="display:inline-flex;align-items:center;color:inherit;text-decoration:none" href="${m.url}" target="_blank" rel="noopener">${m.n} 등록 화면 열기</a><button class="btn p" data-xa="all">전체 복사</button></div>
 ${F.map((f,i)=>`<div class="fd"><b>${f[0]}${f[2]?`<small>${esc(f[2])}</small>`:''}</b><div class="${f[1]?'':'no'}">${esc(f[1])||'비어 있음'}</div>${f[1]?`<button class="btn" data-xc="${i}" aria-label="${f[0]} 복사">복사</button>`:'<span></span>'}</div>`).join('')}
 <h3>진행 상태</h3><div class="row">${G.STATES.map(x=>`<button class="btn" data-xs="${x}" aria-pressed="${t===x}">${x}</button>`).join('')}${p.st?'<button class="btn" data-xs="">처음으로</button>':''}</div>
 ${p.next?`<p>결과 확인할 날: <b>${p.next}</b> (주말만 빼고 계산)</p>`:''}
 <h3>사장님께 보낼 카톡</h3>${['자료','인증','결과'].filter(k=>k!=='자료'||G.MAPS.some(x=>G.missing(s,x.k).length)).map(k=>`<div class="msg">${esc(G.message(s,k))}</div><button class="btn" data-xg="${k}">${k} 안내 복사</button>`).join('')}`}

const dlg=document.createElement('dialog');dlg.id='xdlg';dlg.setAttribute('aria-labelledby','dn');document.body.append(dlg);
const copy=async t=>{try{await navigator.clipboard.writeText(t);X.toast('복사했어요')}catch(e){X.toast('복사가 막혀 있어요. 글을 끌어서 복사해 주세요')}};
document.addEventListener('input',e=>{if(e.target.id==='xq'){find=e.target.value.trim();rows()}});
document.addEventListener('click',async e=>{
 const o=e.target.closest('[data-xo],[data-xf]');
 if(o&&'xf' in o.dataset){flt=o.dataset.xf;return table()}
 if(o){e.preventDefault();cur=S.find(s=>s.id===o.dataset.xo);cm=(G.MAPS.find(m=>G.state(cur,m.k)!=='완료')||G.MAPS[0]).k;panel();dlg.showModal();dlg.scrollTop=0;return}
 if(e.target===dlg)return dlg.close();
 const b=e.target.closest('#xdlg button');if(!b)return;const d=b.dataset,F=G.fields(cur,cm);
 if(d.xa==='x')dlg.close();else if(d.xa==='all')copy(F.filter(f=>f[1]).map(f=>f[0]+': '+f[1]).join('\n'));else if(d.xc)copy(F[d.xc][1]);else if(d.xg)copy(G.message(cur,d.xg));
 else if(d.xm){cm=d.xm;panel();dlg.querySelector(`[data-xm=${cm}]`).focus()}
 else if('xs' in d){const s=cur,k=cm,old=s.prog,p=d.xs?G.setState({prog:old},k,d.xs,T).prog[k]:{st:'',at:'',next:''};
  // 화면에 먼저 반영하고 저장은 뒤에서(관리자 bg: 실패하면 아래 빨간 띠로 알리고 되돌림)
  s.prog=Object.assign({},old,{[k]:p});panel();if(X.live())table();X.toast('저장했어요');
  X.bg(s.name+' 지도('+k+') 상태',{action:'mapUpdate',id:s.id,map:k,st:p.st,at:p.at,next:p.next,memo:p.memo},true).then(r=>{
   if(r.ok&&r.certRemoved)X.toast('모두 완료했어요. 사업자등록증 사진은 지웠어요');
   if(!r.ok){s.prog=old;if(dlg.open&&cur===s)panel();if(X.live())table()}})}});
})();
