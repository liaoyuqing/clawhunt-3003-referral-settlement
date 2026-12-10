// calc_trace 通俗说明：把后端给的 steps（首笔实收 × 比例 → 阶梯系数 → 封顶）按顺序渲染，
// 只做展示层格式化（分 → 元、千分位系数 → ×1.2），不做任何金额计算。
import { formatYuan } from '../../utils/money';
import { formatStepFactor } from '../../utils/format';
import type { CalcStep } from '../../types/referral';

interface StepView extends CalcStep {
  valueText: string;
  stepNo: number;
}

Component({
  properties: {
    steps: { type: Array, value: [] as CalcStep[] },
    ruleVersion: { type: String, value: '' },
  },
  data: {
    view: [] as StepView[],
  },
  observers: {
    'steps, ruleVersion': function (steps: CalcStep[]) {
      const list = Array.isArray(steps) ? steps : [];
      const view: StepView[] = list.map(function (s, i) {
        let valueText = '';
        if (s.value_kind === 'cents') {
          valueText = formatYuan(s.value);
        } else if (s.value_kind === 'milli') {
          valueText = formatStepFactor(s.value);
        }
        return Object.assign({}, s, { valueText: valueText, stepNo: i + 1 });
      });
      this.setData({ view: view });
    },
  },
});
