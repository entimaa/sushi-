import React, { useEffect, useState } from 'react';
import { View, ScrollView, Pressable, Switch, KeyboardAvoidingView, Platform, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { T, Btn, Box, Row, Field, Chip, OptChip, Seg, DishImage, Thumb, s as ui } from '../../components/ui';
import { optionThumb } from '../../optionImages';
import { pickAndUpload } from '../../upload';
import { C, F } from '../../theme';
import { useCatalog, toast } from '../../store';
import { api } from '../../api';

const blank = (category) => ({
  name: '', desc: '', price: '', category, image: '', available: true,
  options: { veg: [], freeVeg: 0, vegPrice: 3, meats: [], freeMeat: 0, meatPrice: 6, groups: [] },
});

export default function DishEditorScreen({ route, navigation }) {
  const { data, load } = useCatalog();
  const editing = route.params?.id;
  const [d, setD] = useState(() => {
    const ex = data?.dishes.find((x) => x._id === editing);
    return ex ? JSON.parse(JSON.stringify(ex)) : blank(data?.categories[0]?._id);
  });
  const [lists, setLists] = useState({ vegList: [], meatList: [] });
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    api('/admin/settings').then(setLists).catch((e) => toast(e.message));
  }, []);

  const set = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const setO = (k, v) => setD((x) => ({ ...x, options: { ...x.options, [k]: v } }));
  const tog = (k, v) => setO(k, d.options[k].includes(v) ? d.options[k].filter((y) => y !== v) : [...d.options[k], v]);
  const groups = d.options.groups || [];
  const setG = (gi, patch) => setO('groups', groups.map((g, i) => (i === gi ? { ...g, ...patch } : g)));
  const setItem = (gi, ii, patch) => setG(gi, { items: groups[gi].items.map((it, j) => (j === ii ? { ...it, ...patch } : it)) });

  const pickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return toast('اسمح للتطبيق بالوصول إلى الصور');
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 0.7 });
    if (r.canceled) return;
    const a = r.assets[0];
    setUploading(true);
    try {
      const form = new FormData();
      form.append('image', { uri: a.uri, name: a.fileName || 'dish.jpg', type: a.mimeType || 'image/jpeg' });
      const { url } = await api('/admin/upload', { method: 'POST', form });
      set('image', url);
    } catch (e) {
      toast(e.message);
    } finally {
      setUploading(false);
    }
  };

  // صورة مصغرة لخيار (مثل نكهة) تظهر بجانبه عند الزبائن
  const setItemImage = async (name) => {
    if (!name.trim()) return toast('اكتب اسم الخيار أولاً');
    try {
      const url = await pickAndUpload([1, 1]);
      if (!url) return;
      setLists(await api('/admin/settings', { method: 'PUT', body: { optionImages: { [name.trim()]: url } } }));
      toast('تم حفظ صورة الخيار');
    } catch (e) {
      toast(e.message);
    }
  };

  const save = async () => {
    setErr('');
    setSaving(true);
    try {
      const body = { ...d, price: Number(String(d.price).replace(',', '.')) };
      if (editing) await api(`/admin/dishes/${editing}`, { method: 'PUT', body });
      else await api('/admin/dishes', { method: 'POST', body });
      await load();
      toast(editing ? 'تم حفظ الطبق' : 'تمت إضافة الطبق');
      navigation.goBack();
    } catch (e) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  const num = (v) => String(v ?? '');
  const H = ({ children }) => <T w="x" size={18} style={{ marginTop: 22, marginBottom: 4 }}>{children}</T>;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <Row style={{ justifyContent: 'space-between', paddingHorizontal: 12, paddingVertical: 6, borderBottomWidth: 1, borderColor: C.ln }}>
          <T w="x" size={22}>{editing ? 'تعديل الطبق' : 'طبق جديد'}</T>
          <Pressable onPress={() => navigation.goBack()} style={{ padding: 10 }} accessibilityLabel="إغلاق">
            <Ionicons name="close" size={24} color={C.ink} />
          </Pressable>
        </Row>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 50 }} keyboardShouldPersistTaps="handled">
          <Row style={{ gap: 14, marginBottom: 16 }}>
            <DishImage uri={d.image} style={{ width: 140, aspectRatio: 4 / 3, borderRadius: 14 }} />
            <View style={{ flex: 1, gap: 8 }}>
              <Btn small variant="ghost" icon="image-outline" title={d.image ? 'تغيير الصورة' : 'رفع صورة'} onPress={pickImage} loading={uploading} />
              {d.image ? <Pressable onPress={() => set('image', '')}><T color={C.ac2} size={14}>إزالة الصورة</T></Pressable> : null}
            </View>
          </Row>

          <Field label="اسم الطبق" value={d.name} onChangeText={(v) => set('name', v)} />
          <Field label="الوصف" value={d.desc} onChangeText={(v) => set('desc', v)} multiline />
          <Field label="السعر (₪)" value={num(d.price)} onChangeText={(v) => set('price', v)} keyboardType="decimal-pad" />
          <T size={14} color={C.mu} style={{ marginBottom: 6 }}>القسم</T>
          <View style={[ui.wrap, { marginBottom: 14 }]}>
            {(data?.categories || []).map((c) => <Chip key={c._id} label={c.name} active={d.category === c._id} onPress={() => set('category', c._id)} />)}
          </View>
          <Box style={{ marginHorizontal: 0 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T>{d.available ? 'الطبق متوفر للطلب' : 'الطبق معلّق (لا يمكن طلبه)'}</T>
              <Switch value={d.available} onValueChange={(v) => set('available', v)} trackColor={{ true: C.ok, false: C.ln }} thumbColor="#fff" />
            </Row>
          </Box>

          <H>خيارات الخضار</H>
          <T size={13} color={C.mu} style={{ marginBottom: 10 }}>حدّد الخضار المتاحة لهذا الطبق. اتركها فارغة إذا لا يوجد اختيار.</T>
          <View style={ui.wrap}>{lists.vegList.map((v) => <OptChip key={v} label={v} active={d.options.veg.includes(v)} onPress={() => tog('veg', v)} />)}</View>
          <Row style={{ gap: 10, marginTop: 12 }}>
            <Field style={{ flex: 1 }} label="عدد المجاني" value={num(d.options.freeVeg)} onChangeText={(v) => setO('freeVeg', v)} keyboardType="number-pad" />
            <Field style={{ flex: 1 }} label="سعر كل إضافة (₪)" value={num(d.options.vegPrice)} onChangeText={(v) => setO('vegPrice', v)} keyboardType="decimal-pad" />
          </Row>

          <H>خيارات اللحوم</H>
          <View style={ui.wrap}>{lists.meatList.map((v) => <OptChip key={v} label={v} active={d.options.meats.includes(v)} onPress={() => tog('meats', v)} />)}</View>
          <Row style={{ gap: 10, marginTop: 12 }}>
            <Field style={{ flex: 1 }} label="عدد المجاني" value={num(d.options.freeMeat)} onChangeText={(v) => setO('freeMeat', v)} keyboardType="number-pad" />
            <Field style={{ flex: 1 }} label="سعر كل إضافة (₪)" value={num(d.options.meatPrice)} onChangeText={(v) => setO('meatPrice', v)} keyboardType="decimal-pad" />
          </Row>

          <H>خيارات أخرى</H>
          <T size={13} color={C.mu} style={{ marginBottom: 10 }}>مثل النكهة (اختيار واحد إلزامي) أو إضافات مدفوعة كالجبنة.</T>
          {groups.map((g, gi) => (
            <Box key={gi} style={{ marginHorizontal: 0 }}>
              <Field label="اسم المجموعة" value={g.title} onChangeText={(v) => setG(gi, { title: v })} placeholder="مثلاً: اختر النكهة" />
              <Seg
                options={[{ v: 'one', l: 'اختيار واحد إلزامي' }, { v: 'multi', l: 'إضافات اختيارية' }]}
                value={g.single ? 'one' : 'multi'}
                onChange={(v) => setG(gi, { single: v === 'one', required: v === 'one' })}
              />
              <View style={{ marginTop: 12, gap: 8 }}>
                {g.items.map((it, ii) => (
                  <Row key={ii} style={{ gap: 8 }}>
                    <Pressable onPress={() => setItemImage(it.name)} accessibilityLabel="صورة الخيار">
                      {optionThumb(it.name, lists.optionImages)
                        ? <Thumb thumb={optionThumb(it.name, lists.optionImages)} size={40} />
                        : <View style={{ width: 40, height: 40, borderRadius: 8, backgroundColor: C.s2, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="camera-outline" size={20} color={C.mu} /></View>}
                    </Pressable>
                    <TextInput value={it.name} onChangeText={(v) => setItem(gi, ii, { name: v })} placeholder="اسم الخيار"
                      placeholderTextColor="#6f6870" style={[ui.input, { flex: 1 }]} />
                    <TextInput value={num(it.price)} onChangeText={(v) => setItem(gi, ii, { price: v })} keyboardType="decimal-pad"
                      placeholder="₪" placeholderTextColor="#6f6870" style={[ui.input, { width: 80, fontFamily: F.b }]} />
                    <Pressable onPress={() => setG(gi, { items: g.items.filter((_, j) => j !== ii) })} style={{ padding: 8 }} accessibilityLabel="حذف الخيار">
                      <Ionicons name="close-circle" size={24} color={C.mu} />
                    </Pressable>
                  </Row>
                ))}
              </View>
              <T size={12} color={C.mu} style={{ marginTop: 6 }}>الرقم بجانب كل خيار هو السعر الإضافي بالشيكل (0 = مجاناً). اضغط على الصورة لتغييرها.</T>
              <Row style={{ gap: 8, marginTop: 10 }}>
                <Btn small variant="ghost" icon="add" title="خيار" onPress={() => setG(gi, { items: [...g.items, { name: '', price: 0 }] })} />
                <Btn small variant="danger" title="حذف المجموعة" onPress={() => setO('groups', groups.filter((_, i) => i !== gi))} />
              </Row>
            </Box>
          ))}
          <Btn variant="ghost" icon="add" title="إضافة مجموعة خيارات"
            onPress={() => setO('groups', [...groups, { title: '', single: true, required: true, items: [{ name: '', price: 0 }] }])} />

          {err ? <T color={C.bad} style={{ marginTop: 14 }}>{err}</T> : null}
          <Btn title="حفظ الطبق" onPress={save} loading={saving} style={{ marginTop: 18 }} />
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
