import { Router } from 'express';
import { User, Notification, Settings } from '../models/index.js';
import { HttpError, ah, normPhone, str } from '../utils/http.js';
import { auth } from '../middleware.js';
import { issueOtp, checkOtp } from './auth.js';

const router = Router();
router.use(auth);

export function cleanAddress(a = {}) {
  const out = {
    type: a.type === 'office' ? 'office' : 'home',
    city: str(a.city, 80),
    street: str(a.street, 160),
    details: str(a.details, 300),
  };
  if (a.lat != null && a.lng != null && a.lat !== '' && Number.isFinite(+a.lat) && Number.isFinite(+a.lng)) {
    out.lat = +a.lat;
    out.lng = +a.lng;
  }
  if (!out.city || !out.street) throw new HttpError(400, 'أكمل المدينة والشارع');
  if (a.zoneId) out.zoneId = String(a.zoneId);
  return out;
}

// يتأكد أن منطقة التوصيل موجودة (إذا سجّل المطعم مناطق)
async function withZone(a) {
  const zones = ((await Settings.get()).zones || []).filter((z) => z.active);
  if (!zones.length) {
    delete a.zoneId;
    return a;
  }
  const z = zones.find((z) => String(z._id) === String(a.zoneId));
  if (!z) throw new HttpError(400, 'اختر منطقة التوصيل');
  a.zoneId = z._id;
  a.zoneName = z.name;
  return a;
}

// ينقل العنوان القديم إلى قائمة العناوين (للحسابات التي سُجّلت قبل التحديث)
async function ensureAddresses(u) {
  if (!u.addresses.length && u.address?.street) {
    u.addresses.push(u.address.toObject ? u.address.toObject() : u.address);
    u.defaultAddressId = u.addresses[0]._id;
    await u.save();
  }
}
function setDefault(u, sub) {
  const { _id, ...rest } = sub.toObject();
  u.address = rest;
  u.defaultAddressId = _id;
}

router.get('/', ah(async (req, res) => {
  await ensureAddresses(req.user);
  res.json(req.user);
}));

router.post('/addresses', ah(async (req, res) => {
  const u = req.user;
  await ensureAddresses(u);
  if (u.addresses.length >= 10) throw new HttpError(400, 'الحد الأقصى 10 عناوين');
  u.addresses.push(await withZone(cleanAddress(req.body)));
  const sub = u.addresses[u.addresses.length - 1];
  if (!u.address?.street || req.body.makeDefault) setDefault(u, sub);
  await u.save();
  res.status(201).json(u);
}));

router.put('/addresses/:id', ah(async (req, res) => {
  const u = req.user;
  const sub = u.addresses.id(req.params.id);
  if (!sub) throw new HttpError(404, 'العنوان غير موجود');
  sub.set({ lat: undefined, lng: undefined, zoneId: undefined, zoneName: undefined, ...(await withZone(cleanAddress(req.body))) });
  if (String(u.defaultAddressId) === String(sub._id)) setDefault(u, sub);
  await u.save();
  res.json(u);
}));

router.delete('/addresses/:id', ah(async (req, res) => {
  const u = req.user;
  const sub = u.addresses.id(req.params.id);
  if (!sub) throw new HttpError(404, 'العنوان غير موجود');
  if (u.addresses.length === 1) throw new HttpError(400, 'لازم يبقى عنوان واحد على الأقل');
  const wasDefault = String(u.defaultAddressId) === String(sub._id);
  sub.deleteOne();
  if (wasDefault) setDefault(u, u.addresses[0]);
  await u.save();
  res.json(u);
}));

router.post('/addresses/:id/default', ah(async (req, res) => {
  const u = req.user;
  const sub = u.addresses.id(req.params.id);
  if (!sub) throw new HttpError(404, 'العنوان غير موجود');
  setDefault(u, sub);
  await u.save();
  res.json(u);
}));

router.put('/', ah(async (req, res) => {
  const u = req.user;
  if (req.body.name !== undefined) {
    const name = str(req.body.name, 80);
    if (name.length < 2) throw new HttpError(400, 'اكتب اسمك الكامل');
    u.name = name;
  }
  if (req.body.address) {
    const a = await withZone(cleanAddress(req.body.address));
    u.address = a;
    if (!u.addresses.length) {
      u.addresses.push(a);
      u.defaultAddressId = u.addresses[0]._id;
    }
  }
  await u.save();
  res.json(u);
}));

// تغيير رقم الهاتف: نرسل رمزاً للرقم الجديد ثم نتحقق منه
router.post('/phone/send-otp', ah(async (req, res) => {
  const phone = normPhone(req.body.phone);
  if (!phone) throw new HttpError(400, 'رقم الهاتف غير صحيح');
  if (phone === req.user.phone) throw new HttpError(400, 'هذا رقمك الحالي');
  if (await User.exists({ phone })) throw new HttpError(409, 'هذا الرقم مستخدم في حساب آخر');
  const devCode = await issueOtp(phone, 'change:' + req.user._id);
  res.json({ ok: true, phone, devCode });
}));

router.post('/phone/verify', ah(async (req, res) => {
  const phone = normPhone(req.body.phone);
  if (!phone) throw new HttpError(400, 'رقم الهاتف غير صحيح');
  await checkOtp(phone, 'change:' + req.user._id, req.body.code);
  req.user.phone = phone;
  await req.user.save();
  res.json(req.user);
}));

router.put('/push-token', ah(async (req, res) => {
  req.user.pushToken = str(req.body.token, 200) || undefined;
  await req.user.save();
  res.json({ ok: true });
}));

router.get('/notifications', ah(async (req, res) => {
  res.json(await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50));
}));

router.post('/notifications/read', ah(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, read: false }, { read: true });
  res.json({ ok: true });
}));

export default router;
