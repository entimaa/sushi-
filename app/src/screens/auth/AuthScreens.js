import React, { useEffect, useState } from 'react';
import { View, ScrollView, Image, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { T, Field, Btn, Box } from '../../components/ui';
import AddressForm, { emptyAddress } from '../../components/AddressForm';
import { C } from '../../theme';
import { api } from '../../api';
import { useAuth } from '../../store';

function Shell({ children, logo = true }) {
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: C.bg }}>
      <SafeAreaView edges={['top']} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {logo ? (
            <View style={{ alignItems: 'center', paddingTop: 24, paddingBottom: 8 }}>
              <Image source={require('../../../assets/logo.png')} style={{ width: 170, height: 170, borderRadius: 85 }} />
            </View>
          ) : null}
          <View style={{ padding: 20 }}>{children}</View>
        </ScrollView>
      </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

export function PhoneScreen({ navigation }) {
  const [phone, setPhone] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const send = async () => {
    setErr('');
    setLoading(true);
    try {
      const r = await api('/auth/send-otp', { method: 'POST', body: { phone } });
      navigation.navigate('Otp', { phone: r.phone, isNew: r.isNew, devCode: r.devCode });
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Shell>
      <T w="x" size={28}>أهلاً بك في سوشي رول</T>
      <T color={C.mu} style={{ marginBottom: 18 }}>اكتب رقم جوالك، ونرسل لك رمز تحقق برسالة SMS.</T>
      <Field label="رقم الهاتف" value={phone} onChangeText={setPhone} keyboardType="phone-pad"
        placeholder="05X XXX XXXX" autoComplete="tel" textContentType="telephoneNumber" autoFocus
        onSubmitEditing={send} returnKeyType="send" />
      {err ? <T color={C.bad} style={{ marginBottom: 10 }}>{err}</T> : null}
      <Btn title="أرسل رمز التحقق" onPress={send} loading={loading} disabled={phone.replace(/\D/g, '').length < 9} />
    </Shell>
  );
}

export function OtpScreen({ route, navigation }) {
  const { phone, isNew } = route.params;
  const [devCode, setDevCode] = useState(route.params.devCode);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);
  const [wait, setWait] = useState(30);
  const setSession = useAuth((s) => s.setSession);
  const nameOk = !isNew || name.trim().length >= 2;

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const verify = async (c = code) => {
    if (loading) return;
    if (!nameOk) return setErr('اكتب اسمك الكامل');
    setErr('');
    setLoading(true);
    try {
      const r = await api('/auth/verify-otp', { method: 'POST', body: { phone, code: c, name: name.trim() } });
      setSession(r.token, r.user);
    } catch (e) {
      setErr(e.message);
      setCode('');
    } finally {
      setLoading(false);
    }
  };
  // تحقق تلقائي عند كتابة الرقم الرابع (أو عند تعبئة الرمز من الرسالة)
  const onCode = (v) => {
    const c = v.replace(/\D/g, '').slice(0, 4);
    setCode(c);
    if (c.length === 4 && nameOk) verify(c);
  };
  const resend = async () => {
    try {
      const r = await api('/auth/send-otp', { method: 'POST', body: { phone } });
      setDevCode(r.devCode);
      setWait(30);
    } catch (e) {
      setErr(e.message);
    }
  };

  return (
    <Shell logo={false}>
      <T w="x" size={28} style={{ marginTop: 30 }}>{isNew ? 'أهلاً بك! خطوة أخيرة' : 'أهلاً بعودتك'}</T>
      <T color={C.mu} style={{ marginBottom: 18 }}>أرسلنا رمزاً من 4 أرقام إلى {phone}</T>
      {devCode ? (
        <Box style={{ marginHorizontal: 0, borderColor: C.ok }}>
          <T size={14} color={C.ok}>وضع التجربة (بدون SMS حقيقي): الرمز هو {devCode}</T>
        </Box>
      ) : null}
      {isNew ? <Field label="اسمك الكامل" value={name} onChangeText={setName} autoComplete="name" textContentType="name" autoFocus /> : null}
      <Field
        label="رمز التحقق"
        value={code}
        onChangeText={onCode}
        keyboardType="number-pad"
        autoComplete="sms-otp"
        textContentType="oneTimeCode"
        maxLength={4}
        autoFocus={!isNew}
        inputStyle={{ fontSize: 28, letterSpacing: 14, textAlign: 'center' }}
      />
      {err ? <T color={C.bad} style={{ marginBottom: 10 }}>{err}</T> : null}
      <Btn title="دخول" onPress={() => verify()} loading={loading} disabled={code.length !== 4 || !nameOk} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 }}>
        <Pressable onPress={resend} disabled={wait > 0} style={{ padding: 8 }}>
          <T color={wait > 0 ? C.mu : C.ac2}>{wait > 0 ? `إعادة الإرسال بعد ${wait}` : 'إعادة إرسال الرمز'}</T>
        </Pressable>
        <Pressable onPress={() => navigation.goBack()} style={{ padding: 8 }}>
          <T color={C.ac2}>تغيير الرقم</T>
        </Pressable>
      </View>
    </Shell>
  );
}

export function AddressScreen() {
  const { user, setUser, logout } = useAuth();
  const [addr, setAddr] = useState({ ...emptyAddress, ...(user?.address || {}) });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  const save = async () => {
    setErr('');
    setLoading(true);
    try {
      setUser(await api('/me', { method: 'PUT', body: { address: addr } }));
    } catch (e) {
      setErr(e.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Shell logo={false}>
      <T w="x" size={28} style={{ marginTop: 20 }}>وين نوصّلك؟</T>
      <T color={C.mu} style={{ marginBottom: 14 }}>
        الطلبات بالتوصيل فقط. أضف عنوان البيت أو المكتب، ويمكنك تغييره لاحقاً من البروفايل.
      </T>
      <AddressForm value={addr} onChange={setAddr} />
      {err ? <T color={C.bad} style={{ marginBottom: 10 }}>{err}</T> : null}
      <Btn title="ابدأ الطلب" onPress={save} loading={loading} />
      <Pressable onPress={logout} style={{ padding: 12, alignItems: 'center' }}>
        <T color={C.mu}>تسجيل الخروج</T>
      </Pressable>
    </Shell>
  );
}
