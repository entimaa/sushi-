// تطبيق المرسل: الطلبيات الجاهزة، القبول والرفض، الاتصال، الملاحة، وصلت، تم/لم يتم الاستلام
import React, { useCallback, useState } from 'react';
import { View, ScrollView, Pressable, Alert, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { T, Btn, Box, Row, Empty, StatusBadge, s as ui } from '../../components/ui';
import { OrderItems } from '../../components/order';
import { C, ADDR_TYPE } from '../../theme';
import { useAuth, toast } from '../../store';
import { api } from '../../api';
import { ils, hm } from '../../pricing';
import { navigateTo, callPhone } from '../../navigate';

function OrderCard({ o, children, highlight }) {
  const a = o.address || {};
  return (
    <Box style={highlight ? { borderColor: C.ac } : null}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T w="x" size={19}>#{o.number}</T>
        <StatusBadge status={o.status} />
      </Row>
      <T size={13} color={C.mu}>{hm(o.createdAt)}{a.zoneName ? ` · ${a.zoneName}` : ''}</T>

      {/* العنوان: الضغط يفتح ويز أو قوقل ماب */}
      <Pressable onPress={() => navigateTo(a)} style={rowBtn}>
        <Ionicons name="navigate" size={22} color={C.ac} />
        <View style={{ flex: 1 }}>
          <T w="b">{ADDR_TYPE[a.type]}: {[a.city, a.street].filter(Boolean).join('، ')}</T>
          {a.details ? <T size={13} color={C.mu}>{a.details}</T> : null}
          <T size={12} color={C.ac2}>{a.lat != null ? 'اضغط للذهاب (Waze / Google Maps) · الموقع محدد بالخريطة' : 'اضغط للذهاب (Waze / Google Maps)'}</T>
        </View>
      </Pressable>

      {/* الزبون: الضغط على الرقم يتصل مباشرة */}
      <Pressable onPress={() => callPhone(o.customer.phone)} style={rowBtn}>
        <Ionicons name="call" size={22} color={C.ok} />
        <View style={{ flex: 1 }}>
          <T w="b">{o.customer.name}</T>
          <T color={C.ok}>{o.customer.phone} · اضغط للاتصال</T>
        </View>
      </Pressable>

      {o.notes?.driver ? (
        <View style={note}><T size={14}><T w="b" size={14} color={C.ac2}>ملاحظة الزبون للمرسل: </T>{o.notes.driver}</T></View>
      ) : null}

      <OrderItems items={o.items} />
      <Row style={{ justifyContent: 'space-between', backgroundColor: C.acBg, borderRadius: 12, padding: 10 }}>
        <View>
          <T w="b" color={C.ac2}>يُحصَّل نقداً من الزبون</T>
          <T size={12} color={C.mu}>الأطباق {ils(o.subtotal)} + التوصيل {ils(o.deliveryFee)}</T>
        </View>
        <T w="x" size={22} color={C.ac2}>{ils(o.total)}</T>
      </Row>
      {children}
    </Box>
  );
}

export function DriverOrdersScreen() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      setData(await api('/driver/orders'));
    } catch (e) {
      toast(e.message);
    }
  }, []);
  useFocusEffect(useCallback(() => {
    load();
    const t = setInterval(load, 5000);
    return () => clearInterval(t);
  }, [load]));

  const act = async (o, action, msg) => {
    setBusy(o._id + action);
    try {
      await api(`/driver/orders/${o._id}/${action}`, { method: 'POST' });
      if (msg) toast(msg);
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(null);
      load();
    }
  };
  const confirm = (title, text, onYes) =>
    Alert.alert(title, text, [{ text: 'لا', style: 'cancel' }, { text: 'نعم', onPress: onYes }]);

  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}><Empty icon="hourglass-outline" title="جارٍ التحميل…" /></SafeAreaView>;
  const cash = data.done.filter((o) => o.status === 'delivered').reduce((s, o) => s + o.total, 0);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={C.ac} />}>
        <T w="x" size={28} style={ui.h1}>التوصيل</T>

        <Box>
          <Row style={{ justifyContent: 'space-around' }}>
            <View style={{ alignItems: 'center' }}><T w="x" size={18}>{data.mine.length}</T><T size={12} color={C.mu}>معي الآن</T></View>
            <View style={{ alignItems: 'center' }}><T w="x" size={18}>{data.done.length}</T><T size={12} color={C.mu}>اليوم</T></View>
            <View style={{ alignItems: 'center' }}><T w="x" size={18} color={C.ac2}>{ils(cash)}</T><T size={12} color={C.mu}>حصّلت اليوم</T></View>
          </Row>
        </Box>

        {data.mine.length ? <T w="x" size={19} style={ui.h1}>طلبياتي الحالية</T> : null}
        {data.mine.map((o) => (
          <OrderCard key={o._id} o={o} highlight>
            {o.arrivedAt ? <T size={13} color={C.ok} style={{ marginTop: 8 }}>✓ أُبلغ الزبون أنك وصلت ({hm(o.arrivedAt)})</T> : null}
            <Btn icon="notifications" title={o.arrivedAt ? 'أرسل "وصلت" مرة أخرى' : 'وصلت (أرسل إشعار للزبون)'} variant={o.arrivedAt ? 'ghost' : 'primary'}
              onPress={() => act(o, 'arrived', 'وصل للزبون إشعار بأنك وصلت')} loading={busy === o._id + 'arrived'} style={{ marginTop: 10 }} />
            <Row style={{ gap: 8, marginTop: 8 }}>
              <Btn style={{ flex: 1 }} icon="checkmark-done" title="استلم الطلبية"
                onPress={() => confirm('تم الاستلام', `الزبون استلم الطلبية #${o.number} ودفع ${ils(o.total)}؟`, () => act(o, 'delivered', 'تم تسجيل الاستلام'))}
                loading={busy === o._id + 'delivered'} />
              <Btn style={{ flex: 1 }} variant="danger" title="لم يتم الاستلام"
                onPress={() => confirm('لم يتم الاستلام', `الزبون لم يستلم الطلبية #${o.number}؟ سيُبلَّغ المطعم.`, () => act(o, 'notrec', 'سُجّلت كغير مستلمة'))}
                loading={busy === o._id + 'notrec'} />
            </Row>
          </OrderCard>
        ))}

        <T w="x" size={19} style={ui.h1}>طلبيات جاهزة للتوصيل</T>
        {!data.available.length ? <Box><T color={C.mu}>لا توجد طلبيات جاهزة الآن. يصلك تنبيه عندما يجهّز المطعم طلبية.</T></Box> : null}
        {data.available.map((o) => (
          <OrderCard key={o._id} o={o}>
            <Row style={{ gap: 8, marginTop: 10 }}>
              <Btn style={{ flex: 1 }} icon="checkmark" title="قبول وأخذ الطلبية"
                onPress={() => act(o, 'accept', 'الطلبية معك الآن. وصل للزبون إشعار أنك في الطريق')} loading={busy === o._id + 'accept'} />
              <Btn variant="ghost" title="رفض" onPress={() => confirm('رفض الطلبية', 'تختفي عندك وتبقى للمرسلين الآخرين.', () => act(o, 'decline'))} />
            </Row>
          </OrderCard>
        ))}

        {data.done.length ? <T w="x" size={19} style={ui.h1}>انتهت اليوم</T> : null}
        {data.done.map((o) => (
          <Box key={o._id}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T w="b">#{o.number} · {o.customer.name}</T>
              <StatusBadge status={o.status} />
            </Row>
            <T size={13} color={C.mu}>{o.address?.zoneName || o.address?.city} · {ils(o.total)}</T>
          </Box>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

export function DriverProfileScreen() {
  const { user, logout } = useAuth();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <T w="x" size={28} style={ui.h1}>حسابي</T>
      <Box>
        <Row style={{ gap: 14 }}>
          <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: C.ok, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="bicycle" size={30} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <T w="b" size={18}>{user.name}</T>
            <T color={C.mu}>{user.phone}</T>
            <T size={13} color={C.ok}>مرسل طلبيات · Sushi Roll</T>
          </View>
        </Row>
      </Box>
      <Box>
        <T size={14} color={C.mu}>
          عندما يجهّز المطعم طلبية يصلك تنبيه بصوت. اقبلها، اضغط على العنوان للذهاب، وعلى الرقم للاتصال بالزبون، و"وصلت" عند الوصول.
        </T>
      </Box>
      <View style={{ paddingHorizontal: 16 }}>
        <Btn variant="danger" title="تسجيل الخروج" onPress={logout} />
      </View>
    </SafeAreaView>
  );
}

const rowBtn = { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: C.s2, borderRadius: 12, padding: 10, marginTop: 8 };
const note = { backgroundColor: C.s2, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginTop: 8 };
