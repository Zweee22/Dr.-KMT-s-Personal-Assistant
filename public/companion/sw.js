/* Capability test only: no fetch handler, Cache API, offline data, or medication logic. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('push', event => {
  // Ignore supplied payload: no personal information or arbitrary navigation.
  event.waitUntil(self.registration.showNotification('Care Companion', {
    body: 'This is a test notification. Open Care Companion to review your medications.',
    icon: '/companion/icon-192.png',
    tag: 'care-companion-capability-test'
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const target = new URL('/companion/medications', self.location.origin).href;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin && new URL(client.url).pathname.startsWith('/companion/'));
    if (existing) { await existing.navigate(target); await existing.focus(); }
    else await self.clients.openWindow(target);
  })());
});
