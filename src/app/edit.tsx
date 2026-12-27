import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { saveItem } from '../lib/api';
import { isoDay, parseDay, showDay, toCents, type Category } from '../lib/calc';
import { useStore } from '../lib/store';
import { back, Btn, Choice, Field, Pic, Screen, Txt } from '../lib/ui';

export default function Edit() {
  const { id } = useLocalSearchParams<{ id?: string }>(), { items, session, refresh, explain, T, lang } = useStore();
  const old = items?.find((i) => i.id === id);
  const [name, setName] = useState(old?.name ?? ''), [paid, setPaid] = useState(old ? (old.paid_cents / 100).toFixed(2).replace('.', lang === 'en' ? '.' : ',') : '');
  const [category, setCategory] = useState<Category>(old?.category ?? 'ropa'), [from, setFrom] = useState(old?.bought_from ?? ''), [spot, setSpot] = useState(old?.place ?? ''), [day, setDay] = useState(showDay(old?.bought_on ?? isoDay()));
  const [photo, setPhoto] = useState<string | null>(null), [tried, setTried] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState('');
  const cents = toCents(paid), date = parseDay(day), late = !!old?.sold_on && !!date && date > old.sold_on;
  async function pick(camera: boolean) {
    setError('');
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) return setError(T('Permite la cámara en los ajustes del móvil.', 'Allow the camera in your phone settings.'));
      const o: ImagePicker.ImagePickerOptions = { mediaTypes: 'images', allowsEditing: true, aspect: [1, 1], exif: false };
      const r = camera ? await ImagePicker.launchCameraAsync(o) : await ImagePicker.launchImageLibraryAsync(o);
      if (!r.canceled) setPhoto(r.assets[0]?.uri ?? null);
    } catch { setError(T('No se pudo abrir la foto.', 'The photo could not be opened.')); }
  }
  async function save() {
    setTried(true);
    if (!name.trim() || cents === null || !date || late || !session) return;
    setBusy(true); setError('');
    try { await saveItem(session.user.id, old, { name: name.trim(), category, paid_cents: cents, bought_from: from.trim(), place: spot.trim(), bought_on: date }, photo); await refresh(); back(); }
    catch (e) { setError(explain(e)); setBusy(false); }
  }
  return (
    <Screen onBack title={id ? T('Editar artículo', 'Edit item') : T('Nuevo artículo', 'New item')} foot={<><Btn title={T('Guardar', 'Save')} busy={busy} disabled={!!id && !old} onPress={() => void save()} />{error ? <Txt bad>{error}</Txt> : null}</>}>
      {photo || old?.photo_path ? <View style={{ alignItems: 'center' }}><Pic item={{ name, category, photo_path: old?.photo_path ?? null }} uri={photo} size={140} /></View> : null}
      <View style={{ flexDirection: 'row', justifyContent: 'center' }}><Btn kind="text" title={T('Hacer foto', 'Take photo')} onPress={() => void pick(true)} /><Btn kind="text" title={T('Elegir foto', 'Choose photo')} onPress={() => void pick(false)} /></View>
      <Field label={T('¿Qué es?', 'What is it?')} value={name} onChangeText={setName} maxLength={120} placeholder={T('Chaqueta azul, talla M', 'Blue jacket, size M')} hint={tried && !name.trim() ? T('Escribe qué es.', 'Say what it is.') : undefined} />
      <Field label={T('Pagaste (€)', 'You paid (€)')} value={paid} onChangeText={setPaid} keyboardType="decimal-pad" placeholder="0" hint={tried && cents === null ? T('Escribe un importe, por ejemplo 12,50.', 'Enter an amount, for example 12.50.') : undefined} />
      <Choice label={T('Tipo', 'Type')} value={category} onChange={setCategory} options={[['ropa', T('Ropa', 'Clothes')], ['zapatos', T('Zapatos', 'Shoes')], ['movil', T('Móviles', 'Phones')], ['casa', T('Casa', 'Home')], ['bolso', T('Bolsos', 'Bags')], ['otro', T('Otro', 'Other')]]} />
      <Field label={T('Guardado en', 'Stored in')} value={spot} onChangeText={setSpot} maxLength={80} placeholder={T('Caja 3', 'Box 3')} />
      <Field label={T('Comprado en', 'Bought at')} value={from} onChangeText={setFrom} maxLength={80} placeholder="Rastro" />
      <Field label={T('Fecha de compra', 'Date bought')} value={day} onChangeText={setDay} placeholder="27/12/2026" keyboardType="numbers-and-punctuation" hint={!date ? T('Escribe día/mes/año.', 'Use day/month/year.') : late ? T('Es posterior a la venta.', 'This is after the sale.') : undefined} />
    </Screen>
  );
}
