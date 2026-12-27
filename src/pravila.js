// Проверка на това, което въвежда екипът, и началните стойности.
import { chistGrafik } from './chasove.js';
import { NACHINI, NACHINI_PO_MESTA } from './nachini.js';

export const tekst = (x, nay) => String(x ?? '').replace(/\r\n?/g, '\n').trim().slice(0, nay);
export const red = (x, nay) => tekst(x, nay).replace(/\s+/g, ' ');
export const poshta = (x) => String(x ?? '').trim().toLowerCase();
export const imeylLi = (m) => m.length <= 254 && /^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(m);
const cyalo = (x, ot, kray) => { const n = typeof x === 'number' ? x : /^\d{1,6}$/.test(String(x ?? '')) ? Number(x) : NaN; return Number.isInteger(n) && n >= ot && n <= kray ? n : null; };
const nachinite = (x) => (Array.isArray(x) ? Object.keys(NACHINI).filter((n) => x.includes(n)) : []);

export const NACHALNI = {
  grafik: { 1: [['08:00', '18:00']], 2: [['08:00', '18:00']], 3: [['08:00', '18:00']], 4: [['08:00', '18:00']], 5: [['08:00', '18:00']], 6: [['09:00', '14:00']], 7: [] },
  praznitsi: true, nachini: NACHINI_PO_MESTA, mesta: 1, napomnyane: 24, pazi: 12, izvestiya: '',
};
export const PARVI_VID = {
  ime: 'Безплатна консултация', opisanie: 'Разказвате ни случая си, а ние ви казваме какво се изисква и как може да помогнем.', tsena: 'Безплатно',
  usloviya: 'Консултацията е до 30 минути. Подгответе документите, които имате по случая.\nАко не можете в уречения час, преместете го или го откажете от връзката в писмото.',
  imeEn: 'Free consultation', opisanieEn: 'You tell us about your case and we tell you what is required and how we can help.', tsenaEn: 'Free',
  usloviyaEn: 'The consultation takes up to 30 minutes. Please have the documents for your case at hand.\nIf you cannot make it, move or cancel your appointment from the link in the email.',
  minuti: 30, pauza: 0, stapka: 30, predizvestie: 4, napred: 60, otkazDo: 4, nachini: Object.keys(NACHINI), potvarzhdenie: 0, aktiven: 1, grafik: null,
};
/** Вид резервация от формата: { vid } или { greshka }. */
export function chistVid(t) {
  const v = {
    ime: red(t.ime, 80), opisanie: tekst(t.opisanie, 500), tsena: red(t.tsena, 60), usloviya: tekst(t.usloviya, 3000),
    imeEn: red(t.imeEn, 80), opisanieEn: tekst(t.opisanieEn, 500), tsenaEn: red(t.tsenaEn, 60), usloviyaEn: tekst(t.usloviyaEn, 3000), // празното се показва на български
    minuti: cyalo(t.minuti, 5, 480), pauza: cyalo(t.pauza, 0, 240), stapka: cyalo(t.stapka, 5, 480), predizvestie: cyalo(t.predizvestie, 0, 720), napred: cyalo(t.napred, 1, 365), otkazDo: cyalo(t.otkazDo, 0, 720),
    nachini: nachinite(t.nachini), potvarzhdenie: t.potvarzhdenie ? 1 : 0, aktiven: t.aktiven ? 1 : 0, grafik: t.grafik ? chistGrafik(t.grafik) : null,
  };
  if (!v.ime) return { greshka: 'Въведете име.' };
  for (const [k, ime] of [['minuti', 'Времетраенето е от 5 до 480 минути.'], ['pauza', 'Паузата е от 0 до 240 минути.'], ['stapka', 'Началните часове са през 5 до 480 минути.'], ['predizvestie', 'Предизвестието е от 0 до 720 часа.'], ['napred', 'Графикът се отваря от 1 до 365 дни напред.'], ['otkazDo', 'Срокът за промяна е от 0 до 720 часа.']]) if (v[k] === null) return { greshka: ime };
  if (!v.nachini.length) return { greshka: 'Изберете поне един начин за разговор.' };
  if (t.grafik && !v.grafik) return { greshka: 'Проверете часовете: краят е след началото, а интервалите не се застъпват.' };
  return { vid: v };
}
export function chistiNastroyki(t) {
  const n = { mesta: cyalo(t.mesta, 1, 20), napomnyane: cyalo(t.napomnyane, 0, 168), pazi: cyalo(t.pazi, 1, 60), izvestiya: poshta(t.izvestiya), nachini: { bg: nachinite(t.nachini?.bg), chuzhbina: nachinite(t.nachini?.chuzhbina) } };
  if (n.mesta === null) return { greshka: 'Едновременните срещи са от 1 до 20.' };
  if (n.napomnyane === null) return { greshka: 'Напомнянето е от 0 до 168 часа по-рано.' };
  if (n.pazi === null) return { greshka: 'Резервациите се пазят от 1 до 60 месеца.' };
  if (n.izvestiya && !imeylLi(n.izvestiya)) return { greshka: 'Проверете имейла за известия.' };
  if (!n.nachini.bg.length || !n.nachini.chuzhbina.length) return { greshka: 'Изберете поне един начин и за България, и за чужбина.' };
  return { nastroyki: n };
}
