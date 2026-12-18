import { Router } from 'express';
import { Category, Dish, Settings, Order } from '../models/index.js';
import { storeStatus } from '../utils/hours.js';
import { HOLD_SECONDS } from './orders.js';
import { ah } from '../utils/http.js';

const router = Router();

// القائمة كاملة: الأقسام، الأطباق (بما فيها المعلّقة لتظهر "غير متوفر")، ومعلومات التواصل
router.get('/', ah(async (req, res) => {
  const since = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const [categories, dishes, s, top] = await Promise.all([
    Category.find().sort({ sort: 1, _id: 1 }),
    Dish.find().sort({ sort: 1, createdAt: 1 }),
    Settings.get(),
    // الأكثر طلباً خلال آخر 30 يوماً
    Order.aggregate([
      { $match: { createdAt: { $gte: since }, status: { $in: ['new', 'accepted', 'ready', 'onway', 'delivered'] } } },
      { $unwind: '$items' },
      { $group: { _id: '$items.dish', n: { $sum: '$items.qty' } } },
      { $sort: { n: -1 } },
      { $limit: 8 },
    ]),
  ]);
  res.json({
    categories,
    dishes,
    popular: top.map((t) => String(t._id)),
    status: storeStatus(s),
    settings: {
      phone: s.phone,
      whatsapp: s.whatsapp,
      instagram: s.instagram,
      tiktok: s.tiktok,
      deliveryFee: s.deliveryFee,
      holdSeconds: HOLD_SECONDS,
      zones: (s.zones || []).filter((z) => z.active).map((z) => ({ _id: z._id, name: z.name, fee: z.fee })),
      optionImages: Object.fromEntries(s.optionImages || []),
      minOrder: s.minOrder,
      deliveryTime: s.deliveryTime,
      outOfStock: s.outOfStock,
    },
  });
}));

export default router;
