// 静态守卫：金额只允许被「格式化」，不允许在前端参与任何算术。
// 扫描 view.ts 与两个页面的 ts 源码：`_cents` 一旦出现在 + - * / 任一侧即判失败。
const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'delivery-evidence');

const targets = [
  'miniprogram/utils/view.ts',
  'miniprogram/pages/referral/rewards.ts',
  'miniprogram/pages/referral/statement.ts',
];

// 命中即失败：_cents 后面（可带后缀）紧跟运算符，或运算符后面紧跟 _cents 字段访问
const ARITH_AFTER = /_cents[A-Za-z_]*\s*[+\-*/]/g;
const ARITH_BEFORE = /[+\-*/]\s*[A-Za-z_.]*_cents/g;

const cases = [];
let scanned = 0;
const hits = [];

for (const rel of targets) {
  const src = fs.readFileSync(path.join(root, rel), 'utf8');
  scanned += (src.match(/_cents/g) || []).length;
  const after = src.match(ARITH_AFTER) || [];
  const before = src.match(ARITH_BEFORE) || [];
  const found = after.concat(before);
  found.forEach((expr) => hits.push(rel + ': ' + expr.trim()));
  const actual = found.length;
  cases.push({ case: rel + ' 中 _cents 参与 + - * / ', command: 'regex', actual: actual });
  console.log('[no-math] ' + rel + ' 中 _cents 参与 + - * / => ' + actual + (actual === 0 ? ' 处 (OK)' : ' 处 (FAIL: ' + found.join(' | ') + ')'));
}

// toStatementView 的四个金额字段必须是一行 format*(st.<field>)，不得出现表达式
const viewSrc = fs.readFileSync(path.join(root, targets[0]), 'utf8');
const fields = ['carryText', 'taxText', 'taxTextNegative', 'payableText'];
const fieldOk = fields.map((f) => new RegExp('^\\s*' + f + ':\\s*format\\w*\\(st\\.\\w+\\)', 'm').test(viewSrc));
cases.push({ case: 'toStatementView 金额字段均为 format*(st.<field>)', command: 'regex', actual: fieldOk });
console.log('[no-math] toStatementView 金额字段均为 format*(st.<field>) => ' + JSON.stringify(fieldOk));

const noMath = hits.length === 0 && fieldOk.every(Boolean);
fs.writeFileSync(
  path.join(outDir, 'no-amount-math.json'),
  JSON.stringify({ ok: noMath, scanned: scanned, files: targets.length, hits: hits, cases: cases }, null, 2) + '\n',
  'utf8'
);
console.log('no_amount_math=' + noMath + ' scanned=' + scanned + ' files=' + targets.length);
console.log('OK: 金额算术守卫写入 delivery-evidence/no-amount-math.json，共 ' + cases.length + ' 条');
if (!noMath) {
  process.exitCode = 1;
}
