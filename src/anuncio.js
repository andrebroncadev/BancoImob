import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const app = document.querySelector('#app');
const params = new URLSearchParams(location.search);
const id = params.get('id');
const db = supabaseUrl && supabaseKey ? createClient(supabaseUrl, supabaseKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
}) : null;

const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
}[char]));
const isVideo = item => /^video(?::|$)/i.test(String(item?.legenda || '')) ||
  /(?:youtube\.com|youtu\.be|vimeo\.com)/i.test(String(item?.url || '')) ||
  /\.(mp4|webm|mov|m4v)(?:$|\?)/i.test(String(item?.url || ''));
// Capa (poster) do vídeo: legenda "VIDEO:<url do poster>"; YouTube tem
// miniatura pública derivável. Vídeo antigo sem poster usa o 1º frame.
const posterUrl = item => {
  const match = String(item?.legenda || '').match(/^video:(https?:\/\/\S+)$/i);
  if (match) return match[1];
  const yt = String(item?.url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^/?&]+)/);
  return yt ? 'https://img.youtube.com/vi/' + yt[1] + '/hqdefault.jpg' : '';
};
const videoUrl = raw => {
  try {
    const url = new URL(raw);
    const host = url.hostname.replace(/^www\./,'');
    if (host === 'youtu.be') return 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(url.pathname.split('/').filter(Boolean)[0] || '');
    if (['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host)) {
      const videoId = url.searchParams.get('v') || url.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1];
      return videoId ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(videoId) : '';
    }
    if (['vimeo.com','player.vimeo.com'].includes(host)) {
      const videoId = url.pathname.match(/\/(?:video\/)?(\d+)/)?.[1];
      return videoId ? 'https://player.vimeo.com/video/' + videoId : '';
    }
  } catch {}
  return '';
};
// Sem nomes nas fotos: nenhuma legenda ou nome de arquivo é exibido na
// galeria ou no lightbox. O alt é genérico; o progresso é "N / total".
function setMeta(name, content, property = false) {
  if (!content) return;
  const selector = property ? 'meta[property="' + name + '"]' : 'meta[name="' + name + '"]';
  let node = document.head.querySelector(selector);
  if (!node) { node = document.createElement('meta'); node.setAttribute(property ? 'property' : 'name', name); document.head.append(node); }
  node.content = content;
}
function unavailable(message) {
  app.innerHTML = '<section class="error"><b>Anúncio não disponível</b><p>' + esc(message) + '</p><a href="/">Voltar ao BancoImob</a></section>';
}

// Lightbox: abre a foto em tela cheia, com contador, setas e deslize no celular.
let lightboxImages = [];
let lightboxIndex = 0;
let touchStartX = null;
function lightboxShow(index) {
  const box = document.querySelector('#lightbox');
  const img = document.querySelector('#lightbox-img');
  const caption = document.querySelector('#lightbox-caption');
  if (!box || !img || !lightboxImages.length) return;
  lightboxIndex = (index + lightboxImages.length) % lightboxImages.length;
  const item = lightboxImages[lightboxIndex];
  img.src = item.url;
  img.alt = 'Foto do imóvel';
  caption.textContent = (lightboxIndex + 1) + ' / ' + lightboxImages.length;
  const fill = document.querySelector('#lightbox-bar-fill');
  if (fill) fill.style.width = ((lightboxIndex + 1) / lightboxImages.length * 100) + '%';
  box.classList.add('open');
  box.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}
function lightboxHide() {
  const box = document.querySelector('#lightbox');
  if (!box) return;
  box.classList.remove('open');
  box.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}
function lightboxWire() {
  const box = document.querySelector('#lightbox');
  if (!box || box.dataset.wired) return;
  box.dataset.wired = '1';
  document.querySelector('#lightbox-close')?.addEventListener('click', lightboxHide);
  box.addEventListener('click', event => { if (event.target === box) lightboxHide(); });
  document.querySelector('#lightbox-prev')?.addEventListener('click', event => { event.stopPropagation(); lightboxShow(lightboxIndex - 1); });
  document.querySelector('#lightbox-next')?.addEventListener('click', event => { event.stopPropagation(); lightboxShow(lightboxIndex + 1); });
  box.addEventListener('touchstart', event => { touchStartX = event.touches[0].clientX; }, { passive: true });
  box.addEventListener('touchend', event => {
    if (touchStartX == null) return;
    const delta = event.changedTouches[0].clientX - touchStartX;
    if (Math.abs(delta) > 40) lightboxShow(lightboxIndex + (delta < 0 ? 1 : -1));
    touchStartX = null;
  }, { passive: true });
  document.addEventListener('keydown', event => {
    if (!box.classList.contains('open')) return;
    if (event.key === 'Escape') lightboxHide();
    if (event.key === 'ArrowLeft') lightboxShow(lightboxIndex - 1);
    if (event.key === 'ArrowRight') lightboxShow(lightboxIndex + 1);
  });
}

// Ver mais/Ver menos da descrição longa: animação de altura
// interrompível (cancelar e recomeçar da altura atual); se o texto
// couber na prévia de ~5 linhas, o botão some.
function wireDescriptionExpand(root) {
  const box = root.querySelector('[data-description]');
  if (!box) return;
  const body = box.querySelector('.description-body');
  const btn = box.querySelector('.description-toggle');
  if (!body || !btn) return;
  const reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  const collapsedPx = () => {
    const p = body.querySelector('p');
    const lh = p ? parseFloat(getComputedStyle(p).lineHeight) || 34 : 34;
    return Math.round(lh * 5);
  };
  const checkFit = () => {
    if (body.classList.contains('is-collapsed') && body.scrollHeight <= collapsedPx() + 4) {
      body.classList.remove('is-collapsed');
      btn.remove();
    }
  };
  checkFit();
  let resizeTimer = null;
  window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(checkFit, 160); });
  btn.addEventListener('click', () => {
    const opening = body.classList.contains('is-collapsed');
    if (body._descAnim) { body._descAnim.cancel(); body._descAnim = null; }
    const from = body.offsetHeight;
    body.classList.remove('is-collapsed');
    const to = opening ? body.scrollHeight : collapsedPx();
    btn.setAttribute('aria-expanded', String(opening));
    btn.textContent = opening ? 'Ver menos' : 'Ver mais';
    if (reduced || !body.animate || Math.abs(to - from) < 2) {
      body.style.height = '';
      if (!opening) body.classList.add('is-collapsed');
      return;
    }
    body.style.height = from + 'px';
    body.style.overflow = 'hidden';
    const anim = body.animate([{ height: from + 'px' }, { height: to + 'px' }], { duration: 340, easing: 'cubic-bezier(.22,1,.36,1)' });
    body._descAnim = anim;
    anim.onfinish = () => { body._descAnim = null; body.style.height = ''; body.style.overflow = ''; if (!opening) body.classList.add('is-collapsed'); };
    anim.oncancel = () => { body.style.height = ''; body.style.overflow = ''; };
  });
}

/* Snapshot offline (mesmo IndexedDB do app): sem rede ou sem sessão
 * válida, o anúncio interno abre a partir do que foi baixado no
 * aparelho — qualquer imóvel, até 5 fotos. */
function loadSnapshotHome(homeId) {
  return new Promise(resolve => {
    try {
      const accountId = localStorage.getItem('bi:last-account');
      if (!accountId || !('indexedDB' in window)) return resolve(null);
      const req = indexedDB.open('bancoimob-offline', 1);
      req.onerror = () => resolve(null);
      req.onsuccess = () => {
        try {
          const get = req.result.transaction('snapshots', 'readonly').objectStore('snapshots').get(accountId);
          get.onerror = () => resolve(null);
          get.onsuccess = () => {
            const snap = get.result;
            const home = snap && (snap.homes || []).find(h => h.id === homeId);
            resolve(home ? { home, media: (snap.photos || []).filter(f => f.imovel_id === homeId) } : null);
          };
        } catch (e) { resolve(null); }
      };
    } catch (e) { resolve(null); }
  });
}

async function render() {
  if (!id) return unavailable('Não foi informado um imóvel para apresentar.');
  const fromSnapshot = async () => {
    const saved = await loadSnapshotHome(id);
    if (saved) { renderListing(saved.home, saved.media); return true; }
    return false;
  };
  if (!db || navigator.onLine === false) {
    if (await fromSnapshot()) return;
    return unavailable('Sem internet e este anúncio ainda não foi salvo neste aparelho. Abra o BancoImob com internet uma vez para baixar todos os anúncios.');
  }
  let sessionData = null;
  try { sessionData = (await db.auth.getSession()).data; } catch (e) { /* segue p/ snapshot */ }
  if (!sessionData || !sessionData.session) {
    if (await fromSnapshot()) return;
    return unavailable('Entre no BancoImob para visualizar este anúncio interno.');
  }
  // Segurança: a página pública/interna só recebe as colunas que realmente exibe.
  // Nada de proprietário, apelido privado, link de origem ou notas internas.
  const [{ data: home, error: homeError }, { data: media, error: mediaError }] = await Promise.all([
    db.from('mare_imoveis').select('id,nome_anuncio,titulo,descricao,bairro,dormitorios,suites,capacidade,distancia_praia,comodidades,piscina,churrasqueira,area_gourmet,servico_praia,detalhes').eq('id', id).single(),
    db.from('mare_fotos_imovel').select('*').eq('imovel_id', id).order('ordem', { ascending: true })
  ]);
  if (homeError || !home || mediaError) {
    if (await fromSnapshot()) return;
    return unavailable(homeError || !home
      ? 'O imóvel não foi encontrado ou sua conta não tem acesso a ele.'
      : 'Não foi possível carregar as fotos deste imóvel.');
  }
  renderListing(home, media);
}

function renderListing(home, media) {
  const photos = (media || []).filter(item => item.url);
  const images = photos.filter(item => !isVideo(item));
  const videos = photos.filter(isVideo);
  const cover = images.find(item => item.capa) || images[0] || null;
  const heroVideo = !cover ? (videos[0] || null) : null;
  const coverImageUrl = cover?.url || (heroVideo ? posterUrl(heroVideo) : '');
  const ordered = cover ? [cover, ...images.filter(item => item !== cover)] : images;
  const title = String(home.nome_anuncio || home.titulo || 'Imóvel para temporada').trim();
  const description = String(home.descricao || 'Descrição não cadastrada.');
  const neighborhood = String(home.bairro || 'Litoral Norte');
  const d = (home.detalhes && typeof home.detalhes === 'object') ? home.detalhes : {};
  const facts = [
    ['Dormitórios', home.dormitorios == null ? '' : home.dormitorios],
    ['Suítes', home.suites == null ? '' : home.suites],
    ['Banheiros', d.banheiros ? d.banheiros : ''],
    ['Hóspedes', home.capacidade ? home.capacidade : ''],
    ['Área útil', d.area_m2 ? d.area_m2 + ' m²' : ''],
    ['Vagas', d.vagas ? d.vagas : ''],
    ['Distância do mar', home.distancia_praia === 0 ? 'Pé na areia' : home.distancia_praia == null ? '' : home.distancia_praia + ' m'],
    ['Tipo', d.tipo_imovel ? d.tipo_imovel : ''],
    ['Check-in', d.checkin ? d.checkin : ''],
    ['Check-out', d.checkout ? d.checkout : '']
  ].filter(([, value]) => value !== '' && value != null);
  const detailFlags = [
    [d.ar_condicionado, 'Ar-condicionado'], [d.wifi, 'Wi-Fi'], [d.pet_friendly, 'Pet friendly'],
    [d.piscina_privativa, 'Piscina privativa'], [d.cozinha_equipada, 'Cozinha equipada'],
    [d.maquina_lavar, 'Máquina de lavar'], [d.sala_jogos, 'Sala de jogos'],
    [d.berco_infantil, 'Berço infantil'], [d.varanda, 'Varanda'], [d.vista_mar, 'Vista para o mar']
  ].filter(([on]) => on).map(([, label]) => label);
  const amenities = [...new Set([
    ...(Array.isArray(home.comodidades) ? home.comodidades : []),
    home.piscina ? 'Piscina' : '',
    home.churrasqueira ? 'Churrasqueira' : '',
    home.area_gourmet ? 'Área gourmet' : '',
    home.servico_praia ? 'Serviço de praia' : '',
    ...detailFlags
  ].filter(Boolean))];
  const imageUrls = images.map(item => item.url);
  document.title = title + ' | BancoImob';
  setMeta('description', description.slice(0, 250));
  setMeta('robots', 'noindex,nofollow');
  setMeta('og:type', 'website', true);
  setMeta('og:title', title, true);
  setMeta('og:description', description.slice(0, 250), true);
  setMeta('og:image', coverImageUrl, true);
  setMeta('og:locale', 'pt_BR', true);
  setMeta('twitter:card', 'summary_large_image');
  setMeta('twitter:title', title);
  setMeta('twitter:description', description.slice(0, 200));
  setMeta('twitter:image', coverImageUrl);
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Accommodation',
    name: title,
    description,
    image: imageUrls.length ? imageUrls : (coverImageUrl ? [coverImageUrl] : []),
    address: { '@type': 'PostalAddress', addressLocality: neighborhood, addressRegion: 'SP', addressCountry: 'BR' },
    numberOfBedrooms: Number(home.dormitorios || 0)
  };
  let jsonLd = document.querySelector('#listing-jsonld');
  if (!jsonLd) { jsonLd = document.createElement('script'); jsonLd.id = 'listing-jsonld'; jsonLd.type = 'application/ld+json'; document.head.append(jsonLd); }
  jsonLd.textContent = JSON.stringify(schema);

  lightboxImages = ordered.map(item => ({ url: item.url }));
  const dormN = Number(home.dormitorios) || 0;
  const suitesN = Number(home.suites) || 0;
  const dormLabel = dormN === 1 ? '1 dormitório' : dormN + ' dormitórios';
  const suitesLabel = suitesN === 1 ? '1 suíte' : suitesN + ' suítes';
  const dormSuites = dormN && suitesN
    ? (dormN === suitesN ? suitesLabel : suitesN < dormN ? dormLabel + ', sendo ' + suitesLabel : dormLabel + ' · ' + suitesLabel)
    : dormN ? dormLabel : suitesN ? suitesLabel : '';
  const heroFacts = [
    dormSuites,
    home.capacidade ? 'Acomoda ' + home.capacidade + ' hóspedes' : '',
    home.distancia_praia === 0 ? 'Pé na areia' : home.distancia_praia != null ? home.distancia_praia + ' m do mar' : ''
  ].filter(Boolean);
  const hero = cover
    ? '<img class="hero-photo" src="' + esc(cover.url) + '" alt="Foto de capa de ' + esc(title) + '" fetchpriority="high" decoding="async">'
    : heroVideo
      ? (videoUrl(heroVideo.url)
        ? '<iframe class="hero-video" src="' + esc(videoUrl(heroVideo.url)) + '" title="Vídeo do imóvel" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>'
        : '<video class="hero-video" src="' + esc(heroVideo.url) + '"' + (posterUrl(heroVideo) ? ' poster="' + esc(posterUrl(heroVideo)) + '"' : '') + ' controls playsinline preload="metadata"></video>')
      : '<div class="empty-photo">Foto de capa ainda não cadastrada</div>';
  const rest = ordered.slice(1);
  // Sem figcaption: nenhum nome de foto na galeria. O índice é a posição
  // dentro de `ordered` (a capa é 0), não dentro de `rest`.
  const figureHtml = (item, index) =>
    '<figure data-lb="' + index + '"><img src="' + esc(item.url) + '" alt="Foto do imóvel" loading="lazy" decoding="async"></figure>';
  const gallery = rest.length
    ? '<section class="section"><div class="section-head gallery-head"><div><div class="section-kicker">Ambientes e espaços</div><h2>Galeria de fotos</h2></div><button type="button" class="gallery-btn" id="gallery-open">▦ Galeria</button></div>' +
      '<div class="mosaic">' + rest.map((item, i) => figureHtml(item, i + 1)).join('') + '</div>' +
      '<div class="strip">' + rest.map((item, i) => figureHtml(item, i + 1)).join('') + '</div></section>'
    : '';
  const videoGallery = videos.length
    ? '<section class="section"><div class="section-head"><div class="section-kicker">Em vídeo</div><h2>Vídeos do imóvel</h2></div><div class="videos">' + videos.map((item, index) => {
      const embed = videoUrl(item.url);
      return '<figure>' + (embed
        ? '<iframe src="' + esc(embed) + '" title="Vídeo do imóvel ' + (index + 1) + '" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>'
        : '<video src="' + esc(item.url) + '"' + (posterUrl(item) ? ' poster="' + esc(posterUrl(item)) + '"' : '') + ' controls playsinline preload="metadata"></video>') +
        '<figcaption>Vídeo ' + (index + 1) + '</figcaption></figure>';
    }).join('') + '</div></section>'
    : '';
  const descriptionParagraphs = description.split(/\n\s*\n/).map(block =>
    '<p>' + esc(block.trim()).replace(/\n/g, '<br>') + '</p>').join('');
  // Descrição longa (>~520 caracteres): prévia ~5 linhas com fade e
  // Ver mais/Ver menos; texto completo continua no HTML.
  const descriptionLong = description.length > 520;
  const descriptionHtml = descriptionLong
    ? '<div class="description-body is-collapsed">' + descriptionParagraphs + '</div><button type="button" class="description-toggle" aria-expanded="false">Ver mais</button>'
    : descriptionParagraphs;
  app.innerHTML = '<div class="page page-enter">' +
    '<header class="topbar"><div class="brand"><span class="brand-mark">≈</span>BancoImob</div><span class="internal">ANÚNCIO INTERNO</span></header>' +
    '<section class="hero" id="hero">' + hero +
      '<div class="hero-content"><div class="eyebrow">Locação por temporada</div><h1>' + esc(title) + '</h1><p class="hero-location">⌖ ' + esc(neighborhood) + '</p>' +
      (heroFacts.length ? '<div class="quickfacts">' + heroFacts.map(f => '<span>' + esc(f) + '</span>').join('') + '</div>' : '') + '</div>' +
      (images.length > 1 ? '<button type="button" class="photo-count" id="photo-count"><span>▦ 1 / ' + images.length + '</span><span class="pc-bar"><i style="width:' + (100 / images.length) + '%"></i></span></button>' : '') +
    '</section>' +
    gallery + videoGallery +
    (facts.length ? '<section class="section"><div class="section-head"><div class="section-kicker">Características</div><h2>Detalhes do imóvel</h2></div><div class="facts">' + facts.map(item => '<article class="fact"><small>' + esc(item[0]) + '</small><strong>' + esc(item[1]) + '</strong></article>').join('') + '</div></section>' : '') +
    '<section class="section"><div class="section-head"><div class="section-kicker">Apresentação</div><h2>Sobre o imóvel</h2></div><div class="description' + (descriptionLong ? ' description-long' : '') + '"' + (descriptionLong ? ' data-description' : '') + '>' + descriptionHtml + '</div></section>' +
    (amenities.length ? '<section class="section"><div class="section-head"><div class="section-kicker">Conforto e lazer</div><h2>Comodidades</h2></div><div class="amenities">' + amenities.map(item => '<span>' + esc(item) + '</span>').join('') + '</div></section>' : '') +
    '<footer class="footer"><div class="footer-top"><span class="footer-brand">BancoImob</span><small>Material de consulta comercial · Disponibilidade sujeita à confirmação</small></div></footer>' +
    '</div>';
  wireDescriptionExpand(app);
  lightboxWire();
  if (ordered.length) document.querySelector('#hero')?.addEventListener('click', () => lightboxShow(0));
  document.querySelector('#photo-count')?.addEventListener('click', event => { event.stopPropagation(); lightboxShow(0); });
  // Grade "Galeria": 3 fotos por linha com todas as fotos; tocar numa foto
  // abre só ela no mesmo lightbox. Fechar volta à posição de rolagem.
  let gridScrollY = 0;
  const grid = document.querySelector('#photo-grid');
  const gridBody = document.querySelector('#photo-grid-body');
  const gridTitle = document.querySelector('#photo-grid-title');
  if (gridTitle) gridTitle.textContent = 'Galeria · ' + ordered.length + ' fotos';
  const gridClose = restoreScroll => {
    if (!grid) return;
    grid.classList.remove('open');
    grid.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (restoreScroll) window.scrollTo(0, gridScrollY);
  };
  const gridOpen = () => {
    if (!grid || !gridBody || !ordered.length) return;
    if (!gridBody.children.length) {
      gridBody.innerHTML = ordered.map((item, index) =>
        '<figure data-grid-lb="' + index + '"><img src="' + esc(item.url) + '" alt="Foto do imóvel" loading="lazy" decoding="async"></figure>').join('');
      gridBody.querySelectorAll('[data-grid-lb]').forEach(figure =>
        figure.addEventListener('click', () => { gridClose(false); lightboxShow(Number(figure.dataset.gridLb)); }));
    }
    gridScrollY = window.scrollY;
    grid.classList.add('open');
    grid.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  };
  document.querySelector('#gallery-open')?.addEventListener('click', gridOpen);
  document.querySelector('#photo-grid-close')?.addEventListener('click', () => gridClose(true));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && grid?.classList.contains('open') && !document.querySelector('#lightbox')?.classList.contains('open')) gridClose(true);
  });
  app.querySelectorAll('[data-lb]').forEach(figure =>
    figure.addEventListener('click', () => lightboxShow(Number(figure.dataset.lb))));
}
render().catch(error => unavailable(error?.message || 'Ocorreu um erro ao abrir o anúncio.'));
