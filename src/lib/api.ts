import { createClient } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { Item } from './calc';
import { secure } from './storage';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';
export const configured = url !== '' && key !== '';
// The web test version also accepts the link in Supabase's default email. The phone app uses codes only.
// public/index.html has already moved it out of the address bar.
const page = globalThis as { loginLink?: string };
const link = new URLSearchParams(page.loginLink ?? '');
delete page.loginLink;
export const linkFailed = link.has('error_code');

export const db = createClient(url || 'https://not-configured.invalid', key || 'none', {
  auth: { storage: secure, storageKey: 'session', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});
const access_token = link.get('access_token'), refresh_token = link.get('refresh_token');
if (access_token && refresh_token) void db.auth.setSession({ access_token, refresh_token }).catch(() => undefined);

const FIELDS = 'id,name,category,paid_cents,bought_from,place,bought_on,photo_path,sold_on,platform,sale_cents,fee_cents,ship_cents';
export type Draft = Pick<Item, 'name' | 'category' | 'paid_cents' | 'bought_from' | 'place' | 'bought_on'>;
export type Sale = { sold_on: string; platform: string; sale_cents: number; fee_cents: number; ship_cents: number };

function check<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data;
}

export async function loadItems(): Promise<Item[]> {
  const all: Item[] = [];
  const page = 500;
  for (;;) {
    const rows = check(await db.from('items').select(FIELDS).order('created_at', { ascending: false }).order('id').range(all.length, all.length + page - 1)) as Item[];
    all.push(...rows);
    if (rows.length < page) return all;
  }
}
export async function loadPaid(): Promise<boolean> {
  const row = check(await db.from('subscriptions').select('paid_until').maybeSingle()) as { paid_until: string } | null;
  return row !== null && Date.parse(row.paid_until) > Date.now();
}
export type Activity = { id: number; action: string; item_name: string; at: string };
export const loadActivity = async () =>
  check(await db.from('activity').select('id,action,item_name,at').order('id', { ascending: false }).limit(20)) as Activity[];

/** Makes a small new JPEG. This also removes the hidden location data phones put in photos. */
async function upload(user: string, uri: string): Promise<string> {
  const image = await ImageManipulator.manipulate(uri).resize({ width: 800 }).renderAsync();
  const file = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.7 });
  const path = `${user}/${Crypto.randomUUID()}.jpg`;
  const body = await (await fetch(file.uri)).arrayBuffer();
  check(await db.storage.from('photos').upload(path, body, { contentType: 'image/jpeg' }));
  return path;
}
const removePhoto = async (path: string | null) => { if (path) await db.storage.from('photos').remove([path]); };

export async function saveItem(user: string, old: Item | undefined, d: Draft, newPhoto: string | null): Promise<void> {
  const path = newPhoto ? await upload(user, newPhoto) : null;
  const row = path ? { ...d, photo_path: path } : d;
  try {
    if (old) {
      const rows = check(await db.from('items').update(row).eq('id', old.id).select('id')) as unknown[];
      if (!rows.length) throw new Error('missing');
    } else check(await db.from('items').insert({ id: Crypto.randomUUID(), ...row }));
  } catch (e) { await removePhoto(path); throw e; }
  if (path && old) await removePhoto(old.photo_path);
}
export async function setSale(id: string, sale: Sale | null): Promise<void> {
  const none = { sold_on: null, platform: null, sale_cents: null, fee_cents: null, ship_cents: null };
  const rows = check(await db.from('items').update(sale ?? none).eq('id', id).select('id')) as unknown[];
  if (!rows.length) throw new Error('missing');
}
export async function deleteItem(i: Item): Promise<void> {
  check(await db.from('items').delete().eq('id', i.id));
  await removePhoto(i.photo_path);
}
export async function photoUrls(paths: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (let i = 0; i < paths.length; i += 100) {
    const rows = check(await db.storage.from('photos').createSignedUrls(paths.slice(i, i + 100), 3600)) ?? [];
    for (const r of rows) if (r.path && r.signedUrl) out[r.path] = r.signedUrl;
  }
  return out;
}
export async function deleteAccount(user: string): Promise<void> {
  for (;;) {
    const files = check(await db.storage.from('photos').list(user, { limit: 100 })) ?? [];
    if (!files.length) break;
    const gone = check(await db.storage.from('photos').remove(files.map((f) => `${user}/${f.name}`))) ?? [];
    if (!gone.length) throw new Error('photos');
  }
  check(await db.rpc('delete_my_account'));
  await db.auth.signOut({ scope: 'local' });
}
