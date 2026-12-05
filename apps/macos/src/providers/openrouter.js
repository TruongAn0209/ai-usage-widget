// Provider: OpenRouter API.
// Chỉ đọc trạng thái khóa hiện tại, không tạo/sửa/xóa khóa và không ghi credential.
const fs = require('fs')
const os = require('os')
const path = require('path')
const https = require('https')
const i18n = require('../i18n')
const VI = i18n.getStrings('vi', 'vi-VN')

const ID = 'openrouter'
const NAME = 'OpenRouter'
const API_PATH = '/api/v1/key'
const CREDITS_PATH = '/api/v1/credits'
const ENV_FILES = [
  path.join(os.homedir(), '.config', 'ai-usage-widget', 'openrouter.env'),
  path.join(os.homedir(), '.hermes', '.env'),
  path.join(os.homedir(), '.hermes', 'hermes-agent', '.env'),
]

// Đọc giá trị OPENROUTER_API_KEY từ nội dung .env: nhận "export KEY=", giá trị bọc quote,
// bỏ chú thích cuối dòng (" # ...") và dòng bị comment. Thuần, để test.
function parseEnvKey(text) {
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?OPENROUTER_API_KEY\s*=\s*(.*)$/)
    if (!m) continue
    let value = m[1].trim()
    const q = value[0]
    if (q === '"' || q === "'") {
      const end = value.indexOf(q, 1)
      value = end > 0 ? value.slice(1, end) : value.slice(1)
    } else {
      value = value.replace(/\s+#.*$/, '').trim()
    }
    if (value && !value.startsWith('#')) return value
  }
  return null
}

function keyFromEnvFile(file) {
  try { return parseEnvKey(fs.readFileSync(file, 'utf8')) } catch { return null }
}

function readApiKey() {
  return (process.env.OPENROUTER_API_KEY || '').trim() || ENV_FILES.map(keyFromEnvFile).find(Boolean) || null
}

function detect() { return !!readApiKey() }

function getJson(token, apiPath, request = https.request) {
  return new Promise((resolve, reject) => {
    const req = request({
      hostname: 'openrouter.ai', path: apiPath, method: 'GET', timeout: 15000,
      headers: { authorization: 'Bearer ' + token, accept: 'application/json', 'user-agent': 'ai-usage-widget' },
    }, (res) => {
      let body = ''
      res.on('data', (chunk) => { body += chunk })
      res.on('end', () => {
        if (res.statusCode === 401) return reject(new Error('UNAUTHORIZED'))
        if (res.statusCode === 429) return reject(new Error('RATE_LIMITED'))
        if (res.statusCode < 200 || res.statusCode >= 300) return reject(new Error('HTTP_' + res.statusCode))
        try { resolve(JSON.parse(body)) } catch { reject(new Error('BAD_JSON')) }
      })
    })
    req.on('timeout', () => req.destroy(new Error('TIMEOUT')))
    req.on('error', reject)
    req.end()
  })
}

function number(value) {
  const n = Number(value)
  return Number.isFinite(n) ? n : null
}

function parseKey(payload, strings = VI) {
  const data = payload && payload.data ? payload.data : {}
  const usage = number(data.usage)
  const limit = number(data.limit)
  const remaining = number(data.limit_remaining)
  const pct = limit != null && limit > 0 && usage != null
    ? Math.max(0, Math.min(100, Math.round((usage / limit) * 1000) / 10))
    : null
  const info = usage != null
    ? (limit != null ? `$${usage.toFixed(2)} / $${limit.toFixed(2)}` : i18n.fmt(strings.usedDollar, { amount: `$${usage.toFixed(2)}` }))
    : null
  return {
    ok: true,
    plan: data.is_free_tier ? 'Free' : 'API',
    metrics: pct == null ? [] : [{ key: 'monthly', label: strings.metricApiLimit, pct, resetAt: null, info }],
    info: remaining != null ? i18n.fmt(strings.remainingDollar, { amount: `$${remaining.toFixed(2)}` }) : info,
  }
}

function parseCredits(payload, strings = VI) {
  const data = payload && payload.data ? payload.data : {}
  const total = number(data.total_credits)
  const used = number(data.total_usage)
  if (total == null || used == null || total <= 0) return { ok: false, error: 'BAD_CREDITS' }
  const remaining = Math.max(0, total - used)
  return {
    ok: true,
    plan: 'Credits',
    metrics: [{ key: 'credits', label: strings.metricCredits, pct: Math.max(0, Math.min(100, Math.round((used / total) * 1000) / 10)), resetAt: null,
      info: `$${used.toFixed(2)} / $${total.toFixed(2)} · ${i18n.fmt(strings.remainingDollar, { amount: `$${remaining.toFixed(2)}` })}` }],
    info: i18n.fmt(strings.remainingDollar, { amount: `$${remaining.toFixed(2)}` }),
  }
}

async function fetchUsage(strings = VI, request = https.request) {
  const token = readApiKey()
  if (!token) return { ok: false, error: 'NO_API_KEY' }
  try { return parseCredits(await getJson(token, CREDITS_PATH, request), strings) }
  catch (creditsError) {
    try { return parseKey(await getJson(token, API_PATH, request), strings) }
    catch (keyError) { return { ok: false, error: keyError.message || creditsError.message || 'FETCH_FAILED' } }
  }
}

module.exports = { id: ID, name: NAME, detect, fetchUsage, _parseKey: parseKey, _parseCredits: parseCredits, _readApiKey: readApiKey, _parseEnvKey: parseEnvKey }
