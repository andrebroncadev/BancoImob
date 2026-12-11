/* API de handoff: autentica o corretor e emite um token temporário para o Contract Generator. */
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
  return createHash('sha256').update(String(name || '').trim().toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ')).digest('hex');
}
function tokenHash(token) {
  return createHash('sha256').update(String(token || '')).digest('hex');
}
/* Só entram as chaves conhecidas dos dados contratuais; nada além disso é gravado. */
const OWNER_DETAIL_KEYS = ['kind', 'rg', 'cpf', 'cnpj', 'repName', 'repRg', 'repCpf', 'civil', 'job', 'cep', 'street', 'number', 'comp', 'bairro', 'city', 'uf', 'bankCode', 'bankName', 'agency', 'accountType', 'account', 'pix'];
function cleanOwnerDetails(input) {
  const out = {};
  if (!input || typeof input !== 'object') return out;
  for (const k of OWNER_DETAIL_KEYS) {
    const v = String(input[k] ?? '').trim().slice(0, 200);
    if (v) out[k] = v;
  }
  return out;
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
/* Confirma a sessão pelo Supabase Auth antes de criar o token. */
async function verifyUser(cfg, authorization) {
  if (!authorization?.startsWith('Bearer ')) return null;
  const response = await fetch(cfg.base + '/auth/v1/user', {
    headers: { apikey: cfg.publicKey, Authorization: authorization }
  });
  if (!response.ok) return null;
  return response.json();
}
/* O token puro nunca é armazenado: a consulta usa seu hash e exige validade vigente. */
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

  let stage = 'validating request';
  try {
    const action = String(req.query?.action || req.body?.action || '');
    if (req.method === 'POST' && action === 'create') {
      stage = 'validating BancoImob session';
      const user = await verifyUser(cfg, req.headers.authorization);
      if (!user?.id) return respond(res, 401, { error: 'Sua sessão expirou. Entre novamente no BancoImob.' });
      const imovelId = String(req.body?.imovelId || '');
      if (!/^[0-9a-f-]{36}$/i.test(imovelId)) return respond(res, 400, { error: 'Imóvel inválido.' });
      stage = 'loading property from BancoImob';
      const homes = await dbRequest(cfg, 'mare_imoveis?select=id,titulo,bairro,proprietario,capacidade,detalhes&id=eq.' + encodeURIComponent(imovelId) + '&limit=1');
      const home = homes?.[0];
      if (!home) return respond(res, 404, { error: 'Imóvel não encontrado.' });
      const name = String(home.proprietario || '').trim();
      if (!name) return respond(res, 422, { error: 'Cadastre o nome do proprietário no imóvel antes de gerar o contrato.' });
      const token = randomBytes(32).toString('hex');
      const key = ownerKey(name);
      const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
      stage = 'creating temporary contract handoff';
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
      stage = 'loading property reference for Contract Generator';
      const homes = await dbRequest(cfg, 'mare_imoveis?select=id,titulo,bairro,capacidade,detalhes,proprietario&id=eq.' + encodeURIComponent(handoff.imovel_id) + '&limit=1');
      const home = homes?.[0];
      if (!home) return respond(res, 404, { error: 'O imóvel não está mais disponível no catálogo.' });
      /* Dados contratuais do proprietário e endereço contratual do imóvel, quando já cadastrados no BancoImob. */
      const [profiles, propertyDetailsRows] = await Promise.all([
        dbRequest(cfg, 'mare_owner_profiles?select=details&owner_key=eq.' + encodeURIComponent(handoff.owner_key) + '&limit=1'),
        dbRequest(cfg, 'mare_contract_property_details?select=*&imovel_id=eq.' + encodeURIComponent(handoff.imovel_id) + '&limit=1')
      ]);
      return respond(res, 200, {
        source: 'BancoImob',
        property: { id: home.id, title: home.titulo || '', bairro: home.bairro || '', capacity: home.capacidade || '', details: home.detalhes || {} },
        ownerName: home.proprietario || handoff.owner_name || '',
        ownerProfile: profiles?.[0]?.details || null,
        propertyDetails: propertyDetailsRows?.[0] || null
      });
    }
    if (req.method === 'GET' && action === 'owners') {
      stage = 'loading BancoImob owners';
      const rows = await dbRequest(cfg, 'mare_owner_profiles?select=owner_key,owner_name&order=owner_name.asc');
      return respond(res, 200, { owners: (rows || []).map(r => ({ ownerKey: r.owner_key, ownerName: r.owner_name })) });
    }
    if (req.method === 'POST' && action === 'save-owner') {
      stage = 'saving owner profile from Contract Generator';
      const owner = req.body?.owner || {};
      const linkKey = String(req.body?.linkOwnerKey || '').trim();
      let key, name, details;
      if (linkKey) {
        const existing = await dbRequest(cfg, 'mare_owner_profiles?select=owner_key,owner_name,details&owner_key=eq.' + encodeURIComponent(linkKey) + '&limit=1');
        if (!existing?.[0]) return respond(res, 404, { error: 'Proprietário não encontrado no BancoImob.' });
        key = existing[0].owner_key;
        name = existing[0].owner_name;
        /* Vincular não apaga o que já estava salvo: mescla os dados novos por cima dos antigos. */
        details = { ...(existing[0].details || {}), ...cleanOwnerDetails(owner) };
      } else {
        name = String(owner.name || '').trim();
        if (!name) return respond(res, 400, { error: 'Informe o nome do proprietário.' });
        key = ownerKey(name);
        details = cleanOwnerDetails(owner);
      }
      await dbRequest(cfg, 'mare_owner_profiles', 'POST', {
        owner_key: key, owner_name: name, details, updated_by: handoff.user_id, updated_at: new Date().toISOString()
      }, 'resolution=merge-duplicates,return=minimal');
      return respond(res, 200, { ownerKey: key, ownerName: name, linked: Boolean(linkKey) });
    }

    return respond(res, 400, { error: 'Ação inválida.' });
  } catch (error) {
    // Registra a etapa da falha sem expor chaves ou tokens no log.
    console.error('[BancoImob contract handoff]', stage, error?.message || error);
    return respond(res, 500, { error: 'Falha ao ' + stage + '. ' + (error.message || 'Erro interno ao processar o contrato.'), stage });
  }
}
