// نفس منطق الأسعار في السيرفر (السيرفر هو الذي يعتمد السعر النهائي)
export const groupsOf = (d) => d?.options?.groups || [];

export function unitPrice(d, { veg = [], meats = [], extras = [] }) {
  const o = d.options || {};
  return (
    d.price +
    Math.max(0, veg.length - (o.freeVeg || 0)) * (o.vegPrice || 0) +
    Math.max(0, meats.length - (o.freeMeat || 0)) * (o.meatPrice || 0) +
    extras.reduce((s, x) => s + (+x.price || 0), 0)
  );
}

// يطابق الخيارات المحفوظة مع الطبق الحالي (إذا عدّل الأدمن الخيارات أو الأسعار)
export function refreshSelection(d, it) {
  const o = d.options || {};
  const extras = (it.extras || [])
    .map((x) => {
      const g = groupsOf(d).find((g) => g.title === x.group);
      const i = g && g.items.find((i) => i.name === x.name);
      return i ? { group: x.group, name: x.name, price: i.price || 0 } : null;
    })
    .filter(Boolean);
  return {
    veg: (it.veg || []).filter((v) => (o.veg || []).includes(v)),
    meats: (it.meats || []).filter((m) => (o.meats || []).includes(m)),
    extras,
  };
}

export const ils = (n) => `${Math.round((+n || 0) * 100) / 100} ₪`;

export const optText = (it) =>
  [
    ...(it.extras || []).map(
      (x) => `${x.group.replace(/^اختر\s*/, '')}: ${x.name}${x.price ? ` (+${x.price} ₪)` : ''}`
    ),
    it.veg?.length ? 'خضار: ' + it.veg.join('، ') : '',
    it.meats?.length ? 'لحوم: ' + it.meats.join('، ') : '',
  ]
    .filter(Boolean)
    .join(' · ');

export const hm = (d) =>
  new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
