export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// يلف الدوال async حتى تصل أخطاؤها إلى معالج الأخطاء في Express 4
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// يحوّل الرقم لصيغة موحدة 05XXXXXXXX ويقبل +972 / +970 والأرقام العربية
export function normPhone(input) {
  let p = String(input || '')
    .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[\s\-()]/g, '');
  if (/^\+?97[02]/.test(p)) p = '0' + p.replace(/^\+?97[02]/, '');
  return /^05\d{8}$/.test(p) ? p : null;
}

export const adminPhones = () =>
  (process.env.ADMIN_PHONES || '')
    .split(',')
    .map((p) => normPhone(p))
    .filter(Boolean);

export const toNum = (v, min = 0) => Math.max(min, Number(v) || 0);
export const str = (v, max = 500) => String(v ?? '').trim().slice(0, max);
