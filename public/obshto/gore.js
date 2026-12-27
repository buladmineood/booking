// Горната лента: влезлият човек и изходът.
import { EN, smeni } from './ezik.js';
import { izlez } from './izvestiya.js';
import { $, h } from './html.js';
export function gore(x) {
  const nav = $('.gore nav');
  if (x.primer) $('#proba').hidden = false;
  nav.innerHTML = x.az ? h`${x.az.ekip && h`<a href="/operator/">Екип</a>`}<a href="/moite/">Моите резервации</a><button type="button" class="link">Изход</button>` : h`<a href="/api/auth/buladmin/start?kam=${location.pathname === '/moite/' ? '/moite/' : '/'}">Вход с профил в БУЛАДМИН</a>`;
  nav.insertAdjacentHTML('beforeend', h`<button type="button" class="link" data-ezik lang="${EN ? 'bg' : 'en'}">${EN ? 'Български' : 'English'}</button>`);
  $('[data-ezik]', nav).addEventListener('click', smeni);
  $('button:not([data-ezik])', nav)?.addEventListener('click', async () => { try { await izlez(); } catch { location.reload(); } });
}
