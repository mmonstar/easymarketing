// '내 가게'를 휴대폰 첫 화면 아이콘으로 두기: 앱 설정 주소, 휴대폰별 안내, 현황키가 새지 않는지. 실행: node tests/home-icon.test.mjs
import fs from 'node:fs';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';
await import('../assets/home-icon.js');
const G = globalThis.GN_ICON, K = 'aaaaaaaaaa11';
const env = { ASSETS: { fetch: async () => new Response(null, { status: 404 }) }, BACKEND: 'https://back.example' }, ctx = { waitUntil() {} };
const mf = async q => { const r = await worker.fetch(new Request('https://gagenawa.co.kr/me/app.webmanifest' + q), env, ctx); assert.equal(r.status, 200); assert.match(r.headers.get('Content-Type'), /manifest\+json/); assert.equal(r.headers.get('Cache-Control'), 'no-store'); return r.json(); };
let m = await mf(''); assert.equal(m.start_url, '/me/'); assert.equal(m.short_name, '내 가게'); assert.equal(m.display, 'standalone');
for (const i of m.icons) { const b = fs.readFileSync(new URL('..' + i.src, import.meta.url)); assert.equal(b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), i.sizes); }
assert.equal((await mf('?k=' + K)).start_url, '/me/?a=' + K);
assert.equal((await mf('?k=%22%2F%2Fevil')).start_url, '/me/'); assert.equal((await mf('?demo')).start_url, '/me/?demo');
assert.equal((await mf('?k=' + K)).id, m.id); // 가게 주소가 달라도 같은 앱
// 앱 설정 주소: 아이폰만 현황키를 넣음(안드로이드는 이 주소가 구글로 감)
assert.equal(G.manifestUrl('ios', K, false), '/me/app.webmanifest?k=' + K);
assert.equal(G.manifestUrl('android', K, false), '/me/app.webmanifest'); assert.equal(G.manifestUrl('ios', 'x"y', false), '/me/app.webmanifest');
// 휴대폰 구분
const A = 'Mozilla/5.0 (Linux; Android 15; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) ', P = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ';
const w = (u, t = 5) => { const x = G.where(u, t); return [x.os, x.inapp, x.br].join('/'); };
assert.equal(w(A + 'Version/4.0 Chrome/140.0 Mobile Safari/537.36;KAKAOTALK 2612345'), 'android/kakao/');
assert.equal(w(P + 'Mobile/15E148 KAKAOTALK 26.1.0'), 'ios/kakao/');
assert.equal(w(A + 'Chrome/140.0 Mobile Safari/537.36'), 'android//chrome');
assert.equal(w(A + 'SamsungBrowser/29.0 Chrome/136.0 Mobile Safari/537.36'), 'android//samsung');
assert.equal(w(P + 'Version/26.0 Mobile/15E148 Safari/604.1'), 'ios//safari'); assert.equal(w(P + 'CriOS/140.0 Mobile/15E148 Safari/604.1'), 'ios//chrome');
assert.equal(w('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140.0 Safari/537.36', 0), '//');
assert.equal(w(P + 'Mobile/15E148 NAVER(inapp; search; 2000; 12.0)'), 'ios/app/');
for (const u of [{ os: 'ios', inapp: '', br: 'safari' }, { os: 'ios', inapp: 'kakao', br: '' }, { os: 'android', inapp: '', br: 'samsung' }, { os: 'android', inapp: 'kakao', br: '' }, { os: 'android', inapp: '', br: 'chrome' }]) assert.ok(G.stepsFor(u).length >= 2);
// 밖으로 넘기는 주소: 현황키가 함께 가고, 안내 화면이 바로 열림
const u = G.pageUrl('https://gagenawa.co.kr', K, false); assert.equal(u, 'https://gagenawa.co.kr/me/?k=' + K + '#icon');
assert.equal(G.chromeUrl(u), 'intent://gagenawa.co.kr/me/?k=' + K + '&icon#Intent;scheme=https;package=com.android.chrome;end');
assert.equal(G.chromeUrl('https://gagenawa.co.kr/me/#icon'), 'intent://gagenawa.co.kr/me/?icon#Intent;scheme=https;package=com.android.chrome;end');
assert.equal(decodeURIComponent(G.kakaoUrl(u).split('url=')[1]), u);
// 그림을 단추로 알고 누르지 않게(대표 12-27): 테두리·바탕 없음, 진짜 단추 쪽을 가리킴
assert.doesNotMatch(fs.readFileSync(new URL('../assets/home-icon.js', import.meta.url), 'utf8').match(/\.hi-p\{[^}]*\}/)[0], /border|background/);
assert.equal(G.pointFor({ os: 'ios', inapp: '', br: 'safari' })[0], 'down'); assert.equal(G.pointFor({ os: 'android', inapp: '', br: 'chrome' })[0], 'up'); assert.equal(G.pointFor({ os: 'ios', inapp: 'kakao', br: '' }), null);
// 사파리 판마다 다른 단추(대표 아이폰 12-27 00:45: 점 세 개 없음). 판을 모르면 가장 새것 기준
for (const [v, t, side] of [['27.0', /왼쪽의 줄 세 개/, 'left'], ['26.1', /오른쪽의 점 세 개/, 'right'], ['18.6', /가운데 ‘공유’/, 'mid']]) { const x = G.where(P + 'Version/' + v + ' Mobile/15E148 Safari/604.1', 5); assert.match(G.stepsFor(x)[0][0], t); assert.equal(G.pointFor(x)[1], side); }
assert.equal(G.stepsFor({ os: 'ios', inapp: '', br: 'safari', v: 0 }), G.STEPS.safari27);
assert.deepEqual(G.STEPS.safari27.map(x => x[0].match(/줄 세 개|공유|더 보기|홈 화면에 추가|추가/)[0]), ['줄 세 개', '공유', '더 보기', '홈 화면에 추가', '추가']); // 실제 아이폰에서 되신 순서(대표 캡처 12-27 00:50)
assert.doesNotMatch(fs.readFileSync(new URL('../me/index.html', import.meta.url), 'utf8'), /^<link rel="manifest"/m); // 가게 주소가 빠진 앱 설정을 미리 박아 두지 않음
console.log('모두 통과');
