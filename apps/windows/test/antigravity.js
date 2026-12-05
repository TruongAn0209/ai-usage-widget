// Test thuan Node cho providers/antigravity.js (Windows) — buildScopedLimits() voi phan hoi
// RetrieveUserQuotaSummary (agy moi) va fallback GetUserStatus (agy cu).
// Hoi quy: ban 1.4.2 dung bien `scopedLimits` chua khai bao → ReferenceError moi lan agy dang chay.
const { buildScopedLimits } = require('../src/providers/antigravity')._internals;

let fail = 0;
function check(label, cond) {
  if (!cond) fail++;
  console.log((cond ? '✅ ' : '❌ ') + label);
}

const summary = {
  response: {
    groups: [
      {
        displayName: 'Gemini Models',
        buckets: [
          { bucketId: 'gemini-weekly', window: 'weekly', remainingFraction: 0.8, resetTime: '2026-12-10T00:00:00Z' },
          { bucketId: 'gemini-5h', remainingFraction: 0.25, resetTime: '2026-12-05T20:00:00Z' },
        ],
      },
      {
        displayName: 'Claude and GPT models',
        buckets: [{ bucketId: 'other-5h', remainingFraction: 1, resetTime: null }, { bucketId: 'x' }],
      },
    ],
  },
};
const s = buildScopedLimits(summary, {});
check('summary: khong throw, ra 3 muc (bo bucket thieu remainingFraction)', s.length === 3);
check('summary: 5 gio dung truoc tuan trong cung nhom', s[0].label === 'Gemini · 5 giờ' && s[1].label === 'Gemini · tuần');
check('summary: pct = 1 - remainingFraction', s[0].pct === 75 && s[1].pct === 20);
check('summary: resetAt doi ra ms', s[0].resetAt === Date.parse('2026-12-05T20:00:00Z'));
check('summary: nhom Claude/GPT co nhan chung', s[2].label === 'Claude & GPT-OSS · 5 giờ' && s[2].pct === 0 && s[2].resetAt === null);

const userStatus = {
  cascadeModelConfigData: {
    clientModelConfigs: [
      { label: 'Gemini 3 Pro', quotaInfo: { remainingFraction: 0.5, resetTime: '2026-12-05T20:00:00Z' } },
      { label: 'Gemini 3 Flash', quotaInfo: { remainingFraction: 0.5, resetTime: '2026-12-05T20:00:00Z' } },
      { label: 'Claude Sonnet', quotaInfo: { remainingFraction: 0.9, resetTime: '2026-12-05T21:00:00Z' } },
      { label: 'Khong co quota' },
    ],
  },
};
const f = buildScopedLimits(null, userStatus);
check('fallback: gop model cung muc con lai thanh 1 dong', f.length === 2);
check('fallback: nhan theo ho model + pct dung', f[0].label === 'Gemini · 5 giờ' && f[0].pct === 50);
check('fallback: summary rong cung roi ve GetUserStatus', buildScopedLimits({ response: { groups: [] } }, userStatus).length === 2);
check('khong co du lieu nao → mang rong, khong throw', buildScopedLimits(null, undefined).length === 0);

if (fail) process.exit(1);
console.log('✅ tất cả đạt');
