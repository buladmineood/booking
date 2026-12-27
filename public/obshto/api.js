// Връзката на екраните със сървъра. Грешката носи текста от сървъра и кода му.
import { naEzika } from './ezik.js';
navigator.serviceWorker?.register('/sw.js').catch(() => {}); // известията и страницата без интернет
async function zayavka(pat, telo) {
  let r;
  try { r = await fetch(`/api/${pat}`, telo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(telo) }); } catch { throw new Error('Няма връзка. Проверете интернета и опитайте пак.'); }
  const x = await r.json().catch(() => ({ greshka: 'Нещо се обърка. Опитайте пак след малко.' }));
  if (!r.ok) throw Object.assign(new Error(x.greshka), { status: r.status, kod: x.kod, pole: x.pole, zaet: x.zaet, izvan: x.izvan });
  return naEzika(x);
}
export const cheti = (pat) => zayavka(pat);
export const prati = (pat, telo = {}) => zayavka(pat, telo);
/** Форма, която показва грешката под полетата си и не се праща два пъти. */
export function forma(f, pri) {
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const gr = f.querySelector('.greshka'), b = f.querySelector('.buton:not([type=button])');
    gr.textContent = ''; b.disabled = true;
    try { await pri(new FormData(f)); } catch (g) { gr.textContent = g.message; }
    b.disabled = false;
  });
}
