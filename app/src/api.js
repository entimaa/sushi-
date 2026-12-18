import { API_URL } from './config';
import { useAuth } from './store';

export const imgUrl = (p) => (!p ? null : /^https?:\/\//.test(p) ? p : API_URL + p);

export async function api(path, { method = 'GET', body, form } = {}) {
  const token = useAuth.getState().token;
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body && !form) headers['Content-Type'] = 'application/json';

  let res;
  try {
    res = await fetch(API_URL + '/api' + path, {
      method,
      headers,
      body: form || (body ? JSON.stringify(body) : undefined),
    });
  } catch {
    throw new Error('تعذّر الاتصال بالسيرفر. تأكد من الإنترنت ومن عنوان السيرفر في app.json');
  }
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) useAuth.getState().logout();
  if (!res.ok) throw new Error(data.error || 'حدث خطأ، حاول مرة أخرى');
  return data;
}
