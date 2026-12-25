// 관리페이지 매뉴얼 지키기: 탭마다 설명이 있는지, 바뀐 것 목록이 날짜순인지. 실행: node tests/manual.test.mjs
// 관리페이지를 바꾸면 admin/manual.js의 CHANGES와 그 탭 설명을 함께 고칠 것
import fs from 'node:fs';
import assert from 'node:assert/strict';
const html = fs.readFileSync(new URL('../admin/index.html', import.meta.url), 'utf8');
globalThis.window = {}; await import('../admin/manual.js?x=' + Date.now());
const { CHANGES, SECTIONS, ORDER } = window.GN_MANUAL;
const tabs = [...html.match(/const TABS=\[(.*?)\];/)[1].matchAll(/\['(\w+)','([^']+)'\]/g)].map(m => m[1]);
for (const t of tabs) assert.ok(SECTIONS[t] && SECTIONS[t].items.length, '매뉴얼에 탭 설명이 없어요: ' + t);
for (const k of ORDER) assert.ok(SECTIONS[k], 'ORDER에 없는 설명: ' + k);
assert.ok(html.includes('manual.js'), '관리페이지가 매뉴얼을 불러오지 않아요');
for (let i = 1; i < CHANGES.length; i++) assert.ok(CHANGES[i - 1][0] >= CHANGES[i][0], '바뀐 것은 새것이 위로');
for (const [d, t] of CHANGES) { assert.match(d, /^\d{4}-\d\d-\d\d$/); assert.ok(t && t.length <= 120 && !/Claude|클로드/.test(t), '바뀐 것 한 줄: ' + t); }
console.log('모두 통과');
