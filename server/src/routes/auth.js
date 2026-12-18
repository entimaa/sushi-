import { Router } from 'express';
import crypto from 'crypto';
import rateLimit from 'express-rate-limit';
import { Otp, User } from '../models/index.js';
import { HttpError, ah, normPhone, adminPhones, str } from '../utils/http.js';
import { sendSms, smsDevMode } from '../services/sms.js';
import { signToken, auth } from '../middleware.js';

const router = Router();
const otpLimiter = rateLimit({ windowMs: 10 * 60 * 1000, limit: 8, message: { error: 'محاولات كثيرة، انتظر قليلاً' } });

const hash = (phone, code) =>
  crypto.createHash('sha256').update(`${phone}:${code}:${process.env.JWT_SECRET}`).digest('hex');

// ينشئ رمزاً ويرسله. يُستخدم للدخول ولتغيير رقم الهاتف
export async function issueOtp(phone, purpose) {
  const code = String(crypto.randomInt(1000, 10000));
  await Otp.deleteMany({ phone, purpose });
  await Otp.create({ phone, purpose, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + 5 * 60 * 1000) });
  await sendSms(phone, `رمز التحقق الخاص بك في Sushi Roll هو ${code}`);
  return smsDevMode() ? code : undefined; // في وضع التجربة نرجع الرمز ليظهر في التطبيق
}

export async function checkOtp(phone, purpose, code) {
  const otp = await Otp.findOne({ phone, purpose });
  if (!otp || otp.expiresAt < new Date()) throw new HttpError(400, 'الرمز منتهي، اطلب رمزاً جديداً');
  if (otp.attempts >= 5) throw new HttpError(429, 'محاولات كثيرة، اطلب رمزاً جديداً');
  if (otp.codeHash !== hash(phone, String(code || '').trim())) {
    otp.attempts += 1;
    await otp.save();
    throw new HttpError(400, 'الرمز غير صحيح');
  }
  await otp.deleteOne();
}

router.post('/send-otp', otpLimiter, ah(async (req, res) => {
  const phone = normPhone(req.body.phone);
  if (!phone) throw new HttpError(400, 'رقم الهاتف غير صحيح، مثال: 0521234567');
  const devCode = await issueOtp(phone, 'login');
  const exists = await User.exists({ phone });
  res.json({ ok: true, phone, isNew: !exists, devCode });
}));

router.post('/verify-otp', otpLimiter, ah(async (req, res) => {
  const phone = normPhone(req.body.phone);
  if (!phone) throw new HttpError(400, 'رقم الهاتف غير صحيح');
  await checkOtp(phone, 'login', req.body.code);

  const isAdmin = adminPhones().includes(phone);
  let user = await User.findOne({ phone });
  const isNew = !user;
  if (!user) {
    const name = str(req.body.name, 80);
    if (name.length < 2) throw new HttpError(400, 'اكتب اسمك الكامل');
    user = await User.create({ name, phone, role: isAdmin ? 'admin' : 'customer' });
  } else if (isAdmin && user.role !== 'admin') {
    user.role = 'admin';
    await user.save();
  }
  res.json({ token: signToken(user), user, isNew });
}));

router.get('/check', auth, (req, res) => res.json({ ok: true }));

export default router;
