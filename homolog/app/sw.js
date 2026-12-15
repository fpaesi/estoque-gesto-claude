// Service worker do Gesto Operação (v209).
//
// Objetivo único: o app REABRIR sem internet. Os dados ficam por conta da fila
// offline do Firestore; aqui só se guarda a "casca" (o index.html, os ícones e o
// SDK do Firebase).
//
// Regra de ouro: o index.html é SEMPRE buscado na rede primeiro. A cópia guardada
// só entra quando a rede falha. Assim uma versão nova nunca fica presa atrás do
// cache — o pior caso é abrir a versão anterior enquanto estiver offline.
const CACHE = 'gesto-casca-v1';
const ESTATICOS = /^https:\/\/(www\.gstatic\.com\/firebasejs\/|cdn\.jsdelivr\.net\/npm\/@tabler\/|cdn\.jsdelivr\.net\/npm\/jspdf|cdnjs\.cloudflare\.com\/)/;

self.addEventListener('install', e => { self.skipWaiting(); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Bibliotecas de CDN com versão fixa na URL: nunca mudam, então cache primeiro.
  if (ESTATICOS.test(req.url)) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const guardado = await c.match(req);
      if (guardado) return guardado;
      const r = await fetch(req);
      if (r && (r.ok || r.type === 'opaque')) c.put(req, r.clone());
      return r;
    }));
    return;
  }

  if (url.origin !== location.origin) return; // Firestore, Storage, Functions: direto na rede
  if (url.pathname.includes('/homolog/')) return; // homologação nunca passa pelo cache
  if (req.headers.has('range')) return; // conferência de versão: sempre na rede

  // Casca do app: rede primeiro, cache como reserva.
  const chave = req.mode === 'navigate' ? new Request(url.origin + url.pathname) : req;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      // Sempre sem o cache HTTP do navegador (o servidor manda guardar por 10 min, e isso prendia a versão antiga).
      // Pedido de navegação não aceita opções extras, então é refeito pelo endereço.
      const r = await (req.mode === 'navigate' ? fetch(req.url, { cache: 'no-store', credentials: 'same-origin', redirect: 'follow' }) : fetch(req, { cache: 'no-store' }));
      if (r && r.ok) c.put(chave, r.clone());
      return r;
    } catch (err) {
      const guardado = await c.match(chave, { ignoreSearch: true });
      if (guardado) return guardado;
      throw err;
    }
  })());
});
