// شاشة المرسل: الطلبيات الجاهزة، القبول والرفض، وصلت، تم/لم يتم الاستلام
import { Router } from 'express';
import { Order, Settings, User } from '../models/index.js';
import { HttpError, ah } from '../utils/http.js';
import { auth } from '../middleware.js';
import { notifyCustomer, sendPush } from '../services/notify.js';
import { startOfToday } from '../utils/hours.js';

const router = Router();
router.use(auth, (req, res, next) =>
  ['driver', 'admin'].includes(req.user.role) ? next() : next(new HttpError(403, 'هذه الصفحة للمرسلين فقط'))
);

const me = (req) => req.user._id;

router.get('/orders', ah(async (req, res) => {
  const [available, mine, done] = await Promise.all([
    // جاهزة ولم يأخذها مرسل، ولم يرفضها هذا المرسل
    Order.find({ status: 'ready', driver: null, declinedBy: { $ne: me(req) } }).sort({ createdAt: 1 }).lean(),
    Order.find({ driver: me(req), status: { $in: ['ready', 'onway'] } }).sort({ createdAt: 1 }).lean(),
    Order.find({ driver: me(req), status: { $in: ['delivered', 'notrec'] }, updatedAt: { $gte: startOfToday() } })
      .sort({ updatedAt: -1 }).lean(),
  ]);
  res.json({ available, mine, done });
}));

async function move(req, filter, set, push = {}) {
  const order = await Order.findOneAndUpdate(
    { _id: req.params.id, ...filter },
    { $set: set, ...(Object.keys(push).length ? { $push: push } : {}) },
    { new: true }
  );
  if (!order) throw new HttpError(409, 'تغيّرت حالة الطلبية، حدّث الصفحة');
  return order;
}

// قبول الطلبية: المرسل يأخذها ويخرج بها
router.post('/orders/:id/accept', ah(async (req, res) => {
  const now = new Date();
  const order = await move(req, { status: 'ready', driver: null },
    { driver: me(req), driverName: req.user.name, status: 'onway' },
    { history: { status: 'onway', at: now } });
  await notifyCustomer(order, await Settings.get());
  res.json(order);
}));

// رفض: تختفي عند هذا المرسل وتبقى للمرسلين الآخرين
router.post('/orders/:id/decline', ah(async (req, res) => {
  await Order.updateOne({ _id: req.params.id, status: 'ready', driver: null }, { $addToSet: { declinedBy: me(req) } });
  res.json({ ok: true });
}));

// "وصلت": إشعار للزبون
router.post('/orders/:id/arrived', ah(async (req, res) => {
  const order = await move(req, { driver: me(req), status: 'onway' }, { arrivedAt: new Date() });
  await notifyCustomer(order, await Settings.get(), 'arrived');
  res.json(order);
}));

router.post('/orders/:id/delivered', ah(async (req, res) => {
  const order = await move(req, { driver: me(req), status: 'onway' },
    { status: 'delivered', 'payment.status': 'paid' }, { history: { status: 'delivered', at: new Date() } });
  await notifyCustomer(order, await Settings.get());
  res.json(order);
}));

router.post('/orders/:id/notrec', ah(async (req, res) => {
  const order = await move(req, { driver: me(req), status: 'onway' },
    { status: 'notrec' }, { history: { status: 'notrec', at: new Date() } });
  // تنبيه الأدمن ليقرر حظر الرقم
  const admins = await User.find({ role: 'admin', pushToken: { $exists: true, $ne: null } }).select('pushToken');
  sendPush(admins.map((a) => a.pushToken), 'لم يتم الاستلام', `الطلبية #${order.number} لم يستلمها ${order.customer.name}`);
  res.json(order);
}));

export default router;
