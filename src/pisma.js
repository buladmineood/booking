// Писмата. Излизат през Exchange от booking@buladmin.eu; приложението може да праща само от тази кутия.
// Локално не се изпращат: заглавието и връзката излизат в конзолата.
import { Graph } from './graph.js';
import { ZONA } from './chasove.js';
import { MESTA, NACHINI } from './nachini.js';
import { ics } from './ics.js';

const grafi = new WeakMap();
const graf = (env) => { if (!grafi.has(env)) grafi.set(env, new Graph(env)); return grafi.get(env); };
const esc = (x) => String(x).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const p = (t, stil = '') => `<p style="margin:0 0 16px;${stil}">${t}</p>`;
/** „понеделник, 4 януари 2027 г., 10:00“ */
export const koga = (ms, zona = ZONA, ezik = 'bg-BG') => `${new Date(ms).toLocaleDateString(ezik, { timeZone: zona, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${new Date(ms).toLocaleTimeString('bg-BG', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).replace(/ ч\.$/, '')}`;
const redTablitsa = ([k, x]) => `<tr><td style="padding:9px 16px 9px 0;border-top:1px solid #DCD7CB;color:#4A5A73;vertical-align:top;width:120px">${esc(k)}</td><td style="padding:9px 0;border-top:1px solid #DCD7CB;font-weight:bold">${x}</td></tr>`;

/** Само таблици и цветове, без картинки: пощите ги крият, докато човек не ги разреши. Адресът е и написан, защото някои не показват бутона. */
function list(zaglavie, { uvod, redove = [], buton, sled = [] }, en = false) {
  return `<!DOCTYPE html><html lang="${en ? 'en' : 'bg'}"><body style="margin:0;padding:24px 12px;background:#FBFAF7;color:#10294C;font-family:Onest,'Segoe UI',Arial,sans-serif;font-size:16px;line-height:1.5"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border:1px solid #DCD7CB"><tr><td style="background:#10294C;border-bottom:3px solid #B5862A;padding:24px 32px;font-size:22px;font-weight:bold;letter-spacing:1px;color:#FFFFFF">${en ? 'BUL' : 'БУЛ'}<span style="color:#E0B65E">${en ? 'ADMIN' : 'АДМИН'}</span></td></tr><tr><td style="padding:32px 32px 16px;text-align:left"><h1 style="margin:0 0 16px;font-size:24px;line-height:1.25">${esc(zaglavie)}</h1>${uvod.map((r) => p(r)).join('')}${
    redove.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 24px;border-bottom:1px solid #DCD7CB">${redove.map(redTablitsa).join('')}</table>` : ''}${
    buton ? p(`<a href="${esc(buton.adres)}" style="display:inline-block;background:#10294C;color:#FFFFFF;padding:13px 26px;border-radius:8px;text-decoration:none;font-weight:bold">${esc(buton.tekst)}</a>`) + p(`${en ? 'If you do not see a button, open this address:' : 'Ако не виждате бутон, отворете този адрес:'}<br><a href="${esc(buton.adres)}" style="color:#10294C;word-break:break-all">${esc(buton.adres)}</a>`, 'font-size:14px') : ''}${
    sled.map((r) => p(r)).join('')}${p((en ? 'BULADMIN<br>This is an automatic email. Questions: ' : 'БУЛАДМИН<br>Това писмо е автоматично. За въпроси: ') + '<a href="mailto:call@buladmin.eu" style="color:#10294C">call@buladmin.eu</a>', 'color:#4A5A73;font-size:14px;border-top:1px solid #DCD7CB;padding-top:16px')}</td></tr></table></td></tr></table></body></html>`;
}
const adresNa = (env, r, klyuch) => `${env.OSNOVA}/rezervatsiya/${r.ezik === 'en' ? '?ezik=en' : ''}#${klyuch}`;
export const kalendar = (env, r, klyuch) => ics(r, { nachin: NACHINI[r.nachin], adres: adresNa(env, r, klyuch) });

/** Заглавието и съдържанието на писмото. Само от данни на резервацията, за да може да се провери в тест. */
export function sastavi(env, pismo, r, { klyuch, srok, ot, otNas, zapisal }) {
  if (r.ezik === 'en' && !pismo.startsWith('ekip')) return poAngliyski(env, pismo, r, { klyuch, srok, ot, otNas });
  const n = NACHINI[r.nachin], chuzhda = r.zona !== ZONA, chas = koga(r.nachalo), nomer = r.n + 1000;
  const vreme = [['Кога', `${esc(chas)} ч.${chuzhda ? ' българско време' : ''}`], ...(chuzhda ? [['При вас', `${esc(koga(r.nachalo, r.zona))} ч.<br><span style="font-weight:normal;color:#4A5A73">${esc(r.zona)}</span>`]] : [])];
  const kak = ['Как', r.vrazka && r.sastoyanie === 'potvardena' ? `${esc(n.ime)}<br><a href="${esc(r.vrazka)}" style="color:#10294C">${esc(r.vrazka)}</a>` : esc(n.ime)];
  const redove = [['Резервация', `${esc(r.vidIme)}, № ${nomer}`], ...vreme, kak, ...(r.telefon && n.telefon ? [['Телефон', esc(r.telefon)]] : [])];
  const buton = { tekst: 'Вижте или променете часа', adres: adresNa(env, r, klyuch) };
  const zdravey = `Здравейте, ${esc(r.ime)}.`;
  const kakShteSeChuem = r.nachin !== 'meet' ? n.kak : r.vrazka ? 'В уречения час отворете връзката към Google Meet. Ако Google поиска разрешение за влизане, изчакайте да ви пуснем.' : 'Връзката за Google Meet ще получите в отделно писмо преди срещата.';
  const promyana = srok > Date.now() ? `Може да преместите или откажете часа до ${esc(koga(srok))} ч.${chuzhda ? ' българско време' : ''}` : 'Срокът за промяна онлайн е минал. Ако нещо се промени, пишете ни на call@buladmin.eu.';
  const usloviya = r.usloviya ? [`<b>Условия</b><br>${esc(r.usloviya).replaceAll('\n', '<br>')}`] : [];
  const prilozhi = !pismo.startsWith('ekip') && pismo !== 'poluchena';
  const x = {
    poluchena: () => [`Получихме заявката ви за ${chas}`, { uvod: [zdravey, ot ? 'Получихме новия час, който избрахте. Ще ви пишем, когато го потвърдим.' : 'Получихме заявката ви. Часът е запазен за вас и ще ви пишем, когато го потвърдим.'], redove, buton, sled: [promyana] }],
    potvardena: () => [`Часът ви е запазен: ${chas}`, { uvod: [zdravey, kakShteSeChuem], redove, buton, sled: [promyana, ...usloviya] }],
    premestena: () => [`Новият ви час: ${chas}`, { uvod: [zdravey, `Часът ви беше преместен от ${esc(koga(ot))} ч.`, kakShteSeChuem], redove, buton, sled: [promyana] }],
    otkazana: () => [`Часът ви е отказан: ${chas}`, { uvod: [zdravey, otNas ? 'Наложи се да откажем часа ви.' : 'Отказахте часа си.', ...(otNas && r.prichina ? [esc(r.prichina).replaceAll('\n', '<br>')] : [])], redove: redove.slice(0, -1), buton: { tekst: 'Запазете друг час', adres: `${env.OSNOVA}/` } }],
    napomnyane: () => [`Напомняне: ${chas}`, { uvod: [zdravey, 'Напомняме ви за предстоящия разговор с БУЛАДМИН.', kakShteSeChuem], redove, buton, sled: [promyana] }],
    vrazka: () => [`Връзка за срещата ви: ${chas}`, { uvod: [zdravey, kakShteSeChuem], redove, buton, sled: [promyana] }],
  };
  const zaEkipa = (zaglavie, uvod) => [zaglavie, {
    uvod: [uvod], buton: { tekst: 'Отворете резервацията', adres: `${env.OSNOVA}/operator/#r=${r.id}` },
    redove: [['Резервация', `${esc(r.vidIme)}, № ${nomer}`], ['Кога', `${esc(chas)} ч.`], ['Клиент', `${esc(r.ime)}, ${esc(MESTA[r.kade].toLowerCase())}`], ['Връзка', [r.telefon, r.imeyl].filter(Boolean).map(esc).join('<br>')], kak, ...(r.belezhka ? [['Бележка', esc(r.belezhka).replaceAll('\n', '<br>')]] : []), ...(r.prichina ? [['Причина', esc(r.prichina)]] : [])],
    sled: r.nachin === 'meet' && !r.vrazka && r.sastoyanie === 'potvardena' ? ['<b>Няма връзка за Google Meet.</b> Направете я или я поставете от резервацията.'] : [],
  }];
  Object.assign(x, {
    ekip_nova: () => (r.sastoyanie === 'chaka' ? zaEkipa(`Чака потвърждение: ${chas}`, 'Нова заявка, която трябва да потвърдите.') : zaEkipa(`Нова резервация: ${chas}`, zapisal ? `${esc(zapisal)} записа час вместо клиента.` : 'Клиент си запази час.')),
    ekip_premestena: () => zaEkipa(`Преместен час: ${chas}`, `Клиентът премести часа си от ${esc(koga(ot))} ч.${r.sastoyanie === 'chaka' ? ' Новият чака потвърждение.' : ''}`),
    ekip_otkazana: () => zaEkipa(`Отказан час: ${chas}`, 'Клиентът отказа часа си.'),
  });
  const [zaglavie, sadarzhanie] = x[pismo]();
  return { zaglavie, html: list(zaglavie, sadarzhanie), prilozhenie: prilozhi ? kalendar(env, r, klyuch) : null };
}
/** Известието на телефона. Вижда се и на заключен екран, затова е без имена и без причина за отказ. */
export function izvestie(pismo, r, { klyuch, ot }) {
  if (r.ezik === 'en' && !pismo.startsWith('ekip')) {
    const chas = koga(r.nachalo, r.zona, 'en-GB');
    const [zaglavie, tekst] = { potvardena: ['Your appointment is confirmed', chas], premestena: ['Your appointment was moved', `New time: ${chas}`], otkazana: ['Your appointment was cancelled', chas], napomnyane: ['You have an upcoming call', `${chas}. ${NACHINI[r.nachin].imeEn}.`], vrazka: ['Your meeting link is ready', chas] }[pismo];
    return { zaglavie, tekst, adres: `/rezervatsiya/?ezik=en#${klyuch}`, etiket: `r-${r.id}` };
  }
  const ekip = pismo.startsWith('ekip'), chas = `${koga(r.nachalo, ekip ? ZONA : r.zona)} ч.`, n = NACHINI[r.nachin].ime;
  const [zaglavie, tekst] = {
    potvardena: ['Часът ви е потвърден', chas], premestena: ['Часът ви е преместен', `Новият час: ${chas}`], otkazana: ['Часът ви е отказан', chas],
    napomnyane: ['Предстои ви разговор', `${chas} ${n}.`], vrazka: ['Имате връзка за срещата', chas],
    ekip_nova: [r.sastoyanie === 'chaka' ? 'Резервация чака потвърждение' : 'Нова резервация', `${chas} ${r.vidIme}, ${n}.`],
    ekip_premestena: ['Клиент премести часа си', `${chas} Беше ${koga(ot)} ч.`], ekip_otkazana: ['Клиент отказа часа си', `${chas} ${r.vidIme}.`],
  }[pismo];
  return { zaglavie, tekst, adres: ekip ? `/operator/#r=${r.id}` : `/rezervatsiya/#${klyuch}`, etiket: `${ekip ? 'ekip' : 'r'}-${r.id}` };
}
/** Същите писма на английски, за клиент, който е избрал английски. */
function poAngliyski(env, pismo, r, { klyuch, srok, ot, otNas }) {
  const n = NACHINI[r.nachin], chuzhda = r.zona !== ZONA, k = (ms, zona) => koga(ms, zona, 'en-GB'), chas = k(r.nachalo), bg = chuzhda ? ' (Bulgarian time)' : '';
  const kak = ['How', r.vrazka && r.sastoyanie === 'potvardena' ? `${esc(n.imeEn)}<br><a href="${esc(r.vrazka)}" style="color:#10294C">${esc(r.vrazka)}</a>` : esc(n.imeEn)];
  const osnovni = [['Appointment', `${esc(r.vidImeEn || r.vidIme)}, No. ${r.n + 1000}`], ['When', `${esc(chas)}${bg}`], ...(chuzhda ? [['Your time', `${esc(k(r.nachalo, r.zona))}<br><span style="font-weight:normal;color:#4A5A73">${esc(r.zona)}</span>`]] : [])];
  const redove = [...osnovni, kak, ...(r.telefon && n.telefon ? [['Phone', esc(r.telefon)]] : [])];
  const buton = { tekst: 'View or change your appointment', adres: adresNa(env, r, klyuch) }, zdravey = `Hello ${esc(r.ime)},`;
  const kakShteSeChuem = r.nachin !== 'meet' ? n.kakEn : r.vrazka ? 'At the appointed time, open the Google Meet link. If Google asks for permission to join, please wait for us to let you in.' : 'We will send you the Google Meet link in a separate email before the meeting.';
  const promyana = srok > Date.now() ? `You can move or cancel your appointment until ${esc(k(srok))}${bg}.` : 'The deadline for online changes has passed. If anything comes up, write to us at call@buladmin.eu.';
  const usloviya = r.usloviya ? [`<b>Terms</b><br>${esc(r.usloviya).replaceAll('\n', '<br>')}`] : [];
  const [zaglavie, x] = {
    poluchena: () => [`We received your request for ${chas}`, { uvod: [zdravey, ot ? 'We received the new time you chose. We will email you when we confirm it.' : 'We received your request. The time is held for you and we will email you when we confirm it.'], redove, buton, sled: [promyana] }],
    potvardena: () => [`Your appointment is booked: ${chas}`, { uvod: [zdravey, kakShteSeChuem], redove, buton, sled: [promyana, ...usloviya] }],
    premestena: () => [`Your new time: ${chas}`, { uvod: [zdravey, `Your appointment was moved from ${esc(k(ot))}.`, kakShteSeChuem], redove, buton, sled: [promyana] }],
    otkazana: () => [`Your appointment is cancelled: ${chas}`, { uvod: [zdravey, otNas ? 'We are sorry, we had to cancel your appointment.' : 'You cancelled your appointment.', ...(otNas && r.prichina ? [esc(r.prichina).replaceAll('\n', '<br>')] : [])], redove: osnovni, buton: { tekst: 'Book another time', adres: `${env.OSNOVA}/?ezik=en` } }],
    napomnyane: () => [`Reminder: ${chas}`, { uvod: [zdravey, 'This is a reminder of your upcoming call with BULADMIN.', kakShteSeChuem], redove, buton, sled: [promyana] }],
    vrazka: () => [`Link for your meeting: ${chas}`, { uvod: [zdravey, kakShteSeChuem], redove, buton, sled: [promyana] }],
  }[pismo]();
  return { zaglavie, html: list(zaglavie, x, true), prilozhenie: pismo === 'poluchena' ? null : kalendar(env, r, klyuch) };
}
const b64 = (t) => { let s = ''; for (const b of new TextEncoder().encode(t)) s += String.fromCharCode(b); return btoa(s); };
async function izprati(env, imeyli, { zaglavie, html, prilozhenie }) {
  if (env.PRIMER) { console.log(`Писмо, което локално не се изпраща: ${zaglavie}`); return; }
  await graf(env).zayavka('POST', `/users/${encodeURIComponent(env.PODATEL)}/sendMail`, {
    message: { subject: zaglavie, body: { contentType: 'HTML', content: html }, toRecipients: imeyli.map((address) => ({ emailAddress: { address } })), ...(prilozhenie && { attachments: [{ '@odata.type': '#microsoft.graph.fileAttachment', name: 'buladmin.ics', contentType: 'text/calendar; charset=utf-8; method=PUBLISH', contentBytes: b64(prilozhenie) }] }) },
    saveToSentItems: false,
  });
}
/** Хвърля грешка, когато Microsoft откаже: опашката опитва пак. */
export const prati = (env, imeyli, pismo, r, oshte) => izprati(env, imeyli, sastavi(env, pismo, r, oshte));
export const kod = (env, imeyl, k) => izprati(env, [imeyl], { zaglavie: `Код за вход: ${k}`, html: list('Код за вход в резервациите', { uvod: [`Кодът е <b style="font-size:24px;letter-spacing:3px">${esc(k)}</b> и важи 10 минути.`, 'Ако не влизате вие, не го давайте на никого и ни пишете.'] }) });
