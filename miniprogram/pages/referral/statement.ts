// pages/referral/statement —— 结算单确认
// 职责边界：期间、明细行、上期结转、代扣税额、实付金额、银行账号后 4 位全部来自接口，
// 页面只把整数分格式化成文字；「实付金额」等任何数字都不在本页参与运算。
import { fetchStatement, confirmStatement, submitDispute } from '../../utils/contract';
import { formatYuan } from '../../utils/money';
import { validateDispute, DISPUTE_REASONS } from '../../utils/dispute';
import { validateInvoiceFile, MAX_INVOICE_BYTES, ALLOWED_MIME } from '../../utils/invoice';
import type { ChosenFile } from '../../utils/invoice';
import type { StatementView } from '../../utils/view';
import { toStatementView } from '../../utils/view';


const SCENARIO_LABEL: Record<string, string> = { A: '待确认', B: '已确认', C: '已付款', D: '含负数冲回行' };

const statementPageOptions: Record<string, any> & ThisType<MpPageInstance> = {
  data: {
    scenario: 'A',
    scenarioLabel: '待确认',
    loading: true,
    st: null as StatementView | null,
    disputeVisible: false,
    disputeReasons: DISPUTE_REASONS.map(function (r) { return { label: r.label, value: r.value }; }),
    disputeReason: '',
    disputeDetail: '',
    disputeError: '',
    invoiceFile: null as ChosenFile | null,
    invoiceError: '',
    invoiceOk: '',
    submitting: false,
  },

  onLoad(query: Record<string, string | undefined>) {
    const scenario = (query && query.scenario) || 'A';
    this.setData({ scenario: scenario, scenarioLabel: SCENARIO_LABEL[scenario] || SCENARIO_LABEL.A });
    this.load();
  },

  load() {
    const self = this;
    this.setData({ loading: true });
    fetchStatement(this.data.scenario).then(function (st) {
      self.setData({ loading: false, st: toStatementView(st) });
    });
  },

  // ── 确认无误 ─────────────────────────────────────────────────────────────
  onConfirm() {
    const self = this;
    const st = this.data.st;
    if (!st || !st.pending || this.data.submitting) return;
    this.setData({ submitting: true });
    confirmStatement(st.id).then(function (resp) {
      self.setData({ submitting: false });
      wx.showToast({ title: resp.message, icon: 'success' });
      self.load();
    });
  },

  // ── 提出异议（必须填写说明）────────────────────────────────────────────
  openDispute() {
    this.setData({ disputeVisible: true, disputeReason: '', disputeDetail: '', disputeError: '' });
  },

  closeDispute() {
    this.setData({ disputeVisible: false });
  },

  onReasonChange(e: WechatMiniprogram.CustomEvent<{ value?: string }>) {
    this.setData({ disputeReason: String((e.detail && e.detail.value) || ''), disputeError: '' });
  },

  onDetailInput(e: WechatMiniprogram.CustomEvent<{ value?: string }>) {
    this.setData({ disputeDetail: String((e.detail && e.detail.value) || ''), disputeError: '' });
  },

  /** 提交异议：先本地校验说明是否填写，未填直接拦下并提示，不发请求 */
  onSubmitDispute() {
    const self = this;
    const st = this.data.st;
    if (!st || this.data.submitting) return;
    const err = validateDispute(this.data.disputeReason, this.data.disputeDetail);
    if (err) {
      this.setData({ disputeError: err });
      wx.showToast({ title: err, icon: 'none' });
      return;
    }
    this.setData({ submitting: true });
    submitDispute({ statement_id: st.id, reason_code: this.data.disputeReason, detail: this.data.disputeDetail.trim() })
      .then(function (resp) {
        self.setData({ submitting: false });
        if (!resp.ok) {
          self.setData({ disputeError: resp.message });
          wx.showToast({ title: resp.message, icon: 'none' });
          return;
        }
        self.setData({ disputeVisible: false });
        wx.showToast({ title: resp.message, icon: 'success' });
      });
  },

  // ── 发票上传（PDF / JPG，≤10MB）──────────────────────────────────────────
  chooseInvoice() {
    const self = this;
    wx.chooseMessageFile({
      count: 1,
      type: 'file',
      extension: ['pdf', 'jpg', 'jpeg'],
      success: function (res: WechatMiniprogram.ChooseMessageFileSuccessCallbackResult) {
        const f = res.tempFiles[0];
        self.applyInvoiceFile({ name: f.name, size: f.size, type: f.type, path: f.path });
      },
    });
  },

  /** 抽出成独立方法，便于单测直接喂一个「超大 / 错类型」的文件对象 */
  applyInvoiceFile(file: ChosenFile) {
    const check = validateInvoiceFile(file);
    if (!check.ok) {
      this.setData({ invoiceFile: null, invoiceOk: '', invoiceError: check.message });
      wx.showToast({ title: check.message, icon: 'none' });
      return false;
    }
    this.setData({ invoiceFile: file, invoiceError: '', invoiceOk: '已选择：' + file.name });
    return true;
  },

  onInvoiceChooseFail(e: WechatMiniprogram.CustomEvent) {
    this.setData({ invoiceError: '选择文件失败：' + ((e && (e as unknown as { detail?: string }).detail) || '') });
  },
};

Page(statementPageOptions);

export { MAX_INVOICE_BYTES, ALLOWED_MIME };