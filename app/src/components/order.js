import React, { useEffect, useState } from 'react';
import { View, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { T, Row, DishImage } from './ui';
import { useCart } from '../store';
import { C } from '../theme';
import { ils, optText, hm } from '../pricing';

export function DishCard({ dish: d, catName, onPress }) {
  const o = d.options || {};
  const free = [o.freeVeg ? `${o.freeVeg} خضار` : '', o.freeMeat ? `${o.freeMeat} لحمة` : ''].filter(Boolean).join(' + ');
  return (
    <Pressable onPress={onPress} style={{ flex: 1, backgroundColor: C.s1, borderWidth: 1, borderColor: C.ln, borderRadius: 18, overflow: 'hidden' }}>
      <View>
        <DishImage uri={d.image} style={{ width: '100%', aspectRatio: 4 / 3, opacity: d.available ? 1 : 0.4 }} />
        {!d.available ? (
          <View style={tag('#000c')}><T w="b" size={12}>غير متوفر حالياً</T></View>
        ) : free ? (
          <View style={tag(C.ac)}><T w="b" size={11} color="#fff">{free} مجاناً</T></View>
        ) : null}
      </View>
      <View style={{ padding: 10, gap: 2, flex: 1, opacity: d.available ? 1 : 0.5 }}>
        <T w="b" size={15} numberOfLines={2}>{d.name}</T>
        <T size={12} color={C.mu}>{catName}</T>
        <Row style={{ justifyContent: 'space-between', marginTop: 'auto', paddingTop: 6 }}>
          <T w="x" color={C.ac2}>{ils(d.price)}</T>
          {d.available ? (
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: C.ac, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="add" size={20} color="#fff" />
            </View>
          ) : null}
        </Row>
      </View>
    </Pressable>
  );
}
// بطاقة صغيرة لقسم "الأكثر طلباً"
export function MiniDishCard({ dish: d, onPress }) {
  return (
    <Pressable onPress={onPress} style={{ width: 150, backgroundColor: C.s1, borderWidth: 1, borderColor: C.ln, borderRadius: 16, overflow: 'hidden' }}>
      <DishImage uri={d.image} style={{ width: '100%', height: 100 }} />
      <View style={{ padding: 8 }}>
        <T w="b" size={14} numberOfLines={1}>{d.name}</T>
        <T w="x" size={14} color={C.ac2}>{ils(d.price)}</T>
      </View>
    </Pressable>
  );
}

// شريط السلة العائم أسفل الشاشة
export function CartBar({ onPress }) {
  const items = useCart((st) => st.items);
  const count = items.reduce((n, i) => n + i.qty, 0);
  if (!count) return null;
  const total = items.reduce((s, i) => s + i.unitPrice * i.qty, 0);
  return (
    <Pressable onPress={onPress} style={cartBar}>
      <Row style={{ gap: 10 }}>
        <View style={{ backgroundColor: '#0003', borderRadius: 12, minWidth: 28, height: 28, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}>
          <T w="x" size={14} color="#fff">{count}</T>
        </View>
        <T w="b" color="#fff">عرض السلة</T>
      </Row>
      <Row style={{ gap: 6 }}>
        <T w="x" color="#fff">{ils(total)}</T>
        <Ionicons name="chevron-back" size={18} color="#fff" />
      </Row>
    </Pressable>
  );
}
const cartBar = { position: 'absolute', left: 16, right: 16, bottom: 12, minHeight: 56, borderRadius: 16, backgroundColor: C.ac, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', elevation: 8, shadowColor: '#000', shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } };

const tag = (bg) => ({ position: 'absolute', top: 8, start: 8, backgroundColor: bg, borderRadius: 99, paddingHorizontal: 9, paddingVertical: 2 });

export function OrderItems({ items }) {
  return (
    <View style={{ marginVertical: 8 }}>
      {items.map((i, k) => (
        <Row key={k} style={{ justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 6, borderBottomWidth: k < items.length - 1 ? 1 : 0, borderColor: C.ln, gap: 10 }}>
          <View style={{ flex: 1 }}>
            <T>{i.qty}× {i.name}</T>
            {optText(i) ? <T size={13} color={C.mu}>{optText(i)}</T> : null}
          </View>
          <T w="b" color={C.ac2}>{ils(i.unitPrice * i.qty)}</T>
        </Row>
      ))}
    </View>
  );
}

// العدّاد التنازلي لمهلة التراجع
export function Countdown({ until, total = 10 }) {
  const calc = () => Math.max(0, Math.ceil((new Date(until).getTime() - Date.now()) / 1000));
  const [left, setLeft] = useState(calc);
  useEffect(() => {
    const t = setInterval(() => setLeft(calc()), 500);
    return () => clearInterval(t);
  }, [until]);
  return (
    <View style={{ alignItems: 'center', marginVertical: 12 }}>
      <T w="x" size={44}>{left}</T>
      <T color={C.mu} size={13}>ثانية</T>
      <View style={{ height: 8, alignSelf: 'stretch', backgroundColor: C.s2, borderRadius: 4, marginTop: 10, overflow: 'hidden' }}>
        <View style={{ height: 8, width: `${(left / total) * 100}%`, backgroundColor: C.ac, borderRadius: 4 }} />
      </View>
    </View>
  );
}

const FLOW = ['new', 'accepted', 'ready', 'onway', 'delivered'];
export function Timeline({ order: o }) {
  const ix = FLOW.indexOf(o.status);
  const at = (st) => {
    const h = (o.history || []).find((x) => x.status === st);
    return h ? hm(h.at) : '';
  };
  const eta = o.etaMinutes && o.acceptedAt
    ? `ستصلك خلال حوالي ${o.etaMinutes} دقيقة (قرابة ${hm(new Date(o.acceptedAt).getTime() + o.etaMinutes * 60000)})`
    : '';
  const steps = [
    ['تم إرسال الطلبية', 'بانتظار تأكيد المطعم'],
    ['تم قبول الطلبية', eta],
    ['الطلبية جاهزة', 'ستخرج للتوصيل قريباً'],
    ['المرسل في الطريق إليك', 'جهّز نفسك للاستلام'],
    ['وصلت طلبيتك', 'صحة وهنا!'],
  ];
  return (
    <View style={{ marginTop: 12 }}>
      {steps.map(([title, sub], i) => {
        const done = i < ix || o.status === 'delivered';
        const cur = i === ix && o.status !== 'delivered';
        return (
          <Row key={i} style={{ alignItems: 'flex-start', gap: 12, paddingBottom: 14 }}>
            <View style={{ alignItems: 'center' }}>
              <View style={{ width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center',
                borderColor: done || cur ? C.ac : C.ln, backgroundColor: done ? C.ac : C.s1 }}>
                {done ? <Ionicons name="checkmark" size={16} color="#fff" /> : <T w="b" size={13}>{i + 1}</T>}
              </View>
            </View>
            <View style={{ flex: 1, opacity: done || cur ? 1 : 0.45 }}>
              <T w="b">{title} <T size={12} color={C.mu}>{at(FLOW[i])}</T></T>
              {sub && i <= ix ? <T size={13} color={C.mu}>{sub}</T> : null}
            </View>
          </Row>
        );
      })}
    </View>
  );
}
