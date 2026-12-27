import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState, Platform } from 'react-native';
import type { Session } from '@supabase/supabase-js';
import * as api from './api';
import type { Item } from './calc';
import { secure } from './storage';

type Store = {
  ready: boolean; session: Session | null; items: Item[] | null; paid: boolean; photos: Record<string, string>; failed: boolean;
  lang: 'es' | 'en'; setLang: (l: 'es' | 'en') => void; T: (es: string, en: string) => string;
  lock: boolean; setLock: (on: boolean) => Promise<void>; refresh: () => Promise<void>; explain: (e: unknown) => string;
};
const Ctx = createContext<Store | null>(null);
export const useStore = () => { const s = useContext(Ctx); if (!s) throw new Error('no store'); return s; };

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [paid, setPaid] = useState(false);
  const [photos, setPhotos] = useState<Record<string, string>>({});
  const [failed, setFailed] = useState(false);
  const [lang, setLangState] = useState<'es' | 'en'>('es');
  const [lock, setLockState] = useState(false);
  const user = session?.user.id;

  useEffect(() => {
    const sub = db.auth.onAuthStateChange((_e, s) => setSession(s)).data.subscription;
    (async () => {
      try {
        const [l, k, s] = await Promise.all([secure.getItem('lang'), secure.getItem('lock'), db.auth.getSession()]);
        if (l === 'en') setLangState('en');
        setLockState(k === '1');
        setSession(s.data.session);
      } finally { setReady(true); }
    })();
    const life = Platform.OS === 'web' ? null : AppState.addEventListener('change', (st) => {
      if (st === 'active') db.auth.startAutoRefresh(); else db.auth.stopAutoRefresh();
    });
    return () => { sub.unsubscribe(); life?.remove(); };
  }, []);

  const refresh = useCallback(async () => {
    try {
      const [list, p] = await Promise.all([api.loadItems(), api.loadPaid()]);
      setItems(list); setPaid(p); setFailed(false);
      const paths = list.flatMap((i) => (i.photo_path ? [i.photo_path] : []));
      if (paths.length) api.photoUrls(paths).then(setPhotos, () => {});
    } catch { setFailed(true); }
  }, []);
  // Another account must never see the previous one's data.
  useEffect(() => { setItems(null); setPaid(false); setPhotos({}); setFailed(false); if (user) void refresh(); }, [user, refresh]);

  const value = useMemo<Store>(() => {
    const T = (es: string, en: string) => (lang === 'en' ? en : es);
    return {
      ready, session, items, paid, photos, failed, lang, T, lock, refresh,
      setLang: (l) => { setLangState(l); void secure.setItem('lang', l); },
      setLock: async (on) => { await secure.setItem('lock', on ? '1' : '0'); setLockState(on); },
      explain: (e) => {
        const m = e instanceof Error ? e.message : '';
        if (m.includes('free_limit')) return T('El plan gratis permite 20 artículos en venta.', 'The free plan allows 20 items for sale.');
        if (/fetch|network/i.test(m)) return T('Sin conexión. Inténtalo otra vez.', 'No connection. Try again.');
        if (/rate limit/i.test(m)) return T('Se han enviado demasiados emails. Prueba otra vez dentro de una hora.', 'Too many emails were sent. Try again in an hour.');
        if (/security purposes/i.test(m)) return T('Espera un minuto antes de pedir otro código.', 'Wait a minute before asking for another code.');
        if (/token|otp/i.test(m)) return T('El código no es correcto o ha caducado.', 'The code is wrong or has expired.');
        return T('No se pudo guardar. Inténtalo otra vez.', 'It did not work. Try again.');
      },
    };
  }, [ready, session, items, paid, photos, failed, lang, lock, refresh]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
const { db } = api;
