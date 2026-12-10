// 全部为虚构测试数据：企业名、账号、金额均为编造，不含任何真实企业或个人信息。
// 金额一律以整数分存储；负数行表示冲回（冲正 / 扣回）。
// 四种情况：A pending_confirmation（待确认）、B confirmed（已确认）、C paid（已付款）、
// D pending_confirmation + 负数冲回行（结算单里带 -¥ 行并附原因）。

import type { RewardListResp, Statement, StatementLine } from '../types/referral';

export type SlotKey = 'pending' | 'confirmed' | 'paid' | 'reversed';

export const SLOT_BY_SCENARIO: Record<string, SlotKey> = {
  A: 'pending',
  B: 'confirmed',
  C: 'paid',
  D: 'reversed',
};

export const SCENARIO_META = [
  { key: 'A', slot: 'pending', label: '待确认', page: 'pages/referral/statement' },
  { key: 'B', slot: 'confirmed', label: '已确认', page: 'pages/referral/statement' },
  { key: 'C', slot: 'paid', label: '已付款', page: 'pages/referral/statement' },
  { key: 'D', slot: 'reversed', label: '含负数冲回行', page: 'pages/referral/statement' },
];

const ORG_ID = 'aaaaaaaa-1111-4111-8111-000000000001';
const SITE_ID = 'bbbbbbbb-2222-4222-8222-000000000002';

function reversedTrace(reason: string) {
  return {
    rule_version: 'R-2026.09',
    steps: [
      {
        key: 'first_payment_amount' as const,
        label: '第 1 步 · 首笔实收',
        formula: '首笔实收 × 比例',
        value: 1280000,
        value_kind: 'cents' as const,
        text: '这家企业首笔实收 12800 元，按 6% 比例算出推荐奖励。',
      },
      {
        key: 'tier_factor' as const,
        label: '第 2 步 · 阶梯系数',
        formula: '阶梯系数',
        value: 1200,
        value_kind: 'milli' as const,
        text: '当月累计推荐达到第 2 档，奖励再乘 1.2 倍。',
      },
      {
        key: 'cap' as const,
        label: '第 3 步 · 封顶',
        formula: '封顶规则',
        value: 0,
        value_kind: 'cents' as const,
        text: '未触及单笔封顶，原样结算。该笔后因' + reason + '被冲回，冲回金额已在结算单里扣减。',
      },
    ],
  };
}

const HIGHLIGHT_TRACE = {
  rule_version: 'R-2026.09',
  steps: [
    {
      key: 'first_payment_amount' as const,
      label: '第 1 步 · 首笔实收',
      formula: '首笔实收 × 比例',
      value: 4550000,
      value_kind: 'cents' as const,
      text: '企业「Aurora Trading」首笔实收 45500 元，按 6% 比例应得 2730 元。',
    },
    {
      key: 'tier_factor' as const,
      label: '第 2 步 · 阶梯系数',
      formula: '阶梯系数',
      value: 1200,
      value_kind: 'milli' as const,
      text: '本月第 3 笔有效推荐，奖励再乘 1.2 倍。',
    },
    {
      key: 'cap' as const,
      label: '第 3 步 · 封顶',
      formula: '封顶规则',
      value: 300000,
      value_kind: 'cents' as const,
      text: '单笔封顶 3000 元，按封顶额发放。',
    },
  ],
};

const REWARD_ITEMS = [
  {
    id: 'rr-0001',
    customer_name: 'Bramble Foods 供应链（虚构）',
    converted_at: '2026-11-18T14:20:00+08:00',
    rule_version: 'R-2026.09',
    amount_cents: 128000,
    points: null,
    status: 'settled' as const,
    status_text: '已结算',
    reverse_reason: null,
    calc_trace: {
      rule_version: 'R-2026.09',
      steps: [
        { key: 'first_payment_amount' as const, label: '第 1 步 · 首笔实收', formula: '首笔实收 × 比例', value: 3200000, value_kind: 'cents' as const, text: '企业「Bramble Foods 供应链（虚构）」首笔实收 32000 元，按 5% 比例应得 1600 元。' },
        { key: 'tier_factor' as const, label: '第 2 步 · 阶梯系数', formula: '阶梯系数', value: 800, value_kind: 'milli' as const, text: '当月第 1 笔有效推荐，系数 0.8。' },
        { key: 'cap' as const, label: '第 3 步 · 封顶', formula: '封顶规则', value: 300000, value_kind: 'cents' as const, text: '单笔封顶 3000 元，未超出，按 1280 元结算。' },
      ],
    },
  },
  {
    id: 'rr-0002',
    customer_name: 'Cobalt Studio 设计（虚构）',
    converted_at: '2026-11-20T09:05:00+08:00',
    rule_version: 'R-2026.09',
    amount_cents: 0,
    points: 480,
    status: 'settled' as const,
    status_text: '已结算',
    reverse_reason: null,
    calc_trace: {
      rule_version: 'R-2026.09',
      steps: [
        { key: 'first_payment_amount' as const, label: '第 1 步 · 首笔实收', formula: '首笔实收 × 比例', value: 2400000, value_kind: 'cents' as const, text: '企业「Cobalt Studio 设计（虚构）」首笔实收 24000 元。' },
        { key: 'tier_factor' as const, label: '第 2 步 · 阶梯系数', formula: '阶梯系数', value: 1000, value_kind: 'milli' as const, text: '系数 1.0，无阶梯加成。' },
        { key: 'cap' as const, label: '第 3 步 · 封顶', formula: '封顶规则', value: 0, value_kind: 'cents' as const, text: '该客户选择积分奖励，按 100 元兑 2 积分折算为 480 积分。' },
      ],
    },
  },
  {
    id: 'rr-0003',
    customer_name: 'Dune Labs 数据服务（虚构）',
    converted_at: '2026-11-26T16:40:00+08:00',
    rule_version: 'R-2026.11',
    amount_cents: 228000,
    points: null,
    status: 'pending' as const,
    status_text: '待结算',
    reverse_reason: null,
    calc_trace: HIGHLIGHT_TRACE,
  },
  {
    id: 'rr-0004',
    customer_name: 'Ember Logistics 物流（虚构）',
    converted_at: '2026-11-29T11:12:00+08:00',
    rule_version: 'R-2026.11',
    amount_cents: 63000,
    points: null,
    status: 'deferred' as const,
    status_text: '暂缓',
    reverse_reason: null,
    calc_trace: {
      rule_version: 'R-2026.11',
      steps: [
        { key: 'first_payment_amount' as const, label: '第 1 步 · 首笔实收', formula: '首笔实收 × 比例', value: 1400000, value_kind: 'cents' as const, text: '企业「Ember Logistics 物流（虚构）」首笔实收 14000 元。' },
        { key: 'tier_factor' as const, label: '第 2 步 · 阶梯系数', formula: '阶梯系数', value: 1500, value_kind: 'milli' as const, text: '当月第 5 笔有效推荐，系数 1.5。' },
        { key: 'cap' as const, label: '第 3 步 · 封顶', formula: '封顶规则', value: 150000, value_kind: 'cents' as const, text: '该客户尚未满 3 个月，奖励暂缓至第 4 个月发放。' },
      ],
    },
  },
  {
    id: 'rr-0005',
    customer_name: 'Fernway 咨询（虚构）',
    converted_at: '2026-11-30T10:00:00+08:00',
    rule_version: 'R-2026.11',
    amount_cents: -54000,
    points: null,
    status: 'reversed' as const,
    status_text: '已冲回',
    reverse_reason: '客户在 7 天内退款',
    calc_trace: reversedTrace('客户在 7 天内退款'),
  },
];

export const REWARDS_MOCK: Record<SlotKey, RewardListResp> = {
  pending: {
    summary: { settled_cents: 128000, pending_cents: 228000, deferred_cents: 63000 },
    items: REWARD_ITEMS as RewardListResp['items'],
  },
  confirmed: {
    summary: { settled_cents: 128000, pending_cents: 0, deferred_cents: 63000 },
    items: REWARD_ITEMS.slice(0, 4) as RewardListResp['items'],
  },
  paid: {
    summary: { settled_cents: 356000, pending_cents: 0, deferred_cents: 0 },
    items: REWARD_ITEMS.slice(0, 3) as RewardListResp['items'],
  },
  reversed: {
    summary: { settled_cents: 74000, pending_cents: 228000, deferred_cents: 63000 },
    items: REWARD_ITEMS as RewardListResp['items'],
  },
};

function line(
  id: string, rewardId: string, customer: string, converted: string, rule: string,
  amount: number, status: StatementLine['status'], statusText: string, reason: string | null,
): StatementLine {
  return {
    id, reward_id: rewardId, customer_name: customer, converted_at: converted,
    rule_version: rule, amount_cents: amount, status, status_text: statusText, reverse_reason: reason,
  };
}

// 结算单明细与奖励明细同源：待结算项 + 冲回项组成本期应结。
// 期初结转 0 分、代扣个税 6400 分、实付 = 后端算好的 167600 分（前端不参与任何加减）。
const BASE_LINES: StatementLine[] = [
  line('sl-0001', 'rr-0003', 'Dune Labs 数据服务（虚构）', '2026-11-26T16:40:00+08:00', 'R-2026.11', 228000, 'pending', '待结算', null),
  line('sl-0002', 'rr-0005', 'Fernway 咨询（虚构）', '2026-11-30T10:00:00+08:00', 'R-2026.11', -54000, 'reversed', '已冲回', '客户在 7 天内退款'),
];

function statement(id: string, status: Statement['status'], lines: StatementLine[], extra: Partial<Statement>): Statement {
  return Object.assign({
    id: id,
    org_id: ORG_ID,
    site_id: SITE_ID,
    period_start: '2026-11-01',
    period_end: '2026-11-30',
    status: status,
    lines: lines,
    carry_prev_cents: 0,
    tax_cents: -6400,
    payable_cents: 167600,
    bank_account_tail4: '4271',
    invoice_required: true,
    auto_confirm_deadline: '2026-12-14T23:59:59+08:00',
    confirmed_at: null,
    paid_at: null,
  }, extra) as Statement;
}

export const STATEMENTS_MOCK: Record<SlotKey, Statement> = {
  // A 待确认
  pending: statement('st-3003-pending', 'pending_confirmation', BASE_LINES, {}),
  // B 已确认
  confirmed: statement('st-3003-confirmed', 'confirmed', BASE_LINES, {
    confirmed_at: '2026-12-08T10:12:00+08:00',
  }),
  // C 已付款
  paid: statement('st-3003-paid', 'paid', BASE_LINES, {
    confirmed_at: '2026-12-05T09:30:00+08:00',
    paid_at: '2026-12-09T15:00:00+08:00',
  }),
  // D 待确认 + 负数冲回行（含两条冲回，便于看跨行扣减）
  reversed: statement('st-3003-reversed', 'pending_confirmation', BASE_LINES.concat([
    line('sl-0003', 'rr-0006', 'Glacier Retail 零售（虚构）', '2026-11-29T20:15:00+08:00', 'R-2026.11', -88000, 'reversed', '已冲回', '重复推荐被驳回'),
  ]), { tax_cents: -7200, payable_cents: 78800 }),
};
