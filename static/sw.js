// Service worker mínimo: permite instalar como app. Sempre busca da rede (o app precisa do PC ligado).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', () => {});
