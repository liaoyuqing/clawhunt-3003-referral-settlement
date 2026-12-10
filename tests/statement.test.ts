// 结算单页：期间 / 明细行 / 上期结转 / 代扣税额 / 实付金额 / 账号后四位 / 7 天提示 / 状态按钮 / 发票校验。
import { validateInvoiceFile, MAX_INVOICE_BYTES } from '../miniprogram/utils/invoice';
import { toStatementView } from '../miniprogram/utils/view';
import { record } from './helpers/setup';
import { makePage, flush } from './helpers/page-harness';
import * as contract from '../miniprogram/utils/contract';
import '../miniprogram/pages/referral/statement';

async function viewOf(scenario: string) {
  const st = await contract.fetchStatement(scenario);
  return { raw: st, view: toStatementView(st) };
}

describe('结算单视图（接口整数分 → 展示文字）', () => {
  test('期间、上期结转、代扣税额、实付金额、账号后四位都来自接口', async () => {
    const { raw, view } = await viewOf('A');
    expect(view.periodText).toBe('2026.11.01 — 2026.11.30');
    expect(view.carryText).toBe('¥' + '0.00');
    expect(view.taxText).toBe('¥' + '64.00');
    expect(view.payableText).toBe('¥' + '1,676.00');
    expect(view.payableText).toBe(require('../miniprogram/utils/money').formatYuan(raw.payable_cents));
    expect(raw.bank_account_tail4).toBe('4271');
    expect(view.statusText).toBe('待确认');
    expect(view.pending).toBe(true);
  });

  test('四种情况的状态全覆盖', async () => {
    const expected: Record<string, string> = { A: '待确认', B: '已确认', C: '已付款', D: '待确认' };
    for (const key of Object.keys(expected)) {
      const { view } = await viewOf(key);
      expect(view.statusText).toBe(expected[key]);
      expect(view.pending).toBe(expected[key] === '待确认');
    }
  });

  test('负数冲回行：-¥ 前缀 + 原因说明', async () => {
    const { view } = await viewOf('D');
    const neg = view.linesView.filter((l) => l.isNegative);
    expect(neg.length).toBe(2);
    expect(neg[0].amountText).toBe('-¥' + '540.00');
    expect(neg[0].reasonText).toBe('冲回原因：客户在 7 天内退款');
    expect(neg[1].amountText).toBe('-¥' + '880.00');
    expect(neg[1].reasonText).toBe('冲回原因：重复推荐被驳回');
    const pos = view.linesView.filter((l) => !l.isNegative);
    expect(pos[0].amountText).toBe('¥' + '2,280.00');
    expect(pos[0].reasonText).toBe('');
  });
});

describe('确认 / 异议按钮只在 pending_confirmation 出现', () => {
  test('A、D 待确认 → pending=true；B 已确认、C 已付款 → pending=false', async () => {
    expect((await viewOf('A')).view.pending).toBe(true);
    expect((await viewOf('D')).view.pending).toBe(true);
    expect((await viewOf('B')).view.pending).toBe(false);
    expect((await viewOf('C')).view.pending).toBe(false);
  });

  test('wxml 里确认 / 异议按钮包在 pending 条件下，且有 7 天提示文案', () => {
    const fs = require('fs');
    const path = require('path');
    const wxml = fs.readFileSync(path.join(__dirname, '..', 'miniprogram', 'pages', 'referral', 'statement.wxml'), 'utf8');
    const idx = wxml.indexOf('class="actions"');
    const cond = wxml.slice(wxml.lastIndexOf('wx:if', idx), idx);
    expect(cond).toContain('st.pending');
    expect(wxml).toContain('确认无误');
    expect(wxml).toContain('提出异议');
    expect(wxml).toContain('7 天内未处理将视为确认');
  });
});

describe('发票上传校验：PDF / JPG，≤10MB', () => {
  const mb = (n: number) => n * 1048576;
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
    expect(page.data.invoiceFile).not.toBeNull();
    expect(page.data.invoiceOk).toContain('ok.jpg');
  });

  test('确认无误只在 pending 状态发请求', async () => {
    const calls: string[] = [];
    const saved = contract.confirmStatement;
    (contract as any).confirmStatement = (id: string) => { calls.push(id); return Promise.resolve({ ok: true, message: 'ok' }); };
    const page = makePage(record.pages.page);
    page.setData({ st: toStatementView(await contract.fetchStatement('B')) });
    page.onConfirm();
    await flush();
    expect(calls.length).toBe(0);
    const stA = await contract.fetchStatement('A');
    page.setData({ st: toStatementView(stA) });
    page.onConfirm();
    await flush();
    expect(calls).toEqual([stA.id]);
    (contract as any).confirmStatement = saved;
  });
});
describe('代扣税额展示与 D 情况金额自洽', () => {
  test('税额以 -¥ 形式渲染：B 是 -¥64.00，D 是 -¥72.00', async () => {
    expect((await viewOf('B')).view.taxTextNegative).toBe('-¥' + '64.00');
    expect((await viewOf('C')).view.taxTextNegative).toBe('-¥' + '64.00');
    expect((await viewOf('D')).view.taxTextNegative).toBe('-¥' + '72.00');
  });
  test('D 的明细之和减税额等于实付 788.00', async () => {
    const { raw, view } = await viewOf('D');
    const sum = raw.lines.reduce((acc, l) => acc + l.amount_cents, 0);
    expect(sum).toBe(86000);
    expect(sum - raw.tax_cents).toBe(raw.payable_cents);
    expect(view.payableText).toBe('¥' + '788.00');
  });
  test('WXML 里的税额直接绑定格式化结果，不再调用 slice', () => {
    const wxml = require('fs').readFileSync(require('path').join(__dirname, '../miniprogram/pages/referral/statement.wxml'), 'utf8');
    expect(wxml).toContain('{{st.taxTextNegative}}');
    expect(wxml).not.toContain('taxText.slice');
  });
});
