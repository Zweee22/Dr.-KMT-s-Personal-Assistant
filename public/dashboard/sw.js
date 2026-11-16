/* Care Companion caregiver service worker (scope /dashboard/).
   Notifications only: no fetch handler, no cache, no stored content. The payload carries only
   a type; wording is fixed and contains no names or message text (lock-screen privacy). */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification('Care Companion', {
    body: 'New help request. Open your dashboard to reply.',
    icon: '/companion/icon-192.png', badge: '/companion/icon-192.png', tag: 'care-companion-help-request',
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const target = new URL('/dashboard', self.location.origin).href;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin && new URL(client.url).pathname.startsWith('/dashboard'));
    if (existing) { await existing.navigate(target); await existing.focus(); return; }
    await self.clients.openWindow(target);
  })());
});
