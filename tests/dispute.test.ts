// 验收条款 3：提出异议未填写说明时不能提交（单元测试）。
// 两层证据：① validateDispute 的判定；② 页面 onSubmitDispute 在说明为空时直接拦下、不调用 submitDispute。
import { validateDispute, DISPUTE_REASONS } from '../miniprogram/utils/dispute';
import * as contract from '../miniprogram/utils/contract';
import { record } from './helpers/setup';
import { makePage, flush } from './helpers/page-harness';
import '../miniprogram/pages/referral/statement';

const savedImpl = contract.submitDispute;

function statementPage() {
  return makePage(record.pages.page);
}

function stubContract(overrides: Record<string, any>) {
  const saved: Record<string, any> = {};
  Object.keys(overrides).forEach((k) => {
    saved[k] = (contract as any)[k];
    (contract as any)[k] = overrides[k];
  });
  return () => Object.keys(saved).forEach((k) => { (contract as any)[k] = saved[k]; });
}

describe('validateDispute', () => {
  test('说明为空 / 只有空白时不能提交', () => {
    expect(validateDispute('amount_mismatch', '')).toBe('请填写异议说明');
    expect(validateDispute('amount_mismatch', '   ')).toBe('请填写异议说明');
    expect(validateDispute('amount_mismatch', '\n\t ')).toBe('请填写异议说明');
  });

  test('未选择异议类型时不能提交', () => {
    expect(validateDispute('', '这笔奖励少算了 300 元')).toBe('请选择异议类型');
  });

  test('说明不足 5 个字不能提交，满 5 个字才可以', () => {
    expect(validateDispute('amount_mismatch', '少算')).toBe('异议说明至少 5 个字');
    expect(validateDispute('amount_mismatch', '少算了钱')).toBe('异议说明至少 5 个字');
    expect(validateDispute('amount_mismatch', '少算了这笔')).toBe('');
  });

  test('超过 200 字不能提交', () => {
    expect(validateDispute('other', '冲'.repeat(201))).toBe('异议说明不能超过 200 个字');
    expect(validateDispute('other', '冲'.repeat(200))).toBe('');
  });

  test('异议类型覆盖 5 类', () => {
    expect(DISPUTE_REASONS.map((r) => r.value)).toEqual([
      'amount_mismatch', 'missing_item', 'wrong_customer', 'reverse_unclear', 'other',
    ]);
  });
});

describe('statement 页面：未填写说明不能提交', () => {
  let page: any;
  let calls: any[];
  let restore: () => void;

  beforeEach(async () => {
    (globalThis as any).__resetWxCalls();
    calls = [];
    restore = stubContract({ submitDispute: (p: any) => { calls.push(p); return Promise.resolve({ ok: true, message: 'ok' }); } });
    page = statementPage();
    page.setData({ st: await contract.fetchStatement('A'), disputeVisible: true });
  });

  afterEach(() => { restore(); });

  test('说明为空 → 拦下并提示，submitDispute 一次都没有被调用', async () => {
    page.setData({ disputeReason: 'amount_mismatch', disputeDetail: '' });
    page.onSubmitDispute();
    await flush();
    expect(calls.length).toBe(0);
    expect(page.data.disputeError).toBe('请填写异议说明');
    expect(page.data.disputeVisible).toBe(true);
    const toast = record.wxCalls.filter((c) => c.api === 'showToast');
    expect(toast.length).toBe(1);
    expect(toast[0].args.title).toBe('请填写异议说明');
  });

  test('填了空白字符也不算填写', async () => {
    page.setData({ disputeReason: 'other', disputeDetail: '    ' });
    page.onSubmitDispute();
    await flush();
    expect(calls.length).toBe(0);
    expect(page.data.disputeError).toBe('请填写异议说明');
  });

  test('填写后可以提交，弹层关闭、说明被 trim 后发出', async () => {
    page.setData({ disputeReason: 'reverse_unclear', disputeDetail: '  冲回那笔没有写原因说明 ' });
    page.onSubmitDispute();
    await flush();
    expect(calls.length).toBe(1);
    expect(calls[0]).toMatchObject({ reason_code: 'reverse_unclear', detail: '冲回那笔没有写原因说明' });
    expect(page.data.disputeVisible).toBe(false);
  });

  test('服务端二次校验同样拦空说明（前端只是第一道）', async () => {
    const saved = contract.submitDispute;
    (contract as any).submitDispute = savedImpl; // 直接用真实实现，绕过本组的桩
    const resp = await contract.submitDispute({ statement_id: 'x', reason_code: 'other', detail: '   ' });
    expect(resp.ok).toBe(false);
    expect(resp.message).toBe('异议说明不能为空');
    (contract as any).submitDispute = saved;
  });
});