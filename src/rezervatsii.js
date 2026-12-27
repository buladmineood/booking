// Резервациите: свободни часове, записване, промяна, отказ, екип и опашката с писма.
// Един обект обработва всичко поред, затова един час не може да се даде на двама.
import { DurableObject } from 'cloudflare:workers';
import { hash, slucheen, ednakvi } from './obshti.js';
import { CHAS, DEN, MIN, chasoveZa, chistGrafik, chistiChasove, dataLi, dataNa, imaMyasto, plyusDni, praznitsi, svobodni, vMs, zonaLi } from './chasove.js';
import { MESTA, NACHINI, chistTelefon } from './nachini.js';
import { NACHALNI, PARVI_VID, chistVid, chistiNastroyki, imeylLi, poshta, red, tekst } from './pravila.js';
import { podpis } from './vlizane.js';
import * as meet from './meet.js';
import * as izvestiya from './izvestiya.js';
import * as pisma from './pisma.js';

export const SESIYA_MS = 12 * CHAS;
const NAY_RYADKO = 15 * MIN, NAY_MNOGO_OPITI = 14, OPITI_MEET = 3, BUDESHTI_NA_IMEYL = 3, ZAPISVANIYA_NA_CHAS = 10;
const KOLONI_EN = ['imeEn', 'opisanieEn', 'tsenaEn', 'usloviyaEn'];
const KOLONI_VID = ['ime', 'opisanie', 'tsena', 'usloviya', ...KOLONI_EN, 'minuti', 'pauza', 'stapka', 'predizvestie', 'napred', 'otkazDo', 'nachini', 'potvarzhdenie', 'aktiven', 'grafik'];
const otkaz = (status, greshka, oshte) => ({ status, greshka, ...oshte });
const NYAMA = otkaz(404, 'Няма такава резервация. Проверете дали връзката от писмото е цяла.');
const ZAET = otkaz(409, 'Този час вече не е свободен. Изберете друг.', { zaet: true });
const naPrilozhenieto = async (t) => `app:${await hash(t)}`; // телефонът се пази като отпечатък
const AKTIVNI = "sastoyanie IN ('chaka', 'potvardena')";

export class Rezervatsii extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS nastroyki (ime TEXT PRIMARY KEY, stoynost TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS vidove (id INTEGER PRIMARY KEY AUTOINCREMENT, ime TEXT NOT NULL, opisanie TEXT NOT NULL, tsena TEXT NOT NULL, usloviya TEXT NOT NULL, minuti INTEGER NOT NULL, pauza INTEGER NOT NULL, stapka INTEGER NOT NULL, predizvestie INTEGER NOT NULL, napred INTEGER NOT NULL, otkazDo INTEGER NOT NULL, nachini TEXT NOT NULL, potvarzhdenie INTEGER NOT NULL, aktiven INTEGER NOT NULL, grafik TEXT);
      CREATE TABLE IF NOT EXISTS izklyucheniya (data TEXT PRIMARY KEY, chasove TEXT NOT NULL, belezhka TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS rezervatsii (n INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, vid INTEGER NOT NULL, vidIme TEXT NOT NULL, usloviya TEXT NOT NULL, nachalo INTEGER NOT NULL, kray INTEGER NOT NULL, zaetoDo INTEGER NOT NULL, kade TEXT NOT NULL, nachin TEXT NOT NULL, zona TEXT NOT NULL, ime TEXT NOT NULL, imeyl TEXT NOT NULL, telefon TEXT NOT NULL, belezhka TEXT NOT NULL, vatreshna TEXT NOT NULL DEFAULT '', profil TEXT, sastoyanie TEXT NOT NULL, prichina TEXT NOT NULL DEFAULT '', vrazka TEXT NOT NULL DEFAULT '', versiya INTEGER NOT NULL DEFAULT 0, napomneno INTEGER NOT NULL DEFAULT 0, sazdadena INTEGER NOT NULL, promenena INTEGER NOT NULL);
      CREATE INDEX IF NOT EXISTS rezervatsii_nachalo ON rezervatsii (nachalo);
      CREATE INDEX IF NOT EXISTS rezervatsii_imeyl ON rezervatsii (imeyl);
      CREATE TABLE IF NOT EXISTS zhurnal (n INTEGER PRIMARY KEY AUTOINCREMENT, rezervatsiya TEXT NOT NULL, koga INTEGER NOT NULL, koy TEXT NOT NULL, ekip INTEGER NOT NULL, kakvo TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS zhurnal_rezervatsiya ON zhurnal (rezervatsiya, n);
      CREATE TABLE IF NOT EXISTS opashka (n INTEGER PRIMARY KEY AUTOINCREMENT, pismo TEXT NOT NULL, rezervatsiya TEXT NOT NULL, danni TEXT NOT NULL, opit INTEGER NOT NULL DEFAULT 0, sled INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS sesii (hash TEXT PRIMARY KEY, profil TEXT NOT NULL, imeyl TEXT NOT NULL, ime TEXT NOT NULL, sKod INTEGER NOT NULL, do INTEGER NOT NULL, kod TEXT, kodDo INTEGER NOT NULL DEFAULT 0, opiti INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS chakashti (hash TEXT PRIMARY KEY, danni TEXT NOT NULL, do INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS granitsi (klyuch TEXT PRIMARY KEY, broy INTEGER NOT NULL, do INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS ekip (imeyl TEXT PRIMARY KEY, ot INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS zatelefona (n INTEGER PRIMARY KEY AUTOINCREMENT, telefon TEXT NOT NULL, danni TEXT NOT NULL, do INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS telefoni (komu TEXT NOT NULL, endpoint TEXT NOT NULL, p256dh TEXT NOT NULL, auth TEXT NOT NULL, ot INTEGER NOT NULL, PRIMARY KEY (komu, endpoint));
    `);
    // Изтрит вид остава в базата, докато има резервации по него: по него се смята срокът за промяна.
    this.#kolona('vidove', 'iztrit', 'INTEGER NOT NULL DEFAULT 0');
    // Английският. Началният вид го получава наготово, ако текстът му не е сменян.
    for (const k of KOLONI_EN) if (this.#kolona('vidove', k, "TEXT NOT NULL DEFAULT ''")) this.sql.exec(`UPDATE vidove SET ${k} = ? WHERE ${k.slice(0, -2)} = ?`, PARVI_VID[k], PARVI_VID[k.slice(0, -2)]);
    this.#kolona('rezervatsii', 'ezik', "TEXT NOT NULL DEFAULT 'bg'");
    this.#kolona('rezervatsii', 'vidImeEn', "TEXT NOT NULL DEFAULT ''");
    if (!this.#nastroyka('tayna')) {
      this.#zapazi('tayna', slucheen());
      this.#zapishiVid(PARVI_VID);
    }
  }

  // ---- дребни
  /** Добавя колона в стара база. Връща true, ако я е нямало. */
  #kolona(tablitsa, ime, vid) {
    if (this.#edin('SELECT 1 AS x FROM pragma_table_info(?) WHERE name = ?', tablitsa, ime)) return false;
    this.sql.exec(`ALTER TABLE ${tablitsa} ADD COLUMN ${ime} ${vid}`);
    return true;
  }
  #edin(q, ...a) { return this.sql.exec(q, ...a).toArray()[0] ?? null; }
  #vsichki(q, ...a) { return this.sql.exec(q, ...a).toArray(); }
  #nastroyka(ime) { const r = this.#edin('SELECT stoynost FROM nastroyki WHERE ime = ?', ime); return r ? JSON.parse(r.stoynost) : NACHALNI[ime] ?? null; }
  #zapazi(ime, x) { this.sql.exec('INSERT OR REPLACE INTO nastroyki VALUES (?, ?)', ime, JSON.stringify(x)); }
  #otbelezhi(id, koy, kakvo) { this.sql.exec('INSERT INTO zhurnal (rezervatsiya, koga, koy, ekip, kakvo) VALUES (?, ?, ?, ?, ?)', id, Date.now(), koy.ime, koy.ekip ? 1 : 0, kakvo); }
  #pismo(pismo, id, danni = {}) {
    const red = (ime) => this.sql.exec('INSERT INTO opashka (pismo, rezervatsiya, danni, sled) VALUES (?, ?, ?, ?)', ime, id, JSON.stringify(danni), Date.now());
    red(pismo);
    if (this.#telefoni(pismo, id, danni).length) red(`tel_${pismo}`); // след писмото, защото то прави стаята в Google Meet
  }
  /** true, докато броят за срока не е надхвърлен. */
  #dopuska(klyuch, nay, srok) {
    const sega = Date.now(), r = this.#edin('SELECT broy FROM granitsi WHERE klyuch = ? AND do > ?', klyuch, sega);
    if (r && r.broy >= nay) return false;
    if (r) this.sql.exec('UPDATE granitsi SET broy = broy + 1 WHERE klyuch = ?', klyuch);
    else this.sql.exec('INSERT OR REPLACE INTO granitsi VALUES (?, 1, ?)', klyuch, sega + srok);
    return true;
  }
  #klyuch = async (id) => `${id}.${await podpis(this.#nastroyka('tayna'), id)}`;
  /** Резервацията от връзката в писмото, или null. */
  async #poKlyuch(klyuch) {
    const id = /^([0-9a-f]{32})\.[\w-]{43}$/.exec(String(klyuch ?? ''))?.[1];
    return id && (await ednakvi(klyuch, await this.#klyuch(id))) ? this.#edin('SELECT * FROM rezervatsii WHERE id = ?', id) : null;
  }

  // ---- влизане
  async zapomni(danni, ms) { const t = slucheen(); this.sql.exec('INSERT INTO chakashti VALUES (?, ?, ?)', await hash(t), JSON.stringify(danni), Date.now() + ms); return t; }
  async vzemi(t) {
    const r = this.#edin('DELETE FROM chakashti WHERE hash = ? RETURNING danni, do', await hash(t));
    return r && r.do > Date.now() ? JSON.parse(r.danni) : null;
  }
  async novaSesiya({ profil, imeyl, ime, sKod }) {
    const t = slucheen();
    this.sql.exec('INSERT INTO sesii (hash, profil, imeyl, ime, sKod, do) VALUES (?, ?, ?, ?, ?, ?)', await hash(t), profil, imeyl, ime, sKod ? 1 : 0, Date.now() + SESIYA_MS);
    return t;
  }
  async izlez(t, endpoint, prilozhenie) {
    if (prilozhenie) endpoint = await naPrilozhenieto(prilozhenie);
    const s = this.#edin('DELETE FROM sesii WHERE hash = ? RETURNING imeyl', await hash(t));
    if (s && endpoint) this.sql.exec('DELETE FROM telefoni WHERE komu = ? AND endpoint = ?', `ekip:${s.imeyl}`, String(endpoint));
  }

  // ---- известия на телефона
  async #klyuchTelefoni() {
    let k = this.#nastroyka('telefoni');
    if (!k) { const nov = await izvestiya.novKlyuch(); k = this.#nastroyka('telefoni') ?? nov; this.#zapazi('telefoni', k); }
    return k;
  }
  /** Пита, включва или изключва известията за един телефон. `komu` е „r:“ и резервация или „ekip:“ и имейл. */
  async #telefon(komu, t, prilozhenie) {
    const { yaven } = await this.#klyuchTelefoni(), endpoint = prilozhenie ? await naPrilozhenieto(prilozhenie) : String(t.abonament?.endpoint ?? '');
    if (t.vklyuchi === true) {
      const a = prilozhenie ? { endpoint, p256dh: '', auth: '' } : izvestiya.chistAbonament(t.abonament);
      if (!a) return otkaz(422, 'Този браузър не поддържа известията ни.');
      this.sql.exec('INSERT OR REPLACE INTO telefoni VALUES (?, ?, ?, ?, ?)', komu, a.endpoint, a.p256dh, a.auth, Date.now());
      this.sql.exec('DELETE FROM telefoni WHERE komu = ?1 AND endpoint NOT IN (SELECT endpoint FROM telefoni WHERE komu = ?1 ORDER BY ot DESC, rowid DESC LIMIT 5)', komu);
    } else if (t.vklyuchi === false) this.sql.exec('DELETE FROM telefoni WHERE komu = ? AND endpoint = ?', komu, endpoint);
    return { klyuch: yaven, vklyucheni: Boolean(this.#edin('SELECT 1 AS x FROM telefoni WHERE komu = ? AND endpoint = ?', komu, endpoint)) };
  }
  async telefonMoya(klyuch, t, prilozhenie) { const r = await this.#poKlyuch(klyuch); return r ? this.#telefon(`r:${r.id}`, t, prilozhenie) : NYAMA; }
  /** Приложението пита само, затова известието го чака тук. `oshte` е false, когато няма за какво да пита повече. */
  async zaPrilozhenieto(prilozhenie) {
    const telefon = await naPrilozhenieto(prilozhenie);
    const x = this.#vsichki('DELETE FROM zatelefona WHERE telefon = ? RETURNING n, danni, do', telefon).filter((y) => y.do > Date.now()).sort((a, b) => a.n - b.n);
    return { izvestiya: x.map((y) => JSON.parse(y.danni)), oshte: Boolean(this.#edin('SELECT 1 AS x FROM telefoni WHERE endpoint = ?', telefon)) };
  }
  #eEkip(imeyl) { return this.#upraviteli().includes(imeyl) || Boolean(this.#edin('SELECT 1 AS x FROM ekip WHERE imeyl = ?', imeyl)); }
  /** Кои телефони получават известие. Отказът на самия клиент не му се съобщава. */
  #telefoni(pismo, id, { bez, otNas }) {
    if (pismo.startsWith('ekip')) return this.#vsichki("SELECT * FROM telefoni WHERE komu LIKE 'ekip:%'").filter(({ komu }) => komu.slice(5) !== bez && this.#eEkip(komu.slice(5)));
    return pismo === 'poluchena' || (pismo === 'otkazana' && !otNas) ? [] : this.#vsichki('SELECT * FROM telefoni WHERE komu = ?', `r:${id}`);
  }
  async #naTelefona(pismo, r, danni) {
    const x = pisma.izvestie(pismo, r, { ...danni, klyuch: await this.#klyuch(r.id) }), k = await this.#klyuchTelefoni();
    // Без повторен опит: писмото е сигурният път, а закъсняло известие само пречи.
    await Promise.all(this.#telefoni(pismo, r.id, danni).map(async (t) => {
      if (t.endpoint.startsWith('app:')) { this.sql.exec('INSERT INTO zatelefona (telefon, danni, do) VALUES (?, ?, ?)', t.endpoint, JSON.stringify(x), Date.now() + DEN); return; }
      try { if (!(await izvestiya.prati(k, this.env.PODATEL, t, x))) this.sql.exec('DELETE FROM telefoni WHERE endpoint = ?', t.endpoint); } catch (g) { console.error('Известие на телефон:', g?.message); }
    }));
  }
  /** Влезлият човек и ролята му, или null. */
  #upraviteli() { return poshta(this.env.ADMINI).split(/[\s,;]+/).filter(Boolean); }
  /** Общата поща и всеки от екипа, без този, който сам е направил промяната. */
  #poluchateli(bez) { return [...new Set([this.#nastroyka('izvestiya') || this.env.PODATEL, ...this.#upraviteli(), ...this.#vsichki('SELECT imeyl FROM ekip ORDER BY imeyl').map((e) => e.imeyl)])].filter((m) => m && m !== bez); }
  async koy(t) {
    const s = this.#edin('SELECT profil, imeyl, ime, sKod FROM sesii WHERE hash = ? AND do > ?', await hash(t), Date.now());
    if (!s) return null;
    const upravitel = this.#upraviteli().includes(s.imeyl);
    return { ...s, sKod: Boolean(s.sKod), rolya: upravitel ? 'upravitel' : this.#eEkip(s.imeyl) ? 'operator' : null };
  }
  /** Код по имейл за човек от екипа, който е влязъл без код от телефона. */
  async novKod(t, profil) {
    if (!this.#dopuska(`kod|${profil}`, 5, CHAS)) return otkaz(429, 'Поискахте твърде много кодове. Опитайте след час.');
    const kod = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0'), h = await hash(t);
    this.sql.exec('UPDATE sesii SET kod = ?, kodDo = ?, opiti = 0 WHERE hash = ?', await hash(h + kod), Date.now() + 10 * MIN, h);
    return { kod };
  }
  async proveriKod(t, kod) {
    const h = await hash(t), dadenKod = await hash(h + String(kod ?? '').replace(/\s/g, ''));
    const s = this.#edin('UPDATE sesii SET opiti = opiti + 1 WHERE hash = ? AND kod IS NOT NULL AND kodDo > ? AND opiti < 5 RETURNING kod', h, Date.now());
    if (!s) return otkaz(410, 'Кодът вече не важи. Поискайте нов.');
    if (s.kod !== dadenKod) return otkaz(422, 'Кодът не е верен.');
    this.sql.exec('UPDATE sesii SET sKod = 1, kod = NULL WHERE hash = ?', h);
    return { ok: true };
  }

  // ---- видове и свободни часове
  #vid(id) { const v = this.#edin('SELECT * FROM vidove WHERE id = ?', Number(id) || 0); return v && { ...v, nachini: JSON.parse(v.nachini), grafik: v.grafik && JSON.parse(v.grafik) }; }
  #zapishiVid(v, id) {
    const s = KOLONI_VID.map((k) => (k === 'nachini' || (k === 'grafik' && v.grafik) ? JSON.stringify(v[k]) : v[k]));
    if (id) this.sql.exec(`UPDATE vidove SET ${KOLONI_VID.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, ...s, id);
    else this.sql.exec(`INSERT INTO vidove (${KOLONI_VID.join(', ')}) VALUES (${KOLONI_VID.map(() => '?').join(', ')})`, ...s);
  }
  #pravila(vid) {
    return { grafik: vid?.grafik ?? this.#nastroyka('grafik'), spazvaPraznitsi: this.#nastroyka('praznitsi'), izklyucheniya: new Map(this.#vsichki('SELECT * FROM izklyucheniya').map((x) => [x.data, { ...x, chasove: JSON.parse(x.chasove) }])) };
  }
  #zaeti(ot, kray, bez = '') { return this.#vsichki(`SELECT nachalo AS ot, zaetoDo AS do FROM rezervatsii WHERE ${AKTIVNI} AND zaetoDo > ? AND nachalo < ? AND id != ?`, ot, kray, bez); }
  #svobodni(vid, ot, kray, { minuti = vid.minuti, bez } = {}) {
    const sega = Date.now(), naiKasno = sega + vid.napred * DEN;
    const a = ot < dataNa(sega) ? dataNa(sega) : ot, b = kray > dataNa(naiKasno) ? dataNa(naiKasno) : kray;
    if (a > b) return [];
    return svobodni({ ot: a, do: b, minuti, pauza: vid.pauza, stapka: vid.stapka, naiRano: sega + vid.predizvestie * CHAS, naiKasno, mesta: this.#nastroyka('mesta'), zaeti: this.#zaeti(vMs(a, '00:00'), vMs(b, '24:00') + DEN, bez), pravila: this.#pravila(vid) });
  }
  otvoreni() {
    const nachini = this.#nastroyka('nachini');
    return {
      nachini, vsichkiNachini: NACHINI, mesta: MESTA,
      vidove: this.#vsichki('SELECT id FROM vidove WHERE aktiven = 1 ORDER BY id').map(({ id }) => this.#vid(id)).map(({ id, ime, opisanie, tsena, usloviya, imeEn, opisanieEn, tsenaEn, usloviyaEn, minuti, napred, otkazDo, potvarzhdenie, nachini: n }) => ({ id, ime, opisanie, tsena, usloviya, imeEn, opisanieEn, tsenaEn, usloviyaEn, minuti, napred, otkazDo, potvarzhdenie, nachini: n })),
    };
  }
  svobodniZa(vidId, ot, kray) {
    const vid = this.#vid(vidId);
    if (!vid?.aktiven) return otkaz(404, 'Този вид резервация вече не се предлага.');
    if (!dataLi(ot) || !dataLi(kray) || kray < ot || kray > plyusDni(ot, 45)) return otkaz(422, 'Изберете период до 45 дни.');
    return { chasove: this.#svobodni(vid, ot, kray) };
  }

  // ---- записване
  #chovek(t, kade, nachin, bezImeyl) {
    const ime = red(t.ime, 80), imeyl = poshta(t.imeyl), telefon = String(t.telefon ?? '').trim();
    if (!ime) return otkaz(422, 'Въведете името си.', { pole: 'ime' });
    // Името излиза в писмо от нас: без адреси, за да не се пращат чужди връзки.
    if (/[<>/\\@]|www\.|https?:/i.test(ime)) return otkaz(422, 'Въведете само име, без адреси и знаци.', { pole: 'ime' });
    if (!(bezImeyl && !imeyl) && !imeylLi(imeyl)) return otkaz(422, 'Въведете имейл като ime@primer.bg.', { pole: 'imeyl' });
    const chist = telefon ? chistTelefon(telefon, kade) : '';
    if (chist === null || (!chist && NACHINI[nachin].telefon)) return otkaz(422, kade === 'bg' ? 'Въведете телефон, например 0888 123 456.' : 'Въведете телефон с кода на държавата, например +49 151 23456789.', { pole: 'telefon' });
    return { ime, imeyl, telefon: chist };
  }
  #vpishi(vid, x) {
    const id = slucheen().slice(0, 32), sega = Date.now(), kray = x.nachalo + vid.minuti * MIN;
    this.sql.exec(`INSERT INTO rezervatsii (id, vid, vidIme, usloviya, nachalo, kray, zaetoDo, kade, nachin, zona, ime, imeyl, telefon, belezhka, profil, sastoyanie, napomneno, sazdadena, promenena, ezik, vidImeEn) VALUES (${Array(21).fill('?').join(', ')})`,
      id, vid.id, vid.ime, (x.ezik === 'en' && vid.usloviyaEn) || vid.usloviya, x.nachalo, kray, kray + vid.pauza * MIN, x.kade, x.nachin, x.zona, x.ime, x.imeyl, x.telefon, x.belezhka, x.profil ?? null, x.sastoyanie, this.#bezNapomnyane(x.nachalo), sega, sega, x.ezik ?? 'bg', vid.imeEn);
    return id;
  }
  /** Който се е записал след часа за напомняне, не получава второ писмо. */
  #bezNapomnyane(nachalo) { const h = this.#nastroyka('napomnyane'); return !h || nachalo - h * CHAS <= Date.now() + CHAS ? 1 : 0; }

  async rezerviray(t, az, ip) {
    const vid = this.#vid(t.vid), kade = t.kade === 'chuzhbina' ? 'chuzhbina' : 'bg', nachin = String(t.nachin ?? ''), nachalo = Number(t.nachalo);
    if (!vid?.aktiven) return otkaz(404, 'Този вид резервация вече не се предлага.');
    if (!vid.nachini.includes(nachin) || !this.#nastroyka('nachini')[kade].includes(nachin)) return otkaz(422, 'Изберете как да се чуем.');
    const chovek = this.#chovek({ ...t, ...(az && { imeyl: az.imeyl }) }, kade, nachin); // влезлият е с доказания си имейл
    if (chovek.greshka) return chovek;
    if (t.saglasen !== true) return otkaz(422, 'Потвърдете, че сте прочели условията.', { pole: 'saglasen' });
    if (this.#edin(`SELECT COUNT(*) AS x FROM rezervatsii WHERE imeyl = ? AND ${AKTIVNI} AND kray > ?`, chovek.imeyl, Date.now()).x >= BUDESHTI_NA_IMEYL) return otkaz(429, 'С този имейл вече има три предстоящи резервации. Откажете някоя от тях или ни пишете на call@buladmin.eu.');
    if (!Number.isInteger(nachalo) || !this.#svobodni(vid, dataNa(nachalo), dataNa(nachalo)).includes(nachalo)) return ZAET;
    if (!this.#dopuska(`zapis|${ip}`, ZAPISVANIYA_NA_CHAS, CHAS) || !this.#dopuska(`zapis|${chovek.imeyl}`, 6, DEN)) return otkaz(429, 'Твърде много резервации наведнъж. Опитайте по-късно или пишете на call@buladmin.eu.');
    const sastoyanie = vid.potvarzhdenie ? 'chaka' : 'potvardena';
    const id = this.ctx.storage.transactionSync(() => {
      const id = this.#vpishi(vid, { ...chovek, nachalo, kade, nachin, sastoyanie, ezik: t.ezik === 'en' ? 'en' : 'bg', zona: zonaLi(t.zona) ? t.zona : 'Europe/Sofia', belezhka: tekst(t.belezhka, 1000), profil: az?.profil });
      this.#otbelezhi(id, { ime: chovek.ime }, 'Записа час');
      this.#pismo(vid.potvarzhdenie ? 'poluchena' : 'potvardena', id);
      this.#pismo('ekip_nova', id);
      return id;
    });
    await this.#nasrochi();
    return { klyuch: await this.#klyuch(id), sastoyanie };
  }

  // ---- за човека, който се е записал
  #srok(r) { return r.nachalo - (this.#vid(r.vid)?.otkazDo ?? 0) * CHAS; }
  async #zaChoveka(r) {
    const aktivna = r.sastoyanie === 'chaka' || r.sastoyanie === 'potvardena', srok = this.#srok(r);
    return {
      klyuch: await this.#klyuch(r.id), nomer: r.n + 1000, vidIme: r.vidIme, vidImeEn: r.vidImeEn, usloviya: r.usloviya, nachalo: r.nachalo, kray: r.kray, zona: r.zona, nachinIme: NACHINI[r.nachin].ime, nachinImeEn: NACHINI[r.nachin].imeEn, kak: NACHINI[r.nachin].kak, kakEn: NACHINI[r.nachin].kakEn, meet: r.nachin === 'meet',
      vrazka: r.sastoyanie === 'potvardena' ? r.vrazka : '', sastoyanie: r.sastoyanie, prichina: r.prichina, ime: r.ime, imeyl: r.imeyl, telefon: r.telefon, belezhka: r.belezhka, minala: r.kray < Date.now(), srok, mozhe: aktivna && Date.now() < srok,
    };
  }
  async moya(klyuch) { const r = await this.#poKlyuch(klyuch); return r ? this.#zaChoveka(r) : NYAMA; }
  async moite(az) {
    const r = this.#vsichki('SELECT * FROM rezervatsii WHERE profil = ? OR (imeyl = ? AND profil IS NULL) ORDER BY nachalo DESC LIMIT 100', az.profil, az.imeyl);
    return { rezervatsii: await Promise.all(r.map((x) => this.#zaChoveka(x))) };
  }
  /** Резервацията, ако още може да се променя от човека, иначе отказ. */
  async #zaPromyana(klyuch) {
    const r = await this.#poKlyuch(klyuch);
    if (!r) return NYAMA;
    if (r.sastoyanie !== 'chaka' && r.sastoyanie !== 'potvardena') return otkaz(409, 'Тази резервация вече не е активна.');
    if (Date.now() >= this.#srok(r)) return otkaz(409, 'Срокът за промяна онлайн изтече. Пишете ни на call@buladmin.eu.');
    return r;
  }
  async svobodniZaMoya(klyuch, ot, kray) {
    const r = await this.#zaPromyana(klyuch);
    if (r.greshka) return r;
    if (!dataLi(ot) || !dataLi(kray) || kray < ot || kray > plyusDni(ot, 45)) return otkaz(422, 'Изберете период до 45 дни.');
    return { chasove: this.#svobodni(this.#vid(r.vid), ot, kray, { minuti: (r.kray - r.nachalo) / MIN, bez: r.id }).filter((t) => t !== r.nachalo) };
  }
  async premestiMoya(klyuch, nachalo) {
    const r = await this.#zaPromyana(klyuch);
    if (r.greshka) return r;
    const vid = this.#vid(r.vid);
    if (!Number.isInteger(nachalo) || nachalo === r.nachalo || !this.#svobodni(vid, dataNa(nachalo), dataNa(nachalo), { minuti: (r.kray - r.nachalo) / MIN, bez: r.id }).includes(nachalo)) return ZAET;
    if (!this.#dopuska(`promyana|${r.id}`, 6, DEN)) return otkaz(429, 'Преместихте часа твърде много пъти днес. Пишете ни на call@buladmin.eu.');
    this.#premesti(r, nachalo, vid.potvarzhdenie ? 'chaka' : 'potvardena', { ime: r.ime });
    this.#pismo('ekip_premestena', r.id, { ot: r.nachalo });
    await this.#nasrochi();
    return this.moya(klyuch);
  }
  async otkazhiMoya(klyuch, prichina) {
    const r = await this.#zaPromyana(klyuch);
    if (r.greshka) return r;
    this.#otkazhi(r, tekst(prichina, 300), { ime: r.ime });
    this.#pismo('ekip_otkazana', r.id);
    await this.#nasrochi();
    return this.moya(klyuch);
  }
  async kalendar(klyuch) {
    const r = await this.#poKlyuch(klyuch);
    return r ? pisma.kalendar(this.env, r, klyuch) : null;
  }
  #premesti(r, nachalo, sastoyanie, koy) {
    const kray = nachalo + (r.kray - r.nachalo);
    this.sql.exec('UPDATE rezervatsii SET nachalo = ?, kray = ?, zaetoDo = ?, sastoyanie = ?, napomneno = ?, versiya = versiya + 1, promenena = ? WHERE id = ?', nachalo, kray, kray + (r.zaetoDo - r.kray), sastoyanie, this.#bezNapomnyane(nachalo), Date.now(), r.id);
    this.#otbelezhi(r.id, koy, `Премести часа от ${pisma.koga(r.nachalo)} на ${pisma.koga(nachalo)}`);
    this.#pismo(sastoyanie === 'chaka' ? 'poluchena' : 'premestena', r.id, { ot: r.nachalo });
  }
  #otkazhi(r, prichina, koy) {
    this.sql.exec("UPDATE rezervatsii SET sastoyanie = 'otkazana', prichina = ?, versiya = versiya + 1, promenena = ? WHERE id = ?", prichina, Date.now(), r.id);
    this.#otbelezhi(r.id, koy, prichina ? `Отказа часа: ${prichina}` : 'Отказа часа');
    this.#pismo('otkazana', r.id, { otNas: Boolean(koy.ekip) });
  }

  // ---- екипът
  #zaEkipa(r) { return { ...r, nomer: r.n + 1000, nachinIme: NACHINI[r.nachin].ime, kadeIme: MESTA[r.kade] }; }
  /** Дата и час, въведени от екипа. Извън работното време се записва само след изрично съгласие. */
  #chasNaEkipa(t, minuti, pauza, vid, bez) {
    if (!dataLi(t.data) || !chistiChasove([[t.chas, '24:00']])) return otkaz(422, 'Изберете ден и час.');
    const nachalo = vMs(t.data, t.chas), kray = nachalo + minuti * MIN;
    if (nachalo < Date.now()) return otkaz(422, 'Този час е минал.');
    if (!imaMyasto(nachalo, kray + pauza * MIN, this.#zaeti(nachalo - DEN, kray + DEN, bez), this.#nastroyka('mesta'))) return otkaz(409, 'По това време вече има друга резервация.');
    const vGrafika = chasoveZa(t.data, this.#pravila(vid)).some(([a, b]) => vMs(t.data, a) <= nachalo && kray <= vMs(t.data, b));
    return vGrafika || t.izvan === true ? { nachalo } : otkaz(409, 'Часът е извън работното време.', { izvan: true });
  }
  async operator(az, deystvie, t, prilozhenie) {
    const koy = { ime: az.ime || az.imeyl, ekip: true }, upravitel = az.rolya === 'upravitel';
    const SAMO_UPRAVITEL = ['POST nastroyki', 'POST ekip', 'POST izvadi', 'POST izklyuchigoogle'];
    if (SAMO_UPRAVITEL.includes(deystvie) && !upravitel) return otkaz(403, 'Това може само управител.');
    const S_REZERVATSIYA = ['edna', 'potvardi', 'otkazhi', 'premesti', 'ishod', 'vrazka', 'belezhka'], koe = deystvie.slice(5);
    const r = deystvie.startsWith('POST ') && S_REZERVATSIYA.includes(koe) ? this.#edin('SELECT * FROM rezervatsii WHERE id = ?', String(t.id ?? '')) : null;
    if (deystvie.startsWith('POST ') && S_REZERVATSIYA.includes(koe) && !r) return otkaz(404, 'Няма такава резервация.');
    const aktivna = r && (r.sastoyanie === 'chaka' || r.sastoyanie === 'potvardena');
    const gotovo = async () => { await this.#nasrochi(); return { ok: true }; };
    switch (deystvie) {
      case 'POST spisak': {
        if (!dataLi(t.ot) || !dataLi(t.do) || t.do < t.ot || t.do > plyusDni(t.ot, 62)) return otkaz(422, 'Изберете период до два месеца.');
        const pravila = this.#pravila(), dni = {};
        for (let d = t.ot; d <= t.do; d = plyusDni(d, 1)) dni[d] = { chasove: chasoveZa(d, pravila), belezhka: pravila.izklyucheniya.get(d)?.belezhka || (pravila.spazvaPraznitsi && !pravila.izklyucheniya.has(d) ? praznitsi(Number(d.slice(0, 4))).get(d) : '') || '' };
        return { dni, rezervatsii: this.#vsichki('SELECT * FROM rezervatsii WHERE nachalo >= ? AND nachalo < ? ORDER BY nachalo', vMs(t.ot, '00:00'), vMs(t.do, '24:00')).map((x) => this.#zaEkipa(x)), chakat: this.#edin("SELECT COUNT(*) AS x FROM rezervatsii WHERE sastoyanie = 'chaka' AND kray > ?", Date.now()).x };
      }
      case 'POST tarsi': {
        const q = red(t.q, 80);
        if (t.chakat === true) return { rezervatsii: this.#vsichki("SELECT * FROM rezervatsii WHERE sastoyanie = 'chaka' AND kray > ? ORDER BY nachalo", Date.now()).map((x) => this.#zaEkipa(x)) };
        if (q.length < 2) return otkaz(422, 'Въведете поне два знака.');
        // LOWER в SQLite не сменя кирилицата, затова се търси в паметта, в последните 5000.
        const s = q.toLowerCase(), cifri = q.replace(/\D/g, '').replace(/^0+/, '');
        return { rezervatsii: this.#vsichki('SELECT * FROM rezervatsii ORDER BY nachalo DESC LIMIT 5000').filter((x) => x.ime.toLowerCase().includes(s) || x.imeyl.includes(s) || String(x.n + 1000) === q || (cifri.length > 4 && x.telefon.includes(cifri))).slice(0, 100).map((x) => this.#zaEkipa(x)) };
      }
      case 'POST edna': {
        if (this.#dopuska(`otvori|${az.imeyl}|${r.id}`, 1, CHAS)) this.#otbelezhi(r.id, koy, 'Отвори резервацията');
        return { ...this.#zaEkipa(r), minuti: (r.kray - r.nachalo) / MIN, chakaPismo: Boolean(this.#edin("SELECT 1 AS x FROM opashka WHERE rezervatsiya = ? AND pismo NOT LIKE 'ekip%' AND pismo NOT LIKE 'tel%'", r.id)), hod: this.#vsichki('SELECT koga, koy, ekip, kakvo FROM zhurnal WHERE rezervatsiya = ? ORDER BY n DESC', r.id) };
      }
      case 'POST nova': {
        const vid = this.#vid(t.vid), kade = t.kade === 'chuzhbina' ? 'chuzhbina' : 'bg', nachin = String(t.nachin ?? '');
        if (!vid || vid.iztrit) return otkaz(422, 'Изберете вид резервация.');
        if (!Object.hasOwn(NACHINI, nachin)) return otkaz(422, 'Изберете начин за разговор.');
        const chovek = this.#chovek(t, kade, nachin, true);
        if (chovek.greshka) return chovek;
        const c = this.#chasNaEkipa(t, vid.minuti, vid.pauza, vid);
        if (c.greshka) return c;
        const id = this.#vpishi(vid, { ...chovek, nachalo: c.nachalo, kade, nachin, sastoyanie: 'potvardena', zona: 'Europe/Sofia', belezhka: tekst(t.belezhka, 1000) });
        this.#otbelezhi(id, koy, 'Записа час вместо клиента');
        this.#pismo('potvardena', id);
        this.#pismo('ekip_nova', id, { zapisal: koy.ime, bez: az.imeyl });
        await this.#nasrochi();
        return { ok: true, id };
      }
      case 'POST potvardi':
        if (r.sastoyanie !== 'chaka') return otkaz(409, 'Резервацията вече не чака потвърждение.');
        this.sql.exec("UPDATE rezervatsii SET sastoyanie = 'potvardena', versiya = versiya + 1, promenena = ? WHERE id = ?", Date.now(), r.id);
        this.#otbelezhi(r.id, koy, 'Потвърди часа');
        this.#pismo('potvardena', r.id);
        return gotovo();
      case 'POST otkazhi':
        if (!aktivna) return otkaz(409, 'Резервацията вече не е активна.');
        this.#otkazhi(r, tekst(t.prichina, 300), koy);
        return gotovo();
      case 'POST premesti': {
        if (!aktivna) return otkaz(409, 'Резервацията вече не е активна.');
        const c = this.#chasNaEkipa(t, (r.kray - r.nachalo) / MIN, (r.zaetoDo - r.kray) / MIN, this.#vid(r.vid), r.id);
        if (c.greshka) return c;
        if (c.nachalo === r.nachalo) return otkaz(422, 'Това е сегашният час.');
        this.#premesti(r, c.nachalo, 'potvardena', koy);
        return gotovo();
      }
      case 'POST ishod': {
        const ime = { izpalnena: 'Отбеляза, че срещата е проведена', neyavil: 'Отбеляза, че човекът не се яви', potvardena: 'Върна резервацията като предстояща' }[t.ishod];
        if (!ime || !['potvardena', 'izpalnena', 'neyavil'].includes(r.sastoyanie)) return otkaz(422, 'Тази промяна не е възможна.');
        if (r.nachalo > Date.now()) return otkaz(409, 'Срещата още не е започнала.');
        this.sql.exec('UPDATE rezervatsii SET sastoyanie = ?, promenena = ? WHERE id = ?', t.ishod, Date.now(), r.id);
        this.#otbelezhi(r.id, koy, ime);
        return { ok: true };
      }
      case 'POST vrazka': {
        if (r.nachin !== 'meet' || r.sastoyanie !== 'potvardena') return otkaz(409, 'Връзка се слага само на потвърдена среща в Google Meet.');
        let v = String(t.vrazka ?? '').trim();
        if (!v) {
          const g = this.#nastroyka('google');
          if (!g) return otkaz(409, 'Google Meet не е свързан. Поставете връзката на ръка.');
          try { v = await meet.staya(this.env, g.klyuch); } catch (e) { this.#zapomniGoogle(e); return otkaz(502, 'Google не направи връзка. Опитайте пак или я поставете на ръка.'); }
        }
        if (!meet.vrazkaLi(v)) return otkaz(422, 'Връзката е във вида https://meet.google.com/abc-defg-hij.');
        this.sql.exec('UPDATE rezervatsii SET vrazka = ?, versiya = versiya + 1, promenena = ? WHERE id = ?', v, Date.now(), r.id);
        this.#otbelezhi(r.id, koy, 'Смени връзката за Google Meet');
        this.#pismo('vrazka', r.id);
        return gotovo();
      }
      case 'POST belezhka':
        this.sql.exec('UPDATE rezervatsii SET vatreshna = ? WHERE id = ?', tekst(t.vatreshna, 2000), r.id);
        this.#otbelezhi(r.id, koy, 'Промени вътрешната бележка');
        return { ok: true };
      case 'GET nastroyki': {
        const google = this.#nastroyka('google');
        return {
          vidove: this.#vsichki('SELECT id FROM vidove WHERE iztrit = 0 ORDER BY id').map(({ id }) => ({ ...this.#vid(id), predstoyat: this.#edin(`SELECT COUNT(*) AS x FROM rezervatsii WHERE vid = ? AND ${AKTIVNI} AND kray > ?`, id, Date.now()).x })), vsichkiNachini: NACHINI, mesta: MESTA, upravitel, grafik: this.#nastroyka('grafik'), praznitsi: this.#nastroyka('praznitsi'),
          izklyucheniya: this.#vsichki('SELECT * FROM izklyucheniya WHERE data >= ? ORDER BY data', dataNa(Date.now())).map((x) => ({ ...x, chasove: JSON.parse(x.chasove) })),
          praznichni: [0, 1].flatMap((g) => [...praznitsi(Number(dataNa(Date.now()).slice(0, 4)) + g)]).filter(([d]) => d >= dataNa(Date.now())).sort().slice(0, 14),
          nastroyki: Object.fromEntries(['mesta', 'napomnyane', 'pazi', 'izvestiya', 'nachini'].map((k) => [k, this.#nastroyka(k)])),
          google: { vklyuchen: meet.vklyuchen(this.env), svarzan: Boolean(google), ot: google?.ot ?? null, greshka: google?.greshka ?? null },
          ...(upravitel && { ekip: this.#vsichki('SELECT * FROM ekip ORDER BY imeyl') }),
        };
      }
      case 'POST vid': {
        const { vid, greshka } = chistVid(t);
        if (greshka) return otkaz(422, greshka);
        if (t.id && (this.#vid(t.id)?.iztrit ?? 1)) return otkaz(404, 'Няма такъв вид резервация.');
        this.#zapishiVid(vid, t.id ? Number(t.id) : null);
        return { ok: true };
      }
      case 'POST iztriyvid': {
        if (this.#vid(t.id)?.iztrit ?? 1) return otkaz(404, 'Няма такъв вид резервация.');
        this.sql.exec('UPDATE vidove SET iztrit = 1, aktiven = 0 WHERE id = ?', Number(t.id));
        this.#chistiVidove();
        return { ok: true };
      }
      case 'POST grafik': {
        const g = chistGrafik(t.grafik);
        if (!g) return otkaz(422, 'Проверете часовете: краят е след началото, а интервалите не се застъпват.');
        this.#zapazi('grafik', g);
        this.#zapazi('praznitsi', t.praznitsi === true);
        return { ok: true };
      }
      case 'POST izklyuchenie': {
        const ot = String(t.ot ?? ''), kray = String(t.do || t.ot || ''), chasove = chistiChasove(t.chasove ?? []);
        if (!dataLi(ot) || !dataLi(kray) || kray < ot || kray > plyusDni(ot, 92)) return otkaz(422, 'Изберете период до три месеца.');
        if (!chasove) return otkaz(422, 'Проверете часовете: краят е след началото.');
        for (let d = ot; d <= kray; d = plyusDni(d, 1)) this.sql.exec('INSERT OR REPLACE INTO izklyucheniya VALUES (?, ?, ?)', d, JSON.stringify(chasove), red(t.belezhka, 80));
        // Записаните остават: екипът решава дали да ги премести.
        const izvan = this.#vsichki(`SELECT nachalo, kray FROM rezervatsii WHERE ${AKTIVNI} AND nachalo >= ? AND nachalo < ?`, Math.max(Date.now(), vMs(ot, '00:00')), vMs(kray, '24:00')).filter((x) => { const d = dataNa(x.nachalo); return !chasove.some(([a, b]) => vMs(d, a) <= x.nachalo && x.kray <= vMs(d, b)); });
        return { ok: true, izvan: izvan.length };
      }
      case 'POST mahniizklyuchenie': this.sql.exec('DELETE FROM izklyucheniya WHERE data = ?', String(t.data ?? '')); return { ok: true };
      case 'POST nastroyki': {
        const { nastroyki, greshka } = chistiNastroyki(t);
        if (greshka) return otkaz(422, greshka);
        for (const [k, x] of Object.entries(nastroyki)) this.#zapazi(k, x);
        return gotovo();
      }
      case 'POST ekip': {
        const m = poshta(t.imeyl);
        if (!imeylLi(m)) return otkaz(422, 'Въведете имейл като ime@primer.bg.');
        this.sql.exec('INSERT OR IGNORE INTO ekip VALUES (?, ?)', m, Date.now());
        return { ok: true };
      }
      case 'POST izvadi':
        this.sql.exec('DELETE FROM ekip WHERE imeyl = ?', poshta(t.imeyl));
        if (!this.#eEkip(poshta(t.imeyl))) this.sql.exec('DELETE FROM telefoni WHERE komu = ?', `ekip:${poshta(t.imeyl)}`);
        return { ok: true };
      case 'POST telefon': return this.#telefon(`ekip:${az.imeyl}`, t, prilozhenie);
      case 'POST izklyuchigoogle': this.sql.exec("DELETE FROM nastroyki WHERE ime = 'google'"); return { ok: true };
    }
    return otkaz(404, 'Няма такъв адрес.');
  }
  svarzhiGoogle(klyuch) { this.#zapazi('google', { klyuch, ot: Date.now(), greshka: null }); }
  #zapomniGoogle(e) {
    console.error('Google Meet:', e?.message);
    const g = this.#nastroyka('google');
    if (g) this.#zapazi('google', { ...g, greshka: e?.otkazan ? 'Google вече не приема връзката. Свържете акаунта отново.' : e?.prichina === 'SERVICE_DISABLED' ? 'Google Meet REST API не е включен в Google Cloud. Включете го и пробвайте пак след няколко минути.' : 'Последният опит за връзка не успя.' });
  }

  // ---- писма, напомняния и чистене
  async #nasrochi() {
    const h = this.#nastroyka('napomnyane'), chisti = this.#nastroyka('chisteno') ?? 0;
    const pismo = this.#edin('SELECT MIN(sled) AS x FROM opashka').x, sreshta = h ? this.#edin("SELECT MIN(nachalo) AS x FROM rezervatsii WHERE sastoyanie = 'potvardena' AND napomneno = 0").x : null;
    await this.ctx.storage.setAlarm(Math.max(Date.now(), Math.min(pismo ?? Infinity, sreshta ? sreshta - h * CHAS : Infinity, chisti + DEN)));
  }
  async alarm() {
    const sega = Date.now(), h = this.#nastroyka('napomnyane');
    if (h) for (const r of this.#vsichki("SELECT id, nachalo FROM rezervatsii WHERE sastoyanie = 'potvardena' AND napomneno = 0 AND nachalo <= ?", sega + h * CHAS)) {
      this.sql.exec('UPDATE rezervatsii SET napomneno = 1 WHERE id = ?', r.id);
      if (r.nachalo > sega) this.#pismo('napomnyane', r.id);
    }
    for (const p of this.#vsichki('SELECT * FROM opashka WHERE sled <= ? ORDER BY n LIMIT 20', Date.now())) {
      try { await this.#izprati(p); this.sql.exec('DELETE FROM opashka WHERE n = ?', p.n); } catch (g) {
        console.error(`Писмо „${p.pismo}“, опит ${p.opit + 1}:`, g?.message);
        if (p.opit + 1 >= NAY_MNOGO_OPITI) {
          this.sql.exec('DELETE FROM opashka WHERE n = ?', p.n);
          this.#otbelezhi(p.rezervatsiya, { ime: 'Системата' }, `Писмото до ${p.pismo.startsWith('ekip') ? 'екипа' : 'клиента'} не можа да се изпрати`);
        } else this.sql.exec('UPDATE opashka SET opit = opit + 1, sled = ? WHERE n = ?', Date.now() + Math.min(NAY_RYADKO, 20_000 * 2 ** p.opit), p.n);
      }
    }
    if ((this.#nastroyka('chisteno') ?? 0) + DEN <= sega) this.#chisti(sega);
    await this.#nasrochi();
  }
  async #izprati({ pismo: ime, rezervatsiya, danni, opit }) {
    const telefon = ime.startsWith('tel_'), pismo = telefon ? ime.slice(4) : ime;
    let r = this.#edin('SELECT * FROM rezervatsii WHERE id = ?', rezervatsiya);
    // Докато писмото е чакало, резервацията може да се е променила. Тогава за новото има друго писмо.
    const zaSastoyanie = { poluchena: 'chaka', potvardena: 'potvardena', premestena: 'potvardena', napomnyane: 'potvardena', vrazka: 'potvardena', otkazana: 'otkazana' }[pismo];
    if (!r || (zaSastoyanie && r.sastoyanie !== zaSastoyanie) || (pismo === 'napomnyane' && r.nachalo < Date.now())) return;
    if (telefon) return this.#naTelefona(pismo, r, JSON.parse(danni));
    const google = this.#nastroyka('google');
    if (r.nachin === 'meet' && !r.vrazka && r.sastoyanie === 'potvardena' && google) {
      try {
        const v = await meet.staya(this.env, google.klyuch);
        this.sql.exec("UPDATE rezervatsii SET vrazka = ? WHERE id = ? AND vrazka = ''", v, r.id);
        if (google.greshka) this.#zapazi('google', { ...google, greshka: null });
      } catch (e) {
        this.#zapomniGoogle(e);
        if (!e?.otkazan && opit + 1 < OPITI_MEET) throw e; // после писмото тръгва без връзка, а екипът я слага на ръка
      }
      r = this.#edin('SELECT * FROM rezervatsii WHERE id = ?', rezervatsiya);
      if (!r || (zaSastoyanie && r.sastoyanie !== zaSastoyanie)) return;
    }
    const oshte = JSON.parse(danni), do_ = pismo.startsWith('ekip') ? this.#poluchateli(oshte.bez) : [r.imeyl].filter(Boolean);
    if (do_.length) await pisma.prati(this.env, do_, pismo, r, { ...oshte, klyuch: await this.#klyuch(r.id), srok: this.#srok(r) });
  }
  #chistiVidove() { this.sql.exec('DELETE FROM vidove WHERE iztrit = 1 AND id NOT IN (SELECT vid FROM rezervatsii)'); }
  #chisti(sega) {
    const d = new Date(sega);
    d.setUTCMonth(d.getUTCMonth() - this.#nastroyka('pazi'));
    this.ctx.storage.transactionSync(() => {
      this.sql.exec('DELETE FROM zhurnal WHERE rezervatsiya IN (SELECT id FROM rezervatsii WHERE kray < ?)', d.getTime());
      this.sql.exec('DELETE FROM rezervatsii WHERE kray < ?', d.getTime());
      this.#chistiVidove();
      this.sql.exec("DELETE FROM telefoni WHERE komu LIKE 'r:%' AND substr(komu, 3) NOT IN (SELECT id FROM rezervatsii WHERE kray > ?)", sega);
      for (const t of ['sesii', 'chakashti', 'granitsi', 'zatelefona']) this.sql.exec(`DELETE FROM ${t} WHERE do < ?`, sega);
      this.sql.exec('DELETE FROM izklyucheniya WHERE data < ?', plyusDni(dataNa(sega), -31));
      this.#zapazi('chisteno', sega);
    });
  }

  // ---- справката за длъжностното лице в id
  obrabotvane({ profil, imeyl }) {
    const koga = (ms) => new Date(ms).toISOString();
    const moi = this.#vsichki('SELECT * FROM rezervatsii WHERE profil = ? OR (imeyl = ? AND profil IS NULL) ORDER BY nachalo DESC', String(profil ?? ''), poshta(imeyl));
    return {
      nameren: moi.length > 0, nepalno: [], belezhki: [],
      pravila: { zashto: 'За записване и провеждане на консултации.', koy: 'Операторите на БУЛАДМИН. Google получава данни само при среща в Google Meet.', srok: `${this.#nastroyka('pazi')} месеца след срещата.` },
      danni: moi.map((r) => ({ ime: `Резервация ${r.n + 1000}`, redove: [['Вид', r.vidIme], ['Час', pisma.koga(r.nachalo)], ['Име', r.ime], ['Имейл', r.imeyl], ['Телефон', r.telefon], ['Как се чуваме', NACHINI[r.nachin].ime], ['Къде се намира', MESTA[r.kade]], ['Бележка', r.belezhka], ['Вътрешна бележка', r.vatreshna], ['Причина за отказ', r.prichina]].filter(([, x]) => x) })),
      zapisi: moi.flatMap((r) => this.#vsichki('SELECT * FROM zhurnal WHERE rezervatsiya = ?', r.id).map((z) => ({ koga: koga(z.koga), kade: `Резервация ${r.n + 1000}`, koy: z.koy, kakvo: z.kakvo, ekip: z.ekip === 1 }))),
    };
  }
}
