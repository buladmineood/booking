// Начините за разговор и телефоните. Кой начин за коя държава важи, решава екипът в „Настройки“.
export const NACHINI = {
  telefon: { ime: 'Обаждане по телефона', kak: 'Ще ви се обадим на посочения номер.', imeEn: 'Phone call', kakEn: 'We will call you on the number you gave.', telefon: true },
  whatsapp: { ime: 'Обаждане по WhatsApp', kak: 'Ще ви се обадим в WhatsApp на посочения номер.', imeEn: 'WhatsApp call', kakEn: 'We will call you on WhatsApp on the number you gave.', telefon: true },
  viber: { ime: 'Обаждане по Viber', kak: 'Ще ви се обадим във Viber на посочения номер.', imeEn: 'Viber call', kakEn: 'We will call you on Viber on the number you gave.', telefon: true },
  meet: { ime: 'Среща в Google Meet', kak: 'Влизате от връзката, която ще получите по имейл.', imeEn: 'Google Meet', kakEn: 'You join from the link we send you by email.', telefon: false },
};
export const MESTA = { bg: 'В България', chuzhbina: 'В чужбина' };
export const NACHINI_PO_MESTA = { bg: ['telefon', 'meet'], chuzhbina: ['whatsapp', 'meet'] };

/** Телефонът като +359…, или null. Български номер може да е и с 0 отпред. */
export function chistTelefon(x, kade) {
  let t = String(x ?? '').replace(/[\s().\-/]/g, '').replace(/^00/, '+');
  if (kade === 'bg' && /^0[1-9]\d{6,8}$/.test(t)) t = `+359${t.slice(1)}`;
  if (!/^\+[1-9]\d{7,14}$/.test(t)) return null;
  return t.startsWith('+359') && !/^\+359[1-9]\d{6,8}$/.test(t) ? null : t;
}
