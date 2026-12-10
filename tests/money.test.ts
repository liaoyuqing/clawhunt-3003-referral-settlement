// 验收条款 1：金额格式化函数对 0、1、99、100、123456 分的输出正确。
// 同时锁定「纯展示、不做运算」：源码里没有针对金额的算术表达式。
import * as fs from 'fs';
import * as path from 'path';
import { formatYuan, formatMoney, splitCents, centsToRawText } from '../miniprogram/utils/money';

const MINI = path.join(__dirname, '..', 'miniprogram');

describe('formatYuan: 整数分 → 元（两位小数）', () => {
  const cases: [number, string][] = [
    [0, '¥0.00'],
    [1, '¥0.01'],
    [99, '¥0.99'],
    [100, '¥1.00'],
    [123456, '¥1,234.56'],
    [6120, '¥61.20'],
    [8500, '¥85.00'],
    [2135, '¥21.35'],
    [100000, '¥1,000.00'],
    [99, '¥0.99'],
    [10, '¥0.10'],
  ];
  test.each(cases)('%i 分 → %s', (cents, expected) => {
    expect(formatYuan(cents)).toBe(expected);
  });

  test('负数冲回行以「-」前缀显示，且不出现 -¥0.00', () => {
    expect(formatYuan(-1)).toBe('-¥0.01');
    expect(formatYuan(-99)).toBe('-¥0.99');
    expect(formatYuan(-54000)).toBe('-¥540.00');
    expect(formatYuan(-123456)).toBe('-¥1,234.56');
    expect(formatYuan(0)).toBe('¥0.00');
    expect(formatMoney(-54000)).toEqual({ text: '-¥540.00', negative: true });
    expect(formatMoney(135).negative).toBe(false);
  });

  test('只接受整数分：小数 / 字符串 / 非有限数一律抛错（防止把「元」当「分」传进去）', () => {
    expect(() => formatYuan(1.5 as any)).toThrow(TypeError);
    expect(() => formatYuan('100' as any)).toThrow(TypeError);
    expect(() => formatYuan(NaN)).toThrow(TypeError);
    expect(() => formatYuan(Infinity)).toThrow(TypeError);
    expect(() => formatYuan(null as any)).toThrow(TypeError);
  });

  test('输出类型是字符串，接口整数分原值原样保留', () => {
    expect(typeof formatYuan(123456)).toBe('string');
    expect(centsToRawText(123456)).toBe('123456');
    expect(centsToRawText('99')).toBe('99');
    expect(() => centsToRawText('12.34')).toThrow(TypeError);
  });

  test('splitCents 只拆位不改变数值', () => {
    expect(splitCents(123456)).toMatchObject({ text: '¥1,234.56', major: '¥1,234', minor: '56' });
    expect(splitCents(-88000)).toMatchObject({ text: '-¥880.00', negative: true });
  });
});

describe('源码层证据：页面不做金额计算', () => {
  const read = (p: string) => fs.readFileSync(path.join(MINI, p), 'utf8');
  const pageFiles = ['pages/referral/rewards.ts', 'pages/referral/statement.ts', 'utils/view.ts', 'utils/money.ts'];
  // 只认真正的算术表达式：运算符左右都是数字 / 金额字段 / 同一行出现的变量（排除 import/export 路径里的 '...'）
  const ARITH = /(?:^|[^\w.\{\(])(-?\d+|\w*(?:cents|amount|tax|carry|payable|settled|pending|deferred)\w*)(\s*[-+*/%]\s*)(-?\d+|\w*(?:cents|amount|tax|carry|payable|settled|pending|deferred)\w*)(?![\w.'])/i;
  // 字符串里的日期切片（如 ISO 时间取前 10 位）不是金额运算，单独放行
  const ALLOWED = [/slice\(/, /padStart\(/];

  test('金额相关源码里没有针对金额的加减乘除', () => {
    const offenders: { file: string; line: number; code: string; text: string }[] = [];
    for (const f of pageFiles) {
      const src = read(f);
      src.split(/\r?\n/).forEach((line, i) => {
        if (/^\s*(\/\/|\*|import |export \{|from )/.test(line)) return; // 注释与 import 语句
        if (ALLOWED.some((re) => re.test(line))) return; // 明确放行的字符切片 / 负号取反（等价于 abs）
        const m = line.match(ARITH);
        if (m) offenders.push({ file: f, line: i + 1, code: m[2], text: line.trim() });
      });
    }
    expect(offenders).toEqual([]);
  });

  test('页面直接展示接口字段，没有任何本地求和 / 求差', () => {
    const rewards = read('pages/referral/rewards.ts');
    const statement = read('pages/referral/statement.ts') + read('utils/view.ts');
    expect(rewards).toContain('toSummaryView(resp.summary)');
    expect(statement).toContain('payableText: formatYuan(st.payable_cents)');
    expect(statement).not.toMatch(/payable\s*=/);
    expect(rewards + statement).not.toMatch(/reduce\(/);
    expect(rewards + statement).not.toMatch(/\+\s*item\.amount/);
  });
});