// Toont pushmeldingen en opent Gradus op het juiste scherm. Bewaart zelf niets en onderschept niets.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(m.titel || 'Gradus', { body: m.tekst || '', icon: 'icoon192.png', badge: 'icoon48.png', tag: 'gradus-' + (m.id || Date.now()), data: { scherm: m.scherm || 'vandaag', id: m.id || 0 } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { scherm, id } = e.notification.data || {};
  const naarBeheer = String(scherm || '').startsWith('admin:');
  e.waitUntil((async () => {
    if (naarBeheer) {
      const b = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(c => c.url.startsWith(self.registration.scope + 'beheer/'));
      if (!b) return self.clients.openWindow(`beheer/?scherm=${encodeURIComponent(scherm)}&melding=${Number(id) || 0}`);
      b.postMessage({ gradus: 'open', scherm, id });
      return b.focus();
    }
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))
      .find(c => c.url.startsWith(self.registration.scope) && !/\/beheer\/|privacy\.html|[?&](bekijk=|demo)/.test(c.url));
    if (!open) return self.clients.openWindow(`./?scherm=${encodeURIComponent(scherm || 'vandaag')}&melding=${Number(id) || 0}`);
    open.postMessage({ gradus: 'open', scherm, id });
    return open.focus();
  })());
});
