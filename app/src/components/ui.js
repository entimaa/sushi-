import React, { useEffect, useRef } from 'react';
import { Text, Pressable, TextInput, View, ActivityIndicator, StyleSheet, Animated, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, F, STATUS } from '../theme';
import { useToast } from '../store';
import { imgUrl } from '../api';

export function T({ w = 'r', size = 16, color = C.ink, style, ...p }) {
  return (
    <Text
      {...p}
      style={[{ fontFamily: F[w], fontSize: size, color, textAlign: 'left', lineHeight: size * 1.45 }, style]}
    />
  );
}

export function Btn({ title, onPress, variant = 'primary', small, disabled, loading, icon, style }) {
  const bg = { primary: C.ac, ghost: C.s2, danger: C.badBg }[variant];
  const fg = { primary: '#fff', ghost: C.ink, danger: C.bad }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
        variant === 'ghost' && { borderWidth: 1, borderColor: C.ln },
        small && s.btnSm,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={small ? 16 : 19} color={fg} /> : null}
          <T w="b" size={small ? 14 : 16} color={fg}>{title}</T>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, hint, style, inputStyle, ...p }) {
  return (
    <View style={[{ marginBottom: 14 }, style]}>
      {label ? <T size={14} color={C.mu} style={{ marginBottom: 6 }}>{label}</T> : null}
      <TextInput
        placeholderTextColor="#6f6870"
        {...p}
        style={[s.input, p.multiline && { minHeight: 84, textAlignVertical: 'top', paddingTop: 12 }, inputStyle]}
      />
      {hint ? <T size={12} color={C.mu} style={{ marginTop: 4 }}>{hint}</T> : null}
    </View>
  );
}

export function Chip({ label, active, onPress }) {
  return (
    <Pressable onPress={onPress} style={[s.chip, active && { backgroundColor: C.ac, borderColor: C.ac }]}>
      <T w={active ? 'b' : 'r'} size={15} color={active ? '#fff' : C.ink}>{label}</T>
    </Pressable>
  );
}

// صورة مصغرة بجانب الخيار: { uri } أو { emoji }
export function Thumb({ thumb, size = 34 }) {
  if (!thumb) return null;
  if (thumb.uri) return <Image source={{ uri: thumb.uri }} style={{ width: size, height: size, borderRadius: 8, backgroundColor: C.s2 }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: 8, backgroundColor: C.s2, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ fontSize: size * 0.6 }}>{thumb.emoji}</Text>
    </View>
  );
}

export function OptChip({ label, sub, active, onPress, disabled, thumb }) {
  return (
    <Pressable onPress={disabled ? undefined : onPress}
      style={[s.opt, thumb && { flexDirection: 'row', alignItems: 'center', gap: 8, paddingStart: 6 }, active && { borderColor: C.ac, backgroundColor: C.acBg }, disabled && { opacity: 0.4 }]}>
      <Thumb thumb={thumb} />
      <View>
        <T size={15} style={disabled ? { textDecorationLine: 'line-through' } : null}>{active ? '✓ ' : ''}{label}</T>
        {sub ? <T size={12} color={active ? C.ac2 : C.mu}>{sub}</T> : null}
      </View>
    </Pressable>
  );
}

export function Seg({ options, value, onChange }) {
  return (
    <View style={s.seg}>
      {options.map((o) => (
        <Pressable key={o.v} onPress={() => onChange(o.v)} style={[s.segBtn, value === o.v && { backgroundColor: C.ac }]}>
          <T w={value === o.v ? 'b' : 'r'} size={14} color={value === o.v ? '#fff' : C.mu}>{o.l}</T>
        </Pressable>
      ))}
    </View>
  );
}

export const Box = ({ style, ...p }) => <View {...p} style={[s.box, style]} />;
export const Row = ({ style, ...p }) => <View {...p} style={[s.row, style]} />;

export function StatusBadge({ status }) {
  const st = STATUS[status] || STATUS.new;
  return (
    <View style={{ backgroundColor: st.bg, borderRadius: 99, paddingHorizontal: 10, paddingVertical: 2 }}>
      <T w="b" size={12} color={st.fg}>{st.label}</T>
    </View>
  );
}

export function DishImage({ uri, style }) {
  const src = imgUrl(uri);
  return src ? (
    <Image source={{ uri: src }} style={[{ backgroundColor: C.s2 }, style]} resizeMode="cover" />
  ) : (
    <View style={[{ backgroundColor: C.s2, alignItems: 'center', justifyContent: 'center' }, style]}>
      <Ionicons name="restaurant-outline" size={30} color={C.mu} />
    </View>
  );
}

export function Qty({ value, onChange, min = 1 }) {
  return (
    <Row style={{ gap: 10 }}>
      <Pressable style={s.qtyBtn} onPress={() => onChange(value + 1)} accessibilityLabel="زيادة">
        <Ionicons name="add" size={20} color={C.ink} />
      </Pressable>
      <T w="b" size={17} style={{ minWidth: 18, textAlign: 'center' }}>{value}</T>
      <Pressable style={s.qtyBtn} onPress={() => onChange(Math.max(min, value - 1))} accessibilityLabel="إنقاص">
        <Ionicons name={value <= 1 && min === 0 ? 'trash-outline' : 'remove'} size={20} color={C.ink} />
      </Pressable>
    </Row>
  );
}

export function Empty({ icon = 'fast-food-outline', title, text, children }) {
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 8 }}>
      <Ionicons name={icon} size={64} color={C.ln} />
      <T w="x" size={20}>{title}</T>
      {text ? <T color={C.mu} style={{ textAlign: 'center' }}>{text}</T> : null}
      {children}
    </View>
  );
}

export function Toast() {
  const { msg, id, hide } = useToast();
  const op = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!msg) return;
    Animated.timing(op, { toValue: 1, duration: 200, useNativeDriver: true }).start();
    const t = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 250, useNativeDriver: true }).start(hide), 3800);
    return () => clearTimeout(t);
  }, [id]);
  if (!msg) return null;
  return (
    <Animated.View pointerEvents="box-none" style={[s.toastWrap, { top: insets.top + 8, opacity: op }]}>
      <Pressable onPress={hide} style={s.toast}>
        <T w="b" size={13} color={C.ac2}>Sushi Roll</T>
        <T size={15}>{msg}</T>
      </Pressable>
    </Animated.View>
  );
}

export const s = StyleSheet.create({
  btn: { minHeight: 52, borderRadius: 14, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  btnSm: { minHeight: 42, borderRadius: 12, paddingHorizontal: 14, alignSelf: 'flex-start' },
  input: { backgroundColor: C.s2, borderWidth: 1, borderColor: C.ln, borderRadius: 12, paddingHorizontal: 14, minHeight: 50, color: C.ink, fontFamily: F.r, fontSize: 16 },
  chip: { borderWidth: 1, borderColor: C.ln, backgroundColor: C.s1, borderRadius: 99, paddingHorizontal: 18, height: 44, justifyContent: 'center' },
  opt: { borderWidth: 1, borderColor: C.ln, backgroundColor: C.s1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, minHeight: 46, justifyContent: 'center' },
  seg: { flexDirection: 'row', backgroundColor: C.s2, borderRadius: 99, padding: 3, alignSelf: 'flex-start' },
  segBtn: { paddingHorizontal: 16, height: 38, borderRadius: 99, justifyContent: 'center' },
  box: { backgroundColor: C.s1, borderWidth: 1, borderColor: C.ln, borderRadius: 18, padding: 14, marginHorizontal: 16, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center' },
  qtyBtn: { width: 40, height: 40, borderRadius: 20, borderWidth: 1, borderColor: C.ln, backgroundColor: C.s2, alignItems: 'center', justifyContent: 'center' },
  toastWrap: { position: 'absolute', left: 12, right: 12, zIndex: 100 },
  toast: { backgroundColor: '#211d23', borderWidth: 1, borderColor: C.ln, borderStartWidth: 4, borderStartColor: C.ac, borderRadius: 14, padding: 12, shadowColor: '#000', shadowOpacity: 0.5, shadowRadius: 16, elevation: 8 },
  h1: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 10 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
