import React, { useCallback } from 'react';
import { View, ScrollView, TextInput, Switch, Alert, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { T, Btn, Box, Row, DishImage, Empty, s as ui } from '../../components/ui';
import { C, F } from '../../theme';
import { useCatalog, toast } from '../../store';
import { api } from '../../api';

const optSum = (d) => {
  const o = d.options || {};
  return [
    o.veg?.length ? `خضار: ${o.freeVeg} مجاناً من ${o.veg.length}، الإضافة +${o.vegPrice} ₪` : '',
    o.meats?.length ? `لحوم: ${o.freeMeat} مجاناً، الإضافة +${o.meatPrice} ₪` : '',
    ...(o.groups || []).map((g) => `${g.title}: ${g.items.length} خيارات`),
  ].filter(Boolean).join(' · ') || 'بدون خيارات';
};

export default function AdminDishesScreen({ navigation }) {
  const { data, load } = useCatalog();
  useFocusEffect(useCallback(() => { load(); }, []));

  const patch = async (d, body, msg) => {
    try {
      await api(`/admin/dishes/${d._id}`, { method: 'PATCH', body });
      toast(msg);
      load();
    } catch (e) {
      toast(e.message);
      load();
    }
  };

  // ترتيب الأطباق داخل القسم بالأسهم
  const move = async (list, i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return;
    const ids = list.map((d) => d._id);
    [ids[i], ids[j]] = [ids[j], ids[i]];
    try {
      await api('/admin/dishes/reorder', { method: 'POST', body: { ids } });
      load();
    } catch (e) {
      toast(e.message);
    }
  };

  const del = (d) =>
    Alert.alert('حذف الطبق', `حذف «${d.name}» نهائياً؟`, [
      { text: 'لا', style: 'cancel' },
      {
        text: 'احذف', style: 'destructive',
        onPress: async () => {
          try {
            await api(`/admin/dishes/${d._id}`, { method: 'DELETE' });
            toast('تم حذف الطبق');
            load();
          } catch (e) {
            toast(e.message);
          }
        },
      },
    ]);

  if (!data) return <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}><Empty icon="hourglass-outline" title="جارٍ التحميل…" /></SafeAreaView>;

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <T w="x" size={28} style={ui.h1}>إدارة الأطباق</T>
        <View style={{ paddingHorizontal: 16 }}>
          <Btn icon="add" title="إضافة طبق جديد" onPress={() => navigation.navigate('DishEditor', {})} />
        </View>
        {data.categories.map((c) => {
          const ds = data.dishes.filter((d) => d.category === c._id);
          return (
            <View key={c._id}>
              <T w="x" size={19} style={[ui.h1, { marginTop: 10 }]}>{c.name} <T size={14} color={C.mu}>({ds.length})</T></T>
              {!ds.length ? <Box><T size={14} color={C.mu}>لا توجد أطباق في هذا القسم.</T></Box> : null}
              {ds.map((d, i) => (
                <Box key={d._id}>
                  <Row style={{ gap: 12, alignItems: 'flex-start' }}>
                    <Pressable onPress={() => navigation.navigate('DishEditor', { id: d._id })}>
                      <DishImage uri={d.image} style={{ width: 64, height: 64, borderRadius: 14, opacity: d.available ? 1 : 0.45 }} />
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <T w="b">{d.name}</T>
                      <Row style={{ gap: 6, marginVertical: 4 }}>
                        <T size={13} color={C.mu}>السعر</T>
                        <TextInput
                          key={d._id + d.price}
                          defaultValue={String(d.price)}
                          keyboardType="decimal-pad"
                          returnKeyType="done"
                          onEndEditing={(e) => {
                            const p = Number(e.nativeEvent.text.replace(',', '.'));
                            if (p === d.price) return;
                            if (!(p > 0)) return toast('اكتب سعراً صحيحاً');
                            patch(d, { price: p }, `سعر «${d.name}» صار ${p} ₪`);
                          }}
                          style={price}
                        />
                        <T>₪</T>
                      </Row>
                      <T size={12} color={C.mu}>{optSum(d)}</T>
                    </View>
                    <View style={{ alignItems: 'center' }}>
                      <Switch
                        value={d.available}
                        onValueChange={(v) => patch(d, { available: v }, v ? `«${d.name}» متوفر الآن` : `تم تعليق «${d.name}»، لا يمكن طلبه`)}
                        trackColor={{ true: C.ok, false: C.ln }}
                        thumbColor="#fff"
                      />
                      <T size={12} color={C.mu}>{d.available ? 'متوفر' : 'معلّق'}</T>
                    </View>
                  </Row>
                  <Row style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    <Btn small variant="ghost" icon="create-outline" title="تعديل" onPress={() => navigation.navigate('DishEditor', { id: d._id })} />
                    <Btn small variant="ghost" icon="trash-outline" title="حذف" onPress={() => del(d)} />
                    <View style={{ flex: 1 }} />
                    <Pressable onPress={() => move(ds, i, -1)} disabled={i === 0} style={[arrow, i === 0 && { opacity: 0.3 }]} accessibilityLabel="تحريك للأعلى">
                      <Ionicons name="arrow-up" size={18} color={C.ink} />
                    </Pressable>
                    <Pressable onPress={() => move(ds, i, 1)} disabled={i === ds.length - 1} style={[arrow, i === ds.length - 1 && { opacity: 0.3 }]} accessibilityLabel="تحريك للأسفل">
                      <Ionicons name="arrow-down" size={18} color={C.ink} />
                    </Pressable>
                  </Row>
                </Box>
              ))}
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}

const arrow = { width: 42, height: 42, borderRadius: 12, borderWidth: 1, borderColor: C.ln, backgroundColor: C.s2, alignItems: 'center', justifyContent: 'center' };
const price = { backgroundColor: C.s2, borderWidth: 1, borderColor: C.ln, borderRadius: 10, minWidth: 80, height: 40, paddingHorizontal: 10, color: C.ac2, fontFamily: F.x, fontSize: 16 };
