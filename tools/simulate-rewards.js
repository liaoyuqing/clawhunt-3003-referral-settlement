// 奖励页视图模型实测：同 simulate-pages.js 的加载方式，但入口是 pages/referral/rewards.ts，
// 真实执行 onLoad / onToggleTrace，断言 setData 写出的三金额、明细五字段与 calc_trace 三步。
const fs = require('fs');
const path = require('path');
const ts = require('typescript');
const root = path.resolve(__dirname, '..');
const mini = path.join(root, 'miniprogram');
const outDir = path.join(root, 'delivery-evidence');
const cases = [];
function rec(name, expected, actual) {
  const ok = JSON.stringify(expected) === JSON.stringify(actual);
  cases.push({ case: name, expected: expected, actual: actual, ok: ok });
  console.log('[rewards] ' + name + ' => ' + JSON.stringify(actual) + ' (' + (ok ? 'OK' : 'MISMATCH') + ')');
}
const captured = { pages: [] };
const wxStub = new Proxy({}, { get: function () { return function () {}; } });
const cache = {};
function loadTs(absPath) {
  const id = absPath.replace(/\\/g, '/');
  if (cache[id]) return cache[id].exports;
  const src = fs.readFileSync(absPath, 'utf8');
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, esModuleInterop: true } }).outputText;
  const mod = { exports: {} };
  cache[id] = mod;
  const requireLocal = function (spec) {
    const target = path.resolve(path.dirname(absPath), spec + (path.extname(spec) ? '' : '.ts'));
    return loadTs(target);
  };
  const fn = new Function('module', 'exports', 'require', 'Page', 'Component', 'App', 'wx', js);
  fn(mod, mod.exports, requireLocal, function (o) { captured.pages.push(o); }, function () {}, function () {}, wxStub);
  return mod.exports;
}
function cloneValue(v) {
  return v === null || typeof v !== 'object' ? v : JSON.parse(JSON.stringify(v));
}
function makePage(opts) {
  const page = { data: JSON.parse(JSON.stringify(opts.data || {})) };
  page.setData = function (patch) { Object.keys(patch).forEach(function (k) { page.data[k] = cloneValue(patch[k]); }); };
  Object.keys(opts).forEach(function (k) { if (typeof opts[k] === 'function') page[k] = opts[k].bind(page); });
  return page;
}
function flush() { return new Promise(function (r) { setTimeout(r, 0); }); }
(async function main() {
  loadTs(path.join(mini, 'pages', 'referral', 'rewards.ts'));
  const opts = captured.pages[captured.pages.length - 1];
  const page = makePage(opts);
  page.onLoad({ scenario: 'A' });
  await flush();
  const s = page.data.summary;
  rec('rewards onLoad(A) 三金额', ['¥1,280.00', '¥2,280.00', '¥630.00'], [s.settled, s.pending, s.deferred]);
  rec('rewards onLoad(A) 接口原值（整数分）', ['128000', '228000', '63000'], [s.settledRaw, s.pendingRaw, s.deferredRaw]);
  rec('rewards onLoad(A) 明细条数', 5, page.data.rows.length);
  const r0 = page.data.rows[0];
  rec('rows[0] 五字段', ['Bramble Foods 供应链（虚构）', '2026-11-18 14:20', 'R-2026.09', '¥1,280.00', '已结算'], [r0.customer_name, r0.convertedText, r0.rule_version, r0.amountText, r0.status_text]);
  const r1 = page.data.rows[1];
  rec('rows[1] 积分行', '480 积分', r1.pointsText);
  const r4 = page.data.rows[4];
  rec('rows[4] 负数冲回行', ['-¥540.00', true, '客户在 7 天内退款'], [r4.amountText, r4.isNegative, r4.reverse_reason]);
  rec('展开前 expandedId', '', page.data.expandedId);
  page.onToggleTrace({ currentTarget: { dataset: { id: 'rr-0003' } } });
  rec('点击 rr-0003 后 expandedId', 'rr-0003', page.data.expandedId);
  const steps = page.data.rows[2].steps;
  rec('rr-0003 三步 [label, valueText, text]',
    [['首笔实收 × 比例', '¥45,500.00'], ['阶梯系数', '×1.2'], ['封顶规则', '¥3,000.00']],
    steps.map(function (x) { return [x.formula, x.valueText]; }));
  rec('rr-0003 三步序号与标题', [[1, '第 1 步 · 首笔实收'], [2, '第 2 步 · 阶梯系数'], [3, '第 3 步 · 封顶']], steps.map(function (x) { return [x.stepNo, x.label]; }));
  rec('rr-0003 三步通俗说明含企业名与比例', [true, true, true],
    [steps[0].text.indexOf('Aurora Trading') >= 0, steps[1].text.indexOf('1.2') >= 0, steps[2].text.indexOf('封顶') >= 0]);
  page.onToggleTrace({ currentTarget: { dataset: { id: 'rr-0003' } } });
  rec('再次点击收起 expandedId', '', page.data.expandedId);
  const allOk = cases.every(function (c) { return c.ok; });
  fs.writeFileSync(path.join(outDir, 'rewards-sim.json'), JSON.stringify({ ok: allOk, cases: cases }, null, 2) + '\n', 'utf8');
  console.log('OK: 奖励页实测写入 delivery-evidence/rewards-sim.json，共 ' + cases.length + ' 条，全部一致=' + allOk);
})().catch(function (e) { console.error(e); process.exit(1); });
