/* Envio de contrato para assinatura na Clicksign.
 * O token da API fica só no servidor (CLICKSIGN_ACCESS_TOKEN na Vercel),
 * nunca na página do Contract Generator. */
const ALLOWED_ORIGINS = new Set([
  'https://contrato-generator-bronca.vercel.app',
  'https://contrato-generator-ashy.vercel.app',
  'https://bancoimob-bronca.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);
import { createHash } from 'node:crypto';
import { checkBancoImobAccess, ACCESS_DENIED_MESSAGE } from './_access.js';

const SIGN_AS = new Set(['lessor', 'lessee', 'broker', 'witness']);

async function clicksign(path, token, body) {
  const base = process.env.CLICKSIGN_API_BASE || 'https://app.clicksign.com';
  const response = await fetch(base + '/api/v1' + path + '?access_token=' + encodeURIComponent(token), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.errors?.join('; ') || data?.error || ('HTTP ' + response.status);
    throw new Error('Clicksign: ' + detail);
  }
  return data;
}

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });

  const token = process.env.CLICKSIGN_ACCESS_TOKEN || '';
  if (!token) {
    return res.status(503).json({ error: 'A integração com a Clicksign ainda não foi ativada no servidor (falta o token da API).' });
  }
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  /* Só quem tem conta no BancoImob envia: confirma e-mail e senha no Supabase
     antes de gastar qualquer documento da Clicksign. */
  const authEmail = String(body.authEmail || '').trim().toLowerCase();
  const authPassword = String(body.authPassword || '');
  const handoffToken = String(body.handoffToken || '');
  /* Entrando pelo Google no CG: accessToken do Supabase (corpo ou Bearer). */
  const accessToken = String(body.accessToken || body.authAccessToken || '').trim()
    || (String(req.headers.authorization || '').startsWith('Bearer ') ? String(req.headers.authorization).slice(7).trim() : '');
  if (!handoffToken && !accessToken && (!authEmail || !authPassword)) {
    return res.status(401).json({ error: 'Confirme seu login do BancoImob para enviar para assinatura.' });
  }
  const supaBase = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const supaKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  if (!supaBase || !supaKey) {
    return res.status(503).json({ error: 'Login do BancoImob não configurado no servidor.' });
  }
  if (handoffToken) {
    /* Vindo do BancoImob já logado: o token temporário do handoff vale como
       confirmação, sem pedir a senha de novo. */
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
    if (!serviceKey) return res.status(503).json({ error: 'Login do BancoImob não configurado no servidor.' });
    const hash = createHash('sha256').update(handoffToken).digest('hex');
    const rowsRes = await fetch(supaBase + '/rest/v1/mare_contract_handoffs?select=id&token_hash=eq.'
      + encodeURIComponent(hash) + '&expires_at=gt.' + encodeURIComponent(new Date().toISOString()) + '&limit=1', {
      headers: { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey }
    }).catch(() => null);
    const rows = rowsRes && rowsRes.ok ? await rowsRes.json().catch(() => []) : [];
    if (!rows.length) {
      return res.status(401).json({ error: 'A sessão vinda do BancoImob expirou. Volte ao BancoImob e abra o contrato de novo, ou entre com e-mail e senha.' });
    }
  } else if (accessToken) {
    const userRes = await fetch(supaBase + '/auth/v1/user', {
      headers: { apikey: supaKey, Authorization: 'Bearer ' + accessToken }
    }).catch(() => null);
    if (!userRes || !userRes.ok) {
      return res.status(401).json({ error: 'Sua sessão expirou. Entre novamente para enviar para assinatura.' });
    }
    const user = await userRes.json().catch(() => ({}));
    const access = await checkBancoImobAccess({
      base: supaBase, publicKey: supaKey,
      serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '',
      userToken: accessToken, user
    });
    if (access === null) return res.status(503).json({ error: 'Não consegui confirmar seu acesso agora. Tente de novo em instantes.' });
    if (!access) return res.status(403).json({ error: ACCESS_DENIED_MESSAGE });
  } else {
    const authRes = await fetch(supaBase + '/auth/v1/token?grant_type=password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: supaKey },
      body: JSON.stringify({ email: authEmail, password: authPassword })
    }).catch(() => null);
    if (!authRes || !authRes.ok) {
      return res.status(401).json({ error: 'E-mail ou senha do BancoImob não conferem. Confira e tente de novo.' });
    }
    /* Trava: só equipe ou corretor criado pelo admin gasta documento
     * da Clicksign. (O caminho com handoffToken já nasce de sessão
     * barrada na criação do passe, em contract-handoff.) */
    const authData = await authRes.json().catch(() => ({}));
    const access = await checkBancoImobAccess({
      base: supaBase, publicKey: supaKey,
      serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '',
      userToken: authData.access_token || '', user: authData.user || { email: authEmail }
    });
    if (access === null) return res.status(503).json({ error: 'Não consegui confirmar seu acesso agora. Tente de novo em instantes.' });
    if (!access) return res.status(403).json({ error: ACCESS_DENIED_MESSAGE });
  }
  const filename = String(body.filename || 'Contrato de locação.pdf').slice(0, 160);
  const contentBase64 = String(body.contentBase64 || '');
  const signers = Array.isArray(body.signers) ? body.signers.slice(0, 20) : [];
  if (!contentBase64 || contentBase64.length > 14_000_000) {
    return res.status(400).json({ error: 'Documento inválido ou grande demais.' });
  }
  const cleanSigners = signers.map(s => ({
    name: String(s?.name || '').trim().slice(0, 120),
    channel: s?.channel === 'whatsapp' ? 'whatsapp' : 'email',
    contact: String(s?.contact || '').trim().slice(0, 160),
    type: SIGN_AS.has(s?.type) ? s.type : 'witness'
  })).filter(s => s.name && s.contact);
  if (!cleanSigners.length) {
    return res.status(400).json({ error: 'Nenhum signatário com nome e contato.' });
  }

  try {
    const doc = await clicksign('/documents', token, {
      document: {
        path: '/' + filename.replace(/[^\wÀ-ÿ .()-]/g, ''),
        content_base64: contentBase64,
        deadline_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
        auto_close: true,
        locale: 'pt-BR'
      }
    });
    const documentKey = doc?.document?.key;
    if (!documentKey) throw new Error('A Clicksign não retornou o documento criado.');

    const results = [];
    for (const signer of cleanSigners) {
      const digits = signer.contact.replace(/\D/g, '');
      const phone = digits.startsWith('55') ? '+' + digits : '+55' + digits;
      const created = await clicksign('/signers', token, {
        signer: signer.channel === 'whatsapp'
          ? { name: signer.name, phone_number: phone, auths: ['whatsapp'], communicate_events: { signature_request: 'whatsapp', signature_reminder: 'whatsapp', document_signed: 'whatsapp' } }
          : { name: signer.name, email: signer.contact, auths: ['email'] }
      });
      const signerKey = created?.signer?.key;
      if (!signerKey) throw new Error('A Clicksign não retornou o signatário ' + signer.name + '.');
      const list = await clicksign('/lists', token, {
        list: { document_key: documentKey, signer_key: signerKey, sign_as: signer.type }
      });
      const requestKey = list?.list?.request_signature_key;
      await clicksign('/notifications', token, {
        request_signature_key: requestKey,
        message: 'Olá, ' + signer.name.split(' ')[0] + '! Seu contrato de locação está pronto para assinatura.'
      }).catch(() => null);
      results.push({
        name: signer.name,
        url: requestKey ? 'https://app.clicksign.com/sign/' + requestKey : ''
      });
    }
    return res.status(200).json({ ok: true, documentKey, signers: results });
  } catch (error) {
    console.error('[BancoImob clicksign]', error?.message || error);
    return res.status(502).json({ error: error?.message || 'Falha ao enviar para a Clicksign.' });
  }
}
