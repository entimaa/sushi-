import React, { useCallback, useState } from 'react';
import { View, ScrollView, Pressable, Alert, RefreshControl, Switch, Share } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { T, Btn, Box, Row, Seg, StatusBadge, OptChip, Empty, s as ui } from '../../components/ui';
import { OrderItems } from '../../components/order';
import { C, ADDR_TYPE } from '../../theme';
import { toast } from '../../store';
import { api } from '../../api';
import { ils, hm, optText } from '../../pricing';
import { navigateTo, mapsUrl, callPhone } from '../../navigate';

const ETAS = [20, 30, 40, 50, 60, 75];

export default function AdminOrdersScreen() {
  const [scope, setScope] = useState('active');
  const [orders, setOrders] = useState(null);
  const [accepting, setAccepting] = useState(null);
  const [busy, setBusy] = useState(null);
  const [summary, setSummary] = useState(null);
  const [store, setStore] = useState(null);

  const load = useCallback(async () => {
    try {
      const [list, sum, st] = await Promise.all([
        api('/admin/orders?scope=' + scope),
        api('/admin/summary'),
        api('/admin/settings'),
      ]);
      setOrders(list);
      setSummary(sum);
      setStore(st);
    } catch (e) {
      toast(e.message);
    }
  }, [scope]);

  const toggleOpen = async (v) => {
    setStore({ ...store, acceptingOrders: v });
    try {
      setStore(await api('/admin/settings', { method: 'PUT', body: { acceptingOrders: v } }));
      toast(v ? 'المطعم يستقبل الطلبات الآن' : 'تم إيقاف استقبال الطلبات');
    } catch (e) {
      toast(e.message);
      load();
    }
  };

  // نص الطلبية للمرسل: يفتح قائمة المشاركة (واتساب وغيره)
  const shareWithDriver = (o) => {
    const a = o.address || {};
    const text = [
      `🍣 طلبية #${o.number} — Sushi Roll`,
      `الزبون: ${o.customer.name}`,
      `الهاتف: ${o.customer.phone}`,
      `العنوان: ${[a.city, a.street, a.details].filter(Boolean).join('، ')}`,
      `الخريطة: ${mapsUrl(a)}`,
      o.notes?.driver ? `ملاحظة للمرسل: ${o.notes.driver}` : '',
      '',
      'الأطباق:',
      ...o.items.map((i) => `• ${i.qty}× ${i.name}${optText(i) ? ` (${optText(i)})` : ''}`),
      '',
      `الدفع: نقداً عند الاستلام · يُحصَّل ${ils(o.total)} (شامل التوصيل)`,
    ].filter((x) => x !== '').join('\n');
    Share.share({ message: text }).catch(() => {});
  };

  useFocusEffect(
    useCallback(() => {
      load();
      const t = setInterval(load, 4000);
      return () => clearInterval(t);
    }, [load])
  );

  const setStatus = async (o, status, extra = {}) => {
    setBusy(o._id);
    try {
      await api(`/admin/orders/${o._id}/status`, { method: 'POST', body: { status, ...extra } });
      setAccepting(null);
      if (status === 'notrec') {
        setScope('done');
        toast('سُجّلت كغير مستلمة. يمكنك حظر الرقم من قائمة "منتهية".');
      }
      await load();
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(null);
    }
  };

  const confirm = (title, msg, onYes, yes = 'نعم') =>
    Alert.alert(title, msg, [{ text: 'لا', style: 'cancel' }, { text: yes, style: 'destructive', onPress: onYes }]);

  const block = (o) =>
    confirm('حظر الرقم', `منع ${o.customer.phone} من الطلب مرة أخرى؟`, async () => {
      try {
        await api('/admin/blocked', { method: 'POST', body: { phone: o.customer.phone, reason: `لم يستلم الطلبية #${o.number}` } });
        toast('تم حظر الرقم');
        load();
      } catch (e) {
        toast(e.message);
      }
    }, 'حظر');

  const unblock = async (o) => {
    try {
      await api(`/admin/blocked/${o.customer.phone}`, { method: 'DELETE' });
      toast('تم إلغاء الحظر');
      load();
    } catch (e) {
      toast(e.message);
    }
  };

  const actions = (o) => {
    const b = busy === o._id;
    switch (o.status) {
      case 'hold':
        return <T size={13} color={C.mu} style={{ marginTop: 8 }}>الزبون ما زال يستطيع التراجع خلال 10 ثواني من الإرسال…</T>;
      case 'new':
        return accepting === o._id ? (
          <View style={{ marginTop: 10 }}>
            <T size={14} style={{ marginBottom: 8 }}>خلال كم دقيقة تصل الطلبية للزبون؟</T>
            <View style={ui.wrap}>
              {ETAS.map((m) => <OptChip key={m} label={`${m} دقيقة`} onPress={() => setStatus(o, 'accepted', { etaMinutes: m })} />)}
            </View>
            <Pressable onPress={() => setAccepting(null)} style={{ padding: 8 }}><T color={C.ac2}>إلغاء</T></Pressable>
          </View>
        ) : (
          <Row style={act}>
            <Btn small title="قبول الطلبية" icon="checkmark" onPress={() => setAccepting(o._id)} loading={b} />
            <Btn small variant="ghost" title="رفض" onPress={() => confirm('رفض الطلبية',
              `رفض الطلبية #${o.number}؟ سيصل إشعار للزبون.`,
              () => setStatus(o, 'rejected'), 'رفض')} />
          </Row>
        );
      case 'accepted':
        return (
          <View>
            <Row style={act}><Btn small title="الطلبية جهزت" icon="restaurant" onPress={() => setStatus(o, 'ready')} loading={b} /></Row>
            <T size={12} color={C.mu} style={{ marginTop: 4 }}>عند الضغط يصل إشعار للمرسلين بأن الطلبية جاهزة.</T>
          </View>
        );
      case 'ready':
        return (
          <View>
            <T size={13} color={C.mu} style={{ marginTop: 8 }}>بانتظار أن يقبلها أحد المرسلين من تطبيقه…</T>
            <Row style={act}><Btn small variant="ghost" title="خرجت مع مرسل (يدوياً)" icon="bicycle" onPress={() => setStatus(o, 'onway')} loading={b} /></Row>
          </View>
        );
      case 'onway':
        return (
          <Row style={act}>
            <Btn small title="تم التسليم" icon="checkmark-done" onPress={() => setStatus(o, 'delivered')} loading={b} />
            <Btn small variant="danger" title="الزبون لم يستلم" onPress={() => confirm('لم يستلم', `تسجيل الطلبية #${o.number} كغير مستلمة؟`, () => setStatus(o, 'notrec'))} />
          </Row>
        );
      case 'notrec':
        return o.blocked ? (
          <Row style={act}>
            <T color={C.bad}>الرقم محظور من الطلب</T>
            <Btn small variant="ghost" title="إلغاء الحظر" onPress={() => unblock(o)} />
          </Row>
        ) : (
          <View style={{ marginTop: 10 }}>
            <T size={14}>لم يستلم الزبون الطلبية. هل تريد منع هذا الرقم من الطلب مرة أخرى؟</T>
            <Btn small variant="danger" icon="ban" title="حظر الرقم" onPress={() => block(o)} style={{ marginTop: 8 }} />
          </View>
        );
      default:
        return null;
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} refreshControl={<RefreshControl refreshing={false} onRefresh={load} tintColor={C.ac} />}>
        <T w="x" size={28} style={ui.h1}>الطلبات</T>
        {store ? (
          <Box style={!store.acceptingOrders ? { borderColor: '#5a2020', backgroundColor: '#241214' } : null}>
            <Row style={{ justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T w="b">{store.acceptingOrders ? 'استقبال الطلبات مفعّل' : 'المطعم لا يستقبل طلبات'}</T>
                <T size={13} color={store.status?.open ? C.ok : C.bad}>{store.status?.text}</T>
              </View>
              <Switch value={!!store.acceptingOrders} onValueChange={toggleOpen} trackColor={{ true: C.ok, false: C.ln }} thumbColor="#fff" />
            </Row>
          </Box>
        ) : null}
        {summary ? (
          <Box>
            <T w="b" style={{ marginBottom: 8 }}>ملخص اليوم</T>
            <Row style={{ justifyContent: 'space-between' }}>
              <Stat label="طلبيات" value={summary.count} />
              <Stat label="المبيعات" value={ils(summary.total)} accent />
              <Stat label="جارية" value={summary.active} />
            </Row>
            <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
              <Stat label="لم تُستلم" value={summary.notReceived} />
              <Stat label="مدفوع نقداً" value={ils(summary.cash)} />
              <Stat label="تم التوصيل" value={summary.delivered} />
            </Row>
          </Box>
        ) : null}
        <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
          <Seg options={[{ v: 'active', l: 'جارية' }, { v: 'done', l: 'منتهية' }]} value={scope}
            onChange={(v) => { setOrders(null); setScope(v); }} />
        </View>
        {orders && !orders.length ? (
          <Empty icon="receipt-outline" title={scope === 'active' ? 'لا توجد طلبات جارية' : 'لا توجد طلبات منتهية'} />
        ) : null}
        {(orders || []).map((o) => {
          const a = o.address || {};
          return (
            <Box key={o._id} style={o.status === 'new' ? { borderColor: C.ac } : null}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T w="x" size={19}>#{o.number}</T>
                <StatusBadge status={o.status} />
              </Row>
              <T size={13} color={C.mu}>
                {new Date(o.createdAt).toLocaleDateString('en-GB')} {hm(o.createdAt)}{o.etaMinutes ? ` · الوقت المحدد ${o.etaMinutes} د` : ''}
              </T>
              <Row style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <T w="b">{o.customer.name}</T>
                {o.blocked ? <T size={12} color={C.bad}>(محظور)</T> : null}
                <Pressable onPress={() => callPhone(o.customer.phone)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Ionicons name="call" size={15} color={C.ac2} />
                  <T color={C.ac2}>{o.customer.phone}</T>
                </Pressable>
              </Row>
              <Pressable onPress={() => navigateTo(a)} style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
                <Ionicons name="location" size={16} color={C.ac} />
                <T size={14} style={{ flex: 1 }}>
                  {ADDR_TYPE[a.type]}{a.zoneName ? ` · ${a.zoneName}` : ''}: {[a.city, a.street, a.details].filter(Boolean).join('، ')}
                  <T size={13} color={C.ac2}>  (فتح الخريطة)</T>
                </T>
              </Pressable>
              {o.driverName ? (
                <Row style={{ gap: 4, marginTop: 4 }}>
                  <Ionicons name="bicycle" size={16} color={C.ok} />
                  <T size={14} color={C.ok}>المرسل: {o.driverName}{o.arrivedAt && o.status === 'onway' ? ' · وصل للزبون' : ''}</T>
                </Row>
              ) : null}
              <OrderItems items={o.items} />
              {o.notes?.restaurant ? <View style={note}><T size={14}><T w="b" size={14} color={C.ac2}>ملاحظة للمطعم: </T>{o.notes.restaurant}</T></View> : null}
              {o.notes?.driver ? <View style={note}><T size={14}><T w="b" size={14} color={C.ac2}>ملاحظة للمرسل: </T>{o.notes.driver}</T></View> : null}
              <Row style={{ justifyContent: 'space-between', marginTop: 10 }}>
                <View style={{ backgroundColor: C.acBg, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 2 }}>
                  <T w="b" size={13} color={C.ac2}>نقداً عند الاستلام</T>
                </View>
                <T w="x" size={18} color={C.ac2}>{ils(o.total)}</T>
              </Row>
              {actions(o)}
              {['accepted', 'ready', 'onway'].includes(o.status) ? (
                <Btn small variant="ghost" icon="share-social-outline" title="إرسال للمرسل (واتساب)" onPress={() => shareWithDriver(o)} style={{ marginTop: 8 }} />
              ) : null}
            </Box>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

function Stat({ label, value, accent }) {
  return (
    <View style={{ flex: 1, alignItems: 'center' }}>
      <T w="x" size={17} color={accent ? C.ac2 : C.ink}>{value}</T>
      <T size={12} color={C.mu}>{label}</T>
    </View>
  );
}

const act = { gap: 8, marginTop: 12, flexWrap: 'wrap' };
const note = { backgroundColor: C.s2, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, marginTop: 8 };
