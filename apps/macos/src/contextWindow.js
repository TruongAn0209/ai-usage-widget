// TỰ NHẬN TRẦN NGỮ CẢNH của một phiên Claude Code — không cần người dùng đặt tay.
//
// Bản này có bản sao y hệt ở apps/windows/src/contextWindow.js (hai app không chia code, xem README).
// Sửa một bên thì sửa luôn bên kia.
//
// Transcript KHÔNG ghi cửa sổ thật (message.model luôn là id trần, vd `claude-opus-5-5`), nên trần
// được suy từ các dấu hiệu sau, theo thứ tự tin cậy:
//   1. Token quan sát được vượt 200k → chắc chắn là cửa sổ 1M (bằng chứng cứng).          'evidence'
//   2. Model trong transcript tự khai hậu tố `[1m]` (hiện chưa thấy, giữ phòng khi đổi).   'model'
//   3. Cài đặt model của Claude Code có `[1m]` (vd `"model": "opus[1m]"`) và cùng họ model
//      với phiên — đây là chỗ Claude Code đọc để quyết định bật 1M.                          'setting'
//      Thứ tự giống Claude Code: <cwd>/.claude/settings.local.json → <cwd>/.claude/settings.json
//      → ~/.claude/settings.json (cái nào có `model` trước thì thắng).
//   4. Không có dấu hiệu nào → 200k, gắn nhãn ƯỚC TÍNH.                                    'guess'
// Vượt cả 1M → không bịa phần trăm.                                                          'unknown'
//
// Giới hạn: chọn model 1M bằng `/model` hoặc trong giao diện app (không ghi ra file cài đặt) mà
// phiên chưa vượt 200k thì không file nào biết — vẫn phải hiện "ước tính".
const fs = require('fs')
const os = require('os')
const path = require('path')

const SMALL = 200000
const LARGE = 1000000
const CONTEXT_TIERS = [SMALL, LARGE]

function claudeHome() {
  return process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude')
}

function settingsFiles(cwd, home = claudeHome()) {
  const out = []
  if (cwd) {
    out.push(path.join(cwd, '.claude', 'settings.local.json'))
    out.push(path.join(cwd, '.claude', 'settings.json'))
  }
  out.push(path.join(home, 'settings.json'))
  return out
}

// File cài đặt rất nhỏ nhưng widget hỏi 8 giây/lần cho nhiều phiên → nhớ theo mtime + kích thước
// (mtime trên Windows có thể không đổi khi ghi lại 2 lần sát nhau — CI đã bắt được 06/12).
const cache = new Map()   // file -> { mtimeMs, size, model }
function modelInFile(file) {
  let st
  try { st = fs.statSync(file) } catch { cache.delete(file); return undefined }
  const hit = cache.get(file)
  if (hit && hit.mtimeMs === st.mtimeMs && hit.size === st.size) return hit.model
  let model
  try {
    const m = JSON.parse(fs.readFileSync(file, 'utf8')).model
    model = typeof m === 'string' && m.trim() ? m.trim() : undefined
  } catch { model = undefined }
  if (cache.size > 200) cache.clear()
  cache.set(file, { mtimeMs: st.mtimeMs, size: st.size, model })
  return model
}

// Model đang đặt trong cài đặt Claude Code cho thư mục `cwd` (hoặc null).
function readModelSetting(cwd, home) {
  for (const f of settingsFiles(cwd, home)) {
    const m = modelInFile(f)
    if (m) return m
  }
  return null
}

const FAMILY = /(opus|sonnet|haiku|fable)/i
// Cài đặt `[1m]` chỉ áp cho phiên cùng họ model: đặt `opus[1m]` mà phiên chạy Haiku thì không tính.
function settingSays1M(settingModel, sessionModel) {
  if (!settingModel || !/\[1m\]/i.test(settingModel)) return false
  const fam = FAMILY.exec(settingModel)
  if (fam && sessionModel && !String(sessionModel).toLowerCase().includes(fam[1].toLowerCase())) return false
  return true
}

// Trả { limit, inferred, source }. `settingModel` = kết quả readModelSetting(cwd) (truyền vào để
// hàm này thuần, test được không cần file).
function contextLimitFor(model, tokens, settingModel) {
  const t = Number(tokens) || 0
  if (t > LARGE) return { limit: null, inferred: false, source: 'unknown' }
  if (t > SMALL) return { limit: LARGE, inferred: false, source: 'evidence' }
  if (/\[1m\]/i.test(model || '')) return { limit: LARGE, inferred: false, source: 'model' }
  if (settingSays1M(settingModel, model)) return { limit: LARGE, inferred: false, source: 'setting' }
  return { limit: SMALL, inferred: true, source: 'guess' }
}

// Tiện dụng: suy thẳng từ model + token + thư mục làm việc của phiên.
function contextLimitForSession(model, tokens, cwd, home) {
  return contextLimitFor(model, tokens, readModelSetting(cwd, home))
}

module.exports = { contextLimitFor, contextLimitForSession, readModelSetting, settingSays1M, CONTEXT_TIERS }
