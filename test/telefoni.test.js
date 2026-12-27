// Известията на телефона: шифроването, кой ги получава и кога спират.
import { env } from 'cloudflare:test';
import { afterEach, expect, test, vi } from 'vitest';
import { b64url, hash64 } from '../src/obshti.js';
import * as izvestiya from '../src/izvestiya.js';
import { brauzar, budilnik, danni, gost, sreda, svobodni } from './pomosht.js';
const PRIMER = env.PRIMER;
afterEach(() => { vi.restoreAllMocks(); env.PRIMER = PRIMER; });
const otB64 = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
// Примерът от RFC 8291, раздел 5.
const TEL = { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' };
let broy = 0;
const abonament = () => ({ endpoint: `https://fcm.googleapis.com/fcm/send/telefon${++broy}`, keys: TEL });
function usluga(status = 201) {
  const s = { status, prateni: [] };
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (a, init) => { s.prateni.push({ a: String(a), ...init }); return new Response(null, { status: s.status }); });
  return s;
}
async function ekip() { const x = brauzar(); env.ADMINI = 'maria@firma.example.com'; await x.vlez('?kato=operator'); return x; }

test('шифроването дава точно примера от стандарта', async () => {
  const yaven = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', b = otB64(yaven);
  const jwk = { kty: 'EC', crv: 'P-256', x: b64url(b.slice(1, 33)), y: b64url(b.slice(33)) }, alg = { name: 'ECDH', namedCurve: 'P-256' };
  const nash = { publicKey: await crypto.subtle.importKey('jwk', jwk, alg, true, []), privateKey: await crypto.subtle.importKey('jwk', { ...jwk, d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw' }, alg, true, ['deriveBits']) };
  expect(b64url(await izvestiya.shifrovay('When I grow up, I want to be a watermelon', TEL, { sol: otB64('DGv6ra1nlYgDCS1FRnbzlw'), nash }))).toBe('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
});
test('чужди адреси и повредени ключове не се приемат', () => {
  expect(izvestiya.chistAbonament(abonament())).toBeTruthy();
  for (const x of [null, {}, { ...abonament(), keys: {} }, ...['http://fcm.googleapis.com/x', 'https://zlo.test/x', 'https://fcm.googleapis.com.zlo.test/x', 'https://fcm.googleapis.com:8443/x', 'https://127.0.0.1/x', 'https://zlo.test#.push.apple.com'].map((endpoint) => ({ endpoint, keys: TEL }))]) expect(izvestiya.chistAbonament(x), JSON.stringify(x)).toBeNull();
});
test('клиентът включва известията само за своя час и ги получава подписани', async () => {
  const x = brauzar(), ch = await svobodni(x), { x: { klyuch } } = await x.api('rezerviray', gost({ nachalo: ch[40] })), a = abonament();
  await budilnik();
  expect((await x.api('moya/telefon', { klyuch: 'няма', vklyuchi: true, abonament: a })).status).toBe(404);
  expect((await x.api('moya/telefon', { klyuch, abonament: a })).x.vklyucheni).toBe(false);
  const { x: v } = await x.api('moya/telefon', { klyuch, vklyuchi: true, abonament: a });
  expect(v.vklyucheni).toBe(true);
  const s = usluga();
  await x.api('moya/premesti', { klyuch, nachalo: ch[44] }); await budilnik();
  expect(s.prateni.map((p) => p.a)).toEqual([a.endpoint]);
  const [, t, k] = /^vapid t=(.+), k=(.+)$/.exec(s.prateni[0].headers.Authorization), [g, telo, podpis] = t.split('.');
  expect(k).toBe(v.klyuch);
  expect(JSON.parse(atob(telo.replace(/-/g, '+').replace(/_/g, '/')))).toMatchObject({ aud: 'https://fcm.googleapis.com', sub: 'mailto:booking@buladmin.eu' });
  const alg = { name: 'ECDSA', namedCurve: 'P-256', hash: 'SHA-256' };
  expect(await crypto.subtle.verify(alg, await crypto.subtle.importKey('raw', otB64(k), alg, false, ['verify']), otB64(podpis), new TextEncoder().encode(`${g}.${telo}`))).toBe(true);
  s.prateni.length = 0;
  await x.api('moya/otkazhi', { klyuch }); await budilnik();
  expect(s.prateni).toEqual([]); // сам го е отказал
});
test('екипът получава известие, а изключеният, излезлият и изваденият не', async () => {
  const x = await ekip(), k = brauzar(), ch = await svobodni(k), a = abonament(), b = abonament(), s = usluga();
  const nova = async (i) => { s.prateni.length = 0; expect((await brauzar().api('rezerviray', gost({ nachalo: ch[i] }))).status).toBe(200); await budilnik(); return s.prateni.map((p) => p.a); };
  expect((await k.api('operator/telefon', { vklyuchi: true, abonament: a })).status).toBe(401);
  await x.api('operator/telefon', { vklyuchi: true, abonament: a });
  await x.api('operator/ekip', { imeyl: 'elena@example.com' });
  const o = brauzar(); o.b.set('__Host-booking_sesiya', await danni().novaSesiya({ profil: 'o', imeyl: 'elena@example.com', ime: 'Елена', sKod: true }));
  await o.api('operator/telefon', { vklyuchi: true, abonament: b });
  expect((await nova(60)).sort()).toEqual([a.endpoint, b.endpoint].sort());
  await x.api('operator/izvadi', { imeyl: 'elena@example.com' });
  expect(await nova(62)).toEqual([a.endpoint]);
  s.status = 410; await nova(64); s.status = 201; // телефонът вече не съществува
  expect(await nova(66)).toEqual([]);
  await x.api('operator/telefon', { vklyuchi: true, abonament: a });
  expect(await nova(68)).toEqual([a.endpoint]);
  await x.api('izlez', { endpoint: a.endpoint });
  expect(await nova(70)).toEqual([]);
});
test('приложението си взима известията само веднъж и само своите', async () => {
  const x = await ekip(), k = brauzar(), ch = await svobodni(k), tel = 'a'.repeat(64);
  expect((await x.api('telefon/novi')).x).toEqual({ izvestiya: [], oshte: false });
  x.b.set('__Host-booking_telefon', tel);
  expect((await x.api('operator/telefon', { vklyuchi: true })).x.vklyucheni).toBe(true);
  await brauzar().api('rezerviray', gost({ nachalo: ch[75] })); await budilnik();
  const chuzhd = brauzar(); chuzhd.b.set('__Host-booking_telefon', 'b'.repeat(64));
  expect((await chuzhd.api('telefon/novi')).x.izvestiya).toEqual([]);
  const { x: n } = await x.api('telefon/novi');
  expect(n).toMatchObject({ oshte: true, izvestiya: [{ zaglavie: 'Нова резервация', adres: expect.stringMatching(/^\/operator\/#r=[0-9a-f]{32}$/) }] });
  expect((await x.api('telefon/novi')).x.izvestiya).toEqual([]);
  await x.api('izlez', {});
  expect((await x.api('telefon/novi')).x.oshte).toBe(false);
});
test('входът през браузъра се предава само на приложението, което го е започнало', async () => {
  const proba = 'c'.repeat(64), chovek = { profil: 'p', imeyl: 'app@example.com', ime: 'Ана', sKod: false }, app = await hash64(proba);
  const zashto = (kod, p) => brauzar().zayavka(`/api/auth/prilozhenie?kod=${kod}&proba=${p}`);
  const a = await danni().zapomni({ za: 'app', app, chovek }, 60_000);
  expect((await zashto(a, 'd'.repeat(64))).headers.get('Location')).toBe('/?greshka=vhod');
  expect((await zashto(a, proba)).headers.get('Location')).toBe('/?greshka=vhod'); // кодът е изхабен от грешния опит
  expect((await zashto(await danni().zapomni({ za: 'id', app, chovek }, 60_000), proba)).headers.get('Location')).toBe('/?greshka=vhod');
  const x = brauzar(), r = await x.zayavka(`/api/auth/prilozhenie?kod=${await danni().zapomni({ za: 'app', app, chovek }, 60_000)}&proba=${proba}`);
  expect(r.headers.get('Location')).toBe('/?app');
  expect((await x.api('nachalo')).x.az.imeyl).toBe('app@example.com');
  const s = await brauzar().zayavka(`/api/auth/buladmin/start?app=${app}&idp=google`);
  expect(s.headers.get('Location')).toMatch(/^https:\/\/id\.test\/oauth\/authorize\?.*&idp=google$/);
  expect((await brauzar().zayavka('/api/auth/buladmin/start?idp=zlo')).headers.get('Location')).not.toContain('idp');
});
test('клиентът на английски получава писма и условия на английски, а екипът на български', async () => {
  const x = brauzar(), ch = await svobodni(x), a = gost({ nachalo: ch[78], ezik: 'en', kade: 'chuzhbina', nachin: 'whatsapp', telefon: '+4915123456789', zona: 'Europe/Berlin' });
  await budilnik(); const s = await sreda();
  const { x: r } = await x.api('rezerviray', a); await budilnik();
  const klient = s.pisma.find((p) => p.do === a.imeyl), nash = s.pisma.find((p) => p.do !== a.imeyl);
  expect(klient.zaglavie).toMatch(/^Your appointment is booked: \w+day/);
  expect(klient.html.replace(/Иван Иванов/g, '')).not.toMatch(/[а-я]/i);
  expect(new TextDecoder().decode(Uint8Array.from(atob(klient.prilozhenie.contentBytes), (c) => c.charCodeAt(0)))).toContain('SUMMARY:BULADMIN: Free consultation');
  expect(klient.html).toContain(`/rezervatsiya/?ezik=en#${r.klyuch}`);
  expect(nash.zaglavie).toContain('Нова резервация');
  const moya = (await x.api('moya', { klyuch: r.klyuch })).x;
  expect(moya.usloviya).toContain('up to 30 minutes'); expect(moya.vidIme).toBe('Безплатна консултация');
});
