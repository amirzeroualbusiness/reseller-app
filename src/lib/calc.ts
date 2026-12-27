export type Platform = 'wallapop' | 'vinted' | 'other';
export type Category = 'ropa' | 'zapatos' | 'movil' | 'casa' | 'bolso' | 'otro';
export type Item = {
  id: string; name: string; category: Category; paid_cents: number; bought_from: string; place: string;
  bought_on: string; photo_path: string | null; sold_on: string | null; platform: Platform | null;
  sale_cents: number | null; fee_cents: number | null; ship_cents: number | null;
};

/** Reads "12,50", "1.250", "1.250,50" or "1,250.50" as cents. Returns null when it is not a valid amount. */
export function toCents(text: string): number | null {
  const s = text.replace(/[\s€]/g, '');
  if (!/^\d[\d.,]*$/.test(s)) return null;
  const m = s.match(/^(.*?)(?:[.,](\d{1,2}))?$/);
  const whole = m?.[1] ?? '';
  if (!/^\d+$/.test(whole) && !/^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(whole)) return null;
  const cents = Number(whole.replace(/[.,]/g, '')) * 100 + Number((m?.[2] ?? '').padEnd(2, '0'));
  return cents <= 10_000_000 ? cents : null;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** Local calendar day, never UTC, so a sale at 00:30 lands on the right day. */
export const isoDay = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const showDay = (iso: string) => iso.split('-').reverse().join('/');
export function parseDay(text: string): string | null {
  const m = text.trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (!m) return null;
  const d = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]));
  if (d.getMonth() !== Number(m[2]) - 1 || Number(m[3]) < 2000) return null;
  return isoDay(d);
}

export const isSold = (i: Item) => i.sold_on !== null;
export const profit = (i: Item) => (i.sale_cents ?? 0) - (i.fee_cents ?? 0) - (i.ship_cents ?? 0) - i.paid_cents;
export const total = (items: Item[], f: (i: Item) => number) => items.reduce((a, i) => a + f(i), 0);
export const soldIn = (items: Item[], prefix: string) => items.filter((i) => i.sold_on?.startsWith(prefix));

export function money(cents: number, lang: string): string {
  const [w, c] = (Math.abs(cents) / 100).toFixed(2).split('.');
  const en = lang === 'en';
  const whole = (w ?? '').replace(/\B(?=(\d{3})+$)/g, en ? ',' : '.');
  const n = whole + (c === '00' ? '' : (en ? '.' : ',') + c);
  return (cents < 0 ? '−' : '') + (en ? `€${n}` : `${n} €`);
}

/** Spreadsheet text. Cells that could run as a formula are neutralised. */
export function toCsv(items: Item[], head: string[]): string {
  const cell = (s: string) => {
    const v = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return /[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  };
  const n = (c: number | null) => ((c ?? 0) / 100).toFixed(2).replace('.', ',');
  const rows = items.map((i) => [
    showDay(i.sold_on ?? ''), cell(i.name), i.platform ?? '', showDay(i.bought_on),
    n(i.paid_cents), n(i.sale_cents), n(i.fee_cents), n(i.ship_cents), n(profit(i)),
  ]);
  return [head, ...rows].map((r) => r.join(';')).join('\r\n');
}
export const shop = (p: Platform | null, T: (es: string, en: string) => string) =>
  p === 'vinted' ? 'Vinted' : p === 'wallapop' ? 'Wallapop' : T('Otro', 'Other');
