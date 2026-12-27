// Записването на час. Изборът се пази в раздела, докато човекът отиде да влезе в профила си и се върне.
import { cheti, prati } from './obshto/api.js';
import { $, h } from './obshto/html.js';
import { gore } from './obshto/gore.js';
import { EN } from './obshto/ezik.js';
import { kalendar } from './obshto/kalendar.js';
import { BG, MOYATA, chas, drug, koga } from './obshto/vreme.js';

const f = $('#zapis'), POMNI = 'zapis', POLETA = ['vid', 'kade', 'nachin', 'zona', 'ime', 'imeyl', 'telefon', 'belezhka'];
let x, nachalo = null, zaredenVid = null;
const st = (ime) => f.elements[ime]?.value ?? '';
const vid = () => x.vidove.find((v) => String(v.id) === st('vid'));
const zona = () => (st('kade') === 'chuzhbina' ? st('zona') : BG);
const zonaIme = (z) => z.replace(/_/g, ' ').replace('/', ', ');
const radio = (ime, stoynost, zaglavie, tekst, izbran) => h`<label class="izbor"><input type="radio" name="${ime}" value="${stoynost}" ${izbran ? 'checked' : ''}><span><b>${zaglavie}</b>${tekst && h`<span class="s">${tekst}</span>`}</span></label>`;

const kal = kalendar($('#kalendar'), {
  vzemi: async (ot, kray) => (await cheti(`svobodni?vid=${st('vid')}&ot=${ot}&do=${kray}`)).chasove,
  izbran: (t) => { nachalo = t; if (t) greshka(''); obobshti(); },
});
function nachinite() {
  const v = vid(), sega = st('nachin'), moga = x.nachini[st('kade')].filter((n) => v.nachini.includes(n));
  $('#nachini').innerHTML = moga.length ? moga.map((n, i) => radio('nachin', n, x.vsichkiNachini[n].ime, x.vsichkiNachini[n].kak, moga.includes(sega) ? n === sega : !i)).join('') : h`<p class="vazhno">За избраното място няма начин за разговор. Пишете ни на call@buladmin.eu.</p>`;
}
/** Показва наново всичко, което зависи от избора. */
function obobshti() {
  const v = vid(), n = x.vsichkiNachini[st('nachin')], z = zona(), chuzhbina = st('kade') === 'chuzhbina';
  $('#zonata').hidden = !chuzhbina;
  $('#vremeto').textContent = chuzhbina && nachalo ? `Избраният час е ${chas(nachalo)} ч. българско време.` : chuzhbina ? 'Изберете час. Ще видите и колко е в България.' : 'Часовете са по българско време.';
  $('#telefon-kak').textContent = n?.telefon ? (chuzhbina ? 'С кода на държавата, например +49 151 23456789. На него ще ви се обадим.' : 'На него ще ви се обадим.') : 'По желание, ако връзката прекъсне.';
  $('#obobshtenie').innerHTML = h`<dt>Резервация</dt><dd>${v.ime}<span class="s">${v.minuti} минути${v.tsena && `, ${v.tsena.toLowerCase()}`}</span></dd><dt>Кога</dt><dd>${nachalo ? h`${koga(nachalo, z)} ч.${drug(nachalo, z) && h`<span class="s">${koga(nachalo)} ч. българско време</span>`}` : 'Още не сте избрали час'}</dd><dt>Как</dt><dd>${n?.ime ?? ''}</dd>`;
  $('#usloviyata').innerHTML = h`${v.usloviya && h`<p class="vazhno usloviya">${v.usloviya}</p>`}<p class="s">${v.otkazDo ? `Може да преместите или откажете часа до ${v.otkazDo} ${v.otkazDo === 1 ? 'час' : 'часа'} по-рано.` : 'Може да преместите или откажете часа, докато започне.'}</p>`;
  $('#zapazi').textContent = v.potvarzhdenie ? 'Изпратете заявката' : 'Запазете часа';
}
const zapomni = () => { try { sessionStorage.setItem(POMNI, JSON.stringify({ ...Object.fromEntries(POLETA.map((k) => [k, st(k)])), nachalo })); } catch { /* частен режим */ } };
function pomnenoto() { try { const p = JSON.parse(sessionStorage.getItem(POMNI)); sessionStorage.removeItem(POMNI); return p; } catch { return null; } }

function greshka(tekst, pole) {
  $('#greshka').textContent = tekst;
  const e = pole && f.elements[pole];
  if (!e?.setAttribute) return;
  e.setAttribute('aria-invalid', 'true');
  e.focus();
}
f.addEventListener('input', (e) => { e.target.removeAttribute('aria-invalid'); $('#greshka').textContent = ''; });
f.addEventListener('change', (e) => {
  if (!['vid', 'kade', 'nachin', 'zona'].includes(e.target.name)) return;
  if (e.target.name === 'vid' || e.target.name === 'kade') nachinite();
  if (e.target.name === 'vid' && st('vid') !== zaredenVid) { zaredenVid = st('vid'); nachalo = null; kal.obnovi({ zona: zona(), otnachalo: true }); } else if (e.target.name !== 'nachin') kal.obnovi({ zona: zona() });
  obobshti();
});
f.addEventListener('submit', async (e) => {
  e.preventDefault();
  greshka('');
  if (!nachalo) { greshka('Изберете ден и час.'); $('#kalendar').scrollIntoView({ block: 'center' }); return; }
  const b = $('#zapazi');
  b.disabled = true;
  try {
    const { klyuch } = await prati('rezerviray', { ...Object.fromEntries(POLETA.map((k) => [k, st(k)])), zona: st('kade') === 'chuzhbina' ? st('zona') : BG, vid: Number(st('vid')), nachalo, ezik: EN ? 'en' : 'bg', saglasen: f.elements.saglasen.checked });
    location.assign(`/rezervatsiya/?nova#${klyuch}`);
  } catch (g) {
    greshka(g.message, g.pole);
    if (g.zaet) { nachalo = null; kal.obnovi({ izbor: null }); obobshti(); }
    b.disabled = false;
  }
});

try {
  x = await cheti('nachalo');
  // Приложението тръгва оттук. Екипът отива направо в календара си.
  if (new URLSearchParams(location.search).has('app')) { if (x.az?.ekip) location.replace('/operator/'); else history.replaceState(null, '', '/'); }
  gore(x);
  if (new URLSearchParams(location.search).get('greshka') === 'vhod') { $('#obshta').textContent = 'Влизането не успя. Опитайте пак или запазете час без профил.'; history.replaceState(null, '', '/'); }
  if (!x.vidove.length) $('#uvod').textContent = 'В момента не приемаме резервации онлайн. Пишете ни на call@buladmin.eu.';
  else {
    const p = pomnenoto(), izb = x.vidove.find((v) => String(v.id) === p?.vid) ?? x.vidove[0], kade = p?.kade || (MOYATA === BG ? 'bg' : 'chuzhbina');
    $('#vidove').innerHTML = x.vidove.map((v) => radio('vid', v.id, v.ime, [`${v.minuti} минути${v.tsena ? `, ${v.tsena.toLowerCase()}` : ''}`, v.opisanie].filter(Boolean).join('. '), v === izb)).join('');
    $('#kade').innerHTML = Object.entries(x.mesta).map(([k, ime]) => radio('kade', k, ime, '', k === kade)).join('');
    const zoni = [...new Set([MOYATA, ...(Intl.supportedValuesOf?.('timeZone') ?? []), BG])];
    f.elements.zona.innerHTML = zoni.map((z) => h`<option value="${z}">${zonaIme(z)}${z === MOYATA ? ' (вашето време)' : ''}</option>`).join('');
    if (zoni.includes(p?.zona)) f.elements.zona.value = p.zona;
    nachinite();
    if (p) for (const e of f.querySelectorAll('[name=nachin]')) if (e.value === p.nachin) e.checked = true;
    for (const k of ['ime', 'imeyl', 'telefon', 'belezhka']) f.elements[k].value = p?.[k] ?? '';
    if (x.az) {
      f.elements.ime.value ||= x.az.ime;
      f.elements.imeyl.value = x.az.imeyl;
      f.elements.imeyl.readOnly = true;
      $('#sprofil').textContent = 'Влезли сте с профила си в БУЛАДМИН. Резервацията ще е в „Моите резервации“.';
    } else {
      $('#sprofil').innerHTML = h`Имате профил в БУЛАДМИН? <a href="/api/auth/buladmin/start?kam=/">Влезте с него</a> и ще попълним името и имейла ви.`;
    }
    for (const a of document.querySelectorAll('a[href^="/api/"]')) a.addEventListener('click', zapomni);
    nachalo = p?.nachalo ?? null;
    zaredenVid = String(izb.id);
    f.hidden = false;
    obobshti();
    kal.obnovi({ zona: zona(), ...(nachalo && { izbor: nachalo }) });
  }
} catch (g) { $('#obshta').textContent = g.message; }
