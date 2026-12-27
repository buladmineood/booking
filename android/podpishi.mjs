// Сваля последния APK от GitHub, подписва го и го слага за публикуване. При първото пускане прави ключа.
// Взима строежа на main; друг клон се посочва така: node android/podpishi.mjs --klon <име>
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
const TUK = import.meta.dirname, KLYUCH = path.join(TUK, 'klyuch'), P12 = path.join(KLYUCH, 'klyuch.p12'), PAROLA = path.join(KLYUCH, 'parola.txt');
const IME = 'booking', APKSIG = '9.5.3', IZHOD = path.join(TUK, '../public/prilozhenie/buladmin-booking.apk');
const jdk = process.env.JAVA_HOME ? path.join(process.env.JAVA_HOME, 'bin') : fs.readdirSync('C:/Program Files/Java').filter((x) => x.startsWith('jdk')).map((x) => `C:/Program Files/Java/${x}/bin`).at(-1);
const pusni = (k, a, o = {}) => execFileSync(k, a, { encoding: 'utf8', cwd: TUK, ...o });

fs.mkdirSync(KLYUCH, { recursive: true });
if (!fs.existsSync(P12)) {
  if (!fs.existsSync(PAROLA)) fs.writeFileSync(PAROLA, randomBytes(24).toString('base64url'));
  pusni(path.join(jdk, 'keytool'), ['-genkeypair', '-storetype', 'PKCS12', '-keystore', P12, '-storepass:file', PAROLA, '-alias', IME, '-keyalg', 'RSA', '-keysize', '4096', '-validity', '14600', '-dname', 'CN=BULADMIN EOOD, C=BG']);
  console.log(`Нов ключ в ${KLYUCH}. Пазете копие от папката.`);
}
const sert = pusni(path.join(jdk, 'keytool'), ['-exportcert', '-keystore', P12, '-storepass:file', PAROLA, '-alias', IME], { encoding: 'buffer' });
const otpechatak = createHash('sha256').update(sert).digest('hex').toUpperCase().match(/../g).join(':');
const vrazka = `${JSON.stringify([{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: 'eu.buladmin.booking', sha256_cert_fingerprints: [otpechatak] } }], null, 2)}\n`;
fs.writeFileSync(path.join(TUK, '../public/.well-known/assetlinks.json'), vrazka);
console.log(`Отпечатък: ${otpechatak}`);
if (process.argv.includes('--samo-klyuch')) process.exit();

const klon = process.argv.includes('--klon') ? process.argv[process.argv.indexOf('--klon') + 1] : 'main';
const rab = path.join(TUK, 'build'); fs.rmSync(rab, { recursive: true, force: true }); fs.mkdirSync(rab);
const [run] = JSON.parse(pusni('gh', ['run', 'list', '--workflow', 'android.yml', '--branch', klon, '--status', 'success', '--limit', '1', '--json', 'databaseId,headSha', '--event', 'push']));
if (!run) throw new Error('Няма готов строеж в GitHub.');
pusni('gh', ['run', 'download', String(run.databaseId), '--name', 'apk', '--dir', rab]);
const jar = path.join(rab, 'apksig.jar'), r = await fetch(`https://dl.google.com/dl/android/maven2/com/android/tools/build/apksig/${APKSIG}/apksig-${APKSIG}.jar`);
if (!r.ok) throw new Error(`apksig: ${r.status}`);
fs.writeFileSync(jar, Buffer.from(await r.arrayBuffer()));
console.log(pusni(path.join(jdk, 'java'), ['-cp', jar, path.join(TUK, 'Podpis.java'), path.join(rab, 'app-release-unsigned.apk'), IZHOD, P12, PAROLA, IME]).trim());
console.log(`Готово от ${run.headSha.slice(0, 7)}: ${IZHOD}`);
