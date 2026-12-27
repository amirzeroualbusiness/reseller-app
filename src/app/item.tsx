import { useState } from 'react';
import { View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { deleteItem, setSale } from '../lib/api';
import { money, profit, shop, showDay } from '../lib/calc';
import { useStore } from '../lib/store';
import { back, Btn, Confirm, Pic, Result, Rows, Screen, Txt } from '../lib/ui';

export default function ItemScreen() {
  const { id } = useLocalSearchParams<{ id: string }>(), { items, refresh, explain, T, lang } = useStore();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const i = items?.find((x) => x.id === id);
  if (!i) return <Screen onBack title={T('Artículo', 'Item')}><Txt>{T('Este artículo ya no existe.', 'This item no longer exists.')}</Txt></Screen>;
  const m = (c: number | null) => money(c ?? 0, lang);
  async function run(f: () => Promise<void>, leave: boolean) {
    setBusy(true); setError('');
    try { await f(); if (leave) back(); await refresh(); } catch (e) { setError(explain(e)); }
    setBusy(false);
  }
  const rows: [string, string][] = [[T('Pagaste', 'You paid'), m(i.paid_cents)], [T('Comprado', 'Bought'), [i.bought_from, showDay(i.bought_on)].filter(Boolean).join(', ')], [T('Guardado en', 'Stored in'), i.place || '–']];
  if (i.sold_on) rows.push([T('Vendido por', 'Sold for'), m(i.sale_cents)], [T('Comisiones', 'Fees'), m(i.fee_cents)], [T('Envío y embalaje', 'Shipping and packing'), m(i.ship_cents)], [T('Dónde y cuándo', 'Where and when'), `${shop(i.platform, T)}, ${showDay(i.sold_on)}`]);
  return (
    <Screen onBack title={i.name} foot={i.sold_on
      ? <Btn kind="text" busy={busy} title={T('Volver a poner en venta', 'Put back for sale')} onPress={() => void run(() => setSale(i.id, null), false)} />
      : <Btn title={T('Lo he vendido', 'I sold it')} onPress={() => router.push({ pathname: '/sell', params: { id: i.id } })} />}>
      <View style={{ alignItems: 'center' }}><Pic item={i} size={150} /></View>
      <Rows data={rows} />
      {i.sold_on ? <Result label={profit(i) < 0 ? T('Pérdida real', 'Real loss') : T('Beneficio real', 'Real profit')} value={money(Math.abs(profit(i)), lang)} bad={profit(i) < 0} /> : null}
      {error ? <Txt bad>{error}</Txt> : null}
      <Btn kind="text" title={T('Editar', 'Edit')} onPress={() => router.push({ pathname: '/edit', params: { id: i.id } })} />
      <Confirm title={T('Borrar', 'Delete')} sure={T('Sí, borrar para siempre', 'Yes, delete for ever')} busy={busy} onPress={() => void run(() => deleteItem(i), true)} />
    </Screen>
  );
}
