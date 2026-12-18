import { Notification, User } from '../models/index.js';

// إشعارات الجوال عبر Expo Push (مجانية، لا تحتاج مفاتيح)
export async function sendPush(tokens, title, body, data = {}) {
  const messages = tokens
    .filter((t) => t && t.startsWith('ExponentPushToken'))
    .map((to) => ({ to, title, body, data, sound: 'default', channelId: 'orders' }));
  if (!messages.length) return;
  try {
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages),
    });
  } catch (e) {
    console.warn('push failed:', e.message);
  }
}

export const STATUS_TEXT = {
  accepted: (o) =>
    `تم قبول طلبيتك #${o.number}. ستكون جاهزة وتصل إليك خلال حوالي ${o.etaMinutes} دقيقة.`,
  ready: (o) => `طلبيتك #${o.number} جهزت وستصل إليك قريباً.`,
  onway: (o) => `المرسل في الطريق إليك مع طلبيتك #${o.number}.`,
  delivered: (o) => `وصلت طلبيتك #${o.number}. صحة وهنا!`,
  arrived: (o) => `المرسل وصل! اخرج لاستلام طلبيتك #${o.number}.`,
  rejected: (o, s) => `نعتذر، لم نتمكن من قبول طلبيتك #${o.number}. للتواصل: ${s.phone}`,
};

export async function notifyCustomer(order, settings, key = order.status) {
  const make = STATUS_TEXT[key];
  if (!make) return;
  const text = make(order, settings);
  await Notification.create({ user: order.user, text, orderNumber: order.number });
  const user = await User.findById(order.user).select('pushToken');
  if (user?.pushToken) await sendPush([user.pushToken], 'Sushi Roll', text, { orderId: String(order._id) });
}

// تنبيه كل المرسلين: طلبية جاهزة للتوصيل
export async function notifyDrivers(text, data) {
  const drivers = await User.find({ role: 'driver', pushToken: { $exists: true, $ne: null } }).select('pushToken');
  await sendPush(drivers.map((a) => a.pushToken), 'طلبية جاهزة للتوصيل', text, data);
}

export async function notifyAdmins(text, data) {
  const admins = await User.find({ role: 'admin', pushToken: { $exists: true, $ne: null } }).select('pushToken');
  await sendPush(admins.map((a) => a.pushToken), 'طلبية جديدة', text, data);
}
