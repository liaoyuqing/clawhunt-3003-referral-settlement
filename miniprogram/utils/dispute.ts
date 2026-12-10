// 异议提交前的校验：说明必填（去掉首尾空白后至少 5 个字符）、上限 200 字。
// 返回空字符串表示可以提交；返回文案表示不能提交的原因。

export const DISPUTE_DETAIL_MIN = 5;
export const DISPUTE_DETAIL_MAX = 200;

export const DISPUTE_REASONS = [
  { value: 'amount_mismatch', label: '金额不对' },
  { value: 'missing_item', label: '少了某笔奖励' },
  { value: 'wrong_customer', label: '客户信息不对' },
  { value: 'reverse_unclear', label: '冲回扣减看不懂' },
  { value: 'other', label: '其他' },
];

/** 按 Unicode 码点计数，避免把单个表情算成两个字 */
function charCount(s: string): number {
  return Array.from(s).length;
}

export function validateDispute(reasonCode: string, detail: string): string {
  // 先校验说明：没写说明时不论是否选了类型，都要提示补说明
  const text = String(detail || '').trim();
  if (!text) return '请填写异议说明';
  if (!reasonCode) return '请选择异议类型';
  if (charCount(text) < DISPUTE_DETAIL_MIN) return '异议说明至少 ' + DISPUTE_DETAIL_MIN + ' 个字';
  if (charCount(text) > DISPUTE_DETAIL_MAX) return '异议说明不能超过 ' + DISPUTE_DETAIL_MAX + ' 个字';
  return '';
}