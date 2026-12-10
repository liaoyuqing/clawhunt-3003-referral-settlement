const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');
const mini = path.join(root, 'miniprogram');
const outDir = path.join(root, 'delivery-evidence');
const cases = [];
function rec(name, command, actual) {
  cases.push({ case: name, command: command, actual: actual });
  console.log('[template] ' + name + ' => ' + JSON.stringify(actual));
}
const src = fs.readFileSync(path.join(mini, 'pages', 'referral', 'statement.wxml'), 'utf8');
rec('statement.wxml 含 {{st.taxTextNegative}}', 'grep', src.indexOf('{{st.taxTextNegative}}') >= 0);
rec('statement.wxml 含 {{st.payableText}}', 'grep', src.indexOf('{{st.payableText}}') >= 0);
rec('statement.wxml 含 {{item.amountText}}', 'grep', src.indexOf('{{item.amountText}}') >= 0);
rec('statement.wxml 含 {{item.reasonText}}', 'grep', src.indexOf('{{item.reasonText}}') >= 0);
rec('statement.wxml 不含 .slice(', 'grep', src.indexOf('.slice(') < 0);
rec('statement.wxml 正文不含 -{{ 写死负号', 'grep', src.replace(/="[^"]*"/g, '=""').indexOf('-{{') < 0);
rec('statement.wxml 不含金额字面量 ¥数字', 'regex', !/[¥￥]\s*\d/.test(src));
rec('statement.wxml 7 天提示', 'grep', src.indexOf('7 天内未处理将视为确认') >= 0);
const rw = fs.readFileSync(path.join(mini, 'pages', 'referral', 'rewards.wxml'), 'utf8');
rec('rewards.wxml 三金额绑定', 'grep', [rw.indexOf('{{summary.settled}}') >= 0, rw.indexOf('{{summary.pending}}') >= 0, rw.indexOf('{{summary.deferred}}') >= 0]);
rec('rewards.wxml 三步绑定', 'grep', [rw.indexOf('{{step.stepNo}}') >= 0, rw.indexOf('{{step.formula}}') >= 0, rw.indexOf('{{step.text}}') >= 0]);
rec('rewards.wxml 不含 .slice( / Math.', 'grep', [rw.indexOf('.slice(') < 0, rw.indexOf('Math.') < 0]);
rec('rewards.wxml 正文不含 -{{ 写死负号', 'grep', rw.replace(/="[^"]*"/g, '=""').indexOf('-{{') < 0);
rec('rewards.wxml 不含金额字面量 ¥数字', 'regex', !/[¥￥]\s*\d/.test(rw));
fs.writeFileSync(path.join(outDir, 'template-summary.json'), JSON.stringify({ ok: true, cases: cases }, null, 2) + '\n', 'utf8');
console.log('OK: 模板静态断言写入 delivery-evidence/template-summary.json，共 ' + cases.length + ' 条');
