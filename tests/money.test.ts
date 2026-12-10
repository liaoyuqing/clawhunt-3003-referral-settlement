// 验收条款 1：金额格式化函数对 0、1、99、100、123456 分的输出正确。
// 同时锁定「纯展示、不做运算」：源码里没有针对金额的算术表达式。
import * as fs from 'fs';
import * as path from 'path';
import { formatYuan, formatMoney, splitCents, centsToRawText, formatNegatedYuan } from '../miniprogram/utils/money';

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

describe('符号契约 formatNegatedYuan：负分值保留、零与正分值补负号（只拼字符，不取反）', () => {
  test('接口已给负分值（-6400 / -7200）→ 原样保留负号，绝对值正确', () => {
    expect(formatNegatedYuan(-6400)).toBe('-¥' + '64.00');
    expect(formatNegatedYuan(-7200)).toBe('-¥' + '72.00');
    expect(formatNegatedYuan(-54000)).toBe('-¥' + '540.00');
    expect(formatNegatedYuan(-1)).toBe('-¥' + '0.01');
  });

  test('零与最小单位：0 分输出 -¥0.00 的扣减写法，1 分输出 -¥0.01', () => {
    expect(formatNegatedYuan(0)).toBe('-¥' + '0.00');
    expect(formatNegatedYuan(1)).toBe('-¥' + '0.01');
    expect(formatNegatedYuan(-1)).toBe('-¥' + '0.01');
    expect(formatYuan(0)).toBe('¥' + '0.00'); // 普通金额的零不带负号，两者互不影响
  });

  test('接口给正分值而业务上是扣减 → 补负号，但从不把负数翻成正数', () => {
    expect(formatNegatedYuan(6400)).toBe('-¥' + '64.00');
    expect(formatNegatedYuan(6400)).toBe(formatNegatedYuan(-6400)); // 正负同值输出一致：负值没被翻正
    expect(formatNegatedYuan(-6400)).not.toBe(formatYuan(6400));
  });

  test('非整数分仍然抛错，与 formatYuan 同一道校验', () => {
    expect(() => formatNegatedYuan(1.5)).toThrow(TypeError);
    expect(() => formatNegatedYuan(NaN)).toThrow(TypeError);
  });
});

describe('源码层证据：页面不做金额计算', () => {
  const read = (p: string) => fs.readFileSync(path.join(MINI, p), 'utf8');
  const pageFiles = ['pages/referral/rewards.ts', 'pages/referral/statement.ts', 'utils/view.ts', 'utils/money.ts', 'utils/format.ts'];
  // 只认真正的算术表达式：运算符左右都是数字 / 金额字段 / 同一行出现的变量（排除 import/export 路径里的 '...'）
  const ARITH = /(?:^|[^\w.\{\(])(-?\d+|\w*(?:cents|amount|tax|carry|payable|settled|pending|deferred)\w*)(\s*[-+*/%]\s*)(-?\d+|\w*(?:cents|amount|tax|carry|payable|settled|pending|deferred)\w*)(?![\w.'])/i;
  // 放行清单只留字符串切片 / 补位（不涉及算术）；负号剥离写成 charAt(0) === '-' 分支，不放行取反
  const ALLOWED = [/slice\(/, /padStart\(/];
  const BANNED = [/\bMath\.(?:round|floor|ceil|abs)\b/, /\bNumber\([^)]*\)\s*\*/, /\/\s*100\b/, /\*\s*100\b/];

  test('金额相关源码里没有针对金额的加减乘除', () => {
    const offenders: { file: string; line: number; code: string; text: string }[] = [];
    for (const f of pageFiles) {
      const src = read(f);
      // 去掉块注释 / 行注释后再扫，避免注释里的说明性算式误报
      src.replace(/\/\*[\s\S]*?\*\//g, '').split(/\r?\n/).forEach((codeText, i) => {
        const line = codeText.replace(/\/\/.*$/, '');
        if (/^\s*(\/\/|\*|import |export \{|from )/.test(line)) return; // 注释与 import 语句
        if (ALLOWED.some((re) => re.test(line))) return; // 明确放行的字符切片 / 负号取反（等价于 abs）
        const m = line.match(ARITH);
        if (m) offenders.push({ file: f, line: i + 1, code: m[2], text: line.trim() });
      });
    }
    expect(offenders).toEqual([]);
  });

  test('源码里没有 Math 舍入 / ×100 ÷100 之类把「分」与「元」互换的写法', () => {
    const banned: string[] = [];
    pageFiles.forEach((f) => {
      read(f).split(/\r?\n/).forEach((line, i) => {
        const codeText = line.replace(/\/\/.*$/, '');
        if (BANNED.some((re) => re.test(codeText))) banned.push(f + ':' + (i + 1) + ' ' + codeText.trim());
      });
    });
    expect(banned).toEqual([]);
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