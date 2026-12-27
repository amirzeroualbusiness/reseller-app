import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

// The login is kept in the phone's encrypted store, which holds small values, so it is saved in pieces.
const SIZE = 1500;
const opts = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
const memory = new Map<string, string>();
const native = Platform.OS !== 'web';

const get = async (k: string) => (native ? SecureStore.getItemAsync(k, opts) : (memory.get(k) ?? null));
const set = async (k: string, v: string) => { if (native) await SecureStore.setItemAsync(k, v, opts); else memory.set(k, v); };
const del = async (k: string) => { if (native) await SecureStore.deleteItemAsync(k, opts); else memory.delete(k); };

export const secure = {
  async getItem(key: string): Promise<string | null> {
    const count = Number(await get(`${key}.n`));
    if (!count) return null;
    const parts = await Promise.all(Array.from({ length: count }, (_, i) => get(`${key}.${i}`)));
    return parts.includes(null) ? null : parts.join('');
  },
  async setItem(key: string, value: string): Promise<void> {
    const old = Number(await get(`${key}.n`)) || 0;
    const count = Math.max(1, Math.ceil(value.length / SIZE));
    for (let i = 0; i < count; i++) await set(`${key}.${i}`, value.slice(i * SIZE, (i + 1) * SIZE));
    await set(`${key}.n`, String(count));
    for (let i = count; i < old; i++) await del(`${key}.${i}`);
  },
  async removeItem(key: string): Promise<void> {
    const old = Number(await get(`${key}.n`)) || 0;
    await del(`${key}.n`);
    for (let i = 0; i < old; i++) await del(`${key}.${i}`);
  },
};
