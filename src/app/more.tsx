import { useState } from 'react';
import { router } from 'expo-router';
import { db } from '../lib/api';
import { isSold } from '../lib/calc';
import { useStore } from '../lib/store';
import { Btn, Choice, Rows, Screen, Txt } from '../lib/ui';

export default function More() {
  const { T, lang, setLang, session, paid, items } = useStore(), [error, setError] = useState(false);
  const n = (items ?? []).filter((i) => !isSold(i)).length;
  return (
    <Screen tabs title={T('Más', 'More')}>
      <Rows data={[[T('Cuenta', 'Account'), session?.user.email ?? ''], ['Plan', paid ? T('De pago', 'Paid') : T('Gratis', 'Free')], [T('Artículos en venta', 'Items for sale'), paid ? String(n) : `${n} / 20`]]} />
      <Choice label={T('Idioma', 'Language')} value={lang} onChange={setLang} options={[['es', 'Español'], ['en', 'English']]} />
      <Btn kind="text" title={T('Seguridad y datos', 'Security and data')} onPress={() => router.push('/security')} />
      <Btn kind="text" title={T('Nuestras reglas', 'Our rules')} onPress={() => router.push('/rules')} />
      <Btn kind="danger" title={T('Cerrar sesión', 'Sign out')} onPress={() => void db.auth.signOut({ scope: 'local' }).then((r) => setError(!!r.error))} />
      {error ? <Txt bad>{T('No se pudo cerrar la sesión.', 'Could not sign out.')}</Txt> : null}
    </Screen>
  );
}
