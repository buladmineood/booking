// Времето: лятно часово време, празници и свободни часове.
import { expect, test } from 'vitest';
import { chasoveZa, chistiChasove, dataNa, imaMyasto, praznikNa, svobodni, velikden, vMs } from '../src/chasove.js';
import { chistTelefon } from '../src/nachini.js';
import { NACHALNI } from '../src/pravila.js';

const pravila = { grafik: NACHALNI.grafik, izklyucheniya: new Map(), spazvaPraznitsi: true };
const S = { minuti: 30, pauza: 0, stapka: 30, naiRano: 0, naiKasno: Infinity, zaeti: [], mesta: 1, pravila };

test('българският час следва лятното време', () => {
  expect(new Date(vMs('2027-01-04', '08:00')).toISOString()).toBe('2027-01-04T06:00:00.000Z');
  expect(new Date(vMs('2027-07-05', '08:00')).toISOString()).toBe('2027-07-05T05:00:00.000Z');
  expect(new Date(vMs('2027-03-28', '08:00')).toISOString()).toBe('2027-03-28T05:00:00.000Z'); // денят на смяната
  expect(dataNa(Date.UTC(2027, 0, 4, 22, 30))).toBe('2027-01-05');
});
test('Великден и почивните дни след празник', () => {
  expect([2025, 2026, 2027, 2028].map(velikden)).toEqual(['2025-04-20', '2026-04-12', '2027-05-02', '2028-04-16']);
  expect(praznikNa('2027-04-30')).toBe('Разпети петък');
  expect(praznikNa('2026-12-28')).toContain('Почивен ден'); // 26 декември 2026 е събота
  expect(praznikNa('2027-05-04')).toContain('Почивен ден'); // 1 май е събота, а 3 май е Велики понеделник
  expect(praznikNa('2027-12-27')).toContain('Почивен ден');
  expect(praznikNa('2027-12-28')).toContain('Почивен ден'); // 25 и 26 декември са събота и неделя
  expect(praznikNa('2027-01-04')).toBeNull();
});
test('работно време, празник и изключение', () => {
  expect(svobodni({ ...S, ot: '2027-01-04', do: '2027-01-04' })).toHaveLength(20);
  expect(svobodni({ ...S, ot: '2027-01-09', do: '2027-01-10' })).toHaveLength(10); // събота до 14:00, неделя почивка
  expect(chasoveZa('2027-01-01', pravila)).toEqual([]);
  expect(chasoveZa('2027-01-01', { ...pravila, izklyucheniya: new Map([['2027-01-01', { chasove: [['10:00', '11:00']] }]]) })).toEqual([['10:00', '11:00']]);
});
test('заетият час и паузата след него не се предлагат', () => {
  const a = vMs('2027-01-04', '10:00'), zaeti = [{ ot: a, do: a + 40 * 60_000 }], r = svobodni({ ...S, zaeti, pauza: 10, ot: '2027-01-04', do: '2027-01-04' });
  expect(r).not.toContain(a);
  expect(r).not.toContain(a + 30 * 60_000);
  expect(r).not.toContain(a - 30 * 60_000); // паузата на предишния стига до 10:10
  expect(r).toContain(a + 60 * 60_000);
});
test('две срещи една след друга заемат едно от двете места', () => {
  const z = [{ ot: 0, do: 30 }, { ot: 30, do: 60 }];
  expect(imaMyasto(0, 60, z, 2)).toBe(true);
  expect(imaMyasto(0, 60, z, 1)).toBe(false);
  expect(imaMyasto(0, 60, [...z, { ot: 20, do: 40 }], 2)).toBe(false);
  expect(imaMyasto(60, 90, z, 1)).toBe(true);
});
test('сгрешени часове се отказват', () => {
  expect(chistiChasove([['13:00', '18:00'], ['08:00', '12:00']])).toEqual([['08:00', '12:00'], ['13:00', '18:00']]);
  for (const x of [[['10:00', '09:00']], [['08:00', '12:00'], ['11:00', '13:00']], [['8:00', '12:00']], 'x', [null]]) expect(chistiChasove(x)).toBeNull();
});
test('телефони', () => {
  expect(chistTelefon('0888 123 456', 'bg')).toBe('+359888123456');
  expect(chistTelefon('00359 888 123 456', 'bg')).toBe('+359888123456');
  expect(chistTelefon('+49 (151) 234-56789', 'chuzhbina')).toBe('+4915123456789');
  expect(chistTelefon('0151 23456789', 'chuzhbina')).toBeNull(); // без код на държавата
  expect(chistTelefon('абв', 'bg')).toBeNull();
});
