// Test thuần Node cho providers/codex.js (GPT Plus): detect() qua thư mục tạm + parseUsage() với
// các hình dạng phản hồi WHAM đã đo thật (gói Plus 5 giờ + tuần, gói free 30 ngày).
const fs = require('fs')
const os = require('os')
const path = require('path')
const codex = require('../src/providers/codex')
const i18n = require('../src/i18n')
const { windowLabel, parseUsage, pct, toMs } = codex._internals
const VI = i18n.getStrings('vi', 'vi')
const EN = i18n.getStrings('en', 'en')

let failed = 0
function check(name, condition) {
  if (!condition) failed++
  console.log(`${condition ? '✅' : '❌'} ${name}`)
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-test-'))
check('detect: chưa có auth.json → false', codex.detect(tmp) === false)
fs.writeFileSync(path.join(tmp, 'auth.json'), JSON.stringify({ tokens: {} }))
check('detect: thiếu access_token → false', codex.detect(tmp) === false)
fs.writeFileSync(path.join(tmp, 'auth.json'), JSON.stringify({ tokens: { access_token: 'x' } }))
check('detect: có access_token → true', codex.detect(tmp) === true)
fs.writeFileSync(path.join(tmp, 'auth.json'), 'không phải json')
check('detect: file hỏng → false, không throw', codex.detect(tmp) === false)
fs.rmSync(tmp, { recursive: true, force: true })

check('pct làm tròn 1 chữ số', pct(42.36) === 42.4)
check('pct kẹp trong 0..100', pct(120) === 100 && pct(-3) === 0)
check('pct null/NaN → null', pct(null) === null && pct('abc') === null)
check('toMs: epoch giây → ms', toMs(1700000000) === 1700000000000)
check('toMs: epoch ms giữ nguyên', toMs(1700000000000) === 1700000000000)
check('toMs: ISO → ms', toMs('2026-08-06T00:00:00Z') === Date.parse('2026-08-06T00:00:00Z'))
check('toMs: chuỗi rác → null', toMs('rác') === null)

check('windowLabel 18000s → 5 giờ', windowLabel(18000, VI) === VI.metricFiveHour)
check('windowLabel 604800s → Tuần', windowLabel(604800, VI) === VI.metricWeekly)
check('windowLabel sai số 10% vẫn nhận ra tuần', windowLabel(600000, VI) === VI.metricWeekly)
check('windowLabel 30 ngày không bị dán nhãn 5 giờ', windowLabel(2592000, VI) === i18n.fmt(VI.metricDays, { n: 30 }))
check('windowLabel thiếu độ dài → nhãn chung', windowLabel(0, VI) === VI.metricGeneric)
check('windowLabel theo ngôn ngữ (en)', windowLabel(604800, EN) === EN.metricWeekly)

const plus = parseUsage({
  plan_type: 'plus',
  rate_limit: {
    primary_window: { used_percent: 7, limit_window_seconds: 18000, reset_at: 1700000000 },
    secondary_window: { used_percent: 11.25, limit_window_seconds: 604800, reset_at: '2026-08-06T00:00:00Z' },
  },
}, VI)
check('Plus: ok + giữ gói', plus.ok && plus.plan === 'plus')
check('Plus: đủ 2 mục primary/secondary', plus.metrics.length === 2 && plus.metrics[0].key === 'primary' && plus.metrics[1].key === 'secondary')
check('Plus: nhãn 5 giờ + Tuần suy từ độ dài cửa sổ', plus.metrics[0].label === VI.metricFiveHour && plus.metrics[1].label === VI.metricWeekly)
check('Plus: % và mốc reset đúng', plus.metrics[1].pct === 11.3 && plus.metrics[0].resetAt === 1700000000000)
check('Plus: parse được thì không có unparsed', plus.unparsed === null)

const free = parseUsage({ plan_type: 'free', rate_limit: { primary_window: { used_percent: 99, limit_window_seconds: 2592000 } } }, VI)
check('free: cửa sổ 30 ngày ghi "30 ngày", không phải 5 giờ', free.metrics.length === 1 && free.metrics[0].label === i18n.fmt(VI.metricDays, { n: 30 }))

const empty = parseUsage({ plan_type: 'plus', something_new: {} }, VI)
check('hình dạng lạ: không bịa thanh, báo unparsed', empty.metrics.length === 0 && Array.isArray(empty.unparsed) && empty.unparsed.includes('something_new'))
check('data null không throw', parseUsage(null, VI).metrics.length === 0)

if (failed) process.exit(1)
console.log('✅ tất cả đạt')
