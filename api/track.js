/* BancoImob — recebe eventos de acesso dos anúncios públicos.
 * Robôs (prévia do WhatsApp/Facebook, Google etc.) não contam como pessoa.
 * Falha em silêncio (204): analytics nunca pode quebrar a página do anúncio,
 * inclusive antes de a tabela mare_anuncio_eventos existir no Supabase.
 * Sem IP bruto gravado. Escrita só via service_role (RLS fecha o resto). */

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EVENT_TYPES = new Set(['pageview', 'engagement', 'gallery_open', 'whatsapp_click', 'identify']);
const SECTIONS = new Set(['fotos', 'descricao', 'contato', 'fim']);
const DEVICES = new Set(['celular', 'tablet', 'pc']);
const BOT_UA = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|facebot|whatsapp|telegrambot|discordbot|slackbot|twitterbot|linkedinbot|pinterest|googlebot|google-inspectiontool|adsbot|mediapartners|applebot|duckduckbot|baiduspider|yandex|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|headlesschrome|phantomjs|lighthouse|pagespeed|preview|curl\/|wget|python-requests|axios|node-fetch/i;

function text(value, max) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}
function intIn(value, min, max) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, n));
}
function origemOf(event) {
  const utm = text(event.utm_source, 120).toLowerCase();
  const ref = text(event.referrer, 300).toLowerCase();
  if (/whatsapp|wa\.me/.test(utm) || /whatsapp/.test(ref)) return 'whatsapp';
  if (/google/.test(utm) || /(^|\/\/|\.)google\./.test(ref)) return 'google';
  if (/instagram/.test(utm) || /instagram\.com/.test(ref)) return 'instagram';
  if (/facebook|fb\b/.test(utm) || /facebook\.com/.test(ref)) return 'facebook';
  if (!ref && !utm) return 'direto';
  return 'outros';
}
function cleanEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = text(raw.type, 30);
  if (!EVENT_TYPES.has(type)) return null;
  const imovelId = text(raw.imovel_id, 40);
  const visitorId = text(raw.visitor_id, 64);
  const sessionId = text(raw.session_id, 64);
  if (!UUID.test(imovelId) || !UUID.test(visitorId) || !UUID.test(sessionId)) return null;
  const sections = Array.isArray(raw.sections)
    ? [...new Set(raw.sections.map(s => text(s, 20)).filter(s => SECTIONS.has(s)))]
    : [];
  return {
    imovel_id: imovelId,
    visitor_id: visitorId,
    session_id: sessionId,
    event_type: type,
    visitor_name: text(raw.visitor_name, 80) || null,
    duration_seconds: intIn(raw.duration_seconds, 0, 86400),
    scroll_pct: intIn(raw.scroll_pct, 0, 100),
    sections,
    max_photo_index: intIn(raw.max_photo_index, 0, 1000),
    photo_total: intIn(raw.photo_total, 0, 1000),
    referrer: text(raw.referrer, 300) || null,
    origem: origemOf(raw),
    device_type: DEVICES.has(text(raw.device_type, 10)) ? text(raw.device_type, 10) : null,
    browser: text(raw.browser, 40) || null,
    os: text(raw.os, 40) || null,
    language: text(raw.language, 20) || null,
    screen_width: intIn(raw.screen_width, 0, 10000),
    screen_height: intIn(raw.screen_height, 0, 10000),
    utm_source: text(raw.utm_source, 120) || null,
    utm_medium: text(raw.utm_medium, 120) || null,
    utm_campaign: text(raw.utm_campaign, 120) || null
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(204).end();
  try {
    const ua = String(req.headers['user-agent'] || '');
    if (!ua || BOT_UA.test(ua)) return res.status(204).end();
    const length = Number(req.headers['content-length'] || 0);
    if (length > 32768) return res.status(204).end();

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { return res.status(204).end(); }
    }
    const list = Array.isArray(body?.events) ? body.events.slice(0, 20) : [];
    const rows = list.map(cleanEvent).filter(Boolean);
    if (!rows.length) return res.status(204).end();

    const base = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
    if (!base || !secret) return res.status(204).end();

    const response = await fetch(base + '/rest/v1/mare_anuncio_eventos', {
      method: 'POST',
      headers: {
        apikey: secret,
        Authorization: 'Bearer ' + secret,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(rows)
    });
    if (!response.ok) {
      /* Tabela ainda não criada (migration pendente) ou erro transitório:
       * silêncio para o visitante; detalhe só no log do servidor. */
      const detail = await response.text().catch(() => '');
      console.error('[BancoImob track] insert HTTP ' + response.status, detail.slice(0, 300));
    }
  } catch (error) {
    console.error('[BancoImob track]', error?.message || error);
  }
  return res.status(204).end();
}
