// 카드 단추: 주문 주소만 '주문'(store_order), 다른 가게 홈페이지는 '홈페이지'(store_site). 실행: node tests/card-site.test.mjs
import assert from 'node:assert/strict';
import { storePage, isOrder } from '../worker/store-page.js';
for (const u of ['https://smartstore.naver.com/a', 'https://m.smartstore.naver.com/a', 'https://baemin.me/x', 'https://www.coupangeats.com/x', 'https://gift.kakao.com/p/1']) assert.ok(isOrder(u), u);
for (const u of ['https://my-shop.co.kr', 'https://blog.naver.com/a', 'https://instagram.com/a', 'nope']) assert.ok(!isOrder(u), u);
const o = { n: '시험', c: '떡집', a: '주소', tel: '0310000000' };
const h1 = await storePage({ ...o, shop: 'https://smartstore.naver.com/a' }, 'card', true, 'https://gagenawa.co.kr/store/x').text();
const h2 = await storePage({ ...o, shop: 'https://my-shop.co.kr' }, 'card', true, 'https://gagenawa.co.kr/store/x').text();
assert.match(h1, /data-ev="store_order"/); assert.doesNotMatch(h1, /store_site/);
assert.match(h2, /data-ev="store_site"[^>]*>.*홈페이지/); assert.doesNotMatch(h2, /store_order/);
console.log('모두 통과');
