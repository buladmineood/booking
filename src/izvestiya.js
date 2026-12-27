// Известия на телефона през Web Push. Съдържанието се шифрова тук (RFC 8291) и се отваря само на самия телефон.
import { b64url } from './obshti.js';
const bayti = (t) => new TextEncoder().encode(t);
const otB64 = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const sleti = (...x) => { const r = new Uint8Array(x.reduce((n, y) => n + y.length, 0)); let i = 0; for (const y of x) { r.set(y, i); i += y.length; } return r; };
const ECDH = { name: 'ECDH', namedCurve: 'P-256' }, ECDSA = { name: 'ECDSA', namedCurve: 'P-256' };
// Адресът идва от браузъра на човека. Пращаме само до известните услуги, за да не ни насочат другаде.
const USLUGI = /^(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/;

/** Абонаментът от браузъра или null, ако не е наред. */
export function chistAbonament(x) {
  try {
    const u = new URL(x.endpoint), p256dh = String(x.keys.p256dh), auth = String(x.keys.auth), k = otB64(p256dh);
    if (u.protocol !== 'https:' || u.port || !USLUGI.test(u.hostname) || u.href.length > 1000 || k.length !== 65 || k[0] !== 4 || otB64(auth).length !== 16) return null;
    return { endpoint: u.href, p256dh, auth };
  } catch { return null; }
}
/** Двойката ключове, с която услугите познават, че пращаме ние. */
export async function novKlyuch() {
  const k = await crypto.subtle.generateKey(ECDSA, true, ['sign', 'verify']);
  return { yaven: b64url(await crypto.subtle.exportKey('raw', k.publicKey)), taen: await crypto.subtle.exportKey('jwk', k.privateKey) };
}
async function hkdf(sol, ikm, info, n) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sol, info }, k, n * 8));
}
/** `sol` и `nash` се подават само от теста с примера в стандарта. */
export async function shifrovay(tekst, { p256dh, auth }, { sol = crypto.getRandomValues(new Uint8Array(16)), nash } = {}) {
  nash ??= await crypto.subtle.generateKey(ECDH, true, ['deriveBits']);
  const tehen = otB64(p256dh), nashYaven = new Uint8Array(await crypto.subtle.exportKey('raw', nash.publicKey));
  const obshta = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', tehen, ECDH, false, []) }, nash.privateKey, 256));
  const ikm = await hkdf(otB64(auth), obshta, sleti(bayti('WebPush: info\0'), tehen, nashYaven), 32);
  const k = await crypto.subtle.importKey('raw', await hkdf(sol, ikm, bayti('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const t = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: await hkdf(sol, ikm, bayti('Content-Encoding: nonce\0'), 12) }, k, sleti(bayti(tekst), [2]));
  return sleti(sol, [0, 0, 16, 0, 65], nashYaven, new Uint8Array(t));
}
async function podpis(klyuch, endpoint, podatel) {
  const t = `${b64url(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))}.${b64url(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: `mailto:${podatel}` }))}`;
  const k = await crypto.subtle.importKey('jwk', klyuch.taen, ECDSA, false, ['sign']);
  return `${t}.${b64url(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, bayti(t)))}`;
}
/** Връща false, когато телефонът вече не приема известия и абонаментът трябва да се махне. */
export async function prati(klyuch, podatel, abonament, x) {
  const r = await fetch(abonament.endpoint, {
    method: 'POST', redirect: 'manual', body: await shifrovay(JSON.stringify(x), abonament),
    headers: { Authorization: `vapid t=${await podpis(klyuch, abonament.endpoint, podatel)}, k=${klyuch.yaven}`, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '43200', Urgency: 'high' },
  });
  if (r.status === 404 || r.status === 410) return false;
  if (!r.ok) throw new Error(`${new URL(abonament.endpoint).hostname} ${r.status}`);
  return true;
}
