// Времето: българско работно време, официални празници и свободни часове. Чисти функции, без база.
export const ZONA = 'Europe/Sofia', MIN = 60_000, CHAS = 60 * MIN, DEN = 24 * CHAS;
const formati = new Map();
function chasti(ms, zona) {
  if (!formati.has(zona)) formati.set(zona, new Intl.DateTimeFormat('en-CA', { timeZone: zona, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }));
  return Object.fromEntries(formati.get(zona).formatToParts(ms).map((x) => [x.type, x.value]));
}
export const zonaLi = (z) => { try { new Intl.DateTimeFormat('bg', { timeZone: z }); return typeof z === 'string' && z.length > 0 && z.length <= 64; } catch { return false; } };
/** Денят по българско време: '2027-01-04'. */
export const dataNa = (ms, zona = ZONA) => { const c = chasti(ms, zona); return `${c.year}-${c.month}-${c.day}`; };
/** Българска дата и час към милисекунди, с лятното време. */
export function vMs(data, chas) {
  const iskan = Date.parse(`${data}T${chas === '24:00' ? '00:00' : chas}:00Z`) + (chas === '24:00' ? DEN : 0);
  const razlika = (ms) => { const c = chasti(ms, ZONA); return Date.parse(`${c.year}-${c.month}-${c.day}T${c.hour}:${c.minute}:00Z`) - ms; };
  return iskan - razlika(iskan - razlika(iskan));
}
export const dataLi = (d) => typeof d === 'string' && /^20\d\d-\d\d-\d\d$/.test(d) && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().startsWith(d);
export const plyusDni = (data, n) => new Date(Date.parse(data) + n * DEN).toISOString().slice(0, 10);
/** 1 е понеделник, 7 е неделя. */
export const denOtSedmitsata = (data) => new Date(data).getUTCDay() || 7;

/** Православният Великден по григорианския календар (важи до 2099 г.). */
export function velikden(g) {
  const d = (19 * (g % 19) + 15) % 30, e = (2 * (g % 4) + 4 * (g % 7) - d + 34) % 7, m = d + e + 114;
  return plyusDni(`${g}-${String(Math.floor(m / 31)).padStart(2, '0')}-${String((m % 31) + 1).padStart(2, '0')}`, 13);
}
const poGodini = new Map();
/** Официалните празници по чл. 154 от Кодекса на труда, с почивните дни след празник в събота или неделя. */
export function praznitsi(g) {
  if (poGodini.has(g)) return poGodini.get(g);
  const x = new Map(), v = velikden(g);
  for (const [n, ime] of [[-2, 'Разпети петък'], [-1, 'Велика събота'], [0, 'Великден'], [1, 'Велики понеделник']]) x.set(plyusDni(v, n), ime);
  const postoyanni = [['01-01', 'Нова година'], ['03-03', 'Освобождението на България'], ['05-01', 'Ден на труда'], ['05-06', 'Гергьовден'], ['05-24', 'Ден на българската просвета'], ['09-06', 'Съединението'], ['09-22', 'Независимостта'], ['12-24', 'Бъдни вечер'], ['12-25', 'Коледа'], ['12-26', 'Коледа']].map(([d, ime]) => [`${g}-${d}`, ime]);
  for (const [d, ime] of postoyanni) if (!x.has(d)) x.set(d, ime);
  for (const [d, ime] of postoyanni) {
    if (denOtSedmitsata(d) < 6) continue;
    let p = d;
    do p = plyusDni(p, 1); while (denOtSedmitsata(p) > 5 || x.has(p));
    x.set(p, `Почивен ден за ${ime}`);
  }
  poGodini.set(g, x);
  return x;
}
export const praznikNa = (data) => praznitsi(Number(data.slice(0, 4))).get(data) ?? null;

const chasLi = (c) => /^(([01]\d|2[0-3]):[0-5]\d|24:00)$/.test(c);
/** Подредени и незастъпващи се часове [['08:00','12:00'],…] или null, ако нещо не е наред. */
export function chistiChasove(x) {
  if (!Array.isArray(x) || x.length > 6) return null;
  const r = x.map((y) => (Array.isArray(y) ? [String(y[0]), String(y[1])] : ['', ''])).sort((a, b) => a[0].localeCompare(b[0]));
  return r.every(([a, b], i) => chasLi(a) && chasLi(b) && a < b && (!i || r[i - 1][1] <= a)) ? r : null;
}
/** График { 1: [...], …, 7: [...] } или null. */
export function chistGrafik(x) {
  const g = {};
  for (let d = 1; d <= 7; d++) { g[d] = chistiChasove(x?.[d] ?? []); if (!g[d]) return null; }
  return g;
}
/** Часовете за един ден: изключението е над празника, а празникът е над графика. */
export function chasoveZa(data, { grafik, izklyucheniya, spazvaPraznitsi }) {
  const i = izklyucheniya.get(data);
  if (i) return i.chasove;
  return spazvaPraznitsi && praznikNa(data) ? [] : grafik[denOtSedmitsata(data)] ?? [];
}

/** Има ли място: в никой момент от [ot, do) заетите не стигат `mesta`. */
export function imaMyasto(ot, kray, zaeti, mesta) {
  const z = zaeti.filter((r) => r.ot < kray && r.do > ot);
  return z.length < mesta || [ot, ...z.map((r) => r.ot).filter((t) => t > ot)].every((t) => z.filter((r) => r.ot <= t && r.do > t).length < mesta);
}
/** Началата на свободните часове от `ot` до `do` (дати, включително). */
export function svobodni({ ot, do: kray, minuti, pauza, stapka, naiRano, naiKasno, zaeti, mesta, pravila }) {
  const r = [];
  for (let d = ot; d <= kray; d = plyusDni(d, 1)) {
    for (const [a, b] of chasoveZa(d, pravila)) {
      const krai = vMs(d, b);
      for (let t = vMs(d, a); t + minuti * MIN <= krai; t += stapka * MIN) {
        if (t >= naiRano && t <= naiKasno && imaMyasto(t, t + (minuti + pauza) * MIN, zaeti, mesta)) r.push(t);
      }
    }
  }
  return r;
}
