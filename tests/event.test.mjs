// 1월 홈페이지 이벤트: 1월 1일 0시(한국) 전에는 신청 링크가 없고, 2월 1일 0시나 10곳 마감 뒤에는 띠와 신청 버튼이 내려감. 실행: node tests/event.test.mjs
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8'), src = read('assets/event/event.js');
function at(t, js = src) {
  const strip = { hidden: true }, go = { innerHTML: '', dataset: { evGo: 'hero' } }, clock = { t: Date.parse(t) }; let tick;
  const D = { parse: Date.parse, now: () => clock.t };
  vm.runInNewContext(js, { Date: D, setInterval: f => { tick = f; }, matchMedia: () => ({ matches: false, addEventListener() {} }), document: { querySelectorAll: q => q === '[data-ev-strip]' ? [strip] : q === '[data-ev-go]' ? [go] : [] } });
  return { strip, go, to(x) { clock.t = Date.parse(x); tick(); } };
}
let r = at('2026-12-31T23:59:59+09:00');
assert.ok(!r.strip.hidden); assert.ok(!r.go.innerHTML.includes('kakao')); assert.ok(r.go.innerHTML.includes('1월 1일부터'));
r.to('2027-01-01T00:00:00+09:00'); assert.ok(r.go.innerHTML.includes('https://pf.kakao.com/_xlHEkX/chat'));
r.to('2027-01-31T23:59:59+09:00'); assert.ok(r.go.innerHTML.includes('kakao')); assert.ok(!r.strip.hidden);
r.to('2027-02-01T00:00:00+09:00'); assert.ok(!r.go.innerHTML.includes('kakao')); assert.ok(r.strip.hidden);
assert.equal(src.split('FULL=false').length, 2);
r = at('2027-01-10T12:00:00+09:00', src.replace('FULL=false', 'FULL=true'));
assert.ok(r.strip.hidden); assert.ok(r.go.innerHTML.includes('10곳이 모두 찼어요')); assert.ok(!r.go.innerHTML.includes('kakao'));
// 화면 파일 자체에는 신청 링크를 적지 않음. 무료 옆에는 늘 따로 내는 것을 함께 적음
const h = read('event/index.html');
assert.ok(!h.includes('pf.kakao.com'));
for (const f of ['event/index.html', 'index.html', 'plus/index.html']) assert.ok(read(f).includes('기본 요금과 도메인 구매비는 따로예요'), f);
console.log('이벤트 시험 통과');
