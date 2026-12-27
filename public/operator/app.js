// Екранът на екипа: календар, търсене, видове резервации, работно време и настройки.
import { cheti, forma, prati } from '../obshto/api.js';
import { izlez, izvestiya } from '../obshto/izvestiya.js';
import { $, h } from '../obshto/html.js';
import { SASTOYANIYA } from '../obshto/sastoyaniya.js';
import { chas, data, denNa, denNomer, koga, plyus } from '../obshto/vreme.js';

const ekran = $('#ekran'), prozorets = $('#prozorets');
const DNI = ['понеделник', 'вторник', 'сряда', 'четвъртък', 'петък', 'събота', 'неделя'];
const EKRANI = { kalendar: 'Календар', chakat: 'Чакат потвърждение', tarsene: 'Търсене', vidove: 'Видове резервации', vreme: 'Работно време', nastroyki: 'Настройки' };
const op = (d, t) => (t === undefined ? cheti(`operator/${d}`) : prati(`operator/${d}`, t));
let az, sedmitsa = null, broyChakat = 0, posledno = '';
const ponedelnik = (d) => plyus(d, 1 - denNomer(d));
const minuti = (c) => Number(c.slice(0, 2)) * 60 + Number(c.slice(3));

function menyu(sega) {
  $('#menyu').innerHTML = Object.entries(EKRANI).map(([k, ime]) => h`<a href="#${k}" aria-current="${k === sega ? 'page' : 'false'}">${ime}${k === 'chakat' && broyChakat > 0 && h` <b>${broyChakat}</b>`}</a>`).join('');
}
const greshkata = (g) => { ekran.innerHTML = h`<h1>Не се отвори</h1><p class="greshka" role="alert">${g.message}</p>`; if (g.status === 401) location.reload(); };

// ---- прозорец
function otvori(zaglavie, sadarzhanie) {
  prozorets.innerHTML = h`<div class="glava"><h2 id="p-zaglavie">${zaglavie}</h2><button type="button" class="maha" aria-label="Затворете">×</button></div>${sadarzhanie}`;
  $('.maha', prozorets).addEventListener('click', () => prozorets.close());
  if (!prozorets.open) prozorets.showModal();
  prozorets.scrollTop = 0;
}
prozorets.addEventListener('close', () => { if (location.hash.startsWith('#r=')) history.replaceState(null, '', '#kalendar'); });

const redSpisak = (r) => h`<li><button type="button" data-r="${r.id}"><span>${data(r.nachalo) === data(Date.now()) ? 'днес' : denNa(data(r.nachalo), { day: 'numeric', month: 'short', year: 'numeric' })}, ${chas(r.nachalo)}</span><span><b>${r.ime}</b><br><span class="s">${r.vidIme}. ${r.nachinIme}</span></span><span class="znak ${r.sastoyanie}">${SASTOYANIYA[r.sastoyanie]}</span></button></li>`;
const spisak = (r) => (r.length ? h`<ul class="spisak">${r.map(redSpisak)}</ul>` : h`<p>Няма резервации.</p>`);
document.addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) edna(b.dataset.r); });

// ---- календар
async function kalendar() {
  sedmitsa ??= ponedelnik(data(Date.now()));
  const krai = plyus(sedmitsa, 6), x = await op('spisak', { ot: sedmitsa, do: krai }), dni = Object.entries(x.dni), aktivni = x.rezervatsii.filter((r) => r.sastoyanie !== 'otkazana');
  broyChakat = x.chakat; menyu('kalendar');
  const doMin = (r) => minuti(chas(r.nachalo)) + (r.kray - r.nachalo) / 60_000;
  const ot = Math.floor(Math.min(480, ...dni.flatMap(([, d]) => d.chasove.map(([a]) => minuti(a))), ...aktivni.map((r) => minuti(chas(r.nachalo)))) / 60), kray = Math.min(24, Math.ceil(Math.max(1080, ...dni.flatMap(([, d]) => d.chasove.map(([, b]) => minuti(b))), ...aktivni.map(doMin)) / 60)), VIS = 56;
  const dnes = data(Date.now()), chasove = Array.from({ length: kray - ot }, (_, i) => ot + i);
  ekran.innerHTML = h`<div class="glava"><h1>Календар</h1><button type="button" class="buton" id="nova">Нова резервация</button></div>
    <div class="lenta"><button type="button" class="strelka" data-s="-7" aria-label="Предишна седмица">‹</button><button type="button" class="strelka" data-s="7" aria-label="Следваща седмица">›</button><b>${denNa(sedmitsa, { day: 'numeric', month: 'long' })} – ${denNa(krai, { day: 'numeric', month: 'long', year: 'numeric' })}</b><button type="button" class="link" data-s="0">Тази седмица</button></div>
    <div class="sedmitsa" tabindex="0" role="region" aria-label="Седмичен график"><div class="glavi"></div>${dni.map(([d, i]) => h`<div class="glavi ${d === dnes ? 'dnes' : ''}">${denNa(d, { weekday: 'short', day: 'numeric' })}<small>${i.belezhka || (i.chasove.length ? '' : 'почивен')}</small></div>`)}
      <div class="os" data-v="${chasove.length * VIS}">${chasove.map((c, i) => h`<span data-t="${i * VIS}">${String(c).padStart(2, '0')}:00</span>`)}</div>
      ${dni.map(([d, i]) => h`<div class="stalb">${i.chasove.map(([a, b]) => h`<div class="otvoreno" data-t="${(minuti(a) / 60 - ot) * VIS}" data-v="${((minuti(b) - minuti(a)) / 60) * VIS}"></div>`)}${chasove.slice(1).map((c, n) => h`<div class="chert" data-t="${(n + 1) * VIS}"></div>`)}${redi(aktivni.filter((r) => data(r.nachalo) === d)).map(({ r, kol, vsichko }) => h`<button type="button" class="sabitie ${r.sastoyanie}" data-r="${r.id}" data-t="${(minuti(chas(r.nachalo)) / 60 - ot) * VIS}" data-v="${Math.max(26, ((r.kray - r.nachalo) / 3_600_000) * VIS)}" data-l="${(kol / vsichko) * 100}" data-w="${100 / vsichko}" aria-label="${`${chas(r.nachalo)}, ${r.ime}, ${r.vidIme}, ${SASTOYANIYA[r.sastoyanie]}`}"><b>${chas(r.nachalo)} ${r.ime}</b>${r.kray - r.nachalo >= 45 * 60_000 && r.nachinIme}</button>`)}</div>`)}</div>
    <div class="po-dni">${dni.map(([d, i]) => h`<section><h2>${denNa(d)}</h2>${i.belezhka && h`<p class="s">${i.belezhka}</p>`}${spisak(aktivni.filter((r) => data(r.nachalo) === d))}</section>`)}</div>`;
  // Стиловете в HTML са забранени от Content-Security-Policy, затова местата се слагат оттук.
  for (const e of ekran.querySelectorAll('[data-v], [data-t]')) { const { t, v, l, w } = e.dataset; if (t) e.style.top = `${t}px`; if (v) e.style.height = `${v}px`; if (w) { e.style.left = `${l}%`; e.style.width = `${w}%`; } }
  for (const b of ekran.querySelectorAll('[data-s]')) b.addEventListener('click', () => { sedmitsa = Number(b.dataset.s) ? plyus(sedmitsa, Number(b.dataset.s)) : null; kalendar().then(() => $(`[data-s="${b.dataset.s}"]`)?.focus()).catch(greshkata); });
  $('#nova').addEventListener('click', () => nova().catch(greshkata));
}
/** Застъпващите се резервации стоят една до друга. */
function redi(r) {
  const izhod = []; let grupa = [], krai = 0;
  const zatvori = () => { const vsichko = Math.max(0, ...grupa.map((g) => g.kol)) + 1; for (const g of grupa) izhod.push({ ...g, vsichko }); grupa = []; };
  for (const x of r) {
    if (x.nachalo >= krai) zatvori();
    let kol = 0;
    while (grupa.some((g) => g.kol === kol && g.r.kray > x.nachalo)) kol++;
    grupa.push({ r: x, kol }); krai = Math.max(krai, x.kray);
  }
  zatvori();
  return izhod;
}
async function chakat() {
  const { rezervatsii } = await op('tarsi', { chakat: true });
  broyChakat = rezervatsii.length; menyu('chakat');
  ekran.innerHTML = h`<h1>Чакат потвърждение</h1>${spisak(rezervatsii)}`;
}
async function tarsene() {
  ekran.innerHTML = h`<h1>Търсене</h1><form class="karta"><label>Име, имейл, телефон или номер на резервация<input name="q" type="search" maxlength="80" value="${posledno}" autofocus></label><p class="greshka" role="alert"></p><div class="butoni"><button class="buton">Търсете</button></div></form><div id="namereni" aria-live="polite"></div>`;
  const f = $('form', ekran);
  forma(f, async (d) => { posledno = d.get('q'); $('#namereni').innerHTML = spisak((await op('tarsi', { q: posledno })).rezervatsii); });
  if (posledno) f.requestSubmit(); else f.q.focus();
}

// ---- една резервация
async function edna(id, saobshtenie) {
  let r;
  try { r = await op('edna', { id }); } catch (g) { otvori('Резервация', h`<p class="greshka" role="alert">${g.message}</p>`); return; }
  const aktivna = ['chaka', 'potvardena'].includes(r.sastoyanie), pochnala = r.nachalo <= Date.now(), cifri = r.telefon.replace('+', '');
  otvori(r.ime, h`<p class="saobshtenie" role="status">${saobshtenie}</p>
    <dl class="fakti pod"><dt>Резервация</dt><dd>${r.vidIme}<span class="s">№ ${r.nomer}, ${r.minuti} минути <span class="znak ${r.sastoyanie}">${SASTOYANIYA[r.sastoyanie]}</span></span></dd>
      ${r.ezik === 'en' && h`<dt>Език</dt><dd>Английски</dd>`}<dt>Кога</dt><dd>${koga(r.nachalo)} ч.${r.zona !== 'Europe/Sofia' && h`<span class="s">При клиента: ${koga(r.nachalo, r.zona)} ч. (${r.zona})</span>`}</dd>
      <dt>Как</dt><dd>${r.nachinIme}<span class="s">${r.kadeIme}${r.vrazka && h`<br><a href="${r.vrazka}" target="_blank" rel="noreferrer">${r.vrazka}</a>`}</span></dd>
      ${r.telefon && h`<dt>Телефон</dt><dd><a href="tel:${r.telefon}">${r.telefon}</a>${r.nachin === 'whatsapp' && h`<span class="s"><a href="https://wa.me/${cifri}" target="_blank" rel="noreferrer">Отворете в WhatsApp</a></span>`}${r.nachin === 'viber' && h`<span class="s"><a href="viber://chat?number=%2B${cifri}">Отворете във Viber</a></span>`}</dd>`}
      ${r.imeyl && h`<dt>Имейл</dt><dd><a href="mailto:${r.imeyl}">${r.imeyl}</a>${r.chakaPismo && h`<span class="s">Има писмо, което още не е тръгнало.</span>`}</dd>`}
      ${r.belezhka && h`<dt>Случаят</dt><dd class="usloviya">${r.belezhka}</dd>`}${r.prichina && h`<dt>Причина</dt><dd>${r.prichina}</dd>`}</dl>
    <p class="greshka" id="p-greshka" role="alert"></p>
    <div class="butoni">${r.sastoyanie === 'chaka' && h`<button type="button" class="buton" data-d="potvardi">Потвърдете</button>`}${pochnala && ['potvardena', 'izpalnena', 'neyavil'].includes(r.sastoyanie) && h`${r.sastoyanie !== 'izpalnena' && h`<button type="button" class="buton" data-ishod="izpalnena">Проведена</button>`}${r.sastoyanie !== 'neyavil' && h`<button type="button" class="buton vtori" data-ishod="neyavil">Не се яви</button>`}`}${aktivna && h`<button type="button" class="buton vtori" data-f="premesti">Преместете</button><button type="button" class="buton opasen" data-f="otkazhi">Откажете</button>`}</div>
    <form id="premesti" class="karta pod" hidden><div class="tri"><label>Нов ден<input type="date" name="data" value="${data(r.nachalo)}" min="${data(Date.now())}" required></label><label>Нов час<input type="time" name="chas" value="${chas(r.nachalo)}" required></label></div><p class="s">Клиентът получава писмо с новия час.</p><p class="greshka" role="alert"></p><div class="butoni"><button class="buton">Преместете часа</button></div></form>
    <form id="otkazhi" class="karta pod" hidden><label>Причина (клиентът я вижда в писмото)<input name="prichina" maxlength="300"></label><p class="greshka" role="alert"></p><div class="butoni"><button class="buton opasen">Откажете часа</button></div></form>
    ${r.nachin === 'meet' && r.sastoyanie === 'potvardena' && !pochnala && h`<details ${r.vrazka ? '' : 'open'}><summary>${r.vrazka ? 'Сменете връзката за Google Meet' : 'Няма връзка за Google Meet'}</summary><form id="vrazka"><label>Връзка<input name="vrazka" type="url" placeholder="https://meet.google.com/abc-defg-hij"><small>Празно поле прави нова от свързания акаунт в Google. Клиентът получава писмо.</small></label><p class="greshka" role="alert"></p><div class="butoni"><button class="buton">Запазете връзката</button></div></form></details>`}
    <details ${r.vatreshna ? 'open' : ''}><summary>Вътрешна бележка</summary><form id="belezhka"><label>Вижда я само екипът<textarea name="vatreshna" maxlength="2000">${r.vatreshna}</textarea></label><p class="greshka" role="alert"></p><div class="butoni"><button class="buton">Запазете бележката</button></div></form></details>
    <details><summary>История</summary><ul class="hod">${r.hod.map((z) => h`<li><span class="s">${koga(z.koga)} ч., ${z.koy}${z.ekip ? ' (екип)' : ''}</span><br>${z.kakvo}</li>`)}</ul></details>`);
  const sled = async (tekst) => { await edna(id, tekst); pokazhi(false); };
  for (const b of prozorets.querySelectorAll('[data-f]')) b.addEventListener('click', () => { for (const k of ['premesti', 'otkazhi']) $(`#${k}`).hidden = k !== b.dataset.f; $(`#${b.dataset.f} input`).focus(); });
  for (const b of prozorets.querySelectorAll('[data-d], [data-ishod]')) b.addEventListener('click', async () => { b.disabled = true; try { await op(b.dataset.d ?? 'ishod', { id, ishod: b.dataset.ishod }); await sled(b.dataset.d ? 'Часът е потвърден. Клиентът получава писмо.' : 'Записано.'); } catch (g) { $('#p-greshka').textContent = g.message; b.disabled = false; } });
  forma($('#premesti'), async (d) => { if (await sIzvan((izvan) => op('premesti', { id, data: d.get('data'), chas: d.get('chas'), izvan }))) await sled('Часът е преместен.'); });
  forma($('#otkazhi'), async (d) => { await op('otkazhi', { id, prichina: d.get('prichina') }); await sled('Часът е отказан.'); });
  if ($('#vrazka')) forma($('#vrazka'), async (d) => { await op('vrazka', { id, vrazka: d.get('vrazka') }); await sled('Връзката е запазена.'); });
  forma($('#belezhka'), async (d) => { await op('belezhka', { id, vatreshna: d.get('vatreshna') }); await sled('Бележката е запазена.'); });
}
/** Час извън работното време се записва само ако човекът потвърди. */
async function sIzvan(pravi) {
  try { return await pravi(false); } catch (g) { if (!g.izvan) throw g; return confirm('Часът е извън работното време. Да го запишем ли въпреки това?') ? pravi(true) : null; }
}
async function nova() {
  const n = await op('nastroyki'), aktivni = n.vidove.filter((v) => v.aktiven);
  otvori('Нова резервация', h`<form id="f-nova"><label>Вид<select name="vid">${aktivni.map((v) => h`<option value="${v.id}">${v.ime}, ${v.minuti} мин.</option>`)}</select></label>
    <div class="tri"><label>Ден<input type="date" name="data" min="${data(Date.now())}" required></label><label>Час<input type="time" name="chas" required></label></div>
    <div class="tri"><label>Къде е клиентът<select name="kade">${Object.entries(n.mesta).map(([k, x]) => h`<option value="${k}">${x}</option>`)}</select></label><label>Как<select name="nachin">${Object.entries(n.vsichkiNachini).map(([k, x]) => h`<option value="${k}">${x.ime}</option>`)}</select></label></div>
    <label>Име<input name="ime" maxlength="80" required></label><div class="tri"><label>Телефон<input name="telefon" type="tel" maxlength="30"></label><label>Имейл<input name="imeyl" type="email" maxlength="254"><small>Без имейл клиентът не получава писма.</small></label></div>
    <label>За случая<textarea name="belezhka" maxlength="1000"></textarea></label><p class="greshka" role="alert"></p><div class="butoni"><button class="buton">Запишете часа</button></div></form>`);
  forma($('#f-nova'), async (d) => { const t = Object.fromEntries(d), r = await sIzvan((izvan) => op('nova', { ...t, izvan })); if (r) { sedmitsa = ponedelnik(t.data); await edna(r.id, 'Часът е записан.'); pokazhi(false); } });
}

// ---- редактор на часове по дни
const interval = ([a, b] = ['09:00', '18:00']) => h`<span class="interval"><input type="time" data-a value="${a}" aria-label="от">–<input type="time" data-b value="${b === '24:00' ? '23:59' : b}" aria-label="до"><button type="button" class="maha" aria-label="Махнете часовете">×</button></span>`;
const dnite = (g) => h`<div data-grafik>${DNI.map((ime, i) => h`<div class="den" data-den="${i + 1}"><b>${ime}</b><div class="intervali">${(g[i + 1] ?? []).map(interval)}<button type="button" class="link" data-dobavi>Добавете часове</button></div></div>`)}</div>`;
const intervali = (kade) => [...kade.querySelectorAll('.interval')].map((e) => [$('[data-a]', e).value, $('[data-b]', e).value]);
const otDnite = (kade) => Object.fromEntries([...kade.querySelectorAll('[data-den]')].map((d) => [d.dataset.den, intervali(d)]));
document.addEventListener('click', (e) => {
  if (e.target.matches('.interval .maha')) e.target.closest('.interval').remove();
  else if (e.target.matches('[data-dobavi]')) { e.target.insertAdjacentHTML('beforebegin', interval()); e.target.previousElementSibling.querySelector('input').focus(); }
});

// ---- видове
const cheti1 = (n, edno, mnogo) => `${n} ${n === 1 ? edno : mnogo}`;
async function vidove(saobshtenie) {
  const n = await op('nastroyki');
  ekran.innerHTML = h`<div class="glava"><h1>Видове резервации</h1><button type="button" class="buton" data-vid="">Нов вид</button></div><p class="saobshtenie" role="status">${saobshtenie}</p>
    ${n.vidove.map((v) => h`<section class="karta"><div class="glava"><div><h2>${v.ime}</h2><p class="s">${v.minuti} минути${v.tsena && `, ${v.tsena}`}. ${v.nachini.map((k) => n.vsichkiNachini[k].ime).join(', ')}.</p></div><span class="znak ${v.aktiven ? 'potvardena' : ''}">${v.aktiven ? 'Предлага се' : 'Скрит'}</span></div>
      <p class="s">${v.potvarzhdenie ? 'Чака потвърждение от екипа. ' : 'Записва се веднага. '}Най-малко ${cheti1(v.predizvestie, 'час', 'часа')} предварително, до ${cheti1(v.napred, 'ден', 'дни')} напред. Промяна до ${cheti1(v.otkazDo, 'час', 'часа')} преди срещата. ${v.grafik ? 'Със собствени часове.' : 'По общото работно време.'}</p><div class="butoni pod"><button type="button" class="buton vtori" data-vid="${v.id}">Променете</button><button type="button" class="buton opasen" data-iztriy="${v.id}">Изтрийте</button></div></section>`)}`;
  for (const b of ekran.querySelectorAll('[data-vid]')) b.addEventListener('click', () => vid(n, n.vidove.find((v) => String(v.id) === b.dataset.vid)));
  for (const b of ekran.querySelectorAll('[data-iztriy]')) b.addEventListener('click', () => iztriy(n.vidove.find((v) => String(v.id) === b.dataset.iztriy)));
}
function iztriy(v) {
  otvori('Изтриване на вид', h`<form id="f-iztriy"><p>„${v.ime}“ изчезва от сайта и от този списък. Не може да се върне. Ако искате само да го спрете за малко, махнете отметката „Предлага се на клиентите“.</p>
    ${v.predstoyat > 0 && h`<p class="vazhno">По него ${v.predstoyat === 1 ? 'има една предстояща резервация. Тя остава' : `има ${v.predstoyat} предстоящи резервации. Те остават`} в календара и ${v.predstoyat === 1 ? 'клиентът пак може да я промени' : 'клиентите пак могат да ги променят'}.</p>`}<p class="greshka" role="alert"></p><div class="butoni"><button class="buton opasen">Изтрийте вида</button></div></form>`);
  forma($('#f-iztriy'), async () => { await op('iztriyvid', { id: v.id }); prozorets.close(); await vidove(`„${v.ime}“ е изтрит.`); });
}
function vid(n, v) {
  const x = v ?? { ime: '', opisanie: '', tsena: '', usloviya: '', imeEn: '', opisanieEn: '', tsenaEn: '', usloviyaEn: '', minuti: 30, pauza: 0, stapka: 30, predizvestie: 4, napred: 60, otkazDo: 4, nachini: ['telefon', 'whatsapp', 'meet'], potvarzhdenie: 0, aktiven: 1, grafik: null };
  const chislo = (ime, etiket, min, max, pod) => h`<label>${etiket}<input type="number" name="${ime}" value="${x[ime]}" min="${min}" max="${max}" required>${pod && h`<small>${pod}</small>`}</label>`;
  otvori(v ? 'Промяна на вид' : 'Нов вид резервация', h`<form id="f-vid"><label>Име<input name="ime" value="${x.ime}" maxlength="80" required></label>
    <label>Описание<textarea name="opisanie" maxlength="500">${x.opisanie}</textarea></label><label>Цена<input name="tsena" value="${x.tsena}" maxlength="60"><small>Показва се като текст, например „Безплатно“ или „50 €“. Плащане онлайн няма.</small></label>
    <label>Условия<textarea name="usloviya" maxlength="3000">${x.usloviya}</textarea><small>Клиентът ги потвърждава, преди да запази час, и ги получава в писмото.</small></label>
    <details><summary>На английски, за приложението</summary><p class="s">За клиентите, които изберат английски в приложението. Празно поле се показва на български.</p><div class="kolona pod"><label>Име<input name="imeEn" value="${x.imeEn}" maxlength="80" lang="en"></label><label>Описание<textarea name="opisanieEn" maxlength="500" lang="en">${x.opisanieEn}</textarea></label><label>Цена<input name="tsenaEn" value="${x.tsenaEn}" maxlength="60" lang="en"></label><label>Условия<textarea name="usloviyaEn" maxlength="3000" lang="en">${x.usloviyaEn}</textarea></label></div></details>
    <fieldset><legend>Начини за разговор</legend><div class="otmetki">${Object.entries(n.vsichkiNachini).map(([k, y]) => h`<label class="otmetka"><input type="checkbox" name="nachini" value="${k}" ${x.nachini.includes(k) ? 'checked' : ''}>${y.ime}</label>`)}</div><p class="s">Предлагат се само тези, които са включени и в „Настройки“ за държавата на клиента.</p></fieldset>
    <div class="tri">${chislo('minuti', 'Времетраене, минути', 5, 480)}${chislo('pauza', 'Пауза след срещата, минути', 0, 240)}${chislo('stapka', 'Начални часове през, минути', 5, 480)}</div>
    <div class="tri">${chislo('predizvestie', 'Най-малко предварително, часа', 0, 720)}${chislo('napred', 'Най-много напред, дни', 1, 365)}${chislo('otkazDo', 'Промяна и отказ до, часа по-рано', 0, 720)}</div>
    <label class="otmetka"><input type="checkbox" name="potvarzhdenie" ${x.potvarzhdenie ? 'checked' : ''}>Екипът потвърждава всяка резервация</label>
    <label class="otmetka"><input type="checkbox" name="aktiven" ${x.aktiven ? 'checked' : ''}>Предлага се на клиентите</label>
    <label class="otmetka"><input type="checkbox" name="svoy" ${x.grafik ? 'checked' : ''}>Собствени часове вместо общото работно време</label><div id="svoy" ${x.grafik ? '' : 'hidden'}>${dnite(x.grafik ?? n.grafik)}</div>
    <p class="greshka" role="alert"></p><div class="butoni"><button class="buton">Запазете</button></div></form>`);
  const f = $('#f-vid');
  f.svoy.addEventListener('change', () => { $('#svoy').hidden = !f.svoy.checked; });
  forma(f, async (d) => {
    await op('vid', { ...Object.fromEntries(d), id: v?.id, nachini: d.getAll('nachini'), potvarzhdenie: f.potvarzhdenie.checked, aktiven: f.aktiven.checked, grafik: f.svoy.checked ? otDnite($('#svoy')) : null });
    prozorets.close(); await vidove('Запазено. Важи за новите резервации.');
  });
}

// ---- работно време
async function vreme(saobshtenie, vnimanie) {
  const n = await op('nastroyki');
  ekran.innerHTML = h`<h1>Работно време</h1><p class="saobshtenie ${vnimanie ? 'vnimanie' : ''}" role="status">${saobshtenie}</p>
    <form class="karta" id="f-grafik"><h2>Всяка седмица</h2>${dnite(n.grafik)}<label class="otmetka"><input type="checkbox" name="praznitsi" ${n.praznitsi ? 'checked' : ''}>Официалните празници са почивни дни</label><p class="greshka" role="alert"></p><div class="butoni"><button class="buton">Запазете графика</button></div></form>
    <form class="karta" id="f-izkl"><h2>Почивни дни и друго време</h2><p class="s">За отпуск или ден с различни часове. Има предимство пред графика и празниците.</p><div class="tri"><label>От<input type="date" name="ot" min="${data(Date.now())}" required></label><label>До (по желание)<input type="date" name="do" min="${data(Date.now())}"></label><label>Бележка за екипа<input name="belezhka" maxlength="80"></label></div>
      <div><p class="s">Без часове денят е почивен.</p><div class="intervali"><button type="button" class="link" data-dobavi>Добавете часове</button></div></div><p class="greshka" role="alert"></p><div class="butoni"><button class="buton">Добавете</button></div></form>
    ${n.izklyucheniya.length > 0 && h`<section class="karta"><h2>Въведени дни</h2>${n.izklyucheniya.map((i) => h`<div class="red"><p><b>${denNa(i.data, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</b><br><span class="s">${[i.chasove.length ? i.chasove.map(([a, b]) => `${a}–${b}`).join(', ') : 'Почивен ден', i.belezhka].filter(Boolean).join('. ')}</span></p><button type="button" class="link" data-mahni="${i.data}">Махнете</button></div>`)}</section>`}
    ${n.praznitsi && h`<section class="karta"><h2>Предстоящи празници</h2><p class="s">Затворени са сами. Ако Министерският съвет размени работни дни, въведете ги по-горе.</p><dl class="fakti pod">${n.praznichni.map(([d, ime]) => h`<dt>${denNa(d, { day: 'numeric', month: 'long', year: 'numeric' })}</dt><dd>${ime}</dd>`)}</dl></section>`}`;
  forma($('#f-grafik'), async () => { await op('grafik', { grafik: otDnite($('#f-grafik')), praznitsi: $('#f-grafik').praznitsi.checked }); await vreme('Графикът е запазен. Записаните часове не се променят.'); scrollTo(0, 0); });
  forma($('#f-izkl'), async (d) => {
    const { izvan } = await op('izklyuchenie', { ot: d.get('ot'), do: d.get('do'), belezhka: d.get('belezhka'), chasove: intervali($('#f-izkl')) });
    await vreme(izvan ? `Запазено. ${izvan === 1 ? 'Една записана резервация е' : `${izvan} записани резервации са`} извън новото време. ${izvan === 1 ? 'Променете я' : 'Променете ги'} от календара.` : 'Запазено.', izvan > 0); scrollTo(0, 0);
  });
  for (const b of ekran.querySelectorAll('[data-mahni]')) b.addEventListener('click', () => op('mahniizklyuchenie', { data: b.dataset.mahni }).then(() => vreme('Денят е пак по графика.')).catch(greshkata));
}

// ---- настройки
async function nastroyki(saobshtenie) {
  const n = await op('nastroyki'), s = n.nastroyki, rez = new URLSearchParams(location.search).get('google');
  if (rez) { history.replaceState(null, '', '/operator/#nastroyki'); saobshtenie = rez === 'da' ? 'Акаунтът в Google е свързан.' : 'Google не се свърза. Опитайте пак и разрешете достъпа до срещите.'; }
  const zakl = n.upravitel ? '' : 'disabled';
  ekran.innerHTML = h`<h1>Настройки</h1><p class="saobshtenie" role="status">${saobshtenie}</p><div id="telefon"></div>${!n.upravitel && h`<p class="s">Останалото променя само управител.</p>`}
    <form class="karta" id="f-nastr"><fieldset ${zakl}><h2>Как се чуваме</h2>${Object.entries(n.mesta).map(([m, ime]) => h`<div class="den"><b>${ime}</b><div class="otmetki">${Object.entries(n.vsichkiNachini).map(([k, y]) => h`<label class="otmetka"><input type="checkbox" name="${m}" value="${k}" ${s.nachini[m].includes(k) ? 'checked' : ''}>${y.ime}</label>`)}</div></div>`)}</fieldset>
      <fieldset ${zakl}><div class="tri"><label>Срещи по едно и също време<input type="number" name="mesta" value="${s.mesta}" min="1" max="20" required><small>Колко души от екипа приемат едновременно.</small></label><label>Напомняне, часа по-рано<input type="number" name="napomnyane" value="${s.napomnyane}" min="0" max="168" required><small>0 го изключва.</small></label><label>Пазим резервациите, месеца<input type="number" name="pazi" value="${s.pazi}" min="1" max="60" required><small>След това се изтриват сами. Ако го смените, поправете срока и в „Лични данни“.</small></label></div></fieldset>
      <fieldset ${zakl}><label>Обща поща за известия<input type="email" name="izvestiya" value="${s.izvestiya}" placeholder="booking@buladmin.eu"><small>Празно: booking@buladmin.eu. Операторите и управителите получават известията и на своя имейл.</small></label></fieldset>
      <p class="greshka" role="alert"></p>${n.upravitel && h`<div class="butoni"><button class="buton">Запазете</button></div>`}</form>
    <section class="karta"><h2>Google Meet</h2><p>${!n.google.vklyuchen ? 'Ключовете за Google не са въведени на сървъра. Връзките се слагат на ръка от резервацията.' : n.google.svarzan ? `Свързан от ${koga(n.google.ot)} ч. Всяка потвърдена среща получава своя връзка. Влезте в срещата с този акаунт: клиентът чака, докато го пуснете.` : 'Не е свързан. Докато не е, връзките се слагат на ръка от резервацията.'}</p>${n.google.greshka && h`<p class="greshka">${n.google.greshka}</p>`}
      ${n.upravitel && n.google.vklyuchen && h`<div class="butoni"><a class="buton ${n.google.svarzan ? 'vtori' : ''}" href="/api/google/nachalo">${n.google.svarzan ? 'Свържете друг акаунт' : 'Свържете акаунт в Google'}</a>${n.google.svarzan && h`<button type="button" class="link" id="bez-google">Изключете</button>`}</div>`}</section>
    ${n.ekip && h`<section class="karta"><h2>Екип</h2><p class="s">Влизат с профила си в БУЛАДМИН с този имейл и с код от телефона или от пощата. Виждат резервациите и графика и получават писмо при нова, преместена или отказана от клиента резервация. Управителите са в настройките на сървъра.</p>${n.ekip.map((e) => h`<div class="red"><p>${e.imeyl}</p><button type="button" class="link" data-izvadi="${e.imeyl}">Махнете</button></div>`)}<form id="f-ekip" class="pod"><label>Имейл на служител<input type="email" name="imeyl" maxlength="254" required></label><p class="greshka" role="alert"></p><div class="butoni"><button class="buton vtori">Добавете</button></div></form></section>`}`;
  izvestiya($('#telefon'), 'operator/telefon', {}, 'За всяка нова резервация и когато клиент премести или откаже часа си.').catch(() => {});
  forma($('#f-nastr'), async (d) => { await op('nastroyki', { ...Object.fromEntries(d), nachini: { bg: d.getAll('bg'), chuzhbina: d.getAll('chuzhbina') } }); await nastroyki('Запазено.'); scrollTo(0, 0); });
  if ($('#f-ekip')) forma($('#f-ekip'), async (d) => { await op('ekip', { imeyl: d.get('imeyl') }); await nastroyki('Служителят е добавен.'); });
  for (const b of ekran.querySelectorAll('[data-izvadi]')) b.addEventListener('click', () => op('izvadi', { imeyl: b.dataset.izvadi }).then(() => nastroyki('Служителят вече няма достъп.')).catch(greshkata));
  $('#bez-google')?.addEventListener('click', () => op('izklyuchigoogle', {}).then(() => nastroyki('Google Meet е изключен.')).catch(greshkata));
}

// ---- начало
const PO_EKRAN = { kalendar, chakat, tarsene, vidove, vreme, nastroyki };
async function pokazhi(fokus = true) {
  const r = /^#r=([0-9a-f]{32})$/.exec(location.hash)?.[1], koy = Object.hasOwn(EKRANI, location.hash.slice(1)) ? location.hash.slice(1) : 'kalendar';
  menyu(koy);
  try { await PO_EKRAN[koy](); if (fokus) ekran.focus({ preventScroll: true }); if (r && fokus) await edna(r); } catch (g) { greshkata(g); }
}
function kod() {
  ekran.innerHTML = h`<div class="karta tyasna"><h1>Код за вход</h1><p>Влязохте без код от телефона. Ще изпратим код на ${az.imeyl}.</p><p class="s">За да не го правите всеки път, включете код от телефона в профила си в БУЛАДМИН.</p><p class="greshka" id="g-kod" role="alert"></p><button type="button" class="buton" id="prati">Изпратете код</button>
    <form id="f-kod" hidden><label>Код от писмото<input name="kod" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label><p class="greshka" role="alert"></p><button class="buton">Влезте</button></form></div>`;
  $('#prati').addEventListener('click', async (e) => { e.target.disabled = true; $('#g-kod').textContent = ''; try { await op('kod', {}); $('#f-kod').hidden = false; $('#f-kod').kod.focus(); e.target.textContent = 'Изпратете нов код'; } catch (g) { $('#g-kod').textContent = g.message; } e.target.disabled = false; });
  forma($('#f-kod'), async (d) => { await op('proverikod', { kod: d.get('kod') }); location.reload(); });
}
$('#izlez').addEventListener('click', () => izlez());
try {
  az = await op('az');
  $('#koy').textContent = az.ime;
  if (az.kod) kod();
  else { addEventListener('hashchange', () => { if (prozorets.open) prozorets.close(); pokazhi(); }); await pokazhi(); }
} catch (g) {
  $('.dolu').hidden = true;
  ekran.innerHTML = g.status === 401 ? h`<h1>Резервации, екип</h1><p>Влезте със служебния си профил в БУЛАДМИН.</p><p><a class="buton" href="/api/auth/buladmin/start?kam=/operator/">Влезте</a></p>` : h`<h1>Няма такава страница</h1><p><a href="/">Запазете час</a></p>`;
}
