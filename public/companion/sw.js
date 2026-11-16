/* Care Companion parent service worker (scope /companion/).
   Notifications only: no fetch handler, no cache, no stored content. The push payload carries
   only a type and language; wording and destination are fixed here. */
const TEXT = {
  'help-reply': {
    en: { title: 'Care Companion', body: 'Your caregiver replied. Open Care Companion to read it.' },
    my: { title: 'Care Companion', body: 'စောင့်ရှောက်သူက ပြန်စာ ပို့ထားပါသည်။ ဖတ်ရန် Care Companion ကို ဖွင့်ပါ။' },
  },
};
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = {}; }
  const lang = data.lang === 'my' ? 'my' : 'en';
  const text = (TEXT[data.type] || TEXT['help-reply'])[lang];
  event.waitUntil(self.registration.showNotification(text.title, { body: text.body, icon: '/companion/icon-192.png', badge: '/companion/icon-192.png', tag: 'care-companion-help' }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin && new URL(client.url).pathname.startsWith('/companion'));
    if (existing) { await existing.focus(); return; }
    await self.clients.openWindow(new URL('/companion', self.location.origin).href);
  })());
});
