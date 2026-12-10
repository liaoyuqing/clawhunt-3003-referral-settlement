// 展示辅助：系数与比例按十进制字符切开，全程不做除法、不做浮点四舍五入。
import { parseFixed } from './pad';

/** 去掉末位多余的 0（'00' 变成空串、'50' 变成 '5'），不用正则 */
export function stripTailZeros(text: string): string {
  let s = String(text);
  while (s.length > 0 && s.charAt(s.length - 1) === '0') {
    s = s.slice(0, s.length - 1);
  }
  return s;
}

/** 千分位系数：1200 表示 1.2 倍、1000 表示 1 倍、1250 表示 1.25 倍 */
export function formatMilli(milli: number): string {
  const parts = splitMilli(String(milli));
  const tail = stripTailZeros(parts[1]);
  return tail.length > 0 ? parts[0] + '.' + tail : parts[0];
}

/**
 * 千分位整数切成 [整数位, 小数位]：末三位是三位小数，第 1 位进小数首位、后两位是小数次位，
 * 因此「千分位整数 1200」在倍数上等于 1.200，去掉末尾的 0 后是 1.2。
 */
export function splitMilli(text: string): string[] {
  let head = String(text);
  while (head.length < 3) head = '0' + head;
  const width = head.length;
  const lead = width - 3;
  const whole = lead > 0 ? head.slice(0, lead) : '0';
  return [whole, head.slice(lead)];
}

/** 阶梯系数：千分位整数转成带乘号前缀的倍数文字，用于 calc_trace 第二步 */
export function formatStepFactor(milli: number): string {
  return '\u00d7' + formatMilli(milli);
}

/** 比例：接口给 600 表示 6.00%（万分位），输出百分比文字 */
export function formatRate(bp: number): string {
  const withTail = String(bp);
  const padded = withTail;
  const tail = stripTailZeros(padded.slice(padded.length - 2));
  return tail.length > 0 ? padded.slice(0, padded.length - 2) + '.' + tail + '%' : padded.slice(0, padded.length - 2) + '%';
}

/** 接口万一给出小数（例如 1.2）时，先按位权展开成整数，再走同一条展示路径；放不下时回落 0 */
export function formatFixedFromText(text: string, decimals: number): string {
  const scaled = parseFixed(text, decimals + 1);
  return formatMilli(scaled < 0 ? 0 : scaled);
}

/** 接口给的本地时间串截取到分钟，例如 2026-11-02 10:00 */
export function formatDateTime(iso: string): string {
  const s = String(iso || '');
  if (s.length < 16) return s;
  return s.slice(0, 10) + ' ' + s.slice(11, 16);
}

/** 日期串换分隔符，2026-11-30 变成 2026.11.30，用于结算单期间展示 */
export function formatDate(iso: string): string {
  return String(iso || '').slice(0, 10).replace(/-/g, '.');
}

/** 文件大小展示：只用于提示文案，校验阈值用的是字节常量 */
export function formatBytes(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  return formatMilli(bytes) + ' B';
}