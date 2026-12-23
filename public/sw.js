const CACHE = 'viabilidade-__VERSAO__';
const ARQUIVOS = [/*__ARQUIVOS__*/];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS))));
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('viabilidade-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));
self.addEventListener('message', (e) => { if (e.data === 'atualizar') self.skipWaiting(); });
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  // Abre na hora com o que está guardado; a versão nova chega pelo aviso de atualização.
  const alvo = e.request.mode === 'navigate' ? './' : e.request;
  e.respondWith(caches.match(alvo, { cacheName: CACHE, ignoreSearch: true, ignoreVary: true }).then((r) => r || fetch(e.request)));
});
