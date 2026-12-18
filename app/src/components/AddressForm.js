import React, { useEffect, useState } from 'react';
import { View, Pressable, Linking } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { Field, Seg, Btn, T, OptChip, s as ui } from './ui';
import { C } from '../theme';
import { useCatalog, toast } from '../store';
import { ils } from '../pricing';

export const emptyAddress = { type: 'home', city: '', street: '', details: '', lat: null, lng: null, zoneId: null };

export default function AddressForm({ value: a, onChange }) {
  const [busy, setBusy] = useState(false);
  const [accuracy, setAccuracy] = useState(null);
  const zones = useCatalog((st) => st.data?.settings?.zones) || [];
  const loadCatalog = useCatalog((st) => st.load);
  useEffect(() => { loadCatalog(); }, []);
  const set = (k, v) => onChange({ ...a, [k]: v });

  // الموقع الحقيقي من GPS الجوال (يعمل في Expo Go بدون مكتبة خرائط)
  const useGps = async () => {
    setBusy(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return toast('اسمح للتطبيق بالوصول للموقع من إعدادات الجوال');
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
      const { latitude: lat, longitude: lng, accuracy: acc } = pos.coords;
      let g = null;
      try {
        g = (await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng }))[0];
      } catch {}
      setAccuracy(acc ? Math.round(acc) : null);
      onChange({
        ...a,
        lat,
        lng,
        city: a.city || g?.city || g?.subregion || '',
        street: a.street || [g?.street, g?.streetNumber].filter(Boolean).join(' '),
      });
      toast('تم تحديد موقعك. تأكد من الشارع ورقم البناية');
    } catch {
      toast('تعذّر تحديد الموقع. شغّل GPS وحاول مرة أخرى');
    } finally {
      setBusy(false);
    }
  };
  const showOnMap = () =>
    Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${a.lat},${a.lng}`).catch(() => {});

  return (
    <View>
      <T size={14} color={C.mu} style={{ marginBottom: 6 }}>نوع العنوان</T>
      <Seg options={[{ v: 'home', l: 'البيت' }, { v: 'office', l: 'المكتب' }]} value={a.type} onChange={(v) => set('type', v)} />

      {zones.length ? (
        <View style={{ marginTop: 16 }}>
          <T size={14} color={C.mu} style={{ marginBottom: 8 }}>منطقة التوصيل</T>
          <View style={ui.wrap}>
            {zones.map((z) => (
              <OptChip key={z._id} label={z.name} sub={`توصيل ${ils(z.fee)}`}
                active={String(a.zoneId) === String(z._id)} onPress={() => set('zoneId', z._id)} />
            ))}
          </View>
          <T size={12} color={C.mu} style={{ marginTop: 6 }}>منطقتك غير موجودة؟ يعني أنها خارج نطاق التوصيل حالياً.</T>
        </View>
      ) : null}

      <View style={{ marginVertical: 14, gap: 6 }}>
        <Btn
          variant={a.lat != null ? 'ghost' : 'primary'}
          icon={a.lat != null ? 'checkmark-circle' : 'locate'}
          title={a.lat != null ? 'تم تحديد الموقع (تحديث)' : 'حدّد موقعي الحالي (GPS)'}
          onPress={useGps}
          loading={busy}
        />
        {a.lat != null ? (
          <Pressable onPress={showOnMap} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 6 }}>
            <Ionicons name="map-outline" size={18} color={C.ac2} />
            <T size={14} color={C.ac2}>عرض الموقع على الخريطة للتأكد{accuracy ? ` (دقة ~${accuracy} م)` : ''}</T>
          </Pressable>
        ) : (
          <T size={12} color={C.mu}>اضغط وأنت في البيت أو المكتب، حتى يصل المرسل للمكان بالضبط.</T>
        )}
      </View>

      <Field label="المدينة / البلدة" value={a.city} onChangeText={(v) => set('city', v)} />
      <Field label="الشارع ورقم البناية" value={a.street} onChangeText={(v) => set('street', v)} />
      <Field
        label="تفاصيل إضافية"
        value={a.details}
        onChangeText={(v) => set('details', v)}
        placeholder="الطابق، رقم الشقة، علامة مميزة قريبة…"
        multiline
      />
    </View>
  );
}
