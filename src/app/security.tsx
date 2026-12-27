import { useEffect, useState } from 'react';
import { Platform, Switch, View } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import { db, deleteAccount, loadActivity, type Activity } from '../lib/api';
import { useStore } from '../lib/store';
import { Btn, Confirm, Rows, Screen, Txt } from '../lib/ui';

export default function Security() {
  const { T, lock, setLock, session, explain, lang } = useStore();
  const [log, setLog] = useState<Activity[]>([]), [note, setNote] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { loadActivity().then(setLog, () => {}); }, []);
  async function toggle(on: boolean) {
    setNote('');
    if (Platform.OS === 'web' || !(await LocalAuthentication.isEnrolledAsync())) return setNote(T('Activa primero la huella, la cara o el PIN en los ajustes del móvil.', 'First turn on fingerprint, face or PIN in your phone settings.'));
    if ((await LocalAuthentication.authenticateAsync({ promptMessage: T('Confirma que eres tú', 'Confirm it is you') })).success) await setLock(on);
  }
  const act: Record<string, string> = { added: T('Añadido', 'Added'), deleted: T('Borrado', 'Deleted'), sold: T('Vendido', 'Sold'), unsold: T('Venta quitada', 'Sale removed'), changed: T('Cambiado', 'Changed') };
  return (
    <Screen onBack title={T('Seguridad y datos', 'Security and data')}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}><Txt>{T('Bloquear la app con huella, cara o PIN', 'Lock the app with fingerprint, face or PIN')}</Txt><Switch accessibilityLabel={T('Bloquear la app', 'Lock the app')} value={lock} onValueChange={(v) => void toggle(v)} /></View>
      <Btn kind="text" title={T('Cerrar sesión en los otros móviles', 'Sign out my other phones')} onPress={() => void db.auth.signOut({ scope: 'others' }).then((r) => setNote(r.error ? explain(r.error) : T('Hecho. Puede tardar hasta una hora.', 'Done. It can take up to one hour.')))} />
      {note ? <Txt>{note}</Txt> : null}
      <Txt bold size={18}>{T('Actividad reciente', 'Recent activity')}</Txt>
      <View>{log.map((a) => <Rows key={a.id} data={[[`${act[a.action] ?? a.action}: ${a.item_name}`, new Date(a.at).toLocaleDateString(lang === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short' })]]} />)}</View>
      <Txt bold size={18}>{T('Borrar mi cuenta', 'Delete my account')}</Txt>
      <Txt dim>{T('Se borran tu cuenta, artículos y fotos. No se puede deshacer. Si pagas un plan, cancélalo también en Apple o Google.', 'Your account, items and photos are deleted. This cannot be undone. If you pay for a plan, cancel it with Apple or Google too.')}</Txt>
      <Confirm title={T('Borrar cuenta', 'Delete account')} sure={T('Sí, borrar todo para siempre', 'Yes, delete everything for ever')} busy={busy} onPress={async () => { setBusy(true); try { if (session) await deleteAccount(session.user.id); } catch (e) { setNote(explain(e)); setBusy(false); } }} />
    </Screen>
  );
}
