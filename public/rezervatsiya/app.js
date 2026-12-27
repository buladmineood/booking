// Една резервация: подробности, преместване и отказ. Ключът е след # и не стига до дневници.
import { cheti, forma, prati } from '../obshto/api.js';
import { $, h } from '../obshto/html.js';
import { APP, izvestiya } from '../obshto/izvestiya.js';
import { gore } from '../obshto/gore.js';
import { kalendar } from '../obshto/kalendar.js';
import { BG, drug, koga } from '../obshto/vreme.js';
import { SASTOYANIYA } from '../obshto/sastoyaniya.js';

const klyuch = location.hash.slice(1), ekran = $('#ekran'), nova = new URLSearchParams(location.search).has('nova');
let r;
const zona = () => r.zona || BG;
function pokazhi(saobshtenie) {
  const zaglavie = { chaka: 'Заявката ви чака потвърждение', potvardena: r.minala ? 'Часът е минал' : 'Часът ви е запазен', otkazana: 'Часът е отказан', izpalnena: 'Срещата е проведена', neyavil: 'Срещата не се състоя' }[r.sastoyanie], predstoi = r.sastoyanie === 'potvardena' && !r.minala;
  ekran.innerHTML = h`<h1 tabindex="-1">${zaglavie}</h1>
    ${saobshtenie && h`<p class="vazhno">${saobshtenie}</p>`}
    <section class="karta"><dl class="fakti"><dt>Резервация</dt><dd>${r.vidIme}<span class="s">№ ${r.nomer} <span class="znak ${r.sastoyanie}">${SASTOYANIYA[r.sastoyanie]}</span></span></dd>
      <dt>Кога</dt><dd>${koga(r.nachalo, zona())} ч.${drug(r.nachalo, zona()) && h`<span class="s">${koga(r.nachalo)} ч. българско време</span>`}</dd>
      <dt>Как</dt><dd>${r.nachinIme}<span class="s">${predstoi && r.meet ? (r.vrazka ? h`<a href="${r.vrazka}" target="_blank" rel="noreferrer">${r.vrazka}</a>` : 'Връзката ще получите по имейл.') : predstoi ? r.kak : ''}</span></dd>
      <dt>За кого</dt><dd>${r.ime}<span class="s">${[r.imeyl, r.telefon].filter(Boolean).join(', ')}</span></dd>
      ${r.belezhka && h`<dt>Бележка</dt><dd class="usloviya">${r.belezhka}</dd>`}${r.prichina && h`<dt>Причина</dt><dd>${r.prichina}</dd>`}</dl>
      <div class="butoni">${r.mozhe && h`<button type="button" class="buton" id="premesti">Преместете за друг час</button>`}${predstoi && h`<button type="button" class="buton vtori" id="fayl">Добавете в календара</button>`}${r.mozhe && h`<button type="button" class="buton opasen" id="otkazhi">Откажете часа</button>`}${r.sastoyanie === 'otkazana' && h`<a class="buton" href="/">Запазете друг час</a>`}</div>
      ${!r.minala && ['chaka', 'potvardena'].includes(r.sastoyanie) && h`<p class="s pod">${r.mozhe ? h`Промяна онлайн е възможна до ${koga(r.srok, zona())} ч.` : h`Срокът за промяна онлайн изтече. Пишете ни на <a href="mailto:call@buladmin.eu">call@buladmin.eu</a>.`}</p>`}
      <p class="greshka" id="greshka" role="alert"></p></section>
    <div id="promyana"></div><div id="telefon"></div>
    ${r.usloviya && h`<section class="karta"><h2>Условия</h2><p class="usloviya">${r.usloviya}</p></section>`}`;
  $('#premesti')?.addEventListener('click', premesti);
  $('#otkazhi')?.addEventListener('click', otkazhi);
  $('#fayl')?.addEventListener('click', fayl);
  if (!r.minala && ['chaka', 'potvardena'].includes(r.sastoyanie)) izvestiya($('#telefon'), 'moya/telefon', { klyuch }, 'Съобщаваме, ако променим часа ви, и ви напомняме за него.').catch(() => {});
  if (saobshtenie) $('h1').focus();
}
function premesti() {
  const kade = $('#promyana');
  kade.innerHTML = h`<section class="karta"><h2 tabindex="-1">Изберете нов час</h2><p class="s">${zona() === BG ? 'Часовете са по българско време.' : `Часовете са по ${zona().replace(/_/g, ' ').replace('/', ', ')}.`}</p><div id="kalendar"></div><p class="greshka" id="gr" role="alert"></p><div class="butoni pod"><button type="button" class="buton" id="da" disabled>Изберете час</button><button type="button" class="buton vtori" id="ne">Оставете стария</button></div></section>`;
  let nov = null;
  const da = $('#da'), kal = kalendar($('#kalendar'), { vzemi: async (ot, kray) => (await prati('moya/svobodni', { klyuch, ot, do: kray })).chasove, izbran: (t) => { nov = t; da.disabled = !t; da.textContent = t ? `Преместете за ${koga(t, zona())} ч.` : 'Изберете час'; } });
  kal.obnovi({ zona: zona() });
  $('h2', kade).focus();
  $('#ne').addEventListener('click', () => { kade.innerHTML = ''; $('#premesti').focus(); });
  da.addEventListener('click', async () => {
    da.disabled = true; $('#gr').textContent = '';
    try { r = await prati('moya/premesti', { klyuch, nachalo: nov }); pokazhi(r.sastoyanie === 'chaka' ? 'Получихме новия час. Ще ви пишем, когато го потвърдим.' : 'Часът е преместен. Изпратихме ви писмо с новия.'); } catch (g) { $('#gr').textContent = g.message; if (g.zaet) kal.obnovi({ izbor: null }); else da.disabled = false; }
  });
}
function otkazhi() {
  const kade = $('#promyana');
  kade.innerHTML = h`<form class="karta"><h2 tabindex="-1">Да откажем ли часа?</h2><label>Причина (по желание)<input name="prichina" maxlength="300"></label><p class="greshka" role="alert"></p><div class="butoni"><button class="buton opasen">Да, откажете го</button><button type="button" class="buton vtori" id="ne">Не, оставете го</button></div></form>`;
  $('h2', kade).focus();
  $('#ne').addEventListener('click', () => { kade.innerHTML = ''; $('#otkazhi').focus(); });
  forma($('form', kade), async (d) => { r = await prati('moya/otkazhi', { klyuch, prichina: d.get('prichina') }); pokazhi('Отказахме часа. Изпратихме ви писмо.'); });
}
async function fayl() {
  if (APP) { location.href = `prilozhenie://kalendar?${new URLSearchParams({ ot: r.nachalo, do: r.kray, ime: `БУЛАДМИН: ${r.vidIme}`, kade: r.vrazka, opisanie: `${r.nachinIme}. ${location.href}` }).toString().replace(/\+/g, '%20')}`; return; }
  try {
    const { ics } = await prati('moya/kalendar', { klyuch }), a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'buladmin.ics';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
  } catch (g) { $('#greshka').textContent = g.message; }
}
cheti('nachalo').then(gore).catch(() => {});
try {
  r = await prati('moya', { klyuch });
  if (nova) history.replaceState(null, '', `${location.pathname}#${klyuch}`);
  pokazhi(nova && `Изпращаме писмо на ${r.imeyl}. От връзката в него се връщате тук. Ако го няма до няколко минути, проверете и нежеланата поща.`);
  // Връзката за Google Meet се прави няколко секунди след записването.
  if (nova && r.meet && !r.vrazka && r.sastoyanie === 'potvardena') setTimeout(async () => { try { const n = await prati('moya', { klyuch }); if (n.vrazka && !$('#promyana').firstChild) { r = n; pokazhi(); } } catch { /* ще дойде с писмото */ } }, 6000);
} catch (g) { ekran.innerHTML = h`<h1>Не намираме резервацията</h1><p>${g.message}</p><p><a class="buton" href="/">Запазете час</a></p>`; }
addEventListener('hashchange', () => location.reload());
