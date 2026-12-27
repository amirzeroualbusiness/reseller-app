import { useState } from 'react';
import { Platform, Share, View } from 'react-native';
import { money, profit, soldIn, toCsv, total } from '../lib/calc';
import { useStore } from '../lib/store';
import { Btn, Screen, Txt, useColors } from '../lib/ui';

export default function Report() {
  const { items, T, lang } = useStore(), c = useColors(), now = new Date();
  const [year, setYear] = useState(now.getFullYear()), [note, setNote] = useState('');
  const sold = soldIn(items ?? [], `${year}-`);
  const months = Array.from({ length: 12 }, (_, k) => total(soldIn(sold, `${year}-${String(k + 1).padStart(2, '0')}`), profit)), max = Math.max(1, ...months.map(Math.abs));
  const names = T('ene feb mar abr may jun jul ago sep oct nov dic', 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec').split(' ');
  async function share() {
    const text = toCsv([...sold].sort((a, b) => (a.sold_on ?? '').localeCompare(b.sold_on ?? '')), T('Fecha venta;Artículo;Plataforma;Fecha compra;Coste;Venta;Comisiones;Envío;Beneficio', 'Sale date;Item;Platform;Date bought;Cost;Sale;Fees;Shipping;Profit').split(';'));
    try {
      if (Platform.OS === 'web') { await navigator.clipboard.writeText(text); setNote(T('Copiado.', 'Copied.')); } else await Share.share({ message: text, title: `${T('Informe', 'Report')} ${year}` });
    } catch { setNote(T('No se pudo compartir.', 'It could not be shared.')); }
  }
  return (
    <Screen tabs title={`${T('Beneficio en', 'Profit in')} ${year}`} big={items ? money(total(sold, profit), lang) : '…'} sub={`${T('Vendido', 'Sold')}: ${money(total(sold, (i) => i.sale_cents ?? 0), lang)}`}
      foot={<><Btn title={T('Compartir informe', 'Share report')} disabled={!sold.length} onPress={() => void share()} />{note ? <Txt dim center>{note}</Txt> : null}</>}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Btn kind="text" title={`‹ ${year - 1}`} disabled={year <= 2000} onPress={() => setYear(year - 1)} /><Btn kind="text" title={`${year + 1} ›`} disabled={year >= now.getFullYear()} onPress={() => setYear(year + 1)} /></View>
      <View style={{ gap: 6 }}>{months.map((m, k) => (
        <View key={k} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 38 }}><Txt size={14}>{names[k]}</Txt></View>
          <View style={{ flex: 1 }}><View style={{ height: 20, minWidth: 2, width: `${(Math.abs(m) / max) * 100}%`, backgroundColor: m < 0 ? c.bad : c.blue, borderTopRightRadius: 6, borderBottomRightRadius: 6 }} /></View>
          <View style={{ width: 92, alignItems: 'flex-end' }}><Txt size={14} bold>{money(m, lang)}</Txt></View>
        </View>))}
      </View>
      <Txt bold size={18}>{T('Ventas por plataforma', 'Sales by platform')}</Txt>
      {(['wallapop', 'vinted'] as const).map((p) => {
        const l = sold.filter((i) => i.platform === p), e = total(l, (i) => i.sale_cents ?? 0);
        return <View key={p} style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Txt bold>{p === 'vinted' ? 'Vinted' : 'Wallapop'}</Txt><Txt>{l.length} {l.length === 1 ? T('venta', 'sale') : T('ventas', 'sales')}, {money(e, lang)}</Txt></View>
          <View style={{ height: 12, borderRadius: 6, backgroundColor: c.soft, overflow: 'hidden' }}><View style={{ height: 12, width: `${Math.min(100, Math.max(l.length / 30, e / 200000) * 100)}%`, backgroundColor: c.blue }} /></View>
        </View>;
      })}
      <Txt size={14} dim>{T('La barra llena marca unas 30 ventas o 2.000 € al año, cuando la plataforma informa a Hacienda. Es orientativo: pregunta a tu gestor.', 'A full bar means about 30 sales or €2,000 a year, when the platform reports to Hacienda. This is a guide only: ask your gestor.')}</Txt>
    </Screen>
  );
}
