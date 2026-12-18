import jwt from 'jsonwebtoken';
import { User } from './models/index.js';
import { HttpError, ah } from './utils/http.js';

export const signToken = (user) =>
  jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET, { expiresIn: '90d' });

export const auth = ah(async (req, res, next) => {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) throw new HttpError(401, 'سجّل الدخول أولاً');
  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new HttpError(401, 'انتهت الجلسة، سجّل الدخول من جديد');
  }
  const user = await User.findById(payload.sub);
  if (!user) throw new HttpError(401, 'الحساب غير موجود');
  req.user = user;
  next();
});

export const adminOnly = (req, res, next) =>
  req.user?.role === 'admin' ? next() : next(new HttpError(403, 'هذه الصفحة للمطعم فقط'));
