const ADMIN_EMAIL = 'andrebronca60@gmail.com';
const ALLOWED_ORIGINS = new Set([
  'https://bancoimob-bronca.vercel.app',
  'https://bancoimob-git-main-bronca.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);

function send(res, status, payload) {
  return res.status(status).json(payload);
}

function config() {
  const url = String(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/+$/, '');
  const publicKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  if (!url || !publicKey || !secret) throw new Error('Missing server configuration.');
  return { url, publicKey, secret };
}

async function verifyUser(cfg, authorization) {
  if (!/^Bearer\s+\S+/i.test(String(authorization || ''))) return null;
  const response = await fetch(cfg.url + '/auth/v1/user', {
    headers: { apikey: cfg.publicKey, Authorization: authorization },
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) return null;
  return response.json();
}

async function db(cfg, path, method = 'GET', body, prefer) {
  const response = await fetch(cfg.url + '/rest/v1/' + path, {
    method,
    headers: {
      apikey: cfg.secret,
      Authorization: 'Bearer ' + cfg.secret,
      'Content-Type': 'application/json',
      ...(prefer ? { Prefer: prefer } : {})
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(10000)
  });
  const raw = await response.text();
  let data = null;
  try { data = raw ? JSON.parse(raw) : null; } catch { data = raw; }
  if (!response.ok) throw new Error('Database request failed (' + response.status + ').');
  return data;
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
  if (!['GET', 'POST'].includes(req.method)) return send(res, 405, { error: 'Method not allowed.' });

  try {
    const cfg = config();
    const user = await verifyUser(cfg, req.headers.authorization);
    if (!user || !user.id) return send(res, 401, { error: 'Entre novamente no BancoImob.' });
    if (String(user.email || '').toLowerCase() !== ADMIN_EMAIL) {
      return send(res, 403, { error: 'Apenas o administrador pode controlar o agente.' });
    }

    const action = String(req.query && req.query.action || req.body && req.body.action || '');
    if (req.method === 'GET' && action === 'list') {
      const rows = await db(
        cfg,
        'whatsapp_bot_conversations?select=id,chat_id,sender_name,sender_id,bot_paused,last_message_at,updated_at&order=updated_at.desc&limit=100'
      );
      return send(res, 200, { conversations: rows || [] });
    }

    if (req.method === 'POST' && action === 'set') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const id = String(body.conversation_id || '');
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) {
        return send(res, 400, { error: 'Conversa inválida.' });
      }
      if (typeof body.bot_paused !== 'boolean') {
        return send(res, 400, { error: 'Informe bot_paused como true ou false.' });
      }
      const rows = await db(
        cfg,
        'whatsapp_bot_conversations?id=eq.' + encodeURIComponent(id),
        'PATCH',
        { bot_paused: body.bot_paused, updated_at: new Date().toISOString() },
        'return=representation'
      );
      const conversation = Array.isArray(rows) ? rows[0] : rows;
      if (!conversation) return send(res, 404, { error: 'Conversa não encontrada.' });
      return send(res, 200, { conversation });
    }

    return send(res, 400, { error: 'Ação inválida.' });
  } catch (error) {
    console.error('[BancoImob AutoResponder control]', error && error.message ? error.message : 'Unknown error');
    return send(res, 500, { error: 'Não foi possível controlar o agente agora.' });
  }
}
