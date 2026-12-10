// 金额展示组件：入参必须是整数分，组件只调用 formatYuan 得到字符串，不做任何运算。
import { formatYuan } from '../../utils/money';

Component({
  properties: {
    cents: { type: Number, value: 0 },
    size: { type: String, value: 'normal' },
  },
  data: { text: '', negative: false },
  observers: {
    cents: function (cents: number) {
      const text = formatYuan(cents);
      this.setData({ text: text, negative: text.charAt(0) === '-' });
    },
  },
});
