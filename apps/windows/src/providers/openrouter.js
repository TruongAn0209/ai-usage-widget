// Provider: OpenRouter
//
// Chi doc OPENROUTER_API_KEY (bien moi truong, file rieng cua widget, hoac .env cua Hermes) va goi endpoint read-only
// GET /api/v1/key. Key khong bao gio duoc gui sang renderer, luu vao config hay log.

const fs = require('fs');
const path = require('path');
const os = require('os');
const https = require('https');

const ID = 'openrouter';
const NAME = 'OpenRouter';

function envPath(overrideDir) {
  // overrideDir cho phep nguoi dung tro den thu muc Hermes khac trong config neu can.
  if (overrideDir) {
    return overrideDir.toLowerCase().endsWith('.env') ? overrideDir : path.join(overrideDir, '.env');
  }
  if (process.env.HERMES_ENV_PATH) return process.env.HERMES_ENV_PATH;
  return path.join(os.homedir(), 'AppData', 'Local', 'hermes', '.env');
}

// Doc gia tri OPENROUTER_API_KEY tu noi dung .env: nhan "export KEY=", gia tri boc quote,
// bo chu thich cuoi dong (" # ...") va dong bi comment. Thuan, de test.
function parseEnvKey(text) {
  for (const line of String(text || '').split(/\r?\n/)) {
    const m = line.match(/^\s*(?:export\s+)?OPENROUTER_API_KEY\s*=\s*(.*)$/);
    if (!m) continue;
    let value = m[1].trim();
    const q = value[0];
    if (q === '"' || q === "'") {
      const end = value.indexOf(q, 1);
      value = end > 0 ? value.slice(1, end) : value.slice(1);
    } else {
      value = value.replace(/\s+#.*$/, '').trim();
    }
    if (value && !value.startsWith('#')) return value;
  }
  return null;
}

// File cau hinh rieng cua widget (trung tinh, giong ban macOS).
const DEDICATED_ENV = path.join(os.homedir(), '.config', 'ai-usage-widget', 'openrouter.env');

function keyFromFile(file) {
  try {
    return parseEnvKey(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

// Co overrideDir (config.providerDirs.openrouter) → CHI doc dung file do (loi doc thi nem ra).
// Khong co → bien moi truong, roi file rieng cua widget, roi .env cua Hermes (HERMES_ENV_PATH
// hoac %LOCALAPPDATA%\hermes\.env) — cung thu tu uu tien voi ban macOS.
function readApiKey(overrideDir) {
  if (overrideDir) return parseEnvKey(fs.readFileSync(envPath(overrideDir), 'utf8'));
  return (process.env.OPENROUTER_API_KEY || '').trim() || keyFromFile(DEDICATED_ENV) || keyFromFile(envPath()) || null;
}

function detect(overrideDir) {
  try {
    return !!readApiKey(overrideDir);
  } catch {
    return false;
  }
}

function requestCurrentKey(key) {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        host: 'openrouter.ai',
        path: '/api/v1/key',
        method: 'GET',
        headers: { authorization: 'Bearer ' + key },
        timeout: 20000,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => resolve({ status: res.statusCode, body }));
      }
    );
    req.on('timeout', () => req.destroy(new Error('TIMEOUT')));
    req.on('error', (e) => reject(new Error(e && e.message === 'TIMEOUT' ? 'TIMEOUT' : 'NETWORK')));
    req.end();
  });
}

function money(value) {
  const n = Number(value);
  return Number.isFinite(n) ? '$' + n.toFixed(2) : '—';
}

// OpenRouter reset key limit luc 00:00 UTC. Tra ve null neu key khong dat chu ky limit.
function nextReset(reset) {
  if (!['daily', 'weekly', 'monthly'].includes(reset)) return null;
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  if (reset === 'daily') d.setUTCDate(d.getUTCDate() + 1);
  if (reset === 'weekly') {
    const untilMonday = (8 - d.getUTCDay()) % 7 || 7;
    d.setUTCDate(d.getUTCDate() + untilMonday);
  }
  if (reset === 'monthly') d.setUTCMonth(d.getUTCMonth() + 1, 1);
  return d.getTime();
}

async function fetchUsage(overrideDir) {
  let key;
  try {
    key = readApiKey(overrideDir);
  } catch (e) {
    throw new Error('CRED_READ:' + e.message);
  }
  if (!key) throw new Error('NO_TOKEN');

  const res = await requestCurrentKey(key);
  if (res.status === 401 || res.status === 403) throw new Error('EXPIRED');
  if (res.status === 429) throw new Error('RATE_LIMITED');
  if (res.status !== 200) throw new Error('HTTP_' + res.status);

  let data;
  try {
    data = JSON.parse(res.body).data;
  } catch {
    throw new Error('BAD_JSON');
  }
  if (!data || typeof data !== 'object') throw new Error('BAD_JSON');

  const usage = Number(data.usage);
  const limit = Number(data.limit);
  const hasLimit = Number.isFinite(limit) && limit > 0;
  const hasUsage = Number.isFinite(usage);
  const reset = data.limit_reset;
  const resetAt = nextReset(reset);
  const limitLabel = reset === 'daily' ? 'ngày' : reset === 'weekly' ? 'tuần' : reset === 'monthly' ? 'tháng' : 'key';
  const info = hasLimit
    ? `${money(usage)} / ${money(limit)} · ${limitLabel}`
    : hasUsage
      ? `${money(usage)} đã dùng · chưa đặt hạn mức key`
      : 'OpenRouter không trả dữ liệu chi tiêu';

  return {
    providerId: ID,
    providerName: NAME,
    fiveHourPct: null,
    weeklyPct: null,
    fiveHourResetAt: null,
    weeklyResetAt: null,
    scopedLimits: [{
      label: 'Chi tiêu',
      pct: hasLimit && hasUsage ? Math.round((usage / limit) * 1000) / 10 : null,
      resetAt,
      info,
    }],
    plan: data.is_free_tier ? 'free' : null,
    noQuotaReason: hasLimit ? null : 'NO_KEY_LIMIT',
  };
}

module.exports = { id: ID, name: NAME, detect, fetchUsage, envPath, _internals: { nextReset, parseEnvKey } };
