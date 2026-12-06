// Kiểm hàm TỰ NHẬN trần ngữ cảnh — chạy bằng Node thuần, không cần Electron:
//   node test/context-limit.js
//
// Lịch sử: 27/07 widget báo "200k" trong khi Claude Code chạy cửa sổ 1M (cờ "ước tính" gắn ngược
// chiều). 06/12/2026 bỏ ô đặt tay, thêm nguồn cài đặt model `[1m]` của Claude Code.
// Bản sao y hệt test này ở apps/windows/test/context-window.js.
const fs = require('fs')
const os = require('os')
const path = require('path')
const { contextLimitFor, readModelSetting, contextLimitForSession } = require('../src/contextWindow')

let fail = 0
function check(tên, thật, mong) {
  const ok = JSON.stringify(thật) === JSON.stringify(mong)
  if (!ok) fail++
  console.log(`${ok ? '✅' : '❌'} ${tên}`)
  if (!ok) console.log(`     mong : ${JSON.stringify(mong)}\n     thật : ${JSON.stringify(thật)}`)
}
const g = (model, tokens, setting) => {
  const r = contextLimitFor(model, tokens, setting)
  return { limit: r.limit, inferred: r.inferred, source: r.source }
}
const GUESS = { limit: 200000, inferred: true, source: 'guess' }
const ONE_M = (source) => ({ limit: 1000000, inferred: false, source })

console.log('--- Không dấu hiệu nào: dưới 200k KHÔNG chứng minh được gì → ước tính ---')
check('opus-5 · 83.867 token (ca lỗi thật 27/07)', g('claude-opus-5', 83867), GUESS)
check('đúng mốc 200.000 token', g('claude-opus-5', 200000), GUESS)
check('model lạ, ít token', g('mo-hinh-la', 5000), GUESS)
check('cài đặt không có [1m]', g('claude-opus-5-5', 5000, 'opus'), GUESS)

console.log('\n--- Vượt 200k là BẰNG CHỨNG CỨNG ---')
check('200.001 token', g('claude-opus-5', 200001), ONE_M('evidence'))
check('240.258 token (phiên thật 06/12)', g('claude-opus-5-5', 240258), ONE_M('evidence'))
check('đúng 1.000.000', g('claude-opus-5', 1000000), ONE_M('evidence'))
check('vượt 1M → không bịa %', g('claude-opus-5', 1000001), { limit: null, inferred: false, source: 'unknown' })

console.log('\n--- Cài đặt model [1m] của Claude Code ---')
check('opus[1m] + phiên Opus 83k', g('claude-opus-5-5', 83867, 'opus[1m]'), ONE_M('setting'))
check('Sonnet[1M] viết hoa', g('claude-sonnet-5-5', 1000, 'Sonnet[1M]'), ONE_M('setting'))
check('id đầy đủ claude-opus-5-5[1m]', g('claude-opus-5-5', 1000, 'claude-opus-5-5[1m]'), ONE_M('setting'))
check('opus[1m] nhưng phiên chạy Haiku → không áp', g('claude-haiku-5-5', 1000, 'opus[1m]'), GUESS)
check('default[1m] (không nêu họ) → áp', g('claude-opus-5-5', 1000, 'default[1m]'), ONE_M('setting'))
check('chưa biết model phiên → vẫn áp', g(null, 1000, 'opus[1m]'), ONE_M('setting'))

console.log('\n--- Model tự khai [1m] trong transcript ---')
check('claude-opus-5[1m]', g('claude-opus-5[1m]', 5000), ONE_M('model'))

console.log('\n--- Đọc file cài đặt theo thứ tự của Claude Code ---')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'aiuw-ctx-'))
const home = path.join(tmp, 'home'); const proj = path.join(tmp, 'proj')
fs.mkdirSync(home, { recursive: true }); fs.mkdirSync(path.join(proj, '.claude'), { recursive: true })
check('không có file nào', readModelSetting(proj, home), null)
fs.writeFileSync(path.join(home, 'settings.json'), JSON.stringify({ model: 'opus[1m]' }))
check('chỉ cài đặt chung', readModelSetting(proj, home), 'opus[1m]')
check('phiên 83k dùng cài đặt chung', contextLimitForSession('claude-opus-5-5', 83867, proj, home).source, 'setting')
fs.writeFileSync(path.join(proj, '.claude', 'settings.json'), JSON.stringify({ model: 'sonnet' }))
check('cài đặt dự án thắng cài đặt chung', readModelSetting(proj, home), 'sonnet')
fs.writeFileSync(path.join(proj, '.claude', 'settings.local.json'), JSON.stringify({ model: 'opus[1m]', x: 1 }))
check('settings.local.json thắng settings.json', readModelSetting(proj, home), 'opus[1m]')
fs.writeFileSync(path.join(proj, '.claude', 'settings.local.json'), '{ hỏng')
check('file hỏng bị bỏ qua', readModelSetting(proj, home), 'sonnet')
check('không có cwd → cài đặt chung', readModelSetting(null, home), 'opus[1m]')
fs.rmSync(tmp, { recursive: true, force: true })

console.log(`\n${fail ? '❌ HỎNG ' + fail + ' ca' : '✅ Tất cả đều đúng'}`)
process.exit(fail ? 1 : 0)
