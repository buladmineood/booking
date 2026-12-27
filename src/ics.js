// Файл за календара на човека. Номерът на събитието е един и същ, затова преместеният час замества стария.
const vreme = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d+/g, '');
const tekst = (x) => String(x).replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
/** Редовете са до 75 байта; продължението започва с интервал. */
function sgani(red) {
  const r = []; let sega = '', bayta = 0;
  for (const z of red) {
    const b = new TextEncoder().encode(z).length;
    if (bayta + b > 73) { r.push(sega); sega = ' '; bayta = 1; }
    sega += z; bayta += b;
  }
  return [...r, sega].join('\r\n');
}
export function ics(r, { nachin, adres }) {
  const en = r.ezik === 'en', ime = (en && r.vidImeEn) || r.vidIme;
  const otkazana = r.sastoyanie === 'otkazana';
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BULADMIN//booking//BG', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${r.id}@booking.buladmin.eu`, `SEQUENCE:${r.versiya}`, `DTSTAMP:${vreme(r.promenena)}`, `DTSTART:${vreme(r.nachalo)}`, `DTEND:${vreme(r.kray)}`,
    `SUMMARY:${tekst(`${en ? 'BULADMIN' : 'БУЛАДМИН'}: ${ime}`)}`, `DESCRIPTION:${tekst(en ? `${nachin.imeEn}. ${r.vrazka ? `Link: ${r.vrazka}` : nachin.kakEn}\nChange or cancel: ${adres}` : `${nachin.ime}. ${r.vrazka ? `Връзка: ${r.vrazka}` : nachin.kak}\nПромяна или отказ: ${adres}`)}`,
    ...(r.vrazka ? [`LOCATION:${tekst(r.vrazka)}`] : []), `STATUS:${otkazana ? 'CANCELLED' : 'CONFIRMED'}`,
    ...(otkazana ? [] : ['BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT15M', `DESCRIPTION:${tekst(ime)}`, 'END:VALARM']),
    'END:VEVENT', 'END:VCALENDAR', '',
  ].map(sgani).join('\r\n');
}
