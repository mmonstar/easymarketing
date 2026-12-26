// 예시 화면의 'AI가 읽는 내용 보기'가 여는 예시 노트(/sample/note/)를 만든다. 가상의 가게 '나와식당'이고 실제 가게 자료를 쓰지 않는다.
// 노트 화면(worker/store-page.js)을 바꾸면 다시 실행: node tools/example-note.mjs
import { writeFileSync } from 'node:fs';
import { fromApply, storePage } from '../worker/store-page.js';
const card = { cat: '식당', items: [{ n: '고기 김치찌개', p: '10000' }, { n: '제육볶음', p: '11000' }], hours: '월~토 11:00~20:00', closed: '일요일 쉼', tel: '031-000-0000', parking: '가게 앞 3대',
  intro: '운중동에서 고기를 듬뿍 넣은 김치찌개를 끓여요.', photos: [], at: '2026-12-20 10:00',
  guests: ['점심 혼밥', '든든한 한 끼', '4명 모임', '주차가 필요한 손님'],
  pride: [{ t: '고기가 많아요', d: '한 그릇에 돼지고기 200g을 넣어요.' }, { t: '김치를 직접 담가요', d: '담근 김치를 익혀서 끓여요.' }, { t: '점심이 빨라요', d: '미리 끓여 두고 바로 내드려요.' }],
  story: { n: '고기 김치찌개', d: '단골손님이 가장 많이 시키는 메뉴예요. 공깃밥이 함께 나와요.' } };
const posts = [
  { no: 'P-2', date: '2026-12-24', title: '혼자 오셔도 편해요', body: '1인분도 주문할 수 있고, 혼자 앉는 자리가 4개 있어요.', facts: [['1인분 주문', '돼요'], ['혼자 앉는 자리', '4개']], photo: '', st: '올림' },
  { no: 'P-1', date: '2026-12-17', title: '10명 모임도 앉을 수 있어요', body: '미리 전화 주시면 자리를 붙여 드려요. 포장도 돼요.', facts: [['단체 자리', '10명까지'], ['포장', '돼요']], photo: '', st: '올림' }];
const o = Object.assign(fromApply({ 가게이름: '나와식당', 동네: '운중동', 업종: '식당', 주소: '경기 성남시 분당구 운중동 (예시 주소)' }, null, null, card), { posts, today: null, says: null, no: 0 });
let html = await storePage(o, 'card', true, 'https://gagenawa.co.kr/sample/note/', true).text();
html = html.replace(/<script>[^<]*googletagmanager[\s\S]*?<\/script>/g, '') // 예시는 방문을 세지 않음
  .replace('<head>', '<head><meta name="robots" content="noindex,nofollow">')
  .replace(/<body([^>]*)>/, '<body$1><div style="background:#111;color:#fff;text-align:center;padding:8px;font-weight:700">예시 화면이에요 (가상 가게, 지어낸 정보)</div>');
writeFileSync(new URL('../sample/note/index.html', import.meta.url), html);
console.log('sample/note/index.html', html.length);
