import { test } from 'node:test';
import assert from 'node:assert/strict';
import { money, parseDay, profit, toCents, toCsv, isoDay, type Item } from '../src/lib/calc.ts';
const item: Item = { id: '1', name: '=HYPERLINK("x")', category: 'ropa', paid_cents: 1250, bought_from: '', place: '', bought_on: '2026-12-01', photo_path: null, sold_on: '2026-12-27', platform: 'vinted', sale_cents: 4000, fee_cents: 0, ship_cents: 200 };
test('amounts', () => {
  const ok: [string, number][] = [['12,50', 1250], ['12.5', 1250], ['1.250', 125000], ['1.250,50', 125050], ['1,250.50', 125050], ['0', 0], [' 7 € ', 700], ['0,29', 29], ['1.234.567', NaN]];
  for (const [t, c] of ok) assert.equal(toCents(t), Number.isNaN(c) ? null : c, t);
  for (const t of ['', 'abc', '-5', '12,5,5', '1e5', ',5', '1.25.500']) assert.equal(toCents(t), null, t);
});
test('profit and money', () => {
  assert.equal(profit(item), 2550);
  assert.equal(money(2550, 'es'), '25,50 €'); assert.equal(money(-125000, 'es'), '−1.250 €'); assert.equal(money(123456700, 'en'), '€1,234,567');
});
test('days', () => {
  assert.equal(parseDay('27/12/2026'), '2026-12-27'); assert.equal(parseDay('31/02/2026'), null); assert.equal(parseDay('1-1-1990'), null);
  assert.equal(isoDay(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
});
test('spreadsheet export cannot run formulas', () => {
  assert.match(toCsv([item], ['h']), /"'=HYPERLINK\(""x""\)"/);
});
