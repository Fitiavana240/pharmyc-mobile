// ─────────────────────────────────────────────
// src/utils/storage.ts
// ─────────────────────────────────────────────
import AsyncStorage from '@react-native-async-storage/async-storage';
 
export const storage = {
  get: async (key: string) => {
    const val = await AsyncStorage.getItem(key);
    return val ? JSON.parse(val) : null;
  },
  set: async (key: string, value: any) => {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  },
  remove: async (key: string) => AsyncStorage.removeItem(key),
  clear: async () => AsyncStorage.clear(),
};