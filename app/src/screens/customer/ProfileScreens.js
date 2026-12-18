import React, { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, Pressable, Linking, KeyboardAvoidingView, Platform, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { T, Btn, Box, Row, Field, Empty, s as ui } from '../../components/ui';
import AddressForm, { emptyAddress } from '../../components/AddressForm';
import { C, ADDR_TYPE } from '../../theme';
import { useAuth, useCatalog, toast } from '../../store';
import { api } from '../../api';
import { hm } from '../../pricing';

const open = (url) => Linking.openURL(url).catch(() => toast('تعذّر فتح الرابط'));

export function ProfileScreen({ navigation }) {
  const { user, logout, setViewAsCustomer } = useAuth();
  const s = useCatalog((st) => st.data?.settings) || {};
  const addresses = user.addresses?.length ? user.addresses : user.address ? [user.address] : [];
  const links = [
    s.phone && { icon: 'call-outline', title: 'هاتف المطعم', sub: s.phone, url: `tel:${s.phone}` },
    s.whatsapp && { icon: 'logo-whatsapp', title: 'واتساب', sub: 'راسلنا مباشرة', url: `https://wa.me/${s.whatsapp}` },
    s.instagram && { icon: 'logo-instagram', title: 'إنستغرام', sub: 'صور الأطباق والعروض', url: s.instagram },
    s.tiktok && { icon: 'logo-tiktok', title: 'تيك توك', sub: 'فيديوهات من المطبخ', url: s.tiktok },
  ].filter(Boolean);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: 30 }}>
        <T w="x" size={28} style={ui.h1}>حسابي</T>
        <Box>
          <Row style={{ gap: 14 }}>
            <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: C.ac, alignItems: 'center', justifyContent: 'center' }}>
              <T w="x" size={26} color="#fff">{user.name.trim()[0]}</T>
            </View>
            <View style={{ flex: 1 }}>
              <T w="b" size={18}>{user.name}</T>
              <T color={C.mu}>{user.phone}</T>
              <T size={13} color={C.ok}>✓ رقم موثّق برسالة SMS</T>
            </View>
          </Row>
        </Box>
        <Pressable onPress={() => navigation.navigate('Addresses')}>
          <Box>
            <Row style={{ justifyContent: 'space-between' }}>
              <Row style={{ gap: 4 }}>
                <Ionicons name="location-outline" size={16} color={C.ac} />
                <T size={14} color={C.mu}>عناويني ({addresses.length})</T>
              </Row>
              <T size={14} color={C.ac2}>إدارة</T>
            </Row>
            {addresses.map((a, i) => (
              <T key={a._id || i} numberOfLines={1}>
                {ADDR_TYPE[a.type]}: {[a.city, a.street].filter(Boolean).join('، ')}
              </T>
            ))}
          </Box>
        </Pressable>
        <View style={{ paddingHorizontal: 16 }}>
          <Btn variant="ghost" icon="create-outline" title="تعديل الاسم ورقم الهاتف" onPress={() => navigation.navigate('EditProfile')} />
        </View>

        <T w="x" size={19} style={[ui.h1, { marginTop: 10 }]}>تواصل مع المطعم</T>
        <Box style={{ paddingVertical: 4 }}>
          {links.map((l, i) => (
            <Pressable key={l.title} onPress={() => open(l.url)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 58, borderBottomWidth: i < links.length - 1 ? 1 : 0, borderColor: C.ln }}>
              <Ionicons name={l.icon} size={24} color={C.ac} />
              <View style={{ flex: 1 }}>
                <T w="b">{l.title}</T>
                <T size={13} color={C.mu}>{l.sub}</T>
              </View>
              <Ionicons name="chevron-back" size={18} color={C.mu} />
            </Pressable>
          ))}
        </Box>

        <View style={{ paddingHorizontal: 16, gap: 10, marginTop: 8 }}>
          {user.role === 'admin' ? (
            <Btn icon="storefront-outline" title="رجوع للوحة المطعم" onPress={() => setViewAsCustomer(false)} />
          ) : null}
          <Btn variant="danger" title="تسجيل الخروج" onPress={logout} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function EditProfileScreen({ navigation }) {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone);
  const [otp, setOtp] = useState(null); // { phone, devCode }
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const run = async (fn) => {
    setErr('');
    setLoading(true);
    try {
      await fn();
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  const save = () =>
    run(async () => {
      const u = await api('/me', { method: 'PUT', body: { name } });
      setUser(u);
      if (phone.replace(/\D/g, '') !== user.phone) {
        const r = await api('/me/phone/send-otp', { method: 'POST', body: { phone } });
        setOtp(r);
        return;
      }
      toast('تم حفظ التعديلات');
      navigation.goBack();
    });

  const verify = () =>
    run(async () => {
      setUser(await api('/me/phone/verify', { method: 'POST', body: { phone: otp.phone, code } }));
      toast('تم تغيير رقم الهاتف وحفظ التعديلات');
      navigation.goBack();
    });

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <Row style={{ paddingHorizontal: 8, paddingTop: 4, gap: 4 }}>
          <Pressable onPress={() => navigation.goBack()} style={{ padding: 10 }} accessibilityLabel="رجوع">
            <Ionicons name="arrow-forward" size={24} color={C.ink} />
          </Pressable>
          <T w="x" size={22}>الاسم ورقم الهاتف</T>
        </Row>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {otp ? (
            <>
              <T color={C.mu} style={{ marginBottom: 12 }}>أرسلنا رمزاً إلى الرقم الجديد {otp.phone}</T>
              {otp.devCode ? <T color={C.ok} style={{ marginBottom: 10 }}>وضع التجربة: الرمز هو {otp.devCode}</T> : null}
              <Field label="رمز التحقق" value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 4))}
                keyboardType="number-pad" maxLength={4} inputStyle={{ fontSize: 26, letterSpacing: 12, textAlign: 'center' }} />
              {err ? <T color={C.bad} style={{ marginBottom: 10 }}>{err}</T> : null}
              <Btn title="تأكيد الرقم الجديد" onPress={verify} loading={loading} disabled={code.length !== 4} />
            </>
          ) : (
            <>
              <Field label="الاسم الكامل" value={name} onChangeText={setName} />
              <Field label="رقم الهاتف" value={phone} onChangeText={setPhone} keyboardType="phone-pad" hint="تغيير الرقم يتطلب تحققاً جديداً برسالة SMS" />
              {err ? <T color={C.bad} style={{ marginBottom: 10 }}>{err}</T> : null}
              <Btn title="حفظ التعديلات" onPress={save} loading={loading} />
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export function NotificationsScreen({ navigation }) {
  const [list, setList] = useState(null);
  useFocusEffect(
    useCallback(() => {
      api('/me/notifications')
        .then((l) => {
          setList(l);
          return api('/me/notifications/read', { method: 'POST' });
        })
        .catch((e) => toast(e.message));
    }, [])
  );
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <Row style={{ paddingHorizontal: 8, paddingTop: 4, gap: 4 }}>
        <Pressable onPress={() => navigation.goBack()} style={{ padding: 10 }} accessibilityLabel="رجوع">
          <Ionicons name="arrow-forward" size={24} color={C.ink} />
        </Pressable>
        <T w="x" size={22}>الإشعارات</T>
      </Row>
      <ScrollView contentContainerStyle={{ paddingVertical: 10 }}>
        {list && !list.length ? <Empty icon="notifications-off-outline" title="لا توجد إشعارات" text="ستصلك هنا تحديثات طلبيتك." /> : null}
        {(list || []).map((n) => (
          <Box key={n._id} style={!n.read ? { borderColor: C.ac } : null}>
            <T>{n.text}</T>
            <T size={12} color={C.mu}>{new Date(n.createdAt).toLocaleDateString('en-GB')} {hm(n.createdAt)}</T>
          </Box>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

export function AddressesScreen({ navigation }) {
  const { user, setUser } = useAuth();
  const [editing, setEditing] = useState(null); // { id, value }
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api('/me').then(setUser).catch(() => {});
  }, []);

  const list = user.addresses || [];
  const isDefault = (a) => String(user.defaultAddressId) === String(a._id);
  const run = async (fn) => {
    setErr('');
    setLoading(true);
    try {
      setUser(await fn());
      return true;
    } catch (e) {
      setErr(e.message);
      toast(e.message);
      return false;
    } finally {
      setLoading(false);
    }
  };

  const save = async () => {
    const ok = await run(() =>
      editing.id
        ? api(`/me/addresses/${editing.id}`, { method: 'PUT', body: editing.value })
        : api('/me/addresses', { method: 'POST', body: editing.value })
    );
    if (ok) {
      toast('تم حفظ العنوان');
      setEditing(null);
    }
  };
  const remove = (a) =>
    Alert.alert('حذف العنوان', 'حذف هذا العنوان؟', [
      { text: 'لا', style: 'cancel' },
      { text: 'احذف', style: 'destructive', onPress: () => run(() => api(`/me/addresses/${a._id}`, { method: 'DELETE' })) },
    ]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <Row style={{ paddingHorizontal: 8, paddingTop: 4, gap: 4 }}>
          <Pressable onPress={() => (editing ? setEditing(null) : navigation.goBack())} style={{ padding: 10 }} accessibilityLabel="رجوع">
            <Ionicons name="arrow-forward" size={24} color={C.ink} />
          </Pressable>
          <T w="x" size={22}>{editing ? (editing.id ? 'تعديل العنوان' : 'عنوان جديد') : 'عناويني'}</T>
        </Row>
        <ScrollView contentContainerStyle={{ paddingVertical: 12, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {editing ? (
            <View style={{ paddingHorizontal: 16 }}>
              <AddressForm value={editing.value} onChange={(value) => setEditing({ ...editing, value })} />
              {err ? <T color={C.bad} style={{ marginBottom: 10 }}>{err}</T> : null}
              <Btn title="حفظ العنوان" onPress={save} loading={loading} />
            </View>
          ) : (
            <>
              {list.map((a) => (
                <Box key={a._id} style={isDefault(a) ? { borderColor: C.ac } : null}>
                  <Row style={{ justifyContent: 'space-between' }}>
                    <Row style={{ gap: 6 }}>
                      <Ionicons name={a.type === 'office' ? 'briefcase-outline' : 'home-outline'} size={18} color={C.ac} />
                      <T w="b">{ADDR_TYPE[a.type]}</T>
                    </Row>
                    {isDefault(a) ? <T size={12} color={C.ac2}>الافتراضي</T> : null}
                  </Row>
                  <T>{[a.city, a.street, a.details].filter(Boolean).join('، ')}</T>
                  {a.zoneName ? <T size={13} color={C.ac2}>منطقة التوصيل: {a.zoneName}</T> : null}
                  {a.lat != null ? <T size={12} color={C.ok}>✓ الموقع محدد على الخريطة</T> : <T size={12} color={C.mu}>الموقع غير محدد على الخريطة (اضغط تعديل)</T>}
                  <Row style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
                    {!isDefault(a) ? (
                      <Btn small variant="ghost" title="اجعله الافتراضي" onPress={() => run(() => api(`/me/addresses/${a._id}/default`, { method: 'POST' }))} />
                    ) : null}
                    <Btn small variant="ghost" icon="create-outline" title="تعديل"
                      onPress={() => setEditing({ id: a._id, value: { ...emptyAddress, ...a } })} />
                    {list.length > 1 ? <Btn small variant="ghost" icon="trash-outline" title="حذف" onPress={() => remove(a)} /> : null}
                  </Row>
                </Box>
              ))}
              <View style={{ paddingHorizontal: 16 }}>
                <Btn icon="add" title="إضافة عنوان جديد" onPress={() => setEditing({ id: null, value: { ...emptyAddress } })} />
              </View>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}
