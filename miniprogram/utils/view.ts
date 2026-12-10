// 页面视图模型：把接口返回的整数分 / ISO 时间转成展示字符串。
// 所有取值都走 money.ts 与 format.ts，这里不出现金额的四则运算。
import { formatYuan, formatMoney, formatNegatedYuan } from './money';
import { formatDateTime, formatDate } from './format';
import type { RewardItem, RewardSummary, CalcStep, Statement, StatementLine, StatementStatus } from '../types/referral';

export interface SummaryView {
  settled: string;
  pending: string;
  deferred: string;
  settledRaw: string;
  pendingRaw: string;
  deferredRaw: string;
}

export type StepView = CalcStep & { valueText: string; stepNo: number };

export interface RewardRow extends RewardItem {
  convertedText: string;
  amountText: string;
  isNegative: boolean;
  pointsText: string;
  steps: StepView[];
}

export function toSummaryView(summary: RewardSummary): SummaryView {
  return {
    settled: formatYuan(summary.settled_cents),
    pending: formatYuan(summary.pending_cents),
    deferred: formatYuan(summary.deferred_cents),
    settledRaw: String(summary.settled_cents),
    pendingRaw: String(summary.pending_cents),
    deferredRaw: String(summary.deferred_cents),
  };
}

export function toStepViews(steps: CalcStep[], formatValue: (s: CalcStep) => string): StepView[] {
  return (steps || []).map(function (s, i) {
    return Object.assign({}, s, { valueText: formatValue(s), stepNo: i + 1 });
  });
}

export function toRewardRow(item: RewardItem, formatValue: (s: CalcStep) => string): RewardRow {
  const money = formatMoney(item.amount_cents);
  return Object.assign({}, item, {
    convertedText: formatDateTime(item.converted_at),
    amountText: money.text,
    isNegative: money.negative,
    pointsText: typeof item.points === 'number' ? String(item.points) + ' 积分' : '',
    steps: toStepViews(item.calc_trace ? item.calc_trace.steps : [], formatValue),
  });
}

export interface LineView extends StatementLine {
  convertedText: string;
  amountText: string;
  isNegative: boolean;
  reasonText: string;
}

export function toLineView(line: StatementLine): LineView {
  const money = formatMoney(line.amount_cents);
  return Object.assign({}, line, {
    convertedText: formatDateTime(line.converted_at),
    amountText: money.text,
    isNegative: money.negative,
    reasonText: money.negative && line.reverse_reason ? '冲回原因：' + line.reverse_reason : '',
  });
}
const STATUS_TEXT: Record<StatementStatus, string> = {
  pending_confirmation: '待确认',
  confirmed: '已确认',
  paid: '已付款',
};

export interface StatementView extends Statement {
  periodText: string;
  statusText: string;
  linesView: LineView[];
  carryText: string;
  taxText: string;
  taxTextNegative: string;
  payableText: string;
  pending: boolean;
  deadlineText: string;
  confirmedText: string;
  paidText: string;
  isNegative: boolean;
}

/** 结算单视图：期间 / 明细 / 结转 / 税额 / 实付 / 状态，全部由接口字段格式化而来 */
export function toStatementView(st: Statement): StatementView {
  return Object.assign({}, st, {
    periodText: formatDate(st.period_start) + ' — ' + formatDate(st.period_end),
    statusText: STATUS_TEXT[st.status],
    linesView: st.lines.map(toLineView),
    carryText: formatYuan(st.carry_prev_cents),
    /** 税额定分取自接口（扣减类为负数分），前端只格式化；不取反，接口给正数也如实显示 */
    taxText: formatYuan(st.tax_cents),
    /** 代扣税额在模板里的展示形态：扣减类金额恒以「-¥」呈现（只拼字符，不做数值取反），
     *  既避免 WXML 里出现 -{{...}} 把负号写死在模板，也不依赖后端一定返回负数；
     *  正常契约下后端给 -7200，本字段与 taxText 完全一致（见 statement.test.ts 的等式断言）。 */
    taxTextNegative: formatNegatedYuan(st.tax_cents),
    payableText: formatYuan(st.payable_cents),
    pending: st.status === 'pending_confirmation',
    deadlineText: formatDateTime(st.auto_confirm_deadline),
    confirmedText: st.confirmed_at ? formatDateTime(st.confirmed_at) : '',
    paidText: st.paid_at ? formatDateTime(st.paid_at) : '',
    isNegative: formatYuan(st.payable_cents).charAt(0) === '-',
  });
}
