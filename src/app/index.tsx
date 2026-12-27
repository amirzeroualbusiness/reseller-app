import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { router } from 'expo-router';
import { isoDay, isSold, money, profit, shop, showDay, soldIn, total } from '../lib/calc';
import { useStore } from '../lib/store';
import { Btn, Choice, Field, Pic, Screen, Txt, useColors } from '../lib/ui';

export default function Home() {
  const { items, failed, refresh, T, lang } = useStore(), c = useColors();
  const [tab, setTab] = useState<'stock' | 'sold'>('stock'), [q, setQ] = useState(''), [pulling, setPulling] = useState(false);
  const all = items ?? [], day = isoDay(), month = soldIn(all, day.slice(0, 7)), stock = all.filter((i) => !isSold(i));
  const list = useMemo(() => {
    const w = q.trim().toLowerCase();
    const l = all.filter((i) => isSold(i) === (tab === 'sold') && `${i.name} ${i.place}`.toLowerCase().includes(w));
    return tab === 'sold' ? l.sort((a, b) => (b.sold_on ?? '').localeCompare(a.sold_on ?? '')) : l;
  }, [items, tab, q]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen tabs scroll={false} title={T('Beneficio este mes', 'Profit this month')} big={items ? money(total(month, profit), lang) : '…'}
      sub={`${T('Hoy', 'Today')}: ${money(total(soldIn(all, day), profit), lang)}. ${T('Ventas del mes', 'Sales this month')}: ${month.length}`}
      foot={<Btn title={T('Añadir artículo', 'Add item')} disabled={!items} onPress={() => router.push('/edit')} />}>
      <FlatList data={list} keyExtractor={(i) => i.id} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18 }}
        refreshing={pulling} onRefresh={async () => { setPulling(true); await refresh(); setPulling(false); }}
        ListHeaderComponent={<View style={{ gap: 14, paddingBottom: 8 }}>
          {failed ? <View><Txt bad>{T('No se pudieron cargar los datos.', 'Your data could not be loaded.')}</Txt><Btn kind="text" title={T('Reintentar', 'Try again')} onPress={() => void refresh()} /></View> : null}
          <Txt dim>{T('Por vender', 'To sell')}: {stock.length}. {T('Dinero en artículos', 'Money in items')}: {money(total(stock, (i) => i.paid_cents), lang)}</Txt>
          <Choice label={T('Mostrar', 'Show')} value={tab} onChange={setTab} options={[['stock', T('En venta', 'For sale')], ['sold', T('Vendidos', 'Sold')]]} />
          <Field label={T('Buscar', 'Search')} value={q} onChangeText={setQ} placeholder={T('Nombre o caja', 'Name or box')} />
        </View>}
        ListEmptyComponent={items ? <Txt dim center>{q ? T('Nada encontrado.', 'Nothing found.') : tab === 'sold' ? T('Todavía no hay ventas.', 'No sales yet.') : T('Añade tu primer artículo.', 'Add your first item.')}</Txt> : failed ? undefined : <ActivityIndicator />}
        renderItem={({ item: i }) => (
          <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/item', params: { id: i.id } })} style={{ flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 9, borderBottomWidth: 1, borderColor: c.line }}>
            <Pic item={i} />
            <View style={{ flex: 1 }}><Txt bold>{i.name}</Txt><Txt size={14} dim>{i.sold_on ? `${shop(i.platform, T)}, ${showDay(i.sold_on)}` : i.place || T('Sin lugar', 'No place')}</Txt></View>
            <View style={{ alignItems: 'flex-end' }}><Txt bold bad={isSold(i) && profit(i) < 0}>{money(isSold(i) ? profit(i) : i.paid_cents, lang)}</Txt><Txt size={14} dim>{isSold(i) ? T('beneficio', 'profit') : T('pagado', 'paid')}</Txt></View>
          </Pressable>
        )} />
    </Screen>
  );
}
