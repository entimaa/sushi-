import React, { useState } from 'react';
import { View, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { T, Btn, OptChip, Qty, Row, DishImage, Empty, s as ui } from '../../components/ui';
import { C } from '../../theme';
import { useCatalog, useCart, toast } from '../../store';
import { unitPrice, groupsOf, ils } from '../../pricing';
import { optionThumb } from '../../optionImages';

export default function DishScreen({ route, navigation }) {
  const d = useCatalog((st) => st.data?.dishes.find((x) => x._id === route.params.id));
  const add = useCart((st) => st.add);
  const outList = useCatalog((st) => st.data?.settings?.outOfStock);
  const out = new Set(outList || []);
  const images = useCatalog((st) => st.data?.settings?.optionImages);
  const th = (n) => optionThumb(n, images);
  const insets = useSafeAreaInsets();
  const [veg, setVeg] = useState([]);
  const [meats, setMeats] = useState([]);
  const [ex, setEx] = useState({}); // { groupIndex: [names] }
  const [qty, setQty] = useState(1);

  if (!d) return <View style={{ flex: 1, backgroundColor: C.bg }}><Empty title="الطبق غير موجود" /></View>;
  const o = d.options || {};
  const groups = groupsOf(d);
  const extras = groups.flatMap((g, gi) =>
    (ex[gi] || []).map((name) => ({ group: g.title, name, price: g.items.find((i) => i.name === name)?.price || 0 }))
  );
  const price = unitPrice(d, { veg, meats, extras });
  const missing = groups.find((g, gi) => g.required && !(ex[gi] || []).length);

  const toggle = (arr, setArr, v) => setArr(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const pickGroup = (gi, g, name) => {
    const cur = ex[gi] || [];
    let next;
    if (g.single) next = cur.includes(name) ? (g.required ? cur : []) : [name];
    else next = cur.includes(name) ? cur.filter((x) => x !== name) : [...cur, name];
    setEx({ ...ex, [gi]: next });
  };

  const counted = (title, list, sel, setSel, free, each) =>
    list?.length ? (
      <View style={{ marginTop: 20 }}>
        <Row style={{ justifyContent: 'space-between', flexWrap: 'wrap', marginBottom: 10 }}>
          <T w="b" size={17}>{title}</T>
          <T size={13} color={C.mu}>{free ? `${free} مجاناً، وكل نوع إضافي +${each} ₪` : `كل نوع +${each} ₪`}</T>
        </Row>
        <View style={ui.wrap}>
          {list.map((x) => {
            const on = sel.includes(x);
            if (out.has(x)) return <OptChip key={x} label={x} sub="خلص حالياً" disabled thumb={th(x)} />;
            const paid = on ? sel.indexOf(x) >= free : sel.length >= free;
            return <OptChip key={x} label={x} sub={paid ? `+${each} ₪` : 'مجاناً'} active={on} thumb={th(x)} onPress={() => toggle(sel, setSel, x)} />;
          })}
        </View>
        {sel.length > free ? (
          <T size={13} color={C.mu} style={{ marginTop: 8 }}>تدفع على {sel.length - free} (+{(sel.length - free) * each} ₪)</T>
        ) : null}
      </View>
    ) : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 130 }}>
        <View>
          <DishImage uri={d.image} style={{ width: '100%', aspectRatio: 16 / 11 }} />
          <Pressable onPress={() => navigation.goBack()} style={close} accessibilityLabel="إغلاق">
            <Ionicons name="close" size={22} color="#fff" />
          </Pressable>
        </View>
        <View style={{ padding: 16 }}>
          <T w="x" size={24}>{d.name}</T>
          <T color={C.mu} style={{ marginVertical: 4 }}>{d.desc}</T>
          <T w="x" size={20} color={C.ac2}>{ils(d.price)}</T>

          {groups.map((g, gi) => (
            <View key={gi} style={{ marginTop: 20 }}>
              <Row style={{ justifyContent: 'space-between', marginBottom: 10 }}>
                <T w="b" size={17}>{g.title}</T>
                <T size={13} color={C.mu}>{g.single ? `اختر نوعاً واحداً${g.required ? ' (إلزامي)' : ''}` : 'اختياري'}</T>
              </Row>
              <View style={ui.wrap}>
                {g.items.map((it) => (
                  <OptChip key={it.name} label={it.name} sub={out.has(it.name) ? 'خلص حالياً' : it.price ? `+${it.price} ₪` : null}
                    disabled={out.has(it.name)} active={(ex[gi] || []).includes(it.name)} thumb={th(it.name)} onPress={() => pickGroup(gi, g, it.name)} />
                ))}
              </View>
            </View>
          ))}
          {counted('اختر الخضار', o.veg, veg, setVeg, o.freeVeg || 0, o.vegPrice || 0)}
          {counted('اختر اللحوم', o.meats, meats, setMeats, o.freeMeat || 0, o.meatPrice || 0)}
        </View>
      </ScrollView>

      <Row style={[bar, { paddingBottom: 12 + insets.bottom }]}>
        <Qty value={qty} onChange={setQty} />
        <Btn
          style={{ flex: 1 }}
          disabled={!!missing}
          title={missing ? `اختر ${missing.title.replace(/^اختر\s*/, '')} أولاً` : `أضف للسلة · ${ils(price * qty)}`}
          onPress={() => {
            add({ dishId: d._id, name: d.name, image: d.image, veg, meats, extras, qty, unitPrice: price });
            toast(`أُضيف «${d.name}» إلى السلة`);
            navigation.goBack();
          }}
        />
      </Row>
    </View>
  );
}

const close = { position: 'absolute', top: 14, end: 14, width: 42, height: 42, borderRadius: 21, backgroundColor: '#000a', alignItems: 'center', justifyContent: 'center' };
const bar = { position: 'absolute', bottom: 0, left: 0, right: 0, gap: 12, paddingHorizontal: 16, paddingTop: 12, backgroundColor: C.bg, borderTopWidth: 1, borderColor: C.ln };
