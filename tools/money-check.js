// 纯 Node、零依赖的金额格式化自检：不经过 jest / ts-node，直接用 Node 内置的 TypeScript 支持加载
// miniprogram/utils/money.ts，对固定用例逐条比对 formatYuan 的输出。任一不符即 exit 1。
const path = require('path');
const { formatYuan } = require(path.join(__dirname, '..', 'miniprogram', 'utils', 'money.ts'));

const cases = [
  [0, '¥0.00'],
  [1, '¥0.01'],
  [99, '¥0.99'],
  [100, '¥1.00'],
  [123456, '¥1,234.56'],
  [-54000, '-¥540.00'],
  [-88000, '-¥880.00'],
  [-7200, '-¥72.00'],
];

let failed = 0;
for (const [cents, expected] of cases) {
  let actual;
  try {
    actual = formatYuan(cents);
  } catch (e) {
    actual = 'THROW: ' + e.message;
  }
  const ok = actual === expected;
  if (!ok) failed += 1;
  console.log('[money] formatYuan(' + cents + ') => ' + JSON.stringify(actual) + '，期望 ' + JSON.stringify(expected) + (ok ? ' (OK)' : ' (FAIL)'));
}

if (failed > 0) {
  console.log('MONEY_CHECK=FAIL failed=' + failed + ' cases=' + cases.length);
  process.exitCode = 1;
} else {
  console.log('MONEY_CHECK=OK cases=' + cases.length);
}
