// Месечен календар със свободните часове. Ползва се при записване и при преместване.
import { $, h } from './html.js';
import { BG, chas, data, denNa, denNomer, plyus } from './vreme.js';
const DNI = [['пн', 'понеделник'], ['вт', 'вторник'], ['ср', 'сряда'], ['чт', 'четвъртък'], ['пт', 'петък'], ['сб', 'събота'], ['нд', 'неделя']];
const sMesets = (m, n) => { const d = new Date(`${m}-01`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 7); };

/** `vzemi(ot, do)` връща началата на свободните часове; `izbran(ms)` се вика при избор, с null при отказ от него. */
export function kalendar(kade, { vzemi, izbran, napred = 365 }) {
  let zona = BG, mesets = data(Date.now()).slice(0, 7), den = null, izbor = null, po = new Map(), broyach = 0, tarsi = true;
  const krayniyat = () => data(Date.now() + napred * 864e5, zona).slice(0, 7);
  async function zaredi(fokus) {
    const n = ++broyach, pravi = mesets;
    kade.setAttribute('aria-busy', 'true');
    let chasove;
    try { chasove = await vzemi(plyus(`${pravi}-01`, -1), plyus(`${sMesets(pravi, 1)}-01`, 1)); } catch (g) {
      if (n !== broyach) return;
      kade.removeAttribute('aria-busy');
      kade.innerHTML = h`<p class="greshka" role="alert">${g.message}</p><button type="button" class="buton vtori" data-pak>Опитайте пак</button>`;
      return;
    }
    if (n !== broyach) return;
    po = new Map();
    for (const t of chasove) { const d = data(t, zona); if (d.startsWith(pravi)) po.set(d, [...(po.get(d) ?? []), t]); }
    // При първо отваряне показваме най-близкия месец със свободни часове.
    if (tarsi && !po.size && mesets < krayniyat()) { mesets = sMesets(mesets, 1); return zaredi(fokus); }
    tarsi = false;
    if (!po.has(den)) den = [...po.keys()][0] ?? null;
    if (izbor !== null && !chasove.includes(izbor)) { izbor = null; izbran(null); }
    kade.removeAttribute('aria-busy');
    risuvay(fokus);
  }
  function risuvay(fokus) {
    const parvi = `${mesets}-01`, broy = new Date(Date.UTC(Number(mesets.slice(0, 4)), Number(mesets.slice(5)), 0)).getUTCDate();
    const kletki = Array.from({ length: broy }, (_, i) => plyus(parvi, i));
    kade.innerHTML = h`<div class="kalendar"><div>
      <div class="mesets"><button type="button" class="strelka" data-mesets="-1" aria-label="Предишен месец" ${mesets <= data(Date.now(), zona).slice(0, 7) ? 'disabled' : ''}>‹</button><b aria-live="polite">${denNa(parvi, { month: 'long', year: 'numeric' })}</b><button type="button" class="strelka" data-mesets="1" aria-label="Следващ месец" ${mesets >= krayniyat() ? 'disabled' : ''}>›</button></div>
      <div class="dni">${DNI.map(([k, d]) => h`<span title="${d}">${k}</span>`)}${Array.from({ length: denNomer(parvi) - 1 }, () => h`<i></i>`)}${kletki.map((d) => h`<button type="button" data-den="${d}" aria-pressed="${d === den}" aria-label="${denNa(d)}${po.has(d) ? '' : ', няма свободни часове'}" ${po.has(d) ? '' : 'disabled'}>${Number(d.slice(8))}</button>`)}</div>
    </div><div>${den ? h`<div class="mesets"><b>${denNa(den)}</b></div><div class="chasove">${po.get(den).map((t) => h`<button type="button" data-chas="${t}" aria-pressed="${t === izbor}">${chas(t, zona)}</button>`)}</div>` : h`<p class="vazhno">Няма свободни часове този месец. Вижте следващия.</p>`}</div></div>`;
    if (fokus) $(fokus, kade)?.focus();
  }
  kade.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pak !== undefined) zaredi();
    else if (b.dataset.mesets) { mesets = sMesets(mesets, Number(b.dataset.mesets)); den = null; zaredi(`[data-mesets="${b.dataset.mesets}"]`); }
    else if (b.dataset.den) { den = b.dataset.den; risuvay(`[data-den="${den}"]`); }
    else if (b.dataset.chas) { izbor = Number(b.dataset.chas); risuvay(`[data-chas="${izbor}"]`); izbran(izbor); }
  });
  return {
    /** Зарежда наново: друг вид, друга зона или зает междувременно час. */
    obnovi({ zona: z, izbor: i, otnachalo } = {}) {
      if (z) zona = z;
      if (i !== undefined) { izbor = i; if (i) { den = data(i, zona); mesets = den.slice(0, 7); tarsi = false; } }
      if (otnachalo) { mesets = data(Date.now(), zona).slice(0, 7); den = null; izbor = null; tarsi = true; }
      else if (izbor) { den = data(izbor, zona); mesets = den.slice(0, 7); } else den = null;
      return zaredi();
    },
  };
}
