const LISTING_HOST = /(^|\.)(temporadalivre\.com|casatemporada\.com)$/i;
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
    throw new Error('Use um link HTTPS do TemporadaLivre ou CasaTemporada.');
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

export default async function handler(req, res) {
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

    let currentListing = listingUrl(submittedListing);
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
      const normalized = decodeHtml(String(value || '')).replace(/\\\\\\//g, '/');
      let decoded = normalized;
      try { decoded = decodeURIComponent(normalized); } catch {}
      const requestedPath = decodeURIComponent(requested.pathname);
      const exactUrl = normalized.includes(requested.toString()) ||
        normalized.includes(requested.toString().replace(/&/g, '&amp;')) ||
        decoded.includes(requested.toString());
      // CasaTemporada encapsula a foto original em src=%2Fuploads%2Fanuncios%2Ffotos%2F... dentro do timthumb.
      const embeddedCasaPhoto = requested.hostname.toLowerCase() === currentListing.hostname.toLowerCase() &&
        /\\/uploads\\/anuncios\\/fotos\\//i.test(requestedPath) &&
        decoded.includes(requestedPath);
      return exactUrl || embeddedCasaPhoto;
    };
    if (!imageMatches(sourceText)) {
      try {
        const readerUrl = 'https://r.jina.ai/http://' + currentListing.hostname + currentListing.pathname + currentListing.search;
        const reader = await fetch(readerUrl, {
          signal: AbortSignal.timeout(18000),
          headers: { 'Accept': 'text/plain', 'User-Agent': 'BancoImob-Listing-Importer/1.0' }
        });
        if (reader.ok) sourceText = await reader.text();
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
