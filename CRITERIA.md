# 验收条款对照（3003）

| # | 条款 | 实现 | 证据命令 | 实测结果 |
| --- | --- | --- | --- | --- |
| 1 | rewards 顶部三金额（已结算/待结算/暂缓），接口整数分、前端格式化为元两位小数 | `miniprogram/pages/referral/rewards.ts:26` → `utils/view.ts:26`；`utils/money.ts:21` formatYuan | `npx jest --runInBand tests/rewards.test.ts` | PASS：¥1,280.00 / ¥2,280.00 / ¥630.00，原值 128000/228000/63000；截图 `docs/screenshots/A-rewards-pending.jpg` |
| 2 | 前端不做金额计算 | `utils/money.ts`、`utils/view.ts` 无金额四则运算（tests/money.test.ts 源码扫描断言） | `npx jest --runInBand tests/money.test.ts` | PASS |
| 3 | 明细行含客户企业名、转化时间、规则版本、金额或积分、状态 | `utils/view.ts:43` + `rewards.wxml:27` | `npx jest --runInBand tests/rewards.test.ts` | PASS |
| 4 | 点开展开 calc_trace 三步骤（首笔实收 × 比例 → 阶梯系数 → 封顶） | `rewards.ts:44` + `components/step-trace` + `rewards.wxml:40` | `npx jest --runInBand tests/rewards.test.ts` | PASS；截图 `A-rewards-trace.jpg` |
| 5 | statement 期间、明细行、上期结转、代扣税额、实付金额、尾号 4 位 | `utils/view.ts:92` + `statement.wxml` | `npx jest --runInBand tests/statement.test.ts` | PASS：2026.11.01—2026.11.30 / ¥0.00 / 税额 `-¥64.00` / ¥1,676.00 / 尾号 4271 |
| 5b | 代扣税额以 -¥ 形式展示（WXML 不调方法） | `utils/money.ts:62 formatNegatedYuan` + `view.ts:99` + `statement.wxml:34` | `npx jest --runInBand tests/statement.test.ts tests/format.test.ts` | PASS：B/C `-¥64.00`、D `-¥72.00`；单测断言 wxml 不含 `taxText.slice` |
| 6 | pending_confirmation 下「确认无误」「提出异议」 | `statement.wxml:53-54` + `statement.ts:47/60` | statement 测试 | PASS；截图 `D-statement-actions.jpg` |
| 7 | 异议必须填说明才能提交 | `utils/dispute.ts:20` + `statement.ts:77` | `npx jest --runInBand tests/dispute.test.ts` | PASS：空说明返回「请填写异议说明」，submitDispute 调用 0 次 |
| 8 | 7 天内未处理视为确认提示 | `statement.wxml:12` | statement 测试断言文案 | PASS |
| 9 | 发票 PDF/JPG ≤10MB，超大与错类型报错 | `utils/invoice.ts:24` (MAX 10485760) | `npx jest --runInBand tests/statement.test.ts` | PASS：10485760 通过、10485761 拒绝、png 拒绝 |
| 10 | mock 覆盖待确认/已确认/已付款/含负数冲回行 | `miniprogram/mock/referral-mock.ts` | `npx jest --runInBand` | PASS；截图 A/B/C/D |
| 10b | D 结算单金额自洽（明细和 − 税额 = 实付） | `mock/referral-mock.ts` payable_cents 78800 | `npx jest --runInBand tests/statement.test.ts` | PASS：86000 − 7200 = 78800 → ¥788.00 |
| 11 | 负数行格式化为 -¥ 形式并带原因 | `utils/money.ts:21` + `view.ts:61` | `npx jest --runInBand tests/money.test.ts` | PASS：-54000 → -¥540.00、-88000 → -¥880.00 |
| AC1 | 格式化函数 0/1/99/100/123456 分 | `utils/money.ts:21` | `node tools/capture-evidence.js` | PASS：¥0.00 / ¥0.01 / ¥0.99 / ¥1.00 / ¥1,234.56 |
| AC2 | 含负数冲回行的结算单里负数以「-」前缀显示并带原因 | `statement.wxml:20/23` | `npx jest --runInBand tests/statement.test.ts` + 截图 | PASS：`docs/screenshots/D-statement.jpg` |
| AC3 | 提出异议未填说明不能提交 | `utils/dispute.ts:20` | `npx jest --runInBand tests/dispute.test.ts` | PASS |
