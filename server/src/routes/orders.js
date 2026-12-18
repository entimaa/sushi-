import { Router } from 'express';
import { Order, Dish, Settings, BlockedPhone, nextSeq } from '../models/index.js';
import { HttpError, ah, str } from '../utils/http.js';
import { auth } from '../middleware.js';
import { priceItem } from '../services/pricing.js';
import { storeStatus } from '../utils/hours.js';
import { notifyAdmins } from '../services/notify.js';

export const HOLD_SECONDS = 10; // مهلة التراجع بعد الإرسال

const router = Router();
router.use(auth);

// رسوم التوصيل حسب منطقة العنوان (أو الرسوم العامة إذا لا توجد مناطق)
export function deliveryFeeFor(settings, address) {
  const zones = (settings.zones || []).filter((z) => z.active);
  if (!zones.length) return { fee: settings.deliveryFee || 0, zone: null };
  const zone = zones.find((z) => String(z._id) === String(address?.zoneId));
  if (!zone) throw new HttpError(400, 'اختر منطقة التوصيل لعنوانك من "عناويني"، أو منطقتك خارج نطاق التوصيل');
  return { fee: zone.fee, zone };
}

router.post('/', ah(async (req, res) => {
  const user = req.user;
  const settings = await Settings.get();
  if (await BlockedPhone.exists({ phone: user.phone }))
    throw new HttpError(403, `لا يمكن إرسال طلبات من هذا الرقم. للتواصل مع المطعم: ${settings.phone}`);
  const status = storeStatus(settings);
  if (!status.open) throw new HttpError(409, status.text);

  const chosenAddr = req.body.addressId ? user.addresses.id(req.body.addressId) : null;
  const address = chosenAddr ? chosenAddr.toObject() : user.address?.toObject?.() || user.address;
  if (!address?.street) throw new HttpError(400, 'أضف عنوان التوصيل أولاً');
  const { fee, zone } = deliveryFeeFor(settings, address);
  if (zone) address.zoneName = zone.name;

  const { items, notes = {} } = req.body;
  if (!Array.isArray(items) || !items.length) throw new HttpError(400, 'السلة فارغة');

  const dishes = await Dish.find({ _id: { $in: [...new Set(items.map((i) => String(i.dishId)))] } });
  const byId = new Map(dishes.map((d) => [String(d._id), d]));
  const priced = items.map((it) => {
    const d = byId.get(String(it.dishId));
    if (!d) throw new HttpError(400, 'أحد الأطباق لم يعد موجوداً، حدّث السلة');
    if (!d.available) throw new HttpError(409, `«${d.name}» غير متوفر حالياً، احذفه من السلة`);
    return priceItem(d, it, settings.outOfStock);
  });

  const subtotal = priced.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  if (subtotal < (settings.minOrder || 0))
    throw new HttpError(400, `الحد الأدنى للطلب ${settings.minOrder} ₪`);

  const now = new Date();
  const order = await Order.create({
    number: await nextSeq('order'),
    user: user._id,
    customer: { name: user.name, phone: user.phone },
    address,
    items: priced,
    subtotal,
    deliveryFee: fee,
    total: subtotal + fee,
    payment: { method: 'cash', status: 'cod' }, // الدفع نقداً فقط
    notes: { restaurant: str(notes.restaurant, 500), driver: str(notes.driver, 500) },
    status: 'hold',
    holdUntil: new Date(now.getTime() + HOLD_SECONDS * 1000),
    history: [{ status: 'hold', at: now }],
  });
  res.status(201).json(order);
}));

// "أرسل الآن": تخطي مهلة التراجع
router.post('/:id/confirm', ah(async (req, res) => {
  const now = new Date();
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id, status: 'hold' },
    { $set: { status: 'new', holdUntil: now }, $push: { history: { status: 'new', at: now } } },
    { new: true }
  );
  if (!order) throw new HttpError(409, 'الطلبية وصلت للمطعم مسبقاً');
  console.log(`🍣 طلبية جديدة #${order.number} من ${order.customer.name}`);
  notifyAdmins(`#${order.number} من ${order.customer.name} · ${order.total} ₪`, { orderId: String(order._id) });
  res.json(order);
}));

// التراجع خلال المهلة: نحذف الطلبية ونرجع محتواها ليعود للسلة
router.post('/:id/undo', ah(async (req, res) => {
  const order = await Order.findOneAndDelete({
    _id: req.params.id,
    user: req.user._id,
    status: 'hold',
    holdUntil: { $gt: new Date() },
  });
  if (!order) throw new HttpError(409, 'انتهت مهلة التراجع، الطلبية وصلت للمطعم');
  res.json({ items: order.items, notes: order.notes });
}));

router.get('/mine', ah(async (req, res) => {
  res.json(await Order.find({ user: req.user._id, status: { $ne: 'payment' } }).sort({ createdAt: -1 }).limit(50));
}));

export default router;
