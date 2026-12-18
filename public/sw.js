/* BancoImob — service worker (offline de verdade + push)
 *
 * Correção 2026-12-18 (Andre testou offline e nada carregava):
 * - INSTALAÇÃO baixa o precache-manifest.json do build e guarda
 *   HTML + JS/CSS com hash + ícones/manifest, AGUARDANDO cada
 *   gravação. Antes só o HTML era guardado: sem rede a casca
 *   abria sem JS/CSS e nada funcionava.
 * - TODA gravação em cache é aguardada (cache.put com await dentro
 *   do respondWith/waitUntil). Sem await o Android encerra o SW
 *   antes de gravar e o cache fica vazio.
 * - Capas/fotos: teto 600 (29 imóveis × 5 fotos = 145, com folga),
 *   só as que o app mandou guardar (CACHE_COVERS, com confirmação
 *   de quantas ficaram salvas de verdade) ou as já vistas na tela.
 *   Logout/troca de conta manual manda CLEAR_COVERS.
 * - /api/* e Supabase (auth/rest/realtime) NUNCA são cacheados.
 *   A única exceção são os arquivos públicos de foto do Storage
 *   (/storage/v1/object/public/...), que são as capas acima —
 *   nenhum dado de conta/cliente passa por cache.
 * - Navegação sem rede cai para a casca salva: /anuncio.html para o
 *   anúncio interno, index para o resto (inclusive /imovel/:id, que
 *   o app renderiza a partir do snapshot salvo no aparelho).
 */
const SHELL_CACHE = 'bi-shell-v2';
const ASSET_CACHE = 'bi-assets-v2';
const COVER_CACHE = 'bi-covers-v1'; /* mantém as capas já baixadas */
const KNOWN_CACHES = [SHELL_CACHE, ASSET_CACHE, COVER_CACHE];
const COVER_LIMIT = 600;
const FONT_CSS = [
  'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@500;600;700;800&display=swap',
  'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Lora:ital,wght@0,400;0,500;0,600;1,400&display=swap'
];

async function precacheAll() {
  const shell = await caches.open(SHELL_CACHE);
  const assets = await caches.open(ASSET_CACHE);
  let files = ['/', '/index.html', '/anuncio.html', '/manifest.webmanifest', '/favicon.svg'];
  try {
    const res = await fetch('/precache-manifest.json', { cache: 'no-store' });
    if (res && res.ok) {
      const manifest = await res.json();
      if (Array.isArray(manifest.files) && manifest.files.length) files = manifest.files;
    }
  } catch (e) { /* sem manifesto (dev): guarda o mínimo acima */ }
  const wanted = new Set();
  await Promise.all(files.map(async file => {
    try {
      const url = new URL(file, self.location.origin);
      wanted.add(url.href);
      const cache = /\.html$/i.test(url.pathname) || url.pathname === '/' ? shell : assets;
      const response = await fetch(url.href, { cache: 'no-store', credentials: 'same-origin' });
      if (response && response.ok) await cache.put(url.href, response.clone());
    } catch (e) { /* arquivo que falhou entra no cache na 1ª visita online */ }
  }));
  /* Limpa assets de builds antigos (hash velho não serve mais). */
  try {
    const keys = await assets.keys();
    await Promise.all(keys
      .filter(req => !wanted.has(req.url) && !/fonts\.(googleapis|gstatic)\.com/.test(req.url))
      .map(req => assets.delete(req)));
  } catch (e) { /* limpeza é bônus */ }
  /* Fontes: guarda o CSS e os woff2 que ele referencia (best-effort;
   * sem fonte o app cai para a fonte do sistema, nunca quebra). */
  await Promise.all(FONT_CSS.map(async cssUrl => {
    try {
      const res = await fetch(cssUrl, { mode: 'cors', credentials: 'omit' });
      if (!res || !res.ok) return;
      const text = await res.clone().text();
      await assets.put(cssUrl, res.clone());
      const fontUrls = [...new Set([...text.matchAll(/url\((https:[^)]+)\)/g)].map(m => m[1]))];
      await Promise.all(fontUrls.map(async fontUrl => {
        try {
          if (await assets.match(fontUrl)) return;
          const fontRes = await fetch(fontUrl, { mode: 'cors', credentials: 'omit' });
          if (fontRes && (fontRes.ok || fontRes.type === 'opaque')) await assets.put(fontUrl, fontRes.clone());
        } catch (e) { /* fonte que falhou só não fica salva */ }
      }));
    } catch (e) { /* idem */ }
  }));
}

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    await precacheAll();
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
    /* Garante a casca completa também quando o SW atualiza sem
     * passar por uma instalação nova com rede boa. */
    try { await precacheAll(); } catch (e) { /* segue com o que tem */ }
  })());
});

async function trimCovers(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - COVER_LIMIT; i++) {
    await cache.delete(keys[i]);
  }
}

/* Baixa capas com concorrência limitada e CONFERE no cache o que
 * ficou salvo: a resposta diz quantas estão de verdade no aparelho. */
async function cacheCoversVerified(urls) {
  const cache = await caches.open(COVER_CACHE);
  const unique = [...new Set(urls.filter(u => typeof u === 'string' && /^https?:\/\//.test(u)))].slice(0, COVER_LIMIT);
  let index = 0;
  const worker = async () => {
    while (index < unique.length) {
      const url = unique[index++];
      try {
        if (await cache.match(url)) continue;
        const response = await fetch(url, { mode: 'cors', credentials: 'omit' });
        if (response && (response.ok || response.type === 'opaque')) await cache.put(url, response.clone());
      } catch (e) { /* capa que falhou é contada como faltando */ }
    }
  };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  await trimCovers(cache);
  let cached = 0;
  for (const url of unique) {
    if (await cache.match(url)) cached++;
  }
  return { total: unique.length, cached, failed: unique.length - cached };
}

self.addEventListener('message', event => {
  const data = event.data || {};
  const reply = payload => {
    if (event.ports && event.ports[0]) event.ports[0].postMessage(payload);
  };
  if (data.type === 'SKIP_WAITING') { self.skipWaiting(); return; }
  if (data.type === 'PRECACHE') {
    event.waitUntil(precacheAll().then(() => reply({ ok: true })).catch(() => reply({ ok: false })));
    return;
  }
  if (data.type === 'CLEAR_COVERS') {
    event.waitUntil(caches.delete(COVER_CACHE).then(() => reply({ ok: true })).catch(() => reply({ ok: false })));
    return;
  }
  if (data.type === 'CACHE_COVERS' && Array.isArray(data.urls)) {
    event.waitUntil(cacheCoversVerified(data.urls)
      .then(result => reply({ ok: true, ...result }))
      .catch(() => reply({ ok: false, total: data.urls.length, cached: 0, failed: data.urls.length })));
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

  // HTML / navegação: network-first, gravação aguardada; sem rede,
  // a casca salva (anúncio interno ou index, que lê o snapshot).
  if (request.mode === 'navigate' || request.destination === 'document' ||
      (url.origin === self.location.origin && /\.html$/i.test(url.pathname))) {
    event.respondWith((async () => {
      const cache = await caches.open(SHELL_CACHE);
      try {
        const response = await fetch(request);
        if (response && response.ok &&
            (url.pathname === '/' || url.pathname === '/index.html' || url.pathname === '/anuncio.html')) {
          await cache.put(url.pathname, response.clone());
        }
        return response;
      } catch (e) {
        const saved = await cache.match(url.pathname, { ignoreSearch: true }) ||
          (url.pathname === '/anuncio.html'
            ? await cache.match('/anuncio.html')
            : await cache.match('/') || await cache.match('/index.html'));
        if (saved) return saved;
        throw e;
      }
    })());
    return;
  }

  // Fotos/capas: cache-first com teto, gravação aguardada.
  if (isImageRequest(request, url)) {
    event.respondWith((async () => {
      const cache = await caches.open(COVER_CACHE);
      const saved = await cache.match(request, { ignoreSearch: false });
      if (saved) return saved;
      const response = await fetch(request);
      if (response && (response.ok || response.type === 'opaque')) {
        await cache.put(request, response.clone());
        await trimCovers(cache);
      }
      return response;
    })());
    return;
  }

  // Assets do app e fontes: cache-first (arquivos com hash no nome),
  // gravação aguardada para o Android não matar o SW no meio.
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
        await cache.put(request, response.clone());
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
