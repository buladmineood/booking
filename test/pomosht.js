// Общото за тестовете: браузър с бисквитки и имитация на Microsoft, Google и id.
import { exports } from 'cloudflare:workers';
import { env, runDurableObjectAlarm } from 'cloudflare:test';
import { vi } from 'vitest';
import { plyusDni, dataNa } from '../src/chasove.js';

export const OSNOVA = 'https://booking.test', DEN = 86_400_000;
export const danni = () => exports.Rezervatsii.getByName('rezervatsii');
export function brauzar(ip = `10.0.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`) {
  const b = new Map();
  const zayavka = async (pat, init = {}) => {
    const r = await exports.default.fetch(new Request(OSNOVA + pat, { redirect: 'manual', ...init, headers: { 'CF-Connecting-IP': ip, ...init.headers, Cookie: [...b].map(([k, v]) => `${k}=${v}`).join('; ') } }));
    for (const x of r.headers.getSetCookie()) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(x); if (v) b.set(k, v); else b.delete(k); }
    return r;
  };
  const api = async (pat, telo) => { const r = await zayavka(`/api/${pat}`, telo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(telo) }); return { status: r.status, x: await r.json() }; };
  return { b, zayavka, api, vlez: (oshte = '') => zayavka(`/api/primer/vlez${oshte}`) };
}
/** Свободните часове от утре до 20 дни напред. */
export async function svobodni(x, vid = 1) {
  const d = dataNa(Date.now()), r = await x.api(`svobodni?vid=${vid}&ot=${plyusDni(d, 2)}&do=${plyusDni(d, 22)}`);
  return r.x.chasove;
}
let broyach = 0;
export const gost = (oshte = {}) => ({ vid: 1, kade: 'bg', nachin: 'telefon', zona: 'Europe/Sofia', ime: 'Иван Иванов', imeyl: `gost${++broyach}@example.com`, telefon: '0888123456', belezhka: '', saglasen: true, ...oshte });
/** Изпраща чакащите писма веднага и връща какво е тръгнало към Microsoft и Google. */
export async function sreda({ meet = 200, poshta = 202 } = {}) {
  const k = await crypto.subtle.generateKey({ name: 'RSA-PSS', hash: 'SHA-256', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]) }, true, ['sign', 'verify']);
  Object.assign(env, { PRIMER: '', SP_TENANT: 'org', SP_KLIENT: 'klient', SP_SERTIFIKAT: 'x', SP_KLYUCH: btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.exportKey('pkcs8', k.privateKey)))) });
  const s = { meet, poshta, pisma: [], stai: 0, dostap: null };
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (adres, init) => {
    const a = String(adres?.url ?? adres);
    if (a.startsWith('https://login.')) return Response.json({ access_token: 'j', expires_in: 3600 });
    if (a === 'https://oauth2.googleapis.com/token') return s.meet === 400 ? Response.json({ error: 'invalid_grant' }, { status: 400 }) : Response.json({ access_token: 'g', refresh_token: 'traen', scope: 'https://www.googleapis.com/auth/meetings.space.created' });
    if (a === 'https://meet.googleapis.com/v2/spaces') { s.stai++; const { config } = JSON.parse(init.body); s.dostap = config?.accessType; if (config && s.bezOgranichenie) return Response.json({ error: { status: 'PERMISSION_DENIED', details: [{ reason: 'FEATURE_UNAVAILABLE_TO_USER' }] } }, { status: 403 }); return s.meet === 200 ? Response.json({ meetingUri: 'https://meet.google.com/abc-defg-hij', config }) : Response.json({ error: { status: 'UNAVAILABLE' } }, { status: s.meet }); }
    if (a.startsWith('https://graph.microsoft.com/')) { if (s.poshta === 202) { const m = JSON.parse(init.body).message; s.pisma.push({ ot: a, do: m.toRecipients[0].emailAddress.address, vsichki: m.toRecipients.map((y) => y.emailAddress.address), zaglavie: m.subject, html: m.body.content, prilozhenie: m.attachments?.[0] }); return new Response(null, { status: 202 }); } return Response.json({ error: { code: 'ErrorAccessDenied' } }, { status: s.poshta }); }
    throw new Error(`Неочаквана заявка: ${a}`);
  });
  return s;
}
export const budilnik = () => runDurableObjectAlarm(danni());
