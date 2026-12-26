/* 가게나와 신청 접수 연결 (공용)
   API 주소가 비어 있으면 접수하지 않고 false를 돌려준다(체험판 모드).
   서버: /api (Cloudflare, worker/api.js). 사진은 구글 드라이브, 백업은 구글 시트 */
(function(){
  const API = '/api'; // 같은 사이트의 worker/api.js
  const clean = (v, n) => String(v == null ? '' : v).trim().slice(0, n || 200);
  const phoneOk = p => /^01[016789]\d{7,8}$/.test(String(p).replace(/\D/g, ''));
  async function post(body){
    if(!API) return {ok:false, offline:true};
    const r = await fetch(API, {method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, body: JSON.stringify(body)});
    return r.json();
  }
  // 이미지를 긴 변 1280px JPEG로 줄여 base64로
  function shrink(file){
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, 1280 / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        res(c.toDataURL('image/jpeg', .82).split(',')[1]);
      };
      img.onerror = rej; img.src = url;
    });
  }
  window.GN_API = API;
  window.GN = {
    live: () => !!API,
    shrink,
    phoneOk,
    // 서비스 신청: {store, dong, cat, products, template, addons, name, phone, consent, source}
    apply: d => post({action:'apply', kk:d.kk&&/^\d{3,15}$/.test(String(d.kk.id))?{id:String(d.kk.id),tel:clean(d.kk.tel,20),full:clean(d.kk.full,80),addr:clean(d.kk.addr,120)}:undefined, pin:/^\d{4}$/.test(d.pin||'')?d.pin:undefined, terms:d.terms?{svc:!!d.terms.svc,agent:!!d.terms.agent,priv:!!d.terms.priv,ad:!!d.terms.ad}:undefined, store:clean(d.store,60), dong:clean(d.dong,40), addr:clean(d.addr,120), cat:clean(d.cat,40), products:clean(d.products,200),
      template:clean(d.template,40), addons:clean(d.addons,200), name:clean(d.name,30), phone:clean(d.phone,20).replace(/\D/g,''),
      consent: !!d.consent, source:clean(d.source,30), page:location.pathname, hp:clean(d.hp,50)}).then(r => { if(r && r.ok && r.k) GN.saveKey(r.k); return r; }),
    // 우리 업종 오픈 요청 (음식점이 아닌 사장님, 대표 12-26): 가입·요금 없음
    openReq: d => post({action:'openReq', store:clean(d.store,60), cat:clean(d.cat,40), dong:clean(d.dong,40), phone:String(d.phone||'').replace(/\D/g,''), wish:clean(d.wish,200), consent:!!d.consent, hp:clean(d.hp,50)}),
    // 내 가게 현황 (카톡으로 받은 비밀 링크의 키)
    status: k => post({action:'status', k:clean(k,20)}),
    // 이 기기에서 신청했거나 현황 링크를 연 적이 있으면 그 키
    login: d => post({action:'login', phone:String(d.phone||'').replace(/\D/g,''), pin:String(d.pin||'')}),
    pinSet: d => post({action:'pinSet', k:d.k, pin:String(d.pin||'')}),
    linkAgain: d => post({action:'linkAgain', phone:String(d.phone||'').replace(/\D/g,'')}),
    loginWays: () => post({action:'loginWays'}),
    kakaoLogin: d => post({action:'kakaoLogin', code:d.code, redirect:d.redirect, k:d.k||undefined}),
    smsSend: d => post({action:'smsSend', phone:String(d.phone||'').replace(/\D/g,'')}),
    smsCheck: d => post({action:'smsCheck', phone:String(d.phone||'').replace(/\D/g,''), code:String(d.code||'')}),
    forget(){ try{ localStorage.removeItem('gn_me'); }catch(e){} },
    myKey(){ try{ return localStorage.getItem('gn_me')||''; }catch(e){ return ''; } },
    saveKey(k){ try{ if(k) localStorage.setItem('gn_me', k); }catch(e){} },
    meUrl: k => location.origin + '/k/' + encodeURIComponent(k), // 카톡에 넣는 짧은 주소. 서버가 /me/?k= 로 보냄
    // 사진·문구 보내기: {phone 또는 k, text, files:[File]}
    async note(d){
      const photos = [];
      for(const f of (d.files || []).slice(0, 3)) photos.push(await shrink(f));
      return post({action:'note', k:clean(d.k,20), phone:clean(d.phone,20).replace(/\D/g,''), store:clean(d.store,60), text:clean(d.text,1000), photos});
    }
  };
})();
