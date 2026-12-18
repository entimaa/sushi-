import { HttpError } from '../utils/http.js';

export const smsDevMode = () =>
  process.env.SMS_DEV_MODE !== 'false' || !process.env.TWILIO_ACCOUNT_SID;

// 059 و 056 أرقام فلسطينية (+970)، باقي 05X إسرائيلية (+972)
const intl = (phone) => (/^05[69]/.test(phone) ? '+970' : '+972') + phone.slice(1);

export async function sendSms(phone, text) {
  if (smsDevMode()) {
    console.log(`\n[SMS تجريبي] إلى ${phone}: ${text}\n`);
    return;
  }
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const auth = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ To: intl(phone), From: process.env.TWILIO_FROM, Body: text }),
  });
  if (!res.ok) {
    console.error('Twilio error', res.status, await res.text());
    throw new HttpError(502, 'تعذّر إرسال رسالة التحقق، حاول مرة أخرى');
  }
}
