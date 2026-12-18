import mongoose from 'mongoose';
import { DEFAULT_HOURS } from '../utils/hours.js';
const { Schema, model } = mongoose;

/* ---------- الزبائن والأدمن ---------- */
const addressSchema = new Schema(
  {
    type: { type: String, enum: ['home', 'office'], default: 'home' },
    city: String,
    street: String,
    details: String,
    lat: Number,
    lng: Number,
    zoneId: Schema.Types.ObjectId, // منطقة التوصيل
    zoneName: String,
  },
  { _id: false }
);

// عنوان محفوظ (للزبون أكثر من عنوان: بيت، مكتب...)
const savedAddressSchema = new Schema({
  type: { type: String, enum: ['home', 'office'], default: 'home' },
  city: String,
  street: String,
  details: String,
  lat: Number,
  lng: Number,
  zoneId: Schema.Types.ObjectId,
  zoneName: String,
});

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, unique: true },
    role: { type: String, enum: ['customer', 'admin', 'driver'], default: 'customer' }, // driver = مرسل الطلبيات
    address: addressSchema, // العنوان الافتراضي
    addresses: [savedAddressSchema],
    defaultAddressId: Schema.Types.ObjectId,
    pushToken: String,
  },
  { timestamps: true }
);
export const User = model('User', userSchema);

/* ---------- رموز التحقق (تُحذف تلقائياً بعد انتهاء صلاحيتها) ---------- */
const otpSchema = new Schema({
  phone: { type: String, required: true, index: true },
  purpose: { type: String, default: 'login' },
  codeHash: { type: String, required: true },
  attempts: { type: Number, default: 0 },
  expiresAt: { type: Date, required: true },
});
otpSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
export const Otp = model('Otp', otpSchema);

/* ---------- الأرقام المحظورة ---------- */
export const BlockedPhone = model(
  'BlockedPhone',
  new Schema({ phone: { type: String, unique: true }, reason: String }, { timestamps: true })
);

/* ---------- الأقسام والأطباق ---------- */
export const Category = model(
  'Category',
  new Schema({ name: { type: String, required: true }, sort: { type: Number, default: 0 } })
);

const groupSchema = new Schema(
  {
    title: { type: String, required: true }, // مثال: اختر النكهة
    single: { type: Boolean, default: true }, // اختيار واحد فقط
    required: { type: Boolean, default: true }, // إلزامي
    items: [{ _id: false, name: String, price: { type: Number, default: 0 } }],
  },
  { _id: false }
);

const dishSchema = new Schema(
  {
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    name: { type: String, required: true },
    desc: { type: String, default: '' },
    price: { type: Number, required: true, min: 0 },
    image: String, // مسار مثل /uploads/dishes/xxx.jpg
    available: { type: Boolean, default: true },
    sort: { type: Number, default: 0 },
    options: {
      veg: [String], // الخضار المتاحة لهذا الطبق
      freeVeg: { type: Number, default: 0 },
      vegPrice: { type: Number, default: 3 },
      meats: [String], // اللحوم المتاحة لهذا الطبق
      freeMeat: { type: Number, default: 0 },
      meatPrice: { type: Number, default: 6 },
      groups: [groupSchema], // خيارات أخرى: نكهة، إضافات...
    },
  },
  { timestamps: true }
);
export const Dish = model('Dish', dishSchema);

/* ---------- إعدادات المطعم (سجل واحد) ---------- */
const settingsSchema = new Schema({
  key: { type: String, default: 'main', unique: true },
  phone: { type: String, default: '0521234567' },
  whatsapp: { type: String, default: '972521234567' },
  instagram: { type: String, default: 'https://instagram.com/' },
  tiktok: { type: String, default: 'https://tiktok.com/' },
  deliveryFee: { type: Number, default: 10 },
  holdSeconds: { type: Number, default: 10 },
  // مناطق التوصيل: لكل منطقة سعر توصيل خاص
  zones: [{ name: { type: String, required: true }, fee: { type: Number, default: 0 }, active: { type: Boolean, default: true } }],
  optionImages: { type: Map, of: String, default: {} }, // صورة مصغرة لكل خيار (خضار، لحوم، نكهات...)
  reportEmail: { type: String, default: '' }, // إيميل التقرير الشهري
  lastReportMonth: { type: String, default: '' }, // آخر شهر أُرسل تقريره YYYY-MM
  minOrder: { type: Number, default: 0 }, // الحد الأدنى للطلب بالشيكل
  deliveryTime: { type: String, default: '30–45' }, // وقت التوصيل التقريبي بالدقائق
  acceptingOrders: { type: Boolean, default: true }, // زر فتح/إغلاق المطعم
  hours: {
    type: [{ _id: false, day: Number, open: String, close: String, closed: Boolean }],
    default: () => DEFAULT_HOURS.map((h) => ({ ...h })),
  },
  outOfStock: { type: [String], default: [] }, // خيارات خلصت مؤقتاً (مثل سلمون)
  vegList: { type: [String], default: ['خيار', 'أفوكادو', 'جزر', 'مانجو', 'فلفل حلو', 'بصل أخضر'] },
  meatList: { type: [String], default: ['سلمون', 'قمبري مقلي', 'سلطعون', 'تونة'] },
});
settingsSchema.statics.get = async function () {
  return (await this.findOne({ key: 'main' })) || (await this.create({ key: 'main' }));
};
export const Settings = model('Settings', settingsSchema);

/* ---------- الطلبات ---------- */
export const ORDER_STATUSES = ['payment', 'hold', 'new', 'accepted', 'ready', 'onway', 'delivered', 'rejected', 'notrec'];
// payment: حالة قديمة من الدفع بالبطاقة (أُلغي)، تبقى فقط للتوافق
export const ACTIVE_STATUSES = ['hold', 'new', 'accepted', 'ready', 'onway'];
export const ADMIN_ACTIVE = ['hold', 'new', 'accepted', 'ready', 'onway'];
export const ADMIN_DONE = ['delivered', 'rejected', 'notrec'];

const orderItemSchema = new Schema(
  {
    dish: { type: Schema.Types.ObjectId, ref: 'Dish' },
    name: String,
    image: String,
    qty: Number,
    unitPrice: Number,
    veg: [String],
    meats: [String],
    extras: [{ _id: false, group: String, name: String, price: Number }],
  },
  { _id: false }
);

const orderSchema = new Schema(
  {
    number: { type: Number, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
    customer: { name: String, phone: String },
    address: addressSchema,
    items: [orderItemSchema],
    subtotal: Number,
    deliveryFee: Number,
    total: Number,
    payment: {
      method: { type: String, enum: ['cash', 'visa'], default: 'cash' },
      status: { type: String, enum: ['cod', 'pending', 'paid'], default: 'cod' },
    },
    notes: { restaurant: String, driver: String },
    status: { type: String, enum: ORDER_STATUSES, default: 'hold', index: true },
    holdUntil: Date,
    driver: { type: Schema.Types.ObjectId, ref: 'User', index: true }, // المرسل
    driverName: String,
    declinedBy: [Schema.Types.ObjectId], // مرسلون رفضوا الطلبية
    arrivedAt: Date, // المرسل وصل للزبون
    etaMinutes: Number,
    acceptedAt: Date,
    history: [{ _id: false, status: String, at: Date }],
  },
  { timestamps: true }
);
export const Order = model('Order', orderSchema);

/* ---------- عدّاد أرقام الطلبات ---------- */
const Counter = model('Counter', new Schema({ _id: String, seq: Number }));
export async function nextSeq(name, start = 1000) {
  const c = await Counter.findOneAndUpdate({ _id: name }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return start + c.seq; // أول طلبية رقمها 1001
}

/* ---------- إشعارات الزبون داخل التطبيق ---------- */
export const Notification = model(
  'Notification',
  new Schema(
    {
      user: { type: Schema.Types.ObjectId, ref: 'User', index: true },
      text: String,
      orderNumber: Number,
      read: { type: Boolean, default: false },
    },
    { timestamps: true }
  )
);
