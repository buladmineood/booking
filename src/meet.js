// Google Meet: отделна стая за всяка среща. Акаунтът на БУЛАДМИН се свързва веднъж от „Настройки“.
import { hash64, slucheen } from './obshti.js';
const PRAVO = 'https://www.googleapis.com/auth/meetings.space.created';
const obratno = (osnova) => `${osnova}/api/google/obratno`;
export const vklyuchen = (env) => Boolean(env.GOOGLE_KLIENT && env.GOOGLE_TAYNA);

export async function nachalo(env, osnova) {
  const state = slucheen(), proba = slucheen();
  const q = new URLSearchParams({ client_id: env.GOOGLE_KLIENT, redirect_uri: obratno(osnova), response_type: 'code', scope: PRAVO, access_type: 'offline', prompt: 'consent', state, code_challenge: await hash64(proba), code_challenge_method: 'S256' });
  return { state, proba, kam: `https://accounts.google.com/o/oauth2/v2/auth?${q}` };
}
async function token(env, telo) {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: env.GOOGLE_KLIENT, client_secret: env.GOOGLE_TAYNA, ...telo }) });
  const x = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(`Google ${r.status} ${x.error ?? ''}`), { otkazan: x.error === 'invalid_grant' });
  return x;
}
/** Връща трайния ключ, с който после се правят стаите. */
export async function kray(env, osnova, code, proba) {
  const x = await token(env, { grant_type: 'authorization_code', code, code_verifier: proba, redirect_uri: obratno(osnova) });
  if (!x.refresh_token || !String(x.scope ?? '').split(' ').includes(PRAVO)) throw new Error('Google не даде право за срещи');
  return x.refresh_token;
}
/** Нова стая с ограничен достъп: само домакинът влиза направо, всички други чакат да ги пусне. */
export async function staya(env, klyuch) {
  const { access_token } = await token(env, { grant_type: 'refresh_token', refresh_token: klyuch });
  const r = await fetch('https://meet.googleapis.com/v2/spaces', { method: 'POST', headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ config: { accessType: 'RESTRICTED' } }) });
  const x = await r.json().catch(() => ({}));
  if (!r.ok || !vrazkaLi(x.meetingUri)) throw new Error(`Google Meet ${r.status} ${x.error?.status ?? ''}`);
  if (x.config?.accessType !== 'RESTRICTED') console.error('Google Meet: стаята не е с ограничен достъп', x.config?.accessType);
  return x.meetingUri;
}
export const vrazkaLi = (x) => typeof x === 'string' && /^https:\/\/meet\.google\.com\/[a-z0-9-]{3,60}$/.test(x);
