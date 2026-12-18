// تقرير المبيعات الشهري، يُرسل بالإيميل أول كل شهر
import { Order, Settings } from '../models/index.js';
import { localMidnight, today } from '../utils/hours.js';

const MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
const ils = (n) => `${(Math.round(n * 100) / 100).toLocaleString('en-US')} ₪`;
export const monthKey = (y, mo) => `${y}-${String(mo).padStart(2, '0')}`;
export function previousMonth() {
  const t = today();
  return t.mo === 1 ? { y: t.y - 1, mo: 12 } : { y: t.y, mo: t.mo - 1 };
}

export async function buildReport(y, mo) {
  const from = localMidnight(y, mo, 1);
  const to = mo === 12 ? localMidnight(y + 1, 1, 1) : localMidnight(y, mo + 1, 1);
  const orders = await Order.find({ createdAt: { $gte: from, $lt: to }, status: { $in: ['delivered', 'notrec', 'rejected'] } }).lean();
  const done = orders.filter((o) => o.status === 'delivered');
  const sum = (arr, f) => arr.reduce((s, o) => s + (f(o) || 0), 0);
  const byZone = {};
  const byDish = {};
  for (const o of done) {
    const z = o.address?.zoneName || 'بدون منطقة';
    byZone[z] = byZone[z] || { count: 0, total: 0 };
    byZone[z].count++;
    byZone[z].total += o.total;
    for (const i of o.items) byDish[i.name] = (byDish[i.name] || 0) + i.qty;
  }
  const days = new Set(done.map((o) => new Date(o.createdAt).toISOString().slice(0, 10))).size;
  return {
    key: monthKey(y, mo),
    title: `${MONTHS[mo - 1]} ${y}`,
    delivered: done.length,
    notReceived: orders.filter((o) => o.status === 'notrec').length,
    rejected: orders.filter((o) => o.status === 'rejected').length,
    sales: sum(done, (o) => o.subtotal), // مبيعات الأطباق
    deliveryFees: sum(done, (o) => o.deliveryFee),
    total: sum(done, (o) => o.total), // كل المبلغ المحصّل
    lostNotReceived: sum(orders.filter((o) => o.status === 'notrec'), (o) => o.total),
    average: done.length ? sum(done, (o) => o.total) / done.length : 0,
    activeDays: days,
    zones: Object.entries(byZone).sort((a, b) => b[1].total - a[1].total),
    topDishes: Object.entries(byDish).sort((a, b) => b[1] - a[1]).slice(0, 10),
  };
}

function reportHtml(r) {
  const row = (k, v) => `<tr><td style="padding:8px 12px;color:#555">${k}</td><td style="padding:8px 12px;font-weight:bold;text-align:left">${v}</td></tr>`;
  return `<div dir="rtl" style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#222">
  <h2 style="color:#ff5a1f;margin-bottom:4px">سوشي رول · تقرير ${r.title}</h2>
  <p style="color:#777;margin-top:0">ملخص الطلبيات التي تم توصيلها خلال الشهر</p>
  <table style="width:100%;border-collapse:collapse;background:#fafafa;border-radius:8px">
    ${row('المبلغ الكلي المحصّل', ils(r.total))}
    ${row('مبيعات الأطباق', ils(r.sales))}
    ${row('رسوم التوصيل', ils(r.deliveryFees))}
    ${row('طلبيات تم توصيلها', r.delivered)}
    ${row('متوسط الطلبية', ils(r.average))}
    ${row('أيام عمل فيها طلبيات', r.activeDays)}
    ${row('طلبيات لم تُستلم', `${r.notReceived} (${ils(r.lostNotReceived)})`)}
    ${row('طلبيات مرفوضة', r.rejected)}
  </table>
  <h3>حسب منطقة التوصيل</h3>
  <table style="width:100%;border-collapse:collapse">${r.zones.map(([z, v]) => row(`${z} (${v.count})`, ils(v.total))).join('') || row('—', '')}</table>
  <h3>الأطباق الأكثر طلباً</h3>
  <table style="width:100%;border-collapse:collapse">${r.topDishes.map(([n, q]) => row(n, `${q} قطعة`)).join('') || row('—', '')}</table>
  <p style="color:#999;font-size:12px;margin-top:20px">ملاحظة: هذه المبيعات (الدخل). لحساب الربح الصافي اطرح تكلفة المواد والمصاريف.</p>
</div>`;
}

export const mailConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

export async function sendReport(y, mo, toOverride) {
  const s = await Settings.get();
  const to = toOverride || s.reportEmail || process.env.REPORT_EMAIL;
  if (!to) throw Object.assign(new Error('اكتب إيميل التقرير في الإعدادات أولاً'), { status: 400 });
  if (!mailConfigured()) throw Object.assign(new Error('إعدادات الإيميل (SMTP) غير موجودة في ملف .env'), { status: 400 });
  const { default: nodemailer } = await import('nodemailer');
  const t = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 465),
    secure: Number(process.env.SMTP_PORT || 465) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const r = await buildReport(y, mo);
  await t.sendMail({
    from: `"Sushi Roll" <${process.env.SMTP_USER}>`,
    to,
    subject: `تقرير مبيعات سوشي رول · ${r.title} · ${ils(r.total)}`,
    html: reportHtml(r),
  });
  return r;
}

// يُفحص كل ساعة: إذا بدأ شهر جديد ولم يُرسل تقرير الشهر الماضي، يُرسل الآن
export async function monthlyReportJob() {
  if (!mailConfigured()) return;
  const s = await Settings.get();
  if (!s.reportEmail && !process.env.REPORT_EMAIL) return;
  const { y, mo } = previousMonth();
  const key = monthKey(y, mo);
  if (s.lastReportMonth === key) return;
  await sendReport(y, mo);
  s.lastReportMonth = key;
  await s.save();
  console.log(`📧 أُرسل التقرير الشهري ${key}`);
}
