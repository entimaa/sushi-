// ساعات العمل حسب توقيت البلاد
export const TZ = 'Asia/Jerusalem';
export const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
export const DEFAULT_HOURS = DAY_NAMES.map((_, day) => ({ day, open: '12:00', close: '23:00', closed: false }));

const toMin = (t) => {
  const [h, m] = String(t).split(':').map(Number);
  return h * 60 + (m || 0);
};
export const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(t));

function parts(date = new Date()) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit',
      weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    }).formatToParts(date).map((x) => [x.type, x.value])
  );
  return {
    y: +p.year, mo: +p.month, d: +p.day, h: +p.hour % 24, mi: +p.minute, s: +p.second,
    wd: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday),
  };
}

// منتصف ليل يوم معيّن بتوقيت البلاد، كتاريخ UTC
export function localMidnight(y, mo, d) {
  const guess = Date.UTC(y, mo - 1, d);
  const p = parts(new Date(guess));
  const offset = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - guess;
  return new Date(guess - offset);
}

// الشهر الحالي بتوقيت البلاد { y, mo, d }
export const today = () => {
  const p = parts();
  return { y: p.y, mo: p.mo, d: p.d };
};

// بداية اليوم الحالي (منتصف الليل بتوقيت البلاد)
export function startOfToday() {
  const now = new Date();
  const p = parts(now);
  const offset = Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(now.getTime() / 1000) * 1000;
  return new Date(Date.UTC(p.y, p.mo - 1, p.d) - offset);
}

// هل المطعم مفتوح الآن؟ مع نص يظهر للزبون
export function storeStatus(s) {
  if (s.acceptingOrders === false) return { open: false, text: 'المطعم لا يستقبل طلبات حالياً' };
  const hours = s.hours?.length === 7 ? s.hours : DEFAULT_HOURS;
  const get = (d) => hours.find((x) => x.day === d) || DEFAULT_HOURS[d];
  const { wd: day, h, mi } = parts();
  const min = h * 60 + mi;
  const today = get(day);
  const yest = get((day + 6) % 7);

  if (!today.closed) {
    const o = toMin(today.open), c = toMin(today.close);
    if (c > o ? min >= o && min < c : min >= o) return { open: true, text: `مفتوح حتى ${today.close}` };
  }
  if (!yest.closed) {
    const o = toMin(yest.open), c = toMin(yest.close);
    if (c <= o && min < c) return { open: true, text: `مفتوح حتى ${yest.close}` };
  }
  if (!today.closed && min < toMin(today.open))
    return { open: false, text: `مغلق الآن · نفتح اليوم الساعة ${today.open}` };
  for (let i = 1; i <= 7; i++) {
    const d = get((day + i) % 7);
    if (!d.closed)
      return { open: false, text: `مغلق الآن · نفتح ${i === 1 ? 'غداً' : 'يوم ' + DAY_NAMES[(day + i) % 7]} الساعة ${d.open}` };
  }
  return { open: false, text: 'مغلق الآن' };
}
