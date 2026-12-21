/* Saturday Foundry service worker: shows phone alerts and opens the app when one is tapped.
   It has no fetch handler on purpose, so it never caches or changes what the app loads. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('push', (event) => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch (e) { data = {}; }
  const title = String(data.title || 'Saturday Foundry').slice(0, 80);
  event.waitUntil(self.registration.showNotification(title, {
    body: String(data.body || '').slice(0, 240),
    tag: String(data.tag || 'foundry').slice(0, 120),
    icon: '/assets/graphite/brand/app-icon-glass-192.png',
    badge: '/assets/graphite/brand/app-icon-glass-192.png',
    data: { url: '/' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) { if ('focus' in client) return client.focus(); }
    return self.clients.openWindow('/');
  })());
});
