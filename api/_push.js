/* BancoImob — Web Push gratuito (VAPID + web-push).
 * Módulo compartilhado (prefixo _ = não vira função serverless).
 * Chave privada só em variável de ambiente da Vercel.
 * Assinaturas em public.push_subscriptions (migration própria);
 * se a tabela ainda não existir, tudo falha em silêncio. */
import webpush from 'web-push';

const ADMIN_EMAIL = 'andrebronca60@gmail.com';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function supa() {
  const base = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  return base && key ? { base, key, headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' } } : null;
}

function vapidReady() {
  const pub = process.env.VAPID_PUBLIC_KEY || '';
  const priv = process.env.VAPID_PRIVATE_KEY || '';
  if (!pub || !priv) return false;
  webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:' + ADMIN_EMAIL, pub, priv);
  return true;
}

async function rest(path, options = {}) {
  const s = supa();
  if (!s) return null;
  try {
    const r = await fetch(s.base + '/rest/v1/' + path, { ...options, headers: { ...s.headers, ...(options.headers || {}) } });
    return r;
  } catch { return null; }
}

/* O dono do imóvel, os corretores explicitamente autorizados e o admin recebem o evento. */
async function subscriptionsForImovel(imovelId) {
  let ownerId = null, titulo = '';
  const r = await rest('mare_imoveis?id=eq.' + encodeURIComponent(imovelId) + '&select=user_id,titulo,apelido_privado&limit=1');
  if (r && r.ok) {
    const rows = await r.json().catch(() => []);
    if (rows[0]) { ownerId = rows[0].user_id; titulo = rows[0].apelido_privado || rows[0].titulo || ''; }
  }
  const filters = ['user_email.eq.' + ADMIN_EMAIL];
  if (ownerId && UUID.test(ownerId)) filters.push('user_id.eq.' + ownerId);
  const assignedResponse = await rest('mare_broker_home_access?imovel_id=eq.' + encodeURIComponent(imovelId) + '&select=broker_user_id&limit=100');
  if (assignedResponse && assignedResponse.ok) {
    const assignments = await assignedResponse.json().catch(() => []);
    for (const assignment of Array.isArray(assignments) ? assignments : []) {
      if (assignment.broker_user_id && UUID.test(assignment.broker_user_id) && assignment.broker_user_id !== ownerId) {
        filters.push('user_id.eq.' + assignment.broker_user_id);
      }
    }
  }
  const q = 'push_subscriptions?select=endpoint,p256dh,auth&app=eq.bancoimob&or=(' + filters.join(',') + ')';
  const sr = await rest(q);
  if (!sr || !sr.ok) return { subs: [], titulo };
  const subs = await sr.json().catch(() => []);
  return { subs: Array.isArray(subs) ? subs : [], titulo };
}

async function sendToSubs(subs, payload) {
  if (!subs.length) return { sent: 0, failed: 0, errors: [] };
  if (!vapidReady()) return { sent: 0, failed: subs.length, errors: ['vapid-ausente'] };
  const body = JSON.stringify(payload);
  let sent = 0; const errors = [];
  await Promise.allSettled(subs.map(async sub => {
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
        body, { TTL: 3600 }
      );
      sent++;
    } catch (error) {
      errors.push(String(error?.statusCode || error?.message || 'erro').slice(0, 80));
      /* Assinatura morta (app desinstalado/permissão revogada): limpa. */
      if (error && (error.statusCode === 404 || error.statusCode === 410)) {
        await rest('push_subscriptions?app=eq.bancoimob&endpoint=eq.' + encodeURIComponent(sub.endpoint), { method: 'DELETE' });
      }
    }
  }));
  return { sent, failed: errors.length, errors };
}

export async function notifyImovelEvent({ imovelId, title, body, url, tag }) {
  try {
    const { subs, titulo } = await subscriptionsForImovel(imovelId);
    if (!subs.length) return;
    await sendToSubs(subs, {
      title,
      body: body.replace('{titulo}', titulo || 'um imóvel'),
      url: url || '/?push=acessos',
      tag: tag || ('bi-' + imovelId)
    });
  } catch (error) {
    console.error('[BancoImob push]', error?.message || error);
  }
}

/* ---- Rotas (chamadas por api/preview.js via __route) ---- */

async function userFromToken(req) {
  const s = supa();
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!s || !token) return null;
  try {
    const r = await fetch(s.base + '/auth/v1/user', {
      headers: { apikey: s.key, Authorization: 'Bearer ' + token }
    });
    if (!r.ok) return null;
    const user = await r.json().catch(() => null);
    return user && user.id ? user : null;
  } catch { return null; }
}

export async function handlePushRoute(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const route = req.query?.__route;
  if (route === 'push-config') {
    return res.status(200).json({ publicKey: process.env.VAPID_PUBLIC_KEY || '' });
  }
  const user = await userFromToken(req);
  if (!user) return res.status(401).json({ error: 'Entre na sua conta para ativar as notificações.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  body = body || {};

  if (route === 'push-subscribe') {
    const endpoint = String(body.endpoint || '').slice(0, 1000);
    const p256dh = String(body.keys?.p256dh || '').slice(0, 200);
    const auth = String(body.keys?.auth || '').slice(0, 100);
    if (!/^https:\/\//.test(endpoint) || !p256dh || !auth) {
      return res.status(400).json({ error: 'Assinatura inválida.' });
    }
    const r = await rest('push_subscriptions?on_conflict=app,endpoint', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify({
        app: 'bancoimob',
        endpoint, p256dh, auth,
        user_id: user.id,
        user_email: String(user.email || '').toLowerCase() || null,
        user_agent: String(req.headers['user-agent'] || '').slice(0, 300) || null,
        updated_at: new Date().toISOString()
      })
    });
    if (!r || !r.ok) {
      const detail = r ? await r.text().catch(() => '') : '';
      console.error('[BancoImob push] subscribe HTTP ' + (r?.status || 0), detail.slice(0, 200));
      return res.status(503).json({ error: 'Notificações ainda não ativadas no servidor (tabela pendente).' });
    }
    return res.status(200).json({ ok: true });
  }

  if (route === 'push-unsubscribe') {
    const endpoint = String(body.endpoint || '');
    if (endpoint) {
      await rest('push_subscriptions?app=eq.bancoimob&endpoint=eq.' + encodeURIComponent(endpoint)
        + '&user_id=eq.' + encodeURIComponent(user.id), { method: 'DELETE' });
    }
    return res.status(200).json({ ok: true });
  }

  if (route === 'push-test') {
    const sr = await rest('push_subscriptions?select=endpoint,p256dh,auth&app=eq.bancoimob&user_id=eq.' + encodeURIComponent(user.id));
    const subs = sr && sr.ok ? await sr.json().catch(() => []) : [];
    if (!subs.length) return res.status(200).json({ ok: false, sent: 0, error: 'Nenhum aparelho assinado nesta conta. Ative as notificações neste aparelho primeiro.' });
    const result = await sendToSubs(subs, { title: 'BancoImob', body: 'Notificação de teste: está funcionando neste aparelho. ✓', url: '/', tag: 'bi-teste-' + Date.now() });
    return res.status(200).json({ ok: result.sent > 0, ...result });
  }

  return res.status(404).json({ error: 'Rota desconhecida.' });
}

/* Ponte para o BancoLead: eventos do bot que nascem aqui (lead
 * qualificado ⚑, mensagem nova de lead ativado, lead novo do
 * WhatsApp) avisam as assinaturas do app bancolead pela rota
 * protegida por segredo compartilhado. Best-effort: nunca quebra
 * o atendimento nem atrasa a resposta ao cliente. */
export async function notifyBancoLead(payload) {
  const secret = process.env.PUSH_NOTIFY_SECRET || '';
  if (!secret) return;
  try {
    /* O BancoLead não mantém SUPABASE_SERVICE_ROLE_KEY no próprio
     * projeto. O BI já possui acesso server-side ao Supabase: encaminha
     * somente as assinaturas do app BL pelo canal autenticado, e o BL
     * filtra os destinatários e assina o push com sua própria VAPID. */
    let ownerId = payload.ownerId || null;
    if (!ownerId && payload.leadId) {
      const leadResponse = await rest('bancolead_leads?id=eq.' + encodeURIComponent(payload.leadId) + '&select=created_by&limit=1');
      if (leadResponse && leadResponse.ok) {
        const rows = await leadResponse.json().catch(() => []);
        ownerId = rows[0]?.created_by || null;
      }
    }
    const sr = await rest('push_subscriptions?select=endpoint,p256dh,auth,user_id,user_email&app=eq.bancolead');
    const subscriptions = sr && sr.ok ? await sr.json().catch(() => []) : [];
    if (!Array.isArray(subscriptions) || !subscriptions.length) return;
    await fetch('https://bancolead-bronca.vercel.app/api/push/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-push-secret': secret },
      body: JSON.stringify({ ...payload, ownerId, subscriptions }),
      signal: AbortSignal.timeout(4000)
    });
  } catch { /* push é bônus */ }
}
