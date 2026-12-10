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
      settled: '¥1,280.00',
      pending: '¥2,280.00',
      deferred: '¥630.00',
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
      amountText: '¥1,280.00',
      status_text: '已结算',
    });
    expect(rows[1].pointsText).toBe('480 积分');
    expect(rows[4]).toMatchObject({ amountText: '-¥540.00', isNegative: true, status_text: '已冲回', reverse_reason: '客户在 7 天内退款' });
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
    expect(row.steps[0].valueText).toBe('¥45,500.00');
    expect(row.steps[1].formula).toBe('阶梯系数');
    expect(row.steps[1].valueText).toBe('×1.2');
    expect(row.steps[2].formula).toBe('封顶规则');
    expect(row.steps[2].valueText).toBe('¥3,000.00');
    row.steps.forEach((s: any) => expect(typeof s.text).toBe('string'));
    expect(row.steps[0].text.length).toBeGreaterThan(10);
    page.onToggleTrace({ currentTarget: { dataset: { id: 'rr-0003' } } });
    expect(page.data.expandedId).toBe('');
  });

  test('负数冲回行的格式化在明细里是 -¥ 前缀', async () => {
    const resp = await contract.fetchRewards('D');
    const row = toRewardRow(resp.items[4], stepText);
    expect(row.amountText).toBe('-¥540.00');
    expect(row.isNegative).toBe(true);
    expect(row.steps).toHaveLength(3);
    expect(row.steps[2].text.length).toBeGreaterThan(0);
  });

  test('toSummaryView 只做格式化，不改变数值', () => {
    const v = toSummaryView({ settled_cents: 0, pending_cents: 1, deferred_cents: 123456 });
    expect(v).toEqual({ settled: '¥0.00', pending: '¥0.01', deferred: '¥1,234.56', settledRaw: '0', pendingRaw: '1', deferredRaw: '123456' });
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

describe('ROUND-5 视图模型层：直接调页面逻辑断言 setData', () => {
  test('[视图模型] 奖励页 A：onLoad 后 setData 的三金额（元两位小数）与接口原值（整数分）', async () => {
    const page = makePage(record.pages.page);
    page.data.rows = [];
    page.data.summary = null;
    page.data.expandedId = '';
    page.onLoad({ scenario: 'A' });
    expect(page.data.loading).toBe(true);
    await flush();
    expect(page.data.loading).toBe(false);
    expect(page.data.scenario).toBe('A');
    expect(page.data.summary.settled).toBe('¥' + '1,280.00');
    expect(page.data.summary.pending).toBe('¥' + '2,280.00');
    expect(page.data.summary.deferred).toBe('¥' + '630.00');
    expect(page.data.summary.settledRaw).toBe('128000');
    expect(page.data.summary.pendingRaw).toBe('228000');
    expect(page.data.summary.deferredRaw).toBe('63000');
  });

  test('[视图模型] 每条明细都带客户企业名 / 转化时间 / 规则版本 / 金额或积分 / 状态', async () => {
    const page = makePage(record.pages.page);
    page.onLoad({ scenario: 'A' });
    await flush();
    const rows = page.data.rows;
    expect(rows.length).toBe(5);
    const ids = ['rr-0001', 'rr-0002', 'rr-0003', 'rr-0004', 'rr-0005'];
    const times = ['2026-11-18 14:20', '2026-11-20 09:05', '2026-11-26 16:40', '2026-11-29 11:12', '2026-11-30 10:00'];
    const rules = ['R-2026.09', 'R-2026.09', 'R-2026.11', 'R-2026.11', 'R-2026.11'];
    for (let k = 0; k < 5; k += 1) {
      const r = rows[k];
      expect(r.id).toBe(ids[k]);
      expect(r.customer_name.length > 3).toBe(true);
      expect(r.convertedText).toBe(times[k]);
      expect(r.rule_version).toBe(rules[k]);
      expect(r.status_text.length > 1).toBe(true);
      expect(typeof r.amountText).toBe('string');
      expect(r.pointsText.length + r.amountText.length > 3).toBe(true);
    }
    expect(rows[0].amountText).toBe('¥' + '1,280.00');
    expect(rows[1].pointsText).toBe('480 积分');
    expect(rows[1].amountText).toBe('¥' + '0.00');
    expect(rows[3].amountText).toBe('¥' + '630.00');
  });

  test('[视图模型] 负数冲回行：amountText 以 -¥ 开头、isNegative=true、带冲回原因', async () => {
    const page = makePage(record.pages.page);
    page.onLoad({ scenario: 'A' });
    await flush();
    const row = page.data.rows[4];
    expect(row.id).toBe('rr-0005');
    expect(row.isNegative).toBe(true);
    expect(row.amountText).toBe('-¥' + '540.00');
    expect(row.amountText.charAt(0)).toBe('-');
    expect(row.reverse_reason).toBe('客户在 7 天内退款');
    expect(row.status_text).toBe('已冲回');
  });

  test('[视图模型] 点击明细：expandedId 切换，点开的行带三步 calc_trace（首笔实收×比例 → 阶梯系数 → 封顶）', async () => {
    const page = makePage(record.pages.page);
    page.onLoad({ scenario: 'A' });
    await flush();
    expect(page.data.expandedId).toBe('');
    page.onToggleTrace({ currentTarget: { dataset: { id: 'rr-0003' } } });
    expect(page.data.expandedId).toBe('rr-0003');
    const row = page.data.rows[2];
    expect(row.steps.length).toBe(3);
    expect(row.steps[0].stepNo).toBe(1);
    expect(row.steps[0].formula).toBe('首笔实收 × 比例');
    expect(row.steps[0].valueText).toBe('¥' + '45,500.00');
    expect(row.steps[1].stepNo).toBe(2);
    expect(row.steps[1].formula).toBe('阶梯系数');
    expect(row.steps[1].valueText).toBe('×1.2');
    expect(row.steps[2].stepNo).toBe(3);
    expect(row.steps[2].formula).toBe('封顶规则');
    expect(row.steps[2].valueText).toBe('¥' + '3,000.00');
    expect(row.steps[2].text).toContain('单笔封顶 3000 元');
    page.onToggleTrace({ currentTarget: { dataset: { id: 'rr-0003' } } });
    expect(page.data.expandedId).toBe('');
  });

  test('[视图模型] 冲回行的 calc_trace 第三步写明冲回原因', async () => {
    const page = makePage(record.pages.page);
    page.onLoad({ scenario: 'A' });
    await flush();
    const row = page.data.rows[4];
    expect(row.steps.length).toBe(3);
    expect(row.steps[2].text).toContain('客户在 7 天内退款');
    expect(row.steps[2].text).toContain('冲回');
  });

  test('[视图模型] D 场景奖励页：onLoad 后三金额来自 D 槽位，冲回行仍是 -¥540.00 带原因', async () => {
    const page = makePage(record.pages.page);
    page.data.rows = [];
    page.data.summary = null;
    page.onLoad({ scenario: 'D' });
    await flush();
    expect(page.data.scenario).toBe('D');
    expect(page.data.summary).toMatchObject({ settled: '¥740.00', pending: '¥2,280.00', deferred: '¥630.00' });
    expect(page.data.rows.length).toBe(5);
    const neg = page.data.rows.filter((r: any) => r.isNegative);
    expect(neg.length).toBe(1);
    expect(neg[0].amountText).toBe('-¥540.00');
    expect(neg[0].amountText.charAt(0)).toBe('-');
    expect(neg[0].reverse_reason).toBe('客户在 7 天内退款');
    expect(neg[0].status_text).toBe('已冲回');
  });
});

describe('ROUND-5 模板静态层：奖励页的金额只来自绑定', () => {
  test('[模板静态] rewards.wxml 只绑定 summary/row 字段，不出现 .slice( 或 Math./ 写死符号', () => {
    const fs = require('fs');
    const path = require('path');
    const wxml = String(fs.readFileSync(path.join(__dirname, '..', 'miniprogram', 'pages', 'referral', 'rewards.wxml'), 'utf8'));
    expect(wxml).toContain('{{summary.settled}}');
    expect(wxml).toContain('{{summary.pending}}');
    expect(wxml).toContain('{{summary.deferred}}');
    expect(wxml).toContain('{{item.amountText}}');
    expect(wxml).toContain('{{item.reverse_reason}}');
    expect(wxml).toContain('{{expandedId === item.id}}');
    expect(wxml).toContain('{{step.stepNo}}');
    expect(wxml).toContain('{{step.formula}}');
    expect(wxml).toContain('{{step.text}}');
    expect(wxml.indexOf('.slice(')).toBe(-1);
    expect(wxml.indexOf('Math.')).toBe(-1);
    expect(wxml.replace(/="[^"]*"/g, '=""').indexOf('-{{')).toBe(-1); // 正文里没有 -{{ 手写负号（属性里的 --{{ 是样式修饰符）
    expect(wxml).not.toMatch(/[¥￥]\s*\d/); // 模板里不许出现金额字面量
    const ts = String(fs.readFileSync(path.join(__dirname, '..', 'miniprogram', 'pages', 'referral', 'rewards.ts'), 'utf8'));
    expect(ts.indexOf('Math.')).toBe(-1);
    expect(ts.indexOf('amountText +')).toBe(-1);
    expect(ts.indexOf('amountText -')).toBe(-1);
  });
});

describe('展开行的 key 是接口 id，不是客户名', () => {
  test('[视图模型] 同名不同 id 两行：切换第一行只扩展第一行，第二行仍收起', async () => {
    const raw = await contract.fetchRewards('A');
    const base: any = raw.items[0];
    const first = toRewardRow({ ...base, id: 'rr-same-name-1', customer_name: '同名企业（虚构）' } as any, stepText);
    const second = toRewardRow({ ...base, id: 'rr-same-name-2', customer_name: '同名企业（虚构）' } as any, stepText);
    expect(first.customer_name).toBe(second.customer_name); // 两行同名
    expect(first.id).not.toBe(second.id); // 但 id 不同
    const page = makePage(record.pages.page);
    page.onLoad({ scenario: 'A' });
    await flush();
    page.setData({ rows: [first, second], expandedId: '' });
    page.onToggleTrace({ currentTarget: { dataset: { id: first.id } } });
    expect(page.data.expandedId).toBe(first.id);
    // 模板里 wx:if="expandedId === item.id"：只有第一行为 true，第二行仍收起
    expect(page.data.rows.map((r: any) => page.data.expandedId === r.id)).toEqual([true, false]);
    page.onToggleTrace({ currentTarget: { dataset: { id: second.id } } });
    expect(page.data.expandedId).toBe(second.id);
    expect(page.data.rows.map((r: any) => page.data.expandedId === r.id)).toEqual([false, true]);
  });

  test('[视图模型] 四种情况的所有明细行 id 唯一，且与客户名不同', async () => {
    for (const key of ['A', 'B', 'C', 'D']) {
      const raw = await contract.fetchRewards(key);
      const rows = raw.items.map((item: any) => toRewardRow(item, stepText));
      const ids = rows.map((r: any) => r.id);
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.every((id: any) => typeof id === 'string' && id.length > 0)).toBe(true);
      expect(rows.every((r: any) => r.id !== r.customer_name)).toBe(true);
    }
  });
});
