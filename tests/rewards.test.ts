// 奖励页：三金额（整数分 → 元）、明细字段、calc_trace 三步展开、负数行。
import { makePage, flush } from './helpers/page-harness';
import { record } from './helpers/setup';
import { toSummaryView, toRewardRow } from '../miniprogram/utils/view';
import * as contract from '../miniprogram/utils/contract';
import '../miniprogram/pages/referral/rewards';
import { formatYuan } from '../miniprogram/utils/money';

import { formatStepFactor, formatFixed } from '../miniprogram/utils/format';
const stepText = (s: any) => (s.value_kind === 'cents' ? formatYuan(s.value) : formatStepFactor(s.value));

describe('rewards 页面', () => {
  test('顶部三金额显示为元两位小数，并保留接口原值（整数分）', async () => {
    const page = makePage(record.pages.page);
    page.onLoad({ scenario: 'A' });
    await flush();
    expect(page.data.summary).toMatchObject({
      settled: '¥' + '1,280.00',
      pending: '¥' + '2,280.00',
      deferred: '¥' + '630.00',
      settledRaw: '128000',
      pendingRaw: '228000',
      deferredRaw: '63000',
    });
    expect(page.data.loading).toBe(false);
  });

  test('明细行包含客户企业名 / 转化时间 / 规则版本 / 金额或积分 / 状态', async () => {
    const page = makePage(record.pages.page);
    page.onLoad({ scenario: 'A' });
    await flush();
    const rows = page.data.rows;
    expect(rows.length).toBe(5);
    expect(rows[0]).toMatchObject({
      customer_name: 'Bramble Foods 供应链（虚构）',
      convertedText: '2026-11-18 14:20',
      rule_version: 'R-2026.09',
      amountText: '¥' + '1,280.00',
      status_text: '已结算',
    });
    expect(rows[1].pointsText).toBe('480 积分');
    expect(rows[4]).toMatchObject({ amountText: '-¥' + '540.00', isNegative: true, status_text: '已冲回', reverse_reason: '客户在 7 天内退款' });
  });

  test('点击明细展开 / 收起 calc_trace，三步顺序是 首笔实收×比例 → 阶梯系数 → 封顶', async () => {
    const page = makePage(record.pages.page);
    page.onLoad({ scenario: 'A' });
    await flush();
    expect(page.data.expandedId).toBe('');
    page.onToggleTrace({ currentTarget: { dataset: { id: 'rr-0003' } } });
    expect(page.data.expandedId).toBe('rr-0003');
    const row = page.data.rows.find((r: any) => r.id === 'rr-0003');
    expect(row.steps.map((s: any) => s.key)).toEqual(['first_payment_amount', 'tier_factor', 'cap']);
    expect(row.steps.map((s: any) => s.stepNo)).toEqual([1, 2, 3]);
    expect(row.steps[0].formula).toBe('首笔实收 × 比例');
    expect(row.steps[0].valueText).toBe('¥' + '45,500.00');
    expect(row.steps[1].formula).toBe('阶梯系数');
    expect(row.steps[1].valueText).toBe('×1.2');
    expect(row.steps[2].formula).toBe('封顶规则');
    expect(row.steps[2].valueText).toBe('¥' + '3,000.00');
    row.steps.forEach((s: any) => expect(typeof s.text).toBe('string'));
    expect(row.steps[0].text.length).toBeGreaterThan(10);
    page.onToggleTrace({ currentTarget: { dataset: { id: 'rr-0003' } } });
    expect(page.data.expandedId).toBe('');
  });

  test('负数冲回行的格式化在明细里是 -¥ 前缀', async () => {
    const resp = await contract.fetchRewards('D');
    const row = toRewardRow(resp.items[4], stepText);
    expect(row.amountText).toBe('-¥' + '540.00');
    expect(row.isNegative).toBe(true);
    expect(row.steps).toHaveLength(3);
    expect(row.steps[2].text.length).toBeGreaterThan(0);
  });

  test('toSummaryView 只做格式化，不改变数值', () => {
    const v = toSummaryView({ settled_cents: 0, pending_cents: 1, deferred_cents: 123456 });
    expect(v).toEqual({ settled: '¥' + '0.00', pending: '¥' + '0.01', deferred: '¥' + '1,234.56', settledRaw: '0', pendingRaw: '1', deferredRaw: '123456' });
  });

  test('wxml 里三金额与明细字段都有绑定，展开区渲染三步', () => {
    const fs = require('fs');
    const path = require('path');
    const wxml = fs.readFileSync(path.join(__dirname, '..', 'miniprogram', 'pages', 'referral', 'rewards.wxml'), 'utf8');
    for (const token of ['summary.settled', 'summary.pending', 'summary.deferred', 'item.customer_name', 'item.convertedText', 'item.rule_version', 'item.amountText', 'item.pointsText', 'item.status_text', 'expandedId === item.id', 'step.stepNo', 'step.formula', 'step.text']) {
      expect(wxml).toContain(token);
    }
  });
});

describe('mock 覆盖四种情况', () => {
  test('A 待确认 / B 已确认 / C 已付款 / D 含负数冲回行都能取到', async () => {
    const a = await contract.fetchRewards('A');
    const b = await contract.fetchRewards('B');
    const c = await contract.fetchRewards('C');
    const d = await contract.fetchRewards('D');
    expect(a.items.length).toBe(5);
    expect(b.items.length).toBe(4);
    expect(c.items.length).toBe(3);
    expect(d.items.some((i: any) => i.amount_cents < 0)).toBe(true);
    const stD = await contract.fetchStatement('D');
    expect(stD.lines.filter((l) => l.amount_cents < 0).length).toBe(2);
    expect(stD.status).toBe('pending_confirmation');
  });

  test('所有金额字段都是整数', async () => {
    for (const key of ['A', 'B', 'C', 'D']) {
      const r = await contract.fetchRewards(key);
      [r.summary.settled_cents, r.summary.pending_cents, r.summary.deferred_cents].forEach((v) => expect(Number.isInteger(v)).toBe(true));
      r.items.forEach((i: any) => expect(Number.isInteger(i.amount_cents)).toBe(true));
      const st = await contract.fetchStatement(key);
      [st.carry_prev_cents, st.tax_cents, st.payable_cents].forEach((v) => expect(Number.isInteger(v)).toBe(true));
      st.lines.forEach((l: any) => expect(Number.isInteger(l.amount_cents)).toBe(true));
    }
  });
});