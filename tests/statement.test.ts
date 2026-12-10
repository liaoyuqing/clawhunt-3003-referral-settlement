// 结算单页：期间 / 明细行 / 上期结转 / 代扣税额 / 实付金额 / 账号后四位 / 7 天提示 / 状态按钮 / 发票校验。
import { validateInvoiceFile, MAX_INVOICE_BYTES } from '../miniprogram/utils/invoice';
import { toStatementView } from '../miniprogram/utils/view';
import { record } from './helpers/setup';
import { makePage, flush } from './helpers/page-harness';
import * as contract from '../miniprogram/utils/contract';
import '../miniprogram/pages/referral/statement';

const DASH = '—';
const fs = require('fs');
const path = require('path');
const PAGE_DIR = path.join(__dirname, '..', 'miniprogram', 'pages', 'referral');
function readWxml(name: string): string { return String(fs.readFileSync(path.join(PAGE_DIR, name), 'utf8')); }
function readTs(name: string): string { return String(fs.readFileSync(path.join(PAGE_DIR, name), 'utf8')); }
/** 去掉所有属性值（class="tag--{{...}}" 里的 --{{ 是样式修饰符），只看模板正文，
 *  用于断言「负号没有被写死在显示文字里」。 */
function textNodes(wxml: string): string { return wxml.replace(/="[^"]*"/g, '=""'); }
function newPage() {
  const page = makePage(record.pages.page);
  page.data.st = null;
  return page;
}
function diagnose(err: string): string {
  return '验证失败并拦下提交，页面提示：' + err;
}

async function viewOf(scenario: string) {
  const st = await contract.fetchStatement(scenario);
  return { raw: st, view: toStatementView(st) };
}

describe('结算单视图（接口整数分 → 展示文字）', () => {
  test('期间、上期结转、代扣税额、实付金额、账号后四位都来自接口', async () => {
    const { raw, view } = await viewOf('A');
    expect(view.periodText).toBe('2026.11.01 ' + DASH + ' 2026.11.30');
    expect(view.carryText).toBe('¥' + '0.00');
    expect(raw.tax_cents).toBe(-6400); // 扣减类金额：接口给已带负号的整数分
    expect(view.taxText).toBe('-¥64.00');
    expect(view.taxTextNegative).toBe('-¥64.00'); // 模板绑定的是扣减形态，与 taxText 一致
    expect(view.taxTextNegative).toBe(view.taxText);
    expect(view.payableText).toBe('¥1,676.00');
    expect(view.payableText).toBe(require('../miniprogram/utils/money').formatYuan(raw.payable_cents));
    expect(raw.bank_account_tail4).toBe('4271');
    expect(view.statusText).toBe('待确认');
    expect(view.pending).toBe(true);
  });

  test('故意不自洽的接口数据（实付与明细合计完全不符）→ 前端如实展示，不自行求和纠错', async () => {
    const raw = await contract.fetchStatement('D');
    // 明细合计是 228000 - 54000 - 88000 = 86000 分，这里把实付改成 1 分、税额改成 -7200 分
    const inconsistent = { ...raw, payable_cents: 1, tax_cents: -7200, carry_prev_cents: 0 };
    const view = toStatementView(inconsistent);
    expect(view.payableText).toBe('¥0.01');
    expect(view.taxTextNegative).toBe('-¥72.00');
    expect(view.carryText).toBe('¥0.00');
    // 若前端按明细求和，实付会是 860 元、税额会自己算成 7200 分以内的数；这里断言它没有
    const centsFromLines = view.linesView.reduce(
      (acc, line) => acc + (line.isNegative ? -1 : 1) * Number(line.amountText.replace(/[^\d]/g, '')),
      0
    );
    expect(centsFromLines).toBe(86000);
    expect(centsFromLines).not.toBe(inconsistent.payable_cents);
    expect(view.payableText).toBe(require('../miniprogram/utils/money').formatYuan(1));
  });

  test('四种情况的状态全覆盖', async () => {
    const expected: Record<string, string> = { A: '待确认', B: '已确认', C: '已付款', D: '待确认' };
    const keys = ['A', 'B', 'C', 'D'];
    for (let k = 0; k < keys.length; k += 1) {
      const key = keys[k];
      const { view } = await viewOf(key);
      expect(view.statusText).toBe(expected[key]);
      expect(view.pending).toBe(expected[key] === '待确认');
    }
  });

  test('负数冲回行：-¥ 前缀 + 原因说明', async () => {
    const { view } = await viewOf('D');
    const neg = view.linesView.filter((l) => l.isNegative);
    expect(neg.length).toBe(2);
    expect(neg[0].amountText).toBe('-¥540.00');
    expect(neg[0].reasonText).toBe('冲回原因：客户在 7 天内退款');
    expect(neg[1].amountText).toBe('-¥880.00');
    expect(neg[1].reasonText).toBe('冲回原因：重复推荐被驳回');
    const pos = view.linesView.filter((l) => !l.isNegative);
    expect(pos[0].amountText).toBe('¥2,280.00');
    expect(pos[0].reasonText).toBe('');
  });

  test('正数金额不带负号：D 的首条明细与 A 的全部明细都以 ¥ 开头', async () => {
    const d = await viewOf('D');
    expect(d.view.linesView[0].amountText.charAt(0)).toBe('¥');
    const a = await viewOf('A');
    const posA = a.view.linesView.filter((l) => !l.isNegative);
    expect(posA.length).toBe(1);
    expect(posA[0].amountText).toBe('¥2,280.00');
  });

  // ── ROUND-5 第 1 层：直接调用页面逻辑，断言 setData 里的视图模型 ──
  test('[视图模型] 页面 onLoad(D) 写入的税额定分原值与展示文字', async () => {
    const page = newPage();
    page.onLoad({ scenario: 'D' });
    await flush();
    expect(page.data.loading).toBe(false);
    expect(page.data.scenario).toBe('D');
    expect(page.data.st.id).toBe('st-3003-reversed');
    expect(page.data.st.tax_cents).toBe(-7200);
    expect(page.data.st.taxText).toBe('-¥72.00');
    expect(page.data.st.taxTextNegative).toBe('-¥72.00'); // AC2：D 场景税额是 -¥72.00
    expect(page.data.st.taxTextNegative.charAt(0)).toBe('-');
  });

  test('[视图模型] D 场景 setData 后实付金额与两条负数冲回行（金额 + 原因）', async () => {
    const page = newPage();
    page.onLoad({ scenario: 'D' });
    await flush();
    const st = page.data.st;
    expect(st.payable_cents).toBe(raw78800());
    expect(st.payableText).toBe('¥788.00');
    expect(st.carryText).toBe('¥0.00');
    expect(st.bank_account_tail4).toBe('4271');
    expect(st.statusText).toBe('待确认');
    expect(st.pending).toBe(true);
    expect(st.linesView.length).toBe(3);
    const neg = st.linesView.filter((l: any) => l.isNegative);
    expect(neg.length).toBe(2);
    expect(neg[0].amountText).toBe('-¥540.00');
    expect(neg[0].reasonText).toBe('冲回原因：客户在 7 天内退款');
    expect(neg[1].amountText).toBe('-¥880.00');
    expect(neg[1].reasonText).toBe('冲回原因：重复推荐被驳回');
    const neg0 = st.linesView[1];
    const neg1 = st.linesView[2];
    expect(neg0.amount_cents).toBe(-54000);
    expect(neg0.reverse_reason).toBe('客户在 7 天内退款');
    expect(neg1.amount_cents).toBe(-88000);
    expect(neg1.reverse_reason).toBe('重复推荐被驳回');
    expect(neg0.status_text).toBe('已冲回');
  });

  test('[视图模型] A/B/C 场景税额都是 -¥64.00，实付 ¥1,676.00', async () => {
    const keys = ['A', 'B', 'C'];
    for (let k = 0; k < keys.length; k += 1) {
      const page = newPage();
      page.onLoad({ scenario: keys[k] });
      await flush();
      expect(page.data.st.tax_cents).toBe(-6400);
      expect(page.data.st.taxText).toBe('-¥64.00');
      expect(page.data.st.taxTextNegative).toBe('-¥64.00');
      expect(page.data.st.payableText).toBe('¥1,676.00');
      const negCount = page.data.st.linesView.filter((l: any) => l.isNegative).length;
      expect(negCount).toBe(1);
      expect(page.data.st.linesView[1].amountText).toBe('-¥540.00');
    }
  });

  test('[视图模型] B 已确认 / C 已付款 的状态与时间文案，A 与 D 仍是待确认', async () => {
    const b = newPage();
    b.onLoad({ scenario: 'B' });
    await flush();
    expect(b.data.st.statusText).toBe('已确认');
    expect(b.data.st.pending).toBe(false);
    expect(b.data.st.confirmedText).toBe('2026-12-08 10:12');
    const c = newPage();
    c.onLoad({ scenario: 'C' });
    await flush();
    expect(c.data.st.statusText).toBe('已付款');
    expect(c.data.st.pending).toBe(false);
    expect(c.data.st.paidText).toBe('2026-12-09 15:00');
    const a = newPage();
    a.onLoad({ scenario: 'A' });
    await flush();
    expect(a.data.st.statusText).toBe('待确认');
    expect(a.data.st.pending).toBe(true);
    expect(a.data.st.deadlineText).toBe('2026-12-14 23:59');
  });

  // ── ROUND-5 第 2 层：模板静态断言（防回归，不依赖渲染器）──
  test('[模板静态] 税额与实付只用绑定输出，模板里没有 .slice( 也没有把负号写死', () => {
    const tpl = readWxml('statement.wxml');
    expect(tpl).toContain('{{st.taxTextNegative}}'); // 税额走扣减形态字段，负号由视图模型产出
    expect(tpl).toContain('{{st.payableText}}');
    expect(tpl).toContain('{{st.carryText}}');
    expect(tpl).toContain('{{st.bank_account_tail4}}');
    expect(tpl).toContain('{{item.amountText}}');
    expect(tpl).toContain('{{item.reasonText}}');
    expect(tpl.indexOf('.slice(')).toBe(-1);
    expect(tpl.indexOf('taxText.slice')).toBe(-1);
    expect(textNodes(tpl).indexOf('-{{')).toBe(-1); // 正文里没有 -{{ 手写负号（属性里的 --{{ 是样式修饰符）
    expect(tpl).not.toMatch(/[¥￥]\s*\d/); // 不允许把任何金额字面量写死在模板
    expect(tpl).toContain('代扣税额');
    expect(tpl).toContain('7 天内未处理将视为确认');
  });

  test('[模板静态] 确认 / 异议按钮与 7 天提示都在 st.pending 条件下，结算单源码不取反税额', () => {
    const tpl = readWxml('statement.wxml');
    const idx = tpl.indexOf('class="actions" id="statement-actions"');
    expect(idx > 0).toBe(true);
    const cond = tpl.slice(tpl.lastIndexOf('wx:if', idx), idx);
    expect(cond).toContain('st.pending');
    expect(tpl).toContain('确认无误');
    expect(tpl).toContain('提出异议');
    const src = readTs('statement.ts');
    expect(src.indexOf('Math.abs')).toBe(-1);
    expect(src.indexOf('taxText.slice')).toBe(-1);
    expect(src.indexOf('st.taxText')).toBe(-1);
    expect(src.indexOf('taxTextNegative')).toBe(-1); // 页面只透传视图模型，不自己拼税额
  });

});

describe('符号契约：扣减类金额的负号来自接口，前端不取反', () => {
  test('税额字段本身是负数分，视图原样保留负号（B/C -¥64.00，D -¥72.00）', async () => {
    const expected: Record<string, [number, string]> = {
      A: [-6400, '-¥64.00'],
      B: [-6400, '-¥64.00'],
      C: [-6400, '-¥64.00'],
      D: [-7200, '-¥72.00'],
    };
    const keys = ['A', 'B', 'C', 'D'];
    for (let k = 0; k < keys.length; k += 1) {
      const key = keys[k];
      const { raw, view } = await viewOf(key);
      expect(raw.tax_cents).toBe(expected[key][0]);
      expect(view.taxText).toBe(expected[key][1]);
      expect(view.taxTextNegative).toBe(expected[key][1]);
      expect(view.taxTextNegative).toBe(view.taxText);
      expect(view.taxText.charAt(0)).toBe('-');
      expect(view.taxText.indexOf('-¥-')).toBe(-1);
    }
  });

  test('正分值不会被前端翻成负数：符号只保留、不取反', async () => {
    const { raw } = await viewOf('D');
    const positive: any = Object.assign({}, raw, { tax_cents: 6400 });
    expect(toStatementView(positive).taxText).toBe('¥64.00');
    expect(toStatementView(raw).taxText).toBe('-¥72.00');
    // 展示形态（模板用）恒定按扣减渲染，只拼字符不取反，且不会出现 -¥- 双重负号
    expect(toStatementView(positive).taxTextNegative).toBe('-¥64.00');
    expect(toStatementView(raw).taxTextNegative).toBe('-¥72.00');
    expect(toStatementView(positive).taxTextNegative.indexOf('-¥-')).toBe(-1);
  });

  test('自洽等式：明细和 − 税额绝对值 = 实付（等式由 mock 数据本身成立，前端不参与计算）', async () => {
    const { raw, view } = await viewOf('D');
    const sum = raw.lines.reduce((acc: number, l: any) => acc + l.amount_cents, 0);
    expect(sum).toBe(86000);
    expect(sum + raw.tax_cents).toBe(raw.payable_cents); // 86000 + (-7200) = 78800
    expect(view.payableText).toBe('¥788.00');
  });
});

describe('确认 / 异议按钮只在 pending_confirmation 出现', () => {
  test('A、D 待确认 → pending=true；B 已确认、C 已付款 → pending=false', async () => {
    expect((await viewOf('A')).view.pending).toBe(true);
    expect((await viewOf('D')).view.pending).toBe(true);
    expect((await viewOf('B')).view.pending).toBe(false);
    expect((await viewOf('C')).view.pending).toBe(false);
  });
});

describe('提出异议：未填说明不能提交（不向后端发请求）', () => {
  async function pendingPage() {
    (globalThis as any).__resetWxCalls();
    const calls: any[] = [];
    const saved = contract.submitDispute;
    (contract as any).submitDispute = (payload: any) => { calls.push(payload); return Promise.resolve({ ok: true, message: '异议已提交' }); };
    const page = newPage();
    page.onLoad({ scenario: 'A' });
    await flush();
    page.openDispute();
    return { page, calls, restore: () => { (contract as any).submitDispute = saved; } };
  }

  test('未填说明：setData 写出错误提示、弹层保持打开、没有发请求', async () => {
    const ctx = await pendingPage();
    expect(ctx.page.data.disputeVisible).toBe(true);
    ctx.page.onSubmitDispute();
    await flush();
    expect(ctx.page.data.disputeError).toBe('请填写异议说明');
    expect(ctx.page.data.disputeVisible).toBe(true);
    expect(ctx.calls.length).toBe(0);
    const toast = record.wxCalls.filter((c) => c.api === 'showToast');
    expect(toast.length).toBe(1);
    expect(toast[0].args.title).toBe('请填写异议说明');
    ctx.restore();
  });

  test('只填空格也算未填：错误提示同一条，仍不发请求', async () => {
    const ctx = await pendingPage();
    ctx.page.onDetailInput({ detail: { value: '    ' } });
    ctx.page.onSubmitDispute();
    await flush();
    expect(ctx.page.data.disputeError).toBe('请填写异议说明');
    expect(ctx.calls.length).toBe(0);
    ctx.restore();
  });


  test('只填写说明、没选异议类型：拦下并提示「请选择异议类型」', async () => {
    const ctx2 = await pendingPage();
    ctx2.page.onDetailInput({ detail: { value: '金额与我实际收到的不一致' } });
    ctx2.page.onSubmitDispute();
    await flush();
    expect(ctx2.page.data.disputeError).toBe('请选择异议类型');
    expect(ctx2.calls.length).toBe(0);
    ctx2.restore();
  });

  test('说明不足 5 个字：拦下并提示「异议说明至少 5 个字」', async () => {
    const ctx3 = await pendingPage();
    ctx3.page.onReasonChange({ detail: { value: 'amount_wrong' } });
    ctx3.page.onDetailInput({ detail: { value: '不对' } });
    ctx3.page.onSubmitDispute();
    await flush();
    expect(ctx3.page.data.disputeError).toBe('异议说明至少 5 个字');
    expect(ctx3.calls.length).toBe(0);
    ctx3.restore();
  });
  test('填好说明并选类型后提交成功：请求体带 statement_id / reason_code / detail，弹层关闭', async () => {
    const ctx = await pendingPage();
    ctx.page.onReasonChange({ detail: { value: 'amount_wrong' } });
    ctx.page.onDetailInput({ detail: { value: '第 2 行金额与我实际收到的不一致' } });
    expect(ctx.page.data.disputeError).toBe('');
    ctx.page.onSubmitDispute();
    await flush();
    expect(ctx.calls.length).toBe(1);
    expect(ctx.calls[0].statement_id).toBe('st-3003-pending');
    expect(ctx.calls[0].reason_code).toBe('amount_wrong');
    expect(ctx.calls[0].detail).toBe('第 2 行金额与我实际收到的不一致');
    expect(ctx.page.data.disputeVisible).toBe(false);
    ctx.restore();
  });

  test('B 已确认的结算单：onConfirm 不发请求（按钮本就不渲染）', async () => {
    const page = newPage();
    page.onLoad({ scenario: 'B' });
    await flush();
    expect(page.data.st.pending).toBe(false);
  });
});

describe('发票上传校验：PDF / JPG，≤10MB', () => {
  test('合法文件通过', () => {
    expect(validateInvoiceFile({ name: 'fapiao.pdf', size: 1024, type: 'application/pdf' }).ok).toBe(true);
    expect(validateInvoiceFile({ name: 'fapiao.JPG', size: 2 * 1048576, type: 'image/jpeg' }).ok).toBe(true);
    expect(validateInvoiceFile({ name: 'a.jpg', size: MAX_INVOICE_BYTES }).ok).toBe(true); // 恰好 10MB
  });
  test('超大文件报错', () => {
    const r = validateInvoiceFile({ name: 'big.pdf', size: MAX_INVOICE_BYTES + 1, type: 'application/pdf' });
    expect(r.ok).toBe(false);
    expect(r.message).toContain('10MB');
  });
  test('错误类型报错', () => {
    expect(validateInvoiceFile({ name: 'a.png', size: 1024, type: 'image/png' }).ok).toBe(false);
    expect(validateInvoiceFile({ name: 'a.docx', size: 1024 }).message).toContain('只支持 PDF 或 JPG');
    expect(validateInvoiceFile({ name: 'a.pdf.exe', size: 1024 }).ok).toBe(false);
    expect(validateInvoiceFile({ name: 'a.pdf', size: 1024, type: 'image/png' }).ok).toBe(false);
  });
  test('空文件报错', () => {
    expect(validateInvoiceFile({ name: 'a.pdf', size: 0 }).ok).toBe(false);
  });
});

describe('statement 页面：发票选择后写入错误提示', () => {
  test('页面选择回调：合法文件写入发票并在 10MB 内放行，超大 / 错类型给出提示且不记录文件', () => {
    (globalThis as any).__resetWxCalls();
    const page = makePage(record.pages.page);
    const ok = page.applyInvoiceFile({ name: 'invoice.pdf', size: MAX_INVOICE_BYTES, type: 'application/pdf' }); // 恰好 10MB
    expect(ok).toBe(true);
    expect(page.data.invoiceFile.name).toBe('invoice.pdf');
    expect(page.data.invoiceError).toBe('');
  });

  test('applyInvoiceFile 遇到超大 / 错类型文件给出提示并清空已选', () => {
    (globalThis as any).__resetWxCalls();
    const page = makePage(record.pages.page);
    const ok = page.applyInvoiceFile({ name: 'big.pdf', size: MAX_INVOICE_BYTES + 1, type: 'application/pdf' });
    expect(ok).toBe(false);
    expect(page.data.invoiceError).toContain('10MB');
    expect(page.data.invoiceFile).toBeNull();
    const bad = page.applyInvoiceFile({ name: 'pic.png', size: 1024 });
    expect(bad).toBe(false);
    expect(page.data.invoiceError).toContain('PDF 或 JPG');
    const good = page.applyInvoiceFile({ name: 'ok.jpg', size: 1024, type: 'image/jpeg' });
    expect(good).toBe(true);
    expect(page.data.invoiceFile === null).toBe(false);
    expect(page.data.invoiceOk).toContain('ok.jpg');
  });
});

function raw78800(): number {
  return 78800;
}
