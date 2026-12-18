/* ==========================================================================
 * api/import-url.js — endpoints de IMPORTAÇÃO (2 em 1 arquivo)
 *
 * Mapa de rotas (URLs externas inalteradas):
 *   POST /api/import-url    -> seção "import-url"   (rota nativa deste arquivo)
 *   POST /api/import-image  -> seção "import-image" (rewrite em vercel.json
 *                              para /api/import-url?__route=image)
 *
 * Consolidação de 2026-12-13 para liberar vagas no limite de 12 funções
 * serverless do plano Hobby da Vercel, sem mudar comportamento. Cada seção
 * abaixo é o arquivo original correspondente, isolado no seu próprio escopo.
 * Para mexer num endpoint, edite só a seção dele.
 * ========================================================================== */

/* ==========================================================================
 * SEÇÃO: import-url — importar anúncio por link
 * Rota: POST /api/import-url
 * Código original preservado abaixo, isolado nesta seção.
 * ========================================================================== */
const handleImportUrl = (() => {
const ALLOWED_HOST = /(^|\.)(temporadalivre\.com|casatemporada\.com|airbnb\.com|airbnb\.com\.br)$/i;

function decodeHtml(value = '') {
  return String(value)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
}

function meta(html, ...keys) {
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const key of keys) {
    for (const tag of tags) {
      const name = tag.match(/\b(?:property|name|itemprop)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
      if (name !== key.toLowerCase()) continue;
      const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1];
      if (content !== undefined) return decodeHtml(content);
    }
  }
  return '';
}

function validUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !ALLOWED_HOST.test(url.hostname) || url.username || url.password) {
    throw new Error('Por segurança, use um link HTTPS do TemporadaLivre, CasaTemporada ou Airbnb.');
  }
  return url;
}

async function readWithReaderHtml(url) {
  const readerUrl = 'https://r.jina.ai/http://' + url.hostname + url.pathname + url.search;
  const response = await fetch(readerUrl, {
    signal: AbortSignal.timeout(25000),
    headers: {
      'Accept': 'text/html',
      'X-Return-Format': 'html',
      'User-Agent': 'BancoImob-Listing-Importer/2.0'
    }
  });
  if (!response.ok) throw new Error('O leitor alternativo não conseguiu abrir o HTML do anúncio.');
  const html = (await response.text()).slice(0, 2_000_000);
  if (html.length < 80 || !(/<html/i.test(html) || /<body/i.test(html) || /<img/i.test(html))) return '';
  return html;
}

async function readWithReader(url) {
  const readerUrl = 'https://r.jina.ai/http://' + url.hostname + url.pathname + url.search;
  const response = await fetch(readerUrl, {
    signal: AbortSignal.timeout(18000),
    headers: { 'Accept': 'text/plain', 'User-Agent': 'BancoImob-Listing-Importer/1.0' }
  });
  if (!response.ok) throw new Error('O leitor alternativo não conseguiu abrir o anúncio.');
  const text = (await response.text()).slice(0, 1_500_000);
  if (text.length < 80) throw new Error('A página não retornou conteúdo suficiente.');
  return text;
}

function readerImages(text, base) {
  const found = [];
  const re = /!\[[^\]]*\]\((https:\/\/[^)\s]+)(?:\s+[^)]*)?\)/gi;
  for (const match of text.matchAll(re)) {
    const url = absoluteImage(match[1], base);
    if (url && !found.includes(url)) found.push(url);
  }
  return found;
}


function casaTemporadaImages(html, base) {
  const found = [];
  const seen = new Set();
  const add = raw => {
    if (!raw || typeof raw !== 'string') return;
    let value = decodeHtml(raw).replace(/\\\//g, '/').replace(/\\u0026/gi, '&').trim();
    if (!value) return;
    // Caminhos codificados em scripts precisam virar caminhos absolutos, não URLs relativas à página.
    if (!/^(?:https?:)?\/\//i.test(value) && !value.startsWith('/')) {
      try {
        const decodedPath = decodeURIComponent(value);
        if (/^\/?uploads\/anuncios\/fotos\//i.test(decodedPath)) {
          value = decodedPath.startsWith('/') ? decodedPath : '/' + decodedPath;
        }
      } catch {}
    }
    try {
      let url = new URL(value, base);
      // CasaTemporada entrega miniaturas via timthumb; recuperar o arquivo original.
      if (/\/timthumb\.php$/i.test(url.pathname)) {
        const original = url.searchParams.get('src');
        if (original) {
          const decoded = decodeURIComponent(original);
          if (/\/uploads\/anuncios\/fotos\//i.test(decoded)) {
            url = new URL(decoded, base);
          }
        }
      }
      if (url.protocol !== 'https:' || url.hostname.toLowerCase() !== new URL(base).hostname.toLowerCase()) return;
      if (!/\/uploads\/anuncios\/fotos\//i.test(decodeURIComponent(url.pathname))) return;
      url.search = '';
      url.hash = '';
      const finalUrl = url.toString();
      if (!seen.has(finalUrl)) { seen.add(finalUrl); found.push(finalUrl); }
    } catch {}
  };

  // Todas as imagens declaradas em tags, atributos lazy-load e srcsets.
  const tags = html.match(/<(?:img|source)\b[^>]*>/gi) || [];
  for (const tag of tags) {
    for (const name of ['src','data-src','data-original','data-lazy-src','data-image','data-full','data-zoom-image']) {
      const value = attr(tag, name);
      if (value) add(value);
    }
    for (const name of ['srcset','data-srcset']) {
      const value = attr(tag, name);
      if (value) for (const item of value.split(',')) add(item.trim().split(/\s+/)[0]);
    }
  }

  // Captura caminhos que estejam escondidos em scripts, atributos ou strings escapadas.
  const patterns = [
    /(?:https?:)?\\?\/\\?\/[^"'\\\s<>]*?\/uploads\/anuncios\/fotos\/[^"'\\\s<>?]+(?:\.(?:jpe?g|png|webp|avif))/gi,
    /(?:%2F|\/)uploads(?:%2F|\/)anuncios(?:%2F|\/)fotos(?:%2F|\/)[^"'&\\\s<>]+?\.(?:jpe?g|png|webp|avif)/gi
  ];
  for (const pattern of patterns) {
    for (const match of html.matchAll(pattern)) add(match[0]);
  }
  return found;
}

async function casaTemporadaExtraImages(html, base) {
  const paths = [...html.matchAll(/data-modal-anuncio=["']([^"']+--picture-\d+)["']/gi)]
    .map(match => decodeHtml(match[1]));
  const uniquePaths = [...new Set(paths)];
  const known = new Set();
  const results = [];
  const addFrom = fragment => {
    for (const url of casaTemporadaImages(fragment, base)) {
      if (!known.has(url)) { known.add(url); results.push(url); }
    }
  };

  // As fotos visíveis no HTML inicial são incluídas primeiro.
  addFrom(html);
  const prefix = uniquePaths[0]?.replace(/--picture-\d+$/, '');
  if (!prefix) return results;

  // A galeria completa é servida pelo modal AJAX e exige uma sessão PHP.
  const listingUrl = new URL(prefix, base);
  const browserHeaders = {
    'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.8154.6 Safari/537.36',
    'Accept-Language': 'pt-BR',
    'Sec-CH-UA': '"HeadlessChrome";v="159", "Not/A)Brand";v="8", "Chromium";v="159"',
    'Sec-CH-UA-Mobile': '?0',
    'Sec-CH-UA-Platform': '"Linux"'
  };

  try {
    const pageResponse = await fetch(listingUrl, {
      signal: AbortSignal.timeout(15000),
      headers: {
        ...browserHeaders,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Sec-Fetch-User': '?1',
        'Upgrade-Insecure-Requests': '1'
      }
    });
    if (!pageResponse.ok) return results;

    const setCookies = typeof pageResponse.headers.getSetCookie === 'function'
      ? pageResponse.headers.getSetCookie()
      : [pageResponse.headers.get('set-cookie') || ''];
    const cookie = setCookies.map(value => value.split(';')[0]).filter(Boolean).join('; ');
    if (!cookie) return results;

    const modalUrl = new URL(prefix + '--picture-0', base);
    const modalResponse = await fetch(modalUrl, {
      signal: AbortSignal.timeout(15000),
      headers: {
        ...browserHeaders,
        'Accept': '*/*',
        'Cookie': cookie,
        'Referer': listingUrl.toString(),
        'Sec-Fetch-Dest': 'empty',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Site': 'same-origin',
        'X-Requested-With': 'XMLHttpRequest'
      }
    });
    if (!modalResponse.ok) return results;
    const fragment = (await modalResponse.text()).slice(0, 1_000_000);
    addFrom(fragment);
  } catch {
    // Mantém as fotos já encontradas no HTML inicial caso o modal esteja indisponível.
  }

  return results;
}
function absoluteImage(raw, base) {
  try {
    const url = new URL(decodeHtml(String(raw).replace(/\\\//g, '/').trim()), base);
    if (url.protocol !== 'https:' || url.href === new URL(base).href) return '';
    const path = decodeURIComponent(url.pathname + ' ' + url.search).toLowerCase();
    const bad = /(^|[\\/_-])(logo|avatar|icon|sprite|placeholder|loading|pixel|flag|bandeira|keyboard|arrow|eye|password|visibility|captcha|emoji|favicon|badge|arrowkeys|country-flag|brasil)([\\/_-]|$)/i;
    if (bad.test(path) || /\.(svg|gif|ico)(?:$|[?#])/i.test(path)) return '';
    return url.toString();
  } catch { return ''; }
}

function attr(tag, name) {
  return tag.match(new RegExp('\\b' + name + '\\s*=\\s*["\\x27]([^"\\x27]*)["\\x27]', 'i'))?.[1] || '';
}

function looksLikeUiImage(tag, raw) {
  const hints = [raw, attr(tag, 'alt'), attr(tag, 'title'), attr(tag, 'class'), attr(tag, 'id'), attr(tag, 'aria-label'), attr(tag, 'role'), attr(tag, 'data-testid')].join(' ').toLowerCase();
  return /(flag|bandeira|keyboard|arrow.?keys|arrow.?key|eye|password|visibility|show.?password|hide.?password|icon|logo|captcha|favicon|sprite|avatar|country.?br|brasil.?flag)/i.test(hints);
}

function collectImages(html, current) {
  const candidates = [];
  const seen = new Set();
  const rejected = new Set();
  const add = (raw, tag = '', source = 'page') => {
    if (!raw || looksLikeUiImage(tag, raw)) return;
    const url = absoluteImage(raw, current);
    if (!url || rejected.has(url) || seen.has(url)) return;
    const w = Number(attr(tag, 'width') || attr(tag, 'data-width') || 0);
    const h = Number(attr(tag, 'height') || attr(tag, 'data-height') || 0);
    const sizeHint = url.match(/[?&](?:width|w)=([0-9]{2,4})/i);
    const hintedWidth = sizeHint ? Number(sizeHint[1]) : 0;
    if ((w && w < 120) || (h && h < 100) || (w && h && w * h < 24000) || (hintedWidth && hintedWidth < 180)) return;
    let score = 0;
    const srcsetWidth = Number(attr(tag, 'data-original-width') || 0);
    if (w >= 600 || hintedWidth >= 600 || srcsetWidth >= 600) score += 4;
    if (h >= 400) score += 4;
    if (w >= 1000 || hintedWidth >= 1000 || srcsetWidth >= 1000) score += 3;
    if (/(large|original|full|high|gallery|photo|imovel|property|listing|image|foto)/i.test(url + ' ' + attr(tag, 'class'))) score += 2;
    if (/(thumb|small|mini|resize|tiny|low|150x|100x|thumbnail)/i.test(url)) score -= 4;
    if (source === 'og') score += 1;
    seen.add(url);
    candidates.push({url,score,order:candidates.length});
  };
  for (const key of ['og:image:secure_url','og:image','twitter:image','twitter:image:src']) {
    const value = meta(html,key);
    if (value) add(value,'','og');
  }
  const imageTags = html.match(/<(?:img|source)\b[^>]*>/gi) || [];
  for (const tag of imageTags) {
    if (looksLikeUiImage(tag, attr(tag,'src') || attr(tag,'data-src'))) {
      for (const name of ['data-src','data-original','data-lazy-src','data-image','data-full','data-zoom-image','src']) { const rejectedUrl=absoluteImage(attr(tag,name),current); if(rejectedUrl) rejected.add(rejectedUrl); }
      const rejectedSet=attr(tag,'srcset') || attr(tag,'data-srcset');
      for (const part of rejectedSet.split(',')) { const rejectedUrl=absoluteImage(part.trim().split(/\s+/)[0],current); if(rejectedUrl) rejected.add(rejectedUrl); }
      continue;
    }
    for (const name of ['data-src','data-original','data-lazy-src','data-image','data-full','data-zoom-image','src']) {
      const value = attr(tag,name);
      if (value) add(value,tag);
    }
    const srcset = attr(tag,'srcset') || attr(tag,'data-srcset');
    if (srcset) {
      const options = srcset.split(',').map(part=>part.trim()).map(part=>{
        const m=part.match(/^(\S+)\s+(\d+)(w|x)$/);
        return m?{url:m[1],size:Number(m[2])}:{url:part.split(/\s+/)[0],size:0};
      }).sort((x,y)=>y.size-x.size);
      for (const option of options.slice(0,3)) if(option.url) add(option.url,tag+' data-original-width="'+option.size+'"');
    }
  }
  // Algumas galerias deixam as fotos em JSON/scripts, sem tags <img> visíveis.
  const rawUrls = html.match(/https?:\\?\/\\?\/[^"' \t\r\n<>\\]+/gi) || [];
  for (const raw of rawUrls) {
    const cleaned = raw.replace(/\\u0026/gi,'&').replace(/\\\//g,'/').replace(/[),;]+$/,'');
    if (/\.(?:jpe?g|png|webp|avif)(?:[?#]|$)/i.test(cleaned) || /(?:image|photo|foto|gallery|galeria|uploads?|imovel|property|listing|media|cdn|storage)[^?#]*(?:[?&](?:width|w)=|\/)/i.test(cleaned)) add(cleaned,'');
  }
  return candidates.sort((a,b)=>b.score-a.score||a.order-b.order).map(x=>x.url);
}
/* Airbnb: só as fotos da galeria do próprio anúncio. As fotos do anúncio
 * vivem no CDN a0.muscache.com, em /im/pictures/miso/Hosting-<id>/... (ou
 * /hosting/Hosting-<id>/...), onde <id> é o id do anúncio (/rooms/<id>).
 * O avatar do anfitrião fica em /im/pictures/user/ e as fotos de
 * "anúncios parecidos" têm outro Hosting-<id> — ambos ficam fora. A mesma
 * foto aparece em vários tamanhos (?im_w=720/1440, /original/): deduplica
 * pelo nome do arquivo e fica com a maior versão, na ordem da galeria. */
function airbnbGalleryImages(source, base) {
  const text = String(source || '')
    .replace(/\\\//g, '/')
    .replace(/\\u0026/gi, '&')
    .replace(/&amp;/gi, '&');
  let roomId = '';
  try { roomId = new URL(base).pathname.match(/\/rooms\/(\d+)/)?.[1] || ''; } catch {}
  const rawUrls = text.match(/https?:\/\/a0\.muscache\.com\/im\/pictures\/[^\s"'<>\\]+/gi) || [];
  const hostingCount = new Map();
  const parsed = [];
  for (const raw of rawUrls) {
    const cleaned = raw.replace(/\\u0026/gi, '&').replace(/&amp;/gi, '&').replace(/[),;]+$/, '');
    let url;
    try { url = new URL(cleaned, base); } catch { continue; }
    if (url.hostname.toLowerCase() !== 'a0.muscache.com') continue;
    if (!/^\/im\/pictures\//i.test(url.pathname)) continue;
    if (/\/im\/pictures\/user\//i.test(url.pathname) || /\/im\/users\//i.test(url.pathname)) continue;
    if (!/\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname)) continue;
    const hosting = url.pathname.match(/\/hosting-(\d+)\//i)?.[1] || '';
    let file = '';
    try { file = decodeURIComponent(url.pathname.split('/').pop() || '').toLowerCase(); } catch { continue; }
    if (!file) continue;
    const width = Number(url.searchParams.get('im_w') || 0) || 0;
    const original = /\/original\//i.test(url.pathname);
    hostingCount.set(hosting, (hostingCount.get(hosting) || 0) + 1);
    parsed.push({ url: url.toString(), hosting, file, width, original, order: parsed.length });
  }
  // O anúncio da página é o Hosting-<id> da URL (/rooms/<id>); sem ele, o
  // Hosting mais frequente na página (as fotos do anúncio dominam).
  let wanted = roomId;
  if (!wanted) {
    let best = 0;
    for (const [hosting, count] of hostingCount) {
      if (hosting && count > best) { best = count; wanted = hosting; }
    }
  }
  const byFile = new Map();
  for (const item of parsed) {
    if (wanted && item.hosting !== wanted) continue;
    const score = (item.original ? 100000 : 0) + item.width;
    const existing = byFile.get(item.file);
    if (!existing || score > existing.score) byFile.set(item.file, { ...item, score });
  }
  return [...byFile.values()].sort((a, b) => a.order - b.order).map(item => item.url);
}

function collectAllImages(html, current) {
  const host = (() => { try { return new URL(current).hostname.toLowerCase(); } catch { return ''; } })();

  // No TemporadaLivre, usar somente a galeria do imóvel e uma versão por foto (desktop > thumb).
  if (host.endsWith('temporadalivre.com')) {
    const gallery = html.match(/<section\b[^>]*class=["'][^"']*\bphotos\b[^"']*["'][^>]*>[\s\S]*?<\/section>/i)?.[0] || html;
    const byId = new Map();
    const tags = gallery.match(/<img\b[^>]*>/gi) || [];
    for (const tag of tags) {
      const candidates = [];
      for (const name of ['src','data-src','data-original','data-lazy-src','data-image','data-full','data-zoom-image']) {
        const value = attr(tag, name);
        if (value) candidates.push(value);
      }
      for (const name of ['srcset','data-srcset']) {
        const srcset = attr(tag, name);
        if (srcset) for (const part of srcset.split(',')) {
          const value = part.trim().split(/\s+/)[0];
          if (value) candidates.push(value);
        }
      }

      for (const raw of candidates) {
        const absolute = absoluteImage(raw, current);
        if (!absolute) continue;
        const url = new URL(absolute);
        if (!/(^|\.)temporadalivre\.com$/i.test(url.hostname)) continue;
        if (!url.pathname.includes('/uploads/picture/mv_files/image/')) continue;
        if (!/\.(?:jpe?g|png|webp|avif)$/i.test(url.pathname)) continue;

        const segments = url.pathname.split('/');
        const file = segments.at(-1) || '';
        const id = segments.at(-2) || url.pathname;
        const rank = /^original_/i.test(file) ? 3 : /^desktop_/i.test(file) ? 2 : /^thumb_/i.test(file) ? 1 : 0;
        const existing = byId.get(id);
        if (!existing || rank > existing.rank) byId.set(id, { url: absolute, rank });
      }
    }
    if (byId.size) return [...byId.values()].map(item => item.url);
  }

  const images = [];
  const seen = new Set();
  const add = raw => {
    if (!raw || typeof raw !== 'string') return;
    const value = decodeHtml(raw).replace(/\\\//g, '/').replace(/\\u0026/gi, '&').trim();
    const url = absoluteImage(value, current);
    if (!url || seen.has(url)) return;
    seen.add(url);
    images.push(url);
  };

  for (const key of ['og:image:secure_url','og:image','twitter:image','twitter:image:src']) {
    const value = meta(html, key);
    if (value) add(value);
  }

  const tags = html.match(/<(?:img|source)\b[^>]*>/gi) || [];
  for (const tag of tags) {
    for (const name of ['src','data-src','data-original','data-lazy-src','data-image','data-full','data-zoom-image','data-original-src','data-fallback-src']) {
      const value = attr(tag, name);
      if (value) add(value);
    }
    for (const name of ['srcset','data-srcset']) {
      const srcset = attr(tag, name);
      if (srcset) {
        for (const part of srcset.split(',')) {
          const value = part.trim().split(/\s+/)[0];
          if (value) add(value);
        }
      }
    }
  }

  const cssUrls = [...html.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)];
  for (const match of cssUrls) add(match[1]);
  const rawUrls = html.match(/https?:\\?\/\\?\/[^"' \t\r\n<>\\]+/gi) || [];
  for (const raw of rawUrls) {
    const cleaned = raw.replace(/\\u0026/gi, '&').replace(/\\\//g, '/').replace(/[),;]+$/, '');
    if (/\.(?:jpe?g|png|webp|avif)(?:[?#]|$)/i.test(cleaned)) add(cleaned);
  }
  const rawPaths = html.match(/(?:%2F|\/)[^"' \t\r\n<>\\]{1,400}\.(?:jpe?g|png|webp|avif)(?:[?#][^"' \t\r\n<>\\]*)?/gi) || [];
  for (const raw of rawPaths) add(raw.replace(/\\u0026/gi, '&'));

  return images;
}
async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST para importar um anúncio.' });
  }

  try {
    const submitted = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
    if (!submitted || submitted.length > 2048) {
      return res.status(400).json({ error: 'Informe um link válido do TemporadaLivre, CasaTemporada ou Airbnb.' });
    }

    let current = validUrl(submitted);
    let response;
    let directError = null;
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        response = await fetch(current, {
          redirect: 'manual',
          signal: AbortSignal.timeout(12000),
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; BancoImobListingImporter/2.0)',
            'Accept': 'text/html,application/xhtml+xml'
          }
        });
        if (![301, 302, 303, 307, 308].includes(response.status)) break;
        const location = response.headers.get('location');
        if (!location || attempt === 3) throw new Error('O anúncio redirecionou muitas vezes.');
        current = validUrl(new URL(location, current).toString());
      }
    } catch (error) { directError = error; }

    const type = response?.headers?.get('content-type') || '';
    let readerText = '';
    let html = '';
    if (!response?.ok || !type.includes('text/html') || directError) {
      try {
        // Preferir o HTML original do leitor: Markdown descarta lazy-load, atributos data-* e galerias.
        // O Airbnb pode bloquear a leitura direta; o leitor alternativo tenta obter os metadados públicos.
        html = await readWithReaderHtml(current);
        if (!html) readerText = await readWithReader(current);
      } catch (readerError) {
        const status = response?.status || 0;
        if (status === 403 || status === 429) {
          throw new Error('O site bloqueou a leitura direta e o leitor alternativo também não conseguiu acessar. Use “Colar texto” como alternativa.');
        }
        if (directError?.name === 'TimeoutError') throw new Error('A página demorou para responder. O leitor alternativo também falhou; tente novamente ou use “Colar texto”.');
        throw new Error(readerError?.message || 'Não consegui abrir esse anúncio. Confira o link ou use “Colar texto”.');
      }
    } else {
      html = (await response.text()).slice(0, 2_000_000);
    }

    const readerTitle = readerText.match(/^#\s+(.+)$/m)?.[1] || readerText.match(/^Title:\s*(.+)$/im)?.[1] || '';
    const title = decodeHtml(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || meta(html, 'og:title', 'twitter:title') || readerTitle).replace(/\s+/g, ' ').trim();
    const readerDescription = readerText.match(/(?:^|\n)#{1,4}\s*(?:Descrição|Description)[^\n]*\n([\s\S]*?)(?=\n#{1,4}\s*(?:Disponibilidade|Preços?|O que tem|Características|Localização|Location|Reviews|Avaliações)|$)/i)?.[1]?.replace(/\n+/g, ' ').trim() || '';
    const description = meta(html, 'og:description', 'description', 'twitter:description') || readerDescription;
    const isCasaTemporada = /(^|\.)casatemporada\.com$/i.test(current.hostname);
    const isAirbnb = /(^|\.)airbnb\.com(\.br)?$/i.test(current.hostname);
    const casaGallery = isCasaTemporada && html ? await casaTemporadaExtraImages(html, current) : [];
    let images;
    if (casaGallery.length) images = casaGallery;
    else if (isAirbnb) images = airbnbGalleryImages(html || readerText, current);
    else if (html) images = collectAllImages(html, current);
    else images = readerImages(readerText, current);
    const videoRaw = meta(html, 'og:video:secure_url', 'og:video', 'og:video:url', 'twitter:player:stream');
    let video = '';
    if (videoRaw) {
      try {
        const candidate = new URL(videoRaw, current);
        // Vídeo só do YouTube: arquivo/Vimeo da origem não entra.
        if (candidate.protocol === 'https:' && /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/i.test(candidate.hostname)) video = candidate.toString();
      } catch {}
    }
    // Remove interface chrome before extracting text so the importer receives listing details, not page controls.
    let cleanedHtml = html
      .replace(/<(script|style|noscript|svg|iframe|template)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<(nav|header|footer|aside|form|button|dialog)[^>]*>[\s\S]*?<\/\1>/gi, ' ');
    // TemporadaLivre repeats quote, availability and sharing UI inside generic containers.
    const uiContainer = /<(div|section|ul|ol)\b(?=[^>]*(?:class|id|role|aria-label|data-testid)\s*=\s*["'][^"']*(?:modal|share|favorite|favorit|contact|quote|availability|calendar|cookie|breadcrumb|social|menu|navbar|header|footer|related|recommend|login|newsletter|whatsapp|facebook|email|price-detail|price_detail|contactstate|propertystate|error-message)[^"']*["'])[^>]*>[\s\S]*?<\/\1>/gi;
    for (let i = 0; i < 5; i++) cleanedHtml = cleanedHtml.replace(uiContainer, ' ');
    const body = cleanedHtml
      .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/section|\/article|\/tr)>/gi, '\n')
      .replace(/<[^>]+>/g, ' ');
    const cleanPageText = value => decodeHtml(value)
      .replace(/\{\{[\s\S]*?\}\}/g, ' ')
      .replace(/(?:Copiar link|Remover dos favoritos|Adicionar aos favoritos|Compartilhar por e-mail|Enviar pelo Whatsapp|Compartilhar pelo Facebook|Pedir Orçamento!?|Ver Telefones|Aguarde\s*\.{3}|Clique aqui para (?:ver|confirmar|pedir)|Nº de (?:Adultos|Crianças)|Digite o nome da pessoa para quem quer enviar|Qual o e-mail dela\?|Seu nome:|Seu e-mail:|Preço e disponibilidade|Detalhamento do preço|Anunciante verificado pelo TemporadaLivre|Locação 100% garantida|Resposta Rápida!?)/gi, ' ')
      .replace(/\s+/g, ' ').trim().slice(0, 12000);
    const text = readerText
      ? cleanPageText(readerText.replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/^#{1,6}\s*/gm, '').replace(/^[-*|\s]+$/gm, ' '))
      : cleanPageText(body);
    if (!title && !description && text.length < 80) {
      throw new Error('A página não disponibilizou dados suficientes. O site pode exigir JavaScript ou bloquear importações automáticas.');
    }

    const phoneFromUrl = current.pathname.match(/(?:whats?s?app|contato)[^/]*?(1[1-9]\d{8,9})/i)?.[1] || current.pathname.match(/(?:^|[-/])(\d{10,13})(?:[-/]|$)/)?.[1] || '';
    const phoneFromText = text.match(/(?:whats?app|telefone|contato|fone)[^\d]{0,30}(\+?55\s*)?(\(?\d{2}\)?\s*9?\d{4}[-. ]?\d{4})/i);
    const contactPhone = phoneFromUrl || (phoneFromText ? (phoneFromText[1] || '') + phoneFromText[2] : '');

    return res.status(200).json({
      url: current.toString(),
      title,
      description,
      image: images[0] || '',
      images,
      video,
      contactPhone,
      text
    });
  } catch (error) {
    return res.status(400).json({
      error: error?.name === 'TimeoutError'
        ? 'A página demorou para responder. Tente novamente ou use “Colar texto”.'
        : error?.message || 'Falha ao ler o anúncio.'
    });
  }
}

return handler;
})();

/* ==========================================================================
 * SEÇÃO: import-image — copiar imagem do anúncio
 * Rota: POST /api/import-image (rewrite)
 * Código original preservado abaixo, isolado nesta seção.
 * ========================================================================== */
const handleImportImage = (() => {
const LISTING_HOST = /(^|\.)(temporadalivre\.com|casatemporada\.com|airbnb\.com|airbnb\.com\.br)$/i;
const IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

function decodeHtml(value = '') {
  return String(value)
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/\\\//g, '/');
}

function listingUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || !LISTING_HOST.test(url.hostname) || url.username || url.password) {
    throw new Error('Use um link HTTPS do TemporadaLivre, CasaTemporada ou Airbnb.');
  }
  return url;
}

function imageUrl(value) {
  const url = new URL(value);
  const host = url.hostname.toLowerCase();
  if (url.protocol !== 'https:' || url.username || url.password || !host.includes('.') ||
      host === 'localhost' || host.endsWith('.localhost') || /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host) ||
      host === '::1' || host.startsWith('127.') || host.startsWith('10.') || host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)) {
    throw new Error('O endereço da imagem não é permitido.');
  }
  return url;
}

async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST para copiar uma imagem.' });
  }

  try {
    const submittedListing = typeof req.body?.listingUrl === 'string' ? req.body.listingUrl.trim() : '';
    const submittedImage = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
    if (!submittedListing || submittedListing.length > 2048 || !submittedImage || submittedImage.length > 4096) {
      return res.status(400).json({ error: 'Informe o anúncio e a imagem.' });
    }

    const originalListing = listingUrl(submittedListing);
    let currentListing = originalListing;
    let page;
    let pageError = null;
    try {
      for (let attempt = 0; attempt < 4; attempt++) {
        page = await fetch(currentListing, {
          redirect: 'manual',
          signal: AbortSignal.timeout(10000),
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; BancoImobListingImporter/2.0)',
            'Accept': 'text/html,application/xhtml+xml'
          }
        });
        if (![301, 302, 303, 307, 308].includes(page.status)) break;
        const location = page.headers.get('location');
        if (!location || attempt === 3) throw new Error('O anúncio redirecionou muitas vezes.');
        currentListing = listingUrl(new URL(location, currentListing).toString());
      }
    } catch (error) { pageError = error; }

    const requested = imageUrl(submittedImage);
    let sourceText = '';
    if (page?.ok && (page.headers.get('content-type') || '').includes('text/html') && !pageError) {
      sourceText = decodeHtml((await page.text()).slice(0, 2_000_000));
    }
    const imageMatches = value => {
      const normalized = decodeHtml(String(value || ''));
      let decoded = normalized;
      try { decoded = decodeURIComponent(normalized); } catch {}
      const requestedPath = decodeURIComponent(requested.pathname);
      const exactUrl = normalized.includes(requested.toString()) ||
        normalized.includes(requested.toString().replace(/&/g, '&amp;')) ||
        decoded.includes(requested.toString());
      // CasaTemporada encapsula a foto original em src=%2Fuploads%2Fanuncios%2Ffotos%2F... dentro do timthumb.
      const embeddedCasaPhoto = requested.hostname.toLowerCase() === currentListing.hostname.toLowerCase() &&
        requestedPath.toLowerCase().startsWith('/uploads/anuncios/fotos/') &&
        decoded.includes(requestedPath);
      // Airbnb: a foto vive no CDN a0.muscache.com; aceitar quando o caminho
      // da foto (sem os parâmetros de tamanho) aparece na página/na leitura.
      const embeddedAirbnbPhoto = /(^|\.)airbnb\.com(\.br)?$/i.test(currentListing.hostname) &&
        requested.hostname.toLowerCase() === 'a0.muscache.com' &&
        decoded.includes(requestedPath);
      return exactUrl || embeddedCasaPhoto || embeddedAirbnbPhoto;
    };
    if (!imageMatches(sourceText)) {
      try {
        const readerUrl = 'https://r.jina.ai/http://' + currentListing.hostname + currentListing.pathname + currentListing.search;
        const reader = await fetch(readerUrl, {
          signal: AbortSignal.timeout(18000),
          headers: {
            'Accept': 'text/html',
            'X-Return-Format': 'html',
            'User-Agent': 'BancoImob-Listing-Importer/2.0'
          }
        });
        if (reader.ok) sourceText = await reader.text();
      } catch {}
    }

    // Fotos adicionais do CasaTemporada ficam no fragmento AJAX da galeria, não no HTML inicial.
    const requestedPath = decodeURIComponent(requested.pathname);
    if (!imageMatches(sourceText) &&
        /(^|\.)casatemporada\.com$/i.test(originalListing.hostname) &&
        requestedPath.toLowerCase().startsWith('/uploads/anuncios/fotos/')) {
      try {
        const browserHeaders = {
          'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/159.0.8154.6 Safari/537.36',
          'Accept-Language': 'pt-BR',
          'Sec-CH-UA': '"HeadlessChrome";v="159", "Not/A)Brand";v="8", "Chromium";v="159"',
          'Sec-CH-UA-Mobile': '?0',
          'Sec-CH-UA-Platform': '"Linux"'
        };
        const pageResponse = await fetch(originalListing, {
          signal: AbortSignal.timeout(15000),
          headers: {
            ...browserHeaders,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Site': 'none',
            'Sec-Fetch-User': '?1',
            'Upgrade-Insecure-Requests': '1'
          }
        });
        if (pageResponse.ok) {
          const setCookies = typeof pageResponse.headers.getSetCookie === 'function'
            ? pageResponse.headers.getSetCookie()
            : [pageResponse.headers.get('set-cookie') || ''];
          const cookie = setCookies.map(value => value.split(';')[0]).filter(Boolean).join('; ');
          const modalPath = sourceText.match(/data-modal-anuncio=["']([^"']+--picture-\d+)["']/i)?.[1];
          const modalUrl = new URL(
            modalPath ? modalPath.replace(/--picture-\d+$/, '--picture-0') : originalListing.pathname.replace(/\/$/, '') + '--picture-0',
            originalListing
          );
          if (cookie) {
            const modalResponse = await fetch(modalUrl, {
              signal: AbortSignal.timeout(15000),
              headers: {
                ...browserHeaders,
                'Accept': '*/*',
                'Cookie': cookie,
                'Referer': originalListing.toString(),
                'Sec-Fetch-Dest': 'empty',
                'Sec-Fetch-Mode': 'cors',
                'Sec-Fetch-Site': 'same-origin',
                'X-Requested-With': 'XMLHttpRequest'
              }
            });
            if (modalResponse.ok) {
              const modalHtml = (await modalResponse.text()).slice(0, 1_000_000);
              if (imageMatches(modalHtml)) sourceText += modalHtml;
            }
          }
        }
      } catch {}
    }
    if (!imageMatches(sourceText)) throw new Error('A imagem não foi encontrada na página original nem na leitura alternativa do anúncio.');

    let currentImage = requested;
    let response;
    for (let attempt = 0; attempt < 4; attempt++) {
      response = await fetch(currentImage, {
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BancoImobListingImporter/2.0)', 'Accept': 'image/avif,image/webp,image/png,image/jpeg', 'Referer': currentListing.toString() }
      });
      if (![301, 302, 303, 307, 308].includes(response.status)) break;
      const location = response.headers.get('location');
      if (!location || attempt === 3) throw new Error('A imagem redirecionou muitas vezes.');
      const next = imageUrl(new URL(location, currentImage).toString());
      if (next.hostname !== requested.hostname) throw new Error('O servidor da imagem redirecionou para outro domínio.');
      currentImage = next;
    }
    if (!response?.ok) throw new Error('Não foi possível baixar a imagem original.');
    const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (!IMAGE_TYPES.has(type)) throw new Error('O arquivo não é uma imagem compatível.');
    const length = Number(response.headers.get('content-length') || 0);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!bytes.length) throw new Error('A imagem está vazia.');

    res.setHeader('Content-Type', type);
    res.setHeader('Content-Length', String(bytes.length));
    res.setHeader('Cache-Control', 'private, max-age=300');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(200).send(bytes);
  } catch (error) {
    return res.status(400).json({
      error: error?.name === 'TimeoutError'
        ? 'A cópia da imagem demorou demais. A foto continuará usando o link original.'
        : error?.message || 'Falha ao copiar a imagem.'
    });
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
  if (route === 'image') return handleImportImage(req, res);
  return handleImportUrl(req, res);
}
