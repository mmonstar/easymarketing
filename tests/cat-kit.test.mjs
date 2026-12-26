// 업종별 예시가 다른 업종 단어를 섞지 않는지 검사: node tests/cat-kit.test.mjs
import '../assets/cat-kit.js';
const C = globalThis.GN_CAT; let bad = 0;
const fail = m => { bad++; console.log('✗', m); };
for (const g of C.groups) {
  for (const t of [...g.items, ...g.intro, ...g.note, ...g.photo]) { const w = C.lint(t, g, []); if (w.length) fail(`${g.name}: "${t}"에 다른 업종 단어 ${w}`); }
  if (C.group(g.name).id !== g.id) fail(`${g.name}이 자기 묶음으로 안 잡힘`);
}
for (const t of [...C.none.items, ...C.none.intro, ...C.none.note]) { const w = C.lint(t, C.none, []); if (w.length) fail(`모름: "${t}"에 ${w}`); }
const eq = (a, b, m) => JSON.stringify(a) === JSON.stringify(b) || fail(m + ' ' + JSON.stringify(a));
eq(C.of('', '방앗간', '음식점').id, 'mill', '사장님 값이 없으면 찾은 값');
eq(C.of('미용실', '방앗간').id, 'hair', '사장님 값이 먼저');
eq(C.of('', '', '').id, 'none', '모르면 모름');
eq(C.of('문구점').id, 'none', '없는 업종은 모름');
eq(C.fill(['{동네}에 있는 {업종}이에요.'], { 동네: '', 업종: '반찬가게' }), [], '빈 칸이면 문장 버림');
eq(C.lint('판교동에서 참기름을 짜요', C.group('반찬가게'), []), ['참기름'], '반찬가게에 참기름은 경고');
eq(C.lint('참기름도 팔아요', C.group('반찬가게'), [{ n: '국산 참기름' }]), [], '가게 상품이면 괜찮음');
// 음식점 이름·메뉴로 적어도 맞는 묶음으로 (2026-12-26: '김치찌개'가 반찬가게로 나뉘던 문제)
const want = {
  food: ['김치찌개', '한식 > 김치찌개', '김치찜 식당', '파스타', '이탈리안', '레스토랑', '삼겹살', '돈까스', '떡볶이', '감자탕', '샤브샤브', '술집', '호프', '장어', '장어구이', '민물장어 전문점',
    '음식점 > 한식 > 해물,생선 > 장어', '음식점 > 한식 > 육류,고기', '정육식당', '생선구이', '꽃게탕', '꽃등심 구이', '곱창', '초밥'],
  noodle: ['냉면', '막국수', '칼국수', '쌀국수', '라멘'], banchan: ['반찬가게', '김치', '김치 판매', '도시락'], cafe: ['카페', '음식점 > 카페 > 커피전문점', '빵집'],
  mill: ['방앗간', '떡집', '참기름'], flower: ['꽃집', '플라워'], grocery: ['정육점', '수산', '과일가게'], hair: ['미용실'], law: ['세무사'], none: ['문구점', '전집', '세탁소'],
};
for (const [id, L] of Object.entries(want)) for (const c of L) if (C.of(c).id !== id) fail(`'${c}'은 ${id}여야 하는데 ${C.of(c).id}`);
eq(C.lint('김치찌개에 고기를 많이 넣어요', C.group('김치찌개'), []), [], '식당 글의 김치는 괜찮음');
eq(C.lint('참기름을 짜요', C.group('한식'), []), ['참기름'], '식당 글의 참기름은 경고');
console.log(bad ? bad + '개 실패' : '모두 통과'); process.exit(bad ? 1 : 0);
