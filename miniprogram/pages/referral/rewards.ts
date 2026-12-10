// pages/referral/rewards —— 我的奖励
// 职责边界：本页只做「接口整数分 → 展示字符串」。页面里不出现任何金额加减乘除，
// 三个汇总金额与每条明细金额都由后端算好，页面只调用 utils/view 的格式化函数。
import { fetchRewards } from '../../utils/contract';
import { formatYuan } from '../../utils/money';
import { formatStepFactor } from '../../utils/format';
import { toSummaryView, toRewardRow } from '../../utils/view';
import type { RewardRow, SummaryView } from '../../utils/view';
import type { CalcStep } from '../../types/referral';

function stepValueText(step: CalcStep): string {
  if (step.value_kind === 'cents') return formatYuan(step.value);
  if (step.value_kind === 'milli') return formatStepFactor(step.value);
  return String(step.value);
}

const rewardsPageOptions: Record<string, any> & ThisType<MpPageInstance> = {
  data: {
    scenario: 'A',
    loading: true,
    summary: { settled: '¥0.00', pending: '¥0.00', deferred: '¥0.00', settledRaw: '0', pendingRaw: '0', deferredRaw: '0' } as SummaryView,
    rows: [] as RewardRow[],
    expandedId: '',
  },

  onLoad(query: Record<string, string | undefined>) {
    this.setData({ scenario: (query && query.scenario) || 'A' });
    this.load();
  },

  load() {
    const self = this;
    this.setData({ loading: true });
    fetchRewards(this.data.scenario).then(function (resp) {
      self.setData({
        loading: false,
        summary: toSummaryView(resp.summary),
        rows: resp.items.map(function (item) { return toRewardRow(item, stepValueText); }),
      });
    });
  },

  /** 点击明细行：展开 / 收起 calc_trace 三步说明（首笔实收 × 比例 → 阶梯系数 → 封顶） */
  onToggleTrace(e: WechatMiniprogram.BaseEvent) {
    const id = String(e.currentTarget.dataset.id || '');
    if (!id) return;
    this.setData({ expandedId: this.data.expandedId === id ? '' : id });
  },

  goStatement() {
    wx.navigateTo({ url: '/pages/referral/statement?scenario=' + this.data.scenario });
  },

  onPullDownRefresh() {
    this.load();
    wx.stopPullDownRefresh();
  },
};

Page(rewardsPageOptions);