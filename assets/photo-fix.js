// 가게 사진 보정. 밝기·색을 바로잡고 가게 분위기에 맞춰 색감을 조금 더함.
// 없는 것을 그려 넣거나 지우지 않음. 신청 화면의 미리보기와 홈페이지에 넣을 사진에 같은 방식을 씀.
const GNPhoto={
 // 분위기: warm 따뜻하게(먹거리), clear 맑고 환하게(미용), calm 차분하게(사무소), plain 글씨가 잘 읽히게(메뉴판)
 TONE:{warm:{r:1.03,b:.955,sat:1.14,mid:.47},clear:{r:1,b:1.015,sat:1.03,mid:.55},calm:{r:1,b:1,sat:.94,mid:.48},plain:{r:1,b:1,sat:1,mid:.56}},
 tone(kind,shot){return shot==='menu'?'plain':/미용/.test(kind)?'clear':/사무소/.test(kind)?'calm':'warm'},
 fix(c,name){
  const t=this.TONE[name]||this.TONE.warm,x=c.getContext('2d'),im=x.getImageData(0,0,c.width,c.height),d=im.data,N=d.length;
  const step=4*Math.max(1,Math.round(N/4/2e5)),h=new Uint32Array(256);let n=0,R=0,G=0,B=0,m=0;
  for(let i=0;i<N;i+=step){const r=d[i],g=d[i+1],b=d[i+2],l=.299*r+.587*g+.114*b|0;h[l]++;n++;const mx=Math.max(r,g,b),mn=Math.min(r,g,b);if(l>40&&mx<245&&mx-mn<mx*.45){R+=r;G+=g;B+=b;m++}}
  const pct=p=>{let s=0,i=0;for(;i<255&&(s+=h[i])<n*p;i++);return i};
  // 조명 때문에 노랗거나 푸른 색을 대부분만 되돌림. 원래 색이 진한 사진은 건드리지 않음
  let wr=1,wb=1;if(m>n*.15){const k=.85*Math.min(1,m/n/.45),lim=v=>Math.min(1.34,Math.max(.84,v));wr=lim(1+(G/R-1)*k);wb=lim(1+(G/B-1)*k)}
  const lo=Math.min(28,pct(.004)),hi=Math.max(175,pct(.995)),med=Math.min(.95,Math.max(.05,(pct(.5)-lo)/(hi-lo)));
  const gam=Math.min(1.06,Math.max(.62,1+(Math.log(t.mid)/Math.log(med)-1)*.8));
  const lut=k=>Uint8ClampedArray.from({length:256},(_,i)=>{let v=Math.min(1,Math.max(0,(i*k-lo)/(hi-lo)))**gam;v+=.07*(v*v*(3-2*v)-v)*2;return v*255});
  const lr=lut(wr*t.r),lg=lut(1),lb=lut(wb*t.b);
  for(let i=0;i<N;i+=4){const r=lr[d[i]],g=lg[d[i+1]],b=lb[d[i+2]],l=.299*r+.587*g+.114*b,mx=Math.max(r,g,b),mn=Math.min(r,g,b),s=1+(t.sat-1)*(1-(mx-mn)/255);d[i]=l+(r-l)*s;d[i+1]=l+(g-l)*s;d[i+2]=l+(b-l)*s}
  x.putImageData(im,0,0);return c}
};
