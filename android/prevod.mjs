// Проверява, че всеки текст в приложението и всеки отказ от сървъра има английски превод в res/raw/en.json.
import fs from 'node:fs';
const J = 'android/app/src/main/java/eu/buladmin/booking/', EN = 'android/app/src/main/res/raw/en.json';
const nizove = (s) => [...s.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((x) => JSON.parse(`"${x[1]}"`)), klyuchove = new Set();
for (const f of fs.readdirSync(J)) for (const x of nizove(fs.readFileSync(J + f, 'utf8').replace(/^\s*(\/\/|\/?\*).*$/gm, ''))) if (/[а-я]/i.test(x)) klyuchove.add(x);
// Имена и текстове, които не се превеждат.
for (const x of ['БулАдмин Booking', 'Български', 'БУЛАДМИН: ', ' ч.', 'Известията не се провериха: ']) klyuchove.delete(x);
for (const f of ['src/index.js', 'src/rezervatsii.js', 'src/pravila.js']) for (const x of fs.readFileSync(f, 'utf8').matchAll(/(?:otkaz\([^']*|greshka: |\[k?'\w+', )'([^']*[а-я][^']*)'|: '([^']*[а-я][^']*\.)'/gi)) klyuchove.add(x[1] ?? x[2]);
for (const x of fs.readFileSync('src/nachini.js', 'utf8').matchAll(/ ime: '([^']+)'|(?:bg|chuzhbina): '([^']+)'/g)) klyuchove.add(x[1] ?? x[2]);
// Текстове на други места: справката за лични данни и началният вид резервация, който има свой превод.
for (const x of klyuchove) if (/^(За записване и провеждане|Операторите на БУЛАДМИН\.|Разказвате ни|Консултацията е до)/.test(x)) klyuchove.delete(x);
const en = JSON.parse(fs.readFileSync(EN, 'utf8')), formati = (s) => (s.match(/%[sd]/g) ?? []).join();
const nyama = [...klyuchove].filter((k) => !Object.hasOwn(en, k)), greshni = Object.entries(en).filter(([k, v]) => formati(k) !== formati(v) || /[а-я]/i.test(v));
if (process.argv.includes('--spisak')) console.log(JSON.stringify(nyama, null, 0));
else { for (const x of nyama) console.log('Без превод:', x); for (const [k] of greshni) console.log('Грешен превод:', k); if (nyama.length || greshni.length) process.exit(1); console.log(`Преведени са всичките ${klyuchove.size} текста.`); }
