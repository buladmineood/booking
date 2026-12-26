// Записване, промяна и отказ от човека, с и без профил.
import { env } from 'cloudflare:test';
import { afterEach, expect, test, vi } from 'vitest';
import { b64url } from '../src/obshti.js';
import { brauzar, gost, svobodni } from './pomosht.js';
afterEach(() => vi.restoreAllMocks());

test('гост записва час, а същият час не се дава на друг', async () => {
  const x = brauzar(), [nachalo] = await svobodni(x), a = gost({ nachalo });
  const r = await x.api('rezerviray', a);
  expect(r).toMatchObject({ status: 200, x: { sastoyanie: 'potvardena' } });
  expect((await x.api('moya', { klyuch: r.x.klyuch })).x).toMatchObject({ nachalo, ime: 'Иван Иванов', telefon: '+359888123456', mozhe: true, vidIme: 'Безплатна консултация' });
  expect((await x.api('rezerviray', gost({ nachalo }))).status).toBe(409);
  expect(await svobodni(x)).not.toContain(nachalo);
});
test('двама едновременно: часът е само за единия', async () => {
  const x = brauzar(), nachalo = (await svobodni(x)).at(-1);
  const r = await Promise.all([1, 2, 3, 4].map(() => brauzar().api('rezerviray', gost({ nachalo }))));
  expect(r.map((y) => y.status).sort()).toEqual([200, 409, 409, 409]);
});
test('грешните данни се отказват', async () => {
  const x = brauzar(), nachalo = (await svobodni(x))[5];
  for (const [oshte, status] of [[{ ime: ' ' }, 422], [{ ime: 'Виж https://zlo.test' }, 422], [{ imeyl: 'не' }, 422], [{ telefon: '' }, 422], [{ saglasen: false }, 422], [{ nachin: 'whatsapp' }, 422], [{ nachin: 'viber', kade: 'chuzhbina', telefon: '+4915123456789' }, 422], [{ vid: 99 }, 404], [{ nachalo: nachalo + 60_000 }, 409], [{ nachalo: Date.now() - 1000 }, 409], [{ nachalo: 'x' }, 409]]) {
    expect((await x.api('rezerviray', gost({ nachalo, ...oshte }))).status, JSON.stringify(oshte)).toBe(status);
  }
  expect((await x.api('rezerviray', gost({ nachalo, kade: 'chuzhbina', nachin: 'whatsapp', telefon: '+4915123456789', zona: 'Europe/Berlin' }))).status).toBe(200);
});
test('без чужд ключ резервацията не се вижда и не се пипа', async () => {
  const x = brauzar(), ch = await svobodni(x), { x: a } = await x.api('rezerviray', gost({ nachalo: ch[7] })), { x: b } = await x.api('rezerviray', gost({ nachalo: ch[8] }));
  const smesen = `${a.klyuch.split('.')[0]}.${b.klyuch.split('.')[1]}`;
  for (const klyuch of [smesen, a.klyuch.slice(0, -1), '', null]) for (const d of ['moya', 'moya/otkazhi', 'moya/kalendar']) expect((await x.api(d, { klyuch })).status).toBe(404);
  expect((await x.api('moya/premesti', { klyuch: smesen, nachalo: ch[9] })).status).toBe(404);
});
test('човекът премества и отказва часа си', async () => {
  const x = brauzar(), ch = await svobodni(x), { x: a } = await x.api('rezerviray', gost({ nachalo: ch[10] })), { klyuch } = a;
  const nov = ch[30], { x: sv } = await x.api('moya/svobodni', { klyuch, ot: new Date(nov).toISOString().slice(0, 10), do: new Date(nov).toISOString().slice(0, 10) });
  expect(sv.chasove).toContain(nov);
  expect((await x.api('moya/premesti', { klyuch, nachalo: nov })).x).toMatchObject({ nachalo: nov, sastoyanie: 'potvardena' });
  expect(await svobodni(x)).toContain(ch[10]); // старият час се освобождава
  expect((await x.api('moya/kalendar', { klyuch })).x.ics).toContain('SEQUENCE:1');
  expect((await x.api('moya/otkazhi', { klyuch, prichina: 'Болен съм' })).x).toMatchObject({ sastoyanie: 'otkazana', mozhe: false });
  expect((await x.api('moya/otkazhi', { klyuch })).status).toBe(409);
  expect((await x.api('moya/premesti', { klyuch, nachalo: ch[31] })).status).toBe(409);
  expect(await svobodni(x)).toContain(nov);
});
test('след срока промяната онлайн е затворена', async () => {
  const x = brauzar(), ch = await svobodni(x), nachalo = ch[12], { x: a } = await x.api('rezerviray', gost({ nachalo }));
  vi.spyOn(Date, 'now').mockReturnValue(nachalo - 3 * 3_600_000); // срокът е 4 часа
  expect((await x.api('moya', { klyuch: a.klyuch })).x.mozhe).toBe(false);
  expect((await x.api('moya/otkazhi', { klyuch: a.klyuch })).status).toBe(409);
});
test('най-много три предстоящи на имейл', async () => {
  const x = brauzar(), ch = await svobodni(x), imeyl = 'mnogo@example.com', r = [];
  for (let i = 40; i < 44; i++) r.push((await x.api('rezerviray', gost({ nachalo: ch[i], imeyl }))).status);
  expect(r).toEqual([200, 200, 200, 429]);
});
test('влезлият е с доказания си имейл и вижда и записаното като гост', async () => {
  const g = brauzar(), ch = await svobodni(g);
  await g.api('rezerviray', gost({ nachalo: ch[50], imeyl: 'elena@example.com' }));
  const x = brauzar();
  expect((await x.api('moite')).status).toBe(401);
  await x.vlez();
  await x.api('rezerviray', gost({ nachalo: ch[51], imeyl: 'chuzhd@example.com' }));
  const { rezervatsii } = (await x.api('moite')).x;
  expect(rezervatsii.map((r) => r.nachalo).sort()).toEqual([ch[50], ch[51]]);
  expect(rezervatsii.every((r) => r.imeyl === 'elena@example.com')).toBe(true);
  expect((await x.api('operator/nastroyki')).status).toBe(404);
});
test('чужд сайт не може да записва', async () => {
  const x = brauzar();
  expect((await x.zayavka('/api/rezerviray', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://zlo.test' }, body: '{}' })).status).toBe(403);
  expect((await x.zayavka('/api/izlez', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}' })).status).toBe(403);
});
test('входът през id проверява потвърждението', async () => {
  const zaId = async (promyana, state) => {
    const x = brauzar(), kam = new URL((await x.zayavka('/api/auth/buladmin/start?kam=/moite/')).headers.get('Location'));
    expect(kam.origin + kam.pathname).toBe('https://id.test/oauth/authorize');
    const c = { iss: 'https://id.test', aud: 'booking', nonce: kam.searchParams.get('nonce'), exp: Date.now() / 1000 + 300, sub: 'p1', email: 'Vlyazal@Example.com', email_verified: true, name: 'Влязъл Човек', ...promyana };
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (a, init) => { expect(String(a)).toBe('https://id.test/oauth/token'); expect(init.body.get('client_secret')).toBe('tayna'); return Response.json({ id_token: `x.${b64url(JSON.stringify(c))}.y` }); });
    const r = await x.zayavka(`/api/auth/buladmin/callback?code=k&state=${state ?? kam.searchParams.get('state')}`);
    return { kade: r.headers.get('Location'), az: (await x.api('nachalo')).x.az };
  };
  expect(await zaId({})).toEqual({ kade: '/moite/', az: { ime: 'Влязъл Човек', imeyl: 'vlyazal@example.com', ekip: false } });
  for (const x of [{ aud: 'portal' }, { nonce: 'drug' }, { iss: 'https://zlo.test' }, { exp: 1 }, { email_verified: false }]) expect(await zaId(x)).toEqual({ kade: '/?greshka=vhod', az: null });
  expect((await zaId({}, 'chuzhd')).az).toBeNull();
});
test('връщането след вход е само към наши страници', async () => {
  const x = brauzar(), kam = new URL((await x.zayavka('/api/auth/buladmin/start?kam=https://zlo.test/')).headers.get('Location'));
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ id_token: `x.${b64url(JSON.stringify({ iss: 'https://id.test', aud: 'booking', nonce: kam.searchParams.get('nonce'), exp: Date.now() / 1000 + 300, sub: 'p2', email: 'a@b.bg', email_verified: true }))}.y` }));
  expect((await x.zayavka(`/api/auth/buladmin/callback?code=k&state=${kam.searchParams.get('state')}`)).headers.get('Location')).toBe('/');
});
test('примерният вход го няма в публикуваната версия', async () => {
  const star = env.PRIMER; env.PRIMER = '';
  try { const x = brauzar(); expect((await x.vlez('?kato=operator')).status).toBe(401); expect(x.b.size).toBe(0); } finally { env.PRIMER = star; }
});
