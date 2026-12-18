/* BancoImob offline: snapshot por conta + fila de ações idempotente.
 *
 * - Snapshot (IndexedDB, chave = id da conta): imóveis, reservas,
 *   preços e metadados de até 5 fotos por imóvel. Abrir sem internet
 *   mostra o que foi salvo daquela conta — nunca de outra.
 * - Fila de ações: id determinístico (conta:tipo:alvo), então repetir
 *   a mesma ação sobrescreve a entrada em vez de duplicar. A fila de
 *   uma conta só sincroniza na sessão daquela conta; nas outras fica
 *   dormente.
 * - Logout/troca de conta apaga snapshot e capas da conta anterior
 *   (a fila fica guardada, dormente, para quando ela voltar).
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
  if (!('serviceWorker' in navigator)) return;
  // Não registra em dev local (Vite) para não prender versão velha.
  if (location.hostname === 'localhost' || location.hostname === '127.0.0.1') return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* offline é bônus, não trava o app */ });
  });
}

function swMessage(message) {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.ready
    .then(reg => { const sw = reg.active || navigator.serviceWorker.controller; if (sw) sw.postMessage(message); })
    .catch(() => {});
}

export function cacheCovers(urls) {
  if (Array.isArray(urls) && urls.length) swMessage({ type: 'CACHE_COVERS', urls });
}

export function clearCovers() {
  swMessage({ type: 'CLEAR_COVERS' });
}

/* ---------- Snapshot por conta ---------- */

export async function saveSnapshot(accountId, data) {
  if (!accountId) return;
  try {
    await tx('snapshots', 'readwrite', store => store.put({ ...data, accountId, savedAt: new Date().toISOString() }, accountId));
  } catch (e) { /* sem espaço/sem IDB: o app segue online normalmente */ }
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
 * 'synced' (confirmação breve e some), 'hidden'. */
export function showOfflinePill(state, pending = 0) {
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
