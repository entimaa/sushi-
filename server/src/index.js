import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

import authRoutes from './routes/auth.js';
import meRoutes from './routes/me.js';
import catalogRoutes from './routes/catalog.js';
import orderRoutes from './routes/orders.js';
import adminRoutes from './routes/admin.js';
import driverRoutes from './routes/driver.js';
import { monthlyReportJob } from './services/report.js';
import { Order, Settings } from './models/index.js';
import { notifyAdmins } from './services/notify.js';

for (const k of ['MONGODB_URI', 'JWT_SECRET']) {
  if (!process.env[k]) {
    console.error(`❌ المتغير ${k} غير موجود. انسخ .env.example إلى .env واملأه.`);
    process.exit(1);
  }
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const uploadsDir = path.join(__dirname, '..', 'uploads');
fs.mkdirSync(path.join(uploadsDir, 'dishes'), { recursive: true });

const app = express();
app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadsDir, { maxAge: '7d' }));

app.get('/api/health', (req, res) => res.json({ ok: true, db: mongoose.connection.readyState === 1 }));
app.use('/api/auth', authRoutes);
app.use('/api/me', meRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/driver', driverRoutes);

app.use((req, res) => res.status(404).json({ error: 'غير موجود' }));
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.name === 'CastError') return res.status(400).json({ error: 'معرّف غير صحيح' });
  if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'الصورة كبيرة، الحد 6MB' });
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'حدث خطأ في السيرفر' });
});

// بعد انتهاء مهلة التراجع (30 ثانية) تصبح الطلبية "جديدة" ويُبلَّغ المطعم
async function promoteHeldOrders() {
  const now = new Date();
  const due = await Order.find({ status: 'hold', holdUntil: { $lte: now } }).select('_id number customer total');
  for (const o of due) {
    const r = await Order.updateOne(
      { _id: o._id, status: 'hold' },
      { $set: { status: 'new' }, $push: { history: { status: 'new', at: now } } }
    );
    if (r.modifiedCount) {
      console.log(`🍣 طلبية جديدة #${o.number} من ${o.customer.name}`);
      notifyAdmins(`#${o.number} من ${o.customer.name} · ${o.total} ₪`, { orderId: String(o._id) });
    }
  }
}

// صور النكهات الجاهزة + حذف طلبيات الفيزا القديمة (أُلغي الدفع بالبطاقة)
async function startupMigrations() {
  await Order.deleteMany({ status: 'payment' });
  const src = path.join(__dirname, '..', 'seed-images', 'options');
  if (!fs.existsSync(src)) return;
  const dst = path.join(uploadsDir, 'seed', 'options');
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src)) if (!fs.existsSync(path.join(dst, f))) fs.copyFileSync(path.join(src, f), path.join(dst, f));
  const defaults = {
    'الأصلي الحار': 'buldak-original', 'حار مضاعف 2x': 'buldak-2x', 'كاربونارا': 'buldak-carbonara',
    'الجبنة': 'buldak-cheese', 'روزيه': 'buldak-rose', 'جاجانغ': 'buldak-jjajang',
  };
  const s = await Settings.get();
  let changed = false;
  for (const [name, file] of Object.entries(defaults)) {
    if (!s.optionImages.get(name)) {
      s.optionImages.set(name, `/uploads/seed/options/${file}.jpg`);
      changed = true;
    }
  }
  if (changed) await s.save();
}

const PORT = process.env.PORT || 4000;
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    console.log('✅ متصل بقاعدة البيانات MongoDB');
    const server = app.listen(PORT, '0.0.0.0', () => console.log(`🚀 السيرفر يعمل على المنفذ ${PORT}`));
    server.on('error', (e) => {
      if (e.code === 'EADDRINUSE') {
        console.error(`\n❌ المنفذ ${PORT} مستخدم: السيرفر يعمل مسبقاً في طرفية أخرى.`);
        console.error('   أغلق الطرفية الأخرى (Ctrl + C) أو نفّذ:');
        console.error(`   netstat -ano | findstr :${PORT}   ثم   taskkill //PID <الرقم> //F\n`);
      } else console.error(e);
      process.exit(1);
    });
    setInterval(() => promoteHeldOrders().catch((e) => console.error(e)), 3000);
    // التقرير الشهري بالإيميل: يُفحص عند التشغيل ثم كل ساعة
    const report = () => monthlyReportJob().catch((e) => console.error('📧 فشل إرسال التقرير الشهري:', e.message));
    setTimeout(report, 15000);
    setInterval(report, 60 * 60 * 1000);
    startupMigrations().catch((e) => console.error(e));
  })
  .catch((e) => {
    console.error('❌ فشل الاتصال بـ MongoDB:', e.message);
    console.error('تأكد من MONGODB_URI ومن إضافة عنوان IP في Network Access داخل Atlas.');
    process.exit(1);
  });
