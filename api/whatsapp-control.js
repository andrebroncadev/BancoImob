/* Controle manual do agente de WhatsApp: pausar/retomar o bot por lead.
 * Sem UI de front — só a API, usada pelo Andre no BancoImob.
 * GET ?action=list → leads recentes. POST { action: 'set', telefone, bot_pausado }
 * Mesmo padrão de auth de api/owner-profile.js: sessão Supabase válida e
 * e-mail do administrador (andrebronca60@gmail.com). */
const ALLOWED_ORIGINS = new Set([
  'https://bancoimob-bronca.vercel.app',
  'https://bancoimob-git-main-bronca.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);
const ADMIN_EMAIL = 'andrebronca60@gmail.com';

function respond(res, status, payload) {
  res.status(status).json(payload);
}

function config() {
  const base = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  const publicKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  if (!base || !secret || !publicKey) throw new Error('Configure SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY e SUPABASE_SERVICE_ROLE_KEY no Vercel.');
  return { base, secret, publicKey };
}

async function dbRequest(cfg, path, method = 'GET', body, prefer) {
  const response = await fetch(cfg.base + '/rest/v1/' + path, {
    method,
    headers: {
      apikey: cfg.secret,
      Authorization: 'Bearer ' + cfg.secret,
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {})
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) {
    const detail = [data?.message, data?.details, data?.hint, data?.code].filter(Boolean).join(' · ');
    throw new Error('Supabase HTTP ' + response.status + ': ' + (detail || data?.error || 'Falha ao consultar o BancoImob.'));
  }
  return data;
}

async function verifyUser(cfg, authorization) {
  if (!authorization?.startsWith('Bearer ')) return null;
  const response = await fetch(cfg.base + '/auth/v1/user', {
    headers: { apikey: cfg.publicKey, Authorization: authorization }
  });
  if (!response.ok) return null;
  return response.json();
}

function cleanPhone(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15 ? digits : '';
}

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (!['GET', 'POST'].includes(req.method)) return respond(res, 405, { error: 'Método não permitido.' });

  let cfg;
  try { cfg = config(); } catch (error) { return respond(res, 503, { error: error.message }); }

  let stage = 'validating request';
  try {
    const action = String(req.query?.action || req.body?.action || '');
    stage = 'validating BancoImob session';
    const user = await verifyUser(cfg, req.headers.authorization);
    if (!user?.id) return respond(res, 401, { error: 'Sua sessão expirou. Entre novamente no BancoImob.' });
    if (String(user.email || '').toLowerCase() !== ADMIN_EMAIL) return respond(res, 403, { error: 'Somente o administrador pode controlar o agente de WhatsApp.' });

    if (req.method === 'GET' && action === 'list') {
      stage = 'loading WhatsApp leads';
      const limit = Math.min(Math.max(parseInt(String(req.query?.limit || '20'), 10) || 20, 1), 100);
      const rows = await dbRequest(cfg, 'whatsapp_leads?select=telefone,nome,datas_desejadas,qtd_pessoas,orcamento_estimado,bot_pausado,updated_at&order=updated_at.desc&limit=' + limit);
      return respond(res, 200, { leads: rows || [] });
    }

    if (req.method === 'POST' && action === 'set') {
      stage = 'updating WhatsApp lead';
      const telefone = cleanPhone(req.body?.telefone);
      if (!telefone) return respond(res, 400, { error: 'Informe um telefone válido.' });
      if (typeof req.body?.bot_pausado !== 'boolean') return respond(res, 400, { error: 'Informe bot_pausado como true ou false.' });
      const updated = await dbRequest(
        cfg,
        'whatsapp_leads?telefone=eq.' + telefone,
        'PATCH',
        { bot_pausado: req.body.bot_pausado, updated_at: new Date().toISOString() },
        'return=representation'
      );
      const row = Array.isArray(updated) ? updated[0] : updated;
      if (!row) return respond(res, 404, { error: 'Lead não encontrado para esse telefone.' });
      return respond(res, 200, { lead: row });
    }

    return respond(res, 400, { error: 'Ação inválida.' });
  } catch (error) {
    console.error('[BancoImob whatsapp control]', stage, error?.message || error);
    return respond(res, 500, { error: 'Falha ao ' + stage + '. ' + (error.message || 'Erro interno.'), stage });
  }
}
