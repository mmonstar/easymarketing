// 1월 홈페이지 무료 이벤트(대표 2026-12-26 '공개하기'). 신청 버튼과 안내 띠를 한국 시각에 맞춰 열고 닫는다.
// 10곳이 차면 FULL을 true로 바꾸고, 이 파일을 부르는 세 화면(/, /plus/, /event/)의 ?v= 번호를 올려서 올린다.
(function(){
  var FULL=false;
  var START=Date.parse('2027-01-01T00:00:00+09:00'),END=Date.parse('2027-02-01T00:00:00+09:00');
  var CHAT='https://pf.kakao.com/_xlHEkX/chat';
  var TALK='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3C6.5 3 2 6.6 2 11c0 2.8 1.9 5.3 4.7 6.7l-1 3.600c-.1.3.3.6.6.4l4.200-2.800c.5.1 1 .1 1.500.1 5.500 0 10-3.600 10-8S17.500 3 12 3z" fill="currentColor"/></svg>';
  var last='';
  function draw(){
    var now=Date.now(),st=FULL||now>=END?'done':now<START?'soon':'open';
    if(st===last)return;last=st;
    document.querySelectorAll('[data-ev-strip]').forEach(function(x){x.hidden=st==='done'});
    document.querySelectorAll('[data-ev-go]').forEach(function(x){
      x.innerHTML=st==='open'?'<a href="'+CHAT+'" target="_blank" rel="noopener">'+TALK+'카톡으로 신청하기</a>'
        :st==='soon'?'<b class="evwait">1월 1일부터 신청받아요</b>'
        :'<b class="evwait">'+(FULL?'10곳이 모두 찼어요':'이벤트가 끝났어요')+'</b>'+(x.dataset.evGo==='bar'?'':'<a href="/plus/#home">홈페이지 만들기 보기</a>');
    });
  }
  draw();setInterval(draw,20000); // 화면을 켜 둔 채 1월 1일이 되거나 이벤트가 끝나도 맞게 바뀜
  // 휴대폰에서는 샘플과 질문 일부를 접고, 넓은 화면에서는 늘 펼친다
  var m=matchMedia('(max-width:809px)'),fold=function(){document.querySelectorAll('.evmore').forEach(function(d){d.open=!m.matches})};
  fold();m.addEventListener('change',fold);
})();
