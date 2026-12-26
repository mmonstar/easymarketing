import assert from 'node:assert/strict';
import { shortsText, SHORTS_CONSENT_FROM } from '../worker/api.js';
const yes = '[쇼츠 신청] 인스타그램 · 아이디 @aaaa · 가게나와가 올림 · 대신 올리기 동의(v1)';
assert.equal(SHORTS_CONSENT_FROM, '2027-01-03 00:10');
assert.equal(shortsText(yes, '2027-01-03 00:09'), '[쇼츠 신청] 인스타그램 · 아이디 @aaaa · 영상만 받음');
assert.equal(shortsText(yes, '2027-01-03 00:10'), yes);
assert.equal(shortsText('사진 바꿔 주세요 대신 올리기 동의(v1)', '2026-12-30 10:00'), '사진 바꿔 주세요 대신 올리기 동의(v1)');
console.log('ok shorts-consent');
