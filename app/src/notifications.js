import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { api } from './api';

// إظهار الإشعار حتى لو كان التطبيق مفتوحاً
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// يسجّل الجهاز لإشعارات الجوال ويرسل الرمز للسيرفر.
// ملاحظة: في Expo Go على أندرويد لا تعمل إشعارات السيرفر؛ تحتاج نسخة مبنية (EAS Build).
// التطبيق يعرض التحديثات داخلياً على كل حال.
export async function registerForPush() {
  try {
    if (!Device.isDevice) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'الطلبات',
        importance: Notifications.AndroidImportance.HIGH,
        sound: 'default',
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;
    const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
    if (!projectId) return; // يُضاف بعد ربط المشروع بـ EAS (انظر الدليل)
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    await api('/me/push-token', { method: 'PUT', body: { token: data } });
  } catch (e) {
    console.log('push registration skipped:', e?.message);
  }
}
