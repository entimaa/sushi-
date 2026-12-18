import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import {
  Order, Dish, Category, Settings, BlockedPhone, User, ADMIN_ACTIVE, ADMIN_DONE,
} from '../models/index.js';
import { HttpError, ah, normPhone, str, toNum } from '../utils/http.js';
import { auth, adminOnly } from '../middleware.js';
import { notifyCustomer, notifyDrivers } from '../services/notify.js';
import { buildReport, sendReport, previousMonth, mailConfigured } from '../services/report.js';
import { storeStatus, startOfToday, validTime } from '../utils/hours.js';

const router = Router();
router.use(auth, adminOnly);
const __dirname = path.dirname(fileURLToPath(import.meta.url));

/* =============== الطلبات =============== */
router.get('/orders', ah(async (req, res) => {
  const active = req.query.scope !== 'done';
  const orders = await Order.find({ status: { $in: active ? ADMIN_ACTIVE : ADMIN_DONE } })
    .sort({ createdAt: active ? 1 : -1 })
    .limit(active ? 200 : 100)
    .lean();
  const blocked = new Set((await BlockedPhone.find().select('phone')).map((b) => b.phone));
  res.json(orders.map((o) => ({ ...o, blocked: blocked.has(o.customer.phone) })));
}));

// الانتقالات المسموحة بين الحالات
const FLOW = {
  accepted: ['new'],
  rejected: ['new'],
  ready: ['accepted'],
  onway: ['ready'],
  delivered: ['onway'],
  notrec: ['onway'],
};

router.post('/orders/:id/status', ah(async (req, res) => {
  const { status } = req.body;
  if (!FLOW[status]) throw new HttpError(400, 'حالة غير صحيحة');
  const set = { status };
  if (status === 'accepted') {
    const eta = Math.round(Number(req.body.etaMinutes));
    if (!(eta >= 5 && eta <= 240)) throw new HttpError(400, 'حدد وقت التوصيل بالدقائق');
    set.etaMinutes = eta;
    set.acceptedAt = new Date();
  }
  if (status === 'delivered') set['payment.status'] = 'paid';
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, status: { $in: FLOW[status] } },
    { $set: set, $push: { history: { status, at: new Date() } } },
    { new: true }
  );
  if (!order) throw new HttpError(409, 'تغيّرت حالة الطلبية، حدّث الصفحة');
  await notifyCustomer(order, await Settings.get());
  if (status === 'ready')
    notifyDrivers(`#${order.number} · ${order.address?.zoneName || order.address?.city || ''} · ${order.total} ₪`, { orderId: String(order._id) });
  res.json(order);
}));

// ملخص اليوم: عدد الطلبيات والمبيعات
router.get('/summary', ah(async (req, res) => {
  const orders = await Order.find({ createdAt: { $gte: startOfToday() }, status: { $nin: ['payment', 'hold', 'rejected'] } })
    .select('status total payment').lean();
  const sum = (f) => orders.filter(f).reduce((s, o) => s + o.total, 0);
  const counted = (o) => o.status !== 'notrec';
  res.json({
    count: orders.length,
    total: sum(counted),
    cash: sum((o) => counted(o) && o.payment.method === 'cash'),
    visa: sum((o) => counted(o) && o.payment.method === 'visa'),
    delivered: orders.filter((o) => o.status === 'delivered').length,
    active: orders.filter((o) => ['new', 'accepted', 'ready', 'onway'].includes(o.status)).length,
    notReceived: orders.filter((o) => o.status === 'notrec').length,
  });
}));

/* =============== الأطباق =============== */
// ترتيب الأطباق: ids بالترتيب المطلوب
router.post('/dishes/reorder', ah(async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  await Dish.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { sort: i } } })));
  res.json({ ok: true });
}));
function cleanDish(b, settings) {
  const o = b.options || {};
  const veg = [...new Set((o.veg || []).map(String))].filter((v) => settings.vegList.includes(v));
  const meats = [...new Set((o.meats || []).map(String))].filter((v) => settings.meatList.includes(v));
  const groups = (o.groups || [])
    .map((g) => ({
      title: str(g.title, 60),
      single: !!g.single,
      required: !!g.required,
      items: (g.items || [])
        .map((i) => ({ name: str(i.name, 60), price: toNum(i.price) }))
        .filter((i) => i.name),
    }))
    .filter((g) => g.title && g.items.length);
  const dish = {
    name: str(b.name, 80),
    desc: str(b.desc, 400),
    price: Number(b.price),
    category: b.category,
    image: b.image ? str(b.image, 300) : null,
    available: b.available !== false,
    options: {
      veg,
      freeVeg: Math.min(toNum(o.freeVeg), veg.length),
      vegPrice: toNum(o.vegPrice),
      meats,
      freeMeat: Math.min(toNum(o.freeMeat), meats.length),
      meatPrice: toNum(o.meatPrice),
      groups,
    },
  };
  if (!dish.name) throw new HttpError(400, 'اكتب اسم الطبق');
  if (!(dish.price > 0)) throw new HttpError(400, 'اكتب سعراً صحيحاً');
  if (!dish.category) throw new HttpError(400, 'اختر القسم');
  return dish;
}

router.post('/dishes', ah(async (req, res) => {
  res.status(201).json(await Dish.create(cleanDish(req.body, await Settings.get())));
}));

router.put('/dishes/:id', ah(async (req, res) => {
  const d = await Dish.findByIdAndUpdate(req.params.id, cleanDish(req.body, await Settings.get()), { new: true });
  if (!d) throw new HttpError(404, 'الطبق غير موجود');
  res.json(d);
}));

// تعديل سريع: السعر أو التوفر (تعليق الطبق)
router.patch('/dishes/:id', ah(async (req, res) => {
  const set = {};
  if (req.body.available !== undefined) set.available = !!req.body.available;
  if (req.body.price !== undefined) {
    const p = Number(req.body.price);
    if (!(p > 0)) throw new HttpError(400, 'اكتب سعراً صحيحاً');
    set.price = p;
  }
  const d = await Dish.findByIdAndUpdate(req.params.id, set, { new: true });
  if (!d) throw new HttpError(404, 'الطبق غير موجود');
  res.json(d);
}));

router.delete('/dishes/:id', ah(async (req, res) => {
  await Dish.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));

// رفع صورة طبق
const upload = multer({
  storage: multer.diskStorage({
    destination: path.join(__dirname, '..', '..', 'uploads', 'dishes'),
    filename: (req, file, cb) =>
      cb(null, `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${path.extname(file.originalname || '.jpg').toLowerCase() || '.jpg'}`),
  }),
  limits: { fileSize: 6 * 1024 * 1024 },
  fileFilter: (req, file, cb) =>
    file.mimetype.startsWith('image/') ? cb(null, true) : cb(new HttpError(400, 'الملف ليس صورة')),
});
router.post('/upload', upload.single('image'), (req, res) => {
  if (!req.file) throw new HttpError(400, 'لم يتم اختيار صورة');
  res.json({ url: `/uploads/dishes/${req.file.filename}` });
});

/* =============== الأقسام =============== */
router.post('/categories', ah(async (req, res) => {
  const name = str(req.body.name, 60);
  if (!name) throw new HttpError(400, 'اكتب اسم القسم');
  res.status(201).json(await Category.create({ name, sort: (await Category.countDocuments()) + 1 }));
}));
router.post('/categories/reorder', ah(async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids : [];
  await Category.bulkWrite(ids.map((id, i) => ({ updateOne: { filter: { _id: id }, update: { sort: i } } })));
  res.json({ ok: true });
}));

router.put('/categories/:id', ah(async (req, res) => {
  const name = str(req.body.name, 60);
  if (!name) throw new HttpError(400, 'اكتب اسم القسم');
  res.json(await Category.findByIdAndUpdate(req.params.id, { name }, { new: true }));
}));
router.delete('/categories/:id', ah(async (req, res) => {
  if (await Dish.exists({ category: req.params.id }))
    throw new HttpError(409, 'لا يمكن حذف قسم فيه أطباق. انقل الأطباق أو احذفها أولاً');
  await Category.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
}));

/* =============== الإعدادات =============== */
const withStatus = (s) => ({
  ...s.toObject(),
  optionImages: Object.fromEntries(s.optionImages || []),
  status: storeStatus(s),
  mailConfigured: mailConfigured(),
});
router.get('/settings', ah(async (req, res) => res.json(withStatus(await Settings.get()))));

router.put('/settings', ah(async (req, res) => {
  const s = await Settings.get();
  const b = req.body;
  if (b.phone !== undefined) s.phone = str(b.phone, 30);
  if (b.whatsapp !== undefined) s.whatsapp = str(b.whatsapp, 30).replace(/\D/g, '');
  if (b.instagram !== undefined) s.instagram = str(b.instagram, 200);
  if (b.tiktok !== undefined) s.tiktok = str(b.tiktok, 200);
  if (b.deliveryFee !== undefined) s.deliveryFee = toNum(b.deliveryFee);
  if (b.minOrder !== undefined) s.minOrder = toNum(b.minOrder);
  if (b.reportEmail !== undefined) {
    const e = str(b.reportEmail, 120);
    if (e && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) throw new HttpError(400, 'الإيميل غير صحيح');
    s.reportEmail = e;
  }
  // مناطق التوصيل: [{ _id?, name, fee, active }]
  if (Array.isArray(b.zones)) {
    s.zones = b.zones
      .map((z) => ({ ...(z._id ? { _id: z._id } : {}), name: str(z.name, 40), fee: toNum(z.fee), active: z.active !== false }))
      .filter((z) => z.name);
  }
  // صور الخيارات: { "خيار": "/uploads/..." } (قيمة فارغة = حذف الصورة)
  if (b.optionImages && typeof b.optionImages === 'object') {
    for (const [k, v] of Object.entries(b.optionImages)) {
      const key = str(k, 60);
      if (!key) continue;
      if (v) s.optionImages.set(key, str(v, 300));
      else s.optionImages.delete(key);
    }
  }
  if (b.deliveryTime !== undefined) s.deliveryTime = str(b.deliveryTime, 20);
  if (b.acceptingOrders !== undefined) s.acceptingOrders = !!b.acceptingOrders;
  if (Array.isArray(b.outOfStock)) s.outOfStock = [...new Set(b.outOfStock.map((x) => str(x, 40)).filter(Boolean))];
  if (b.hours !== undefined) {
    if (!Array.isArray(b.hours) || b.hours.length !== 7) throw new HttpError(400, 'ساعات العمل غير صحيحة');
    s.hours = b.hours.map((h, day) => {
      if (!h.closed && (!validTime(h.open) || !validTime(h.close)))
        throw new HttpError(400, 'اكتب الوقت بصيغة 24 ساعة مثل 12:00 أو 23:30');
      return { day, open: h.open || '12:00', close: h.close || '23:00', closed: !!h.closed };
    });
  }
  for (const [key, field] of [['vegList', 'options.veg'], ['meatList', 'options.meats']]) {
    if (!Array.isArray(b[key])) continue;
    const next = [...new Set(b[key].map((x) => str(x, 40)).filter(Boolean))];
    const removed = s[key].filter((x) => !next.includes(x));
    s[key] = next;
    if (removed.length) await Dish.updateMany({}, { $pull: { [field]: { $in: removed } } });
  }
  await s.save();
  res.json(withStatus(s));
}));

/* =============== المرسلون =============== */
router.get('/drivers', ah(async (req, res) => {
  res.json(await User.find({ role: 'driver' }).select('name phone createdAt').sort({ name: 1 }));
}));

// إضافة مرسل: رقم هاتفه يصبح حساب مرسل (يدخل للتطبيق برمز تحقق كالعادة)
router.post('/drivers', ah(async (req, res) => {
  const phone = normPhone(req.body.phone);
  const name = str(req.body.name, 60);
  if (!phone) throw new HttpError(400, 'رقم غير صحيح');
  if (name.length < 2) throw new HttpError(400, 'اكتب اسم المرسل');
  const u = await User.findOne({ phone });
  if (u?.role === 'admin') throw new HttpError(400, 'هذا رقم أدمن');
  if (u) {
    u.role = 'driver';
    u.name = name;
    await u.save();
  } else await User.create({ name, phone, role: 'driver' });
  res.json({ ok: true });
}));

router.delete('/drivers/:id', ah(async (req, res) => {
  await User.updateOne({ _id: req.params.id, role: 'driver' }, { role: 'customer' });
  res.json({ ok: true });
}));

/* =============== التقرير الشهري =============== */
router.get('/report', ah(async (req, res) => {
  const p = previousMonth();
  const [y, mo] = String(req.query.month || '').split('-').map(Number);
  res.json(await buildReport(y || p.y, mo || p.mo));
}));

router.post('/report/send', ah(async (req, res) => {
  const p = previousMonth();
  const [y, mo] = String(req.body.month || '').split('-').map(Number);
  const r = await sendReport(y || p.y, mo || p.mo);
  res.json({ ok: true, title: r.title, total: r.total });
}));

/* =============== الأرقام المحظورة =============== */
router.get('/blocked', ah(async (req, res) => {
  const list = await BlockedPhone.find().sort({ createdAt: -1 }).lean();
  const users = await User.find({ phone: { $in: list.map((b) => b.phone) } }).select('name phone').lean();
  const counts = await Order.aggregate([
    { $match: { status: 'notrec', 'customer.phone': { $in: list.map((b) => b.phone) } } },
    { $group: { _id: '$customer.phone', n: { $sum: 1 } } },
  ]);
  res.json(list.map((b) => ({
    ...b,
    name: users.find((u) => u.phone === b.phone)?.name || '',
    notReceived: counts.find((c) => c._id === b.phone)?.n || 0,
  })));
}));

router.post('/blocked', ah(async (req, res) => {
  const phone = normPhone(req.body.phone);
  if (!phone) throw new HttpError(400, 'رقم غير صحيح');
  await BlockedPhone.updateOne({ phone }, { $set: { phone, reason: str(req.body.reason, 200) } }, { upsert: true });
  res.json({ ok: true });
}));

router.delete('/blocked/:phone', ah(async (req, res) => {
  await BlockedPhone.deleteOne({ phone: req.params.phone });
  res.json({ ok: true });
}));

export default router;
