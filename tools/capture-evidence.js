// 证据采集：不依赖微信开发者工具，直接跑纯函数与页面逻辑，把真实输出写到 delivery-evidence/。
// 用法：node tools/capture-evidence.js（先 npx tsc 输出到 dist-evidence/，见 README 复现命令）
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, 'delivery-evidence');
fs.mkdirSync(outDir, { recursive: true });

const lines = [];
function rec(name, command, actual) {
  lines.push({ case: name, command: command, actual: actual });
  console.log('[evidence] ' + name + ' => ' + JSON.stringify(actual));
}

const money = require(path.join(root, 'dist-evidence', 'miniprogram', 'utils', 'money.js'));
const format = require(path.join(root, 'dist-evidence', 'miniprogram', 'utils', 'format.js'));
const dispute = require(path.join(root, 'dist-evidence', 'miniprogram', 'utils', 'dispute.js'));
const invoice = require(path.join(root, 'dist-evidence', 'miniprogram', 'utils', 'invoice.js'));

for (const cents of [0, 1, 99, 100, 123456, -54000]) {
  rec('formatYuan(' + cents + ')', "node -e require('./dist-evidence/miniprogram/utils/money').formatYuan(" + cents + ')', money.formatYuan(cents));
}
rec('formatStepFactor(1200)', "require('./dist-evidence/miniprogram/utils/format').formatStepFactor(1200)", format.formatStepFactor(1200));
rec('formatRate(600)', "require('./dist-evidence/miniprogram/utils/format').formatRate(600)", format.formatRate(600));
rec('validateDispute(空类型+空说明)', "require('./dist-evidence/miniprogram/utils/dispute').validateDispute('', '')", dispute.validateDispute('', ''));
rec('validateDispute(选了类型但只有空格)', "validateDispute('amount', '   ')", dispute.validateDispute('amount', '   '));
rec('validateInvoiceFile(pdf,10485760B)', "require('./dist-evidence/miniprogram/utils/invoice').validateInvoiceFile({name:'a.pdf',size:10485760,type:'application/pdf'})", invoice.validateInvoiceFile({ name: 'a.pdf', size: 10485760, type: 'application/pdf' }));
rec('validateInvoiceFile(pdf,10485761B)', "validateInvoiceFile({name:'a.pdf',size:10485761})", invoice.validateInvoiceFile({ name: 'a.pdf', size: 10485761, type: 'application/pdf' }));
rec('validateInvoiceFile(png)', "validateInvoiceFile({name:'a.png',size:1024,type:'image/png'})", invoice.validateInvoiceFile({ name: 'a.png', size: 1024, type: 'image/png' }));

rec('formatYuan(175000)', "require('./dist-evidence/miniprogram/utils/money').formatYuan(175000)", money.formatYuan(175000));
rec('formatYuan(88000)', "require('./dist-evidence/miniprogram/utils/money').formatYuan(88000)", money.formatYuan(88000));
rec('formatYuan(78600)', "require('./dist-evidence/miniprogram/utils/money').formatYuan(78600)", money.formatYuan(78600));
rec('formatYuan(6400)', "require('./dist-evidence/miniprogram/utils/money').formatYuan(6400)", money.formatYuan(6400));
rec('formatYuan(167600)', "require('./dist-evidence/miniprogram/utils/money').formatYuan(167600)", money.formatYuan(167600));
rec('formatYuan(-88000)', "require('./dist-evidence/miniprogram/utils/money').formatYuan(-88000)", money.formatYuan(-88000));
rec('formatYuan(1.5) 非整数分应报错', "require('./dist-evidence/miniprogram/utils/money').formatYuan(1.5)", (function () { try { money.formatYuan(1.5); return 'NO_THROW'; } catch (e) { return e.message; } })());
rec('formatMilli(800)', "require('./dist-evidence/miniprogram/utils/format').formatMilli(800)", format.formatMilli(800));
rec('formatMilli(1000)', "formatMilli(1000)", format.formatMilli(1000));
rec('formatMilli(1500)', "formatMilli(1500)", format.formatMilli(1500));
rec('validateDispute(0 字)', "validateDispute('other', '')", dispute.validateDispute('other', ''));
rec('validateDispute(4 字)', "validateDispute('other', '算错了啊')", dispute.validateDispute('other', '算错了啊'));
rec('validateDispute(5 字)', "validateDispute('other', '金额算错了')", dispute.validateDispute('other', '金额算错了') || 'OK(空串=可提交)');
rec('validateInvoiceFile(jpg,1MB)', "validateInvoiceFile({name:'a.jpg',size:1048576,type:'image/jpeg'})", invoice.validateInvoiceFile({ name: 'a.jpg', size: 1048576, type: 'image/jpeg' }));
rec('validateInvoiceFile(0B)', "validateInvoiceFile({name:'a.pdf',size:0})", invoice.validateInvoiceFile({ name: 'a.pdf', size: 0, type: 'application/pdf' }));

fs.writeFileSync(path.join(outDir, 'run-summary.json'), JSON.stringify({ node: process.version, ok: true, cases: lines }, null, 2) + '\n', 'utf8');
console.log('OK: 证据写入 delivery-evidence/run-summary.json，共 ' + lines.length + ' 条');