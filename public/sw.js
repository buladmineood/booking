// Работи и при затворен сайт: показва известията и страница, когато няма интернет. Резервации тук не се пазят.
const PAMET = 'bez-vrazka-2', STRANITSA = '/bez-vrazka.html';
self.addEventListener('install', (e) => e.waitUntil(caches.open(PAMET).then((p) => p.addAll([STRANITSA, '/brand/colors.css', '/obshto/booking.css', '/brand/buladmin-horizontal-cyrillic-reversed.svg'])).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== PAMET).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match(STRANITSA)));
  else if (['style', 'image'].includes(e.request.destination)) e.respondWith(fetch(e.request).catch(async () => (await caches.match(e.request)) ?? Response.error()));
});
self.addEventListener('push', (e) => {
  const x = e.data?.json() ?? {};
  e.waitUntil(self.registration.showNotification(x.zaglavie ?? 'БУЛАДМИН', { body: x.tekst, tag: x.etiket, renotify: Boolean(x.etiket), lang: 'bg', icon: '/brand/icon-192.png', data: x.adres ?? '/' }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const adres = new URL(e.notification.data, location.origin).href;
  e.waitUntil((async () => {
    for (const w of await self.clients.matchAll({ type: 'window' })) try { await w.navigate(adres); return await w.focus(); } catch { /* прозорец, който не може да се смени */ }
    return self.clients.openWindow(adres);
  })());
});
