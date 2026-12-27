// Проба в емулатор. Първо същото приложение към сайт на този компютър с примерни данни: записване, английски, известие, вход и екран
// без връзка. После подписаният APK от репото към истинския сайт, само за гледане: там резервация не се прави.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 }), pauza = (s) => new Promise((r) => setTimeout(r, s * 1000));
const opitay = (f, inache = '') => { try { return f(); } catch { return inache; } };
const snimka = (ime) => opitay(() => fs.writeFileSync(`snimki/${ime}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 })));
const ID = 'eu.buladmin.booking', TUK = 'http://localhost:8791';
let greshki = 0;
const proveri = (ime, x, oshte = '') => { console.log(x ? 'да ' : 'НЕ ', ime, x ? '' : oshte); if (!x) greshki++; };
/** Чака, докато функцията върне нещо. */
const chakay = async (f, s = 20) => { for (const kray = Date.now() + s * 1000; ; await pauza(1)) { const x = await Promise.resolve().then(f).catch(() => null); if (x) return x; if (Date.now() > kray) return null; } };
const ekran = () => opitay(() => adb('exec-out', 'uiautomator', 'dump', '/dev/tty'));
const natisni = async (koe) => { const m = await chakay(() => new RegExp(`<node[^>]*(?:text|resource-id)="[^"]*${koe}[^"]*"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`).exec(ekran())); if (m) adb('shell', 'input', 'tap', String((+m[1] + +m[3]) >> 1), String((+m[2] + +m[4]) >> 1)); return Boolean(m); };
const pid = (p) => opitay(() => adb('shell', 'pidof', p)).trim().split(' ')[0];
const otpred = () => opitay(() => adb('shell', 'dumpsys', 'activity', 'activities')).match(/topResumedActivity=.*? ([\w.]+)\//)?.[1] ?? '';
const pusni = () => adb('shell', 'am', 'start', '-W', '-a', 'android.intent.action.MAIN', '-c', 'android.intent.category.LAUNCHER', '-n', `${ID}/.GlavnaActivity`);
const dnevnik = () => console.log(opitay(() => adb('logcat', '-d', '-v', 'brief')).split('\n').filter((x) => /AndroidRuntime|W.booking|chromium.*(ERROR|CONSOLE)/.test(x)).slice(-60).join('\n'));

/** Командва екрана на приложението. WebView го позволява само в емулатор и при разработка. */
async function stranitsa() {
  const p = await chakay(() => pid(ID)); if (!p) { dnevnik(); throw new Error('Приложението не тръгна.'); }
  adb('forward', 'tcp:9222', `localabstract:webview_devtools_remote_${p}`);
  const s = await chakay(async () => (await (await fetch('http://127.0.0.1:9222/json')).json()).find((x) => x.type === 'page'), 30);
  if (!s) { dnevnik(); throw new Error('Екранът на приложението не се отвори.'); }
  const ws = new WebSocket(s.webSocketDebuggerUrl); await new Promise((r, n) => { ws.onopen = r; ws.onerror = n; });
  let n = 0; const komanda = (method, params) => new Promise((r) => { const id = ++n; chakat.set(id, r); ws.send(JSON.stringify({ id, method, params })); }), chakat = new Map(); ws.onmessage = ({ data }) => { const x = JSON.parse(data); chakat.get(x.id)?.(x); };
  const js = (expression) => Promise.race([komanda('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }), pauza(10).then(() => { throw new Error('няма отговор от страницата'); })])
    .then((x) => { if (x.result?.exceptionDetails) throw new Error(x.result.exceptionDetails.exception?.description ?? 'грешка в страницата'); return x.result?.result?.value; });
  const telefon = async () => (await komanda('Network.getCookies', {})).result?.cookies.some((c) => c.name === '__Host-booking_telefon' && c.httpOnly && c.secure && /^[0-9a-f]{64}$/.test(c.value));
  return { js, telefon, ima: (s, sek) => chakay(() => js(`Boolean(document.querySelector(${JSON.stringify(s)}))`), sek), klik: (s) => js(`document.querySelector(${JSON.stringify(s)}).click()`), kray: () => ws.close() };
}

async function sPrimerniDanni() {
  // Chrome е изключен до входа с Google: всичко преди него трябва да работи без него.
  adb('shell', 'pm', 'disable-user', '--user', '0', 'com.android.chrome');
  adb('reverse', 'tcp:8791', 'tcp:8791');
  adb('install', 'android/app/build/outputs/apk/debug/app-debug.apk');
  pusni(); let s = await stranitsa();
  proveri('формата за записване се вижда', await s.ima('#zapis:not([hidden]) .chasove button', 30)); await pauza(1); snimka('1-bg');
  proveri('започва на български', (await s.js('document.documentElement.lang')) === 'bg');
  proveri('телефонът има своя бисквитка', await s.telefon()); proveri('работи при изключен Chrome', !pid('com.android.chrome') && adb('shell', 'pm', 'list', 'packages', '-d').includes('com.android.chrome')); proveri('екранът е на приложението', otpred() === ID, otpred());
  await s.klik('[data-ezik]'); proveri('сменя на английски', await chakay(() => s.js("document.documentElement.lang === 'en' && Boolean(document.querySelector('.chasove button'))"))); await pauza(1); snimka('2-en');

  await s.js("(() => { const f = document.querySelector('#zapis').elements; f.ime.value = 'John Smith'; f.imeyl.value = 'john@example.com'; f.telefon.value = '+49 151 23456789'; f.saglasen.checked = true; document.querySelector('.chasove button').click(); document.querySelector('#zapazi').click(); })()");
  proveri('записва час', await s.ima('#premesti', 20)); const adres = await s.js('location.href'); console.log('  ', adres.replace(/#.*/, '#…'));
  proveri('показва известията', await s.ima('#telefon button')); await s.klik('#telefon button');
  proveri('телефонът пита за разрешение', await natisni('permission_allow_button')); await pauza(1); snimka('3-rezervatsiya');
  proveri('известията са включени', await chakay(() => s.js("document.querySelector('#telefon').innerText.includes('Turn off')")), await s.js("document.querySelector('#telefon').innerText"));

  // Екипът отказва часа от компютъра.
  const vlez = await fetch(`${TUK}/api/primer/vlez?kato=operator`, { redirect: 'manual' }), Cookie = vlez.headers.getSetCookie().map((x) => x.split(';')[0]).join('; ');
  const ekip = async (pat, telo) => (await fetch(`${TUK}/api/operator/${pat}`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: TUK, Cookie }, body: JSON.stringify(telo) })).json();
  const id = (await ekip('tarsi', { q: 'john@example.com' })).rezervatsii?.[0]?.id; await ekip('otkazhi', { id, prichina: '' });
  adb('shell', 'input', 'keyevent', 'KEYCODE_HOME');
  const izvestie = await chakay(async () => { opitay(() => adb('shell', 'cmd', 'jobscheduler', 'run', '-f', ID, '1')); await pauza(2); return adb('shell', 'dumpsys', 'notification', '--noredact').split('NotificationRecord(').find((x) => x.includes(`pkg=${ID}`) && x.includes('cancelled')); }, 40);
  proveri('известието идва при затворен екран и е на английски', izvestie);
  adb('shell', 'cmd', 'statusbar', 'expand-notifications'); await pauza(2); snimka('4-izvestie');
  proveri('натискането му отваря резервацията', (await natisni('Your appointment was cancelled')) && (await chakay(() => s.js(`location.pathname === '/rezervatsiya/' && document.querySelector('h1').textContent.includes('cancelled')`)))); await pauza(1); snimka('5-otvoreno');

  adb('shell', 'cmd', 'statusbar', 'collapse');
  await s.js("location.href = '/moite/'"); await chakay(() => s.js("location.pathname === '/moite/'")); await pauza(1);
  adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); proveri('бутонът „назад“ връща предишния екран', await chakay(() => s.js("location.pathname === '/rezervatsiya/'")));
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', 'eu.buladmin.booking://vhod?kod=izmislen'); await pauza(3);
  proveri('чужд код за вход не прави нищо', (await s.js('location.pathname')) === '/rezervatsiya/');
  adb('shell', 'pm', 'enable', 'com.android.chrome'); await pauza(2);
  await s.js("location.href = 'https://id.buladmin.eu/api/oauth/google/nachalo'"); await pauza(5);
  proveri('входът с Google отваря браузъра на телефона', otpred() && otpred() !== ID, otpred()); snimka('6-vhod');
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-d', 'eu.buladmin.booking://vhod?kod=izmislen');
  proveri('връщането от браузъра стига до сървъра', await chakay(() => s.js("location.search.includes('greshka=vhod') || document.body.innerText.includes('sign')")), await s.js('location.href')); proveri('приложението пак е отпред', otpred() === ID, otpred());

  s.kray(); adb('shell', 'am', 'force-stop', ID); adb('reverse', '--remove-all'); pusni(); proveri('без връзка показва своя екран', await chakay(() => /No (internet )?connection|Няма връзка/.test(ekran()))); snimka('7-bez-vrazka');
  adb('reverse', 'tcp:8791', 'tcp:8791'); proveri('има бутон за нов опит', await natisni('(?:Try again|Опитайте пак)')); s = await stranitsa(); proveri('„Опитайте пак“ зарежда страницата', await s.ima('#zapis:not([hidden]) .chasove button')); proveri('английският е запомнен', (await s.js('document.documentElement.lang')) === 'en');
  s.kray(); adb('uninstall', ID);
}

async function sIstinskiya() {
  const staro = Buffer.from(await (await fetch('https://booking.buladmin.eu/prilozhenie/buladmin-booking.apk')).arrayBuffer()); fs.writeFileSync('staro.apk', staro);
  const versiya = () => adb('shell', 'dumpsys', 'package', ID).match(/versionName=(\S+)/)?.[1];
  adb('install', 'staro.apk'); const predi = versiya(); adb('install', '-r', 'public/prilozhenie/buladmin-booking.apk'); console.log('   версия', predi, '→', versiya());
  proveri('подписаната версия е новата', versiya() === fs.readFileSync('android/app/build.gradle', 'utf8').match(/versionName = '(.+?)'/)[1]);
  pusni(); const s = await stranitsa();
  proveri('подписаното приложение отваря истинския сайт', (await s.ima('#zapis:not([hidden]) .chasove button', 30)) && (await s.js('location.origin')) === 'https://booking.buladmin.eu'); await pauza(1); snimka('8-istinski');
  proveri('сървърът ще познава телефона', await s.telefon());
  proveri('връзките от писмата са потвърдени', await chakay(() => /booking\.buladmin\.eu: verified/.test(adb('shell', 'pm', 'get-app-links', ID)), 40));
  adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-c', 'android.intent.category.BROWSABLE', '-d', "'https://booking.buladmin.eu/rezervatsiya/#proba'");
  proveri('връзка от писмо се отваря в приложението', await chakay(() => s.js("location.pathname === '/rezervatsiya/'")) && otpred() === ID, otpred()); s.kray();
}

fs.mkdirSync('snimki', { recursive: true });
const sayt = spawn('npx', ['cf', 'dev'], { detached: true, stdio: ['ignore', fs.openSync('snimki/sayt.log', 'w'), 'inherit'] });
try {
  if (!(await chakay(async () => (await fetch(TUK)).ok, 60))) throw new Error('Сайтът с примерни данни не тръгна.');
  for (const chast of [sPrimerniDanni, sIstinskiya]) try { await chast(); } catch (g) { greshki++; console.log('НЕ ', chast.name, g.message); snimka(`greshka-${chast.name}`); dnevnik(); opitay(() => adb('uninstall', ID)); }
} finally { opitay(() => process.kill(-sayt.pid)); }
process.exit(greshki ? 1 : 0);
