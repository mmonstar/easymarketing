// 홈페이지 누른 수(store_site)는 주문(store_order)과 따로 저장. 실행: node tests/visits-site.test.mjs
import assert from 'node:assert/strict';
import { reportSave } from '../worker/plan.js';
let saved; const row = { 번호: 'RP-1', 상태: '확인 필요', 내용: JSON.stringify({ monday: '2027-01-11', week: 1, visits: { state: 'pending', view: null, call: null, way: null, order: null, site: null } }) };
const db = { prepare: q => ({ bind: (...a) => ({ first: async () => /^SELECT/.test(q) ? row : null, run: async () => { if (/UPDATE/.test(q)) saved = a; return { meta: { changes: 1 } }; } }) }) };
const r = await reportSave(db, { id: 'RP-1', fields: { visits: { order: '', site: '5' } } }, { now: () => 'x' });
const body = JSON.parse((saved || []).find(v => typeof v === 'string' && v.startsWith('{')) || '{}');
assert.ok(r && r.ok !== false, JSON.stringify(r)); assert.equal(body.visits.site, 5); assert.equal(body.visits.order, null);
console.log('모두 통과');
