import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Device from 'expo-device';

// عنوان السيرفر. غيّره في app.json → extra.apiUrl
// أثناء التجربة: عنوان IP الحاسوب في شبكة الواي فاي، مثل http://10.69.0.203:4001
// بعد النشر: رابط السيرفر، مثل https://sushi-roll-api.onrender.com
const configured = (Constants.expoConfig?.extra?.apiUrl || 'http://localhost:4001').replace(/\/$/, '');

// على المحاكي (Emulator) الحاسوب نفسه له عنوان خاص:
// محاكي أندرويد → 10.0.2.2 ، محاكي آيفون → localhost
function forSimulator(url) {
  if (Device.isDevice || !/^http:\/\/(\d{1,3}\.){3}\d{1,3}(:\d+)?$/.test(url)) return url;
  const port = url.split(':')[2] || '80';
  if (Platform.OS === 'android') return `http://10.0.2.2:${port}`;
  if (Platform.OS === 'ios') return `http://localhost:${port}`;
  return url;
}

export const API_URL = forSimulator(configured);
