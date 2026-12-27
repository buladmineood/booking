// Проба в емулатор: на цял екран ли е сайтът и стига ли известие до телефона. Резервация не се прави.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import * as izvestiya from '../src/izvestiya.js';
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1e8 }), pauza = (s) => new Promise((r) => setTimeout(r, s * 1000));
const snimka = (ime) => fs.writeFileSync(`snimki/${ime}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1e8 }));
const ID = 'eu.buladmin.booking';
let greshki = 0;
const proveri = (ime, x) => { console.log(x ? 'да ' : 'НЕ ', ime); if (!x) greshki++; };
fs.mkdirSync('snimki', { recursive: true });
adb('install', 'public/prilozhenie/buladmin-booking.apk');
console.log('приложение', adb('shell', 'dumpsys', 'package', ID).match(/versionName=\S+/)?.[0]);
adb('shell', 'pm', 'grant', ID, 'android.permission.POST_NOTIFICATIONS');
adb('shell', 'echo "chrome --disable-fre --no-first-run --no-default-browser-check" > /data/local/tmp/chrome-command-line');
adb('shell', 'am', 'set-debug-app', '--persistent', 'com.android.chrome');
console.log(adb('shell', 'dumpsys', 'package', 'com.android.chrome').match(/versionName=\S+/)?.[0]);
adb('shell', 'monkey', '-p', ID, '-c', 'android.intent.category.LAUNCHER', '1');
await pauza(6); snimka('1-start');
adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote');
let str; for (let i = 0; i < 20 && !str; i++) { try { str = (await (await fetch('http://127.0.0.1:9222/json')).json()).find((x) => x.type === 'page' && x.url.startsWith('https://booking.buladmin.eu')); } catch { /* Chrome още тръгва */ } if (!str) await pauza(3); }
snimka('2-zareden');
if (!str) { console.log(adb('logcat', '-d', '-v', 'brief').split('\n').filter((x) => /AndroidRuntime|TWA|TrustedWeb|LauncherActivity|buladmin|cr_/.test(x)).slice(-120).join('\n')); throw new Error('Сайтът не се отвори.'); }
const ws = new WebSocket(str.webSocketDebuggerUrl); await new Promise((r, n) => { ws.onopen = r; ws.onerror = n; });
let n = 0; const chakat = new Map(); ws.onmessage = ({ data }) => { const x = JSON.parse(data); chakat.get(x.id)?.(x); };
const js = async (expression) => { const id = ++n; const x = await new Promise((r) => { chakat.set(id, r); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true, userGesture: true } })); }); if (x.result?.exceptionDetails) throw new Error(x.result.exceptionDetails.exception?.description ?? 'грешка в страницата'); return x.result.result.value; };
proveri('формата за записване се вижда', await js("new Promise((r) => { let i = 0; const t = setInterval(() => { const g = !document.querySelector('#zapis').hidden; if (g || ++i > 40) { clearInterval(t); r(g); } }, 500); })"));
proveri('отворен е от приложението', (await js('document.referrer')).startsWith(`android-app://${ID}`));
await pauza(2); snimka('3-forma');
const ekran = adb('exec-out', 'uiautomator', 'dump', '/dev/tty');
proveri('без адресна лента', !/url_bar|custom_tabs_handle|close_button/.test(ekran));
const klyuch = await izvestiya.novKlyuch();
const dneva = () => console.log(adb('logcat', '-d', '-v', 'brief').split('\n').filter((x) => /buladmin|TWA|TrustedWeb|Notif.*(chrome|Permission)|GCM|FCM|FirebaseInst|InstanceID|IIDRpc|cr_/i.test(x)).slice(-60).join('\n'));
const stapka = (ime, kod, s = 40) => Promise.race([js(kod), pauza(s).then(() => 'няма отговор')]).catch((e) => e.message).then((x) => { console.log('  ', ime, typeof x === 'string' ? x : JSON.stringify(x)?.slice(0, 120)); return x; });
await stapka('разрешение преди', 'Notification.permission');
const pozvoleno = stapka('искане на разрешение', 'Notification.requestPermission()'); await pauza(4); snimka('3-razreshenie'); await pozvoleno;
await stapka('service worker', "navigator.serviceWorker.ready.then((r) => r.active.state)");
let abonament; for (let i = 0; i < 3 && !abonament?.endpoint; i++) abonament = await stapka('абониране', `(async () => { const r = await navigator.serviceWorker.ready; return JSON.parse(JSON.stringify(await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: '${klyuch.yaven}' }))); })()`);
proveri('телефонът се абонира за известия', Boolean(abonament?.endpoint)); if (!abonament?.endpoint) dneva();
if (abonament?.endpoint) {
  const chist = izvestiya.chistAbonament(abonament); proveri('сървърът приема абонамента', Boolean(chist));
  proveri('Google приема известието', await izvestiya.prati(klyuch, 'booking@buladmin.eu', chist, { zaglavie: 'Проба на известие', tekst: 'Понеделник, 10:00 ч.', adres: '/moite/', etiket: 'proba' }));
  let vidyano = ''; for (let i = 0; i < 15 && !vidyano; i++) { await pauza(2); vidyano = adb('shell', 'dumpsys', 'notification', '--noredact').split('NotificationRecord(').find((x) => x.includes('Проба на известие')) ?? ''; }
  proveri('известието се показа', Boolean(vidyano)); proveri('показа го приложението, а не Chrome', vidyano.includes(`pkg=${ID}`));
  adb('shell', 'cmd', 'statusbar', 'expand-notifications'); await pauza(2); snimka('4-izvestie'); adb('shell', 'cmd', 'statusbar', 'collapse');
}
adb('shell', 'am', 'start', '-a', 'android.intent.action.VIEW', '-c', 'android.intent.category.BROWSABLE', '-d', 'https://booking.buladmin.eu/rezervatsiya/#proba'); await pauza(6); snimka('5-vrazka');
console.log(adb('shell', 'pm', 'get-app-links', ID)); proveri('връзките от писмата се отварят в приложението', /booking\.buladmin\.eu: verified/.test(adb('shell', 'pm', 'get-app-links', ID)));
ws.close(); process.exit(greshki ? 1 : 0);
