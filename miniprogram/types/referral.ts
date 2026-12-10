// 接口契约：所有金额字段都是「整数分」（number），后端计算完毕，前端只格式化。
// 字段与后端表约定一致：id / org_id / site_id / created_at / created_by / updated_at / deleted_at。

/** 奖励状态 */
export type RewardStatus = 'settled' | 'pending' | 'deferred' | 'reversed';

/** calc_trace 的单个步骤：结构化取值 + 后端预生成的通俗说明 */
export interface CalcStep {
  /** first_payment_amount 首笔实收 / tier_factor 阶梯系数 / cap 封顶 */
  key: 'first_payment_amount' | 'tier_factor' | 'cap';
  /** 步骤标题 */
  label: string;
  /** 公式，如「首笔实收 × 比例」 */
  formula: string;
  /** 取值（金额类为整数分，系数类为千分位整数） */
  value: number;
  value_kind: 'cents' | 'milli';
  /** 通俗说明 */
  text: string;
}

export interface CalcTrace {
  rule_version: string;
  steps: CalcStep[];
}

export interface RewardItem {
  id: string;
  org_id: string;
  site_id: string;
  /** 客户企业名（虚构数据） */
  customer_name: string;
  /** 转化时间 ISO8601 */
  converted_at: string;
  /** 规则版本 */
  rule_version: string;
  /** 奖金额（整数分），冲回行为负数 */
  amount_cents: number;
  /** 积分数（无积分时 null） */
  points: number | null;
  status: RewardStatus;
  status_text: string;
  /** 冲回原因（status=reversed 时必填） */
  reverse_reason: string | null;
  calc_trace: CalcTrace;
}

export interface RewardSummary {
  settled_cents: number;
  pending_cents: number;
  deferred_cents: number;
}

export interface RewardListResp {
  summary: RewardSummary;
  items: RewardItem[];
}

/** 结算单状态 */
export type StatementStatus = 'pending_confirmation' | 'confirmed' | 'paid';

export interface StatementLine {
  id: string;
  reward_id: string;
  customer_name: string;
  converted_at: string;
  rule_version: string;
  amount_cents: number;
  status: RewardStatus;
  status_text: string;
  /** 冲回原因 */
  reverse_reason: string | null;
}

export interface Statement {
  id: string;
  org_id: string;
  site_id: string;
  period_start: string;
  period_end: string;
  status: StatementStatus;
  lines: StatementLine[];
  carry_prev_cents: number;
  tax_cents: number;
  payable_cents: number;
  bank_account_tail4: string;
  invoice_required: boolean;
  /** 确认截止时间（ISO8601） */
  auto_confirm_deadline: string;
  confirmed_at: string | null;
  paid_at: string | null;
}

export interface DisputeResp { ok: boolean; message: string }
