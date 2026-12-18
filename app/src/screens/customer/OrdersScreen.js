import React, { useCallback, useState } from 'react';
import { View, ScrollView, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { T, Btn, Box, Row, StatusBadge, Empty, s as ui } from '../../components/ui';
import { OrderItems, Countdown, Timeline } from '../../components/order';
import { C, ACTIVE } from '../../theme';
import { useCart, useCatalog, toast } from '../../store';
import { api } from '../../api';
import { ils, hm } from '../../pricing';
import { addOrderToCart } from '../../reorder';

export default function OrdersScreen({ navigation }) {
  const [orders, setOrders] = useState(null);
  const [busy, setBusy] = useState(null);
  const cart = useCart();
  const catalog = useCatalog((st) => st.data);
  const holdTotal = catalog?.settings?.holdSeconds || 10;

  const load = useCallback(async () => {
    try {
      setOrders(await api('/orders/mine'));
    } catch (e) {
      toast(e.message);
    }
  }, []);

  // تحديث تلقائي كل 4 ثواني أثناء فتح الشاشة
  useFocusEffect(
    useCallback(() => {
      load();
      const t = setInterval(load, 4000);
      return () => clearInterval(t);
    }, [load])
  );

  const undo = async (o) => {
    setBusy(o._id);
    try {
      const r = await api(`/orders/${o._id}/undo`, { method: 'POST' });
      cart.restore(
        r.items.map((i) => ({ dishId: i.dish, name: i.name, image: i.image, qty: i.qty, veg: i.veg, meats: i.meats, extras: i.extras, unitPrice: i.unitPrice })),
        r.notes,
        r.paymentMethod
      );
      toast('تم إلغاء الإرسال. عدّل طلبيتك وأرسلها من جديد.');
      navigation.navigate('Cart');
    } catch (e) {
      toast(e.message);
      load();
    } finally {
      setBusy(null);
    }
  };

  // تخطي المهلة وإرسال الطلبية للمطعم فوراً
  const confirmNow = async (o) => {
    setBusy(o._id);
    try {
      await api(`/orders/${o._id}/confirm`, { method: 'POST' });
      toast('تم إرسال طلبيتك للمطعم');
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(null);
      load();
    }
  };

  const reorder = (o) => {
    const n = addOrderToCart(o, catalog, cart.add);
    toast(n ? 'أُضيفت الأطباق المتوفرة إلى السلة' : 'الأطباق غير متوفرة حالياً');
    if (n) navigation.navigate('Cart');
  };

  if (!orders)
    return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}><Empty icon="hourglass-outline" title="جارٍ التحميل…" /></SafeAreaView>;

  const active = orders.filter((o) => ACTIVE.includes(o.status));
  const past = orders.filter((o) => !ACTIVE.includes(o.status));

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={C.ac} />}>
        <T w="x" size={28} style={ui.h1}>طلباتي</T>
        {!active.length ? <Box><T color={C.mu}>لا توجد طلبات جارية حالياً.</T></Box> : null}
        {active.map((o) => (
          <Box key={o._id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T w="x" size={18}>طلبية #{o.number}</T>
              <StatusBadge status={o.status} />
            </Row>
            <T size={13} color={C.mu}>{hm(o.createdAt)} · نقداً · {ils(o.total)}{o.address?.zoneName ? ` · ${o.address.zoneName}` : ''}</T>
            {o.status === 'hold' ? (
              <>
                <Countdown until={o.holdUntil} total={holdTotal} />
                <T style={{ textAlign: 'center' }}>تُرسل الطلبية للمطعم عند انتهاء العدّ. تقدر ترسلها الآن، أو تتراجع وتعدّلها.</T>
                <Btn icon="send" title="أرسل الآن" onPress={() => confirmNow(o)} loading={busy === o._id} style={{ marginTop: 12 }} />
                <Btn variant="ghost" title="تراجع وتعديل الطلبية" onPress={() => undo(o)} disabled={busy === o._id} style={{ marginTop: 8 }} />
              </>
            ) : (
              <Timeline order={o} />
            )}
            <OrderItems items={o.items} />
          </Box>
        ))}

        {past.length ? <T w="x" size={19} style={ui.h1}>طلبات سابقة</T> : null}
        {past.map((o) => (
          <Box key={o._id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T w="b">#{o.number}</T>
              <StatusBadge status={o.status} />
            </Row>
            <T size={13} color={C.mu}>{new Date(o.createdAt).toLocaleDateString('en-GB')} {hm(o.createdAt)} · {ils(o.total)}</T>
            <T size={14} style={{ marginVertical: 4 }}>{o.items.map((i) => `${i.qty}× ${i.name}`).join('، ')}</T>
            <Btn small variant="ghost" icon="refresh" title="اطلب مرة أخرى" onPress={() => reorder(o)} style={{ marginTop: 6 }} />
          </Box>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
