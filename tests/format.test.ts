// 系数 / 比例 / 日期的展示格式化：只按十进制位切开，不做除法与浮点四舍五入。
import { formatMilli, formatStepFactor, formatRate, formatDateTime, formatDate, stripTailZeros } from '../miniprogram/utils/format';
import { formatNegatedYuan } from '../miniprogram/utils/money';

describe('formatMilli：千分位整数 → 倍数文字', () => {
  const cases: [number, string][] = [
    [1000, '1'],
    [1200, '1.2'],
    [1250, '1.25'],
    [800, '0.8'],
    [1500, '1.5'],
    [1750, '1.75'],
    [10000, '10'],
    [1, '0.001'],
  ];
  test.each(cases)('%i → %s', (milli, expected) => {
    expect(formatMilli(milli)).toBe(expected);
  });

  test('阶梯系数带乘号前缀', () => {
    expect(formatStepFactor(1200)).toBe('\u00d7' + '1.2');
    expect(formatStepFactor(800)).toBe('\u00d7' + '0.8');
    expect(formatStepFactor(1000)).toBe('\u00d7' + '1');
  });
});

describe('formatRate：万分位 → 百分比', () => {
  test('600 表示 6%，650 表示 6.5%', () => {
    expect(formatRate(600)).toBe('6%');
    expect(formatRate(650)).toBe('6.5%');
    expect(formatRate(500)).toBe('5%');
    expect(formatRate(1000)).toBe('10%');
  });
});

describe('时间与日期展示', () => {
  test('ISO 串截到分钟', () => {
    expect(formatDateTime('2026-11-18T14:20:00+08:00')).toBe('2026-11-18 14:20');
    expect(formatDateTime('')).toBe('');
  });
  test('结算单期间用点分隔', () => {
    expect(formatDate('2026-11-01')).toBe('2026.11.01');
    expect(formatDate('2026-11-30')).toBe('2026.11.30');
  });
  test('去尾零：整段是 0 时返回空串，不做替换', () => {
    expect(stripTailZeros('00')).toBe('');
    expect(stripTailZeros('50')).toBe('5');
    expect(stripTailZeros('25')).toBe('25');
  });
});
describe('formatNegatedYuan：扣减类金额展示为 -¥ 形式', () => {
  test('正数税额显示成 -¥64.00，负数输入不重复加号', () => {
    expect(formatNegatedYuan(6400)).toBe('-¥64.00');
    expect(formatNegatedYuan(7200)).toBe('-¥72.00');
    expect(formatNegatedYuan(-500)).toBe('-¥5.00');
  });
  test('非整数分直接报错', () => {
    expect(() => formatNegatedYuan(1.5)).toThrow('金额必须以整数分传入');
  });
});
