// Езикът на клиента: български, освен ако сам избере английски. Екраните на екипа са само на български.
const KLYUCH = 'ezik', poiskan = new URLSearchParams(location.search).get('ezik');
let izbran = null;
try { if (poiskan === 'en' || poiskan === 'bg') localStorage.setItem(KLYUCH, poiskan); izbran = localStorage.getItem(KLYUCH); } catch { izbran = poiskan; }
export const EN = izbran === 'en' && !location.pathname.startsWith('/operator/');
/** Където сървърът дава и английски текст, го слага на мястото на българския. */
export function naEzika(x) {
  if (!EN || !x || typeof x !== 'object') return x;
  for (const [k, v] of Object.entries(x)) { if (k.endsWith('En') && v) x[k.slice(0, -2)] = v; else naEzika(v); }
  return x;
}
export function smeni() {
  try { localStorage.setItem(KLYUCH, EN ? 'bg' : 'en'); } catch { /* частен режим: остава адресът */ }
  const u = new URL(location.href);
  u.searchParams.set('ezik', EN ? 'bg' : 'en');
  location.replace(u); if (u.href === location.href) location.reload();
}
if (EN) (await import('./en.js')).prevezhday();
