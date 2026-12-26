// Горната лента: влезлият човек и изходът.
import { prati } from './api.js';
import { $, h } from './html.js';
export function gore(x) {
  const nav = $('.gore nav');
  if (x.primer) $('#proba').hidden = false;
  nav.innerHTML = x.az ? h`${x.az.ekip && h`<a href="/operator/">Екип</a>`}<a href="/moite/">Моите резервации</a><button type="button" class="link">Изход</button>` : h`<a href="/api/auth/buladmin/start?kam=${location.pathname === '/moite/' ? '/moite/' : '/'}">Вход с профил в БУЛАДМИН</a>`;
  $('button', nav)?.addEventListener('click', async () => { try { location.assign((await prati('izlez')).kam); } catch { location.reload(); } });
}
