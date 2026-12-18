import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from './api';

const storage = createJSONStorage(() => AsyncStorage);

/* الجلسة: التوكن وبيانات المستخدم */
export const useAuth = create(
  persist(
    (set) => ({
      token: null,
      user: null,
      viewAsCustomer: false, // للأدمن: معاينة تطبيق الزبون
      setSession: (token, user) => set({ token, user, viewAsCustomer: false }),
      setUser: (user) => set({ user }),
      setViewAsCustomer: (v) => set({ viewAsCustomer: v }),
      logout: () => set({ token: null, user: null, viewAsCustomer: false }),
    }),
    { name: 'sushiroll-auth', storage }
  )
);

/* السلة */
const keyOf = (it) =>
  [it.dishId, [...it.veg].sort().join('+'), [...it.meats].sort().join('+'),
    it.extras.map((x) => x.group + ':' + x.name).sort().join('+')].join('|');

const emptyNotes = { restaurant: '', driver: '' };

export const useCart = create(
  persist(
    (set, get) => ({
      items: [],
      notes: emptyNotes,
      payment: 'cash',
      add: (it) => {
        const item = { veg: [], meats: [], extras: [], ...it };
        item.key = keyOf(item);
        const items = [...get().items];
        const hit = items.find((i) => i.key === item.key);
        if (hit) hit.qty += item.qty;
        else items.push(item);
        set({ items });
      },
      setQty: (key, qty) =>
        set({ items: get().items.map((i) => (i.key === key ? { ...i, qty } : i)).filter((i) => i.qty > 0) }),
      replaceItem: (key, patch) =>
        set({ items: get().items.map((i) => (i.key === key ? { ...i, ...patch } : i)) }),
      setNotes: (patch) => set({ notes: { ...get().notes, ...patch } }),
      setPayment: (payment) => set({ payment }),
      clear: () => set({ items: [], notes: emptyNotes }),
      restore: (items, notes, payment) =>
        set({
          items: items.map((i) => ({ ...i, key: keyOf(i) })),
          notes: { ...emptyNotes, ...notes },
          payment: payment || 'cash',
        }),
    }),
    { name: 'sushiroll-cart', storage }
  )
);

/* القائمة (الأقسام والأطباق) */
export const useCatalog = create((set) => ({
  data: null,
  error: null,
  load: async () => {
    try {
      const data = await api('/catalog');
      set({ data, error: null });
      return data;
    } catch (e) {
      set({ error: e.message });
    }
  },
}));

/* رسائل قصيرة أعلى الشاشة */
export const useToast = create((set) => ({
  msg: null,
  id: 0,
  show: (msg) => set((s) => ({ msg, id: s.id + 1 })),
  hide: () => set({ msg: null }),
}));
export const toast = (msg) => useToast.getState().show(msg);
