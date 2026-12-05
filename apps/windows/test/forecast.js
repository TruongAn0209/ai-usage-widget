// Test thuan Node cho forecast.js (Windows): du bao chi dung moi lan lay so THAT.
// Hoi quy: pushUpdate() chay moi 15-30s, truoc day moi lan deu them mau → cung 1 so do bi
// nhoi ~12 lan, du MIN_SAMPLES gia va hien ETA chi tu mot buoc nhay.
const forecast = require('../src/forecast');

let fail = 0;
function check(label, cond) {
  if (!cond) fail++;
  console.log((cond ? '✅ ' : '❌ ') + label);
}

const MIN = 60000;
const T0 = Date.parse('2026-12-05T10:00:00Z');
const resetAt = T0 + 10 * 3600000;
const reading = (pct, fetchedAt) => [{ providerId: 'claude', fiveHourPct: pct, fiveHourResetAt: resetAt, fetchedAt }];

// 1 lan lay so (T0, 10%) roi 1 lan nhay (T0+3', 20%), moi so duoc pushUpdate goi lai moi 15s
forecast.reset();
let out = {};
for (let t = 0; t < 3 * MIN; t += 15000) out = forecast.update(reading(10, T0), T0 + t);
for (let t = 3 * MIN; t < 7 * MIN; t += 15000) out = forecast.update(reading(20, T0 + 3 * MIN), T0 + t);
check('1 buoc nhay (2 lan lay so) thi KHONG du bao du da goi update ~28 lan', !out['claude|5h']);

// Lan lay so thu 3 sau 6 phut, doc deu → du bao duoc
out = forecast.update(reading(30, T0 + 6 * MIN), T0 + 7 * MIN);
check('3 lan lay so trai >= 5 phut, doc deu → co du bao', !!out['claude|5h']);
check('toc do tinh theo moc fetchedAt (~200%/gio)', out['claude|5h'] && Math.abs(out['claude|5h'].ratePerHour - 200) < 1);
const again = forecast.update(reading(30, T0 + 6 * MIN), T0 + 8 * MIN);
check('goi lai voi cung so do van giu du bao (khong nhap nhay)', !!again['claude|5h']);

// Tut xuong = cua so truot → quen lich su
out = forecast.update(reading(5, T0 + 9 * MIN), T0 + 9 * MIN);
check('% tut manh → xoa lich su, khong du bao', !out['claude|5h']);

// Khong co fetchedAt (du lieu cu) → giu hanh vi cu: moi lan goi la 1 mau
forecast.reset();
for (const [i, pct] of [10, 20, 30].entries()) out = forecast.update([{ providerId: 'x', weeklyPct: pct, weeklyResetAt: null }], T0 + i * 3 * MIN);
check('khong co fetchedAt: van du bao nhu truoc', !!out['x|weekly']);

check('slope hoi quy tuyen tinh', Math.abs(forecast._slopePerHour([{ t: 0, pct: 0 }, { t: 3600000, pct: 10 }]) - 10) < 1e-9);

if (fail) process.exit(1);
console.log('✅ tất cả đạt');
