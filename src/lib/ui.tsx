import { useState, type ReactNode } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, useColorScheme, View, type TextInputProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, usePathname, type Href } from 'expo-router';
import { useStore } from './store';
import type { Category, Item } from './calc';

const light = { wall: '#1B45F0', bg: '#FFFFFF', ink: '#141B33', dim: '#565D76', line: '#D5D9E8', soft: '#F1F3FB', blue: '#1B45F0', on: '#FFFFFF', bad: '#B3201C' };
const dark: typeof light = { wall: '#0B1C66', bg: '#10131F', ink: '#EEF1FF', dim: '#A9B0C9', line: '#3A4260', soft: '#1B2033', blue: '#9DB1FF', on: '#0B1440', bad: '#FF9D94' };
export const TAG = '#D6F34C', ONTAG = '#141B33';
export const useColors = () => (useColorScheme() === 'dark' ? dark : light);

export function Txt({ children, size = 16, bold, dim, bad, color, center }: { children: ReactNode; size?: number; bold?: boolean; dim?: boolean; bad?: boolean; color?: string; center?: boolean }) {
  const c = useColors();
  return <Text style={{ fontSize: size, lineHeight: size * (size > 24 ? 1.15 : 1.4), fontWeight: bold ? '700' : '400', color: color ?? (bad ? c.bad : dim ? c.dim : c.ink), textAlign: center ? 'center' : undefined, flexShrink: 1 }}>{children}</Text>;
}
export function Btn({ title, onPress, kind = 'main', busy, disabled }: { title: string; onPress: () => void; kind?: 'main' | 'text' | 'danger'; busy?: boolean; disabled?: boolean }) {
  const c = useColors(), main = kind === 'main';
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => ({ minHeight: main ? 52 : 44, borderRadius: 16, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: main ? c.blue : 'transparent', opacity: disabled ? 0.5 : pressed ? 0.8 : 1 })}>
      {busy ? <ActivityIndicator color={main ? c.on : c.blue} /> : <Text style={{ fontSize: 16, fontWeight: '700', color: main ? c.on : kind === 'danger' ? c.bad : c.blue }}>{title}</Text>}
    </Pressable>
  );
}
/** Deleting needs a second tap, so nothing is lost by accident. */
export function Confirm({ title, sure, onPress, busy }: { title: string; sure: string; onPress: () => void; busy?: boolean }) {
  const [asked, setAsked] = useState(false);
  const { T } = useStore();
  if (!asked) return <Btn kind="danger" title={title} onPress={() => setAsked(true)} />;
  return <View style={{ gap: 4 }}><Btn kind="danger" title={sure} busy={busy} onPress={onPress} /><Btn kind="text" title={T('Cancelar', 'Cancel')} onPress={() => setAsked(false)} /></View>;
}
export function Field({ label, hint, ...p }: TextInputProps & { label: string; hint?: string }) {
  const c = useColors();
  return (
    <View style={{ gap: 4 }}>
      <Txt size={14} dim>{label}</Txt>
      <TextInput accessibilityLabel={label} placeholderTextColor={c.dim} {...p}
        style={{ minHeight: 48, borderWidth: 1, borderColor: c.line, borderRadius: 10, paddingHorizontal: 12, fontSize: 16, color: c.ink, backgroundColor: c.bg }} />
      {hint ? <Txt size={14} bad>{hint}</Txt> : null}
    </View>
  );
}
export function Choice<K extends string>({ label, options, value, onChange }: { label: string; options: [K, string][]; value: K; onChange: (k: K) => void }) {
  const c = useColors();
  return (
    <View style={{ gap: 6 }}>
      <Txt size={14} dim>{label}</Txt>
      <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {options.map(([k, t]) => (
          <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: k === value }} onPress={() => onChange(k)}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 14, borderRadius: 12, borderWidth: 1, borderColor: k === value ? c.blue : c.line, backgroundColor: k === value ? c.blue : c.bg }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: k === value ? c.on : c.ink }}>{t}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
export const back = () => (router.canGoBack() ? router.back() : router.replace('/'));

export function Screen({ title, big, sub, onBack, foot, tabs, children, scroll = true }: { title: string; big?: string; sub?: string; onBack?: boolean; foot?: ReactNode; tabs?: boolean; children: ReactNode; scroll?: boolean }) {
  const c = useColors(), edge = useSafeAreaInsets(), { T } = useStore();
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={{ backgroundColor: c.wall, paddingTop: edge.top + 10, paddingBottom: 14, paddingHorizontal: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44 }}>
          {onBack ? <Pressable accessibilityRole="button" accessibilityLabel={T('Volver', 'Back')} onPress={back} style={{ width: 44, height: 44, marginLeft: -14, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontSize: 30, lineHeight: 34 }}>‹</Text></Pressable> : null}
          <Text accessibilityRole="header" numberOfLines={2} style={{ color: '#fff', fontSize: 21, fontWeight: '800', flex: 1 }}>{title}</Text>
        </View>
        {big ? <View style={{ alignSelf: 'flex-start', backgroundColor: TAG, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6, marginVertical: 6 }}><Text adjustsFontSizeToFit numberOfLines={1} style={{ color: ONTAG, fontSize: 42, fontWeight: '800' }}>{big}</Text></View> : null}
        {sub ? <Text style={{ color: '#fff', fontSize: 16 }}>{sub}</Text> : null}
      </View>
      {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 18, gap: 16 }}>{children}</ScrollView> : <View style={{ flex: 1 }}>{children}</View>}
      {foot ? <View style={{ paddingHorizontal: 18, paddingTop: 12, paddingBottom: tabs ? 12 : edge.bottom + 14, gap: 6, borderTopWidth: 1, borderColor: c.line }}>{foot}</View> : null}
      {tabs ? <Tabs /> : null}
    </KeyboardAvoidingView>
  );
}
function Tabs() {
  const c = useColors(), edge = useSafeAreaInsets(), path = usePathname(), { T } = useStore();
  const list: [Href & string, string][] = [['/', T('Artículos', 'Items')], ['/report', T('Informe', 'Report')], ['/more', T('Más', 'More')]];
  return (
    <View accessibilityRole="tablist" style={{ flexDirection: 'row', borderTopWidth: 1, borderColor: c.line, paddingHorizontal: 8, paddingTop: 4, paddingBottom: Math.max(edge.bottom, 8) }}>
      {list.map(([h, t]) => (
        <Pressable key={h} accessibilityRole="tab" accessibilityState={{ selected: path === h }} onPress={() => { if (path !== h) router.replace(h); }}
          style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: path === h ? c.soft : 'transparent' }}>
          <Text style={{ fontSize: 14, fontWeight: path === h ? '700' : '500', color: path === h ? c.blue : c.dim }}>{t}</Text>
        </Pressable>
      ))}
    </View>
  );
}
const COLORS: Record<Category, string> = { ropa: '#FF8A5C', zapatos: '#FF5A7A', movil: '#7FE0E8', casa: '#FFD23F', bolso: '#C79BEE', otro: '#B9C2E0' };
export function Pic({ item, uri, size = 56 }: { item: Pick<Item, 'name' | 'category' | 'photo_path'>; uri?: string | null; size?: number }) {
  const { photos } = useStore(), src = uri ?? (item.photo_path ? photos[item.photo_path] : undefined);
  const box = { width: size, height: size, borderRadius: 12 };
  if (src) return <Image source={{ uri: src }} style={box} accessibilityIgnoresInvertColors />;
  return <View style={{ ...box, backgroundColor: COLORS[item.category], alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: size * 0.42, fontWeight: '800', color: ONTAG }}>{(item.name.trim()[0] ?? '?').toUpperCase()}</Text></View>;
}
export function Rows({ data }: { data: [string, string][] }) {
  const c = useColors();
  return <View>{data.map(([a, b]) => <View key={a} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 10, borderBottomWidth: 1, borderColor: c.line }}><Txt dim>{a}</Txt><Txt bold>{b}</Txt></View>)}</View>;
}
export function Result({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  const c = useColors();
  return <View style={{ backgroundColor: bad ? c.soft : TAG, borderRadius: 16, padding: 16 }}><Txt color={bad ? c.ink : ONTAG}>{label}</Txt><Txt size={32} bold color={bad ? c.bad : ONTAG}>{value}</Txt></View>;
}
