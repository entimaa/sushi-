// الاتصال بالزبون والملاحة لعنوانه (ويز أو قوقل ماب)
import { Alert, Linking } from 'react-native';
import { toast } from './store';

const target = (a = {}) =>
  a.lat != null ? `${a.lat},${a.lng}` : encodeURIComponent([a.street, a.city].filter(Boolean).join(' '));

export const mapsUrl = (a = {}) =>
  a.lat != null
    ? `https://www.google.com/maps/dir/?api=1&destination=${a.lat},${a.lng}&travelmode=driving`
    : `https://www.google.com/maps/dir/?api=1&destination=${target(a)}&travelmode=driving`;

export const wazeUrl = (a = {}) =>
  a.lat != null ? `https://waze.com/ul?ll=${a.lat},${a.lng}&navigate=yes` : `https://waze.com/ul?q=${target(a)}&navigate=yes`;

const open = (url) => Linking.openURL(url).catch(() => toast('تعذّر فتح التطبيق'));

export function navigateTo(address) {
  Alert.alert('الذهاب للزبون', 'اختر تطبيق الملاحة', [
    { text: 'Waze', onPress: () => open(wazeUrl(address)) },
    { text: 'Google Maps', onPress: () => open(mapsUrl(address)) },
    { text: 'إلغاء', style: 'cancel' },
  ]);
}

export const callPhone = (phone) => open(`tel:${phone}`);
