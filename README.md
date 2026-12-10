# 3003 我的奖励与结算单确认页（微信小程序）

微信原生小程序 + TypeScript + TDesign 组件。两个页面：

- `pages/referral/rewards` 我的奖励：顶部三金额（已结算 / 待结算 / 暂缓）、奖励明细、点开展示 calc_trace 三步说明。
- `pages/referral/statement` 结算单确认：期间、明细行、上期结转、代扣税额、实付金额、银行账号后 4 位、确认 / 异议、发票上传校验。

## 金额约定

接口一律返回**整数分**（`*_cents`）。前端只做「分 → 元」的字符串拆分（`miniprogram/utils/money.ts` 的 `formatYuan`），
不做任何加减乘除、不做四舍五入、不做比例换算；所有金额计算都在后端。系数 `value_kind: 'milli'` 表示千分位整数（1200 = 1.2 倍），
比例 `value_kind: 'bp'` 表示万分位整数（600 = 6%），同样只用字符串切位（`miniprogram/utils/format.ts`）。

## 本地运行与测试

```bash
npm install                 # 依赖走共享池 junction，见 .dsh/skills/clawhunt-bidding/scripts/deps-pool.mjs
npm run typecheck           # tsc --noEmit
node jest-run.mjs           # jest（5 suites / 88 用例），输出末行为 PASS=88 FAIL=0
npm run build:npm           # 复制 tdesign-miniprogram 到 miniprogram/miniprogram_npm
node tools/check-templates.js   # 13 条模板静态断言 → delivery-evidence/template-summary.json
node tools/money-check.js   # 纯 Node、零依赖的金额自检（不经 jest）：8 个用例，末行 MONEY_CHECK=OK cases=8
node tools/check-no-amount-math.js  # 金额算术守卫：view.ts 与两个页面里 _cents 不参与四则运算
node tools/simulate-pages.js    # 32 条结算单页面实测（onLoad / 异议 / 发票）→ page-sim.json
node tools/simulate-rewards.js  # 12 条奖励页实测（三金额 / 明细 / calc_trace 展开）→ rewards-sim.json
node tools/capture-evidence.js  # 32 条纯函数实测 → run-summary.json
```

`tools/capture-evidence.js` 依赖 `dist-evidence/`，先编译再跑：

```bash
npx tsc --outDir dist-evidence --rootDir . --module commonjs --target es2020 --skipLibCheck --types node \
  miniprogram/utils/money.ts miniprogram/utils/format.ts miniprogram/utils/dispute.ts \
  miniprogram/utils/invoice.ts miniprogram/utils/view.ts miniprogram/utils/pad.ts \
  miniprogram/mock/referral-mock.ts
node tools/capture-evidence.js
```

## 在微信开发者工具里打开

1. 用开发者工具导入本目录（`project.config.json` 已配好 `miniprogramRoot: miniprogram/`，appid 为测试号 `touristappid`）。
2. 编译后首页是 `pages/referral/rewards`。
3. 四种情况用编译模式切换：`project.config.json` 的 `condition.miniprogram.list` 里有 A 待确认 / B 已确认 / C 已付款 / D 含负数冲回行，
   对应 `pages/referral/statement?scenario=A|B|C|D`；奖励页同样支持 `?scenario=`。

## 目录

```
miniprogram/
  pages/referral/rewards.*      奖励页（三金额 / 明细 / calc_trace 展开）
  pages/referral/statement.*    结算单页（确认 / 异议 / 发票上传）
  components/step-trace/        calc_trace 三步骤组件
  components/amount/            金额展示组件（负数加 class）
  utils/money.ts                整数分 → 元（纯字符串拆位）
  utils/format.ts               milli / bp / 日期 展示格式化
  utils/view.ts                 接口数据 → 视图模型
  utils/dispute.ts              异议说明校验
  utils/invoice.ts              发票类型与大小校验
  utils/contract.ts             接口封装（mock 与真实接口二选一）
  mock/referral-mock.ts         四种情况的虚构数据
tests/                          jest 用例（页面级 + 纯函数级）
tools/                          证据采集与 miniprogram_npm 构建脚本
```

## 证据分层

1. **视图模型层**：`tests/*.test.ts` 与 `tools/simulate-pages.js`、`tools/simulate-rewards.js` 直接执行页面逻辑（onLoad / onToggleTrace / onConfirm / onSubmitDispute / applyInvoiceFile），断言 setData 写出的字段；真实输出在 `docs/pages-log.txt`、`docs/rewards-log.txt`。
2. **静态层**：对 `*.wxml` 源码断言绑定 token 与「模板里不调用方法」；`tools/check-no-amount-math.js` 再扫 `view.ts` 与两个页面，断言 `_cents` 不参与 `+ - * /`（`no_amount_math=true scanned=13 files=3`）。输出在 `docs/templates-log.txt`、`docs/no-math-log.txt`。
3. **纯函数层**：`tools/capture-evidence.js` 的 32 条实测在 `docs/evidence-log.txt`。
4. **截图**：`docs/screenshots/` 七张（435×939 JPEG，取自微信开发者工具模拟器自动化桥）。A/B/C/D 四张整页与 D 明细区特写为本轮重拍：D 整页可见 `-¥540.00`、`-¥880.00`、`-¥72.00` 与两条冲回原因，`D-statement-detail.jpg` 是同一张整页的明细区 2 倍放大裁切（870×1060），放大后行内金额与原因文字可直接辨认。

验收条款 → 实现位置 → 证据命令 → 实测结果的完整对照见 `CRITERIA.md`。
