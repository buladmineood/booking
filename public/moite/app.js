// Резервациите на влезлия човек, и тези, които е направил като гост със същия имейл.
import { cheti } from '../obshto/api.js';
import { $, h } from '../obshto/html.js';
import { gore } from '../obshto/gore.js';
import { koga } from '../obshto/vreme.js';
import { SASTOYANIYA } from '../obshto/sastoyaniya.js';
const karta = (r) => h`<section class="karta"><div class="glava tyasna"><h2>${r.vidIme}</h2><span class="znak ${r.sastoyanie}">${SASTOYANIYA[r.sastoyanie]}</span></div><p>${koga(r.nachalo, r.zona)} ч.<br><span class="s">${r.nachinIme}, № ${r.nomer}</span></p><a href="/rezervatsiya/#${r.klyuch}">${r.mozhe ? 'Вижте, преместете или откажете' : 'Вижте резервацията'}</a></section>`;
try {
  const x = await cheti('nachalo');
  gore(x);
  if (!x.az) $('#ekran').innerHTML = h`<section class="karta"><p>Влезте с профила си в БУЛАДМИН, за да видите резервациите си. Ако сте записали час без профил, отворете връзката от писмото.</p><a class="buton" href="/api/auth/buladmin/start?kam=/moite/">Влезте</a></section>`;
  else {
    const { rezervatsii } = await cheti('moite'), aktivna = (r) => !r.minala && ['chaka', 'potvardena'].includes(r.sastoyanie), pred = rezervatsii.filter(aktivna).reverse(), stari = rezervatsii.filter((r) => !aktivna(r));
    $('#ekran').innerHTML = h`${pred.length ? pred.map(karta) : h`<p>Нямате предстоящи резервации.</p>`}${stari.length > 0 && h`<h2 class="pod">Минали и отказани</h2>${stari.map(karta)}`}`;
  }
} catch (g) { $('#ekran').innerHTML = h`<p class="greshka">${g.message}</p>`; }
