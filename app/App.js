import React, { useEffect, useRef, useState } from 'react';
import { View, I18nManager, Vibration } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import {
  useFonts, Tajawal_400Regular, Tajawal_500Medium, Tajawal_700Bold, Tajawal_800ExtraBold,
} from '@expo-google-fonts/tajawal';

import { C, F } from './src/theme';
import { useAuth, useCart, toast } from './src/store';
import { api } from './src/api';
import { registerForPush } from './src/notifications';
import { startAlarm, stopAlarm } from './src/alarm';
import { Toast } from './src/components/ui';
import { PhoneScreen, OtpScreen, AddressScreen } from './src/screens/auth/AuthScreens';
import HomeScreen from './src/screens/customer/HomeScreen';
import DishScreen from './src/screens/customer/DishScreen';
import CartScreen from './src/screens/customer/CartScreen';
import OrdersScreen from './src/screens/customer/OrdersScreen';
import { ProfileScreen, EditProfileScreen, NotificationsScreen, AddressesScreen } from './src/screens/customer/ProfileScreens';
import AdminOrdersScreen from './src/screens/admin/AdminOrdersScreen';
import AdminDishesScreen from './src/screens/admin/AdminDishesScreen';
import DishEditorScreen from './src/screens/admin/DishEditorScreen';
import { AdminBlockedScreen, AdminSettingsScreen } from './src/screens/admin/AdminMoreScreens';
import { DriverOrdersScreen, DriverProfileScreen } from './src/screens/driver/DriverScreens';

// التطبيق بالعربي: اتجاه من اليمين لليسار.
// في Expo Go يتفعّل بعد إعادة تحميل التطبيق مرة واحدة (اضغط r في الطرفية أو أغلق التطبيق وافتحه)
if (!I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const tabOptions = (icons) => ({ route }) => ({
  headerShown: false,
  tabBarActiveTintColor: C.ac,
  tabBarInactiveTintColor: C.mu,
  tabBarStyle: { backgroundColor: '#141215', borderTopColor: C.ln, height: 64, paddingTop: 6 },
  tabBarLabelStyle: { fontFamily: F.m, fontSize: 12, marginBottom: 4 },
  tabBarIcon: ({ color, size }) => <Ionicons name={icons[route.name]} size={size} color={color} />,
});

function CustomerTabs() {
  const count = useCart((s) => s.items.reduce((n, i) => n + i.qty, 0));
  const seen = useRef(null);

  useEffect(() => {
    registerForPush();
    // يتحقق من الإشعارات الجديدة كل 8 ثواني ويعرضها داخل التطبيق
    const check = async () => {
      try {
        const list = await api('/me/notifications');
        if (seen.current) {
          list.filter((n) => !n.read && !seen.current.has(n._id)).reverse().forEach((n) => toast(n.text));
        }
        seen.current = new Set(list.map((n) => n._id));
      } catch {}
    };
    check();
    const t = setInterval(check, 8000);
    return () => clearInterval(t);
  }, []);

  return (
    <Tab.Navigator screenOptions={tabOptions({ Home: 'home', Cart: 'bag', Orders: 'receipt', Profile: 'person' })}>
      <Tab.Screen name="Home" component={HomeScreen} options={{ title: 'الرئيسية' }} />
      <Tab.Screen name="Cart" component={CartScreen} options={{ title: 'السلة', tabBarBadge: count || undefined, tabBarBadgeStyle: { backgroundColor: C.ac } }} />
      <Tab.Screen name="Orders" component={OrdersScreen} options={{ title: 'طلباتي' }} />
      <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: 'حسابي' }} />
    </Tab.Navigator>
  );
}

function AdminTabs() {
  const [newCount, setNewCount] = useState(0);
  const prev = useRef(0);

  // يفحص الطلبات الجديدة كل 4 ثواني من أي شاشة في لوحة المطعم.
  // الصوت يتكرر طالما في طلبية "بانتظار القبول"، ويتوقف عند قبولها أو رفضها.
  useEffect(() => {
    registerForPush();
    const check = async () => {
      try {
        const list = await api('/admin/orders?scope=active');
        const fresh = list.filter((o) => o.status === 'new');
        setNewCount(fresh.length);
        if (fresh.length) {
          startAlarm();
          if (fresh.length > prev.current) {
            Vibration.vibrate([0, 500, 300, 500]);
            const o = fresh[fresh.length - 1];
            toast(`طلبية جديدة #${o.number} من ${o.customer.name}`);
          }
        } else stopAlarm();
        prev.current = fresh.length;
      } catch {}
    };
    check();
    const t = setInterval(check, 4000);
    return () => {
      clearInterval(t);
      stopAlarm();
    };
  }, []);
  return (
    <Tab.Navigator screenOptions={tabOptions({ AOrders: 'receipt', ADishes: 'restaurant', ABlocked: 'ban', ASettings: 'settings' })}>
      <Tab.Screen name="AOrders" component={AdminOrdersScreen}
        options={{ title: 'الطلبات', tabBarBadge: newCount || undefined, tabBarBadgeStyle: { backgroundColor: C.ac } }} />
      <Tab.Screen name="ADishes" component={AdminDishesScreen} options={{ title: 'الأطباق' }} />
      <Tab.Screen name="ABlocked" component={AdminBlockedScreen} options={{ title: 'المحظورون' }} />
      <Tab.Screen name="ASettings" component={AdminSettingsScreen} options={{ title: 'الإعدادات' }} />
    </Tab.Navigator>
  );
}

// تطبيق المرسل: تنبيه بصوت عند وجود طلبية جاهزة لم يأخذها أحد
function DriverTabs() {
  const [readyCount, setReadyCount] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    registerForPush();
    const check = async () => {
      try {
        const { available } = await api('/driver/orders');
        setReadyCount(available.length);
        if (available.length) {
          startAlarm();
          if (available.length > prev.current) {
            Vibration.vibrate([0, 500, 300, 500]);
            toast(`طلبية جاهزة للتوصيل #${available[available.length - 1].number}`);
          }
        } else stopAlarm();
        prev.current = available.length;
      } catch {}
    };
    check();
    const t = setInterval(check, 5000);
    return () => {
      clearInterval(t);
      stopAlarm();
    };
  }, []);
  return (
    <Tab.Navigator screenOptions={tabOptions({ DOrders: 'bicycle', DProfile: 'person' })}>
      <Tab.Screen name="DOrders" component={DriverOrdersScreen}
        options={{ title: 'الطلبيات', tabBarBadge: readyCount || undefined, tabBarBadgeStyle: { backgroundColor: C.ac } }} />
      <Tab.Screen name="DProfile" component={DriverProfileScreen} options={{ title: 'حسابي' }} />
    </Tab.Navigator>
  );
}

function Root() {
  const { token, user, viewAsCustomer } = useAuth();
  const isAdmin = user?.role === 'admin';
  const screen = { headerShown: false, contentStyle: { backgroundColor: C.bg } };

  return (
    <Stack.Navigator screenOptions={screen}>
      {!token || !user ? (
        <>
          <Stack.Screen name="Phone" component={PhoneScreen} />
          <Stack.Screen name="Otp" component={OtpScreen} />
        </>
      ) : user.role === 'driver' ? (
        <Stack.Screen name="DriverTabs" component={DriverTabs} />
      ) : isAdmin && !viewAsCustomer ? (
        <>
          <Stack.Screen name="AdminTabs" component={AdminTabs} />
          <Stack.Screen name="DishEditor" component={DishEditorScreen} options={{ presentation: 'modal' }} />
        </>
      ) : !user.address?.street ? (
        <Stack.Screen name="Address" component={AddressScreen} />
      ) : (
        <>
          <Stack.Screen name="Tabs" component={CustomerTabs} />
          <Stack.Screen name="Dish" component={DishScreen} options={{ presentation: 'modal' }} />
          <Stack.Screen name="EditProfile" component={EditProfileScreen} />
          <Stack.Screen name="Notifications" component={NotificationsScreen} />
          <Stack.Screen name="Addresses" component={AddressesScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}

// ننتظر تحميل الجلسة والسلة المحفوظة على الجهاز
function useHydrated() {
  const done = () => useAuth.persist.hasHydrated() && useCart.persist.hasHydrated();
  const [ok, setOk] = useState(done());
  useEffect(() => {
    const u1 = useAuth.persist.onFinishHydration(() => setOk(done()));
    const u2 = useCart.persist.onFinishHydration(() => setOk(done()));
    setOk(done());
    return () => { u1(); u2(); };
  }, []);
  return ok;
}

export default function App() {
  const [fonts] = useFonts({ Tajawal_400Regular, Tajawal_500Medium, Tajawal_700Bold, Tajawal_800ExtraBold });
  const hydrated = useHydrated();
  const token = useAuth((s) => s.token);
  const setUser = useAuth((s) => s.setUser);

  // تحديث بيانات المستخدم من السيرفر عند فتح التطبيق
  useEffect(() => {
    if (hydrated && token) api('/me').then(setUser).catch(() => {});
  }, [hydrated, token]);

  if (!fonts || !hydrated) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={{ ...DarkTheme, colors: { ...DarkTheme.colors, background: C.bg, card: '#141215', primary: C.ac, border: C.ln } }}>
        <StatusBar style="light" />
        <Root />
      </NavigationContainer>
      <Toast />
    </SafeAreaProvider>
  );
}
