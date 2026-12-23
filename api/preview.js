import { isJuquehyRegion } from './_listing-location.js';
import { publicEngagement, listingViews } from './_engagement.js';
import { nearbyPlaces } from '../lib/nearby-places.js';
import { handlePushRoute, notifyImovelEvent } from './_push.js';

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const origin = 'https://bancoimob-bronca.vercel.app';

function isPublicImage(photo) {
  if (!photo?.url || /^video(?::|$)/i.test(String(photo.legenda || ''))) return false;
  try {
    const u = new URL(photo.url);
    return u.protocol === 'https:' &&
      !/\.(mp4|mov|webm|m4v|avi|m3u8)$/i.test(u.pathname) &&
      !/(youtube\.com|youtu\.be)/i.test(u.hostname);
  } catch { return false; }
}

// Vídeo no anúncio é só YouTube incorporado (sem link, sem opção de
// vídeo). Registro antigo de arquivo/Vimeo fica fora da exibição.
function videoPosterUrl(photo) {
  const yt = String(photo?.url || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([^/?&]+)/);
  return yt ? 'https://img.youtube.com/vi/' + yt[1] + '/hqdefault.jpg' : '';
}

function videoEmbedUrl(raw) {
  try {
    const u = new URL(String(raw || '').trim());
    if (!['https:', 'http:'].includes(u.protocol)) return '';
    const host = u.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'youtu.be') { const id = u.pathname.split('/').filter(Boolean)[0]; return id ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) : ''; }
    if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)) {
      const id = u.searchParams.get('v') || u.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];
      return id ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) : '';
    }
    return '';
  } catch { return ''; }
}

function isPublicVideo(photo) {
  return Boolean(photo?.url && videoEmbedUrl(photo.url));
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

async function getListing(id, brokerId = '') {
  const base = String(process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  if (!base || !key) throw new Error('Supabase preview environment is not configured');
  const hasBroker = UUID.test(String(brokerId || ''));
  const rpc = hasBroker ? 'mare_public_listing_for_broker' : 'mare_public_listing';
  const params = hasBroker ? { p_imovel_id: id, p_broker_id: brokerId } : { p_imovel_id: id };
  const response = await fetch(base + '/rest/v1/rpc/' + rpc, {
    method: 'POST',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(params)
  });
  if (!response.ok) throw new Error('Public listing RPC returned ' + response.status);
  const payload = await response.json();
  return Array.isArray(payload) ? (payload[0] || null) : payload;
}

// A RPC é a fonte principal; a leitura direta das mídias (chave pública,
// mesma do anúncio) complementa caso a RPC filtre vídeos. União por URL.
async function getFotos(id) {
  const base = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
  /* Leitura no servidor: a chave pública é barrada pelo RLS de
   * mare_fotos_imovel e as etiquetas de cômodo nunca chegavam ao
   * anúncio. Só campos já públicos são selecionados/expostos. */
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY
    || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  if (!base || !key) return [];
  try {
    const headers = { apikey: key, Authorization: 'Bearer ' + key };
    let response = await fetch(base + '/rest/v1/mare_fotos_imovel?select=url,legenda,ordem,capa,ambiente,ambiente_fonte&imovel_id=eq.' + encodeURIComponent(id) + '&order=ordem.asc', { headers });
    if (!response.ok) {
      response = await fetch(base + '/rest/v1/mare_fotos_imovel?select=url,legenda,ordem,capa,ambiente&imovel_id=eq.' + encodeURIComponent(id) + '&order=ordem.asc', { headers });
    }
    if (!response.ok) {
      /* Coluna ambiente ainda não criada: busca sem ela, anúncio normal. */
      response = await fetch(base + '/rest/v1/mare_fotos_imovel?select=url,legenda,ordem,capa&imovel_id=eq.' + encodeURIComponent(id) + '&order=ordem.asc', { headers });
    }
    if (!response.ok) return [];
    const rows = await response.json();
    return Array.isArray(rows) ? rows : [];
  } catch { return []; }
}

function mergeFotos(listing, extraFotos) {
  if (!listing || !extraFotos.length) return listing;
  const extraByUrl = new Map(extraFotos.filter(f => f?.url).map(f => [String(f.url), f]));
  /* Reserva por ordem: se a RPC devolver URL transformada, a etiqueta
   * ainda casa pela posição da foto. */
  const extraByOrdem = new Map(extraFotos.filter(f => f?.ordem != null).map(f => [String(f.ordem), f]));
  const seen = new Set();
  const merged = (Array.isArray(listing.fotos) ? listing.fotos : []).map(foto => {
    seen.add(String(foto?.url || ''));
    const extra = extraByUrl.get(String(foto?.url || ''))
      || (foto?.ordem != null ? extraByOrdem.get(String(foto.ordem)) : null);
    return extra && !foto.ambiente && extra.ambiente
      ? { ...foto, ambiente: extra.ambiente, ambiente_fonte: extra.ambiente_fonte || foto.ambiente_fonte }
      : foto;
  });
  for (const foto of extraFotos) {
    if (foto?.url && !seen.has(String(foto.url))) { merged.push(foto); seen.add(String(foto.url)); }
  }
  return { ...listing, fotos: merged };
}

// Sem nomes nas fotos: nenhuma legenda ou nome de arquivo é exibido na
// galeria ou no lightbox. O alt é genérico; o progresso é "N / total".


/* Localização aproximada (Andre/Érica 18/12, corrigida 19:42):
 * círculo azul de 600m de diâmetro bem pra terra (mínimo de mar),
 * centro determinístico por imóvel na região dele — gravado no
 * servidor nesta correção e depois nunca muda. Lugares: SÓ os
 * próximos da entrada/região do imóvel, sem distância em metros/km
 * e sem endereço que permita triangular. */
const LUGARES_JUQUEHY = [
  // [nome, categoria, descrição, link, foto, entrada aprox. (null = praia toda)]
  ['Praia de Juquehy','Praia','Areia clara, um canto mais manso e outro de surf, com o rio encontrando o mar.','https://seja.tripmundao.com/juquehy/guia-completo/','https://spstatefilmcommission.org.br/wp-content/uploads/jet-form-builder/fe5ec8d14e42cfd31ac91258cc6df3ff/2025/10/saosebastiao_praiajuquehy-3.jpg',null],
  ['Portal da praia','Acesso à areia','O arco de madeira com o letreiro da praia, clássico pra foto de chegada.','http://roamingabout.com/the-brazilian-coast-driving-north-from-bertioga-to-rio-de-janeiro/','https://roamingabout.com/wp-content/uploads/2025/08/PXL_20250731_1543563242-768x1025.jpg',1.5],
  ["Surf's Up Club",'Surf','Clube de pranchas com sede em Juquehy: aluguel e variedade enorme de modelos.','https://surfsupclub.com/local/surfs-up-house-juquehy','https://surfsupclub-prod.nyc3.cdn.digitaloceanspaces.com/public/franchises/1793817336_6aeb7af860285_house.webp',10],
  ['CIT Juquehy','Informações turísticas','Posto oficial de turismo com orientações de passeios, restaurantes e serviços.','https://saosebastiao.interatur.com.br/listagem/centro-de-informacoes-turisticas-cit-juquehy/','https://saosebastiao.interatur.com.br/wp-content/uploads/2022/10/unnamed-19.webp',2.5],
  ['Juquehy Shopping','Shopping','Restaurantes, cafés, moda praia, gelateria e farmácia num lugar só.','https://www.juquehyshopping.com.br/','https://dynamic-media.tacdn.com/media/photo-o/10/bf/03/0a/segundo-piso-juquehy.jpg',2.5],
  ['Shopping Monjolo','Shopping','Centro comercial tradicional: lojas, restaurantes, farmácia e serviços.','https://www.instagram.com/shoppingmonjolo_oficial','https://viajantesemfim.com.br/wp-content/uploads/2026/08/783857956_27873912908968448_5670438861701641620_n.jpg',1.5],
  ['Badauê','Restaurante','Tradicional de frente pro mar: pescados, frutos do mar e sushi.','http://www.restaurantebadaue.com.br/','https://dynamic-media.tacdn.com/media/photo-o/0e/8f/98/97/photo0jpg.jpg',11],
  ['Chapéu de Sol','Restaurante e pizzaria','Casa rústica sob a árvore chapéu-de-sol, peixes e pizza de forno a lenha.','https://www.restaurantechapeudesol.com.br/','https://dynamic-media.tacdn.com/media/photo-o/04/bf/9b/3e/chapeu-de-sol.jpg',11],
  ['Gulero','Restaurante','Casarão histórico com jardim, grelhados e frutos do mar pra jantar especial.','https://www.instagram.com/restaurantegulero','https://dynamic-media.tacdn.com/media/photo-o/11/c4/6e/9f/20180113-132440-largejpg.jpg',2],
  ['Freijó Pizza Bar e Arte','Pizzaria','Pizzas artesanais pra comer com a mão, ambiente de bar com arte.','https://www.instagram.com/freijopizza','https://dynamic-media.tacdn.com/media/photo-o/05/84/fb/a8/freijo-pizza-bar-e-arte.jpg',1.5],
  ['Feito à Mão','Padaria artesanal','Pães de fermentação natural, croissants e café nascidos em Juquehy.','https://padariafeitoamao.com.br/','https://padariafeitoamao.com.br/img/padaria-juquehy-patio-01-768.webp',4.5],
  ['Café Amarula','Café e confeitaria','Cafés, croissants e tortas pra manhã ou pausa da tarde.','https://www.instagram.com/amarula.br','https://dynamic-media.tacdn.com/media/photo-o/13/90/28/86/photo1jpg.jpg',2.5],
  ['Gelateria Originale','Gelateria','Gelato pra sobremesa depois da praia ou do jantar.','https://www.instagram.com/originalegelato','https://dynamic-media.tacdn.com/media/photo-o/11/85/a1/ff/juquehy-shopping-gelateria.jpg',2.5],
  ['Costa Azul Supermercado','Mercado','Supermercado completo: hortifruti, açougue, padaria e bebidas.','https://www.smcostaazul.com.br/','https://viajantesemfim.com.br/wp-content/uploads/2026/08/783857958_27873910702302002_8260156624261037422_n.jpg',2.5],
['Farias Boulevard','Shopping novo','Boulevard novo com restaurantes, bar, doceria e lojas.','https://fariasboulevard.com.br/','https://fariasboulevard.com.br/assets/fachada-ClQzd0Kc.png',2.2],
  ['Padaria A Portuguesinha','Padaria','Pão francês, café da manhã e empório no centrinho.','https://www.instagram.com/padaria.aportuguesinha','https://pub-43e3cd445a874ae7aa4bf2cfe3146b68.r2.dev/entorno/thumbs/padadaria-A-Portuguesinha.webp',2.8],
  ['New Supermarket','Mercado','Supermercado com açougue, hortifruti, padaria e mercearia.','https://www.instagram.com/newsupermarketjuquehy','https://pub-43e3cd445a874ae7aa4bf2cfe3146b68.r2.dev/entorno/thumbs/supermarket.webp',3],
  ['Cacau Show','Chocolates','Chocolates, trufas e presentes dentro do Shopping Monjolo.','https://www.instagram.com/loja.cacaushowjuquehy_','https://lh3.googleusercontent.com/p/AF1QipMRhhxfcJWusI4r5wtbDGvfr_NE8CyY5iDKvhFN=w1024-h640-k-n-rw',1.5],
  ['Malha 7','Academia','Academia pra manter o treino nas férias.','https://www.akademias.com.br/sobre/malhasete-juquehy-academia-sao-sebastiao-sp','https://www.akademias.com.br/imgempresas/malhasete-juquehy-academia-1326-vcwn.jpg',4.2],
  ['Jacques Janine','Salão de beleza','Salão pra cabelo e produção antes de sair.','https://www.solutudo.com.br/empresas/sp/s-sebastiao/saloes-de-beleza/jacques-janine-juquehy-21765317','https://www.instagram.com/p/DSHspCeERcN/media/?size=l',4.9],
  ['Patinetes elétricos Adventure','Mobilidade','Patinetes compartilhados com estações em Juquehy, pelo app Adventure Mobi.','https://www.saosebastiao.sp.gov.br/noticia.asp?id=N1282026171850','https://sfo3.digitaloceanspaces.com/pmss/geral/common/2026814165011185343-1786739386.jpg',2.5],
  ['Soul Hops','Bar e restaurante','Cervejas e comida entre as entradas do centrinho.','https://soulhops.com.br/juquehy','https://cdn.corner.inc/place-photo/google-gallery/1952495/f447a34043c9d0692f714063a8904268.jpeg',2.5],
  ['Restaurante Família Oliveira','Restaurante','Comida brasileira e frutos do mar no centrinho.','https://seja.tripmundao.com/juquehy/onde-comer/','https://dynamic-media.tacdn.com/media/photo-o/14/d0/c1/ed/fachada-atualiz.jpg',2.6],
  ['Bistrô Juquehy','Restaurante','Cozinha contemporânea perto do acesso do centrinho.','http://bistrojuquehy.accon.app/menu','https://cdn.corner.inc/place-photo/google-gallery/1802788/31106f00f9e36a8db4e0ec3c713468b9.jpeg',3.2],
  ['Sevá Cervejaria e Restaurante','Cervejaria e restaurante','Casa nova de cerveja e comida na avenida da praia.','https://sevajuquehy.com.br/','https://sevajuquehy.com.br/images/fotos/essencia.webp',3.7],
  ['Empório Jão','Mercado e empório','Empório e mercado pra compras rápidas.','https://www.ifood.com.br/delivery/sao-sebastiao-sp/emporio-jao-juquehy/08919660-8f2a-4331-95c3-fba638b01861','https://www.instagram.com/p/CA2_B0ABKLW/media/?size=l',2],
  ['Sorvetes Rocha','Sorveteria','Sorvete pra refrescar depois da praia.','https://sorvetesrocha.com.br/onde-encontrar/','https://www.instagram.com/p/Dano1JLOB03/media/?size=l',2],
  ['Rochinha Sorvetes','Sorveteria','Sorvetes e picolés no centrinho.','https://sorvetesrochinha.com.br/onde-encontrar/','https://itin-dev.wanderlogstatic.com/freeImage/4MzlnePFMUhoz2u9Iy3irbScqTfNgfwR',2.6],
  ['Venice Juquehy','Restaurante e pizza','Pizza e restaurante no centrinho.','https://www.instagram.com/explore/locations/806289624986268','https://img.magicpin.com/lh3/wdTqHslu0uFEwtEJT7mVObmmzUD29ezoNLaJwWU4_W3ZiDD1ALt4fa7cNcRWaPDRK5XGhsISwE9mhXlTLo9-GQ9mSSYFOX9--YYTEC3jmw',2.8],
  ['Farmácia Juquehy','Farmácia','Farmácia dentro do Shopping Monjolo.','https://www.ifood.com.br/delivery/sao-sebastiao-sp/farmacia-juquehy-juquehy/81195e78-ae51-44f6-90e6-fbb41197b090','https://www.farmaciajuquehy.com/assets/img/2.jpeg',1.5],
  ['Laundromat','Lavanderia','Lavanderia self-service no Shopping Monjolo.','https://lojas.laundromat.com.br/laundromat-lavanderia-self-service-juquehy-s-o-sebasti-o-sp','https://businessmonster-midia.s3.us-east-1.amazonaws.com/fotos/390/1600X800_8fe7416d123c7fdaa897cfad9e68bd1e_1600X800448796fad7e01f91b64d24bf5e542fd1ImagemdoWhatsAppde2024-05-14s0927112a778407jpgjpg.jpg',1.5],
  ['Paradis by Louise et Louis','Restaurante','Restaurante de pousada que recebe quem não é hóspede.','https://www.louiselouis.com.br/restaurante','https://chezlouiseetlouis.com.br/wp-content/uploads/2026/07/WhatsApp-Image-2024-12-07-at-20.28.57-1-scaled.jpeg',8.3],
  ['Maraô','Restaurante','Brasa, mar, pizza e pasta do grupo Badauê.','https://www.instagram.com/restaurantemarao','https://img.magicpin.com/lh3/-KI0S80AI_HgNj-c7ybuzlPncFAQQBgVXht4cRS4etxZ8ft3PRj3JB3kcdxtJhOHC95pY88N_hqNXZYhYruaRNpg6ts4FBpS5-19blsa',11],
  ['Sapore di Mare','Restaurante','Frutos do mar no canto oeste da praia.','https://pt-br.facebook.com/restaurantesaporedimare','https://api.pico.com.br/storage/v1/object/public/uploads/google-photos/sapore-di-mare-restaurante-juquehy.jpg',11.5],
  ['Boteco Badauê','Bar pé na areia','Bar de praia no canto oeste.','https://www.instagram.com/botecobadaue','https://static2.menufyy.com/boteco-badaue-albums-1.jpg',13],
  ['DÉIA Cozinha Autoral','Restaurante','Cozinha autoral dentro da Øko Villa.','https://www.instagram.com/_deia.juquehy/','https://img.magicpin.com/lh3/RB73pbqUFgRt9saIQEryVBMpkrLavT4mgrosvr0Gqt2PI0QeJ0G7UXdlxZQsqBYgzhPUISLyhi5y6HaXEctkvWMrHClK2EAlkoFdUQrVWw',12.5],
  ['Feira de Artesanato','Artesanato','Peças locais e lembranças da região, no fim da tarde.','https://turismosaosebastiao.com.br/compras-e-artesanatos','https://sfo3.digitaloceanspaces.com/pmss/geral/images/tourism/portal-pages/capa-artesanato-5-1774290390.jpg',2]
];
/* Região/entrada por imóvel (pesquisa 18/12; entrada exata só onde
 * confirmada). faixa = entradas estimadas; lng = centro da região.
 * Sem entrada confirmada: faixa null, só a praia na lista. */
const REGIAO_IMOVEL = {
  'fe758385-6958-4978-bc41-5e2694993cbf': { entrada: 5, faixa: [5,5], lng: -45.7305 },   // Areias Cantantes
  '57198836-ecde-4f79-b1cb-28c3afa11910': { entrada: 5, faixa: [5,5], lng: -45.7305 },   // Breezy (Andre)
  '3c641a50-bf67-4718-a0db-c842d6ced47a': { faixa: [1,2], lng: -45.7255 },               // Canto da Serra
  '8f047ea4-503e-41c9-8770-51624d25ab1a': { faixa: [2,3], lng: -45.7275 },             // Dhayamond
  'ebb3b38c-67db-4244-81b2-2d13b929df35': { faixa: [2,2], lng: -45.7265 },               // Flores
  '6e916136-0f30-49f5-819f-e3ca0e5b3f2e': { faixa: [7,8], lng: -45.7356 },               // Four Waves
  'c582159f-f8d6-449d-9793-4ae96c4c7b45': { faixa: [1,4], lng: -45.7270 },               // Gamboa
  '79f8d4d9-716c-4747-a907-d62c339bafcf': { faixa: [3,4], lng: -45.7290 },               // Giovanni Antônio
  '49756541-b98b-4d53-9f53-b90d7a9d9021': { faixa: [13,14], lng: -45.7468 },             // Itayuba
  'e4d016a9-2458-416e-845f-0ad0cee68c19': { faixa: [13,14], lng: -45.7468 },             // Itayubá
  '2ab694a1-c43e-47b8-8ea7-7b989b2d2f0a': { faixa: [8,9], lng: -45.7379 },              // Kivotos 1 (incerto meio/oeste)
  '5a1b9743-0465-45a9-8635-2e567b55e4e7': { faixa: [8,9], lng: -45.7379 },              // Kivotos 2
  '96e3866c-4cba-4d73-ac67-5cef0cfa3d6c': { faixa: [8,9], lng: -45.7379 },              // Kivotos 3
  '7094fa6c-223e-461f-abfe-8f95c8a094cb': { faixa: [1,1], lng: -45.7245 },               // Mares
  'e382e475-b335-40f2-ab91-82b655c98ddc': { faixa: [2,3], lng: -45.7270 },               // Pássaros
  '9885a206-6fa9-45a3-9e52-8d1544725f18': { faixa: [1,4], lng: -45.7265 },               // Porto do Sol
  'c1f0314d-a007-4070-acf7-e0d955681186': { faixa: [1,2], lng: -45.7240 },               // Spazio
  '2f764648-41dc-47d2-93b5-a3bdf56d2fa6': { faixa: [2,3], lng: -45.7270 },               // St. Lúcia 2
  'e546184e-bffd-4a82-8e78-e70a2fe0d2c8': { faixa: [2,3], lng: -45.7270 },               // St. Lúcia 3
  'd99e121b-ffc0-491c-9359-c2b9daf58a22': { faixa: [2,2], lng: -45.7263 },               // Vila Verano
  '204ac482-545c-431f-96db-99576e337e85': { faixa: [2,3], lng: -45.7275 },               // Villa Di Positano
  '6ef25745-45ba-4bda-8c27-0e5e01181e90': { faixa: [2,3], lng: -45.7265 }                // sem apelido 5 dorm (descricao: perto shopping/restaurantes)
};
function regiaoImovel(id) { return REGIAO_IMOVEL[String(id)] || { faixa: null, lng: -45.7320 }; }
function centroAproximadoSeed(id) {
  const reg = regiaoImovel(id);
  const areiaLat = -23.7682 + Math.max(0, (-45.7240 - reg.lng)) * 0.055;
  return { lat: areiaLat + 0.0039, lng: reg.lng };
}
async function centroAproximado(id, allowRegionalFallback = false) {
  const seed = centroAproximadoSeed(id);
  const base = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  if (base && key) {
    try {
      const headers = { apikey: key, Authorization: 'Bearer ' + key };
      const response = await fetch(base + '/rest/v1/mare_localizacao_aproximada?select=lat,lng&imovel_id=eq.' + encodeURIComponent(id), { headers });
      if (response.ok) {
        const [saved] = await response.json();
        if (saved && Number.isFinite(saved.lat) && Number.isFinite(saved.lng) &&
            Math.abs(saved.lat) <= 85 && Math.abs(saved.lng) <= 180) return saved;
      }
    } catch {}
  }
  return allowRegionalFallback ? seed : null;
}
function localizacaoHtml(centro, id, places = []) {
  const reg = regiaoImovel(id);
  const meio = reg.faixa ? (reg.faixa[0] + reg.faixa[1]) / 2 : null;
  /* Perto = até 800m (Andre 19/12): ~4 entradas de praia;
   * sem região confirmada, só a praia. */
  const candidates = LUGARES_JUQUEHY.filter(l => meio == null || l[5] == null || Math.abs(l[5] - meio) <= 4)
    .sort((a,b) => meio == null ? 0 : (a[5] == null ? -1 : Math.abs(a[5] - meio)) - (b[5] == null ? -1 : Math.abs(b[5] - meio)));
  // A seleção de referência inclui serviços cotidianos quando disponíveis.
  const categories = [/praia|acesso à areia/i, /mercado/i, /farmácia/i, /padaria/i, /shopping/i, /café/i, /restaurante/i];
  const proximos = [];
  for (const category of categories) {
    const match = candidates.find(place => category.test(place[1]) && !proximos.includes(place));
    if (match) proximos.push(match);
  }
  for (const place of candidates) {
    if (proximos.length >= 14) break;
    if (!proximos.includes(place)) proximos.push(place);
  }
  // O mapa quadrado e o círculo usam a mesma escala. A margem representa
  // a incerteza da região cadastrada, sem revelar um endereço exato.
  const radius = reg.faixa ? 500 : 0;
  const halfSpan = 750;
  const dLat = halfSpan / 111320, dLng = halfSpan / (111320 * Math.cos(centro.lat * Math.PI / 180));
  const bbox = [centro.lng - dLng, centro.lat - dLat, centro.lng + dLng, centro.lat + dLat].map(n => n.toFixed(6)).join(',');
  const mapa = 'https://www.openstreetmap.org/export/embed.html?bbox=' + bbox + '&layer=mapnik';
  const curated = proximos.map(([nome, cat, desc, link, foto], i) =>
    '<li><a class="place-card" href="' + escapeHtml(link) + '" target="_blank" rel="noopener">' +
    '<img src="' + escapeHtml(foto) + '" alt="' + escapeHtml(nome) + '" loading="lazy" decoding="async">' +
    '<span class="place-body"><small>' + (i + 1) + ' · ' + escapeHtml(cat) + '</small><b>' + escapeHtml(nome) + '</b><span>' + escapeHtml(desc) + '</span></span></a></li>').join('');
  const normalizePlaceName = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const mapped = places.map(place => {
    const key = normalizePlaceName(place.name);
    const known = proximos.find(item => {
      const candidate = normalizePlaceName(item[0]);
      return candidate && (candidate === key || candidate.includes(key) || key.includes(candidate));
    });
    const photo = place.photo || (known && known[4]) || '';
    if (!photo) return '';
    return '<li><a class="place-card place-card-mapped" href="' + escapeHtml(place.url) + '" target="_blank" rel="noopener">' +
      '<img src="' + escapeHtml(photo) + '" alt="' + escapeHtml(place.name) + '" loading="lazy" decoding="async">' +
      '<span class="place-body"><small>' + escapeHtml(place.label) + '</small><b>' + escapeHtml(place.name) +
      '</b><span>Ver no OpenStreetMap ↗</span></span></a></li>';
  }).filter(Boolean).join('');
  // A seleção editorial mantém fotos reais dos estabelecimentos; resultados
  // do mapa entram como complementos apenas quando têm foto identificável.
  const lugares = [curated, mapped].filter(Boolean).join('');
  const fontes = proximos.map(([nome, , , link]) => {
    let host = ''; try { host = new URL(link).hostname.replace(/^www\./, ''); } catch {}
    return '<li>' + escapeHtml(nome) + ' — ' + escapeHtml(host) + '</li>';
  }).join('');
  return '<section class="section location-section" data-track-section="localizacao">' +
    '<div class="section-head"><h2>Localização aproximada</h2></div>' +
    '<p class="location-note">Localização aproximada. O círculo indica a área estimada da casa. Confira a localização com o corretor. O endereço exato é passado depois da reserva confirmada.</p>' +
    '<div class="location-map"><iframe title="Mapa da região de Juquehy" src="' + escapeHtml(mapa) + '" loading="lazy"></iframe><span class="location-circle" aria-hidden="true" style="width:' + (radius / halfSpan * 100) + '%;' + (radius ? '' : 'display:none') + '"></span></div>' +
    '<p class="location-note"><a href="https://www.openstreetmap.org/?mlat=' + centro.lat + '&mlon=' + centro.lng + '#map=15/' + centro.lat + '/' + centro.lng + '" target="_blank" rel="noopener">Abrir mapa interativo ↗</a></p>' +
    '<h3 class="places-title">Estabelecimentos na região</h3><p class="location-note">Seleção aproximada. Confira a localização e o trajeto no mapa.</p><ol class="places">' + lugares + '</ol>' +
    '<p class="location-note">' + (mapped ? 'Dados © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>.' : 'Seleção local de referência.') + '</p>' +
    (mapped ? '' : '<h4 class="places-fontes-title">Fontes dos lugares por perto</h4><ul class="places-fontes">' + fontes + '</ul>') + '</section>';
}

function starsHtml(nota10) {
  const stars = Math.max(0, Math.min(5, Math.round(Number(nota10) / 2)));
  return '<span class="review-stars" aria-label="' + stars + ' de 5 estrelas">' +
    '★★★★★'.slice(0, stars) + '<span class="review-stars-off">' + '★★★★★'.slice(stars) + '</span></span>';
}
async function getReviews(id) {
  const base = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  if (!base || !key) return [];
  const headers = { apikey: key, Authorization: 'Bearer ' + key };
  const query = '/rest/v1/mare_avaliacoes_imovel?select=nota,comentario,nome,created_at&imovel_id=eq.'
    + encodeURIComponent(id);
  try {
    /* Moderação: só avaliação aprovada aparece (média, estrelas e
     * comentários). Janela antes da migration da coluna status: a
     * consulta filtrada falha e caímos para a leitura antiga — segura
     * porque, nessa janela, handleReview recusa envio novo em vez de
     * gravar sem status; só existem as avaliações que já eram públicas. */
    let r = await fetch(base + query + '&status=eq.aprovado&order=created_at.desc&limit=50', { headers });
    if (!r.ok) {
      r = await fetch(base + query + '&order=created_at.desc&limit=50', { headers });
    }
    if (!r.ok) return [];
    const rows = await r.json().catch(() => []);
    return Array.isArray(rows) ? rows : [];
  } catch { return []; }
}
/* Palavra ofensiva na avaliação: lista PT razoável, palavra INTEIRA
 * normalizada (sem acento/caixa) — substring não conta, então
 * "computador", "disputa" e "reputação" passam. A MESMA lista/lógica
 * vai embutida no script do formulário (JSON abaixo) e vale aqui no
 * servidor para comentário e nome. */
const OFFENSIVE_WORDS = ['porra','porras','caralho','caralhos','merda','merdas','puta','putas','puto','putos','putaria','foda','fodas','foder','fodido','fodida','cu','buceta','bucetas','xoxota','xoxotas','piroca','pirocas','pica','picas','cacete','cacetes','desgraca','desgracas','desgracado','desgracada','desgracados','desgracadas','vagabundo','vagabunda','vagabundos','vagabundas','vadia','vadias','arrombado','arrombada','arrombados','corno','cornos','viado','viados','bicha','bichas','cuzao','cuzoes','boquete','boquetes','bosta','bostas','cagada','cagadas','idiota','idiotas','imbecil','imbecis','otario','otaria','otarios','babaca','babacas','escroto','escrota','escrotos','safado','safada','safados','safadas','canalha','canalhas','pilantra','pilantras'];
const normalizeWord = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const OFFENSIVE_SET = new Set(OFFENSIVE_WORDS.map(normalizeWord));
function findOffensiveWords(text) {
  const found = [];
  const source = String(text || '');
  for (const match of source.matchAll(/[\p{L}\p{N}]+/gu)) {
    if (OFFENSIVE_SET.has(normalizeWord(match[0]))) {
      found.push({ word: match[0], start: match.index, end: match.index + match[0].length });
    }
  }
  return found;
}
async function handleReview(req, res) {
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  const imovelId = String(body.imovel_id || '');
  const nota = Math.round(Number(body.nota));
  if (!UUID.test(imovelId) || !(nota >= 1 && nota <= 10)) {
    return res.status(400).json({ error: 'Escolha uma nota de 1 a 10.' });
  }
  if (findOffensiveWords(body.comentario).length) {
    return res.status(400).json({ error: 'Tem palavra ofensiva no comentário — ajusta pra enviar' });
  }
  if (findOffensiveWords(body.nome).length) {
    return res.status(400).json({ error: 'Tem palavra ofensiva no nome — ajusta pra enviar' });
  }
  const base = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  if (!base || !key) return res.status(503).json({ error: 'Avaliações ainda não ativadas.' });
  const headers = { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' };
  const visitorId = UUID.test(String(body.visitor_id || '')) ? body.visitor_id : null;
  const payload = {
    nota,
    comentario: String(body.comentario || '').trim().slice(0, 600) || null,
    nome: String(body.nome || '').trim().slice(0, 60) || null
  };
  /* Editar a própria avaliação: quem avaliou volta pelo mesmo aparelho
   * (visitor_id aleatório guardado no navegador = identidade sem login;
   * ninguém edita a dos outros sem esse código). Regras:
   * - já tem versão PENDENTE: edita ela no lugar;
   * - tem versão APROVADA: a edição entra como linha pendente nova e a
   *   aprovada CONTINUA no anúncio até a edição ser aprovada (aí a
   *   antiga sai, na moderação); se recusarem, nada muda no anúncio;
   * - recusada/sem avaliação: entra pendente nova. */
  let editando = false;
  if (visitorId) {
    const mine = await fetch(base + '/rest/v1/mare_avaliacoes_imovel?select=id,status'
      + '&imovel_id=eq.' + encodeURIComponent(imovelId)
      + '&visitor_id=eq.' + encodeURIComponent(visitorId)
      + '&order=created_at.desc&limit=10', { headers }).catch(() => null);
    const rows = mine && mine.ok ? await mine.json().catch(() => []) : [];
    const list = Array.isArray(rows) ? rows : [];
    editando = list.some(r => r.status === 'aprovado' || r.status === 'pendente');
    const pending = list.find(r => r.status === 'pendente');
    if (pending) {
      const r = await fetch(base + '/rest/v1/mare_avaliacoes_imovel?id=eq.' + encodeURIComponent(pending.id) + '&status=eq.pendente', {
        method: 'PATCH', headers: { ...headers, Prefer: 'return=minimal' }, body: JSON.stringify(payload)
      }).catch(() => null);
      if (r && r.ok) { await notifyImovelEvent({ imovelId, title: 'Avaliação pendente', body: 'Avaliação editada aguardando aprovação em {titulo}.', url: '/?push=avaliacoes', tag: 'bi-avaliacao-' + imovelId }); return res.status(200).json({ ok: true, status: 'pendente', editando: true }); }
      return res.status(503).json({ error: 'Não foi possível salvar agora. Tente de novo.' });
    }
  }
  /* Toda avaliação nova entra PENDENTE: só aparece depois que
   * corretor/admin aprovar. Se a coluna status ainda não existir
   * (migration pendente), o insert falha e recusamos com aviso claro —
   * nunca gravar sem status, que publicaria sem aprovação. */
  const r = await fetch(base + '/rest/v1/mare_avaliacoes_imovel', {
    method: 'POST',
    headers: { ...headers, Prefer: 'return=minimal' },
    body: JSON.stringify({ imovel_id: imovelId, status: 'pendente', ...payload, visitor_id: visitorId })
  }).catch(() => null);
  if (!r || !r.ok) {
    const detail = r ? await r.text().catch(() => '') : '';
    if (/status/.test(detail) && /(column|schema|PGRST204|42703)/i.test(detail)) {
      return res.status(503).json({ error: 'As avaliações estão em manutenção rapidinha. Tente de novo em instantes.' });
    }
    return res.status(503).json({ error: 'Não foi possível salvar agora. Tente de novo.' });
  }
  await notifyImovelEvent({ imovelId, title: 'Avaliação pendente', body: 'Nova avaliação (nota ' + nota + ') aguardando aprovação em {titulo}.', url: '/?push=avaliacoes', tag: 'bi-avaliacao-' + imovelId });
  return res.status(200).json({ ok: true, status: 'pendente', editando });
}

/* Avaliação da própria pessoa neste imóvel, pra pré-preencher o
 * formulário quando ela volta pelo link (mesmo aparelho). Só devolve
 * a linha do visitor_id informado — nada de terceiros. */
async function handleReviewMine(req, res) {
  const imovelId = String(req.query?.imovel_id || '');
  const visitorId = String(req.query?.visitor_id || '');
  res.setHeader('Cache-Control', 'no-store');
  if (!UUID.test(imovelId) || !UUID.test(visitorId)) return res.status(400).json({ error: 'Link inválido.' });
  const base = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  if (!base || !key) return res.status(503).json({ error: 'Avaliações ainda não ativadas.' });
  const r = await fetch(base + '/rest/v1/mare_avaliacoes_imovel?select=nota,comentario,nome,status,created_at'
    + '&imovel_id=eq.' + encodeURIComponent(imovelId)
    + '&visitor_id=eq.' + encodeURIComponent(visitorId)
    + '&order=created_at.desc&limit=10', { headers: { apikey: key, Authorization: 'Bearer ' + key } }).catch(() => null);
  if (!r || !r.ok) return res.status(200).json({ review: null });
  const rows = await r.json().catch(() => []);
  const list = Array.isArray(rows) ? rows : [];
  /* Mostra a versão que vale pra pessoa: pendente (edição aguardando)
   * primeiro, depois a aprovada, depois a recusada. */
  const pick = list.find(x => x.status === 'pendente') || list.find(x => x.status === 'aprovado') || list[0] || null;
  return res.status(200).json({ review: pick });
}

function pageHtml({ id, listing, canonical, version, brokerId = '', reviews = [], avaliar = false, centro = null, places = [] }) {
  const name = String(listing?.nome_anuncio || listing?.titulo || 'Imóvel para temporada').trim();
  const title = name + ' | BancoImob';
  const allFotos = Array.isArray(listing?.fotos) ? listing.fotos : [];
  const byOrdem = (a, b) => Number(a.ordem ?? 999999) - Number(b.ordem ?? 999999);
  const photos = allFotos.filter(isPublicImage).sort(byOrdem);
  const videos = allFotos.filter(isPublicVideo).sort(byOrdem);
  const cover = photos.find(photo => photo.capa) || photos[0] || null;
  const ROOMS = [['fachada','Fachada'],['piscina','Piscina'],['sala','Sala'],['cozinha','Cozinha'],['suite','Suíte'],['quarto','Quarto'],['banheiro','Banheiro'],['varanda','Varanda'],['churrasqueira','Churrasqueira'],['sauna','Sauna'],['area-externa','Área externa'],['garagem','Garagem'],['vista','Vista'],['outros','Outros']];
  const roomLabelOf = slug => (ROOMS.find(([r]) => r === slug) || [])[1] || '';
  const roomSlugs = new Set(ROOMS.map(([slug]) => slug));
  const roomOf = foto => {
    const slug = String(foto?.ambiente || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .toLowerCase().trim().replace(/[\s_]+/g, '-');
    return roomSlugs.has(slug) ? slug : '';
  };
  const toItem = (foto, type) => type === 'video'
    ? { type, url: foto.url, poster: videoPosterUrl(foto), embed: videoEmbedUrl(foto.url), ordem: foto.ordem, ambiente: roomOf(foto) }
    : { type, url: foto.url, ordem: foto.ordem, ambiente: roomOf(foto) };
  const allOrdered = cover
    ? [toItem(cover, 'image'), ...[...photos.filter(photo => photo.url !== cover.url).map(f => toItem(f, 'image')), ...videos.map(f => toItem(f, 'video'))].sort(byOrdem)]
    : videos.map(f => toItem(f, 'video'));
  const ordered = allOrdered;
  const heroItem = ordered[0] || null;
  const rest = ordered.slice(1);
  const location = [listing?.bairro, listing?.cidade].filter(Boolean).join(' · ');
  const d = (listing?.detalhes && typeof listing.detalhes === 'object') ? listing.detalhes : {};
  /* Dormitórios x suítes sem parecer soma: iguais -> só suítes;
   * diferentes -> "5 dormitórios, sendo 3 suítes". */
  const dormN = Number(listing?.dormitorios) || 0;
  const suitesN = Number(listing?.suites) || 0;
  const dormLabel = dormN === 1 ? '1 dormitório' : dormN + ' dormitórios';
  const suitesLabel = suitesN === 1 ? '1 suíte' : suitesN + ' suítes';
  const dormSuites = dormN && suitesN
    ? (dormN === suitesN ? suitesLabel : suitesN < dormN ? dormLabel + ', sendo ' + suitesLabel : dormLabel + ' · ' + suitesLabel)
    : dormN ? dormLabel : suitesN ? suitesLabel : '';
  const facts = [
    dormSuites,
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
      ? '<img class="hero-image" src="' + escapeHtml(heroItem.url) + '" alt="' + escapeHtml(name) + '" fetchpriority="high" decoding="async">' + (heroItem.ambiente ? '<span class="room-tag room-tag-hero">' + roomLabelOf(heroItem.ambiente) + '</span>' : '')
      : '<img class="hero-image" src="' + escapeHtml(heroItem.poster) + '" alt="' + escapeHtml(name) + '" fetchpriority="high" decoding="async"><span class="hero-play" aria-hidden="true">▶</span>';
  // Sem figcaption: nenhum nome de foto na galeria. O índice é a posição
  // dentro de `ordered` (a capa é 0), não dentro de `rest`. Vídeo entra
  // como miniatura do YouTube com play; o embed só carrega no lightbox.
  const figureHtml = (item, index) => item.type === 'video'
    ? '<figure class="video-figure" data-lb="' + index + '"' + (item.ambiente ? ' data-ambiente="' + item.ambiente + '"' : '') + '>' +
      (item.poster
        ? '<img src="' + escapeHtml(item.poster) + '" alt="Vídeo do imóvel" loading="lazy" decoding="async">'
        : '<span class="video-thumb-placeholder">Vídeo do imóvel</span>') +
      playBadge + (item.ambiente ? '<span class="room-tag">' + roomLabelOf(item.ambiente) + '</span>' : '') + '</figure>'
    : '<figure data-lb="' + index + '"' + (item.ambiente ? ' data-ambiente="' + item.ambiente + '"' : '') + '><img src="' + escapeHtml(item.url) + '" alt="Foto do imóvel" loading="lazy" decoding="async">' + (item.ambiente ? '<span class="room-tag">' + roomLabelOf(item.ambiente) + '</span>' : '') + '</figure>';
  const roomsPresent = ROOMS
    .map(([slug, label]) => ({ slug, label, count: ordered.filter(item => item.ambiente === slug).length }))
    .filter(room => room.count > 0);
  const sliderRooms = ROOMS
    .map(([slug, label]) => ({ slug, label, count: rest.filter(item => item.ambiente === slug).length }))
    .filter(room => room.count > 0);
  const roomChipsHtml = sliderRooms.length > 1
    ? '<nav class="room-chips" aria-label="Filtrar fotos por cômodo"><button type="button" class="room-chip is-active" data-room-chip="" aria-pressed="true">Todas · ' + ordered.length + '</button>' +
      sliderRooms.map(room => '<button type="button" class="room-chip" data-room-chip="' + room.slug + '" aria-pressed="false">' + room.label + ' · ' + room.count + '</button>').join('') + '</nav>'
    : '';
  const galleryHtml = rest.length
    ? '<section class="section" data-track-section="fotos"><div class="section-head gallery-head"><div class="gallery-title"><span class="kicker">Ambientes e espaços</span><h2>' + (videos.length ? 'Fotos e vídeos do imóvel' : 'Fotos do imóvel') + '</h2></div>' + roomChipsHtml + '<div class="gallery-actions"><button type="button" class="photo-count" id="photo-count" aria-label="Abrir as fotos"><span class="pc-row"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="m5 17 4.5-4.5 3 3L16 12l3 3"/></svg><span>1 / ' + ordered.length + ' fotos</span><span class="pc-chev" aria-hidden="true">›</span></span><span class="pc-bar"><i style="width:' + (100 / ordered.length) + '%"></i></span></button><button type="button" class="gallery-btn" id="gallery-open"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/></svg><span>Galeria</span></button></div></div>' +
      '<div class="gallery-slider" id="gallery-slider"><div class="gallery-track" id="gallery-track" aria-label="Fotos do imóvel, deslize para ver">' + rest.map((item, i) => figureHtml(item, i + 1)).join('') + '</div></div>' +
      '<p class="gallery-hint">Deslize para ver as fotos · toque para ampliar</p></section>'
    : '';
  /* Player do anúncio: renderizou/entrou na tela, já inicia sozinho
   * (autoplay mudo, exigência do navegador; som ao tocar no player).
   * Capa como poster atrás; fora da tela pausa. Reduced-motion ou
   * economia de dados: só capa, toque inicia. Sem vídeo, nada. */
  const firstVideo = videos.map(f => toItem(f, 'video')).find(v => v.embed) || null;
  const videoPlayerHtml = (!avaliar && firstVideo)
    ? '<section class="section video-section" data-track-section="video"><div class="section-head"><div><span class="kicker">Em vídeo</span><h2>Vídeo do imóvel</h2></div></div>' +
      '<div class="video-player" data-video-player data-embed="' + escapeHtml(firstVideo.embed) + '">' +
      (firstVideo.poster ? '<img class="video-poster" src="' + escapeHtml(firstVideo.poster) + '" alt="Vídeo do imóvel" loading="lazy" decoding="async">' : '') +
      '<span class="video-sound-hint">▶ tocando sem som · toque para ouvir</span></div></section>' +
      '<script>(function(){var box=document.querySelector("[data-video-player]");if(!box)return;var embed=box.getAttribute("data-embed");var frame=null;var started=false;' +
      'var calm=false;try{calm=window.matchMedia("(prefers-reduced-motion: reduce)").matches||!!(navigator.connection&&navigator.connection.saveData);}catch(e){}' +
      'function cmd(fn){try{frame&&frame.contentWindow.postMessage(JSON.stringify({event:"command",func:fn,args:[]}),"*");}catch(e){}}' +
      'function start(withSound){if(started){cmd("playVideo");return;}started=true;frame=document.createElement("iframe");frame.title="Vídeo do imóvel";frame.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";frame.allowFullscreen=true;' +
      'frame.src=embed+"?autoplay=1&mute="+(withSound?"0":"1")+"&playsinline=1&rel=0&enablejsapi=1";box.appendChild(frame);box.classList.add("is-playing");}' +
      'if(calm){var hint=box.querySelector(".video-sound-hint");if(hint)hint.textContent="▶ toque para assistir";box.addEventListener("click",function(){start(true);});return;}' +
      'if("IntersectionObserver" in window){var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting&&en.intersectionRatio>=0.35)start(false);else if(started)cmd("pauseVideo");});},{threshold:[0,0.35,0.6]});io.observe(box);}else start(false);' +
      'document.addEventListener("visibilitychange",function(){if(document.hidden&&started)cmd("pauseVideo");});})();</script>'
    : '';
  /* Tela de avaliação (?avaliar=1): só hero + slider de fotos +
   * formulário. Slider com todas as fotos, deslize horizontal. */
  const sliderHtml = ordered.length
    ? '<section class="photo-slider" aria-label="Fotos do imóvel"><div class="photo-slider-track gallery-track" id="gallery-track">' +
      ordered.map((item, i) => figureHtml(item, i)).join('') +
      '</div><p class="photo-slider-hint">Deslize para ver as fotos · toque para ampliar</p></section>'
    : '';
  const factsHtml = facts.map((fact, i) => '<span class="fact assemble" style="--i:' + i + '">' + escapeHtml(fact) + '</span>').join('');
  const amenityRoom = { 'piscina': 'piscina', 'piscina privativa': 'piscina', 'piscina aquecida': 'piscina', 'sauna': 'sauna', 'varanda': 'varanda', 'sacada': 'varanda', 'churrasqueira': 'churrasqueira', 'área gourmet': 'churrasqueira', 'ar-condicionado': 'suite', 'climatizada': 'suite', 'cozinha equipada': 'cozinha', 'vaga de garagem': 'garagem', 'vista para o mar': 'vista', 'pé na areia': 'vista', 'jacuzzi': 'area-externa', 'jardim': 'area-externa', 'ducha externa': 'area-externa', 'sala de jogos': 'sala', 'tv a cabo': 'sala', 'berço infantil': 'quarto', 'banheira infantil': 'banheiro' };
  const amenitiesHtml = amenities.length
    ? '<section class="section" data-track-section="comodidades"><div class="section-head"><span class="kicker">Conforto e lazer</span><h2>Comodidades</h2></div><div class="tags">' + amenities.map((item, i) => {
        const room = amenityRoom[String(item).toLowerCase()];
        const hasPhoto = room && roomsPresent.some(r => r.slug === room);
        return room
          ? '<button type="button" class="tag-btn assemble" style="--i:' + i + '" data-amenity-room="' + room + '" data-amenity="' + escapeHtml(item) + '">' + escapeHtml(item) + (hasPhoto ? ' · ver foto' : '') + '</button>'
          : '<span class="assemble" style="--i:' + i + '">' + escapeHtml(item) + '</span>';
      }).join('') + '</div></section>'
    : '';
  /* Falar com o corretor: abre o WhatsApp dele com a caixa de
   * mensagem VAZIA (sem ?text=) — só abre o contato, quem escreve é
   * a pessoa. "Reservar" era forte demais (pedido do Andre).
   * Sem número configurado, o botão não aparece. */
  const broker = listing?.corretor && typeof listing.corretor === 'object' ? listing.corretor : {};
  const hasBrokerProfile = Boolean(broker.nome || broker.creci || broker.foto_url);
  const whatsNumber = String(broker.whatsapp || (!hasBrokerProfile ? process.env.BANCOIMOB_WHATSAPP_NUMBER : '') || '').replace(/\D/g, '');
  const brokerFirstName = String(broker.nome || '').trim().split(/\s+/)[0] || '';
  const talkLabel = brokerFirstName ? 'Falar com ' + brokerFirstName : 'Falar com o corretor';
  const whatsIcon = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.1-1.3A10 10 0 1 0 12 2zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.6-6.1c-.3-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4 0-.6.2-.9l.5-.6c.1-.2.1-.4 0-.5l-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.9.9-1.1 2.2-.2 3.9a11.6 11.6 0 0 0 4.5 4c1.7.8 2.4.9 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.1-1.2 0-.1-.2-.2-.5-.3z"/></svg>';
  const reserveHtml = /^\d{10,15}$/.test(whatsNumber)
    ? '<div class="reserve-bar"><a class="reserve-btn" id="reserve-btn" href="https://wa.me/' + whatsNumber + '" target="_blank" rel="noopener">' + whatsIcon + '<span>' + escapeHtml(talkLabel) + '</span></a></div><div class="reserve-spacer" aria-hidden="true"></div>'
    : '';
  const documentUrl = (() => {
    try {
      const parsed = new URL(String(broker.creci_document_url || '').trim());
      return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
    } catch { return ''; }
  })();
  const regionLabel = [listing?.bairro, listing?.cidade].filter(Boolean).join(', ');
  const locationSectionHtml = centro ? localizacaoHtml(centro, id, places)
    : !avaliar && regionLabel ? '<section class="section location-section" data-track-section="localizacao">' +
      '<div class="section-head"><h2>Conheça a região</h2></div><p class="location-note">' + escapeHtml(regionLabel) +
      ' · Consulte estabelecimentos e pontos de interesse no mapa.</p><a class="region-map-link" target="_blank" rel="noopener" href="https://www.openstreetmap.org/search?query=' +
      encodeURIComponent(regionLabel) + '">Explorar região ↗</a></section>' : '';
  const brokerContactHtml = broker.nome || broker.creci || broker.foto_url || documentUrl
    ? '<section class="broker-contact" data-track-section="corretor"><div class="broker-contact-card">' +
      (broker.foto_url ? '<img src="' + escapeHtml(broker.foto_url) + '" alt="Foto de ' + escapeHtml(broker.nome || 'corretor') + '" loading="lazy" decoding="async">' : '<span class="broker-contact-placeholder">' + escapeHtml(String(broker.nome || 'C').trim().charAt(0).toUpperCase()) + '</span>') +
      '<div class="broker-contact-details"><b>' + escapeHtml(broker.nome || 'Atendimento') + '</b>' +
      (broker.creci ? '<small>CRECI ' + escapeHtml(broker.creci) + '</small>' : '') +
      instagramLinkHtml(broker.instagram_handle, broker.instagram_url, 'display:inline-flex;align-items:center;gap:6px;margin-top:4px;color:inherit;text-decoration:none;font-size:14px;font-weight:700') +
      (documentUrl ? '<a class="broker-document-link" href="' + escapeHtml(UUID.test(String(brokerId || '')) ? origin + '/creci?corretor=' + encodeURIComponent(brokerId) : documentUrl) + '" target="_blank" rel="noopener noreferrer">CRECI: por que isso protege sua reserva ↗</a>' : '') +
      '</div></div></section>'
    : '';
  /* Descrição longa (>~520 caracteres): prévia de ~5 linhas com fade
   * e Ver mais/Ver menos; texto completo continua no HTML. Curta vai
   * inteira, sem botão. Se couber na prévia, o script tira o botão. */
  const descriptionLong = description.length > 520;
  const descriptionParagraphs = description.split(/\n\s*\n/).map(block => '<p>' + escapeHtml(block.trim()).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br>') + '</p>').join('');
  const descriptionHtml = description
    ? '<section class="section" data-track-section="descricao"><div class="section-head"><span class="kicker">Apresentação</span><h2>Sobre o imóvel</h2></div><div class="description' + (descriptionLong ? ' description-long' : '') + '"' + (descriptionLong ? ' data-description' : '') + '>' +
      (descriptionLong
        ? '<div class="description-body is-collapsed">' + descriptionParagraphs + '</div><button type="button" class="description-toggle" aria-expanded="false">Ver mais</button>'
        : descriptionParagraphs) +
      '</div></section>'
    : '';
  const descriptionScript = descriptionLong && !avaliar
    ? '<script>(function(){var root=document.querySelector("[data-description]");if(!root)return;var body=root.querySelector(".description-body");var btn=root.querySelector(".description-toggle");if(!body||!btn)return;'
      + 'var reduced=window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;'
      + 'function collapsedPx(){var p=body.querySelector("p");var lh=p?parseFloat(getComputedStyle(p).lineHeight)||34:34;return Math.round(lh*5);}'
      + 'function fits(){return body.scrollHeight<=collapsedPx()+4;}'
      + 'function checkFit(){if(body.classList.contains("is-collapsed")&&fits()){body.classList.remove("is-collapsed");btn.remove();}}'
      + 'checkFit();var rt=null;window.addEventListener("resize",function(){clearTimeout(rt);rt=setTimeout(checkFit,160);});'
      + 'btn.addEventListener("click",function(){var opening=body.classList.contains("is-collapsed");var from=body.offsetHeight;'
      + 'if(body._descAnim){body._descAnim.cancel();body._descAnim=null;from=body.offsetHeight;}'
      + 'body.classList.remove("is-collapsed");var to=opening?body.scrollHeight:collapsedPx();'
      + 'btn.setAttribute("aria-expanded",String(opening));btn.textContent=opening?"Ver menos":"Ver mais";'
      + 'if(reduced||!body.animate||Math.abs(to-from)<2){body.style.height="";if(!opening)body.classList.add("is-collapsed");return;}'
      + 'body.style.height=from+"px";body.style.overflow="hidden";'
      + 'var anim=body.animate([{height:from+"px"},{height:to+"px"}],{duration:340,easing:"cubic-bezier(.22,1,.36,1)"});body._descAnim=anim;'
      + 'anim.onfinish=function(){body._descAnim=null;body.style.height="";body.style.overflow="";if(!opening)body.classList.add("is-collapsed");};'
      + 'anim.oncancel=function(){body.style.height="";body.style.overflow="";};'
      + '});})();</script>'
    : '';
  const avg = reviews.length ? reviews.reduce((a, r) => a + Number(r.nota || 0), 0) / reviews.length : 0;
  /* Comentários/estrelas só com avaliação APROVADA (getReviews filtra
   * status=aprovado); pendente/recusada nunca aparece aqui. */
  const commentsHtml = !avaliar && reviews.length
    ? '<section class="section" id="comentarios" data-track-section="avaliacoes"><div class="section-head"><span class="kicker">Quem já ficou</span><h2>Comentários ' + starsHtml(avg) + ' <small class="review-avg">' + avg.toFixed(1).replace('.', ',') + ' de 10 · ' + reviews.length + (reviews.length === 1 ? ' avaliação' : ' avaliações') + '</small></h2></div>' +
      reviews.map(r => '<article class="review-card">' + starsHtml(r.nota) +
        (r.comentario ? '<p>' + escapeHtml(r.comentario) + '</p>' : '') +
        '<small>' + escapeHtml(r.nome || 'Hóspede') + ' · nota ' + Number(r.nota) + ' de 10</small></article>').join('') +
      '</section>'
    : '';
  /* Formulário de avaliação SÓ pelo link (?avaliar=1#avaliar): sem o
   * parâmetro ele nem renderiza. Palavra ofensiva bloqueia o envio:
   * botão/aviso explica, caixa chacoalha com borda vermelha e a
   * palavra fica destacada/sublinhada (overlay sincronizado atrás do
   * campo). Servidor confere de novo com a mesma lista/lógica. */
  const reviewFormHtml = !avaliar ? '' : '<section class="section" id="avaliar"><div class="section-head"><span class="kicker">Sua vez</span><h2 id="review-title">Como foi sua estadia?</h2></div>' +
    '<p class="review-hint" id="review-hint">Dá uma nota de 1 a 10, sem compromisso — e se quiser, conta rapidinho como você se sentiu no imóvel.</p>' +
    '<div class="review-notes" role="radiogroup" aria-label="Nota de 1 a 10">' +
    Array.from({ length: 10 }, (_, i) => '<button type="button" class="review-note" data-nota="' + (i + 1) + '">' + (i + 1) + '</button>').join('') +
    '</div><div class="review-chosen" id="review-chosen" hidden></div>' +
    '<div class="review-field-wrap"><div class="review-overlay" id="review-text-overlay" aria-hidden="true"></div><textarea id="review-text" rows="3" maxlength="600" placeholder="Como você se sentiu no imóvel? (opcional)"></textarea></div>' +
    '<div class="review-field-wrap review-field-name"><div class="review-overlay review-overlay-name" id="review-name-overlay" aria-hidden="true"></div><input id="review-name" maxlength="60" placeholder="Seu nome (opcional)"></div>' +
    '<button type="button" class="review-send" id="review-send">Enviar avaliação</button>' +
    '<p class="review-status" id="review-status" role="status"></p></section>' +
    '<style>.review-stars{color:#e8a33d;letter-spacing:2px}.review-stars-off{color:#c9d2dc}.review-avg{font-size:14px;opacity:.75}' +
    '.review-card{border:1px solid var(--line,#e3e8ee);border-radius:14px;padding:14px 16px;margin:10px 0}.review-card p{margin:8px 0 6px;line-height:1.55}.review-card small{opacity:.7}' +
    '.review-hint{opacity:.8;line-height:1.55}.review-notes{display:flex;gap:6px;flex-wrap:wrap;margin:12px 0}' +
    '.review-note{width:48px;height:48px;border-radius:12px;border:1px solid var(--line,#d7dee6);background:transparent;color:inherit;font-weight:800;font-size:16px;cursor:pointer}' +
    '.review-note.on{background:#17345b;color:#fff;border-color:#17345b}.review-chosen{margin:6px 0 10px;font-size:20px}' +
    '.review-field-wrap{position:relative;margin:6px 0}' +
    '#review-text,#review-name{position:relative;z-index:1;width:100%;box-sizing:border-box;margin:0;padding:12px;border:1px solid var(--line,#d7dee6);border-radius:12px;background:transparent;color:inherit;font:inherit;font-size:16px;line-height:1.5}' +
    '.review-overlay{position:absolute;inset:0;z-index:0;padding:12px;border:1px solid transparent;border-radius:12px;font:inherit;font-size:16px;line-height:1.5;white-space:pre-wrap;word-break:break-word;overflow:hidden;color:transparent;pointer-events:none}' +
    '.review-overlay-name{white-space:pre;word-break:normal}' +
    '.review-overlay mark{background:rgba(200,40,40,.22);color:transparent;text-decoration:underline wavy #c82828 1.5px;text-underline-offset:3px;border-radius:3px}' +
    '#review-text.review-offensive,#review-name.review-offensive{border-color:#c82828;box-shadow:0 0 0 3px rgba(200,40,40,.18)}' +
    '@keyframes review-shake{10%,90%{transform:translateX(-1px)}20%,80%{transform:translateX(2px)}30%,50%,70%{transform:translateX(-4px)}40%,60%{transform:translateX(4px)}}' +
    '.review-shake{animation:review-shake .45s cubic-bezier(.36,.07,.19,.97)}' +
    '.review-send{margin-top:8px;min-height:52px;padding:12px 20px;border:0;border-radius:12px;background:#17345b;color:#fff;font-weight:800;cursor:pointer;font-size:15px}' +
    '.review-send.review-send-blocked{background:#8f2b2b}' +
    '.review-status{min-height:1.3em;opacity:.9}' +
    '@media (prefers-color-scheme:dark){.review-overlay mark{background:rgba(255,110,110,.30);text-decoration-color:#ff8a80}#review-text.review-offensive,#review-name.review-offensive{border-color:#ff8a80;box-shadow:0 0 0 3px rgba(255,110,110,.20)}.review-send.review-send-blocked{background:#7a2a2a}}' +
    '@media (prefers-reduced-motion:reduce){.review-shake{animation:none}}</style>' +
    '<script>(function(){'
    + 'var WORDS=' + JSON.stringify(OFFENSIVE_WORDS) + ';'
    + 'function norm(s){return String(s||"").normalize("NFD").replace(/[\\u0300-\\u036f]/g,"").toLowerCase();}'
    + 'var SET={};WORDS.forEach(function(w){SET[norm(w)]=1;});'
    + 'function findBad(text){var out=[];var re=/[\\p{L}\\p{N}]+/gu;var m;while((m=re.exec(String(text||"")))!==null){if(SET[norm(m[0])])out.push({start:m.index,end:m.index+m[0].length});}return out;}'
    + 'function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",\'"\':"&quot;"}[c];});}'
    + 'function paint(field,overlay){var bad=findBad(field.value);var html="";var last=0;bad.forEach(function(b){html+=esc(field.value.slice(last,b.start))+"<mark>"+esc(field.value.slice(b.start,b.end))+"</mark>";last=b.end;});html+=esc(field.value.slice(last))+" ";overlay.innerHTML=html;overlay.scrollTop=field.scrollTop;overlay.scrollLeft=field.scrollLeft;field.classList.toggle("review-offensive",bad.length>0);return bad;}'
    + 'var textEl=document.getElementById("review-text");var nameEl=document.getElementById("review-name");'
    + 'var textOv=document.getElementById("review-text-overlay");var nameOv=document.getElementById("review-name-overlay");'
    + 'var sendBtn=document.getElementById("review-send");var statusEl=document.getElementById("review-status");var sendLabel="Enviar avaliação";var editing=false;'
    + 'function validate(){var badText=paint(textEl,textOv);var badName=paint(nameEl,nameOv);var msg=badText.length?"Tem palavra ofensiva no comentário — ajusta pra enviar":badName.length?"Tem palavra ofensiva no nome — ajusta pra enviar":"";'
    + 'sendBtn.classList.toggle("review-send-blocked",Boolean(msg));sendBtn.textContent=msg||sendLabel;'
    + 'if(msg)statusEl.textContent=msg;else if(statusEl.dataset.offensive){statusEl.textContent="";delete statusEl.dataset.offensive;}'
    + 'if(msg)statusEl.dataset.offensive="1";return{badText:badText,badName:badName,msg:msg};}'
    + 'function shake(el){el.classList.remove("review-shake");void el.offsetWidth;el.classList.add("review-shake");setTimeout(function(){el.classList.remove("review-shake");},500);}'
    + '[textEl,nameEl].forEach(function(el){el.addEventListener("input",validate);el.addEventListener("scroll",function(){var ov=el===textEl?textOv:nameOv;ov.scrollTop=el.scrollTop;ov.scrollLeft=el.scrollLeft;});});'
    + 'if(location.hash==="#avaliar"){var sec=document.getElementById("avaliar");if(sec)setTimeout(function(){sec.scrollIntoView({behavior:"smooth",block:"start"});},60);}'
    + 'var nota=0;var chosen=document.getElementById("review-chosen");'
    + 'function paintNota(){document.querySelectorAll(".review-note").forEach(function(x){x.classList.toggle("on",Number(x.dataset.nota)<=nota)});'
    + 'var st=Math.round(nota/2);chosen.hidden=!nota;chosen.innerHTML="<span class=\\"review-stars\\">"+"★★★★★".slice(0,st)+"<span class=\\"review-stars-off\\">"+"★★★★★".slice(st)+"</span></span> <b>"+nota+" de 10</b>";}'
    + 'document.querySelectorAll(".review-note").forEach(function(b){b.addEventListener("click",function(){nota=Number(b.dataset.nota);paintNota();});});'
    + 'sendBtn.addEventListener("click",async function(){var v=validate();'
    + 'if(v.msg){if(v.badText.length)shake(textEl);if(v.badName.length)shake(nameEl);statusEl.textContent=v.msg;(v.badText.length?textEl:nameEl).focus();return;}'
    + 'if(!nota){statusEl.textContent="Escolhe uma nota de 1 a 10 primeiro 🙂";return;}'
    + 'this.disabled=true;statusEl.textContent="Enviando…";'
    + 'try{var vid=visitorId();'
    + 'var r=await fetch("/api/preview?__route=review",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({imovel_id:"' + id + '",nota:nota,comentario:textEl.value,nome:nameEl.value,visitor_id:vid})});'
    + 'var d=await r.json().catch(function(){return{}});if(!r.ok)throw new Error(d.error||"Não foi possível enviar.");'
    + 'statusEl.textContent=editing?"Edição salva! 💙 Ela aparece no anúncio após aprovação.":"Obrigado! 💙 Sua avaliação foi enviada e aparece no anúncio após aprovação. Se quiser mudar algo, é só voltar neste link.";this.textContent=editing?"Edição salva ✓":"Avaliação enviada ✓";'
    + '}catch(e){statusEl.textContent=e.message;this.disabled=false;}});'
    + 'function visitorId(){var vid=null;try{vid=localStorage.getItem("bancoimob:visitor-id");if(!vid){vid=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():"xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g,function(c){var r=Math.random()*16|0;return(c==="x"?r:(r&0x3|0x8)).toString(16);});localStorage.setItem("bancoimob:visitor-id",vid);}}catch(e){}return vid;}'
    + '(async function(){var vid=visitorId();if(!vid)return;try{var r=await fetch("/api/preview?__route=review-mine&imovel_id="+"'+id+'"+"&visitor_id="+encodeURIComponent(vid));var d=await r.json().catch(function(){return{}});var mine=d&&d.review;if(!mine)return;'
    + 'editing=true;sendLabel="Salvar edição";nota=Number(mine.nota)||0;paintNota();textEl.value=mine.comentario||"";nameEl.value=mine.nome||"";'
    + 'document.getElementById("review-title").textContent="Editar sua avaliação";'
    + 'document.getElementById("review-hint").textContent=mine.status==="aprovado"?"Você já avaliou este imóvel. Se editar, a versão atual continua no anúncio até a nova ser aprovada.":mine.status==="pendente"?"Sua avaliação está aguardando aprovação. Você pode ajustar e salvar de novo.":"Você já avaliou este imóvel. Pode ajustar e enviar de novo pra aprovação.";'
    + 'validate();}catch(e){}})();'
    + 'validate();})();</script>';
  const lightboxData = JSON.stringify(ordered.map(item => item.type === 'video'
    ? { type: 'video', url: item.url, poster: item.poster || '', embed: item.embed || '', ambiente: item.ambiente || '' }
    : { type: 'image', url: item.url, ambiente: item.ambiente || '' })).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#17345b">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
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
:root{color-scheme:light;font-family:Arial,Helvetica,sans-serif;color:#22303f;background:#f7f5ef;--navy:#17345b;--gold:#a98d4f;--gold-deep:#8a7440;--muted:#6f7377;--line:#e8e2d5}
*{box-sizing:border-box}html{scroll-behavior:smooth}
.chevron{margin-left:auto;align-self:center;flex:none;display:inline-flex;align-items:center;gap:6px;background:#ffffff;color:#17345b;text-decoration:none;font-size:13px;font-weight:800;padding:10px 14px;border-radius:10px;border:1.5px solid #bcd2ea;box-shadow:0 4px 14px rgba(23,52,91,.18);white-space:nowrap}
.chevron svg{width:16px;height:16px;flex:none}
@keyframes bounce{0%,100%{transform:translateY(0)}50%{transform:translateY(5px)}}
#documento{scroll-margin-top:16px}
body{margin:0;min-width:320px;-webkit-font-smoothing:antialiased}
.site-header{height:66px;display:flex;align-items:center;justify-content:space-between;padding:0 max(18px,calc((100vw - 1120px)/2));background:#fffefa;border-bottom:1px solid var(--line)}
.brand{font-size:19px;font-weight:800;color:var(--navy);text-decoration:none}
.header-note{font-size:11px;color:#777}
.container{width:min(1120px,calc(100% - 32px));margin:26px auto 52px}
.hero{position:relative;min-height:540px;border-radius:18px;overflow:hidden;background:#d8d6d0;display:flex;align-items:flex-end;color:white;isolation:isolate;cursor:pointer}
.hero:after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,rgba(8,19,34,.78),rgba(8,19,34,.08) 62%),linear-gradient(90deg,rgba(8,19,34,.22),transparent 60%);z-index:1}
.hero-image{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:0}
.hero-placeholder{display:grid;place-items:center;width:100%;min-height:540px;background:#273d5b;color:white}
.hero-copy{position:relative;z-index:2;padding:clamp(24px,5vw,50px);max-width:840px}
@media(max-width:700px){.hero-copy{padding-bottom:52px}}
.kicker{font-size:10px;font-weight:800;letter-spacing:2.2px;text-transform:uppercase;color:#e8d6aa}
.hero h1{font-family:'Lora',Georgia,'Times New Roman',serif;font-weight:600;font-size:clamp(34px,5.4vw,56px);line-height:1.08;letter-spacing:-.5px;margin:14px 0 10px;text-wrap:balance}
.location{font-size:15px;margin:0;color:#f5f3ee}
.facts{display:flex;flex-wrap:wrap;gap:9px;margin-top:22px}
.fact{font-size:12px;font-weight:600;padding:9px 13px;border:1px solid #ffffff55;background:#ffffff1c;border-radius:30px}
.gallery-actions{display:flex;align-items:center;gap:8px;flex:0 0 auto;order:2}
.amenity-toast{position:fixed;left:50%;bottom:96px;transform:translate(-50%,16px);z-index:90;background:rgba(10,20,34,.92);color:#f4ecd8;border:1px solid #ffffff2e;border-radius:30px;padding:11px 18px;font-size:13px;font-weight:700;opacity:0;pointer-events:none;transition:.28s;max-width:88vw;text-align:center}.amenity-toast.show{opacity:1;transform:translate(-50%,0)}.room-tag{position:absolute;left:8px;bottom:8px;z-index:2;background:rgba(10,20,34,.66);color:#e8d6aa;border:1px solid #ffffff2e;border-radius:30px;padding:4px 10px;font-size:11px;font-weight:700;pointer-events:none;backdrop-filter:blur(4px)}.room-tag-hero{left:14px;bottom:14px}.gallery-room-title{margin:18px 2px 10px;font-size:16px;color:var(--navy)}.gallery-room-title small{opacity:.65;font-weight:600;font-size:12px}.tags .tag-btn{padding:9px 14px;border:1px solid #e6ddcb;background:#fffefa;color:#17345b;border-radius:30px;font-size:12px;font-weight:700;cursor:pointer;font-family:inherit}
.reserve-bar{position:fixed;left:0;right:0;bottom:0;z-index:60;display:flex;justify-content:flex-end;padding:8px max(16px,calc((100vw - 1120px)/2)) calc(10px + env(safe-area-inset-bottom,0px));background:linear-gradient(0deg,rgba(247,245,239,.92) 45%,rgba(247,245,239,0));pointer-events:none}
.reserve-btn{pointer-events:auto;display:inline-flex;align-items:center;gap:8px;min-height:48px;background:#fffefa;color:#0f7a3d;border:1.5px solid #1faa55;text-decoration:none;font-size:15px;font-weight:700;border-radius:30px;padding:11px 24px;box-shadow:0 4px 16px rgba(20,60,40,.18);font-family:inherit}
.reserve-btn svg{width:20px;height:20px;flex:0 0 auto;color:#1faa55}
.reserve-btn:active{transform:scale(.98)}
.reserve-spacer{height:78px}
.reactions-row{margin-top:14px}
.reactions{display:flex;gap:6px;padding:6px;border:1px solid rgba(23,52,91,.16);background:#fffefa;border-radius:30px;box-shadow:0 4px 16px rgba(23,52,91,.14)}
.reaction-btn{flex:1;display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:52px;border:0;border-radius:30px;background:transparent;color:#17345b;cursor:pointer;padding:0 16px;font-family:inherit;font-size:15px;font-weight:700}
.reaction-btn svg{width:22px;height:22px;flex:0 0 auto}
.reaction-down svg{transform:scaleY(-1)}
.reaction-btn[data-reaction="like"].is-active{background:#dcf2e3;color:#0f7a3d}
.reaction-btn[data-reaction="like"].is-active svg{fill:#0f7a3d}
.reaction-btn[data-reaction="dislike"].is-active{background:#fbe3e0;color:#b3261e}
.reaction-btn[data-reaction="dislike"].is-active svg{fill:#b3261e}
.photo-grid-room{font-family:'Lora',Georgia,serif;font-size:20px;color:#ece5d3;margin:18px 2px 12px}
.photo-grid-room:first-child{margin-top:2px}
.photo-count{display:inline-flex;flex-direction:column;align-items:stretch;justify-content:center;gap:6px;min-height:52px;padding:9px 18px;border:1.5px solid #c9b98a;background:#fffefa;color:#17345b;border-radius:30px;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit;font-variant-numeric:tabular-nums;box-shadow:0 4px 16px rgba(23,52,91,.16)}
.photo-count .pc-row{display:inline-flex;align-items:center;gap:8px}
.photo-count .pc-row svg{width:19px;height:19px;color:var(--gold-deep)}
.photo-count .pc-chev{font-size:18px;line-height:1;color:var(--gold-deep)}
.photo-count:active,.gallery-btn:active{transform:scale(.97)}
.photo-count:hover{border-color:var(--gold-deep)}
.photo-count .pc-bar{display:block;height:3px;border-radius:2px;background:#e8e2d5;overflow:hidden}
.photo-count .pc-bar i{display:block;height:100%;background:var(--gold);border-radius:2px}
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
.gallery-slider{overflow:hidden;border-radius:14px}
.gallery-track{display:flex;gap:12px;overflow-x:auto;overscroll-behavior-x:contain;-webkit-overflow-scrolling:touch;padding:2px 2px 8px;scrollbar-width:none;cursor:grab}
.gallery-track::-webkit-scrollbar{display:none}
.gallery-track:active{cursor:grabbing}
.gallery-track figure[hidden]{display:none}
.gallery-track figure{margin:0;flex:0 0 min(78%,520px);overflow:hidden;border-radius:14px;background:#e9e5dc;position:relative;cursor:pointer;box-shadow:var(--shadow-layered-sm)}
.gallery-track img{display:block;width:100%;height:100%;aspect-ratio:4/3;object-fit:cover}
.gallery-track .video-thumb-placeholder{display:grid;place-items:center;aspect-ratio:4/3;color:#5b6b7d}
.gallery-hint{margin:2px 2px 0;font-size:12px;opacity:.7}
@media(min-width:900px){.gallery-track figure{flex-basis:44%}}
.gallery-head{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.gallery-title{flex:0 1 auto}
.room-chips{order:3;flex:1 1 100%;display:flex;gap:8px;overflow-x:auto;padding:2px 2px 6px;scrollbar-width:none;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain}
.room-chips::-webkit-scrollbar{display:none}
.room-chip{flex:0 0 auto;display:inline-flex;align-items:center;min-height:48px;border:1.5px solid #c9b98a;background:#fffefa;color:#17345b;border-radius:30px;padding:10px 18px;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit;box-shadow:var(--shadow-layered-sm);white-space:nowrap}
.room-chip:hover{border-color:var(--gold-deep)}
.room-chip.is-active{background:#17345b;border-color:#17345b;color:#f4ecd8}
@media(min-width:900px){.room-chips{order:2;flex:1 1 auto;min-width:0}.gallery-actions{order:3}}
.gallery-btn{flex:0 0 auto;display:inline-flex;align-items:center;gap:8px;min-height:52px;border:1.5px solid #c9b98a;background:#fffefa;color:#17345b;border-radius:30px;padding:9px 20px;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit;box-shadow:0 4px 16px rgba(23,52,91,.28)}
.gallery-btn svg{width:18px;height:18px}
.gallery-btn:hover{border-color:var(--gold-deep);background:#fbf8f0}
.photo-grid{position:fixed;inset:0;z-index:90;background:rgba(9,15,23,.97);display:none;flex-direction:column;color:#e8e6e1}
.photo-grid.open{display:flex}
.photo-grid-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 18px;font-size:15px;font-weight:700}
.photo-grid-close{width:50px;height:50px;border-radius:50%;border:1px solid #ffffff55;background:rgba(255,255,255,.1);color:#fff;font-size:24px;cursor:pointer;line-height:1}
.photo-grid-body{flex:1;overflow-y:auto;padding:0 12px 22px}
.photo-grid-cols{columns:1;column-gap:14px}
@media(min-width:760px){.photo-grid-body{padding:0 18px 26px}.photo-grid-cols{columns:2}}
.photo-grid-body figure{margin:0 0 14px;overflow:hidden;border-radius:12px;cursor:pointer;background:#1a2433;break-inside:avoid}
.photo-grid-body img{display:block;width:100%;height:auto}
.tags{display:flex;flex-wrap:wrap;gap:8px}
.tags span{padding:9px 14px;border:1px solid #e6ddcb;background:#fffefa;color:#17345b;border-radius:30px;font-size:12px}
.description{margin:0;padding:clamp(22px,4vw,36px);background:#fffefa;border:1px solid var(--line);border-radius:14px}
.description p{font-family:'Lora',Georgia,'Times New Roman',serif;font-size:18px;line-height:1.95;color:#33383e;max-width:62ch;margin:0 0 1.1em}
.description p:last-child{margin-bottom:0}
.broker-contact{display:flex;justify-content:flex-start;align-items:center;margin:16px 0 8px}.broker-contact-card{display:flex;align-items:center;justify-content:flex-start;gap:12px;text-align:left}.broker-contact-card img,.broker-contact-placeholder{width:48px;height:48px;flex:0 0 48px;border-radius:50%;object-fit:cover;display:grid;place-items:center;background:#e9e4d8;color:#17345b;font-weight:800}.broker-contact-card>div{display:flex;flex-direction:column;gap:4px}.broker-contact-card small{font-size:12px;color:var(--muted)}.broker-contact-details{min-width:0}.broker-document-link{display:inline-block;width:fit-content;margin-top:2px;color:var(--gold,#a27b37);font-size:12px;font-weight:750;text-decoration:underline;text-underline-offset:3px}.broker-contact{margin:22px 0 10px}.broker-contact-card{min-height:56px}
html{scroll-behavior:smooth}
.broker-contact-card{flex:1}
.broker-creci-chevron{margin-left:auto;display:flex;flex-direction:column;align-items:center;gap:0;color:var(--gold,#a27b37);text-decoration:none;font-size:11px;font-weight:800;letter-spacing:.08em;padding:6px 10px;border-radius:14px;animation:creciBounce 1.8s cubic-bezier(.45,0,.55,1) 2}
.broker-creci-chevron svg{width:26px;height:26px}
@keyframes creciBounce{0%,100%{transform:translateY(0)}50%{transform:translateY(5px)}}
.creci-section{scroll-margin-top:16px}
.creci-card{background:#fffefa;border:1px solid var(--line);border-radius:14px;padding:clamp(18px,4vw,28px)}
.creci-card p{margin:0 0 16px;line-height:1.65;color:#33383e}
.creci-doc{width:100%;height:440px;border:1px solid var(--line);border-radius:12px;background:#f3f5f8}
.creci-doc-img{width:100%;border-radius:12px}
.creci-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}
.creci-btn{display:inline-block;background:#17345b;color:#fff;text-decoration:none;font-weight:700;border-radius:999px;padding:12px 20px;font-size:14px}
.creci-btn.secondary{background:transparent;color:#17345b;border:1.5px solid #17345b}
.footer{padding:24px 0;border-top:1px solid var(--line);margin-top:52px;color:#777;font-size:11px}
.lightbox{position:fixed;inset:0;z-index:100;background:rgba(9,15,23,.96);display:none}
.lightbox.open{display:block}
.lb-stage{position:absolute;inset:0 0 150px 0;display:flex;align-items:center;justify-content:center;padding:64px 16px 8px}
.lightbox img{max-width:100%;max-height:100%;object-fit:contain;border-radius:8px;background:#111}
.lightbox-bar{position:absolute;left:0;right:0;bottom:0;height:150px;display:flex;flex-direction:column;justify-content:flex-end;gap:4px;padding:0 16px calc(10px + env(safe-area-inset-bottom,0px));color:#e8e6e1;font-size:13px;background:linear-gradient(0deg,rgba(9,15,23,.94) 55%,rgba(9,15,23,0))}
.lb-scrub{display:flex;align-items:center;gap:12px;width:100%;min-height:48px;touch-action:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.lb-scrub #lightbox-caption{min-width:66px;text-align:center;font-size:15px;font-weight:800;font-variant-numeric:tabular-nums;color:#fff}
.lb-scrub-track{position:relative;flex:1;height:6px;border-radius:3px;background:#ffffff30}
.lb-scrub-track i{position:absolute;left:0;top:0;bottom:0;border-radius:3px;background:#e8d6aa}
.lb-scrub-track b{position:absolute;top:50%;width:24px;height:24px;border-radius:50%;background:#e8d6aa;border:3px solid #17345b;transform:translate(-50%,-50%);box-shadow:0 2px 10px rgba(0,0,0,.5)}
.lb-buttons{display:flex;align-items:center;gap:10px;width:100%}
.lightbox-bar button{flex:1;background:rgba(255,255,255,.08);border:1px solid #ffffff44;color:#fff;border-radius:30px;min-height:52px;padding:12px 10px;font-size:15px;font-weight:700;cursor:pointer;font-family:inherit}
#lightbox-next{background:#e8d6aa;border-color:#e8d6aa;color:#17345b}
#lightbox-close-bottom{background:rgba(255,255,255,.16);border-color:#ffffff66}
.lb-hint{position:absolute;left:50%;bottom:162px;transform:translateX(-50%);z-index:6;display:flex;align-items:center;gap:10px;background:rgba(10,20,34,.78);color:#fff;border:1px solid #ffffff33;border-radius:30px;padding:9px 16px;font-size:13px;font-weight:600;pointer-events:none;white-space:nowrap}
.lb-hint[hidden]{display:none}
.lb-hint svg{animation:lb-swipe 1.6s cubic-bezier(.45,0,.55,1) 3}
@keyframes lb-swipe{0%,100%{transform:translateX(-5px)}50%{transform:translateX(5px)}}
.lightbox-close{position:absolute;z-index:10;top:14px;right:14px;width:50px;height:50px;border-radius:50%;border:1px solid #ffffff55;background:rgba(10,20,34,.78);color:#fff;font-size:24px;cursor:pointer;line-height:1;box-shadow:0 4px 16px rgba(0,0,0,.4)}
.hero-play{position:absolute;z-index:3;left:50%;top:42%;transform:translate(-50%,-50%);display:grid;place-items:center;width:68px;height:68px;border-radius:50%;background:rgba(23,52,91,.88);color:#fff;font-size:26px;padding-left:5px;box-shadow:0 8px 28px rgba(8,19,34,.45);pointer-events:none}
.play-badge{position:absolute;z-index:2;left:50%;top:50%;transform:translate(-50%,-50%);display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:rgba(23,52,91,.88);color:#fff;font-size:17px;padding-left:3px;box-shadow:0 4px 16px rgba(8,19,34,.4);pointer-events:none}
.video-thumb-placeholder{display:grid;place-items:center;width:100%;aspect-ratio:4/3;background:linear-gradient(140deg,#273d5b,#17345b);color:#e8d6aa;font-size:13px;font-weight:700}
.photo-grid-body figure{position:relative}
.photo-grid-body .video-thumb-placeholder{aspect-ratio:16/9}
.lightbox iframe{width:min(100%,1100px);max-height:100%;aspect-ratio:16/9;object-fit:contain;border:0;border-radius:8px;background:#111}
@media(max-width:700px){.lb-stage{padding:64px 10px 8px}.lightbox-bar{padding-left:12px;padding-right:12px}.lightbox-bar button{padding:12px 6px;font-size:14px}.lb-hint{font-size:12px;max-width:calc(100vw - 24px)}}
.lightbox [hidden]{display:none!important}
@media(max-width:700px){
.gallery-head{flex-wrap:wrap}
.gallery-actions{width:100%}
.photo-count{flex:1}
.photo-count .pc-row{justify-content:center}
.reaction-btn{padding:0 13px;font-size:13px}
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
.mosaic figure,.strip figure,.gallery-track figure{background:#1a2433}
.gallery-btn{background:#182230;border-color:#c2a869;color:#e8d6aa}
.photo-count{background:#182230;border-color:#c2a869;color:#ece5d3}
.room-chip{background:#182230;border-color:#c2a869;color:#ece5d3}
.room-chip.is-active{background:#e8d6aa;border-color:#e8d6aa;color:#17345b}
.reactions{background:#182230;border-color:#263242}
.reaction-btn{color:#ece5d3}
.reserve-bar{background:linear-gradient(0deg,rgba(16,24,32,.92) 45%,rgba(16,24,32,0))}
.reserve-btn{background:#182230;color:#4ade80}
.tags .tag-btn{border-color:#3a3325;background:#1c2430;color:#cbbd93}
.photo-count .pc-bar{background:#263242}
}
a,button{cursor:pointer;-webkit-tap-highlight-color:transparent}
a{transition:opacity .15s cubic-bezier(.22,1,.36,1)}
a:hover{opacity:.82;text-decoration:underline;text-underline-offset:3px}
a.broker-instagram,a.broker-instagram:hover,a.broker-instagram:focus,a.broker-instagram:active{text-decoration:none}
button{transition:transform .14s cubic-bezier(.22,1,.36,1),opacity .15s cubic-bezier(.22,1,.36,1),box-shadow .15s cubic-bezier(.22,1,.36,1)}
button:hover{opacity:.92}
button:active,a:active{transform:scale(.97)}
a:focus-visible,button:focus-visible{outline:2px solid #2f6fb2;outline-offset:2px;border-radius:8px}

/* ===== Layered shadows + anúncio se montando (2026-12-18) =====
 * Sombras em camadas: várias sombras suaves empilhadas (contato,
 * ambiente e profundidade), tintadas de navy no claro e pretas no
 * escuro. Comodidades deslizam da direita e assentam onde já ficam
 * (facts no hero, tags abaixo), em sequência curta, uma vez só;
 * depois tudo estático. Botão de WhatsApp sobe do bottom crescendo. */
:root{--shadow-layered:0 1px 2px rgba(23,52,91,.06),0 4px 10px rgba(23,52,91,.07),0 12px 28px rgba(23,52,91,.10),0 28px 56px rgba(23,52,91,.10);--shadow-layered-sm:0 1px 2px rgba(23,52,91,.05),0 3px 8px rgba(23,52,91,.07),0 10px 24px rgba(23,52,91,.09);--shadow-layered-btn:0 1px 2px rgba(15,60,35,.10),0 4px 12px rgba(15,60,35,.14),0 14px 32px rgba(15,60,35,.18)}
body{overflow-x:hidden}
.hero{box-shadow:var(--shadow-layered)}
.description,.creci-card,.review-card{box-shadow:var(--shadow-layered-sm)}
.reactions,.photo-count,.gallery-btn,.tags span,.tags .tag-btn,.mosaic figure,.strip figure{box-shadow:var(--shadow-layered-sm)}
.reserve-btn{box-shadow:var(--shadow-layered-btn)}
.broker-contact-card img,.broker-contact-placeholder{box-shadow:var(--shadow-layered-sm)}
@keyframes assemble-in{from{opacity:0;transform:translateY(8px);filter:blur(4px)}to{opacity:1;transform:none;filter:blur(0)}}
.assemble{animation:assemble-in .45s cubic-bezier(.22,1,.36,1) backwards;animation-delay:calc(80ms + var(--i,0)*45ms)}
@keyframes talk-rise{from{opacity:0;transform:translateY(12px) scale(.97);filter:blur(4px)}to{opacity:1;transform:none;filter:blur(0)}}
.reserve-btn{animation:talk-rise .38s cubic-bezier(.22,1,.36,1) .2s backwards;transform-origin:right bottom}
@media (prefers-color-scheme:dark){:root{--shadow-layered:0 1px 2px rgba(0,0,0,.35),0 4px 10px rgba(0,0,0,.32),0 12px 28px rgba(0,0,0,.36),0 28px 56px rgba(0,0,0,.40);--shadow-layered-sm:0 1px 2px rgba(0,0,0,.32),0 3px 8px rgba(0,0,0,.30),0 10px 24px rgba(0,0,0,.34);--shadow-layered-btn:0 1px 2px rgba(0,0,0,.40),0 4px 12px rgba(0,0,0,.38),0 14px 32px rgba(0,0,0,.44)}}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important;scroll-behavior:auto!important}}
img,.creci-doc{background:linear-gradient(100deg,#f1ebdd 40%,#e2d8c2 50%,#f1ebdd 60%);background-size:200% 100%}
.description,.creci-card,.review-card,.mosaic figure,.strip figure{content-visibility:auto;contain-intrinsic-size:auto 220px}
/* Descrição longa: prévia ~5 linhas com fade + Ver mais/menos */
.description{--desc-bg:#fffefa}
.description-body{position:relative}
.description-body.is-collapsed{max-height:176px;overflow:hidden}
.description-body.is-collapsed::after{content:"";position:absolute;left:0;right:0;bottom:0;height:64px;background:linear-gradient(180deg,transparent,var(--desc-bg));pointer-events:none}
.description-toggle{display:inline-flex;align-items:center;min-height:48px;margin-top:14px;padding:10px 20px;border:1px solid var(--line,#d7dee6);border-radius:999px;background:transparent;color:#17345b;font:inherit;font-weight:800;cursor:pointer}
.description-toggle:focus-visible{outline:2px solid #b49350;outline-offset:2px}
@media(max-width:700px){.description-body.is-collapsed{max-height:166px}}
@media (prefers-color-scheme:dark){.description{--desc-bg:#182230}.description-toggle{color:#e8d6aa}}
/* Slider de fotos da tela de avaliação */
.photo-slider{margin-top:22px}
.photo-slider-track{display:flex;gap:10px;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;padding-bottom:6px;scrollbar-width:none}
.photo-slider-track::-webkit-scrollbar{display:none}
.photo-slider-track figure{margin:0;flex:0 0 min(78%,420px);scroll-snap-align:start;overflow:hidden;border-radius:12px;background:#e9e5dc;position:relative;cursor:pointer}
.photo-slider-track img{display:block;width:100%;aspect-ratio:4/3;object-fit:cover}
.photo-slider-hint{margin:6px 2px 0;font-size:12px;opacity:.7}
@media (prefers-color-scheme:dark){.photo-slider-track figure{background:#1a2433}}
.video-player{position:relative;aspect-ratio:16/9;border-radius:16px;overflow:hidden;background:#101826;box-shadow:0 18px 40px rgba(16,24,38,.18)}
.video-poster{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.video-player iframe{position:absolute;inset:0;width:100%;height:100%;border:0}
.video-sound-hint{position:absolute;left:12px;bottom:12px;z-index:2;padding:8px 12px;border-radius:999px;background:rgba(16,24,38,.72);color:#fff;font-size:13px;font-weight:700;pointer-events:none}
@media(max-width:700px){.video-player{border-radius:12px}}

.location-map{position:relative;aspect-ratio:1/1;max-height:520px;border-radius:16px;overflow:hidden;box-shadow:var(--shadow-layered-sm);background:#e8e2d4}
.location-map iframe{position:absolute;inset:0;width:100%;height:100%;border:0;pointer-events:none}
.location-circle{position:absolute;left:50%;top:50%;width:46%;aspect-ratio:1/1;transform:translate(-50%,-50%);border-radius:50%;background:rgba(26,115,232,.18);border:2px solid rgba(26,115,232,.85);pointer-events:none}
.location-note{margin:14px 2px 0;line-height:1.55;opacity:.85}
.places-title{margin:26px 0 12px;font-size:19px}
.places{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:14px}
.places-fontes{opacity:.75;font-size:13px;line-height:1.6;padding-left:18px}.places-fontes-title{margin:22px 0 6px;font-size:15px}.place-card{display:flex;flex-direction:column;border-radius:14px;overflow:hidden;text-decoration:none;color:inherit;background:var(--card,#fffefa);box-shadow:var(--shadow-layered-sm);transition:transform .25s cubic-bezier(.22,1,.36,1)}
.place-card:active{transform:scale(.98)}
@media(hover:hover){.place-card:hover{transform:translateY(-3px)}}
.place-card img{width:100%;aspect-ratio:16/10;object-fit:cover;display:block}
.place-symbol{display:grid;place-items:center;min-height:90px;background:linear-gradient(135deg,var(--sand),var(--surface));color:var(--navy);font-size:28px}
.place-card-mapped .place-body{min-height:92px}
.place-card:focus-visible,.gallery-btn:focus-visible{outline:2px solid var(--gold);outline-offset:3px}
@media(max-width:700px){.place-symbol{min-height:58px;font-size:22px}.place-card-mapped .place-body{min-height:0}}

.place-body{display:flex;flex-direction:column;gap:3px;padding:12px 14px 14px}
.place-body small{text-transform:uppercase;letter-spacing:.08em;font-size:11px;font-weight:800;color:#b49350}
.place-body b{font-size:16px}
.place-body span{font-size:14px;line-height:1.45;opacity:.82}
@media(max-width:700px){.places{grid-template-columns:1fr 1fr;gap:10px}.place-body{padding:10px}.place-body span{display:none}}
@media (prefers-color-scheme:dark){.place-card{background:#182230}}
/* Parallax + sticky do anúncio (2026-12-19, pedido do Andre):
 * hero com parallax suave ao rolar (foto anda mais devagar que a
 * página, texto acompanha um pouco), header grudado no topo e
 * cabeçalho da galeria (título + chips de cômodo) sticky enquanto
 * as fotos passam. Nada prende o usuário: sem scroll-jacking,
 * reduced-motion desliga o parallax. */
.site-header{position:sticky;top:0;z-index:70;transition:box-shadow .25s ease}
.site-header.is-scrolled{box-shadow:0 6px 24px rgba(23,52,91,.14)}
/* Expanding/shrinking só no notebook: no celular ficou ruim
 * (Andre, 2026-12-19), hero normal lá. */
@media(min-width:701px){/* Expanding/shrinking só no notebook: no celular ficou ruim
 * (Andre, 2026-12-19), hero normal lá. */
@media(min-width:701px){.hero{clip-path:inset(var(--hero-inset,20px) round var(--hero-radius,30px));transform:scale(var(--hero-scale,1));opacity:var(--hero-opacity,1);will-change:clip-path,transform,opacity}}}
.hero-image{transform:scale(1.14) translateY(var(--parallax-y,0px));will-change:transform}
.hero-copy{transform:translateY(var(--parallax-copy,0px));opacity:var(--hero-copy-opacity,1);will-change:transform,opacity}
.gallery-head{position:sticky;top:66px;z-index:40;padding:10px 0;background:rgba(247,245,239,.88);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);border-radius:0 0 14px 14px}
@media (prefers-color-scheme:dark){.gallery-head{background:rgba(16,24,32,.88)}.site-header.is-scrolled{box-shadow:0 6px 24px rgba(0,0,0,.4)}}
@media (prefers-reduced-motion:reduce){.hero{clip-path:none;transform:none;opacity:1}.hero-image,.hero-copy{transform:none;opacity:1}}
/* ===== Anúncio com vida (2026-12-19, pedido do Andre) =====
 * Interação percebida: seções revelam ao rolar, contadores sobem,
 * coração explode no Gostei, lugares de Juquehy com zoom na foto,
 * CTA convidando com pulsar discreto, barra de progresso dourada.
 * Só transform/opacity/filter; reduced-motion desliga tudo. */
.life-pct{position:fixed;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:121;pointer-events:none;font:700 11px/1 system-ui,sans-serif;color:#f6f1e7;background:rgba(23,52,91,.82);border:1px solid rgba(232,214,170,.5);border-radius:999px;padding:6px 9px;backdrop-filter:blur(6px)}
.life-progress{position:fixed;top:0;left:0;height:3px;width:100%;transform-origin:0 50%;transform:scaleX(0);background:linear-gradient(90deg,#b49350,#e8d6aa);z-index:120;pointer-events:none}
html.life-init .section,html.life-init .broker-contact,html.life-init .reactions-row{opacity:.18;transform:translateY(14px);filter:blur(2px)}
html.life-init .section.life-in,html.life-init .broker-contact.life-in,html.life-init .reactions-row.life-in{opacity:1;transform:none;filter:blur(0);transition:opacity .6s cubic-bezier(.22,1,.36,1),transform .6s cubic-bezier(.22,1,.36,1),filter .6s cubic-bezier(.22,1,.36,1)}
html.life-init .place-card,html.life-init .review-card{opacity:.25;transform:translateY(12px) scale(.99)}
html.life-init .place-card.life-in,html.life-init .review-card.life-in{opacity:1;transform:none;transition:opacity .55s cubic-bezier(.22,1,.36,1) calc(var(--i,0)*70ms),transform .55s cubic-bezier(.22,1,.36,1) calc(var(--i,0)*70ms)}
.place-card{overflow:hidden}
.place-card img{transition:transform .6s cubic-bezier(.22,1,.36,1)}
@media(hover:hover){.place-card:hover img{transform:scale(1.07)}.tags .tag-btn:hover{transform:translateY(-2px)}.gallery-track figure:hover img{transform:scale(1.05)}}
.place-card:active img{transform:scale(1.04)}
.tags .tag-btn{transition:transform .25s cubic-bezier(.34,1.56,.64,1),box-shadow .25s ease}
.tags .tag-btn:active{transform:scale(.94)}
.gallery-track figure{overflow:hidden}
.gallery-track figure img{transition:transform .6s cubic-bezier(.22,1,.36,1)}
@keyframes life-cta-pulse{0%,100%{box-shadow:var(--shadow-layered-btn),0 0 0 0 rgba(37,168,90,.45)}55%{box-shadow:var(--shadow-layered-btn),0 0 0 12px rgba(37,168,90,0)}}
.reserve-btn{animation:talk-rise .38s cubic-bezier(.22,1,.36,1) .2s backwards,life-cta-pulse 2.6s ease-in-out 1.2s infinite}
.reserve-btn:active{animation-play-state:paused}
@keyframes life-pop{0%{transform:scale(1)}40%{transform:scale(1.18) rotate(-3deg)}100%{transform:scale(1)}}
.reaction-btn.life-pop svg{animation:life-pop .45s cubic-bezier(.34,1.56,.64,1)}
.life-heart{position:fixed;z-index:130;pointer-events:none;font-size:18px;color:#e0496b;animation:life-heart-fly .9s cubic-bezier(.22,1,.36,1) forwards}
@keyframes life-heart-fly{to{transform:translate(var(--hx,0),-84px) rotate(var(--hr,0deg)) scale(1.25);opacity:0}}
.fact b{font-variant-numeric:tabular-nums}
.section-head .kicker{position:relative}
@media (prefers-reduced-motion:reduce){.life-progress{display:none}html.life-init .section,html.life-init .broker-contact,html.life-init .reactions-row,html.life-init .place-card,html.life-init .review-card{opacity:1;transform:none;filter:none}.reserve-btn{animation:none}.life-heart{display:none}}
</style>
<style>
@view-transition { navigation: auto; }
.hero { view-transition-name: listing-hero; }
::view-transition-group(listing-hero) { animation-duration: .38s; animation-timing-function: cubic-bezier(.22,1,.36,1); }
@media(prefers-reduced-motion:reduce){ @view-transition { navigation: none; } }
</style>
<link rel="stylesheet" href="/listing-polish.css?v=20261223-views">
</head>
<body>
${avaliar?'':'<header class="site-header"><a class="brand" href="/">≈ BancoImob</a><span class="header-note">Anúncio de temporada</span></header>'}
<main class="container">
<section class="hero" id="hero" data-track-section="fotos">${hero}<div class="hero-copy"><span class="kicker">Locação por temporada</span><h1>${escapeHtml(name)}</h1><p class="location">${escapeHtml(location || 'Litoral Norte')}</p><div class="facts">${factsHtml}</div></div></section>
${avaliar?'':`<div class="reactions-row"><div class="reactions" data-reactions><button type="button" class="reaction-btn" data-reaction="like" aria-label="Gostei" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 11v10H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h3z"/><path d="M7 11l4.1-7.1c1.7 0 2.8 1.3 2.6 3L13 10h6.1c1.2 0 2.1 1 1.9 2.2l-.9 6c-.2 1.2-1.2 2-2.4 2H7"/></svg><span>Gostei</span></button><button type="button" class="reaction-btn reaction-down" data-reaction="dislike" aria-label="Não gostei" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 11v10H4a1 1 0 0 1-1-1v-8a1 1 0 0 1 1-1h3z"/><path d="M7 11l4.1-7.1c1.7 0 2.8 1.3 2.6 3L13 10h6.1c1.2 0 2.1 1 1.9 2.2l-.9 6c-.2 1.2-1.2 2-2.4 2H7"/></svg><span>Não gostei</span></button></div><div class="listing-views" data-listing-views data-property-id="${escapeHtml(id)}"><button type="button" class="views-trigger" aria-haspopup="dialog" aria-label="Visualizações do anúncio" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:8px 14px;border:1px solid #cbd6df;border-radius:999px;background:#f5f8fa;color:#294761;font:600 14px/1.2 system-ui,sans-serif;white-space:nowrap;box-shadow:none;cursor:pointer"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg><span class="views-label">Visualizações</span><span class="views-count" hidden></span></button></div></div>`}
${avaliar?'':`<div class="public-engagement" data-property-id="${escapeHtml(id)}">
  <div class="engagement-controls">
    <button type="button" class="engagement-text" data-inbox-toggle aria-expanded="false" aria-controls="public-inbox-panel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9m-8 12a2 2 0 0 0 4 0"/></svg> Avisos <span data-unread hidden></span></button>
  </div>
  <div class="engagement-panel" id="public-inbox-panel" hidden><b>Avisos do corretor</b><div data-inbox-list></div></div>
  <div class="engagement-toast" role="status" aria-live="polite" hidden></div>
</div>` }
${videoPlayerHtml}
${avaliar?sliderHtml:galleryHtml}
${avaliar?'':amenitiesHtml}
${avaliar?'':descriptionHtml}
${avaliar?'':descriptionScript}
${avaliar?'':brokerContactHtml}
${commentsHtml}
${reviewFormHtml}
${avaliar?'':locationSectionHtml}
${avaliar?'':'<footer class="footer"><b>BancoImob</b><small>Informações sujeitas à confirmação de disponibilidade e condições para as datas desejadas.</small></footer>'}
${avaliar?'':reserveHtml}
</main>
<div class="photo-grid" id="photo-grid" role="dialog" aria-label="Galeria de fotos" aria-hidden="true">
<div class="photo-grid-head"><span id="photo-grid-title">Galeria</span><button class="photo-grid-close" id="photo-grid-close" aria-label="Fechar galeria">×</button></div>
<div class="photo-grid-body" id="photo-grid-body"></div>
</div>
<div class="lightbox" id="lightbox" role="dialog" aria-label="Fotos do imóvel" aria-hidden="true">
<button class="lightbox-close" id="lightbox-close" aria-label="Fechar">×</button>
<div class="lb-stage"><img id="lightbox-img" src="" alt="" decoding="async">
<iframe id="lightbox-frame" title="Vídeo do imóvel" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen hidden></iframe></div>
<div class="lb-hint" id="lightbox-hint" hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11.5V6a1.8 1.8 0 0 1 3.6 0v4.5"/><path d="M12.6 10.5V5.2a1.8 1.8 0 0 1 3.6 0V12"/><path d="M16.2 11V7a1.8 1.8 0 0 1 3.6 0v6.5c0 4-2.6 7-6.8 7S6 17.8 5 14.6L3.6 10.4A1.8 1.8 0 0 1 6.9 9L9 12"/></svg><span>Deslize o dedo ou toque em Próxima</span></div>
<div class="lightbox-bar"><div class="lb-scrub" id="lightbox-scrub" role="slider" aria-label="Escolher foto"><span id="lightbox-caption"></span><span class="lb-scrub-track"><i id="lightbox-scrub-fill"></i><b id="lightbox-scrub-thumb"></b></span></div><div class="lb-buttons"><button id="lightbox-prev" type="button">‹ Anterior</button><button id="lightbox-close-bottom" type="button">Fechar</button><button id="lightbox-next" type="button">Próxima ›</button></div></div>
</div>
<script>
(function(){
var LB=${lightboxData};var box=document.getElementById('lightbox');var img=document.getElementById('lightbox-img');var frame=document.getElementById('lightbox-frame');var cap=document.getElementById('lightbox-caption');var i=0;var sx=null;var view=LB;var gridFilter='';var sliderFilter='';var ROOM_LABELS={fachada:'Fachada',piscina:'Piscina',sala:'Sala',cozinha:'Cozinha',quarto:'Quarto',suite:'Suíte',banheiro:'Banheiro',varanda:'Varanda',churrasqueira:'Churrasqueira',sauna:'Sauna','area-externa':'Área externa',garagem:'Garagem',vista:'Vista',outros:'Outros'};
function stopMedia(){if(frame)frame.removeAttribute('src');}
function show(n){if(!view.length)return;i=(n+view.length)%view.length;var item=view[i];stopMedia();img.hidden=true;frame.hidden=true;
if(item.type==='video'&&item.embed){frame.src=item.embed;frame.hidden=false;}
else{img.src=item.url;img.alt='Foto do imóvel';img.hidden=false;}
cap.textContent=(i+1)+' / '+view.length+(item.ambiente&&ROOM_LABELS[item.ambiente]?' · '+ROOM_LABELS[item.ambiente]:'');var ratio=view.length>1?(i/(view.length-1)):0;if(scrubFill)scrubFill.style.width=(ratio*100)+'%';if(scrubThumb)scrubThumb.style.left=(ratio*100)+'%';if(scrub)scrub.style.display=view.length>1?'':'none';if(hint)hint.hidden=hintSeen||view.length<2;box.classList.add('open');box.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';}
function hide(){stopMedia();box.classList.remove('open');box.setAttribute('aria-hidden','true');document.body.style.overflow='';}
var scrub=document.getElementById('lightbox-scrub');var scrubFill=document.getElementById('lightbox-scrub-fill');var scrubThumb=document.getElementById('lightbox-scrub-thumb');var hint=document.getElementById('lightbox-hint');var hintSeen=false;try{hintSeen=localStorage.getItem('bancoimob:lb-hint')==='1';}catch(e){}
function dismissHint(){if(hint)hint.hidden=true;if(!hintSeen){hintSeen=true;try{localStorage.setItem('bancoimob:lb-hint','1');}catch(e){}}}
function scrubGo(clientX){if(!scrub||view.length<2)return;var track=scrub.querySelector('.lb-scrub-track');var r=(track||scrub).getBoundingClientRect();var ratio=(clientX-r.left)/Math.max(1,r.width);ratio=Math.max(0,Math.min(1,ratio));show(Math.round(ratio*(view.length-1)));}
if(scrub){var scrubDrag=false;scrub.addEventListener('pointerdown',function(e){scrubDrag=true;try{scrub.setPointerCapture(e.pointerId);}catch(err){}dismissHint();scrubGo(e.clientX);e.preventDefault();e.stopPropagation();});scrub.addEventListener('pointermove',function(e){if(scrubDrag)scrubGo(e.clientX);});scrub.addEventListener('pointerup',function(){scrubDrag=false;});scrub.addEventListener('pointercancel',function(){scrubDrag=false;});}
document.getElementById('hero').addEventListener('click',function(e){if(e.target.closest&&e.target.closest('[data-reactions]'))return;view=LB;show(0);});
var pc=document.getElementById('photo-count');var galleryCurrent=0;if(pc)pc.addEventListener('click',function(e){e.stopPropagation();view=LB;show(galleryCurrent);});
document.querySelectorAll('[data-lb]').forEach(function(f){f.addEventListener('click',function(){if(sliderFilter){view=LB.filter(function(item){return item.ambiente===sliderFilter;});var pos=view.indexOf(LB[Number(f.dataset.lb)]);show(pos<0?0:pos);}else{view=LB;show(Number(f.dataset.lb));}});});
document.getElementById('lightbox-close').addEventListener('click',function(e){e.stopPropagation();hide();});
var lbCloseBottom=document.getElementById('lightbox-close-bottom');if(lbCloseBottom)lbCloseBottom.addEventListener('click',function(e){e.stopPropagation();hide();});
var stage=box.querySelector('.lb-stage');var suppressClickUntil=0;
box.addEventListener('click',function(e){if(Date.now()<suppressClickUntil)return;if(e.target===box||e.target===stage)hide();});
document.getElementById('lightbox-prev').addEventListener('click',function(e){e.stopPropagation();dismissHint();show(i-1);});
document.getElementById('lightbox-next').addEventListener('click',function(e){e.stopPropagation();dismissHint();show(i+1);});
var sy=null;
box.addEventListener('touchstart',function(e){sx=e.touches[0].clientX;sy=e.touches[0].clientY;},{passive:true});
box.addEventListener('touchend',function(e){if(sx==null)return;if(e.target.closest&&e.target.closest('#lightbox-scrub')){sx=null;sy=null;return;}var dx=e.changedTouches[0].clientX-sx;var dy=e.changedTouches[0].clientY-(sy||0);if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)){dismissHint();suppressClickUntil=Date.now()+450;show(i+(dx<0?1:-1));}sx=null;sy=null;},{passive:true});
document.addEventListener('keydown',function(e){if(!box.classList.contains('open'))return;if(e.key==='Escape')hide();if(e.key==='ArrowLeft')show(i-1);if(e.key==='ArrowRight')show(i+1);});
var grid=document.getElementById('photo-grid');var gridBody=document.getElementById('photo-grid-body');var gridTitle=document.getElementById('photo-grid-title');var gridY=0;
if(gridTitle)gridTitle.textContent='Galeria · '+LB.length+(LB.some(function(item){return item.type==='video';})?' itens':' fotos');
function gridClose(restore){if(!grid)return;grid.classList.remove('open');grid.setAttribute('aria-hidden','true');document.body.style.overflow='';if(restore)window.scrollTo(0,gridY);}
function gridFigure(item,n,pos){var thumb=item.type==='video'?(item.poster?'<img src="'+item.poster.replace(/"/g,'&quot;')+'" alt="Vídeo do imóvel" loading="lazy" decoding="async">':'<span class="video-thumb-placeholder">Vídeo do imóvel</span>')+'<span class="play-badge" aria-hidden="true">▶</span>':'<img src="'+item.url.replace(/"/g,'&quot;')+'" alt="Foto do imóvel" loading="lazy" decoding="async">';return '<figure data-grid-lb="'+n+'" data-grid-pos="'+pos+'"'+(item.ambiente?' data-grid-room="'+item.ambiente+'"':'')+'>'+thumb+(item.ambiente&&ROOM_LABELS[item.ambiente]?'<span class="room-tag">'+ROOM_LABELS[item.ambiente]+'</span>':'')+'</figure>';}
function gridOpen(room){if(!grid||!gridBody||!LB.length)return;gridFilter=room||'';var entries=LB.map(function(item,n){return{item:item,n:n};});var html='';
if(gridFilter){var filtered=entries.filter(function(x){return x.item.ambiente===gridFilter;});html='<div class="photo-grid-cols">'+filtered.map(function(x,pos){return gridFigure(x.item,x.n,pos);}).join('')+'</div>';if(gridTitle)gridTitle.textContent=(ROOM_LABELS[gridFilter]||'Galeria')+' · '+filtered.length+(filtered.length===1?' foto':' fotos');}
else{var anyRoom=entries.some(function(x){return x.item.ambiente;});if(gridTitle)gridTitle.textContent='Galeria · '+LB.length+(LB.some(function(item){return item.type==='video';})?' itens':' fotos');
if(!anyRoom){html='<div class="photo-grid-cols">'+entries.map(function(x){return gridFigure(x.item,x.n,x.n);}).join('')+'</div>';}
else{var order=['fachada','piscina','sala','cozinha','suite','quarto','banheiro','varanda','churrasqueira','sauna','area-externa','garagem','vista','outros',''];html=order.map(function(slug){var group=entries.filter(function(x){return (x.item.ambiente||'')===slug;});if(!group.length)return '';return '<h3 class="photo-grid-room">'+(slug?(ROOM_LABELS[slug]||slug):'Outras fotos')+' · '+group.length+'</h3><div class="photo-grid-cols">'+group.map(function(x){return gridFigure(x.item,x.n,x.n);}).join('')+'</div>';}).join('');}}
gridBody.innerHTML=html;gridBody.scrollTop=0;
gridBody.querySelectorAll('[data-grid-lb]').forEach(function(f){f.addEventListener('click',function(){gridClose(false);if(gridFilter){view=LB.filter(function(item){return item.ambiente===gridFilter;});show(Number(f.dataset.gridPos));}else{view=LB;show(Number(f.dataset.gridLb));}});});
gridY=window.scrollY;grid.classList.add('open');grid.setAttribute('aria-hidden','false');document.body.style.overflow='hidden';}
var go=document.getElementById('gallery-open');if(go)go.addEventListener('click',function(){gridOpen('');});
document.querySelectorAll('[data-amenity-room]').forEach(function(b){b.addEventListener('click',function(){var room=b.dataset.amenityRoom;var filtered=LB.filter(function(item){return item.ambiente===room;});if(filtered.length){view=filtered;show(0);return;}var t=document.getElementById('amenity-toast');if(!t){t=document.createElement('div');t.id='amenity-toast';t.className='amenity-toast';document.body.appendChild(t);}t.textContent='Ainda não tem foto de '+(ROOM_LABELS[room]||room).toLowerCase()+' neste anúncio.';t.classList.add('show');clearTimeout(t._h);t._h=setTimeout(function(){t.classList.remove('show');},2400);});});

/* Galeria/slider que corre devagarinho e respeita o usuário:
 * qualquer toque, deslize, rolagem da página ou tecla pausa na hora
 * e ele fica onde a pessoa deixou; depois de ~5s sem mexer, volta a
 * correr a partir dali (nunca pula de volta), acelerando aos poucos.
 * Pausa fora da tela, aba oculta, lightbox/galeria abertos e com
 * prefers-reduced-motion. Nas pontas, inverte o sentido sem salto. */
(function(){
var track=document.getElementById('gallery-track');if(!track)return;
var reduced=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
var dir=1,visible=false,idleUntil=0,resumeAt=0,last=performance.now(),programmatic=false,dragMoved=false;
function pause(ms){idleUntil=Date.now()+(ms||5000);resumeAt=0;}
['pointerdown','touchstart','wheel','keydown'].forEach(function(ev){window.addEventListener(ev,function(){pause(5000);},{passive:true});});
window.addEventListener('scroll',function(){pause(5000);},{passive:true});
var dragX=null,dragLeft=0;
track.addEventListener('pointerdown',function(e){if(e.pointerType!=='mouse')return;dragX=e.clientX;dragLeft=track.scrollLeft;dragMoved=false;});
track.addEventListener('pointermove',function(e){if(dragX==null||e.pointerType!=='mouse')return;var dx=e.clientX-dragX;if(Math.abs(dx)>6)dragMoved=true;if(dragMoved){programmatic=true;track.scrollLeft=dragLeft-dx;}});
['pointerup','pointercancel'].forEach(function(ev){track.addEventListener(ev,function(){dragX=null;setTimeout(function(){dragMoved=false;},60);});});
track.addEventListener('click',function(e){if(dragMoved){e.preventDefault();e.stopPropagation();}},true);
function updateCounter(){
  var figs=Array.prototype.filter.call(track.querySelectorAll('figure[data-lb]'),function(f){return !f.hidden;});if(!figs.length)return;
  var center=track.scrollLeft+track.clientWidth/2,best=null,bestDist=1e18;
  figs.forEach(function(f){var c=f.offsetLeft+f.offsetWidth/2;var d=Math.abs(c-center);if(d<bestDist){bestDist=d;best=f;}});
  if(!best)return;galleryCurrent=Number(best.dataset.lb)||0;
  if(pc){var label=pc.querySelector('.pc-row span:nth-child(2)');var pos=figs.indexOf(best);var total=sliderFilter?figs.length:LB.length;var shown=sliderFilter?(pos+1):(galleryCurrent+1);if(label)label.textContent=shown+' / '+total+' fotos';
    var bar=pc.querySelector('.pc-bar i');if(bar)bar.style.width=(shown/total*100)+'%';}
}
track.addEventListener('scroll',function(){if(!programmatic)pause(5000);programmatic=false;updateCounter();},{passive:true});
if('IntersectionObserver' in window){new IntersectionObserver(function(entries){visible=entries.some(function(en){return en.isIntersecting&&en.intersectionRatio>=0.3;});if(visible&&!resumeAt)resumeAt=Date.now();},{threshold:[0,0.3,0.6]}).observe(track);}
else visible=true;
document.addEventListener('visibilitychange',function(){if(document.hidden)pause(600);});
document.querySelectorAll('[data-room-chip]').forEach(function(chip){chip.addEventListener('click',function(){
  sliderFilter=chip.dataset.roomChip||'';
  document.querySelectorAll('[data-room-chip]').forEach(function(c){var on=c===chip;c.classList.toggle('is-active',on);c.setAttribute('aria-pressed',on?'true':'false');});
  track.querySelectorAll('figure[data-lb]').forEach(function(f){f.hidden=!!sliderFilter&&f.dataset.ambiente!==sliderFilter;});
  dir=1;programmatic=true;track.scrollLeft=0;updateCounter();pause(1400);resumeAt=0;
  var row=chip.parentNode;if(row&&row.scrollTo)row.scrollTo({left:chip.offsetLeft-(row.clientWidth-chip.offsetWidth)/2,behavior:reduced?'auto':'smooth'});
});});
updateCounter();
if(reduced)return;
function frame(now){
  var dt=Math.min(50,now-last);last=now;
  var blocked=!visible||document.hidden||box.classList.contains('open')||(grid&&grid.classList.contains('open'));
  if(!blocked&&Date.now()>=idleUntil){
    if(!resumeAt)resumeAt=Date.now();
    var ramp=Math.min(1,(Date.now()-resumeAt)/2500);
    var speed=(window.innerWidth>=900?36:28)*(0.25+0.75*ramp);
    var max=track.scrollWidth-track.clientWidth;
    if(max>4){
      var next=track.scrollLeft+dir*speed*dt/1000;
      if(next>=max){next=max;dir=-1;pause(2200);}
      else if(next<=0){next=0;dir=1;pause(2200);}
      programmatic=true;track.scrollLeft=next;
    }
  }else if(blocked){resumeAt=0;}
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
})();
/* Parallax do hero + sombra do header sticky: só transform, via
 * rAF, sem prender a rolagem. Reduced-motion = sem parallax. */
(function(){
var header=document.querySelector('.site-header');
var heroEl=document.getElementById('hero');
var calm=false;try{calm=window.matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){}
var ticking=false;
function update(){
  ticking=false;
  var y=window.scrollY||0;
  if(header)header.classList.toggle('is-scrolled',y>8);
  if(calm||!heroEl)return;
  var r=heroEl.getBoundingClientRect();
  if(r.bottom<0||r.top>window.innerHeight)return;
  var progress=Math.max(-1,Math.min(1,-r.top/Math.max(1,r.height)));
  heroEl.style.setProperty('--parallax-y',(progress*34).toFixed(1)+'px');
  heroEl.style.setProperty('--parallax-copy',(progress*-14).toFixed(1)+'px');
  /* Expanding hero reveal + shrinking na saída: começa menor, com
   * margem e cantos arredondados; rolando, expande até a borda;
   * continuando, encolhe e some suave ao sair. Só clip-path/
   * transform/opacity, sem prender a rolagem. */
  if(window.innerWidth<=700){heroEl.style.removeProperty('--hero-copy-opacity');return;} /* celular: sem expanding/shrinking */
  if(window.innerWidth<=700){heroEl.style.removeProperty('--hero-copy-opacity');return;} /* celular: sem expanding/shrinking */
  var span=Math.max(1,r.height);
  var expand=Math.max(0,Math.min(1,y/(span*0.42)));
  var shrink=Math.max(0,Math.min(1,(y-span*0.42)/(span*0.58)));
  var ease=function(t){return t*t*(3-2*t);};
  var inset=(1-ease(expand))*20+ease(shrink)*26;
  heroEl.style.setProperty('--hero-inset',inset.toFixed(1)+'px');
  heroEl.style.setProperty('--hero-radius',(18+inset*0.7).toFixed(1)+'px');
  heroEl.style.setProperty('--hero-scale',(1-ease(shrink)*0.06).toFixed(3));
  heroEl.style.setProperty('--hero-opacity',(1-ease(shrink)*0.25).toFixed(3));
  heroEl.style.setProperty('--hero-copy-opacity',(1-ease(shrink)*0.85).toFixed(3));
}
function onScroll(){if(!ticking){ticking=true;requestAnimationFrame(update);}}
window.addEventListener('scroll',onScroll,{passive:true});
window.addEventListener('resize',onScroll,{passive:true});
update();
})();
/* Anúncio com vida: progresso, reveal ao rolar, contadores,
 * coração no Gostei. Reduced-motion = página estática. */
(function(){
var calm=false;try{calm=window.matchMedia('(prefers-reduced-motion: reduce)').matches;}catch(e){}
if(calm)return;
document.documentElement.classList.add('life-init');
var bar=document.createElement('div');bar.className='life-progress';document.body.appendChild(bar);
var pct=null;try{var team=['andrebronca@gmail.com','andrebronca60@gmail.com','ericabronca@gmail.com'];var sess='';for(var k=0;k<localStorage.length;k++){var key=localStorage.key(k);if(key&&key.indexOf('auth-token')>-1)sess+=localStorage.getItem(key)||'';}if(team.some(function(e){return sess.toLowerCase().indexOf(e)>-1;})){pct=document.createElement('div');pct.className='life-pct';pct.textContent='0%';document.body.appendChild(pct);}}catch(e){}
var ticking=false;
function progress(){ticking=false;var h=document.documentElement;var max=h.scrollHeight-window.innerHeight;var p=max>0?Math.min(1,Math.max(0,(window.scrollY||0)/max)):0;bar.style.transform='scaleX('+p+')';if(pct)pct.textContent=Math.round(p*100)+'%';}
window.addEventListener('scroll',function(){if(!ticking){ticking=true;requestAnimationFrame(progress);}},{passive:true});progress();
var targets=document.querySelectorAll('.section,.broker-contact,.reactions-row,.place-card,.review-card');
targets.forEach(function(el,i){if(el.classList.contains('place-card')||el.classList.contains('review-card'))el.style.setProperty('--i',i%6);});
if('IntersectionObserver' in window){var io=new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('life-in');io.unobserve(en.target);}});},{threshold:0,rootMargin:'0px 0px 45% 0px'});targets.forEach(function(el){io.observe(el);});}
else targets.forEach(function(el){el.classList.add('life-in');});
/* Contadores dos facts do hero: número sobe uma vez ao aparecer */
document.querySelectorAll('.fact').forEach(function(f){
  var m=f.textContent.match(/^(\d+)(.*)$/);if(!m)return;var end=parseInt(m[1],10);if(!end||end>999)return;
  var rest=m[2];var start=null;
  function step(ts){if(!start)start=ts;var t=Math.min(1,(ts-start)/900);var e=1-Math.pow(1-t,3);f.innerHTML='<b>'+Math.round(end*e)+'</b>'+rest.replace(/</g,'&lt;');if(t<1)requestAnimationFrame(step);}
  setTimeout(function(){requestAnimationFrame(step);},350);
});
/* Gostei: coração explode e o botão pipoca */
var like=document.querySelector('[data-reaction="like"]');
if(like)like.addEventListener('click',function(){
  like.classList.remove('life-pop');void like.offsetWidth;like.classList.add('life-pop');
  if(navigator.vibrate)try{navigator.vibrate(18);}catch(e){}
  var r=like.getBoundingClientRect();
  for(var i=0;i<7;i++){var h=document.createElement('span');h.className='life-heart';h.textContent='♥';
    h.style.left=(r.left+r.width/2-9)+'px';h.style.top=(r.top-4)+'px';
    h.style.setProperty('--hx',((i-3)*22)+'px');h.style.setProperty('--hr',((i-3)*14)+'deg');
    h.style.animationDelay=(i*35)+'ms';document.body.appendChild(h);
    (function(el){setTimeout(function(){el.remove();},1200);})(h);}
});
})();
var gc=document.getElementById('photo-grid-close');if(gc)gc.addEventListener('click',function(){gridClose(true);});
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&grid&&grid.classList.contains('open')&&!box.classList.contains('open'))gridClose(true);});
})();
</script>
<script src="/track.js" defer></script>
<script src="/engagement.js" defer></script>
<script src="/listing-views.js?v=20261223-views2" defer></script>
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

const EVENT_TYPES = new Set(['pageview', 'engagement', 'gallery_open', 'counter_click', 'slider_open', 'slider_nav', 'room_click', 'like_click', 'dislike_click', 'reaction_remove', 'reserve_click', 'share_click', 'expand_click', 'location_click', 'phone_click', 'contact_click', 'availability_click', 'identify', 'section_time', 'photo_view', 'amenity_click', 'exit_report']);
const AMBIENTES = new Set(['fachada', 'piscina', 'sala', 'cozinha', 'suite', 'quarto', 'banheiro', 'varanda', 'churrasqueira', 'sauna', 'area-externa', 'garagem', 'vista', 'outros']);
const LEGACY_EVENT_TYPES = new Set(['pageview', 'engagement', 'gallery_open']);
const SECTIONS = new Set(['fotos', 'descricao', 'comodidades', 'calendario', 'avaliacoes', 'corretor', 'fim']);
const DEVICES = new Set(['celular', 'tablet', 'pc']);
/* Atenção: "whatsapp" solto NÃO entra aqui. Quem abre o link dentro do
 * WhatsApp navega com um UA de navegador comum (Mozilla/5.0 ... WhatsApp/x)
 * e é gente de verdade; só a prévia do link chega como "WhatsApp/x" seco,
 * sem Mozilla. Filtrar "whatsapp" em qualquer posição descartava justamente
 * o cliente que tocou no link da conversa. Idem "pinterest"/"preview" soltos:
 * o robô do Pinterest já traz "bot" no UA, e "preview" genérico pega navegador. */
const BOT_UA = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|facebot|telegrambot|discordbot|slackbot|twitterbot|linkedinbot|googlebot|google-inspectiontool|adsbot|mediapartners|applebot|duckduckbot|baiduspider|yandex|semrush|ahrefs|mj12bot|dotbot|petalbot|bytespider|gptbot|claudebot|ccbot|headlesschrome|phantomjs|lighthouse|pagespeed|curl\/|wget|python-requests|axios|node-fetch/i;
function isBotUa(ua) {
  return BOT_UA.test(ua) || /^whatsapp\//i.test(String(ua || '').trim());
}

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
  if (/^link-corretor-[a-z0-9-]+-[0-9a-f]{8}$/.test(utm)) return utm;
  if (/link-erica/.test(utm)) return 'link-erica';
  if (/link-andre/.test(utm)) return 'link-andre';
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
  /* Nome só o que a pessoa digitou e confirmou na caixinha (Ok). */
  const visitorName = text(raw.visitor_name, 80).replace(/\s+/g, ' ').trim();
  if (type === 'identify' && visitorName.length < 2) return null;
  return {
    imovel_id: imovelId,
    visitor_id: visitorId,
    session_id: sessionId,
    event_type: type,
    visitor_name: visitorName.length >= 2 ? visitorName : null,
    duration_seconds: intIn(raw.duration_seconds, 0, 86400),
    scroll_pct: intIn(raw.scroll_pct, 0, 100),
    sections,
    max_photo_index: intIn(raw.max_photo_index, 0, 1000),
    photo_total: intIn(raw.photo_total, 0, 1000),
    photos_viewed: intIn(raw.photos_viewed, 0, 1000),
    ambiente: (type === 'room_click' || type === 'slider_open' || type === 'slider_nav' || type === 'photo_view' || type === 'amenity_click') && AMBIENTES.has(text(raw.ambiente, 30)) ? text(raw.ambiente, 30) : null,
    detalhe: (type === 'section_time' || type === 'amenity_click' || type === 'exit_report') ? (text(raw.detalhe, 180) || null) : null,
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
    if (!ua || isBotUa(ua)) return res.status(204).end();
    const length = Number(req.headers['content-length'] || 0);
    if (length > 32768) return res.status(204).end();

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { return res.status(204).end(); }
    }
    const list = Array.isArray(body?.events) ? body.events.slice(0, 20) : [];
    const pairs = list.map(raw => ({ raw, row: cleanEvent(raw) })).filter(pair => pair.row);
    const rows = pairs.map(pair => pair.row);
    /* Abriu dentro do WhatsApp e o link não dizia a origem: marca whatsapp
     * (link de corretor continua valendo mais, via origemOf/lookup abaixo). */
    if (/whatsapp/i.test(ua)) {
      rows.forEach(row => { if (row.origem === 'direto' || row.origem === 'outros') row.origem = 'whatsapp'; });
    }
    if (!rows.length) return res.status(204).end();

    const base = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
    const secret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
    if (!base || !secret) return res.status(204).end();

    /* Link com ?corretor=<id>: a origem é esse corretor, mesmo nos
     * links antigos (utm bi-corretor-...). André e André60 têm o mesmo
     * nome público, então caem na mesma pasta "André" em Acessos. */
    const brokerIds = [...new Set(list.map(e => text(e?.corretor, 40)).filter(id => UUID.test(id)))];
    if (brokerIds.length) {
      try {
        const profileResponse = await fetch(
          base + '/rest/v1/mare_broker_profiles?user_id=in.(' + brokerIds.join(',') + ')&select=user_id,display_name',
          { headers: { apikey: secret, Authorization: 'Bearer ' + secret } }
        );
        if (profileResponse.ok) {
          const profiles = await profileResponse.json().catch(() => []);
          const slugById = new Map((Array.isArray(profiles) ? profiles : []).map(profile => {
            const slug = String(profile.display_name || 'corretor')
              .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
              .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'corretor';
            return [profile.user_id, 'link-corretor-' + slug + '-' + String(profile.user_id).replace(/-/g, '').slice(0, 8)];
          }));
          pairs.forEach(({ raw, row }) => {
            const origin = slugById.get(text(raw?.corretor, 40));
            if (origin) row.origem = origin;
          });
        }
      } catch (error) {
        console.error('[BancoImob track] broker origin lookup failed:', error?.message || error);
      }
    }

    const insert = payload => fetch(base + '/rest/v1/mare_anuncio_eventos', {
      method: 'POST',
      headers: {
        apikey: secret,
        Authorization: 'Bearer ' + secret,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal'
      },
      body: JSON.stringify(payload)
    });
    let response = await insert(rows);
    if (!response.ok) {
      /* Coluna detalhe ainda não criada: grava sem ela. */
      response = await insert(rows.map(({ detalhe, ...row }) => row));
    }
    if (!response.ok) {
      /* Migration nova ainda não aplicada: tenta gravar o núcleo antigo
       * (sem ref/fotos distintas/cliques novos) para não parar a medição. */
      const legacyRows = rows
        .filter(row => LEGACY_EVENT_TYPES.has(row.event_type))
        .map(({ photos_viewed, ambiente, detalhe, ...row }) => row);
      if (legacyRows.length) response = await insert(legacyRows);
    }
    if (!response.ok) {
      /* Tabela ainda não criada (migration pendente) ou erro transitório:
       * silêncio para o visitante; detalhe só no log do servidor. */
      const detail = await response.text().catch(() => '');
      console.error('[BancoImob track] insert HTTP ' + response.status, detail.slice(0, 300));
    }
    if (response.ok) {
      /* Push para o corretor dono + admin. Regra do Andre:
       * - todo acesso ao anúncio notifica no app web, mesmo se a
       *   pessoa já acessou antes; só a visita da equipe logada
       *   (Andre/Érica) não notifica;
       * - Gostei, Quero reservar, contato/telefone: sempre na hora.
       *   Beacon não bloqueia a página do visitante. */
      const PUSH_EVENTS = {
        like_click: r => ({ title: 'Gostei novo', body: (r.visitor_name || 'Um visitante') + ' gostou de {titulo}.' }),
        reserve_click: r => ({ title: 'Quero reservar', body: (r.visitor_name || 'Um visitante') + ' tocou em Quero reservar em {titulo}.' }),
        contact_click: r => ({ title: 'Clique no WhatsApp', body: (r.visitor_name || 'Um visitante') + ' tocou para falar no WhatsApp sobre {titulo}.' }),
        phone_click: r => ({ title: 'Clique para ligar', body: (r.visitor_name || 'Um visitante') + ' tocou para ligar sobre {titulo}.' })
      };
      const seen = new Set();
      for (const { raw, row } of pairs) {
        if (row.event_type === 'pageview' && raw?.equipe === true) continue;
        if (row.event_type === 'exit_report') {
          if (raw?.equipe === true) continue;
          const countResponse = await fetch(base + '/rest/v1/mare_anuncio_eventos?select=id&imovel_id=eq.' + encodeURIComponent(row.imovel_id) + '&visitor_id=eq.' + encodeURIComponent(row.visitor_id) + '&event_type=eq.pageview', {
            headers: { apikey: secret, Authorization: 'Bearer ' + secret, Prefer: 'count=exact', Range: '0-0' }
          });
          const countRange = countResponse.ok ? (countResponse.headers.get('content-range') || '') : '';
          const accesses = Number((countRange.split('/')[1] || '').trim()) || 1;
          const details = row.detalhe ? ' ' + row.detalhe + '.' : '';
          const photos = row.photos_viewed ? ' Fotos vistas: ' + row.photos_viewed + (row.photo_total ? '/' + row.photo_total : '') + '.' : '';
          const body = (row.visitor_name || 'Um visitante') + ' saiu do anúncio de {titulo}. Tempo no anúncio: ' + (row.duration_seconds || 0) + 's. Acessos: ' + accesses + '.' + details + photos;
          await notifyImovelEvent({ imovelId: row.imovel_id, title: 'Relatório de visita', body, url: '/?push=acessos', tag: 'bi-exit-' + row.imovel_id + '-' + row.visitor_id + '-' + row.session_id });
          continue;
        }
        const make = PUSH_EVENTS[row.event_type];
        if (!make) continue;
        const combo = row.imovel_id + '|' + row.visitor_id + '|' + row.event_type;
        if (seen.has(combo)) continue;
        seen.add(combo);
        const msg = make(row);
        await notifyImovelEvent({ imovelId: row.imovel_id, title: msg.title, body: msg.body, url: '/?push=acessos', tag: 'bi-' + row.event_type + '-' + row.imovel_id });
      }
    }
  } catch (error) {
    console.error('[BancoImob track]', error?.message || error);
  }
  return res.status(204).end();
}


/* Página pública explicativa do CRECI: em vez de jogar o visitante direto
 * no PDF, explica o que é o registro, por que ele importa numa locação/
 * transação e mostra o documento do corretor anexado. */

const IG_LOGO = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none"><rect x="2.5" y="2.5" width="19" height="19" rx="5.5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="0.6" fill="currentColor"/></svg>';
function instagramLinkHtml(handle, url, style) {
  const clean = String(handle || '').trim().replace(/^@+/, '').replace(/[^A-Za-z0-9._]/g, '');
  let href = '';
  try { const parsed = new URL(String(url || '').trim()); if (['http:', 'https:'].includes(parsed.protocol)) href = parsed.href; } catch {}
  if (!href && clean) href = 'https://instagram.com/' + clean;
  if (!clean && !href) return '';
  const label = clean ? '@' + clean : 'Instagram';
  return '<a class="broker-instagram" href="' + escapeHtml(href) + '" target="_blank" rel="noopener noreferrer" style="' + style + '">' + IG_LOGO + '<span>' + escapeHtml(label) + '</span></a>';
}

async function getBrokerProfile(brokerId) {
  const base = String(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
  if (!base || !key || !UUID.test(brokerId)) return null;
  try {
    const response = await fetch(
      base + '/rest/v1/mare_broker_profiles?user_id=eq.' + encodeURIComponent(brokerId) +
      '&is_active=eq.true&select=display_name,whatsapp,creci,photo_url,creci_document_url,instagram_handle,instagram_url&limit=1',
      { headers: { apikey: key, Authorization: 'Bearer ' + key } }
    );
    let profile = null;
    if (!response.ok) {
      /* Sem as colunas de Instagram no banco, busca o perfil básico e
       * segue para o fallback do user_metadata logo abaixo. */
      const retry = await fetch(
        base + '/rest/v1/mare_broker_profiles?user_id=eq.' + encodeURIComponent(brokerId) +
        '&is_active=eq.true&select=display_name,whatsapp,creci,photo_url,creci_document_url&limit=1',
        { headers: { apikey: key, Authorization: 'Bearer ' + key } }
      );
      if (!retry.ok) return null;
      const retryRows = await retry.json().catch(() => []);
      profile = Array.isArray(retryRows) ? retryRows[0] || null : null;
    } else {
      const rows = await response.json().catch(() => []);
      profile = Array.isArray(rows) ? rows[0] || null : null;
    }
    if (profile && !profile.instagram_handle && !profile.instagram_url) {
      try {
        const userResponse = await fetch(base + '/auth/v1/admin/users/' + encodeURIComponent(brokerId), { headers: { apikey: key, Authorization: 'Bearer ' + key } });
        if (userResponse.ok) {
          const authUser = await userResponse.json().catch(() => ({}));
          const meta = authUser?.user_metadata || {};
          if (meta.instagram_handle) profile.instagram_handle = meta.instagram_handle;
          if (meta.instagram_url) profile.instagram_url = meta.instagram_url;
        }
      } catch {}
    }
    return profile;
  } catch { return null; }
}

function creciPageHtml(profile) {
  const nome = profile?.display_name || 'Seu corretor';
  const creci = profile?.creci || '';
  const foto = profile?.photo_url || '';
  const whats = String(profile?.whatsapp || '').replace(/\D/g, '');
  let documentUrl = '';
  try {
    const parsed = new URL(String(profile?.creci_document_url || '').trim());
    if (['http:', 'https:'].includes(parsed.protocol)) documentUrl = parsed.href;
  } catch {}
  const isPdf = /\.pdf($|\?)/i.test(documentUrl);
  const docHtml = documentUrl
    ? '<section class="card" id="documento"><h2>Documento profissional de ' + escapeHtml(nome) + '</h2>' +
      (isPdf
        ? '<iframe class="doc" src="' + escapeHtml(documentUrl) + '#toolbar=0&navpanes=0" title="Documento profissional CRECI"></iframe>'
        : '<img class="doc-img" src="' + escapeHtml(documentUrl) + '" alt="Documento profissional CRECI" loading="lazy" decoding="async">') +
      '<a class="btn secondary" href="' + escapeHtml(documentUrl) + '" target="_blank" rel="noopener noreferrer">Abrir documento em tela cheia ↗</a></section>'
    : '';
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#17345b">
<link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="icon" href="/favicon-32.png" sizes="32x32" type="image/png"><link rel="apple-touch-icon" href="/apple-touch-icon.png"><link rel="manifest" href="/manifest.webmanifest">
<title>CRECI — segurança na sua reserva | BancoImob</title>
<meta name="description" content="Entenda o que é o CRECI, por que o registro do corretor importa e como ele protege a sua locação ou transação imobiliária.">
<style>
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;background:#f3f6fa;color:#1c2b3a;line-height:1.55}
main{max-width:760px;margin:0 auto;padding:24px 16px 48px}
.kicker{font-size:12px;font-weight:800;letter-spacing:.14em;color:#2e7d5b;text-transform:uppercase}
h1{font-size:30px;line-height:1.15;margin:8px 0 10px;color:#17345b}
h2{font-size:20px;margin:0 0 10px;color:#17345b}
.lead{font-size:17px;color:#41556b}
.card{background:#fff;border:1px solid #dfe7f0;border-radius:18px;padding:20px;margin:16px 0;box-shadow:0 8px 24px rgba(23,52,91,.06)}
.broker{display:flex;gap:16px;align-items:center;flex-wrap:wrap}
.broker img,.broker .ph{width:84px;height:84px;border-radius:50%;object-fit:cover;flex:none;background:#17345b;color:#fff;display:grid;place-items:center;font-size:32px;font-weight:800}
.broker b{font-size:20px;color:#17345b;display:block}
.badge{display:inline-block;background:#e7f4ec;color:#1e6b4a;font-weight:700;border-radius:999px;padding:4px 12px;font-size:14px;margin-top:6px}
ul{padding-left:20px;margin:8px 0}li{margin:8px 0}
.doc{width:100%;height:460px;border:1px solid #dfe7f0;border-radius:12px;background:#f3f5f8}
.doc-img{width:100%;border-radius:12px}
.btn{display:inline-block;margin-top:14px;background:#1e6b4a;color:#fff;text-decoration:none;font-weight:700;border-radius:999px;padding:13px 22px}
.btn.secondary{background:#17345b}
.small{font-size:14px;color:#5b6f84}
a.broker-instagram,a.broker-instagram:hover,a.broker-instagram:focus,a.broker-instagram:active{text-decoration:none}
footer{text-align:center;color:#5b6f84;font-size:14px;margin-top:28px}
@media(prefers-color-scheme:dark){body{background:#101820;color:#e6edf5}.card{background:#182635;border-color:#2a3d52}h1,h2,.broker b{color:#cfe2f5}.lead,.small,footer{color:#a9bccd}.chevron{background:#ffffff;color:#17345b;border-color:#ffffff;box-shadow:0 4px 14px rgba(0,0,0,.40)}}
</style>
</head>
<body>
<main>
<p class="kicker">Segurança na reserva</p>
<h1>O que é o CRECI — e por que ele protege você</h1>
<p class="lead">Você sabe com quem está negociando. O CRECI comprova isso.</p>

<section class="card broker">
${foto ? '<img src="' + escapeHtml(foto) + '" alt="Foto de ' + escapeHtml(nome) + '" loading="lazy" decoding="async">' : '<span class="ph">' + escapeHtml(nome.trim().charAt(0).toUpperCase() || 'C') + '</span>'}
<div><b>${escapeHtml(nome)}</b><span>Corretor de imóveis</span>${creci ? '<br><span class="badge">CRECI ' + escapeHtml(creci) + '</span>' : ''}${documentUrl ? '<br><a href="#documento" style="display:inline-flex;align-items:center;gap:4px;margin-top:10px;background:#ffffff;color:#17345b;text-decoration:none;font-size:12px;font-weight:700;padding:6px 12px;border-radius:999px;border:1px solid #bcd2ea">Ver documento <span style="font-size:14px;line-height:1">&#8964;</span></a>' : ''}${instagramLinkHtml(profile?.instagram_handle, profile?.instagram_url, 'display:inline-flex;align-items:center;gap:6px;margin-top:10px;color:inherit;text-decoration:none;font-size:14px;font-weight:700') ? '<br>' + instagramLinkHtml(profile?.instagram_handle, profile?.instagram_url, 'display:inline-flex;align-items:center;gap:6px;margin-top:10px;color:inherit;text-decoration:none;font-size:14px;font-weight:700') : ''}</div>

</section>

<section class="card">
<h2>O que é o CRECI?</h2>
<p>É o <b>Conselho Regional de Corretores de Imóveis</b>. Ele registra e fiscaliza os corretores. Por lei, só corretor registrado pode intermediar locação, compra e venda de imóveis.</p>
<p>Para ter o registro, o corretor precisa de formação na área e seguir o código de ética da profissão.</p>
</section>

<section class="card">
<h2>Por que isso protege você?</h2>
<ul>
<li><b>Identidade conferível:</b> o número do CRECI pode ser consultado no site do conselho.</li>
<li><b>Responsabilidade:</b> o corretor responde pelo que combina — imóvel, valores, prazos e contrato.</li>
<li><b>Reclamação:</b> se algo der errado, você pode reclamar no CRECI, que fiscaliza e pode punir o profissional.</li>
<li><b>Transparência:</b> foto, nome, número e documento estão aqui, antes de qualquer pagamento.</li>
</ul>
</section>

<section class="card">
<h2>Como conferir</h2>
<ul>
<li>Veja o documento anexado abaixo.</li>
<li>Confira se nome e número batem com quem te atende no WhatsApp.</li>
<li>Consulte o número no site do CRECI-SP.</li>
</ul>
</section>

${docHtml}

${/^\d{10,15}$/.test(whats) ? '<p style="text-align:center"><a class="btn" href="https://wa.me/' + whats + '" target="_blank" rel="noopener">Falar com ' + escapeHtml(nome.split(' ')[0]) + ' no WhatsApp</a></p>' : ''}
<footer>BancoImob · Atendimento com corretor registrado no CRECI</footer>
</main>
</body>
</html>`;
}

async function handleCreciPage(req, res) {
  const brokerId = String(req.query?.corretor || '');
  const profile = await getBrokerProfile(brokerId);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(creciPageHtml(profile));
}

export default async function handler(req, res) {
  if (req.query?.__route === 'listing-views') return listingViews(req,res);
  if (req.query?.__route === 'visitor-inbox') return publicEngagement(req,res,req.query.__route);
  if (String(req.query?.__route || '').startsWith('push-')) return handlePushRoute(req, res);
  if (req.method === 'POST' && req.query?.__route === 'review') return handleReview(req, res);
  if (req.method === 'GET' && req.query?.__route === 'review-mine') return handleReviewMine(req, res);
  if (req.method === 'POST') return handleTrackEvent(req, res);
  if (req.query?.__route === 'creci') return handleCreciPage(req, res);
  const id = String(req.query?.id || '');
  const brokerId = String(req.query?.corretor || '');
  const avaliar = String(req.query?.avaliar || '') === '1';
  const version = String(req.query?.v || '').replace(/[^0-9a-z_-]/gi, '').slice(0, 24);
  const canonical = origin + '/imovel/' + id + (version ? '?v=' + encodeURIComponent(version) : '');
  if (!UUID.test(id)) {
    res.status(400).setHeader('Content-Type', 'text/plain; charset=utf-8').send('Link de imóvel inválido.');
    return;
  }

  let listing = null;
  let reviews = [];
  try {
    const [found, extraFotos, brokerProfile, foundReviews] = await Promise.all([getListing(id, brokerId), getFotos(id), brokerId && !avaliar ? getBrokerProfile(brokerId) : Promise.resolve(null), avaliar ? Promise.resolve([]) : getReviews(id)]);
    listing = mergeFotos(found, extraFotos);
    reviews = foundReviews || [];
    if (listing && brokerProfile && (brokerProfile.instagram_handle || brokerProfile.instagram_url)) {
      listing.corretor = { ...(listing.corretor || {}), instagram_handle: brokerProfile.instagram_handle || '', instagram_url: brokerProfile.instagram_url || '' };
    }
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
  // Referências antigas só se aplicam à região para a qual foram cadastradas.
  // Sem referência confirmada, a página exibe o bairro informado no cadastro.
  // Todos os anúncios de Juquehy recebem uma referência regional aproximada.
  // Outros bairros só exibem o mapa quando há coordenada aproximada salva para o imóvel.
  const juquehyRegion = isJuquehyRegion(listing.bairro, listing.cidade);
  const centro = !avaliar ? await centroAproximado(id, juquehyRegion) : null;
  const places = centro ? await nearbyPlaces(centro) : [];
  res.status(200).send(pageHtml({ id, listing, canonical, version, brokerId, reviews, avaliar, centro, places }));
}
