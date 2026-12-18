import { unitPrice, refreshSelection } from './pricing';

// يضيف أطباق طلبية سابقة إلى السلة (المتوفر منها فقط) ويرجع عدد الأطباق المضافة
export function addOrderToCart(order, catalog, add) {
  const out = new Set(catalog?.settings?.outOfStock || []);
  let n = 0;
  for (const i of order.items) {
    const d = catalog?.dishes.find((x) => x._id === i.dish);
    if (!d || !d.available) continue;
    const sel = refreshSelection(d, i);
    sel.veg = sel.veg.filter((v) => !out.has(v));
    sel.meats = sel.meats.filter((v) => !out.has(v));
    sel.extras = sel.extras.filter((x) => !out.has(x.name));
    if ((d.options?.groups || []).some((g) => g.required && !sel.extras.some((x) => x.group === g.title))) continue;
    add({ dishId: d._id, name: d.name, image: d.image, qty: i.qty, ...sel, unitPrice: unitPrice(d, sel) });
    n++;
  }
  return n;
}
