/* BancoImob — notificações push neste aparelho (Web Push gratuito).
 * A chavinha vive no menu Perfil → Conta e sistemas. Estado real:
 * permissão do navegador + assinatura ativa no service worker. */

let registrationPromise = null;

export function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  if (!registrationPromise) {
    registrationPromise = navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => null);
  }
  return registrationPromise;
}

function urlBase64ToUint8Array(base64) {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...raw].map(ch => ch.charCodeAt(0)));
}

function isIos() {
  return /iphone|ipad|ipod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

/* 'on' | 'off' | 'blocked' | 'ios-install' | 'unsupported' */
export async function pushState() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    return isIos() && !isInstalled() ? 'ios-install' : 'unsupported';
  }
  if (Notification.permission === 'denied') return 'blocked';
  const reg = await registerServiceWorker();
  if (!reg) return 'unsupported';
  const sub = await reg.pushManager.getSubscription().catch(() => null);
  return sub && Notification.permission === 'granted' ? 'on' : 'off';
}

async function authHeaders(db) {
  const session = await db.auth.getSession();
  return { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session.data.session?.access_token || '') };
}

export async function enablePush(db) {
  const state = await pushState();
  if (state === 'ios-install') throw new Error('No iPhone, instale o BancoImob na tela de início primeiro (Compartilhar → Adicionar à Tela de Início) e ative por lá.');
  if (state === 'unsupported') throw new Error('Este navegador não suporta notificações push.');
  if (state === 'blocked') throw new Error('As notificações estão bloqueadas nas configurações do navegador para este site. Libere lá e tente de novo.');
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') throw new Error('Permissão não concedida. Sem ela o aparelho não recebe avisos.');
  const reg = await registerServiceWorker();
  if (!reg) throw new Error('Não foi possível preparar o aplicativo neste aparelho.');
  await navigator.serviceWorker.ready;
  const cfg = await fetch('/api/preview?__route=push-config', { cache: 'no-store' }).then(r => r.json()).catch(() => ({}));
  if (!cfg.publicKey) throw new Error('Notificações ainda não ativadas no servidor.');
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(cfg.publicKey)
    });
  }
  const r = await fetch('/api/preview?__route=push-subscribe', {
    method: 'POST', headers: await authHeaders(db), body: JSON.stringify(sub.toJSON())
  });
  if (!r.ok) {
    const d = await r.json().catch(() => ({}));
    throw new Error(d.error || 'Não foi possível salvar a assinatura neste aparelho.');
  }
  return 'on';
}

export async function disablePush(db) {
  const reg = await registerServiceWorker();
  const sub = reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
  if (sub) {
    await fetch('/api/preview?__route=push-unsubscribe', {
      method: 'POST', headers: await authHeaders(db), body: JSON.stringify({ endpoint: sub.endpoint })
    }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  return 'off';
}

/* Reafirma a assinatura deste aparelho na conta logada (troca de
 * conta/chave antiga não deixa o push apontando pra outra pessoa). */
export async function syncPush(db) {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || Notification.permission !== 'granted') return;
    const reg = await registerServiceWorker();
    const sub = reg ? await reg.pushManager.getSubscription().catch(() => null) : null;
    if (!sub) return;
    await fetch('/api/preview?__route=push-subscribe', { method: 'POST', headers: await authHeaders(db), body: JSON.stringify(sub.toJSON()) }).catch(() => {});
  } catch { /* bônus */ }
}

export async function testPush(db) {
  const r = await fetch('/api/preview?__route=push-test', { method: 'POST', headers: await authHeaders(db), body: '{}' });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Não foi possível enviar o teste.');
  return d;
}
