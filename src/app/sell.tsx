import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { setSale } from '../lib/api';
import { isoDay, money, parseDay, showDay, toCents, type Platform } from '../lib/calc';
import { useStore } from '../lib/store';
import { Btn, Choice, Field, Result, Screen, Txt } from '../lib/ui';

export default function Sell() {
  const { id } = useLocalSearchParams<{ id: string }>(), { items, refresh, explain, T, lang } = useStore();
  const i = items?.find((x) => x.id === id);
  const [on, setOn] = useState<Platform>('wallapop'), [price, setPrice] = useState(''), [fee, setFee] = useState(''), [ship, setShip] = useState(''), [day, setDay] = useState(showDay(isoDay()));
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  if (!i) return <Screen onBack title={T('Registrar venta', 'Record the sale')}><Txt>{T('Este artículo ya no existe.', 'This item no longer exists.')}</Txt></Screen>;
  const p = toCents(price), f = fee.trim() ? toCents(fee) : 0, s = ship.trim() ? toCents(ship) : 0, d = parseDay(day);
  const early = !!d && d < i.bought_on, ok = p !== null && p > 0 && f !== null && s !== null && d !== null && !early;
  const net = (p ?? 0) - (f ?? 0) - (s ?? 0) - i.paid_cents, wrong = T('Importe no válido.', 'Not a valid amount.');
  async function save() {
    if (!i || p === null || f === null || s === null || !d) return;
    setBusy(true); setError('');
    try { await setSale(i.id, { sold_on: d, platform: on, sale_cents: p, fee_cents: f, ship_cents: s }); await refresh(); router.dismissTo('/'); }
    catch (e) { setError(explain(e)); setBusy(false); }
  }
  return (
    <Screen onBack title={T('Registrar venta', 'Record the sale')} foot={<><Btn title={T('Guardar venta', 'Save sale')} busy={busy} disabled={!ok} onPress={() => void save()} />{error ? <Txt bad>{error}</Txt> : null}</>}>
      <Txt bold size={18}>{i.name}</Txt>
      <Choice label={T('¿Dónde?', 'Where?')} value={on} onChange={setOn} options={[['wallapop', 'Wallapop'], ['vinted', 'Vinted'], ['other', T('Otro', 'Other')]]} />
      <Field label={T('Precio de venta (€)', 'Sale price (€)')} value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="0" hint={price && !p ? wrong : undefined} />
      <Field label={T('Comisiones que pagas tú (€)', 'Fees you pay (€)')} value={fee} onChangeText={setFee} keyboardType="decimal-pad" placeholder="0" hint={f === null ? wrong : undefined} />
      <Field label={T('Envío y embalaje que pagas tú (€)', 'Shipping and packing you pay (€)')} value={ship} onChangeText={setShip} keyboardType="decimal-pad" placeholder="0" hint={s === null ? wrong : undefined} />
      <Field label={T('Fecha de venta', 'Sale date')} value={day} onChangeText={setDay} keyboardType="numbers-and-punctuation" hint={!d ? T('Escribe día/mes/año.', 'Use day/month/year.') : early ? T('Es anterior a la compra.', 'This is before you bought it.') : undefined} />
      {p ? <Result label={net < 0 ? T('Pierdes', 'You lose') : T('Ganas', 'You earn')} value={money(Math.abs(net), lang)} bad={net < 0} /> : null}
    </Screen>
  );
}
