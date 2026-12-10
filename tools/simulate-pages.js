// 页面逻辑实测：用 TypeScript 编译器 API 把页面 .ts（含 import）转成 CommonJS，
// 再用一个最小的模块加载器在 Node 里跑真实的 onLoad / onSubmitDispute / applyInvoiceFile，
// 断言 setData 写出的视图模型。不依赖微信开发者工具与模板渲染。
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
  console.log('[page] ' + name + ' => ' + JSON.stringify(actual) + ' (' + (ok ? 'OK' : 'MISMATCH') + ')');
}
const captured = { pages: [], wx: [] };
const wxStub = new Proxy({}, { get: function () { return function (a) { captured.wx.push(a); }; } });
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
function makePage(opts) {
  const page = { data: JSON.parse(JSON.stringify(opts.data || {})) };
  page.setData = function (patch) { Object.keys(patch).forEach(function (k) { page.data[k] = patch[k]; }); };
  Object.keys(opts).forEach(function (k) { if (typeof opts[k] === 'function') page[k] = opts[k].bind(page); });
  return page;
}
function flush() { return new Promise(function (r) { setTimeout(r, 0); }); }
(async function main() {
  loadTs(path.join(mini, 'pages', 'referral', 'statement.ts'));
  const opts = captured.pages[captured.pages.length - 1];
  for (const scenario of ['A', 'B', 'C', 'D']) {
    const page = makePage(opts);
    page.onLoad({ scenario: scenario });
    await flush();
    const st = page.data.st;
    rec('statement onLoad(' + scenario + ') tax_cents', scenario === 'D' ? -7200 : -6400, st.tax_cents);
    rec('statement onLoad(' + scenario + ') taxText', scenario === 'D' ? '-¥72.00' : '-¥64.00', st.taxText);
    rec('statement onLoad(' + scenario + ') taxTextNegative', scenario === 'D' ? '-¥72.00' : '-¥64.00', st.taxTextNegative);
    rec('statement onLoad(' + scenario + ') payableText', scenario === 'D' ? '¥788.00' : '¥1,676.00', st.payableText);
    rec('statement onLoad(' + scenario + ') statusText', { A: '待确认', B: '已确认', C: '已付款', D: '待确认' }[scenario], st.statusText);
    rec('statement onLoad(' + scenario + ') pending', scenario === 'A' || scenario === 'D', st.pending);
    rec('statement onLoad(' + scenario + ') 负数行[right, reason]',
      scenario === 'D'
        ? [['-¥540.00', '冲回原因：客户在 7 天内退款'], ['-¥880.00', '冲回原因：重复推荐被驳回']]
        : [['-¥540.00', '冲回原因：客户在 7 天内退款']],
      st.linesView.filter(function (l) { return l.isNegative; }).map(function (l) { return [l.amountText, l.reasonText]; }));
  }
  const page = makePage(opts);
  page.onLoad({ scenario: 'A' });
  await flush();
  page.openDispute();
  page.onSubmitDispute();
  await flush();
  rec('未填说明调用 onSubmitDispute[弹层仍开, 错误提示]', [true, '请填写异议说明'], [page.data.disputeVisible, page.data.disputeError]);
  const f = page.applyInvoiceFile({ name: 'a.pdf', size: 10485761, type: 'application/pdf' });
  rec('超大发票 applyInvoiceFile', [false, '文件超过 10MB 上限，请压缩后再上传'], [f, page.data.invoiceError]);
  const g = page.applyInvoiceFile({ name: 'a.png', size: 1024, type: 'image/png' });
  rec('错类型发票 applyInvoiceFile', [false, '只支持 PDF 或 JPG 格式，当前是 .png 文件'], [g, page.data.invoiceError]);
  const ok = page.applyInvoiceFile({ name: 'ok.jpg', size: 1048576, type: 'image/jpeg' });
  rec('合法发票 applyInvoiceFile[返回值, 提示]', [true, '已选择：ok.jpg'], [ok, page.data.invoiceOk]);
  const allOk = cases.every(function (c) { return c.ok; });
  fs.writeFileSync(path.join(outDir, 'page-sim.json'), JSON.stringify({ ok: allOk, cases: cases }, null, 2) + '\n', 'utf8');
  console.log('OK: 页面逻辑实测写入 delivery-evidence/page-sim.json，共 ' + cases.length + ' 条，全部一致=' + allOk);
})().catch(function (e) { console.error(e); process.exit(1); });
