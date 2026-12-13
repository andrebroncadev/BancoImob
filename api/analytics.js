/* BancoImob — leitura do controle de acesso dos anúncios (só admin).
 * Mesmo padrão de api/owner-profile.js: sessão do Supabase conferida,
 * acesso restrito ao administrador, leitura via service_role porque a
 * tabela mare_anuncio_eventos é fechada por RLS (nunca pública).
 * Agrega no servidor os últimos 30 dias; o painel só exibe. */

const ALLOWED_ORIGINS = new Set([
  'https://bancoimob-bronca.vercel.app',
  'https://bancoimob-git-main-bronca.vercel.app',
  'http://localhost:5173',
  'http://127.0.0.1:5173'
]);
const ADMIN_EMAIL = 'andrebronca60@gmail.com';
const DAY_MS = 86400000;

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
async function verifyUser(cfg, authorization) {
  if (!authorization?.startsWith('Bearer ')) return null;
  const response = await fetch(cfg.base + '/auth/v1/user', {
    headers: { apikey: cfg.publicKey, Authorization: authorization }
  });
  if (!response.ok) return null;
  return response.json();
}
/* Início do dia em America/Sao_Paulo (UTC-3, sem horário de verão). */
function startOfDaySaoPaulo(now) {
  const shifted = new Date(now.getTime() - 3 * 3600000);
  shifted.setUTCHours(0, 0, 0, 0);
  return shifted.getTime() + 3 * 3600000;
}
function emptyStats() {
  return {
    acessos: 0, visitantes: 0, tempoMedioSeg: null, rolagemMedia: null,
    fotosMedia: null, galeria: 0, whatsapp: 0,
    origens: {}, aparelhos: {}
  };
}
function summarize(events, fromMs) {
  const rows = events.filter(e => new Date(e.created_at).getTime() >= fromMs);
  const stats = emptyStats();
  const visitors = new Set();
  const sessions = new Map();
  for (const e of rows) {
    if (e.event_type === 'pageview') {
      stats.acessos += 1;
      visitors.add(e.visitor_id);
      const origem = e.origem || 'direto';
      stats.origens[origem] = (stats.origens[origem] || 0) + 1;
      if (e.device_type) stats.aparelhos[e.device_type] = (stats.aparelhos[e.device_type] || 0) + 1;
    }
    if (e.event_type === 'gallery_open') stats.galeria += 1;
    if (e.event_type === 'whatsapp_click') stats.whatsapp += 1;
    const key = e.session_id;
    const s = sessions.get(key) || { duration: 0, scroll: 0, photo: 0, hasEngagement: false };
    if (e.event_type === 'engagement' || e.event_type === 'whatsapp_click' || e.event_type === 'gallery_open') {
      s.hasEngagement = true;
      s.duration = Math.max(s.duration, Number(e.duration_seconds) || 0);
      s.scroll = Math.max(s.scroll, Number(e.scroll_pct) || 0);
      s.photo = Math.max(s.photo, Number(e.max_photo_index) || 0);
    }
    sessions.set(key, s);
  }
  stats.visitantes = visitors.size;
  const engaged = [...sessions.values()].filter(s => s.hasEngagement);
  if (engaged.length) {
    stats.tempoMedioSeg = Math.round(engaged.reduce((a, s) => a + s.duration, 0) / engaged.length);
    stats.rolagemMedia = Math.round(engaged.reduce((a, s) => a + s.scroll, 0) / engaged.length);
    stats.fotosMedia = Math.round(engaged.reduce((a, s) => a + s.photo, 0) / engaged.length * 10) / 10;
  }
  return stats;
}
function recentVisitors(events, limit) {
  const byVisitor = new Map();
  const sorted = [...events].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  for (const e of sorted) {
    let v = byVisitor.get(e.visitor_id);
    if (!v) {
      v = {
        visitor_id: e.visitor_id,
        nome: null, ultimoAcesso: e.created_at, visitas: 0,
        tempoSeg: 0, rolagem: 0, fotos: 0, fotoTotal: 0, secoes: [],
        origem: e.origem || 'direto', aparelho: e.device_type || null,
        navegador: e.browser || null, sistema: e.os || null, whatsapp: false,
        _sessions: new Set(), _ultimaSessao: e.session_id
      };
      byVisitor.set(e.visitor_id, v);
    }
    if (!v.nome && e.visitor_name) v.nome = e.visitor_name;
    if (!v.aparelho && e.device_type) v.aparelho = e.device_type;
    if (!v.navegador && e.browser) v.navegador = e.browser;
    if (!v.sistema && e.os) v.sistema = e.os;
    if (e.event_type === 'pageview') { v.visitas += 1; v._sessions.add(e.session_id); }
    if (e.session_id === v._ultimaSessao) {
      v.tempoSeg = Math.max(v.tempoSeg, Number(e.duration_seconds) || 0);
      v.rolagem = Math.max(v.rolagem, Number(e.scroll_pct) || 0);
      v.fotos = Math.max(v.fotos, Number(e.max_photo_index) || 0);
      v.fotoTotal = Math.max(v.fotoTotal, Number(e.photo_total) || 0);
      if (Array.isArray(e.sections)) v.secoes = [...new Set([...v.secoes, ...e.sections])];
      if (e.event_type === 'whatsapp_click') v.whatsapp = true;
    }
  }
  return [...byVisitor.values()]
    .sort((a, b) => new Date(b.ultimoAcesso) - new Date(a.ultimoAcesso))
    .slice(0, limit)
    .map(({ _sessions, _ultimaSessao, ...v }) => v);
}

export default async function handler(req, res) {
  const origin = req.headers.origin || '';
  if (ALLOWED_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'GET') return respond(res, 405, { error: 'Método não permitido.' });

  let cfg;
  try { cfg = config(); }
  catch (error) { return respond(res, 503, { error: error.message }); }

  try {
    const user = await verifyUser(cfg, req.headers.authorization);
    if (!user?.id) return respond(res, 401, { error: 'Sua sessão expirou. Entre novamente no BancoImob.' });
    if (String(user.email || '').toLowerCase() !== ADMIN_EMAIL) {
      return respond(res, 403, { error: 'Somente o administrador pode ver os acessos aos anúncios.' });
    }

    const now = new Date();
    const since = new Date(now.getTime() - 30 * DAY_MS).toISOString();
    const select = 'imovel_id,visitor_id,session_id,event_type,visitor_name,duration_seconds,scroll_pct,sections,max_photo_index,photo_total,origem,device_type,browser,os,created_at';
    const url = cfg.base + '/rest/v1/mare_anuncio_eventos?select=' + select +
      '&created_at=gte.' + encodeURIComponent(since) + '&order=created_at.desc&limit=20000';
    const response = await fetch(url, {
      headers: { apikey: cfg.secret, Authorization: 'Bearer ' + cfg.secret }
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const missing = response.status === 404 || /mare_anuncio_eventos|PGRST205|42P01|does not exist|schema cache/i.test(detail);
      if (missing) {
        return respond(res, 200, { pendingMigration: true, imoveis: {}, geral: null, visitantesRecentes: {} });
      }
      console.error('[BancoImob analytics] HTTP ' + response.status, detail.slice(0, 300));
      return respond(res, 500, { error: 'Não foi possível carregar os acessos.' });
    }
    const events = await response.json();
    const rows = Array.isArray(events) ? events : [];
    const todayStart = startOfDaySaoPaulo(now);
    const periods = { hoje: todayStart, '7d': now.getTime() - 7 * DAY_MS, '30d': now.getTime() - 30 * DAY_MS };

    const byHome = new Map();
    for (const e of rows) {
      if (!byHome.has(e.imovel_id)) byHome.set(e.imovel_id, []);
      byHome.get(e.imovel_id).push(e);
    }
    const imoveis = {};
    const visitantesRecentes = {};
    for (const [id, homeEvents] of byHome) {
      imoveis[id] = {
        hoje: summarize(homeEvents, periods.hoje),
        '7d': summarize(homeEvents, periods['7d']),
        '30d': summarize(homeEvents, periods['30d'])
      };
      visitantesRecentes[id] = recentVisitors(homeEvents, 30);
    }
    const geral = {
      hoje: summarize(rows, periods.hoje),
      '7d': summarize(rows, periods['7d']),
      '30d': summarize(rows, periods['30d'])
    };
    return respond(res, 200, { pendingMigration: false, geral, imoveis, visitantesRecentes, atualizadoEm: now.toISOString() });
  } catch (error) {
    console.error('[BancoImob analytics]', error?.message || error);
    return respond(res, 500, { error: 'Não foi possível carregar os acessos.' });
  }
}
