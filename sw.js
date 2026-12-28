// Toont pushmeldingen en opent Gradus op het juiste scherm. Bewaart zelf niets en onderschept niets.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data.json(); } catch (_) {}
  e.waitUntil(self.registration.showNotification(m.titel || 'Gradus', { body: m.tekst || '', icon: 'nieuw/beginscherm192.png', badge: 'icoon48.png', tag: 'gradus-' + (m.id || Date.now()), data: { scherm: m.scherm || 'vandaag', id: m.id || 0 } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const { scherm = 'vandaag', id = 0 } = e.notification.data || {}, map = String(scherm).startsWith('admin:') ? 'beheer/' : 'nieuw/', basis = self.registration.scope + map;
  e.waitUntil((async () => {
    // Staat de app al open, dan gaat dat venster voor: eerst wat je ziet. Een leerling bekijken of een demo in de beheerapp telt niet.
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).filter(c => c.frameType !== 'nested' && c.url.startsWith(basis) && !/[?&](bekijk=|demo\b)/.test(c.url))
      .sort((a, b) => (b.focused - a.focused) || (b.visibilityState === 'visible') - (a.visibilityState === 'visible'))[0];
    if (!open) return self.clients.openWindow(`${map}?scherm=${encodeURIComponent(scherm)}&melding=${Number(id) || 0}`);
    open.postMessage({ gradus: 'open', scherm, id });
    return open.focus();
  })());
});
