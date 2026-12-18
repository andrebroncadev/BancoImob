/* Login do Contract Generator: confirma e-mail e senha do BancoImob.
   A página do contrato preenchido é privada (dados pessoais, LGPD);
   sem login válido do BancoImob, nada abre. */
import { checkBancoImobAccess, ACCESS_DENIED_MESSAGE } from './_access.js';

const ALLOWED_ORIGINS = new Set([
  'https://contrato-generator-bronca.vercel.app',
  'https://contrato-generator-ashy.vercel.app',
  'https://bancoimob-bronca.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Método não permitido.' });

  const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!email || !password) return res.status(401).json({ error: 'Informe e-mail e senha do BancoImob.' });

  const base = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  if (!base || !key) return res.status(503).json({ error: 'Login não configurado no servidor.' });

  const authRes = await fetch(base + '/auth/v1/token?grant_type=password', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: key },
    body: JSON.stringify({ email, password })
  }).catch(() => null);
  if (!authRes || !authRes.ok) {
    return res.status(401).json({ error: 'E-mail ou senha não conferem. Use o mesmo login do BancoImob.' });
  }
  /* Trava: só equipe ou corretor criado pelo admin abre o CG. */
  const authData = await authRes.json().catch(() => ({}));
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  const access = await checkBancoImobAccess({ base, publicKey: key, serviceKey, userToken: authData.access_token || '', user: authData.user || { email } });
  if (access === null) return res.status(503).json({ error: 'Não consegui confirmar seu acesso agora. Tente de novo em instantes.' });
  if (!access) return res.status(403).json({ error: ACCESS_DENIED_MESSAGE });
  return res.status(200).json({ ok: true, email });
}
