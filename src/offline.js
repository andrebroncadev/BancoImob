/* BancoImob offline: snapshot por conta + fila de ações idempotente.
 *
 * - Snapshot (IndexedDB, chave = id da conta): imóveis, reservas,
 *   preços e metadados de até 5 fotos por imóvel. Abrir sem internet
 *   mostra o que foi salvo daquela conta — nunca de outra.
 * - Fila de ações: id determinístico (conta:tipo:alvo), então repetir
 *   a mesma ação sobrescreve a entrada em vez de duplicar. A fila de
 *   uma conta só sincroniza na sessão daquela conta; nas outras fica
 *   dormente.
 * - Logout/troca de conta MANUAL apaga snapshot e capas da conta
 *   anterior (a fila fica guardada, dormente). Falha de auth/refresh
 *   offline NUNCA apaga nada: o boot local-first mostra o snapshot
 *   da última conta antes de a rede/auth responder qualquer coisa.
 */

const DB_NAME = 'bancoimob-offline';
const DB_VERSION = 1;

let dbPromise = null;
function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) { reject(new Error('sem IndexedDB')); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('snapshots')) db.createObjectStore('snapshots');
      if (!db.objectStoreNames.contains('queue')) db.createObjectStore('queue', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }).catch(err => { dbPromise = null; throw err; });
  return dbPromise;
}

function tx(store, mode, run) {
  return openDb().then(db => new Promise((resolve, reject) => {
    const transaction = db.transaction(store, mode);
    const request = run(transaction.objectStore(store));
    transaction.oncomplete = () => resolve(request ? request.result : undefined);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  }));
}

/* ---------- Service worker + capas ---------- */

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  // Não registra em dev local (Vite) para não prender versão velha.
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return Promise.resolve(null);
  /* Registro IMEDIATO (antes era no window load — tarde demais: quem
   * fechava o app rápido ficava sem SW e sem cache nenhum). */
  return navigator.serviceWorker.register('/sw.js', { scope: '/' })
    .then(reg => { reg.update().catch(() => {}); return reg; })
    .catch(() => null);
}

function swMessage(message) {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.ready.then(reg => new Promise(resolve => {
    const sw = reg.active || navigator.serviceWorker.controller;
    if (!sw) { resolve(null); return; }
    const channel = new MessageChannel();
    const timer = setTimeout(() => resolve(null), 120000);
    channel.port1.onmessage = event => { clearTimeout(timer); resolve(event.data || null); };
    try { sw.postMessage(message, [channel.port2]); }
    catch (e) { clearTimeout(timer); resolve(null); }
  })).catch(() => null);
}

export function cacheCovers(urls) {
  if (Array.isArray(urls) && urls.length) return swMessage({ type: 'CACHE_COVERS', urls });
  return Promise.resolve(null);
}

/* Download proativo VERIFICADO: manda em lotes, aguarda a confirmação
 * do SW de quantas fotos ficaram salvas de verdade e avisa o
 * progresso. Retorna {total, cached, failed}. */
export async function cacheCoversVerified(urls, onProgress) {
  const unique = [...new Set((urls || []).filter(u => typeof u === 'string' && /^https?:\/\//.test(u)))];
  let cached = 0;
  const batchSize = 15;
  for (let i = 0; i < unique.length; i += batchSize) {
    const batch = unique.slice(i, i + batchSize);
    const result = await swMessage({ type: 'CACHE_COVERS', urls: batch });
    cached += result && typeof result.cached === 'number' ? result.cached : 0;
    if (onProgress) onProgress(Math.min(i + batch.length, unique.length), unique.length, cached);
  }
  return { total: unique.length, cached, failed: unique.length - cached };
}

export function clearCovers() {
  return swMessage({ type: 'CLEAR_COVERS' });
}

/* Pede ao navegador para não apagar o armazenamento deste app
 * (Android pode limpar cache de app pouco usado). Best-effort. */
export function requestPersistentStorage() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
  } catch (e) { /* sem suporte: segue */ }
}

/* Última conta que entrou neste aparelho: é ela que o boot
 * local-first mostra sem rede, antes de qualquer auth responder. */
const LAST_ACCOUNT_KEY = 'bi:last-account';
export function rememberLastAccount(accountId) {
  try {
    if (accountId) localStorage.setItem(LAST_ACCOUNT_KEY, accountId);
    else localStorage.removeItem(LAST_ACCOUNT_KEY);
  } catch (e) { /* sem localStorage: boot cai para o login */ }
}
export function lastAccountId() {
  try { return localStorage.getItem(LAST_ACCOUNT_KEY) || null; } catch (e) { return null; }
}

/* ---------- Snapshot por conta ---------- */

export async function saveSnapshot(accountId, data) {
  if (!accountId) return false;
  try {
    await tx('snapshots', 'readwrite', store => store.put({ ...data, accountId, savedAt: new Date().toISOString() }, accountId));
    return true;
  } catch (e) { return false; /* sem espaço/sem IDB: o app segue online normalmente */ }
}

export async function loadSnapshot(accountId) {
  if (!accountId) return null;
  try {
    const snap = await tx('snapshots', 'readonly', store => store.get(accountId));
    return snap && snap.accountId === accountId ? snap : null;
  } catch (e) { return null; }
}

export async function clearSnapshot(accountId) {
  if (!accountId) return;
  try { await tx('snapshots', 'readwrite', store => store.delete(accountId)); } catch (e) {}
}

/* ---------- Fila de ações (idempotente) ---------- */

/* Id determinístico: mesma conta + mesmo tipo + mesmo alvo = mesma
 * entrada. Arquivar e depois desarquivar offline vira UMA entrada com
 * o valor final; aprovar a mesma avaliação duas vezes, uma só. */
export function queueActionId(accountId, type, targetId) {
  return accountId + ':' + type + ':' + targetId;
}

export async function enqueueAction(action) {
  const entry = { ...action, id: queueActionId(action.accountId, action.type, action.targetId), queuedAt: action.queuedAt || new Date().toISOString() };
  await tx('queue', 'readwrite', store => store.put(entry));
  return entry;
}

export async function getQueuedAction(accountId, type, targetId) {
  try {
    return await tx('queue', 'readonly', store => store.get(queueActionId(accountId, type, targetId))) || null;
  } catch (e) { return null; }
}

export async function listQueue(accountId) {
  try {
    const all = await tx('queue', 'readonly', store => store.getAll());
    return (all || [])
      .filter(a => a.accountId === accountId)
      .sort((a, b) => String(a.queuedAt).localeCompare(String(b.queuedAt)));
  } catch (e) { return []; }
}

export async function removeQueuedAction(id) {
  try { await tx('queue', 'readwrite', store => store.delete(id)); } catch (e) {}
}

export async function pendingCount(accountId) {
  if (!accountId) return 0;
  return (await listQueue(accountId)).length;
}

/* ---------- Indicador visual offline (Wi-Fi cortado) ---------- */

export const WIFI_OFF_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2.5 9a15 15 0 0 1 5.2-3.4M12 4.6c3.4 0 6.7 1.4 9.5 4.4M5.6 12.8a10.5 10.5 0 0 1 3-1.9M12 10.2c2.4 0 4.7 1 6.4 2.6M8.9 16.2a5.5 5.5 0 0 1 3.1-1.1c1.2 0 2.3.4 3.1 1.1"/><circle cx="12" cy="19.4" r="1.15" fill="currentColor" stroke="none"/><line x1="3" y1="3" x2="21" y2="21"/></svg>';
export const WIFI_ON_SVG = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M2.5 9a15 15 0 0 1 19 0M5.6 12.8a10.5 10.5 0 0 1 12.8 0M8.9 16.2a5.5 5.5 0 0 1 6.2 0"/><circle cx="12" cy="19.4" r="1.15" fill="currentColor" stroke="none"/></svg>';

let pillEl = null;
let pillTimer = null;

function ensurePill() {
  if (pillEl && pillEl.isConnected) return pillEl;
  pillEl = document.createElement('div');
  pillEl.className = 'bi-offline-pill';
  pillEl.setAttribute('role', 'status');
  pillEl.setAttribute('aria-live', 'polite');
  pillEl.hidden = true;
  document.body.append(pillEl);
  return pillEl;
}

/* Estados: 'offline' (com contagem de pendências), 'syncing',
 * 'synced' (confirmação breve e some), 'downloading' (baixando os
 * anúncios para o offline, com progresso), 'ready' (offline pronto,
 * breve), 'hidden'. */
export function showOfflinePill(state, pending = 0, text = '') {
  const pill = ensurePill();
  clearTimeout(pillTimer);
  if (state === 'hidden') { pill.hidden = true; pill.className = 'bi-offline-pill'; return; }
  pill.hidden = false;
  if (state === 'offline') {
    pill.className = 'bi-offline-pill is-offline';
    pill.innerHTML = WIFI_OFF_SVG + '<span>offline · mostrando dados salvos' +
      (pending ? ' · ' + pending + (pending === 1 ? ' alteração pendente' : ' alterações pendentes') : '') + '</span>';
  } else if (state === 'syncing') {
    pill.className = 'bi-offline-pill is-syncing';
    pill.innerHTML = WIFI_ON_SVG + '<span>online · sincronizando' +
      (pending ? ' ' + pending + (pending === 1 ? ' alteração' : ' alterações') : '') + '…</span>';
  } else if (state === 'synced') {
    pill.className = 'bi-offline-pill is-synced';
    pill.innerHTML = WIFI_ON_SVG + '<span>online · tudo sincronizado</span>';
    pillTimer = setTimeout(() => { pill.hidden = true; }, 3200);
  } else if (state === 'downloading') {
    pill.className = 'bi-offline-pill is-syncing';
    pill.innerHTML = WIFI_ON_SVG + '<span>' + (text || 'baixando anúncios p/ offline…') + '</span>';
  } else if (state === 'ready') {
    pill.className = 'bi-offline-pill is-synced';
    pill.innerHTML = WIFI_ON_SVG + '<span>' + (text || 'offline pronto') + '</span>';
    pillTimer = setTimeout(() => { pill.hidden = true; }, 4200);
  }
}

export function isOnline() {
  return navigator.onLine !== false;
}

/* Erro de rede (fetch caiu) vs erro de verdade do servidor. */
export function isNetworkError(error) {
  const msg = String(error?.message || error || '');
  return !isOnline() || /failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(msg);
}
