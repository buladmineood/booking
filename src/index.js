// Входната точка: проверява заявката и сесията и препраща. Правилата са в Rezervatsii.
import { WorkerEntrypoint } from 'cloudflare:workers';
import { Rezervatsii, SESIYA_MS } from './rezervatsii.js';
import { obekt } from './obekti.js';
import * as meet from './meet.js';
import * as pisma from './pisma.js';
import * as vlizane from './vlizane.js';
import { hash64 } from './obshti.js';
export { Rezervatsii };

const MAKS_TYALO = 32 * 1024, STRANITSI_SLED_VHOD = ['/', '/moite/', '/operator/'];
const otgovor = (x, status = 200) => Response.json(x, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
const otkaz = (status, greshka) => otgovor({ greshka }, status);
const kato = (r) => { if (!r.greshka) return otgovor(r); const { status, ...x } = r; return otgovor(x, status); };
const IME = { sesiya: '__Host-booking_sesiya', vhod: '__Host-booking_vhod', telefon: '__Host-booking_telefon' }; // „telefon“ я слага приложението за Android
const otBiskvitka = (req, ime) => new RegExp(`(?:^|;\\s*)${IME[ime]}=([0-9a-f]{64})(?:;|$)`).exec(req.headers.get('Cookie') ?? '')?.[1] ?? null;
const biskvitka = (ime, token, ms) => `${IME[ime]}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${ms / 1000}`;
const kam = (adres, ...b) => { const r = new Response(null, { status: 302, headers: { Location: adres, 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } }); for (const x of b) r.headers.append('Set-Cookie', x); return r; };
const VHOD_MS = 10 * 60_000, KOD_MS = 2 * 60_000;
const dannite = (exports) => obekt(exports, 'Rezervatsii', 'rezervatsii');

// Само за id.buladmin.eu, през вътрешна връзка между двата Worker-а. По интернет няма адрес, който да води тук.
export class LichniDanni extends WorkerEntrypoint {
  obrabotvane(chovek) { return dannite(this.ctx.exports).obrabotvane(chovek); }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), put = url.pathname, pishe = req.method === 'POST';
    if (!env.PRIMER && url.protocol === 'http:') { url.protocol = 'https:'; return new Response(null, { status: 301, headers: { Location: url.href } }); }
    if (!put.startsWith('/api/')) return env.STRANITSI.fetch(req);
    if (!pishe && req.method !== 'GET') return otkaz(405, 'Непозволен метод.');
    if (!env.PRIMER && !env.OTVOREN) return otkaz(503, 'Резервациите още не са отворени.');
    const danni = dannite(ctx.exports), token = otBiskvitka(req, 'sesiya'), prilozhenie = otBiskvitka(req, 'telefon'), q = url.searchParams;
    const koy = async () => (token ? danni.koy(token) : null);
    const deystvie = `${req.method} ${put.slice(5)}`;

    // ---- вход през id и свързване с Google: адреси, които браузърът отваря сам
    switch (deystvie) {
      case 'GET auth/buladmin/start': {
        const { kam: adres, ...x } = await vlizane.nachalo(env, env.OSNOVA), sled = STRANITSI_SLED_VHOD.includes(q.get('kam')) ? q.get('kam') : '/';
        // Google и Microsoft не пускат вход вътре в приложение. Тогава то отваря браузъра с `app` и после си взима входа с кода.
        const app = /^[\w-]{43}$/.exec(q.get('app') ?? '')?.[0], idp = ['google', 'microsoft'].find((y) => y === q.get('idp'));
        return kam(adres + (idp ? `&idp=${idp}` : ''), biskvitka('vhod', await danni.zapomni({ ...x, sled, za: 'id', app }, VHOD_MS), VHOD_MS));
      }
      case 'GET auth/buladmin/callback': {
        const kray = biskvitka('vhod', '', 0), t = otBiskvitka(req, 'vhod'), x = t && (await danni.vzemi(t));
        if (x?.za !== 'id' || x.state !== q.get('state') || !q.get('code')) return kam('/?greshka=vhod', kray);
        try {
          const chovek = await vlizane.kray(env, env.OSNOVA, q.get('code'), x);
          if (x.app) return kam(`/prilozhenie/vhod/#${await danni.zapomni({ za: 'app', app: x.app, chovek }, KOD_MS)}`, kray);
          return kam(x.sled, kray, biskvitka('sesiya', await danni.novaSesiya(chovek), SESIYA_MS));
        } catch (g) { console.error('Влизане през id:', g?.message); return kam('/?greshka=vhod', kray); }
      }
      // Кодът е за еднократна употреба и важи само за приложението, което е започнало входа.
      case 'GET auth/prilozhenie': {
        const x = await danni.vzemi(q.get('kod') ?? '');
        if (x?.za !== 'app' || (await hash64(q.get('proba') ?? '')) !== x.app) return kam('/?greshka=vhod');
        return kam('/?app', biskvitka('sesiya', await danni.novaSesiya(x.chovek), SESIYA_MS));
      }
      // Само локално: вход без id, за да се видят екраните.
      case 'GET primer/vlez': {
        if (!env.PRIMER) break;
        const ekip = q.get('kato') === 'operator';
        return kam(ekip ? '/operator/' : '/', biskvitka('sesiya', await danni.novaSesiya(ekip ? { profil: 'primer-ekip', imeyl: 'maria@firma.example.com', ime: 'Мария Петрова', sKod: !q.has('bezkod') } : { profil: 'primer', imeyl: 'elena@example.com', ime: 'Елена Тодорова', sKod: false }), SESIYA_MS));
      }
      case 'GET google/nachalo': case 'GET google/obratno': {
        const az = await koy();
        if (az?.rolya !== 'upravitel' || !az.sKod || !meet.vklyuchen(env)) return kam('/operator/');
        if (deystvie === 'GET google/nachalo') {
          const { kam: adres, ...x } = await meet.nachalo(env, env.OSNOVA);
          return kam(adres, biskvitka('vhod', await danni.zapomni({ ...x, za: 'google', profil: az.profil }, VHOD_MS), VHOD_MS));
        }
        const kray = biskvitka('vhod', '', 0), t = otBiskvitka(req, 'vhod'), x = t && (await danni.vzemi(t));
        if (x?.za !== 'google' || x.profil !== az.profil || x.state !== q.get('state') || !q.get('code')) return kam('/operator/?google=ne#nastroyki', kray);
        try { await danni.svarzhiGoogle(await meet.kray(env, env.OSNOVA, q.get('code'), x.proba)); } catch (g) { console.error('Свързване с Google:', g?.message); return kam('/operator/?google=ne#nastroyki', kray); }
        return kam('/operator/?google=da#nastroyki', kray);
      }
    }

    let t = {};
    if (pishe) {
      // Чужд сайт не може да прати JSON от името на влезлия човек.
      const origin = req.headers.get('Origin');
      if ((origin && origin !== url.origin) || !req.headers.get('Content-Type')?.startsWith('application/json')) return otkaz(403, 'Заявката не идва от booking.buladmin.eu.');
      const tekst = await req.text();
      try { t = tekst.length <= MAKS_TYALO ? JSON.parse(tekst) : null; } catch { t = null; }
      if (!t || typeof t !== 'object') return otkaz(400, 'Заявката не може да се прочете.');
    }

    switch (deystvie) {
      case 'GET nachalo': {
        const az = await koy();
        return otgovor({ primer: Boolean(env.PRIMER), az: az && { ime: az.ime, imeyl: az.imeyl, ekip: Boolean(az.rolya) }, ...(await danni.otvoreni()) });
      }
      case 'GET telefon/novi': return otgovor(prilozhenie ? await danni.zaPrilozhenieto(prilozhenie) : { izvestiya: [], oshte: false });
      case 'GET svobodni': return kato(await danni.svobodniZa(q.get('vid'), q.get('ot'), q.get('do')));
      case 'POST rezerviray': return kato(await danni.rezerviray(t, await koy(), req.headers.get('CF-Connecting-IP') ?? ''));
      // Ключът идва в тялото, за да не остава в адреси и дневници.
      case 'POST moya': return kato(await danni.moya(t.klyuch));
      case 'POST moya/svobodni': return kato(await danni.svobodniZaMoya(t.klyuch, t.ot, t.do));
      case 'POST moya/premesti': return kato(await danni.premestiMoya(t.klyuch, t.nachalo));
      case 'POST moya/otkazhi': return kato(await danni.otkazhiMoya(t.klyuch, t.prichina));
      case 'POST moya/telefon': return kato(await danni.telefonMoya(t.klyuch, t, prilozhenie));
      case 'POST moya/kalendar': { const f = await danni.kalendar(t.klyuch); return f ? otgovor({ ics: f }) : otkaz(404, 'Няма такава резервация.'); }
      case 'POST izlez':
        if (token) await danni.izlez(token, t.endpoint, prilozhenie);
        { const r = otgovor({ kam: `${env.ID_ADRES}/izhod/?ot=booking` }); r.headers.append('Set-Cookie', biskvitka('sesiya', '', 0)); return r; }
    }

    const az = await koy();
    if (!az) return otkaz(401, 'Влезте отново.');
    if (deystvie === 'GET moite') return kato(await danni.moite(az));
    if (put.startsWith('/api/operator/')) {
      if (!az.rolya) return otkaz(404, 'Няма такъв адрес.'); // същото като за непознат адрес
      const d = `${req.method} ${put.slice(14)}`;
      if (d === 'GET az') return otgovor({ ime: az.ime || az.imeyl, imeyl: az.imeyl, rolya: az.rolya, kod: !az.sKod });
      if (!az.sKod) {
        if (d === 'POST kod') {
          const r = await danni.novKod(token, az.profil);
          if (r.greshka) return kato(r);
          try { await pisma.kod(env, az.imeyl, r.kod); } catch (g) { console.error('Код за вход:', g?.message); return otkaz(502, 'Писмото с кода не тръгна. Опитайте пак.'); }
          return otgovor({ ok: true });
        }
        if (d === 'POST proverikod') return kato(await danni.proveriKod(token, t.kod));
        return otgovor({ greshka: 'Въведете кода от имейла.', kod: true }, 401);
      }
      return kato(await danni.operator(az, d, t, prilozhenie));
    }
    return otkaz(404, 'Няма такъв адрес.');
  },
};
