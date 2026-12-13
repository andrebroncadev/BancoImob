const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const origin = 'https://bancoimob-bronca.vercel.app';

function isPublicImage(photo) {
  if (!photo?.url || /^video(?::|$)/i.test(String(photo.legenda || ''))) return false;
  try {
    const u = new URL(photo.url);
    return u.protocol === 'https:' &&
      !/\.(mp4|mov|webm|m4v|avi|m3u8)$/i.test(u.pathname) &&
      !/(youtube\.com|youtu\.be|vimeo\.com)/i.test(u.hostname);
  } catch { return false; }
}

// Vídeo no anúncio: legenda "VIDEO" ou "VIDEO:<url do poster (capa)>".
// Sem fotos, a capa do vídeo vira a capa do anúncio (hero e og:image).
function videoPosterUrl(photo) {
  const match = String(photo?.legenda || '').match(/^video:(https?:\/\/\S+)$/i);
  if (match) return match[1];
  const yt = String(photo?.url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([^/?&]+)/);
  return yt ? 'https://img.youtube.com/vi/' + yt[1] + '/hqdefault.jpg' : '';
}

function videoEmbedUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (!['https:', 'http:'].includes(u.protocol)) return '';
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') { const id = u.pathname.split('/').filter(Boolean)[0]; return id ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) : ''; }
    if (['youtube.com', 'm.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      const id = u.searchParams.get('v') || u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1];
      return id ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) : '';
    }
    if (['vimeo.com', 'player.vimeo.com'].includes(host)) {
      const id = u.pathname.match(/\/(?:video\/)?(\d+)/)?.[1];
      return id ? 'https://player.vimeo.com/video/' + id : '';
    }
    return /\.(mp4|webm|mov|m4v)$/i.test(u.pathname) ? u.href : '';
  } catch { return ''; }
}

function isPublicVideo(photo) {
  if (!photo?.url) return false;
  return /^video(?::|$)/i.test(String(photo.legenda || '')) || Boolean(videoEmbedUrl(photo.url));
}

function isSupabaseStorageImage(photo) {
  try {
    const imageUrl = new URL(photo?.url || '');
    const supabaseUrl = new URL(process.env.VITE_SUPABASE_URL || '');
    return imageUrl.protocol === 'https:' &&
      supabaseUrl.protocol === 'https:' &&
      imageUrl.hostname.toLowerCase() === supabaseUrl.hostname.toLowerCase() &&
      imageUrl.pathname.startsWith('/storage/v1/object/public/mare-imoveis/');
  } catch { return false; }
}

async function getListing(id) {
  const base = String(process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  if (!base || !key) throw new Error('Supabase preview environment is not configured');
  const response = await fetch(base + '/rest/v1/rpc/mare_public_listing', {
    method: 'POST',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ p_imovel_id: id })
  });
  if (!response.ok) throw new Error('Public listing RPC returned ' + response.status);
  const payload = await response.json();
  return Array.isArray(payload) ? (payload[0] || null) : payload;
}

// A RPC é a fonte principal; a leitura direta das mídias (chave pública,
// mesma do anúncio) complementa caso a RPC filtre vídeos. União por URL.
async function getFotos(id) {
  const base = String(process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  if (!base || !key) return [];
  try {
    const response = await fetch(base + '/rest/v1/mare_fotos_imovel?select=url,legenda,ordem,capa&imovel_id=eq.' + encodeURIComponent(id) + '&order=ordem.asc', {
      headers: { apikey: key, Authorization: 'Bearer ' + key }
    });
    if (!response.ok) return [];
    const rows = await response.json();
    return Array.isArray(rows) ? rows : [];
  } catch { return []; }
}

function mergeFotos(listing, extraFotos) {
  if (!listing || !extraFotos.length) return listing;
  const seen = new Set((Array.isArray(listing.fotos) ? listing.fotos : []).map(f => String(f?.url || '')));
  const merged = [...(Array.isArray(listing.fotos) ? listing.fotos : [])];
  for (const foto of extraFotos) {
    if (foto?.url && !seen.has(String(foto.url))) { merged.push(foto); seen.add(String(foto.url)); }
  }
  return { ...listing, fotos: merged };
}

// Sem nomes nas fotos: nenhuma legenda ou nome de arquivo é exibido na
// galeria ou no lightbox. O alt é genérico; o progresso é "N / total".

function pageHtml({ id, listing, canonical, version }) {
  const name = String(listing?.nome_anuncio || listing?.titulo || 'Imóvel para temporada').trim();
  const title = name + ' | BancoImob';
  const allFotos = Array.isArray(listing?.fotos) ? listing.fotos : [];
  const byOrdem = (a, b) => Number(a.ordem ?? 999999) - Number(b.ordem ?? 999999);
  const photos = allFotos.filter(isPublicImage).sort(byOrdem);
  const videos = allFotos.filter(isPublicVideo).sort(byOrdem);
  const cover = photos.find(photo => photo.capa) || photos[0] || null;
  const toItem = (foto, type) => type === 'video'
    ? { type, url: foto.url, poster: videoPosterUrl(foto), embed: videoEmbedUrl(foto.url), ordem: foto.ordem }
    : { type, url: foto.url, ordem: foto.ordem };
  const ordered = cover
    ? [toItem(cover, 'image'), ...[...photos.filter(photo => photo.url !== cover.url).map(f => toItem(f, 'image')), ...videos.map(f => toItem(f, 'video'))].sort(byOrdem)]
    : videos.map(f => toItem(f, 'video'));
  const heroItem = ordered[0] || null;
  const rest = ordered.slice(1);
  const location = [listing?.bairro, listing?.cidade].filter(Boolean).join(' · ');
  const d = (listing?.detalhes && typeof listing.detalhes === 'object') ? listing.detalhes : {};
  const facts = [
    listing?.dormitorios != null ? [listing.dormitorios, 'dormitórios'].join(' ') : '',
    listing?.suites ? [listing.suites, 'suítes'].join(' ') : '',
    d.banheiros ? [d.banheiros, 'banheiros'].join(' ') : '',
    listing?.capacidade ? 'Acomoda ' + listing.capacidade + ' hóspedes' : '',
    d.area_m2 ? d.area_m2 + ' m²' : '',
    d.vagas ? [d.vagas, 'vagas'].join(' ') : '',
    listing?.distancia_praia === 0 ? 'Pé na areia' :
      listing?.distancia_praia != null ? listing.distancia_praia + ' m da praia' : '',
    d.tipo_imovel ? d.tipo_imovel : '',
    d.checkin ? 'Check-in ' + d.checkin : '',
    d.checkout ? 'Check-out ' + d.checkout : ''
  ].filter(Boolean);
  const detailFlags = [
    [d.ar_condicionado, 'Ar-condicionado'], [d.wifi, 'Wi-Fi'], [d.pet_friendly, 'Pet friendly'],
    [d.piscina_privativa, 'Piscina privativa'], [d.cozinha_equipada, 'Cozinha equipada'],
    [d.maquina_lavar, 'Máquina de lavar'], [d.sala_jogos, 'Sala de jogos'],
    [d.berco_infantil, 'Berço infantil'], [d.varanda, 'Varanda'], [d.vista_mar, 'Vista para o mar']
  ].filter(([on]) => on).map(([, label]) => label);
  const amenities = [...new Set([
    ...(Array.isArray(listing?.comodidades) ? listing.comodidades : []),
    listing?.piscina ? 'Piscina' : '',
    listing?.churrasqueira ? 'Churrasqueira' : '',
    listing?.area_gourmet ? 'Área gourmet' : '',
    listing?.servico_praia ? 'Serviço de praia' : '',
    ...detailFlags
  ].filter(Boolean).map(value => String(value).trim()).filter(Boolean))];
  const description = String(listing?.descricao || '').trim();
  const summary = [
    location,
    facts.join(' · ')
  ].filter(Boolean).join(' — ') || 'Veja fotos e detalhes deste imóvel para temporada no BancoImob.';

  const socialCoverUrl = cover?.url || videos.map(videoPosterUrl).find(Boolean) || '';
  const optimizedSocialImage = Boolean(socialCoverUrl && isSupabaseStorageImage({ url: socialCoverUrl }));
  const socialImage = !socialCoverUrl ? '' : optimizedSocialImage
    ? origin + '/api/og-image?id=' + encodeURIComponent(id) + (version ? '&v=' + encodeURIComponent(version) : '')
    : socialCoverUrl;
  const imageTags = socialImage ? `
<meta property="og:image" content="${escapeHtml(socialImage)}">
<meta property="og:image:url" content="${escapeHtml(socialImage)}">
<meta property="og:image:secure_url" content="${escapeHtml(socialImage)}">
${optimizedSocialImage ? '<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="800">' : ''}
<meta property="og:image:alt" content="${escapeHtml(name)}">
<meta name="twitter:image" content="${escapeHtml(socialImage)}">` : '';

  const playBadge = '<span class="play-badge" aria-hidden="true">▶</span>';
  const hero = !heroItem
    ? '<div class="hero-placeholder">Fotos em breve</div>'
    : heroItem.type === 'image'
      ? '<img class="hero-image" src="' + escapeHtml(heroItem.url) + '" alt="' + escapeHtml(name) + '" fetchpriority="high" decoding="async">'
      : heroItem.poster
        ? '<img class="hero-image" src="' + escapeHtml(heroItem.poster) + '" alt="' + escapeHtml(name) + '" fetchpriority="high" decoding="async"><span class="hero-play" aria-hidden="true">▶</span>'
        : heroItem.embed && !/\.(mp4|webm|mov|m4v)(?:$|\?)/i.test(heroItem.embed)
          ? '<div class="hero-placeholder">Vídeo do imóvel</div><span class="hero-play" aria-hidden="true">▶</span>'
          : '<video class="hero-image" src="' + escapeHtml(heroItem.url) + '" preload="metadata" muted playsinline></video><span class="hero-play" aria-hidden="true">▶</span>';
  // Sem figcaption: nenhum nome de foto na galeria. O índice é a posição
  // dentro de `ordered` (a capa é 0), não dentro de `rest`. Vídeo entra
  // como miniatura (poster) com play; o arquivo só carrega no lightbox.
  const figureHtml = (item, index) => item.type === 'video'
    ? '<figure class="video-figure" data-lb="' + index + '">' +
      (item.poster
        ? '<img src="' + escapeHtml(item.poster) + '" alt="Vídeo do imóvel" loading="lazy" decoding="async">'
        : '<span class="video-thumb-placeholder">Vídeo do imóvel</span>') +
      playBadge + '</figure>'
    : '<figure data-lb="' + index + '"><img src="' + escapeHtml(item.url) + '" alt="Foto do imóvel" loading="lazy" decoding="async"></figure>';
  const galleryHtml = rest.length
    ? '<section class="section"><div class="section-head gallery-head"><div><span class="kicker">Ambientes e espaços</span><h2>' + (videos.length ? 'Fotos e vídeos do imóvel' : 'Fotos do imóvel') + '</h2></div><button type="button" class="gallery-btn" id="gallery-open">▦ Galeria</button></div>' +
      '<div class="mosaic">' + rest.map((item, i) => figureHtml(item, i + 1)).join('') + '</div>' +
      '<div class="strip">' + rest.map((item, i) => figureHtml(item, i + 1)).join('') + '</div></section>'
    : '';
  const factsHtml = facts.map(fact => '<span class="fact">' + escapeHtml(fact) + '</span>').join('');
  const amenitiesHtml = amenities.length
    ? '<section class="section"><div class="section-head"><span class="kicker">Conforto e lazer</span><h2>Comodidades</h2></div><div class="tags">' + amenities.map(item => '<span>' + escapeHtml(item) + '</span>').join('') + '</div></section>'
    : '';
  const descriptionHtml = description
    ? '<section class="section"><div class="section-head"><span class="kicker">Apresentação</span><h2>Sobre o imóvel</h2></div><div class="description">' +
      description.split(/\n\s*\n/).map(block => '<p>' + escapeHtml(block.trim()).replace(/\n/g, '<br>') + '</p>').join('') +
      '</div></section>'
    : '';
  const lightboxData = JSON.stringify(ordered.map(item => item.type === 'video'
    ? { type: 'video', url: item.url, poster: item.poster || '', embed: item.embed || '' }
    : { type: 'image', url: item.url })).replace(/</g, '\\u003c');
  // Contato de WhatsApp do anúncio: número vem do ambiente (nunca fixo no
  // código). Sem número configurado, abre o WhatsApp com a mensagem pronta
  // para a pessoa escolher o contato. Nome é opcional e voluntário.
  const waDigits = String(process.env.BANCOIMOB_WHATSAPP_NUMBER || process.env.WHATSAPP_NUMBER || '').replace(/\D/g, '');
  const waBase = waDigits ? 'https://wa.me/' + waDigits + '?text=' : 'https://wa.me/?text=';
  const waMessage = 'Olá!{nome} Tenho interesse neste imóvel: ' + name + ' (' + canonical + '). Pode me passar disponibilidade e valores?';
  const contactHtml = '<section class="section"><div class="contact"><div><span class="kicker contact-kicker">Disponibilidade e valores</span><h2>Quer saber se está livre nas suas datas?</h2><p>Chame no WhatsApp e consulte. Se quiser, deixe seu nome para a conversa começar mais fácil — é opcional.</p></div>' +
    '<div class="contact-form"><label for="visitor-name">Seu nome (opcional)</label><input id="visitor-name" data-visitor-name type="text" autocomplete="name" maxlength="80" placeholder="Como posso te chamar?">' +
    '<a class="wa-btn" data-wa-contact data-wa-base="' + escapeHtml(waBase) + '" data-wa-message="' + escapeHtml(waMessage) + '" href="' + escapeHtml(waBase + encodeURIComponent(waMessage.replace('{nome}', ''))) + '" target="_blank" rel="noopener"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>Conversar no WhatsApp</a></div></div></section>';


  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#17345b">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#101820">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(summary)}">
<meta name="robots" content="index,follow">
<link rel="canonical" href="${escapeHtml(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="BancoImob">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(summary)}">
<meta property="og:url" content="${escapeHtml(canonical)}">
${imageTags}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(summary)}">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;1,400&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light;font-family:Arial,Helvetica,sans-serif;color:#22303f;background:#faf7f1;--navy:#17345b;--gold:#a98d4f;--gold-deep:#8a7440;--muted:#6f7377;--line:#e8e2d5}
*{box-sizing:border-box}body{margin:0;min-width:320px;-webkit-font-smoothing:antialiased}
.site-header{height:66px;display:flex;align-items:center;justify-content:space-between;padding:0 max(18px,calc((100vw - 1120px)/2));background:#fffefa;border-bottom:1px solid var(--line)}
.brand{font-size:19px;font-weight:800;color:var(--navy);text-decoration:none}
.header-note{font-size:11px;color:#777}
.container{width:min(1120px,calc(100% - 32px));margin:26px auto 52px}
.hero{position:relative;min-height:540px;border-radius:18px;overflow:hidden;background:#d8d6d0;display:flex;align-items:flex-end;color:white;isolation:isolate;cursor:pointer}
.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,rgba(8,19,34,.78),rgba(8,19,34,.08) 62%),linear-gradient(90deg,rgba(8,19,34,.22),transparent 60%);z-index:1}
.hero-image{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0}
.hero-placeholder{display:grid;place-items:center;width:100%;min-height:540px;background:#273d5b;color:white}
.hero-copy{position:relative;z-index:2;padding:clamp(24px,5vw,50px);max-width:840px}
.kicker{font-size:10px;font-weight:800;letter-spacing:2.2px;text-transform:uppercase;color:#e8d6aa}
.hero h1{font-family:'Lora',Georgia,'Times New Roman',serif;font-weight:600;font-size:clamp(34px,5.4vw,56px);line-height:1.08;letter-spacing:-.5px;margin:14px 0 10px;text-wrap:balance}
.location{font-size:15px;margin:0;color:#f5f3ee}
.facts{display:flex;flex-wrap:wrap;gap:9px;margin-top:22px}
.fact{font-size:12px;font-weight:600;padding:9px 13px;border:1px solid #ffffff55;background:#ffffff1c;border-radius:30px}
.photo-count{position:absolute;z-index:3;right:18px;bottom:18px;display:inline-flex;flex-direction:column;align-items:stretch;gap:6px;padding:10px 15px;border:1px solid #ffffff55;background:rgba(10,20,34,.55);color:#fff;border-radius:30px;font-size:12px;font-weight:600;cursor:pointer;font-family:inherit}
.photo-count .pc-bar{display:block;height:3px;border-radius:2px;background:#ffffff44;overflow:hidden}
.photo-count .pc-bar i{display:block;height:100%;background:#e8d6aa;border-radius:2px}
.section{margin-top:44px}
.section-head{margin-bottom:18px}
.section-head .kicker{color:var(--gold-deep)}
.section h2{font-family:'Lora',Georgia,'Times New Roman',serif;font-weight:600;font-size:28px;color:var(--navy);margin:6px 0 0;letter-spacing:-.3px}
.mosaic{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.mosaic figure{margin:0;overflow:hidden;border-radius:12px;background:#e9e5dc;cursor:pointer;position:relative}
.mosaic figure:first-child{grid-column:span 2;grid-row:span 2}
.mosaic img{display:block;width:100%;height:100%;aspect-ratio:4/3;object-fit:cover}
.mosaic figure:first-child img{aspect-ratio:auto}
.strip{display:none}
.gallery-head{display:flex;align-items:center;justify-content:space-between;gap:12px}
.gallery-btn{flex:0 0 auto;border:1px solid var(--line);background:#fffefa;color:var(--navy);border-radius:30px;padding:10px 18px;font-size:13px;font-weight:700;cursor:pointer;font-family:inherit}
.gallery-btn:hover{border-color:var(--gold)}
.photo-grid{position:fixed;inset:0;z-index:90;background:rgba(9,15,23,.97);display:none;flex-direction:column;color:#e8e6e1}
.photo-grid.open{display:flex}
.photo-grid-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;font-size:15px;font-weight:700}
.photo-grid-close{width:42px;height:42px;border-radius:50%;border:1px solid #ffffff44;background:transparent;color:#fff;font-size:20px;cursor:pointer;line-height:1}
.photo-grid-body{flex:1;overflow-y:auto;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;padding:0 12px 22px;align-content:start}
.photo-grid-body figure{margin:0;overflow:hidden;border-radius:8px;cursor:pointer;background:#1a2433}
.photo-grid-body img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}
.lb-progress{display:flex;flex-direction:column;align-items:center;gap:6px;min-width:96px}
.lb-bar{display:block;width:110px;height:3px;border-radius:2px;background:#ffffff2e;overflow:hidden}
.lb-bar i{display:block;height:100%;background:#e8d6aa}.tags{display:flex;flex-wrap:wrap;gap:8px}
.tags span{padding:9px 14px;border:1px solid #e5dcc9;background:#fbf8f0;color:#6f5a32;border-radius:30px;font-size:12px}
.description{margin:0;padding:clamp(22px,4vw,36px);background:#fffefa;border:1px solid var(--line);border-radius:14px}
.description p{font-family:'Lora',Georgia,'Times New Roman',serif;font-size:18px;line-height:1.95;color:#33383e;max-width:62ch;margin:0 0 1.1em}
.description p:last-child{margin-bottom:0}
.contact{display:grid;grid-template-columns:1.2fr .8fr;gap:22px;align-items:center;background:#fffefa;border:1px solid var(--line);border-radius:14px;padding:clamp(22px,4vw,34px)}
.contact-kicker{color:var(--gold-deep)}
.contact h2{font-family:'Lora',Georgia,serif;font-weight:600;font-size:24px;color:var(--navy);margin:6px 0 8px;letter-spacing:-.3px}
.contact p{margin:0;color:#5b6066;font-size:14px;line-height:1.7}
.contact-form{display:grid;gap:9px}
.contact-form label{font-size:12px;font-weight:700;color:var(--navy)}
.contact-form input{width:100%;min-height:46px;border:1px solid var(--line);border-radius:9px;padding:11px 13px;font:inherit;font-size:15px;background:#fff;color:#22303f;outline:none}
.contact-form input:focus{border-color:var(--gold)}
.wa-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:48px;border-radius:9px;background:#1e5c46;color:#fff;font-weight:700;font-size:14px;text-decoration:none;padding:12px 16px}
.wa-btn:hover{background:#174a38}
@media(max-width:700px){.contact{grid-template-columns:1fr}}
.footer{padding:24px 0;border-top:1px solid var(--line);margin-top:52px;color:#777;font-size:11px}
.lightbox{position:fixed;inset:0;z-index:100;background:rgba(9,15,23,.94);display:none;align-items:center;justify-content:center;flex-direction:column}
.lightbox.open{display:flex}
.lightbox img{max-width:min(94vw,1100px);max-height:78vh;object-fit:contain;border-radius:8px;background:#111}
.lightbox-bar{display:flex;align-items:center;justify-content:space-between;gap:16px;width:min(94vw,1100px);margin-top:14px;color:#e8e6e1;font-size:13px}
.lightbox-bar button{background:transparent;border:1px solid #ffffff44;color:#fff;border-radius:30px;padding:9px 16px;font-size:13px;cursor:pointer;font-family:inherit}
.lightbox-close{position:absolute;top:16px;right:16px;width:42px;height:42px;border-radius:50%;border:1px solid #ffffff44;background:transparent;color:#fff;font-size:20px;cursor:pointer;line-height:1}
.hero-play{position:absolute;z-index:3;left:50%;top:42%;transform:translate(-50%,-50%);display:grid;place-items:center;width:68px;height:68px;border-radius:50%;background:rgba(23,52,91,.88);color:#fff;font-size:26px;padding-left:5px;box-shadow:0 8px 28px rgba(8,19,34,.45);pointer-events:none}
.play-badge{position:absolute;z-index:2;left:50%;top:50%;transform:translate(-50%,-50%);display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:rgba(23,52,91,.88);color:#fff;font-size:17px;padding-left:3px;box-shadow:0 4px 16px rgba(8,19,34,.4);pointer-events:none}
.video-thumb-placeholder{display:grid;place-items:center;width:100%;aspect-ratio:4/3;background:linear-gradient(140deg,#273d5b,#17345b);color:#e8d6aa;font-size:13px;font-weight:700}
.photo-grid-body figure{position:relative}
.photo-grid-body .video-thumb-placeholder{aspect-ratio:4/3}
.lightbox video,.lightbox iframe{width:min(94vw,1100px);max-height:78vh;aspect-ratio:16/9;object-fit:contain;border:0;border-radius:8px;background:#111}
.lightbox [hidden]{display:none!important}
@media(max-width:700px){
.container{margin-top:15px}
.hero{min-height:430px;border-radius:14px}
.hero-placeholder{min-height:430px}
.mosaic{display:none}
.strip{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;padding-bottom:6px;scrollbar-width:none}
.strip::-webkit-scrollbar{display:none}
.strip figure{margin:0;flex:0 0 78%;scroll-snap-align:start;overflow:hidden;border-radius:12px;background:#e9e5dc;position:relative;cursor:pointer}
.strip img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}
.section{margin-top:34px}
.description p{font-size:17px}
.photo-count{right:12px;bottom:12px}
.header-note{font-size:9px}
}
@media (prefers-color-scheme:dark){
:root{color-scheme:dark;color:#e9e4d8;background:#101820;--navy:#d9c9a3;--gold:#c2a869;--gold-deep:#c2a869;--muted:#9aa3ad;--line:#263242}
.site-header{background:#182230}
.header-note{color:#9aa3ad}
.hero{background:#1a2433}
.hero-image{background:#1a2433}
.description{background:#182230}
.description p{color:#d5d0c4}
.tags span{border-color:#3a3325;background:#1c2430;color:#cbbd93}
.footer{color:#8b939c}
.mosaic figure,.strip figure{background:#1a2433}
.gallery-btn{background:#182230;color:#ece5d3}
.contact{background:#182230}
.contact p{color:#aeb6bf}
.contact-form input{background:#101820;border-color:#263242;color:#e9e4d8}
}
</style>
</head>
<body>
<header class="site-header"><a class="brand" href="/">≈ BancoImob</a><span class="header-note">Anúncio de temporada</span></header>
<main class="container">
<section class="hero" id="hero">${hero}<div class="hero-copy"><span class="kicker">Locação por temporada</span><h1>${escapeHtml(name)}</h1><p class="location">${escapeHtml(location || 'Litoral Norte')}</p><div class="facts">${factsHtml}</div></div>${ordered.length > 1 ? '<button type="button" class="photo-count" id="photo-count"><span>▦ 1 / ' + ordered.length + '</span><span class="pc-bar"><i style="width:' + (100 / ordered.length) + '%"></i></span></button>' : ''}</section>
${galleryHtml}
${amenitiesHtml}
${descriptionHtml}
${contactHtml}
<footer class="footer">BancoImob · Informações sujeitas à confirmação de disponibilidade e condições para as datas desejadas.</div>
</main>
<div class="photo-grid" id="photo-grid" role="dialog" aria-label="Galeria de fotos" aria-hidden="true">
<div class="photo-grid-head"><span id="photo-grid-title">Galeria</span><button class="photo-grid-close" id="photo-grid-close" aria-label="Fechar galeria">×</button></div>
<div class="photo-grid-body" id="photo-grid-body"></div>
</div>
<div class="lightbox" id="lightbox" role="dialog" aria-label="Fotos do imóvel" aria-hidden="true">
<button class="lightbox-close" id="lightbox-close" aria-label="Fechar">×</button>
<img id="lightbox-img" src="" alt="">
<video id="lightbox-video" controls playsinline preload="none" hidden></video>
<iframe id="lightbox-frame" title="Vídeo do imóvel" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen hidden></iframe>
<div class="lightbox-bar"><button id="lightbox-prev" type="button">‹ Anterior</button><span class="lb-progress"><span id="lightbox-caption"></span><span class="lb-bar"><i id="lightbox-bar-fill"></i></span></span><button id="lightbox-next" type="button">Próxima ›</button></div>
</div>
<script>
(function(){
var LB=${lightboxData};var box=document.getElementById('lightbox');var img=document.getElementById('lightbox-img');var vid=document.getElementById('lightbox-video');var frame=document.getElementById('lightbox-frame');var cap=document.getElementById('lightbox-caption');var i=0;var sx=null;
function stopMedia(){if(vid){vid.pause();vid.removeAttribute('src');vid.load();}if(frame)frame.removeAttribute('src');}
function show(n){if(!LB.length)return;i=(n+LB.length)%LB.length;var item=LB[i];stopMedia();img.hidden=true;vid.hidden=true;frame.hidden=true;
if(item.type==='video'&&item.embed&&!/\.(mp4|webm|mov|m4v)(?:$|\?)/i.test(item.embed)){frame.src=item.embed;frame.hidden=false;}
else if(item.type==='video'){vid.src=item.url;if(item.poster)vid.poster=item.poster;else vid.removeAttribute('poster');vid.hidden=false;}
else{img.src=item.url;img.alt='Foto do imóvel';img.hidden=false;}
cap.textContent=(i+1)+' / '+LB.length;var fill=document.getElementById('lightbox-bar-fill');if(fill)fill.style.width=((i+1)/LB.length*100)+'%';box.classList.add('open');box.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';}
function hide(){stopMedia();box.classList.remove('open');box.setAttribute('aria-hidden','true');document.body.style.overflow='';}
document.getElementById('hero').addEventListener('click',function(){show(0);});
var pc=document.getElementById('photo-count');if(pc)pc.addEventListener('click',function(e){e.stopPropagation();show(0);});
document.querySelectorAll('[data-lb]').forEach(function(f){f.addEventListener('click',function(){show(Number(f.dataset.lb));});});
document.getElementById('lightbox-close').addEventListener('click',hide);
box.addEventListener('click',function(e){if(e.target===box)hide();});
document.getElementById('lightbox-prev').addEventListener('click',function(e){e.stopPropagation();show(i-1);});
document.getElementById('lightbox-next').addEventListener('click',function(e){e.stopPropagation();show(i+1);});
box.addEventListener('touchstart',function(e){sx=e.touches[0].clientX;},{passive:true});
box.addEventListener('touchend',function(e){if(sx==null)return;var dx=e.changedTouches[0].clientX-sx;if(Math.abs(dx)>40)show(i+(dx<0?1:-1));sx=null;},{passive:true});
document.addEventListener('keydown',function(e){if(!box.classList.contains('open'))return;if(e.key==='Escape')hide();if(e.key==='ArrowLeft')show(i-1);if(e.key==='ArrowRight')show(i+1);});
var grid=document.getElementById('photo-grid');var gridBody=document.getElementById('photo-grid-body');var gridTitle=document.getElementById('photo-grid-title');var gridY=0;
if(gridTitle)gridTitle.textContent='Galeria · '+LB.length+(LB.some(function(item){return item.type==='video';})?' itens':' fotos');
function gridClose(restore){if(!grid)return;grid.classList.remove('open');grid.setAttribute('aria-hidden','true');document.body.style.overflow='';if(restore)window.scrollTo(0,gridY);}
function gridOpen(){if(!grid||!gridBody||!LB.length)return;if(!gridBody.children.length){gridBody.innerHTML=LB.map(function(item,n){var thumb=item.type==='video'?(item.poster?'<img src="'+item.poster.replace(/"/g,'&quot;')+'" alt="Vídeo do imóvel" loading="lazy" decoding="async">':'<span class="video-thumb-placeholder">Vídeo do imóvel</span>')+'<span class="play-badge" aria-hidden="true">▶</span>':'<img src="'+item.url.replace(/"/g,'&quot;')+'" alt="Foto do imóvel" loading="lazy" decoding="async">';return '<figure data-grid-lb="'+n+'">'+thumb+'</figure>';}).join('');gridBody.querySelectorAll('[data-grid-lb]').forEach(function(f){f.addEventListener('click',function(){gridClose(false);show(Number(f.dataset.gridLb));});});}gridY=window.scrollY;grid.classList.add('open');grid.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';}
var go=document.getElementById('gallery-open');if(go)go.addEventListener('click',gridOpen);
var gc=document.getElementById('photo-grid-close');if(gc)gc.addEventListener('click',function(){gridClose(true);});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&grid&&grid.classList.contains('open')&&!box.classList.contains('open'))gridClose(true);});
})();
</script>
<script src="/track.js" defer></script>
</body>
</html>`;
}


/* Controle de acesso: os eventos do anúncio chegam por POST nesta mesma
 * função (o plano Hobby da Vercel limita 12 funções serverless; o
 * endpoint dedicado estourava o limite e o deploy falhava). */
/* BancoImob — recebe eventos de acesso dos anúncios públicos.
 * Robôs (prévia do WhatsApp/Facebook, Google etc.) não contam como pessoa.
 * Falha em silêncio (204): analytics nunca pode quebrar a página do anúncio,
 * inclusive antes de a tabela mare_anuncio_eventos existir no Supabase.
 * Sem IP bruto gravado. Escrita só via service_role (RLS fecha o resto). */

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

async function handleTrackEvent(req, res) {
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

export default async function handler(req, res) {
  if (req.method === 'POST') return handleTrackEvent(req, res);
  const id = String(req.query?.id || '');
  const version = String(req.query?.v || '').replace(/[^0-9a-z_-]/gi, '').slice(0, 24);
  const canonical = origin + '/imovel/' + id + (version ? '?v=' + encodeURIComponent(version) : '');
  if (!UUID.test(id)) {
    res.status(400).setHeader('Content-Type', 'text/plain; charset=utf-8').send('Link de imóvel inválido.');
    return;
  }

  let listing = null;
  try {
    const [found, extraFotos] = await Promise.all([getListing(id), getFotos(id)]);
    listing = mergeFotos(found, extraFotos);
  }
  catch (error) { console.error('[BancoImob OG] listing lookup failed:', error?.message || error); }

  if (!listing) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.status(404).send('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Anúncio indisponível | BancoImob</title><body><main><h1>Anúncio indisponível</h1><p>Este link pode estar incorreto ou o imóvel não está mais publicado.</p><a href="/">Voltar ao BancoImob</a></main></body></html>');
    return;
  }

  const fotos = Array.isArray(listing.fotos) ? listing.fotos : [];
  const photos = fotos.filter(isPublicImage);
  const cover = photos.find(photo => photo.capa) || photos.sort((a, b) => Number(a.ordem ?? 999999) - Number(b.ordem ?? 999999))[0] || null;
  const hasSocialCover = Boolean(cover || fotos.filter(isPublicVideo).map(videoPosterUrl).find(Boolean));
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Language', 'pt-BR');
  res.setHeader('Cache-Control', 'no-store, max-age=0, must-revalidate');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-BancoImob-OG', hasSocialCover ? 'listing-and-cover' : 'listing-without-cover');
  res.status(200).send(pageHtml({ id, listing, canonical, version }));
}
