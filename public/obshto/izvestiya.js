// Бутонът за известия на този телефон. Не се показва, ако браузърът не ги поддържа.
import { prati } from './api.js';
import { $, h } from './html.js';
/** Приложението за Android. То само пита за известия, без браузъра. */
export const APP = /BulAdminBooking\//.test(navigator.userAgent);
const MOZHE = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const segashen = async () => (MOZHE && (await (await navigator.serviceWorker.getRegistration('/'))?.pushManager.getSubscription())) || null;
/** `pat` е адресът на сървъра, `danni` са добавени към всяка заявка, `opisanie` казва за какво са известията. */
export async function izvestiya(el, pat, danni, opisanie) {
  if (!MOZHE && !APP) return;
  const raboti = APP ? null : await navigator.serviceWorker.ready;
  let a = await raboti?.pushManager.getSubscription(), x = await prati(pat, { ...danni, abonament: a });
  const pokazhi = (greshka = '') => {
    el.innerHTML = h`<section class="karta"><h2>Известия на този телефон</h2><p class="s">${x.vklyucheni ? 'Включени са.' : ''} ${opisanie}</p><p class="greshka" role="alert">${greshka}</p><div class="butoni"><button type="button" class="buton vtori">${x.vklyucheni ? 'Изключете' : 'Включете'}</button></div></section>`;
    $('button', el).addEventListener('click', async (e) => {
      e.target.disabled = true;
      try {
        if (!x.vklyucheni && !APP) {
          if ((await Notification.requestPermission()) !== 'granted') return pokazhi('Известията са спрени. Разрешете ги от настройките на телефона за това приложение и опитайте пак.');
          a ??= await raboti.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: x.klyuch });
        }
        x = await prati(pat, { ...danni, abonament: a, vklyuchi: !x.vklyucheni });
        if (APP && x.vklyucheni) location.href = 'prilozhenie://izvestiya'; // иска разрешение от телефона
        pokazhi();
      } catch (g) { pokazhi(g.name === 'AbortError' ? 'Телефонът не успя да се свърже с услугата за известия. Опитайте пак.' : g.message); }
      $('button', el).focus();
    });
  };
  pokazhi();
}
/** Изход: този телефон спира да получава известията за екипа. */
export const izlez = async () => location.assign((await prati('izlez', { endpoint: (await segashen().catch(() => null))?.endpoint })).kam);
