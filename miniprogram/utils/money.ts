// 金额格式化：接口一律返回整数分，本模块只把「分」的十进制字符串做末两位拆位与补零，
// 不做任何加减乘除、不做四舍五入、不做比例换算——金额计算全部在后端完成。

export interface MoneyFormatResult {
  /** 展示文本，如 ¥1,234.56、-¥12.30 */
  text: string;
  /** 是否为负数冲回（冲正/扣回）行 */
  negative: boolean;
}

const UNSIGNED = /^\d+(?:\.\d+)?$/;

function assertIntegerCents(cents: unknown): number {
  if (typeof cents !== 'number' || !Number.isInteger(cents)) {
    throw new TypeError('金额必须以整数分传入，收到: ' + String(cents));
  }
  return cents;
}

/** 整数分的十进制数字串 + 是否有负号 → 展示文本；全程只做拆位，不碰数值 */
function renderCentsDigits(plain: string, negative: boolean): string {
  const raw = plain.padStart(3, '0');
  const fen = raw.slice(-2); // 角分：末两位
  const yuan = raw.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); // 元：其余高位，千分位
  return (negative ? '-' : '') + '¥' + yuan + '.' + fen;
}

/** 整数分 → 元字符串（两位小数、千分位分隔、负数前置「-」） */
export function formatYuan(cents: number): string {
  assertIntegerCents(cents);
  // 负号只从字符串首字符剥离，数值本身不做任何运算
  const plain = String(cents);
  const negative = plain.charAt(0) === '-';
  return renderCentsDigits(negative ? plain.slice(1) : plain, negative);
}

/** 扣减类金额的兜底格式化：接口给正数时补一个负号（只拼字符），给负数时同样保留负号，从不把负数翻正 */
export function formatNegatedYuan(cents: number): string {
  assertIntegerCents(cents);
  const plain = String(cents);
  // 负号先从首字符剥掉，再由渲染层恒定拼一个「-」，输出恒为扣减形态（绝不出现「-¥-64.00」）
  return renderCentsDigits(plain.charAt(0) === '-' ? plain.slice(1) : plain, true);
}

// 符号契约：扣减类金额（个税、冲回行）由接口直接给「已带负号的分值」，
// 页面用 formatYuan 原样保留负号，不取反、不重算；formatNegatedYuan 只作为
// 旧接口给正数时的兜底（页面上没有调用），它同样只拼字符，不参与求和求差。

/** 带负数判断的格式化，WXML 直接取 text / negative */
export function formatMoney(cents: number): MoneyFormatResult {
  const text = formatYuan(cents);
  return { text: text, negative: text.charAt(0) === '-' };
}

/** 校验并原样保留接口返回的整数分文本（如 "123456"），用于「接口原值」展示与断言 */
export function centsToRawText(raw: string | number): string {
  const s = String(raw);
  if (!UNSIGNED.test(s) || s.indexOf('.') !== -1) {
    throw new TypeError('整数分必须是纯数字整数，收到: ' + s);
  }
  return s;
}

/** 拆分「元 / 角分」两段用于大字展示（如 ¥1,234 与 56），不改变数值 */
export function splitCents(cents: number): MoneyFormatResult & { major: string; minor: string } {
  const text = formatYuan(cents);
  const dot = text.indexOf('.');
  return {
    text: text,
    negative: text.charAt(0) === '-',
    major: text.slice(0, dot),
    minor: text.slice(dot + 1),
  };
}