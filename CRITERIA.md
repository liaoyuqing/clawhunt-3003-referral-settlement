# 3003 验收条款对照（我的奖励 pages/referral/rewards + 结算单确认 pages/referral/statement）

取证分层（按复核意见：弃用整页 text 断言，改为三层证据）：
- L1 视图模型层：直接执行页面逻辑（onLoad / onToggleTrace / onConfirm / onSubmitDispute / applyInvoiceFile），断言 setData 的字段 —— `tests/*.test.ts` 与 `node tools/simulate-pages.js`、`node tools/simulate-rewards.js`。
- L2 模板静态层：对 *.wxml 源码做绑定 token / 禁用方法调用断言 —— `tests/rewards.test.ts`、`tests/statement.test.ts` 内的 [模板静态] 用例与 `node tools/check-templates.js`。
- L3 截图：微信开发者工具模拟器真实截图 `docs/screenshots/`（435×939 JPEG）。

取证环境：Windows 11、Node v26.13.1、TypeScript 5.9.3、Jest 29.7.0；依赖来自共享池 junction，无境外第三方 SDK。

共 14 条 = 官方验收 3 条（AC1–AC3）+ 需求正文要点 11 条（R1–R11）；官方 3 条在「#」列标注 AC。

官方 3 条与正文要点都可用下列命令在本机离线复跑（无网络、无境外服务）。

| # | 验收条款 | 实现文件:行号 | 证据命令 | 实测结果 |
|---|---------|--------------|---------|---------|
| R1 | 顶部三金额：接口整数分，前端格式化为元两位小数 | miniprogram/utils/money.ts:29 formatYuan；miniprogram/utils/view.ts:26 toSummaryView；miniprogram/pages/referral/rewards.ts:37 | `node tools/simulate-rewards.js`；`npx jest tests/rewards.test.ts` | OK：settled=¥1,280.00 / pending=¥2,280.00 / deferred=¥630.00，原值 128000/228000/63000 |
| R2 | 前端不做任何金额计算 | miniprogram/utils/money.ts:29（字符串拆位）；view.ts:92-111 只格式化 | `node tools/check-no-amount-math.js`；`npx jest tests/statement.test.ts` | no_amount_math=true scanned=13 files=3（`_cents` 参与 + - * / 命中 0 处）；故意不自洽数据（payable_cents:1）页面如实显示 ¥0.01，不按明细求和 |
| R3 | 明细五字段（客户企业名/转化时间/规则版本/金额或积分/状态） | miniprogram/utils/view.ts:43 toRewardRow；miniprogram/pages/referral/rewards.wxml:24-37 | `node tools/simulate-rewards.js` | OK：rows[0]=Bramble Foods 供应链（虚构）/ 2026-11-18 14:20 / R-2026.09 / ¥1,280.00 / 已结算；积分行 '480 积分' |
| R4 | 点击展开 calc_trace，三步通俗说明（首笔实收×比例 → 阶梯系数 → 封顶） | miniprogram/pages/referral/rewards.ts:44 onToggleTrace；rewards.wxml:38-46；miniprogram/utils/format.ts:34 formatStepFactor | `node tools/simulate-rewards.js`；`npx jest tests/rewards.test.ts` | OK：expandedId '' → 'rr-0003' → 再点回 ''；三步 formula=首笔实收 × 比例/阶梯系数/封顶规则，valueText=¥45,500.00 / ×1.2 / ¥3,000.00 |
| R5 | 结算单：期间/明细行/上期结转/代扣税额/实付金额/银行账号后 4 位 | miniprogram/utils/view.ts:92 toStatementView；view.ts:61 toLineView；statement.wxml:20-37 | `node tools/simulate-pages.js` | OK：periodText='2026.11.01 — 2026.11.30'，carry ¥0.00，tax -¥64.00，payable ¥1,676.00，尾号 4271 |
| R6 | pending_confirmation 下才有「确认无误」「提出异议」 | miniprogram/pages/referral/statement.ts:47 onConfirm；statement.wxml:52 的 `wx:if="{{st.pending}}"` | `node tools/simulate-pages.js`；`npx jest tests/statement.test.ts` | OK：A/D pending=true，B/C pending=false；B 下 onConfirm 不会发请求 |
| R7 | 异议必须填说明才能提交 | miniprogram/utils/dispute.ts:20 validateDispute；miniprogram/pages/referral/statement.ts:77 onSubmitDispute | `node tools/simulate-pages.js`；`npx jest tests/dispute.test.ts` | OK：未填说明 → disputeError='请填写异议说明'，弹层仍开、submitDispute 0 次调用 |
| R8 | 提示「7 天内未处理将视为确认」 | statement.wxml:12；view.ts:106 deadlineText | `node tools/check-templates.js`；`npx jest tests/statement.test.ts` | OK：文案命中；deadlineText='2026-12-14 23:59' |
| R9 | 发票上传 PDF/JPG ≤10MB，超大与错类型报错 | miniprogram/utils/invoice.ts:24 validateInvoiceFile；statement.ts:116 applyInvoiceFile | `node tools/simulate-pages.js`；`node tools/capture-evidence.js` | OK：10485761B → '文件超过 10MB 上限，请压缩后再上传'；.png → '只支持 PDF 或 JPG 格式，当前是 .png 文件'；10485760B 与 1MB jpg 通过 |
| R10 | mock 覆盖待确认/已确认/已付款/含负数冲回行 | miniprogram/mock/referral-mock.ts；miniprogram/utils/contract.ts:17/23 | `node tools/simulate-pages.js`（A/B/C/D 四场景） | OK：A 待确认、B 已确认、C 已付款、D 待确认且 2 条负数行 |
| R11 | 负数冲回行格式化为 -¥ 形式并带原因 | miniprogram/utils/money.ts:29；view.ts:61 toLineView；statement.wxml:23/27 | `node tools/simulate-pages.js`；`node tools/capture-evidence.js` | OK：['-¥540.00','冲回原因：客户在 7 天内退款']、['-¥880.00','冲回原因：重复推荐被驳回'] |
| AC1 | 格式化为元两位小数（0/1/99/100/123456 分） | money.ts:29 | `node tools/money-check.js`（MONEY_CHECK=OK cases=8）；`npx jest tests/money.test.ts` | OK：¥0.00 / ¥0.01 / ¥0.99 / ¥1.00 / ¥1,234.56 |
| AC2 | 负数行以 - 前缀显示并带原因（截图可见） | 同上 + docs/screenshots/D-statement.jpg（整页）、D-statement-detail.jpg（明细区 2× 特写） | 截图 + L1 断言 | 截图与断言一致：`-¥540.00` / `-¥880.00` / `-¥72.00` 与「冲回原因：客户在 7 天内退款 / 重复推荐被驳回」均清晰可读 |
| AC3 | 异议未填说明不能提交 | dispute.ts:20；statement.ts:77 | `node tools/simulate-pages.js`；`npx jest tests/dispute.test.ts` | OK：见 #7 |

## 复现命令（全新环境）

```
npm install
npx tsc --noEmit                              # 0 错误
node jest-run.mjs                             # 5 suites / 88 tests 全绿（PASS=88 FAIL=0）
node tools/check-templates.js                 # 13 条模板静态断言
node tools/money-check.js                     # 纯 Node 金额自检：MONEY_CHECK=OK cases=8
node tools/check-no-amount-math.js            # 金额算术守卫：no_amount_math=true scanned=13 files=3
node tools/simulate-pages.js                  # 32 条结算单页面实测
node tools/simulate-rewards.js                # 12 条奖励页实测
npx tsc --outDir dist-evidence --rootDir . --module commonjs --target es2020 --skipLibCheck --types node miniprogram/utils/money.ts miniprogram/utils/format.ts miniprogram/utils/dispute.ts miniprogram/utils/invoice.ts miniprogram/utils/view.ts miniprogram/utils/pad.ts miniprogram/mock/referral-mock.ts
node tools/capture-evidence.js                # 32 条纯函数实测
```

## 未覆盖 / 已知边界

- 截图来自微信开发者工具模拟器默认机型 435×939；窄屏与超长企业名只做了 CSS 兜底（min-width:0 + 换行），未逐机型实测。A/B/C/D 整页与 D 明细特写为本轮经开发者工具自动化桥重拍，`A-rewards-trace.jpg`（展开 calc_trace）沿用上一版，该页面本轮源码未改动。
- TDesign 组件（t-button / t-popup / t-radio-group / t-textarea）在真机上的视觉与手势未实测；逻辑层通过直接调用页面方法覆盖。
- contract.ts 目前读内置 mock，接真实后端只需替换四个函数内部实现，签名已按整数分设计。
- 发票只做选择与前置校验，未实现真实 wx.uploadFile 上传与回执；异议提交后的工单状态流转不在本单范围。
- 代扣税额是扣减项：模板绑 `st.taxTextNegative = formatNegatedYuan(tax_cents)`，恒以 `-¥` 开头，只拼字符不取反、不算术；正常契约（税额为非负整数分）下它与 `st.taxText` 逐字符相同（L1 用例断言两者相等）。若后端把税额传成负数分，`taxTextNegative` 仍是 `-¥64.00` 而 `taxText` 会变成 `-¥-64.00`；接口侧按「非负整数分」约束。