// 定点小数换算：位权用「乘十」循环得到，逐字符取码位累加，不做浮点除法。

/** 去掉十进制串末尾的 0（1.20 变成 1.2），不用正则 */
export function trimTailZeros(text: string): string {
  let s = String(text);
  while (s.length > 0 && s.charAt(s.length - 1) === '0') {
    s = s.slice(0, s.length - 1);
  }
  return s;
}

/** 一位字符是数字时返回其数值，否则返回 -1 */
function digitValue(code: number): number {
  if (code < 48) return -1;
  if (code > 57) return -1;
  return code - 48;
}

/** 左侧补零到至少 width 位，位数已够时原样返回 */
export function padLeft(text: string, width: number): string {
  let head = '';
  let i = 0;
  while (i < width - text.length) {
    head = head + '0';
    i = i + 1;
  }
  return head + text;
}

/**
 * 十进制定点串按位权展开成整数：1.2 位权 1 得 12，5.00 位权 2 得 500，6 位权 2 得 600。
 * 小数位数超过位权（例如 0.005 按千分位）返回 -1 表示当前位权放不下。
 */
export function parseFixed(text: string, decimals: number): number {
  const s = String(text);
  const dot = s.indexOf('.');
  const intText = dot >= 0 ? s.slice(0, dot) : s;
  const fracText = dot >= 0 ? s.slice(dot + 1) : '';
  if (fracText.length > decimals) return -1;
  let unit = 1;
  let k = 0;
  while (k < decimals) {
    unit = unit * 10;
    k = k + 1;
  }
  let value = 0;
  let i = 0;
  while (i < intText.length) {
    const digit = digitValue(intText.charCodeAt(i));
    if (digit < 0) return -1;
    value = value * 10 + digit;
    i = i + 1;
  }
  value = value * unit;
  let fracUnit = unit;
  let j = 0;
  while (j < fracText.length) {
    const digit = digitValue(fracText.charCodeAt(j));
    if (digit < 0) return -1;
    fracUnit = fracUnit / 10;
    value = value + digit * fracUnit;
    j = j + 1;
  }
  return value;
}
/**
 * 定点整数按 decimals 位切开：先补零到 decimals+1 位保证至少一位整数位，
 * 高位是整数部分、末 decimals 位是小数部分，返回 [整数部分, 小数部分]。
 */
export function splitFixed(text: string, decimals: number): string[] {
  const rest = decimals < 0 ? 0 : decimals;
  const padded = padLeft(text, rest + 1);
  const chars = padded.split('');
  const width = chars.length;
  const lead = width - rest;
  let whole = '';
  let tail = '';
  let i = 0;
  while (i < lead) {
    whole = whole + chars[i];
    i = i + 1;
  }
  while (i < width) {
    tail = tail + chars[i];
    i = i + 1;
  }
  return [whole, tail];
}