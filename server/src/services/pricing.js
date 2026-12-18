import { HttpError } from '../utils/http.js';

const uniq = (a) => [...new Set((Array.isArray(a) ? a : []).map(String))];

// يحسب سعر عنصر في السلة على السيرفر (لا نثق بالسعر القادم من التطبيق)
export function priceItem(dish, sel, outOfStock = []) {
  const o = dish.options || {};
  const qty = Math.floor(Number(sel.qty));
  if (!(qty >= 1 && qty <= 50)) throw new HttpError(400, 'كمية غير صحيحة');

  const veg = uniq(sel.veg);
  const meats = uniq(sel.meats);
  if (veg.some((v) => !(o.veg || []).includes(v)))
    throw new HttpError(400, `خيار خضار غير متاح في «${dish.name}»`);
  if (meats.some((m) => !(o.meats || []).includes(m)))
    throw new HttpError(400, `خيار لحوم غير متاح في «${dish.name}»`);

  const out = new Set(outOfStock);
  const gone = [...veg, ...meats].find((x) => out.has(x));
  if (gone) throw new HttpError(409, `«${gone}» خلص حالياً، احذفه من «${dish.name}»`);

  const chosen = Array.isArray(sel.extras) ? sel.extras : [];
  const extras = [];
  for (const g of o.groups || []) {
    const names = uniq(chosen.filter((x) => x.group === g.title).map((x) => x.name));
    if (g.single && names.length > 1) throw new HttpError(400, `اختر خياراً واحداً فقط من «${g.title}»`);
    if (g.required && !names.length) throw new HttpError(400, `${g.title} مطلوب في «${dish.name}»`);
    for (const n of names) {
      const it = g.items.find((i) => i.name === n);
      if (!it) throw new HttpError(400, `الخيار «${n}» غير متاح`);
      if (out.has(it.name)) throw new HttpError(409, `«${it.name}» خلص حالياً`);
      extras.push({ group: g.title, name: it.name, price: it.price || 0 });
    }
  }
  if (chosen.some((x) => !(o.groups || []).some((g) => g.title === x.group)))
    throw new HttpError(400, 'خيار غير متاح');

  const unitPrice =
    dish.price +
    Math.max(0, veg.length - (o.freeVeg || 0)) * (o.vegPrice || 0) +
    Math.max(0, meats.length - (o.freeMeat || 0)) * (o.meatPrice || 0) +
    extras.reduce((s, x) => s + x.price, 0);

  return { dish: dish._id, name: dish.name, image: dish.image, qty, unitPrice, veg, meats, extras };
}
