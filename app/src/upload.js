// اختيار صورة من الجوال ورفعها للسيرفر (للأدمن)
import * as ImagePicker from 'expo-image-picker';
import { api } from './api';
import { toast } from './store';

export async function pickAndUpload(aspect = [1, 1]) {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    toast('اسمح للتطبيق بالوصول إلى الصور');
    return null;
  }
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect, quality: 0.7 });
  if (r.canceled) return null;
  const a = r.assets[0];
  const form = new FormData();
  form.append('image', { uri: a.uri, name: a.fileName || 'image.jpg', type: a.mimeType || 'image/jpeg' });
  const { url } = await api('/admin/upload', { method: 'POST', form });
  return url;
}
