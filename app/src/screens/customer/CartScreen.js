import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { View, ScrollView, Pressable, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { T, Btn, Box, Row, Field, Qty, DishImage, Empty, OptChip, s as ui } from '../../components/ui';
import { C, ADDR_TYPE } from '../../theme';
import { useAuth, useCart, useCatalog, toast } from '../../store';
import { api } from '../../api';
import { ils, optText, unitPrice, refreshSelection } from '../../pricing';

export default function CartScreen({ navigation }) {
  const cart = useCart();
  const user = useAuth((st) => st.user);
  const catalog = useCatalog((st) => st.data);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const loadCatalog = useCatalog((st) => st.load);
  const addresses = user?.addresses?.length ? user.addresses : user?.address ? [{ ...user.address, _id: 'default' }] : [];
  const [addrId, setAddrId] = useState(user?.defaultAddressId || addresses[0]?._id);
  useFocusEffect(useCallback(() => { loadCatalog(); }, []));

  // نعيد حساب الأسعار حسب القائمة الحالية (إذا غيّر المطعم السعر)
  const rows = cart.items.map((i) => {
    const d = catalog?.dishes.find((x) => x._id === i.dishId);
    if (!d) return { ...i, off: !!catalog };
    const sel = refreshSelection(d, i);
    return { ...i, ...sel, unitPrice: unitPrice(d, sel), off: !d.available };
  });
  const sub = rows.reduce((s, i) => s + i.unitPrice * i.qty, 0);

  const hasOff = rows.some((i) => i.off);
  const status = catalog?.status;
  const closed = status && !status.open;
  const minOrder = catalog?.settings?.minOrder || 0;
  const below = sub < minOrder;
  const a = addresses.find((x) => x._id === addrId) || addresses[0] || {};
  // رسوم التوصيل حسب منطقة العنوان
  const zones = catalog?.settings?.zones || [];
  const zone = zones.find((z) => String(z._id) === String(a.zoneId));
  const needZone = zones.length > 0 && !zone;
  const fee = zones.length ? zone?.fee ?? 0 : catalog?.settings?.deliveryFee ?? 0;
  const holdSec = catalog?.settings?.holdSeconds || 10;

  if (!cart.items.length)
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
        <T w="x" size={28} style={ui.h1}>السلة</T>
        <Empty icon="bag-outline" title="السلة فاضية" text="أضف أطباقك المفضلة وارجع هنا لإرسال الطلب.">
          <Btn title="تصفّح القائمة" onPress={() => navigation.navigate('Home')} style={{ marginTop: 8, alignSelf: 'stretch' }} />
        </Empty>
      </SafeAreaView>
    );

  const placeOrder = async () => {
    setErr('');
    setLoading(true);
    try {
      await api('/orders', {
        method: 'POST',
        body: {
          items: rows.map((i) => ({ dishId: i.dishId, qty: i.qty, veg: i.veg, meats: i.meats, extras: i.extras.map(({ group, name }) => ({ group, name })) })),
          notes: cart.notes,
          addressId: a._id && a._id !== 'default' ? a._id : undefined,
        },
      });
      cart.clear();
      navigation.navigate('Orders');
      toast(`تم إرسال طلبيتك. لديك ${holdSec} ثواني للتراجع، أو اضغط "أرسل الآن".`);
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
          <Row style={[ui.h1, { justifyContent: 'space-between' }]}>
            <T w="x" size={28}>السلة</T>
            <View style={{ backgroundColor: C.acBg, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 2 }}>
              <T w="b" size={13} color={C.ac2}>توصيل فقط</T>
            </View>
          </Row>

          <Box>
            {rows.map((i, k) => (
              <Row key={i.key} style={{ gap: 12, paddingVertical: 10, borderBottomWidth: k < rows.length - 1 ? 1 : 0, borderColor: C.ln }}>
                <DishImage uri={i.image} style={{ width: 60, height: 60, borderRadius: 12 }} />
                <View style={{ flex: 1 }}>
                  <T w="b">{i.name}</T>
                  {optText(i) ? <T size={13} color={C.mu}>{optText(i)}</T> : null}
                  {i.off ? <T size={13} color={C.bad}>لم يعد متوفراً، احذفه للمتابعة</T> : <T w="b" size={14} color={C.ac2}>{ils(i.unitPrice * i.qty)}</T>}
                </View>
                <Qty value={i.qty} min={0} onChange={(q) => cart.setQty(i.key, q)} />
              </Row>
            ))}
          </Box>

          <T w="x" size={19} style={ui.h1}>التوصيل إلى</T>
          <Box>
            {addresses.length > 1 ? (
              <View style={[ui.wrap, { marginBottom: 10 }]}>
                {addresses.map((x) => (
                  <OptChip key={x._id} label={`${ADDR_TYPE[x.type]} · ${x.street}`} active={x._id === a._id} onPress={() => setAddrId(x._id)} />
                ))}
              </View>
            ) : null}
            <Row style={{ justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Row style={{ gap: 4 }}>
                  <Ionicons name="location-outline" size={16} color={C.ac} />
                  <T size={14} color={C.mu}>{ADDR_TYPE[a.type]}{zone ? ` · ${zone.name}` : ''}</T>
                </Row>
                <T>{[a.city, a.street, a.details].filter(Boolean).join('، ')}</T>
                {needZone ? <T size={13} color={C.bad}>اختر منطقة التوصيل لهذا العنوان (اضغط تعديل)</T> : null}
              </View>
              <Pressable onPress={() => navigation.navigate('Addresses')} style={{ padding: 8 }}>
                <T color={C.ac2}>{addresses.length > 1 ? 'إدارة' : 'تغيير / إضافة'}</T>
              </Pressable>
            </Row>
          </Box>

          <T w="x" size={19} style={ui.h1}>ملاحظات</T>
          <Box>
            <Field label="ملاحظة للمطعم" multiline value={cart.notes.restaurant}
              onChangeText={(v) => cart.setNotes({ restaurant: v })} placeholder="مثلاً: بدون سمسم، صوص إضافي…" />
            <Field label="ملاحظة لمرسل الطلبية" multiline value={cart.notes.driver} style={{ marginBottom: 0 }}
              onChangeText={(v) => cart.setNotes({ driver: v })} placeholder="مثلاً: الطابق الثالث، اتصل عند الوصول…" />
          </Box>

          <T w="x" size={19} style={ui.h1}>طريقة الدفع</T>
          <Box>
            <Row style={{ gap: 10 }}>
              <Ionicons name="cash-outline" size={24} color={C.ok} />
              <View style={{ flex: 1 }}>
                <T w="b">نقداً عند الاستلام</T>
                <T size={13} color={C.mu}>جهّز المبلغ للمرسل: {ils(sub + fee)}</T>
              </View>
            </Row>
          </Box>

          <Box style={{ marginTop: 16 }}>
            <Row style={sum}><T>المجموع</T><T>{ils(sub)}</T></Row>
            <Row style={sum}><T>التوصيل{zone ? ` (${zone.name})` : ''}</T><T>{needZone ? '—' : ils(fee)}</T></Row>
            <Row style={[sum, { borderTopWidth: 1, borderColor: C.ln, marginTop: 6, paddingTop: 10 }]}>
              <T w="x" size={18}>الإجمالي</T><T w="x" size={18} color={C.ac2}>{ils(sub + fee)}</T>
            </Row>
          </Box>

          {err ? <T color={C.bad} style={{ paddingHorizontal: 16, marginBottom: 10 }}>{err}</T> : null}
          <View style={{ paddingHorizontal: 16 }}>
            {closed ? <T color={C.bad} style={{ textAlign: 'center', marginBottom: 8 }}>{status.text}</T> : null}
            {!closed && below ? (
              <T color={C.ac2} style={{ textAlign: 'center', marginBottom: 8 }}>
                الحد الأدنى للطلب {ils(minOrder)} · أضف بقيمة {ils(minOrder - sub)}
              </T>
            ) : null}
            <Btn title={`أرسل الطلبية · ${ils(sub + fee)}`} onPress={placeOrder} loading={loading} disabled={hasOff || closed || below || needZone} />
            <T size={13} color={C.mu} style={{ textAlign: 'center', marginTop: 8 }}>
              بعد الإرسال لديك {holdSec} ثواني للتراجع، أو اضغط "أرسل الآن".
            </T>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const sum = { justifyContent: 'space-between', paddingVertical: 3 };
