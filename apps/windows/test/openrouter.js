// Test thuan Node cho providers/openrouter.js — detect()/envPath() qua thu muc tam + nextReset().
const fs = require('fs');
const os = require('os');
const path = require('path');
const openrouter = require('../src/providers/openrouter');
const { nextReset } = openrouter._internals;

let fail = 0;
function check(label, cond) {
  if (cond) { console.log('✅ ' + label); return; }
  fail++;
  console.log('❌ ' + label);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'openrouter-test-'));
const envFile = path.join(tmp, '.env');

check('detect: chua co .env → false', openrouter.detect(tmp) === false);

fs.writeFileSync(envFile, 'SOME_OTHER_KEY=xyz\n');
check('detect: .env co nhung KHONG co OPENROUTER_API_KEY → false', openrouter.detect(tmp) === false);

fs.writeFileSync(envFile, 'FOO=1\nOPENROUTER_API_KEY=sk-abc123\nBAR=2\n');
check('detect: co OPENROUTER_API_KEY → true', openrouter.detect(tmp) === true);

fs.writeFileSync(envFile, 'export OPENROUTER_API_KEY="sk-quoted"\n');
check('detect: dang "export KEY=" + gia tri boc ngoac kep → van nhan dung', openrouter.detect(tmp) === true);

fs.writeFileSync(envFile, "OPENROUTER_API_KEY='sk-single-quoted'\n");
check('detect: gia tri boc ngoac don → van nhan dung', openrouter.detect(tmp) === true);

fs.writeFileSync(envFile, '# OPENROUTER_API_KEY=sk-commented-out\n');
check('detect: dong bi comment (#) → khong tinh, false', openrouter.detect(tmp) === false);

check('envPath: truyen thang duong dan .env → dung nguyen', openrouter.envPath(envFile) === envFile);
check('envPath: truyen thu muc → tu ghep .env vao sau', openrouter.envPath(tmp) === path.join(tmp, '.env'));

console.log('\n--- nextReset: chi nhan daily/weekly/monthly, khac thi null ---');
check('reset khong hop le (null/khac) → null', nextReset('yearly') === null);
check('reset undefined → null', nextReset(undefined) === null);
check('daily → mot moc trong tuong lai (00:00 UTC ngay mai tro di)', nextReset('daily') > Date.now());
check('weekly → mot moc trong tuong lai', nextReset('weekly') > Date.now());
check('monthly → mot moc trong tuong lai', nextReset('monthly') > Date.now());
check('daily luon la dung 00:00:00 UTC', new Date(nextReset('daily')).getUTCHours() === 0
  && new Date(nextReset('daily')).getUTCMinutes() === 0);

console.log('\n--- parseEnvKey: export, quote, chu thich cuoi dong ---');
const { parseEnvKey } = openrouter._internals;
check('parseEnvKey: dạng cơ bản', parseEnvKey('OPENROUTER_API_KEY=sk-a\n') === 'sk-a');
check('parseEnvKey: dòng export', parseEnvKey('export OPENROUTER_API_KEY=sk-b\n') === 'sk-b');
check('parseEnvKey: bỏ chú thích cuối dòng', parseEnvKey('OPENROUTER_API_KEY=sk-c # khoá chính\n') === 'sk-c');
check('parseEnvKey: giá trị bọc quote + chú thích', parseEnvKey('OPENROUTER_API_KEY="sk-d" # ghi chú\n') === 'sk-d');
check('parseEnvKey: quote đơn', parseEnvKey("OPENROUTER_API_KEY='sk-e'\n") === 'sk-e');
check('parseEnvKey: dòng bị comment không tính', parseEnvKey('# OPENROUTER_API_KEY=sk-x\nFOO=1\n') === null);
check('parseEnvKey: dòng rỗng thì lấy dòng sau', parseEnvKey('OPENROUTER_API_KEY=\nOPENROUTER_API_KEY=sk-f\n') === 'sk-f');
check('parseEnvKey: # dính liền giữ nguyên', parseEnvKey('OPENROUTER_API_KEY=sk-g#notacomment\n') === 'sk-g#notacomment');
fs.writeFileSync(envFile, 'OPENROUTER_API_KEY=sk-h # ghi chu\n');
check('detect: key co chu thich cuoi dong → true', openrouter.detect(tmp) === true);
check('ten provider trung tinh (giong macOS)', openrouter.name === 'OpenRouter');

fs.rmSync(tmp, { recursive: true, force: true });
console.log(fail ? `\n❌ ${fail} ca sai` : '\n✅ tất cả đạt');
process.exit(fail ? 1 : 0);
