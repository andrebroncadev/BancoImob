const clean = (value, max = 200) => String(value ?? '').trim().slice(0, max);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'POST'].includes(req.method)) return res.status(405).json({ error: 'Método não permitido.' });

  const url = String(process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').replace(/\/$/, '');
  const publishableKey = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_PUBLISHABLE_KEY || '';
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!url || !publishableKey) return res.status(503).json({ error: 'Supabase não está configurado.' });
  if (!token) return res.status(401).json({ error: 'Entre novamente.' });

  try {
    const verified = await fetch(url + '/auth/v1/user', {
      headers: { apikey: publishableKey, Authorization: 'Bearer ' + token }
    });
    if (!verified.ok) return res.status(401).json({ error: 'Sessão inválida ou expirada.' });
    const currentUser = await verified.json();
    if (String(currentUser.email || '').toLowerCase() !== 'andrebronca60@gmail.com') {
      return res.status(403).json({ error: 'Somente o administrador pode gerenciar acessos.' });
    }
    if (!serviceKey) return res.status(503).json({ error: 'Configure SUPABASE_SERVICE_ROLE_KEY na Vercel para habilitar o gerenciamento de usuários.' });

    const adminHeaders = { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, 'Content-Type': 'application/json' };
    if (req.method === 'GET') {
      const response = await fetch(url + '/auth/v1/admin/users?page=1&per_page=100', { headers: adminHeaders });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return res.status(502).json({ error: 'Não foi possível consultar os usuários.' });
      const users = (result.users || []).map(user => ({
        id: user.id,
        email: user.email,
        name: clean(user.user_metadata?.full_name || user.user_metadata?.name || ''),
        created_at: user.created_at,
        last_sign_in_at: user.last_sign_in_at,
        role: String(user.email || '').toLowerCase() === 'andrebronca60@gmail.com' ? 'Administrador' : 'Consulta'
      }));
      return res.status(200).json({ users });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const name = clean(body.name, 100);
    const email = clean(body.email, 254).toLowerCase();
    const password = String(body.password || '');
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Informe nome e e-mail válidos.' });
    if (email === 'andrebronca60@gmail.com') return res.status(400).json({ error: 'Este e-mail já é reservado ao administrador.' });
    if (password.length < 10 || password.length > 128) return res.status(400).json({ error: 'A senha inicial deve ter entre 10 e 128 caracteres.' });

    const response = await fetch(url + '/auth/v1/admin/users', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: name },
        app_metadata: { bancoimob_role: 'viewer' }
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message = String(result.msg || result.message || result.error_description || '');
      return res.status(response.status === 422 ? 409 : 400).json({
        error: /already|registered|exists/i.test(message) ? 'Este e-mail já possui uma conta.' : 'Não foi possível criar a conta. Confira os dados e tente novamente.'
      });
    }
    return res.status(201).json({ user: { id: result.id, email: result.email, name, role: 'Consulta' } });
  } catch (error) {
    console.error('[BancoImob team users]', error?.message || error);
    return res.status(502).json({ error: 'Falha ao acessar o serviço de autenticação.' });
  }
}
