/* BancoImob — service worker (offline + push)
 *
 * Regras:
 * - HTML/navegação: network-first (nunca prende em versão velha);
 *   sem rede, cai para o HTML salvo.
 * - Assets do app (/assets/*, fontes, ícones): cache-first.
 * - Capas/fotos: cache-first com teto de ~140, e SÓ as que o app
 *   mandou guardar (mensagem CACHE_COVERS, até 5 por imóvel) ou as
 *   já vistas na tela. Logout/troca de conta manda CLEAR_COVERS.
 * - /api/* e Supabase (auth/rest/realtime) NUNCA são cacheados.
 *   A única exceção são os arquivos públicos de foto do Storage
 *   (/storage/v1/object/public/...), que são as capas acima —
 *   nenhum dado de conta/cliente passa por cache.
 */
const VERSION = 'v1';
const SHELL_CACHE = 'bi-shell-' + VERSION;
const ASSET_CACHE = 'bi-assets-' + VERSION;
const COVER_CACHE = 'bi-covers-' + VERSION;
const KNOWN_CACHES = [SHELL_CACHE, ASSET_CACHE, COVER_CACHE];
const COVER_LIMIT = 140;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL_CACHE);
    try { await cache.add('/'); } catch (e) { /* sem rede na instalação: segue */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names
      .filter(name => name === 'bancoimob-v1' || (name.startsWith('bi-') && !KNOWN_CACHES.includes(name)))
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

async function trimCovers(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - COVER_LIMIT; i++) {
    await cache.delete(keys[i]);
  }
}

self.addEventListener('message', event => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (data.type === 'CLEAR_COVERS') {
    event.waitUntil(caches.delete(COVER_CACHE));
    return;
  }
  if (data.type === 'CACHE_COVERS' && Array.isArray(data.urls)) {
    event.waitUntil((async () => {
      const cache = await caches.open(COVER_CACHE);
      const urls = [...new Set(data.urls.filter(u => typeof u === 'string' && /^https?:\/\//.test(u)))].slice(0, COVER_LIMIT);
      await Promise.all(urls.map(async url => {
        try {
          if (await cache.match(url)) return;
          const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
          if (response && (response.ok || response.type === 'opaque')) await cache.put(url, response.clone());
        } catch (e) { /* capa que falhou só não fica salva */ }
      }));
      await trimCovers(cache);
    })());
  }
});

function isSupabaseData(url) {
  if (!/\.supabase\.co$/i.test(url.hostname)) return false;
  // Foto pública do Storage é capa; o resto (auth/rest/realtime) é dado.
  return !url.pathname.startsWith('/storage/v1/object/public/');
}

function isImageRequest(request, url) {
  return request.destination === 'image' ||
    /\.(?:jpe?g|png|webp|gif|avif|svg)(?:\?|$)/i.test(url.pathname + url.search);
}

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  let url;
  try { url = new URL(request.url); } catch (e) { return; }
  if (!/^https?:$/.test(url.protocol)) return;

  // Nunca cachear: API própria e dados do Supabase.
  if (url.origin === self.location.origin && url.pathname.startsWith('/api/')) return;
  if (isSupabaseData(url)) return;

  // HTML / navegação: network-first.
  if (request.mode === 'navigate' || request.destination === 'document' ||
      (url.origin === self.location.origin && /\.html$/i.test(url.pathname))) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        const response = await fetch(request);
        if (response && response.ok) cache.put(request, response.clone());
        return response;
      } catch (e) {
        const saved = await cache.match(request, { ignoreSearch: true }) ||
          await cache.match('/') || await cache.match('/index.html');
        if (saved) return saved;
        throw e;
      }
    })());
    return;
  }

  // Fotos/capas: cache-first com teto.
  if (isImageRequest(request, url)) {
    event.respondWith((async () => {
      const cache = await caches.open(COVER_CACHE);
      const saved = await cache.match(request, { ignoreSearch: false });
      if (saved) return saved;
      const response = await fetch(request);
      if (response && (response.ok || response.type === 'opaque')) {
        await cache.put(request, response.clone());
        trimCovers(cache);
      }
      return response;
    })());
    return;
  }

  // Assets do app e fontes: cache-first (arquivos com hash no nome).
  const isAsset = (url.origin === self.location.origin &&
      (url.pathname.startsWith('/assets/') ||
       /\.(?:js|css|woff2?|ttf|ico|webmanifest)$/i.test(url.pathname))) ||
    url.hostname === 'fonts.googleapis.com' ||
    url.hostname === 'fonts.gstatic.com';
  if (isAsset) {
    event.respondWith((async () => {
      const cache = await caches.open(ASSET_CACHE);
      const saved = await cache.match(request);
      if (saved) return saved;
      const response = await fetch(request);
      if (response && (response.ok || response.type === 'opaque')) {
        cache.put(request, response.clone());
      }
      return response;
    })());
  }
  // Qualquer outra coisa: rede direto, sem cache.
});

/* Push (frente de notificações): handlers precisam continuar aqui. */
self.addEventListener('push', event => {
  let data = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { body: event.data ? event.data.text() : '' }; }
  const title = data.title || 'BancoImob';
  event.waitUntil(self.registration.showNotification(title, {
    body: data.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: data.tag || 'bancoimob',
    renotify: Boolean(data.tag),
    data: { url: data.url || '/' }
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
        if ('navigate' in client) { try { await client.navigate(target); } catch {} }
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  })());
});
