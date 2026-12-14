/* API de handoff: autentica o corretor e emite um token temporário para o Contract Generator. */
import { randomBytes, createHash, createHmac, timingSafeEqual } from 'node:crypto';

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
function tokenHash(token) {
  return createHash('sha256').update(String(token || '')).digest('hex');
}
function validIsoDate(value) {
  const text = String(value || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const parsed = new Date(text + 'T00:00:00Z');
  return Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== text ? null : text;
}
function createReservationGrant(cfg, token, userId, homeId, start, end, reservationId) {
  const payload = Buffer.from(JSON.stringify({
    token_hash: tokenHash(token), user_id: userId, imovel_id: homeId,
    data_inicio: start, data_fim: end, reservation_id: reservationId,
    approved: true, exp: Date.now() + 20 * 60 * 1000
  })).toString('base64url');
  const signature = createHmac('sha256', cfg.secret).update(payload).digest('base64url');
  return payload + '.' + signature;
}
function verifyReservationGrant(cfg, grant, handoff, reserva) {
  const parts = String(grant || '').split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const expected = createHmac('sha256', cfg.secret).update(parts[0]).digest('base64url');
  const suppliedBytes = Buffer.from(parts[1]);
  const expectedBytes = Buffer.from(expected);
  if (suppliedBytes.length !== expectedBytes.length || !timingSafeEqual(suppliedBytes, expectedBytes)) return null;
  try {
    const payload = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    const validId = /^[0-9a-f-]{36}$/i.test(String(payload.reservation_id || ''));
    return validId && payload.approved === true && Number(payload.exp) > Date.now() &&
      payload.token_hash === handoff.token_hash && payload.user_id === handoff.user_id &&
      payload.imovel_id === handoff.imovel_id &&
      payload.data_inicio === reserva.data_inicio && payload.data_fim === reserva.data_fim
      ? payload : null;
  } catch { return null; }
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
  } else {
    name = String(owner.name || '').trim();
    if (!name) throw new Error('Informe o nome do proprietário.');
    key = ownerKey(name);
    details = normalizeOwnerDetails(owner);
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
async function saveReservaFromContract(cfg, handoff, rawReserva, reservationId) {
  const reserva = cleanReserva(rawReserva);
  if (!reserva || !reserva.data_inicio || !reserva.data_fim || reserva.data_fim <= reserva.data_inicio) {
    return { status: 'invalida', warning: 'As datas do contrato estão inválidas. O bloqueio confirmado anteriormente permanece no calendário.' };
  }
  const rows = await dbRequest(cfg,
    'mare_reservas?select=id,data_inicio,data_fim,status,cliente_nome&imovel_id=eq.' + encodeURIComponent(handoff.imovel_id) +
    '&user_id=eq.' + encodeURIComponent(handoff.user_id) +
    '&id=eq.' + encodeURIComponent(reservationId) + '&limit=1');
  const existing = rows?.[0];
  if (!existing || existing.data_inicio !== reserva.data_inicio || existing.data_fim !== reserva.data_fim) {
    return { status: 'nao_encontrada', warning: 'O bloqueio confirmado no BancoImob não corresponde mais às datas do contrato. Nenhuma outra data foi bloqueada.' };
  }
  if (RESERVA_CANCELADA.test(String(existing.status || ''))) {
    return { status: 'liberada', warning: 'O bloqueio já foi liberado no BancoImob. O contrato foi gerado sem reativar as datas.' };
  }
  const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
  const observacao = 'Bloqueio confirmado no BancoImob · contrato gerado pelo CG em ' + today +
    (reserva.valor ? ' · valor ' + reserva.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '');
  await dbRequest(cfg, 'mare_reservas?id=eq.' + encodeURIComponent(reservationId), 'PATCH', {
    cliente_nome: reserva.cliente_nome, observacao
  }, 'return=minimal');
  try {
    await dbRequest(cfg, 'mare_imoveis?id=eq.' + encodeURIComponent(handoff.imovel_id), 'PATCH',
      { precos_datas_atualizado_em: new Date().toISOString() }, 'return=minimal');
  } catch { /* carimbo é best-effort; o bloqueio já existe */ }
  return { status: 'atualizada', reservaId: reservationId };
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
      const checkin = validIsoDate(req.body?.checkin);
      const checkout = validIsoDate(req.body?.checkout);
      if (!checkin || !checkout || checkout <= checkin) return respond(res, 400, { error: 'Informe check-in e check-out válidos antes de gerar o contrato.' });
      const blockReservation = req.body?.blockReservation === true;
      stage = 'loading property from BancoImob';
      const homes = await dbRequest(cfg, 'mare_imoveis?select=id,titulo,bairro,cidade,uf,proprietario,capacidade,detalhes&id=eq.' + encodeURIComponent(imovelId) + '&limit=1');
      const home = homes?.[0];
      if (!home) return respond(res, 404, { error: 'Imóvel não encontrado.' });
      const name = String(home.proprietario || '').trim();
      if (!name) return respond(res, 422, { error: 'Cadastre o nome do proprietário no imóvel antes de gerar o contrato.' });
      const overlaps = await dbRequest(cfg,
        'mare_reservas?select=id,data_inicio,data_fim,status,cliente_nome&imovel_id=eq.' + encodeURIComponent(imovelId) +
        '&data_inicio=lt.' + checkout + '&data_fim=gt.' + checkin + '&order=data_inicio.asc');
      const activeOverlaps = (Array.isArray(overlaps) ? overlaps : []).filter(row => !RESERVA_CANCELADA.test(String(row.status || '')));
      if (blockReservation && activeOverlaps.length) {
        const first = activeOverlaps[0];
        const br = iso => String(iso || '').split('-').reverse().join('/');
        return respond(res, 409, { error: 'O período ' + br(checkin) + ' a ' + br(checkout) +
          ' conflita com uma data já ocupada (' + br(first.data_inicio) + ' a ' + br(first.data_fim) +
          (first.cliente_nome ? ', ' + first.cliente_nome : '') + '). Atualize as datas ou libere o bloqueio no calendário antes de confirmar.' });
      }
      /* O anúncio pode guardar só o primeiro nome/apelido. Usa o perfil
       * completo apenas quando a correspondência é única; senão mantém o
       * comportamento anterior e não arrisca preencher dados de outra pessoa. */
      const matchedOwner = await resolveOwnerProfile(cfg, name);
      const token = randomBytes(32).toString('hex');
      const key = matchedOwner?.owner_key || ownerKey(name);
      const resolvedName = matchedOwner?.owner_name || name;
      const expiresAt = new Date(Date.now() + 20 * 60 * 1000).toISOString();
      stage = 'creating temporary contract handoff';
      const tokenDigest = tokenHash(token);
      await dbRequest(cfg, 'mare_contract_handoffs', 'POST', {
        token_hash: tokenDigest, user_id: user.id, imovel_id: home.id,
        owner_key: key, owner_name: resolvedName, expires_at: expiresAt
      }, 'return=minimal');
      let reservationGrant = null, reservationId = null;
      if (blockReservation) {
        stage = 'confirming calendar reservation';
        const today = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
        const created = await dbRequest(cfg, 'mare_reservas', 'POST', {
          imovel_id: home.id, user_id: user.id,
          data_inicio: checkin, data_fim: checkout,
          status: 'reservado', cliente_nome: null,
          observacao: 'Bloqueio confirmado no BancoImob antes da geração do contrato em ' + today
        }, 'return=representation');
        const row = Array.isArray(created) ? created[0] : created;
        if (!row?.id) throw new Error('O BancoImob não confirmou o bloqueio no calendário. O Gerador de Contratos não foi aberto.');
        reservationId = row.id;
        reservationGrant = createReservationGrant(cfg, token, user.id, home.id, checkin, checkout, reservationId);
        try {
          await dbRequest(cfg, 'mare_imoveis?id=eq.' + encodeURIComponent(home.id), 'PATCH',
            { precos_datas_atualizado_em: new Date().toISOString() }, 'return=minimal');
        } catch { /* o bloqueio já foi gravado; carimbo é best-effort */ }
      }
      return respond(res, 200, {
        token, expiresAt, checkin, checkout, reservationGrant, reservationId,
        availability: { available: activeOverlaps.length === 0, conflicts: activeOverlaps.length },
        reservationStatus: blockReservation ? 'reservado' : 'nao_bloqueado'
      });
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
        agencyProfile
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
        const reserva = cleanReserva(req.body.reserva);
        const grant = reserva && verifyReservationGrant(cfg, req.body.reservationGrant, handoff, reserva);
        if (!grant) {
          reservaResult = { status: 'nao_autorizada' };
          warnings.push('O bloqueio confirmado no BancoImob permanece no período original. As datas diferentes do contrato não alteraram o calendário.');
        } else {
          try {
            reservaResult = await saveReservaFromContract(cfg, handoff, reserva, grant.reservation_id);
            saved.reserva = reservaResult.status === 'atualizada';
            if (reservaResult.warning) warnings.push(reservaResult.warning);
          } catch (error) {
            reservaResult = { status: 'erro' };
            warnings.push('O bloqueio confirmado permanece no calendário, mas os dados do contrato não foram associados a ele: ' + (error.message || 'erro ao gravar.'));
          }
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
