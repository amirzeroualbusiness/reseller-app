import { useState } from 'react';
import { Platform } from 'react-native';
import { router } from 'expo-router';
import { db, linkFailed } from '../lib/api';
import { useStore } from '../lib/store';
import { Btn, Field, Screen, Txt } from '../lib/ui';

export default function Login() {
  const { T, explain, lang, setLang } = useStore();
  const [email, setEmail] = useState(''), [code, setCode] = useState(''), [sent, setSent] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(linkFailed ? T('El enlace ha caducado o ya se usó. Pide otro.', 'The link expired or was already used. Ask for a new one.') : '');
  const mail = email.trim().toLowerCase();
  async function run(f: () => Promise<{ error: Error | null }>, ok?: () => void) {
    setBusy(true); setError('');
    try { const r = await f(); if (r.error) throw r.error; ok?.(); } catch (e) { setError(explain(e)); } finally { setBusy(false); }
  }
  const send = () => run(() => db.auth.signInWithOtp({ email: mail }), () => setSent(true));
  const verify = () => run(() => db.auth.verifyOtp({ email: mail, token: code.trim(), type: 'email' }));
  return (
    <Screen title={T('Tu beneficio real, sin Excel', 'Your real profit, without Excel')} foot={sent
      ? <Btn title={T('Entrar', 'Sign in')} busy={busy} disabled={!/^\d{6,8}$/.test(code.trim())} onPress={verify} />
      : <Btn title={T('Enviar código', 'Send code')} busy={busy} disabled={!/^\S+@\S+\.\S+$/.test(mail)} onPress={send} />}>
      {sent ? <>
        <Txt>{Platform.OS === 'web' ? T('Abre el enlace del email, o escribe el código, que enviamos a', 'Open the link, or type the code, in the email we sent to') : T('Escribe el código que enviamos a', 'Type the code we sent to')} {mail}</Txt>
        <Field key="code" label={T('Código', 'Code')} value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" maxLength={8} autoFocus />
        <Btn kind="text" title={T('Usar otro email', 'Use another email')} onPress={() => { setSent(false); setCode(''); setError(''); }} />
      </> : <>
        <Txt>{T('Sin contraseñas: te enviamos un código por email cada vez que entras.', 'No passwords: we email you a code each time you sign in.')}</Txt>
        <Field key="email" label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={254} />
        <Txt size={14} dim>{T('Al entrar aceptas nuestras reglas.', 'By signing in you accept our rules.')}</Txt>
        <Btn kind="text" title={T('Leer las reglas', 'Read the rules')} onPress={() => router.push('/rules')} />
        <Btn kind="text" title={lang === 'es' ? 'English' : 'Español'} onPress={() => setLang(lang === 'es' ? 'en' : 'es')} />
      </>}
      {error ? <Txt bad>{error}</Txt> : null}
    </Screen>
  );
}
