// 证据采集：不依赖微信开发者工具，直接跑纯函数与页面视图模型，把真实输出写到 delivery-evidence/。
// 用法：node tools/capture-evidence.js（先 npx tsc --outDir dist-evidence ... 输出到 dist-evidence/，见 README）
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

const dist = path.join(root, 'dist-evidence', 'miniprogram');
const money = require(path.join(dist, 'utils', 'money.js'));
const format = require(path.join(dist, 'utils', 'format.js'));
const dispute = require(path.join(dist, 'utils', 'dispute.js'));
const invoice = require(path.join(dist, 'utils', 'invoice.js'));
const view = require(path.join(dist, 'utils', 'view.js'));
const mock = require(path.join(dist, 'mock', 'referral-mock.js'));

// ── 1. 纯函数：分 → 元 ──
for (const cents of [0, 1, 99, 100, 123456, -54000]) {
  rec('formatYuan(' + cents + ')', "require('./dist-evidence/miniprogram/utils/money').formatYuan(" + cents + ')', money.formatYuan(cents));
}
rec('formatStepFactor(1200)', "format.formatStepFactor(1200)", format.formatStepFactor(1200));
rec('formatRate(600)', "format.formatRate(600)", format.formatRate(600));
rec('formatMilli(800)', "format.formatMilli(800)", format.formatMilli(800));
rec('formatMilli(1000)', "format.formatMilli(1000)", format.formatMilli(1000));
rec('formatMilli(1500)', "format.formatMilli(1500)", format.formatMilli(1500));
rec('formatYuan(1.5) 非整数分应报错', "money.formatYuan(1.5)", (function () { try { money.formatYuan(1.5); return 'NO_THROW'; } catch (e) { return e.message; } })());

// ── 2. 异议校验 / 发票校验 ──
rec('validateDispute(空类型+空说明)', "dispute.validateDispute('', '')", dispute.validateDispute('', ''));
rec('validateDispute(选了类型但只有空格)', "dispute.validateDispute('amount', '   ')", dispute.validateDispute('amount', '   '));
rec('validateDispute(0 字)', "dispute.validateDispute('other', '')", dispute.validateDispute('other', ''));
rec('validateDispute(4 字)', "dispute.validateDispute('other', '算错了啊')", dispute.validateDispute('other', '算错了啊'));
rec('validateDispute(5 字)', "dispute.validateDispute('other', '金额算错了')", dispute.validateDispute('other', '金额算错了') || 'OK(空串=可提交)');
rec('validateInvoiceFile(pdf,10485760B)', "invoice.validateInvoiceFile({name:'a.pdf',size:10485760})", invoice.validateInvoiceFile({ name: 'a.pdf', size: 10485760, type: 'application/pdf' }));
rec('validateInvoiceFile(pdf,10485761B)', "invoice.validateInvoiceFile({name:'a.pdf',size:10485761})", invoice.validateInvoiceFile({ name: 'a.pdf', size: 10485761, type: 'application/pdf' }));
rec('validateInvoiceFile(png)', "invoice.validateInvoiceFile({name:'a.png',size:1024})", invoice.validateInvoiceFile({ name: 'a.png', size: 1024, type: 'image/png' }));
rec('validateInvoiceFile(jpg,1MB)', "invoice.validateInvoiceFile({name:'a.jpg',size:1048576})", invoice.validateInvoiceFile({ name: 'a.jpg', size: 1048576, type: 'image/jpeg' }));
rec('validateInvoiceFile(0B)', "invoice.validateInvoiceFile({name:'a.pdf',size:0})", invoice.validateInvoiceFile({ name: 'a.pdf', size: 0, type: 'application/pdf' }));

// ── 3. 奖励页视图模型（mock → toSummaryView / toRewardRow）──
const rewards = mock.REWARDS_MOCK.pending;
rec('toSummaryView(pending) 三金额', "view.toSummaryView(REWARDS_MOCK.pending.summary)", view.toSummaryView(rewards.summary));
const rowFn = function (s) { return s.value_kind === 'cents' ? money.formatYuan(s.value) : format.formatStepFactor(s.value); };
const rows = rewards.items.map(function (it) { return view.toRewardRow(it, rowFn); });
rec('rows.length', 'rows.length', rows.length);
rec('row[0] 五字段', "toRewardRow(items[0])", { customer_name: rows[0].customer_name, convertedText: rows[0].convertedText, rule_version: rows[0].rule_version, amountText: rows[0].amountText, status_text: rows[0].status_text });
rec('row[1] 积分行', "toRewardRow(items[1]).pointsText", rows[1].pointsText);
rec('row[4] 负数冲回行', "toRewardRow(items[4])", { amountText: rows[4].amountText, isNegative: rows[4].isNegative, reverse_reason: rows[4].reverse_reason, status_text: rows[4].status_text });
const rr3 = rows.filter(function (r) { return r.id === 'rr-0003'; })[0];
rec('rr-0003 calc_trace 三步', "toRewardRow(items[2]).steps.map(s => [s.stepNo, s.formula, s.valueText])", rr3.steps.map(function (s) { return [s.stepNo, s.formula, s.valueText]; }));

// ── 4. 结算单视图模型（四种情况）──
const keys = ['pending', 'confirmed', 'paid', 'reversed'];
for (const key of keys) {
  const st = mock.STATEMENTS_MOCK[key];
  const v = view.toStatementView(st);
  rec('statement(' + key + ')', 'view.toStatementView(STATEMENTS_MOCK.' + key + ')', {
    status: v.statusText, pending: v.pending, periodText: v.periodText, carryText: v.carryText,
    taxText: v.taxText, taxTextNegative: v.taxTextNegative, payableText: v.payableText, tail4: v.bank_account_tail4,
    negLines: v.linesView.filter(function (l) { return l.isNegative; }).map(function (l) { return [l.amountText, l.reasonText]; }),
  });
}

fs.writeFileSync(path.join(outDir, 'run-summary.json'), JSON.stringify({ node: process.version, ok: true, cases: lines }, null, 2) + '\n', 'utf8');
console.log('OK: 证据写入 delivery-evidence/run-summary.json，共 ' + lines.length + ' 条');
