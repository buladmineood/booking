// Проба в емулатор: натиска екраните на приложението като човек. Първо с примерни данни от booking и id на този компютър, като клиент и
// като екип. После подписаният APK от репото с истинските данни, само за гледане: там резервация не се прави.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'pipe'] }), pauza = (s) => new Promise((r) => setTimeout(r, s * 1000));
const opitay = (f, inache = '') => { try { return f(); } catch { return inache; } };
let nomer = 0;
const snimka = (ime) => opitay(() => fs.writeFileSync(`snimki/${String(++nomer).padStart(2, '0')}-${ime}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 })));
const APP = 'eu.buladmin.booking', TUK = 'http://localhost:8791', PROFILI = 'http://localhost:8790', PAROLA = 'Proba-2027-parola';
let greshki = 0;
const proveri = (ime, x, oshte = '') => { console.log(x ? 'да ' : 'НЕ ', ime, x ? '' : oshte); if (!x) { greshki++; snimka('greshka'); } return x; };
const chakay = async (f, s = 20) => { for (const kray = Date.now() + s * 1000; ; await pauza(0.7)) { const x = await Promise.resolve().then(f).catch(() => null); if (x) return x; if (Date.now() > kray) return null; } };

// ---- екранът: текстовете му и къде са
const razkodiray = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
function vazli() {
  const x = opitay(() => adb('exec-out', 'uiautomator', 'dump', '/dev/tty'));
  return [...x.matchAll(/<node ([^>]*)>/g)].map(([, s]) => { const at = (k) => razkodiray(new RegExp(`(?:^| )${k}="([^"]*)"`).exec(s)?.[1] ?? ''), b = at('bounds').match(/\d+/g)?.map(Number) ?? [0, 0, 0, 0]; return { t: at('text'), d: at('content-desc'), k: at('class'), id: at('resource-id'), p: at('package'), n: at('clickable') === 'true', b, x: (b[0] + b[2]) >> 1, y: (b[1] + b[3]) >> 1 }; }).filter((v) => v.b[3] > v.b[1]);
}
const sreshta = (v, koe) => (koe instanceof RegExp ? koe.test(v.t) || koe.test(v.d) || koe.test(v.id) : v.t === koe || v.d === koe);
const vizhda = (koe, s = 20) => chakay(() => vazli().find((v) => sreshta(v, koe)), s);
const plaz = (ot, kam) => adb('shell', 'input', 'swipe', '540', String(ot), '540', String(kam), '350');
const nagore = async () => { for (let i = 0; i < 7; i++) plaz(700, 2000); await pauza(0.5); };
/** Търси надолу по екрана. С buton=true пропуска заглавия и етикети със същия текст: иска нещо, което се натиска. */
async function nameri(koe, otgore = true, buton = false) {
  const tuk = () => { const e = vazli(); return e.find((v) => sreshta(v, koe) && v.y < 2050 && v.y > 260 && (!buton || e.some((n) => n.n && n.b[0] <= v.b[0] && n.b[1] <= v.b[1] && n.b[2] >= v.b[2] && n.b[3] >= v.b[3]))); };
  const v = await chakay(tuk, 2); if (v) return v;
  if (otgore) await nagore();
  for (let i = 0; i < 16; i++) { const x = tuk(); if (x) return x; plaz(1700, 900); await pauza(0.6); }
  return null;
}
/** Прибира клавиатурата, иначе тя закрива долната половина. */
const bezKlaviatura = async () => { if (/mInputShown=true/.test(opitay(() => adb('shell', 'dumpsys', 'input_method')))) { adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await pauza(0.7); } };
const dokosni = (v) => adb('shell', 'input', 'tap', String(v.x), String(v.y));
async function natisni(koe, otgore = true) { const v = await nameri(koe, otgore, true); if (!v) { console.log('   няма за натискане:', String(koe)); return false; } dokosni(v); await pauza(0.8); return true; }
async function pishi(etiket, tekst) {
  const e = await nameri(etiket); if (!e) { console.log('   няма поле:', etiket); return false; }
  const pole = () => { const x = vazli(), l = x.find((y) => sreshta(y, etiket)); return l && x.find((y) => y.k.endsWith('EditText') && y.b[1] >= l.b[1] && y.y < 2050); };
  let v = pole(); if (!v) { plaz(1500, 1000); await pauza(0.6); v = pole(); } if (!v) { console.log('   няма поле под:', etiket); return false; }
  dokosni(v); await pauza(0.6); adb('shell', 'input', 'text', `'${tekst.replaceAll(' ', '%s')}'`); await pauza(0.4); await bezKlaviatura(); return true;
}
const razdel = async (ime) => { const v = await chakay(() => vazli().filter((x) => x.t.startsWith(ime) && x.y > 2050).at(-1)); if (v) { dokosni(v); await pauza(1); } return Boolean(v); };
/** Кирилица по целия екран: при английски остават само данните. */
async function kirilitsa(pozvoleno = /^$/) { const r = new Set(); await nagore(); for (let i = 0, predi = ''; i < 9; i++) { const v = vazli().filter((x) => x.p === APP), s = v.map((x) => x.t).join('|'); for (const x of v) for (const t of [x.t, x.d]) if (/[а-я]/i.test(t) && t !== 'БулАдмин Booking' && !pozvoleno.test(t)) r.add(t); if (s === predi) break; predi = s; plaz(1800, 700); await pauza(0.6); } await nagore(); return [...r]; }
const pid = (p) => opitay(() => adb('shell', 'pidof', p)).trim();
const otpred = () => opitay(() => adb('shell', 'dumpsys', 'activity', 'activities')).match(/topResumedActivity=.*? ([\w.]+)\//)?.[1] ?? '';
const pusni = () => adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER', '-n', `${APP}/.GlavnaActivity`);
const otvori = (adres) => adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-c', 'android.intent.category.BROWSABLE', '-d', `'${adres}'`);
const nazad = async () => { adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await pauza(1); };
const sriv = () => /FATAL EXCEPTION[\s\S]{0,1500}/.exec(opitay(() => adb('logcat', '-d', '-v', 'brief', 'AndroidRuntime:E', '*:S')))?.[0];
const izvestie = (tekst) => chakay(async () => { opitay(() => adb('shell', 'cmd', 'jobscheduler', 'run', '-f', APP, '1')); await pauza(1.5); return adb('shell', 'dumpsys', 'notification', '--noredact').split('NotificationRecord(').find((x) => x.includes(`pkg=${APP}`) && x.includes(tekst)); }, 40);
async function otIzvestieto(tekst, ime) { adb('shell', 'cmd', 'statusbar', 'expand-notifications'); await pauza(1.5); snimka(ime); const v = await vizhda(tekst); if (v) dokosni(v); await pauza(1.5); return Boolean(v); }

const json = async (adres, telo, Cookie = '') => { const r = await fetch(adres, { method: telo ? 'POST' : 'GET', headers: { ...(telo && { 'Content-Type': 'application/json' }), Cookie }, body: telo && JSON.stringify(telo) }); return r.json(); };
const dnevnik = (ime) => opitay(() => fs.readFileSync(`snimki/${ime}.log`, 'utf8'));

async function sPrimerniDanni() {
  // Профилът на управителя в локалния id.
  const { t } = await json(`${PROFILI}/api/vrazka`, { imeyl: 'maria@firma.example.com' });
  await json(`${PROFILI}/api/aktivirai`, { t, ime: 'Maria Petrova', parola: PAROLA });
  // Chrome е изключен до входа с Google: всичко преди него трябва да работи без него.
  adb('shell', 'pm', 'disable-user', '--user', '0', 'com.android.chrome');
  for (const p of [8790, 8791]) adb('reverse', `tcp:${p}`, `tcp:${p}`);
  adb('install', 'android/app/build/outputs/apk/debug/app-debug.apk');
  pusni();
  proveri('тръгва с екрана за записване на български', await vizhda('Запазете час за разговор', 40)); await pauza(1.5); snimka('zapis');
  proveri('работи при изключен Chrome', !pid('com.android.chrome'));
  proveri('в приложението няма уеб екран', !vazli().some((v) => /WebView/.test(v.k)));
  await razdel('Профил'); snimka('profil'); await natisni('English'); await pauza(2);
  proveri('сменя на английски', await razdel('Book')); await vizhda('Book a call'); await pauza(2); snimka('zapis-en');
  const k = await kirilitsa(); proveri('записването е изцяло на английски', !k.length, JSON.stringify(k));

  await natisni(/^\d\d:\d\d$/); snimka('chas-en');
  await pishi('Name', 'John Smith'); await pishi('Email', 'john@example.com'); await pishi('Phone', '+4915123456789');
  await natisni('I have read the terms and how you protect my data', false); snimka('danni-en'); await natisni('Book', false);
  proveri('записва час', await vizhda('Your appointment is booked')); snimka('rezervatsiya-en');
  await natisni('Turn on'); const razreshi = await vizhda(/permission_allow_button$/); if (razreshi) dokosni(razreshi);
  proveri('телефонът пита за разрешение', razreshi); proveri('известията са включени', await vizhda('Turn off'));
  await natisni('Move to another time'); await vizhda('Choose a new time'); await pauza(2); const chasove = vazli().filter((v) => /^\d\d:\d\d$/.test(v.t)); snimka('premestvane-en');
  if (chasove.length) dokosni(chasove.at(-1)); else await natisni(/^\d\d:\d\d$/, false); await pauza(0.7);
  await natisni(/^Move to \d/, false); proveri('премества часа', await vizhda('Your appointment is moved. We emailed you the new time.')); 

  const vlez = await fetch(`${TUK}/api/primer/vlez?kato=operator`, { redirect: 'manual' }), Cookie = vlez.headers.getSetCookie().map((x) => x.split(';')[0]).join('; ');
  const ekip = (pat, telo) => json(`${TUK}/api/operator/${pat}`, telo, Cookie);
  const id = (await ekip('tarsi', { q: 'john@example.com' })).rezervatsii?.[0]?.id; await ekip('otkazhi', { id, prichina: '' });
  adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');
  proveri('известието идва при затворен екран и е на английски', await izvestie('Your appointment was cancelled'));
  await otIzvestieto('Your appointment was cancelled', 'izvestie-en'); proveri('натискането му отваря резервацията', await vizhda('The appointment is cancelled'));
  await nazad(); await nazad(); await razdel('My appointments'); proveri('часът е в „Моите часове“ и без профил', await nameri('Cancelled')); snimka('moite-en');

  // Влизане като екип, без браузър.
  await razdel('Profile'); await natisni('Sign in'); await pishi('Email', 'maria@firma.example.com'); await pishi('Password', 'greshna-parola'); await natisni('Sign in', false);
  const zle = await vizhda(/password is wrong/); proveri('грешната парола се отказва', zle); snimka('vhod-en');
  adb('shell', 'input', 'keyevent', 'KEYCODE_MOVE_END'); const pole = vazli().filter((v) => v.k.endsWith('EditText')).at(-1); dokosni(pole); adb('shell', 'input', 'keyevent', 'KEYCODE_MOVE_END'); for (let i = 0; i < 15; i++) adb('shell', 'input', 'keyevent', 'KEYCODE_DEL');
  adb('shell', 'input', 'text', PAROLA); await pauza(0.4); await bezKlaviatura(); await natisni('Sign in', false);
  proveri('екипът влиза с парола и му се иска код', await vizhda('Sign-in code', 30)); await natisni('Send code');
  const kod = await chakay(() => /Код за вход: (\d{6})/.exec(dnevnik('booking'))?.[1]); await pishi('Code from the email', kod ?? '000000'); await natisni('Sign in', false);
  proveri('отваря се календарът на екипа', await vizhda('Working hours', 1) || await vizhda('Previous week')); await pauza(1); snimka('ekip-kalendar-en');

  // Истинска нова резервация от клиент стига до екипа.
  await razdel('More'); snimka('oshte-en'); await natisni('Settings'); proveri('настройките се отварят', await nameri('Turn on')); await natisni('Turn on'); proveri('известията за екипа са включени', await vizhda('Turn off')); snimka('nastroyki-en');
  const nk = await kirilitsa(/@/); proveri('настройките са на английски', !nk.length, JSON.stringify(nk));
  const dni = [3, 20].map((n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)), { chasove: ch } = await json(`${TUK}/api/svobodni?vid=1&ot=${dni[0]}&do=${dni[1]}`);
  await json(`${TUK}/api/rezerviray`, { vid: 1, kade: 'bg', nachin: 'telefon', zona: 'Europe/Sofia', nachalo: ch[9], ime: 'Elena Todorova', imeyl: 'elena@example.com', telefon: '0888123456', belezhka: 'Permit', saglasen: true });
  adb('shell', 'input', 'keyevent', 'KEYCODE_HOME'); proveri('екипът получава известие за нова резервация', await izvestie('Нова резервация'));
  await otIzvestieto('Нова резервация', 'izvestie-ekip'); proveri('то отваря резервацията в приложението', await vizhda('Elena Todorova')); snimka('ekip-rezervatsiya-en');
  await pishi('Only the team sees it', 'Call before noon'); await natisni('Save note', false); proveri('бележката се запазва', await vizhda('Note saved.'));
  await natisni('Cancel appointment'); await natisni('Yes, cancel it', false); proveri('екипът отказва часа', await vizhda('The appointment is cancelled.')); await nazad();

  await razdel('More'); await natisni('New appointment'); await vizhda('Where the client is'); snimka('nova-en');
  await natisni('Choose a day'); dokosni((await vizhda('OK')) ?? { x: 0, y: 0 }); await natisni('Choose a time'); dokosni((await vizhda('OK')) ?? { x: 0, y: 0 }); await pauza(1);
  proveri('ден и час се избират с прозорците на телефона', !vazli().some((v) => /^Choose a (day|time)$/.test(v.t))); await nazad();
  await natisni('Appointment types'); proveri('видовете се отварят', await nameri('Edit')); snimka('vidove-en'); await natisni('Edit'); await pauza(1); snimka('vid-en'); await nameri('Own hours instead of the general working hours'); await natisni('Save', false); proveri('видът се запазва', await vizhda('New type')); await nazad();
  await natisni('Working hours'); proveri('работното време се отваря', await vizhda('Every week')); snimka('vreme-en'); await natisni('Save schedule'); proveri('графикът се запазва', await vizhda(/^Schedule saved/)); await nazad();
  await razdel('Search'); await pishi('Name, email, phone or appointment number', 'elena'); const tarsi = vazli().filter((v) => v.t === 'Search' && v.y < 2050).at(-1); if (tarsi) dokosni(tarsi); proveri('търсенето намира клиента', await vizhda(/Elena Todorova/)); snimka('tarsene-en');

  adb('shell', 'am', 'force-stop', APP); pusni(); proveri('екипът остава влязъл след затваряне', await vizhda('Previous week', 30));
  await razdel('More'); await natisni('Български'); await pauza(2); await razdel('Календар'); await vizhda('Предишна седмица'); await pauza(1); snimka('ekip-kalendar');
  await razdel('Още'); await natisni('Изход'); proveri('изходът връща екрана за клиенти', await vizhda('Запазете час за разговор', 30));

  adb('shell', 'pm', 'enable', 'com.android.chrome'); await pauza(2); await razdel('Профил'); await natisni('Влезте'); await natisni('Google', false); await pauza(3);
  proveri('само входът с Google отваря браузъра', otpred() && otpred() !== APP, otpred());
  otvori('eu.buladmin.booking://vhod?kod=izmislen'); await pauza(2); proveri('чужд код за вход се отказва и приложението е отпред', otpred() === APP && !(await vizhda('Предишна седмица', 2)), otpred());

  adb('shell', 'am', 'force-stop', APP); adb('reverse', '--remove-all'); pusni(); proveri('без връзка казва какво става', await vizhda('Няма връзка', 30)); snimka('bez-vrazka');
  for (const p of [8790, 8791]) adb('reverse', `tcp:${p}`, `tcp:${p}`);
  await natisni('Опитайте пак'); proveri('„Опитайте пак“ зарежда данните', await vizhda('Запазете час за разговор', 30));
}

async function sIstinskite() {
  fs.writeFileSync('staro.apk', Buffer.from(await (await fetch('https://booking.buladmin.eu/prilozhenie/buladmin-booking.apk')).arrayBuffer()));
  const versiya = () => adb('shell', 'dumpsys', 'package', APP).match(/versionName=(\S+)/)?.[1];
  adb('install', 'staro.apk'); const predi = versiya(); adb('install', '-r', 'public/prilozhenie/buladmin-booking.apk'); console.log('   версия', predi, '→', versiya());
  proveri('подписаната версия е новата', versiya() === fs.readFileSync('android/app/build.gradle', 'utf8').match(/versionName = '(.+?)'/)[1]);
  pusni(); proveri('подписаното приложение взима истинските данни', await vizhda('Запазете час за разговор', 40)); snimka('istinski'); proveri('има свободни часове', await nameri(/^\d\d:\d\d$/)); snimka('istinski-chasove');
  proveri('връзките от писмата са потвърдени', await chakay(() => /booking\.buladmin\.eu: verified/.test(adb('shell', 'pm', 'get-app-links', APP)), 40));
  otvori('https://booking.buladmin.eu/rezervatsiya/#proba-na-vrazka-ot-pismo'); proveri('връзка от писмо се отваря в приложението', (await vizhda(/^Няма такава резервация/)) && otpred() === APP, otpred());
  await nazad(); await razdel('Профил'); await natisni('Влезте'); await pishi('Имейл', 'proba@example.com'); await pishi('Парола', 'izmislena-parola'); await natisni('Влезте', false);
  proveri('входът стига до истинския id', await vizhda(/^Имейлът или паролата не са верни/)); snimka('istinski-vhod');
}

fs.mkdirSync('snimki', { recursive: true });
adb('shell', 'settings', 'put', 'secure', 'show_ime_with_hard_keyboard', '0');
const saytove = [];
try {
  // Един след друг: пуснати заедно, понякога избират един и същ порт за дебъгване.
  for (const [ime, cwd, adres] of [['booking', '.', TUK], ['id', '../id', PROFILI]]) {
    saytove.push(spawn('npx', ['cf', 'dev'], { cwd, detached: true, stdio: ['ignore', fs.openSync(`snimki/${ime}.log`, 'w'), 'inherit'] }));
    if (!(await chakay(async () => (await fetch(adres)).ok, 60))) throw new Error(`${adres} не тръгна.`);
  }
  for (const chast of [sPrimerniDanni, sIstinskite]) {
    try { await chast(); } catch (g) { greshki++; console.log('НЕ ', chast.name, g.stack); snimka('spryana'); }
    const s = sriv(); if (s) { greshki++; console.log('НЕ  приложението падна\n', s); }
    opitay(() => adb('logcat', '-c')); opitay(() => adb('uninstall', APP));
  }
} finally { for (const s of saytove) opitay(() => process.kill(-s.pid)); }
process.exit(greshki ? 1 : 0);
