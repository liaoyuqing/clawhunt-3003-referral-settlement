# 3003 验收条款对照（我的奖励 + 结算单确认页）

取证环境：Windows 11 + Node v26.13.1 + TypeScript 5.9.3 + Jest 29.7.0；微信开发者工具未取得自动化授权，故无模拟器截图，证据为 jest 真实输出与纯函数实测 JSON。

| # | 验收条款 | 实现文件:行号 | 证据命令 | 实测结果 |
|---|---------|--------------|---------|---------|
| 1 | 顶部三金额：接口整数分，前端格式化为元两位小数 | miniprogram/utils/money.ts:21 formatYuan；miniprogram/utils/view.ts:26 toSummaryView；miniprogram/pages/referral/rewards.ts:37 | `npx jest tests/money.test.ts tests/rewards.test.ts` | PASS；formatYuan(123456)= ¥1,234.56，toSummaryView 三值 ¥1,280.00 / ¥2,280.00 / ¥630.00，且 settledRaw='128000' |
| 2 | 前端不做任何金额计算 | money.ts:21（只做字符串拆位）；rewards.ts:11 / statement.ts 无算术；测试源码扫描 | `npx jest tests/money.test.ts`（源码层证据 describe） | PASS；扫描 4 个文件 0 处金额算术 |
| 3 | 明细五字段（企业名/转化时间/规则版本/金额或积分/状态） | view.ts:43 toRewardRow；rewards.wxml:27-37 | `npx jest tests/rewards.test.ts` | PASS；rows[0] 五字段匹配，积分行 pointsText='480 积分' |
| 4 | 点击展开 calc_trace，三步：首笔实收×比例 → 阶梯系数 → 封顶 | rewards.ts:44 onToggleTrace；rewards.wxml:38-48；format.ts:34 formatStepFactor | `npx jest tests/rewards.test.ts` | PASS；steps key=[first_payment_amount,tier_factor,cap]，valueText=¥45,500.00 / ×1.2 / ¥3,000.00 |
| 5 | 结算单：期间/明细/上期结转/代扣税额/实付/账号后 4 位 | view.ts:91 toStatementView；view.ts:61 toLineView；statement.wxml:6-38 | `npx jest tests/statement.test.ts` | PASS；periodText='2026.11.01 — 2026.11.30'，carry ¥0.00，tax ¥64.00，payable ¥1,676.00，tail4='4271' |
| 6 | pending_confirmation 才有「确认无误」「提出异议」 | statement.ts:47 onConfirm；statement.wxml:52-55 | `npx jest tests/statement.test.ts` | PASS；A/D pending=true，B/C false；onConfirm 在 B 下调用 0 次 |
| 7 | 异议未填说明不能提交 | dispute.ts:20 validateDispute；statement.ts:77 onSubmitDispute（81 行先校验） | `npx jest tests/dispute.test.ts` | PASS；空/空白说明 → '请填写异议说明'，submitDispute 0 次调用 |
| 8 | 7 天内未处理将视为确认 | statement.wxml:12；view.ts:91 deadlineText | `npx jest tests/statement.test.ts` | PASS；文案含 '7 天内未处理将视为确认'，deadline='2026-12-14 23:59' |
| 9 | 发票 PDF/JPG ≤10MB，超大与错类型报错 | invoice.ts:24 validateInvoiceFile；statement.ts:116 applyInvoiceFile | `npx jest tests/statement.test.ts; node tools/capture-evidence.js` | PASS；10485760B ok，10485761B 报 '文件超过 10MB 上限…'，.png 报 '只支持 PDF 或 JPG…' |
| 10 | mock 覆盖待确认/已确认/已付款/含负数冲回行 | miniprogram/mock/referral-mock.ts:169-245；contract.ts:17/23 | `npx jest tests/rewards.test.ts` | PASS；A5 条/B4 条/C3 条，D 结算单 2 条负数行 |
| 11 | 负数行显示为 -¥ 形式 | money.ts:21；view.ts:61；statement.wxml:23 | `npx jest tests/money.test.ts tests/statement.test.ts` | PASS；-54000 → '-¥540.00'，-88000 → '-¥880.00'，并带冲回原因 |

## 复现命令（全新环境）

```
npm install
npm run typecheck      # tsc --noEmit，0 错误
npm run test:jest      # 5 suites / 58 tests 全绿
npx tsc --outDir dist-evidence --rootDir . --module commonjs --target es2020 --skipLibCheck miniprogram/utils/money.ts miniprogram/utils/format.ts miniprogram/utils/dispute.ts miniprogram/utils/invoice.ts miniprogram/utils/pad.ts
node tools/capture-evidence.js   # 28 条实测
```

## 未覆盖 / 已知边界

- 未获得开发者工具自动化授权（cli 返回授权超时），无模拟器截图；WXML 渲染只做了绑定 token 断言与静态结构断言。
- TDesign 组件（t-button / t-popup / t-radio-group / t-textarea）在真机上的交互未实测，逻辑层用页面方法直接调用覆盖。
- 真实后端接口未接入：contract.ts 目前读 mock，切真实接口需替换 fetchRewards/fetchStatement/confirmStatement/submitDispute 内部实现。
- 发票仅做前置校验，未做实际上传与回执渲染。
