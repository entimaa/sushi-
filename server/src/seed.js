// يملأ قاعدة البيانات بالأقسام والأطباق والصور
// npm run seed        → يضيف القائمة فقط إذا كانت القاعدة فارغة
// npm run seed:reset  → يمسح الأقسام والأطباق ويعيد إنشاءها (لا يمس الطلبات والزبائن)
import 'dotenv/config';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { Category, Dish, Settings } from './models/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const reset = process.argv.includes('--reset');

const VEG = ['خيار', 'أفوكادو', 'جزر', 'مانجو', 'فلفل حلو', 'بصل أخضر'];
const MEATS = ['سلمون', 'قمبري مقلي', 'سلطعون', 'تونة'];
const opt = (veg, freeVeg, vegPrice, meats, freeMeat, meatPrice, groups = []) =>
  ({ veg, freeVeg, vegPrice, meats, freeMeat, meatPrice, groups });
const none = (groups = []) => opt([], 0, 3, [], 0, 6, groups);

const MENU = {
  'سوشي': [
    ['سوشي كلاسيك', '8 قطع ماكي بأرز السوشي والنوري. نوع خضار واحد مجاناً، وكل خضار إضافي +3 ₪. اللحوم بإضافة.', 32, 'classic', opt(VEG, 1, 3, MEATS, 0, 6)],
    ['رول كرانشي مقلي', '8 قطع تمبورا مقرمشة مع سبايسي مايو. نوعا خضار ونوع لحم مجاناً.', 42, 'crunchy', opt(['خيار', 'أفوكادو', 'بصل أخضر', 'فلفل حلو'], 2, 3, MEATS, 1, 6)],
    ['أوراماكي سلمون', 'الأرز من الخارج مع السمسم وطبقة سلمون. نوعا خضار ونوع لحم مجاناً.', 48, 'uramaki', opt(['خيار', 'أفوكادو', 'مانجو'], 2, 3, MEATS, 1, 7)],
    ['نيجيري', '6 قطع أرز مضغوط تعلوها شرائح السمك. نوع لحم واحد مجاناً.', 38, 'nigiri', opt([], 0, 3, ['سلمون', 'تونة', 'قمبري مقلي'], 1, 7)],
    ['فوتوماكي', 'رول كبير محشو، 8 قطع. نوعا خضار ونوع لحم مجاناً.', 44, 'futomaki', opt(['خيار', 'أفوكادو', 'جزر', 'بصل أخضر'], 2, 3, MEATS, 1, 6)],
  ],
  'أكلات يابانية': [
    ['رامن دجاج', 'مرق غني، نودلز، بيضة، بصل أخضر وشرائح دجاج.', 45, null, none()],
    ['ياكيتوري', '4 أسياخ دجاج مشوية بصوص التيرياكي مع أرز.', 36, 'yakitori', none()],
    ['غيوزا', 'دمبلنغ محمّرة محشوة بالدجاج والخضار مع صوص الصويا.', 28, 'gyoza', none()],
    ['أونيغيري', '3 كرات أرز يابانية ملفوفة بالنوري.', 24, 'onigiri', none()],
    ['دجاج ترياكي مع أرز', 'قطع دجاج بصوص الترياكي مع أرز أبيض وسمسم وبصل أخضر.', 48, 'teriyaki', none()],
  ],
  'أكلات كورية': [
    ['بيبيمباب', 'أرز مع خضار مشكلة ولحم وبيضة وصوص غوتشوجانغ.', 44, 'bibimbap', none()],
    ['دجاج كوري مقلي', 'قطع دجاج مقرمشة بصوص حار حلو وسمسم.', 46, 'kchicken', none()],
    ['كيمباب', 'رول كوري بالخضار والبيض، 10 قطع.', 34, 'kimbap', none()],
    ['توكبوكي', 'كعكات أرز كورية بصوص غوتشوجانغ الحار مع السمسم.', 38, 'tteokbokki', none()],
    ['كورن دوغ كوري', 'نقانق وجبنة موتزاريلا بعجينة مقرمشة.', 22, 'corndog', none()],
    ['نودلز بولداك الحار', 'نودلز كورية حارة. اختر نكهة واحدة، وأضف جبنة بـ +10 ₪.', 25, 'buldak', none([
      { title: 'اختر النكهة', single: true, required: true, items: ['الأصلي الحار', 'حار مضاعف 2x', 'كاربونارا', 'الجبنة', 'الكاري', 'روزيه', 'جاجانغ'].map((name) => ({ name, price: 0 })) },
      { title: 'إضافات', single: false, required: false, items: [{ name: 'جبنة', price: 10 }] },
    ])],
  ],
  'عصائر وماتشا': [
    ['ماتشا لاتيه كلاسيك', 'ماتشا يابانية مخفوقة مع حليب بارد وثلج.', 18, 'matcha-classic', none()],
    ['ماتشا فراولة', 'طبقة فراولة طازجة تحت الحليب والماتشا.', 22, 'matcha-strawberry', none()],
    ['ماتشا مانجو', 'مانجو مهروس مع حليب وماتشا مثلّجة.', 22, 'matcha-mango', none()],
    ['ماتشا بلوبيري', 'صوص توت أزرق مع حليب وماتشا.', 22, 'matcha-blueberry', none()],
    ['ماتشا جوز الهند', 'حليب جوز الهند مع الماتشا والثلج.', 21, 'matcha-coconut', none()],
    ['ماتشا فانيلا', 'ماتشا مع حليب، تعلوها كريمة فانيلا وحبات توت.', 20, 'matcha-vanilla', none()],
  ],
};

async function main() {
  await mongoose.connect(process.env.MONGODB_URI);
  if (reset) {
    await Promise.all([Category.deleteMany({}), Dish.deleteMany({})]);
    console.log('🧹 تم مسح الأقسام والأطباق');
  } else if (await Dish.exists({})) {
    console.log('ℹ️  القائمة موجودة مسبقاً. استخدم npm run seed:reset لإعادة إنشائها.');
    return mongoose.disconnect();
  }

  // نسخ الصور إلى uploads/seed
  const src = path.join(__dirname, '..', 'seed-images');
  const dst = path.join(__dirname, '..', 'uploads', 'seed');
  fs.mkdirSync(dst, { recursive: true });
  for (const f of fs.readdirSync(src)) fs.copyFileSync(path.join(src, f), path.join(dst, f));

  const s = await Settings.get();
  s.vegList = VEG;
  s.meatList = MEATS;
  await s.save();

  let catSort = 0;
  for (const [catName, dishes] of Object.entries(MENU)) {
    const cat = await Category.create({ name: catName, sort: ++catSort });
    await Dish.insertMany(
      dishes.map(([name, desc, price, img, options], i) => ({
        category: cat._id, name, desc, price, options, sort: i,
        image: img ? `/uploads/seed/${img}.jpg` : undefined,
        available: true,
      }))
    );
    console.log(`✅ ${catName}: ${dishes.length} أطباق`);
  }
  console.log('🍣 تم تجهيز القائمة');
  await mongoose.disconnect();
}

main().catch((e) => {
  console.error('❌', e.message);
  process.exit(1);
});
