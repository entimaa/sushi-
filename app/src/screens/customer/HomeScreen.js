import React, { useCallback, useMemo, useState } from 'react';
import { View, FlatList, ScrollView, TextInput, Image, Pressable, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { T, Chip, Row, Empty, Btn, Box, s as ui } from '../../components/ui';
import { DishCard, MiniDishCard, CartBar } from '../../components/order';
import { C, F, ADDR_TYPE } from '../../theme';
import { useAuth, useCatalog, useCart, toast } from '../../store';
import { api } from '../../api';
import { ils } from '../../pricing';
import { addOrderToCart } from '../../reorder';

export default function HomeScreen({ navigation }) {
  const { data, error, load } = useCatalog();
  const user = useAuth((st) => st.user);
  const add = useCart((st) => st.add);
  const hasCart = useCart((st) => st.items.length > 0);
  const [cat, setCat] = useState('all');
  const [q, setQ] = useState('');
  const [unread, setUnread] = useState(0);
  const [lastOrder, setLastOrder] = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const refresh = useCallback(async () => {
    await load();
    api('/me/notifications').then((l) => setUnread(l.filter((n) => !n.read).length)).catch(() => {});
    api('/orders/mine').then((l) => setLastOrder(l.find((o) => o.status === 'delivered') || null)).catch(() => {});
  }, []);
  useFocusEffect(useCallback(() => { refresh(); }, [refresh]));

  const catName = (id) => data?.categories.find((c) => c._id === id)?.name || '';
  const dishes = useMemo(() => {
    if (!data) return [];
    const order = Object.fromEntries(data.categories.map((c, i) => [c._id, i]));
    const term = q.trim();
    return data.dishes
      .filter((d) => (cat === 'all' || d.category === cat) && (!term || (d.name + ' ' + d.desc).includes(term)))
      .sort((a, b) => (order[a.category] ?? 99) - (order[b.category] ?? 99));
  }, [data, cat, q]);
  const popular = useMemo(
    () => (data?.popular || []).map((id) => data.dishes.find((d) => d._id === id)).filter((d) => d && d.available),
    [data]
  );

  const openDish = (d) => (d.available ? navigation.navigate('Dish', { id: d._id }) : toast('هذا الطبق غير متوفر حالياً'));
  const reorder = () => {
    const n = addOrderToCart(lastOrder, data, add);
    toast(n ? 'أُضيفت أطباق طلبيتك السابقة إلى السلة' : 'أطباق طلبيتك السابقة غير متوفرة حالياً');
    if (n) navigation.navigate('Cart');
  };

  const a = user?.address || {};
  const st = data?.settings || {};
  const status = data?.status;
  const browsing = cat === 'all' && !q.trim();
  const myZone = (st.zones || []).find((z) => String(z._id) === String(a.zoneId));
  const deliveryText = st.zones?.length
    ? myZone ? `توصيل ${ils(myZone.fee)} (${myZone.name})` : 'التوصيل حسب المنطقة'
    : `توصيل ${ils(st.deliveryFee || 0)}`;

  const header = (
    <View style={{ paddingBottom: 6 }}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 8 }}>
        <T w="x" size={24} style={{ writingDirection: 'ltr' }}>Sushi<T w="x" size={24} color={C.ac}>.</T>Roll</T>
        <Pressable onPress={() => navigation.navigate('Notifications')} style={bell} accessibilityLabel="الإشعارات">
          <Ionicons name="notifications-outline" size={21} color={C.ink} />
          {unread ? <View style={dot}><T w="b" size={11} color="#fff">{unread}</T></View> : null}
        </Pressable>
      </Row>
      <View style={{ paddingHorizontal: 16 }}>
        <Pressable onPress={() => navigation.navigate('Addresses')}>
          <Row style={{ gap: 4, marginTop: 6 }}>
            <Ionicons name="location-outline" size={16} color={C.ac} />
            <T size={13} color={C.mu} numberOfLines={1} style={{ flex: 1 }}>
              توصيل إلى {ADDR_TYPE[a.type] || ''}: {[a.city, a.street].filter(Boolean).join('، ')}
            </T>
            <Ionicons name="chevron-down" size={14} color={C.mu} />
          </Row>
        </Pressable>
        <T w="x" size={26} style={{ marginTop: 4 }}>أهلاً {user?.name?.split(' ')[0]}، شو نفسك تاكل اليوم؟</T>
      </View>

      {status && !status.open ? (
        <Box style={{ marginTop: 12, borderColor: '#5a2020', backgroundColor: '#241214' }}>
          <Row style={{ gap: 8 }}>
            <Ionicons name="moon-outline" size={20} color={C.bad} />
            <T w="b" color={C.bad} style={{ flex: 1 }}>{status.text}</T>
          </Row>
          <T size={13} color={C.mu}>تقدر تتصفح القائمة وتجهّز سلتك، والطلب يُفتح عند فتح المطعم.</T>
        </Box>
      ) : null}

      <View style={hero}>
        <View style={{ flex: 1.1, padding: 16 }}>
          <T size={13} color={C.ac2}>توصيل فقط · حتى باب البيت</T>
          <T w="x" size={22}>رولات طازجة تُلفّ لحظة طلبك</T>
        </View>
        <View style={{ flex: 1, alignItems: 'center', padding: 12 }}>
          <Image source={require('../../../assets/logo.png')} style={{ width: 130, height: 130, borderRadius: 65 }} />
        </View>
      </View>

      {data ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingTop: 12 }}>
          <Info icon="time-outline" text={`${st.deliveryTime || '30–45'} دقيقة`} />
          <Info icon="bicycle-outline" text={deliveryText} />
          {st.minOrder ? <Info icon="cart-outline" text={`حد أدنى ${ils(st.minOrder)}`} /> : null}
          {status?.open ? <Info icon="ellipse" color={C.ok} text={status.text} /> : null}
        </ScrollView>
      ) : null}

      {browsing && lastOrder ? (
        <Box style={{ marginTop: 14 }}>
          <Row style={{ justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T w="b">اطلب مرة أخرى</T>
              <T size={13} color={C.mu} numberOfLines={2}>{lastOrder.items.map((i) => `${i.qty}× ${i.name}`).join('، ')}</T>
            </View>
            <Btn small icon="refresh" title="أضف للسلة" onPress={reorder} />
          </Row>
        </Box>
      ) : null}

      {browsing && popular.length ? (
        <>
          <T w="x" size={19} style={[ui.h1, { marginTop: 8, paddingBottom: 6 }]}>الأكثر طلباً</T>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingHorizontal: 16 }}>
            {popular.map((d) => <MiniDishCard key={d._id} dish={d} onPress={() => openDish(d)} />)}
          </ScrollView>
        </>
      ) : null}

      <Row style={search}>
        <Ionicons name="search" size={19} color={C.mu} />
        <TextInput value={q} onChangeText={setQ} placeholder="ابحث عن طبق…" placeholderTextColor="#6f6870"
          style={{ flex: 1, color: C.ink, fontFamily: F.r, fontSize: 16, height: 48 }} />
        {q ? <Pressable onPress={() => setQ('')} accessibilityLabel="مسح البحث"><Ionicons name="close-circle" size={19} color={C.mu} /></Pressable> : null}
      </Row>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 10 }}>
        {[{ _id: 'all', name: 'الكل' }, ...(data?.categories || [])].map((c) => (
          <Chip key={c._id} label={c.name} active={cat === c._id} onPress={() => setCat(c._id)} />
        ))}
      </ScrollView>
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <FlatList
        data={dishes}
        keyExtractor={(d) => d._id}
        numColumns={2}
        columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
        contentContainerStyle={{ gap: 12, paddingBottom: hasCart ? 90 : 24 }}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} tintColor={C.ac}
            onRefresh={async () => { setRefreshing(true); await refresh(); setRefreshing(false); }} />
        }
        renderItem={({ item }) => <DishCard dish={item} catName={catName(item.category)} onPress={() => openDish(item)} />}
        ListEmptyComponent={
          error ? (
            <Empty icon="cloud-offline-outline" title="تعذّر تحميل القائمة" text={error}>
              <Btn title="حاول مرة أخرى" onPress={load} small />
            </Empty>
          ) : data ? (
            <Empty title="لا توجد أطباق مطابقة" />
          ) : (
            <Empty icon="hourglass-outline" title="جارٍ التحميل…" />
          )
        }
      />
      <CartBar onPress={() => navigation.navigate('Cart')} />
    </SafeAreaView>
  );
}

function Info({ icon, text, color = C.ac }) {
  return (
    <Row style={{ gap: 6, backgroundColor: C.s1, borderWidth: 1, borderColor: C.ln, borderRadius: 99, paddingHorizontal: 12, height: 36 }}>
      <Ionicons name={icon} size={icon === 'ellipse' ? 10 : 16} color={color} />
      <T size={13}>{text}</T>
    </Row>
  );
}

const bell = { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.ln, backgroundColor: C.s1, alignItems: 'center', justifyContent: 'center' };
const dot = { position: 'absolute', top: -3, end: -3, backgroundColor: C.ac, minWidth: 19, height: 19, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 };
const hero = { flexDirection: 'row', alignItems: 'center', marginHorizontal: 16, marginTop: 14, borderRadius: 24, backgroundColor: '#1d1315', borderWidth: 1, borderColor: '#33221d', overflow: 'hidden' };
const search = { ...ui.row, gap: 8, backgroundColor: C.s1, borderWidth: 1, borderColor: C.ln, borderRadius: 14, paddingHorizontal: 14, marginHorizontal: 16, marginTop: 14 };
