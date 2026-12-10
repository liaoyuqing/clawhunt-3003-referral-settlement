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
npm run test:jest           # jest --runInBand（63 个用例）
npm run test:evidence       # 跑纯函数并把实测结果写入 delivery-evidence/run-summary.json（31 条）
```

`npm run test:evidence` 依赖 `dist-evidence/`：

```bash
npx tsc --outDir dist-evidence --rootDir . --module commonjs --target es2020 --skipLibCheck \
  miniprogram/utils/money.ts miniprogram/utils/format.ts miniprogram/utils/dispute.ts \
  miniprogram/utils/invoice.ts miniprogram/utils/pad.ts
node tools/capture-evidence.js
```

## 在微信开发者工具里运行（编译 + 截图）

仓库里只放 `.ts` 源码，`.js` 由开发者工具或下面的 tsc 命令生成（已在 `.gitignore` 里排除 `miniprogram/**/*.js`）。

```bash
# 1) 构建 TDesign 的 miniprogram_npm（离线复制 node_modules/tdesign-miniprogram → miniprogram/miniprogram_npm）
node tools/run-miniprogram-npm.cjs

# 2) 把 TS 编译到同目录（tsconfig.build.json：noEmit=false、outDir=miniprogram）
npx tsc -p tsconfig.build.json

# 3) 开发者工具导入本目录，appid 用测试号 touristappid，miniprogramRoot=miniprogram/
#    然后选「编译模式」A/B/C/D（project.config.json 的 condition 已配好），
#    或直接打开 pages/referral/rewards?scenario=A、pages/referral/statement?scenario=B|C|D
```

## 截图（`docs/screenshots/`）

全部来自微信开发者工具模拟器（默认机型，画面 435×939 JPEG），`npx tsc -p tsconfig.build.json` 后逐个编译模式抓取：

| 文件 | 场景 | 页面 / 参数 | 能看到什么 |
| --- | --- | --- | --- |
| `A-rewards-pending.jpg` | A 待确认 | `pages/referral/rewards?scenario=A` | 三金额 ¥1,280.00 / ¥2,280.00 / ¥630.00 + 接口原值 128000 / 228000 / 63000 分、5 条明细、末条 `-¥540.00` 与冲回原因 |
| `A-rewards-trace.jpg` | A 待确认 | 同上，点开第 3 条 Dune Labs | calc_trace 三步：首笔实收 × 比例 = ¥45,500.00 → 阶梯系数 ×1.2 → 封顶 ¥3,000.00 |
| `B-statement.jpg` | B 已确认 | `pages/referral/statement?scenario=B` | 状态「已确认」、确认时间、明细、结转 ¥0.00、代扣税额 -¥64.00、实付 ¥1,676.00、尾号 4271，无确认/异议按钮 |
| `C-statement.jpg` | C 已付款 | `pages/referral/statement?scenario=C` | 状态「已付款」、确认时间与打款时间 |
| `D-statement.jpg` | D 含负数冲回行 | `pages/referral/statement?scenario=D` | 待确认 + 7 天提示、两条冲回行 `-¥540.00` / `-¥880.00` 与原因、代扣税额 -¥72.00、实付 ¥788.00 |
| `D-statement-actions.jpg` | D 同页滑到底 | 同上 + 页面滚动 | 「提出异议」「确认无误」两个按钮 |

## 目录

```
miniprogram/
  app.json / app.js / app.wxss / sitemap.json   小程序入口
  styles/shared.wxss                            共享布局（.page / .card / .row / .muted / .divider）
  pages/referral/rewards.*                      奖励页（三金额 / 明细 / calc_trace 展开）
  pages/referral/statement.*                    结算单页（确认 / 异议 / 发票上传）
  components/step-trace/                        calc_trace 三步骤组件
  components/amount/                            金额展示组件（负数加 class）
  utils/money.ts                                整数分 → 元（纯字符串拆位）
  utils/format.ts                               milli / bp / 日期 展示格式化
  utils/view.ts                                 接口数据 → 视图模型
  utils/dispute.ts                              异议说明校验
  utils/invoice.ts                              发票类型与大小校验
  utils/contract.ts                             接口封装（mock 与真实接口二选一）
  mock/referral-mock.ts                         四种情况的虚构数据
tests/                                          jest 用例（页面级 + 纯函数级）
tools/                                          证据采集与 miniprogram_npm 构建脚本
docs/screenshots/                               模拟器截图
```