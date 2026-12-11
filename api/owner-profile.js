/* API de perfis contratuais de proprietários: leitura e gravação de mare_owner_profiles.
 * A tabela só permite service_role (RLS) — o front nunca a toca direto; tudo passa por aqui,
 * com a sessão do Supabase conferida e o acesso restrito ao administrador do BancoImob. */
import { createHash } from 'node:crypto';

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
function ownerKey(name) {
  return createHash('sha256').update(String(name || '').trim().toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ')).digest('hex');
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
/* Confirma a sessão pelo Supabase Auth antes de liberar qualquer operação. */
async function verifyUser(cfg, authorization) {
  if (!authorization?.startsWith('Bearer ')) return null;
  const response = await fetch(cfg.base + '/auth/v1/user', {
    headers: { apikey: cfg.publicKey, Authorization: authorization }
  });
  if (!response.ok) return null;
  return response.json();
}
/* Só entram as chaves conhecidas do formulário de dados contratuais; nada além disso é gravado. */
const DETAIL_KEYS = ['kind', 'rg', 'cpf', 'cnpj', 'repName', 'repRg', 'repCpf', 'civil', 'job', 'cep', 'street', 'number', 'comp', 'bairro', 'city', 'uf', 'bankCode', 'bankName', 'agency', 'accountType', 'account', 'pix'];
function cleanDetails(input) {
  const out = {};
  if (!input || typeof input !== 'object') return out;
  for (const k of DETAIL_KEYS) {
    const v = String(input[k] ?? '').trim().slice(0, 200);
    if (v) out[k] = v;
  }
  return out;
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
  try { cfg = config(); }
  catch (error) { return respond(res, 503, { error: error.message }); }

  let stage = 'validating request';
  try {
    const action = String(req.query?.action || req.body?.action || '');
    stage = 'validating BancoImob session';
    const user = await verifyUser(cfg, req.headers.authorization);
    if (!user?.id) return respond(res, 401, { error: 'Sua sessão expirou. Entre novamente no BancoImob.' });
    if (String(user.email || '').toLowerCase() !== ADMIN_EMAIL) return respond(res, 403, { error: 'Somente o administrador pode gerenciar dados contratuais.' });

    if (req.method === 'GET' && action === 'list') {
      stage = 'loading owner profiles';
      const rows = await dbRequest(cfg, 'mare_owner_profiles?select=owner_key,owner_name,details,updated_at&order=owner_name.asc');
      return respond(res, 200, { owners: rows || [] });
    }

    if (req.method === 'POST' && action === 'save') {
      stage = 'saving owner profile';
      const name = String(req.body?.ownerName || '').trim();
      if (!name) return respond(res, 400, { error: 'Informe o nome do proprietário.' });
      const details = cleanDetails(req.body?.details);
      const row = {
        owner_key: ownerKey(name),
        owner_name: name,
        details,
        updated_by: user.id,
        updated_at: new Date().toISOString()
      };
      const saved = await dbRequest(cfg, 'mare_owner_profiles', 'POST', row, 'resolution=merge-duplicates,return=representation');
      const savedRow = Array.isArray(saved) ? saved[0] : saved;
      return respond(res, 200, { owner: savedRow || row });
    }

    return respond(res, 400, { error: 'Ação inválida.' });
  } catch (error) {
    // Registra a etapa da falha sem expor chaves ou tokens no log.
    console.error('[BancoImob owner profile]', stage, error?.message || error);
    return respond(res, 500, { error: 'Falha ao ' + stage + '. ' + (error.message || 'Erro interno ao processar os dados do proprietário.'), stage });
  }
}
