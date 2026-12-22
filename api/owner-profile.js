/* ==========================================================================
 * api/owner-profile.js — endpoints de ADMINISTRAÇÃO (2 em 1 arquivo)
 *
 * Mapa de rotas (URLs externas inalteradas):
 *   GET/POST /api/owner-profile  -> seção "owner-profile" (rota nativa;
 *                                   inclui ?action=list, ?action=save,
 *                                   ?action=analytics,
 *                                   ?action=analytics-badge e
 *                                   ?action=analytics-groups[-save] da
 *                                   inteligência do anúncio)
 *   GET/POST /api/team-users     -> seção "team-users" (rewrite em
 *                                   vercel.json para
 *                                   /api/owner-profile?__route=team-users)
 *
 * Consolidação de 2026-12-13 para liberar vagas no limite de 12 funções
 * serverless do plano Hobby da Vercel, sem mudar comportamento. Cada seção
 * abaixo é o arquivo original correspondente, isolado no seu próprio escopo.
 * Para mexer num endpoint, edite só a seção dele.
 * ========================================================================== */
import { brokerMessage } from './_engagement.js';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { checkBancoImobAccess, ACCESS_DENIED_MESSAGE } from './_access.js';

/* ==========================================================================
 * SEÇÃO: owner-profile — proprietários + analytics
 * Rota: GET/POST /api/owner-profile
 * Código original preservado abaixo, isolado nesta seção.
 * ========================================================================== */
const handleOwnerProfile = (() => {
/* API de perfis contratuais de proprietários: leitura e gravação de mare_owner_profiles.
 * A tabela só permite service_role (RLS) — o front nunca a toca direto; tudo passa por aqui,
 * com a sessão do Supabase conferida e o acesso restrito ao administrador do BancoImob. */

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
  /* WhatsApp do proprietário é um token (baú trancado): guarda e transfere
   * exatamente como foi digitado, sem interpretar, normalizar ou reformatar.
   * Só aparece logado, na tela de Proprietários; nunca vai para anúncio,
   * CG ou lista de nomes. Campo vazio remove o token. */
  if (typeof input.whatsapp === 'string' && input.whatsapp !== '') out.whatsapp = input.whatsapp;
  return out;
}


/* Controle de acesso dos anúncios (leitura, só admin): consolidado nesta
 * função pelo limite de 12 funções serverless do plano Hobby.
 * Agrega no servidor os últimos 30 dias; o painel só exibe. */
const DAY_MS = 86400000;

function startOfDaySaoPaulo(now) {
  const shifted = new Date(now.getTime() - 3 * 3600000);
  shifted.setUTCHours(0, 0, 0, 0);
  return shifted.getTime() + 3 * 3600000;
}
const CLICK_TYPES = ['share_click', 'expand_click', 'location_click', 'gallery_open', 'counter_click', 'slider_open', 'slider_nav', 'room_click', 'like_click', 'dislike_click', 'reaction_remove', 'reserve_click', 'phone_click', 'contact_click', 'availability_click', 'amenity_click'];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function emptyStats() {
  return {
    acessos: 0, visitantes: 0, retornos: 0, tempoMedioSeg: null, rolagemMedia: null,
    fotosMedia: null, fotosVisualizadas: 0, galeria: 0,
    cliques: Object.fromEntries(CLICK_TYPES.map(type => [type, 0])),
    origens: {}, aparelhos: {}
  };
}
function summarize(events, fromMs) {
  const rows = events.filter(e => new Date(e.created_at).getTime() >= fromMs);
  const stats = emptyStats();
  const visitors = new Set();
  const sessions = new Map();
  /* Primeira sessão conhecida de cada visitante neste imóvel (janela de
   * 30 dias): pageview em outra sessão conta como retorno. */
  const firstSessionByVisitorHome = new Map();
  const pageviewsAsc = events
    .filter(e => e.event_type === 'pageview')
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  for (const e of pageviewsAsc) {
    const key = e.imovel_id + '|' + e.visitor_id;
    if (!firstSessionByVisitorHome.has(key)) firstSessionByVisitorHome.set(key, e.session_id);
  }
  for (const e of rows) {
    if (e.event_type === 'pageview') {
      stats.acessos += 1;
      visitors.add(e.visitor_id);
      if (firstSessionByVisitorHome.get(e.imovel_id + '|' + e.visitor_id) !== e.session_id) stats.retornos += 1;
      const origem = e.origem || 'direto';
      stats.origens[origem] = (stats.origens[origem] || 0) + 1;
      if (e.device_type) stats.aparelhos[e.device_type] = (stats.aparelhos[e.device_type] || 0) + 1;
    }
    if (CLICK_TYPES.includes(e.event_type)) stats.cliques[e.event_type] += 1;
    if (e.event_type === 'gallery_open') stats.galeria += 1;
    const key = e.imovel_id + '|' + e.session_id;
    const session = sessions.get(key) || { duration: 0, scroll: 0, photo: 0, photosViewed: 0, hasEngagement: false };
    if (e.event_type === 'engagement' || CLICK_TYPES.includes(e.event_type) || e.event_type === 'whatsapp_click') {
      session.hasEngagement = true;
      session.duration = Math.max(session.duration, Number(e.duration_seconds) || 0);
      session.scroll = Math.max(session.scroll, Number(e.scroll_pct) || 0);
      session.photo = Math.max(session.photo, Number(e.max_photo_index) || 0);
      session.photosViewed = Math.max(session.photosViewed, Number(e.photos_viewed) || 0);
    }
    sessions.set(key, session);
  }
  stats.visitantes = visitors.size;
  const engaged = [...sessions.values()].filter(session => session.hasEngagement);
  stats.fotosVisualizadas = engaged.reduce((sum, session) => sum + session.photosViewed, 0);
  if (engaged.length) {
    stats.tempoMedioSeg = Math.round(engaged.reduce((a, session) => a + session.duration, 0) / engaged.length);
    stats.rolagemMedia = Math.round(engaged.reduce((a, session) => a + session.scroll, 0) / engaged.length);
    stats.fotosMedia = Math.round(engaged.reduce((a, session) => a + session.photo, 0) / engaged.length * 10) / 10;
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
        ultimoAcesso: e.created_at, visitas: 0, recorrente: false,
        identificado: false, nome: null,
        tempoSeg: 0, rolagem: 0, fotos: 0, fotosDistintas: 0, fotoTotal: 0, secoes: [],
        cliques: Object.fromEntries(CLICK_TYPES.map(type => [type, 0])),
        reacao: null, _reacaoVista: false,
        origem: e.origem || 'direto', aparelho: e.device_type || null,
        navegador: e.browser || null, sistema: e.os || null,
        _sessions: new Set(), _ultimaSessao: e.session_id
      };
      byVisitor.set(e.visitor_id, v);
    }
    if (!v.aparelho && e.device_type) v.aparelho = e.device_type;
    if (!v.navegador && e.browser) v.navegador = e.browser;
    if (!v.sistema && e.os) v.sistema = e.os;
    if (!v.nome && e.visitor_name) {
      v.nome = e.visitor_name;
      v.identificado = true;
    }
    if (e.event_type === 'pageview') v._sessions.add(e.session_id);
    if (!v._reacaoVista && (e.event_type === 'like_click' || e.event_type === 'dislike_click' || e.event_type === 'reaction_remove')) {
      v._reacaoVista = true;
      v.reacao = e.event_type === 'like_click' ? 'like' : e.event_type === 'dislike_click' ? 'dislike' : null;
    }
    if (e.session_id === v._ultimaSessao) {
      v.tempoSeg = Math.max(v.tempoSeg, Number(e.duration_seconds) || 0);
      v.rolagem = Math.max(v.rolagem, Number(e.scroll_pct) || 0);
      v.fotos = Math.max(v.fotos, Number(e.max_photo_index) || 0);
      v.fotosDistintas = Math.max(v.fotosDistintas, Number(e.photos_viewed) || 0);
      v.fotoTotal = Math.max(v.fotoTotal, Number(e.photo_total) || 0);
      if (CLICK_TYPES.includes(e.event_type)) v.cliques[e.event_type] += 1;
      if (Array.isArray(e.sections)) v.secoes = [...new Set([...v.secoes, ...e.sections])];
    }
  }
  return [...byVisitor.values()]
    .map(v => {
      v.visitas = v._sessions.size;
      v.recorrente = v.visitas > 1;
      return v;
    })
    .sort((a, b) => new Date(b.ultimoAcesso) - new Date(a.ultimoAcesso))
    .slice(0, limit)
    .map(({ _sessions, _ultimaSessao, _reacaoVista, ...v }) => v);
}

/* Detalhe por visitante (painel Acessos): hierarquia pessoas ->
 * imóveis visitados pela pessoa -> log só daquele imóvel. Os eventos
 * ficam dentro de cada imóvel para nunca misturar logs diferentes. */
/* Mesmo nome com caixa diferente ("Maria"/"MARIA"/"maria") é a mesma
 * pessoa, mesmo em aparelhos diferentes: agrupamento na leitura, sem
 * apagar dado gravado. Só trim + lowercase (+ espaços internos). */
function normalizeVisitorName(name) {
  return String(name || '').trim().replace(/\s+/g, ' ').toLowerCase();
}
function visitorDetails(events, limit = 100) {
  const byVisitor = new Map();
  const sortedAsc = [...events].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
  /* Pré-passe: nome conhecido de cada aparelho (o nome pode vir só em
   * parte dos eventos). Com nome, a pessoa é o nome normalizado; sem
   * nome, continua sendo o aparelho. */
  const nameByDevice = new Map();
  for (const e of sortedAsc) {
    const nome = normalizeVisitorName(e.visitor_name);
    if (nome && !nameByDevice.has(e.visitor_id)) nameByDevice.set(e.visitor_id, nome);
  }
  for (const e of sortedAsc) {
    const nomeNorm = nameByDevice.get(e.visitor_id) || '';
    const personKey = nomeNorm ? 'nome:' + nomeNorm : 'aparelho:' + e.visitor_id;
    let v = byVisitor.get(personKey);
    if (!v) {
      v = {
        visitor_id: e.visitor_id, nome: null, identificado: false,
        primeiroAcesso: e.created_at, ultimoAcesso: e.created_at,
        origem: e.origem || 'direto', aparelho: e.device_type || null,
        navegador: e.browser || null, sistema: e.os || null,
        /* Assinatura do aparelho: tela + idioma já gravados em cada
         * evento; junto do visitor_id, mostram que é outro aparelho. */
        tela: null, idioma: null,
        rolagem: 0, galeria: 0, slider: 0, reacao: null,
        nome_normalizado: nomeNorm || null, _visitorIds: new Set(),
        _pageviews: 0, _tempoSessoes: new Map(),
        _sessions: new Set(), _homes: new Map(), _engagement: new Map()
      };
      byVisitor.set(personKey, v);
    }
    v._visitorIds.add(e.visitor_id);
    v.ultimoAcesso = e.created_at;
    if (!v.nome && e.visitor_name) { v.nome = e.visitor_name; v.identificado = true; }
    /* Eventos em ordem crescente: vale a tela/idioma mais recentes
     * informados; evento sem esses campos não apaga os anteriores. */
    const telaLargura = Number(e.screen_width) || 0;
    const telaAltura = Number(e.screen_height) || 0;
    if (telaLargura > 0 && telaAltura > 0) v.tela = telaLargura + '×' + telaAltura;
    if (e.language) v.idioma = String(e.language).trim().slice(0, 20) || v.idioma;
    if (e.event_type === 'pageview') {
      v._sessions.add(e.session_id);
      v._pageviews += 1;
      v.origem = e.origem || v.origem;
      if (e.device_type) v.aparelho = e.device_type;
      if (e.browser) v.navegador = e.browser;
      if (e.os) v.sistema = e.os;
    }
    let home = v._homes.get(e.imovel_id);
    if (!home) {
        home = {
        imovel_id: e.imovel_id, primeiroAcesso: e.created_at, ultimoAcesso: e.created_at,
        acessos: 0, tempoSeg: 0, rolagem: 0, galeria: 0, slider: 0, reacao: null,
        fotos: 0, fotosDistintas: 0, fotoTotal: 0, secoes: [],
        cliques: Object.fromEntries(CLICK_TYPES.map(type => [type, 0])),
        atividade: { secoesTempo: {}, fotosParadas: [], comodidades: {} },
        _sessions: new Set(), eventos: []
      };
      v._homes.set(e.imovel_id, home);
    }
    home.ultimoAcesso = e.created_at;
    if (e.event_type === 'pageview') {
      home._sessions.add(e.session_id);
      home.acessos += 1;
    }
    v.rolagem = Math.max(v.rolagem, Number(e.scroll_pct) || 0);
    if (e.event_type === 'gallery_open') { v.galeria += 1; home.galeria += 1; }
    /* Slider abre pelo contador, tocando na capa/foto ou pela grade;
     * contador e slider_open contam como abertura do slider. */
    if (e.event_type === 'slider_open' || e.event_type === 'counter_click') { v.slider += 1; home.slider += 1; }
    if (e.event_type === 'like_click' || e.event_type === 'dislike_click' || e.event_type === 'reaction_remove') {
      const reacao = e.event_type === 'like_click' ? 'like' : e.event_type === 'dislike_click' ? 'dislike' : null;
      v.reacao = reacao;
      home.reacao = reacao;
    }
    if (e.event_type !== 'section_time' && e.event_type !== 'photo_view') {
      const tempoKey = e.session_id + '|' + e.imovel_id;
      const tempoSessao = v._tempoSessoes.get(tempoKey) || { imovel_id: e.imovel_id, duracao: 0 };
      tempoSessao.duracao = Math.max(tempoSessao.duracao, Number(e.duration_seconds) || 0);
      v._tempoSessoes.set(tempoKey, tempoSessao);
    }
    /* Atividade no anúncio: tempo por seção, foto onde parou e
     * comodidade tocada (eventos novos; sem eles, fica vazio). */
    if (e.event_type === 'section_time' && e.detalhe) {
      home.atividade.secoesTempo[e.detalhe] = (home.atividade.secoesTempo[e.detalhe] || 0) + (Number(e.duration_seconds) || 0);
    }
    if (e.event_type === 'photo_view') {
      home.atividade.fotosParadas.push({ foto: Number(e.max_photo_index) || 0, ambiente: e.ambiente || null, segundos: Number(e.duration_seconds) || 0, t: e.created_at });
    }
    if (e.event_type === 'amenity_click' && e.detalhe) {
      home.atividade.comodidades[e.detalhe] = (home.atividade.comodidades[e.detalhe] || 0) + 1;
    }
    home.rolagem = Math.max(home.rolagem, Number(e.scroll_pct) || 0);
    home.fotos = Math.max(home.fotos, Number(e.max_photo_index) || 0);
    home.fotosDistintas = Math.max(home.fotosDistintas, Number(e.photos_viewed) || 0);
    home.fotoTotal = Math.max(home.fotoTotal, Number(e.photo_total) || 0);
    if (Array.isArray(e.sections)) home.secoes = [...new Set([...home.secoes, ...e.sections])];
    if (CLICK_TYPES.includes(e.event_type)) home.cliques[e.event_type] += 1;
    if (e.event_type === 'engagement') {
      /* Um resumo por sessão/imóvel, atualizado com o maior progresso. */
      const key = e.session_id + '|' + e.imovel_id;
      let entry = v._engagement.get(key);
      if (!entry) {
        entry = { t: e.created_at, tipo: 'engagement', imovel_id: e.imovel_id, duracao: 0, rolagem: 0, fotosDistintas: 0, foto: 0 };
        v._engagement.set(key, entry);
        home.eventos.push(entry);
      }
      entry.t = e.created_at;
      entry.duracao = Math.max(entry.duracao, Number(e.duration_seconds) || 0);
      entry.rolagem = Math.max(entry.rolagem, Number(e.scroll_pct) || 0);
      entry.fotosDistintas = Math.max(entry.fotosDistintas, Number(e.photos_viewed) || 0);
      entry.foto = Math.max(entry.foto, Number(e.max_photo_index) || 0);
    } else if (e.event_type === 'pageview' || e.event_type === 'identify' || CLICK_TYPES.includes(e.event_type) || e.event_type === 'section_time' || e.event_type === 'photo_view' || e.event_type === 'exit_report') {
      home.eventos.push({ t: e.created_at, tipo: e.event_type, imovel_id: e.imovel_id, ambiente: e.ambiente || null, detalhe: e.detalhe || null, duracao: Number(e.duration_seconds) || 0, foto: Number(e.max_photo_index) || 0, fotoTotal: Number(e.photo_total) || 0 });
    }
  }
  /* Código sequencial #1, #2, #3... pela ordem do primeiro acesso
   * (derivado na leitura; depois de limpar os acessos, recomeça). */
  const todos = [...byVisitor.values()];
  [...todos]
    .sort((a, b) => new Date(a.primeiroAcesso) - new Date(b.primeiroAcesso) || String(a.visitor_id).localeCompare(String(b.visitor_id)))
    .forEach((v, index) => { v.codigo = index + 1; });
  return todos
    .sort((a, b) => new Date(b.ultimoAcesso) - new Date(a.ultimoAcesso))
    .slice(0, limit)
    .map(v => {
      /* Tempo total da pessoa: soma do maior snapshot de cada sessão
       * em cada imóvel (nunca média). */
      const tempoPorImovel = new Map();
      let tempoTotalSeg = 0;
      for (const sessao of v._tempoSessoes.values()) {
        tempoTotalSeg += sessao.duracao;
        tempoPorImovel.set(sessao.imovel_id, (tempoPorImovel.get(sessao.imovel_id) || 0) + sessao.duracao);
      }
      return {
        visitor_id: v.visitor_id, visitor_ids: [...v._visitorIds], aparelhos: v._visitorIds.size,
        nome_normalizado: v.nome_normalizado,
        codigo: v.codigo, nome: v.nome, identificado: v.identificado,
        recorrente: v._sessions.size > 1, visitas: v._sessions.size,
        acessos: v._pageviews || v._sessions.size,
        rolagem: v.rolagem, galeria: v.galeria, slider: v.slider, reacao: v.reacao, tempoTotalSeg,
        primeiroAcesso: v.primeiroAcesso, ultimoAcesso: v.ultimoAcesso,
        origem: v.origem, aparelho: v.aparelho, navegador: v.navegador, sistema: v.sistema,
        tela: v.tela, idioma: v.idioma,
        /* Um card por imóvel visitado; dentro dele, só o log daquela
         * pessoa naquele imóvel, na ordem em que aconteceu. O teto é
         * por imóvel, para um imóvel não empurrar o log do outro. */
        imoveis: [...v._homes.values()]
          .sort((a, b) => new Date(b.ultimoAcesso) - new Date(a.ultimoAcesso))
          .map(({ _sessions, eventos, ...home }) => ({
            ...home,
            tempoSeg: tempoPorImovel.get(home.imovel_id) || 0,
            visitas: _sessions.size,
            eventos: [...eventos]
              .sort((a, b) => new Date(b.t) - new Date(a.t))
              .slice(0, 160)
          }))
      };
    });
}

async function handleAnalytics(cfg, res, user) {
  try {
    const now = new Date();
    const since = new Date(now.getTime() - 30 * DAY_MS).toISOString();
    const headers = { apikey: cfg.secret, Authorization: 'Bearer ' + cfg.secret };
    const admin = String(user?.email || '').toLowerCase() === ADMIN_EMAIL;
    let homeScope = '';
    if (!admin) {
      const ownedResponse = await fetch(
        cfg.base + '/rest/v1/mare_imoveis?user_id=eq.' + encodeURIComponent(user.id) + '&select=id&limit=1000',
        { headers }
      );
      if (!ownedResponse.ok) throw new Error('Não foi possível identificar os anúncios deste corretor.');
      const owned = await ownedResponse.json().catch(() => []);
      const ids = [...new Set((Array.isArray(owned) ? owned : []).map(row => String(row.id || '')).filter(id => UUID_RE.test(id)))];
      if (!ids.length) return respond(res, 200, {
        pendingMigration: false, pendingIntelligenceMigration: false,
        geral: null, imoveis: {}, visitantesRecentes: {}, visitantesDetalhe: [], vinculos: [], atualizadoEm: now.toISOString()
      });
      homeScope = '&imovel_id=in.(' + ids.join(',') + ')';
    }
    const fetchEvents = select => fetch(
      cfg.base + '/rest/v1/mare_anuncio_eventos?event_type=not.in.(public_view,broker_message)&select=' + select +
      homeScope + '&created_at=gte.' + encodeURIComponent(since) + '&order=created_at.desc&limit=20000',
      { headers }
    );
    /* screen_width/screen_height/language entram nos três selects (full/mid/legacy).
     * Se essas colunas faltarem (migration pendente), a cadeia repete
     * os mesmos três degraus sem elas: em qualquer combinação de
     * colunas faltando, algum degrau lê o que existir e a leitura
     * atual nunca quebra — só a tela/idioma somem da assinatura. */
    const assinaturaSelect = ',screen_width,screen_height,language';
    const fullBaseSelect = 'imovel_id,visitor_id,session_id,event_type,visitor_name,duration_seconds,scroll_pct,sections,max_photo_index,photo_total,photos_viewed,ambiente,detalhe,origem,device_type,browser,os';
    const midBaseSelect = 'imovel_id,visitor_id,session_id,event_type,visitor_name,duration_seconds,scroll_pct,sections,max_photo_index,photo_total,photos_viewed,origem,device_type,browser,os';
    const legacyBaseSelect = 'imovel_id,visitor_id,session_id,event_type,visitor_name,duration_seconds,scroll_pct,sections,max_photo_index,photo_total,origem,device_type,browser,os';
    const selectChain = [
      fullBaseSelect + assinaturaSelect + ',created_at',
      midBaseSelect + assinaturaSelect + ',created_at',
      legacyBaseSelect + assinaturaSelect + ',created_at',
      fullBaseSelect + ',created_at',
      midBaseSelect + ',created_at',
      legacyBaseSelect + ',created_at'
    ];
    let pendingIntelligenceMigration = false;
    let usedSelect = selectChain[0];
    let response = await fetchEvents(usedSelect);
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const missingTable = response.status === 404 || /mare_anuncio_eventos|PGRST205|42P01|does not exist|schema cache/i.test(detail);
      const missingColumns = /photos_viewed|ambiente|detalhe|screen_width|screen_height|language|PGRST204|42703|column/i.test(detail);
      if (missingColumns && !/relation .* does not exist/i.test(detail)) {
        for (const select of selectChain.slice(1)) {
          usedSelect = select;
          response = await fetchEvents(select);
          if (response.ok) break;
        }
      }
      if (!response.ok) {
        if (missingTable) {
          return respond(res, 200, {
            pendingMigration: true, pendingIntelligenceMigration: true,
            imoveis: {}, geral: null, visitantesRecentes: {}, visitantesDetalhe: []
          });
        }
        console.error('[BancoImob analytics] HTTP ' + response.status, detail.slice(0, 300));
        return respond(res, 500, { error: 'Não foi possível carregar os acessos.' });
      }
    }
    /* O aviso de migration pendente é só sobre photos_viewed/ambiente:
     * faltar só screen_width/screen_height/language não acende o aviso. */
    pendingIntelligenceMigration = !usedSelect.includes('photos_viewed') || !usedSelect.includes('ambiente');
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
    /* Atribuição administrativa do visitante a um corretor. */
    const visitantesDetalhe = visitorDetails(rows);
    try {
      const visitorIds = [...new Set(visitantesDetalhe.flatMap(v => v.visitor_ids || [v.visitor_id]))]
        .filter(id => /^[A-Za-z0-9-]{8,64}$/.test(id)).slice(0, 500);
      if (visitorIds.length) {
        const assignmentResponse = await fetch(
          cfg.base + '/rest/v1/mare_acesso_atribuicoes?select=visitor_id,broker_user_id&visitor_id=in.(' + visitorIds.map(encodeURIComponent).join(',') + ')',
          { headers }
        );
        if (assignmentResponse.ok) {
          const assignments = await assignmentResponse.json().catch(() => []);
          const byVisitor = new Map((Array.isArray(assignments) ? assignments : []).map(a => [a.visitor_id, a.broker_user_id]));
          const brokerIds = [...new Set([...byVisitor.values()].filter(id => UUID_RE.test(String(id || ''))))];
          let brokerNames = new Map();
          if (brokerIds.length) {
            const profileResponse = await fetch(
              cfg.base + '/rest/v1/mare_broker_profiles?select=user_id,display_name&user_id=in.(' + brokerIds.join(',') + ')',
              { headers }
            );
            if (profileResponse.ok) {
              const profiles = await profileResponse.json().catch(() => []);
              brokerNames = new Map((Array.isArray(profiles) ? profiles : []).map(p => [p.user_id, p.display_name]));
            }
          }
          visitantesDetalhe.forEach(v => {
            const assignedId = (v.visitor_ids || [v.visitor_id]).map(id => byVisitor.get(id)).find(Boolean) || null;
            v.corretorAtribuidoId = assignedId;
            v.corretorAtribuidoNome = assignedId ? (brokerNames.get(assignedId) || 'Corretor') : null;
          });
        }
      }
    } catch (error) {
      console.error('[BancoImob analytics attribution]', error?.message || error);
    }
    /* Vínculos pessoa de Acessos -> lead do BancoLead, guardados em
     * lead_search_profiles.regras.acesso_vinculo. */
    let vinculos = [];
    try { vinculos = await leadAccessLinks(cfg, user); } catch { vinculos = []; }
    return respond(res, 200, {
      pendingMigration: false, pendingIntelligenceMigration,
      geral, imoveis, visitantesRecentes, visitantesDetalhe,
      vinculos, atualizadoEm: now.toISOString()
    });
  } catch (error) {
    console.error('[BancoImob analytics]', error?.message || error);
    return respond(res, 500, { error: 'Não foi possível carregar os acessos.' });
  }
}

/* Selo de novo acesso (só admin): quantos acessos (pageviews) houve
 * desde o "visto até" guardado no BI, sem contar os aparelhos da equipe
 * (visitor_ids excluídos pelo front). Leve: contagem exata do PostgREST
 * sem baixar eventos. Sem a tabela (migration pendente) ou qualquer
 * falha, responde novos: 0 — o selo some em silêncio, sem erro no BI. */
async function handleAnalyticsBadge(cfg, res, query, user) {
  try {
    const parsed = new Date(String(query?.since || ''));
    const floor = Date.now() - 30 * DAY_MS;
    const sinceMs = Number.isNaN(parsed.getTime()) ? floor : Math.max(parsed.getTime(), floor);
    const since = new Date(sinceMs).toISOString();
    const exclude = [...new Set(String(query?.exclude || '').split(',')
      .map(id => id.trim())
      .filter(id => /^[A-Za-z0-9-]{8,64}$/.test(id)))].slice(0, 200);
    let path = 'mare_anuncio_eventos?select=id&event_type=eq.pageview&created_at=gt.' + encodeURIComponent(since);
    if (String(user?.email || '').toLowerCase() !== ADMIN_EMAIL) {
      const ownedResponse = await fetch(cfg.base + '/rest/v1/mare_imoveis?user_id=eq.' + encodeURIComponent(user.id) + '&select=id&limit=1000', {
        headers: { apikey: cfg.secret, Authorization: 'Bearer ' + cfg.secret }
      });
      if (!ownedResponse.ok) return respond(res, 200, { novos: 0, pendingMigration: false });
      const owned = await ownedResponse.json().catch(() => []);
      const ids = [...new Set((Array.isArray(owned) ? owned : []).map(row => String(row.id || '')).filter(id => UUID_RE.test(id)))];
      if (!ids.length) return respond(res, 200, { novos: 0, pendingMigration: false });
      path += '&imovel_id=in.(' + ids.join(',') + ')';
    }
    if (exclude.length) path += '&visitor_id=not.in.(' + exclude.join(',') + ')';
    const response = await fetch(cfg.base + '/rest/v1/' + path, {
      headers: {
        apikey: cfg.secret,
        Authorization: 'Bearer ' + cfg.secret,
        Prefer: 'count=exact',
        Range: '0-0'
      }
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      const missingTable = response.status === 404 || /mare_anuncio_eventos|PGRST205|42P01|does not exist|schema cache/i.test(detail);
      if (!missingTable) console.error('[BancoImob analytics badge] HTTP ' + response.status, detail.slice(0, 300));
      return respond(res, 200, { novos: 0, pendingMigration: missingTable });
    }
    const range = response.headers.get('content-range') || '';
    const total = Number((range.split('/')[1] || '').trim());
    return respond(res, 200, { novos: Number.isFinite(total) ? total : 0, pendingMigration: false });
  } catch (error) {
    console.error('[BancoImob analytics badge]', error?.message || error);
    return respond(res, 200, { novos: 0, pendingMigration: false });
  }
}

/* Limpeza de acessos (só admin): todos, ou só os aparelhos marcados como
 * equipe no painel (visitor_ids enviados pelo front). Apaga eventos de
 * mare_anuncio_eventos; sem a tabela (migration pendente), avisa sem erro. */
async function deleteAnalyticsEvents(cfg, filter) {
  const response = await fetch(cfg.base + '/rest/v1/mare_anuncio_eventos?' + filter, {
    method: 'DELETE',
    headers: {
      apikey: cfg.secret, Authorization: 'Bearer ' + cfg.secret,
      Prefer: 'count=exact,return=minimal'
    }
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => '');
    const missingTable = response.status === 404 || /mare_anuncio_eventos|PGRST205|42P01|does not exist|schema cache/i.test(detail);
    if (missingTable) return { pendingMigration: true, deleted: 0 };
    console.error('[BancoImob analytics clear] HTTP ' + response.status, detail.slice(0, 300));
    throw new Error('Não foi possível limpar os acessos.');
  }
  const range = response.headers.get('content-range') || '';
  const total = Number((range.split('/')[1] || '').trim());
  return { pendingMigration: false, deleted: Number.isFinite(total) ? total : 0 };
}
async function handleAnalyticsClear(cfg, res, mode, body, user) {
  try {
    if (String(user?.email || '').toLowerCase() !== ADMIN_EMAIL) return respond(res, 403, { error: 'Somente o administrador pode limpar os acessos.' });
    if (mode === 'all') {
      const result = await deleteAnalyticsEvents(cfg, 'id=not.is.null&event_type=not.in.(public_view,broker_message)');
      return respond(res, 200, { ok: true, ...result });
    }
    const ids = [...new Set((Array.isArray(body?.visitorIds) ? body.visitorIds : [])
      .map(id => String(id || '').trim())
      .filter(id => /^[A-Za-z0-9-]{8,64}$/.test(id)))].slice(0, 200);
    if (!ids.length) return respond(res, 400, { error: 'Nenhum aparelho marcado como equipe ainda. Marque este aparelho ou um visitante como equipe primeiro.' });
    let deleted = 0;
    for (let i = 0; i < ids.length; i += 50) {
      const chunk = ids.slice(i, i + 50);
      const result = await deleteAnalyticsEvents(cfg, 'event_type=not.in.(public_view,broker_message)&visitor_id=in.(' + chunk.join(',') + ')');
      if (result.pendingMigration) return respond(res, 200, { ok: true, pendingMigration: true, deleted: 0 });
      deleted += result.deleted;
    }
    return respond(res, 200, { ok: true, pendingMigration: false, deleted });
  } catch (error) {
    console.error('[BancoImob analytics clear]', error?.message || error);
    return respond(res, 500, { error: 'Não foi possível limpar os acessos.' });
  }
}
/* Pastas de pessoas nos Acessos (só admin): mare_acesso_grupos +
 * mare_acesso_grupo_membros. O front manda o estado inteiro das pastas
 * (analytics-groups-save) e o servidor substitui o conjunto do admin;
 * pessoa pertence a no máximo uma pasta (PK user_id+visitor_id e
 * exclusividade também na limpeza do payload). Enquanto as tabelas não
 * existirem, responde pendingMigration e o front guarda local. */
/* GRUPOS-ACESSOS-SERVER-INICIO */
function isMissingGroupsTable(error) {
  return /mare_acesso_grupo|PGRST205|42P01|does not exist|schema cache/i.test(String(error?.message || error || ''));
}
function cleanGroupsPayload(body) {
  const seenVisitors = new Set();
  const seenGroups = new Set();
  const grupos = [];
  for (const g of Array.isArray(body?.grupos) ? body.grupos.slice(0, 200) : []) {
    if (!g || typeof g !== 'object') continue;
    const id = String(g.id || '').trim();
    const nome = String(g.nome || '').trim().slice(0, 80);
    if (!UUID_RE.test(id) || !nome || seenGroups.has(id)) continue;
    seenGroups.add(id);
    const membros = [];
    for (const m of Array.isArray(g.membros) ? g.membros.slice(0, 500) : []) {
      const visitorId = String(m || '').trim();
      if (!/^[A-Za-z0-9-]{8,64}$/.test(visitorId) || seenVisitors.has(visitorId)) continue;
      seenVisitors.add(visitorId);
      membros.push(visitorId);
    }
    grupos.push({ id, nome, membros });
  }
  return grupos;
}
/* GRUPOS-ACESSOS-SERVER-FIM */
async function handleAnalyticsGroupsList(cfg, res, user) {
  try {
    const grupos = await dbRequest(cfg, 'mare_acesso_grupos?select=id,nome,created_at,updated_at&user_id=eq.' + user.id + '&order=created_at.asc');
    const membros = await dbRequest(cfg, 'mare_acesso_grupo_membros?select=grupo_id,visitor_id&user_id=eq.' + user.id);
    const byGroup = new Map((Array.isArray(grupos) ? grupos : []).map(g => [g.id, { id: g.id, nome: g.nome, membros: [] }]));
    for (const m of Array.isArray(membros) ? membros : []) {
      const grupo = byGroup.get(m.grupo_id);
      if (grupo) grupo.membros.push(m.visitor_id);
    }
    return respond(res, 200, { ok: true, pendingMigration: false, grupos: [...byGroup.values()] });
  } catch (error) {
    if (isMissingGroupsTable(error)) return respond(res, 200, { ok: true, pendingMigration: true, grupos: [] });
    console.error('[BancoImob analytics groups]', error?.message || error);
    return respond(res, 500, { error: 'Não foi possível carregar as pastas de acessos.' });
  }
}
async function handleAnalyticsGroupsSave(cfg, res, user, body) {
  try {
    const grupos = cleanGroupsPayload(body);
    if (grupos.length) {
      /* Não deixar um upsert tomar a pasta de outro usuário pelo id. */
      const existing = await dbRequest(cfg, 'mare_acesso_grupos?select=id,user_id&id=in.(' + grupos.map(g => g.id).join(',') + ')');
      if ((Array.isArray(existing) ? existing : []).some(g => g.user_id !== user.id)) {
        return respond(res, 409, { error: 'Uma das pastas pertence a outro usuário.' });
      }
      await dbRequest(cfg, 'mare_acesso_grupos', 'POST',
        grupos.map(g => ({ id: g.id, user_id: user.id, nome: g.nome, updated_at: new Date().toISOString() })),
        'resolution=merge-duplicates,return=minimal');
      await dbRequest(cfg, 'mare_acesso_grupos?user_id=eq.' + user.id + '&id=not.in.(' + grupos.map(g => g.id).join(',') + ')', 'DELETE', undefined, 'return=minimal');
    } else {
      await dbRequest(cfg, 'mare_acesso_grupos?user_id=eq.' + user.id, 'DELETE', undefined, 'return=minimal');
    }
    await dbRequest(cfg, 'mare_acesso_grupo_membros?user_id=eq.' + user.id, 'DELETE', undefined, 'return=minimal');
    const memberRows = grupos.flatMap(g => g.membros.map(visitorId => ({ grupo_id: g.id, user_id: user.id, visitor_id: visitorId })));
    for (let i = 0; i < memberRows.length; i += 500) {
      await dbRequest(cfg, 'mare_acesso_grupo_membros', 'POST', memberRows.slice(i, i + 500), 'return=minimal');
    }
    return respond(res, 200, { ok: true, pendingMigration: false, grupos });
  } catch (error) {
    if (isMissingGroupsTable(error)) return respond(res, 200, { ok: true, pendingMigration: true, grupos: [] });
    console.error('[BancoImob analytics groups save]', error?.message || error);
    return respond(res, 500, { error: 'Não foi possível salvar as pastas de acessos.' });
  }
}

/* Vínculo Acessos <-> lead do BancoLead: guardado no JSON regras do
 * perfil do lead (mesmo lugar do aviso_qualificado), sem SQL novo.
 * Dono: corretor só lista/vincula os leads dele; admin, todos. */
const LEAD_LINK_ADMIN_EMAIL = 'andrebronca60@gmail.com';
function isLeadLinkAdmin(user) {
  return String(user?.email || '').trim().toLowerCase() === LEAD_LINK_ADMIN_EMAIL;
}
async function visibleLeads(cfg, user) {
  let path = 'bancolead_leads?select=id,nome,telefone,created_by&order=nome.asc&limit=500';
  if (!isLeadLinkAdmin(user)) path += '&created_by=eq.' + encodeURIComponent(user.id);
  const rows = await dbRequest(cfg, path);
  return Array.isArray(rows) ? rows : [];
}
async function leadProfiles(cfg, leadIds) {
  if (!leadIds.length) return [];
  const rows = await dbRequest(cfg, 'lead_search_profiles?select=id,lead_id,regras&lead_id=in.(' + leadIds.join(',') + ')&limit=1000');
  return Array.isArray(rows) ? rows : [];
}
async function leadAccessLinks(cfg, user) {
  const leads = await visibleLeads(cfg, user);
  const byId = new Map(leads.map(l => [l.id, l]));
  const profiles = await leadProfiles(cfg, leads.map(l => l.id));
  const links = [];
  for (const profile of profiles) {
    const vinculo = profile?.regras && typeof profile.regras === 'object' ? profile.regras.acesso_vinculo : null;
    if (!vinculo || typeof vinculo !== 'object') continue;
    const lead = byId.get(profile.lead_id);
    if (!lead) continue;
    links.push({
      lead_id: lead.id, lead_nome: lead.nome, lead_telefone: lead.telefone,
      nome_normalizado: vinculo.nome_normalizado || null,
      visitor_ids: Array.isArray(vinculo.visitor_ids) ? vinculo.visitor_ids : [],
      acessos: Number(vinculo.acessos) || 0, imoveis: Number(vinculo.imoveis) || 0,
      vinculado_em: vinculo.vinculado_em || null
    });
  }
  return links;
}
async function handleLeadLinkList(cfg, res, user, query) {
  try {
    const leads = await visibleLeads(cfg, user);
    const links = await leadAccessLinks(cfg, user);
    const linkedByLead = new Map(links.map(l => [l.lead_id, l]));
    const pessoaNome = normalizeVisitorName(query?.nome || '');
    const ranked = leads.map(lead => {
      const leadNome = normalizeVisitorName(lead.nome);
      let score = 3;
      if (pessoaNome && leadNome === pessoaNome) score = 0;
      else if (pessoaNome && (leadNome.startsWith(pessoaNome) || pessoaNome.startsWith(leadNome))) score = 1;
      else if (pessoaNome && (leadNome.includes(pessoaNome) || pessoaNome.includes(leadNome))) score = 2;
      const link = linkedByLead.get(lead.id);
      return {
        id: lead.id, nome: lead.nome, telefone: lead.telefone, score,
        vinculado_nome: link?.nome_normalizado || null
      };
    }).sort((a, b) => a.score - b.score || String(a.nome).localeCompare(String(b.nome)));
    return respond(res, 200, { ok: true, leads: ranked.map(({ score, ...lead }) => lead) });
  } catch (error) {
    console.error('[BancoImob lead link list]', error?.message || error);
    return respond(res, 500, { error: 'Não foi possível carregar os leads do BancoLead.' });
  }
}
async function handleLeadLinkSet(cfg, res, user, body) {
  try {
    const leadId = String(body?.leadId || '').trim();
    const nomeNormalizado = normalizeVisitorName(body?.nomeNormalizado || body?.nome || '');
    const visitorIds = [...new Set((Array.isArray(body?.visitorIds) ? body.visitorIds : [])
      .map(id => String(id || '').trim())
      .filter(id => /^[A-Za-z0-9-]{8,64}$/.test(id)))].slice(0, 50);
    const leads = await visibleLeads(cfg, user);
    const lead = leads.find(l => l.id === leadId);
    if (!lead) return respond(res, 404, { error: 'Lead não encontrado na sua conta do BancoLead.' });
    const profiles = await leadProfiles(cfg, leads.map(l => l.id));
    const unlink = body?.unlink === true;
    if (!unlink && !nomeNormalizado && !visitorIds.length) {
      return respond(res, 400, { error: 'Informe a pessoa de Acessos para vincular.' });
    }
    /* Uma pessoa, um lead: limpa o mesmo vínculo de outros leads
     * visíveis antes de gravar neste. */
    for (const profile of profiles) {
      const regras = profile?.regras && typeof profile.regras === 'object' ? profile.regras : {};
      const atual = regras.acesso_vinculo;
      if (!atual || typeof atual !== 'object') continue;
      const mesmo = (nomeNormalizado && atual.nome_normalizado === nomeNormalizado)
        || (visitorIds.length && Array.isArray(atual.visitor_ids) && atual.visitor_ids.some(id => visitorIds.includes(id)));
      if (!mesmo && profile.lead_id !== leadId) continue;
      if (profile.lead_id === leadId && !unlink) continue;
      const novas = { ...regras };
      delete novas.acesso_vinculo;
      await dbRequest(cfg, 'lead_search_profiles?id=eq.' + encodeURIComponent(profile.id), 'PATCH', { regras: novas }, 'return=minimal');
    }
    if (unlink) return respond(res, 200, { ok: true, vinculado: false });
    const vinculo = {
      nome_normalizado: nomeNormalizado || null,
      visitor_ids: visitorIds,
      acessos: Math.max(0, Number(body?.acessos) || 0),
      imoveis: Math.max(0, Number(body?.imoveis) || 0),
      vinculado_em: new Date().toISOString()
    };
    const profile = profiles.find(pr => pr.lead_id === leadId);
    if (profile) {
      const regras = profile.regras && typeof profile.regras === 'object' ? profile.regras : {};
      await dbRequest(cfg, 'lead_search_profiles?id=eq.' + encodeURIComponent(profile.id), 'PATCH',
        { regras: { ...regras, acesso_vinculo: vinculo } }, 'return=minimal');
    } else {
      await dbRequest(cfg, 'lead_search_profiles', 'POST',
        { lead_id: leadId, modalidade: 'temporada', regras: { acesso_vinculo: vinculo } }, 'return=minimal');
    }
    return respond(res, 200, { ok: true, vinculado: true, lead: { id: lead.id, nome: lead.nome, telefone: lead.telefone }, vinculo });
  } catch (error) {
    console.error('[BancoImob lead link set]', error?.message || error);
    return respond(res, 500, { error: 'Não foi possível salvar o vínculo com o lead.' });
  }
}


/* ===== Moderação de avaliações do anúncio =====
 * Avaliação nova entra pendente (api/preview.js) e só aparece no anúncio
 * após aprovação. Corretor vê/aprova só os imóveis dele (mare_imoveis.
 * user_id); admin vê todos. Conferência sempre no servidor, com a
 * sessão já validada pelo handler. Recusada fica marcada 'recusado' e
 * nunca volta para a fila nem para o anúncio. */
const isReviewsAdmin = user => String(user?.email || '').toLowerCase() === ADMIN_EMAIL;
const reviewsMigrationPending = error => /status/.test(String(error?.message || ''))
  && /(column|schema|PGRST204|42703)/i.test(String(error?.message || ''));
async function handleReviewsPending(cfg, res, user) {
  let rows;
  try {
    rows = await dbRequest(cfg, 'mare_avaliacoes_imovel?select=id,imovel_id,nota,comentario,nome,created_at,visitor_id&status=eq.pendente&order=created_at.desc&limit=200');
  } catch (error) {
    if (reviewsMigrationPending(error)) {
      return respond(res, 503, { error: 'A moderação de avaliações ainda está sendo ativada. Tente de novo em instantes.', code: 'migration-pendente' });
    }
    throw error;
  }
  let pending = Array.isArray(rows) ? rows : [];
  if (!isReviewsAdmin(user)) {
    const homes = await dbRequest(cfg, 'mare_imoveis?select=id&user_id=eq.' + encodeURIComponent(user.id));
    const mine = new Set((Array.isArray(homes) ? homes : []).map(h => h.id));
    pending = pending.filter(r => mine.has(r.imovel_id));
  }
  const counts = {};
  for (const r of pending) counts[r.imovel_id] = (counts[r.imovel_id] || 0) + 1;
  /* Edição de avaliação já aprovada entra como linha pendente nova (a
   * aprovada continua no anúncio). Marca edicao=true pra tela avisar;
   * visitor_id nunca sai daqui. */
  const visitorIds = [...new Set(pending.map(r => r.visitor_id).filter(Boolean))];
  let approvedKeys = new Set();
  if (visitorIds.length) {
    try {
      const approved = await dbRequest(cfg, 'mare_avaliacoes_imovel?select=imovel_id,visitor_id&status=eq.aprovado&visitor_id=in.(' + visitorIds.map(encodeURIComponent).join(',') + ')&limit=200');
      approvedKeys = new Set((Array.isArray(approved) ? approved : []).map(r => r.imovel_id + '|' + r.visitor_id));
    } catch { /* sem a marca, a fila continua utilizável */ }
  }
  const reviews = pending.map(({ visitor_id, ...r }) => ({ ...r, edicao: Boolean(visitor_id && approvedKeys.has(r.imovel_id + '|' + visitor_id)) }));
  return respond(res, 200, { reviews, counts });
}
async function handleReviewModerate(cfg, res, user, body) {
  const id = String(body?.id || '');
  const decision = String(body?.decision || '');
  if (!UUID_RE.test(id) || !['aprovado', 'recusado'].includes(decision)) {
    return respond(res, 400, { error: 'Informe a avaliação e a decisão (aprovar ou recusar).' });
  }
  let found;
  try {
    found = await dbRequest(cfg, 'mare_avaliacoes_imovel?select=id,imovel_id,status,visitor_id&id=eq.' + encodeURIComponent(id) + '&limit=1');
  } catch (error) {
    if (reviewsMigrationPending(error)) {
      return respond(res, 503, { error: 'A moderação de avaliações ainda está sendo ativada. Tente de novo em instantes.', code: 'migration-pendente' });
    }
    throw error;
  }
  const review = Array.isArray(found) ? found[0] : null;
  if (!review) return respond(res, 404, { error: 'Avaliação não encontrada.' });
  if (review.status !== 'pendente') return respond(res, 409, { error: 'Essa avaliação já foi moderada.' });
  if (!isReviewsAdmin(user)) {
    const homes = await dbRequest(cfg, 'mare_imoveis?select=id,user_id&id=eq.' + encodeURIComponent(review.imovel_id) + '&limit=1');
    const home = Array.isArray(homes) ? homes[0] : null;
    if (!home || home.user_id !== user.id) {
      return respond(res, 403, { error: 'Você só pode moderar avaliações dos seus imóveis.' });
    }
  }
  const updated = await dbRequest(cfg,
    'mare_avaliacoes_imovel?id=eq.' + encodeURIComponent(id) + '&status=eq.pendente',
    'PATCH', { status: decision }, 'return=representation');
  if (!Array.isArray(updated) || !updated.length) {
    return respond(res, 409, { error: 'Essa avaliação já foi moderada.' });
  }
  /* Aprovou uma edição: a versão antiga aprovada da mesma pessoa sai,
   * pra não duplicar no anúncio. Recusou: a antiga continua valendo. */
  if (decision === 'aprovado' && review.visitor_id) {
    try {
      await dbRequest(cfg, 'mare_avaliacoes_imovel?imovel_id=eq.' + encodeURIComponent(review.imovel_id)
        + '&visitor_id=eq.' + encodeURIComponent(review.visitor_id)
        + '&status=eq.aprovado&id=neq.' + encodeURIComponent(id), 'DELETE');
    } catch (error) { console.error('[BancoImob review edit cleanup]', error?.message || error); }
  }
  return respond(res, 200, { ok: true, id, status: decision });
}

async function handler(req, res) {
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
    /* Trava (2026-12-18): só equipe (3 e-mails) ou corretor criado
     * pelo admin. Conta autenticada de fora não lê proprietário,
     * analytics nem modera avaliação. */
    const access = await checkBancoImobAccess({ base: cfg.base, publicKey: cfg.publicKey, serviceKey: cfg.secret, user });
    if (access === null) return respond(res, 503, { error: 'Não consegui confirmar seu acesso agora. Tente de novo em instantes.' });
    if (!access) return respond(res, 403, { error: ACCESS_DENIED_MESSAGE });
    /* Decisão do Andre (2026-12-15): corretores comuns também veem
     * Proprietários e Acessos. Continua exigindo login válido. */

    if (req.method === 'POST' && action === 'broker-message') return brokerMessage(req,res,cfg);

    if (req.method === 'POST' && action === 'analytics-assign-broker') {
      if (String(user.email || '').toLowerCase() !== ADMIN_EMAIL) return respond(res, 403, { error: 'Somente o administrador pode reatribuir clientes.' });
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
      const visitorIds = [...new Set((Array.isArray(body?.visitorIds) ? body.visitorIds : [body?.visitorId]).map(id => String(id || '').trim()).filter(id => /^[A-Za-z0-9-]{8,64}$/.test(id)))].slice(0, 100);
      const visitorId = visitorIds[0] || '';
      const brokerUserId = String(body?.brokerUserId || '').trim();
      if (!visitorIds.length) return respond(res, 400, { error: 'Visitante inválido.' });
      if (brokerUserId && !UUID_RE.test(brokerUserId)) return respond(res, 400, { error: 'Corretor inválido.' });
      if (brokerUserId) {
        const profileResponse = await fetch(cfg.base + '/rest/v1/mare_broker_profiles?user_id=eq.' + encodeURIComponent(brokerUserId) + '&select=user_id,display_name', { headers: { apikey: cfg.secret, Authorization: 'Bearer ' + cfg.secret } });
        if (!profileResponse.ok) return respond(res, 502, { error: 'Não foi possível validar o corretor.' });
        const profiles = await profileResponse.json().catch(() => []);
        if (!Array.isArray(profiles) || !profiles.length) return respond(res, 404, { error: 'Perfil de corretor não encontrado.' });
        const saveResponse = await fetch(cfg.base + '/rest/v1/mare_acesso_atribuicoes?on_conflict=visitor_id', {
          method: 'POST',
          headers: { apikey: cfg.secret, Authorization: 'Bearer ' + cfg.secret, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify(visitorIds.map(id => ({ visitor_id: id, broker_user_id: brokerUserId, assigned_by: user.id, assigned_at: new Date().toISOString(), updated_at: new Date().toISOString() })))
        });
        if (!saveResponse.ok) {
          console.error('[BancoImob analytics attribution] save failed', (await saveResponse.text().catch(() => '')).slice(0, 250));
          return respond(res, 502, { error: 'Não foi possível salvar a atribuição.' });
        }
        return respond(res, 200, { ok: true, visitorIds, brokerUserId });
      }
      const removeResponse = await fetch(cfg.base + '/rest/v1/mare_acesso_atribuicoes?visitor_id=in.(' + visitorIds.map(encodeURIComponent).join(',') + ')', {
        method: 'DELETE',
        headers: { apikey: cfg.secret, Authorization: 'Bearer ' + cfg.secret, Prefer: 'return=minimal' }
      });
      if (!removeResponse.ok) return respond(res, 502, { error: 'Não foi possível remover a atribuição.' });
      return respond(res, 200, { ok: true, visitorIds, brokerUserId: null });
    }

    if (req.method === 'POST' && action === 'analytics-rename-visitor') {
      stage = 'renaming announcement visitor';
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
      const visitorId = String(body?.visitorId || '').trim();
      const name = String(body?.name || '').trim().slice(0, 100);
      if (!/^[A-Za-z0-9-]{8,64}$/.test(visitorId) || !name) return respond(res, 400, { error: 'Informe um visitante válido e um nome.' });
      let eventFilter = 'visitor_id=eq.' + encodeURIComponent(visitorId);
      if (String(user.email || '').toLowerCase() !== ADMIN_EMAIL) {
        const ownedResponse = await fetch(cfg.base + '/rest/v1/mare_imoveis?user_id=eq.' + encodeURIComponent(user.id) + '&select=id&limit=1000', { headers: { apikey: cfg.secret, Authorization: 'Bearer ' + cfg.secret } });
        if (!ownedResponse.ok) return respond(res, 502, { error: 'Não foi possível validar os anúncios deste corretor.' });
        const owned = await ownedResponse.json().catch(() => []);
        const ids = [...new Set((Array.isArray(owned) ? owned : []).map(row => String(row.id || '')).filter(id => UUID_RE.test(id)))];
        if (!ids.length) return respond(res, 403, { error: 'Você não possui anúncios para reatribuir este visitante.' });
        const visibleResponse = await fetch(cfg.base + '/rest/v1/mare_anuncio_eventos?select=id&visitor_id=eq.' + encodeURIComponent(visitorId) + '&imovel_id=in.(' + ids.join(',') + ')&limit=1', { headers: { apikey: cfg.secret, Authorization: 'Bearer ' + cfg.secret } });
        if (!visibleResponse.ok || !(await visibleResponse.json().catch(() => [])).length) return respond(res, 404, { error: 'Visitante não encontrado nos seus anúncios.' });
        eventFilter += '&imovel_id=in.(' + ids.join(',') + ')';
      }
      await dbRequest(cfg, 'mare_anuncio_eventos?' + eventFilter, 'PATCH', { visitor_name: name }, 'return=minimal');
      return respond(res, 200, { ok: true, visitorId, name });
    }

    if (req.method === 'GET' && action === 'analytics') {
      stage = 'loading announcement analytics';
      return handleAnalytics(cfg, res, user);
    }

    if (req.method === 'GET' && action === 'lead-link-list') {
      stage = 'listing BancoLead leads for access link';
      return handleLeadLinkList(cfg, res, user, req.query || {});
    }

    if (req.method === 'POST' && action === 'lead-link-set') {
      stage = 'saving access to lead link';
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
      return handleLeadLinkSet(cfg, res, user, body || {});
    }

    if (req.method === 'GET' && action === 'analytics-badge') {
      stage = 'counting new announcement accesses';
      return handleAnalyticsBadge(cfg, res, req.query || {}, user);
    }

    if (req.method === 'POST' && (action === 'analytics-clear-all' || action === 'analytics-clear-team')) {
      stage = 'clearing announcement analytics';
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
      return handleAnalyticsClear(cfg, res, action === 'analytics-clear-all' ? 'all' : 'team', body || {}, user);
    }

    if (req.method === 'GET' && action === 'analytics-groups') {
      stage = 'loading announcement access groups';
      return handleAnalyticsGroupsList(cfg, res, user);
    }

    if (req.method === 'POST' && action === 'analytics-groups-save') {
      stage = 'saving announcement access groups';
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
      return handleAnalyticsGroupsSave(cfg, res, user, body || {});
    }

    if (req.method === 'GET' && action === 'reviews-pending') {
      stage = 'loading pending reviews';
      return handleReviewsPending(cfg, res, user);
    }

    if (req.method === 'POST' && action === 'review-moderate') {
      stage = 'moderating review';
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
      return handleReviewModerate(cfg, res, user, body || {});
    }

    if (req.method === 'POST' && action === 'broker-profile-update') {
      stage = 'saving broker profile';
      let body = req.body;
      if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
      const profiles = await dbRequest(cfg, 'mare_broker_profiles?user_id=eq.' + encodeURIComponent(user.id) + '&select=access_level,can_view_owner_data,display_name,whatsapp,creci,photo_url,creci_document_url,instagram_handle,instagram_url&limit=1');
      const current = Array.isArray(profiles) && profiles[0] ? profiles[0] : {};
      const minimum = current.access_level === 'minimo';
      const displayName = String(body.display_name || '').trim().slice(0, 100);
      const creci = String(body.creci || '').trim().slice(0, 30);
      const photoUrl = String(body.photo_url || '').trim();
      const whatsapp = minimum ? '' : String(body.whatsapp || '').replace(/\D/g, '').slice(0, 15);
      const instagramHandle = minimum ? null : String(body.instagram_handle || '').trim().replace(/^@+/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 60) || null;
      let instagramUrl = minimum ? null : String(body.instagram_url || '').trim().slice(0, 300) || null;
      if (instagramUrl && !/^https?:\/\//i.test(instagramUrl)) instagramUrl = 'https://' + instagramUrl;
      const documentUrl = minimum ? null : String(body.creci_document_url || '').trim() || null;
      const validProfileUrl = value => {
        if (!value) return true;
        try {
          const parsed = new URL(value), base = new URL(cfg.base);
          return parsed.protocol === 'https:' && parsed.host === base.host && parsed.pathname.includes('/storage/v1/object/public/broker-profiles/');
        } catch { return false; }
      };
      if (!displayName) return respond(res, 400, { error: 'Informe o nome público.' });
      if (!minimum && whatsapp && (whatsapp.length < 10 || whatsapp.length > 15)) return respond(res, 400, { error: 'Informe um WhatsApp válido com DDD.' });
      if (!validProfileUrl(photoUrl) || !validProfileUrl(documentUrl)) return respond(res, 400, { error: 'Foto e documento devem estar no armazenamento do BancoImob.' });
      const row = {
        user_id: user.id, display_name: displayName, creci,
        whatsapp, photo_url: photoUrl || null, creci_document_url: documentUrl,
        instagram_handle: instagramHandle, instagram_url: instagramUrl,
        access_level: current.access_level || 'maximo',
        can_view_owner_data: current.can_view_owner_data === true,
        updated_at: new Date().toISOString()
      };
      const saved = await dbRequest(cfg, 'mare_broker_profiles', 'POST', row, 'resolution=merge-duplicates,return=representation');
      const profile = Array.isArray(saved) ? saved[0] : saved;
      return respond(res, 200, { profile: profile || row });
    }

    const allowedOwnerKeys = async () => {
      if (String(user.email || '').toLowerCase() === ADMIN_EMAIL) return null;
      const profileRows = await dbRequest(cfg, 'mare_broker_profiles?user_id=eq.' + encodeURIComponent(user.id) + '&select=can_view_owner_data&limit=1');
      if (!profileRows?.[0]?.can_view_owner_data) return new Set();
      const ownHomes = await dbRequest(cfg, 'mare_imoveis?user_id=eq.' + encodeURIComponent(user.id) + '&select=proprietario&limit=1000');
      const accessRows = await dbRequest(cfg, 'mare_broker_home_access?broker_user_id=eq.' + encodeURIComponent(user.id) + '&select=imovel_id&limit=1000');
      const ids = [...new Set((accessRows || []).map(row => row.imovel_id).filter(id => UUID_RE.test(String(id || ''))))];
      const assignedHomes = ids.length ? await dbRequest(cfg, 'mare_imoveis?id=in.(' + ids.join(',') + ')&select=proprietario&limit=1000') : [];
      const names = [...(ownHomes || []), ...(assignedHomes || [])].map(home => ownerKey(home.proprietario || '')).filter(Boolean);
      return new Set(names);
    };
    if (req.method === 'GET' && action === 'list') {
      stage = 'loading owner profiles';
      const allowed = await allowedOwnerKeys();
      const rows = await dbRequest(cfg, 'mare_owner_profiles?select=owner_key,owner_name,details,updated_at&order=owner_name.asc');
      const owners = allowed === null ? (rows || []) : (rows || []).filter(row => allowed.has(row.owner_key));
      return respond(res, 200, { owners });
    }

    if (req.method === 'POST' && action === 'save') {
      if (String(user.email || '').toLowerCase() !== ADMIN_EMAIL) return respond(res, 403, { error: 'Somente o administrador pode editar dados do proprietário.' });
      stage = 'saving owner profile';
      const name = String(req.body?.ownerName || '').trim();
      if (!name) return respond(res, 400, { error: 'Informe o nome do proprietário.' });
      const allowed = await allowedOwnerKeys();
      const ownerKeyValue = ownerKey(name);
      if (allowed !== null && !allowed.has(ownerKeyValue)) return respond(res, 403, { error: 'Este proprietário não pertence a um anúncio autorizado para sua conta.' });
      const details = cleanDetails(req.body?.details);
      /* Cliente antigo/cache que não envia a chave não apaga o token:
       * se 'whatsapp' nem veio no pedido, o baú passa intacto. */
      if (!req.body?.details || !('whatsapp' in req.body.details)) {
        const existing = await dbRequest(cfg, 'mare_owner_profiles?select=details&owner_key=eq.' + encodeURIComponent(ownerKey(name)) + '&limit=1');
        const token = existing?.[0]?.details?.whatsapp;
        if (typeof token === 'string' && token !== '') details.whatsapp = token;
      }
      const row = {
        owner_key: ownerKeyValue,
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

return handler;
})();

/* ==========================================================================
 * SEÇÃO: team-users — usuários da equipe
 * Rota: GET/POST/PATCH /api/team-users (rewrite)
 * ========================================================================== */
const handleTeamUsers = (() => {
const clean = (value, max = 200) => String(value ?? '').trim().slice(0, max);
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MIME_EXT = {'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'};
const ADMIN_EMAIL = 'andrebronca60@gmail.com';

const RETURN_COOKIE = 'bi_admin_return';
function readReturnCookie(req, serviceKey) {
  const raw = String(req.headers.cookie || '').split(';').map(part => part.trim())
    .find(part => part.startsWith(RETURN_COOKIE + '='));
  if (!raw) return null;
  const value = decodeURIComponent(raw.slice(RETURN_COOKIE.length + 1));
  const parts = value.split('.');
  if (parts.length !== 2) return null;
  const expected = createHmac('sha256', serviceKey).update(parts[0]).digest('base64url');
  const supplied = Buffer.from(parts[1]), wanted = Buffer.from(expected);
  if (supplied.length !== wanted.length || !timingSafeEqual(supplied, wanted)) return null;
  try { return JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')); } catch { return null; }
}
function writeReturnCookie(res, req, payload, serviceKey) {
  const encoded = Buffer.from(JSON.stringify(payload || {})).toString('base64url');
  const signature = createHmac('sha256', serviceKey).update(encoded).digest('base64url');
  const secure = String(req.headers['x-forwarded-proto'] || req.headers.origin || '').startsWith('https') ? '; Secure' : '';
  res.setHeader('Set-Cookie', RETURN_COOKIE + '=' + encodeURIComponent(encoded + '.' + signature) +
    '; Path=/api/team-users; HttpOnly; SameSite=Strict; Max-Age=' + (payload ? 43200 : 0) + secure);
}
async function generateMagicToken(url, adminHeaders, email) {
  const response = await fetch(url + '/auth/v1/admin/generate_link', {
    method: 'POST', headers: adminHeaders,
    body: JSON.stringify({ type: 'magiclink', email })
  });
  const result = await response.json().catch(() => ({}));
  const tokenHash = result?.properties?.hashed_token || result?.hashed_token || '';
  if (!response.ok || !tokenHash) throw new Error('Não foi possível trocar de conta com segurança.');
  return tokenHash;
}

async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (!['GET', 'POST', 'PATCH'].includes(req.method)) return res.status(405).json({ error: 'Método não permitido.' });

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
    if (!serviceKey) return res.status(503).json({ error: 'Configure SUPABASE_SERVICE_ROLE_KEY no ambiente Preview e Production da Vercel para habilitar o gerenciamento de usuários.' });

    const adminHeaders = { apikey: serviceKey, Authorization: 'Bearer ' + serviceKey, 'Content-Type': 'application/json' };
    const isAdmin = String(currentUser.email || '').toLowerCase() === ADMIN_EMAIL;
    const queryAction = String(req.query?.action || '');

    /* Troca de conta (admin entra na conta do corretor e volta):
     * status/volta são chamados já logado na conta acessada, então
     * passam antes da trava de admin, validados pelo cookie assinado. */
    if (req.method === 'GET' && queryAction === 'impersonation-status') {
      const payload = readReturnCookie(req, serviceKey);
      const active = Boolean(payload && Number(payload.exp) > Date.now() && payload.targetId === currentUser.id);
      return res.status(200).json({ active, targetEmail: active ? currentUser.email : null, adminEmail: active ? payload.adminEmail : null });
    }
    if (req.method === 'POST' && queryAction === 'impersonate-clear') {
      /* Login normal (sem vir do admin): apaga qualquer cookie de volta
       * que tenha sobrado neste navegador. */
      writeReturnCookie(res, req, null, serviceKey);
      return res.status(200).json({ ok: true });
    }
    if (req.method === 'POST' && queryAction === 'impersonate-return') {
      const payload = readReturnCookie(req, serviceKey);
      if (!payload || Number(payload.exp) <= Date.now() || payload.targetId !== currentUser.id) {
        return res.status(403).json({ error: 'A sessão de troca de conta expirou. Entre novamente como administrador.' });
      }
      const adminResponse = await fetch(url + '/auth/v1/admin/users/' + encodeURIComponent(payload.adminId), { headers: adminHeaders });
      const adminUser = await adminResponse.json().catch(() => ({}));
      if (!adminResponse.ok || String(adminUser.email || '').toLowerCase() !== ADMIN_EMAIL) {
        return res.status(403).json({ error: 'Não foi possível validar a conta de administrador original.' });
      }
      const tokenHash = await generateMagicToken(url, adminHeaders, adminUser.email);
      writeReturnCookie(res, req, null, serviceKey);
      return res.status(200).json({ token_hash: tokenHash });
    }
    /* André e André60 são a mesma pessoa: foto, documento CRECI e dados
     * profissionais ficam iguais nas duas contas, para o link público
     * mostrar a foto/documento independente de qual conta gerou. */
    if (req.method === 'POST' && queryAction === 'sync-andre-profile') {
      const pair = ['andrebronca@gmail.com', 'andrebronca60@gmail.com'];
      const callerEmail = String(currentUser.email || '').toLowerCase();
      if (!pair.includes(callerEmail)) return res.status(403).json({ error: 'Sincronização disponível só para as contas do André.' });
      const idsByEmail = new Map([[callerEmail, currentUser.id]]);
      const usersById = new Map([[currentUser.id, currentUser]]);
      for (let page = 1; page <= 10 && idsByEmail.size < 2; page++) {
        const response = await fetch(url + '/auth/v1/admin/users?page=' + page + '&per_page=100', { headers: adminHeaders });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) break;
        const batch = Array.isArray(result.users) ? result.users : [];
        for (const user of batch) {
          const email = String(user.email || '').toLowerCase();
          if (pair.includes(email)) { idsByEmail.set(email, user.id); usersById.set(user.id, user); }
        }
        if (batch.length < 100) break;
      }
      const ids = [...idsByEmail.values()];
      const profileResponse = await fetch(
        url + '/rest/v1/mare_broker_profiles?user_id=in.(' + ids.join(',') + ')&select=user_id,display_name,whatsapp,creci,photo_url,creci_document_url,instagram_handle,instagram_url,is_active',
        { headers: adminHeaders }
      );
      let profileRowsResponse = profileResponse;
      if (!profileRowsResponse.ok) {
        profileRowsResponse = await fetch(
          url + '/rest/v1/mare_broker_profiles?user_id=in.(' + ids.join(',') + ')&select=user_id,display_name,whatsapp,creci,photo_url,creci_document_url,is_active',
          { headers: adminHeaders }
        );
      }
      if (!profileRowsResponse.ok) return res.status(502).json({ error: 'Não foi possível sincronizar o perfil.' });
      const rows = await profileRowsResponse.json().catch(() => []);
      const mine = (Array.isArray(rows) ? rows : []).find(row => row.user_id === currentUser.id) || {};
      const other = (Array.isArray(rows) ? rows : []).find(row => row.user_id !== currentUser.id) || {};
      /* Instagram pode estar só no user_metadata (sem migration): lê das
       * duas contas para não apagar nem deixar de sincronizar. */
      const metas = ids.map(id => usersById.get(id)?.user_metadata || {});
      const metaIg = key => metas.map(meta => meta[key]).find(Boolean) || null;
      const merged = {
        display_name: mine.display_name || other.display_name || 'André Bronca',
        whatsapp: mine.whatsapp || other.whatsapp || '',
        creci: mine.creci || other.creci || '',
        photo_url: mine.photo_url || other.photo_url || null,
        creci_document_url: mine.creci_document_url || other.creci_document_url || null,
        instagram_handle: mine.instagram_handle || other.instagram_handle || metaIg('instagram_handle'),
        instagram_url: mine.instagram_url || other.instagram_url || metaIg('instagram_url'),
        updated_at: new Date().toISOString()
      };
      for (const id of ids) {
        const upsert = await fetch(url + '/rest/v1/mare_broker_profiles', {
          method: 'POST',
          headers: { ...adminHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ user_id: id, ...merged })
        });
        if (!upsert.ok) {
          const { instagram_handle: _ih, instagram_url: _iu, ...basicMerged } = merged;
          const retry = await fetch(url + '/rest/v1/mare_broker_profiles', {
            method: 'POST',
            headers: { ...adminHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
            body: JSON.stringify({ user_id: id, ...basicMerged })
          });
          if (retry.ok) continue;
          console.error('[BancoImob andre sync] upsert failed', upsert.status, (await upsert.text().catch(() => '')).slice(0, 250));
          return res.status(502).json({ error: 'Não foi possível sincronizar o perfil entre as contas.' });
        }
      }
      /* Mesmo Instagram no user_metadata das duas contas: é de lá que o
       * anúncio e a página CRECI leem quando não há coluna no banco. */
      if (merged.instagram_handle || merged.instagram_url) {
        for (const id of ids) {
          const existing = usersById.get(id)?.user_metadata || {};
          if (existing.instagram_handle === merged.instagram_handle && existing.instagram_url === merged.instagram_url) continue;
          await fetch(url + '/auth/v1/admin/users/' + encodeURIComponent(id), {
            method: 'PUT',
            headers: adminHeaders,
            body: JSON.stringify({ user_metadata: { ...existing, instagram_handle: merged.instagram_handle, instagram_url: merged.instagram_url } })
          }).catch(() => null);
        }
      }
      return res.status(200).json({ profile: merged });
    }
    if (!isAdmin) {
      return res.status(403).json({ error: 'Somente o administrador pode gerenciar acessos.' });
    }
    if (req.method === 'POST' && queryAction === 'impersonate-start') {
      const startBody = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
      const targetId = clean(startBody.targetUserId, 64);
      if (!UUID_RE.test(targetId) || targetId === currentUser.id) {
        return res.status(400).json({ error: 'Selecione outra conta válida.' });
      }
      const targetResponse = await fetch(url + '/auth/v1/admin/users/' + encodeURIComponent(targetId), { headers: adminHeaders });
      const targetUser = await targetResponse.json().catch(() => ({}));
      const target = targetUser.user || targetUser;
      if (!targetResponse.ok || !target.id || String(target.email || '').toLowerCase() === ADMIN_EMAIL) {
        return res.status(404).json({ error: 'A conta selecionada não foi encontrada ou não pode ser acessada.' });
      }
      if (target.banned_until && new Date(target.banned_until).getTime() > Date.now()) {
        return res.status(400).json({ error: 'Esta conta está desativada. Reative antes de entrar nela.' });
      }
      const tokenHash = await generateMagicToken(url, adminHeaders, target.email);
      writeReturnCookie(res, req, {
        adminId: currentUser.id, adminEmail: currentUser.email,
        targetId: target.id, exp: Date.now() + 12 * 60 * 60 * 1000
      }, serviceKey);
      return res.status(200).json({ token_hash: tokenHash, targetEmail: target.email });
    }
    const readAdminUser = async userId => {
      const response = await fetch(url + '/auth/v1/admin/users/' + encodeURIComponent(userId), { headers: adminHeaders });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error('Não foi possível localizar esta conta de corretor.');
      return result.user || result;
    };
    const validPublicStorageUrl = value => {
      if (!value) return true;
      try {
        const parsed = new URL(String(value)),base = new URL(url);
        return parsed.protocol === 'https:' && parsed.host === base.host && parsed.pathname.includes('/storage/v1/object/public/broker-profiles/');
      } catch { return false; }
    };
    const cleanAccessLevel = value => ['minimo','intermediario','maximo'].includes(String(value || '')) ? String(value) : '';
    const cleanAllowedHomeIds = value => [...new Set((Array.isArray(value) ? value : []).map(id => String(id || '').trim()).filter(id => UUID_RE.test(id)))].slice(0, 300);
    const validateAllowedHomes = async ids => {
      if (!ids.length) return [];
      const response = await fetch(url + '/rest/v1/mare_imoveis?id=in.(' + ids.join(',') + ')&select=id', { headers: adminHeaders });
      if (!response.ok) throw new Error('Não foi possível validar os anúncios selecionados.');
      const rows = await response.json().catch(() => []);
      if (!Array.isArray(rows) || rows.length !== ids.length) throw new Error('Um ou mais anúncios selecionados não existem mais.');
      return ids;
    };
    const replaceHomeAccess = async (userId, ids) => {
      const deleted = await fetch(url + '/rest/v1/mare_broker_home_access?broker_user_id=eq.' + encodeURIComponent(userId), {
        method: 'DELETE', headers: { ...adminHeaders, Prefer: 'return=minimal' }
      });
      if (!deleted.ok) throw new Error('Não foi possível atualizar os anúncios autorizados.');
      if (!ids.length) return;
      const response = await fetch(url + '/rest/v1/mare_broker_home_access', {
        method: 'POST',
        headers: { ...adminHeaders, Prefer: 'return=minimal' },
        body: JSON.stringify(ids.map(imovel_id => ({ broker_user_id: userId, imovel_id, assigned_by: currentUser.id })))
      });
      if (!response.ok) throw new Error('Não foi possível salvar todos os anúncios autorizados.');
    };

    if (req.method === 'GET') {
      const allUsers = [];
      for (let page = 1; page <= 10; page++) {
        const response = await fetch(url + '/auth/v1/admin/users?page=' + page + '&per_page=100', { headers: adminHeaders });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) return res.status(502).json({ error: 'Não foi possível consultar os usuários.' });
        const batch = Array.isArray(result.users) ? result.users : [];
        allUsers.push(...batch);
        if (batch.length < 100) break;
      }
      let profiles = [];
      const profileResponse = await fetch(url + '/rest/v1/mare_broker_profiles?select=user_id,display_name,whatsapp,creci,photo_url,creci_document_url,is_active,access_level,can_view_owner_data', { headers: adminHeaders });
      if (profileResponse.ok) profiles = await profileResponse.json().catch(() => []);
      const accessResponse = await fetch(url + '/rest/v1/mare_broker_home_access?select=broker_user_id,imovel_id', { headers: adminHeaders });
      const accessRows = accessResponse.ok ? await accessResponse.json().catch(() => []) : [];
      const homesByUser = new Map();
      for (const row of Array.isArray(accessRows) ? accessRows : []) {
        if (!homesByUser.has(row.broker_user_id)) homesByUser.set(row.broker_user_id, []);
        homesByUser.get(row.broker_user_id).push(row.imovel_id);
      }
      const profilesByUser = new Map((Array.isArray(profiles) ? profiles : []).map(profile => [profile.user_id, {
        ...profile, allowed_home_ids: homesByUser.get(profile.user_id) || []
      }]));
      const users = allUsers.map(user => {
        const profile = profilesByUser.get(user.id) || null;
        const banned = Boolean(user.banned_until && new Date(user.banned_until).getTime() > Date.now());
        return {
          id: user.id,
          email: user.email,
          name: clean(user.user_metadata?.full_name || user.user_metadata?.name || ''),
          created_at: user.created_at,
          last_sign_in_at: user.last_sign_in_at,
          role: String(user.email || '').toLowerCase() === ADMIN_EMAIL ? 'Administrador' : 'Corretor',
          active: !banned && profile?.is_active !== false,
          profile
        };
      });
      return res.status(200).json({ users });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});


    if (req.method === 'PATCH' && body.action === 'delete') {
      /* Excluir conta transferindo os imóveis (e o que anda com eles)
       * para o admin antes de apagar o usuário. Sem a transferência, o
       * delete no Auth apagaria tudo em cascata (FK on delete cascade).
       * Se qualquer transferência falhar, nada é excluído. */
      const userId = clean(body.userId, 64);
      if (!UUID_RE.test(userId) || userId === currentUser.id) return res.status(400).json({ error: 'Conta inválida para exclusão.' });
      const targetUser = await readAdminUser(userId);
      if (String(targetUser.email || '').toLowerCase() === ADMIN_EMAIL) return res.status(403).json({ error: 'A conta administradora não pode ser excluída.' });
      if (clean(body.confirmEmail, 254).toLowerCase() !== String(targetUser.email || '').toLowerCase()) {
        return res.status(400).json({ error: 'Digite o e-mail da conta para confirmar a exclusão.' });
      }
      const transferTables = ['mare_imoveis','mare_fotos_imovel','mare_reservas','mare_precos_imovel','mare_periodos','mare_ofertas','mare_oferta_imoveis','mare_importacoes','mare_contract_handoffs'];
      let transferredHomes = 0;
      const countResponse = await fetch(url + '/rest/v1/mare_imoveis?user_id=eq.' + encodeURIComponent(userId) + '&select=id', { headers: adminHeaders });
      if (countResponse.ok) { const rows = await countResponse.json().catch(() => []); transferredHomes = Array.isArray(rows) ? rows.length : 0; }
      for (const table of transferTables) {
        const response = await fetch(url + '/rest/v1/' + table + '?user_id=eq.' + encodeURIComponent(userId), {
          method: 'PATCH',
          headers: { ...adminHeaders, Prefer: 'return=minimal' },
          body: JSON.stringify({ user_id: currentUser.id })
        });
        if (response.status === 404) continue;
        if (!response.ok) {
          console.error('[BancoImob team users] transfer failed', table, response.status, (await response.text().catch(() => '')).slice(0, 250));
          return res.status(502).json({ error: 'Não foi possível transferir os dados (' + table + '). A conta NÃO foi excluída.' });
        }
      }
      const deleteResponse = await fetch(url + '/auth/v1/admin/users/' + encodeURIComponent(userId), {
        method: 'DELETE', headers: adminHeaders
      });
      if (!deleteResponse.ok) {
        console.error('[BancoImob team users] delete failed', deleteResponse.status, (await deleteResponse.text().catch(() => '')).slice(0, 250));
        return res.status(502).json({ error: 'Os imóveis foram transferidos, mas a conta não pôde ser excluída. Tente novamente.' });
      }
      return res.status(200).json({ deleted: true, email: targetUser.email, transferredHomes });
    }

    if (req.method === 'PATCH' && body.action === 'upload-token') {
      const userId = clean(body.userId, 64), kind = clean(body.kind, 20), contentType = clean(body.contentType, 80), extension = clean(body.extension, 8);
      if (!UUID_RE.test(userId)) return res.status(400).json({ error: 'Conta de corretor inválida.' });
      const user = await readAdminUser(userId);
      if (String(user.email || '').toLowerCase() === ADMIN_EMAIL) return res.status(403).json({ error: 'O perfil administrador não pode ser editado por esta tela.' });
      const allowed = kind === 'photo' ? ['image/jpeg','image/png','image/webp'] : kind === 'document' ? ['application/pdf','image/jpeg','image/png','image/webp'] : [];
      if (!allowed.includes(contentType) || MIME_EXT[contentType] !== extension) return res.status(400).json({ error: 'Formato de arquivo não permitido.' });
      const path = userId + '/' + (kind === 'photo' ? 'perfil' : 'creci-documento') + '-' + Date.now() + '-' + randomUUID() + '.' + extension;
      const adminStorage = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
      const signed = await adminStorage.storage.from('broker-profiles').createSignedUploadUrl(path);
      if (signed.error || !signed.data?.token) {
        console.error('[BancoImob team users] signed upload failed:', signed.error?.message || 'missing upload token');
        return res.status(502).json({ error: 'Não foi possível preparar o envio do arquivo.' });
      }
      return res.status(200).json({ path, token: signed.data.token });
    }

    if (req.method === 'PATCH' && body.action === 'update') {
      const userId = clean(body.userId, 64);
      if (!UUID_RE.test(userId)) return res.status(400).json({ error: 'Conta de corretor inválida.' });
      const targetUser = await readAdminUser(userId);
      if (String(targetUser.email || '').toLowerCase() === ADMIN_EMAIL) return res.status(403).json({ error: 'A conta administradora não pode ser alterada por esta tela.' });

      const password = String(body.password || '');
      if (password && (password.length < 10 || password.length > 128)) return res.status(400).json({ error: 'A nova senha deve ter entre 10 e 128 caracteres.' });
      const name = body.name === undefined ? clean(targetUser.user_metadata?.full_name || targetUser.user_metadata?.name || '',100) : clean(body.name,100);
      if (!name) return res.status(400).json({ error: 'Informe o nome público do corretor.' });
      const whatsapp = body.whatsapp === undefined ? '' : clean(body.whatsapp,24).replace(/\D/g,'');
      if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 15)) return res.status(400).json({ error: 'Informe um WhatsApp válido com DDD.' });
      const creci = body.creci === undefined ? '' : clean(body.creci,30);
      const currentBan = Boolean(targetUser.banned_until && new Date(targetUser.banned_until).getTime() > Date.now());
      const active = typeof body.active === 'boolean' ? body.active : !currentBan;
      const photoUrl = body.photo_url === undefined ? null : clean(body.photo_url,2048);
      const documentUrl = body.creci_document_url === undefined ? null : clean(body.creci_document_url,2048);
      if (!validPublicStorageUrl(photoUrl) || !validPublicStorageUrl(documentUrl)) {
        return res.status(400).json({ error: 'Foto e documento devem ser arquivos públicos do BancoImob.' });
      }

      const oldProfileResponse = await fetch(url + '/rest/v1/mare_broker_profiles?user_id=eq.' + encodeURIComponent(userId) + '&select=user_id,display_name,whatsapp,creci,photo_url,creci_document_url,instagram_handle,instagram_url,is_active,access_level,can_view_owner_data', { headers: adminHeaders });
      if (!oldProfileResponse.ok) return res.status(502).json({ error: 'Não foi possível consultar o perfil atual.' });
      const oldRows = await oldProfileResponse.json().catch(() => []);
      const old = Array.isArray(oldRows) && oldRows[0] ? oldRows[0] : {};
      const accessLevel = body.accessLevel === undefined ? (cleanAccessLevel(old.access_level) || 'maximo') : cleanAccessLevel(body.accessLevel);
      const canViewOwnerData = body.canViewOwnerData === undefined ? old.can_view_owner_data !== false : body.canViewOwnerData === true;
      const allowedHomeIds = body.allowedHomeIds === undefined ? null : cleanAllowedHomeIds(body.allowedHomeIds);
      if (!accessLevel) return res.status(400).json({ error: 'Selecione um nível de acesso válido.' });
      if (allowedHomeIds) {
        try { await validateAllowedHomes(allowedHomeIds); }
        catch (error) { return res.status(400).json({ error: error.message }); }
      }
      const oldAccessResponse = await fetch(url + '/rest/v1/mare_broker_home_access?broker_user_id=eq.' + encodeURIComponent(userId) + '&select=imovel_id', { headers: adminHeaders });
      const oldAccessRows = oldAccessResponse.ok ? await oldAccessResponse.json().catch(() => []) : [];
      const oldAllowedHomeIds = (Array.isArray(oldAccessRows) ? oldAccessRows : []).map(row => row.imovel_id);
      const isMinimum = accessLevel === 'minimo';
      const profile = {
        user_id: userId,
        display_name: name,
        whatsapp: isMinimum ? '' : (body.whatsapp === undefined ? String(old.whatsapp || '') : whatsapp),
        creci: body.creci === undefined ? String(old.creci || '') : creci,
        photo_url: body.photo_url === undefined ? (old.photo_url || null) : (photoUrl || null),
        creci_document_url: isMinimum ? null : (body.creci_document_url === undefined ? (old.creci_document_url || null) : (documentUrl || null)),
        instagram_handle: isMinimum ? null : (old.instagram_handle || null),
        instagram_url: isMinimum ? null : (old.instagram_url || null),
        access_level: accessLevel,
        can_view_owner_data: canViewOwnerData,
        is_active: active,
        updated_at: new Date().toISOString()
      };

      const profileMethod = oldRows?.length ? 'PATCH' : 'POST';
      const profilePath = oldRows?.length ? 'mare_broker_profiles?user_id=eq.' + encodeURIComponent(userId) : 'mare_broker_profiles';
      const profileResponse = await fetch(url + '/rest/v1/' + profilePath, {
        method: profileMethod,
        headers: { ...adminHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
        body: JSON.stringify(profile)
      });
      if (!profileResponse.ok) {
        console.error('[BancoImob team users] profile update failed:', (await profileResponse.text().catch(() => '')).slice(0,250));
        return res.status(502).json({ error: 'Não foi possível salvar o perfil do corretor. A conta não foi alterada.' });
      }

      if (allowedHomeIds) {
        try {
          await replaceHomeAccess(userId, allowedHomeIds);
        } catch (error) {
          await fetch(url + '/rest/v1/mare_broker_profiles?user_id=eq.' + encodeURIComponent(userId), {
            method: 'PATCH', headers: { ...adminHeaders, Prefer: 'return=minimal' }, body: JSON.stringify(old)
          }).catch(() => {});
          await replaceHomeAccess(userId, oldAllowedHomeIds).catch(() => {});
          return res.status(502).json({ error: error.message || 'Não foi possível salvar os anúncios autorizados.' });
        }
      }
      const userPayload = {
        user_metadata: { ...(targetUser.user_metadata || {}), full_name: name },
        ban_duration: active ? 'none' : '876000h'
      };
      if (password) userPayload.password = password;
      const authUpdate = await fetch(url + '/auth/v1/admin/users/' + encodeURIComponent(userId), {
        method: 'PUT', headers: adminHeaders, body: JSON.stringify(userPayload)
      });
      if (!authUpdate.ok) {
        let rollbackOk = false;
        if (oldRows?.length) {
          const rollback = await fetch(url + '/rest/v1/mare_broker_profiles?user_id=eq.' + encodeURIComponent(userId), {
            method: 'PATCH',
            headers: { ...adminHeaders, Prefer: 'return=minimal' },
            body: JSON.stringify(old)
          });
          rollbackOk = rollback.ok;
        } else {
          const rollback = await fetch(url + '/rest/v1/mare_broker_profiles?user_id=eq.' + encodeURIComponent(userId), {
            method: 'DELETE', headers: adminHeaders
          });
          rollbackOk = rollback.ok;
        }
        if (allowedHomeIds) await replaceHomeAccess(userId, oldAllowedHomeIds).catch(() => {});
        console.error('[BancoImob team users] auth update failed; profile rollback ' + (rollbackOk ? 'succeeded' : 'failed'));
        return res.status(502).json({ error: 'Não foi possível atualizar a conta ou a senha do corretor.' + (rollbackOk ? ' Os dados do perfil foram restaurados.' : ' Confira o perfil antes de tentar novamente.') });
      }
      return res.status(200).json({ user: { id: userId, email: targetUser.email, name, active, accessLevel, canViewOwnerData, allowedHomeIds: allowedHomeIds || oldAllowedHomeIds }, passwordChanged: Boolean(password) });
    }

    if (req.method !== 'POST') return res.status(400).json({ error: 'Ação administrativa inválida.' });
    const name = clean(body.name, 100);
    const email = clean(body.email, 254).toLowerCase();
    const password = String(body.password || '');
    const accessLevel = cleanAccessLevel(body.accessLevel || 'minimo');
    const canViewOwnerData = body.canViewOwnerData === true;
    const allowedHomeIds = cleanAllowedHomeIds(body.allowedHomeIds);
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Informe nome e e-mail válidos.' });
    if (email === ADMIN_EMAIL) return res.status(400).json({ error: 'Este e-mail já é reservado ao administrador.' });
    if (password.length < 10 || password.length > 128) return res.status(400).json({ error: 'A senha inicial deve ter entre 10 e 128 caracteres.' });
    if (!accessLevel) return res.status(400).json({ error: 'Selecione um nível de acesso válido.' });
    if (!allowedHomeIds.length) return res.status(400).json({ error: 'Autorize pelo menos um anúncio para este acesso.' });
    try { await validateAllowedHomes(allowedHomeIds); }
    catch (error) { return res.status(400).json({ error: error.message }); }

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
    const createdUserId = String(result.id || result.user?.id || '');
    let profileReady = false;
    if (createdUserId) {
      try {
        const profileResponse = await fetch(url + '/rest/v1/mare_broker_profiles', {
          method: 'POST',
          headers: { ...adminHeaders, Prefer: 'resolution=merge-duplicates,return=minimal' },
          body: JSON.stringify({ user_id: createdUserId, display_name: name, whatsapp: '', creci: '', photo_url: null, creci_document_url: null, is_active: true, access_level: accessLevel, can_view_owner_data: canViewOwnerData })
        });
        profileReady = profileResponse.ok;
        if (!profileReady) console.error('[BancoImob team users] profile bootstrap HTTP ' + profileResponse.status, (await profileResponse.text().catch(() => '')).slice(0, 250));
        if (profileReady) {
          try { await replaceHomeAccess(createdUserId, allowedHomeIds); }
          catch (error) {
            await fetch(url + '/auth/v1/admin/users/' + encodeURIComponent(createdUserId), { method: 'DELETE', headers: adminHeaders }).catch(() => {});
            profileReady = false;
            console.error('[BancoImob team users] home assignment failed:', error?.message || error);
          }
        }
      } catch (error) {
        console.error('[BancoImob team users] profile bootstrap failed:', error?.message || error);
      }
    }
    if (!profileReady && createdUserId) await fetch(url + '/auth/v1/admin/users/' + encodeURIComponent(createdUserId), { method: 'DELETE', headers: adminHeaders }).catch(() => {});
    return profileReady
      ? res.status(201).json({ user: { id: createdUserId, email: result.email || email, name, role: 'Corretor', active: true, accessLevel, canViewOwnerData, allowedHomeIds }, profileReady })
      : res.status(502).json({ error: 'A conta não foi concluída porque não foi possível configurar os anúncios autorizados. Tente novamente.' });
  } catch (error) {
    console.error('[BancoImob team users]', error?.message || error);
    return res.status(502).json({ error: error?.message || 'Falha ao acessar o serviço de autenticação.' });
  }
}

return handler;
})();
/* ==========================================================================
 * ROTEADOR — decide a seção pelo parâmetro interno __route (só o rewrite
 * de vercel.json manda esse parâmetro; quem chama de fora não muda nada).
 * ========================================================================== */
export default async function handler(req, res) {
  const route = String(req.query?.__route || '');
  if (req.query) delete req.query.__route;
  if (route === 'team-users') return handleTeamUsers(req, res);
  return handleOwnerProfile(req, res);
}
