/* API de handoff: autentica o corretor e emite um token temporário para o Contract Generator. */
import { randomBytes, createHash } from 'node:crypto';
import { checkBancoImobAccess, ACCESS_DENIED_MESSAGE } from './_access.js';

const ALLOWED_ORIGINS = new Set([
  'https://bancoimob-bronca.vercel.app',
  'https://bancoimob-git-main-bronca.vercel.app',
  'https://contrato-generator-bronca.vercel.app',
  'https://bancolead-bronca.vercel.app',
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
/* Resolve nomes abreviados do anúncio apenas quando identificam um único
 * perfil. Ex.: "Ana" -> "Ana Paula ..."; nomes ambíguos não são associados. */
function normalizeOwnerName(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}
function editDistance(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}
/* Tipo de casamento entre o nome guardado no imóvel e o perfil:
 * 3 exato, 2 prefixo (nome curto -> nome completo), 1 grafia próxima
 * no primeiro nome (ex.: Terezinha/Teresinha). 0 = não casa. */
function ownerMatchType(input, candidate) {
  if (!input || !candidate) return 0;
  if (candidate === input) return 3;
  if (candidate.startsWith(input + ' ')) return 2;
  const inTokens = input.split(' ');
  const candTokens = candidate.split(' ');
  if (inTokens[0].length >= 4 && editDistance(inTokens[0], candTokens[0]) <= 1 &&
      inTokens.slice(1).every((token, i) => candTokens[i + 1] === token)) return 1;
  return 0;
}
function hasMeaningfulOwnerDetails(details) {
  const d = normalizeOwnerDetails(details);
  return Boolean(d.cpf || d.cnpj || d.rg || d.street || d.cep || d.account || d.pix || d.job || d.civil);
}
/* Resolve o proprietário do imóvel para o perfil com dados contratuais.
 * Perfil duplicado de nome curto e vazio não torna a relação ambígua:
 * entre os que casam, vale o único com dados. Dois perfis com dados
 * casando = ambiguidade de verdade, e nada é preenchido. */
async function resolveOwnerProfile(cfg, propertyOwnerName) {
  const input = normalizeOwnerName(propertyOwnerName);
  if (!input) return null;
  const profiles = await dbRequest(cfg, 'mare_owner_profiles?select=owner_key,owner_name,details');
  const matches = (profiles || [])
    .map(profile => ({ profile, type: ownerMatchType(input, normalizeOwnerName(profile.owner_name)) }))
    .filter(match => match.type > 0);
  if (!matches.length) return null;
  const withData = matches.filter(match => hasMeaningfulOwnerDetails(match.profile.details));
  const pool = withData.length ? withData : matches.filter(match => match.type === 3);
  if (!pool.length) return null;
  const best = Math.max(...pool.map(match => match.type));
  const winners = pool.filter(match => match.type === best);
  return winners.length === 1 ? winners[0].profile : null;
}
/* Datas da locação escolhidas no BancoImob viajam embutidas no token
 * (só o hash é gravado; data não vira dado permanente). */
function cleanHandoffDates(input) {
  const checkin = String(input?.checkin || '');
  const checkout = String(input?.checkout || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(checkin) || !/^\d{4}-\d{2}-\d{2}$/.test(checkout)) return null;
  const nights = Math.round((Date.parse(checkout + 'T12:00:00Z') - Date.parse(checkin + 'T12:00:00Z')) / 86400000);
  return nights > 0 && nights <= 365 ? { checkin, checkout } : null;
}
function datesFromToken(token) {
  const parts = String(token || '').split('.');
  return parts.length === 3 ? cleanHandoffDates({ checkin: parts[1], checkout: parts[2] }) : null;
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
/* Normaliza details gravados em schemas diferentes (estruturado do modal,
 * objeto em português vindo de importação, endereço/banco aninhados ou em
 * texto livre) para as chaves que o Contract Generator lê. Campo ausente
 * continua ausente — nada é inventado. */
const BANK_CODES_BY_NAME = [
  [/itau/, '341'], [/c6/, '336'], [/bradesco/, '237'], [/santander/, '033'],
  [/caixa/, '104'], [/banco do brasil/, '001'], [/nubank|nu pagamentos/, '260'],
  [/inter/, '077'], [/btg/, '208'], [/sicoob/, '756'], [/sicredi/, '748']
];
function normalizeOwnerDetails(input) {
  const out = cleanOwnerDetails(input);
  if (!input || typeof input !== 'object') return out;
  const addr = (input.endereco && typeof input.endereco === 'object') ? input.endereco : {};
  const bank = (input.banco && typeof input.banco === 'object') ? input.banco
    : (input.dadosBancarios && typeof input.dadosBancarios === 'object') ? input.dadosBancarios : {};
  const pick = (...values) => {
    for (const value of values) {
      const text = String(value ?? '').trim().slice(0, 200);
      if (text) return text;
    }
    return '';
  };
  const set = (key, ...values) => { if (!out[key]) { const v = pick(...values); if (v) out[key] = v; } };
  set('rg', input.documento, input.rgDocumento);
  set('cpf', input.cpfCnpj && String(input.cpfCnpj).replace(/\D/g, '').length <= 11 ? input.cpfCnpj : '');
  set('cnpj', input.cnpjCpf && String(input.cnpjCpf).replace(/\D/g, '').length > 11 ? input.cnpjCpf : '',
      input.cpfCnpj && String(input.cpfCnpj).replace(/\D/g, '').length > 11 ? input.cpfCnpj : '');
  set('civil', input.estadoCivil);
  set('job', input.profissao);
  set('cep', addr.cep);
  set('street', input.logradouro, input.rua, addr.logradouro, addr.rua, addr.street,
      typeof input.endereco === 'string' ? input.endereco : '', input.enderecoCompleto);
  set('number', input.numero, addr.numero, addr.number);
  set('comp', input.complemento, addr.complemento, addr.comp);
  set('bairro', addr.bairro);
  set('city', input.cidade, addr.cidade, addr.city);
  set('uf', input.estado, addr.uf, addr.estado);
  set('bankCode', input.codigoBanco, bank.codigo, bank.code, bank.bankCode);
  set('bankName', typeof input.banco === 'string' ? input.banco : '', bank.nome, bank.name, bank.bankName);
  set('agency', input.agencia, bank.agencia, bank.agency);
  set('accountType', input.tipoConta, bank.tipoConta, bank.accountType);
  set('account', input.conta, bank.conta, bank.account);
  set('pix', input.chavePix, bank.pix, bank.chavePix);
  set('repName', input.representante, input.representanteLegal);
  set('repRg', input.rgRepresentante);
  set('repCpf', input.cpfRepresentante);
  if (!out.kind) {
    const kindText = normalizeOwnerName(pick(input.tipo, input.type));
    if (kindText === 'pj' || kindText.includes('juridica')) out.kind = 'PJ';
    else if (kindText === 'pf' || kindText.includes('fisica')) out.kind = 'PF';
    else if (out.cnpj && !out.cpf) out.kind = 'PJ';
  }
  if (out.civil) {
    const civil = normalizeOwnerName(out.civil);
    if (civil.startsWith('solteir')) out.civil = 'solteiro(a)';
    else if (civil.startsWith('casad')) out.civil = 'casado(a)';
    else if (civil.startsWith('divorciad')) out.civil = 'divorciado(a)';
    else if (civil.startsWith('viuv')) out.civil = 'viúvo(a)';
    else if (civil.includes('uniao')) out.civil = 'união estável';
  }
  if (!out.bankCode && out.bankName) {
    const bankName = normalizeOwnerName(out.bankName);
    const found = BANK_CODES_BY_NAME.find(([pattern]) => pattern.test(bankName));
    if (found) out.bankCode = found[1];
  }
  if (out.accountType && !/corrente|poupanca/.test(normalizeOwnerName(out.accountType))) {
    out.accountType = normalizeOwnerName(out.accountType).includes('poup') ? 'Poupança' : 'CC (Corrente)';
  }
  if (typeof input.dadosBancarios === 'string' && input.dadosBancarios.trim()) {
    const text = input.dadosBancarios;
    const agency = text.match(/ag[êe]ncia\D{0,12}([\d.-]+)/i);
    const account = text.match(/conta\D{0,12}([\d.-]+)/i);
    if (!out.agency && agency) out.agency = agency[1];
    if (!out.account && account) out.account = account[1];
    if (!out.bankCode) {
      const found = BANK_CODES_BY_NAME.find(([pattern]) => pattern.test(normalizeOwnerName(text)));
      if (found) out.bankCode = found[1];
    }
  }
  return out;
}
/* Chaves do endereço contratual do imóvel (mare_contract_property_details). */
const PROPERTY_DETAIL_KEYS = ['cep', 'logradouro', 'numero', 'complemento', 'bairro', 'condominio', 'cidade', 'uf'];
function cleanPropertyDetails(input) {
  const out = {};
  if (!input || typeof input !== 'object') return out;
  for (const k of PROPERTY_DETAIL_KEYS) {
    let v = String(input[k] ?? '').trim().slice(0, 200);
    if (k === 'uf') v = v.toUpperCase();
    if (v) out[k] = v;
  }
  return out;
}
/* Chaves dos dados bancários da imobiliária (mare_agency_profile, registro único).
 * Além da conta vigente, o registro guarda presets por banco (Itaú/C6) para o
 * Contract Generator preencher agência/conta/PIX ao trocar o banco — os valores
 * vivem só no banco de dados e chegam ao CG pelo handoff autenticado, nunca
 * embutidos no JS público. */
const AGENCY_DETAIL_KEYS = ['bankCode', 'bankName', 'agency', 'accountType', 'account', 'pix'];
function cleanAgencyDetails(input) {
  const out = {};
  if (!input || typeof input !== 'object') return out;
  for (const k of AGENCY_DETAIL_KEYS) {
    const v = String(input[k] ?? '').trim().slice(0, 200);
    if (v) out[k] = v;
  }
  if (input.presets && typeof input.presets === 'object') {
    const presets = {};
    for (const [code, preset] of Object.entries(input.presets)) {
      if (!/^\d{3}$/.test(code) || !preset || typeof preset !== 'object') continue;
      const clean = {};
      for (const k of AGENCY_DETAIL_KEYS) {
        const v = String(preset[k] ?? '').trim().slice(0, 200);
        if (v) clean[k] = v;
      }
      if (Object.keys(clean).length) presets[code] = clean;
    }
    if (Object.keys(presets).length) out.presets = presets;
  }
  return out;
}
/* Grava (ou vincula) o perfil do locador. Vincular não apaga o que já estava
 * salvo: mescla os dados novos por cima dos antigos. */
async function saveOwnerProfile(cfg, handoff, owner, linkKey) {
  let key, name, details;
  if (linkKey) {
    const existing = await dbRequest(cfg, 'mare_owner_profiles?select=owner_key,owner_name,details&owner_key=eq.' + encodeURIComponent(linkKey) + '&limit=1');
    if (!existing?.[0]) throw new Error('Proprietário não encontrado no BancoImob.');
    key = existing[0].owner_key;
    name = existing[0].owner_name;
    details = { ...normalizeOwnerDetails(existing[0].details), ...normalizeOwnerDetails(owner) };
    /* Token do WhatsApp do proprietário: baú trancado. Passa intacto na
     * regravação, sem entrar na whitelist do CG, sem ir no handoff e sem
     * ser aceito de volta pelo payload do contrato. */
    const token = existing[0].details?.whatsapp;
    if (typeof token === 'string' && token !== '') details.whatsapp = token;
  } else {
    name = String(owner.name || '').trim();
    if (!name) throw new Error('Informe o nome do proprietário.');
    key = ownerKey(name);
    details = normalizeOwnerDetails(owner);
    const existing = await dbRequest(cfg, 'mare_owner_profiles?select=details&owner_key=eq.' + encodeURIComponent(key) + '&limit=1');
    const token = existing?.[0]?.details?.whatsapp;
    if (typeof token === 'string' && token !== '') details.whatsapp = token;
  }
  await dbRequest(cfg, 'mare_owner_profiles', 'POST', {
    owner_key: key, owner_name: name, details, updated_by: handoff.user_id, updated_at: new Date().toISOString()
  }, 'resolution=merge-duplicates,return=minimal');
  return { ownerKey: key, ownerName: name, linked: Boolean(linkKey) };
}
/* Reserva vinda do contrato gerado no CG: bloqueia as datas no calendário
 * do BancoImob (mare_reservas). É o único lugar onde nome do locatário,
 * datas e valor do contrato são guardados — os dados reutilizáveis do
 * proprietário continuam sem locatário/valor/data, como sempre. */
function cleanReserva(input) {
  if (!input || typeof input !== 'object') return null;
  const dateOk = value => {
    const text = String(value || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
    const parsed = new Date(text + 'T00:00:00Z');
    return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text ? null : text;
  };
  const valor = Number(input.valor);
  return {
    data_inicio: dateOk(input.data_inicio),
    data_fim: dateOk(input.data_fim),
    cliente_nome: String(input.cliente_nome || '').trim().replace(/\s+/g, ' ').slice(0, 180) || null,
    valor: Number.isFinite(valor) && valor > 0 ? Math.round(valor * 100) / 100 : null
  };
}
const RESERVA_CANCELADA = /(cancelad|liberad|dispon[ií]vel)/i;
async function saveReservaFromContract(cfg, handoff, rawReserva) {
  const reserva = cleanReserva(rawReserva);
  if (!reserva || !reserva.data_inicio || !reserva.data_fim || reserva.data_fim <= reserva.data_inicio) {
    return { status: 'invalida', warning: 'As datas do contrato estão inválidas, então o calendário não foi bloqueado. Confira entrada e saída e bloqueie manualmente se precisar.' };
  }
  const overlaps = await dbRequest(cfg,
    'mare_reservas?select=id,data_inicio,data_fim,status,cliente_nome&imovel_id=eq.' + encodeURIComponent(handoff.imovel_id) +
    '&data_inicio=lt.' + reserva.data_fim + '&data_fim=gt.' + reserva.data_inicio + '&order=data_inicio.asc');
  const active = (Array.isArray(overlaps) ? overlaps : []).filter(row => !RESERVA_CANCELADA.test(String(row.status || '')));
  const sameClient = row => String(row.cliente_nome || '').trim().toLocaleLowerCase('pt-BR') ===
    String(reserva.cliente_nome || '').trim().toLocaleLowerCase('pt-BR');
  const identical = active.find(row => row.data_inicio === reserva.data_inicio && row.data_fim === reserva.data_fim && sameClient(row));
  if (identical) return { status: 'existente', reservaId: identical.id };
  if (active.length) {
    const first = active[0];
    const br = iso => iso.split('-').reverse().join('/');
    return { status: 'conflito', warning: 'Já existe período bloqueado sobreposto (' + br(first.data_inicio) + ' a ' + br(first.data_fim) +
      (first.cliente_nome ? ', ' + first.cliente_nome : '') + '), então o calendário não foi alterado. Confira se está certo.' };
  }
  const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const observacao = 'Contrato gerado pelo CG em ' + today +
    (reserva.valor ? ' · valor ' + reserva.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '');
  const created = await dbRequest(cfg, 'mare_reservas', 'POST', {
    imovel_id: handoff.imovel_id, user_id: handoff.user_id,
    data_inicio: reserva.data_inicio, data_fim: reserva.data_fim,
    status: 'reservado', cliente_nome: reserva.cliente_nome, observacao
  }, 'return=representation');
  const row = Array.isArray(created) ? created[0] : created;
  /* Disponibilidade mudou: carimba o frescor de preços/datas do imóvel. */
  try {
    await dbRequest(cfg, 'mare_imoveis?id=eq.' + encodeURIComponent(handoff.imovel_id), 'PATCH',
      { precos_datas_atualizado_em: new Date().toISOString() }, 'return=minimal');
  } catch { /* carimbo é best-effort; a reserva já existe */ }
  return { status: 'criada', reservaId: row?.id || null };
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
    /* Mesmo login BI ⇄ BL (mesmo Supabase Auth): quem já está logado num
     * pede um passe de uso único (magiclink token_hash, expira rápido e
     * morre no primeiro uso) e o outro app troca o passe por sessão com
     * verifyOtp. Sem sessão válida, recusa. Nenhum token de sessão viaja. */
    if (req.method === 'POST' && action === 'sso') {
      stage = 'validating session for sso pass';
      const user = await verifyUser(cfg, req.headers.authorization);
      if (!user?.id || !user?.email) return respond(res, 401, { error: 'Entre primeiro para usar o atalho já logado.' });
      const ssoAccess = await checkBancoImobAccess({ base: cfg.base, publicKey: cfg.publicKey, serviceKey: cfg.secret, user });
      if (ssoAccess === null) return respond(res, 503, { error: 'Não consegui confirmar seu acesso agora. Tente de novo em instantes.' });
      if (!ssoAccess) return respond(res, 403, { error: ACCESS_DENIED_MESSAGE });
      const target = String(req.body?.target || '');
      const bases = { bancoimob: 'https://bancoimob-bronca.vercel.app/', bancolead: 'https://bancolead-bronca.vercel.app/' };
      if (!bases[target]) return respond(res, 400, { error: 'Destino inválido.' });
      stage = 'minting one-time sso pass';
      const linkRes = await fetch(cfg.base + '/auth/v1/admin/generate_link', {
        method: 'POST',
        headers: { apikey: cfg.secret, Authorization: 'Bearer ' + cfg.secret, 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'magiclink', email: user.email })
      });
      const linkData = await linkRes.json().catch(() => ({}));
      const tokenHash = linkData?.hashed_token || linkData?.properties?.hashed_token || '';
      if (!linkRes.ok || !tokenHash) return respond(res, 502, { error: 'Não foi possível gerar o passe de entrada.' });
      return respond(res, 200, { url: bases[target] + '?sso=' + encodeURIComponent(tokenHash) });
    }
    if (req.method === 'POST' && action === 'create') {
      stage = 'validating BancoImob session';
      const user = await verifyUser(cfg, req.headers.authorization);
      if (!user?.id) return respond(res, 401, { error: 'Sua sessão expirou. Entre novamente no BancoImob.' });
      const createAccess = await checkBancoImobAccess({ base: cfg.base, publicKey: cfg.publicKey, serviceKey: cfg.secret, user });
      if (createAccess === null) return respond(res, 503, { error: 'Não consegui confirmar seu acesso agora. Tente de novo em instantes.' });
      if (!createAccess) return respond(res, 403, { error: ACCESS_DENIED_MESSAGE });
      const imovelId = String(req.body?.imovelId || '');
      if (!/^[0-9a-f-]{36}$/i.test(imovelId)) return respond(res, 400, { error: 'Imóvel inválido.' });
      stage = 'loading property from BancoImob';
      const homes = await dbRequest(cfg, 'mare_imoveis?select=id,titulo,bairro,cidade,uf,proprietario,capacidade,detalhes&id=eq.' + encodeURIComponent(imovelId) + '&limit=1');
      const home = homes?.[0];
      if (!home) return respond(res, 404, { error: 'Imóvel não encontrado.' });
      const name = String(home.proprietario || '').trim();
      if (!name) return respond(res, 422, { error: 'Cadastre o nome do proprietário no imóvel antes de gerar o contrato.' });
      /* O anúncio pode guardar só o primeiro nome/apelido. Usa o perfil
       * completo apenas quando a correspondência é única; senão mantém o
       * comportamento anterior e não arrisca preencher dados de outra pessoa. */
      const matchedOwner = await resolveOwnerProfile(cfg, name);
      const dates = cleanHandoffDates(req.body?.dates);
      const token = randomBytes(32).toString('hex') + (dates ? '.' + dates.checkin + '.' + dates.checkout : '');
      const key = matchedOwner?.owner_key || ownerKey(name);
      const resolvedName = matchedOwner?.owner_name || name;
      const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
      stage = 'creating temporary contract handoff';
      await dbRequest(cfg, 'mare_contract_handoffs', 'POST', {
        token_hash: tokenHash(token), user_id: user.id, imovel_id: home.id,
        owner_key: key, owner_name: resolvedName, expires_at: expiresAt
      }, 'return=minimal');
      return respond(res, 200, { token, expiresAt });
    }

    /* Nomes dos proprietários para os cartões do Contract Generator.
     * A página do contrato é privada (LGPD): nem os nomes saem sem
     * login do BancoImob ou passe válido vindo dele. */
    if (req.method === 'POST' && action === 'refresh') {
      /* Página do contrato aberta e em uso: renova o passe por mais 20 min.
         Token já vencido não renova — aí volta a pedir login. */
      const token = String(req.body?.token || '');
      const handoff = await getHandoff(cfg, token);
      if (!handoff) return respond(res, 401, { error: 'Sessão expirada.' });
      const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
      await dbRequest(cfg, 'mare_contract_handoffs?id=eq.' + encodeURIComponent(handoff.id), 'PATCH', { expires_at: expiresAt });
      return respond(res, 200, { ok: true, expiresAt });
    }
    if (action === 'owner-names') {
      stage = 'validating owner names access';
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      let allowed = Boolean(body.token && await getHandoff(cfg, String(body.token)));
      /* Entrando pelo Google no CG: accessToken do Supabase (corpo ou
       * Bearer) validado em /auth/v1/user + mesma trava de equipe. */
      const accessToken = String(body.accessToken || body.authAccessToken || '').trim()
        || (String(req.headers.authorization || '').startsWith('Bearer ') ? String(req.headers.authorization).slice(7).trim() : '');
      if (!allowed && accessToken) {
        const user = await verifyUser(cfg, 'Bearer ' + accessToken);
        if (user?.id) {
          const access = await checkBancoImobAccess({ base: cfg.base, publicKey: cfg.publicKey, serviceKey: cfg.secret, userToken: accessToken, user });
          allowed = access === true;
        }
      }
      if (!allowed && req.method === 'POST' && email && password) {
        const authRes = await fetch(cfg.base + '/auth/v1/token?grant_type=password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', apikey: cfg.publicKey },
          body: JSON.stringify({ email, password })
        }).catch(() => null);
        if (authRes && authRes.ok) {
          /* Senha certa não basta: conta de fora da equipe/corretor
           * não vê nem os nomes dos proprietários. */
          const authData = await authRes.json().catch(() => ({}));
          const access = await checkBancoImobAccess({ base: cfg.base, publicKey: cfg.publicKey, serviceKey: cfg.secret, userToken: authData.access_token || '', user: authData.user || { email } });
          allowed = access === true;
        }
      }
      if (!allowed) return respond(res, 401, { error: 'Entre com sua conta do BancoImob para ver os proprietários.' });
      stage = 'loading BancoImob owner names';
      const [profiles, homes] = await Promise.all([
        dbRequest(cfg, 'mare_owner_profiles?select=owner_name&order=owner_name.asc'),
        dbRequest(cfg, 'mare_imoveis?select=proprietario&proprietario=not.is.null')
      ]);
      const names = [...new Set([...(profiles || []), ...(homes || [])]
        .map(r => String(r.owner_name || r.proprietario || '').trim()).filter(Boolean))]
        .sort((a, b) => a.localeCompare(b, 'pt-BR'));
      return respond(res, 200, { owners: names.map(ownerName => ({ ownerName })) });
    }

    const token = String(req.query?.token || req.body?.token || '');
    const handoff = await getHandoff(cfg, token);
    if (!handoff) return respond(res, 401, { error: 'Este encaminhamento expirou. Volte ao BancoImob e abra o contrato novamente.' });

    if (req.method === 'GET' && action === 'load') {
      stage = 'loading property reference for Contract Generator';
      const homes = await dbRequest(cfg, 'mare_imoveis?select=id,titulo,bairro,cidade,uf,capacidade,detalhes,proprietario&id=eq.' + encodeURIComponent(handoff.imovel_id) + '&limit=1');
      const home = homes?.[0];
      if (!home) return respond(res, 404, { error: 'O imóvel não está mais disponível no catálogo.' });
      /* Dados contratuais do proprietário e endereço do imóvel, quando já cadastrados. */
      const [profiles, propertyDetailsRows] = await Promise.all([
        dbRequest(cfg, 'mare_owner_profiles?select=owner_name,details&owner_key=eq.' + encodeURIComponent(handoff.owner_key) + '&limit=1'),
        dbRequest(cfg, 'mare_contract_property_details?select=*&imovel_id=eq.' + encodeURIComponent(handoff.imovel_id) + '&limit=1')
      ]);
      /* Handoff antigo pode apontar para perfil de nome curto e vazio.
       * Se o perfil gravado não tem dados, resolve de novo a partir do
       * proprietário do imóvel (nome curto -> perfil completo com dados). */
      let ownerProfileRow = profiles?.[0] || null;
      if (!hasMeaningfulOwnerDetails(ownerProfileRow?.details)) {
        const resolved = await resolveOwnerProfile(cfg, home.proprietario || handoff.owner_name || '');
        if (resolved && hasMeaningfulOwnerDetails(resolved.details)) ownerProfileRow = resolved;
      }
      /* Cidade e UF são aproveitadas do cadastro do imóvel como fallback.
       * Logradouro, número e CEP só vêm do endereço contratual informado. */
      const savedPropertyDetails = propertyDetailsRows?.[0] || {};
      const propertyDetails = {
        ...savedPropertyDetails,
        bairro: savedPropertyDetails.bairro || home.bairro || '',
        cidade: savedPropertyDetails.cidade || home.cidade || '',
        uf: savedPropertyDetails.uf || home.uf || ''
      };
      /* Dados bancários da imobiliária (registro único). A tabela pode ainda
       * não existir no banco — nesse caso só não pré-preenche, sem quebrar o load. */
      let agencyProfile = null;
      try {
        const agencyRows = await dbRequest(cfg, 'mare_agency_profile?select=details&limit=1');
        agencyProfile = agencyRows?.[0]?.details || null;
      } catch { agencyProfile = null; }
      return respond(res, 200, {
        source: 'BancoImob',
        property: { id: home.id, title: home.titulo || '', bairro: home.bairro || '', capacity: home.capacidade || '', details: home.detalhes || {} },
        ownerName: ownerProfileRow?.owner_name || handoff.owner_name || home.proprietario || '',
        ownerProfile: ownerProfileRow ? normalizeOwnerDetails(ownerProfileRow.details) : null,
        propertyDetails,
        agencyProfile,
        dates: datesFromToken(token)
      });
    }
    if (req.method === 'GET' && action === 'owners') {
      stage = 'loading BancoImob owners';
      const rows = await dbRequest(cfg, 'mare_owner_profiles?select=owner_key,owner_name,details&order=owner_name.asc');
      /* Detalhes vão junto para os cartões de proprietário do Contract
       * Generator pré-preencherem o contrato ao tocar num cartão. Só com
       * token temporário do handoff, nunca público. */
      return respond(res, 200, { owners: (rows || []).map(r => ({ ownerKey: r.owner_key, ownerName: r.owner_name, details: normalizeOwnerDetails(r.details) })) });
    }
    if (req.method === 'POST' && action === 'save-owner') {
      stage = 'saving owner profile from Contract Generator';
      const owner = req.body?.owner || {};
      const linkKey = String(req.body?.linkOwnerKey || '').trim();
      try {
        const saved = await saveOwnerProfile(cfg, handoff, owner, linkKey);
        return respond(res, 200, saved);
      } catch (error) {
        return respond(res, error.message === 'Proprietário não encontrado no BancoImob.' ? 404 : 400, { error: error.message });
      }
    }
    if (req.method === 'POST' && action === 'save-contract') {
      /* Salva os dados reutilizáveis do contrato (locador, endereço
       * contratual do imóvel e dados bancários da imobiliária) — nunca
       * locatário/valor/data nesses dados. Se vier o bloco reserva, bloqueia
       * as datas no calendário (mare_reservas). Falhas parciais viram
       * avisos — o contrato é gerado mesmo assim. */
      stage = 'saving contract data from Contract Generator';
      const warnings = [];
      const saved = { owner: false, propertyDetails: false, agency: false, reserva: false };
      let reservaResult = null;
      let ownerResult = null;
      const owner = req.body?.owner || {};
      const linkKey = String(req.body?.linkOwnerKey || '').trim();
      const hasOwner = Boolean(linkKey) || Boolean(String(owner.name || '').trim());
      if (hasOwner) {
        try {
          ownerResult = await saveOwnerProfile(cfg, handoff, owner, linkKey);
          saved.owner = true;
        } catch (error) {
          warnings.push('Os dados do locador não foram salvos: ' + (error.message || 'erro ao gravar.'));
        }
      }
      /* Endereço contratual do imóvel. Se veio tudo vazio, apaga o registro
       * para não pré-preencher dado velho no próximo contrato. */
      if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'propertyDetails')) {
        try {
          const details = cleanPropertyDetails(req.body.propertyDetails);
          if (Object.keys(details).length) {
            await dbRequest(cfg, 'mare_contract_property_details', 'POST', {
              imovel_id: handoff.imovel_id, ...details, updated_by: handoff.user_id, updated_at: new Date().toISOString()
            }, 'resolution=merge-duplicates,return=minimal');
          } else {
            await dbRequest(cfg, 'mare_contract_property_details?imovel_id=eq.' + encodeURIComponent(handoff.imovel_id), 'DELETE');
          }
          saved.propertyDetails = true;
        } catch (error) {
          warnings.push('O endereço contratual do imóvel não foi salvo: ' + (error.message || 'erro ao gravar.'));
        }
      }
      /* Dados bancários da imobiliária (registro único, mesclado com o salvo). */
      if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'agency')) {
        try {
          const agency = cleanAgencyDetails(req.body.agency);
          if (Object.keys(agency).length) {
            const existing = await dbRequest(cfg, 'mare_agency_profile?select=details&limit=1').catch(() => null);
            const merged = { ...((existing?.[0]?.details) || {}), ...agency };
            await dbRequest(cfg, 'mare_agency_profile', 'POST', {
              id: 'imobiliaria', details: merged, updated_by: handoff.user_id, updated_at: new Date().toISOString()
            }, 'resolution=merge-duplicates,return=minimal');
            saved.agency = true;
          }
        } catch (error) {
          warnings.push('Os dados bancários da imobiliária não foram salvos: ' + (error.message || 'erro ao gravar.'));
        }
      }
      /* Bloqueio do calendário a partir do contrato gerado. */
      if (req.body && Object.prototype.hasOwnProperty.call(req.body, 'reserva') && req.body.reserva) {
        try {
          reservaResult = await saveReservaFromContract(cfg, handoff, req.body.reserva);
          saved.reserva = reservaResult.status === 'criada' || reservaResult.status === 'existente';
          if (reservaResult.warning) warnings.push(reservaResult.warning);
        } catch (error) {
          reservaResult = { status: 'erro' };
          warnings.push('As datas do contrato não foram bloqueadas no calendário: ' + (error.message || 'erro ao gravar.'));
        }
      }
      return respond(res, 200, { ownerKey: ownerResult?.ownerKey || null, ownerName: ownerResult?.ownerName || null, linked: Boolean(ownerResult?.linked), saved, reserva: reservaResult, warnings });
    }

    return respond(res, 400, { error: 'Ação inválida.' });
  } catch (error) {
    // Registra a etapa da falha sem expor chaves ou tokens no log.
    console.error('[BancoImob contract handoff]', stage, error?.message || error);
    return respond(res, 500, { error: 'Falha ao ' + stage + '. ' + (error.message || 'Erro interno ao processar o contrato.'), stage });
  }
}
