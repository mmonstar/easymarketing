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
console.log(bad ? bad + '개 실패' : '모두 통과'); process.exit(bad ? 1 : 0);
