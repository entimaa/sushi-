import React, { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, Pressable, Alert, TextInput, Switch } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { T, Btn, Box, Row, Field, Empty, Thumb, s as ui } from '../../components/ui';
import { C, F, DAY_NAMES } from '../../theme';
import { useAuth, useCatalog, toast } from '../../store';
import { api } from '../../api';
import { optionThumb } from '../../optionImages';
import { pickAndUpload } from '../../upload';
import { ils } from '../../pricing';

/* ================= الأرقام المحظورة ================= */
export function AdminBlockedScreen() {
  const [list, setList] = useState(null);
  const [phone, setPhone] = useState('');
  const load = useCallback(() => api('/admin/blocked').then(setList).catch((e) => toast(e.message)), []);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const add = async () => {
    try {
      await api('/admin/blocked', { method: 'POST', body: { phone, reason: 'حظر يدوي' } });
      setPhone('');
      toast('تم حظر الرقم');
      load();
    } catch (e) {
      toast(e.message);
    }
  };
  const remove = async (p) => {
    try {
      await api(`/admin/blocked/${p}`, { method: 'DELETE' });
      toast('تم إلغاء الحظر');
      load();
    } catch (e) {
      toast(e.message);
    }
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }} keyboardShouldPersistTaps="handled">
        <T w="x" size={28} style={ui.h1}>الأرقام المحظورة</T>
        <T color={C.mu} style={{ paddingHorizontal: 16, marginBottom: 12 }}>الأرقام المحظورة تستطيع تصفح التطبيق لكن لا تستطيع إرسال طلبات.</T>
        <Box>
          <Row style={{ gap: 8, alignItems: 'flex-end' }}>
            <Field style={{ flex: 1, marginBottom: 0 }} label="حظر رقم يدوياً" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="05X XXX XXXX" />
            <Btn small variant="danger" title="حظر" onPress={add} style={{ alignSelf: 'flex-end', minHeight: 50 }} />
          </Row>
        </Box>
        {list && !list.length ? <Empty icon="shield-checkmark-outline" title="لا توجد أرقام محظورة" /> : null}
        {(list || []).map((b) => (
          <Box key={b.phone}>
            <Row style={{ justifyContent: 'space-between', gap: 10 }}>
              <View style={{ flex: 1 }}>
                <T w="b">{b.phone}</T>
                <T size={13} color={C.mu}>{b.name || '—'} · طلبات لم تُستلم: {b.notReceived}</T>
                {b.reason ? <T size={12} color={C.mu}>{b.reason}</T> : null}
              </View>
              <Btn small variant="ghost" title="إلغاء الحظر" onPress={() => remove(b.phone)} />
            </Row>
          </Box>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

/* ================= الإعدادات ================= */
function ListEditor({ title, hint, items, onAdd, onRemove, onToggle, onMove, onImage }) {
  const [v, setV] = useState('');
  return (
    <>
      <T w="x" size={19} style={[ui.h1, { marginTop: 10 }]}>{title}</T>
      <Box>
        {hint ? <T size={13} color={C.mu} style={{ marginBottom: 10 }}>{hint}</T> : null}
        <View style={onMove ? { gap: 8 } : ui.wrap}>
          {items.map((x, i) => (
            <Row key={x.key} style={{ backgroundColor: x.out ? C.badBg : C.s2, borderWidth: 1, borderColor: x.out ? '#5a2020' : C.ln, borderRadius: 99, paddingStart: onImage ? 4 : 12, alignSelf: onMove ? 'stretch' : 'auto' }}>
              {onImage ? (
                <Pressable onPress={() => onImage(x)} style={{ paddingEnd: 6 }} accessibilityLabel={`صورة ${x.label}`}>
                  {x.thumb ? <Thumb thumb={x.thumb} size={30} /> : <Ionicons name="camera-outline" size={22} color={C.mu} style={{ padding: 4 }} />}
                </Pressable>
              ) : null}
              <Pressable onPress={onToggle ? () => onToggle(x) : undefined} style={{ paddingVertical: 8, flex: onMove ? 1 : 0 }}>
                <T size={15} color={x.out ? C.bad : C.ink} style={x.out ? { textDecorationLine: 'line-through' } : null}>
                  {x.label}{x.out ? '  (خلص)' : ''}
                </T>
              </Pressable>
              {onMove ? (
                <>
                  <Pressable onPress={() => onMove(i, -1)} disabled={i === 0} style={{ padding: 8, opacity: i === 0 ? 0.3 : 1 }} accessibilityLabel="تحريك للأعلى">
                    <Ionicons name="arrow-up" size={16} color={C.ink} />
                  </Pressable>
                  <Pressable onPress={() => onMove(i, 1)} disabled={i === items.length - 1} style={{ padding: 8, opacity: i === items.length - 1 ? 0.3 : 1 }} accessibilityLabel="تحريك للأسفل">
                    <Ionicons name="arrow-down" size={16} color={C.ink} />
                  </Pressable>
                </>
              ) : null}
              <Pressable onPress={() => onRemove(x)} style={{ padding: 8 }} accessibilityLabel={`حذف ${x.label}`}>
                <Ionicons name="close" size={16} color={C.mu} />
              </Pressable>
            </Row>
          ))}
        </View>
        <Row style={{ gap: 8, marginTop: 10 }}>
          <TextInput value={v} onChangeText={setV} placeholder="إضافة جديد…" placeholderTextColor="#6f6870" style={[ui.input, { flex: 1 }]} />
          <Btn small title="إضافة" onPress={() => { if (v.trim()) { onAdd(v.trim()); setV(''); } }} style={{ alignSelf: 'center' }} />
        </Row>
      </Box>
    </>
  );
}

export function AdminSettingsScreen() {
  const { logout, setViewAsCustomer } = useAuth();
  const { data, load } = useCatalog();
  const [s, setS] = useState(null);
  const [loadErr, setLoadErr] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchSettings = useCallback(() => {
    setLoadErr('');
    api('/admin/settings').then(setS).catch((e) => setLoadErr(e.message));
    load();
  }, []);
  useFocusEffect(fetchSettings);

  const put = async (body, msg = 'تم الحفظ') => {
    try {
      setS(await api('/admin/settings', { method: 'PUT', body }));
      toast(msg);
    } catch (e) {
      toast(e.message);
    }
  };
  const saveContact = async () => {
    setSaving(true);
    await put({
      phone: s.phone, whatsapp: s.whatsapp, instagram: s.instagram, tiktok: s.tiktok,
      deliveryFee: Number(s.deliveryFee), minOrder: Number(s.minOrder), deliveryTime: s.deliveryTime,
    });
    setSaving(false);
  };
  const catAction = async (fn) => {
    try {
      await fn();
      await load();
    } catch (e) {
      toast(e.message);
    }
  };

  const out = s?.outOfStock || [];
  // صورة مصغرة للخيار: من الصور أو أيقونة
  const setOptionImage = (x) =>
    Alert.alert(`صورة «${x.label}»`, 'تظهر صغيرة بجانب الخيار عند الزبائن', [
      {
        text: 'اختيار صورة', onPress: async () => {
          try {
            const url = await pickAndUpload([1, 1]);
            if (url) put({ optionImages: { [x.label]: url } }, 'تم حفظ الصورة');
          } catch (e) {
            toast(e.message);
          }
        },
      },
      ...(s?.optionImages?.[x.label] ? [{ text: 'حذف الصورة', style: 'destructive', onPress: () => put({ optionImages: { [x.label]: '' } }) }] : []),
      { text: 'إلغاء', style: 'cancel' },
    ]);
  const toggleOut = (x) =>
    put({ outOfStock: out.includes(x.label) ? out.filter((y) => y !== x.label) : [...out, x.label] },
      out.includes(x.label) ? `«${x.label}» متوفر من جديد` : `«${x.label}» خلص، لن يظهر للزبائن`);
  const setDay = (i, patch) => setS({ ...s, hours: s.hours.map((h, j) => (j === i ? { ...h, ...patch } : h)) });
  const moveCat = (i, dir) => {
    const ids = (data?.categories || []).map((c) => c._id);
    const j = i + dir;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    catAction(() => api('/admin/categories/reorder', { method: 'POST', body: { ids } }));
  };

  if (!s)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        {loadErr ? (
          <Empty icon="cloud-offline-outline" title="تعذّر تحميل الإعدادات" text={loadErr}>
            <Btn small title="حاول مرة أخرى" onPress={fetchSettings} />
            <Btn small variant="danger" title="تسجيل الخروج" onPress={logout} style={{ marginTop: 8 }} />
          </Empty>
        ) : (
          <Empty icon="hourglass-outline" title="جارٍ التحميل…" />
        )}
      </SafeAreaView>
    );
  const f = (k) => ({ value: String(s[k] ?? ''), onChangeText: (v) => setS({ ...s, [k]: v }) });

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
        <T w="x" size={28} style={ui.h1}>الإعدادات</T>

        <Box style={!s.acceptingOrders ? { borderColor: '#5a2020', backgroundColor: '#241214' } : null}>
          <Row style={{ justifyContent: 'space-between', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <T w="b">استقبال الطلبات</T>
              <T size={13} color={s.status?.open ? C.ok : C.bad}>{s.status?.text}</T>
            </View>
            <Switch value={!!s.acceptingOrders} trackColor={{ true: C.ok, false: C.ln }} thumbColor="#fff"
              onValueChange={(v) => put({ acceptingOrders: v }, v ? 'المطعم يستقبل الطلبات الآن' : 'تم إيقاف استقبال الطلبات')} />
          </Row>
        </Box>

        <T w="x" size={19} style={[ui.h1, { marginTop: 10 }]}>ساعات العمل</T>
        <Box>
          <T size={13} color={C.mu} style={{ marginBottom: 8 }}>بصيغة 24 ساعة. إذا كان الإغلاق بعد منتصف الليل اكتبه عادي، مثل فتح 18:00 وإغلاق 01:00.</T>
          {(s.hours || []).map((h, i) => (
            <Row key={h.day} style={{ gap: 8, paddingVertical: 6, borderBottomWidth: i < 6 ? 1 : 0, borderColor: C.ln }}>
              <T w="b" style={{ width: 70 }}>{DAY_NAMES[h.day]}</T>
              <Switch value={!h.closed} onValueChange={(v) => setDay(i, { closed: !v })} trackColor={{ true: C.ok, false: C.ln }} thumbColor="#fff" />
              {h.closed ? (
                <T color={C.mu} style={{ flex: 1 }}>مغلق</T>
              ) : (
                <Row style={{ flex: 1, gap: 6 }}>
                  <TextInput value={h.open} onChangeText={(v) => setDay(i, { open: v })} style={[ui.input, time]} maxLength={5} keyboardType="numbers-and-punctuation" />
                  <T color={C.mu}>إلى</T>
                  <TextInput value={h.close} onChangeText={(v) => setDay(i, { close: v })} style={[ui.input, time]} maxLength={5} keyboardType="numbers-and-punctuation" />
                </Row>
              )}
            </Row>
          ))}
          <Btn title="حفظ ساعات العمل" onPress={() => put({ hours: s.hours }, 'تم حفظ ساعات العمل')} style={{ marginTop: 12 }} />
        </Box>

        <T w="x" size={19} style={[ui.h1, { marginTop: 10 }]}>التوصيل والتواصل</T>
        <Box>
          <Row style={{ gap: 10 }}>
            <Field style={{ flex: 1 }} label="رسوم التوصيل العامة (₪)" {...f('deliveryFee')} keyboardType="decimal-pad" hint="تُستخدم إذا لا توجد مناطق" />
            <Field style={{ flex: 1 }} label="الحد الأدنى للطلب (₪)" {...f('minOrder')} keyboardType="decimal-pad" hint="0 = بدون حد" />
          </Row>
          <Field label="وقت التوصيل التقريبي (بالدقائق)" {...f('deliveryTime')} placeholder="30–45" />
          <Field label="هاتف المطعم" {...f('phone')} keyboardType="phone-pad" />
          <Field label="رقم الواتساب (بصيغة دولية، مثال 972521234567)" {...f('whatsapp')} keyboardType="phone-pad" />
          <Field label="رابط إنستغرام" {...f('instagram')} autoCapitalize="none" keyboardType="url" />
          <Field label="رابط تيك توك" {...f('tiktok')} autoCapitalize="none" keyboardType="url" />
          <Btn title="حفظ" onPress={saveContact} loading={saving} />
        </Box>

        <ZonesEditor zones={s.zones || []} onSave={(zones) => put({ zones }, 'تم حفظ مناطق التوصيل')} />
        <DriversEditor />
        <ReportBox s={s} put={put} />

        <ListEditor
          title="أقسام القائمة"
          items={(data?.categories || []).map((c) => ({ key: c._id, label: c.name, id: c._id }))}
          onAdd={(name) => catAction(() => api('/admin/categories', { method: 'POST', body: { name } }))}
          onRemove={(x) => catAction(() => api(`/admin/categories/${x.id}`, { method: 'DELETE' }))}
          onMove={moveCat}
        />
        <ListEditor
          title="أنواع الخضار"
          hint="اضغط على الاسم إذا خلص مؤقتاً (يختفي من كل الأطباق)، وعلى الصورة لتغييرها."
          items={s.vegList.map((v) => ({ key: v, label: v, out: out.includes(v), thumb: optionThumb(v, s.optionImages) }))}
          onToggle={toggleOut}
          onImage={setOptionImage}
          onAdd={(v) => put({ vegList: [...s.vegList, v] })}
          onRemove={(x) => Alert.alert('حذف', `حذف «${x.label}» من كل الأطباق؟`, [
            { text: 'لا', style: 'cancel' },
            { text: 'احذف', style: 'destructive', onPress: () => put({ vegList: s.vegList.filter((v) => v !== x.label) }) },
          ])}
        />
        <ListEditor
          title="أنواع اللحوم"
          hint="اضغط على الاسم إذا خلص مؤقتاً (يختفي من كل الأطباق)، وعلى الصورة لتغييرها."
          items={s.meatList.map((v) => ({ key: v, label: v, out: out.includes(v), thumb: optionThumb(v, s.optionImages) }))}
          onToggle={toggleOut}
          onImage={setOptionImage}
          onAdd={(v) => put({ meatList: [...s.meatList, v] })}
          onRemove={(x) => Alert.alert('حذف', `حذف «${x.label}» من كل الأطباق؟`, [
            { text: 'لا', style: 'cancel' },
            { text: 'احذف', style: 'destructive', onPress: () => put({ meatList: s.meatList.filter((v) => v !== x.label) }) },
          ])}
        />

        <View style={{ paddingHorizontal: 16, gap: 10, marginTop: 16 }}>
          <Btn variant="ghost" icon="eye-outline" title="معاينة تطبيق الزبون" onPress={() => setViewAsCustomer(true)} />
          <Btn variant="danger" title="تسجيل الخروج" onPress={logout} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const time = { width: 74, minHeight: 42, textAlign: 'center', fontFamily: F.b, paddingHorizontal: 6 };

/* ================= مناطق التوصيل ================= */
function ZonesEditor({ zones, onSave }) {
  const [list, setList] = useState(zones.map((z) => ({ ...z, fee: String(z.fee) })));
  const [name, setName] = useState('');
  const [fee, setFee] = useState('');
  useEffect(() => setList(zones.map((z) => ({ ...z, fee: String(z.fee) }))), [zones]);
  const set = (i, patch) => setList(list.map((z, j) => (j === i ? { ...z, ...patch } : z)));
  const save = (l = list) => onSave(l.map((z) => ({ _id: z._id, name: z.name, fee: Number(z.fee) || 0, active: z.active !== false })));

  return (
    <>
      <T w="x" size={19} style={[ui.h1, { marginTop: 10 }]}>مناطق التوصيل</T>
      <Box>
        <T size={13} color={C.mu} style={{ marginBottom: 10 }}>
          الزبون يختار منطقته عند إضافة العنوان، ويُحسب سعر التوصيل حسبها. أطفئ المنطقة لإيقاف التوصيل لها مؤقتاً.
        </T>
        {list.map((z, i) => (
          <Row key={z._id || i} style={{ gap: 8, paddingVertical: 6, borderBottomWidth: 1, borderColor: C.ln }}>
            <TextInput value={z.name} onChangeText={(v) => set(i, { name: v })} style={[ui.input, { flex: 1, minHeight: 42 }]} />
            <TextInput value={z.fee} onChangeText={(v) => set(i, { fee: v })} keyboardType="decimal-pad"
              style={[ui.input, { width: 70, minHeight: 42, textAlign: 'center', fontFamily: F.b }]} />
            <T color={C.mu}>₪</T>
            <Switch value={z.active !== false} onValueChange={(v) => set(i, { active: v })} trackColor={{ true: C.ok, false: C.ln }} thumbColor="#fff" />
            <Pressable onPress={() => Alert.alert('حذف المنطقة', `حذف «${z.name}»؟`, [
              { text: 'لا', style: 'cancel' },
              { text: 'احذف', style: 'destructive', onPress: () => save(list.filter((_, j) => j !== i)) },
            ])} style={{ padding: 6 }} accessibilityLabel="حذف المنطقة">
              <Ionicons name="trash-outline" size={20} color={C.mu} />
            </Pressable>
          </Row>
        ))}
        {!list.length ? <T color={C.mu} style={{ marginBottom: 6 }}>لا توجد مناطق بعد. سعر التوصيل الآن هو الرسوم العامة.</T> : null}
        <Row style={{ gap: 8, marginTop: 10 }}>
          <TextInput value={name} onChangeText={setName} placeholder="اسم المنطقة (مثل: الناصرة)" placeholderTextColor="#6f6870" style={[ui.input, { flex: 1 }]} />
          <TextInput value={fee} onChangeText={setFee} placeholder="₪" keyboardType="decimal-pad" placeholderTextColor="#6f6870"
            style={[ui.input, { width: 70, textAlign: 'center' }]} />
        </Row>
        <Row style={{ gap: 8, marginTop: 10 }}>
          <Btn small icon="add" title="إضافة منطقة" onPress={() => {
            if (!name.trim()) return toast('اكتب اسم المنطقة');
            save([...list, { name: name.trim(), fee: fee || '0', active: true }]);
            setName('');
            setFee('');
          }} />
          <Btn small variant="ghost" title="حفظ التعديلات" onPress={() => save()} />
        </Row>
      </Box>
    </>
  );
}

/* ================= المرسلون ================= */
function DriversEditor() {
  const [list, setList] = useState([]);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const load = () => api('/admin/drivers').then(setList).catch((e) => toast(e.message));
  useEffect(() => { load(); }, []);
  const add = async () => {
    try {
      await api('/admin/drivers', { method: 'POST', body: { name, phone } });
      setName('');
      setPhone('');
      toast('تمت إضافة المرسل');
      load();
    } catch (e) {
      toast(e.message);
    }
  };
  const remove = (d) =>
    Alert.alert('حذف المرسل', `إلغاء حساب المرسل «${d.name}»؟`, [
      { text: 'لا', style: 'cancel' },
      { text: 'احذف', style: 'destructive', onPress: async () => {
        try { await api(`/admin/drivers/${d._id}`, { method: 'DELETE' }); load(); } catch (e) { toast(e.message); }
      } },
    ]);

  return (
    <>
      <T w="x" size={19} style={[ui.h1, { marginTop: 10 }]}>المرسلون</T>
      <Box>
        <T size={13} color={C.mu} style={{ marginBottom: 10 }}>
          أضف رقم المرسل، فيدخل للتطبيق بهذا الرقم برمز تحقق ويرى شاشة المرسل: الطلبيات الجاهزة للتوصيل.
        </T>
        {list.map((d) => (
          <Row key={d._id} style={{ justifyContent: 'space-between', paddingVertical: 8, borderBottomWidth: 1, borderColor: C.ln }}>
            <Row style={{ gap: 8 }}>
              <Ionicons name="bicycle" size={20} color={C.ok} />
              <View>
                <T w="b">{d.name}</T>
                <T size={13} color={C.mu}>{d.phone}</T>
              </View>
            </Row>
            <Pressable onPress={() => remove(d)} style={{ padding: 6 }} accessibilityLabel="حذف المرسل">
              <Ionicons name="trash-outline" size={20} color={C.mu} />
            </Pressable>
          </Row>
        ))}
        <Row style={{ gap: 8, marginTop: 10 }}>
          <TextInput value={name} onChangeText={setName} placeholder="اسم المرسل" placeholderTextColor="#6f6870" style={[ui.input, { flex: 1 }]} />
          <TextInput value={phone} onChangeText={setPhone} placeholder="05X…" keyboardType="phone-pad" placeholderTextColor="#6f6870" style={[ui.input, { flex: 1 }]} />
        </Row>
        <Btn small icon="add" title="إضافة مرسل" onPress={add} style={{ marginTop: 10 }} />
      </Box>
    </>
  );
}

/* ================= التقرير الشهري ================= */
function ReportBox({ s, put }) {
  const [email, setEmail] = useState(s.reportEmail || '');
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    api('/admin/report').then(setPreview).catch(() => {});
  }, []);
  const send = async () => {
    setBusy(true);
    try {
      const r = await api('/admin/report/send', { method: 'POST', body: {} });
      toast(`أُرسل تقرير ${r.title} إلى الإيميل`);
    } catch (e) {
      toast(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <T w="x" size={19} style={[ui.h1, { marginTop: 10 }]}>التقرير الشهري بالإيميل</T>
      <Box>
        <T size={13} color={C.mu} style={{ marginBottom: 10 }}>
          في أول كل شهر يصل تقرير بمبيعات الشهر الماضي: المبلغ الكلي، رسوم التوصيل، عدد الطلبيات، المناطق، والأطباق الأكثر طلباً.
        </T>
        {!s.mailConfigured ? (
          <T size={13} color={C.bad} style={{ marginBottom: 10 }}>إعدادات الإيميل (SMTP) غير موجودة في ملف .env للسيرفر، انظر الدليل.</T>
        ) : null}
        <Field label="إيميل استلام التقرير" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
        <Btn small title="حفظ الإيميل" onPress={() => put({ reportEmail: email }, 'تم حفظ الإيميل')} />
        {preview ? (
          <View style={{ marginTop: 14, gap: 2 }}>
            <T w="b">الشهر الماضي ({preview.title})</T>
            <T size={14}>المبلغ الكلي: {ils(preview.total)} · الطلبيات: {preview.delivered}</T>
            <T size={14} color={C.mu}>مبيعات الأطباق {ils(preview.sales)} + التوصيل {ils(preview.deliveryFees)}</T>
          </View>
        ) : null}
        <Btn small variant="ghost" icon="mail-outline" title="أرسل تقرير الشهر الماضي الآن" onPress={send} loading={busy} style={{ marginTop: 12 }} />
      </Box>
    </>
  );
}
