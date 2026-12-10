// 发票上传前的本地校验：PDF / JPG，单个文件 ≤ 10MB。
// 10MB 按 10 × 1024 × 1024 = 10485760 字节判定，等于上限也算通过。
// wx.chooseMessageFile 返回的 name / type / size 由 utils/contract 的 mock 与真机统一。

export const MAX_INVOICE_BYTES = 10485760; // 10MB
export const ALLOWED_EXT = ['pdf', 'jpg', 'jpeg'];
export const ALLOWED_MIME = ['application/pdf', 'image/jpeg'];

export interface ChosenFile {
  name: string;
  size: number;
  type?: string;
  path?: string;
}

export interface ValidateResult { ok: boolean; message: string }

function extOf(name: string): string {
  const s = String(name || '');
  const dot = s.lastIndexOf('.');
  return dot === -1 ? '' : s.slice(dot + 1).toLowerCase();
}

export function validateInvoiceFile(file: ChosenFile | null | undefined): ValidateResult {
  if (!file || !file.name) return { ok: false, message: '没有选择文件' };
  const ext = extOf(file.name);
  if (ALLOWED_EXT.indexOf(ext) === -1) {
    return { ok: false, message: '只支持 PDF 或 JPG 格式，当前是 .' + (ext || '未知') + ' 文件' };
  }
  if (typeof file.type === 'string' && file.type && ALLOWED_MIME.indexOf(file.type) === -1) {
    return { ok: false, message: '文件类型不对：需要 PDF 或 JPG' };
  }
  if (typeof file.size !== 'number' || file.size < 0) {
    return { ok: false, message: '读取文件大小失败，请重新选择' };
  }
  if (file.size > MAX_INVOICE_BYTES) {
    return { ok: false, message: '文件超过 10MB 上限，请压缩后再上传' };
  }
  if (file.size === 0) return { ok: false, message: '文件是空的，请重新选择' };
  return { ok: true, message: '' };
}
