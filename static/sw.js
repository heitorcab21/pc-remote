// Service worker: permite instalar como app e garante que o app sempre abra a versão mais nova
// (revalida os arquivos do app em toda abertura em vez de usar a cópia guardada pelo navegador).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
const APP_FILE = /\.(html|js|css|json|png|svg|ico)$/;
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin) return;
  const p = u.pathname;
  if (/\/(api|mjpeg|shot|ws|a)\b/.test(p)) return; // comandos e tela do PC: não mexe
  if (req.mode !== 'navigate' && !APP_FILE.test(p)) return;
  e.respondWith(fetch(u.href, { cache: 'no-cache', credentials: 'same-origin' }).catch(() => fetch(req)));
});
