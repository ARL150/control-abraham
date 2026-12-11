// Service worker mínimo: permite instalar TV Hub como app. No guarda caché para que
// el control siempre hable con el servidor en vivo.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
