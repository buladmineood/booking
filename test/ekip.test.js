// Екипът: достъп, видове, работно време, ръчно записване, писма и Google Meet.
import { env } from 'cloudflare:test';
import { afterEach, expect, test, vi } from 'vitest';
import { dataNa, plyusDni, denOtSedmitsata, praznikNa } from '../src/chasove.js';
import * as pisma from '../src/pisma.js';
import { brauzar, budilnik, danni, gost, sreda, svobodni } from './pomosht.js';
const PRIMER = env.PRIMER;
afterEach(() => { vi.restoreAllMocks(); env.PRIMER = PRIMER; });
const ADMINI = 'maria@firma.example.com';
async function ekip() { env.ADMINI = ADMINI; const x = brauzar(); await x.vlez('?kato=operator'); return x; }
/** Първият работен ден след поне `sled` дни. */
function delnik(sled) { let d = plyusDni(dataNa(Date.now()), sled); while (denOtSedmitsata(d) > 5 || praznikNa(d)) d = plyusDni(d, 1); return d; }
const VID = { ime: 'Среща за фирма', opisanie: '', tsena: '50 €', usloviya: 'Носете документите.', minuti: 60, pauza: 15, stapka: 30, predizvestie: 24, napred: 30, otkazDo: 24, nachini: ['telefon', 'meet'], potvarzhdenie: true, aktiven: true, grafik: { 1: [['10:00', '12:00']], 2: [['10:00', '12:00']], 3: [['10:00', '12:00']], 4: [['10:00', '12:00']], 5: [['10:00', '12:00']] } };

test('без код от телефона се иска код от имейла', async () => {
  env.ADMINI = ADMINI;
  const x = brauzar(); await x.vlez('?kato=operator&bezkod');
  expect((await x.api('operator/az')).x).toMatchObject({ rolya: 'upravitel', kod: true });
  expect(await x.api('operator/nastroyki')).toMatchObject({ status: 401, x: { kod: true } });
  let k; const s = await sreda();
  expect((await x.api('operator/kod', {})).status).toBe(200);
  k = /Код за вход: (\d{6})/.exec(s.pisma[0].zaglavie)[1];
  expect(s.pisma[0].do).toBe(ADMINI);
  expect((await x.api('operator/proverikod', { kod: k === '000000' ? '000001' : '000000' })).status).toBe(422);
  expect((await x.api('operator/proverikod', { kod: k })).status).toBe(200);
  expect((await x.api('operator/nastroyki')).status).toBe(200);
  k = (await danni().novKod(x.b.get('__Host-booking_sesiya'), 'primer-ekip')).kod;
  const lozh = k === '000000' ? '000001' : '000000';
  for (let i = 0; i < 5; i++) await danni().proveriKod(x.b.get('__Host-booking_sesiya'), lozh);
  expect(await danni().proveriKod(x.b.get('__Host-booking_sesiya'), k)).toMatchObject({ status: 410 }); // след пет опита и верният не важи
});
test('нов вид със собствени часове, който чака потвърждение', async () => {
  const x = await ekip();
  expect((await x.api('operator/vid', { ...VID, nachini: [] })).status).toBe(422);
  expect((await x.api('operator/vid', { ...VID, minuti: 0 })).status).toBe(422);
  expect((await x.api('operator/vid', VID)).status).toBe(200);
  const vid = (await x.api('nachalo')).x.vidove.at(-1);
  expect(vid).toMatchObject({ ime: 'Среща за фирма', minuti: 60, tsena: '50 €' });
  const ch = await svobodni(x, vid.id), chasa = new Set(ch.map((c) => new Date(c).toLocaleTimeString('bg-BG', { timeZone: 'Europe/Sofia', hour: '2-digit', minute: '2-digit' }).slice(0, 5)));
  expect([...chasa].sort()).toEqual(['10:00', '10:30', '11:00']);
  const g = gost({ vid: vid.id, nachalo: ch[0] }), { x: r } = await brauzar().api('rezerviray', g);
  expect(r.sastoyanie).toBe('chaka');
  const { x: n } = await x.api('operator/tarsi', { chakat: true }), id = n.rezervatsii.find((y) => y.imeyl === g.imeyl).id;
  expect((await x.api('operator/potvardi', { id })).status).toBe(200);
  expect((await x.api('moya', { klyuch: r.klyuch })).x.sastoyanie).toBe('potvardena');
  expect((await x.api('operator/potvardi', { id })).status).toBe(409);
});
test('почивен ден затваря часовете и казва колко са засегнати', async () => {
  const x = await ekip(), d = delnik(9), ch = (await x.api(`svobodni?vid=1&ot=${d}&do=${d}`)).x.chasove;
  await x.api('rezerviray', gost({ nachalo: ch[0], imeyl: 'pochiven@example.com' }));
  expect((await x.api('operator/izklyuchenie', { ot: d, do: d, chasove: [], belezhka: 'Отпуск' })).x).toEqual({ ok: true, izvan: 1 });
  expect((await x.api(`svobodni?vid=1&ot=${d}&do=${d}`)).x.chasove).toEqual([]);
  await x.api('operator/mahniizklyuchenie', { data: d });
  expect((await x.api(`svobodni?vid=1&ot=${d}&do=${d}`)).x.chasove).toHaveLength(ch.length - 1);
  expect((await x.api('operator/izklyuchenie', { ot: d, chasove: [['12:00', '10:00']] })).status).toBe(422);
});
test('екипът записва, премества и отказва вместо клиента', async () => {
  const x = await ekip(), d = delnik(12), t = { vid: 1, kade: 'bg', nachin: 'telefon', ime: 'Клиент По телефона', imeyl: '', telefon: '0888999888', data: d, chas: '15:00' };
  const { status, x: r } = await x.api('operator/nova', t);
  expect(status).toBe(200);
  expect((await x.api('operator/nova', t)).status).toBe(409);
  expect(await x.api('operator/nova', { ...t, chas: '20:00' })).toMatchObject({ status: 409, x: { izvan: true } });
  expect((await x.api('operator/nova', { ...t, chas: '20:00', izvan: true })).status).toBe(200);
  expect((await x.api('operator/premesti', { id: r.id, data: d, chas: '16:00' })).status).toBe(200);
  const { x: e } = await x.api('operator/edna', { id: r.id });
  expect(e.hod.map((z) => z.kakvo).some((k) => k.includes('16:00'))).toBe(true);
  expect((await x.api('operator/tarsi', { q: 'клиент по' })).x.rezervatsii.length).toBeGreaterThan(0);
  expect((await x.api('operator/tarsi', { q: '0888999888' })).x.rezervatsii.length).toBe(2);
  expect((await x.api('operator/ishod', { id: r.id, ishod: 'izpalnena' })).status).toBe(409); // още не е започнала
  expect((await x.api('operator/otkazhi', { id: r.id, prichina: 'Болест' })).status).toBe(200);
});
test('операторът не може да пипа екипа и настройките', async () => {
  const u = await ekip();
  await u.api('operator/ekip', { imeyl: 'elena@example.com' });
  const t = await danni().novaSesiya({ profil: 'o', imeyl: 'elena@example.com', ime: 'Оператор', sKod: true }), x = brauzar();
  x.b.set('__Host-booking_sesiya', t);
  const { x: n } = await x.api('operator/nastroyki');
  expect(n.ekip).toBeUndefined();
  expect(JSON.stringify(n)).not.toContain('"klyuch"');
  for (const d of ['nastroyki', 'ekip', 'izvadi', 'izklyuchigoogle']) expect((await x.api(`operator/${d}`, { imeyl: 'a@b.bg' })).status).toBe(403);
  await u.api('operator/izvadi', { imeyl: 'elena@example.com' });
  expect((await x.api('operator/nastroyki')).status).toBe(404);
});
test('изтрит вид изчезва, а записаните по него остават', async () => {
  const x = await ekip(), k = brauzar();
  await x.api('operator/vid', { ...VID, potvarzhdenie: false, otkazDo: 48 });
  const { id } = (await x.api('nachalo')).x.vidove.at(-1), ch = await svobodni(x, id);
  const { x: r } = await k.api('rezerviray', gost({ vid: id, nachalo: ch.at(-1) }));
  const sledZapis = await svobodni(x, id);
  expect((await x.api('operator/nastroyki')).x.vidove.find((v) => v.id === id).predstoyat).toBe(1);
  expect((await k.api('operator/iztriyvid', { id })).status).toBe(401);
  expect((await x.api('operator/iztriyvid', { id })).status).toBe(200);
  for (const v of [(await x.api('nachalo')).x.vidove, (await x.api('operator/nastroyki')).x.vidove]) expect(v.some((y) => y.id === id)).toBe(false);
  expect((await k.api('rezerviray', gost({ vid: id, nachalo: sledZapis[0] }))).status).toBe(404);
  expect((await x.api('operator/vid', { ...VID, id })).status).toBe(404);
  expect((await x.api('operator/iztriyvid', { id })).status).toBe(404);
  expect((await x.api('operator/nova', { vid: id, kade: 'bg', nachin: 'telefon', ime: 'А', telefon: '0888999888', data: delnik(12), chas: '10:00' })).status).toBe(422);
  const { x: m } = await k.api('moya', { klyuch: r.klyuch });
  expect(m.nachalo - m.srok).toBe(48 * 3_600_000); // срокът на вида още важи
  expect((await k.api('moya/premesti', { klyuch: r.klyuch, nachalo: sledZapis[0] })).status).toBe(200);
  await x.api('operator/vid', VID); // без резервации се маха веднага
  const prazen = (await x.api('nachalo')).x.vidove.at(-1).id;
  expect((await x.api('operator/iztriyvid', { id: prazen })).status).toBe(200);
});
test('известията стигат до всеки от екипа, без този, който е записал', async () => {
  const x = await ekip(), ch = await svobodni(x), s = await sreda();
  await x.api('operator/ekip', { imeyl: 'operator@example.com' });
  await budilnik(); s.pisma.length = 0;
  const { x: r } = await brauzar().api('rezerviray', gost({ nachalo: ch[80] }));
  await budilnik();
  const nova = s.pisma.find((p) => p.zaglavie.startsWith('Нова резервация'));
  expect(nova.vsichki).toEqual(['booking@buladmin.eu', ADMINI, 'operator@example.com']);
  expect(s.pisma.find((p) => p.zaglavie.startsWith('Часът ви')).vsichki).toHaveLength(1);
  s.pisma.length = 0;
  expect((await x.api('operator/nova', { vid: 1, kade: 'bg', nachin: 'telefon', ime: 'От екипа', imeyl: '', telefon: '0888999888', data: delnik(15), chas: '20:30', izvan: true })).status).toBe(200);
  await budilnik();
  expect(s.pisma).toHaveLength(1);
  expect(s.pisma[0].vsichki).toEqual(['booking@buladmin.eu', 'operator@example.com']);
  expect(s.pisma[0].html).toContain('Мария Петрова записа час вместо клиента');
  await x.api('operator/izvadi', { imeyl: 'operator@example.com' }); s.pisma.length = 0;
  await brauzar().api('moya/otkazhi', { klyuch: r.klyuch }); await budilnik();
  expect(s.pisma.find((p) => p.zaglavie.startsWith('Отказан час')).vsichki).not.toContain('operator@example.com');
});
test('писмата: до клиента с календар и връзка за Meet, и до екипа', async () => {
  const x = brauzar(), ch = await svobodni(x), s = await sreda();
  await budilnik(); s.pisma.length = 0;
  await danni().svarzhiGoogle('traen');
  const a = gost({ nachalo: ch[60], kade: 'chuzhbina', nachin: 'meet', telefon: '', zona: 'America/New_York', ime: 'Ана <b>', belezhka: '<script>' });
  expect((await x.api('rezerviray', a)).status).toBe(422);
  const { x: r } = await x.api('rezerviray', { ...a, ime: 'Ана' });
  await budilnik();
  const [k, e] = s.pisma;
  expect(k).toMatchObject({ do: a.imeyl, ot: 'https://graph.microsoft.com/v1.0/users/booking%40buladmin.eu/sendMail' });
  expect(k.zaglavie).toContain('Часът ви е запазен');
  expect(k.html).toContain('https://meet.google.com/abc-defg-hij');
  expect(k.html).toContain('America/New_York');
  expect(k.html).toContain(`https://booking.test/rezervatsiya/#${r.klyuch}`);
  const f = new TextDecoder().decode(Uint8Array.from(atob(k.prilozhenie.contentBytes), (c) => c.charCodeAt(0)));
  expect(f).toContain('BEGIN:VEVENT');
  expect(f.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  expect(e.do).toBe('booking@buladmin.eu');
  expect(e.html).not.toContain('<script>');
  expect((await x.api('moya', { klyuch: r.klyuch })).x.vrazka).toBe('https://meet.google.com/abc-defg-hij');
  s.pisma.length = 0;
  await x.api('moya/otkazhi', { klyuch: r.klyuch });
  await budilnik();
  expect(s.pisma.map((p) => p.zaglavie.split(':')[0])).toEqual(['Часът ви е отказан', 'Отказан час']);
  expect(s.stai).toBe(1);
  expect(s.dostap).toBe('RESTRICTED');
});
test('акаунт без право да ограничава достъпа пак получава стая', async () => {
  const x = brauzar(), ch = await svobodni(x), s = await sreda();
  s.bezOgranichenie = true;
  await danni().svarzhiGoogle('traen');
  const { x: r } = await x.api('rezerviray', gost({ nachalo: ch[70], nachin: 'meet' }));
  await budilnik();
  expect(s.stai).toBe(2);
  expect(s.dostap).toBeUndefined();
  expect((await x.api('moya', { klyuch: r.klyuch })).x.vrazka).toBe('https://meet.google.com/abc-defg-hij');
});
test('без Google писмото тръгва, а екипът слага връзката на ръка', async () => {
  const x = brauzar(), ch = await svobodni(x), u = await ekip(), s = await sreda({ meet: 400 });
  await danni().svarzhiGoogle('iztekal'); await budilnik(); s.pisma.length = 0;
  const a = gost({ nachalo: ch[62], nachin: 'meet' }), { x: r } = await x.api('rezerviray', a);
  await budilnik();
  expect(s.pisma[0].html).toContain('в отделно писмо');
  expect(s.pisma[1].html).toContain('Няма връзка за Google Meet');
  expect((await u.api('operator/nastroyki')).x.google.greshka).toContain('Свържете акаунта отново');
  const { id } = (await u.api('operator/tarsi', { q: a.imeyl })).x.rezervatsii[0];
  expect((await u.api('operator/vrazka', { id, vrazka: 'https://zlo.test/x' })).status).toBe(422);
  expect((await u.api('operator/vrazka', { id, vrazka: 'https://meet.google.com/aaa-bbbb-ccc' })).status).toBe(200);
  await budilnik();
  expect(s.pisma.at(-1).html).toContain('https://meet.google.com/aaa-bbbb-ccc');
  expect((await x.api('moya', { klyuch: r.klyuch })).x.vrazka).toContain('aaa-bbbb-ccc');
  await u.api('operator/izklyuchigoogle', {});
});
test('отказана поща: писмото остава в опашката и тръгва после', async () => {
  const x = brauzar(), ch = await svobodni(x), s = await sreda({ poshta: 403 });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const a = gost({ nachalo: ch[64] });
  await x.api('rezerviray', a);
  await budilnik();
  expect(s.pisma).toEqual([]);
  s.poshta = 202;
  const sega = Date.now(); vi.spyOn(Date, 'now').mockReturnValue(sega + 60_000);
  await budilnik();
  expect(s.pisma.filter((p) => p.do === a.imeyl)).toHaveLength(1);
});
test('напомнянето тръгва веднъж, ден по-рано', async () => {
  const x = brauzar(), ch = await svobodni(x), s = await sreda(), a = gost({ nachalo: ch[66] });
  await x.api('rezerviray', a); await budilnik();
  const moite = () => s.pisma.filter((p) => p.do === a.imeyl && p.zaglavie.startsWith('Напомняне'));
  expect(moite()).toHaveLength(0);
  const chas = vi.spyOn(Date, 'now').mockReturnValue(ch[66] - 23 * 3_600_000);
  await budilnik(); chas.mockReturnValue(ch[66] - 22 * 3_600_000); await budilnik();
  expect(moite()).toHaveLength(1);
});
test('справката за длъжностното лице и чистенето след срока', async () => {
  const x = brauzar(), ch = await svobodni(x), a = gost({ nachalo: ch[70] });
  await x.api('rezerviray', a);
  expect(await danni().obrabotvane({ profil: 'nyama', imeyl: a.imeyl })).toMatchObject({ nameren: true, danni: [{ redove: expect.arrayContaining([['Телефон', '+359888123456']]) }] });
  await sreda();
  vi.spyOn(Date, 'now').mockReturnValue(ch[70] + 400 * 86_400_000);
  await budilnik();
  expect((await danni().obrabotvane({ profil: 'nyama', imeyl: a.imeyl })).nameren).toBe(false);
});
test('всички писма се съставят', () => {
  const r = { id: 'a'.repeat(32), n: 1, vidIme: 'Вид', usloviya: 'Едно\nДве', nachalo: Date.UTC(2027, 0, 4, 8), kray: Date.UTC(2027, 0, 4, 9), kade: 'bg', nachin: 'telefon', zona: 'Europe/Sofia', ime: 'Иван', imeyl: 'i@example.com', telefon: '+359888', belezhka: '', prichina: '', vrazka: '', versiya: 0, promenena: 0 };
  for (const [pismo, sastoyanie] of [['poluchena', 'chaka'], ['potvardena', 'potvardena'], ['premestena', 'potvardena'], ['otkazana', 'otkazana'], ['napomnyane', 'potvardena'], ['vrazka', 'potvardena'], ['ekip_nova', 'chaka'], ['ekip_premestena', 'potvardena'], ['ekip_otkazana', 'otkazana']]) {
    const { zaglavie, html } = pisma.sastavi(env, pismo, { ...r, sastoyanie }, { klyuch: 'k', srok: Date.now() + 1e9, ot: r.nachalo - 3_600_000, otNas: true });
    expect(zaglavie).toContain('понеделник, 4 януари 2027 г., 10:00');
    expect(html).not.toMatch(/undefined|null|NaN|\[object/);
  }
});
