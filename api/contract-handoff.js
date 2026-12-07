import { randomBytes, createHash } from 'node:crypto';

const ALLOWED_ORIGINS = new Set([
  'https://bancoimob-bronca.vercel.app',
  'https://bancoimob-git-main-bronca.vercel.app',
  'https://contrato-generator-bronca.vercel.app',
  'https://contrato-generator-ashy.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);

function respond(res, status, payload) {
  res.status(status).json(payload);
}
function ownerKey(name) {
  return createHash('sha256').update(String(name || '').trim().toLocaleLowerCase('pt-BR').replace(/\\s+/g, ' ')).digest('hex');
}
function tokenHash(token) {
  return createHash('sha256').update(String(token || '')).digest('hex');
}
function config() {
  const base = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\\/$/, '');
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
  if (!response.ok) throw new Error(data?.message || data?.error || 'Falha ao consultar o BancoImob.');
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
async function getHandoff(cfg, token) {
  if (!token || token.length < 30) return null;
  const rows = await dbRequest(cfg, 'mare_contract_handoffs?select=*&token_hash=eq.' + encodeURIComponent(tokenHash(token)) + '&expires_at=gt.' + encodeURIComponent(new Date().toISOString()) + '&limit=1');
  return rows?.[0] || null;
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

  try {
    const action = String(req.query?.action || req.body?.action || '');
    if (req.method === 'POST' && action === 'create') {
      const user = await verifyUser(cfg, req.headers.authorization);
      if (!user?.id) return respond(res, 401, { error: 'Sua sessão expirou. Entre novamente no BancoImob.' });
      const imovelId = String(req.body?.imovelId || '');
      if (!/^[0-9a-f-]{36}$/i.test(imovelId)) return respond(res, 400, { error: 'Imóvel inválido.' });
      const homes = await dbRequest(cfg, 'mare_imoveis?select=id,titulo,bairro,proprietario,capacidade,detalhes&id=eq.' + encodeURIComponent(imovelId) + '&limit=1');
      const home = homes?.[0];
      if (!home) return respond(res, 404, { error: 'Imóvel não encontrado.' });
      const name = String(home.proprietario || '').trim();
      if (!name) return respond(res, 422, { error: 'Cadastre o nome do proprietário no imóvel antes de gerar o contrato.' });
      const token = randomBytes(32).toString('hex');
      const key = ownerKey(name);
      const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
      await dbRequest(cfg, 'mare_contract_handoffs', 'POST', {
        token_hash: tokenHash(token), user_id: user.id, imovel_id: home.id,
        owner_key: key, owner_name: name, expires_at: expiresAt
      }, 'return=minimal');
      return respond(res, 200, { token, expiresAt });
    }

    const token = String(req.query?.token || req.body?.token || '');
    const handoff = await getHandoff(cfg, token);
    if (!handoff) return respond(res, 401, { error: 'Este encaminhamento expirou. Volte ao BancoImob e abra o contrato novamente.' });

    if (req.method === 'GET' && action === 'load') {
      const [homes, profiles, contractDetails] = await Promise.all([
        dbRequest(cfg, 'mare_imoveis?select=id,titulo,bairro,capacidade,detalhes&id=eq.' + encodeURIComponent(handoff.imovel_id) + '&limit=1'),
        dbRequest(cfg, 'mare_owner_profiles?select=owner_name,details&owner_key=eq.' + encodeURIComponent(handoff.owner_key) + '&limit=1'),
        dbRequest(cfg, 'mare_contract_property_details?select=cep,logradouro,numero,complemento,condominio,cidade,uf&imovel_id=eq.' + encodeURIComponent(handoff.imovel_id) + '&limit=1')
      ]);
      const home = homes?.[0];
      if (!home) return respond(res, 404, { error: 'O imóvel não está mais disponível no catálogo.' });
      return respond(res, 200, {
        property: { title: home.titulo || '', bairro: home.bairro || '', capacity: home.capacidade || '', details: home.detalhes || {}, contractAddress: contractDetails?.[0] || null },
        ownerName: handoff.owner_name,
        ownerProfile: profiles?.[0]?.details || null
      });
    }

    if (req.method === 'POST' && action === 'save-owner') {
      const details = req.body?.details;
      const ownerType = req.body?.ownerType === 'pj' ? 'pj' : 'pf';
      if (!details || typeof details !== 'object' || Array.isArray(details)) return respond(res, 400, { error: 'Dados do proprietário inválidos.' });
      const allowed = [
        'ownerPfName','ownerPfJob','ownerPfCivil','ownerPfRg','ownerPfCpf',
        'ownerName','ownerCnpj','ownerRep','ownerRg','ownerCpf',
        'ownerCep','ownerStreet','ownerNumber','ownerComp','ownerBairro','ownerCity','ownerUf',
        'ownerBankCode','ownerAgency','ownerAccountType','ownerAccount','ownerPix'
      ];
      const clean = Object.fromEntries(allowed.map(key => [key, String(details[key] ?? '').trim()]));
      const name = ownerType === 'pf' ? clean.ownerPfName : clean.ownerName;
      if (!name) return respond(res, 422, { error: 'Preencha o nome do proprietário antes de salvar.' });
      const record = {
        owner_key: handoff.owner_key,
        owner_name: handoff.owner_name,
        details: { ownerType, ...clean },
        updated_by: handoff.user_id,
        updated_at: new Date().toISOString()
      };
      await dbRequest(cfg, 'mare_owner_profiles?on_conflict=owner_key', 'POST', record, 'resolution=merge-duplicates,return=minimal');
      return respond(res, 200, { success: true, message: 'Cadastro do proprietário salvo no BancoImob.' });
    }

    return respond(res, 400, { error: 'Ação inválida.' });
  } catch (error) {
    return respond(res, 500, { error: error.message || 'Erro interno ao processar o contrato.' });
  }
}
