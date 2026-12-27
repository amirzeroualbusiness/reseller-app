import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Platform, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as LocalAuthentication from 'expo-local-authentication';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StoreProvider, useStore } from '../lib/store';
import { configured, db } from '../lib/api';
import { Btn, Txt, useColors } from '../lib/ui';

export default function Layout() {
  return <SafeAreaProvider><StoreProvider><StatusBar style="light" /><Gate /></StoreProvider></SafeAreaProvider>;
}
function Center({ children }: { children: ReactNode }) {
  const c = useColors();
  return <View style={{ flex: 1, justifyContent: 'center', padding: 24, gap: 16, backgroundColor: c.bg }}>{children}</View>;
}
function Gate() {
  const { ready, session, lock, T } = useStore();
  if (!configured) return <Center><Txt size={22} bold>{T('Falta conectar la base de datos', 'The database is not connected yet')}</Txt><Txt>Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_KEY to .env</Txt></Center>;
  if (!ready) return <Center><ActivityIndicator /></Center>;
  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={!!session} redirectTo="/login">
          {['index', 'report', 'more'].map((n) => <Stack.Screen key={n} name={n} options={{ animation: 'none' }} />)}
          <Stack.Screen name="edit" /><Stack.Screen name="item" /><Stack.Screen name="sell" /><Stack.Screen name="security" />
        </Stack.Protected>
        <Stack.Protected guard={!session} redirectTo="/"><Stack.Screen name="login" /></Stack.Protected>
        <Stack.Screen name="rules" />
      </Stack>
      {session && lock && Platform.OS !== 'web' ? <LockScreen /> : null}
    </View>
  );
}
/** Covers the app at start and after one minute away. */
function LockScreen() {
  const { T } = useStore();
  const [locked, setLocked] = useState(true);
  const left = useRef(0), asking = useRef(false);
  const unlock = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    try { if ((await LocalAuthentication.authenticateAsync({ promptMessage: T('Desbloquear', 'Unlock') })).success) setLocked(false); }
    finally { asking.current = false; }
  }, [T]);
  useEffect(() => {
    void unlock();
    const s = AppState.addEventListener('change', (st) => {
      if (st === 'background') left.current = Date.now();
      else if (st === 'active' && left.current && Date.now() - left.current > 60_000) { setLocked(true); void unlock(); }
      if (st === 'active') left.current = 0;
    });
    return () => s.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!locked) return null;
  return <View accessibilityViewIsModal style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}><Center><Txt size={24} bold center>{T('App bloqueada', 'App locked')}</Txt><Btn title={T('Desbloquear', 'Unlock')} onPress={() => void unlock()} /><Btn kind="text" title={T('Cerrar sesión', 'Sign out')} onPress={() => void db.auth.signOut({ scope: 'local' })} /></Center></View>;
}
