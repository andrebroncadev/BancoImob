import { createClient } from '@supabase/supabase-js';
import './style.css';
import './workspace.css';
import './settings.css';
import { bindSwipeDismiss, addSwipeHandle } from './swipe-dismiss.js';
import { navIcon } from './nav-icons.js';
import { decorateActionMenu } from './action-menu.js';
import { celebrate } from './celebrate.js';
import { openListingFromCard } from './listing-navigation.js';
import { navigateWithMotion } from './page-motion.js';
import { openBrokerMessage } from './broker-message.js';
import { cardIdentityHtml } from './card-identity.js';
import { settingsHub, settingsHeading, appearanceControls, navigationControls, navPositions } from './settings-page.js';
document.addEventListener('click',event=>{
 const button=event.target.closest?.('#analytics-menu-btn');
 const menu=button?.parentElement?.querySelector('.analytics-fab-menu');
 if(!menu||menu._swipeDismiss)return;
 addSwipeHandle(menu);
 menu._swipeDismiss=bindSwipeDismiss(menu,()=>button.click());
},true);
import { installElastic, enhanceFields, installFocusReturn, biHaptic } from './elastic.js';
import { registerServiceWorker as registerOfflineSW, cacheCoversVerified, clearCovers, saveSnapshot, loadSnapshot, clearSnapshot, enqueueAction, getQueuedAction, listQueue, removeQueuedAction, pendingCount, showOfflinePill, isOnline, isNetworkError, rememberLastAccount, lastAccountId, requestPersistentStorage } from './offline.js';
import { registerServiceWorker, pushState, enablePush, disablePush, syncPush, testPush } from './push.js';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const ready = Boolean(url && key);
const db = ready ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
const app = document.querySelector('#app');
const themeKey='bronca-unified-theme';
const uiScaleKey='bronca-ui-scale-v2';
const uiScaleOptions=[['0.9','90%'],['0.95','95%'],['1','100%'],['1.05','105%'],['1.1','110%']];
let currentUiScale='1';
function applyUiScale(value,save=false){
 const scale=uiScaleOptions.some(([v])=>v===String(value))?String(value):'1';
 currentUiScale=scale;
 document.body.style.zoom=scale==='1'?'':scale;
 requestAnimationFrame(()=>{if(typeof positionNavIndicator==='function')positionNavIndicator(false)});
 const slider=document.querySelector('[data-ui-scale-slider]');if(slider)slider.value=String(uiScaleOptions.findIndex(([v])=>v===scale));
 const label=document.querySelector('[data-ui-scale-label]');if(label)label.textContent=uiScaleOptions.find(([v])=>v===scale)?.[1]||'100%';
 document.querySelectorAll('[data-ui-scale-tick]').forEach(t=>t.classList.toggle('active',Number(t.dataset.uiScaleTick)===uiScaleOptions.findIndex(([v])=>v===scale)));
 if(save){if(preferenceOwner)savePersonalPreference('scale',scale);else try{localStorage.setItem(uiScaleKey,scale)}catch{}}
}
(function initUiScale(){
 let scale='1';try{scale=localStorage.getItem(uiScaleKey)||'1'}catch{}
 applyUiScale(scale);
 window.addEventListener('storage',e=>{if(e.key===uiScaleKey)applyUiScale(e.newValue||'1')});
})();
document.addEventListener('input',e=>{
 const slider=e.target.closest&&e.target.closest('[data-ui-scale-slider]');
 if(slider)applyUiScale(uiScaleOptions[Number(slider.value)]?.[0]||'1',true);
},true);
document.addEventListener('change',e=>{
 const slider=e.target.closest&&e.target.closest('[data-ui-scale-slider]');
 if(slider)applyUiScale(uiScaleOptions[Number(slider.value)]?.[0]||'1',true);
},true);
/* TEMA: sem botão flutuante (ele ficava por cima da barra inferior). O
 * controle vive no menu de perfil, aberto pelo avatar na navegação. */
function applyTheme(theme){const root=document.documentElement;const selected=['light','dark','black'].includes(theme)?theme:'light';root.dataset.theme=selected;const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=selected==='black'?'#000000':selected==='dark'?'#222326':'#ffffff';document.querySelectorAll('#profile-theme,#about-theme').forEach(label=>{label.textContent=selected==='light'?'☾ Tema azul-escuro':selected==='dark'?'◐ Tema preto':'☀ Tema claro'});}
/* Troca de tema como buraquinho negro/luz: a escuridão (ou a claridade)
 * nasce do botão lua/sol e toma a tela em círculo. View Transitions
 * quando disponível; sem ela, um círculo da cor do tema novo expande e
 * dissolve. Interrompível: tocar de novo corta a animação atual.
 * prefers-reduced-motion: troca simples, sem efeito. */
let themeRevealAnim=null,themeRevealTransition=null;
/* Atalhos da central de ferramentas: T = tema, M = menu (Perfil).
 * Nunca enquanto digita em campo de texto/busca. */
document.addEventListener('keydown',e=>{
 if(e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
 const t=e.target;
 if(t&&(t.tagName==='INPUT'||t.tagName==='TEXTAREA'||t.tagName==='SELECT'||t.isContentEditable))return;
 if(e.key==='t'||e.key==='T')toggleTheme(document.querySelector('#profile-theme')||document.querySelector('#profileBtn'));
 else if(e.key==='m'||e.key==='M')document.querySelector('#profileBtn')?.click();
});
function toggleTheme(originEl){
 const current=document.documentElement.dataset.theme||'light';const next=current==='dark'?'black':current==='black'?'light':'dark';
 const commit=()=>{applyTheme(next);if(preferenceOwner)savePersonalPreference('theme',next);else try{localStorage.setItem(themeKey,next)}catch(e){}};
 const reduced=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
 const rect=originEl&&originEl.getBoundingClientRect?originEl.getBoundingClientRect():null;
 if(reduced||!rect){commit();return}
 const x=rect.left+rect.width/2,y=rect.top+rect.height/2;
 const radius=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
 if(themeRevealTransition&&themeRevealTransition.skipTransition)try{themeRevealTransition.skipTransition()}catch(e){}
 if(themeRevealAnim)try{themeRevealAnim.cancel()}catch(e){}
 if(document.startViewTransition){
  const transition=document.startViewTransition(commit);
  themeRevealTransition=transition;
  transition.ready.then(()=>{
   themeRevealAnim=document.documentElement.animate(
    {clipPath:['circle(0px at '+x+'px '+y+'px)','circle('+radius+'px at '+x+'px '+y+'px)']},
    {duration:620,easing:'cubic-bezier(.22,1,.36,1)',pseudoElement:'::view-transition-new(root)'});
  }).catch(()=>{});
  transition.finished.finally(()=>{if(themeRevealTransition===transition)themeRevealTransition=null});
  return;
 }
 const veil=document.createElement('div');veil.className='theme-veil';
 veil.style.background=next==='black'?'#000000':next==='dark'?'#222326':'#f7f5ef';
 document.body.append(veil);
 themeRevealAnim=veil.animate(
  {clipPath:['circle(0px at '+x+'px '+y+'px)','circle('+radius+'px at '+x+'px '+y+'px)']},
  {duration:520,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});
 themeRevealAnim.onfinish=()=>{commit();const fade=veil.animate({opacity:[1,0]},{duration:180,easing:'ease-out',fill:'forwards'});fade.onfinish=()=>veil.remove()};
 themeRevealAnim.oncancel=()=>{veil.remove();commit()};
}
(function initTheme(){let saved='light';try{saved=localStorage.getItem(themeKey)||'light'}catch(e){}applyTheme(saved)})();

const state = { user: null, accountSwitch: null, brokerProfile: null, homes: [], photos: [], ownerProfiles: [], reservations: [], prices: [], page: 'imoveis', query: '', searchDraft: '', minBedrooms: '', minSuites: '', maxBeachDistance: '', mode: 'url', draft: null, message: '', offerIds: [], offerForm: null, viewMode: 'list', loading: false, loadError: null, statusFilter: 'todos', filterPanelOpen: false, sensitiveHomeId: null, reviewDismissals: [], pendingReviewCounts: {}, pendingReviews: [], offlineSnapshot: false, filters: { guests:'', bedrooms:'', suites:'', bathrooms:'', distance:'', bairro:'', type:'', owner:'', startDate:'', endDate:'', priceType:'', minPrice:'', maxPrice:'', amenities:[] }, filterDraft: { guests:'', bedrooms:'', suites:'', bathrooms:'', distance:'', bairro:'', type:'', owner:'', startDate:'', endDate:'', priceType:'', minPrice:'', maxPrice:'', amenities:[] } };
const isAdmin = () => String(state.user?.email||'').toLowerCase()==='andrebronca60@gmail.com';
const brokerAccessLevel = () => isAdmin() ? 'maximo' : (state.brokerProfile?.access_level || 'maximo');
const isMinimumBroker = () => !isAdmin() && brokerAccessLevel() === 'minimo';
const canViewOwnerData = () => isAdmin() || brokerAccessLevel() === 'maximo';
const canViewCalendar = () => isAdmin() || ['minimo','intermediario','maximo'].includes(brokerAccessLevel());
const initials = user => { const meta=user?.user_metadata||{}; const full=String(meta.full_name||meta.name||'').trim(); if(full){const bits=full.split(/\s+/);return (bits.length>1?bits[0][0]+bits[bits.length-1][0]:bits[0].slice(0,2)).toUpperCase()} return String(user?.email||'A').split('@')[0].slice(0,2).toUpperCase(); };
const date = d => d ? new Date(d+'T12:00:00').toLocaleDateString('pt-BR') : '—';
// Converte valores digitados no padrão brasileiro sem perder centavos.
const brlNumber = value => { const raw=String(value??'').trim().replace(/[^0-9,.-]/g,''); if(!raw)return 0; const normalized=raw.includes(',')?raw.replace(/\./g,'').replace(',','.'):raw; const number=Number(normalized); return Number.isFinite(number)?number:NaN; };
const brlFormat = value => Number(value||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:2});
const brlInputText = value => value===''||value===null||value===undefined?'':brlFormat(value);
const safe = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeHttpUrl = raw => {try{const u=new URL(String(raw||'').trim());return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}};
const brokerLinkSource = () => {
 /* Origem legível por corretor: link-corretor-<nome>-<8 hex da conta>.
  * André (andrebronca@gmail.com) e o admin (andrebronca60@gmail.com)
  * têm o mesmo nome público, então caem na mesma pasta "André" em
  * Acessos. O formato antigo (bi-corretor-<id>) não era reconhecido
  * pelo rastreamento e caía em "Outras origens". */
 const email=String(state.user?.email||'').toLowerCase();
 const name=['andrebronca@gmail.com','andrebronca60@gmail.com'].includes(email)
  ? 'andre-bronca'
  : String(state.brokerProfile?.display_name||state.user?.user_metadata?.full_name||'corretor')
     .normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
     .replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'')||'corretor';
 const suffix=String(state.user?.id||'').replace(/-/g,'').slice(0,8);
 return 'link-corretor-'+name+'-'+suffix;
};
const publicListingUrl = id => {
 const base=location.origin+'/imovel/'+encodeURIComponent(String(id||''));
 return base+'?corretor='+encodeURIComponent(state.user?.id||'')+'&utm_source='+encodeURIComponent(brokerLinkSource());
};
/* Vídeo do imóvel é só YouTube (Andre, 2026-12-18): o arquivo mora lá
 * e o anúncio incorpora. Sem link do YouTube, nenhuma opção de vídeo
 * aparece. Registro antigo de arquivo/Vimeo (legenda VIDEO sem ser
 * YouTube) fica no banco intocado, mas fora de exibição e fluxo. */
function videoEmbedUrl(raw){
 try{const u=new URL(String(raw||'').trim());if(!['https:','http:'].includes(u.protocol))return '';const host=u.hostname.toLowerCase().replace(/^www\./,'');
 if(host==='youtu.be'){const id=u.pathname.split('/').filter(Boolean)[0];return id?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id):''}
 if(['youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(host)){const id=u.searchParams.get('v')||u.pathname.match(/\/(?:embed|shorts|live)\/([^/?]+)/)?.[1];return id?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id):''}
 return '';
 }catch{return ''}
}
const mediaIsYouTube = media => Boolean(videoEmbedUrl(media?.url));
const mediaIsLegacyVideo = media => !mediaIsYouTube(media) && (/^video(?::|$)/i.test(String(media?.legenda||'')) || /\.(mp4|webm|mov|m4v)(?:$|\?)/i.test(String(media?.url||'')));
/* "É vídeo" = não é foto: YouTube ou registro antigo fora do fluxo. */
const mediaIsVideo = media => mediaIsYouTube(media) || mediaIsLegacyVideo(media);
const mediaPosterUrl = media => {
 const yt=videoEmbedUrl(media?.url).match(/youtube-nocookie\.com\/embed\/([^/?]+)/);
 return yt?'https://img.youtube.com/vi/'+yt[1]+'/hqdefault.jpg':'';
};
function mediaMarkup(media,index=0){
 const src=String(media?.kind||'').startsWith('new')?media.preview:media?.url||'';
 if(mediaIsYouTube(media))return '<iframe class="media-video-frame" src="'+safe(videoEmbedUrl(src))+'" title="Vídeo do imóvel '+(index+1)+'" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>';
 if(mediaIsLegacyVideo(media))return '';
 return '<img src="'+safe(src)+'" alt="Mídia '+(index+1)+'" loading="lazy" decoding="async">';
}
const toastEl=()=>{let t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.setAttribute('aria-live','polite');document.body.append(t)}t.classList.remove('ux-toast-out');return t};
const say = (s,bad=false) => { if(!bad && /^(?:.*?)(?:salv[oa]s?\b|conclu[ií]d[oa]s?\b|finalizad[oa]s?\b|copiad[oa]s?\b|atualizad[oa]s?\b)/i.test(s) && !/sem conex|offline|fila|não /i.test(s))celebrate(); const t=toastEl();t.textContent=s;t.classList.toggle('bad',bad);t.onclick=()=>{clearTimeout(say.t);uxClose(t)};clearTimeout(say.t);say.t=setTimeout(()=>uxClose(t),bad?3600:2200); };
/* Desfazer só onde o inverso é real (arquivar/desarquivar/dispensar):
 * o botão chama a operação contrária no banco; excluir não tem
 * desfazer e continua sem fingir que tem. */
const sayUndo=(s,onUndo)=>{const t=toastEl();t.classList.remove('bad');t.textContent='';const span=document.createElement('span');span.textContent=s;const btn=document.createElement('button');btn.type='button';btn.className='toast-undo';btn.textContent='Desfazer';btn.onclick=async()=>{clearTimeout(say.t);uxClose(t);biHaptic(10);await onUndo()};t.append(span,btn);clearTimeout(say.t);say.t=setTimeout(()=>uxClose(t),6000);biHaptic(10);};

/* ===== OFFLINE + TERMOS (2026-12-18, corrigido na mesma noite) =====
 * Snapshot por conta (IndexedDB) com TODOS os imóveis + até 5 fotos
 * cada, baixados e VERIFICADOS após o login online, independente de
 * termos aceitos. Boot local-first: sem rede (ou com token vencido)
 * abre a lista e qualquer anúncio do snapshot — internet só para
 * sincronizar. Edição offline enfileirada e idempotente: arquivar,
 * diária-base, campos do imóvel, preço do período, bloquear/liberar
 * datas, registrar/editar/excluir período e aprovar avaliação.
 * Conflito: servidor vence, com aviso. Foto nova exige internet. */
let offlinePending=0,syncingQueue=false,termsUploading=false;
let sessionValid=false; /* sessão de verdade (auth respondeu) vs snapshot local */
let manualLeave=false; /* logout/troca manual: só isso apaga snapshot */
let downloadingOffline=null,offlineCoversSignature='';
const requireOnline=what=>{if(isOnline())return true;say('Sem internet: '+what+' precisa de conexão. Quando ela voltar, tenta de novo.',true);return false;};
async function updatePendingCount(){
 offlinePending=state.user?await pendingCount(state.user.id):0;
 if(!isOnline()){if(state.user)showOfflinePill('offline',offlinePending);else showOfflinePill('hidden');}
 return offlinePending;
}
const deepNorm=v=>{
 if(Array.isArray(v))return v.map(deepNorm);
 if(v&&typeof v==='object'){const o={};for(const k of Object.keys(v).sort()){if(v[k]!==undefined)o[k]=deepNorm(v[k]);}return o;}
 return v===undefined?null:v;
};
const deepEqual=(a,b)=>JSON.stringify(deepNorm(a))===JSON.stringify(deepNorm(b));
/* Até 5 fotos por imóvel (capa primeiro) + poster de vídeo: é o que
 * fica salvo no aparelho para abrir QUALQUER anúncio offline. */
function offlinePhotosAndCovers(){
 const byHome=new Map();
 for(const f of state.photos){
  if(!f||String(f.id).startsWith('tmp-')||!/^https?:\/\//.test(String(f.url||'')))continue;
  if(!byHome.has(f.imovel_id))byHome.set(f.imovel_id,[]);
  byHome.get(f.imovel_id).push(f);
 }
 const photos=[],covers=[];
 for(const home of state.homes){
  const media=(byHome.get(home.id)||[]).slice()
   .sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0));
  const pics=media.filter(f=>!mediaIsVideo(f)).slice(0,5);
  photos.push(...pics);
  for(const f of pics)covers.push(String(f.url).split('#')[0]);
  const video=media.find(f=>mediaIsYouTube(f));
  const poster=video?mediaPosterUrl(video):'';
  if(poster)covers.push(poster);
 }
 return {photos,covers:[...new Set(covers)]};
}
async function snapshotNow(){
 if(!state.user)return false;
 /* NUNCA grava lista vazia por cima de snapshot bom: falha de auth/
  * refresh offline devolve vazio e era isso que apagava tudo. */
 if(!state.homes.length)return false;
 const {photos}=offlinePhotosAndCovers();
 const meta=state.user.user_metadata||{};
 const saved=await saveSnapshot(state.user.id,{
  user:{id:state.user.id,email:state.user.email||'',user_metadata:{full_name:meta.full_name||'',name:meta.name||'',termos_aceite:meta.termos_aceite||null}},
  homes:state.homes.filter(h=>h&&!String(h.id).startsWith('tmp-')),
  photos,reservations:state.reservations,prices:state.prices,
  brokerProfile:state.brokerProfile,ownerProfiles:state.ownerProfiles||[],
  reviewDismissals:state.reviewDismissals,
  pendingReviewCounts:state.pendingReviewCounts,pendingReviews:state.pendingReviews||[]
 });
 if(saved&&isOnline()&&sessionValid)downloadAllForOffline();
 return saved;
}
/* Download proativo e verificado de TODOS os anúncios (5 fotos cada)
 * logo após carregar online. Progresso discreto na pílula só se
 * demorar; no fim confirma quantos anúncios estão salvos. */
function downloadAllForOffline(){
 if(downloadingOffline)return downloadingOffline;
 if(!state.user||!isOnline()||!state.homes.length)return Promise.resolve(null);
 const accountId=state.user.id;
 const {covers}=offlinePhotosAndCovers();
 const signature=accountId+':'+state.homes.length+':'+covers.join('|');
 if(signature===offlineCoversSignature)return Promise.resolve(null);
 downloadingOffline=(async()=>{
  let pillShown=false;
  const pillTimer=setTimeout(()=>{pillShown=true;showOfflinePill('downloading',0,'baixando anúncios p/ offline…');},700);
  try{
   const result=await cacheCoversVerified(covers,(done,total)=>{
    if(pillShown)showOfflinePill('downloading',0,'baixando anúncios p/ offline · '+done+'/'+total+' fotos');
   });
   clearTimeout(pillTimer);
   if(state.user?.id!==accountId)return result;
   if(result.failed){
    showOfflinePill('ready',0,'offline quase pronto · '+result.failed+(result.failed===1?' foto não baixou':' fotos não baixaram'));
    say('Quase tudo salvo para offline, mas '+result.failed+(result.failed===1?' foto não baixou':' fotos não baixaram')+'. Tento de novo na próxima abertura com internet.',true);
   }else{
    offlineCoversSignature=signature;
    let firstTime=false;
    try{firstTime=localStorage.getItem('bi:offline-ready:'+accountId)!==signature;localStorage.setItem('bi:offline-ready:'+accountId,signature);}catch(e){}
    if(pillShown||firstTime)showOfflinePill('ready',0,'offline pronto · '+state.homes.length+(state.homes.length===1?' anúncio salvo':' anúncios salvos'));
    else if(!isOnline())updatePendingCount();
    else showOfflinePill('hidden');
   }
   return result;
  }catch(e){clearTimeout(pillTimer);return null;}
  finally{downloadingOffline=null;}
 })();
 return downloadingOffline;
}
function applySnapshot(snap){
 state.homes=snap.homes||[];state.photos=snap.photos||[];
 state.reservations=snap.reservations||[];state.prices=snap.prices||[];
 state.brokerProfile=snap.brokerProfile||state.brokerProfile;
 if(Array.isArray(snap.ownerProfiles)&&snap.ownerProfiles.length){state.ownerProfiles=snap.ownerProfiles;/* snapshot é só placeholder: NÃO marca carregado, senão contato cadastrado depois nunca aparece */}
 state.reviewDismissals=snap.reviewDismissals||[];
 state.pendingReviewCounts=snap.pendingReviewCounts||{};
 state.pendingReviews=snap.pendingReviews||[];
 state.offlineSnapshot=true;
}
/* Fila: voltar ao valor que o servidor já tinha cancela a pendência
 * em vez de enfileirar o inverso (id determinístico, nunca duplica). */
async function enqueueArchive(home,ativo){
 const existing=await getQueuedAction(state.user.id,'archive',home.id);
 const baseAtivo=existing?existing.baseAtivo:(home.ativo!==false);
 if(ativo===baseAtivo){if(existing)await removeQueuedAction(existing.id);return;}
 await enqueueAction({accountId:state.user.id,type:'archive',targetId:home.id,homeId:home.id,ativo,baseAtivo,label:home.apelido_privado||home.titulo||''});
}
async function enqueueBasePrice(home,value,current){
 const existing=await getQueuedAction(state.user.id,'base-price',home.id);
 const baseValor=existing?existing.baseValor:(current?Number(current.valor):null);
 if(baseValor!==null&&Number(value)===Number(baseValor)){if(existing)await removeQueuedAction(existing.id);return;}
 await enqueueAction({accountId:state.user.id,type:'base-price',targetId:home.id,homeId:home.id,valor:Number(value),baseValor,label:home.apelido_privado||home.titulo||''});
}
/* Edição dos campos do imóvel offline: guarda os campos novos e a
 * base (como estava no servidor) para detectar conflito campo a
 * campo na sincronização. Editar de novo mescla na mesma entrada. */
async function enqueueHomeEdit(home,fields){
 const existing=await getQueuedAction(state.user.id,'home-edit',home.id);
 const base=existing?existing.base:{};
 const merged=existing?{...existing.fields,...fields}:{...fields};
 for(const key of Object.keys(merged)){
  if(!(key in base))base[key]=home[key]===undefined?null:home[key];
 }
 const changed={};
 for(const key of Object.keys(merged)){
  if(!deepEqual(merged[key],base[key]))changed[key]=merged[key];
 }
 if(!Object.keys(changed).length){if(existing)await removeQueuedAction(existing.id);return;}
 await enqueueAction({accountId:state.user.id,type:'home-edit',targetId:home.id,homeId:home.id,fields:changed,base,label:home.apelido_privado||home.titulo||''});
}
const priceRowSignature=rows=>(rows||[]).map(r=>[r.id,r.tipo,r.data_inicio,r.data_fim,Number(r.valor)].join(':')).sort().join('|');
async function enqueueCalPrice(homeId,row,baseRows){
 await enqueueAction({accountId:state.user.id,type:'cal-price',targetId:homeId+':'+row.data_inicio+':'+row.data_fim,homeId,row,baseSignature:priceRowSignature(baseRows),label:''});
}
async function enqueueCalBlock(homeId,start,end,block,baseIds){
 await enqueueAction({accountId:state.user.id,type:'cal-block',targetId:homeId+':'+start+':'+end,homeId,start,end,block,baseIds:baseIds||[],label:''});
}
async function enqueueReservation(row,base,deleted){
 await enqueueAction({accountId:state.user.id,type:'reservation',targetId:row.id,homeId:row.imovel_id,row,base:base||null,deleted:Boolean(deleted),label:''});
}
/* Depois de carregar do servidor, reaplica a fila por cima da tela e
 * do snapshot: edição offline pendente nunca some da vista nem é
 * sobrescrita por um load antes da sincronização. */
function applyQueueOverlay(queue){
 for(const action of queue||[]){
  const home=state.homes.find(h=>h.id===action.homeId);
  if(action.type==='archive'&&home)home.ativo=action.ativo;
  else if(action.type==='home-edit'&&home)Object.assign(home,action.fields);
  else if(action.type==='base-price'){
   const current=state.prices.find(x=>x.imovel_id===action.homeId&&x.tipo==='diaria'&&!x.data_inicio&&!x.data_fim&&normalizeSearchText(x.nome_periodo)==='diaria base');
   if(current)current.valor=action.valor;
   else state.prices.push({id:'offline-base-'+action.homeId,imovel_id:action.homeId,user_id:action.accountId,tipo:'diaria',nome_periodo:'Diária base',data_inicio:null,data_fim:null,valor:action.valor,noites_minimas:1});
  }else if(action.type==='cal-price'&&action.row){
   state.prices=state.prices.filter(r=>!(r.imovel_id===action.homeId&&['diaria','pacote'].includes(r.tipo)&&r.data_inicio&&r.data_fim&&r.data_inicio<action.row.data_fim&&r.data_fim>action.row.data_inicio));
   state.prices.push({...action.row,id:'offline-calprice-'+action.targetId});
  }else if(action.type==='cal-block'){
   if(action.block){
    if(!state.reservations.some(r=>r.imovel_id===action.homeId&&r.status==='bloqueado'&&r.data_inicio===action.start&&r.data_fim===action.end))
     state.reservations.push({id:'offline-block-'+action.targetId,imovel_id:action.homeId,user_id:action.accountId,data_inicio:action.start,data_fim:action.end,status:'bloqueado'});
   }else{
    state.reservations=state.reservations.filter(r=>!(r.imovel_id===action.homeId&&r.status==='bloqueado'&&r.data_inicio<action.end&&r.data_fim>action.start));
   }
  }else if(action.type==='reservation'&&action.row){
   state.reservations=state.reservations.filter(r=>r.id!==action.row.id);
   if(!action.deleted)state.reservations.push({...action.row});
  }
 }
}
async function syncQueue(){
 if(syncingQueue||!state.user||!isOnline()||!sessionValid)return;
 const accountId=state.user.id;
 const queue=await listQueue(accountId);
 if(!queue.length){offlinePending=0;return;}
 syncingQueue=true;
 showOfflinePill('syncing',queue.length);
 let done=0,conflicts=0,kept=0;
 try{
  for(const action of queue){
   if(state.user?.id!==accountId){kept++;continue;} /* trocou de conta: fila dorme */
   try{
    if(action.type==='archive'){
     const cur=await db.from('mare_imoveis').select('ativo').eq('id',action.homeId).maybeSingle();
     if(cur.error)throw cur.error;
     if(!cur.data){conflicts++;await removeQueuedAction(action.id);continue;}
     if((cur.data.ativo!==false)!==action.ativo){
      const upd=await db.from('mare_imoveis').update({ativo:action.ativo}).eq('id',action.homeId);
      if(upd.error)throw upd.error;
     }
     done++;await removeQueuedAction(action.id);
    }else if(action.type==='home-edit'){
     const cur=await db.rpc('mare_get_imoveis_completos').eq('id',action.homeId).maybeSingle();
     if(cur.error)throw cur.error;
     if(!cur.data){conflicts++;await removeQueuedAction(action.id);continue;}
     const apply={},base=action.base||{};
     let fieldConflict=false;
     for(const key of Object.keys(action.fields||{})){
      const serverVal=cur.data[key]===undefined?null:cur.data[key];
      if(deepEqual(serverVal,action.fields[key]))continue; /* já está assim */
      if(key in base&&!deepEqual(serverVal,base[key])){fieldConflict=true;continue;} /* servidor mudou: ele vence */
      apply[key]=action.fields[key];
     }
     if(Object.keys(apply).length){
      const upd=await db.from('mare_imoveis').update({...apply,updated_at:new Date().toISOString()}).eq('id',action.homeId);
      if(upd.error)throw upd.error;
     }
     if(fieldConflict)conflicts++;else done++;
     await removeQueuedAction(action.id);
    }else if(action.type==='cal-price'){
     const rows=await db.from('mare_precos_imovel').select('*').eq('imovel_id',action.homeId).in('tipo',['diaria','pacote']).not('data_inicio','is',null).lt('data_inicio',action.row.data_fim).gt('data_fim',action.row.data_inicio);
     if(rows.error)throw rows.error;
     const already=(rows.data||[]).some(r=>r.tipo===action.row.tipo&&r.data_inicio===action.row.data_inicio&&r.data_fim===action.row.data_fim&&Number(r.valor)===Number(action.row.valor));
     if(already){done++;await removeQueuedAction(action.id);continue;}
     if(priceRowSignature(rows.data)!==action.baseSignature){conflicts++;await removeQueuedAction(action.id);continue;}
     const del=await db.from('mare_precos_imovel').delete().eq('imovel_id',action.homeId).in('tipo',['diaria','pacote']).not('data_inicio','is',null).lt('data_inicio',action.row.data_fim).gt('data_fim',action.row.data_inicio);
     if(del.error)throw del.error;
     const ins=await db.from('mare_precos_imovel').insert({...action.row,user_id:accountId});
     if(ins.error)throw ins.error;
     await stampPricesDatesUpdated(action.homeId);
     done++;await removeQueuedAction(action.id);
    }else if(action.type==='cal-block'){
     const rows=await db.from('mare_reservas').select('*').eq('imovel_id',action.homeId).lt('data_inicio',action.end).gt('data_fim',action.start);
     if(rows.error)throw rows.error;
     if(action.block){
      const exact=(rows.data||[]).some(r=>r.status==='bloqueado'&&r.data_inicio===action.start&&r.data_fim===action.end);
      const clash=(rows.data||[]).some(r=>['reservado','confirmado'].includes(r.status)&&!(action.baseIds||[]).includes(r.id));
      if(clash&&!exact){conflicts++;await removeQueuedAction(action.id);continue;}
      if(!exact){
       const ins=await db.from('mare_reservas').insert({imovel_id:action.homeId,user_id:accountId,data_inicio:action.start,data_fim:action.end,status:'bloqueado'});
       if(ins.error)throw ins.error;
      }
     }else{
      const del=await db.from('mare_reservas').delete().eq('imovel_id',action.homeId).eq('status','bloqueado').lt('data_inicio',action.end).gt('data_fim',action.start);
      if(del.error)throw del.error;
     }
     await stampPricesDatesUpdated(action.homeId);
     done++;await removeQueuedAction(action.id);
    }else if(action.type==='reservation'){
     if(action.deleted){
      const del=await db.from('mare_reservas').delete().eq('id',action.row.id);
      if(del.error)throw del.error;
     }else{
      const cur=await db.from('mare_reservas').select('*').eq('id',action.row.id).maybeSingle();
      if(cur.error)throw cur.error;
      const fields=['imovel_id','data_inicio','data_fim','status','cliente_nome','observacao'];
      const sameAs=row=>row&&fields.every(k=>deepEqual(row[k]??null,action.row[k]??null));
      if(sameAs(cur.data)){done++;await removeQueuedAction(action.id);continue;}
      if(cur.data&&action.base&&!fields.every(k=>deepEqual(cur.data[k]??null,action.base[k]??null))){conflicts++;await removeQueuedAction(action.id);continue;}
      const row={...action.row,user_id:accountId};
      const res=cur.data?await db.from('mare_reservas').update(row).eq('id',action.row.id):await db.from('mare_reservas').insert(row);
      if(res.error)throw res.error;
     }
     await stampPricesDatesUpdated(action.homeId);
     done++;await removeQueuedAction(action.id);
    }else if(action.type==='review'){
     try{
      await reviewsApi('/api/owner-profile?action=review-moderate',{method:'POST',body:JSON.stringify({id:action.reviewId,decision:action.decision})});
      done++;await removeQueuedAction(action.id);
     }catch(e){
      if(isNetworkError(e)||(e.status&&e.status>=500))throw e;
      conflicts++;await removeQueuedAction(action.id); /* já moderada no servidor: servidor vence */
     }
    }else if(action.type==='base-price'){
     const rows=await db.from('mare_precos_imovel').select('*').eq('imovel_id',action.homeId).eq('tipo','diaria').is('data_inicio',null).is('data_fim',null);
     if(rows.error)throw rows.error;
     const current=(rows.data||[]).find(x=>normalizeSearchText(x.nome_periodo)==='diaria base');
     if(current&&Number(current.valor)===Number(action.valor)){done++;await removeQueuedAction(action.id);continue;}
     if(current&&action.baseValor!==null&&Number(current.valor)!==Number(action.baseValor)){
      conflicts++;await removeQueuedAction(action.id);continue; /* servidor mudou depois: servidor vence */
     }
     const row={imovel_id:action.homeId,user_id:accountId,tipo:'diaria',nome_periodo:'Diária base',data_inicio:null,data_fim:null,valor:Number(action.valor),noites_minimas:1,observacao:'Estimativa inicial; valor revisável manualmente.'};
     const res=current?await db.from('mare_precos_imovel').update(row).eq('id',current.id):await db.from('mare_precos_imovel').insert(row);
     if(res.error)throw res.error;
     await stampPricesDatesUpdated(action.homeId);
     done++;await removeQueuedAction(action.id);
    }else{await removeQueuedAction(action.id);}
   }catch(e){
    kept++;
    if(isNetworkError(e))break; /* rede caiu de novo: o resto fica na fila */
   }
  }
 }finally{syncingQueue=false;}
 await updatePendingCount();
 if(done&&!conflicts)say('Conexão voltou — '+done+(done===1?' alteração sincronizada.':' alterações sincronizadas.'));
 if(conflicts)say('Sincronizado, mas '+conflicts+(conflicts===1?' alteração offline perdeu':' alterações offline perderam')+' para um valor mais novo do servidor, que foi mantido.',true);
 if(kept&&isOnline()&&!done&&!conflicts)say('Não consegui sincronizar agora — as alterações continuam guardadas e tento de novo quando der.',true);
 if(!offlinePending&&isOnline())showOfflinePill('synced');
 else if(!isOnline())showOfflinePill('offline',offlinePending);
 else showOfflinePill('hidden');
 if((done||conflicts)&&state.user?.id===accountId)await load();
}
/* Sair/trocar de conta MANUAL: apaga snapshot e capas da conta
 * anterior; com fila pendente pede confirmação (a fila fica
 * dormente). Falha de auth/refresh nunca passa por aqui. */
async function confirmLeaveAccount(verb){
 if(!state.user)return true;
 const accountId=state.user.id;
 const pending=await pendingCount(accountId);
 if(pending&&!confirm('Você tem '+pending+(pending===1?' alteração feita':' alterações feitas')+' offline ainda não sincronizada'+(pending===1?'':'s')+'. Ela'+(pending===1?' fica guardada':'s ficam guardadas')+' nesta conta e sincroniza'+(pending===1?'':'m')+' quando você entrar nela com internet. Quer '+verb+' mesmo assim?'))return false;
 manualLeave=true;
 await clearSnapshot(accountId);
 await clearCovers();
 rememberLastAccount(null);
 offlineCoversSignature='';
 return true;
}
async function doLogout(){
 if(!await confirmLeaveAccount('sair'))return false;
 accessVerifiedFor=null;
 try{sessionStorage.removeItem(ACCOUNT_SWITCH_FLAG)}catch{}
 try{await db.auth.signOut();}catch(e){}
 /* Sem rede o signOut pode não disparar o evento: sai na mão mesmo
  * assim (o snapshot já foi limpo acima, com confirmação). */
 if(state.user){state.user=null;sessionValid=false;state.homes=[];state.photos=[];login();}
 return true;
}
/* TERMOS v1: modal bloqueante no 1º login de cada conta. Aceite em
 * user_metadata.termos_aceite (sem migration); sem rede, guarda local
 * e sobe depois. Quem aceitou não vê de novo. */
const TERMOS_VERSAO=1;
const TERMOS_TEXTO_HTML=`<p>O BancoImob é uma ferramenta interna de trabalho da equipe de corretagem de André Bronca, para cuidar de imóveis de temporada, preços, datas, proprietários, clientes e contratos. Ao usar, você concorda com o seguinte:</p>
<h3>Uso interno da equipe</h3><p>O acesso é pessoal e só para quem foi autorizado. Não compartilhe seu login, sua senha nem o acesso à sua conta com ninguém, nem deixe outra pessoa usar o sistema no seu nome.</p>
<h3>Dados de clientes e proprietários</h3><p>Você vai ver dados pessoais de clientes e proprietários (nomes, telefones, datas e valores). Trate tudo sob sigilo e conforme a LGPD: use só para o atendimento e a locação, não copie, não divulgue, não envie para fora da equipe e não use para nenhum outro fim.</p>
<h3>Registro de atividade</h3><p>O sistema registra a atividade das contas (acessos e ações feitas aqui dentro), para segurança e conferência do trabalho da equipe.</p>
<h3>Bot de WhatsApp</h3><p>O atendimento automático pelo WhatsApp responde em nome do corretor dono do lead, como se fosse ele. Por isso, só ative o bot para leads que você está atendendo, acompanhe as conversas e assuma o atendimento quando precisar. O que o bot enviar na sua conta é responsabilidade sua.</p>
<h3>Sua responsabilidade</h3><p>Você responde pelo que aprova, altera e envia aqui dentro: preços, datas, avaliações aprovadas, mensagens e contratos. Confira antes de confirmar. Preços e disponibilidade exibidos são referência de trabalho e podem mudar; reserva só vale depois de confirmada com o proprietário e, quando for o caso, com contrato assinado.</p>
<h3>Conta pode ser desativada</h3><p>Se estes termos forem descumpridos, ou quando o vínculo com a equipe terminar, a conta pode ser desativada e o acesso encerrado.</p>
<p>Última atualização: 18/12/2026 · versão 1.</p>`;
const termosLocalKey=id=>'bi:termos-aceite:'+id;
function termosAceito(user){
 if(!user)return true;
 const meta=user.user_metadata?.termos_aceite;
 if(meta&&Number(meta.versao)>=TERMOS_VERSAO)return true;
 try{const local=JSON.parse(localStorage.getItem(termosLocalKey(user.id))||'null');return Boolean(local&&Number(local.versao)>=TERMOS_VERSAO);}catch(e){return false;}
}
async function uploadTermosAceite(){
 const user=state.user;
 if(!user||termsUploading||!isOnline())return;
 const meta=user.user_metadata?.termos_aceite;
 if(meta&&Number(meta.versao)>=TERMOS_VERSAO)return;
 let local=null;
 try{local=JSON.parse(localStorage.getItem(termosLocalKey(user.id))||'null');}catch(e){}
 if(!local||Number(local.versao)<TERMOS_VERSAO)return;
 termsUploading=true;
 try{
  const {data,error}=await db.auth.updateUser({data:{termos_aceite:local}});
  if(!error&&data?.user&&state.user?.id===user.id)state.user=data.user;
 }catch(e){/* fica o fallback local e sobe na próxima */}
 termsUploading=false;
}
function showTermsModal(){
 if(document.querySelector('.terms-backdrop'))return;
 const overlay=document.createElement('div');
 overlay.className='backdrop terms-backdrop';
 overlay.innerHTML='<section class="modal terms-modal" role="dialog" aria-modal="true" aria-labelledby="termsTitle">'
  +'<div class="modal-head"><div><small class="kicker">ANTES DE COMEÇAR</small><h2 id="termsTitle">Termos de uso</h2></div></div>'
  +'<p class="field-help">Para usar o BancoImob, leia e aceite os termos. É uma vez só por conta.</p>'
  +'<details class="terms-details"><summary>Ler os termos completos</summary><div class="terms-text">'+TERMOS_TEXTO_HTML+'</div></details>'
  +'<label class="terms-check"><input type="checkbox" id="terms-accept-check"> Declaro que li e concordo com os termos de uso</label>'
  +'<div class="actions terms-actions"><button type="button" class="btn secondary" data-terms-leave>Sair desta conta</button>'
  +'<button type="button" class="btn primary" data-terms-accept disabled>Aceitar e continuar</button></div></section>';
 document.body.append(overlay);
 overlay.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();}},true);
 const check=overlay.querySelector('#terms-accept-check');
 const acceptBtn=overlay.querySelector('[data-terms-accept]');
 check.onchange=()=>{acceptBtn.disabled=!check.checked;};
 acceptBtn.onclick=async()=>{
  if(!check.checked||!state.user)return;
  const aceite={versao:TERMOS_VERSAO,aceito_em:new Date().toISOString()};
  try{localStorage.setItem(termosLocalKey(state.user.id),JSON.stringify(aceite));}catch(e){}
  uxSetBusy(acceptBtn,true,'Salvando…');
  if(isOnline()){
   try{
    const {data,error}=await db.auth.updateUser({data:{termos_aceite:aceite}});
    if(!error&&data?.user)state.user=data.user;
   }catch(e){/* fallback local sobe depois */}
  }
  overlay.remove();
  load();
 };
 overlay.querySelector('[data-terms-leave]').onclick=async()=>{
  if(await doLogout())overlay.remove();
 };
 try{check.focus({preventScroll:true});}catch(e){}
}
function showFirstUseExperience(force=false){
 if(!state.user||document.querySelector('.fux-backdrop'))return;
 const key='bi:first-use:v3:'+state.user.id;
 try{if(!force&&localStorage.getItem(key)==='done')return}catch{}
 const steps=[
  {selectors:['.fab-new[data-new-home]','button[data-new-home]'],kicker:'CADASTRAR',title:'Adicionar um imóvel',body:'Use este botão para cadastrar um novo imóvel e incluir as informações e fotos do anúncio.'},
  {selectors:['#search'],kicker:'LOCALIZAR',title:'Buscar imóveis',body:'Digite nome, apelido ou bairro para encontrar rapidamente um imóvel do catálogo.'},
  {selectors:['.rental-filter-panel > summary','#open-filters'],multiple:true,kicker:'REFINAR',title:'Filtrar a pesquisa',body:'Use o botão flutuante para abrir os filtros e combine datas, capacidade, quartos, localização e orçamento.'},
  {selectors:['[data-home-card] .cover.public-open','[data-home-card] .public-open-title'],kicker:'ACESSAR',title:'Abrir um imóvel',body:'Toque na foto ou no título destacado para abrir o anúncio e consultar os detalhes do imóvel.'},
  {selectors:['.bottom-nav button[data-page="acessos"]'],kicker:'ACOMPANHAR',title:'Ver quem acessou',body:'Toque em Acessos para acompanhar quem visitou seus anúncios e consultar a atividade dos visitantes.'}
 ];
 const isVisible=el=>{
  if(!el||!el.isConnected||el.closest('[hidden]'))return false;
  const cs=getComputedStyle(el),r=el.getBoundingClientRect();
  return cs.display!=='none'&&cs.visibility!=='hidden'&&Number(cs.opacity)>0&&r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;
 };
 const findTargets=step=>{
  const found=[];
  for(const selector of step.selectors){
   const candidates=[...document.querySelectorAll(selector)].filter(isVisible);
   if(candidates.length){
    if(step.multiple)found.push(candidates[0]);
    else return [candidates[0]];
   }
  }
  return found;
 };
 let index=0,targets=[],highlighted=[];
 const clearHighlights=()=>{for(const item of highlighted){for(const [prop,value,priority] of item.styles){if(value)item.el.style.setProperty(prop,value,priority);else item.el.style.removeProperty(prop)}}highlighted=[]};
 const overlay=document.createElement('div');
 overlay.className='fux-backdrop';
 overlay.style.cssText='position:fixed!important;inset:0!important;z-index:10000!important;background:transparent!important;pointer-events:none!important;';
 const spotlight=document.createElement('div');
 spotlight.className='fux-spotlight';
 spotlight.style.cssText='position:fixed!important;inset:0!important;z-index:0!important;pointer-events:none!important;background:rgba(0,0,0,.72)!important;-webkit-backdrop-filter:blur(4px)!important;backdrop-filter:blur(4px)!important;-webkit-mask-repeat:no-repeat!important;mask-repeat:no-repeat!important;-webkit-mask-size:100% 100%!important;mask-size:100% 100%!important;';
 const focusLayer=document.createElement('div');
 focusLayer.style.cssText='position:fixed!important;inset:0!important;z-index:10002!important;pointer-events:none!important;';
 const panel=document.createElement('section');
 panel.className='fux-guide';
 panel.style.cssText='position:fixed!important;z-index:10003!important;pointer-events:auto!important;width:min(340px,calc(100vw - 32px))!important;padding:17px 18px 15px!important;background:#151515!important;color:#f3ead8!important;border:1px solid #75664c!important;border-radius:14px!important;box-shadow:0 14px 48px rgba(0,0,0,.48)!important;';
 panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','fux-title');
 let placeCurrent=()=>{};
 const onViewportChange=()=>requestAnimationFrame(()=>placeCurrent());
 const finish=()=>{
  window.removeEventListener('resize',onViewportChange);
  window.removeEventListener('scroll',onViewportChange);
  if(window.visualViewport){
   window.visualViewport.removeEventListener('resize',onViewportChange);
   window.visualViewport.removeEventListener('scroll',onViewportChange);
  }
  try{localStorage.setItem(key,'done')}catch{}
  clearHighlights();
  overlay.remove();
 };
 const place=()=>{
  clearHighlights();
  if(!targets.length){spotlight.style.display='none';focusLayer.replaceChildren();panel.style.left='16px';panel.style.top='50%';panel.style.transform='translateY(-50%)';return}
  spotlight.style.display='';
  panel.style.transform='';
  focusLayer.replaceChildren();
  const w=Math.max(1,window.innerWidth),h=Math.max(1,window.innerHeight);
  const rects=targets.map(el=>({el,r:el.getBoundingClientRect(),cs:getComputedStyle(el)})).filter(x=>x.r.width>0&&x.r.height>0);
  if(!rects.length){spotlight.style.display='none';return}
  const holes=rects.map(({el,r,cs})=>{
   const pad=5,x=Math.max(0,r.left-pad),y=Math.max(0,r.top-pad);
   const width=Math.min(w-x,r.width+pad*2),height=Math.min(h-y,r.height+pad*2);
   const cornerValue=(value,axis)=>{
    const n=parseFloat(value)||0;
    return Math.max(0,Math.min((value||'').includes('%')?n*(axis==='x'?r.width:r.height)/100:n,width/2,height/2)+pad);
   };
   const sourceCorners=[
    cs.borderTopLeftRadius,cs.borderTopRightRadius,
    cs.borderBottomRightRadius,cs.borderBottomLeftRadius
   ];
   const radii=sourceCorners.map(value=>{
    const parts=String(value||'0px').trim().split(/\s+/);
    return [cornerValue(parts[0],'x'),cornerValue(parts[1]||parts[0],'y')];
   });
   const [tl,tr,br,bl]=radii;
   const original=['outline','outline-offset'].map(prop=>[prop,el.style.getPropertyValue(prop),el.style.getPropertyPriority(prop)]);
   highlighted.push({el,styles:original});
   el.style.setProperty('outline','2px solid #d8c49d','important');
   el.style.setProperty('outline-offset','3px','important');
   const right=x+width,bottom=y+height;
   const path='M '+(x+tl[0])+' '+y+
    ' H '+(right-tr[0])+' Q '+right+' '+y+' '+right+' '+(y+tr[1])+
    ' V '+(bottom-br[1])+' Q '+right+' '+bottom+' '+(right-br[0])+' '+bottom+
    ' H '+(x+bl[0])+' Q '+x+' '+bottom+' '+x+' '+(bottom-bl[1])+
    ' V '+(y+tl[1])+' Q '+x+' '+y+' '+(x+tl[0])+' '+y+' Z';
   return '<path d="'+path+'" fill="black"/>';
  }).join('');
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'"><defs><mask id="cut"><rect width="100%" height="100%" fill="white"/>'+holes+'</mask></defs><rect width="100%" height="100%" fill="white" mask="url(#cut)"/></svg>';
  const mask='url("data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)+'")';
  spotlight.style.webkitMaskImage=mask;spotlight.style.maskImage=mask;
  const r=rects[0].r;
  const width=Math.min(340,innerWidth-32),left=Math.max(16,Math.min(innerWidth-width-16,r.left+r.width/2-width/2));
  const panelHeight=panel.getBoundingClientRect().height||190,gap=14;
  const below=r.bottom+gap,above=r.top-panelHeight-gap;
  const top=below+panelHeight<=innerHeight-12?below:above>=12?above:Math.max(12,Math.min(innerHeight-panelHeight-12,below));
  panel.style.left=left+'px';panel.style.top=top+'px';
 };
 placeCurrent=place;
 const render=()=>{
  if(index>=steps.length){finish();return}
  const step=steps[index];
  targets=findTargets(step);
  if(targets.length===1)targets[0].scrollIntoView({behavior:'auto',block:'center',inline:'nearest'});
  panel.innerHTML='<small class="fux-kicker">'+step.kicker+'</small><span class="fux-count">'+(index+1)+' de '+steps.length+'</span><h2 id="fux-title">'+step.title+'</h2><p>'+step.body+'</p><div class="fux-actions"><button type="button" class="fux-skip" data-fux-skip>Pular</button><button type="button" class="fux-next" data-fux-next>'+(index===steps.length-1?'Concluir':'Próximo →')+'</button></div>';
  overlay.replaceChildren(spotlight,focusLayer,panel);
  let attempts=0;
  const placeWhenReady=()=>{
   if(!targets.length&&attempts++<8){targets=findTargets(step);requestAnimationFrame(placeWhenReady);return}
   place();
  };
  requestAnimationFrame(placeWhenReady);
  panel.querySelector('[data-fux-skip]').onclick=finish;
  panel.querySelector('[data-fux-next]').onclick=()=>{index++;render()};
 };
 window.addEventListener('resize',onViewportChange,{passive:true});
 window.addEventListener('scroll',onViewportChange,{passive:true});
 if(window.visualViewport){
  window.visualViewport.addEventListener('resize',onViewportChange,{passive:true});
  window.visualViewport.addEventListener('scroll',onViewportChange,{passive:true});
 }
 document.body.append(overlay);render();
}
function startDynamicTutorial(){
 if(!state.user)return;
 state.page='imoveis';settingsSection='inicio';
 try{localStorage.removeItem('bi:first-use:v3:'+state.user.id)}catch{}
 shell();
 requestAnimationFrame(()=>requestAnimationFrame(()=>showFirstUseExperience(true)));
}
function gateTerms(){
 if(!state.user)return false;
 /* Conta acessada pelo admin: não aceitar termos em nome de outra pessoa. */
 try{if(sessionStorage.getItem(ACCOUNT_SWITCH_FLAG)===state.user.id)return false;}catch(e){}
 if(termosAceito(state.user)){uploadTermosAceite();showFirstUseExperience();return false;}
 showTermsModal();
 return true;
}
/* Leva UX: pulso de confirmação, ícone que desfoca antes de trocar,
 * origem do modal a partir do cartão tocado e scrim dos menus. */
const uxPulse=el=>{if(!el)return;el.classList.remove('ux-confirm');void el.offsetWidth;el.classList.add('ux-confirm');setTimeout(()=>el.classList.remove('ux-confirm'),260)};
const uxIconSwap=(el,tempText)=>{if(!el||el.dataset.uxBusy)return;el.dataset.uxBusy='1';const original=el.textContent;el.classList.add('ux-icon-swap','ux-blur');setTimeout(()=>{el.textContent=tempText;el.classList.remove('ux-blur');setTimeout(()=>{el.classList.add('ux-blur');setTimeout(()=>{el.textContent=original;el.classList.remove('ux-blur');delete el.dataset.uxBusy},140)},1600)},140)};
/* Squash and stretch dos toggles: ao trocar de lado/opção o controle
 * estica na direção da troca, amassa um pouco e assenta com spring.
 * WAAPI: tocar de novo no meio cancela a animação anterior e recomeça
 * do estado atual, sem salto. Reduced-motion: nada anima. */
const uxReducedMotion=()=>!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
/* ===== Motion (Emil primário, Jakub secundário) =====
 * Saída sutil e interrompível de overlay/toast/cartão: WAAPI 160ms,
 * opacity+translateY(4px)+blur(2px), sem bounce; reduced-motion ou
 * segundo toque fecha na hora. Quem chama passa done p/ limpeza
 * (revogar URL etc.) — roda depois da saída, uma vez só. */
const uxClose=(el,done)=>{if(!el||el.dataset.uxClosing)return;el.dataset.uxClosing='1';const finish=()=>{el.remove();if(done)done()};if(uxReducedMotion()||!el.animate||!el.isConnected){finish();return}el.classList.add('ux-closing');el.style.pointerEvents='none';const anim=el.animate([{opacity:1,transform:'translateY(0) scale(1)',filter:'blur(0)'},{opacity:0,transform:'translateY(4px) scale(.99)',filter:'blur(2px)'}],{duration:160,easing:'cubic-bezier(.5,0,.75,0)',fill:'forwards'});anim.onfinish=finish;setTimeout(()=>{if(el.isConnected)finish()},220)};
/* Botão async padronizado: trava duplo clique, spinner + aria-busy,
 * restaura o rótulo original. Sem inventar percentual. */
const uxSetBusy=(btn,busy,label)=>{if(!btn)return;if(busy){if(btn.dataset.uxBusyBtn)return;btn.dataset.uxBusyBtn='1';btn._uxOrigHtml=btn.innerHTML;btn.disabled=true;btn.setAttribute('aria-busy','true');btn.innerHTML='<span class="ux-spinner" aria-hidden="true"></span>'+(label||btn.textContent.trim())}else{delete btn.dataset.uxBusyBtn;uxSetBusy(btn,false);btn.removeAttribute('aria-busy');if(btn._uxOrigHtml!=null){btn.innerHTML=btn._uxOrigHtml;btn._uxOrigHtml=null}}};
/* Barra de progresso do topo: indeterminada e honesta — só aparece
 * enquanto há fetch de verdade (load, Acessos, perfil, proprietários). */
let uxProgressCount=0;
const uxProgressStart=()=>{uxProgressCount++;let bar=document.querySelector('.ux-nav-progress');if(!bar){bar=document.createElement('div');bar.className='ux-nav-progress';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','Carregando');bar.innerHTML='<i></i>';document.body.append(bar)}bar.classList.add('is-on')};
const uxProgressStop=()=>{uxProgressCount=Math.max(0,uxProgressCount-1);if(!uxProgressCount){const bar=document.querySelector('.ux-nav-progress');if(bar)bar.classList.remove('is-on')}};

/* ===== Calendário focal + modal focal + datas (2026-12-18) =====
 * Um calendário grande reutilizável (período do filtro de situação e
 * todo input[type=date]), modal focal em TODOS os backdrops via
 * MutationObserver e deslize horizontal de mês sem brigar com a
 * rolagem vertical (touch-action:pan-y no CSS). Identidade intacta:
 * creme/navy/dourado via --theme-*. */
const localTodayIso=()=>{const n=new Date();return n.getFullYear()+'-'+String(n.getMonth()+1).padStart(2,'0')+'-'+String(n.getDate()).padStart(2,'0')};
const isoDayLabel=iso=>iso?new Date(iso+'T12:00:00').toLocaleDateString('pt-BR',{day:'numeric',month:'short',year:'numeric'}):'—';
/* Seleção de período (pura, testável): 1º toque = início, 2º toque
 * depois = fim; tocar no início de novo limpa; tocar antes recomeça;
 * com período fechado, o próximo toque recomeça. */
function nextRangeSelection(sel,day){
 const start=sel&&sel.start,end=sel&&sel.end;
 if(!start||(start&&end))return{start:day,end:null};
 if(day>start)return{start,end:day};
 if(day===start)return{start:null,end:null};
 return{start:day,end:null};
}
/* Deslize horizontal troca o mês; vertical continua rolando a página
 * (touch-action:pan-y). O clique que nasce do deslize é engolido em
 * captura para não selecionar o dia sob o dedo. */
function attachMonthSwipe(el,onPrev,onNext){
 if(!el||el._monthSwipe)return;el._monthSwipe=true;
 let sx=0,sy=0,pid=null;
 el.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse'&&e.button!==0)return;sx=e.clientX;sy=e.clientY;pid=e.pointerId},{passive:true});
 el.addEventListener('pointerup',e=>{
  if(pid!==e.pointerId)return;pid=null;
  const dx=e.clientX-sx,dy=e.clientY-sy;
  if(Math.abs(dx)>=48&&Math.abs(dx)>Math.abs(dy)*1.4){
   el._swipeSuppressUntil=Date.now()+450;
   if(dx<0)onNext();else onPrev();
  }
 },{passive:true});
 el.addEventListener('pointercancel',()=>{pid=null},{passive:true});
 el.addEventListener('click',e=>{
  if(el._swipeSuppressUntil&&Date.now()<el._swipeSuppressUntil){e.preventDefault();e.stopPropagation();el._swipeSuppressUntil=0}
 },true);
}
let focalCalOpen=false;
function openFocalCalendar(opts={}){
 if(focalCalOpen)return;
 focalCalOpen=true;
 const mode=opts.mode==='range'?'range':'single';
 const confirmMode=Boolean(opts.confirm);
 const startLabel=opts.startLabel||'Início',endLabel=opts.endLabel||'Fim';
 let sel={start:opts.initialStart||null,end:opts.initialEnd||null};
 if(mode==='single')sel={start:opts.initialStart||null,end:null};
 if(sel.start&&sel.end&&sel.end<=sel.start)sel.end=null;
 const baseIso=sel.start||sel.end||localTodayIso();
 let month=new Date(Number(baseIso.slice(0,4)),Number(baseIso.slice(5,7))-1,1);
 const overlay=document.createElement('div');overlay.className='backdrop focal-cal-backdrop';
 if(opts.opener)overlay._focalOpener=opts.opener;
 overlay.innerHTML='<section class="modal focal-cal" role="dialog" aria-modal="true" tabindex="-1" aria-label="'+safe(opts.title||'Escolher data')+'">'
  +'<div class="modal-head"><div><small class="kicker">'+safe(opts.kicker||'CALENDÁRIO')+'</small><h2>'+safe(opts.title||(mode==='range'?'Escolha o período':'Escolha a data'))+'</h2>'
  +(opts.subtitle?'<p class="field-help">'+safe(opts.subtitle)+'</p>':'')
  +'</div><button type="button" data-close aria-label="Fechar">×</button></div>'
  +'<p class="focal-cal-summary" role="status"></p>'
  +'<div class="focal-cal-month"><button type="button" data-focal-prev aria-label="Mês anterior">‹</button><b></b><button type="button" data-focal-next aria-label="Próximo mês">›</button></div>'
  +'<div class="focal-cal-grid" role="group" aria-label="Dias do mês"></div>'
  +'<div class="reservation-legend focal-cal-legend"><span><i class="free"></i>Livre</span><span><i class="today-dot"></i>Hoje</span>'
  +(mode==='range'?'<span><i class="cal-sel"></i>'+safe(startLabel)+' / '+safe(endLabel)+'</span><span><i class="range-dot"></i>Período</span>':'<span><i class="cal-sel"></i>Selecionado</span>')
  +'</div>'
  +'<div class="actions focal-cal-actions">'
  +(opts.allowClear?'<button type="button" class="btn secondary" data-focal-clear>Limpar</button>':'')
  +'<button type="button" class="btn secondary" data-focal-cancel>Cancelar</button>'
  +(confirmMode?'<button type="button" class="btn primary" data-focal-confirm>'+safe(opts.confirmLabel||'Confirmar')+'</button>':'')
  +'</div></section>';
 document.body.append(overlay);
 const grid=overlay.querySelector('.focal-cal-grid');
 const summary=overlay.querySelector('.focal-cal-summary');
 const monthTitle=overlay.querySelector('.focal-cal-month b');
 const confirmBtn=overlay.querySelector('[data-focal-confirm]');
 let closed=false;
 const close=()=>{if(closed)return;closed=true;focalCalOpen=false;uxClose(overlay)};
 const finish=(start,end)=>{const cb=opts.onConfirm;close();if(cb)cb(start,end)};
 const paint=()=>{
  const today=localTodayIso();
  grid.querySelectorAll('[data-focal-day]').forEach(btn=>{
   const key=btn.dataset.focalDay;
   const isStart=sel.start===key,isEnd=sel.end===key;
   const inRange=Boolean(sel.start&&sel.end&&key>sel.start&&key<sel.end);
   btn.classList.toggle('is-start',isStart);
   btn.classList.toggle('is-end',isEnd);
   btn.classList.toggle('is-in-range',inRange);
   btn.classList.toggle('is-today',key===today);
   btn.setAttribute('aria-pressed',String(isStart||isEnd));
   const small=btn.querySelector('small');
   if(small)small.textContent=isStart?(mode==='range'?startLabel:'Selecionado'):isEnd?endLabel:key===today?'hoje':'Livre';
  });
  summary.textContent=mode==='range'
   ?startLabel+': '+isoDayLabel(sel.start)+'  ·  '+endLabel+': '+isoDayLabel(sel.end)+(sel.start&&!sel.end?'  ·  toque no dia de '+endLabel.toLowerCase():'')
   :'Data: '+isoDayLabel(sel.start);
  if(confirmBtn)confirmBtn.disabled=!(sel.start&&sel.end&&sel.end>sel.start);
 };
 const renderMonth=()=>{
  const year=month.getFullYear(),mo=month.getMonth(),offset=new Date(year,mo,1).getDay(),days=new Date(year,mo+1,0).getDate(),today=localTodayIso();
  monthTitle.textContent=month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'});
  let html=['D','S','T','Q','Q','S','S'].map(x=>'<b aria-hidden="true">'+x+'</b>').join('');
  for(let i=0;i<offset;i++)html+='<span class="focal-cal-day empty" aria-hidden="true"></span>';
  for(let day=1;day<=days;day++){
   const key=year+'-'+String(mo+1).padStart(2,'0')+'-'+String(day).padStart(2,'0');
   const full=new Date(year,mo,day).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});
   html+='<button type="button" class="focal-cal-day'+(key<today?' is-past':'')+'" data-focal-day="'+key+'" aria-pressed="false" aria-label="'+safe(full+(key===today?' (hoje)':''))+'"><b>'+day+'</b><small>'+(key===today?'hoje':'Livre')+'</small></button>';
  }
  grid.innerHTML=html;
  grid.querySelectorAll('[data-focal-day]').forEach(btn=>btn.onclick=()=>{
   const day=btn.dataset.focalDay;
   if(mode==='single'){sel={start:day,end:null};paint();finish(day,null);return}
   sel=nextRangeSelection(sel,day);paint();
   if(!confirmMode&&sel.start&&sel.end)finish(sel.start,sel.end);
  });
  paint();
 };
 overlay.querySelector('[data-focal-prev]').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);renderMonth()};
 overlay.querySelector('[data-focal-next]').onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);renderMonth()};
 attachMonthSwipe(grid,
  ()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);renderMonth()},
  ()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);renderMonth()});
 overlay.querySelector('[data-close]').onclick=close;
 overlay.querySelector('[data-focal-cancel]').onclick=close;
 overlay.onclick=e=>{if(e.target===overlay)close()};
 const clearBtn=overlay.querySelector('[data-focal-clear]');
 if(clearBtn)clearBtn.onclick=()=>{const cb=opts.onClear;close();if(cb)cb()};
 if(confirmBtn)confirmBtn.onclick=()=>{if(sel.start&&sel.end&&sel.end>sel.start)finish(sel.start,sel.end)};
 renderMonth();
}
/* Modal focal em TODOS os backdrops: blur+escurecimento (CSS),
 * entrada fade+translate/scale interrompível (CSS/WAAPI do uxClose),
 * tocar fora fecha pelo fechar da própria tela, Esc só o do topo,
 * trava de rolagem contada 0→1/1→0 e foco no modal (sem teclado)
 * voltando a quem abriu. */
function installFocalModals(){
 if(window.__biFocalModals)return;window.__biFocalModals=true;
 const SEL='.backdrop,.crop-backdrop,.room-backdrop';
 const counted=new WeakSet(),openers=new WeakMap();
 let openCount=0,lastOpener=null,savedOverflow='';
 const lock=()=>{if(openCount===1){savedOverflow=document.body.style.overflow;document.body.style.overflow='hidden';document.documentElement.classList.add('bi-modal-open')}};
 const unlock=()=>{if(openCount===0){document.body.style.overflow=savedOverflow;document.documentElement.classList.remove('bi-modal-open')}};
 document.addEventListener('pointerdown',e=>{
  const el=e.target.closest&&e.target.closest('button,a,[tabindex],input,select,textarea');
  if(el&&!el.closest(SEL))lastOpener=el;
 },{passive:true,capture:true});
 const closeTop=()=>{
  const layers=[...document.querySelectorAll(SEL)],top=layers[layers.length-1];
  if(!top)return false;
  if(top.classList.contains('terms-backdrop'))return true; /* termos: bloqueante, Esc não fecha */
  const btn=top.querySelector('[data-close],[data-cd-close],[data-crop-close],[data-room-close],[data-res-close],[data-sheet-close],[data-team-modal-close]');
  if(btn)btn.click();else uxClose(top);
  return true;
 };
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&document.querySelector(SEL)){e.preventDefault();e.stopPropagation();closeTop()}
 },true);
 const enhance=node=>{
  if(counted.has(node))return;counted.add(node);openCount++;lock();
  node.classList.add('focal-modal');
  const opener=node._focalOpener||((document.activeElement&&document.activeElement!==document.body&&!node.contains(document.activeElement))?document.activeElement:lastOpener);
  if(opener)openers.set(node,opener);
  if(!node._focalOutside){
   node._focalOutside=true;
   node.addEventListener('click',e=>{
    if(e.target!==node||node.classList.contains('terms-backdrop'))return; /* termos: tocar fora não fecha */
    if(node.onclick)return; /* a própria tela já fecha (respeita confirmações) */
    const btn=node.querySelector('[data-close],[data-cd-close],[data-crop-close],[data-room-close],[data-res-close],[data-sheet-close],[data-team-modal-close]');
    if(btn)btn.click();else uxClose(node);
   });
  }
  /* Alça real de arraste: pointer capture evita o navegador tomar o gesto
   * como scroll antes de o painel conseguir fechar. */
  if(!node._focalSwipeBound&&!node.classList.contains('terms-backdrop')){
   node._focalSwipeBound=true;
   const p=node.querySelector(':scope > section,:scope > div')||node;
   if(!p.querySelector(':scope > .focal-drag-handle')){
    const handle=document.createElement('div');handle.className='focal-drag-handle';handle.setAttribute('aria-hidden','true');p.insertBefore(handle,p.firstChild);
   }
   const handle=p.querySelector(':scope > .focal-drag-handle');
   node._focalSwipeDispose=bindSwipeDismiss(p,()=>{
    const btn=node.querySelector('[data-close],[data-cd-close],[data-crop-close],[data-room-close],[data-res-close],[data-sheet-close],[data-team-modal-close]');
    if(btn)btn.click();else uxClose(node);
   });
  }
  requestAnimationFrame(()=>{
   if(!node.isConnected)return;
   const dialog=node.querySelector(':scope > section,:scope > div')||node;
   if(dialog.getAttribute&&!dialog.hasAttribute('tabindex'))dialog.setAttribute('tabindex','-1');
   try{dialog.focus({preventScroll:true})}catch(err){}
  });
 };
 const release=node=>{
  if(!counted.has(node))return;node._focalSwipeDispose?.();counted.delete(node);openCount=Math.max(0,openCount-1);unlock();
  const opener=openers.get(node);openers.delete(node);
  if(opener&&opener.isConnected&&opener.focus){try{opener.focus({preventScroll:true})}catch(err){}}
 };
 document.querySelectorAll(SEL).forEach(enhance);
 new MutationObserver(records=>{
  records.forEach(r=>{
   r.addedNodes.forEach(n=>{if(n.nodeType===1&&n.matches&&n.matches(SEL))enhance(n)});
   r.removedNodes.forEach(n=>{if(n.nodeType===1&&n.matches&&n.matches(SEL))release(n)});
  });
 }).observe(document.body,{childList:true});
}
/* Todo input[type=date] abre o calendário focal grande em vez do
 * picker nativo. Digitar continua possível pelo teclado (Tab até o
 * campo); Enter/Espaço abre. Par entrada/saída no mesmo formulário
 * seleciona o período de uma vez e preenche os dois. */
const DATE_PAIRS=[['startDate','endDate','Check-in','Check-out'],['cd-checkin','cd-checkout','Check-in','Check-out'],['data_inicio','data_fim','Entrada','Saída'],['inicio','fim','Entrada','Saída']];
const dateInputKey=input=>input.dataset.filter||input.id||input.name||'';
function datePartner(input){
 const key=dateInputKey(input);
 const pair=DATE_PAIRS.find(([a,b])=>a===key||b===key);
 if(!pair)return null;
 const otherKey=pair[0]===key?pair[1]:pair[0];
 const scope=input.form||input.closest('.backdrop,.modal,section,form')||document;
 const other=[...scope.querySelectorAll('input[type="date"]')].find(el=>el!==input&&dateInputKey(el)===otherKey);
 return other?{other,isStart:pair[0]===key,startLabel:pair[2],endLabel:pair[3]}:null;
}
const setDateValue=(input,value)=>{input.value=value||'';input.dispatchEvent(new Event('input',{bubbles:true}));input.dispatchEvent(new Event('change',{bubbles:true}))};
function openDateInputCalendar(input){
 if(!input||input.disabled||input.readOnly||focalCalOpen)return;
 const partner=datePartner(input);
 if(partner){
  const startInput=partner.isStart?input:partner.other;
  const endInput=partner.isStart?partner.other:input;
  openFocalCalendar({
   mode:'range',kicker:'PERÍODO',title:'Escolha o período',
   subtitle:partner.startLabel+' e '+partner.endLabel+' de uma vez.',
   startLabel:partner.startLabel,endLabel:partner.endLabel,
   initialStart:startInput.value||null,initialEnd:endInput.value||null,
   allowClear:Boolean((startInput.value||endInput.value)&&!startInput.required&&!endInput.required),
   opener:input,
   onConfirm:(start,end)=>{setDateValue(startInput,start);setDateValue(endInput,end)},
   onClear:()=>{setDateValue(startInput,'');setDateValue(endInput,'')}
  });
  return;
 }
 openFocalCalendar({
  mode:'single',kicker:'DATA',title:'Escolha a data',
  initialStart:input.value||null,
  allowClear:Boolean(input.value&&!input.required),
  opener:input,
  onConfirm:start=>setDateValue(input,start),
  onClear:()=>setDateValue(input,'')
 });
}
function installDateInputs(){
 if(window.__biDateInputs)return;window.__biDateInputs=true;
 const asDateInput=e=>{const el=e.target&&e.target.closest?e.target.closest('input[type="date"]'):null;return el&&!el.disabled&&!el.readOnly?el:null};
 document.addEventListener('pointerdown',e=>{
  const input=asDateInput(e);if(!input)return;
  e.preventDefault(); /* sem picker nativo */
  openDateInputCalendar(input);
 },true);
 document.addEventListener('click',e=>{
  const input=asDateInput(e);if(!input)return;
  e.preventDefault();e.stopPropagation();
  if(!focalCalOpen)openDateInputCalendar(input); /* clique via rótulo */
 },true);
 document.addEventListener('keydown',e=>{
  const input=asDateInput(e);if(!input)return;
  if(e.key==='Enter'||e.key===' '){e.preventDefault();openDateInputCalendar(input)}
 },true);
}
/* Progresso de upload: barra indeterminada com etapa real
 * (foto/documento/salvando) — o Supabase não expõe % aqui, então
 * nada de percentual inventado. */
const uxUploadProgress=(host,label)=>{if(!host)return null;let el=host.querySelector(':scope > .ux-upload-progress');if(!el){el=document.createElement('div');el.className='ux-upload-progress';el.setAttribute('role','progressbar');el.setAttribute('aria-label',label||'Enviando arquivo');el.innerHTML='<span></span><i><b></b></i>';host.append(el)}el.querySelector('span').textContent=label||'Enviando…';return el};
const uxUploadDone=host=>{const el=host&&host.querySelector(':scope > .ux-upload-progress');if(el)uxClose(el)};
/* Skeleton com a forma da tela (sem pulo de layout), aria-busy. */
const skeletonHtml=(label,kind='row',count=3)=>'<div class="skeleton-list skeleton-'+kind+'-list" aria-busy="true" aria-label="'+label+'">'+Array.from({length:count},()=>'<div class="skeleton skeleton-'+kind+'"></div>').join('')+'</div>';

const uxSquash=(el,dir=0,base='')=>{if(!el||uxReducedMotion()||!el.animate)return;if(el._uxSquashAnim)el._uxSquashAnim.cancel();const prevOrigin=el.style.transformOrigin;el.style.transformOrigin=dir>0?'left center':dir<0?'right center':'center';el._uxSquashAnim=el.animate([{transform:base+'scale(1,1)'},{transform:base+'scale(1.06,.96)',offset:.4},{transform:base+'scale(.99,1.015)',offset:.75},{transform:base+'scale(1,1)'}],{duration:220,easing:'cubic-bezier(.22,1,.36,1)'});el._uxSquashAnim.onfinish=()=>{el.style.transformOrigin=prevOrigin;el._uxSquashAnim=null}};
const UX_TOGGLE_GROUPS=['.tabs','.view-switch','.status-filter','.analytics-periods','.distance-chips>div'];
document.addEventListener('click',e=>{
 const btn=e.target.closest&&e.target.closest('button');if(!btn||btn.disabled)return;
 /* Chavinha I/O (role=switch/.ux-switch): o knob estica pro lado novo. */
 const sw=btn.closest('[role="switch"],.ux-switch');
 if(sw){const knob=sw.querySelector('.ux-switch-knob');const on=sw.getAttribute('aria-checked')==='true'||sw.classList.contains('is-on');uxSquash(knob||sw,on?1:-1,knob&&on?'translateX(22px) ':'');return}
 const groupSel=UX_TOGGLE_GROUPS.find(sel=>btn.closest(sel));
 if(!groupSel)return;
 const group=btn.closest(groupSel),btns=[...group.querySelectorAll('button')];
 const idx=btns.indexOf(btn);
 const prevIdx=btns.findIndex(b=>b.getAttribute('aria-pressed')==='true'||b.classList.contains('active')||b.classList.contains('selected')||b.classList.contains('chip-active'));
 const dir=prevIdx<0||prevIdx===idx?0:Math.sign(idx-prevIdx);
 /* Vários toggles remontam a tela no clique (page()): o botão tocado
  * some. No frame seguinte, amassa o equivalente já remontado — o que
  * ficou ativo no grupo, ou o de mesmo índice. */
 requestAnimationFrame(()=>{
   const g2=document.querySelector(groupSel);if(!g2)return;
   const list=[...g2.querySelectorAll('button')];
   const target=list.find(b=>b.getAttribute('aria-pressed')==='true'||b.classList.contains('active')||b.classList.contains('selected')||b.classList.contains('chip-active'))||list[idx];
   uxSquash(target,dir);
   if(groupSel==='.tabs'||groupSel==='.view-switch'){const c=document.querySelector('#content');if(c){c.classList.remove('ux-tab-enter');void c.offsetWidth;c.classList.add('ux-tab-enter')}}
 });
});
document.addEventListener('change',e=>{
 const box=e.target.closest&&e.target.closest('input[type="checkbox"]');
 if(box)uxSquash(box,box.checked?1:-1);
});
document.addEventListener('pointerdown',e=>{const card=e.target.closest&&e.target.closest('[data-home-card],.owner-card,.analytics-person,.review-card');if(card){const r=card.getBoundingClientRect();document.documentElement.style.setProperty('--ux-ox',Math.round(((r.left+r.width/2)/innerWidth)*100)+'%');document.documentElement.style.setProperty('--ux-oy',Math.round(((r.top+r.height/2)/innerHeight)*100)+'%')}},{passive:true,capture:true});
/* Copiar texto de verdade: Clipboard API e, se ela falhar (permissão,
 * contexto, navegador), textarea temporário + execCommand. Devolve
 * true só quando copiou; quem chama mostra o ✓ ou o prompt. */
const copyTextToClipboard=async text=>{try{if(navigator.clipboard&&window.isSecureContext){await navigator.clipboard.writeText(text);return true}}catch(_){}try{const ta=document.createElement('textarea');ta.value=text;ta.setAttribute('readonly','');ta.style.cssText='position:fixed;top:0;left:0;opacity:0';document.body.append(ta);ta.focus({preventScroll:true});ta.select();ta.setSelectionRange(0,text.length);const ok=document.execCommand('copy');ta.remove();return ok}catch(_){return false}};
/* Compartilhar anúncio: aviãozinho elástico que voa ao clicar.
 * Nativo (navigator.share) quando houver; sem ele, copia o link. */
const planeIconHtml='<span class="plane-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/></svg></span>';
const copyIconHtml='<span class="copy-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg></span><span class="copy-check" aria-hidden="true">✓</span><span class="copy-tip" role="status">Link copiado</span>';
const flyPlane=btn=>{const plane=btn&&btn.querySelector('.plane-icon');if(!plane||uxReducedMotion()||!plane.animate)return;plane.getAnimations().forEach(a=>a.cancel());plane.animate([
 {transform:'translate(0,0) rotate(0deg) scale(1)',opacity:1,offset:0},
 {transform:'translate(-3px,2px) rotate(-14deg) scale(.82,1.12)',opacity:1,offset:.28},
 {transform:'translate(16px,-16px) rotate(18deg) scale(1.08,.92)',opacity:0,offset:.68},
 {transform:'translate(-10px,10px) rotate(-10deg) scale(.8)',opacity:0,offset:.82},
 {transform:'translate(0,0) rotate(0deg) scale(1)',opacity:1,offset:1}
],{duration:720,easing:'cubic-bezier(.22,1,.36,1)'})};
const shareListing=async(btn,homeId)=>{const home=state.homes.find(h=>h.id===homeId);const url=publicListingUrl(homeId);flyPlane(btn);biHaptic(10);
 if(navigator.share){try{await navigator.share({title:home?home.titulo:'Imóvel em Juquehy',text:home?home.titulo:'',url});return}catch(e){if(e&&e.name==='AbortError')return}}
 if(await copyTextToClipboard(url))say('Link público copiado!');else prompt('Copie o link público:',url)};
const copyListingCorner=async btn=>{const url=publicListingUrl(btn.dataset.copyCorner);if(!(await copyTextToClipboard(url))){prompt('Copie o link público:',url);return}
 biHaptic(10);btn.classList.add('is-copied');clearTimeout(btn._copyTimer);btn._copyTimer=setTimeout(()=>btn.classList.remove('is-copied'),1000)};
/* Menu ••• em portal: o menu sai do cartão e vai para o <body>, com
 * posição fixa calculada. Dentro do cartão ele ficava preso: o cartão
 * tem overflow:hidden (recorta o que passa da borda), transform/
 * will-change do swipe (cria stacking context e containing block, então
 * nem position:fixed escapava) e o cartão debaixo, pintado depois,
 * cobria o menu — z-index dentro do cartão não resolve. No portal, o
 * menu fica acima da lista e do scrim, inteiro na tela: abre para
 * baixo se couber, senão para cima, e rola por dentro se não couber
 * de nenhum lado. Fechar devolve o menu ao lugar original. */
function uxMenuCleanup(menu){menu.classList.remove('open','menu-ctx','menu-portal','menu-up','menu-down','menu-closing');menu.style.cssText='';if(menu._uxAnchor)menu._uxAnchor.setAttribute('aria-expanded','false');menu._uxAnchor=null;const ph=menu._uxPlaceholder;if(ph&&ph.parentNode)ph.parentNode.replaceChild(menu,ph);else if(menu.parentNode===document.body)menu.remove();menu._uxPlaceholder=null;menu._uxCloseTimer=null}
function uxCloseCardMenus(except){document.querySelectorAll('.menu.open,.menu.menu-portal').forEach(menu=>{if(menu===except||menu.classList.contains('menu-closing'))return;
 /* Fechar reverte o nascimento: encolhe de volta pro botão (mesma
  * transform-origin da abertura) e só então volta pro lugar. Se a
  * tela remontou (placeholder solto) ou reduced-motion, fecha direto. */
 const orphan=menu._uxPlaceholder&&!menu._uxPlaceholder.isConnected;
 if(orphan||uxReducedMotion()||!menu.animate){uxMenuCleanup(menu);return}
 menu.classList.remove('open');menu.classList.add('menu-closing');menu.style.pointerEvents='none';
 if(menu._uxAnchor)menu._uxAnchor.setAttribute('aria-expanded','false');
 const anim=menu.animate([{opacity:1,transform:'scale(1)'},{opacity:0,transform:'scale(.96)'}],{duration:150,easing:'cubic-bezier(.5,0,.75,0)',fill:'forwards'});
 menu._uxCloseTimer=setTimeout(()=>{anim.cancel();uxMenuCleanup(menu)},190);
})}
function uxOpenCardMenu(menu,anchor,point){
 if(!menu)return;
 uxCloseCardMenus(menu);
 if(menu.classList.contains('menu-closing')){clearTimeout(menu._uxCloseTimer);menu.getAnimations&&menu.getAnimations().forEach(a=>a.cancel());menu.classList.remove('menu-closing');menu.style.pointerEvents='';menu.style.opacity='';menu.style.transform=''}
 menu._uxAnchor=anchor||menu._uxAnchor||null;
 if(menu.parentNode!==document.body){const ph=document.createComment('menu');menu.parentNode.insertBefore(ph,menu);menu._uxPlaceholder=ph;document.body.append(menu)}
 addSwipeHandle(menu);decorateActionMenu(menu);
 if(!menu._swipeDismiss)menu._swipeDismiss=bindSwipeDismiss(menu,()=>uxCloseCardMenus());
 menu.classList.add('open','menu-portal');if(point)menu.classList.add('menu-ctx');
 if(anchor)anchor.setAttribute('aria-expanded','true');
 if(!menu._uxBound){menu._uxBound=true;menu.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const delay=(b.hasAttribute('data-share-public-link')||b.hasAttribute('data-ask-review'))?1150:0;setTimeout(()=>uxCloseCardMenus(),delay)})}
 menu.style.visibility='hidden';menu.style.left='0px';menu.style.top='0px';menu.style.maxHeight='';
 const vw=innerWidth,vh=innerHeight,rect=menu.getBoundingClientRect(),w=Math.min(rect.width,vw-16),h=rect.height;
 let left,top,up=false;
 if(matchMedia('(max-width: 700px)').matches){
  left=(vw-w)/2;top=(vh-Math.min(h,vh-24))/2;
  menu.style.maxHeight=Math.max(0,vh-24)+'px';
 }else if(point){left=point.x;top=point.y;if(top+h>vh-8){top=Math.max(8,vh-h-8);up=true}}
 else if(anchor){const a=anchor.getBoundingClientRect();left=a.right-w;const below=vh-a.bottom-14,above=a.top-14;if(h<=below)top=a.bottom+6;else if(h<=above){top=a.top-h-6;up=true}else if(below>=above){top=a.bottom+6;menu.style.maxHeight=Math.max(160,below)+'px'}else{menu.style.maxHeight=Math.max(160,above)+'px';top=Math.max(8,a.top-Math.min(h,above)-6);up=true}}
 else{left=vw-w-8;top=8}
 left=Math.max(8,Math.min(left,vw-w-8));top=Math.max(8,Math.min(top,vh-8-Math.min(h,vh-16)));
 menu.style.left=left+'px';menu.style.top=top+'px';menu.style.visibility='';
 menu.classList.toggle('menu-up',up);menu.classList.toggle('menu-down',!up);
 /* Origin-aware: o menu nasce crescendo a partir do botão tocado
  * (ou do ponto do clique direito) — transform-origin no centro do
  * botão, mesmo que ele fique fora da caixa do menu. */
 const origin=point?{x:point.x,y:point.y}:anchor?(()=>{const a=anchor.getBoundingClientRect();return{x:a.left+a.width/2,y:a.top+a.height/2}})():{x:left+w,y:top};
 const ox=Math.max(-48,Math.min(w+48,origin.x-left)),oy=Math.max(-48,Math.min(h+48,origin.y-top));
 menu.style.transformOrigin=ox+'px '+oy+'px';
 if(!uxReducedMotion()&&menu.animate)menu.animate([{opacity:0,transform:'translateY(4px) scale(.92)',filter:'blur(2px)'},{opacity:1,transform:'translateY(0) scale(1)',filter:'blur(0)'}],{duration:190,easing:'cubic-bezier(.22,1,.36,1)'});
}
const uxSyncScrim=()=>{document.querySelectorAll('.menu.menu-portal.open').forEach(m=>{if(m._uxPlaceholder&&!m._uxPlaceholder.isConnected)uxCloseCardMenus()});const open=document.querySelector('.menu.open')||document.querySelector('.analytics-fab-wrap.open')||(()=>{const pm=document.querySelector('#profileMenu');return pm&&!pm.hidden?pm:null})();let scrim=document.querySelector('.menu-scrim');if(open&&!scrim){scrim=document.createElement('button');scrim.type='button';scrim.className='menu-scrim';scrim.setAttribute('aria-label','Fechar menu');document.body.append(scrim)}else if(!open&&scrim)uxClose(scrim)};
new MutationObserver(()=>uxSyncScrim()).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['class','hidden']});
/* SALVAMENTO OTIMISTA + BACKGROUND (cadastrar/editar): o modal fecha na
 * hora e o trabalho pesado (upload de fotos e videos) continua por tras,
 * sem travar a tela. O registro do imovel e o unico passo que precisa
 * confirmar; se ele falhar, o formulario reabre com os dados intactos —
 * nunca se finge um sucesso que nao houve. */
const bgSync={}; /* homeId -> {total,done,failed} de midias em sincronizacao */
const syncRemovedPhotoIds={}; /* homeId -> Set(ids) de fotos removidas, aguardando o banco */
const resolvedHomeIds={}; /* tempId -> realId, para cadastros novos */
const pendingDescByTempId={}; /* tempId -> {text,draft} de descricao gerada antes do id real */
let restoreDraft=null; /* rascunho a restaurar no editor quando o salvar falha */
const pendingMedia={}; /* homeId -> [photoItems] que falharam no upload (voltam na proxima edicao) */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const withRetry=async(fn,tries=3)=>{let last;for(let i=0;i<tries;i++){try{return await fn()}catch(e){last=e;if(i<tries-1)await sleep(900*(i+1))}}throw last};
const dbOk=async promise=>{const r=await promise;if(r.error)throw r.error;return r};
const syncLineText=s=>s.failed?('Algumas fotos não foram enviadas. Edite o imóvel para tentar de novo.'):(s.total?('Sincronizando fotos… '+s.done+' de '+s.total):'Sincronizando…');
const syncLineHtml=p=>{const s=bgSync[p.id]||(p._syncing?{total:0,done:0,failed:0}:null);if(!s)return '';const pct=s.total?Math.round(s.done/s.total*100):0;return '<div class="sync-line" data-sync-home="'+safe(p.id)+'" role="progressbar" aria-label="Sincronizando fotos" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+pct+'"><span>'+safe(syncLineText(s))+'</span><i class="sync-bar"><b style="transform:scaleX('+(s.total?s.done/s.total:0)+')"></b></i></div>'};
const paintSyncLine=homeId=>{const s=bgSync[homeId];const el=document.querySelector('[data-sync-home="'+CSS.escape(String(homeId))+'"]');if(!el)return;if(!s){uxClose(el);return}const pct=s.total?Math.round(s.done/s.total*100):0;el.setAttribute('aria-valuenow',String(pct));const label=el.querySelector('span');if(label)label.textContent=syncLineText(s);const fill=el.querySelector('.sync-bar b');if(fill)fill.style.transform='scaleX('+(s.total?s.done/s.total:0)+')'};

function setup(){app.innerHTML=`
<main class="setup"><div class="logo"><i>≈</i><b>BancoImob</b></div><section class="setup-card"><small class="kicker">PRIMEIRO ACESSO</small><h1>Seu trabalho com temporada, em um só lugar.</h1><p>O BancoImob está em teste usando tabelas próprias com prefixo mare_ no projeto Supabase atual. As tabelas do Central Imóveis ficam separadas, mas o serviço de login é compartilhado durante o teste.</p><div class="checklist"><div>✓ <span><b>Tabelas separadas</b><small>Usa tabelas mare_ sem modificar as tabelas existentes.</small></span></div><div>✓ <span><b>Login privado</b><small>Acesso com e-mail e senha, com sessão persistente neste dispositivo.</small></span></div><div>✓ <span><b>Banco protegido</b><small>Dados compartilhados entre contas autenticadas durante a fase de teste.</small></span></div></div><aside><b>Próximo passo</b><p>Configure <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> no Render para testar a versão. Só publicaremos no Vercel depois da sua aprovação. As instruções estão no README do GitHub.</p></aside><a class="btn primary full" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Abrir Supabase ↗</a><small class="fine">Nenhum dado de imóvel é salvo neste modo de configuração.</small></section><footer>BancoImob · Gestão de temporada, sem complicação.</footer></main>`}
/* Login social — flags SEPARADAS (2026-12-18):
 * - GOOGLE_LOGIN_ATIVO: o fluxo OAuth via Supabase está pronto abaixo,
 *   mas fica DESLIGADO até o provider Google ser ligado no Supabase
 *   (Authentication > Providers > Google, client ID/secret do Google
 *   Cloud, gratuito) e as URLs de retorno serem liberadas lá
 *   (https://bancoimob-bronca.vercel.app/ e http://localhost:5173/).
 *   Ligar = trocar esta constante para true e publicar. Só isso.
 * - APPLE_LOGIN_ATIVO: Apple segue só visual, com aviso honesto
 *   (exigiria conta Apple Developer paga, fora do sempre-gratuito). */
const GOOGLE_LOGIN_ATIVO=true;
const APPLE_LOGIN_ATIVO=false;
/* TRAVA DE ACESSO (decisão do Andre, 2026-12-18): entram só os 3
 * e-mails da equipe ou corretor criado pelo admin na tela Equipe
 * (app_metadata.bancoimob_role gravado pelo servidor na criação e/ou
 * linha ativa em mare_broker_profiles). Conta de fora — cadastro
 * público ou Google de fora da equipe — é barrada pós-login, com
 * mensagem clara e logout, antes de carregar qualquer dado.
 * Anúncio público e /creci não passam por aqui: seguem públicos.
 * Espelho no servidor: api/_access.js + migration
 * 20261218190000_trava_equipe_corretor.sql (RLS restritiva). */
const TEAM_EMAILS=['andrebronca@gmail.com','andrebronca60@gmail.com','ericabronca@gmail.com'];
let accessVerifiedFor=null,accessCheckInFlight=null,lastSnapshotAccountId=null,oauthReturnError='';
async function verifyBancoImobAccess(user){
 if(!user?.id)return false;
 if(TEAM_EMAILS.includes(String(user.email||'').trim().toLowerCase()))return true;
 const hasRole=Boolean(user.app_metadata?.bancoimob_role);
 let result=await db.from('mare_broker_profiles').select('user_id,is_active').eq('user_id',user.id).maybeSingle();
 if(result.error&&/is_active/i.test(result.error.message||''))result=await db.from('mare_broker_profiles').select('user_id').eq('user_id',user.id).maybeSingle();
 if(result.error){
  /* Não deu para confirmar: corretor com papel do admin entra; quem
   * já tem snapshot neste aparelho (já entrou antes) também — falha
   * de consulta não tranca legítimo. Sem nenhum sinal, inconclusivo. */
  if(hasRole)return true;
  const snap=await loadSnapshot(user.id).catch(()=>null);
  return snap&&(snap.homes||[]).length?true:null;
 }
 if(result.data)return result.data.is_active!==false;
 return hasRole;
}
async function barBancoImobAccess(message){
 const barredId=state.user?.id||null;
 accessVerifiedFor=null;manualLeave=true;
 if(barredId&&lastSnapshotAccountId===barredId){
  /* Snapshot era da própria conta barrada: apaga, para não reabrir
   * offline com dado que ela não devia ter. Snapshot de outra conta
   * (legítima, neste aparelho) fica intacto e volta a ser o último. */
  await clearSnapshot(barredId);await clearCovers();
  rememberLastAccount(null);lastSnapshotAccountId=null;offlineCoversSignature='';
 }else if(lastSnapshotAccountId){
  rememberLastAccount(lastSnapshotAccountId);
 }
 state.user=null;sessionValid=false;state.homes=[];state.photos=[];state.reservations=[];state.prices=[];state.brokerProfile=null;
 try{await db.auth.signOut();}catch(e){}
 login(message);
}
async function ensureBancoImobAccess(){
 const user=state.user;
 if(!user)return false;
 if(accessVerifiedFor===user.id)return true;
 if(accessCheckInFlight?.id===user.id)return accessCheckInFlight.promise;
 const promise=(async()=>{
  const access=await verifyBancoImobAccess(user).catch(()=>null);
  if(state.user?.id!==user.id)return false; /* trocou de conta no meio */
  if(access===true){accessVerifiedFor=user.id;rememberLastAccount(user.id);return true;}
  await barBancoImobAccess(access===false
   ?'Esta conta não tem acesso ao BancoImob. O acesso é só para a equipe e corretores cadastrados pelo administrador.'
   :'Não consegui confirmar seu acesso agora. Tenta entrar de novo em instantes.');
  return false;
 })();
 accessCheckInFlight={id:user.id,promise};
 try{return await promise;}finally{if(accessCheckInFlight?.promise===promise)accessCheckInFlight=null;}
}
const LEGAL_PRIVACIDADE=`<h2>Política de privacidade</h2><p>O BancoImob é um sistema interno de trabalho do corretor André Bronca, usado só pela equipe autorizada. Esta página explica, de forma simples, como os dados são tratados, seguindo a LGPD.</p>
<h3>Quais dados ficam aqui</h3><p>Dados de imóveis (fotos, preços, datas e reservas), de proprietários e de clientes interessados, além do nome, e-mail, foto e documento profissional (CRECI) dos corretores da equipe.</p>
<h3>Para que servem</h3><p>Só para o trabalho de corretagem e locação por temporada: atender clientes e proprietários, organizar imóveis, datas, valores e contratos. Nada é vendido nem usado para publicidade de terceiros.</p>
<h3>Com quem são compartilhados</h3><p>Com os serviços que fazem o sistema funcionar: Supabase (banco de dados e login), Vercel (hospedagem) e, quando a equipe usa, WhatsApp e Clicksign para atendimento e assinatura. Cada um trata os dados só para prestar o serviço.</p>
<h3>Segurança e acesso</h3><p>O acesso é restrito à equipe, com login individual. Quem não é da equipe não entra nem vê dados de clientes.</p>
<h3>Seus direitos</h3><p>Você pode pedir para ver, corrigir ou apagar seus dados falando direto com o André pelo WhatsApp ou e-mail que você já usa para falar com ele. O pedido é atendido no prazo da LGPD.</p>
<p>Última atualização: 18/12/2026.</p>`;
const LEGAL_TERMOS='<h2>Termos de uso</h2>'+TERMOS_TEXTO_HTML;
function showLegal(html){
 const m=document.createElement('div');m.className='bronca-legal-modal';m.setAttribute('role','dialog');m.setAttribute('aria-modal','true');
 m.innerHTML='<div class="bronca-legal-panel">'+html+'<button type="button" class="bronca-legal-close">Fechar</button></div>';
 m.onclick=e=>{if(e.target===m||e.target.closest('.bronca-legal-close'))uxClose(m)};
 document.body.append(m);
}
function login(feedback=''){
app.innerHTML=`<main class="bronca-login">
  <section class="bronca-card" aria-labelledby="authTitle">
    <div class="bronca-brand"><span class="mark" aria-hidden="true">≈</span><span><b id="authTitle">BancoImob</b><small>LOCAÇÃO DE TEMPORADA</small></span></div>
    <p class="bronca-sub">Área da equipe. Entre para cuidar dos imóveis, preços e datas.</p>
    <button type="button" class="soc-btn soc-apple" data-oauth="apple"><svg viewBox="0 0 384 512" aria-hidden="true"><path fill="currentColor" d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>Continuar com Apple</button>
    <button type="button" class="soc-btn soc-google" data-oauth="google"><svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16 44 24 44z"/><path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.6-.4-3.9z"/></svg>Continuar com Google</button>
    <button type="button" class="bronca-email-toggle" id="emailToggle" aria-expanded="false">Continuar com e-mail</button>
    <div class="bronca-form-wrap${feedback?' open':''}" id="emailWrap">
    <form id="login" class="auth-form"><label for="authEmail">E-mail</label><input id="authEmail" type="email" name="email" autocomplete="username" placeholder="Seu e-mail" required><label for="authPassword">Senha</label><input id="authPassword" type="password" name="password" autocomplete="current-password" placeholder="Sua senha" required><button class="auth-submit" type="submit">Entrar <span aria-hidden="true">→</span></button></form>
    <button id="forgot-password" class="auth-forgot" type="button">Esqueci minha senha</button>
    </div>
    <p id="feedback" class="bronca-feedback" aria-live="polite">${safe(feedback)}</p>
    <p class="bronca-note">Acesso restrito à equipe autorizada.</p>
    <div class="bronca-legal"><button type="button" data-legal="privacidade">Política de privacidade</button><span aria-hidden="true">·</span><button type="button" data-legal="termos">Termos de uso</button></div>
  </section>
</main>`;
const fb=()=>document.querySelector('#feedback');
document.querySelectorAll('[data-legal]').forEach(b=>b.onclick=()=>showLegal(b.dataset.legal==='privacidade'?LEGAL_PRIVACIDADE:LEGAL_TERMOS));
document.querySelector('#emailToggle').onclick=e=>{
 const w=document.querySelector('#emailWrap'),open=w.classList.toggle('open');
 e.currentTarget.setAttribute('aria-expanded',String(open));
 if(open)setTimeout(()=>document.querySelector('#authEmail')?.focus(),350);
};
document.querySelectorAll('[data-oauth]').forEach(b=>b.onclick=async()=>{
 if(!requireOnline('entrar'))return;
 const provider=b.dataset.oauth;
 if(provider==='apple'&&!APPLE_LOGIN_ATIVO){const p=fb();p.textContent='Login com Apple ainda não está disponível — usa e-mail por enquanto.';p.className='bronca-feedback';return}
 if(provider==='google'&&!GOOGLE_LOGIN_ATIVO){const p=fb();p.textContent='Login com Google indisponível agora — usa e-mail por enquanto.';p.className='bronca-feedback';return}
 /* OAuth via Supabase: volta para a raiz desta origem (produção ou
  * localhost), a sessão é detectada na URL (detectSessionInUrl) e a
  * trava pós-login roda em ensureBancoImobAccess antes do catálogo.
  * prompt=select_account: sempre deixa escolher a conta Google, para
  * não entrar sem querer com a conta pessoal errada. */
 const original=b.innerHTML;
 uxSetBusy(b,true,provider==='google'?'Abrindo o Google…':'Abrindo…');
 const {error}=await db.auth.signInWithOAuth({provider,options:{redirectTo:location.origin+'/',queryParams:{prompt:'select_account'}}});
 if(error){uxSetBusy(b,false);b.innerHTML=original;const p=fb();p.textContent='Não foi possível entrar com '+(provider==='google'?'Google':'Apple')+'. Usa e-mail por enquanto.';p.className='bronca-feedback error'}
});
document.querySelector('#forgot-password').onclick=async()=>{
if(!requireOnline('recuperar a senha'))return;
const email=document.querySelector('#login [name="email"]').value.trim();
const p=fb();
if(!email){p.textContent='Digite seu e-mail acima primeiro.';p.className='bronca-feedback error';return}
const b=document.querySelector('#forgot-password');uxSetBusy(b,true,'Enviando…');
const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
p.textContent=error?error.message:'Se houver uma conta para esse e-mail, você receberá instruções para redefinir a senha.';p.className='bronca-feedback '+(error?'error':'success');uxSetBusy(b,false);
};
document.querySelector('#login').onsubmit=async e=>{
e.preventDefault();if(!requireOnline('entrar com e-mail e senha'))return;const form=e.target,b=form.querySelector('button[type="submit"]'),data=new FormData(form),email=String(data.get('email')).trim(),password=String(data.get('password'));
uxSetBusy(b,true,'Entrando…');
const {error}=await db.auth.signInWithPassword({email,password});
const p=fb();
if(error){p.textContent='Não foi possível entrar. Confira o e-mail e a senha.';p.className='bronca-feedback error';uxSetBusy(b,false);b.innerHTML='Entrar <span aria-hidden="true">→</span>'}
};
}
function changePassword(){
app.innerHTML=`<main class="setup"><div class="logo"><i>≈</i><b>BancoImob</b></div><section class="setup-card"><small class="kicker">SEGURANÇA DA CONTA</small><h1>Defina uma nova senha.</h1><p>Escolha uma senha com pelo menos 6 caracteres.</p><form id="new-password" class="form"><label>Nova senha</label><input type="password" name="password" minlength="6" autocomplete="new-password" required><label>Confirme a nova senha</label><input type="password" name="confirm" minlength="6" autocomplete="new-password" required><button class="btn primary full">Salvar nova senha →</button><p id="feedback" aria-live="polite"></p></form></section><footer>BancoImob · Sua operação de temporada, mais simples.</footer></main>`;
document.querySelector('#new-password').onsubmit=async e=>{e.preventDefault();if(!requireOnline('salvar a nova senha'))return;const f=new FormData(e.target),password=String(f.get('password')),confirm=String(f.get('confirm')),b=e.target.querySelector('button'),p=document.querySelector('#feedback');if(password!==confirm){p.textContent='As senhas não são iguais.';p.className='error';return}uxSetBusy(b,true,'Salvando…');const {error}=await db.auth.updateUser({password});if(error){p.textContent=error.message;p.className='error';uxSetBusy(b,false);b.textContent='Salvar nova senha →';return}state.user=(await db.auth.getUser()).data.user;await load();};
}
const nav=()=>brokerAccessLevel()==='minimo'?[['imoveis','Imóveis','⌂'],['precos-datas','Disponibilidade','▦']]:brokerAccessLevel()==='intermediario'?[['imoveis','Imóveis','⌂'],['precos-datas','Disponibilidade','▦']]:[['imoveis','Imóveis','⌂'],['precos-datas','Preços e datas','R'+'$'],['acessos','Acessos','◉'],['revisar','Revisão rápida','♡'],['importar','Importar anúncio','⇧']];
/* APP SHELL: navegação, sessão ativa e ações globais. */
/* NAVEGAÇÃO MOBILE-FIRST: sem header no topo. A barra inferior é a
 * navegação principal (estilo Instagram); Sair, tema e Sobre vivem no
 * menu de perfil, aberto pelo avatar. Importar/Equipe (admin) também. */
function brokerNavAvatarHtml(){const meta=state.user?.user_metadata||{},urls=[state.brokerProfile?.photo_url,meta.avatar_url,meta.picture,meta.photo_url].map(v=>String(v||'').trim()).filter((v,i,a)=>v&&a.indexOf(v)===i);if(!urls.length)return safe(initials(state.user));const fallback=urls[1]||'';return '<img src="'+safe(urls[0])+'" data-avatar-fallback="'+safe(fallback)+'" data-avatar-initials="'+safe(initials(state.user))+'" alt="" width="28" height="28" loading="eager" decoding="async" referrerpolicy="no-referrer" style="display:block!important;width:28px!important;height:28px!important;min-width:28px!important;max-width:28px!important;min-height:28px!important;max-height:28px!important;object-fit:cover!important;object-position:center!important;border-radius:50%!important;visibility:visible!important;opacity:1!important;flex:0 0 28px!important" onerror="if(!this.dataset.avatarTried&&this.dataset.avatarFallback){this.dataset.avatarTried=1;this.src=this.dataset.avatarFallback}else{this.remove();this.parentElement.textContent=this.dataset.avatarInitials}">'}
function refreshProfileNavAvatar(){const html=brokerNavAvatarHtml();document.querySelectorAll('.bottom-nav .user-mini').forEach(el=>{el.innerHTML=html;el.style.cssText='display:grid!important;place-items:center!important;width:28px!important;height:28px!important;min-width:28px!important;min-height:28px!important;max-width:28px!important;max-height:28px!important;overflow:hidden!important;border-radius:50%!important;flex:0 0 28px!important;line-height:1!important;';});}
function bottomNavHtml(){
 const items=nav().filter(([id])=>['imoveis','precos-datas','acessos','revisar'].includes(id));
 const target=state.page==='sensivel'?'imoveis':state.page;
 const profileActive=!items.some(([id])=>id===target);
 const activeItem=items.find(([id])=>id===target);
 const ballIcon=profileActive?'<span class="user user-mini" style="display:grid;place-items:center;width:28px;height:28px;min-width:28px;min-height:28px;overflow:hidden;border-radius:50%;flex:0 0 28px;line-height:1">'+brokerNavAvatarHtml()+'</span>':'<span>'+navIcon(activeItem?.[0] || 'imoveis')+'</span>';
 return '<span class="nav-indicator" aria-hidden="true"></span>'+items.map(([id,label,ico])=>'<button type="button" data-page="'+id+'" class="nav '+(target===id?'active':'')+'"><span>'+navIcon(id)+'</span>'+label+'</button>').join('')+'<button type="button" class="nav nav-profile'+(profileActive?' active':'')+'" id="profileBtn" data-page="perfil"><span class="user user-mini" style="display:grid;place-items:center;width:28px;height:28px;min-width:28px;min-height:28px;overflow:hidden;border-radius:50%;flex:0 0 28px;line-height:1">'+brokerNavAvatarHtml()+'</span>Perfil'+analyticsBadgeHtml()+'</button><button type="button" class="nav-ball" id="navBall" aria-label="Abrir navegação">'+ballIcon+'</button>';
}
/* Indicador da ilha de navegação: desliza até o item ativo com spring.
 * A tela inteira é remontada a cada troca de página, então a posição
 * visual atual (mesmo no meio do deslize) é capturada antes de remontar
 * e o indicador novo parte dela — interromper no meio não dá salto.
 * Sem posição anterior (primeira entrada) ou com reduced-motion, ele
 * já nasce no item ativo, sem animar. */
let navIndicatorFrom=null;
function captureNavIndicator(){const navEl=document.querySelector('.bottom-nav'),ind=navEl&&navEl.querySelector('.nav-indicator');if(!navEl||!ind||!ind.classList.contains('is-on'))return;navIndicatorFrom={left:ind.offsetLeft,width:ind.offsetWidth}}
function positionNavIndicator(animate=true){const navEl=document.querySelector('.bottom-nav');if(!navEl)return;const ind=navEl.querySelector('.nav-indicator'),active=navEl.querySelector('.nav.active');if(!ind||!active)return;const nr={width:navEl.offsetWidth};const target={left:active.offsetLeft+6,width:Math.max(0,active.offsetWidth-12)};const from=navIndicatorFrom;navIndicatorFrom=null;const reduced=uxReducedMotion();if(!animate||reduced||!from||Math.abs(from.left-target.left)<1){ind.style.transition='none';ind.style.transform='translateX('+target.left+'px)';ind.style.width=target.width+'px';ind.classList.add('is-on');requestAnimationFrame(()=>{ind.style.transition=''});return}
 /* Glide com stretch: a pílula estica (scaleX) e amassa (scaleY) no
  * caminho, proporcional à distância, e assenta com spring. A tela
  * remonta a cada troca, então `from` é o rect visual capturado antes
  * de remontar — mesmo no meio do deslize, com o stretch aplicado —
  * e a animação nova parte dele: interromper não dá salto. */
 const dist=target.left-from.left,stretch=Math.min(.3,Math.abs(dist)/Math.max(1,nr.width)*.55);
 ind.style.transition='none';ind.style.width=from.width+'px';ind.classList.add('is-on');
 const midLeft=from.left+dist*.55;
 const anim=ind.animate([
  {transform:'translateX('+from.left+'px) scale(1,1)',width:from.width+'px'},
  {transform:'translateX('+midLeft+'px) scale('+(1+stretch)+','+(1-stretch*.45)+')',width:((from.width+target.width)/2)+'px',offset:.45},
  {transform:'translateX('+target.left+'px) scale(1,1)',width:target.width+'px'}
 ],{duration:Math.round(220+Math.min(80,Math.abs(dist)*.2)),easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});
 anim.onfinish=()=>{ind.style.transform='translateX('+target.left+'px)';ind.style.width=target.width+'px';anim.cancel()};
}
window.addEventListener('resize',()=>positionNavIndicator(false));
/* Ilha encolhe ao rolar pra baixo e volta ao rolar pra cima/topo.
 * O estado vive fora do DOM porque o shell remonta a navegação a
 * cada troca de página; a classe é reaplicada no shell(). */
let navCompact=false,navLastY=window.scrollY||0,navScrollTick=false;
/* Ilha pílula -> bolinha: ~5s sem toque NELA encolhe; tocar na bolinha
 * abre. Rolagem não reseta (senão nunca encolhe); menu de perfil aberto
 * pausa. Estado fora do DOM: shell() remonta a navegação a cada página. */
let navBall=false,navBallTimer=null;
function applyNavBall(){const n=document.querySelector('.bottom-nav');if(!n)return;n.classList.remove('is-ball');n.querySelectorAll('.nav').forEach(b=>{b.tabIndex=0;b.setAttribute('aria-hidden','false')});const ball=n.querySelector('#navBall');if(ball){ball.tabIndex=-1;ball.setAttribute('aria-hidden','true')}}
/* A navegação permanece em formato de pílula; não há recolhimento automático. */
function armNavBall(){}
function wakeNavIsland(){navBall=false;applyNavBall();setTimeout(()=>positionNavIndicator(false),540)}
function applyNavCompact(){const n=document.querySelector('.bottom-nav');if(n)n.classList.toggle('nav-compact',navCompact)}
window.addEventListener('scroll',()=>{if(navScrollTick)return;navScrollTick=true;requestAnimationFrame(()=>{navScrollTick=false;const y=window.scrollY||0,dy=y-navLastY;if(y<70)navCompact=false;else if(dy>10)navCompact=true;else if(dy<-10)navCompact=false;if(Math.abs(dy)>4)navLastY=y;applyNavCompact()})},{passive:true});
/* Deslizar muda de aba: gesto claramente horizontal na área principal
 * troca pra aba vizinha (a pílula acompanha pelo glide de sempre).
 * Não briga com rolagem vertical (pan-y), galeria, sliders horizontais,
 * slide options dos cartões nem campos: quem tem gesto horizontal
 * próprio fica fora. Sem completar o limiar, volta com elástico. */
const TAB_ORDER=['imoveis','precos-datas','revisar'];
function uxSwipeTabs(mainEl){
 if(!mainEl||mainEl.dataset.uxTabs)return;mainEl.dataset.uxTabs='1';
 let sx=0,sy=0,dx=0,active=false,drag=false;
 const excluded=t=>!t||!t.closest||t.closest('input,textarea,select,[contenteditable],a,button,.cover-gallery,.owner-cards,.home-card,.review-card,.backdrop,.profile-menu,.menu,.cal-grid,.cal-alpha-rail,[data-review-swipe]');
 const hScrollable=t=>{let el=t;while(el&&el!==mainEl){if(el.scrollWidth>el.clientWidth+6){const ox=getComputedStyle(el).overflowX;if(ox==='auto'||ox==='scroll')return true}el=el.parentElement}return false};
 mainEl.addEventListener('pointerdown',e=>{active=false;drag=false;dx=0;
  if(e.pointerType==='mouse')return;
  if(!TAB_ORDER.includes(state.page))return;
  if(document.querySelector('.backdrop,.crop-backdrop,.room-backdrop'))return;
  if(excluded(e.target)||hScrollable(e.target))return;
  sx=e.clientX;sy=e.clientY;active=true;
 },{passive:true});
 mainEl.addEventListener('pointermove',e=>{if(!active)return;const mx=e.clientX-sx,my=e.clientY-sy;
  if(!drag){if(Math.abs(my)>10&&Math.abs(my)>=Math.abs(mx)){active=false;return}
   if(Math.abs(mx)<18||Math.abs(mx)<Math.abs(my)*1.8)return;drag=true}
  dx=mx;const shown=Math.sign(dx)*Math.min(30,Math.abs(dx)*.32);
  const c=document.querySelector('#content');if(c){c.style.transition='none';c.style.transform='translateX('+shown+'px)'}
 },{passive:true});
 const end=()=>{if(!active)return;active=false;const c=document.querySelector('#content');
  if(c){c.style.transition='transform .26s cubic-bezier(.22,1,.36,1)';c.style.transform='';
   setTimeout(()=>{if(c.isConnected){c.style.transition=''}},340)}
  if(!drag)return;drag=false;
  if(Math.abs(dx)<72)return;
  const visibleTabOrder=['imoveis','precos-datas'].includes(state.page)?['imoveis','precos-datas']:TAB_ORDER;
   const idx=visibleTabOrder.indexOf(state.page),next=idx+(dx<0?1:-1);
  if(next<0||next>=TAB_ORDER.length)return;
  state.page=TAB_ORDER[next];if(state.page==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}
  navCompact=false;shell();
 };
 mainEl.addEventListener('pointerup',end,{passive:true});
 mainEl.addEventListener('pointercancel',end,{passive:true});
}
const ACCOUNT_SWITCH_FLAG='bi:conta-acessada-pelo-admin';
async function refreshAccountSwitchStatus(){
 state.accountSwitch=null;
 try{
  /* "Voltar à conta admin" só existe se ESTA aba entrou na conta pelo
   * admin (marca na sessionStorage ao trocar). Login normal — mesmo
   * com cookie antigo sobrando no navegador — não mostra a volta e
   * ainda apaga esse cookie. */
  let flag='';try{flag=sessionStorage.getItem(ACCOUNT_SWITCH_FLAG)||''}catch{}
  const session=await db.auth.getSession(),token=session.data.session?.access_token;
  if(!token)return;
  const response=await fetch('/api/team-users?action=impersonation-status',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
  const result=await response.json().catch(()=>({}));
  if(response.ok&&result.active&&flag&&flag===state.user?.id)state.accountSwitch=result;
  else if(response.ok&&result.active){
   await fetch('/api/team-users?action=impersonate-clear',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}'}).catch(()=>{});
  }
 }catch{state.accountSwitch=null;}
}
async function enterTeamAccount(user,button){
 if(!isAdmin()||!user)return;
 if(!confirm('Entrar na conta de '+(user.profile?.display_name||user.name||user.email)+' ('+user.email+')? Você volta à conta admin pelo menu Perfil.'))return;
 if(!await confirmLeaveAccount('trocar de conta'))return;
 if(button){uxSetBusy(button,true,'Abrindo…')}
 try{
  const session=await db.auth.getSession(),token=session.data.session?.access_token;
  const response=await fetch('/api/team-users?action=impersonate-start',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token||'')},body:JSON.stringify({targetUserId:user.id})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.token_hash)throw new Error(result.error||'Não foi possível entrar na conta.');
  const auth=await db.auth.verifyOtp({token_hash:result.token_hash,type:'magiclink'});
  if(auth.error)throw auth.error;
  try{sessionStorage.setItem(ACCOUNT_SWITCH_FLAG,user.id)}catch{}
  state.page='imoveis';
  say('Conta acessada: '+(result.targetEmail||user.email)+'.');
 }catch(error){say(error.message||'Não foi possível entrar na conta.',true);if(button){uxSetBusy(button,false);button.textContent='Entrar na conta'}}
}
async function returnToAdmin(){
 if(!state.accountSwitch?.active)return;
 if(!await confirmLeaveAccount('voltar à conta admin'))return;
 try{
  const session=await db.auth.getSession(),token=session.data.session?.access_token;
  const response=await fetch('/api/team-users?action=impersonate-return',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token||'')},body:'{}'});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.token_hash)throw new Error(result.error||'Não foi possível voltar à conta admin.');
  const auth=await db.auth.verifyOtp({token_hash:result.token_hash,type:'magiclink'});
  if(auth.error)throw auth.error;
  try{sessionStorage.removeItem(ACCOUNT_SWITCH_FLAG)}catch{}
  state.page='equipe';
  say('Você voltou à conta de administrador.');
 }catch(error){say(error.message||'Não foi possível voltar à conta admin.',true)}
}
async function deleteTeamAccount(user,button){
 if(!isAdmin()||!user)return;
 const typed=prompt('Excluir a conta de '+(user.profile?.display_name||user.name||user.email)+' para sempre?\n\nOs imóveis dela serão transferidos para você (admin) antes da exclusão. O perfil público do corretor será apagado.\n\nPara confirmar, digite o e-mail da conta:');
 if(typed===null)return;
 if(typed.trim().toLowerCase()!==String(user.email||'').toLowerCase()){say('E-mail não confere. Exclusão cancelada.',true);return}
 if(button){uxSetBusy(button,true,'Excluindo…')}
 try{
  const result=await teamApi('PATCH',{action:'delete',userId:user.id,confirmEmail:typed.trim()});
  say('Conta excluída. '+(result.transferredHomes?result.transferredHomes+' imóvel(is) transferido(s) para o admin.':'Nenhum imóvel para transferir.'));
  loadTeam();
 }catch(error){say(error.message,true);if(button){uxSetBusy(button,false);button.textContent='Excluir conta'}}
}

// Preferências de apresentação ficam neste dispositivo e são separadas por conta.
let settingsSection='inicio',preferenceOwner=null,personalPreferences={};
const systemTheme=window.matchMedia('(prefers-color-scheme: dark)');
const preferenceKey=()=>preferenceOwner?'bi:preferencias:'+preferenceOwner:null;
function savePersonalPreference(key,value){
 personalPreferences={...personalPreferences,[key]:value};
 try{if(preferenceKey())localStorage.setItem(preferenceKey(),JSON.stringify(personalPreferences))}catch{}
}
function applyPersonalPreferences(){
 const owner=state.user?.id||null;
 if(owner!==preferenceOwner){
  preferenceOwner=owner;personalPreferences={};
  try{personalPreferences=JSON.parse(localStorage.getItem(preferenceKey())||'{}')||{}}catch{}
  let fallbackScale='1',fallbackTheme='light';
  try{fallbackScale=localStorage.getItem(uiScaleKey)||'1';fallbackTheme=localStorage.getItem(themeKey)||'light'}catch{}
  applyUiScale(personalPreferences.scale||fallbackScale);
  personalPreferences.theme ||= ['light','dark','black','system'].includes(fallbackTheme)?fallbackTheme:'light';
 }
 const position=navPositions.some(([v])=>v===personalPreferences.position)?personalPreferences.position:'auto';
 document.documentElement.dataset.navPosition=position;
 const theme=personalPreferences.theme||'light';
 applyTheme(theme==='system'?(systemTheme.matches?'dark':'light'):theme);
}
systemTheme.addEventListener('change',()=>{if(personalPreferences.theme==='system')applyTheme(systemTheme.matches?'dark':'light')});
function settingsSectionPage(){
 const section=settingsSection;
 if(section==='inicio')return settingsHub({ownerAllowed:canViewOwnerData(),analyticsAllowed:brokerAccessLevel()==='maximo',admin:isAdmin()});
 const back='<div class="settings-backline"><button type="button" data-settings-section="inicio">‹ Voltar às configurações</button></div>';
 if(section==='perfil')return back+brokerProfilePage();
 if(section==='adm')return settingsHeading('Menu ADM','Ações que só a conta administradora pode executar.')+'<div class="settings-page"><section class="settings-group"><h2>Gestão de contas</h2><div class="settings-rows"><button type="button" class="settings-action" data-settings-page="equipe">Contas e permissões <span aria-hidden="true">›</span></button></div></section><section class="settings-group"><h2>Ferramentas administrativas</h2><div class="settings-rows"><button type="button" class="settings-action" data-settings-action="classification">Aplicar classificação das fotos <span aria-hidden="true">›</span></button></div></section></div>';
 if(section==='aparencia')return settingsHeading('Tema e aparência','Escolha como o BancoImob aparece neste dispositivo.')+'<div class="settings-page">'+appearanceControls(personalPreferences.theme||'light')+'</div>';
 if(section==='acessibilidade')return settingsHeading('Acessibilidade','Ajuste o tamanho da interface neste dispositivo.')+'<div class="settings-page"><section class="settings-group"><h2>Tamanho da interface</h2><div class="settings-choices"><label class="ui-scale-heading"><span>Zoom da interface</span><strong data-ui-scale-label>'+uiScaleOptions.find(([v])=>v===currentUiScale)[1]+'</strong></label><div class="ui-scale-slider-wrap"><input data-ui-scale-slider type="range" min="0" max="4" step="1" value="'+uiScaleOptions.findIndex(([v])=>v===currentUiScale)+'" aria-label="Tamanho da interface"><div class="ui-scale-ticks" aria-hidden="true">'+uiScaleOptions.map(([v,label],i)=>'<span data-ui-scale-tick="'+i+'" class="'+(v===currentUiScale?'active':'')+'">'+label+'</span>').join('')+'</div></div></div></section></div>';
 if(section==='navegacao')return settingsHeading('Navegação e interface','Escolha onde a barra flutuante fica na tela.')+'<div class="settings-page">'+navigationControls(personalPreferences.position||'auto')+'</div>';
 if(section==='conta')return settingsHeading('Conta e segurança','Informações da conta conectada.')+'<div class="settings-page"><section class="settings-group"><h2>Conta atual</h2><div class="settings-choices"><p>'+safe(state.user?.email||'')+'</p><button type="button" class="btn secondary" data-settings-action="logout">Sair da conta</button>'+(state.accountSwitch?.active?'<button type="button" class="btn secondary" data-settings-action="return-admin">Voltar à conta admin</button>':'')+'</div></section></div>';
 if(section==='ferramentas'){
  const action=(id,label)=>'<button type="button" class="settings-action" data-settings-action="'+id+'">'+label+' <span aria-hidden="true">›</span></button>';
  const pageLink=(id,label)=>'<button type="button" class="settings-action" data-settings-page="'+id+'">'+label+' <span aria-hidden="true">›</span></button>';
  let tools=action('push','Notificações')+action('push-test','Enviar notificação de teste')+action('about','Sobre o BancoImob');
  if(brokerAccessLevel()==='maximo')tools+=action('reviews','Aprovar avaliações')+action('tag','Etiquetar fotos dos imóveis')+action('tags','Revisar etiquetas')+pageLink('importar','Importar anúncio');
  return settingsHeading('Ferramentas','Ações disponíveis para sua conta.')+'<div class="settings-page"><section class="settings-group"><h2>Ferramentas disponíveis</h2><div class="settings-rows">'+tools+'</div></section></div>';
 }
 return '';
}
function wireSettings(){
 const content=document.querySelector('#content');if(!content||state.page!=='perfil')return;
 content.querySelectorAll('[data-settings-section]').forEach(b=>b.onclick=()=>{settingsSection=b.dataset.settingsSection;if(settingsSection==='perfil')openBrokerProfile();else page();window.scrollTo(0,0)});
 content.querySelectorAll('[data-settings-page]').forEach(b=>b.onclick=()=>goToPage(b.dataset.settingsPage,b));
 content.querySelectorAll('[name="settings-theme"]').forEach(b=>b.onchange=()=>{savePersonalPreference('theme',b.value);applyTheme(b.value==='system'?(systemTheme.matches?'dark':'light'):b.value)});
 content.querySelectorAll('[name="settings-position"]').forEach(b=>b.onchange=()=>{savePersonalPreference('position',b.value);applyPersonalPreferences();requestAnimationFrame(()=>positionNavIndicator(false))});
 content.querySelectorAll('[data-settings-action]').forEach(b=>b.onclick=async()=>{
  const action=b.dataset.settingsAction;
  if(action==='logout')return doLogout();
  if(action==='return-admin')return returnToAdmin();
  if(action==='reviews')return openPendingReviews();
  if(action==='tag')return tagAllUntaggedPhotos();
  if(action==='tags')return openTagReview();
  if(action==='classification')return applyPhotoClassification();
  if(action==='about')return openAboutModal();
  if(action==='tutorial')return startDynamicTutorial();
  if(action==='push'||action==='push-test'){
   b.disabled=true;
   try{
    if(action==='push'){if(await pushState()==='on'){await disablePush(db);say('Notificações desativadas neste aparelho.')}else{await enablePush(db);say('Notificações ativadas neste aparelho.')}}
    else{const result=await testPush(db);say(result.sent?'Teste enviado para '+result.sent+' aparelho(s).':result.error||'Teste não enviado.',!result.sent)}
   }catch(error){say(error.message||'Não foi possível concluir a ação.',true)}finally{b.disabled=false}
  }
 });
}
function goToPage(id,origin){
 const change=()=>{if(id==='perfil')settingsSection='inicio';state.page=id;if(id==='acessos')analyticsState.refreshOnEnter=true;if(id==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}shell()};
 if(origin)navigateWithMotion(origin,change);else change();
}
function shell(){
 captureNavIndicator();uxCloseCardMenus();applyPersonalPreferences();
 app.innerHTML='<div class="layout"><main class="main"><section class="content" id="content"></section></main><nav class="bottom-nav" aria-label="Navegação principal"><div class="workspace-brand"><i aria-hidden="true">≈</i><span><b>BancoImob</b><small>Gestão de temporada</small></span></div>'+bottomNavHtml()+'</nav></div>';
 document.querySelectorAll('.bottom-nav [data-page]').forEach(b=>b.onclick=e=>{e.preventDefault();goToPage(b.dataset.page,b)});
 applyTheme(document.documentElement.dataset.theme||'light');try{page()}catch(error){renderPageError(error);}positionNavIndicator();applyNavCompact();applyNavBall();const navEl=document.querySelector('.bottom-nav');if(navEl){navEl.addEventListener('pointerdown',()=>{if(!navBall)armNavBall()},{passive:true});navEl.addEventListener('pointerenter',e=>{if(e.pointerType!=='mouse')return;if(navBall)wakeNavIsland();else clearTimeout(navBallTimer)});navEl.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!navBall)armNavBall()});const ballBtn=navEl.querySelector('#navBall');if(ballBtn)ballBtn.onclick=e=>{e.stopPropagation();try{navigator.vibrate&&navigator.vibrate(8)}catch{}wakeNavIsland()};if(!navBall)armNavBall()}uxSwipeTabs(document.querySelector('.main'));loadAnalyticsBadge();}
/*
 * FILTROS DE HOSPEDAGEM: regras comerciais do catálogo.
 * O orçamento usa uma diária válida para todo o intervalo ou a diária base
 * claramente identificada. Registros antigos ambíguos não entram no cálculo.
 */
const foldForMark=value=>[...String(value??'')].map(ch=>ch.normalize('NFD').replace(/[\u0300-\u036f]/g,'').charAt(0)||ch).join('').toLocaleLowerCase('pt-BR');
function highlightSearch(text,query){
 const q=foldForMark(String(query||'').trim());if(!q)return safe(text);
 const idx=foldForMark(text).indexOf(q);if(idx<0)return safe(text);
 return safe(String(text).slice(0,idx))+'<mark class="bi-mark">'+safe(String(text).slice(idx,idx+q.length))+'</mark>'+safe(String(text).slice(idx+q.length));
}
function normalizeSearchText(value){
 return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
}
function homeAmenitySet(home){
 const d=home.detalhes||{},items=new Set();
 const add=value=>{const key=normalizeSearchText(value);if(key)items.add(key)};
 (Array.isArray(home.comodidades)?home.comodidades:[]).forEach(add);
 if(home.piscina)add('Piscina');if(home.churrasqueira)add('Churrasqueira');if(home.area_gourmet)add('Área gourmet');if(home.servico_praia)add('Serviço de praia');
 if(d.ar_condicionado)add('Ar-condicionado');if(d.wifi)add('Wi-Fi');if(d.pet_friendly)add('Pet friendly');if(d.piscina_privativa)add('Piscina privativa');
 if(d.cozinha_equipada)add('Cozinha equipada');if(d.maquina_lavar)add('Máquina de lavar');if(d.sala_jogos)add('Sala de jogos');if(d.berco_infantil)add('Berço infantil');
 if(d.varanda||d.sacada)add('Varanda');if(d.vista_mar)add('Vista para o mar');if(Number(d.vagas||home.vagas||0)>0)add('Vaga de garagem');
 if(Number(home.distancia_praia)===0)add('Pé na areia');if(d.jacuzzi)add('Jacuzzi');if(d.condominio_fechado)add('Condomínio fechado');
 if(items.has('climatizada'))items.add('ar condicionado');
 return items;
}
/* SITUAÇÃO DO IMÓVEL: só existe em função das datas buscadas. Sem
 * check-in e check-out no filtro não há como saber — o card não mostra
 * rótulo de situação. Arquivado continua vindo de ativo, sempre. Não há
 * "pausado" em mare_imoveis: a coluna disponibilidade_status existe no
 * schema, mas o app nunca a lê nem a escreve. */
function hasPeriod(filters){const f=filters||state.filters;return Boolean(f&&f.startDate&&f.endDate&&f.endDate>f.startDate)}
function homeStatus(p,filters){
 if(p.ativo===false)return {key:'arquivado',label:'Arquivado'};
 const f=filters||state.filters;
 if(!hasPeriod(f))return null;
 return isHomeAvailable(p,f)?{key:'disponivel',label:'Disponível'}:{key:'reservado',label:'Reservado'};
}
/* Números do painel Sobre: calculados ao vivo dos dados carregados. */
function aboutPanelHtml(){
 const total=state.homes.length;
 const archived=state.homes.filter(h=>h.ativo===false).length;
 const active=total-archived;
 const hasDates=hasPeriod(state.filters);
 const avail=hasDates?state.homes.filter(h=>h.ativo!==false&&isHomeAvailable(h,state.filters)).length:null;
 const y=new Date().getFullYear(),revStart=y+'-12-27',revEnd=(y+1)+'-01-03';
 const revSet=new Set(state.reservations.filter(r=>['bloqueado','reservado','confirmado'].includes(String(r.status||'').toLowerCase())&&r.data_inicio<revEnd&&r.data_fim>revStart).map(r=>r.imovel_id));
 return '<dl><div><dt>Imóveis cadastrados</dt><dd>'+total+'</dd></div><div><dt>Arquivados</dt><dd>'+archived+'</dd></div><div><dt>Disponíveis no período</dt><dd>'+(avail===null?'Sem datas':avail+' de '+active)+'</dd></div><div><dt>Réveillon já reservados</dt><dd>'+revSet.size+' de '+active+'</dd></div></dl>';
}
/* Sobre (resumo) só no perfil de usuário: abre o mesmo painel num modal. */
function openAboutModal(){
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true" aria-labelledby="aboutModalTitle"><div class="modal-head"><div><small class="kicker">SOBRE O BANCOIMOB</small><h2 id="aboutModalTitle">Resumo</h2></div><div class="modal-head-actions"><button type="button" class="logout-btn theme-btn" id="about-theme">'+(document.documentElement.dataset.theme==='dark'?'☀ Modo claro':'☾ Modo escuro')+'</button><button type="button" class="logout-btn" data-logout>Logout ↗</button><button type="button" data-close aria-label="Fechar">×</button></div></div><div class="about-modal-body">'+aboutPanelHtml()+'</div></section>';
 document.body.append(overlay);
 const aboutTheme=overlay.querySelector('#about-theme');if(aboutTheme)aboutTheme.onclick=()=>toggleTheme(aboutTheme);
 overlay.querySelector('[data-logout]').onclick=()=>doLogout();
 overlay.querySelector('[data-close]').onclick=()=>uxClose(overlay);
 overlay.onclick=e=>{if(e.target===overlay)uxClose(overlay)};
}
/* ACESSOS AOS ANÚNCIOS (analytics, só admin): a pessoa abre o link,
 * faz o check-in do nome na caixinha e navega. Ao abrir o BI, um selo
 * no botão Perfil (e na entrada Acessos do menu) mostra quantos
 * acessos novos houve desde a última vez que a tela Acessos foi
 * aberta ("visto até" no localStorage deste aparelho; abrir a tela
 * marca como visto e zera o selo; acessos dos aparelhos da equipe não
 * contam). Perfil > Acessos mostra um card por pessoa — nome
 * confirmado no check-in ou código sequencial #1, #2, #3... — com o
 * relatório dela: rolagem, galeria, tempo total e acessos. A
 * navegação é em três níveis: pessoas -> imóveis visitados pela
 * pessoa -> log só daquele imóvel, sem misturar logs. Leitura, selo
 * e limpeza via /api/owner-profile (admin
 * autenticado); a tabela é fechada por RLS. Aparelhos da equipe são
 * marcados neste navegador (visitor_id salvo) ou tocando num visitante
 * e marcando como equipe; "Limpar acessos da equipe" apaga só os
 * acessos desses aparelhos. */
const analyticsState = { loading: false, loaded: false, error: '', data: null, visitorId: null, homeId: null, clearing: false, novos: 0, badgeAt: 0, badgeLoading: false, refreshOnEnter: false, refreshQueued: false, groupId: null, brokerFolderId: null, selecting: false, selected: [], logOldestFirst: false, grupos: null, gruposSynced: false, gruposServer: null, gruposLoading: false, gruposTried: false, gruposPushing: false, gruposPushQueued: false };
const ANALYTICS_SEEN_KEY = 'bancoimob:acessos-vistos-ate';
function analyticsSeenUntil() {
  try {
    const saved = localStorage.getItem(ANALYTICS_SEEN_KEY);
    if (saved && !Number.isNaN(new Date(saved).getTime())) return saved;
    /* Primeira vez: a base é agora, para o histórico antigo (testes)
     * não virar selo de "novo" — só acesso daqui pra frente conta. */
    const now = new Date().toISOString();
    localStorage.setItem(ANALYTICS_SEEN_KEY, now);
    return now;
  } catch { return new Date().toISOString(); }
}
function analyticsMarkSeen(iso) {
  const when = iso && !Number.isNaN(new Date(iso).getTime()) ? new Date(iso).toISOString() : new Date().toISOString();
  try { localStorage.setItem(ANALYTICS_SEEN_KEY, when); } catch {}
  analyticsState.novos = 0;
  analyticsUpdateBadgeDom();
}
function analyticsBadgeLabel(novos) {
  return novos > 99 ? '99+' : String(novos);
}
function analyticsBadgeHtml() {
  if (!isAdmin()) return '';
  const novos = analyticsState.novos || 0;
  return '<span class="acessos-badge" data-acessos-badge' + (novos > 0 ? '' : ' hidden') + '>' + (novos > 0 ? analyticsBadgeLabel(novos) : '') + '</span>';
}
function analyticsUpdateBadgeDom() {
  const novos = analyticsState.novos || 0;
  document.querySelectorAll('[data-acessos-badge]').forEach(el => {
    el.hidden = novos <= 0;
    el.textContent = novos > 0 ? analyticsBadgeLabel(novos) : '';
  });
}
/* Selo de novo acesso: busca leve ao abrir o BI (no máximo 1x/min nas
 * navegações seguintes). Qualquer falha = sem selo, sem erro na tela. */
async function loadAnalyticsBadge() {
  if (state.page === 'acessos' || analyticsState.badgeLoading) return;
  if (Date.now() - analyticsState.badgeAt < 60000) return;
  analyticsState.badgeLoading = true;
  analyticsState.badgeAt = Date.now();
  try {
    const session = await db.auth.getSession();
    const exclude = [...new Set([...analyticsTeamIds(), analyticsOwnVisitorId()].filter(Boolean))];
    const query = '/api/owner-profile?action=analytics-badge&since=' + encodeURIComponent(analyticsSeenUntil()) +
      (exclude.length ? '&exclude=' + encodeURIComponent(exclude.join(',')) : '');
    const response = await fetch(query, { headers: { Authorization: 'Bearer ' + (session.data.session?.access_token || '') } });
    const result = await response.json().catch(() => ({}));
    analyticsState.novos = response.ok && Number.isFinite(Number(result.novos)) ? Number(result.novos) : 0;
    analyticsUpdateBadgeDom();
  } catch {
    /* sem selo, sem barulho */
  } finally {
    analyticsState.badgeLoading = false;
  }
}
async function loadAnalytics(force = false) {
  if (analyticsState.loading) { if (force) analyticsState.refreshQueued = true; return; }
  if (analyticsState.loaded && !force) return;
  analyticsState.loading = true; analyticsState.error = ''; uxProgressStart();
  try {
    const session = await db.auth.getSession();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 20000) : null;
    let response;
    try {
      response = await fetch('/api/owner-profile?action=analytics', { headers: { Authorization: 'Bearer ' + (session.data.session?.access_token || '') }, ...(controller ? { signal: controller.signal } : {}) });
    } catch (fetchError) {
      if (fetchError && fetchError.name === 'AbortError') throw new Error('Os acessos demoraram demais para carregar. Confira a conexão e toque em Tentar de novo.');
      throw fetchError;
    } finally { if (timer) clearTimeout(timer); }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Não foi possível carregar os acessos.');
    analyticsState.data = result; analyticsState.loaded = true;
    if (state.page === 'acessos') analyticsMarkSeen(result.atualizadoEm);
    analyticsGroupsLoad(force);
  } catch (error) {
    analyticsState.error = error.message || 'Não foi possível carregar os acessos.';
  } finally {
    analyticsState.loading = false; uxProgressStop();
    if (state.page === 'acessos') page();
    if (analyticsState.refreshQueued) { analyticsState.refreshQueued = false; loadAnalytics(true); }
  }
}
const ANALYTICS_TEAM_KEY = 'bancoimob:equipe-visitor-ids';
function analyticsTeamIds() {
  try {
    const value = JSON.parse(localStorage.getItem(ANALYTICS_TEAM_KEY) || '[]');
    return Array.isArray(value) ? value.filter(id => typeof id === 'string' && id) : [];
  } catch { return []; }
}
function analyticsSaveTeamIds(ids) {
  try { localStorage.setItem(ANALYTICS_TEAM_KEY, JSON.stringify([...new Set(ids)])); } catch {}
}
function analyticsOwnVisitorId() {
  try { return localStorage.getItem('bancoimob:visitor-id') || ''; } catch { return ''; }
}
/* GRUPOS DE PESSOAS NOS ACESSOS (pastas): Andre junta manualmente quem
 * acessou junto (ex.: o link que virou discussão no grupo da Ana Luiza)
 * numa pasta com nome, como pseudo-organização. Ninguém é agrupado
 * automaticamente por horário. A pasta guarda visitor_ids (a identidade
 * estável do card, com ou sem nome confirmado); pessoa pertence a no
 * máximo uma pasta — atribuir a outra move. Persistência: servidor
 * (mare_acesso_grupos + mare_acesso_grupo_membros via
 * /api/owner-profile, só admin) pra valer no celular e no PC; enquanto
 * as tabelas não existirem, funciona no localStorage deste aparelho e
 * sincroniza pro servidor na primeira vez que ele responder, sem perder
 * o que foi organizado localmente. Excluir a pasta não apaga pessoas
 * nem acessos. */
/* GRUPOS-ACESSOS-INICIO */
const ANALYTICS_GROUPS_KEY = 'bancoimob:acessos-grupos';
const ANALYTICS_FOLDER_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
function analyticsNormalizeGroups(list) {
  const seen = new Set();
  const out = [];
  for (const g of Array.isArray(list) ? list : []) {
    if (!g || typeof g !== 'object') continue;
    const id = String(g.id || '').trim();
    const nome = String(g.nome || '').trim().slice(0, 80);
    if (!id || !nome || out.some(x => x.id === id)) continue;
    const membros = [];
    for (const m of Array.isArray(g.membros) ? g.membros : []) {
      const vid = String(m || '').trim();
      /* Exclusividade: a primeira pasta que contém a pessoa fica com ela. */
      if (vid && !seen.has(vid)) { seen.add(vid); membros.push(vid); }
    }
    out.push({ id, nome, membros });
  }
  return out;
}
function analyticsGroupsLocal() {
  try {
    const raw = localStorage.getItem(ANALYTICS_GROUPS_KEY);
    if (!raw) return { grupos: [], synced: false, exists: false };
    const parsed = JSON.parse(raw);
    return { grupos: analyticsNormalizeGroups(parsed?.grupos), synced: Boolean(parsed?.synced), exists: true };
  } catch { return { grupos: [], synced: false, exists: false }; }
}
function analyticsGroups() {
  if (!analyticsState.grupos) analyticsState.grupos = analyticsGroupsLocal().grupos;
  return analyticsState.grupos;
}
function analyticsGroupsSaveLocal(synced) {
  analyticsState.gruposSynced = Boolean(synced);
  try {
    localStorage.setItem(ANALYTICS_GROUPS_KEY, JSON.stringify({ grupos: analyticsGroups(), synced: Boolean(synced) }));
  } catch {}
}
function analyticsGroupOf(visitorId) {
  return analyticsGroups().find(g => g.membros.includes(visitorId)) || null;
}
function analyticsNewGroupId() {
  try { return crypto.randomUUID(); } catch {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }
}
/* União servidor + local ainda não sincronizado: o que foi organizado
 * neste aparelho vence (nome e atribuição), sem perder o resto. */
function analyticsMergeGroups(serverGroups, localGroups) {
  const merged = analyticsNormalizeGroups(serverGroups).map(g => ({ ...g, membros: [...g.membros] }));
  for (const local of analyticsNormalizeGroups(localGroups)) {
    for (const g of merged) g.membros = g.membros.filter(id => !local.membros.includes(id));
    const existing = merged.find(g => g.id === local.id);
    if (existing) {
      existing.nome = local.nome;
      existing.membros = [...new Set([...existing.membros, ...local.membros])];
    } else {
      merged.push({ id: local.id, nome: local.nome, membros: [...local.membros] });
    }
  }
  return analyticsNormalizeGroups(merged);
}
function analyticsGroupStats(grupo, visitantes) {
  const byId = new Map((visitantes || []).map(v => [v.visitor_id, v]));
  const presentes = (grupo?.membros || []).map(id => byId.get(id)).filter(Boolean);
  const sum = fn => presentes.reduce((total, v) => total + (Number(fn(v)) || 0), 0);
  const likes = presentes.filter(v => v.reacao === 'like').length;
  const dislikes = presentes.filter(v => v.reacao === 'dislike').length;
  return {
    pessoas: (grupo?.membros || []).length,
    presentes: presentes.length,
    ultimoAcesso: presentes.reduce((max, v) => (!max || new Date(v.ultimoAcesso) > new Date(max) ? v.ultimoAcesso : max), null),
    tempoTotalSeg: sum(v => v.tempoTotalSeg),
    acessos: sum(v => v.acessos || v.visitas),
    rolagemMax: presentes.reduce((max, v) => Math.max(max, Number(v.rolagem) || 0), 0),
    galeria: sum(v => v.galeria),
    slider: sum(v => v.slider),
    likes, dislikes,
    semReacao: presentes.length - likes - dislikes
  };
}
function analyticsGroupReactionText(stats) {
  const parts = [];
  if (stats.likes) parts.push('Gostei ' + stats.likes);
  if (stats.dislikes) parts.push('Não gostei ' + stats.dislikes);
  return parts.length ? parts.join(' · ') : 'Sem reação';
}
/* Toda mudança vale na tela na hora, grava local e empurra pro servidor;
 * se as tabelas ainda não existirem, fica só local até a migration. */
function analyticsGroupsChanged(message) {
  analyticsState.grupos = analyticsNormalizeGroups(analyticsGroups());
  analyticsGroupsSaveLocal(false);
  page();
  /* Primeiro contato com o servidor é sempre leitura+merge (load);
   * só empurra estado inteiro depois que ele já foi lido, pra um
   * envio velho não atropelar pasta criada no outro aparelho. */
  if (analyticsState.gruposServer === true) analyticsGroupsPush();
  else if (analyticsState.gruposServer === null) analyticsGroupsLoad();
  if (message) say(message);
}
function analyticsCreateGroup(nome) {
  const clean = String(nome || '').trim().slice(0, 80);
  if (!clean) return null;
  const grupo = { id: analyticsNewGroupId(), nome: clean, membros: [] };
  analyticsGroups().push(grupo);
  analyticsGroupsChanged();
  return grupo;
}
function analyticsRenameGroup(groupId, nome) {
  const clean = String(nome || '').trim().slice(0, 80);
  const grupo = analyticsGroups().find(g => g.id === groupId);
  if (!grupo || !clean) return false;
  grupo.nome = clean;
  analyticsGroupsChanged('Pasta renomeada para ' + clean + '.');
  return true;
}
function analyticsDeleteGroup(groupId) {
  const grupo = analyticsGroups().find(g => g.id === groupId);
  if (!grupo) return false;
  analyticsState.grupos = analyticsGroups().filter(g => g.id !== groupId);
  if (analyticsState.groupId === groupId) analyticsState.groupId = null;
  analyticsGroupsChanged('Pasta ' + grupo.nome + ' excluída. As pessoas e os acessos continuam.');
  return true;
}
/* Atribuir move (exclusividade); groupId null tira da pasta. */
function analyticsAssignVisitors(visitorIds, groupId) {
  const ids = [...new Set((visitorIds || []).map(id => String(id || '').trim()).filter(Boolean))];
  if (!ids.length) return false;
  for (const g of analyticsGroups()) g.membros = g.membros.filter(id => !ids.includes(id));
  const destino = groupId ? analyticsGroups().find(g => g.id === groupId) : null;
  if (destino) destino.membros = [...new Set([...destino.membros, ...ids])];
  analyticsGroupsChanged();
  return true;
}
async function analyticsGroupsRequest(action, body) {
  const session = await db.auth.getSession();
  const response = await fetch('/api/owner-profile?action=' + action, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + (session.data.session?.access_token || ''),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Não foi possível sincronizar as pastas.');
  return result;
}
async function analyticsGroupsPush() {
  if (analyticsState.gruposPushing) { analyticsState.gruposPushQueued = true; return; }
  analyticsState.gruposPushing = true;
  const snapshot = JSON.stringify(analyticsGroups());
  try {
    const result = await analyticsGroupsRequest('analytics-groups-save', { grupos: JSON.parse(snapshot) });
    if (result.pendingMigration) {
      analyticsState.gruposServer = false;
    } else {
      analyticsState.gruposServer = true;
      /* Só marca sincronizado se nada mudou durante o envio. */
      if (JSON.stringify(analyticsGroups()) === snapshot) analyticsGroupsSaveLocal(true);
    }
  } catch {
    /* Sem rede/servidor: fica local e tenta de novo na próxima abertura. */
  } finally {
    analyticsState.gruposPushing = false;
    if (analyticsState.gruposPushQueued) {
      analyticsState.gruposPushQueued = false;
      analyticsGroupsPush();
    }
  }
}
async function analyticsGroupsLoad(force = false) {
  if (analyticsState.gruposLoading) return;
  if (analyticsState.gruposTried && !force) return;
  analyticsState.gruposLoading = true;
  analyticsState.gruposTried = true;
  try {
    /* Não ler o servidor com um envio em voo: ele gravaria estado
     * velho por cima do que a leitura acabou de trazer. */
    while (analyticsState.gruposPushing) await new Promise(r => setTimeout(r, 50));
    const result = await analyticsGroupsRequest('analytics-groups');
    if (result.pendingMigration) {
      /* Tabelas ainda não existem: pastas vivem neste aparelho. */
      analyticsState.gruposServer = false;
      analyticsState.grupos = analyticsGroupsLocal().grupos;
      return;
    }
    analyticsState.gruposServer = true;
    const serverGroups = analyticsNormalizeGroups(result.grupos);
    const local = analyticsGroupsLocal();
    if (!local.exists || local.synced) {
      /* Servidor é a fonte da verdade (vale no celular e no PC). */
      analyticsState.grupos = serverGroups;
      analyticsGroupsSaveLocal(true);
    } else if (!local.grupos.length && serverGroups.length) {
      /* Aparelho esvaziou as pastas sem sincronizar: vale o local. */
      analyticsState.grupos = [];
      analyticsGroupsSaveLocal(false);
      analyticsGroupsPush();
    } else {
      /* Organizado local antes das tabelas existirem: une e sobe. */
      analyticsState.grupos = analyticsMergeGroups(serverGroups, local.grupos);
      analyticsGroupsSaveLocal(false);
      analyticsGroupsPush();
    }
  } catch {
    analyticsState.grupos = analyticsGroupsLocal().grupos;
  } finally {
    analyticsState.gruposLoading = false;
    if (state.page === 'acessos' && !analyticsState.visitorId) page();
  }
}
/* GRUPOS-ACESSOS-FIM */

async function analyticsClear(mode) {
  if (analyticsState.clearing) return;
  const teamIds = analyticsTeamIds();
  if (mode === 'team' && !teamIds.length) {
    say('Nenhum aparelho marcado como equipe ainda. Marque este aparelho ou um visitante como equipe primeiro.', true);
    return;
  }
  const question = mode === 'all'
    ? 'Limpar TODOS os acessos registrados? Isso apaga o histórico de todos os visitantes e a numeração recomeça do #1.'
    : 'Limpar só os acessos dos aparelhos marcados como equipe (' + teamIds.length + ')? Os acessos dos clientes ficam.';
  if (!confirm(question)) return;
  analyticsState.clearing = true; page();
  try {
    const session = await db.auth.getSession();
    const response = await fetch('/api/owner-profile?action=' + (mode === 'all' ? 'analytics-clear-all' : 'analytics-clear-team'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session.data.session?.access_token || '') },
      body: JSON.stringify(mode === 'team' ? { visitorIds: teamIds } : {})
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Não foi possível limpar os acessos.');
    if (result.pendingMigration) {
      say('A tabela de acessos ainda não existe no Supabase (migration pendente), então não há o que limpar.', true);
    } else {
      say(mode === 'all'
        ? 'Todos os acessos foram limpos' + (result.deleted ? ' (' + result.deleted + ' registros)' : '') + '. A numeração recomeça do #1.'
        : 'Acessos da equipe limpos' + (result.deleted ? ' (' + result.deleted + ' registros)' : '') + '.');
    }
    analyticsState.visitorId = null;
    analyticsState.homeId = null;
    analyticsState.loaded = false;
    analyticsMarkSeen();
    await loadAnalytics(true);
  } catch (error) {
    say(error.message || 'Não foi possível limpar os acessos.', true);
  } finally {
    analyticsState.clearing = false;
    if (state.page === 'acessos') page();
  }
}
function analyticsDuration(seconds) {
  if (seconds == null) return '—';
  const s = Math.max(0, Math.round(seconds));
  return Math.floor(s / 60) + 'min ' + (s % 60) + 's';
}
function analyticsWhen(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const day = new Date(d); day.setHours(0, 0, 0, 0);
  const diff = Math.round((today - day) / 86400000);
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (diff === 0) return 'hoje, ' + time;
  if (diff === 1) return 'ontem, ' + time;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + time;
}
function analyticsHomeName(id) {
  const home = state.homes.find(h => h.id === id);
  return home ? (home.apelido_privado || home.titulo || 'Imóvel sem título') : 'Imóvel removido';
}
const analyticsClickLabels = {
  share_click: 'Compartilhar/copiar', expand_click: 'Ver mais', location_click: 'Localização',
  gallery_open: 'Galeria', counter_click: 'Contador de fotos', slider_open: 'Slider de fotos', slider_nav: 'Navegação no slider', room_click: 'Fotos de cômodo', amenity_click: 'Comodidade', like_click: 'Gostei', dislike_click: 'Não gostei', reaction_remove: 'Removeu o like/dislike', reserve_click: 'Falar com o corretor', phone_click: 'Telefone', contact_click: 'Contato',
  availability_click: 'Disponibilidade'
};
const analyticsSectionLabel = { fotos: 'viu as fotos', descricao: 'leu a descrição', comodidades: 'viu as comodidades', calendario: 'viu o calendário', avaliacoes: 'viu as avaliações', corretor: 'viu o corretor', contato: 'chegou ao contato', fim: 'foi até o fim' };
const analyticsSectionName = { fotos: 'Fotos', descricao: 'Descrição', comodidades: 'Comodidades', calendario: 'Calendário/preços', avaliacoes: 'Avaliações', corretor: 'Corretor', fim: 'Fim da página' };
const analyticsOriginLabel = { 'link-erica': 'link da Érica', 'link-andre': 'link do André', whatsapp: 'WhatsApp', google: 'Google', instagram: 'Instagram', facebook: 'Facebook', direto: 'link direto', outros: 'outra origem' };
function analyticsOriginText(origin){
 const value=String(origin||'');
 const match=value.match(/^link-corretor-([a-z0-9-]+)-([0-9a-f]{8})$/i);
 if(match)return 'link de '+match[1].split('-').filter(Boolean).map(part=>part.charAt(0).toUpperCase()+part.slice(1)).join(' ');
 return analyticsOriginLabel[value]||value||'link direto';
}
function analyticsBrokerFolder(v){
 const origin=String(v?.origem||'').toLowerCase();
 if(origin==='link-andre')return {id:'andre',name:'André'};
 if(origin==='link-erica')return {id:'erica',name:'Érica'};
 const match=origin.match(/^link-corretor-([a-z0-9-]+)-[0-9a-f]{8}$/i);
 if(!match)return null;
 const raw=match[1].split('-').filter(Boolean);
 const name=raw.map(part=>part.charAt(0).toUpperCase()+part.slice(1)).join(' ');
 if(/^(andre|andre-bronca|andre60|andre-bronca60|andre-60)$/i.test(match[1]))return {id:'andre',name:'André'};
 if(/^(erica|erica-bronca)$/i.test(match[1]))return {id:'erica',name:'Érica'};
 return {id:match[1],name};
}
function analyticsBrokerFolderDetailHtml(folderId,visitors){
 const people=(visitors||[]).filter(v=>analyticsBrokerFolder(v)?.id===folderId)
  .sort((a,b)=>new Date(b.ultimoAcesso)-new Date(a.ultimoAcesso));
 const folder=people.map(analyticsBrokerFolder).find(Boolean)||({id:folderId,name:folderId==='andre'?'André':folderId==='erica'?'Érica':folderId});
 const back='<button type="button" class="btn secondary analytics-back" data-analytics-broker-back>‹ Voltar às pastas</button>';
 return back+'<p class="analytics-breadcrumb">Acessos › '+safe(folder.name)+'</p><h2 class="analytics-home-title">'+safe(folder.name)+'</h2>'+
  '<p class="field-help">Visitantes que acessaram anúncios pelos links deste corretor.</p>'+
  analyticsPersonCardsHtml(people,'<section class="panel analytics-panel"><p class="field-help">Nenhum visitante registrado nesta pasta nos últimos 30 dias.</p></section>');
}
function analyticsBrokerFolderCardHtml(folder,visitors){
 const group={id:'broker:'+folder.id,nome:folder.name,membros:folder.people.map(v=>v.visitor_id)};
 const stats=analyticsGroupStats(group,visitors);
 const row=(label,value)=>'<div class="analytics-report-row"><span>'+label+'</span><b>'+value+'</b></div>';
 return '<div class="analytics-person-wrap"><button type="button" class="analytics-person analytics-group-card" data-analytics-broker-folder="'+safe(folder.id)+'">'+
  '<span class="analytics-person-head"><span class="analytics-folder-icon">'+ANALYTICS_FOLDER_SVG+'</span><b>'+safe(folder.name)+'</b><small>'+folder.people.length+' visitante(s) · '+(stats.ultimoAcesso?'último acesso '+safe(analyticsWhen(stats.ultimoAcesso)):'sem acessos recentes')+'</small></span>'+
  '<span class="analytics-report">'+row('Acessos',stats.acessos)+row('Tempo',analyticsDuration(stats.tempoTotalSeg))+'</span></button></div>';
}
const analyticsDeviceLabel = { celular: 'celular', tablet: 'tablet', pc: 'computador' };
function analyticsVisitorName(v) {
  return v.nome || ('#' + (v.codigo || '?'));
}
function analyticsClicksText(cliques) {
  return Object.entries(cliques || {})
    .filter(([, n]) => n > 0)
    .map(([type, n]) => (analyticsClickLabels[type] || type).toLowerCase() + (n > 1 ? ' ×' + n : ''))
    .join(' · ');
}
/* Relatório da pessoa dentro do card: rolagem máxima, aberturas da
 * galeria, tempo TOTAL somando as sessões e número de acessos. */
function analyticsReportHtml(v) {
  const galeria = v.galeria || 0;
  const slider = v.slider || 0;
  const row = (label, value, cls) => '<div class="analytics-report-row"><span>' + label + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + value + '</b></div>';
  const reacao = v.reacao === 'like' ? row('Reação', 'Gostei', 'analytics-like')
    : v.reacao === 'dislike' ? row('Reação', 'Não gostei', 'analytics-dislike')
    : row('Reação', 'Sem reação');
  return '<div class="analytics-report">' +
    reacao +
    row('Rolagem', (v.rolagem || 0) + '%') +
    row('Galeria', galeria + (galeria === 1 ? ' vez' : ' vezes')) +
    row('Slider', slider + (slider === 1 ? ' vez' : ' vezes')) +
    row('Tempo', analyticsDuration(v.tempoTotalSeg || 0)) +
    row('Acessos', v.acessos || v.visitas || 0) +
    '</div>';
}
/* Ações da tela Acessos num menu flutuante na página (botão flutuante
 * que abre as opções), sem textos explicativos na tela. */
function analyticsActionsHtml() {
  const ownId = analyticsOwnVisitorId();
  const teamIds = analyticsTeamIds();
  const ownMarked = Boolean(ownId && teamIds.includes(ownId));
  const busy = analyticsState.clearing ? ' disabled' : '';
  return '<div class="analytics-fab-wrap">' +
    '<div class="analytics-fab-menu" role="menu" aria-label="Opções de acessos">' +
    '<button type="button" role="menuitem" id="analytics-new-group"' + busy + '>Novo grupo</button>' +
    '<button type="button" role="menuitem" id="analytics-select-mode"' + busy + '>Selecionar pessoas</button>' +
    '<button type="button" role="menuitem" id="analytics-refresh"' + busy + '>Atualizar</button>' +
    '<button type="button" role="menuitem" id="analytics-mark-device"' + busy + '>' + (ownMarked ? 'Este aparelho é da equipe ✓' : 'Marcar este aparelho como equipe') + '</button>' +
    '<button type="button" role="menuitem" id="analytics-clear-team"' + busy + '>Limpar acessos da equipe</button>' +
    '<button type="button" role="menuitem" class="analytics-danger" id="analytics-clear-all"' + busy + '>Limpar todos os acessos</button>' +
    '</div>' +
    '<button type="button" class="analytics-fab" id="analytics-menu-btn" aria-haspopup="true" aria-expanded="false" aria-label="Opções de acessos">•••</button>' +
    '</div>';
}
/* Vínculo com lead do BancoLead (vem em data.vinculos): casa pelo nome
 * normalizado ou por qualquer aparelho da pessoa. */
function analyticsLeadLinkFor(v) {
  const links = analyticsState.data?.vinculos || [];
  const ids = v.visitor_ids?.length ? v.visitor_ids : [v.visitor_id];
  return links.find(l => (v.nome_normalizado && l.nome_normalizado === v.nome_normalizado)
    || (l.visitor_ids || []).some(id => ids.includes(id))) || null;
}
function analyticsPersonCardHtml(v) {
  const teamIds = analyticsTeamIds();
  const selected = analyticsState.selected.includes(v.visitor_id);
  return '<div class="analytics-person-wrap' + (analyticsState.selecting ? ' is-selecting' : '') + (selected ? ' is-selected' : '') + '">' +
    '<button type="button" class="analytics-person" data-analytics-visitor="' + safe(v.visitor_id) + '"' + (analyticsState.selecting ? ' aria-pressed="' + (selected ? 'true' : 'false') + '"' : '') + '>' +
      '<span class="analytics-check" aria-hidden="true">' + (selected ? '✓' : '') + '</span>' +
      '<span class="analytics-person-head"><b>' + safe(analyticsVisitorName(v)) + '</b>' +
      (teamIds.includes(v.visitor_id) ? '<span class="analytics-team-badge">equipe</span>' : '') +
      (() => { const link = analyticsLeadLinkFor(v); return link ? '<span class="analytics-lead-badge">Lead · ' + safe(link.lead_nome) + '</span>' : ''; })() +
      (v.corretorAtribuidoNome ? '<span class="analytics-lead-badge">Responsável · ' + safe(v.corretorAtribuidoNome) + '</span>' : '') +
      '<small>último acesso ' + safe(analyticsWhen(v.ultimoAcesso)) + '</small></span>' +
      analyticsReportHtml(v) +
    '</button>' +
    '<button type="button" class="analytics-person-menu-btn" data-analytics-person-menu="' + safe(v.visitor_id) + '" aria-label="Opções de ' + safe(analyticsVisitorName(v)) + '">•••</button>' +
  '</div>';
}
/* Pessoa da pasta sem acesso nos últimos 30 dias: continua na pasta,
 * dá pra tirar pelo •••; não inventa nome nem acesso. */
function analyticsGhostPersonHtml(visitorId) {
  const codigo = String(visitorId || '').replace(/-/g, '').slice(-6).toUpperCase();
  return '<div class="analytics-person-wrap">' +
    '<div class="analytics-person is-ghost">' +
      '<span class="analytics-person-head"><b>Aparelho ' + safe(codigo) + '</b>' +
      '<small>sem acessos nos últimos 30 dias</small></span>' +
    '</div>' +
    '<button type="button" class="analytics-person-menu-btn" data-analytics-person-menu="' + safe(visitorId) + '" aria-label="Opções deste aparelho">•••</button>' +
  '</div>';
}
function analyticsPersonCardsHtml(list, emptyHtml) {
  if (!list?.length) {
    return emptyHtml || '<section class="panel analytics-panel"><p class="field-help">Nenhum acesso registrado ainda. Assim que alguém abrir um anúncio, a pessoa aparece aqui como #1.</p></section>';
  }
  return '<div class="analytics-people">' + list.map(analyticsPersonCardHtml).join('') + '</div>';
}
function analyticsGroupCardHtml(grupo, visitantes) {
  const stats = analyticsGroupStats(grupo, visitantes);
  const row = (label, value) => '<div class="analytics-report-row"><span>' + label + '</span><b>' + value + '</b></div>';
  return '<div class="analytics-person-wrap">' +
    '<button type="button" class="analytics-person analytics-group-card" data-analytics-group="' + safe(grupo.id) + '">' +
      '<span class="analytics-person-head"><span class="analytics-folder-icon">' + ANALYTICS_FOLDER_SVG + '</span><b>' + safe(grupo.nome) + '</b>' +
      '<small>' + (stats.ultimoAcesso ? 'último acesso ' + safe(analyticsWhen(stats.ultimoAcesso)) : 'sem acessos recentes') + '</small></span>' +
      '<span class="analytics-report">' +
        row('Pessoas', stats.pessoas) +
        row('Tempo', analyticsDuration(stats.tempoTotalSeg)) +
        row('Acessos', stats.acessos) +
        row('Reações', safe(analyticsGroupReactionText(stats))) +
      '</span>' +
    '</button>' +
    '<button type="button" class="analytics-person-menu-btn" data-analytics-group-menu="' + safe(grupo.id) + '" aria-label="Opções da pasta ' + safe(grupo.nome) + '">•••</button>' +
  '</div>';
}
function analyticsSelectBarHtml() {
  if (!analyticsState.selecting) return '';
  const n = analyticsState.selected.length;
  return '<div class="analytics-select-bar"><b>' + n + (n === 1 ? ' selecionada' : ' selecionadas') + '</b>' +
    '<button type="button" class="btn secondary" id="analytics-select-cancel">Cancelar</button>' +
    '<button type="button" class="btn primary" id="analytics-select-assign"' + (n ? '' : ' disabled') + '>Atribuir a grupo</button></div>';
}
function analyticsGroupDetailHtml(grupo, visitantes) {
  const back = '<button type="button" class="btn secondary analytics-back" data-analytics-group-back>‹ Voltar aos acessos</button>';
  if (!grupo) return back + '<section class="panel analytics-panel"><p class="field-help">Pasta não encontrada.</p></section>';
  const stats = analyticsGroupStats(grupo, visitantes);
  const byId = new Map((visitantes || []).map(v => [v.visitor_id, v]));
  const presentes = grupo.membros.map(id => byId.get(id)).filter(Boolean)
    .sort((a, b) => new Date(b.ultimoAcesso) - new Date(a.ultimoAcesso));
  const fantasmas = grupo.membros.filter(id => !byId.has(id));
  const row = (label, value, cls) => '<div class="analytics-report-row"><span>' + label + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + value + '</b></div>';
  const aggregates = '<section class="panel analytics-panel"><div class="analytics-report">' +
    row('Pessoas', stats.pessoas) +
    row('Acessos', stats.acessos) +
    row('Tempo total', analyticsDuration(stats.tempoTotalSeg)) +
    row('Maior rolagem', stats.rolagemMax + '%') +
    row('Galeria', stats.galeria + (stats.galeria === 1 ? ' vez' : ' vezes')) +
    row('Slider', stats.slider + (stats.slider === 1 ? ' vez' : ' vezes')) +
    row('Gostei', stats.likes, stats.likes ? 'analytics-like' : '') +
    row('Não gostei', stats.dislikes, stats.dislikes ? 'analytics-dislike' : '') +
    '</div></section>';
  const people = (presentes.length || fantasmas.length)
    ? '<h2 class="analytics-section-title">Pessoas</h2><div class="analytics-people">' +
      presentes.map(analyticsPersonCardHtml).join('') + fantasmas.map(analyticsGhostPersonHtml).join('') + '</div>'
    : '<section class="panel analytics-panel"><p class="field-help">Pasta vazia. Volte aos acessos, toque nos ••• de uma pessoa ou selecione várias para jogar aqui dentro.</p></section>';
  return back +
    '<p class="analytics-breadcrumb">Acessos › ' + safe(grupo.nome) + '</p>' +
    '<div class="analytics-group-head"><span class="analytics-folder-icon">' + ANALYTICS_FOLDER_SVG + '</span>' +
    '<h2 class="analytics-home-title">' + safe(grupo.nome) + '</h2>' +
    '<button type="button" class="analytics-group-head-menu" data-analytics-group-menu="' + safe(grupo.id) + '" aria-label="Opções da pasta ' + safe(grupo.nome) + '">•••</button></div>' +
    aggregates + people + analyticsSelectBarHtml();
}
function analyticsListHtml(visitantes) {
  const grupos = analyticsGroups();
  const brokerMap=new Map([['andre',{id:'andre',name:'André',people:[]}],['erica',{id:'erica',name:'Érica',people:[]}]]);
  for(const v of visitantes||[]){
    const folder=analyticsBrokerFolder(v);
    if(!folder)continue;
    if(!brokerMap.has(folder.id))brokerMap.set(folder.id,{...folder,people:[]});
    brokerMap.get(folder.id).people.push(v);
  }
  const brokerFolders=[...brokerMap.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  let html = '';
  if (brokerFolders.length) {
    html += '<h2 class="analytics-section-title">Equipe · acessos por corretor</h2><div class="analytics-people analytics-groups">' +
      brokerFolders.map(folder=>analyticsBrokerFolderCardHtml(folder,visitantes)).join('') + '</div>';
  }
  if (grupos.length) {
    html += '<h2 class="analytics-section-title">Pastas personalizadas</h2><div class="analytics-people analytics-groups">' +
      grupos.map(g => analyticsGroupCardHtml(g, visitantes)).join('') + '</div>';
  }
  /* Sem seção "Outras origens": a lista mostra só pastas (corretor ou
   * personalizadas). Quem veio sem link de corretor continua contado
   * nos números do topo, mas não vira card solto aqui. */
  if (!(visitantes || []).length && !grupos.length && !brokerFolders.length) {
    html += analyticsPersonCardsHtml([]);
  }
  return html + analyticsSelectBarHtml();
}
/* Folhas (sheets) das pastas: atribuir, nomear/renomear e menu da pasta,
 * no mesmo modal do resto do BancoImob. */
function openAnalyticsSheet(title, subtitle, bodyHtml) {
  const overlay = document.createElement('div');
  overlay.className = 'backdrop';
  overlay.innerHTML = '<section class="modal analytics-sheet" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">ACESSOS</small><h2>' + safe(title) + '</h2>' +
    (subtitle ? '<p class="field-help">' + safe(subtitle) + '</p>' : '') +
    '</div><button type="button" data-sheet-close aria-label="Fechar">×</button></div>' + bodyHtml + '</section>';
  document.body.append(overlay);
  const close = () => uxClose(overlay);
  overlay.querySelector('[data-sheet-close]').onclick = close;
  overlay.onclick = e => { if (e.target === overlay) close(); };
  return { overlay, close };
}
function analyticsExitSelecting() {
  analyticsState.selecting = false;
  analyticsState.selected = [];
}
async function openAnalyticsBrokerAssignSheet(visitorId) {
  if (!isAdmin()) return;
  const visitor = (analyticsState.data?.visitantesDetalhe || []).find(v => v.visitor_id === visitorId);
  if (!visitor) return;
  try {
    const result = await teamApi('GET');
    const users = (result.users || []).filter(user => user.role !== 'Administrador' && (user.active !== false || user.id === visitor.corretorAtribuidoId));
    const options = ['<option value="">Sem responsável</option>'].concat(users.map(user => {
      const name = user.profile?.display_name || user.name || user.email;
      return '<option value="' + safe(user.id) + '"' + (user.id === visitor.corretorAtribuidoId ? ' selected' : '') + '>' + safe(name) + '</option>';
    })).join('');
    const body = '<label class="analytics-broker-assign-field">Corretor responsável<select id="analytics-broker-assign-select">' + options + '</select></label><div class="team-edit-actions"><button type="button" class="btn secondary" data-broker-assign-cancel>Cancelar</button><button type="button" class="btn primary" data-broker-assign-save>Salvar atribuição</button></div>';
    const { overlay, close } = openAnalyticsSheet('Reatribuir cliente', analyticsVisitorName(visitor), body);
    overlay.querySelector('[data-broker-assign-cancel]').onclick = close;
    overlay.querySelector('[data-broker-assign-save]').onclick = async buttonEvent => {
      const button = buttonEvent.currentTarget;
      const brokerUserId = overlay.querySelector('#analytics-broker-assign-select')?.value || '';
      uxSetBusy(button, true, 'Salvando…');
      try {
        const session = await db.auth.getSession();
        const response = await fetch('/api/owner-profile?action=analytics-assign-broker', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session.data.session?.access_token || '') },
          body: JSON.stringify({ visitorId, brokerUserId })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Não foi possível reatribuir o cliente.');
        close();
        analyticsState.loaded = false;
        await loadAnalytics(true);
        page();
        say(brokerUserId ? 'Cliente reatribuído ao corretor.' : 'Responsável removido do cliente.');
      } catch (error) {
        say(error.message || 'Não foi possível salvar a atribuição.', true);
        uxSetBusy(button, false);
      }
    };
  } catch (error) {
    say(error.message || 'Não foi possível carregar a equipe.', true);
  }
}
function openAnalyticsAssignSheet(visitorIds) {
  const ids = [...new Set((visitorIds || []).filter(Boolean))];
  if (!ids.length) return;
  const visitantes = analyticsState.data?.visitantesDetalhe || [];
  const names = ids.map(id => {
    const v = visitantes.find(x => x.visitor_id === id);
    return v ? analyticsVisitorName(v) : 'Aparelho ' + String(id).replace(/-/g, '').slice(-6).toUpperCase();
  });
  const grupos = analyticsGroups();
  const anyAssigned = ids.some(id => analyticsGroupOf(id));
  const items = grupos.map(g => {
    const current = ids.every(id => g.membros.includes(id));
    return '<button type="button" class="analytics-sheet-item' + (current ? ' is-current' : '') + '" data-assign-group="' + safe(g.id) + '">' +
      '<span class="analytics-folder-icon">' + ANALYTICS_FOLDER_SVG + '</span><span class="analytics-sheet-item-text"><b>' + safe(g.nome) + '</b><small>' +
      g.membros.length + (g.membros.length === 1 ? ' pessoa' : ' pessoas') + '</small></span>' +
      (current ? '<span class="analytics-sheet-check" aria-hidden="true">✓</span>' : '') + '</button>';
  }).join('');
  const body = '<div class="analytics-sheet-list">' +
    (ids.length === 1 ? '<button type="button" class="analytics-sheet-item" data-visitor-rename><span class="analytics-sheet-item-text"><b>Alterar nome do visitante</b><small>Nome interno, visível somente no BancoImob</small></span></button>' : '') +
    (ids.length === 1 ? '<button type="button" class="analytics-sheet-item" data-visitor-link-lead><span class="analytics-sheet-item-text"><b>Vincular a lead</b><small>Lead do BancoLead desta pessoa</small></span></button>' : '') +
    (ids.length === 1 && isAdmin() ? '<button type="button" class="analytics-sheet-item" data-visitor-assign-broker><span class="analytics-sheet-item-text"><b>Reatribuir corretor</b><small>Definir quem é o responsável por este cliente</small></span></button>' : '') +
    items +
    '<button type="button" class="analytics-sheet-item" data-assign-new><span class="analytics-sheet-item-text"><b>Novo grupo…</b></span></button>' +
    (anyAssigned ? '<button type="button" class="analytics-sheet-item analytics-danger" data-assign-remove><span class="analytics-sheet-item-text"><b>Remover do grupo</b></span></button>' : '') +
    '</div>';
  const { overlay, close } = openAnalyticsSheet('Atribuir a grupo', ids.length === 1 ? names[0] : ids.length + ' pessoas', body);
  const renameBtn = overlay.querySelector('[data-visitor-rename]');
  if (renameBtn && ids.length === 1) renameBtn.onclick = () => {
    const visitor = visitantes.find(v => v.visitor_id === ids[0]);
    close();
    openAnalyticsGroupNameSheet('Identificar visitante', visitor?.nome || '', 'Salvar nome', async nome => {
      try {
        const session = await db.auth.getSession();
        const response = await fetch('/api/owner-profile?action=analytics-rename-visitor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session.data.session?.access_token || '') },
          body: JSON.stringify({ visitorId: ids[0], name: nome })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Não foi possível alterar o nome.');
        if (analyticsState.data?.visitantesDetalhe) analyticsState.data.visitantesDetalhe.forEach(v => { if (v.visitor_id === ids[0]) { v.nome = nome; v.identificado = true; } });
        analyticsState.loaded = false;
        say('Visitante identificado como ' + nome + '.');
        await loadAnalytics(true);
      } catch (error) { say(error.message || 'Não foi possível alterar o nome.', true); }
    });
  };
  const linkBtn = overlay.querySelector('[data-visitor-link-lead]');
  if (linkBtn && ids.length === 1) linkBtn.onclick = () => { close(); openAnalyticsLeadLinkSheet(ids[0]); };
  const brokerAssignBtn = overlay.querySelector('[data-visitor-assign-broker]');
  if (brokerAssignBtn && ids.length === 1) brokerAssignBtn.onclick = () => { close(); openAnalyticsBrokerAssignSheet(ids[0]); };
  overlay.querySelectorAll('[data-assign-group]').forEach(btn => btn.onclick = () => {
    const grupo = grupos.find(g => g.id === btn.dataset.assignGroup);
    analyticsExitSelecting();
    analyticsAssignVisitors(ids, btn.dataset.assignGroup);
    close();
    say((ids.length === 1 ? names[0] : ids.length + ' pessoas') + ' na pasta ' + (grupo ? grupo.nome : '') + '.');
  });
  overlay.querySelector('[data-assign-new]').onclick = () => {
    close();
    openAnalyticsGroupNameSheet('Novo grupo', '', 'Criar e atribuir', nome => {
      const grupo = analyticsCreateGroup(nome);
      if (!grupo) return;
      analyticsExitSelecting();
      analyticsAssignVisitors(ids, grupo.id);
      say((ids.length === 1 ? names[0] : ids.length + ' pessoas') + ' na pasta ' + grupo.nome + '.');
    });
  };
  const removeBtn = overlay.querySelector('[data-assign-remove]');
  if (removeBtn) removeBtn.onclick = () => {
    analyticsExitSelecting();
    analyticsAssignVisitors(ids, null);
    close();
    say((ids.length === 1 ? names[0] : ids.length + ' pessoas') + ' fora da pasta.');
  };
}

/* Seletor de lead do BancoLead para vincular à pessoa de Acessos:
 * busca por nome/telefone, nome parecido primeiro (servidor ordena),
 * vincular/trocar/desvincular pelo mesmo lugar. */
async function openAnalyticsLeadLinkSheet(visitorId) {
  const visitantes = analyticsState.data?.visitantesDetalhe || [];
  const visitor = visitantes.find(v => v.visitor_id === visitorId);
  const nomePessoa = visitor ? analyticsVisitorName(visitor) : 'Visitante';
  const atual = visitor ? analyticsLeadLinkFor(visitor) : null;
  const body = '<div class="analytics-lead-link">' +
    (atual ? '<p class="field-help">Vinculado a <b>' + safe(atual.lead_nome) + '</b>' + (atual.lead_telefone ? ' · ' + safe(atual.lead_telefone) : '') + '</p>' : '') +
    '<label class="analytics-lead-search">Buscar lead<input type="search" data-lead-link-search placeholder="Nome ou telefone" autocomplete="off"></label>' +
    '<div class="analytics-sheet-list" data-lead-link-list>'+skeletonHtml('Carregando leads do BancoLead','row',3)+'</div>' +
    (atual ? '<button type="button" class="analytics-sheet-item analytics-danger" data-lead-link-unlink><span class="analytics-sheet-item-text"><b>Desvincular</b></span></button>' : '') +
    '</div>';
  const { overlay, close } = openAnalyticsSheet('Vincular a lead', nomePessoa, body);
  const listEl = overlay.querySelector('[data-lead-link-list]');
  const searchEl = overlay.querySelector('[data-lead-link-search]');
  let leads = [];
  const renderList = () => {
    const q = String(searchEl.value || '').trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const shown = leads.filter(l => !q || String(l.nome || '').toLowerCase().includes(q)
      || (digits && String(l.telefone || '').replace(/\D/g, '').includes(digits)));
    listEl.innerHTML = shown.length ? shown.map(l =>
      '<button type="button" class="analytics-sheet-item' + (atual && atual.lead_id === l.id ? ' is-current' : '') + '" data-lead-link-id="' + safe(l.id) + '">' +
      '<span class="analytics-sheet-item-text"><b>' + safe(l.nome) + '</b><small>' + safe(l.telefone || 'sem telefone') +
      (l.vinculado_nome && !(atual && atual.lead_id === l.id) ? ' · já vinculado a ' + safe(l.vinculado_nome) : '') + '</small></span>' +
      (atual && atual.lead_id === l.id ? '<span class="analytics-sheet-check" aria-hidden="true">✓</span>' : '') + '</button>'
    ).join('') : '<p class="field-help">Nenhum lead encontrado.</p>';
    listEl.querySelectorAll('[data-lead-link-id]').forEach(btn => btn.onclick = () => saveLink(btn.dataset.leadLinkId, false));
  };
  const saveLink = async (leadId, unlink) => {
    try {
      const session = await db.auth.getSession();
      const response = await fetch('/api/owner-profile?action=lead-link-set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session.data.session?.access_token || '') },
        body: JSON.stringify({
          leadId, unlink,
          nomeNormalizado: visitor?.nome_normalizado || '',
          nome: visitor?.nome || '',
          visitorIds: visitor?.visitor_ids?.length ? visitor.visitor_ids : [visitorId],
          acessos: visitor?.acessos || 0,
          imoveis: visitor?.imoveis?.length || 0
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Não foi possível salvar o vínculo.');
      close();
      say(unlink ? nomePessoa + ' desvinculado do lead.' : nomePessoa + ' vinculado a ' + (result.lead?.nome || 'lead') + '.');
      analyticsState.loaded = false;
      await loadAnalytics(true);
    } catch (error) { say(error.message || 'Não foi possível salvar o vínculo.', true); }
  };
  const unlinkBtn = overlay.querySelector('[data-lead-link-unlink]');
  if (unlinkBtn && atual) unlinkBtn.onclick = () => saveLink(atual.lead_id, true);
  searchEl.oninput = renderList;
  try {
    const session = await db.auth.getSession();
    const response = await fetch('/api/owner-profile?action=lead-link-list&nome=' + encodeURIComponent(visitor?.nome || ''), {
      headers: { Authorization: 'Bearer ' + (session.data.session?.access_token || '') }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Não foi possível carregar os leads.');
    leads = Array.isArray(result.leads) ? result.leads : [];
    renderList();
  } catch (error) {
    listEl.innerHTML = '<p class="field-help">' + safe(error.message || 'Não foi possível carregar os leads do BancoLead.') + '</p>';
  }
}
function openAnalyticsGroupNameSheet(title, initial, submitLabel, onSubmit) {
  const body = '<form class="form" id="analytics-group-name-form"><label>Nome da pasta' +
    '<input name="nome" type="text" maxlength="80" autocomplete="off" placeholder="Ex.: Ana Luiza" value="' + safe(initial || '') + '" required></label>' +
    '<div class="actions"><button type="button" class="btn secondary" data-sheet-cancel>Cancelar</button>' +
    '<button type="submit" class="btn primary">' + safe(submitLabel) + '</button></div></form>';
  const { overlay, close } = openAnalyticsSheet(title, '', body);
  overlay.querySelector('[data-sheet-cancel]').onclick = close;
  const input = overlay.querySelector('[name="nome"]');
  overlay.querySelector('#analytics-group-name-form').onsubmit = e => {
    e.preventDefault();
    const nome = input.value.trim().slice(0, 80);
    if (!nome) { say('Dê um nome para a pasta.', true); return; }
    close();
    onSubmit(nome);
  };
  input.focus();
  input.select();
}
function openAnalyticsGroupMenuSheet(groupId) {
  const grupo = analyticsGroups().find(g => g.id === groupId);
  if (!grupo) return;
  const body = '<div class="analytics-sheet-list">' +
    '<button type="button" class="analytics-sheet-item" data-group-rename><span class="analytics-sheet-item-text"><b>Renomear grupo</b></span></button>' +
    '<button type="button" class="analytics-sheet-item" data-group-select><span class="analytics-sheet-item-text"><b>Selecionar pessoas</b></span></button>' +
    '<button type="button" class="analytics-sheet-item analytics-danger" data-group-delete><span class="analytics-sheet-item-text"><b>Excluir grupo</b><small>As pessoas e os acessos continuam</small></span></button>' +
    '</div>';
  const { overlay, close } = openAnalyticsSheet(grupo.nome, grupo.membros.length + (grupo.membros.length === 1 ? ' pessoa' : ' pessoas'), body);
  overlay.querySelector('[data-group-rename]').onclick = () => {
    close();
    openAnalyticsGroupNameSheet('Renomear grupo', grupo.nome, 'Salvar', nome => analyticsRenameGroup(groupId, nome));
  };
  overlay.querySelector('[data-group-select]').onclick = () => {
    close();
    analyticsState.groupId = groupId;
    analyticsState.visitorId = null;
    analyticsState.homeId = null;
    analyticsState.selecting = true;
    analyticsState.selected = [];
    page();
  };
  overlay.querySelector('[data-group-delete]').onclick = () => {
    if (!confirm('Excluir a pasta "' + grupo.nome + '"? As pessoas e os acessos continuam, só a pasta some.')) return;
    close();
    analyticsExitSelecting();
    analyticsDeleteGroup(groupId);
  };
}
function analyticsReactionHtml(reacao) {
  if (reacao === 'like') return '<small class="analytics-home-reaction analytics-like">Reação: Gostei</small>';
  if (reacao === 'dislike') return '<small class="analytics-home-reaction analytics-dislike">Reação: Não gostei</small>';
  return '<small class="analytics-home-reaction">Reação: Sem reação</small>';
}
function analyticsHomeReportHtml(h) {
  const cliques = h.cliques || {};
  return analyticsReportHtml({
    reacao: h.reacao,
    rolagem: h.rolagem || 0,
    galeria: h.galeria ?? cliques.gallery_open ?? 0,
    slider: h.slider ?? ((cliques.slider_open || 0) + (cliques.counter_click || 0)),
    tempoTotalSeg: h.tempoSeg || 0,
    acessos: h.acessos || h.visitas || 0,
  });
}
function analyticsEventLabel(event) {
  if (event.tipo === 'pageview') return 'Abriu o anúncio';
  if (event.tipo === 'identify') return 'Confirmou o nome no check-in';
  if (event.tipo === 'gallery_open') return 'Abriu a galeria';
  if (event.tipo === 'counter_click') return 'Abriu o slider pelo contador de fotos';
  if (event.tipo === 'slider_open') return 'Abriu o slider de fotos' + (event.foto ? ' na foto ' + event.foto : '');
  if (event.tipo === 'slider_nav') return 'Chegou à foto ' + (event.foto || '?') + (event.ambiente ? ' · ' + roomLabel(event.ambiente) : '');
  if (event.tipo === 'like_click') return 'Deu like (Gostei)';
  if (event.tipo === 'dislike_click') return 'Deu dislike (Não gostei)';
  if (event.tipo === 'reaction_remove') return 'Removeu o like/dislike';
  if (event.tipo === 'reserve_click') return 'Tocou em Falar com o corretor';
  if (event.tipo === 'amenity_click') return 'Tocou na comodidade ' + (event.detalhe || '') + (event.ambiente ? ' e viu a foto ' + ({ piscina: 'da piscina', churrasqueira: 'da churrasqueira', suite: 'da suíte', cozinha: 'da cozinha', garagem: 'da garagem', vista: 'da vista', varanda: 'da varanda', sauna: 'da sauna', sala: 'da sala', quarto: 'do quarto', banheiro: 'do banheiro', 'area-externa': 'da área externa' }[event.ambiente] || '') : '');
  if (event.tipo === 'section_time') return 'Passou ' + analyticsDuration(event.duracao) + ' em ' + (analyticsSectionName[event.detalhe] || event.detalhe || 'uma seção');
  if (event.tipo === 'photo_view') return 'Chegou à foto ' + (event.foto || '?') + (event.ambiente ? ' · ' + roomLabel(event.ambiente) : '');
  if (event.tipo === 'exit_report') return 'Saiu do anúncio';
  if (event.tipo === 'room_click') { const roomPhrase = { sala: 'da Sala', cozinha: 'da Cozinha', quarto: 'do Quarto', suite: 'da Suíte', banheiro: 'do Banheiro', piscina: 'da Piscina', sauna: 'da Sauna', varanda: 'da Varanda', 'area-externa': 'da Área externa', fachada: 'da Fachada', churrasqueira: 'da Churrasqueira', garagem: 'da Garagem', vista: 'da Vista', outros: 'de outros espaços' }; return 'Viu fotos ' + (roomPhrase[event.ambiente] || 'do cômodo'); }
  if (event.tipo === 'engagement') {
    const parts = [
      event.duracao ? 'permaneceu ' + analyticsDuration(event.duracao) : '',
      event.rolagem ? 'percorreu ' + event.rolagem + '% da página' : '',
      event.fotosDistintas ? 'visualizou ' + event.fotosDistintas + (event.fotosDistintas === 1 ? ' foto' : ' fotos') : '',
      event.foto ? 'chegou à foto ' + event.foto : '',
    ].filter(Boolean);
    return parts.length ? 'Na página: ' + parts.join(' · ') : 'Permaneceu na página';
  }
  return 'Clicou em ' + (analyticsClickLabels[event.tipo] || event.tipo).toLowerCase();
}
/* Nível 2 da hierarquia: imóveis visitados por esta pessoa. Tocar num
 * card abre o nível 3, com o log só daquele imóvel. Mesmo com um
 * imóvel só, o caminho é sempre pessoa -> imóvel -> log. */
function analyticsVisitorDetailHtml(v) {
  const grupoAtual = analyticsState.groupId
    ? analyticsGroups().find(g => g.id === analyticsState.groupId && g.membros.includes(analyticsState.visitorId))
    : null;
  const brokerFolder = analyticsState.brokerFolderId ? analyticsBrokerFolder((v||{})) : null;
  const back = '<button type="button" class="btn secondary analytics-back" data-analytics-visitor-back>' + (grupoAtual || brokerFolder ? '‹ Voltar à pasta' : '‹ Voltar às pessoas') + '</button>';
  if (!v) return back + '<section class="panel analytics-panel"><p class="field-help">Visitante não encontrado nos últimos 30 dias.</p></section>';
  if (analyticsState.homeId) {
    const home = (v.imoveis || []).find(h => h.imovel_id === analyticsState.homeId);
    return analyticsVisitorHomeLogHtml(v, home);
  }
  const isTeam = analyticsTeamIds().includes(v.visitor_id);
  /* Assinatura do aparelho: últimos 6 caracteres do visitor_id
   * (UUID guardado no aparelho), distinto do código sequencial #n. */
  const aparelhoCodigo = String(v.visitor_id || '').replace(/-/g, '').slice(-6).toUpperCase();
  const identity = [
    v.nome ? 'Nome informado na caixinha do anúncio' : 'Sem nome informado',
    (v.aparelhos > 1 ? v.aparelhos + ' aparelhos' : ''),
    (() => { const link = analyticsLeadLinkFor(v); return link ? 'lead do BancoLead: ' + link.lead_nome : ''; })(),
    'código #' + (v.codigo || '?'),
    aparelhoCodigo.length === 6 ? 'aparelho ' + aparelhoCodigo : '',
    isTeam ? 'aparelho da equipe' : '',
    'primeiro acesso ' + analyticsWhen(v.primeiroAcesso),
    'último acesso ' + analyticsWhen(v.ultimoAcesso),
     v.corretorAtribuidoNome ? 'responsável ' + v.corretorAtribuidoNome : '',
    'veio de ' + analyticsOriginText(v.origem),
    analyticsDeviceLabel[v.aparelho] || '',
    v.tela ? 'tela ' + v.tela : '',
    v.idioma ? 'idioma ' + v.idioma : '',
    [v.navegador, v.sistema].filter(Boolean).join(' · '),
  ].filter(Boolean).join(' · ');
  /* Imóveis visitados no card enxuto de Preços e datas: miniatura da
   * capa + apelido, com a visita da pessoa em linhas curtas. */
  const homesHtml = (v.imoveis || []).length
    ? '<section class="panel analytics-panel"><h2>Imóveis visitados</h2><div class="cal-home-list analytics-visited-homes">' + v.imoveis.map(h => {
        const home = state.homes.find(x => x.id === h.imovel_id);
        const clicks = analyticsClicksText(h.cliques);
        const reached = (h.secoes || []).map(section => analyticsSectionLabel[section]).filter(Boolean).join(' · ');
        const visitLine = [
          'permaneceu ' + analyticsDuration(h.tempoSeg),
          'percorreu ' + (h.rolagem || 0) + '%',
          h.fotosDistintas ? 'visualizou ' + h.fotosDistintas + (h.fotosDistintas === 1 ? ' foto' : ' fotos') : '',
          h.fotos ? 'chegou à foto ' + h.fotos + (h.fotoTotal ? ' de ' + h.fotoTotal : '') : '',
        ].filter(Boolean).join(' · ');
        const accessLine = [
          'último acesso ' + analyticsWhen(h.ultimoAcesso),
          h.visitas > 1 ? h.visitas + ' visitas' : '1 visita',
          clicks ? 'clicou em ' + clicks : '',
          reached,
        ].filter(Boolean).join(' · ');
        const thumb = home ? calHomeThumbHtml(home) : '<span class="cal-home-thumb is-empty" aria-hidden="true"></span>';
        return '<button type="button" class="analytics-visited-home" data-analytics-home="' + safe(h.imovel_id) + '" aria-label="Ver log de ' + safe(analyticsHomeName(h.imovel_id)) + '">' + thumb +
          '<span class="cal-home-text"><b>' + safe(analyticsHomeName(h.imovel_id)) + '</b>' +
          analyticsReactionHtml(h.reacao) +
          '<small>' + safe(visitLine) + '</small><small>' + safe(accessLine) + '</small></span>' +
          '<span class="analytics-home-chevron" aria-hidden="true">›</span></button>';
      }).join('') + '</div></section>'
    : '<section class="panel analytics-panel"><h2>Imóveis visitados</h2><p class="field-help">Nenhum imóvel registrado para esta pessoa nos últimos 30 dias.</p></section>';
  return back +
    '<p class="analytics-breadcrumb">Acessos › ' + (grupoAtual ? safe(grupoAtual.nome) : brokerFolder ? safe(brokerFolder.name) : '') + (grupoAtual || brokerFolder ? ' › ' : '') + safe(analyticsVisitorName(v)) + '</p>' +
    '<h2 class="analytics-home-title">' + safe(analyticsVisitorName(v)) + '</h2>' +
    '<p class="field-help analytics-visitor-identity">' + safe(identity) + '</p>' +
    '<section class="panel analytics-panel">' + analyticsReportHtml(v) +
      '<div class="analytics-actions"><button type="button" class="btn secondary" data-analytics-link-lead="' + safe(v.visitor_id) + '">' + (analyticsLeadLinkFor(v) ? 'Trocar lead vinculado' : 'Vincular a lead') + '</button><button type="button" class="btn secondary" data-analytics-assign-visitor="' + safe(v.visitor_id) + '">Atribuir a grupo</button>' + (isAdmin() ? '<button type="button" class="btn secondary" data-analytics-assign-broker="' + safe(v.visitor_id) + '">Reatribuir corretor</button>' : '') + '<button type="button" class="btn secondary" data-analytics-toggle-team="' + safe(v.visitor_id) + '">' + (isTeam ? 'Desmarcar da equipe' : 'Marcar como equipe') + '</button></div>' +
    '</section>' +
    homesHtml;
}
/* Nível 3 da hierarquia: log desta pessoa só neste imóvel, na ordem
 * cronológica. Nenhum evento de outro imóvel entra nesta lista. */

/* Atividade no anúncio estilo Shopify: onde a pessoa passou mais
 * tempo, em quais fotos parou e o que tocou. Só aparece quando há
 * evento novo registrado (section_time/photo_view/amenity_click). */
function analyticsActivityHtml(h) {
  const a = h.atividade || {};
  const secoes = Object.entries(a.secoesTempo || {}).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]);
  const fotos = [...(a.fotosParadas || [])].sort((x, y) => y.segundos - x.segundos).slice(0, 5);
  const comodidades = Object.entries(a.comodidades || {}).sort((x, y) => y[1] - x[1]);
  if (!secoes.length && !fotos.length && !comodidades.length) return '';
  const maxSec = secoes.length ? secoes[0][1] : 1;
  const secoesHtml = secoes.length
    ? '<h3>Onde passou mais tempo</h3>' + secoes.map(([name, seconds]) =>
        '<div class="analytics-activity-row"><span>' + safe(analyticsSectionName[name] || name) + '</span>' +
        '<span class="analytics-activity-bar"><i style="width:' + Math.max(6, Math.round(seconds / maxSec * 100)) + '%"></i></span>' +
        '<b>' + safe(analyticsDuration(seconds)) + '</b></div>').join('')
    : '';
  const fotosHtml = fotos.length
    ? '<h3>Fotos onde parou</h3><p class="field-help">' + fotos.map(f =>
        'Foto ' + f.foto + (f.ambiente ? ' (' + safe(roomLabel(f.ambiente)) + ')' : '') + ' · ' + safe(analyticsDuration(f.segundos))).join('<br>') + '</p>'
    : '';
  const comodidadesHtml = comodidades.length
    ? '<h3>Comodidades que tocou</h3><p class="field-help">' + comodidades.map(([name, n]) => safe(name) + (n > 1 ? ' ×' + n : '')).join(' · ') + '</p>'
    : '';
  const rolagemHtml = h.rolagem ? '<p class="field-help">Rolou até ' + h.rolagem + '% da página.</p>' : '';
  return '<section class="panel analytics-panel analytics-activity"><h2>Atividade no anúncio</h2>' + secoesHtml + fotosHtml + comodidadesHtml + rolagemHtml + '</section>';
}
function analyticsVisitorHomeLogHtml(v, h) {
  const back = '<button type="button" class="btn secondary analytics-back" data-analytics-home-back>‹ Voltar aos imóveis</button>';
  if (!h) return back + '<section class="panel analytics-panel"><p class="field-help">Imóvel não encontrado nos acessos desta pessoa nos últimos 30 dias.</p></section>';
  /* A API nova já entrega os eventos dentro do imóvel; o filtro abaixo
   * só protege contra uma resposta antiga em cache durante o deploy. */
  const eventos = (h.eventos || (v.eventos || []).filter(event => event.imovel_id === h.imovel_id))
    .filter(event => !event.imovel_id || event.imovel_id === h.imovel_id);
  const orderedEvents = [...eventos].sort((a, b) => {
    const delta = new Date(a.t) - new Date(b.t);
    return analyticsState.logOldestFirst ? delta : -delta;
  });
  const visibleEvents = orderedEvents.filter(event => {
    if (event.tipo !== 'slider_nav') return true;
    return !orderedEvents.some(other => {
      if (other.tipo !== 'photo_view' || Number(other.foto) !== Number(event.foto)) return false;
      const diff = Math.abs(new Date(other.t).getTime() - new Date(event.t).getTime());
      const dwellMs = Math.max(0, Number(other.duracao) || 0) * 1000;
      return diff <= Math.max(15000, dwellMs + 5000);
    });
  });
  const logHeading = '<div class="analytics-log-heading"><h2>Log neste imóvel</h2><button type="button" class="btn secondary analytics-log-invert" data-analytics-toggle-log>' + (analyticsState.logOldestFirst ? 'Mais recentes primeiro' : 'Inverter log') + '</button></div>';
  const timelineHtml = visibleEvents.length
    ? '<section class="panel analytics-panel">' + logHeading + '<div class="analytics-timeline">' + visibleEvents.map(event => {
        const durationTag = event.tipo === 'photo_view' && Number(event.duracao) > 0
          ? '<span class="analytics-event-duration">' + safe(String(event.duracao)) + 's</span>' : '';
        const detail = event.tipo === 'exit_report' && event.detalhe ? '<small>' + safe(event.detalhe) + '</small>' : '';
        return '<div class="analytics-event"><span class="analytics-event-when">' + safe(analyticsWhen(event.t)) + '</span><span class="analytics-event-what"><b>' + safe(analyticsEventLabel(event)) + '</b>' + durationTag + detail + '</span></div>';
      }).join('') + '</div></section>'
    : '<section class="panel analytics-panel">' + logHeading + '<p class="field-help">Nenhuma atividade detalhada registrada neste imóvel.</p></section>';
  const identity = [
    analyticsVisitorName(v),
    h.visitas > 1 ? h.visitas + ' visitas' : '1 visita',
    h.primeiroAcesso ? 'primeiro acesso ' + analyticsWhen(h.primeiroAcesso) : '',
    'último acesso ' + analyticsWhen(h.ultimoAcesso),
  ].filter(Boolean).join(' · ');
  return back +
    '<p class="analytics-breadcrumb">Acessos › ' + safe(analyticsVisitorName(v)) + ' › ' + safe(analyticsHomeName(h.imovel_id)) + '</p>' +
    '<h2 class="analytics-home-title">' + safe(analyticsHomeName(h.imovel_id)) + '</h2>' +
    '<p class="field-help analytics-visitor-identity">' + safe(identity) + '</p>' +
    '<section class="panel analytics-panel">' + analyticsHomeReportHtml(h) + '</section>' +
    '<section class="panel analytics-panel"><button type="button" class="btn secondary" data-broker-message="' + safe(h.imovel_id) + '" data-message-visitors="' + safe((v.visitor_ids?.length ? v.visitor_ids : [v.visitor_id]).join(',')) + '">Enviar aviso ao locatário</button></section>' +
    analyticsActivityHtml(h) +
    timelineHtml;
}
/* Skeleton de Acessos na forma real: título de seção + grade
 * .analytics-people de cartões .analytics-person (cabeçalho + linhas
 * do relatório), preenchendo a fileira/tela. */
function analyticsSkeletonHtml(){
 const count=Math.max(6,Math.min(12,Math.ceil(window.innerHeight/150)*2));
 const card='<div class="analytics-person-wrap" aria-hidden="true"><div class="analytics-person skel-person">'
  +'<span class="analytics-person-head"><span class="skeleton skel-line skel-w-person-name"></span><span class="skeleton skel-line skel-w-person-when"></span></span>'
  +'<span class="analytics-report">'
  +'<span class="analytics-report-row"><span class="skeleton skel-line skel-w-report"></span><span class="skeleton skel-line skel-w-report-num"></span></span>'
  +'<span class="analytics-report-row"><span class="skeleton skel-line skel-w-report"></span><span class="skeleton skel-line skel-w-report-num"></span></span>'
  +'</span></div></div>';
 return '<div data-skel aria-busy="true" aria-label="Carregando acessos">'
  +'<h2 class="analytics-section-title">Equipe · acessos por corretor</h2>'
  +'<div class="analytics-people analytics-groups">'+Array.from({length:count},()=>card).join('')+'</div></div>';
}
function analyticsPage() {
  const head = '<div class="heading"><div><small class="kicker">ANÚNCIOS PÚBLICOS</small><h1>Acessos</h1></div></div>';
  if (analyticsState.loading && !analyticsState.data) return head + analyticsSkeletonHtml();
  if (analyticsState.error) return head + '<section class="panel analytics-panel"><p class="field-help">' + safe(analyticsState.error) + '</p><button type="button" class="btn secondary" id="analytics-refresh">Tentar de novo</button></section>';
  const data = analyticsState.data;
  if (!data) return head + analyticsSkeletonHtml();
  if (data.pendingMigration) {
    return head + '<section class="panel analytics-panel"><h2>Falta aplicar a migration no Supabase</h2><p class="field-help">A tabela de acessos (mare_anuncio_eventos) ainda não existe, então nada está sendo gravado. Os anúncios funcionam normalmente. Aplique a migration combinada mais recente e depois toque em Atualizar.</p><button type="button" class="btn secondary" id="analytics-refresh">Atualizar</button></section>';
  }
  if (analyticsState.visitorId) {
    const visitor = (data.visitantesDetalhe || []).find(v => v.visitor_id === analyticsState.visitorId);
    return head + analyticsVisitorDetailHtml(visitor);
  }
  if (analyticsState.brokerFolderId) return head + analyticsBrokerFolderDetailHtml(analyticsState.brokerFolderId,data.visitantesDetalhe||[]);
  if (analyticsState.groupId) {
    const grupo = analyticsGroups().find(g => g.id === analyticsState.groupId);
    return head + analyticsGroupDetailHtml(grupo, data.visitantesDetalhe || []);
  }
  return head + (analyticsState.selecting ? '' : analyticsActionsHtml()) +
    (data.pendingIntelligenceMigration ? '<section class="panel analytics-panel"><p class="field-help">Falta aplicar a migration combinada mais recente para registrar cliques e fotos distintas. O básico continua sendo medido.</p></section>' : '') +
    analyticsListHtml(data.visitantesDetalhe || []);
}

/* ORGANIZAR FOTOS POR CÔMODO: fluxo rápido estilo Revisão rápida —
 * foto grande, opções de cômodo numa barra flutuante na área do
 * polegar; tocar numa opção marca, salva de forma OTIMISTA em
 * background (sem esperar o servidor) e já vai para a próxima foto,
 * até o fim. Erro de salvamento não trava o fluxo nem perde a
 * marcação: fica na fila com botão de tentar de novo. A marcação mora
 * na coluna ambiente de mare_fotos_imovel. */
const ROOM_OPTIONS = [['fachada','Fachada'],['piscina','Piscina'],['sala','Sala'],['cozinha','Cozinha'],['suite','Suíte'],['quarto','Quarto'],['banheiro','Banheiro'],['varanda','Varanda'],['churrasqueira','Churrasqueira'],['sauna','Sauna'],['area-externa','Área externa'],['garagem','Garagem'],['vista','Vista'],['outros','Outros']];
function roomLabel(slug){const found=ROOM_OPTIONS.find(([s])=>s===slug);return found?found[1]:''}
/* ETIQUETAGEM AUTOMÁTICA DE CÔMODO (IA): foto sem ambiente é
 * classificada no servidor (Gemini visão); etiqueta manual nunca é
 * sobrescrita. Lotes de 6, progresso honesto numa pílula que não
 * trava a tela, com cancelar. Erro nunca impede salvar nada. */
let photoTagRun=null;
async function classifyPhotoChunk(ids){
 const session=await db.auth.getSession();
 const token=session.data.session?.access_token||'';
 const response=await fetch('/api/classify-photos',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({photoIds:ids})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.error||'Não foi possível etiquetar agora.');
 return Array.isArray(result.results)?result.results:[];
}
function untaggedPhotos(homeId=null){
 return state.photos.filter(f=>(!homeId||f.imovel_id===homeId)&&!f.ambiente&&!mediaIsVideo(f)&&/^[0-9a-f-]{36}$/i.test(String(f.id||'')));
}
async function tagPhotosByIds(ids,{quiet=false}={}){
 const unique=[...new Set(ids)].filter(Boolean);
 if(!unique.length)return {tagged:0,failed:0};
 if(photoTagRun){say('Já estou etiquetando fotos — espera terminar essa leva.');return {tagged:0,failed:0};}
 const run={cancelled:false};photoTagRun=run;
 const pill=document.createElement('div');pill.className='photo-tag-progress';pill.setAttribute('role','status');
 pill.innerHTML='<span class="photo-tag-progress-text"></span><span class="photo-tag-progress-bar"><i></i></span><button type="button">Cancelar</button>';
 pill.querySelector('button').onclick=()=>{run.cancelled=true;pill.querySelector('button').disabled=true;};
 document.body.append(pill);
 const textEl=pill.querySelector('.photo-tag-progress-text'),barEl=pill.querySelector('.photo-tag-progress-bar i');
 let done=0,tagged=0,failed=0;
 const paint=()=>{textEl.textContent='Etiquetando fotos… '+done+' de '+unique.length+(tagged?' · '+tagged+' pronta(s)':'');barEl.style.width=Math.round(done/unique.length*100)+'%';};
 paint();
 try{
  /* Duas passadas: o que falhar (cota/timeout) volta pra fila uma vez,
   * com respiro — em fila grande a cota gratuita oscila. */
  let queue=[...unique];
  for(let pass=0;pass<2&&queue.length&&!run.cancelled;pass++){
   if(pass)await new Promise(r=>setTimeout(r,4000));
   const retry=[];
   for(let i=0;i<queue.length;i+=6){
    if(run.cancelled)break;
    const chunk=queue.slice(i,i+6);
    try{
     const results=await classifyPhotoChunk(chunk);
     for(const r of results){
      if(r.ok&&r.ambiente){tagged++;const photo=state.photos.find(f=>f.id===r.id);if(photo){photo.ambiente=r.ambiente;photo.ambiente_fonte='ia';}}
      else if(!r.skipped){if(pass===0&&r.retryable!==false)retry.push(r.id);else failed++;}
     }
    }catch(error){if(pass===0)retry.push(...chunk);else failed+=chunk.length;if(!quiet&&pass===0&&i===0)say(error.message||'Não foi possível etiquetar as fotos.',true);}
    if(pass===0){done+=chunk.length;paint();}
   }
   queue=retry;
   if(queue.length&&!run.cancelled)textEl.textContent='Tentando de novo as que falharam ('+queue.length+')…';
  }
 }finally{
  photoTagRun=null;
  setTimeout(()=>pill.remove(),run.cancelled?300:900);
 }
 if(!quiet){
  if(run.cancelled)say('Etiquetagem cancelada: '+tagged+' foto(s) etiquetada(s).');
  else if(tagged)say(tagged+' foto(s) etiquetada(s) por cômodo ✓'+(failed?' '+failed+' não deu pra reconhecer.':''));
  else if(failed)say('Não consegui etiquetar as fotos agora. Tenta de novo em instantes.',true);
 }
 return {tagged,failed,cancelled:run.cancelled};
}
/* Confirmação no modal focal da casa — confirm() nativo é descartado
 * em alguns navegadores/webviews e o fluxo morria sem aviso. */
function confirmTagPhotosModal(count){
 return new Promise(resolve=>{
  const overlay=document.createElement('div');overlay.className='backdrop';
  overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true" aria-labelledby="tagPhotosTitle"><div class="modal-head"><div><small class="kicker">FERRAMENTAS</small><h2 id="tagPhotosTitle">Etiquetar fotos</h2></div><button type="button" data-tag-cancel aria-label="Fechar">×</button></div><p>Etiquetar <b>'+count+' foto(s)</b> sem cômodo com IA? Foto já marcada na mão não muda. Dá pra cancelar no meio e continuar usando o app.</p><div class="actions"><button type="button" class="btn secondary" data-tag-cancel>Cancelar</button><button type="button" class="btn primary" data-tag-confirm>Etiquetar agora</button></div></section>';
  document.body.append(overlay);
  let done=false;
  const finish=value=>{if(done)return;done=true;uxClose(overlay);resolve(value);};
  overlay.querySelector('[data-tag-confirm]').onclick=()=>finish(true);
  overlay.querySelectorAll('[data-tag-cancel]').forEach(b=>b.onclick=()=>finish(false));
  overlay.onclick=e=>{if(e.target===overlay)finish(false);};
  overlay.addEventListener('keydown',e=>{if(e.key==='Escape')finish(false);});
  overlay.querySelector('[data-tag-confirm]').focus();
 });
}
async function tagAllUntaggedPhotos(){
 if(!requireOnline('etiquetar fotos com IA'))return;
 try{
  const pending=untaggedPhotos();
  if(!pending.length){say('Todas as fotos já têm cômodo ✓');return;}
  if(!await confirmTagPhotosModal(pending.length))return;
  await tagPhotosByIds(pending.map(f=>f.id));
  if(state.page==='imoveis')shell();
 }catch(error){say(error?.message||'Não foi possível etiquetar as fotos agora.',true);}
}

/* APLICAR CLASSIFICAÇÃO DAS FOTOS (admin): grava a classificação
 * visual feita pelo Muse olhando as imagens (src/foto-classificacao.js,
 * import dinâmico pra não pesar o carregamento). Casa por
 * imovel_id+ordem, com o nome do arquivo da URL de reserva. Etiqueta
 * manual já existente e divergente (confirmada pelo Andre no swipe)
 * é preservada e contada. Idempotente: rodar de novo não muda nada.
 * Só mexe em ambiente/ambiente_fonte. */
let applyPhotoClassRun=false;
async function applyPhotoClassification(){
 if(!isAdmin()||applyPhotoClassRun)return;
 if(!requireOnline('aplicar a classificação das fotos'))return;
 applyPhotoClassRun=true;
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true" aria-labelledby="applyClassTitle"><div class="modal-head"><div><small class="kicker">FERRAMENTAS</small><h2 id="applyClassTitle">Aplicar classificação das fotos</h2></div><button type="button" data-apply-close aria-label="Fechar">×</button></div><p data-apply-status>Preparando…</p><div class="photo-tag-progress-bar" style="display:block;margin:10px 0"><i data-apply-bar style="display:block;height:100%;width:0"></i></div><div data-apply-list style="max-height:46vh;overflow:auto;font-size:.92rem;line-height:1.55"></div><div class="actions"><button type="button" class="btn primary" data-apply-start>Aplicar agora</button><button type="button" class="btn secondary" data-apply-close>Fechar</button></div></section>';
 document.body.append(overlay);
 const statusEl=overlay.querySelector('[data-apply-status]'),barEl=overlay.querySelector('[data-apply-bar]'),listEl=overlay.querySelector('[data-apply-list]'),startBtn=overlay.querySelector('[data-apply-start]');
 let data=null;
 try{
  const mod=await import('./foto-classificacao.js');
  data=mod.FOTO_CLASSIFICACAO;
  const total=data.reduce((a,x)=>a+x[2].length,0);
  statusEl.innerHTML='Gravar <b>'+total+' foto(s)</b> de <b>'+data.length+' imóveis</b> como etiqueta confirmada? Etiqueta que você já confirmou na mão e for diferente fica como está.';
 }catch(error){statusEl.textContent='Não carregou a classificação: '+(error?.message||error);startBtn.disabled=true;}
 const close=()=>{if(startBtn.disabled&&startBtn.textContent==='Aplicando…')return;applyPhotoClassRun=false;uxClose(overlay);};
 overlay.querySelectorAll('[data-apply-close]').forEach(b=>b.onclick=close);
 overlay.onclick=e=>{if(e.target===overlay)close();};
 startBtn.onclick=async()=>{
  if(!data)return;
  startBtn.disabled=true;startBtn.textContent='Aplicando…';
  let applied=0,preserved=0,already=0,missing=0,failed=0,doneHomes=0;
  try{
   for(const [imovelId,apelido,fotos] of data){
    statusEl.textContent='Aplicando '+(apelido||imovelId)+'… ('+(doneHomes+1)+' de '+data.length+')';
    let rows=[],from=0;
    for(;;){
     const {data:page,error}=await db.from('mare_fotos_imovel').select('id,ordem,url,ambiente,ambiente_fonte').eq('imovel_id',imovelId).order('ordem',{ascending:true}).range(from,from+499);
     if(error)throw error;
     rows=rows.concat(page||[]);
     if(!page||page.length<500)break;
     from+=500;
    }
    const byOrdem=new Map(rows.map(r=>[r.ordem,r]));
    const byFile=new Map(rows.map(r=>[String(r.url||'').split('?')[0].split('/').pop(),r]));
    const byRoom=new Map();let hApplied=0,hPreserved=0,hAlready=0,hMissing=0;
    for(const [ordem,ambiente,arquivo] of fotos){
     let row=byOrdem.get(ordem);
     const rowFile=row?String(row.url||'').split('?')[0].split('/').pop():'';
     if((!row||rowFile!==arquivo)&&byFile.has(arquivo))row=byFile.get(arquivo);
     if(!row){hMissing++;continue;}
     if(row.ambiente_fonte==='manual'&&row.ambiente&&row.ambiente!==ambiente){hPreserved++;continue;}
     if(row.ambiente===ambiente&&row.ambiente_fonte==='manual'){hAlready++;continue;}
     if(!byRoom.has(ambiente))byRoom.set(ambiente,[]);
     byRoom.get(ambiente).push(row.id);
    }
    for(const [ambiente,ids] of byRoom){
     for(let i=0;i<ids.length;i+=100){
      const chunk=ids.slice(i,i+100);
      let {error}=await db.from('mare_fotos_imovel').update({ambiente,ambiente_fonte:'manual'}).in('id',chunk);
      if(error&&/ambiente_fonte|column|schema cache/i.test(error.message||''))({error}=await db.from('mare_fotos_imovel').update({ambiente}).in('id',chunk));
      if(error){failed+=chunk.length;continue;}
      hApplied+=chunk.length;
      for(const id of chunk){const photo=state.photos.find(f=>f.id===id);if(photo){photo.ambiente=ambiente;photo.ambiente_fonte='manual';}markRoomConfirmed(id);}
     }
    }
    applied+=hApplied;preserved+=hPreserved;already+=hAlready;missing+=hMissing;doneHomes++;
    barEl.style.width=Math.round(doneHomes/data.length*100)+'%';
    const line=document.createElement('div');
    line.textContent='✓ '+(apelido||imovelId)+' — '+hApplied+' aplicada(s)'+(hAlready?', '+hAlready+' já estava':'')+(hPreserved?', '+hPreserved+' sua(s) preservada(s)':'')+(hMissing?', '+hMissing+' não encontrada(s)':'');
    listEl.append(line);listEl.scrollTop=listEl.scrollHeight;
   }
   statusEl.innerHTML='<b>Pronto:</b> '+applied+' aplicada(s), '+already+' já estava(m), '+preserved+' etiqueta(s) sua(s) preservada(s)'+(missing?', '+missing+' não encontrada(s)':'')+(failed?', '+failed+' falhou(ram) — roda de novo':'')+'.';
   say('Classificação aplicada: '+applied+' foto(s)'+(preserved?', '+preserved+' sua(s) preservada(s)':'')+' ✓');
  }catch(error){
   statusEl.textContent='Parou no meio: '+(error?.message||error)+' — o que já aplicou ficou; roda de novo pra continuar.';
   say('Aplicação interrompida. Roda de novo pra continuar.',true);
  }finally{
   startBtn.disabled=false;startBtn.textContent='Aplicar de novo';
   if(state.page==='imoveis')shell();
  }
 };
}

/* REVISAR ETIQUETAS (swipe): fila agrupada por cômodo em ordem
 * alfabética (sem etiqueta por último), das etiquetadas pela IA ainda
 * não confirmadas e das sem cômodo. Direita/Sim confirma (vira
 * manual, nunca sobrescrita); esquerda/Não abre chips pra classificar
 * na mão ou pedir pra IA de novo. Sair no meio guarda a posição por
 * grupo: confirmada sai da fila. */
const ROOM_CONFIRMED_KEY='bi:room-confirmed';
function roomConfirmedIds(){try{return new Set(JSON.parse(localStorage.getItem(ROOM_CONFIRMED_KEY)||'[]'))}catch{return new Set()}}
function markRoomConfirmed(id){const set=roomConfirmedIds();set.add(id);try{localStorage.setItem(ROOM_CONFIRMED_KEY,JSON.stringify([...set].slice(-3000)))}catch{}}
function reviewTagQueue(){
 const confirmed=roomConfirmedIds();
 return state.photos.filter(f=>f.ambiente_fonte!=='manual'&&!confirmed.has(f.id)&&!mediaIsVideo(f)&&/^[0-9a-f-]{36}$/i.test(String(f.id||'')));
}
async function saveRoomManual(photo,slug){
 photo.ambiente=slug;photo.ambiente_fonte='manual';markRoomConfirmed(photo.id);
 let {error}=await db.from('mare_fotos_imovel').update({ambiente:slug,ambiente_fonte:'manual'}).eq('id',photo.id);
 if(error&&/ambiente_fonte|column|schema cache/i.test(error.message||''))({error}=await db.from('mare_fotos_imovel').update({ambiente:slug}).eq('id',photo.id));
 if(error)say('Não salvou no servidor: '+error.message,true);
}
/* Fila agrupada por cômodo em ordem alfabética do nome exibido
 * (todas as de piscina juntas, depois quarto...), sem etiqueta por
 * último. Chips no topo pulam direto pra um cômodo; a posição é
 * salva por grupo (localStorage) pra sair e voltar onde parou. */
const TAG_REVIEW_POS_KEY='bi:tag-review-pos';
function tagReviewPos(){try{return JSON.parse(localStorage.getItem(TAG_REVIEW_POS_KEY)||'{}')}catch{return{}}}
function saveTagReviewPos(pos){try{localStorage.setItem(TAG_REVIEW_POS_KEY,JSON.stringify(pos))}catch{}}
function openTagReview(){
 const queue=reviewTagQueue();
 if(!queue.length){say('Nenhuma etiqueta esperando revisão ✓');return}
 const NO_TAG='__sem-etiqueta';
 const labelOf=slug=>slug===NO_TAG?'Sem etiqueta':(roomLabel(slug)||slug);
 const homeName=f=>{const h=state.homes.find(x=>x.id===f.imovel_id);return h?.apelido_privado||h?.titulo||''};
 const groups=new Map();
 for(const photo of queue){
  const slug=photo.ambiente||NO_TAG;
  if(!groups.has(slug))groups.set(slug,[]);
  groups.get(slug).push(photo);
 }
 for(const list of groups.values())list.sort((a,b)=>homeName(a).localeCompare(homeName(b),'pt-BR')||Number(a.ordem??999999)-Number(b.ordem??999999));
 const slugs=[...groups.keys()].sort((a,b)=>{
  if(a===NO_TAG)return 1;if(b===NO_TAG)return -1;
  return labelOf(a).localeCompare(labelOf(b),'pt-BR');
 });
 const total=queue.length;
 const resolved=new Set(); /* confirmadas/corrigidas nesta sessão */
 const skipped=new Set(); /* puladas nesta sessão: voltam numa próxima abertura */
 let confirmedCount=0,closed=false,announceGroup=true;
 const saved=tagReviewPos();
 const pointers={}; /* slug -> índice na lista do grupo */
 for(const slug of slugs){
  const list=groups.get(slug);
  const at=saved.byGroup?.[slug]?list.findIndex(f=>f.id===saved.byGroup[slug]):-1;
  pointers[slug]=at>=0?at:0;
 }
 let currentSlug=(saved.slug&&groups.has(saved.slug))?saved.slug:slugs[0];
 const layer=document.createElement('div');layer.className='room-backdrop tag-review-backdrop';
 document.body.append(layer);document.body.style.overflow='hidden';
 const pendingIn=slug=>groups.get(slug).filter(f=>!resolved.has(f.id)).length;
 const pendingTotal=()=>slugs.reduce((sum,slug)=>sum+pendingIn(slug),0);
 const persist=()=>{
  const byGroup={};
  for(const slug of slugs){const photo=groups.get(slug)[pointers[slug]];if(photo&&!resolved.has(photo.id))byGroup[slug]=photo.id;}
  saveTagReviewPos({slug:currentSlug,byGroup});
 };
 const close=()=>{if(closed)return;closed=true;persist();document.body.style.overflow='';layer.remove();if(state.page==='imoveis')shell();if(confirmedCount)say(confirmedCount+' etiqueta(s) confirmada(s) ✓');};
 /* Próxima foto pendente do grupo a partir do ponteiro (dá a volta
  * pras puladas); -1 se o grupo acabou. */
 const findNext=(slug,from)=>{
  const list=groups.get(slug);
  for(let step=0;step<list.length;step++){
   const i=(from+step)%list.length;
   if(!resolved.has(list[i].id)&&!skipped.has(list[i].id))return i;
  }
  return -1;
 };
 const advance=()=>{
  const nextIndex=findNext(currentSlug,pointers[currentSlug]+1);
  if(nextIndex>=0){pointers[currentSlug]=nextIndex;persist();render();return}
  /* Grupo acabou (ou só restam puladas): próximo grupo com pendente
   * não pulada nesta sessão. */
  const start=slugs.indexOf(currentSlug);
  for(let step=1;step<=slugs.length;step++){
   const slug=slugs[(start+step)%slugs.length];
   if(slug===currentSlug)continue;
   const i=findNext(slug,pointers[slug]);
   if(i>=0){currentSlug=slug;announceGroup=true;pointers[slug]=i;persist();render();return}
  }
  if(pendingTotal()===0){close();say('Revisão completa: '+total+' foto(s) ✓');return}
  /* Só restam puladas: fecha guardando a posição por grupo. */
  close();say('Ficaram '+pendingTotal()+' foto(s) pulada(s) pra depois.');
 };
 const skip=photo=>{skipped.add(photo.id);advance();};
 const groupChips=()=>'<div class="tag-review-groups" role="tablist" aria-label="Cômodos">'+slugs.map(slug=>{
   const pending=pendingIn(slug);
   return '<button type="button" role="tab" aria-selected="'+(slug===currentSlug)+'" class="tag-review-group-chip'+(slug===currentSlug?' is-current':'')+(pending?'':' is-done')+'" data-tr-group="'+safe(slug)+'"'+(pending?'':' disabled')+'>'+safe(labelOf(slug))+' <span>'+(pending||'✓')+'</span></button>';
  }).join('')+'</div>';
 const head=(title)=>{
  const list=groups.get(currentSlug);
  const position=Math.min(pointers[currentSlug]+1,list.length);
  return '<div class="room-head"><div><b>'+safe(title)+'</b><small>'+safe(labelOf(currentSlug))+' · '+position+' de '+list.length+' · faltam '+pendingTotal()+' de '+total+' no total</small></div><button type="button" data-tr-close aria-label="Fechar">×</button></div>'
   +groupChips()
   +'<div class="room-progress"><span>Arraste: direita é esse cômodo, esquerda não é</span><span class="room-progress-bar"><i style="width:'+Math.round((total-pendingTotal())/total*100)+'%"></i></span></div>'
   +(announceGroup?'<div class="tag-review-group-banner" aria-live="polite">Agora: <b>'+safe(labelOf(currentSlug))+'</b> · '+pendingIn(currentSlug)+' foto(s)</div>':'');
 };
 const wireHead=()=>{
  layer.querySelector('[data-tr-close]').onclick=close;
  layer.querySelectorAll('[data-tr-group]').forEach(b=>b.onclick=()=>{
   const slug=b.dataset.trGroup;
   if(slug===currentSlug||!pendingIn(slug))return;
   currentSlug=slug;announceGroup=true;
   const i=findNext(slug,pointers[slug]);if(i>=0)pointers[slug]=i;
   persist();render();
  });
  const active=layer.querySelector('.tag-review-group-chip.is-current');
  if(active)active.scrollIntoView({block:'nearest',inline:'center'});
 };
 const render=()=>{
  if(closed)return;
  const photo=groups.get(currentSlug)[pointers[currentSlug]];
  if(!photo||resolved.has(photo.id)){advance();return}
  if(!photo.ambiente){renderClassify(photo);return}
  const home=state.homes.find(h=>h.id===photo.imovel_id);
  layer.innerHTML='<section class="tag-review" role="dialog" aria-modal="true" aria-label="Revisar etiquetas">'
   +head('Revisar etiquetas')
   +'<div class="tag-review-card" data-tr-card><img src="'+safe(photo.url)+'" alt="Foto do imóvel" draggable="false">'
   +'<span class="tag-review-room">'+safe((roomLabel(photo.ambiente)||photo.ambiente).toUpperCase())+'</span>'
   +'<span class="tag-review-home">'+safe(home?.apelido_privado||home?.titulo||'')+'</span>'
   +'<span class="tag-review-stamp is-yes">SIM ✓</span><span class="tag-review-stamp is-no">NÃO ✕</span></div>'
   +'<div class="tag-review-actions"><button type="button" class="btn tag-review-no" data-tr-no>✕ Não é</button>'
   +'<button type="button" class="btn tag-review-skip" data-tr-skip>Pular</button>'
   +'<button type="button" class="btn tag-review-yes" data-tr-yes>✓ É isso</button></div></section>';
  announceGroup=false;
  wireHead();
  layer.querySelector('[data-tr-skip]').onclick=()=>skip(photo);
  layer.querySelector('[data-tr-yes]').onclick=()=>decide(photo,true);
  layer.querySelector('[data-tr-no]').onclick=()=>decide(photo,false);
  const card=layer.querySelector('[data-tr-card]');
  let startX=null,dx=0;
  card.addEventListener('pointerdown',e=>{startX=e.clientX;dx=0;card.setPointerCapture(e.pointerId);card.classList.add('dragging')});
  card.addEventListener('pointermove',e=>{
   if(startX===null)return;dx=e.clientX-startX;
   card.style.transform='translateX('+dx+'px) rotate('+(dx/28)+'deg)';
   card.querySelector('.is-yes').style.opacity=dx>24?Math.min(1,dx/110):0;
   card.querySelector('.is-no').style.opacity=dx<-24?Math.min(1,-dx/110):0;
  });
  const release=()=>{
   if(startX===null)return;startX=null;card.classList.remove('dragging');
   if(dx>90){fly(1);decide(photo,true);}
   else if(dx<-90){fly(-1);decide(photo,false);}
   else{card.style.transform='';card.querySelectorAll('.tag-review-stamp').forEach(el=>el.style.opacity=0);}
   dx=0;
  };
  const fly=dir=>{card.style.transition='transform .22s ease-out';card.style.transform='translateX('+(dir*window.innerWidth)+'px) rotate('+(dir*14)+'deg)';};
  card.addEventListener('pointerup',release);
  card.addEventListener('pointercancel',release);
 };
 const renderClassify=photo=>{
  /* Sem etiqueta (ou "não é"): chips pra classificar na mão, IA de
   * novo, ou pular. */
  const chips=[...ROOM_OPTIONS].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'));
  const home=state.homes.find(h=>h.id===photo.imovel_id);
  layer.innerHTML='<section class="tag-review" role="dialog" aria-modal="true" aria-label="Qual é o cômodo">'
   +head(photo.ambiente?'Então é o quê?':'Qual é o cômodo?')
   +'<div class="tag-review-card is-small"><img src="'+safe(photo.url)+'" alt="Foto do imóvel" draggable="false">'
   +'<span class="tag-review-home">'+safe(home?.apelido_privado||home?.titulo||'')+'</span></div>'
   +'<div class="room-chips-edit tag-review-chips">'+chips.map(([slug,label])=>'<button type="button" class="room-chip-edit" data-tr-chip="'+slug+'">'+label+'</button>').join('')+'</div>'
   +'<div class="tag-review-actions"><button type="button" class="btn secondary" data-tr-retry>✦ IA, tenta de novo</button>'
   +'<button type="button" class="btn secondary" data-tr-skip>Pular</button></div></section>';
  announceGroup=false;
  wireHead();
  layer.querySelector('[data-tr-skip]').onclick=()=>skip(photo);
  layer.querySelectorAll('[data-tr-chip]').forEach(b=>b.onclick=()=>{
   resolved.add(photo.id);confirmedCount++;saveRoomManual(photo,b.dataset.trChip);advance();
  });
  layer.querySelector('[data-tr-retry]').onclick=async e=>{
   if(!requireOnline('etiquetar com IA'))return;
   const btn=e.currentTarget;uxSetBusy(btn,true,'IA olhando…');
   try{
    const session=await db.auth.getSession();const token=session.data.session?.access_token||'';
    const response=await fetch('/api/classify-photos',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({photoIds:[photo.id],force:true})});
    const result=await response.json().catch(()=>({}));
    const r=(result.results||[])[0];
    if(r?.ok&&r.ambiente){photo.ambiente=r.ambiente;photo.ambiente_fonte='ia';render();}
    else{say('A IA não conseguiu dessa vez — escolhe no chip ou pula.',true);uxSetBusy(btn,false);btn.textContent='✦ IA, tenta de novo';}
   }catch{say('A IA não conseguiu dessa vez — escolhe no chip ou pula.',true);uxSetBusy(btn,false);btn.textContent='✦ IA, tenta de novo';}
  };
 };
 const decide=(photo,yes)=>{
  if(yes){resolved.add(photo.id);confirmedCount++;saveRoomManual(photo,photo.ambiente);setTimeout(advance,140);return}
  renderClassify(photo);
 };
 persist();
 render();
}


function openRoomOrganizer(homeId,startPhotoId=null,onClose=null){
  const home=state.homes.find(h=>h.id===homeId);
  const photos=state.photos.filter(f=>f.imovel_id===homeId).slice().sort((a,b)=>Number(a.ordem??999999)-Number(b.ordem??999999));
  if(!photos.length){say('Este imóvel ainda não tem fotos salvas para organizar.',true);return}
  let index=startPhotoId?photos.findIndex(f=>f.id===startPhotoId):photos.findIndex(f=>!f.ambiente);
  if(index<0)index=0;
  /* Fila de salvamento otimista: marcação vale na tela na hora; o
   * servidor recebe em background, um por vez, sempre o valor mais
   * recente de cada foto. Falha fica guardada para tentar de novo. */
  const pending=new Map(); /* photoId -> slug|null aguardando envio */
  const failed=new Map();  /* photoId -> {slug, message} */
  let sending=false;
  let closed=false;
  const layer=document.createElement('div');layer.className='room-backdrop';
  const statusText=()=>{
    if(failed.size)return failed.size+' marcação(ões) não salvou(aram) — toque em Tentar de novo.';
    if(pending.size||sending)return 'Salvando em segundo plano…';
    return 'Tudo salvo ✓';
  };
  const render=()=>{
    if(closed)return;
    const photo=photos[index];
    const tagged=photos.filter(f=>f.ambiente).length;
    const poster=mediaIsYouTube(photo)?mediaPosterUrl(photo):'';
    const media=mediaIsYouTube(photo)
      ? (poster?'<img src="'+safe(poster)+'" alt="Vídeo do imóvel" loading="lazy" decoding="async">':'<div class="room-video-placeholder">Vídeo do imóvel</div>')
      : '<img src="'+safe(photo.url)+'" alt="Foto do imóvel" loading="lazy" decoding="async">';
    layer.innerHTML='<section class="room-dialog" role="dialog" aria-modal="true" aria-label="Organizar fotos por cômodo">'+
      '<div class="room-head"><div><b>Organizar por cômodo</b><small>'+safe(home?.apelido_privado||home?.titulo||'')+'</small></div><button type="button" data-room-close aria-label="Fechar">×</button></div>'+
      '<div class="room-progress"><span>Foto '+(index+1)+' de '+photos.length+' · '+tagged+' marcada(s)</span><span class="room-progress-bar"><i style="width:'+Math.round(tagged/photos.length*100)+'%"></i></span></div>'+
      '<div class="room-photo">'+media+(photo.ambiente?'<span class="room-current">'+safe(roomLabel(photo.ambiente))+'</span>':'')+'</div>'+
      '<div class="room-thumb-bar">'+
      '<div class="room-save-status'+(failed.size?' is-error':'')+'"><span>'+safe(statusText())+'</span>'+(failed.size?'<button type="button" data-room-retry>Tentar de novo</button>':'')+'</div>'+
      '<div class="room-chips-edit">'+ROOM_OPTIONS.map(([slug,label])=>'<button type="button" class="room-chip-edit'+(photo.ambiente===slug?' is-current':'')+'" data-room-tag="'+slug+'">'+label+'</button>').join('')+'</div>'+
      '<div class="room-actions"><button type="button" class="btn secondary" data-room-prev'+(index===0?' disabled':'')+'>‹ Anterior</button>'+
      '<button type="button" class="btn secondary" data-room-clear>Sem cômodo</button>'+
      '<button type="button" class="btn secondary" data-room-skip>Pular ›</button></div>'+
      '</div></section>';
    layer.querySelector('[data-room-close]').onclick=close;
    layer.querySelectorAll('[data-room-tag]').forEach(b=>b.onclick=()=>tag(b.dataset.roomTag));
    layer.querySelector('[data-room-clear]').onclick=()=>tag(null);
    layer.querySelector('[data-room-prev]').onclick=()=>{if(index>0){index-=1;render()}};
    layer.querySelector('[data-room-skip]').onclick=advance;
    const retryBtn=layer.querySelector('[data-room-retry]');
    if(retryBtn)retryBtn.onclick=()=>{for(const [id,item] of failed)pending.set(id,item.slug);failed.clear();render();pump()};
  };
  const advance=()=>{
    if(index<photos.length-1){index+=1;render();return}
    const tagged=photos.filter(f=>f.ambiente).length;
    close();
    say(failed.size
      ? 'Fotos organizadas: '+tagged+' de '+photos.length+' com cômodo, mas '+failed.size+' marcação(ões) não salvou(aram) no servidor.'
      : 'Fotos organizadas: '+tagged+' de '+photos.length+' com cômodo.'+(pending.size||sending?' Salvando o restante em segundo plano…':' Tudo salvo ✓'),Boolean(failed.size));
  };
  const pump=async()=>{
    if(sending)return;
    sending=true;
    while(pending.size){
      const [photoId,slug]=pending.entries().next().value;
      pending.delete(photoId);
      let {error}=await db.from('mare_fotos_imovel').update({ambiente:slug,ambiente_fonte:'manual'}).eq('id',photoId);
      if(error&&/ambiente_fonte|column|schema cache/i.test(error.message||''))({error}=await db.from('mare_fotos_imovel').update({ambiente:slug}).eq('id',photoId));
      if(error){
        const missing=/ambiente|column|schema cache/i.test(error.message||'');
        failed.set(photoId,{slug,message:missing?'Falta aplicar a migration da coluna ambiente no Supabase para salvar os cômodos.':'Não foi possível salvar: '+error.message});
        say(failed.get(photoId).message,true);
      }
      render();
    }
    sending=false;
    render();
  };
  const tag=slug=>{
    const photo=photos[index];
    /* Otimista: vale na tela já, avança já; servidor em background. */
    photo.ambiente=slug;
    failed.delete(photo.id);
    pending.set(photo.id,slug);
    advance();
    pump();
  };
  const close=()=>{
    if(closed)return;
    if(failed.size&&!confirm('Há marcação que não salvou no servidor. Fechar mesmo assim? A marcação continua na tela, mas pode não aparecer no anúncio.'))return;
    closed=true;
    uxClose(layer);
    if(onClose)onClose();
  };
  layer.onclick=e=>{if(e.target===layer)close()};
  document.body.append(layer);
  render();
}

/* Ordenação por distância: mais perto da praia primeiro; sem distância informada vai para o fim. */
function distanceSort(a,b){if(state.filters.distance==='')return 0;const da=a.distancia_praia??Infinity,db=b.distancia_praia??Infinity;return da-db}
function hasActiveCatalogFilters(){
 const f=state.filters;
 return Boolean(state.query||state.statusFilter!=='todos'||f.guests||f.bedrooms||f.suites||f.bathrooms||f.distance||f.bairro||f.type||f.startDate||f.endDate||f.minPrice||f.maxPrice||f.amenities.length);
}
function stayNights(a,b){return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000)}
function getStayQuote(home,filters){
 const start=filters.startDate,end=filters.endDate;if(!start||!end||end<=start)return null;
 const nights=stayNights(start,end),rows=state.prices.filter(r=>r.imovel_id===home.id&&Number(r.valor)>0);
 const holidayMin=calStayMinimumNights(start,end);
 if(nights<holidayMin)return null;
 const pack=rows.find(r=>r.tipo==='pacote'&&r.data_inicio===start&&r.data_fim===end);
 if(pack&&nights>=(Number(pack.noites_minimas)||1))return {type:'pacote',amount:Number(pack.valor),nights,start,end,rate:null,row:pack};
 const daily=rows.filter(r=>r.tipo==='diaria');
 const base=daily.find(r=>!r.data_inicio&&!r.data_fim&&normalizeSearchText(r.nome_periodo)==='diaria base');
 let amount=0,used=[];
 for(let i=0;i<nights;i++){
  const d=new Date(start+'T12:00:00');d.setDate(d.getDate()+i);
  const day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const row=daily.filter(r=>r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<r.data_fim).sort((a,b)=>stayNights(a.data_inicio,a.data_fim)-stayNights(b.data_inicio,b.data_fim))[0]||base;
  if(!row)return null;
  amount+=Number(row.valor);used.push(row);
 }
 const minNights=Math.max(1,...used.map(r=>Number(r.noites_minimas)||1));
 if(nights<minNights)return null;
 return {type:'diaria',amount,nights,start,end,rate:amount/nights,row:used[0]};
}
function isHomeAvailable(home,filters){const start=filters.startDate,end=filters.endDate;if(!start||!end||end<=start)return true;if(stayNights(start,end)<calStayMinimumNights(start,end))return false;return !state.reservations.some(r=>r.imovel_id===home.id&&['bloqueado','reservado','confirmado'].includes(String(r.status||'').toLowerCase())&&r.data_inicio<end&&r.data_fim>start)}
/* A faixa de preço compara o valor total da hospedagem. */
function priceMatches(home,filters){const hasPrice=filters.minPrice!==''||filters.maxPrice!=='';if(!hasPrice)return true;if(!hasPeriod(filters))return true;const quote=getStayQuote(home,filters);if(!quote)return false;const min=filters.minPrice===''?null:Number(filters.minPrice),max=filters.maxPrice===''?null:Number(filters.maxPrice);if(min!==null&&(!Number.isFinite(min)||min<0))return false;if(max!==null&&(!Number.isFinite(max)||max<0))return false;return (min===null||quote.amount>=min)&&(max===null||quote.amount<=max)}
/* Faixa de preço do menu suspenso: chave "min-max" (vazio = sem limite). */
function priceRangeKey(mn,mx){if(mn===''&&mx==='')return '';const key=(mn||'')+'-'+(mx||'');return ['-5000','5000-10000','10000-25000','25000-50000','50000-'].includes(key)?key:''}
/* Mostra a composição do preço no cartão, sem alterar o registro original. */
function homePriceSummary(home){const q=getStayQuote(home,state.filters);if(!q)return '';const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:2});return '<div class="card-price-quote"><b>'+q.nights+' diárias</b><strong>'+money(q.amount)+'</strong><small>'+(q.type==='pacote'?'Pacote completo':money(q.rate)+' por noite')+'</small></div>'}

/* PREÇOS E DATAS — visão única estilo Airbnb: um calendário por imóvel
 * mostra a diária de cada dia. Selecionar um período permite definir o
 * preço e/ou bloquear/liberar as datas. Usa mare_precos_imovel +
 * mare_reservas, sem mudar o schema. */
const cal={homeId:null,month:null,selStart:null,selEnd:null};
const calIso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const calStatusLabel={bloqueado:'Bloqueado',reservado:'Reservado',confirmado:'Confirmado',concluido:'Concluído',cancelado:'Cancelado'};
/* PREÇOS E DATAS — quando foram atualizados pela última vez (por imóvel).
 * O carimbo vive em mare_imoveis.precos_datas_atualizado_em (migration
 * 20261211130000). É best-effort: se a coluna ainda não existir no banco
 * ao vivo, o salvamento de preço/data continua funcionando normalmente.
 * Não toca em updated_at, para não re-enfileirar o imóvel na Revisão. */
const PRICE_FRESHNESS_STALE_DAYS=30;
function priceFreshness(home){
 const raw=home&&home.precos_datas_atualizado_em?new Date(home.precos_datas_atualizado_em):null;
 if(!raw||isNaN(raw.getTime()))return {text:'Preços e datas sem atualização registrada',stale:false,iso:null};
 const days=Math.floor((Date.now()-raw.getTime())/86400000);
 let rel;
 if(days<=0)rel='atualizados hoje';
 else if(days===1)rel='atualizados ontem';
 else if(days<30)rel='atualizados há '+days+' dias';
 else if(days<365){const m=Math.floor(days/30);rel='atualizados há '+m+(m===1?' mês':' meses')}
 else{const y=Math.floor(days/365);rel='atualizados há '+y+(y===1?' ano':' anos')}
 return {text:'Preços e datas '+rel,stale:days>PRICE_FRESHNESS_STALE_DAYS,iso:raw.toISOString()};
}
function priceFreshnessHtml(home){
 const f=priceFreshness(home);
 const title=f.iso?('Última atualização: '+new Date(f.iso).toLocaleDateString('pt-BR')+' '+new Date(f.iso).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})):'';
 return '<small class="price-freshness'+(f.stale?' price-freshness-stale':'')+'"'+(title?' title="'+title+'"':'')+'>'+safe(f.text)+'</small>';
}
async function stampPricesDatesUpdated(imovelId){
 if(!imovelId)return;
 const now=new Date().toISOString();
 const h=state.homes.find(x=>x.id===imovelId);
 if(h)h.precos_datas_atualizado_em=now;
 try{const r=await db.from('mare_imoveis').update({precos_datas_atualizado_em:now}).eq('id',imovelId);if(r&&r.error)console.warn('Carimbo de preços/datas não gravado:',r.error.message)}catch(e){/* coluna ainda sem migration: o preço/data já foi salvo */}
}
function calDailyRate(home,day){
 const rows=state.prices.filter(r=>r.imovel_id===home.id&&Number(r.valor)>0);
 const packs=rows.filter(r=>r.tipo==='pacote'&&r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<=r.data_fim);
 const pack=packs.find(r=>r.data_inicio===day)||packs[0];
 if(pack){const packNights=Math.max(1,stayNights(pack.data_inicio,pack.data_fim)),share=Number(pack.valor)/packNights;return {label:'Pacote R$ '+share.toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'pacote',value:share,total:Number(pack.valor),nights:packNights,minNights:Math.max(1,Number(pack.noites_minimas)||packNights),row:pack}}
 const daily=rows.filter(r=>r.tipo==='diaria');
 const seasonal=daily.filter(r=>r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<r.data_fim).sort((a,b)=>stayNights(a.data_inicio,a.data_fim)-stayNights(b.data_inicio,b.data_fim))[0];
 if(seasonal)return {label:'R$ '+Number(seasonal.valor).toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'diaria',value:Number(seasonal.valor),minNights:Math.max(1,Number(seasonal.noites_minimas)||1),row:seasonal};
 const base=daily.find(r=>!r.data_inicio&&!r.data_fim&&normalizeSearchText(r.nome_periodo)==='diaria base');
 if(base)return {label:'R$ '+Number(base.valor).toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'base',value:Number(base.valor),minNights:Math.max(1,Number(base.noites_minimas)||1),row:base};
 return null;
}
function calDayReservation(home,day){return state.reservations.find(r=>r.imovel_id===home.id&&['bloqueado','reservado','confirmado'].includes(String(r.status||'').toLowerCase())&&r.data_inicio<=day&&r.data_fim>=day)||null}
/* SEMANTICA DE DATAS (regra do Andre): tocar no dia 1 e depois no dia 5
 * = check-in dia 1, checkout dia 5, 4 diarias (checkout - check-in).
 * Marcado/ocupado do check-in ate o checkout inclusive (1,2,3,4,5):
 * o dia do checkout aparece marcado, mas nao e uma diaria.
 * Armazenamento: data_inicio = check-in, data_fim = checkout (exclusiva
 * nas noites, como sempre foi no banco). Um toque so = check-in aguardando
 * checkout: nao salva nada; tocar o mesmo dia de novo limpa a selecao. */
function calSelRange(){if(!cal.selStart||!cal.selEnd||cal.selEnd<=cal.selStart)return null;return {start:cal.selStart,end:cal.selEnd}}
/* Pacote que cobre um dia do calendario (tipo='pacote', valor total). */
function calPackageForDay(home,day){if(!home)return null;const packs=state.prices.filter(r=>r.imovel_id===home.id&&r.tipo==='pacote'&&r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<=r.data_fim);return packs.find(r=>r.data_inicio===day)||packs[0]||null}

/* PACOTES DE FERIADO: feriado costuma ser pacote no litoral — os dias ja
 * vem agrupados e tocar em qualquer dia do pacote seleciona o pacote
 * inteiro. Fora de feriado e avulso: selecao manual dia a dia, como
 * sempre. Pacote de feriado e so agrupamento de dias: nao grava nada no
 * banco, nao tem valor preset e nao mexe em preco/reserva existente.
 * Datas em check-in -> checkout (start = check-in, end = checkout,
 * diarias = end - start; faixa visual cobre start..end inclusive).
 * Gerado por ano (computus p/ Pascoa), nao e lista de um ano so.
 * Regra de emenda p/ feriado fixo: seg = sab->seg (2); ter = sab->ter
 * (3, emenda seg); qua isolada = sem pacote; qui = qui->dom (3, emenda
 * sex); sex = sex->dom (2); sab = sex->dom (2); dom = sex->dom (2). */
/* HOLIDAY-PACKAGES:START */
const calHolidayCache={};
function calAddDays(iso,n){const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return calIso(d)}
function calEasterIso(year){const a=year%19,b=Math.floor(year/100),cc=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(cc/4),k=cc%4,l=(32+2*e+2*i-h-k)%7,mm=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*mm+114)/31),day=((h+l-7*mm+114)%31)+1;return calIso(new Date(year,month-1,day))}
function calBridgePackage(name,iso){const dow=new Date(iso+'T12:00:00').getDay();if(dow===1)return{name,start:calAddDays(iso,-2),end:iso};if(dow===2)return{name,start:calAddDays(iso,-3),end:iso};if(dow===3)return null;if(dow===4)return{name,start:iso,end:calAddDays(iso,3)};if(dow===5)return{name,start:iso,end:calAddDays(iso,2)};if(dow===6)return{name,start:calAddDays(iso,-1),end:calAddDays(iso,1)};return{name,start:calAddDays(iso,-2),end:iso}}
function calHolidayPackages(year){
 if(calHolidayCache[year])return calHolidayCache[year];
 const easter=calEasterIso(year),fixed=(mo,d)=>calIso(new Date(year,mo-1,d));
 const list=[
  {name:'Aniversário de São Paulo',start:fixed(1,22),end:fixed(1,25)},
  {name:'Carnaval',start:calAddDays(easter,-50),end:calAddDays(easter,-45)},
  {name:'Semana Santa',start:calAddDays(easter,-3),end:easter},
  calBridgePackage('Tiradentes',fixed(4,21)),
  calBridgePackage('Dia do Trabalho',fixed(5,1)),
  {name:'Corpus Christi',start:calAddDays(easter,60),end:calAddDays(easter,63)},
  calBridgePackage('9 de Julho',fixed(7,9)),
  calBridgePackage('Independência',fixed(9,7)),
  calBridgePackage('Nossa Senhora Aparecida',fixed(10,12)),
  calBridgePackage('Finados',fixed(11,2)),
  calBridgePackage('Proclamação da República',fixed(11,15)),
  calBridgePackage('Consciência Negra',fixed(11,20)),
  {name:'Natal',start:fixed(12,22),end:fixed(12,27)},
  {name:'Réveillon',start:fixed(12,27),end:calIso(new Date(year+1,0,3))}
 ].filter(Boolean).sort((a,b)=>a.start.localeCompare(b.start));
 const merged=[];
 for(const p of list){const last=merged[merged.length-1];if(last&&p.start<last.end){if(p.end>last.end)last.end=p.end;if(!last.name.includes(p.name))last.name+=' + '+p.name}else merged.push({...p})}
 calHolidayCache[year]=merged;return merged;
}
function calHolidayForDay(day){const y=Number(day.slice(0,4)),all=[...calHolidayPackages(y-1),...calHolidayPackages(y)];return all.find(p=>p.start===day)||all.find(p=>day>=p.start&&day<=p.end)||null}
function calStayMinimumNights(start,end){const first=Number(start.slice(0,4))-1,last=Number(end.slice(0,4))+1;let minimum=1;for(let year=first;year<=last;year++)for(const holiday of calHolidayPackages(year)){if(normalizeSearchText(holiday.name).includes('carnaval')&&start<holiday.end&&end>holiday.start)minimum=Math.max(minimum,5)}return minimum}
function calHolidayForRange(start,end){const p=calHolidayForDay(start);return p&&p.start===start&&p.end===end?p:null}
/* Toque num dia do calendario -> nova selecao. Selecao manual em curso
 * (inicio sem fim) sempre fecha avulso, mesmo dentro de feriado. Pacote
 * de preco salvo tem precedencia sobre o de feriado. Tocar de novo no
 * pacote de feriado ja selecionado sai do pacote: aquele dia vira inicio
 * de selecao avulsa. */
function calNextSelection(sel,day,pricePack,holidayPack){
 const isNewYear=Boolean(holidayPack&&normalizeSearchText(holidayPack.name).includes('reveillon'));
 if(isNewYear){
  if(sel.selStart===holidayPack.start&&sel.selEnd===holidayPack.end)return{selStart:day,selEnd:null};
  return{selStart:holidayPack.start,selEnd:holidayPack.end};
 }
 if(sel.selStart&&!sel.selEnd){if(day>sel.selStart)return{selStart:sel.selStart,selEnd:day};if(day===sel.selStart)return{selStart:null,selEnd:null};return{selStart:day,selEnd:null}}
 if(pricePack){const s=pricePack.data_inicio,e=pricePack.data_fim;return sel.selStart===s&&sel.selEnd===e?{selStart:null,selEnd:null}:{selStart:s,selEnd:e}}
 if(holidayPack){return sel.selStart===holidayPack.start&&sel.selEnd===holidayPack.end?{selStart:day,selEnd:null}:{selStart:holidayPack.start,selEnd:holidayPack.end}}
 return{selStart:day,selEnd:null};
}
/* HOLIDAY-PACKAGES:END */

const ALPHABET='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
function homeSortName(home){return String(home.apelido_privado||home.titulo||'').trim()}
function homeInitial(home){return homeSortName(home).normalize('NFD').replace(/\p{M}/gu,'').charAt(0).toLocaleUpperCase('pt-BR').replace(/[^A-Z]/,'#')}
function sortHomesAlphabetically(homes){return [...homes].sort((a,b)=>homeSortName(a).localeCompare(homeSortName(b),'pt-BR',{sensitivity:'base',ignorePunctuation:true})||String(a.id).localeCompare(String(b.id)))}
/* Ordenação da lista de imóveis, igual gerenciador de arquivos (pedido
 * do Andre): tocar num critério ordena, tocar de novo inverte ↑/↓.
 * Padrão Nome crescente = jeito atual. Escolha guardada no aparelho.
 * Com filtro de distância ativo e ordenação no padrão (Nome ↑), vale a
 * ordenação por distância de antes; qualquer outra escolha manda. */
const HOME_SORT_OPTIONS=[['nome','Nome'],['preco','Preço'],['capacidade','Capacidade'],['dormitorios','Dormitórios'],['distancia','Distância']];
const HOME_SORT_KEY='bi:home-sort';
let homeSort={key:'nome',dir:1};
try{const saved=JSON.parse(localStorage.getItem(HOME_SORT_KEY)||'null');if(saved&&HOME_SORT_OPTIONS.some(([k])=>k===saved.key))homeSort={key:saved.key,dir:saved.dir===-1?-1:1}}catch(e){}
function setHomeSort(key){
 if(homeSort.key===key)homeSort={key,dir:homeSort.dir*-1};
 else homeSort={key,dir:1};
 try{localStorage.setItem(HOME_SORT_KEY,JSON.stringify(homeSort))}catch(e){}
}
const homeSortIsDefault=()=>homeSort.key==='nome'&&homeSort.dir===1;
function homeSortPrice(home){
 const q=getStayQuote(home,state.filters);
 if(q)return q.amount;
 if(state.filters.startDate&&state.filters.endDate)return null;
 const base=state.prices.find(r=>r.imovel_id===home.id&&r.tipo==='diaria'&&!r.data_inicio&&!r.data_fim&&normalizeSearchText(r.nome_periodo)==='diaria base');
 const v=base?Number(base.valor):NaN;
 return Number.isFinite(v)&&v>0?v:null;
}
function homeSortValue(home,key){
 if(key==='preco')return homeSortPrice(home);
 if(key==='capacidade'){const v=Number(home.capacidade);return Number.isFinite(v)&&v>0?v:null}
 if(key==='dormitorios'){const v=Number(home.dormitorios);return home.dormitorios!=null&&Number.isFinite(v)&&v>=0?v:null}
 if(key==='distancia'){const v=Number(home.distancia_praia);return home.distancia_praia!=null&&Number.isFinite(v)&&v>=0?v:null}
 return null;
}
const homeNameCompare=(a,b)=>homeSortName(a).localeCompare(homeSortName(b),'pt-BR',{sensitivity:'base',ignorePunctuation:true})||String(a.id).localeCompare(String(b.id));
function sortHomes(homes){
 const {key,dir}=homeSort;
 if(key==='nome'){
  if(dir===1&&state.filters.distance!=='')return [...homes].sort((a,b)=>distanceSort(a,b)||homeNameCompare(a,b));
  return [...homes].sort((a,b)=>dir*homeNameCompare(a,b));
 }
 const values=new Map(homes.map(h=>[h.id,homeSortValue(h,key)]));
 return [...homes].sort((a,b)=>{
  const va=values.get(a.id),vb=values.get(b.id);
  if(va==null&&vb==null)return homeNameCompare(a,b);
  if(va==null)return 1;
  if(vb==null)return -1;
  return dir*(va-vb)||homeNameCompare(a,b);
 });
}
function homeSortBarHtml(){
 return '<div class="home-sort-bar" role="group" aria-label="Ordenar imóveis"><span class="home-sort-label" aria-hidden="true">Ordenar</span>'
  +HOME_SORT_OPTIONS.map(([key,label])=>{
   const active=homeSort.key===key;
   const arrow=active?(homeSort.dir===1?'↑':'↓'):'';
   const dirLabel=homeSort.dir===1?'crescente':'decrescente';
   return '<button type="button" data-home-sort="'+key+'" class="'+(active?'is-active':'')+'" aria-pressed="'+String(active)+'" aria-label="Ordenar por '+label+(active?', '+dirLabel+', tocar inverte':'')+'">'+label+(arrow?' <span class="home-sort-arrow" aria-hidden="true">'+arrow+'</span>':'')+'</button>';
  }).join('')+'</div>';
}
/* Foto de capa do imovel (miniatura em Precos e datas). */
function homeCoverUrl(home){const media=state.photos.filter(f=>f.imovel_id===home.id);const cover=media.find(f=>f.capa&&!mediaIsVideo(f))||media.find(f=>!mediaIsVideo(f));if(cover)return cover.url;const video=media.find(f=>mediaIsYouTube(f));return video?mediaPosterUrl(video):null}
function calHomeThumbHtml(home){const url=homeCoverUrl(home);return url?'<span class="cal-home-thumb"><img src="'+safe(url)+'" alt="" loading="lazy" decoding="async"></span>':'<span class="cal-home-thumb is-empty" aria-hidden="true"></span>'}
/* Índice lateral de bolinhas (Andre 18/12, igual ao BancoLead):
 * barrinha fina sem letras, só pontinhos; deslizar o dedo mostra o
 * popup da letra e pula pro primeiro imóvel dela. Some ao tocar em
 * outra coisa, volta ao tocar nela, atrás de menu/modal/ilha. */
function homeAlphaRailHtml(ordered){
 const letters=[...new Set(ordered.map(homeInitial))];
 if(ordered.length<8||letters.length<2)return '';
 return '<nav class="home-alpha-rail" aria-label="Índice de imóveis por letra"><span class="home-alpha-track" aria-hidden="true">'+letters.map(l=>'<span class="home-alpha-dot" data-alpha-dot="'+l+'"></span>').join('')+'</span></nav><div class="home-alpha-bubble" aria-hidden="true"></div>';
}
function setupHomeAlphaRail(){
 const rail=document.querySelector('.home-alpha-rail');if(!rail)return;
 const bubble=document.querySelector('.home-alpha-bubble');
 const dots=[...rail.querySelectorAll('[data-alpha-dot]')];
 const letters=dots.map(d=>d.dataset.alphaDot);
 let dragging=false,current='';
 const jump=(letter,smooth)=>{
  const cards=[...document.querySelectorAll('[data-home-initial="'+letter+'"]')];
  if(!cards.length)return;
  /* Sem pula-pula: se algum imóvel da letra já está visível na tela,
   * só marca — não rola. Só desce/sobe se nenhum estiver aparecendo. */
  const anyVisible=cards.some(c=>{const r=c.getBoundingClientRect();return r.bottom>70&&r.top<innerHeight-90});
  if(!anyVisible)cards[0].scrollIntoView({behavior:smooth?'smooth':'auto',block:'start'});
 };
 const setCurrent=letter=>{
  const changed=letter!==current;current=letter;
  dots.forEach(d=>d.classList.toggle('is-current',d.dataset.alphaDot===letter));
  /* Popup reaparece mesmo voltando pra mesma letra (hover de novo). */
  if(bubble){bubble.textContent=letter;bubble.classList.add('show')}
  if(!changed)return false;
  document.querySelectorAll('[data-home-initial]').forEach(c=>c.classList.toggle('alpha-preselected',c.dataset.homeInitial===letter));
  return true;
 };
 const fromPointer=e=>{
  const r=rail.getBoundingClientRect();
  const ratio=Math.min(.999,Math.max(0,(e.clientY-r.top)/r.height));
  return letters[Math.floor(ratio*letters.length)]||'';
 };
 const end=()=>{
  dragging=false;
  /* A marca FICA depois de soltar; só o popup da letra some. */
  setTimeout(()=>{bubble?.classList.remove('show')},350);
 };
 /* Dedo na barrinha: só o índice manda — rolagem da página e
  * puxe-para-atualizar desligados (touch-action:none no CSS, fora do
  * elástico/PTR no elastic.js e preventDefault aqui). Fora da
  * barrinha, tudo volta ao normal, inclusive recarregar puxando. */
 rail.addEventListener('touchstart',e=>{e.preventDefault()},{passive:false});
 rail.addEventListener('touchmove',e=>{e.preventDefault()},{passive:false});
 rail.addEventListener('pointerdown',e=>{
  e.preventDefault();
  dragging=true;rail.classList.remove('is-hidden');
  try{rail.setPointerCapture(e.pointerId)}catch{}
  const l=fromPointer(e);setCurrent(l);jump(l,true);biHaptic(4);
 });
 /* Notebook: passar o mouse na barrinha também identifica a letra
  * (popup + contorno nos imóveis dela), com o mesmo jump condicional:
  * só rola se nenhum imóvel da letra estiver visível. Sair com o
  * mouse some só o popup — a marca fica até clicar/tocar em outra
  * coisa (pointerdown fora, abaixo). */
 rail.addEventListener('pointerenter',e=>{
  if(e.pointerType!=='mouse'||dragging)return;
  rail.classList.remove('is-hidden');
  const l=fromPointer(e);if(l){setCurrent(l);jump(l,false)}
 });
 rail.addEventListener('pointerleave',e=>{
  if(e.pointerType!=='mouse'||dragging)return;
  setTimeout(()=>{if(!dragging)bubble?.classList.remove('show')},350);
 });
 rail.addEventListener('pointermove',e=>{
  if(!dragging){
   if(e.pointerType==='mouse'){
    rail.classList.remove('is-hidden');
    const l=fromPointer(e);
    if(l&&setCurrent(l))jump(l,false);
   }
   return;
  }
  e.preventDefault();
  const l=fromPointer(e);
  if(l!==current){setCurrent(l);jump(l,false);biHaptic(4)}
 });
 rail.addEventListener('pointerup',end);
 rail.addEventListener('pointercancel',end);
 document.addEventListener('pointerdown',e=>{
  if(!rail.isConnected)return;
  if(!e.target.closest?.('.home-alpha-rail')){
   rail.classList.add('is-hidden');
   document.querySelectorAll('.alpha-preselected').forEach(c=>c.classList.remove('alpha-preselected'));
   dots.forEach(d=>d.classList.remove('is-current'));current='';
  }
 },{passive:true});
}
function alphabetRailHtml(homes,scope){const available=new Set(homes.map(homeInitial));return '<nav class="cal-alpha-rail is-collapsed" data-alpha-rail="'+scope+'" aria-label="Índice alfabético"><button type="button" class="cal-alpha-toggle" data-alpha-toggle="'+scope+'" aria-expanded="false" aria-label="Mostrar índice alfabético">A–Z</button><div class="cal-alpha-letters">'+ALPHABET.map(letter=>'<button type="button" data-alpha-letter="'+letter+'" data-alpha-scope="'+scope+'" class="'+(available.has(letter)?'':'is-empty')+'" aria-label="Letra '+letter+(available.has(letter)?'':' (sem imóveis)')+'">'+letter+'</button>').join('')+'</div></nav><div class="cal-alpha-preview" data-alpha-preview="'+scope+'" aria-hidden="true"></div>'}
function pricesAndDatesPage(){
  const canViewPrices=brokerAccessLevel()==='maximo',calendarTitle=canViewPrices?'Preços e datas':'Disponibilidade';
 if(state.loading&&!state.homes.length)return '<div class="heading"><div><small class="kicker">GESTÃO DE DISPONIBILIDADE</small><h1>'+calendarTitle+'</h1></div></div><section class="panel cal-panel">'+skeletonHtml('Carregando preços e datas','cal',1)+'</section>';
 const canManage=brokerAccessLevel()==='maximo';
 const homes=sortHomesAlphabetically(state.homes.filter(h=>h.ativo!==false));
 if(!cal.month){const n=new Date();cal.month=new Date(n.getFullYear(),n.getMonth(),1)}
 if(!homes.length)return '<div class="heading"><div><small class="kicker">GESTÃO DE DISPONIBILIDADE</small><h1>'+calendarTitle+'</h1><p>Disponibilidade geral dos imóveis.</p></div></div><div class="empty">Nenhum imóvel ativo. Cadastre um imóvel para gerenciar preços e datas.</div>';
 const home=homes.find(h=>h.id===cal.homeId);
 if(!home)return '<div class="heading"><div><small class="kicker">GESTÃO DE DISPONIBILIDADE</small><h1>'+calendarTitle+'</h1></div></div><section class="panel cal-select-panel"><h2>Selecione um imóvel</h2><p class="field-help">Escolha um imóvel para ver o calendário de preços e datas.</p><label class="cal-home-search-label"><span>Buscar imóvel</span><input type="search" data-cal-home-search="page" placeholder="Digite o nome do imóvel…"></label><div class="cal-home-list cal-home-list-indexed" data-alpha-list="page">'+homes.map(h=>'<button type="button" id="cal-home-page-'+safe(h.id)+'" data-cal-home-pick-inline="'+h.id+'">'+calHomeThumbHtml(h)+'<span class="cal-home-text"><b>'+safe(h.apelido_privado||h.titulo)+'</b><small>'+safe(canViewOwnerData()?(h.proprietario||'Proprietário não informado'):'')+'</small>'+(canViewPrices?priceFreshnessHtml(h):'')+'</span></button>').join('')+'</div></section>';
 const base=state.prices.find(x=>x.imovel_id===home.id&&x.tipo==='diaria'&&!x.data_inicio&&!x.data_fim&&normalizeSearchText(x.nome_periodo)==='diaria base');
 const year=cal.month.getFullYear(),mo=cal.month.getMonth(),first=new Date(year,mo,1),offset=first.getDay(),days=new Date(year,mo+1,0).getDate(),today=localTodayIso();
 const cells=Array.from({length:offset},()=>'<span class="cal-day empty"></span>');
 for(let day=1;day<=days;day++){
  const key=calIso(new Date(year,mo,day)),rate=calDailyRate(home,key),res=calDayReservation(home,key),past=key<today,holiday=calHolidayForDay(key);
  const inRange=cal.selStart&&cal.selEnd&&key>cal.selStart&&key<cal.selEnd;
  const cls=['cal-day',past?'is-past':'',res?'is-busy '+res.status:'',rate&&rate.type==='pacote'?'is-package':'',holiday?'is-holiday':'',inRange?'is-in-range':'',cal.selStart===key?'is-start':'',cal.selEnd===key?'is-end':'',key===today?'is-today':''].filter(Boolean).join(' ');
  const statusLabelDay=res?(res.status==='bloqueado'?'Bloqueado':'Reservado'):rate&&rate.type==='pacote'?'Pacote':holiday?'Feriado':'Livre';
  const dayText=(key===today?'hoje · ':'')+statusLabelDay+(rate?' · '+rate.label:'')+(rate&&rate.minNights>1?' · mín. '+rate.minNights+' noites':'')+(holiday&&statusLabelDay!=='Feriado'?' · '+safe(holiday.name):'');
  cells.push('<button type="button" class="'+cls+'" data-cal-day="'+key+'" '+(past?'disabled':'')+' aria-label="'+safe(new Date(year,mo,day).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}))+' · '+statusLabelDay+(key===today?' · hoje':'')+(holiday?' · '+safe(holiday.name):'')+'"><b>'+day+'</b><small>'+dayText+'</small></button>');
 }
 const range=calSelRange();
 const nights=range?stayNights(range.start,range.end):0;
 const rangeRates=range?Array.from({length:nights},(_,i)=>{const d=new Date(range.start+'T12:00:00');d.setDate(d.getDate()+i);return calDailyRate(home,calIso(d))}):[];
 const uniformRate=rangeRates.length&&rangeRates.every(r=>r&&r.type!=='pacote'&&r.value&&r.value===rangeRates[0].value)?rangeRates[0].value:'';
 const exactPack=range?state.prices.find(r=>r.imovel_id===home.id&&r.tipo==='pacote'&&r.data_inicio===range.start&&r.data_fim===range.end):null;
 const holidayPack=range?calHolidayForRange(range.start,range.end):null;
 const hasBlock=range?state.reservations.some(r=>r.imovel_id===home.id&&r.status==='bloqueado'&&r.data_inicio<range.end&&r.data_fim>range.start):false;
 const editor=range?canManage?'<section class="panel cal-editor"><h2>Período selecionado</h2><p>'+(holidayPack?'<b>'+safe(holidayPack.name)+'</b> · ':'')+'<b>'+date(range.start)+' → '+date(range.end)+'</b> · '+nights+' diária'+(nights===1?'':'s')+(exactPack?' · Pacote completo de '+brlFormat(exactPack.valor)+' ('+brlFormat(Number(exactPack.valor)/Math.max(1,stayNights(exactPack.data_inicio,exactPack.data_fim)))+' por noite)':'')+'</p><label>Valor (R$)<input id="cal-price-input" type="text" inputmode="decimal" autocomplete="off" placeholder="Informe o valor da diária ou do pacote" value="'+(exactPack?brlFormat(exactPack.valor):uniformRate?brlFormat(uniformRate):'')+'"></label><div class="actions"><button type="button" class="btn primary" data-cal-save-price>Salvar preço do período</button><button type="button" class="btn secondary" data-cal-block>Bloquear datas</button><button type="button" class="btn secondary" data-cal-unblock '+(hasBlock?'':'disabled')+'>Liberar datas</button><button type="button" class="btn secondary" data-cal-clear>Limpar seleção</button></div><p class="field-help">Primeiro toque é o check-in, segundo é o checkout: diárias são a diferença entre os dois (25/03 → 28/03 são 3 diárias); a marcação vai do check-in até o checkout, os dois inclusive. Ao salvar, escolha Pacote (valor total do período) ou Diária (valor de cada noite). Feriado já vem agrupado em pacote: tocar num dia seleciona o pacote todo, tocar de novo deixa selecionar avulso.</p></section>':'<section class="panel cal-editor"><h2>Período selecionado</h2><p><b>'+date(range.start)+' → '+date(range.end)+'</b> · '+nights+' diária'+(nights===1?'':'s')+(exactPack?' · Pacote completo: '+brlFormat(exactPack.valor):'')+(holidayPack?' · '+safe(holidayPack.name):'')+'</p></section>':canManage&&cal.selStart?'<section class="panel cal-editor"><h2>Check-in selecionado</h2><p><b>'+date(cal.selStart)+'</b> · toque no dia do checkout para fechar o período.</p><div class="actions"><button type="button" class="btn secondary" data-cal-clear>Limpar seleção</button></div></section>':'<p class="field-help">Toque nos dias para consultar os pacotes e períodos. Diárias são calculadas entre check-in e checkout; o checkout não é uma diária.</p>';
 const periods=state.reservations.filter(r=>r.imovel_id===home.id).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
 const listHtml=periods.length?periods.map(r=>'<div class="reservation-row"><div><b>'+date(r.data_inicio)+' → '+date(r.data_fim)+'</b> · '+stayNights(r.data_inicio,r.data_fim)+' diária'+(stayNights(r.data_inicio,r.data_fim)===1?'':'s')+'<small><span class="reservation-status '+safe(r.status)+'">'+safe(calStatusLabel[r.status]||r.status)+'</span>'+(canManage&&r.cliente_nome?' · '+safe(r.cliente_nome):'')+'</small>'+(canManage&&r.observacao?'<small>'+safe(r.observacao)+'</small>':'')+'</div>'+(canManage?'<div class="reservation-row-actions"><button type="button" data-cal-edit-period="'+home.id+'">Editar</button><button type="button" class="danger-text" data-cal-del-period="'+r.id+'">Excluir</button></div>':'')+'</div>').join(''):'<p class="field-help">Nenhum período registrado para este imóvel.</p>';
 return '<div class="heading"><div><small class="kicker">GESTÃO DE DISPONIBILIDADE</small><h1>'+calendarTitle+'</h1></div></div><button type="button" class="btn secondary cal-home-picker-btn" data-cal-home-picker>Selecionar imóvel</button><section class="panel cal-panel" id="cal-panel"><div class="cal-summary"><div class="cal-summary-home">'+calHomeThumbHtml(home)+'<div><b>'+safe(home.titulo)+'</b><small class="management-sub">'+safe(home.bairro||'')+' · '+(home.dormitorios||0)+' dorm. · '+(home.capacidade||0)+' hóspedes</small>'+(canViewPrices?priceFreshnessHtml(home):'')+'</div></div>'+(canViewPrices?'<div class="cal-base"><span>Diária-base: <strong>'+(base?brlFormat(base.valor):'Não definida')+'</strong></span>'+(canManage?'<button type="button" class="btn secondary" data-cal-edit-base="'+home.id+'">Alterar diária-base</button>':'')+'</div>':'')+'</div><div class="cal-month-nav"><button type="button" data-cal-prev aria-label="Mês anterior">‹</button><b>'+cal.month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})+'</b><button type="button" data-cal-next aria-label="Próximo mês">›</button></div><div class="cal-grid">'+['D','S','T','Q','Q','S','S'].map(x=>'<b>'+x+'</b>').join('')+cells.join('')+'</div><div class="reservation-legend"><span><i class="free"></i>Livre</span><span><i class="busy"></i>Reservado</span><span><i class="blocked-dot"></i>Bloqueado</span><span><i class="package"></i>Pacote</span><span><i class="holiday-dot"></i>Feriado</span><span><i class="today-dot"></i>Hoje</span><span><i class="cal-sel"></i>Início/Fim</span><span><i class="range-dot"></i>Período</span></div>'+editor+'</section><section class="panel"><h2>Períodos registrados</h2>'+listHtml+'</section>';
}
/* SELETOR DE IMÓVEL (Preços e datas): menu flutuante com apelido +
 * proprietário. Ao escolher, o card do imóvel aparece e a tela desliza
 * até o calendário. */
function openCalHomePicker(){
 const homes=sortHomesAlphabetically(state.homes.filter(h=>h.ativo!==false));
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal cal-home-picker" role="dialog" aria-modal="true" aria-labelledby="calHomePickerTitle"><div class="modal-head"><div><small class="kicker">PREÇOS E DATAS</small><h2 id="calHomePickerTitle">Selecionar imóvel</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><label class="cal-home-search-label"><span>Buscar imóvel</span><input type="search" data-cal-home-search="picker" placeholder="Digite o nome do imóvel…"></label><div class="cal-home-list cal-home-list-indexed" data-alpha-list="picker">'+(homes.length?homes.map(h=>'<button type="button" id="cal-home-picker-'+safe(h.id)+'" data-cal-home-pick="'+h.id+'" class="'+(h.id===cal.homeId?'chip-active':'')+'">'+calHomeThumbHtml(h)+'<span class="cal-home-text"><b>'+safe(h.apelido_privado||h.titulo)+'</b><small>'+safe(h.proprietario||'Proprietário não informado')+'</small>'+priceFreshnessHtml(h)+'</span></button>').join(''):'<p class="field-help">Nenhum imóvel ativo.</p>')+'</div></section>';
 document.body.append(overlay);
 const close=()=>uxClose(overlay);
 overlay.querySelector('[data-close]').onclick=close;
 overlay.onclick=e=>{if(e.target===overlay)close()};
 overlay.querySelectorAll('[data-cal-home-pick]').forEach(b=>b.onclick=()=>{cal.homeId=b.dataset.calHomePick;cal.selStart=null;cal.selEnd=null;close();page();const panel=document.querySelector('.cal-panel');if(panel)panel.scrollIntoView({behavior:'smooth',block:'start'})});
}
/* SALVAR PRECO: tres opcoes autoexplicativas — Pacote (total do periodo),
 * Diaria (valor de cada noite) ou Cancelar. Nada de confirmacao de sistema. */
function askCalPriceMode(){
 const range=calSelRange();if(!range)return;
 const input=document.querySelector('#cal-price-input'),value=input?brlNumber(input.value):NaN;
 if(!Number.isFinite(value)||value<=0){say('Informe um valor válido para o período.',true);return}
 const nights=stayNights(range.start,range.end),perNight=value/nights,totalDaily=value*nights;
 const overlay=document.createElement('div');overlay.className='backdrop';
 const holidayPack=calHolidayForRange(range.start,range.end);overlay.innerHTML='<section class="modal cal-price-choice" role="dialog" aria-modal="true" aria-labelledby="calPriceChoiceTitle"><div class="modal-head"><div><small class="kicker">PREÇOS E DATAS</small><h2 id="calPriceChoiceTitle">Salvar preço do período</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><p>'+(holidayPack?'<b>'+safe(holidayPack.name)+'</b> · ':'')+'<b>'+date(range.start)+' → '+date(range.end)+'</b> · '+nights+' diária'+(nights===1?'':'s')+' · Valor informado: <b>'+brlFormat(value)+'</b></p><div class="cal-price-choices"><button type="button" class="btn primary" data-mode="pacote">Pacote — '+brlFormat(value)+' no total ('+brlFormat(perNight)+' por noite)</button><button type="button" class="btn secondary" data-mode="diaria">Diária — '+brlFormat(value)+' por noite ('+brlFormat(totalDaily)+' no total)</button><button type="button" class="btn secondary" data-mode="cancelar">Cancelar</button></div><p class="field-help">Pacote é o valor fechado do período inteiro e fica marcado no calendário. Diária é o valor de cada noite, sem conta nenhuma.</p></section>';
 document.body.append(overlay);
 const close=()=>uxClose(overlay);
 overlay.querySelector('[data-close]').onclick=close;
 overlay.onclick=e=>{if(e.target===overlay)close()};
 overlay.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{const m=b.dataset.mode;close();if(m!=='cancelar')saveCalPrice(m)});
}
async function saveCalPrice(mode){
 const range=calSelRange();if(!range)return;
 const nights=stayNights(range.start,range.end);
 const input=document.querySelector('#cal-price-input'),value=input?brlNumber(input.value):NaN;
 if(!Number.isFinite(value)||value<=0){say('Informe um valor válido para o período.',true);return}
 const isPackage=mode==='pacote';
 const btn=document.querySelector('[data-cal-save-price]');if(btn){uxSetBusy(btn,true,'Salvando…')}
 if(!isOnline()||!sessionValid){
  /* Preço do período offline: enfileira com a base (linhas atuais
   * que se sobrepõem) para conflito servidor-vence na sincronização. */
  const holidayPack=calHolidayForRange(range.start,range.end);
  const row=isPackage
   ?{imovel_id:cal.homeId,user_id:state.user.id,tipo:'pacote',nome_periodo:holidayPack?holidayPack.name:'Pacote',data_inicio:range.start,data_fim:range.end,valor:value,noites_minimas:nights,observacao:'Pacote completo de '+nights+' diárias. Total: '+brlFormat(value)+' ('+brlFormat(value/nights)+' por noite).'}
   :{imovel_id:cal.homeId,user_id:state.user.id,tipo:'diaria',nome_periodo:'Tarifa do período',data_inicio:range.start,data_fim:range.end,valor:value,noites_minimas:1,observacao:'Definida no calendário de preços e datas como valor por diária.'};
  const baseRows=state.prices.filter(r=>r.imovel_id===cal.homeId&&['diaria','pacote'].includes(r.tipo)&&r.data_inicio&&r.data_fim&&r.data_inicio<range.end&&r.data_fim>range.start&&!String(r.id).startsWith('offline-'));
  await enqueueCalPrice(cal.homeId,row,baseRows);
  state.prices=state.prices.filter(r=>!(r.imovel_id===cal.homeId&&['diaria','pacote'].includes(r.tipo)&&r.data_inicio&&r.data_fim&&r.data_inicio<range.end&&r.data_fim>range.start));
  state.prices.push({...row,id:'offline-calprice-'+cal.homeId+':'+range.start+':'+range.end});
  cal.selStart=null;cal.selEnd=null;
  await snapshotNow();await updatePendingCount();shell();
  say('Preço guardado (offline — sincroniza quando a conexão voltar).');
  return;
 }
 const del=await db.from('mare_precos_imovel').delete().eq('imovel_id',cal.homeId).in('tipo',['diaria','pacote']).not('data_inicio','is',null).lt('data_inicio',range.end).gt('data_fim',range.start);
 if(del.error){say('Não foi possível atualizar o preço: '+del.error.message,true);if(btn){uxSetBusy(btn,false);btn.textContent='Salvar preço do período'}return}
 let rows=[];
 if(isPackage){
  // O pacote e UMA linha so (tipo='pacote', valor total): e um bloco de
  // locacao, nao diarias avulsas. O calendario identifica os dias dele
  // e tocar num dia do pacote seleciona o pacote inteiro.
  const holidayPack=calHolidayForRange(range.start,range.end);rows=[{imovel_id:cal.homeId,user_id:state.user.id,tipo:'pacote',nome_periodo:holidayPack?holidayPack.name:'Pacote',data_inicio:range.start,data_fim:range.end,valor:value,noites_minimas:nights,observacao:'Pacote completo de '+nights+' diárias. Total: '+brlFormat(value)+' ('+brlFormat(value/nights)+' por noite).'}];
 }else{
  rows=[{imovel_id:cal.homeId,user_id:state.user.id,tipo:'diaria',nome_periodo:'Tarifa do período',data_inicio:range.start,data_fim:range.end,valor:value,noites_minimas:1,observacao:'Definida no calendário de preços e datas como valor por diária.'}];
 }
 const ins=await db.from('mare_precos_imovel').insert(rows).select();
 if(btn){uxSetBusy(btn,false);btn.textContent='Salvar preço do período'}
 if(ins.error){say('Não foi possível salvar o preço: '+ins.error.message,true);return}
 await stampPricesDatesUpdated(cal.homeId);cal.selStart=null;cal.selEnd=null;await load();say(isPackage?'Pacote de '+nights+' diárias salvo: '+brlFormat(value)+' no total.':'Preço por diária atualizado para o período.');
}
async function setCalBlock(block){
 const range=calSelRange();if(!range)return;
 if(!isOnline()||!sessionValid){
  const baseIds=state.reservations.filter(r=>r.imovel_id===cal.homeId&&r.data_inicio<range.end&&r.data_fim>range.start&&!String(r.id).startsWith('offline-')).map(r=>r.id);
  await enqueueCalBlock(cal.homeId,range.start,range.end,block,baseIds);
  if(block){
   if(!state.reservations.some(r=>r.imovel_id===cal.homeId&&r.status==='bloqueado'&&r.data_inicio===range.start&&r.data_fim===range.end))
    state.reservations.push({id:'offline-block-'+cal.homeId+':'+range.start+':'+range.end,imovel_id:cal.homeId,user_id:state.user.id,data_inicio:range.start,data_fim:range.end,status:'bloqueado'});
  }else{
   state.reservations=state.reservations.filter(r=>!(r.imovel_id===cal.homeId&&r.status==='bloqueado'&&r.data_inicio<range.end&&r.data_fim>range.start));
  }
  cal.selStart=null;cal.selEnd=null;
  await snapshotNow();await updatePendingCount();shell();
  say((block?'Período bloqueado':'Bloqueios removidos')+' (offline — sincroniza quando a conexão voltar).');
  return;
 }
 if(block){
  const {error}=await db.from('mare_reservas').insert({imovel_id:cal.homeId,user_id:state.user.id,data_inicio:range.start,data_fim:range.end,status:'bloqueado'}).select().single();
  if(error){say(error.message.includes('sobrepõe')?error.message:'Não foi possível bloquear: '+error.message,true);return}
  say('Período bloqueado.');
 }else{
  const {error}=await db.from('mare_reservas').delete().eq('imovel_id',cal.homeId).eq('status','bloqueado').lt('data_inicio',range.end).gt('data_fim',range.start);
  if(error){say('Não foi possível liberar: '+error.message,true);return}
  say('Bloqueios removidos do período.');
 }
 await stampPricesDatesUpdated(cal.homeId);cal.selStart=null;cal.selEnd=null;await load();
}

function openBrokerPhotoCropper(file,onConfirm,onCancel=()=>{}){
 const objectUrl=URL.createObjectURL(file),backdrop=document.createElement('div');
 backdrop.className='crop-backdrop';
 backdrop.innerHTML='<section class="broker-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="broker-crop-title"><h2 id="broker-crop-title">Ajuste sua foto</h2><p>Arraste a imagem para posicionar e use o controle para aproximar.</p><canvas class="broker-crop-canvas" width="640" height="640"></canvas><label class="broker-crop-zoom">Zoom<input id="broker-crop-zoom" type="range" min="1" max="3" step="0.01" value="1"></label><div class="broker-crop-actions"><button type="button" class="btn secondary" data-crop-close>Cancelar</button><button type="button" class="btn primary" data-crop-confirm>Usar esta foto</button></div></section>';
 document.body.append(backdrop);
 const canvas=backdrop.querySelector('canvas'),ctx=canvas.getContext('2d'),zoomInput=backdrop.querySelector('#broker-crop-zoom'),img=new Image();
 let zoom=1,offsetX=0,offsetY=0,drag=null,closed=false;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 const draw=()=>{
  if(!img.naturalWidth)return;
  const base=Math.max(canvas.width/img.naturalWidth,canvas.height/img.naturalHeight),scale=base*zoom,w=img.naturalWidth*scale,h=img.naturalHeight*scale;
  const limitX=Math.max(0,(w-canvas.width)/2),limitY=Math.max(0,(h-canvas.height)/2);
  offsetX=clamp(offsetX,-limitX,limitX);offsetY=clamp(offsetY,-limitY,limitY);
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,(canvas.width-w)/2+offsetX,(canvas.height-h)/2+offsetY,w,h);
 };
 const close=cancelled=>{if(closed)return;closed=true;URL.revokeObjectURL(objectUrl);uxClose(backdrop,()=>{if(cancelled)onCancel()})};
 img.onload=draw;img.onerror=()=>{say('Não foi possível abrir esta imagem.',true);close(true)};img.src=objectUrl;
 zoomInput.oninput=()=>{zoom=Number(zoomInput.value)||1;draw()};
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,ox:offsetX,oy:offsetY};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag)return;const rect=canvas.getBoundingClientRect();offsetX=drag.ox+(e.clientX-drag.x)*(canvas.width/rect.width);offsetY=drag.oy+(e.clientY-drag.y)*(canvas.height/rect.height);draw()};
 canvas.onpointerup=()=>{drag=null};canvas.onpointercancel=()=>{drag=null};
 backdrop.querySelector('[data-crop-close]').onclick=()=>close(true);
 backdrop.querySelector('[data-crop-confirm]').onclick=()=>canvas.toBlob(blob=>{if(!blob){say('Não foi possível preparar a foto.',true);return}close(false);onConfirm(new File([blob],'foto-perfil.jpg',{type:'image/jpeg'}))},'image/jpeg',.9);
}

function brokerProfilePage(){
 if(state.brokerProfileLoading)return '<div class="heading"><div><small class="kicker">SUA CONTA</small><h1>Meu perfil</h1></div></div><section class="panel broker-profile-panel" aria-busy="true" aria-label="Carregando seu perfil"><div class="skeleton-profile"><div class="skeleton skeleton-avatar"></div><div class="skeleton skeleton-line skeleton-line-wide"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-field"></div><div class="skeleton skeleton-field"></div></div></section>';
 const p=state.brokerProfile||{},meta=state.user?.user_metadata||{},minimum=p.access_level==='minimo';
 const avatarSrc=state._brokerPhotoPreviewURL||p.photo_url;
 const avatar=avatarSrc?'<img class="broker-profile-preview" src="'+safe(avatarSrc)+'" alt="Foto do perfil" loading="eager" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="broker-profile-placeholder" hidden>'+safe(initials(state.user))+'</span>':'<span class="broker-profile-placeholder">'+safe(initials(state.user))+'</span>';
 const docUrl=safeHttpUrl(p.creci_document_url);
 const pendingDoc=state._brokerDocFile||null;
 const docPreviewUrl=pendingDoc?state._brokerDocPreviewURL:docUrl;
 const docIsPdf=pendingDoc?/pdf/i.test(pendingDoc.type)||/\.pdf$/i.test(pendingDoc.name):/\.pdf($|\?)/i.test(docUrl||'');
 const docPreview=docPreviewUrl?'<div class="broker-doc-preview" data-broker-doc-preview>'+(docIsPdf?'<iframe src="'+safe(docPreviewUrl)+'#toolbar=0&navpanes=0" title="Prévia do documento CRECI"></iframe>':'<img src="'+safe(docPreviewUrl)+'" alt="Prévia do documento CRECI" loading="lazy" decoding="async">')+'<small>'+(pendingDoc?safe(pendingDoc.name)+' · '+(pendingDoc.size/1048576).toFixed(2).replace('.',',')+' MB — toque em Salvar perfil para enviar':'Documento cadastrado ✓')+'</small></div>':'<div class="broker-doc-preview broker-doc-preview-empty" data-broker-doc-preview><span>📄</span><small>Nenhum documento ainda</small></div>';
 const docStatus=docUrl&&!pendingDoc?'<a class="broker-document-current" href="'+safe(docUrl)+'" target="_blank" rel="noopener noreferrer">Abrir documento cadastrado ↗</a>':'';
 const whatsappField=minimum?'':'<label>WhatsApp para reservas<input name="whatsapp" type="tel" inputmode="tel" maxlength="24" value="'+safe(p.whatsapp||'')+'" placeholder="(12) 98888-8888" required></label>';
 const instagramFields=minimum?'':'<label>Instagram (@ do corretor)<input name="instagram_handle" maxlength="60" value="'+safe(p.instagram_handle||'')+'" placeholder="Ex.: andrebronca.imoveis"></label><label>Link do Instagram<input name="instagram_url" type="url" maxlength="300" value="'+safe(p.instagram_url||'')+'" placeholder="https://instagram.com/seuusuario"></label>';
 const documentFields=minimum?'':'<div class="broker-doc-field"><span class="broker-doc-label">Documento profissional CRECI</span><div class="broker-doc-row"><button type="button" class="btn secondary" id="broker-doc-btn">'+(docUrl?'Substituir documento':'Enviar documento (PDF)')+'</button><span class="broker-doc-name" id="broker-doc-name">'+(pendingDoc?safe(pendingDoc.name):docUrl?'Documento cadastrado ✓':'Nenhum documento enviado ainda')+'</span></div><input id="broker-creci-document" name="creci_document" type="file" accept="application/pdf,.pdf,image/jpeg,image/png,image/webp" class="visually-hidden-file" tabindex="-1" aria-hidden="true"><small class="field-help">PDF, JPG, PNG ou WebP, até 5 MB.</small>'+docPreview+'</div>'+docStatus+(docUrl?'<label class="broker-remove-document"><input type="checkbox" name="remove_creci_document"> Remover documento cadastrado</label>':'');
 return '<div class="heading"><div><small class="kicker">SUA CONTA</small><h1>Meu perfil</h1></div></div>'+
 '<section class="panel broker-profile-panel"><form id="broker-profile-form" class="form">'+
 '<div class="broker-profile-photo-wrap"><button type="button" class="broker-profile-avatar-btn" id="broker-photo-btn" aria-label="Editar foto de perfil"><span class="broker-profile-avatar" data-broker-photo-preview>'+avatar+'</span><span class="broker-photo-camera" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg><b>+</b></span></button><small class="field-help">JPG, PNG ou WebP, até 5 MB.</small></div>'+
 '<label>Nome público<input name="display_name" maxlength="100" value="'+safe(p.display_name||meta.full_name||meta.name||'')+'" required></label>'+
 '<label>CRECI<input name="creci" maxlength="30" value="'+safe(p.creci||'')+'" placeholder="Ex.: 327982-F"></label>'+
 whatsappField+instagramFields+
 '<input id="broker-profile-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" class="visually-hidden-file" tabindex="-1" aria-hidden="true">'+
 documentFields+
 '<button class="btn primary" type="submit">Salvar perfil</button></form></section>';
}
function brokerProfileDefaults(){
 const meta=state.user?.user_metadata||{},email=String(state.user?.email||'').toLowerCase();
 const raw=String(meta.full_name||meta.name||email.split('@')[0]||'Corretor').trim();
 if(email==='ericabronca@gmail.com')return {display_name:'Érica Bronca',whatsapp:'5512981235534',creci:'199167-F',photo_url:null,creci_document_url:null,is_active:true,access_level:'maximo',can_view_owner_data:true};
 if(['andrebronca@gmail.com','andrebronca60@gmail.com'].includes(email))return {display_name:'André Bronca',whatsapp:'5512988806488',creci:'327982-F',photo_url:null,creci_document_url:null,is_active:true,access_level:'maximo',can_view_owner_data:true};
 return {display_name:raw,whatsapp:'',creci:'',photo_url:null,creci_document_url:null,is_active:true,access_level:'maximo',can_view_owner_data:true};
}
async function syncAndreProfile(){
 const email=String(state.user?.email||'').toLowerCase();
 if(!['andrebronca@gmail.com','andrebronca60@gmail.com'].includes(email))return null;
 try{
  const session=await db.auth.getSession(),token=session.data.session?.access_token;
  if(!token)return null;
  const response=await fetch('/api/team-users?action=sync-andre-profile',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}'});
  const result=await response.json().catch(()=>({}));
  return response.ok?result.profile||null:null;
 }catch{return null}
}
async function openBrokerProfile(){
  if(!isOnline()){state.page='perfil';page();say('Sem internet — mostrando seu perfil salvo neste aparelho. Salvar perfil, foto ou documento precisa de conexão.',true);return;}
  state.page='perfil';state.brokerProfileLoading=true;page();uxProgressStart();
  try{
   let {data,error}=await db.from('mare_broker_profiles').select('display_name,whatsapp,creci,photo_url,creci_document_url,instagram_handle,instagram_url,is_active,access_level,can_view_owner_data').eq('user_id',state.user.id).maybeSingle();
   if(error&&/instagram/i.test(error.message||'')){const retry=await db.from('mare_broker_profiles').select('display_name,whatsapp,creci,photo_url,creci_document_url,is_active,access_level,can_view_owner_data').eq('user_id',state.user.id).maybeSingle();data=retry.data;error=retry.error}
   if(error)throw error;
   const defaults=brokerProfileDefaults();
   state.brokerProfile={...defaults,...(data||{})};
   const synced=await syncAndreProfile();
   if(synced)state.brokerProfile={...state.brokerProfile,...synced,photo_url:synced.photo_url||state.brokerProfile.photo_url||null};
   for(const key of ['display_name','whatsapp','creci','photo_url','creci_document_url'])if(!state.brokerProfile[key])state.brokerProfile[key]=defaults[key];
   const metaIg=state.user?.user_metadata||{};
   if(!state.brokerProfile.instagram_handle&&metaIg.instagram_handle)state.brokerProfile.instagram_handle=metaIg.instagram_handle;
   if(!state.brokerProfile.instagram_url&&metaIg.instagram_url)state.brokerProfile.instagram_url=metaIg.instagram_url;
   refreshProfileNavAvatar();
  }catch(error){
   say(/mare_broker_profiles|schema cache|does not exist/i.test(error.message||'')?'O perfil individual ainda precisa da migration no Supabase.':'Não foi possível carregar seu perfil: '+error.message,true);
   state.brokerProfile=state.brokerProfile||brokerProfileDefaults();
  }
  state.brokerProfileLoading=false;uxProgressStop();page();
}

const scrollMemory={};
let scrollMemoryTick=false;
window.addEventListener('scroll',()=>{if(scrollMemoryTick)return;scrollMemoryTick=true;requestAnimationFrame(()=>{scrollMemoryTick=false;if(state.user&&document.querySelector('#content')&&!document.querySelector('.backdrop,.crop-backdrop,.room-backdrop'))scrollMemory[state.page]=window.scrollY})},{passive:true});

function page(){uxCloseCardMenus();const c=document.querySelector('#content');if(!c)return;
 if(isMinimumBroker()&&!['imoveis','precos-datas','perfil'].includes(state.page))state.page='imoveis';
 if(brokerAccessLevel()==='intermediario'&&!['imoveis','precos-datas','perfil'].includes(state.page))state.page='imoveis';
 if(!canViewCalendar()&&state.page==='precos-datas')state.page='imoveis';
 if(!canViewOwnerData()&&state.page==='proprietarios')state.page='imoveis';
 if(!isAdmin()&&state.page==='equipe')state.page='imoveis';
 if(brokerAccessLevel()!=='maximo'&&['revisar','importar'].includes(state.page))state.page='imoveis';const hadSkeletonBefore=!!c.querySelector('[data-skel]');const keepScroll=state._lastPage===state.page,scrollY=keepScroll?window.scrollY:(scrollMemory[state.page]||0);const draft=state.filterDraft;
if(state.page==='precos'||state.page==='disponibilidade')state.page='precos-datas';
if(state.page==='perfil')c.innerHTML=settingsSectionPage();
if(state.page==='precos-datas')c.innerHTML=pricesAndDatesPage();
else if(state.page==='sensivel'&&isAdmin())c.innerHTML=sensitivePage();
else if(state.page==='acessos'){c.innerHTML=analyticsPage();if(analyticsState.refreshOnEnter){analyticsState.refreshOnEnter=false;loadAnalytics(true);}else if(!analyticsState.loaded&&!analyticsState.loading&&!analyticsState.error)loadAnalytics();}
else if(state.page==='imoveis'){if(state.loadError&&!state.homes.length){c.innerHTML=loadErrorHtml()}else if(state.loading&&!state.homes.length){c.innerHTML=loadingHtml()}else c.innerHTML=`<div class="heading imoveis-heading"><div><small class="kicker">CATÁLOGO</small><h1>Imóveis</h1></div></div><div class="toolbar"><div class="search-box"><input id="search" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" aria-label="Buscar imóveis" placeholder="Buscar por nome, apelido ou bairro…" value="${safe(state.searchDraft)}"><button type="button" class="search-go" id="apply-search-lupa" aria-label="Aplicar filtros"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/></svg></button></div><div class="view-switch" aria-label="Modo de visualização"><button type="button" data-view-mode="list" class="${state.viewMode==='list'?'active':''}" aria-pressed="${state.viewMode==='list'}">☷ Lista</button><button type="button" data-view-mode="grid" class="${state.viewMode==='grid'?'active':''}" aria-pressed="${state.viewMode==='grid'}">▦ Grade</button></div></div><div class="status-filter" role="group" aria-label="Filtrar por situação"><button type="button" data-status-filter="todos" aria-pressed="${state.statusFilter==='todos'}">Todos</button><button type="button" data-status-filter="disponivel" aria-pressed="${state.statusFilter==='disponivel'}">Disponíveis</button><button type="button" data-status-filter="reservado" aria-pressed="${state.statusFilter==='reservado'}">Reservados</button><button type="button" data-status-filter="arquivado" aria-pressed="${state.statusFilter==='arquivado'}">Arquivados</button></div><details class="rental-filter-panel" ${state.filterPanelOpen?'open':''}><summary><span>⌕ Filtros de hospedagem</span><small>Combine localização, capacidade, quartos e comodidades</small></summary><div class="filter-panel-head"><b>Filtros</b><button type="button" class="link-btn" id="clear-filters">Limpar filtros</button></div><div class="rental-filter-grid"><label>Check-in<input type="date" data-filter="startDate" value="${safe(draft.startDate)}"></label><label>Check-out<input type="date" data-filter="endDate" value="${safe(draft.endDate)}"></label><label>Hóspedes<select data-filter="guests"><option value="">Qualquer</option>${[2,4,6,8,10,12,15,20].map(n=>'<option value="'+n+'" '+(draft.guests===String(n)?'selected':'')+'>'+n+'+ hóspedes</option>').join('')}</select></label><label>Dormitórios<select data-filter="bedrooms"><option value="">Qualquer</option>${[1,2,3,4,5,6].map(n=>'<option value="'+n+'" '+(draft.bedrooms===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><label>Suítes<select data-filter="suites"><option value="">Qualquer</option>${[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(draft.suites===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><label>Banheiros<select data-filter="bathrooms"><option value="">Qualquer</option>${[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(draft.bathrooms===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><div class="distance-chips"><span>Distância da praia</span><div role="group" aria-label="Distância da praia">${[['','Qualquer'],['0','Pé na areia'],['100','Até 100 m'],['300','Até 300 m'],['1000','Até 1 km']].map(([v,l])=>'<button type="button" data-distance-chip="'+v+'" aria-pressed="'+String(draft.distance===v)+'" class="'+(draft.distance===v?'chip-active':'')+'">'+l+'</button>').join('')}</div></div><div class="price-filter-block"><div class="price-filter-title"><b>Orçamento total da hospedagem</b><small>O valor total considera a diária de cada dia no período escolhido.</small></div><label>Faixa de preço<select data-price-range>${[['','Qualquer valor'],['-5000','Até R$ 5.000'],['5000-10000','R$ 5.000 a R$ 10.000'],['10000-25000','R$ 10.000 a R$ 25.000'],['25000-50000','R$ 25.000 a R$ 50.000'],['50000-','Acima de R$ 50.000']].map(([v,l])=>'<option value="'+v+'" '+(priceRangeKey(draft.minPrice,draft.maxPrice)===v?'selected':'')+'>'+l+'</option>').join('')}</select></label><p class="filter-price-note">Sem datas, o valor não esconde nenhum imóvel.</p></div><label>Bairro / região<select data-filter="bairro"><option value="">Todos os bairros</option>${[...new Set(state.homes.map(p=>String(p.bairro||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(v=>'<option value="'+safe(v)+'" '+(draft.bairro===v?'selected':'')+'>'+safe(v)+'</option>').join('')}</select></label><label>Tipo de imóvel<select data-filter="type"><option value="">Todos os tipos</option>${['Casa','Apartamento','Cobertura','Condomínio','Flat','Chalé'].map(v=>'<option '+(draft.type===v?'selected':'')+'>'+v+'</option>').join('')}</select></label></div><div class="filter-amenities"><b>O que não pode faltar?</b><div>${['Piscina','Piscina privativa','Ar-condicionado','Wi-Fi','Churrasqueira','Área gourmet','Pé na areia','Vista para o mar','Serviço de praia','Pet friendly','Vaga de garagem','Cozinha equipada','Máquina de lavar','Varanda','Sala de jogos','Berço infantil','Jacuzzi','Condomínio fechado'].map(v=>'<label><input type="checkbox" data-filter-amenity="'+safe(v)+'" '+(draft.amenities.includes(v)?'checked':'')+'> '+safe(v)+'</label>').join('')}</div></div><div class="filter-footer"><span>${draft.amenities.length+(draft.guests?1:0)+(draft.bedrooms?1:0)+(draft.suites?1:0)+(draft.bathrooms?1:0)+(draft.distance!==''?1:0)+(draft.type?1:0)+(draft.startDate?1:0)+(draft.endDate?1:0)+(draft.priceType?1:0)+((draft.minPrice!==''||draft.maxPrice!=='')?1:0)} critérios ativos</span><button type="button" class="btn primary" id="apply-search-panel">Aplicar filtros</button></div></details>${homeSortBarHtml()}${cards(state.homes.filter(p=>{
 const d=p.detalhes||{},f=state.filters,amenities=homeAmenitySet(p);
 const haystack=[p.titulo,p.apelido_privado,p.bairro,p.cidade,p.proprietario,p.descricao,JSON.stringify(d),...(Array.isArray(p.comodidades)?p.comodidades:[]),...(Array.isArray(p.camas)?p.camas:[])].join(' ');
 const matchesText=!state.query||normalizeSearchText(haystack).includes(normalizeSearchText(state.query));
 const numericMatch=(actual,minimum)=>minimum===''||Number(actual??0)>=Number(minimum);
 const locationMatch=!f.bairro||normalizeSearchText(p.bairro)===normalizeSearchText(f.bairro);
 const typeMatch=!f.type||normalizeSearchText(d.tipo_imovel)===normalizeSearchText(f.type);
 const distanceMatch=f.distance===''||p.distancia_praia===null||p.distancia_praia===undefined||(f.distance==='0'?Number(p.distancia_praia)===0:Number(p.distancia_praia)<=Number(f.distance));
 const amenitiesMatch=f.amenities.every(item=>amenities.has(normalizeSearchText(item)));
 const st=isMinimumBroker()?null:homeStatus(p);
 const statusMatch=state.statusFilter==='todos'?p.ativo!==false:state.statusFilter==='arquivado'?p.ativo===false:(st?st.key===state.statusFilter:true);
 return matchesText&&numericMatch(p.capacidade,f.guests)&&numericMatch(p.dormitorios,f.bedrooms)&&numericMatch(p.suites,f.suites)&&numericMatch(d.banheiros??p.banheiros,f.bathrooms)&&locationMatch&&typeMatch&&distanceMatch&&amenitiesMatch&&priceMatches(p,f)&&statusMatch;
}).sort(distanceSort))}${isAdmin()?'<button type="button" class="fab fab-new" data-new-home aria-label="Novo imóvel">＋</button>':''}<button type="button" class="fab fab-filters" id="open-filters" aria-label="Abrir filtros"><span class="fab-filters-glyphs" aria-hidden="true"><span class="glyph-search">⌕</span><span class="glyph-close">×</span></span><span class="fab-filters-label">Filtros</span></button>`;}
if(state.page==='ofertas')c.innerHTML=`<div class="heading"><div><small class="kicker">ATENDIMENTO AO CLIENTE</small><h1>Monte uma oferta.</h1><p>Informe as datas, selecione imóveis e gere uma mensagem pronta para revisar e copiar.</p></div></div><div class="two-col"><section class="panel"><h2>O que o cliente procura?</h2><form id="offer" class="form"><label>Nome do cliente (opcional)</label><input name="cliente" placeholder="Nome do cliente"><div class="row"><div><label>Entrada</label><input name="inicio" type="date" required></div><div><label>Saída</label><input name="fim" type="date" required></div></div><label>Quantidade de hóspedes</label><input name="hospedes" type="number" min="1" value="2" required><label>Escolha os imóveis</label><div class="choices">${state.homes.filter(p=>p.ativo!==false).map(p=>`<label class="choice"><input type="checkbox" name="home" value="${p.id}"><span><b>${safe(p.titulo)}</b><small>${p.capacidade||0} hóspedes</small></span></label>`).join('')}</div><button class="btn primary full">Gerar mensagem →</button></form></section><section class="panel"><small class="kicker">PRÉVIA DA MENSAGEM</small><h2>Pronta para revisar.</h2><textarea id="message" rows="17" placeholder="Sua mensagem aparecerá aqui…" readonly>${safe(state.message)}</textarea><button id="copy" class="btn secondary full" ${state.message?'':'disabled'}>Copiar mensagem</button><button id="save-offer" class="btn primary full" disabled>Salvar oferta</button></section></div>`;
if(state.page==='importar')c.innerHTML=`<div class="heading"><div><small class="kicker">IMPORTAÇÃO DE ANÚNCIOS</small><h1>Traga os dados para cá.</h1><p>Cole o texto do anúncio ou informe um link. Você revisa tudo antes de cadastrar.</p></div></div><div class="two-col"><section class="panel"><h2>Origem do anúncio</h2><div class="tabs"><button data-mode="url" class="${state.mode==='url'?'selected':''}">Link do anúncio</button><button data-mode="texto" class="${state.mode==='texto'?'selected':''}">Colar texto (alternativa)</button></div><form id="import" class="form">${state.mode==='url'?'<label>Link do anúncio</label><input name="url" type="url" placeholder="Cole um link do TemporadaLivre, CasaTemporada ou Airbnb" required><p class="field-help">Compatível com TemporadaLivre, CasaTemporada e Airbnb. O BancoImob tentará buscar título, descrição, características e fotos automaticamente.</p>':'<label>Texto do anúncio</label><textarea name="texto" rows="10" placeholder="Cole aqui o título, descrição e informações do anúncio que você copiou do site."></textarea><p class="field-help">Use esta alternativa apenas se o site bloquear a leitura automática do link.</p>'}<button class="btn primary full">Preparar prévia →</button></form></section><section class="panel"><small class="kicker">REVISÃO</small><h2>Confira antes de salvar.</h2><div id="draft">Ainda não há dados para revisar.</div></section></div><div class="notice"><b>Importação responsável</b><p>O leitor tenta buscar título e descrição do anúncio. Se o site bloquear a leitura, use “Colar texto”. Revise os dados antes de cadastrar.</p></div>`;
if(state.page==='proprietarios')c.innerHTML=ownersPage();
if(state.page==='revisar')c.innerHTML=reviewPage();
if(state.page==='equipe'&&isAdmin())c.innerHTML='<div class="heading"><div><small class="kicker">ADM · GESTÃO DE ACESSOS</small><h1>Contas e permissões</h1><p>Defina o nível e os anúncios que cada corretor pode acessar.</p></div></div><button type="button" class="fab fab-new" data-team-add aria-label="Adicionar corretor">＋</button><div class="backdrop" id="teamCreateModal" hidden><section class="modal" role="dialog" aria-modal="true" aria-labelledby="teamCreateTitle"><div class="modal-head"><div><small class="kicker">NOVA CONTA</small><h2 id="teamCreateTitle">Adicionar corretor</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><form id="team-create" class="form"><div><label>Nome</label><input name="name" placeholder="Nome da pessoa" required></div><div><label>E-mail</label><input name="email" type="email" placeholder="pessoa@email.com" required></div><div><label>Senha inicial</label><input name="password" type="password" minlength="10" placeholder="Mínimo de 10 caracteres" required></div><label>Nível de acesso<select name="access_level"><option value="minimo" selected>• Mínimo</option><option value="intermediario">•• Médio</option><option value="maximo">••• Máximo</option></select></label><p class="field-help">Mínimo: selecione os anúncios autorizados. Médio e máximo: acesso a todos os anúncios.</p><details class="team-home-access"><summary>Anúncios autorizados (obrigatório só para o mínimo)</summary>${teamHomeChoicesHtml([])}</details><button class="btn primary">Criar conta</button></form></section></div><section class="panel team-panel"><h2>Pessoas da equipe</h2><div id="team-list"><div class="skeleton-list" aria-busy="true" aria-label="Carregando equipe"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></div></div></section>';
wire();window.scrollTo(0,scrollY);if(hadSkeletonBefore&&!c.querySelector('[data-skel]')){c.classList.remove('skel-crossfade');void c.offsetWidth;c.classList.add('skel-crossfade')}if(!keepScroll&&state._lastPage){c.classList.remove('ux-page-enter');void c.offsetWidth;c.classList.add('ux-page-enter')}state._lastPage=state.page;}
/* Campos principais que faltam num imóvel (critério da Revisão rápida).
 * Suítes = 0 + já revisado (há registro em mare_review_dismissals) =
 * sem suítes, OK — não é dado faltando. Nunca revisado é sinalizado. */
function reviewMissing(p,dismissed){
 const d=p.detalhes||{},media=state.photos.filter(x=>x.imovel_id===p.id);
 const missing=[];if(!p.proprietario)missing.push('Proprietário');if(!p.capacidade)missing.push('Hóspedes');if(!p.dormitorios)missing.push('Dormitórios');if(!p.suites&&!(p.suites===0&&dismissed.has(p.id)))missing.push('Suítes');if(p.distancia_praia==null)missing.push('Distância do mar');if(!p.descricao)missing.push('Descrição');if(!media.length)missing.push('Fotos');if(!d.banheiros)missing.push('Banheiros');if(!d.tipo_imovel)missing.push('Tipo de imóvel');
 return missing;
}
/* Dispensado continua fora da fila enquanto o cadastro não for
 * atualizado DEPOIS da dispensa (comparação tolerante a precisão de
 * timestamp e a updated_at nulo — igualdade exata fazia imóvel
 * dispensado voltar). */
function reviewDismissedCurrent(p,dismissed){
 if(!dismissed.has(p.id))return false;
 const u=new Date(p.updated_at).getTime(),d=new Date(dismissed.get(p.id)).getTime();
 if(Number.isNaN(u))return true;
 if(Number.isNaN(d))return false;
 return u<=d;
}
function reviewPage(){
 if(state.loading&&!state.homes.length)return '<div class="heading review-heading"><div><small class="kicker">REVISÃO RÁPIDA</small><h1>Revise seus imóveis</h1></div></div>'+skeletonHtml('Carregando revisão rápida','review',1);
 const dismissed=new Map(state.reviewDismissals.map(x=>[x.imovel_id,x.dismissed_updated_at]));
 /* Só imóvel INCOMPLETO entra na fila: imóvel 100% cadastrado não
  * aparece (antes a fila era todo imóvel ativo nunca dispensado, e
  * qualquer updated_at novo re-enfileirava até os completos). */
 const queue=state.homes.filter(p=>p.ativo!==false&&reviewMissing(p,dismissed).length&&!reviewDismissedCurrent(p,dismissed));
 if(!queue.length)return '<div class="heading"><div><small class="kicker">REVISÃO RÁPIDA</small><h1>Fila zerada</h1><p>Não há imóveis incompletos pendentes. Imóvel 100% cadastrado não entra na fila.</p></div></div><section class="review-empty">Tudo em dia. <span>Só volta para cá imóvel incompleto que for atualizado depois de dispensado.</span></section>';
 const p=queue[0],photos=state.photos.filter(x=>x.imovel_id===p.id&&!mediaIsVideo(x)).sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0)),videos=state.photos.filter(x=>x.imovel_id===p.id&&mediaIsYouTube(x));
 const d=p.detalhes||{},amenities=Array.isArray(p.comodidades)?p.comodidades:[];
 const missing=reviewMissing(p,dismissed);
 const gallery=photos.length?'<div class="review-gallery-track">'+photos.map((x,i)=>'<img src="'+safe(x.url)+'" alt="Foto '+(i+1)+'" loading="'+(i===0?'eager':'lazy')+'" decoding="async">').join('')+'</div>':videos.length?'<div class="review-gallery-track">'+videos.map(v=>{const poster=mediaPosterUrl(v);return poster?'<span class="review-video-thumb"><img src="'+safe(poster)+'" alt="Capa do vídeo do imóvel" loading="lazy" decoding="async"><span class="video-play">▶</span></span>':'<div class="review-no-photo">▶ Vídeo do imóvel</div>'}).join('')+'</div>':'<div class="review-no-photo">Sem fotos cadastradas</div>';
 const pencilSvg='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',trashSvg='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>';
 return '<div class="heading review-heading"><div><small class="kicker">REVISÃO RÁPIDA · '+queue.length+' NA FILA</small><h1>Revise seus imóveis</h1></div><span class="review-counter">'+queue.length+' restantes</span></div><div class="review-swipe-wrap"><div class="review-swipe-bg review-swipe-bg-dismiss" aria-hidden="true">'+trashSvg+'<span>Dispensar</span></div>'+(isAdmin()?'<div class="review-swipe-bg review-swipe-bg-edit" aria-hidden="true">'+pencilSvg+'<span>Editar</span></div>':'<div class="review-swipe-bg review-swipe-bg-dismiss-right" aria-hidden="true">'+trashSvg+'<span>Dispensar</span></div>')+'<article class="review-card" data-review-swipe="'+p.id+'"><div class="review-gallery-wrap">'+gallery+'<span class="review-photo-count">'+photos.length+' fotos'+(videos.length?' · '+videos.length+(videos.length===1?' vídeo':' vídeos'):'')+'</span></div><div class="review-card-content"><div class="review-title-row"><div><small class="kicker">'+safe(p.bairro||'Bairro não informado')+'</small><h2>'+safe(p.titulo||'Imóvel sem título')+'</h2><p class="review-private">'+safe(p.apelido_privado||'Sem apelido privado')+'</p></div><span class="review-capacity">♙ '+(p.capacidade||'—')+' hóspedes</span></div><div class="review-facts"><span>'+ (p.dormitorios??'—')+' dormitórios</span><span>'+ (p.suites??'—')+' suítes</span><span>'+ (d.banheiros||'—')+' banheiros</span><span>'+ (d.vagas||'—')+' vagas</span><span>'+ (d.area_m2?d.area_m2+' m²':'Área não informada')+'</span><span>'+(p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m do mar':'Distância não informada')+'</span></div><div class="review-owner"><b>Proprietário:</b> '+safe(p.proprietario||'Não informado')+'</div><div class="review-amenities">'+amenities.map(x=>'<span>'+safe(x)+'</span>').join('')+'</div>'+(p.descricao?'<p class="review-description">'+safe(p.descricao)+'</p>':'')+'<div class="review-missing"><b>Informações que faltam</b><div>'+(missing.length?missing.map(x=>'<span>'+safe(x)+'</span>').join(''):'<span class="complete">Cadastro preenchido nos campos principais</span>')+'</div></div><div class="review-actions"><button class="btn secondary" data-review-dismiss="'+p.id+'">↶ Dispensar</button>'+(isAdmin()?'<button class="btn primary" data-review-edit="'+p.id+'">Revisar / editar</button>':'')+'</div><small class="review-hint">Dispensar não exclui o imóvel. Ele só volta à fila se continuar incompleto e o cadastro for atualizado.</small></div></article></div>';
}
function dismissReview(id){
 const p=state.homes.find(x=>x.id===id);if(!p)return;
 db.from('mare_review_dismissals').upsert({user_id:state.user.id,imovel_id:id,dismissed_updated_at:p.updated_at},{onConflict:'user_id,imovel_id'}).then(({error})=>{if(error){say('Não foi possível dispensar: '+error.message,true);return}state.reviewDismissals=state.reviewDismissals.filter(x=>x.imovel_id!==id);state.reviewDismissals.push({imovel_id:id,dismissed_updated_at:p.updated_at});page();sayUndo('Imóvel dispensado da revisão.',async()=>{const r=await db.from('mare_review_dismissals').delete().eq('user_id',state.user.id).eq('imovel_id',id);if(r.error){say('Não foi possível desfazer: '+r.error.message,true);return}state.reviewDismissals=state.reviewDismissals.filter(x=>x.imovel_id!==id);page();say('Dispensa desfeita. O imóvel voltou para a fila.');});});
}
async function teamApi(method,body){
 const session=await db.auth.getSession(),token=session.data.session?.access_token;
 if(!token)throw new Error('Sua sessão expirou. Entre novamente.');
 const response=await fetch('/api/team-users',{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},...(body?{body:JSON.stringify(body)}:{})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.error||'Não foi possível concluir a operação.');
 return result;
}
async function uploadAdminTeamFile(userId,file,kind){
 const extensions={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'},ext=extensions[file.type];
 if(!ext)throw new Error('Formato de arquivo não permitido.');
 const signed=await teamApi('PATCH',{action:'upload-token',userId,kind,contentType:file.type,extension:ext});
 const upload=await db.storage.from('broker-profiles').uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type});
 if(upload.error)throw upload.error;
 return db.storage.from('broker-profiles').getPublicUrl(signed.path).data.publicUrl;
}
function teamHomeChoicesHtml(selectedIds = []) {
  const selected = new Set(Array.isArray(selectedIds) ? selectedIds : []);
  const homes = (state.homes || []).filter(home => home && home.id && home.ativo !== false);
  if (!homes.length) return '<p class="field-help">Nenhum anúncio ativo disponível.</p>';
  return '<button type="button" class="team-home-select-all" data-select-all-home-access>Selecionar todos os anúncios</button><div class="team-home-choices">' + homes.map(home => {
    const label = home.apelido_privado || home.titulo || 'Imóvel';
    return '<label class="team-home-choice"><input type="checkbox" name="allowed_home_ids" value="' + safe(home.id) + '"' + (selected.has(home.id) ? ' checked' : '') + '><span>' + safe(label) + '</span></label>';
  }).join('') + '</div>';
}
function openTeamEditModal(user){
 if(!isAdmin()||!user||user.role==='Administrador')return;
 const p=user.profile||{},name=p.display_name||user.name||'';
 const photoHtml=p.photo_url?'<img class="team-edit-avatar" src="'+safe(p.photo_url)+'" alt="" loading="lazy" decoding="async">':'<span class="team-edit-avatar team-edit-avatar-empty">'+safe(String(name||'?').trim().charAt(0).toUpperCase())+'</span>';
 const overlay=document.createElement('div');overlay.className='backdrop';overlay.id='team-edit-modal';
 overlay.innerHTML='<section class="modal team-edit-modal" role="dialog" aria-modal="true" aria-labelledby="team-edit-title"><header class="modal-head"><div><small class="kicker">GESTÃO DA EQUIPE</small><h2 id="team-edit-title">Editar corretor</h2><p>'+safe(user.email)+'</p></div><button type="button" class="icon-btn" data-team-modal-close data-close aria-label="Fechar">×</button></header><form id="team-edit-form" class="form"><div class="team-edit-photo" data-team-photo-preview>'+photoHtml+'</div><label>Foto do corretor<input name="photo" id="team-edit-photo" type="file" accept="image/jpeg,image/png,image/webp"><small class="field-help">JPG, PNG ou WebP, até 5 MB. O recorte será confirmado antes de enviar.</small></label><label>Nome público<input name="name" maxlength="100" value="'+safe(name)+'" required></label><label>WhatsApp<input name="whatsapp" type="tel" inputmode="tel" maxlength="24" value="'+safe(p.whatsapp||'')+'"></label><label>CRECI<input name="creci" maxlength="30" value="'+safe(p.creci||'')+'"></label><label>Nível de acesso<select name="access_level"><option value="minimo" '+((p.access_level||'maximo')==='minimo'?'selected':'')+'>• Mínimo</option><option value="intermediario" '+(p.access_level==='intermediario'?'selected':'')+'>•• Intermediário</option><option value="maximo" '+((p.access_level||'maximo')==='maximo'?'selected':'')+'>••• Máximo</option></select></label><p class="field-help">Dados internos (proprietário, apelido e preços) são liberados automaticamente apenas no nível máximo.</p><details class="team-home-access" open><summary>Anúncios autorizados</summary>'+teamHomeChoicesHtml(p.allowed_home_ids||[])+'</details><label>Documento profissional CRECI<input name="document" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"><small class="field-help">'+(p.creci_document_url?'<a href="'+safe(safeHttpUrl(p.creci_document_url))+'" target="_blank" rel="noopener noreferrer">Abrir documento atual ↗</a> · ':'')+'PDF, JPG, PNG ou WebP, até 5 MB.</small></label><label>Nova senha (opcional)<input name="password" type="password" minlength="10" maxlength="128" autocomplete="new-password" placeholder="Deixe em branco para manter a atual"><small class="field-help">Mínimo de 10 caracteres.</small></label><label class="team-active-toggle"><input name="active" type="checkbox" '+(user.active!==false?'checked':'')+'> Conta ativa — permite entrar no BancoImob</label><div class="team-edit-actions"><button type="button" class="btn secondary" data-team-modal-close data-close>Cancelar</button><button type="submit" class="btn primary">Salvar alterações</button></div><p class="field-help" id="team-edit-feedback">Desativar a conta não exclui o perfil, os imóveis nem o histórico de acessos.</p></form></section>';
 document.body.append(overlay);
 let croppedPhoto=null,previewUrl='';
 const form=overlay.querySelector('#team-edit-form'),photoInput=overlay.querySelector('#team-edit-photo'),docInput=form.elements.document,preview=overlay.querySelector('[data-team-photo-preview]');
 const close=()=>{uxClose(overlay,()=>{if(previewUrl)URL.revokeObjectURL(previewUrl)})};
 overlay.querySelectorAll('[data-team-modal-close]').forEach(button=>button.onclick=close);
 overlay.onclick=e=>{if(e.target===overlay)close()};
 photoInput.onchange=()=>{
  const file=photoInput.files?.[0];if(!file)return;
  if(!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>5*1024*1024){say('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.',true);photoInput.value='';return}
  openBrokerPhotoCropper(file,cropped=>{
   croppedPhoto=cropped;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(cropped);
   preview.innerHTML='<img class="team-edit-avatar" src="'+safe(previewUrl)+'" alt="Prévia da foto" loading="lazy" decoding="async">';
  },()=>{croppedPhoto=null;photoInput.value=''});
 };
 docInput.onchange=()=>{const file=docInput.files?.[0];if(file&&(!/^(application\/pdf|image\/(jpeg|png|webp))$/i.test(file.type)||file.size>5*1024*1024)){say('O documento deve ser PDF, JPG, PNG ou WebP de até 5 MB.',true);docInput.value=''}};
 form.onsubmit=async e=>{
  e.preventDefault();const data=new FormData(form),button=form.querySelector('button[type="submit"]'),feedback=form.querySelector('#team-edit-feedback');
  const display_name=String(data.get('name')||'').trim(),whatsapp=String(data.get('whatsapp')||'').replace(/\D/g,'').slice(0,15),creci=String(data.get('creci')||'').trim().slice(0,30),password=String(data.get('password')||''),accessLevel=String(data.get('access_level')||'maximo'),canViewOwnerData=data.get('can_view_owner_data')==='on',allowedHomeIds=data.getAll('allowed_home_ids').map(String);
  if(!display_name){say('Informe o nome público.',true);return}
  if(whatsapp&&(whatsapp.length<10||whatsapp.length>15)){say('Informe um WhatsApp válido com DDD.',true);return}
  if(password&&password.length<10){say('A nova senha precisa ter pelo menos 10 caracteres.',true);return}
  uxSetBusy(button,true,'Salvando…');feedback.textContent='Atualizando dados e arquivos…';uxUploadProgress(e.target,'Enviando arquivos do corretor…');
  try{
   let photo_url=p.photo_url||null,creci_document_url=p.creci_document_url||null;
   if(croppedPhoto)photo_url=await uploadAdminTeamFile(user.id,croppedPhoto,'photo');
   const documentFile=docInput.files?.[0];if(documentFile)creci_document_url=await uploadAdminTeamFile(user.id,documentFile,'document');
   await teamApi('PATCH',{action:'update',userId:user.id,name:display_name,whatsapp,creci,photo_url,creci_document_url,password,active:data.get('active')==='on',accessLevel,canViewOwnerData,allowedHomeIds});
   say('Dados do corretor atualizados.');close();loadTeam();
  }catch(error){feedback.textContent=error.message;say(error.message,true)}
  finally{uxUploadDone(form);if(button.isConnected){uxSetBusy(button,false)}}
 };
}
function loadTeam(){
 const host=document.querySelector('#team-list');if(!host)return;
 teamApi('GET').then(j=>{
  const users=(j.users||[]).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  const initialsFor=name=>String(name||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'?';
  const render=()=>{
   const input=host.querySelector('#team-search'),query=String(input?.value||'').trim().toLocaleLowerCase('pt-BR');
   const foldTeam=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');const filtered=users.filter(u=>foldTeam([u.name,u.email,u.role,u.profile?.display_name,u.profile?.whatsapp].join(' ')).includes(foldTeam(query)));
   const list=host.querySelector('#team-results');
   if(list)list.innerHTML=filtered.map(u=>{
    const p=u.profile||{},name=p.display_name||u.name||u.email,photo=p.photo_url?'<img src="'+safe(p.photo_url)+'" alt="" class="team-user-photo" loading="lazy" decoding="async">':'<span class="team-user-initials">'+safe(initialsFor(name))+'</span>';
    const level=p.access_level||'maximo',ready=Boolean(p.display_name&&p.photo_url&&(level==='minimo'?p.creci:p.whatsapp)),profileLine=ready?'Perfil configurado':'Perfil pendente · '+(!p.photo_url?'foto ':'')+(!p.display_name?'nome ':'')+(!p.creci?'CRECI ':'')+(level!=='minimo'&&!p.whatsapp?'WhatsApp':'');
    const status=u.active===false?'Desativado':'Ativo';
    const actions=u.role==='Administrador'?'':'<div class="team-user-actions"><button type="button" class="btn secondary" data-team-edit="'+safe(u.id)+'">Gerenciar</button>'+(u.active===false?'':'<button type="button" class="btn secondary" data-team-enter="'+safe(u.id)+'">Entrar na conta</button>')+'<button type="button" class="btn '+(u.active===false?'primary':'secondary')+'" data-team-toggle="'+safe(u.id)+'">'+(u.active===false?'Reativar':'Desativar')+'</button><button type="button" class="btn danger-outline" data-team-delete="'+safe(u.id)+'">Excluir conta</button></div>';
    return '<article class="team-user"><span class="team-level-badge" title="Nível de acesso">'+(level==='minimo'?'•':level==='intermediario'?'••':'•••')+'</span><div class="team-user-main"><div class="team-user-person">'+photo+'<div class="team-user-person-text"><b>'+safe(name)+'</b><span>'+safe(u.email)+'</span></div></div><span class="team-user-status '+(u.active===false?'inactive':'')+'">'+status+'</span><small>'+safe(profileLine)+' · Criado em '+(u.created_at?new Date(u.created_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'data indisponível')+' · '+(u.last_sign_in_at?'Último acesso '+new Date(u.last_sign_in_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Ainda não acessou')+(p.whatsapp?' · WhatsApp '+safe(p.whatsapp):'')+(p.creci?' · CRECI '+safe(p.creci):'')+(p.creci_document_url?' · Documento CRECI cadastrado':'')+' · '+(p.access_level==='minimo'?'Mínimo':p.access_level==='intermediario'?'Intermediário':'Máximo')+' · '+((p.allowed_home_ids||[]).length)+' anúncios autorizados'+(p.can_view_owner_data?' · Proprietário liberado':'')+'</small></div>'+actions+'</article>';
   }).join('')||(query?'<div class="empty"><b>Nenhuma pessoa com “'+safe(query)+'”</b><br><br><button type="button" class="btn secondary" id="team-search-clear">Limpar busca</button></div>':'<p>Nenhuma pessoa na equipe ainda.</p>');const teamClear=list&&list.querySelector('#team-search-clear');if(teamClear)teamClear.onclick=()=>{const i=host.querySelector('#team-search');if(i){i.value='';render();i.focus()}};
   const count=host.querySelector('#team-count');if(count)count.textContent=filtered.length+' de '+users.length+' pessoas';
  };
  host.innerHTML='<input id="team-search" type="search" placeholder="Buscar por nome, e-mail ou WhatsApp…" aria-label="Buscar equipe"><p id="team-count" class="field-help"></p><div id="team-results"></div>';
  host.querySelector('#team-search').addEventListener('input',render);
  host.onclick=async e=>{
   const edit=e.target.closest('[data-team-edit]');if(edit){const user=users.find(u=>u.id===edit.dataset.teamEdit);if(user)openTeamEditModal(user);return}
   const enter=e.target.closest('[data-team-enter]');if(enter){const user=users.find(u=>u.id===enter.dataset.teamEnter);if(user)enterTeamAccount(user,enter);return}
   const del=e.target.closest('[data-team-delete]');if(del){const user=users.find(u=>u.id===del.dataset.teamDelete);if(user)deleteTeamAccount(user,del);return}
   const toggle=e.target.closest('[data-team-toggle]');if(toggle){const user=users.find(u=>u.id===toggle.dataset.teamToggle);if(!user)return;const active=user.active===false;if(!active&&!confirm('Desativar esta conta? O acesso será interrompido, mas os imóveis e o histórico serão preservados.'))return;toggle.disabled=true;try{await teamApi('PATCH',{action:'update',userId:user.id,active});say(active?'Acesso reativado.':'Acesso desativado.');loadTeam()}catch(error){say(error.message,true);toggle.disabled=false}}
  };
  render();
 }).catch(e=>{host.textContent=e.message});
}
async function runDeleteHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(button){uxSetBusy(button,true,'Excluindo…');}
 const photoRows=state.photos.filter(photo=>photo.imovel_id===id);
 const storagePaths=photoRows.map(photo=>{try{const u=new URL(photo.url);const prefix='/storage/v1/object/public/mare-imoveis/';if(!u.pathname.includes(prefix))return '';return decodeURIComponent(u.pathname.split(prefix)[1]||'')}catch{return ''}}).filter(Boolean);
 const tasks=[
  ['vínculos de ofertas',()=>db.from('mare_oferta_imoveis').delete().eq('imovel_id',id)],
  ['fotos',()=>db.from('mare_fotos_imovel').delete().eq('imovel_id',id)],

  ['imóvel',()=>db.from('mare_imoveis').delete().eq('id',id)]
 ];
 for(const [label,run] of tasks){const result=await run();if(result.error){say('Não foi possível concluir a exclusão ('+label+'): '+result.error.message,true);if(button){uxSetBusy(button,false);button.textContent='Excluir'}return}}
 if(storagePaths.length){const storage=await db.storage.from('mare-imoveis').remove(storagePaths);if(storage.error)say('Imóvel excluído, mas algumas fotos antigas podem permanecer no armazenamento.',true)}
  say('Imóvel excluído.');await load();
}
async function deleteHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(!confirm('Excluir "'+p.titulo+'"? O imóvel, suas fotos e vínculos de ofertas serão removidos. Esta ação não pode ser desfeita.'))return;
 return runDeleteHome(id,button);
}
async function toggleHomeArchive(id,ativo,button,fromUndo=false){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 const applyLocal=()=>{p.ativo=ativo;if(!ativo){state.page='imoveis';state.sensitiveHomeId=null;}shell();};
 const queueIt=async()=>{
  await enqueueArchive(p,ativo);
  applyLocal();
  snapshotNow();
  await updatePendingCount();
  if(fromUndo)say((ativo?'Arquivamento desfeito':'Desarquivamento desfeito')+' (offline — sincroniza quando a conexão voltar).');
  else sayUndo((ativo?'Imóvel desarquivado':'Imóvel arquivado')+' (offline — sincroniza quando a conexão voltar).',()=>toggleHomeArchive(id,!ativo,null,true));
 };
 if(!isOnline()||!sessionValid){await queueIt();return;}
 if(button)uxSetBusy(button,true,ativo?'Desarquivando…':'Arquivando…');
 const result=await db.from('mare_imoveis').update({ativo}).eq('id',id);
 if(result.error){
  if(isNetworkError(result.error)){await queueIt();return;}
  say('Não foi possível '+(ativo?'desarquivar':'arquivar')+': '+result.error.message,true);
  if(button){uxSetBusy(button,false);button.textContent=ativo?'Desarquivar':'Arquivar imóvel';}
  return;
 }
 if(!ativo){state.page='imoveis';state.sensitiveHomeId=null;}
 await load();
 if(fromUndo)say(ativo?'Arquivamento desfeito. O imóvel voltou para a lista.':'Desarquivamento desfeito. O imóvel foi arquivado de novo.');
 else sayUndo(ativo?'Imóvel desarquivado.':'Imóvel arquivado.',()=>toggleHomeArchive(id,!ativo,null,true));
}
async function archiveHome(id,button){return toggleHomeArchive(id,false,button);}
async function unarchiveHome(id,button){return toggleHomeArchive(id,true,button);}
/* ÁREA SENSÍVEL: aberta a partir de Excluir no menu •••. Nada é apagado aqui
 * sem passar pela confirmação da própria página. */
function sensitivePage(){
 const p=state.homes.find(x=>x.id===state.sensitiveHomeId);
 if(!p)return '<div class="heading"><div><h1>Arquivar ou excluir</h1><p>Escolha um imóvel na lista para abrir esta área.</p></div></div><button class="btn secondary" data-back-imoveis>← Voltar para Imóveis</button>';
 const media=state.photos.find(f=>f.imovel_id===p.id&&f.capa&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id&&!mediaIsVideo(f));
 const coverUrl=media?media.url:homeCoverUrl(p);
 const cover=coverUrl?'<img src="'+safe(coverUrl)+'" alt="Foto de '+safe(p.titulo)+'" loading="lazy" decoding="async">':'<span class="no-photo-label">Fotos em breve</span>';
 const st=homeStatus(p);
 return '<div class="heading"><div><h1>Arquivar ou excluir este imóvel?</h1><p>Nada foi excluído ainda. Arquivar é reversível; excluir não.</p></div></div>'
 +'<p class="breadcrumb"><button class="text-btn" type="button" data-back-imoveis>Imóveis</button> / Arquivar ou excluir</p>'
 +'<section class="panel sensitive-hero"><div class="sensitive-cover">'+cover+'</div><div><b>'+safe(p.titulo)+'</b><small class="management-sub">'+safe(p.bairro||'Localização não informada')+' · '+(p.dormitorios||0)+' dormitórios · '+(p.capacidade||0)+' hóspedes</small>'+(st?'<span class="card-status status-'+st.key+'">'+safe(st.label)+'</span>':'')+'</div></section>'
 +'<div class="sensitive-grid"><section class="panel"><h2>Arquivar imóvel</h2><p>Recomendado quando o imóvel sai da oferta por um tempo. Ele some da lista, mas fotos, preços, datas e contratos gerados são mantidos — dá para desarquivar depois.</p><button class="btn primary" data-archive-home="'+p.id+'">Arquivar imóvel</button></section>'
 +'<section class="panel"><h2>Excluir definitivamente</h2><p>Apaga o cadastro, as fotos, os preços e as datas, e quebra o link do anúncio. Não dá para desfazer.</p><button class="btn danger-outline" data-delete-home-start="'+p.id+'">Excluir definitivamente…</button><div class="delete-confirm" id="deleteConfirm" hidden><h3>Confirmar exclusão definitiva</h3><p>Excluir "'+safe(p.titulo)+'" para sempre? O cadastro, as fotos, os preços e as datas serão apagados.</p><div class="actions"><button class="btn danger" data-delete-home-confirm="'+p.id+'">Sim, excluir definitivamente</button><button class="btn secondary" data-delete-home-cancel>Voltar</button></div></div></section></div>'
 +'<button class="btn secondary" data-back-imoveis>← Voltar para Imóveis sem fazer nada</button>';
}
function readPhotoCrop(url){
 const match=String(url||'').match(/#bi-crop=([\d.]+),([\d.]+),([\d.]+)/);
 if(!match)return {zoom:1,x:50,y:50,applied:false};
 return {zoom:Math.min(3,Math.max(1,Number(match[1])||1)),x:Math.min(100,Math.max(0,Number(match[2])||50)),y:Math.min(100,Math.max(0,Number(match[3])||50)),applied:true};
}
function photoUrlWithCrop(url){return String(url||'').split('#')[0]}
function cropWasAdjusted(crop){return Boolean(crop?.applied)}
function createCroppedPhotoBlob(url,crop){
 return new Promise((resolve,reject)=>{
  const image=new Image();image.crossOrigin='anonymous';
  image.onload=()=>{
   try{
    const iw=image.naturalWidth,ih=image.naturalHeight,targetRatio=1.5,zoom=Math.min(3,Math.max(1,Number(crop?.zoom)||1));
    let sw=iw,sh=ih;if(iw/ih>targetRatio)sw=ih*targetRatio;else sh=iw/targetRatio;
    sw/=zoom;sh/=zoom;
    const sx=Math.max(0,Math.min(iw-sw,(iw-sw)*(Number(crop?.x??50)/100)));
    const sy=Math.max(0,Math.min(ih-sh,(ih-sh)*(Number(crop?.y??50)/100)));
    const canvas=document.createElement('canvas');canvas.width=1500;canvas.height=1000;
    const ctx=canvas.getContext('2d');ctx.drawImage(image,sx,sy,sw,sh,0,0,1500,1000);
    canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Não foi possível gerar a foto recortada.')),'image/jpeg',.93);
   }catch(error){reject(error)}
  };
  image.onerror=()=>reject(new Error('Não foi possível abrir a foto para aplicar o corte. Verifique se o arquivo permite edição.'));
  image.src=photoUrlWithCrop(url);
 });
}
async function uploadCroppedPhoto(sourceUrl,crop,homeId){
 const blob=await createCroppedPhotoBlob(sourceUrl,crop);
 const path=state.user.id+'/'+homeId+'/capa-recortada-'+crypto.randomUUID()+'.jpg';
 const uploaded=await db.storage.from('mare-imoveis').upload(path,blob,{contentType:'image/jpeg',upsert:false});
 if(uploaded.error)throw uploaded.error;
 return db.storage.from('mare-imoveis').getPublicUrl(path).data.publicUrl;
}
function cards(list){
 if(!list.length)return hasActiveCatalogFilters()||state.query?'<div class="empty"><b>Nenhum imóvel encontrado</b><br><span>0 resultados com '+(state.query?'“'+safe(state.query)+'” e ':'')+'esses filtros. Confira a grafia ou limpe para ver todos.</span><br><br><button class="btn secondary" id="clear-filters-empty">Limpar busca e filtros</button></div>':'<div class="empty"><b>Nenhum imóvel ainda</b><br><span>Cadastre uma casa para começar.</span>'+(isAdmin()?'<br><br><button class="btn primary" data-new-home>Cadastrar imóvel</button>':'')+'</div>';
 const ordered=sortHomes(list);
 return '<div class="cards '+(state.viewMode==='list'?'cards-list':'cards-grid')+'" data-alpha-list="homes">'+ordered.map(p=>{
  const media=state.photos.find(f=>f.imovel_id===p.id&&f.capa&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id);
  const galleryPhotos=state.photos.filter(f=>f.imovel_id===p.id&&!mediaIsVideo(f)).sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0));
  const crop=media&&!mediaIsVideo(media)?readPhotoCrop(media.url):{zoom:1,x:50,y:50};
  const homeVideo=state.photos.find(f=>f.imovel_id===p.id&&mediaIsYouTube(f));
  const videoBadge=homeVideo&&galleryPhotos.length?'<span class="card-video-badge">▶ Vídeo</span>':'';
  const videoCover=homeVideo?(mediaPosterUrl(homeVideo)?'<span class="video-cover has-poster"><img src="'+safe(mediaPosterUrl(homeVideo))+'" alt="Capa do vídeo de '+safe(p.titulo)+'" loading="lazy" decoding="async"><span class="video-play">▶</span></span>':'<span class="video-cover"><span>▶</span><b>Vídeo do imóvel</b><small>Abrir anúncio</small></span>'):'';
  const cover=galleryPhotos.length>1?'<div class="cover-gallery">'+galleryPhotos.map((g,i)=>'<img src="'+safe(g.url)+'" alt="Foto '+(i+1)+' de '+safe(p.titulo)+'" loading="lazy" decoding="async">').join('')+'</div><span class="gallery-count">'+galleryPhotos.length+' fotos</span>'+videoBadge:media&&!mediaIsVideo(media)?'<img src="'+safe(media.url)+'" alt="Foto de '+safe(p.titulo)+'" style="width:100%;height:100%;object-fit:cover;object-position:'+crop.x+'% '+crop.y+'%;transform:scale('+crop.zoom+')" loading="lazy" decoding="async">'+videoBadge:videoCover||'<span class="no-photo-label">Fotos em breve</span>';
  const location=safe(p.bairro||'Localização não informada');
  const titleLine=String(p.titulo||'Imóvel')+(p.bairro&&!String(p.titulo||'').toLowerCase().includes(String(p.bairro).toLowerCase())?' — '+location:'');
  const distance=p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m do mar':'Distância não informada';
  const description=String(p.descricao||'').trim();
  const isList=state.viewMode==='list';
  const listDescription=description?'<p class="card-description">'+safe(description.length>170?description.slice(0,167).trim()+'…':description)+'</p>':'';
  const priceQuote=homePriceSummary(p);
  const st=homeStatus(p);
  const identity=cardIdentityHtml(p,{showOwner:canViewOwnerData()});
  const listHeading='<div class="list-card-heading"><h3 class="public-open-title" role="link" tabindex="0" data-open-public="'+p.id+'">'+highlightSearch(titleLine,state.query)+'</h3></div>';
  const listFacts='<div class="facts list-card-facts">'+(p.capacidade?'Até '+p.capacidade+' pessoas':'')+(p.capacidade&&p.dormitorios?' · ':'')+(p.dormitorios?p.dormitorios+' dormitórios':'')+(p.suites?' · '+p.suites+' suítes':'')+'</div>';
   const shareButton='<button type="button" class="btn-share" data-share-public-link="'+p.id+'" aria-label="Compartilhar anúncio">'+planeIconHtml+'Compartilhar</button>';
   const menuItems=(isAdmin()?'<button type="button" role="menuitem" data-edit="'+p.id+'">Editar</button>':'')+(isAdmin()&&p.ativo===false?'<button type="button" role="menuitem" data-unarchive-home="'+p.id+'">Desarquivar</button>':'')+(isAdmin()?'<button type="button" role="menuitem" class="danger-text" data-remove-home="'+p.id+'">Excluir imóvel</button>':'')+'<button type="button" role="menuitem" data-open-public="'+p.id+'">Abrir anúncio</button>'+(canViewCalendar()?'<button type="button" role="menuitem" data-open-calendar="'+p.id+'">Calendário</button>':'')+(canViewOwnerData()&&p.proprietario?'<button type="button" role="menuitem" data-open-owner-profile="'+safe(p.proprietario)+'">Proprietário</button>':'')+(brokerAccessLevel()==='maximo'?'<button type="button" role="menuitem" data-ask-review="'+p.id+'">Pedir avaliação</button><button type="button" role="menuitem" data-pending-reviews="'+p.id+'">Avaliações pendentes'+(state.pendingReviewCounts?.[p.id]?' ('+state.pendingReviewCounts[p.id]+')':'')+'</button><button type="button" role="menuitem" data-generate-contract="'+p.id+'">Gerar contrato</button>':'');
   const moreMenu=isMinimumBroker()?'':'<span class="menu-wrap"><button type="button" class="btn-menu" data-card-menu aria-haspopup="menu" aria-expanded="false" aria-label="Mais opções">•••</button><span class="menu" role="menu">'+menuItems+'</span></span>';
   const listActions='<div class="card-foot"><div class="card-actions">'+moreMenu+shareButton+'</div></div>';
   const gridActions='<div class="card-foot"><div class="card-actions">'+shareButton+moreMenu+'</div></div>';
   const swipeActions=isMinimumBroker()?'':(canViewOwnerData()?'<button type="button" class="home-swipe-bg home-swipe-bg-owner" data-slide-owner="'+p.id+'" tabindex="-1" aria-label="Chamar proprietário no WhatsApp"><span class="swipe-ico" aria-hidden="true">✆</span> Proprietário</button>':'')+(canViewCalendar()?'<button type="button" class="home-swipe-bg home-swipe-bg-cal" data-slide-calendar="'+p.id+'" tabindex="-1" aria-label="Abrir calendário de datas do imóvel">Datas <span class="swipe-ico" aria-hidden="true">▦</span></button>':'');
   return (isMinimumBroker()?'':'<div class="home-swipe-wrap">'+swipeActions)+'<article class="home-card" id="home-card-'+safe(p.id)+'" data-home-card data-home-initial="'+homeInitial(p)+'">'+(isList?'':'<button type="button" class="card-copy-corner" data-copy-corner="'+p.id+'" aria-label="Copiar link do anúncio">'+copyIconHtml+'</button>')+'<div class="cover public-open" role="link" tabindex="0" data-open-public="'+p.id+'" aria-label="Abrir anúncio público">'+cover+'</div>'+'<div class="card-body">'+(isList?listHeading+identity+listFacts:'<h3 class="public-open-title" role="link" tabindex="0" data-open-public="'+p.id+'">'+highlightSearch(titleLine,state.query)+'</h3>'+identity+listDescription+'<div class="facts">'+location+' · '+(p.dormitorios||0)+' dormitórios'+(p.suites?' · '+p.suites+' suítes':'')+' · '+distance+'</div>'+priceQuote+(st?'<button type="button" class="card-status card-status-btn status-'+st.key+'" data-card-status="'+p.id+'" aria-label="Situação: '+safe(st.label)+'. Abrir calendário do imóvel">'+safe(st.label)+'</button>':'')+(isMinimumBroker()?'':syncLineHtml(p)))+'</div>'+(isList?listActions:gridActions)+'</article>'+(isMinimumBroker()?'':'</div>');
 }).join('')+'</div>'+(homeSortIsDefault()&&state.filters.distance===''?homeAlphaRailHtml(ordered):'');
}

/* Lista de imóveis: seleção de bloco com mouse e teclado.
 * Passar o mouse marca a linha (clarinha + lift no CSS); setas
 * sobem/descem a seleção com o mesmo destaque e Enter abre o anúncio.
 * Não interfere em campo de texto, modal ou menu aberto. */
function setupListKeyboard(){
 const rows=[...document.querySelectorAll('.cards-list [data-home-card]')];
 if(!rows.length)return;
 const select=(row,focus)=>{
  rows.forEach(r=>{r.closest('.home-swipe-wrap')?.classList.toggle('is-selected',r===row);r.tabIndex=r===row?0:-1});
  if(focus)row.focus({preventScroll:true});
 };
 rows.forEach((row,i)=>{
  row.tabIndex=i===0?0:-1;
  row.addEventListener('mouseenter',()=>select(row,false));
  row.addEventListener('focus',()=>select(row,false));
  row.addEventListener('keydown',e=>{
   if(e.target!==row)return;
   const idx=rows.indexOf(row);
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    const next=rows[Math.max(0,Math.min(rows.length-1,idx+(e.key==='ArrowDown'?1:-1)))];
    select(next,true);
    next.scrollIntoView({block:'nearest'});
   }else if(e.key==='Enter'){
    e.preventDefault();
    row.querySelector('[data-open-public]')?.click();
   }
  });
 });
}

async function readContractHandoffResponse(response){
 const raw=await response.text();let data=null;
 try{data=raw?JSON.parse(raw):{}}catch{
  const excerpt=raw.replace(/\s+/g,' ').slice(0,220);
  throw new Error('A API do BancoImob respondeu em formato inesperado (HTTP '+response.status+'). '+(excerpt||'Resposta vazia.'));
 }
 if(!response.ok)throw new Error(data?.error||data?.message||'A API do BancoImob retornou HTTP '+response.status+'.');
 return data;
}
/* CONTRATO: pede as datas da locação num passo rápido e elas chegam
 * pré-preenchidas no Contract Generator (via token do handoff, sem
 * gravar data como dado permanente). Dá para seguir sem datas. */
function askContractDates(imovelId,button){
 if(!requireOnline('gerar contrato'))return;
 const home=state.homes.find(h=>h.id===imovelId);
 const preIn=state.filters.startDate||'',preOut=state.filters.endDate||'';
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal contract-dates" role="dialog" aria-modal="true" aria-labelledby="contractDatesTitle"><div class="modal-head"><div><small class="kicker">GERAR CONTRATO</small><h2 id="contractDatesTitle">Quais são as datas?</h2></div><button type="button" data-cd-close aria-label="Fechar">×</button></div><p class="field-help">'+safe(home?.apelido_privado||home?.titulo||'Imóvel')+' — as datas já entram preenchidas no contrato. Você pode ajustar lá.</p><div class="contract-dates-grid"><label>Check-in<input type="date" id="cd-checkin" value="'+safe(preIn)+'"></label><label>Check-out<input type="date" id="cd-checkout" value="'+safe(preOut)+'"></label></div><p class="contract-dates-status" id="cd-status" role="status"></p><div class="actions"><button type="button" class="btn secondary" data-cd-skip>Seguir sem datas</button><button type="button" class="btn primary" data-cd-go>Gerar contrato</button></div></section>';
 document.body.append(overlay);
 const inEl=overlay.querySelector('#cd-checkin'),outEl=overlay.querySelector('#cd-checkout'),status=overlay.querySelector('#cd-status');
 const nights=()=>{const a=inEl.value,b=outEl.value;if(!a||!b)return 0;return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000)};
 const sync=()=>{outEl.min=inEl.value||'';const n=nights();status.textContent=!inEl.value||!outEl.value?'':n>0?n+(n===1?' diária':' diárias'):'Check-out precisa ser depois do check-in.';status.className='contract-dates-status '+(n>0?'ok':'bad')};
 inEl.onchange=sync;outEl.onchange=sync;sync();
 const close=()=>uxClose(overlay);
 overlay.querySelector('[data-cd-close]').onclick=close;
 overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
 overlay.querySelector('[data-cd-skip]').onclick=()=>{close();startContractHandoff(imovelId,button,null)};
 overlay.querySelector('[data-cd-go]').onclick=()=>{
  if(!inEl.value||!outEl.value){status.textContent='Escolha check-in e check-out, ou siga sem datas.';status.className='contract-dates-status bad';return}
  if(nights()<=0){status.textContent='Check-out precisa ser depois do check-in.';status.className='contract-dates-status bad';return}
  const dates={checkin:inEl.value,checkout:outEl.value};close();startContractHandoff(imovelId,button,dates);
 };
 try{inEl.focus({preventScroll:true})}catch(e){}
}
/* CONTRATO: abre uma referência temporária e autenticada do imóvel; não transfere dados pessoais do contrato. */
async function startContractHandoff(imovelId,button,dates){
 if(!requireOnline('gerar contrato (Clicksign)'))return;
 const popup=window.open('about:blank','_blank');
 if(!popup){say('Permita abrir uma nova janela para gerar o contrato.',true);return}
 if(button){uxSetBusy(button,true,'Preparando…')}
 try{
  const session=await db.auth.getSession();
  const accessToken=session.data.session?.access_token;
  if(!accessToken)throw new Error('Sua sessão expirou. Entre novamente no BancoImob.');
  const response=await fetch('/api/contract-handoff',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+accessToken},body:JSON.stringify({action:'create',imovelId,dates:dates||undefined})});
  const result=await readContractHandoffResponse(response);
  if(!response.ok)throw new Error(result.error||'Não foi possível preparar o contrato.');
  popup.opener=null;
  popup.location.href='https://contrato-generator-bronca.vercel.app/locacao-temporada.html?handoff='+encodeURIComponent(result.token);
 }catch(error){popup.close();say(error.message||'Falha ao abrir o gerador de contratos.',true)}
 finally{if(button){uxSetBusy(button,false);button.textContent='Gerar contrato'}}
}

/* CLIQUE DIREITO (mouse): fora de campos de texto, abre menu próprio.
 * Num card de imóvel, equivale aos ••• daquele imóvel, no cursor.
 * No resto da tela, ferramentas padrão + modo escuro. Esc ou clique
 * fora fecha; setas do teclado navegam. Em input/textarea/select o
 * menu nativo continua (colar etc.). */
(function setupContextMenu(){
 let generalMenu=null;
 const closeGeneral=()=>{if(generalMenu){const gm=generalMenu;generalMenu=null;uxClose(gm)}};
 const closeCardMenus=()=>uxCloseCardMenus();
 const place=(el,x,y)=>{el.style.visibility='hidden';document.body.append(el);const r=el.getBoundingClientRect();el.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';el.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+'px';el.style.visibility=''};
 const goPage=id=>{state.page=id;if(id==='acessos')analyticsState.refreshOnEnter=true;if(id==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}shell()};
 function openGeneral(x,y){
  closeGeneral();closeCardMenus();
  const dark=document.documentElement.dataset.theme==='dark';
  const items=[
   [dark?'☀ Modo claro':'☾ Modo escuro',()=>toggleTheme()],
   ['⌂ Imóveis',()=>goPage('imoveis')],
   ['R$ Preços e datas',()=>goPage('precos-datas')],
   ['♡ Revisão rápida',()=>goPage('revisar')],
   ...(state.page==='imoveis'?[['⌕ Filtros',()=>{const b=document.querySelector('#open-filters');if(b)b.click()}]]:[]),
   ...[['⇧ Importar anúncio',()=>goPage('importar')],['◉ Acessos aos anúncios',()=>goPage('acessos')],['♟ Proprietários',()=>goPage('proprietarios')]],...(isAdmin()?[['＋ Adicionar imóvel',()=>homeModal()],['♙ Equipe',()=>goPage('equipe')]]:[]),
   ['↻ Atualizar lista',()=>load()],
   ['ⓘ Info',()=>openAboutModal()]
  ];
  generalMenu=document.createElement('div');generalMenu.className='ctx-menu';generalMenu.setAttribute('role','menu');
  addSwipeHandle(generalMenu);bindSwipeDismiss(generalMenu,closeGeneral);
  const head=document.createElement('div');head.className='tools-group';head.textContent='Ferramentas';generalMenu.append(head);
  items.forEach(([label,fn],i)=>{
   if(i===1||i===items.length-2){const hr=document.createElement('hr');generalMenu.append(hr)}
   const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=label;
   b.onclick=()=>{closeGeneral();fn()};generalMenu.append(b);
  });
  place(generalMenu,x,y);
  const first=generalMenu.querySelector('button');if(first)first.focus({preventScroll:true});
 }
 function openCardMenu(card,x,y){
  closeGeneral();
  const menu=card.querySelector('.menu');if(!menu)return;
  const btn=card.querySelector('[data-card-menu]');
  uxOpenCardMenu(menu,btn,{x,y});
  const first=menu.querySelector('button');if(first)first.focus({preventScroll:true});
 }
 document.addEventListener('contextmenu',e=>{
  const t=e.target;
  if(t.closest('input,textarea,select,[contenteditable="true"]'))return;
  if(!state.user)return;
  e.preventDefault();
  const card=t.closest('[data-home-card]');
  if(card)openCardMenu(card,e.clientX,e.clientY);else openGeneral(e.clientX,e.clientY);
 });
 document.addEventListener('click',e=>{
  if(generalMenu&&!generalMenu.contains(e.target))closeGeneral();
  const ctxMenu=document.querySelector('.menu.menu-ctx.open');if(ctxMenu&&!ctxMenu.contains(e.target))uxCloseCardMenus();
 });
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){closeGeneral();closeCardMenus();return}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  const open=generalMenu||document.querySelector('.menu.open');
  if(!open)return;
  const btns=[...open.querySelectorAll('button')];if(!btns.length)return;
  e.preventDefault();
  const idx=btns.indexOf(document.activeElement);
  const next=e.key==='ArrowDown'?btns[(idx+1)%btns.length]:btns[(idx<=0?btns.length:idx)-1];
  next.focus({preventScroll:true});
 });
 window.addEventListener('scroll',e=>{closeGeneral();const m=document.querySelector('.menu.open');if(m&&!(e.target instanceof Node&&m.contains(e.target)))uxCloseCardMenus()},true);
 window.addEventListener('resize',()=>{closeGeneral();closeCardMenus()});
})();
/* AVALIAÇÕES DO ANÚNCIO: "Pedir avaliação" copia o link do anúncio já
 * na âncora do formulário (#avaliar). Avaliação nova entra pendente e
 * só aparece no anúncio após aprovação aqui (corretor: imóveis dele;
 * admin: todos — conferido no servidor). */
async function reviewsApi(path,options={}){
 const session=await db.auth.getSession();
 const token=session.data.session?.access_token||'';
 const response=await fetch(path,{...options,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const err=new Error(data.error||'Não foi possível concluir agora.');err.status=response.status;throw err;}
 return data;
}
async function refreshPendingReviewCounts(){
 if(!state.user)return;
 try{
  const data=await reviewsApi('/api/owner-profile?action=reviews-pending');
  const counts=data.counts&&typeof data.counts==='object'?data.counts:{};
  if(Array.isArray(data.reviews)){state.pendingReviews=data.reviews;snapshotNow();}
  if(JSON.stringify(counts)!==JSON.stringify(state.pendingReviewCounts)){
   state.pendingReviewCounts=counts;
   syncProfileReviewsBadge();
   if(state.page==='imoveis')page();
  }
 }catch(e){/* sem contagem o menu continua utilizável */}
}
function syncProfileReviewsBadge(){
 const badge=document.querySelector('#profile-reviews-badge');if(!badge)return;
 const total=Object.values(state.pendingReviewCounts||{}).reduce((a,n)=>a+(Number(n)||0),0);
 badge.textContent=String(total);badge.hidden=!total;
}
/* Sem imovelId: fila de TODOS os imóveis (Ferramentas → Aprovar
 * avaliações). Com imovelId: só aquele imóvel (item do ⋯ do cartão). */
function openPendingReviews(imovelId){
 const home=imovelId?state.homes.find(x=>x.id===imovelId):null;if(imovelId&&!home)return;
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">AVALIAÇÕES PENDENTES</small><h2>'+safe(home?(home.apelido_privado||home.titulo):'Aprovar avaliações')+'</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><p class="field-help">Avaliação aprovada aparece no anúncio com estrelas. Recusada não aparece.</p><div class="pending-reviews-body"><div class="skeleton-list" aria-busy="true" aria-label="Carregando avaliações"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></div></div></section>';
 document.body.append(overlay);
 overlay.querySelector('[data-close]').onclick=()=>uxClose(overlay);
 overlay.onclick=e=>{if(e.target===overlay)uxClose(overlay)};
 const body=overlay.querySelector('.pending-reviews-body');
 const stars=nota=>{const n=Math.max(0,Math.min(5,Math.round(Number(nota)/2)));return '★★★★★'.slice(0,n)+'☆☆☆☆☆'.slice(n)};
 const render=rows=>{
  if(!rows.length){body.innerHTML='<p class="field-help">'+(imovelId?'Nenhuma avaliação pendente neste imóvel.':'Nenhuma avaliação pendente.')+' 🎉</p>';return}
  body.innerHTML=rows.map(r=>{const rh=state.homes.find(x=>x.id===r.imovel_id);return '<article class="pending-review" data-review-card="'+safe(r.id)+'" data-review-home="'+safe(r.imovel_id)+'">'+(!imovelId&&rh?'<div class="pending-review-home">'+safe(rh.apelido_privado||rh.titulo)+'</div>':'')+(r.edicao?'<div class="pending-review-edited">Edição de avaliação já aprovada — a versão atual continua no anúncio até você aprovar esta.</div>':'')+'<div class="pending-review-head"><span class="pending-review-stars" aria-hidden="true">'+stars(r.nota)+'</span><b>'+Number(r.nota)+' de 10</b><small>'+safe(r.nome||'Hóspede')+' · '+safe(new Date(r.created_at).toLocaleDateString('pt-BR'))+'</small></div>'+(r.comentario?'<p>'+safe(r.comentario)+'</p>':'<p class="field-help">Sem comentário, só a nota.</p>')+'<div class="pending-review-actions"><button type="button" class="btn primary" data-review-approve="'+safe(r.id)+'">Aprovar</button><button type="button" class="btn secondary" data-review-recuse="'+safe(r.id)+'">Recusar</button></div></article>'}).join('');
  const moderate=async(id,decision,button)=>{
   const finishLocal=async(queued)=>{
    const card=overlay.querySelector('[data-review-card="'+CSS.escape(id)+'"]');
    const cardHome=card?.dataset.reviewHome||imovelId;
    state.pendingReviews=(state.pendingReviews||[]).filter(r=>r.id!==id);
    if(card)uxClose(card);
    if(cardHome&&state.pendingReviewCounts[cardHome]>0)state.pendingReviewCounts[cardHome]--;
    syncProfileReviewsBadge();
    snapshotNow();
    if(queued)await updatePendingCount();
    setTimeout(()=>{if(!body.querySelector('[data-review-card]'))render([]);},220);
    if(state.page==='imoveis')page();
    say(queued
     ?(decision==='aprovado'?'Avaliação aprovada (offline — sincroniza quando a conexão voltar).':'Avaliação recusada (offline — sincroniza quando a conexão voltar).')
     :(decision==='aprovado'?'Avaliação aprovada — já aparece no anúncio.':'Avaliação recusada — não aparece no anúncio.'));
   };
   const queueIt=async()=>{
    const card=overlay.querySelector('[data-review-card="'+CSS.escape(id)+'"]');
    await enqueueAction({accountId:state.user.id,type:'review',targetId:id,reviewId:id,homeId:card?.dataset.reviewHome||imovelId||null,decision});
    await finishLocal(true);
   };
   if(!isOnline()){await queueIt();return;}
   uxSetBusy(button,true,decision==='aprovado'?'Aprovando…':'Recusando…');
   try{
    await reviewsApi('/api/owner-profile?action=review-moderate',{method:'POST',body:JSON.stringify({id,decision})});
    await finishLocal(false);
   }catch(e){
    if(isNetworkError(e)){await queueIt();return;}
    uxSetBusy(button,false);button.textContent=decision==='aprovado'?'Aprovar':'Recusar';say(e.message,true);
   }
  };
  body.querySelectorAll('[data-review-approve]').forEach(b=>b.onclick=()=>moderate(b.dataset.reviewApprove,'aprovado',b));
  body.querySelectorAll('[data-review-recuse]').forEach(b=>b.onclick=()=>moderate(b.dataset.reviewRecuse,'recusado',b));
 };
 const renderSaved=()=>{
   render((state.pendingReviews||[]).filter(r=>!imovelId||r.imovel_id===imovelId));
  };
 if(!isOnline()){renderSaved();return;}
 reviewsApi('/api/owner-profile?action=reviews-pending')
  .then(data=>{
   state.pendingReviewCounts=data.counts&&typeof data.counts==='object'?data.counts:{};
   if(Array.isArray(data.reviews))state.pendingReviews=data.reviews;
   syncProfileReviewsBadge();
   snapshotNow();
   renderSaved();
  })
  .catch(e=>{
   if((state.pendingReviews||[]).length){renderSaved();say('Sem conexão com o servidor — mostrando as avaliações salvas neste aparelho.',true);}
   else body.innerHTML='<p class="field-help">'+safe(e.message)+'</p>';
  });
}
/* Preço: edição exclusiva da diária-base do imóvel. */
function openPriceManager(imovelId){
 const home=state.homes.find(x=>x.id===imovelId);if(!home||!isAdmin())return;
 const current=state.prices.find(x=>x.imovel_id===imovelId&&x.tipo==='diaria'&&!x.data_inicio&&!x.data_fim&&normalizeSearchText(x.nome_periodo)==='diaria base');
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">PREÇOS DO IMÓVEL</small><h2>'+safe(home.titulo)+'</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><p class="field-help">Altere apenas a diária-base para datas comuns.</p><form id="base-price-form" class="form"><label>Diária-base<input name="valor" type="text" inputmode="decimal" autocomplete="off" placeholder="R$ 0,00" value="'+(current?brlFormat(current.valor):'')+'" required></label><button type="submit" class="btn primary">Salvar diária</button></form></section>';
 document.body.append(overlay);overlay.querySelector('[data-close]').onclick=()=>uxClose(overlay);overlay.onclick=e=>{if(e.target===overlay)uxClose(overlay)};
 const input=overlay.querySelector('[name="valor"]');input.onfocus=()=>{const n=brlNumber(input.value);input.value=input.value?String(n).replace('.',','):''};input.onblur=()=>{if(input.value.trim())input.value=brlFormat(brlNumber(input.value))};
 overlay.querySelector('#base-price-form').onsubmit=async e=>{e.preventDefault();const value=brlNumber(input.value);if(!Number.isFinite(value)||value<=0){say('Informe uma diária válida.',true);return}
  const row={imovel_id:imovelId,user_id:state.user.id,tipo:'diaria',nome_periodo:'Diária base',data_inicio:null,data_fim:null,valor:value,noites_minimas:1,observacao:'Estimativa inicial; valor revisável manualmente.'};
  const queueIt=async()=>{
   await enqueueBasePrice(home,value,current);
   if(current){const local=state.prices.find(x=>x.id===current.id);if(local)local.valor=value;}
   else state.prices.push({...row,id:'offline-base-'+imovelId});
   snapshotNow();
   await updatePendingCount();
   uxClose(overlay);page();
   say('Diária guardada (offline — sincroniza quando a conexão voltar).');
  };
  if(!isOnline()||!sessionValid){await queueIt();return;}
  const button=e.currentTarget.querySelector('button[type="submit"]');uxSetBusy(button,true,'Salvando…');
  const result=current?await db.from('mare_precos_imovel').update(row).eq('id',current.id).select().single():await db.from('mare_precos_imovel').insert(row).select().single();
  uxSetBusy(button,false);button.textContent='Salvar diária';
  if(result.error){
   if(isNetworkError(result.error)){await queueIt();return;}
   say('Não foi possível salvar: '+result.error.message,true);return;
  }
  state.prices=state.prices.filter(x=>x.id!==result.data.id);state.prices.push(result.data);await stampPricesDatesUpdated(imovelId);snapshotNow();uxClose(overlay);page();say('Diária atualizada.');
 };
}
/* CALENDÁRIO ADMINISTRATIVO: mantém reservas e bloqueios existentes. */
function openReservationCalendar(imovelId){
 const p=state.homes.find(home=>home.id===imovelId);if(!p)return;
 let month=new Date();month.setDate(1);
 let sel={start:null,end:null};
 let formState={id:'',data_inicio:'',data_fim:'',status:'reservado',cliente_nome:'',observacao:'',title:'Registrar período'};
 const overlay=document.createElement('div');overlay.className='backdrop';
 const statusLabel={bloqueado:'Bloqueado',reservado:'Reservado',confirmado:'Confirmado',concluido:'Concluído',cancelado:'Cancelado'};
 const active=['bloqueado','reservado','confirmado'];
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const captureForm=()=>{
  const f=overlay.querySelector('#reservation-form');if(!f)return;
  formState={id:f.elements.id.value||'',data_inicio:f.elements.data_inicio.value||'',data_fim:f.elements.data_fim.value||'',status:f.elements.status.value||'reservado',cliente_nome:f.elements.cliente_nome.value||'',observacao:f.elements.observacao.value||'',title:overlay.querySelector('#reservation-form-title')?.textContent||'Registrar período'};
 };
 const paintSel=()=>{
  overlay.querySelectorAll('[data-res-day]').forEach(btn=>{
   const key=btn.dataset.resDay;
   btn.classList.toggle('is-start',sel.start===key);
   btn.classList.toggle('is-end',sel.end===key);
   btn.classList.toggle('is-in-range',Boolean(sel.start&&sel.end&&key>sel.start&&key<sel.end));
   btn.setAttribute('aria-pressed',String(sel.start===key||sel.end===key));
  });
  const note=overlay.querySelector('[data-res-sel-note]');
  if(note)note.textContent=sel.start?('Período selecionado: '+isoDayLabel(sel.start)+' → '+isoDayLabel(sel.end)+(sel.end?'':' · toque no dia da saída')):'Toque num dia para selecionar o período.';
 };
 const syncFormFromSel=()=>{
  const f=overlay.querySelector('#reservation-form');
  if(f){f.elements.data_inicio.value=sel.start||'';f.elements.data_fim.value=sel.end||''}
  formState.data_inicio=sel.start||'';formState.data_fim=sel.end||'';
 };
 const render=(preserve=true)=>{
  if(preserve)captureForm();
  const rows=state.reservations.filter(r=>r.imovel_id===imovelId).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
  const year=month.getFullYear(),mo=month.getMonth(),first=new Date(year,mo,1),offset=first.getDay(),days=new Date(year,mo+1,0).getDate(),today=localTodayIso();
  const cells=Array.from({length:offset},()=>'<span class="reservation-day empty" aria-hidden="true"></span>');
  for(let day=1;day<=days;day++){
   const key=iso(new Date(year,mo,day)),rate=calDailyRate(p,key),holiday=calHolidayForDay(key);
   const hit=rows.find(r=>active.includes(r.status)&&r.data_inicio<=key&&r.data_fim>=key);
   const label=hit?(hit.status==='bloqueado'?'Bloqueado':'Reservado'):rate&&rate.type==='pacote'?'Pacote':holiday?'Feriado':'Livre';
   const cls=['reservation-day',hit?'busy '+safe(hit.status):'',rate&&rate.type==='pacote'?'package-day':'',holiday?'holiday-day':'',key===today?'is-today':'',key<today?'is-past':'',sel.start===key?'is-start':'',sel.end===key?'is-end':'',sel.start&&sel.end&&key>sel.start&&key<sel.end?'is-in-range':''].filter(Boolean).join(' ');
   cells.push('<button type="button" class="'+cls+'" data-res-day="'+key+'" aria-pressed="'+String(sel.start===key||sel.end===key)+'" aria-label="'+safe(new Date(year,mo,day).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}))+' · '+label+(key===today?' · hoje':'')+(holiday?' · '+safe(holiday.name):'')+'"><b>'+day+'</b><small>'+(key===today?'hoje · ':'')+label+'</small></button>');
  }
  const packageRows=state.prices.filter(r=>r.imovel_id===imovelId&&r.tipo==='pacote'&&r.data_inicio&&r.data_fim).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
  const packageList=packageRows.length?'<section class="reservation-packages"><h3>Pacotes cadastrados</h3>'+packageRows.map(r=>'<div class="reservation-row"><div><b>'+safe(r.nome_periodo||'Pacote')+'</b><small>'+date(r.data_inicio)+' → '+date(r.data_fim)+' · '+stayNights(r.data_inicio,r.data_fim)+' diárias · Total '+brlFormat(r.valor)+' · '+brlFormat(Number(r.valor)/Math.max(1,stayNights(r.data_inicio,r.data_fim)))+'/noite</small></div></div>').join('')+'</section>':'';
  const list=rows.length?rows.map(r=>'<div class="reservation-row"><div><b>'+date(r.data_inicio)+' → '+date(r.data_fim)+'</b> · '+stayNights(r.data_inicio,r.data_fim)+' diária'+(stayNights(r.data_inicio,r.data_fim)===1?'':'s')+'<small><span class="reservation-status '+safe(r.status)+'">'+safe(statusLabel[r.status]||r.status)+'</span>'+(isAdmin()&&r.cliente_nome?' · '+safe(r.cliente_nome):'')+'</small>'+(isAdmin()&&r.observacao?'<small>'+safe(r.observacao)+'</small>':'')+'</div>'+(isAdmin()?'<div class="reservation-row-actions"><button type="button" data-res-edit="'+r.id+'">Editar</button><button type="button" class="danger-text" data-res-delete="'+r.id+'">Excluir</button></div>':'')+'</div>').join(''):'<p class="field-help">Nenhum período registrado para este imóvel.</p>';
  overlay.querySelector('.reservation-calendar-body').innerHTML='<div class="reservation-month"><button type="button" data-month-prev aria-label="Mês anterior">‹</button><b>'+month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})+'</b><button type="button" data-month-next aria-label="Próximo mês">›</button></div><div class="reservation-grid">'+['D','S','T','Q','Q','S','S'].map(x=>'<b aria-hidden="true">'+x+'</b>').join('')+cells.join('')+'</div><div class="reservation-legend"><span><i class="free"></i>Livre</span><span><i class="busy"></i>Reservado</span><span><i class="blocked-dot"></i>Bloqueado</span><span><i class="package"></i>Pacote</span><span><i class="holiday-dot"></i>Feriado</span><span><i class="today-dot"></i>Hoje</span><span><i class="cal-sel"></i>Entrada/Saída</span><span><i class="range-dot"></i>Período</span></div><p class="field-help" data-res-sel-note role="status"></p>'+packageList+'<h3>Períodos registrados</h3><div class="reservation-list">'+list+'</div>'+(isAdmin()?'<form class="reservation-form" id="reservation-form"><h3 id="reservation-form-title">'+safe(formState.title)+'</h3><input type="hidden" name="id" value="'+safe(formState.id)+'"><div class="row"><label>Entrada<input type="date" name="data_inicio" required value="'+safe(formState.data_inicio)+'"></label><label>Saída<input type="date" name="data_fim" required value="'+safe(formState.data_fim)+'"></label></div><div class="row"><label>Situação<select name="status">'+['reservado','confirmado','bloqueado','concluido','cancelado'].map(s=>'<option value="'+s+'"'+(formState.status===s?' selected':'')+'>'+(s==='bloqueado'?'Bloqueado pelo proprietário':statusLabel[s])+'</option>').join('')+'</select></label><label>Cliente (opcional)<input name="cliente_nome" maxlength="120" placeholder="Nome do locatário" value="'+safe(formState.cliente_nome)+'"></label></div><label>Observação (opcional)<input name="observacao" maxlength="500" placeholder="Ex.: sinal recebido, aguardando contrato…" value="'+safe(formState.observacao)+'"></label><div class="actions"><button type="button" class="btn secondary" data-res-reset>Limpar</button><button type="submit" class="btn primary">Salvar período</button></div></form>':'');
  overlay.querySelectorAll('[data-month-prev]').forEach(b=>b.onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);render()});
  overlay.querySelectorAll('[data-month-next]').forEach(b=>b.onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);render()});
  attachMonthSwipe(overlay.querySelector('.reservation-grid'),
   ()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);render()},
   ()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);render()});
  overlay.querySelectorAll('[data-res-day]').forEach(b=>b.onclick=()=>{sel=nextRangeSelection(sel,b.dataset.resDay);syncFormFromSel();paintSel()});
  overlay.querySelectorAll('[data-res-edit]').forEach(b=>b.onclick=()=>{const r=rows.find(x=>x.id===b.dataset.resEdit);if(!r)return;formState={id:r.id,data_inicio:r.data_inicio,data_fim:r.data_fim,status:r.status,cliente_nome:r.cliente_nome||'',observacao:r.observacao||'',title:'Editar período'};sel={start:r.data_inicio,end:r.data_fim};month=new Date(Number(r.data_inicio.slice(0,4)),Number(r.data_inicio.slice(5,7))-1,1);render(false);const f=overlay.querySelector('#reservation-form');if(f)f.scrollIntoView({behavior:'smooth',block:'center'})});
  overlay.querySelectorAll('[data-res-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('Excluir este período do calendário?'))return;const target=state.reservations.find(x=>x.id===b.dataset.resDelete);if(!isOnline()||!sessionValid){if(target)await enqueueReservation({...target},target,true);state.reservations=state.reservations.filter(x=>x.id!==b.dataset.resDelete);await snapshotNow();await updatePendingCount();render();say('Período excluído (offline — sincroniza quando a conexão voltar).');return}const {error}=await db.from('mare_reservas').delete().eq('id',b.dataset.resDelete);if(error){if(isNetworkError(error)&&target){await enqueueReservation({...target},target,true);state.reservations=state.reservations.filter(x=>x.id!==b.dataset.resDelete);await snapshotNow();await updatePendingCount();render();say('Conexão caiu — exclusão guardada offline.',true);return}say(error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==b.dataset.resDelete);await stampPricesDatesUpdated(imovelId);snapshotNow();const freshEl=overlay.querySelector('#res-freshness');if(freshEl)freshEl.innerHTML=priceFreshnessHtml(state.homes.find(x=>x.id===imovelId)||{});render();say('Período excluído.')});
  const form=overlay.querySelector('#reservation-form');
  if(form){
   ['data_inicio','data_fim'].forEach(name=>form.elements[name].addEventListener('change',()=>{
    const a=form.elements.data_inicio.value||null,b=form.elements.data_fim.value||null;
    sel={start:a,end:b&&a&&b>a?b:null};formState.data_inicio=a||'';formState.data_fim=b||'';paintSel();
   }));
   form.onsubmit=async e=>{e.preventDefault();const fd=new FormData(form),start=String(fd.get('data_inicio')),end=String(fd.get('data_fim'));if(!start||!end||end<=start){say('A saída deve ser posterior à entrada.',true);return}if(String(fd.get('status'))!=='bloqueado'&&stayNights(start,end)<calStayMinimumNights(start,end)){say('No Carnaval, a estadia mínima é de 5 diárias.',true);return}const id=String(fd.get('id')||''),row={imovel_id:imovelId,user_id:state.user.id,data_inicio:start,data_fim:end,status:String(fd.get('status')),cliente_nome:String(fd.get('cliente_nome')||'').trim()||null,observacao:String(fd.get('observacao')||'').trim()||null};const queueReservation=async()=>{const base=id?state.reservations.find(x=>x.id===id)||null:null;const fullRow={...row,id:id||crypto.randomUUID()};await enqueueReservation(fullRow,base?{...base}:null,false);state.reservations=state.reservations.filter(x=>x.id!==fullRow.id);state.reservations.push(fullRow);state.reservations.sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));await snapshotNow();await updatePendingCount();sel={start:null,end:null};formState={id:'',data_inicio:'',data_fim:'',status:'reservado',cliente_nome:'',observacao:'',title:'Registrar período'};render(false);say((id?'Período atualizado':'Período registrado')+' (offline — sincroniza quando a conexão voltar).');};if(!isOnline()||!sessionValid){await queueReservation();return}const save=form.querySelector('button[type="submit"]');uxSetBusy(save,true,'Salvando…');const result=id?await db.from('mare_reservas').update(row).eq('id',id).select().single():await db.from('mare_reservas').insert(row).select().single();save.disabled=false;save.textContent='Salvar período';if(result.error){if(isNetworkError(result.error)){await queueReservation();return}say(result.error.message.includes('sobrepõe')?result.error.message:'Não foi possível salvar o período: '+result.error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==result.data.id);state.reservations.push(result.data);state.reservations.sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));await stampPricesDatesUpdated(imovelId);const freshEl=overlay.querySelector('#res-freshness');if(freshEl)freshEl.innerHTML=priceFreshnessHtml(state.homes.find(x=>x.id===imovelId)||{});sel={start:null,end:null};formState={id:'',data_inicio:'',data_fim:'',status:'reservado',cliente_nome:'',observacao:'',title:'Registrar período'};render(false);say(id?'Período atualizado.':'Período registrado.')};
   overlay.querySelector('[data-res-reset]').onclick=()=>{sel={start:null,end:null};formState={id:'',data_inicio:'',data_fim:'',status:'reservado',cliente_nome:'',observacao:'',title:'Registrar período'};render(false)};
  }
  paintSel();
 };
 overlay.innerHTML='<section class="modal reservation-modal" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">DISPONIBILIDADE</small><h2>'+safe(p.titulo)+'</h2><p class="field-help">'+safe(p.bairro||'')+'</p><span id="res-freshness">'+priceFreshnessHtml(p)+'</span></div><button type="button" data-res-close aria-label="Fechar">×</button></div><div class="reservation-calendar-body"></div></section>';
 document.body.append(overlay);overlay.querySelector('[data-res-close]').onclick=()=>uxClose(overlay);overlay.onclick=e=>{if(e.target===overlay)uxClose(overlay)};render();
}
/* BOTÃO FLUTUANTE DE FILTROS: vira um "×" (com transição) enquanto o
 * painel está aberto; volta a "Filtros" quando fecha por qualquer caminho. */
function syncFiltersFab(){
 const btn=document.querySelector('#open-filters');if(!btn)return;
 const panel=document.querySelector('.rental-filter-panel');
 const open=panel?panel.open:state.filterPanelOpen;
 btn.classList.toggle('is-open',open);
 btn.setAttribute('aria-label',open?'Fechar filtros':'Abrir filtros');
 const label=btn.querySelector('.fab-filters-label');if(label)label.textContent=open?'Fechar':'Filtros';
}
/* EVENT BINDINGS: conecta os controles renderizados às ações da aplicação. */
function setupAlphabetRails(){
 document.querySelectorAll('[data-cal-home-search]').forEach(input=>{const list=document.querySelector('[data-alpha-list="'+input.dataset.calHomeSearch+'"]');if(!list)return;input.addEventListener('input',()=>{const q=normalizeSearchText(input.value);list.querySelectorAll('button').forEach(button=>{button.hidden=!!q&&!normalizeSearchText(button.textContent).includes(q)})})});
 const findTarget=(scope,letter)=>{if(scope==='homes')return document.querySelector('[data-alpha-list="homes"] [data-home-initial="'+letter+'"]');const home=sortHomesAlphabetically(state.homes.filter(h=>h.ativo!==false)).find(h=>homeInitial(h)===letter);return home?document.getElementById('cal-home-'+scope+'-'+home.id):null};
 document.querySelectorAll('[data-alpha-rail]').forEach(rail=>{const scope=rail.dataset.alphaRail,list=document.querySelector('[data-alpha-list="'+scope+'"]');if(!list)return;let dragging=false;
  const choose=letter=>{const target=findTarget(scope,letter);rail.querySelectorAll('[data-alpha-letter]').forEach(b=>b.classList.toggle('is-active',b.dataset.alphaLetter===letter));const preview=document.querySelector('[data-alpha-preview="'+scope+'"]');if(preview){preview.textContent=letter;preview.classList.add('show')}if(!target)return;target.scrollIntoView({behavior:'auto',block:'center'})};
  const lettersBox=rail.querySelector('.cal-alpha-letters');
  const letterAt=e=>{const r=(lettersBox||rail).getBoundingClientRect(),i=Math.max(0,Math.min(25,Math.floor((e.clientY-r.top)/r.height*26)));return ALPHABET[i]||null};
  rail.querySelectorAll('[data-alpha-letter]').forEach(b=>b.onclick=()=>choose(b.dataset.alphaLetter));
  const toggle=rail.querySelector('[data-alpha-toggle]');
  const syncToggle=()=>{if(!toggle)return;const c=rail.classList.contains('is-collapsed');toggle.textContent=c?(rail.dataset.alphaCurrent||'A–Z'):'×';toggle.setAttribute('aria-expanded',String(!c));toggle.setAttribute('aria-label',c?'Mostrar índice alfabético':'Fechar índice alfabético')};
  rail._syncAlphaToggle=syncToggle;
  const setCollapsed=c=>{rail.classList.toggle('is-collapsed',c);syncToggle();if(c){const p=document.querySelector('[data-alpha-preview="'+scope+'"]');if(p)p.classList.remove('show')}};
  if(toggle)toggle.onclick=e=>{e.stopPropagation();setCollapsed(!rail.classList.contains('is-collapsed'))};
  if(!window.__alphaOutsideBound){window.__alphaOutsideBound=true;document.addEventListener('pointerdown',e=>{document.querySelectorAll('.cal-alpha-rail:not(.is-collapsed)').forEach(r=>{if(r.contains(e.target))return;r.classList.add('is-collapsed');if(r._syncAlphaToggle)r._syncAlphaToggle();const p=document.querySelector('[data-alpha-preview="'+r.dataset.alphaRail+'"]');if(p)p.classList.remove('show')})},{passive:true})}
  rail.addEventListener('pointerdown',e=>{if(e.target.closest('[data-alpha-toggle]'))return;if(rail.classList.contains('is-collapsed'))return;if(e.pointerType==='mouse'&&e.button!==0)return;dragging=true;rail.setPointerCapture(e.pointerId);const l=letterAt(e);if(l)choose(l);e.preventDefault()});
  rail.addEventListener('pointermove',e=>{if(dragging){const l=letterAt(e);if(l)choose(l);e.preventDefault()}});
  const end=()=>{dragging=false;const p=document.querySelector('[data-alpha-preview="'+scope+'"]');if(p)setTimeout(()=>p.classList.remove('show'),350);rail.querySelectorAll('.is-active').forEach(b=>b.classList.remove('is-active'))};
  rail.addEventListener('pointerup',end);rail.addEventListener('pointercancel',end);
  const update=()=>{const items=[...list.querySelectorAll('button[data-cal-home-pick-inline],button[data-cal-home-pick],article[data-home-card]')];if(!items.length)return;const top=scope==='page'?0:list.getBoundingClientRect().top;const current=items.reduce((best,x)=>Math.abs(x.getBoundingClientRect().top-top)<Math.abs(best.getBoundingClientRect().top-top)?x:best);const initial=current.dataset.homeInitial||(current.querySelector('b')?.textContent||'').normalize('NFD').replace(/\p{M}/gu,'').charAt(0).toUpperCase();const letter=/^[A-Z]$/.test(initial)?initial:'A–Z';rail.dataset.alphaCurrent=letter;rail.querySelectorAll('[data-alpha-letter]').forEach(b=>b.classList.toggle('is-current',b.dataset.alphaLetter===initial));if(rail.classList.contains('is-collapsed'))syncToggle()};
  list.addEventListener('scroll',update,{passive:true});window.addEventListener('scroll',update,{passive:true});const modalScroller=list.closest('.modal');if(modalScroller)modalScroller.addEventListener('scroll',update,{passive:true});update();syncToggle();
 });
}
function wire(){
wireSettings();
const brokerForm=document.querySelector('#broker-profile-form');
const brokerPhotoInput=document.querySelector('#broker-profile-photo');
if(brokerPhotoInput)brokerPhotoInput.onchange=()=>{
 const file=brokerPhotoInput.files?.[0],preview=document.querySelector('[data-broker-photo-preview]');
 if(!file||!preview)return;
 if(!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>5*1024*1024){say('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.',true);brokerPhotoInput.value='';return}
 openBrokerPhotoCropper(file,cropped=>{
  state._brokerPhotoCropped=cropped;
  if(state._brokerPhotoPreviewURL)URL.revokeObjectURL(state._brokerPhotoPreviewURL);
  state._brokerPhotoPreviewURL=URL.createObjectURL(cropped);
  preview.innerHTML='<img class="broker-profile-preview" src="'+safe(state._brokerPhotoPreviewURL)+'" alt="Prévia da foto de perfil" loading="lazy" decoding="async">';
 },()=>{
  state._brokerPhotoCropped=null;brokerPhotoInput.value='';
  if(state._brokerPhotoPreviewURL){URL.revokeObjectURL(state._brokerPhotoPreviewURL);state._brokerPhotoPreviewURL=null}
  preview.innerHTML=state.brokerProfile?.photo_url?'<img class="broker-profile-preview" src="'+safe(state.brokerProfile.photo_url)+'" alt="Foto do perfil" loading="lazy" decoding="async">':'<span class="broker-profile-placeholder">'+safe(initials(state.user))+'</span>';
 });
};
const brokerPhotoBtn=document.querySelector('#broker-photo-btn');
if(brokerPhotoBtn&&brokerPhotoInput)brokerPhotoBtn.onclick=()=>brokerPhotoInput.click();
const creciDocInput=document.querySelector('#broker-creci-document');
const brokerDocBtn=document.querySelector('#broker-doc-btn');
if(brokerDocBtn&&creciDocInput)brokerDocBtn.onclick=()=>creciDocInput.click();
const brokerDocType=file=>{
 const ext=String(file?.name||'').split('.').pop().toLowerCase();
 if(file?.type==='application/pdf'||ext==='pdf')return 'application/pdf';
 if(/^image\/(jpeg|png|webp)$/i.test(file?.type||''))return file.type.toLowerCase();
 return {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'}[ext]||'';
};
if(creciDocInput)creciDocInput.onchange=()=>{
 const file=creciDocInput.files?.[0],nameEl=document.querySelector('#broker-doc-name');
 if(!file)return;
 if(!brokerDocType(file)){say('O documento deve ser PDF, JPG, PNG ou WebP.',true);creciDocInput.value='';return}
 if(file.size>5*1024*1024){say('O documento tem '+(file.size/1048576).toFixed(1).replace('.',',')+' MB — o limite é 5 MB. Comprima o PDF e tente de novo.',true);creciDocInput.value='';return}
 state._brokerDocFile=file;
 if(state._brokerDocPreviewURL)URL.revokeObjectURL(state._brokerDocPreviewURL);
 state._brokerDocPreviewURL=URL.createObjectURL(file);
 page();
};
if(brokerForm)brokerForm.onsubmit=async e=>{
 e.preventDefault();const f=new FormData(brokerForm),button=brokerForm.querySelector('button[type="submit"]');
 const display_name=String(f.get('display_name')||'').trim().slice(0,100);
 const minimum=(state.brokerProfile?.access_level||'maximo')==='minimo';
  const whatsapp=minimum?'':String(f.get('whatsapp')||'').replace(/[^0-9]/g,'').slice(0,15);
 const creci=String(f.get('creci')||'').trim().slice(0,30);
 let instagram_handle=minimum?'':String(f.get('instagram_handle')||'').trim().replace(/^@+/,'').replace(/[^A-Za-z0-9._]/g,'').slice(0,60);
 let instagram_url=minimum?'':String(f.get('instagram_url')||'').trim().slice(0,300);
 if(instagram_url&&!/^https?:\/\//i.test(instagram_url))instagram_url='https://'+instagram_url;
 if(!instagram_handle&&instagram_url){const m=instagram_url.match(/instagram\.com\/([A-Za-z0-9._]+)/i);if(m)instagram_handle=m[1]}
 if(!instagram_url&&instagram_handle)instagram_url='https://instagram.com/'+instagram_handle;
 const photo=state._brokerPhotoCropped||(f.get('photo')?.size?f.get('photo'):null);
 const documentFile=minimum?null:(state._brokerDocFile||f.get('creci_document')),removeDocument=!minimum&&f.get('remove_creci_document')==='on';
 if(!isOnline()){say((photo?.size||documentFile?.size)?'Sem internet: salvar perfil com foto/documento precisa de conexão. Tenta de novo quando ela voltar.':'Sem internet: salvar o perfil precisa de conexão. Tenta de novo quando ela voltar.',true);return;}
 if(!display_name){say('Informe o nome que aparecerá nos anúncios.',true);return}
 if(!minimum&&(whatsapp.length<10||whatsapp.length>15)){say('Informe um WhatsApp válido com DDD.',true);return}
 if(documentFile?.size&&!brokerDocType(documentFile)){say('O documento deve ser PDF, JPG, PNG ou WebP.',true);return}
 if(documentFile?.size>5*1024*1024){say('O documento passa de 5 MB. Comprima o PDF e tente de novo.',true);return}
 uxSetBusy(button,true,'Salvando…');
 const upHost=brokerForm;
 try{
  let photo_url=state.brokerProfile?.photo_url||null;
  let creci_document_url=removeDocument?null:(state.brokerProfile?.creci_document_url||null);
  if(photo&&photo.size){
   uxUploadProgress(upHost,'Enviando foto de perfil…');
   if(!/^image\/(jpeg|png|webp)$/i.test(photo.type)||photo.size>5*1024*1024)throw new Error('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.');
   const path=state.user.id+'/perfil-'+Date.now()+'.jpg';
   const upload=await db.storage.from('broker-profiles').upload(path,photo,{upsert:false,contentType:'image/jpeg',cacheControl:'3600'});
   if(upload.error)throw upload.error;
   photo_url=db.storage.from('broker-profiles').getPublicUrl(path).data.publicUrl;
  }
  if(documentFile?.size){
   uxUploadProgress(upHost,'Enviando documento CRECI…');
   const docType=brokerDocType(documentFile);
   const ext=docType==='application/pdf'?'pdf':docType==='image/png'?'png':docType==='image/webp'?'webp':'jpg';
   const path=state.user.id+'/creci-documento-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;
   const upload=await db.storage.from('broker-profiles').upload(path,documentFile,{upsert:true,contentType:docType,cacheControl:'3600'});
   if(upload.error)throw new Error('O documento não subiu: '+(upload.error.message||'erro no armazenamento'));
   creci_document_url=db.storage.from('broker-profiles').getPublicUrl(path).data.publicUrl;
  }
  uxUploadProgress(upHost,'Salvando perfil…');
   const row={display_name,whatsapp,creci,photo_url,creci_document_url,instagram_handle:instagram_handle||null,instagram_url:instagram_url||null};
   const session=await db.auth.getSession();
   const response=await fetch('/api/owner-profile?action=broker-profile-update',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(session.data.session?.access_token||'')},body:JSON.stringify(row)});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||'Não foi possível salvar o perfil.');
   const saved={data:result.profile||row,error:null};
  state.brokerProfile={...saved.data,instagram_handle:saved.data?.instagram_handle||instagram_handle||null,instagram_url:saved.data?.instagram_url||instagram_url||null};
  if(!minimum){try{await db.auth.updateUser({data:{instagram_handle:instagram_handle||null,instagram_url:instagram_url||null}})}catch{}}
  state._brokerPhotoCropped=null;state._brokerDocFile=null;
  if(state._brokerDocPreviewURL){URL.revokeObjectURL(state._brokerDocPreviewURL);state._brokerDocPreviewURL=null}
  if(documentFile?.size&&!saved.data?.creci_document_url)throw new Error('O documento subiu, mas não ficou salvo no perfil. Tente salvar de novo.');
  const synced=await syncAndreProfile();
  if(synced)state.brokerProfile={...state.brokerProfile,...synced,photo_url:synced.photo_url||state.brokerProfile.photo_url||null};
  if(state._brokerPhotoPreviewURL){URL.revokeObjectURL(state._brokerPhotoPreviewURL);state._brokerPhotoPreviewURL=null}
  refreshProfileNavAvatar();page();say('Perfil atualizado. Os próximos anúncios já usarão esses dados.');
 }catch(error){say('Não foi possível salvar o perfil: '+(error.message||'erro desconhecido'),true)}
 finally{uxUploadDone(upHost);uxSetBusy(button,false)}
};
document.querySelectorAll('[data-analytics-broker-folder]').forEach(b=>b.onclick=()=>{analyticsState.brokerFolderId=b.dataset.analyticsBrokerFolder;analyticsState.groupId=null;analyticsState.visitorId=null;analyticsState.homeId=null;analyticsState.selecting=false;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-broker-back]').forEach(b=>b.onclick=()=>{analyticsState.brokerFolderId=null;analyticsState.visitorId=null;analyticsState.homeId=null;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-visitor]').forEach(b=>b.onclick=()=>{if(analyticsState.selecting){const id=b.dataset.analyticsVisitor;analyticsState.selected=analyticsState.selected.includes(id)?analyticsState.selected.filter(x=>x!==id):[...analyticsState.selected,id];page();return}analyticsState.visitorId=b.dataset.analyticsVisitor;analyticsState.homeId=null;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-visitor-back]').forEach(b=>b.onclick=()=>{analyticsState.visitorId=null;analyticsState.homeId=null;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-home]').forEach(b=>b.onclick=()=>{analyticsState.homeId=b.dataset.analyticsHome;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-assign-broker]').forEach(b=>b.onclick=()=>openAnalyticsBrokerAssignSheet(b.dataset.analyticsAssignBroker));document.querySelectorAll('[data-analytics-toggle-log]').forEach(b=>b.onclick=()=>{analyticsState.logOldestFirst=!analyticsState.logOldestFirst;page()});document.querySelectorAll('[data-analytics-home-back]').forEach(b=>b.onclick=()=>{analyticsState.homeId=null;page();window.scrollTo(0,0)});const analyticsRefresh=document.querySelector('#analytics-refresh');if(analyticsRefresh)analyticsRefresh.onclick=()=>{analyticsState.loaded=false;analyticsState.error='';analyticsGroupsLoad(true);loadAnalytics(true)};const analyticsMenuBtn=document.querySelector('#analytics-menu-btn');if(analyticsMenuBtn)analyticsMenuBtn.onclick=e=>{e.stopPropagation();const wrap=analyticsMenuBtn.closest('.analytics-fab-wrap');const open=wrap.classList.toggle('open');analyticsMenuBtn.setAttribute('aria-expanded',open?'true':'false')};const analyticsFabMenu=document.querySelector('.analytics-fab-menu');if(analyticsFabMenu)analyticsFabMenu.addEventListener('click',e=>e.stopPropagation());const analyticsMarkDevice=document.querySelector('#analytics-mark-device');if(analyticsMarkDevice)analyticsMarkDevice.onclick=()=>{const ownId=analyticsOwnVisitorId();if(!ownId){say('Este aparelho ainda não abriu um anúncio público, então não tem código de visitante para marcar. Abra um anúncio neste aparelho e volte aqui.',true);return}const ids=analyticsTeamIds();if(ids.includes(ownId)){analyticsSaveTeamIds(ids.filter(x=>x!==ownId));say('Este aparelho foi desmarcado da equipe.')}else{analyticsSaveTeamIds([...ids,ownId]);say('Este aparelho foi marcado como equipe.')}page()};const analyticsClearTeam=document.querySelector('#analytics-clear-team');if(analyticsClearTeam)analyticsClearTeam.onclick=()=>analyticsClear('team');const analyticsClearAll=document.querySelector('#analytics-clear-all');if(analyticsClearAll)analyticsClearAll.onclick=()=>analyticsClear('all');
const analyticsNewGroup=document.querySelector('#analytics-new-group');if(analyticsNewGroup)analyticsNewGroup.onclick=()=>openAnalyticsGroupNameSheet('Novo grupo','','Criar pasta',nome=>{const grupo=analyticsCreateGroup(nome);if(grupo)say('Pasta '+grupo.nome+' criada. Toque nos ••• de uma pessoa ou selecione várias pra jogar dentro.')});
const analyticsSelectMode=document.querySelector('#analytics-select-mode');if(analyticsSelectMode)analyticsSelectMode.onclick=()=>{analyticsState.selecting=true;analyticsState.selected=[];page()};
const analyticsSelectCancel=document.querySelector('#analytics-select-cancel');if(analyticsSelectCancel)analyticsSelectCancel.onclick=()=>{analyticsExitSelecting();page()};
const analyticsSelectAssign=document.querySelector('#analytics-select-assign');if(analyticsSelectAssign)analyticsSelectAssign.onclick=()=>openAnalyticsAssignSheet([...analyticsState.selected]);
document.querySelectorAll('[data-analytics-person-menu]').forEach(b=>b.onclick=e=>{e.stopPropagation();openAnalyticsAssignSheet([b.dataset.analyticsPersonMenu])});
document.querySelectorAll('[data-broker-message]').forEach(b=>b.onclick=async()=>{
 const session=await db.auth.getSession();const token=session.data.session?.access_token;
 if(!token){say('Entre novamente para enviar o aviso.',true);return}
 openBrokerMessage({homeId:b.dataset.brokerMessage,visitorIds:b.dataset.messageVisitors.split(','),title:analyticsHomeName(b.dataset.brokerMessage),token,onSuccess:()=>say('Aviso enviado ao anúncio.')});
});
document.querySelectorAll('[data-analytics-link-lead]').forEach(b=>b.onclick=()=>openAnalyticsLeadLinkSheet(b.dataset.analyticsLinkLead));
document.querySelectorAll('[data-analytics-assign-visitor]').forEach(b=>b.onclick=()=>openAnalyticsAssignSheet([b.dataset.analyticsAssignVisitor]));
document.querySelectorAll('[data-analytics-group]').forEach(b=>b.onclick=()=>{analyticsState.groupId=b.dataset.analyticsGroup;analyticsState.visitorId=null;analyticsState.homeId=null;analyticsExitSelecting();page();window.scrollTo(0,0)});
document.querySelectorAll('[data-analytics-group-menu]').forEach(b=>b.onclick=e=>{e.stopPropagation();openAnalyticsGroupMenuSheet(b.dataset.analyticsGroupMenu)});
document.querySelectorAll('[data-analytics-group-back]').forEach(b=>b.onclick=()=>{analyticsState.groupId=null;analyticsExitSelecting();page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-toggle-team]').forEach(b=>b.onclick=()=>{const id=b.dataset.analyticsToggleTeam;const ids=analyticsTeamIds();if(ids.includes(id)){analyticsSaveTeamIds(ids.filter(x=>x!==id));say('Visitante desmarcado da equipe.')}else{analyticsSaveTeamIds([...ids,id]);say('Visitante marcado como equipe.')}page()});document.querySelectorAll('[data-home-card]').forEach(card=>card.addEventListener('click',e=>{const target=e.target;if(target.closest&&target.closest('button,a,input,select,textarea,[role="button"],[role="link"],[data-open-public],[data-toggle-home-details],.menu,.menu-wrap'))return;const opener=card.querySelector('[data-open-public]');if(opener)openListingFromCard(card,publicListingUrl(opener.dataset.openPublic),e)}));document.querySelectorAll('[data-open-public]').forEach(el=>{const go=e=>{e?.preventDefault();openListingFromCard(el.closest('[data-home-card]')||el,publicListingUrl(el.dataset.openPublic),e)};el.onclick=go;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go(e)}}});document.querySelectorAll('[data-manage-prices]').forEach(b=>b.onclick=()=>openPriceManager(b.dataset.managePrices));document.querySelectorAll('[data-open-calendar]').forEach(b=>b.onclick=()=>openReservationCalendar(b.dataset.openCalendar));document.querySelectorAll('[data-retry-load]').forEach(b=>b.onclick=()=>load());setupAlphabetRails();document.querySelectorAll('[data-cal-home-picker]').forEach(b=>b.onclick=()=>openCalHomePicker());document.querySelectorAll('[data-cal-home-pick-inline]').forEach(b=>b.onclick=()=>{cal.homeId=b.dataset.calHomePickInline;cal.selStart=null;cal.selEnd=null;page();const panel=document.querySelector('.cal-panel');if(panel)panel.scrollIntoView({behavior:'smooth',block:'start'})});document.querySelectorAll('[data-cal-prev]').forEach(b=>b.onclick=()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()-1,1);page()});document.querySelectorAll('[data-cal-next]').forEach(b=>b.onclick=()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()+1,1);page()});document.querySelectorAll('.cal-grid').forEach(g=>attachMonthSwipe(g,()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()-1,1);page()},()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()+1,1);page()}));document.querySelectorAll('[data-cal-day]').forEach(b=>b.onclick=()=>{if(b.disabled)return;const d=b.dataset.calDay;const home=state.homes.find(h=>h.id===cal.homeId);const sel=calNextSelection(cal,d,home?calPackageForDay(home,d):null,calHolidayForDay(d));cal.selStart=sel.selStart;cal.selEnd=sel.selEnd;page()});document.querySelectorAll('[data-cal-clear]').forEach(b=>b.onclick=()=>{cal.selStart=null;cal.selEnd=null;page()});document.querySelectorAll('[data-cal-edit-base]').forEach(b=>b.onclick=()=>openPriceManager(b.dataset.calEditBase));document.querySelectorAll('[data-cal-edit-period]').forEach(b=>b.onclick=()=>openReservationCalendar(b.dataset.calEditPeriod));document.querySelectorAll('[data-cal-del-period]').forEach(b=>b.onclick=async()=>{if(!confirm('Excluir este período do calendário?'))return;const target=state.reservations.find(x=>x.id===b.dataset.calDelPeriod);if(!isOnline()||!sessionValid){if(target)await enqueueReservation({...target},target,true);state.reservations=state.reservations.filter(x=>x.id!==b.dataset.calDelPeriod);await snapshotNow();await updatePendingCount();page();say('Período excluído (offline — sincroniza quando a conexão voltar).');return}const {error}=await db.from('mare_reservas').delete().eq('id',b.dataset.calDelPeriod);if(error){say(error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==b.dataset.calDelPeriod);await stampPricesDatesUpdated(cal.homeId);snapshotNow();page();say('Período excluído.')});document.querySelectorAll('[data-cal-save-price]').forEach(b=>b.onclick=()=>askCalPriceMode());const calPriceInput=document.querySelector('#cal-price-input');if(calPriceInput)calPriceInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();askCalPriceMode()}};document.querySelectorAll('[data-cal-block]').forEach(b=>b.onclick=()=>setCalBlock(true));document.querySelectorAll('[data-cal-unblock]').forEach(b=>b.onclick=()=>setCalBlock(false));document.querySelectorAll('[data-share-public-link]').forEach(b=>b.onclick=e=>{e.stopPropagation();shareListing(b,b.dataset.sharePublicLink)});document.querySelectorAll('[data-copy-corner]').forEach(b=>b.onclick=e=>{e.stopPropagation();copyListingCorner(b)});document.querySelectorAll('[data-ask-review]').forEach(b=>b.onclick=async e=>{e.stopPropagation();const url=publicListingUrl(b.dataset.askReview)+'&avaliar=1#avaliar';if(await copyTextToClipboard(url)){uxIconSwap(b,'✓ Link copiado');say('Link de avaliação copiado! Manda pro hóspede 🙂')}else prompt('Copie o link para pedir avaliação:',url)});document.querySelectorAll('[data-pending-reviews]').forEach(b=>b.onclick=()=>openPendingReviews(b.dataset.pendingReviews));document.querySelectorAll('[data-new-home]').forEach(b=>b.onclick=()=>homeModal());document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>navigateWithMotion(b,()=>{state.page=b.dataset.goto;if(state.page==='acessos')analyticsState.refreshOnEnter=true;if(state.page==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}shell()}));document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>homeModal(state.homes.find(p=>p.id===b.dataset.edit)));document.querySelectorAll('[data-generate-contract]').forEach(b=>b.onclick=()=>askContractDates(b.dataset.generateContract,b));document.querySelectorAll('[data-delete-home]').forEach(b=>b.onclick=()=>deleteHome(b.dataset.deleteHome,b));
document.querySelectorAll('[data-toggle-home-details]').forEach(b=>b.onclick=e=>{e.stopPropagation();const card=b.closest('[data-home-card]');const details=card?.querySelector('[data-home-details]');if(!details)return;const expanded=b.getAttribute('aria-expanded')==='true';details.hidden=expanded;b.setAttribute('aria-expanded',String(!expanded));b.setAttribute('aria-label',expanded?'Mostrar detalhes do imóvel':'Ocultar detalhes do imóvel');const arrow=b.querySelector('span');if(arrow)arrow.textContent='⌄';card.classList.toggle('is-details-open',!expanded)});document.querySelectorAll('[data-card-menu]').forEach(b=>b.onclick=e=>{e.stopPropagation();const openMenu=document.querySelector('.menu.menu-portal.open');if(openMenu&&openMenu._uxAnchor===b){uxCloseCardMenus();return}const menu=b.parentElement.querySelector('.menu');if(menu)uxOpenCardMenu(menu,b)});
document.querySelectorAll('[data-remove-home]').forEach(b=>b.onclick=()=>{state.sensitiveHomeId=b.dataset.removeHome;state.page='sensivel';shell()});
document.querySelectorAll('[data-back-imoveis]').forEach(b=>b.onclick=()=>{state.page='imoveis';state.sensitiveHomeId=null;shell()});
document.querySelectorAll('[data-archive-home]').forEach(b=>b.onclick=()=>archiveHome(b.dataset.archiveHome,b));
document.querySelectorAll('[data-unarchive-home]').forEach(b=>b.onclick=()=>unarchiveHome(b.dataset.unarchiveHome,b));
document.querySelectorAll('[data-delete-home-start]').forEach(b=>b.onclick=()=>{const c=document.querySelector('#deleteConfirm');if(c)c.hidden=false;b.hidden=true});
document.querySelectorAll('[data-delete-home-cancel]').forEach(b=>b.onclick=()=>{const c=document.querySelector('#deleteConfirm');if(c)c.hidden=true;const s=document.querySelector('[data-delete-home-start]');if(s)s.hidden=false});
document.querySelectorAll('[data-delete-home-confirm]').forEach(b=>b.onclick=()=>{state.page='imoveis';state.sensitiveHomeId=null;runDeleteHome(b.dataset.deleteHomeConfirm,b)});
document.querySelectorAll('[data-view-mode]').forEach(b=>b.onclick=()=>{state.viewMode=b.dataset.viewMode;page()});setupListKeyboard();document.querySelectorAll('[data-home-sort]').forEach(b=>b.onclick=()=>{setHomeSort(b.dataset.homeSort);if(typeof biHaptic==='function')biHaptic(8);page()});
document.querySelectorAll('[data-status-filter]').forEach(b=>b.onclick=()=>{const wanted=b.dataset.statusFilter;if((wanted==='disponivel'||wanted==='reservado')&&!hasPeriod(state.filters)){openFocalCalendar({mode:'range',confirm:true,confirmLabel:'Ver '+(wanted==='disponivel'?'disponíveis':'reservados'),kicker:'SITUAÇÃO',title:'Escolha o período',subtitle:'Sem período não dá pra saber quem está '+(wanted==='disponivel'?'disponível':'reservado')+'. Escolha check-in e check-out.',startLabel:'Check-in',endLabel:'Check-out',initialStart:state.filterDraft.startDate||state.filters.startDate||null,initialEnd:state.filterDraft.endDate||state.filters.endDate||null,opener:b,onConfirm:(start,end)=>{state.filters={...state.filters,startDate:start,endDate:end};state.filterDraft={...state.filterDraft,startDate:start,endDate:end};state.statusFilter=wanted;page()}});return}state.statusFilter=wanted;page()});document.querySelectorAll('[data-card-status]').forEach(b=>b.onclick=e=>{e.stopPropagation();openReservationCalendar(b.dataset.cardStatus)});

if(!window.__bancoimobDocBound){window.__bancoimobDocBound=true;document.addEventListener('click',e=>{const master=e.target.closest?.('[data-select-all-home-access]');if(!master)return;const box=master.closest('.team-home-access');if(!box)return;const inputs=[...box.querySelectorAll('input[name="allowed_home_ids"]')];const allSelected=inputs.length>0&&inputs.every(i=>i.checked);inputs.forEach(i=>{i.checked=!allSelected});master.textContent=allSelected?'Selecionar todos os anúncios':'Limpar seleção';});const closeOverlays=()=>{const pm=document.querySelector('#profileMenu');if(pm&&!pm.hidden){pm.hidden=true;const pb=document.querySelector('#profileBtn');if(pb)pb.setAttribute('aria-expanded','false')}uxCloseCardMenus();document.querySelectorAll('.analytics-fab-wrap.open').forEach(w=>{w.classList.remove('open');const b=w.querySelector('#analytics-menu-btn');if(b)b.setAttribute('aria-expanded','false')});};document.addEventListener('click',e=>{closeOverlays()});document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const layers=[...document.querySelectorAll('.backdrop,.crop-backdrop,.room-backdrop')],top=layers[layers.length-1];if(top){const close=top.querySelector('[data-close],[data-cd-close],[data-crop-close],[data-room-close]');if(close){e.preventDefault();close.click();return}}const openMenu=document.querySelector('.menu.menu-portal.open');const anchor=openMenu&&openMenu._uxAnchor;const pm=document.querySelector('#profileMenu');const pmOpen=pm&&!pm.hidden;closeOverlays();if(anchor&&anchor.isConnected)anchor.focus({preventScroll:true});else if(pmOpen){const pb=document.querySelector('#profileBtn');if(pb)pb.focus({preventScroll:true})}});}document.querySelectorAll('[data-review-dismiss]').forEach(b=>b.onclick=()=>dismissReview(b.dataset.reviewDismiss));document.querySelectorAll('[data-review-edit]').forEach(b=>b.onclick=()=>homeModal(state.homes.find(p=>p.id===b.dataset.reviewEdit)));const teamAdd=document.querySelector('[data-team-add]'),teamModal=document.querySelector('#teamCreateModal');if(teamAdd&&teamModal)teamAdd.onclick=()=>{teamModal.hidden=false;teamModal.querySelector('[name="name"]')?.focus()};if(teamModal){teamModal.querySelector('[data-close]')?.addEventListener('click',()=>teamModal.hidden=true);teamModal.addEventListener('click',e=>{if(e.target===teamModal)teamModal.hidden=true})}const teamForm=document.querySelector('#team-create');if(teamForm)teamForm.onsubmit=async e=>{e.preventDefault();if(!requireOnline('criar acesso de corretor'))return;const f=new FormData(teamForm),button=teamForm.querySelector('button');uxSetBusy(button,true,'Criando…');try{const session=await db.auth.getSession();const response=await fetch('/api/team-users',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.data.session.access_token},body:JSON.stringify({name:f.get('name'),email:f.get('email'),password:f.get('password'),accessLevel:f.get('access_level'),canViewOwnerData:f.get('can_view_owner_data')==='on',allowedHomeIds:f.getAll('allowed_home_ids').map(String)})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível criar o acesso.');say('Acesso de corretor criado.');teamForm.reset();if(teamModal)teamModal.hidden=true;loadTeam()}catch(error){say(error.message,true)}finally{uxSetBusy(button,false);button.textContent='Criar conta'}};if(document.querySelector('#team-list'))loadTeam();document.querySelectorAll('[data-owner-edit]').forEach(b=>b.onclick=()=>ownerProfileModal(b.dataset.ownerEdit));document.querySelectorAll('[data-open-owner-profile]').forEach(b=>b.onclick=()=>ownerProfileModal(b.dataset.openOwnerProfile));const ownerSearch=document.querySelector('#owner-search');if(ownerSearch)ownerSearch.oninput=()=>{state.ownerSearch=ownerSearch.value;const pos=ownerSearch.selectionStart;page();const again=document.querySelector('#owner-search');if(again){again.focus();again.setSelectionRange(pos,pos)}};const ownerCardNew=document.querySelector('#owner-card-new');if(ownerCardNew)ownerCardNew.onclick=()=>{const name=prompt('Nome do proprietário');if(name&&name.trim())ownerProfileModal(name.trim())};const swipe=document.querySelector('[data-review-swipe]');
if(swipe){
 /* Revisão Rápida (Quick Review) melhorada: elástico além do limiar,
  * fundo/ícone crescendo com o progresso, limiar claro com vibração,
  * flick rápido também executa, retorno com spring e movimento
  * interrompível (tocar de novo no meio cancela a ação pendente).
  * Esquerda = editar (admin) / dispensar; direita = dispensar.
  * Os botões Dispensar/Revisar continuam na tela. */
 const wrap=swipe.closest('.review-swipe-wrap'),id=swipe.dataset.reviewSwipe,admin=isAdmin();
 let sx=0,sy=0,active=false,drag=false,dx=0,startT=0,crossed=false,pending=null;
 const spring='transform .26s cubic-bezier(.22,1,.36,1)';
 const rubber=(v,w)=>{const lim=w*.55;return Math.abs(v)<=lim?v:Math.sign(v)*(lim+(Math.abs(v)-lim)*.3)};
 const resetSwipe=()=>{swipe.style.transition=spring;swipe.style.transform='';if(wrap){wrap.classList.remove('swipe-show-dismiss','swipe-show-right');wrap.style.setProperty('--swipe-p','0')}};
 swipe.addEventListener('pointerdown',e=>{
  if(pending){clearTimeout(pending);pending=null;resetSwipe()}
  if(e.target.closest('button,a,input,textarea,select,.review-gallery-wrap'))return;
  if(e.pointerType==='mouse'&&e.button!==0)return;
  sx=e.clientX;sy=e.clientY;dx=0;active=true;drag=false;crossed=false;startT=performance.now();swipe.style.transition='none';
 });
 swipe.addEventListener('pointermove',e=>{
  if(!active)return;
  const mx=e.clientX-sx,my=e.clientY-sy;
  if(!drag){if(Math.abs(my)>8&&Math.abs(my)>=Math.abs(mx)){active=false;swipe.style.transition='';return}if(Math.abs(mx)<12||Math.abs(mx)<Math.abs(my)*1.5)return;drag=true;try{swipe.setPointerCapture(e.pointerId)}catch(_){}}
  dx=mx;const w=swipe.offsetWidth||1,shown=rubber(dx,w),threshold=Math.min(120,w*.28);
  swipe.style.transform='translateX('+shown+'px) rotate('+(shown/w*2.2)+'deg)';
  if(wrap){wrap.classList.toggle('swipe-show-dismiss',shown>8);wrap.classList.toggle('swipe-show-right',shown<-8);wrap.style.setProperty('--swipe-p',String(Math.min(1,Math.abs(dx)/threshold)))}
  const nowCrossed=Math.abs(dx)>=threshold;
  if(nowCrossed&&!crossed&&navigator.vibrate)navigator.vibrate(12);
  crossed=nowCrossed;
 });
 const endSwipe=()=>{
  if(!active)return;active=false;
  if(!drag){swipe.style.transition='';return}
  const w=swipe.offsetWidth||1,threshold=Math.min(120,w*.28);
  const flick=Math.abs(dx)>44&&(performance.now()-startT)<260;
  if(Math.abs(dx)<threshold&&!flick){resetSwipe();return}
  const dir=dx<0?-1:1;
  swipe.style.transition='transform .24s cubic-bezier(.22,1,.36,1)';
  swipe.style.transform='translateX('+(dir*1.25*w)+'px) rotate('+(dir*3)+'deg)';
  pending=setTimeout(()=>{pending=null;if(dir<0){if(admin)homeModal(state.homes.find(p=>p.id===id));else dismissReview(id)}else{dismissReview(id)}resetSwipe()},240);
 };
 swipe.addEventListener('pointerup',endSwipe);
 swipe.addEventListener('pointercancel',()=>{if(!active)return;active=false;resetSwipe()});
}
/* Slide options no cartão do imóvel (igual e-mail): direita revela
 * Proprietário (WhatsApp), esquerda revela Datas/calendário; deslize curto assenta aberto
 * e a opção revelada é tocável, longo executa direto. O menu •••
 * continua com todas as ações.
 * Rolamento vertical manda: touch-action:pan-y no cartão e trava de
 * direção — movimento com componente vertical relevante aborta o
 * deslize na hora e a página rola; só horizontal claro (bem maior que
 * o vertical) vira slide. A galeria de fotos fica fora do gesto: ela
 * tem o deslize horizontal próprio e o vertical sobre ela rola a
 * página pelo encadeamento nativo.
 * Executar é chamada direta, nunca clique sintético no item do menu:
 * o clique de supressão pós-arrasto (capture no cartão) engolia o
 * b.click() programático e nada acontecia. */
document.querySelectorAll('[data-home-card]').forEach(card=>{
 const wrap=card.closest('.home-swipe-wrap');if(!wrap||card.dataset.uxSwipe)return;card.dataset.uxSwipe='1';
 let sx=0,sy=0,active=false,drag=false,dx=0,openDir=0,suppress=false;
 const spring='transform .26s cubic-bezier(.22,1,.36,1)';
 const rubber=v=>{const lim=140;return Math.abs(v)<=lim?v:Math.sign(v)*(lim+(Math.abs(v)-lim)*.32)};
 const show=v=>{card.style.transform=v?'translateX('+v+'px)':'';wrap.classList.toggle('show-owner',v>10);wrap.classList.toggle('show-cal',v<-10)};
 const settle=dir=>{openDir=dir;card.style.transition=spring;wrap.classList.toggle('is-open-owner',dir===1);wrap.classList.toggle('is-open-cal',dir===-1);show(dir*112);if(dir)document.querySelectorAll('.home-swipe-wrap.is-open-owner,.home-swipe-wrap.is-open-cal').forEach(other=>{if(other!==wrap&&other._uxSettle)other._uxSettle(0)})};
 wrap._uxSettle=settle;
 const ownerBtn=wrap.querySelector('[data-slide-owner]'),calBtn=wrap.querySelector('[data-slide-calendar]');
 const executeOwner=()=>{if(!ownerBtn)return;settle(0);callOwnerWhatsapp(state.homes.find(h=>h.id===ownerBtn.dataset.slideOwner))};
 const executeCalendar=()=>{if(!calBtn)return;settle(0);openReservationCalendar(calBtn.dataset.slideCalendar)};
 if(ownerBtn)ownerBtn.onclick=e=>{e.stopPropagation();executeOwner()};
 if(calBtn)calBtn.onclick=e=>{e.stopPropagation();executeCalendar()};
 card.addEventListener('pointerdown',e=>{
  if(e.target.closest('input,textarea,select,[contenteditable],.menu'))return;
  if(e.pointerType==='mouse'&&e.button!==0)return;
  sx=e.clientX;sy=e.clientY;dx=0;active=true;drag=false;card.style.transition='none';
 });
 card.addEventListener('pointermove',e=>{
  if(!active)return;
  const mx=e.clientX-sx,my=e.clientY-sy;
  if(!drag){
   if(Math.abs(my)>10&&Math.abs(my)>=Math.abs(mx)){active=false;card.style.transition='';return}
   if(Math.abs(mx)<10||Math.abs(mx)<Math.abs(my)*1.2)return;
   drag=true;suppress=true;card.classList.add('is-swiping');try{card.setPointerCapture(e.pointerId)}catch(_){}
  }
  dx=mx;show(rubber(openDir*112+mx));
 });
 const finish=()=>{
  if(!active)return;active=false;card.classList.remove('is-swiping');
  setTimeout(()=>{suppress=false},60);
  if(!drag){card.style.transition='';if(openDir){suppress=true;settle(0)}return}
  const total=openDir*112+dx,w=card.offsetWidth||360;
  if(total>w*.35){executeOwner();return}
  if(total<-w*.35){executeCalendar();return}
  if(total>48)settle(1);else if(total<-48)settle(-1);else settle(0);
 };
 card.addEventListener('pointerup',finish);
 card.addEventListener('pointercancel',()=>{active=false;card.classList.remove('is-swiping');setTimeout(()=>{suppress=false},60);card.style.transition=spring;show(openDir*112)});
 card.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopPropagation()}},true);
});
document.querySelectorAll('.review-gallery-track').forEach(track=>{if(track.children.length<2)return;let index=0;track._timer=setInterval(()=>{if(!track.isConnected){clearInterval(track._timer);return}index=(index+1)%track.children.length;const el=track.children[index];if(el){const left=el.offsetLeft-track.offsetLeft-(track.clientWidth-el.clientWidth)/2;track.scrollTo({left:Math.max(0,left),behavior:'smooth'})}},4200)});// Os filtros são rascunhos até o clique explícito em Pesquisar.
setupHomeAlphaRail();
const searchInput=document.querySelector('#search');
 if(searchInput&&searchInput.value&&!document.querySelector('#search-clear')){const clearBtn=document.createElement('button');clearBtn.type='button';clearBtn.className='search-clear';clearBtn.id='search-clear';clearBtn.setAttribute('aria-label','Limpar busca');clearBtn.textContent='×';searchInput.after(clearBtn);clearBtn.onclick=()=>{state.searchDraft='';state.query='';biHaptic(8);page();const again=document.querySelector('#search');if(again)again.focus()};searchInput.addEventListener('keydown',e=>{if(e.key==='Escape'&&searchInput.value){e.preventDefault();clearBtn.onclick()}})}
 const ownerSearchClear=document.querySelector('#owner-search-clear,#owner-search-clear-empty');if(ownerSearchClear)ownerSearchClear.onclick=()=>{state.ownerSearch='';biHaptic(8);page();const again=document.querySelector('#owner-search');if(again)again.focus()};
if(searchInput){let searchTimer=null;searchInput.oninput=()=>{state.searchDraft=searchInput.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{state.query=state.searchDraft.trim();const pos=searchInput.selectionStart;page();const after=document.querySelector('#search');if(after){after.focus();try{after.setSelectionRange(pos,pos)}catch{}}},300)};searchInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();document.querySelector('#apply-search-lupa')?.click()}}}
document.querySelectorAll('[data-distance-chip]').forEach(b=>b.onclick=()=>{state.filterDraft.distance=b.dataset.distanceChip;page()});document.querySelectorAll('[data-price-range]').forEach(s=>s.onchange=()=>{const parts=s.value.split('-');state.filterDraft.minPrice=parts[0]||'';state.filterDraft.maxPrice=parts[1]||'';page()});
const openFilters=document.querySelector('#open-filters');
if(openFilters)openFilters.onclick=()=>{const panel=document.querySelector('.rental-filter-panel');const willOpen=!(panel?panel.open:state.filterPanelOpen);state.filterPanelOpen=willOpen;if(panel){panel.open=willOpen;if(willOpen)panel.scrollIntoView({behavior:'smooth',block:'start'})}syncFiltersFab()};
syncFiltersFab();
document.querySelectorAll('[data-filter]').forEach(input=>{
 const key=input.dataset.filter;
 input.addEventListener('change',()=>{
  let value=input.value;
  if(key==='minPrice'||key==='maxPrice'){
   const parsed=value===''?null:brlNumber(value);
   if(parsed!==null&&(!Number.isFinite(parsed)||parsed<0||parsed>200000)){say('Informe um valor entre R$ 0,00 e R$ 200.000,00.',true);input.value=brlInputText(state.filterDraft[key]);return}
   value=parsed===null?'':String(parsed);
   const other=key==='minPrice'?state.filterDraft.maxPrice:state.filterDraft.minPrice;
   if(value!==''&&other!==''&&((key==='minPrice'&&Number(value)>Number(other))||(key==='maxPrice'&&Number(value)<Number(other)))){say('O valor mínimo não pode superar o máximo.',true);input.value=brlInputText(state.filterDraft[key]);return}
   input.value=brlInputText(value);
  }
  state.filterDraft[key]=value;
  if(key==='startDate'&&value){
   // Ao escolher check-in dentro de um pacote cadastrado, completa o
   // check-out com o fim do pacote. Se houver pacotes conflitantes entre
   // imóveis diferentes, não escolhe uma data arbitrariamente.
   const packs=state.prices.filter(r=>r.tipo==='pacote'&&r.data_inicio&&r.data_fim&&value>=r.data_inicio&&value<r.data_fim);
   const exact=packs.filter(r=>r.data_inicio===value);
   const candidates=exact.length?exact:packs;
   const ends=[...new Set(candidates.map(r=>r.data_fim).filter(end=>end>value))];
   if(ends.length===1){
    state.filterDraft.endDate=ends[0];
    const checkout=document.querySelector('[data-filter="endDate"]');
    if(checkout){checkout.value=ends[0];checkout.min=value}
   }else if(ends.length>1){
    say('Há pacotes diferentes para essa data em imóveis distintos. Escolha o check-out manualmente.',true);
   }
  }
  if(key==='startDate'){
   const checkout=document.querySelector('[data-filter="endDate"]');
   if(checkout)checkout.min=value||'';
  }
  if(key==='minPrice'||key==='maxPrice'){const slider=document.querySelector('[data-price-slider="'+(key==='minPrice'?'min':'max')+'"]');if(slider)slider.value=String(value===''?(key==='minPrice'?0:200000):Math.min(200000,Number(value)))}
 });
});
document.querySelectorAll('[data-price-slider]').forEach(slider=>slider.addEventListener('input',()=>{
 const isMin=slider.dataset.priceSlider==='min',key=isMin?'minPrice':'maxPrice',otherKey=isMin?'maxPrice':'minPrice';
 const field=document.querySelector('[data-filter="'+key+'"]'),otherField=document.querySelector('[data-filter="'+otherKey+'"]'),otherSlider=document.querySelector('[data-price-slider="'+(isMin?'max':'min')+'"]');
 if(field)field.value=!isMin&&Number(slider.value)===200000?'':brlInputText(slider.value);
 state.filterDraft[key]=!isMin&&Number(slider.value)===200000?'':String(Number(slider.value));
 // Impede que os dois limites se cruzem durante o arraste do controle.
 if(otherSlider&&((isMin&&Number(slider.value)>Number(otherSlider.value))||(!isMin&&Number(slider.value)<Number(otherSlider.value)))){
  otherSlider.value=slider.value;
  if(otherField)otherField.value=brlInputText(slider.value);
  state.filterDraft[otherKey]=String(Number(slider.value));
 }
}));
const filterPanel=document.querySelector('.rental-filter-panel');
if(filterPanel)filterPanel.addEventListener('toggle',()=>{state.filterPanelOpen=filterPanel.open;syncFiltersFab()});
document.querySelectorAll('[data-filter-amenity]').forEach(input=>input.onchange=()=>{const name=input.dataset.filterAmenity;state.filterDraft.amenities=input.checked?[...state.filterDraft.amenities,name]:state.filterDraft.amenities.filter(value=>value!==name)});
const clearAllFilters=()=>{const empty={guests:'',bedrooms:'',suites:'',bathrooms:'',distance:'',bairro:'',type:'',owner:'',startDate:'',endDate:'',priceType:'',minPrice:'',maxPrice:'',amenities:[]};state.filters={...empty,amenities:[]};state.filterDraft={...empty,amenities:[]};state.query='';state.searchDraft='';state.statusFilter='todos';state.filterPanelOpen=false;page()};
const clearFilters=document.querySelector('#clear-filters');
if(clearFilters)clearFilters.onclick=clearAllFilters;
const clearFiltersEmpty=document.querySelector('#clear-filters-empty');
if(clearFiltersEmpty)clearFiltersEmpty.onclick=clearAllFilters;
const applySearch=(focusSearch=true)=>{
 const f=state.filterDraft;
 if(Boolean(f.startDate)!==Boolean(f.endDate)){say('Informe check-in e check-out para pesquisar disponibilidade.',true);return}
 if(f.startDate&&f.endDate&&f.endDate<=f.startDate){say('O check-out precisa ser posterior ao check-in.',true);return}
 if(!hasPeriod(f)&&(state.statusFilter==='disponivel'||state.statusFilter==='reservado'))state.statusFilter='todos';
 if(f.minPrice!==''&&f.maxPrice!==''&&Number(f.minPrice)>Number(f.maxPrice)){say('O valor mínimo não pode superar o máximo.',true);return}
  state.filters={...f,amenities:[...f.amenities]};state.query=String(state.searchDraft||'').trim();state.filterPanelOpen=false;page();if(!focusSearch)return;const searchAfter=document.querySelector('#search');if(searchAfter){searchAfter.focus();try{searchAfter.setSelectionRange(searchAfter.value.length,searchAfter.value.length)}catch{}}
};
document.querySelectorAll('#apply-search-panel').forEach(button=>button.onclick=()=>applySearch(true));const lupa=document.querySelector('#apply-search-lupa');if(lupa)lupa.onclick=()=>applySearch(false);const o=document.querySelector('#offer');if(o)o.onsubmit=e=>{
 e.preventDefault();const f=new FormData(o),start=String(f.get('inicio')||''),end=String(f.get('fim')||''),guests=Number(f.get('hospedes'));
 const nights=Math.round((new Date(end+'T12:00:00')-new Date(start+'T12:00:00'))/86400000),ids=f.getAll('home');
 if(!start||!end||end<=start||!Number.isInteger(guests)||guests<1||!ids.length){say('Confira as datas, os hóspedes e selecione pelo menos um imóvel.',true);return}
 const oversized=ids.map(id=>state.homes.find(p=>p.id===id)).filter(p=>p&&Number(p.capacidade)>0&&Number(p.capacidade)<guests);
 if(oversized.length){say('Capacidade insuficiente para: '+oversized.map(p=>p.titulo).join(', '),true);return}
 const out=['Olá'+(f.get('cliente')?' '+String(f.get('cliente')).trim():'')+'! Separei algumas opções para sua estadia.','','📅 '+date(start)+' a '+date(end)+' ('+nights+' diárias)',guests+' hóspedes',''];
 ids.forEach((id,i)=>{const p=state.homes.find(x=>x.id===id);if(!p)return;
  out.push('OPÇÃO '+(i+1)+' — '+p.titulo,(p.dormitorios||0)+' dormitórios'+(p.suites?' ('+p.suites+' suítes)':'')+' · até '+(p.capacidade||0)+' hóspedes · '+(p.bairro||'Juquehy'));
  (Array.isArray(p.comodidades)&&p.comodidades.length?p.comodidades:[p.piscina?'Piscina':'',p.area_gourmet?'Área gourmet':'',p.churrasqueira?'Churrasqueira':'',p.servico_praia?'Serviço de praia':''].filter(Boolean)).slice(0,4).forEach(x=>out.push(x));
  if(p.distancia_praia!==null&&p.distancia_praia!==undefined)out.push(p.distancia_praia+' m da praia');

 });
 
 state.message=out.join('\n');state.offerIds=ids;state.offerForm={cliente:f.get('cliente')||null,inicio:start,fim:end,hospedes:guests};page();
};const copy=document.querySelector('#copy');if(copy)copy.onclick=async()=>{if(await copyTextToClipboard(state.message)){uxIconSwap(copy,'✓ Copiado');say('Mensagem copiada!')}else say('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.',true)};const save=document.querySelector('#save-offer');if(save){save.disabled=!state.message;save.onclick=async()=>{if(!state.offerForm||!state.offerIds.length)return;uxSetBusy(save,true,'Salvando…');const d=state.offerForm;const {data,error}=await db.from('mare_ofertas').insert({cliente_nome:d.cliente,data_inicio:d.inicio,data_fim:d.fim,hospedes:d.hospedes,mensagem:state.message,status:'rascunho'}).select().single();if(error){say(error.message,true);save.disabled=false;save.textContent='Salvar oferta';return}const nights=Math.round((new Date(d.fim+'T12:00:00')-new Date(d.inicio+'T12:00:00'))/86400000);const rows=state.offerIds.map(id=>{const p=state.homes.find(x=>x.id===id);return {oferta_id:data.id,imovel_id:id,imovel_snapshot:{titulo:p.titulo,bairro:p.bairro,capacidade:p.capacidade,dormitorios:p.dormitorios}}});const result=await db.from('mare_oferta_imoveis').insert(rows);if(result.error){say('Oferta salva, mas houve falha ao vincular imóveis: '+result.error.message,true);save.disabled=false;save.textContent='Salvar oferta';return}say('Oferta salva no BancoImob.');save.textContent='Oferta salva ✓'}};const im=document.querySelector('#import');if(im)im.onsubmit=async e=>{e.preventDefault();if(!requireOnline('importar anúncio'))return;const f=new FormData(im);let existingHomeId=null;let importedUrl='';let importedImage='';let importedImages=[];let importedVideo='';let importedDescription='';let importedTitle='';let importedContactPhone='';let text=String(f.get('texto')||'');if(state.mode==='url'){importedUrl=String(f.get('url')||'').trim();const submit=im.querySelector('button');uxSetBusy(submit,true,'Lendo anúncio…');try{const response=await fetch('/api/import-url',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:importedUrl})});const raw=await response.text();let result;try{result=JSON.parse(raw)}catch{throw new Error('O leitor recebeu uma resposta inválida do servidor. Atualize a página e tente novamente; se continuar, use “Colar texto”.')}if(!response.ok)throw new Error(result?.error||'Não consegui ler esse link.');importedTitle=String(result.title||'').trim();importedDescription=String(result.description||'').trim();importedImage=String(result.image||'').trim();importedImages=Array.isArray(result.images)?result.images.filter(x=>typeof x==='string'&&/^https:\/\//i.test(x)):[];if(importedImage&&!importedImages.includes(importedImage))importedImages.unshift(importedImage);importedImages=[...new Set(importedImages)];importedVideo=String(result.video||'').trim();importedContactPhone=String(result.contactPhone||'').trim();text=[result.title,result.description,result.text,importedContactPhone?'Contato/WhatsApp informado na origem: '+importedContactPhone:''].filter(Boolean).join('\n');if(!text.trim())throw new Error('Não encontrei dados suficientes nessa página.');}catch(error){say(error.message||'Falha ao importar o link.',true);uxSetBusy(submit,false);submit.textContent='Preparar prévia →';return}uxSetBusy(submit,false);submit.textContent='Preparar prévia →'}if(!text.trim()){say('Cole o texto do anúncio.',true);return}const pick=rx=>text.match(rx)?.[1]?.trim()||'';const normalized=text.replace(/\s+/g,' ').trim();const titleMatch=normalized.match(/Anúncio #\d+ \(Ref\. Imobiliária:[^)]+\)\s+(.+?)\s+Copiar link/i)||normalized.match(/(?:^|\s)(\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)[^.!?]{0,100}(?:pé na areia|beira-mar|frente para o mar|piscina)?)/i);const descriptionMatch=normalized.match(/Descrição\s+(?:do\s+)?imóvel\s+(.+?)(?=\s+Ref\.\s*TemporadaLivre\s*:)/i)||normalized.match(/((?:Casa|Apartamento|Sobrado|Chácara|Imóvel)\s+para\s+(?:aluguel|locação)\s+de\s+temporada\b.+?)(?=\s+Ref\.\s*TemporadaLivre\s*:)/i)||normalized.match(/(Casa\s+para\s+aluguel\s+de\s+temporada\b.+?)(?=\s+(?:Copiar link|Compartilhar|Adicionar aos favoritos)\b|$)/i);const cleanDescription=(descriptionMatch?.[1]||importedDescription||'').replace(/\s+/g,' ').replace(/^(?:Descrição\s+(?:do\s+)?imóvel\s*)/i,'').trim().slice(0,4000);const featureTitle=cleanDescription.match(/(?:^|[.!?]\s*)([^.!?]{0,100}(?:\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)|pé na areia|frente para o mar|beira-mar)[^.!?]{0,100})/i)?.[1]?.trim();const rawTitle=(titleMatch?.[1]||featureTitle||importedTitle.replace(/^Casa em .+? para Aluguel de Temporada\s*/i,'')).replace(/\s*#\s*\d+\s*$/,'').replace(/\s+/g,' ').trim();const genericTitle=/^casa em juquehy.*(?:aluguel|loca[cç][aã]o).*temporada/i.test(rawTitle)||/^an[uú]ncio\b/i.test(rawTitle);const cleanTitle=(genericTitle?'':rawTitle).slice(0,160);const suites=pick(/(\d+)\s*su[ií]tes?/i);const bedrooms=pick(/(\d+)\s*(?:dormit[oó]rios?|quartos?)/i)||suites;const guests=pick(/(\d+)\s*(?:pessoas|h[oó]spedes)/i)||pick(/(?:capacidade)\s*[:\-]?\s*(?:até\s*)?(\d+)/i);const distance=pick(/(\d+)\s*m(?:etros?)?\s*(?:do\s+mar|da\s+praia)/i);const amenityRules=[[/piscina/i,'Piscina'],[/churrasqueira/i,'Churrasqueira'],[/área\s+gourmet/i,'Área gourmet'],[/serviço\s+de\s+praia/i,'Serviço de praia'],[/jacuzzi/i,'Jacuzzi'],[/pé\s+na\s+areia/i,'Pé na areia'],[/vista\s+para\s+o\s+mar/i,'Vista para o mar'],[/ar[- ]condicionado|\b(a\/c|ar condicionado)\b/i,'Climatizada']];const amenities=amenityRules.filter(([pattern])=>pattern.test(normalized)).map(([,name])=>name);state.draft={texto:text,descricao:[cleanDescription,importedContactPhone?'Contato/WhatsApp: '+importedContactPhone:''].filter(Boolean).join('\n').slice(0,4000),titulo:cleanTitle||[pick(/(\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)[^.!?]{0,80}(?:pé na areia|frente para o mar|beira-mar)?)/i),pick(/(pé na areia[^.!?]{0,80})/i)].filter(Boolean).join(' ')||'Imóvel para temporada',bairro:pick(/\b(Juquehy|Barra do Una|Maresias|Boiçucanga|Camburi)\b/i),capacidade:guests,dormitorios:bedrooms,suites,distancia_praia:distance,comodidades:amenities,images:importedImages};document.querySelector('#draft').innerHTML=`<form id="review" class="form">${state.draft.images.length?'<div class="import-gallery-preview"><b>Fotos encontradas ('+state.draft.images.length+') — desmarque as que não são do imóvel</b><div>'+state.draft.images.map((src,i)=>'<figure><img src="'+safe(src)+'" alt="Foto '+(i+1)+'" loading="lazy" onerror="this.parentElement.classList.add(\'image-unavailable\');this.style.display=\'none\'" decoding="async"><figcaption>'+(i===0?'★ Capa ':'Foto '+(i+1)+' ')+'</figcaption><label class="import-photo-keep"><input type="checkbox" data-import-photo="'+i+'" checked> Manter</label></figure>').join('')+'</div></div>':'<div class="import-gallery-empty">Nenhuma foto foi detectada neste link. Se o anúncio bloquear as imagens, você poderá adicioná-las manualmente ao cadastro.</div>'}<label>Nome do anúncio</label><input name="titulo" value="${safe(state.draft.titulo)}" required><label>Apelido privado </label><input name="apelido_privado" placeholder="Casa da esquina"><small class="field-help">Nunca será exibido em anúncios, links públicos, compartilhamentos ou PDFs.</small><label>Bairro</label><input name="bairro" value="${safe(state.draft.bairro)}"><div class="row"><div><label>Hóspedes</label><input name="capacidade" type="number" min="1" value="${safe(state.draft.capacidade)}" required></div><div><label>Dormitórios</label><input name="dormitorios" type="number" min="0" value="${safe(state.draft.dormitorios)}" required></div></div><div class="row"><div><label>Suítes</label><input name="suites" type="number" min="0" value="${safe(state.draft.suites)}"></div><div><label>Distância da praia (m)</label><input name="distancia_praia" type="number" min="0" value="${safe(state.draft.distancia_praia)}"></div></div><label>Descrição do imóvel</label><textarea name="descricao" rows="4">${safe(state.draft.descricao)}</textarea><button class="btn primary full">Salvar imóvel</button></form>`;document.querySelector('#review').onsubmit=async ev=>{ev.preventDefault();if(!requireOnline('salvar o imóvel importado'))return;const reviewForm=ev.currentTarget,saveButton=reviewForm.querySelector('button[type="submit"]');if(saveButton){uxSetBusy(saveButton,true,'Salvando imóvel…')}const warnings=[];try{const d=new FormData(reviewForm);if(importedUrl){const existing=await db.from('mare_imoveis').select('id').eq('user_id',state.user.id).eq('url_origem',importedUrl).limit(1);if(existing.error)throw new Error('Não foi possível verificar se o imóvel já existe: '+existing.error.message);if(existing.data?.length){const existingId=existing.data[0].id;const existingPhotos=await db.from('mare_fotos_imovel').select('id',{count:'exact',head:true}).eq('imovel_id',existingId);if(existingPhotos.error)throw new Error('Não foi possível conferir as fotos do imóvel existente: '+existingPhotos.error.message);if((existingPhotos.count||0)>0){say('Este imóvel já está cadastrado e já possui fotos.');if(saveButton){saveButton.disabled=false;saveButton.textContent='Salvar imóvel'}return}existingHomeId=existingId;}}let homeId=existingHomeId;if(homeId){const update=await db.from('mare_imoveis').update({titulo:String(d.get('titulo')||'').trim(),apelido_privado:String(d.get('apelido_privado')||'').trim()||null,bairro:String(d.get('bairro')||'').trim()||null,capacidade:Number(d.get('capacidade')),dormitorios:Number(d.get('dormitorios')),suites:Number(d.get('suites')||0),distancia_praia:d.get('distancia_praia')?Number(d.get('distancia_praia')):null,comodidades:state.draft.comodidades||[],piscina:(state.draft.comodidades||[]).includes('Piscina'),churrasqueira:(state.draft.comodidades||[]).includes('Churrasqueira'),area_gourmet:(state.draft.comodidades||[]).includes('Área gourmet'),servico_praia:(state.draft.comodidades||[]).includes('Serviço de praia'),descricao:String(d.get('descricao')||''),url_origem:importedUrl||null}).eq('id',homeId).eq('user_id',state.user.id);if(update.error)throw new Error('Não foi possível atualizar o imóvel existente: '+update.error.message)}else{const {data:home,error}=await db.from('mare_imoveis').insert({user_id:state.user.id,titulo:String(d.get('titulo')||'').trim(),apelido_privado:String(d.get('apelido_privado')||'').trim()||null,bairro:String(d.get('bairro')||'').trim()||null,capacidade:Number(d.get('capacidade')),dormitorios:Number(d.get('dormitorios')),descricao:String(d.get('descricao')||''),url_origem:importedUrl||null}).select('id').single();if(error)throw new Error('Não foi possível salvar o imóvel: '+error.message);homeId=home.id;}const keptImages=importedImages.filter((_,index)=>{const box=reviewForm.querySelector('[data-import-photo="'+index+'"]');return !box||box.checked;});
if(keptImages.length){
 const photoRows=keptImages.map((imageUrl,index)=>({user_id:state.user.id,imovel_id:homeId,url:imageUrl,legenda:'Foto importada '+(index+1),ordem:index,capa:index===0}));
 // Grave primeiro os vínculos para que as fotos já apareçam no catálogo, mesmo se a cópia ao Storage demorar.
 const photoInsert=await db.from('mare_fotos_imovel').insert(photoRows).select('id,ordem,url');
 if(photoInsert.error){
  warnings.push('As fotos foram detectadas, mas não puderam ser vinculadas ao imóvel: '+photoInsert.error.message);
 }else{
  const savedRows=photoInsert.data||[];
  if(savedRows.length)setTimeout(()=>tagPhotosByIds(savedRows.map(r=>r.id),{quiet:true}).catch(()=>{}),1500);
  const copyOne=async row=>{
   try{
    const imageResponse=await fetch('/api/import-image',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({listingUrl:importedUrl,imageUrl:row.url})});
    if(!imageResponse.ok)throw new Error('cópia indisponível');
    const blob=await imageResponse.blob();
    if(!blob.type.startsWith('image/'))throw new Error('arquivo não é imagem');
    const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'})[blob.type]||'jpg';
    const path=state.user.id+'/'+homeId+'/importada-'+crypto.randomUUID()+'.'+ext;
    const uploaded=await db.storage.from('mare-imoveis').upload(path,blob,{contentType:blob.type,upsert:false});
    if(uploaded.error)throw uploaded.error;
    const savedUrl=db.storage.from('mare-imoveis').getPublicUrl(path).data.publicUrl;
    const updated=await db.from('mare_fotos_imovel').update({url:savedUrl}).eq('id',row.id);
    if(updated.error)warnings.push('A foto '+(row.ordem+1)+' ficou vinculada pelo link original.');
   }catch{
    // O vínculo original já está salvo; falhar ao copiar não remove a foto do imóvel.
   }
  };
  for(let i=0;i<savedRows.length;i+=4)await Promise.all(savedRows.slice(i,i+4).map(copyOne));
 }
}
if(videoEmbedUrl(importedVideo)){const videoInsert=await db.from('mare_fotos_imovel').insert({user_id:state.user.id,imovel_id:homeId,url:importedVideo,legenda:'VIDEO',ordem:1,capa:false});if(videoInsert.error)warnings.push('O vídeo não pôde ser vinculado: '+videoInsert.error.message)}
const imported=await db.from('mare_importacoes').insert({user_id:state.user.id,origem_tipo:importedUrl?'url':'texto',url_origem:importedUrl||null,texto_original:text,status:'concluida'});if(imported.error)warnings.push('O imóvel foi salvo, mas o histórico da importação não foi registrado: '+imported.error.message);state.page='imoveis';await load();say(warnings.length?'Imóvel salvo, com avisos: '+warnings.join(' · '):'Imóvel salvo com sucesso.');}catch(error){say(error?.message||'Não foi possível salvar a importação. Tente novamente.',true);if(saveButton){saveButton.disabled=false;saveButton.textContent='Salvar imóvel'}}};};}

/* DADOS CONTRATUAIS: perfis de proprietários (mare_owner_profiles). Os perfis
 * só existem via rota server-side (RLS service_role). O endereço contratual
 * do imóvel (mare_contract_property_details) é preenchido e salvo no
 * Contract Generator, na hora de gerar o contrato, via api/contract-handoff. */
const OWNER_BANKS=[['','Selecione o banco'],['001','001 = Banco do Brasil'],['033','033 = Santander'],['077','077 = Inter'],['104','104 = Caixa Econômica Federal'],['208','208 = BTG Pactual'],['212','212 = Banco Original'],['237','237 = Bradesco'],['260','260 = Nubank'],['290','290 = PagBank'],['336','336 = C6 Bank'],['341','341 = Itaú'],['403','403 = Cora'],['748','748 = Sicredi'],['756','756 = Sicoob']];
const bankOptionsHtml=selected=>OWNER_BANKS.map(([v,l])=>'<option value="'+v+'" '+(String(selected||'')===v?'selected':'')+'>'+l+'</option>').join('');
let ownerProfilesLoaded=false,ownerProfilesPromise=null;
async function ensureOwnerProfiles(silent){
  if(ownerProfilesLoaded)return state.ownerProfiles;
  if(ownerProfilesPromise)return ownerProfilesPromise;
  if(!silent)uxProgressStart();
  ownerProfilesPromise=(async()=>{
  try{
    const session=await db.auth.getSession();
    const token=session.data.session?.access_token;
    if(token){const response=await fetch('/api/owner-profile?action=list',{headers:{Authorization:'Bearer '+token}});
    const data=await response.json();
    if(response.ok&&Array.isArray(data.owners)){state.ownerProfiles=data.owners;ownerProfilesLoaded=true;}}
    /* Sem token ou resposta ruim NÃO marca como carregado: a próxima
     * chamada (abrir Proprietários, deslizar) tenta de novo. Marcar
     * aqui fazia os contatos sumirem a sessão inteira. */
  }catch(e){/* idem: degrada agora, tenta de novo depois */}
  if(!silent)uxProgressStop();
  return state.ownerProfiles;
  })();
  try{return await ownerProfilesPromise}finally{ownerProfilesPromise=null}
}
/* Relação proprietário do imóvel (nome curto) -> perfil com dados
 * contratuais (nome completo): mesmo critério do handoff do CG.
 * Só resolve quando um único perfil com dados casa (prefixo ou grafia
 * próxima do primeiro nome); ambíguo não associa. */
const normOwnerName=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const ownerEditDistance=(a,b)=>{if(Math.abs(a.length-b.length)>1)return 2;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=b.length;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur}return prev[b.length]};
const ownerHasData=o=>{const d=o?.details||{};return Boolean(d.cpf||d.cnpj||d.rg||d.street||d.cep||d.account||d.pix||d.job||d.civil||d.whatsapp)};
/* WhatsApp do proprietário é um token (baú trancado): o valor guardado nunca
 * é interpretado nem reescrito. A única derivação é montar o link do botão
 * na hora de exibir; se não der um link válido, o botão simplesmente não
 * aparece e o token fica como está. */
const ownerWhatsappHref=token=>{const digits=String(token||'').replace(/\D/g,'');if(digits.length===10||digits.length===11)return 'https://wa.me/55'+digits;if((digits.length===12||digits.length===13)&&digits.startsWith('55'))return 'https://wa.me/'+digits;return ''};
const ownerProfileForName=name=>{
  const input=normOwnerName(name);if(!input)return null;
  const matches=(state.ownerProfiles||[]).filter(o=>{
    const cand=normOwnerName(o.owner_name);
    if(cand===input||cand.startsWith(input+' '))return true;
    const it=input.split(' '),ct=cand.split(' ');
    return it[0].length>=4&&ownerEditDistance(it[0],ct[0])<=1&&it.slice(1).every((t,i)=>ct[i+1]===t);
  });
  const withData=matches.filter(ownerHasData);
  if(withData.length===1)return withData[0];
  if(!withData.length&&matches.length===1)return matches[0];
  return null;
};
/* Chamar o proprietário no WhatsApp a partir do cartão: a janela abre
 * ainda dentro do toque (senão o navegador bloqueia o popup depois do
 * await) e só então recebe o link; sem número cadastrado, fecha a
 * janela e abre o perfil para preencher. */
async function callOwnerWhatsapp(home){
  if(!home||!home.proprietario){say('Este imóvel não tem proprietário cadastrado.',true);return}
  const win=window.open('','_blank');
  await ensureOwnerProfiles();
  const profile=ownerProfileForName(home.proprietario);
  const href=ownerWhatsappHref(profile?.details?.whatsapp);
  if(href){biHaptic(10);if(win){win.opener=null;win.location.href=href}else location.href=href}
  else{if(win)win.close();say('Sem WhatsApp cadastrado para '+home.proprietario+'. Preencha no perfil do proprietário.',true);ownerProfileModal(home.proprietario)}
}
const ownerOptionsHtml=current=>{
  const names=new Map();
  (state.ownerProfiles||[]).forEach(o=>{const n=String(o.owner_name||'').trim();if(n)names.set(n.toLowerCase(),n)});
  state.homes.forEach(h=>{const n=String(h.proprietario||'').trim();if(!n)return;const profile=ownerProfileForName(n);const label=profile?String(profile.owner_name||'').trim():n;if(label&&!names.has(label.toLowerCase()))names.set(label.toLowerCase(),label)});
  if(current&&![...names.values()].includes(current))names.set(String(current).toLowerCase(),current);
  return [...names.values()].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(n=>'<option value="'+safe(n)+'"'+(n===current?' selected':'')+'>'+safe(n)+'</option>').join('');
};
function ownersPage(){
  const before=state.ownerProfiles.length;
  ensureOwnerProfiles().then(list=>{if(state.page==='proprietarios'&&(list.length!==before||state._ownersSkeleton)){state._ownersSkeleton=false;page()}});
  const byKey=new Map();
  (state.ownerProfiles||[]).forEach(o=>{const n=String(o.owner_name||'').trim();if(n)byKey.set(n.toLowerCase(),{name:n,hasData:ownerHasData(o),whatsapp:o.details?.whatsapp})});
  state.homes.forEach(h=>{const n=String(h.proprietario||'').trim();if(!n||byKey.has(n.toLowerCase()))return;const profile=ownerProfileForName(n);if(profile&&ownerHasData(profile))return;byKey.set(n.toLowerCase(),{name:n,hasData:false})});
  [...byKey.values()].forEach(o=>{if(o.hasData)return;const profile=ownerProfileForName(o.name);if(profile&&ownerHasData(profile)&&normOwnerName(profile.owner_name)!==normOwnerName(o.name))byKey.delete(o.name.toLowerCase())});
  const list=[...byKey.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const q=String(state.ownerSearch||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const visible=list.filter(o=>!q||o.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(q));
  if((state.loading||!ownerProfilesLoaded)&&!list.length){state._ownersSkeleton=true;return '<div class="heading"><div><small class="kicker">CONTRATOS</small><h1>Proprietários</h1></div></div><section class="panel owner-panel" data-skel aria-busy="true" aria-label="Carregando proprietários"><div class="owner-panel-head"><div class="owner-search-wrap"><input class="owner-search" type="search" disabled aria-hidden="true" placeholder="Buscar proprietário…" tabindex="-1"></div></div><div class="owner-cards" aria-hidden="true">'+Array.from({length:Math.max(6,Math.ceil(window.innerWidth/140))},()=>'<div class="owner-card skel-owner-card"><span class="owner-avatar skeleton skel-owner-avatar"></span><span class="skeleton skel-line skel-w-owner-name"></span><span class="skeleton skel-line skel-w-owner-sub"></span></div>').join('')+'</div></section>'}
  return '<div class="heading"><div><small class="kicker">CONTRATOS</small><h1>Proprietários</h1></div></div>'
  +'<section class="panel owner-panel"><div class="owner-panel-head"><div class="owner-search-wrap"><input class="owner-search" id="owner-search" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar proprietário…" aria-label="Buscar proprietário" value="'+safe(state.ownerSearch||'')+'">'+(state.ownerSearch?'<button type="button" class="search-clear" id="owner-search-clear" aria-label="Limpar busca">×</button>':'')+'</div></div>'
  +'<div class="owner-cards">'+(isAdmin()?'<button type="button" class="owner-card blank" id="owner-card-new"><span class="owner-avatar">+</span><b>Cadastrar novo</b><small>proprietário</small></button>':'')
  +visible.map(o=>{const wa=ownerWhatsappHref(o.whatsapp);return '<div class="owner-card"><button type="button" class="owner-card-main" data-owner-edit="'+safe(o.name)+'"><span class="owner-avatar"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5v.5H4z"/></svg></span><b>'+highlightSearch(o.name,state.ownerSearch)+'</b><small>'+(o.hasData?'dados salvos':'só o nome')+'</small></button>'+(wa?'<a class="owner-whatsapp" href="'+safe(wa)+'" target="_blank" rel="noopener noreferrer">Chamar no WhatsApp</a>':'')+'</div>'}).join('')
  +(q&&!visible.length?'<div class="owner-empty" role="status"><b>Nenhum proprietário com “'+safe(state.ownerSearch)+'”</b><span>Confira a grafia ou limpe a busca para ver todos.</span><button type="button" class="btn secondary" id="owner-search-clear-empty">Limpar busca</button></div>':list.length?'':'<p class="field-help">Nenhum proprietário cadastrado.</p>')
  +'</div></section>';
}
async function ownerProfileModal(ownerName){
  await ensureOwnerProfiles();
  const existing=(state.ownerProfiles||[]).find(o=>String(o.owner_name||'').toLowerCase()===String(ownerName||'').toLowerCase());
  const d=existing?.details||{};
  const ov=document.createElement('div');ov.className='backdrop';
  ov.innerHTML=`<section class="modal"><div class="modal-head"><div><small class="kicker">PROPRIETÁRIOS</small><h2>Dados contratuais</h2></div><button data-close aria-label="Fechar">×</button></div><form id="owner-profile-form" class="form"><div><label>Nome do proprietário</label><input name="ownerName" value="${safe(ownerName||'')}" required placeholder="Nome completo ou razão social"></div><div><label>Tipo</label><select name="kind"><option value="PF" ${d.kind!=='PJ'?'selected':''}>Pessoa física</option><option value="PJ" ${d.kind==='PJ'?'selected':''}>Pessoa jurídica</option></select></div><div><label>WhatsApp do proprietário (interno)</label><input name="whatsapp" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" value="${safe(d.whatsapp||'')}" placeholder="(12) 98888-8888"></div><div class="row"><div><label>RG</label><input name="rg" value="${safe(d.rg||'')}"></div><div><label>CPF</label><input name="cpf" value="${safe(d.cpf||'')}" maxlength="14"></div></div><div class="row"><div><label>CNPJ</label><input name="cnpj" value="${safe(d.cnpj||'')}"></div><div><label>Representante legal</label><input name="repName" value="${safe(d.repName||'')}"></div></div><div class="row"><div><label>RG do representante</label><input name="repRg" value="${safe(d.repRg||'')}"></div><div><label>CPF do representante</label><input name="repCpf" value="${safe(d.repCpf||'')}"></div></div><div class="row"><div><label>Estado civil</label><select name="civil">${['','solteiro(a)','casado(a)','divorciado(a)','viúvo(a)','união estável'].map(v=>'<option value="'+v+'" '+(String(d.civil||'')===v?'selected':'')+'>'+(v||'Selecione')+'</option>').join('')}</select></div><div><label>Profissão</label><input name="job" value="${safe(d.job||'')}"></div></div><h3>Endereço</h3><div class="row"><div><label>CEP</label><input name="cep" value="${safe(d.cep||'')}" maxlength="9" inputmode="numeric"></div><div><label>Logradouro</label><input name="street" value="${safe(d.street||'')}"></div></div><div class="row"><div><label>Número</label><input name="number" value="${safe(d.number||'')}"></div><div><label>Complemento</label><input name="comp" value="${safe(d.comp||'')}"></div></div><div class="row"><div><label>Bairro</label><input name="bairro" value="${safe(d.bairro||'')}"></div><div><label>Cidade</label><input name="city" value="${safe(d.city||'')}"></div></div><div class="row"><div><label>UF</label><input name="uf" maxlength="2" value="${safe(d.uf||'')}"></div></div><h3>Dados bancários</h3><div class="row"><div><label>Banco</label><select name="bankCode">${bankOptionsHtml(d.bankCode)}</select></div><div><label>Agência</label><input name="agency" value="${safe(d.agency||'')}"></div></div><div class="row"><div><label>Tipo de conta</label><select name="accountType"><option ${d.accountType!=='Poupança'?'selected':''}>CC (Corrente)</option><option ${d.accountType==='Poupança'?'selected':''}>Poupança</option></select></div><div><label>Conta</label><input name="account" value="${safe(d.account||'')}"></div></div><div><label>PIX</label><input name="pix" value="${safe(d.pix||'')}"></div><div class="actions"><button type="button" class="btn secondary" data-close>Cancelar</button><button class="btn primary" type="submit">Salvar dados contratuais</button></div></form></section>`;
  document.body.append(ov);
  ov.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>uxClose(ov));
  ov.onclick=e=>{if(e.target===ov)uxClose(ov)};
  const cepInput=ov.querySelector('[name="cep"]');
  if(cepInput){
    cepInput.addEventListener('input',()=>{const x=cepInput.value.replace(/\D/g,'').slice(0,8);cepInput.value=x.length>5?x.slice(0,5)+'-'+x.slice(5):x});
    cepInput.addEventListener('blur',async()=>{const cep=cepInput.value.replace(/\D/g,'');if(cep.length!==8)return;try{const r=await fetch('https://viacep.com.br/ws/'+cep+'/json/');const o=await r.json();if(o.erro)return;const set=(n,v)=>{const el=ov.querySelector('[name="'+n+'"]');if(el)el.value=v||''};set('street',o.logradouro);set('bairro',o.bairro);set('city',o.localidade);set('uf',o.uf);}catch(e){}});
  }
  const form=ov.querySelector('#owner-profile-form');
  form.onsubmit=async e=>{
    e.preventDefault();
    const f=new FormData(form),button=form.querySelector('button[type="submit"]');
    const details={};
    ['kind','rg','cpf','cnpj','repName','repRg','repCpf','civil','job','cep','street','number','comp','bairro','city','uf','bankCode','agency','accountType','account','pix'].forEach(k=>{const v=String(f.get(k)||'').trim();if(v)details[k]=v});
    /* Token: transfere exatamente como digitado, sem trim nem máscara.
     * A chave vai sempre (vazia = apagar de propósito); cliente antigo que
     * nem envia a chave não apaga o token no servidor. */
    details.whatsapp=String(f.get('whatsapp')??'');
    uxSetBusy(button,true,'Salvando…');
    try{
      const session=await db.auth.getSession();
      const response=await fetch('/api/owner-profile',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+(session.data.session?.access_token||'')},body:JSON.stringify({action:'save',ownerName:f.get('ownerName'),details})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'Não foi possível salvar os dados contratuais.');
      const saved=result.owner||{};
      const key=String(saved.owner_key||'').toLowerCase();
      const idx=state.ownerProfiles.findIndex(o=>String(o.owner_key||'').toLowerCase()===key);
      const row={owner_key:saved.owner_key,owner_name:saved.owner_name||String(f.get('ownerName')||'').trim(),details:details,updated_at:saved.updated_at||new Date().toISOString()};
      if(idx>=0)state.ownerProfiles[idx]=row;else state.ownerProfiles.push(row);
      uxClose(ov);
      say('Dados contratuais salvos.');
      if(state.page==='proprietarios')page();
    }catch(error){say(error.message||'Não foi possível salvar os dados contratuais.',true)}
    finally{uxSetBusy(button,false);button.textContent='Salvar dados contratuais';}
  };
}

/* FORMULÁRIO DO IMÓVEL: guarda dados de anúncio, características e mídia. */
function homeModal(p=null){
const ov=document.createElement('div');ov.className='backdrop';
const _restore=restoreDraft;restoreDraft=null;
let photoItems=(_restore?_restore.photoItems:state.photos.filter(f=>f.imovel_id===p?.id).map(f=>({kind:'saved',...f}))).filter(x=>!mediaIsLegacyVideo(x));
let removedPhotos=_restore?[..._restore.removedPhotos]:[];let newFiles=_restore?[..._restore.newFiles]:[];
if(p?.id&&pendingMedia[p.id]?.length){const _pend=pendingMedia[p.id];delete pendingMedia[p.id];for(const _item of _pend){photoItems.push(_item);if(_item.file&&!newFiles.includes(_item.file))newFiles.push(_item.file)}}
let descGen=null;let savedWhileGenerating=null;
const amenityOptions=['Piscina','Piscina privativa','Churrasqueira','Área gourmet','Serviço de praia','Jacuzzi','Pé na areia','Vista para o mar','Climatizada','Ar-condicionado','Wi-Fi','Piscina aquecida','Sauna','Lareira','Academia','Quadra de tênis','Condomínio fechado','Pet friendly','Vaga de garagem','Cozinha equipada','Máquina de lavar','Varanda','Sala de jogos','Berço infantil','Banheira infantil','Ducha externa','Jardim','Sacada','TV a cabo','Internet fibra'];
let amenityOrder=Array.isArray(p?.comodidades)&&p.comodidades.length?[...p.comodidades]:[p?.piscina?'Piscina':'',p?.churrasqueira?'Churrasqueira':'',p?.area_gourmet?'Área gourmet':'',p?.servico_praia?'Serviço de praia':''].filter(Boolean);
const amenityOrderHtml=()=>'<div class="amenity-order-list">'+(amenityOrder.length?amenityOrder.map((name,index)=>'<div class="amenity-order-item"><span>'+safe(index+1)+'. '+safe(name)+'</span><div><button type="button" data-amenity-up="'+index+'" '+(index===0?'disabled':'')+'>↑</button><button type="button" data-amenity-down="'+index+'" '+(index===amenityOrder.length-1?'disabled':'')+'>↓</button></div></div>').join(''):'<p class="muted">Marque as comodidades acima. As quatro primeiras ficam em destaque no anúncio.</p>')+'</div>';
const renderAmenities=()=>{const slot=ov.querySelector('#amenity-order-slot');if(slot)slot.innerHTML=amenityOrderHtml();ov.querySelectorAll('[data-amenity-up]').forEach(b=>b.onclick=()=>moveAmenity(Number(b.dataset.amenityUp),-1));ov.querySelectorAll('[data-amenity-down]').forEach(b=>b.onclick=()=>moveAmenity(Number(b.dataset.amenityDown),1))};
const moveAmenity=(index,delta)=>{const target=index+delta;if(target<0||target>=amenityOrder.length)return;[amenityOrder[index],amenityOrder[target]]=[amenityOrder[target],amenityOrder[index]];renderAmenities()};
const ordered=()=>photoItems;
const photoHtml=()=>{const photoOnly=photoItems.filter(x=>!mediaIsVideo(x));const firstPhotoIndex=photoOnly.findIndex(x=>!mediaIsVideo(x));return '<div class="photo-manager"><div class="photo-manager-head"><b>Fotos</b><span>'+photoOnly.length+' foto(s)</span>'+(p?.id&&photoItems.some(x=>x.kind==='saved')?'<button type="button" class="btn secondary" data-tag-rooms-ia>✦ Etiquetar com IA</button><button type="button" class="btn secondary" data-sort-rooms>Ordenar galeria</button><button type="button" class="btn secondary" data-organize-rooms>Organizar por cômodo</button>':'')+'</div><p>Arraste para ordenar. A primeira foto será a capa do anúncio. Toque numa foto salva para marcar o cômodo dela.</p><div class="photo-grid">'+photoOnly.map((photo)=>{const index=photoItems.indexOf(photo);return '<div class="photo-tile" draggable="true" data-photo-drag="'+index+'">'+mediaMarkup(photo,index)+'<span class="photo-order">'+(photoOnly.indexOf(photo)===firstPhotoIndex?'★ CAPA':(photoOnly.indexOf(photo)+1))+'</span>'+(photo.kind==='saved'&&photo.ambiente?'<span class="photo-room-badge">'+roomLabel(photo.ambiente)+'</span>':'')+'<div class="photo-controls"><button type="button" data-photo-crop="'+index+'" '+(mediaIsVideo(photo)?'disabled':'')+'>✂ Corte</button><button type="button" data-photo-up="'+index+'" '+(index===0?'disabled':'')+' aria-label="Mover mídia para cima">↑</button><button type="button" data-photo-down="'+index+'" '+(index===photoItems.length-1?'disabled':'')+' aria-label="Mover mídia para baixo">↓</button><button type="button" class="remove-photo" data-photo-remove="'+index+'" aria-label="Remover mídia">×</button></div></div>'}).join('')+(!photoOnly.length?'<div class="photo-empty">Nenhuma foto adicionada ainda.<br><span>Escolha imagens do imóvel.</span></div>':'')+'</div></div>'};
const renderPhotos=()=>{const host=ov.querySelector('#photo-manager-slot');if(host)host.innerHTML=photoHtml();wirePhotos()};
const openPhotoCrop=index=>{
 const photo=photoItems[index];if(!photo||mediaIsVideo(photo))return;
 const initial=photo.crop||readPhotoCrop(photo.url),source=photo.preview||String(photo.url||'').split('#')[0];
 const layer=document.createElement('div');layer.className='crop-backdrop';
 layer.innerHTML='<section class="crop-dialog" role="dialog" aria-modal="true"><div class="crop-dialog-head"><div><b>Ajustar enquadramento</b><small>O recorte será publicado no anúncio. A foto original será preservada.</small></div><button type="button" data-crop-close aria-label="Fechar">×</button></div><div class="crop-preview" data-crop-pan><img alt="Prévia do recorte" loading="lazy" decoding="async"></div><p class="crop-pan-hint">☝ Arraste a foto com a mãozinha para reposicionar.</p><label>Zoom <output data-crop-zoom-value></output><input type="range" data-crop-zoom min="1" max="3" step=".05"></label><div class="crop-dialog-actions"><button type="button" class="btn secondary" data-crop-reset>Centralizar posição</button><button type="button" class="btn primary" data-crop-save>Aplicar corte</button></div></section>';
 document.body.append(layer);const preview=layer.querySelector('[data-crop-pan]'),img=layer.querySelector('.crop-preview img');img.src=source;
 const zoom=layer.querySelector('[data-crop-zoom]'),x={value:initial.x},y={value:initial.y};
 const paint=()=>{const z=Number(zoom.value)||1;img.style.objectFit='cover';img.style.objectPosition='center';img.style.transform='translate('+((50-x.value)*(z-1))+'%, '+((50-y.value)*(z-1))+'%) scale('+z+')';layer.querySelector('[data-crop-zoom-value]').textContent=z.toFixed(2)+'×'};
 const set=(v)=>{zoom.value=v.zoom;x.value=v.x;y.value=v.y;paint()};set(initial);
 zoom.oninput=paint;
 let pointer=null,lastX=0,lastY=0;
 preview.onpointerdown=e=>{pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;preview.setPointerCapture(pointer);preview.classList.add('is-panning');e.preventDefault()};
 preview.onpointermove=e=>{if(pointer!==e.pointerId)return;const rect=preview.getBoundingClientRect(),dx=e.clientX-lastX,dy=e.clientY-lastY;if(Math.abs(dx)>0&&Number(zoom.value)<=1)zoom.value=1.25;x.value=Math.max(0,Math.min(100,x.value-dx/rect.width*100));y.value=Math.max(0,Math.min(100,y.value-dy/rect.height*100));lastX=e.clientX;lastY=e.clientY;paint()};
 const stopPan=e=>{if(pointer!==null&&e.pointerId===pointer){pointer=null;preview.classList.remove('is-panning')}};
 preview.onpointerup=stopPan;preview.onpointercancel=stopPan;
 const close=()=>uxClose(layer);layer.querySelector('[data-crop-close]').onclick=close;
 layer.onclick=e=>{if(e.target===layer)close()};
 layer.querySelector('[data-crop-reset]').onclick=()=>{x.value=50;y.value=50;paint()};
 layer.querySelector('[data-crop-save]').onclick=()=>{photo.crop={zoom:Number(zoom.value),x:Number(x.value),y:Number(y.value),applied:true};close();renderPhotos()};
};
const wirePhotos=()=>{const orgBtn=ov.querySelector('[data-organize-rooms]');if(orgBtn)orgBtn.onclick=()=>openRoomOrganizer(p.id,null,renderPhotos);const tagBtn=ov.querySelector('[data-tag-rooms-ia]');if(tagBtn)tagBtn.onclick=async()=>{const ids=photoItems.filter(x=>x.kind==='saved'&&!x.ambiente&&!mediaIsVideo(x)).map(x=>x.id);if(!ids.length){say('Todas as fotos deste imóvel já têm cômodo ✓');return}uxSetBusy(tagBtn,true,'Etiquetando…');await tagPhotosByIds(ids);photoItems.forEach(x=>{const sp=state.photos.find(f=>f.id===x.id);if(sp&&sp.ambiente)x.ambiente=sp.ambiente});renderPhotos()};const sortBtn=ov.querySelector('[data-sort-rooms]');if(sortBtn)sortBtn.onclick=()=>{const order=['fachada','piscina','sala','cozinha','suite','quarto','banheiro','varanda','churrasqueira','sauna','area-externa','garagem','vista','outros'];const before=[...photoItems];const rank=x=>{const i=order.indexOf(x.ambiente||'');return i<0?order.length:i};photoItems=[...photoItems].sort((a,b)=>rank(a)-rank(b));renderPhotos();sayUndo('Galeria ordenada por cômodo. Salva ao tocar em Salvar alterações.',()=>{photoItems=before;renderPhotos()})};ov.querySelectorAll('[data-photo-crop]').forEach(btn=>btn.onclick=()=>openPhotoCrop(Number(btn.dataset.photoCrop)));ov.querySelectorAll('[data-photo-up]').forEach(btn=>btn.onclick=()=>movePhoto(Number(btn.dataset.photoUp),-1));ov.querySelectorAll('[data-photo-down]').forEach(btn=>btn.onclick=()=>movePhoto(Number(btn.dataset.photoDown),1));ov.querySelectorAll('[data-photo-remove]').forEach(btn=>btn.onclick=()=>removePhoto(Number(btn.dataset.photoRemove)));let dragging=null;ov.querySelectorAll('[data-photo-drag]').forEach(tile=>{tile.ondragstart=e=>{dragging=Number(tile.dataset.photoDrag);e.dataTransfer.effectAllowed='move';tile.classList.add('dragging')};tile.ondragend=()=>{dragging=null;tile.classList.remove('dragging')};tile.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='move'};tile.ondrop=e=>{e.preventDefault();const target=Number(tile.dataset.photoDrag);if(dragging!==null&&dragging!==target){const moved=photoItems.splice(dragging,1)[0];photoItems.splice(target,0,moved);dragging=null;renderPhotos()}};let touchStart=null,touchMoved=false;tile.ontouchstart=e=>{dragging=Number(tile.dataset.photoDrag);tile.classList.add('dragging');const t=e.touches?.[0];touchStart=t?{x:t.clientX,y:t.clientY}:null;touchMoved=false};tile.ontouchmove=e=>{const t=e.touches?.[0];if(touchStart&&t&&Math.hypot(t.clientX-touchStart.x,t.clientY-touchStart.y)>12)touchMoved=true};tile.ontouchend=e=>{if(dragging===null)return;const wasDrag=touchMoved;const t=e.changedTouches?.[0],targetTile=t?document.elementFromPoint(t.clientX,t.clientY)?.closest('[data-photo-drag]'):null,target=Number(targetTile?.dataset.photoDrag);if(wasDrag&&targetTile&&Number.isInteger(target)&&target!==dragging){const moved=photoItems.splice(dragging,1)[0];photoItems.splice(target,0,moved)}dragging=null;tile.classList.remove('dragging');if(wasDrag)renderPhotos()};tile.onclick=e=>{if(e.target.closest('.photo-controls'))return;const item=photoItems[Number(tile.dataset.photoDrag)];if(p?.id&&item?.kind==='saved'&&item.id)openRoomOrganizer(p.id,item.id,renderPhotos)}})};
const movePhoto=(index,delta)=>{const target=index+delta;if(target<0||target>=photoItems.length)return;[photoItems[index],photoItems[target]]=[photoItems[target],photoItems[index]];renderPhotos()};
const removePhoto=index=>{const photo=photoItems[index];if(!photo)return;if(photo.kind==='saved')removedPhotos.push(photo);else if(photo.kind==='new'){URL.revokeObjectURL(photo.preview);newFiles=newFiles.filter(file=>file!==photo.file)}photoItems.splice(index,1);renderPhotos()};
ov.innerHTML=`<section class="modal"><div class="modal-head"><div><small class="kicker">IMÓVEIS</small><h2>${p?'Editar imóvel':'Novo imóvel'}</h2></div><button data-close aria-label="Fechar">×</button></div><form id="home-form" class="form"><div><label>Nome do anúncio</label><input name="titulo" value="${safe(p?.titulo||'')}" required placeholder="Casa Azul — Juquehy"></div><div><label>Apelido privado </label><input name="apelido_privado" value="${safe(p?.apelido_privado||'')}" placeholder="Casa da esquina"></div><div class="row"><div><label>Bairro</label><input name="bairro" value="${safe(p?.bairro||'')}"></div><div><label>Proprietário (interno)</label><input name="proprietario" list="owner-pick-list" value="${safe(p?.proprietario||'')}" placeholder="Nome do proprietário" autocomplete="off"><datalist id="owner-pick-list">${ownerOptionsHtml(p?.proprietario)}</datalist></div></div><div><label>Capacidade de hóspedes</label><input name="capacidade" type="number" min="1" value="${p?.capacidade||''}" required></div></div><div class="row"><div><label>Dormitórios</label><input name="dormitorios" type="number" min="0" value="${p?.dormitorios??''}" required></div><div><label>Suítes</label><input name="suites" type="number" min="0" value="${p?.suites??0}"></div></div><div><label>Distância da praia (m)</label><input name="distancia_praia" type="number" min="0" value="${p?.distancia_praia??''}"></div><section class="property-detail-editor"><h3>Características detalhadas</h3><div class="row"><div><label>Tipo de imóvel</label><select name="tipo_imovel"><option value="">Selecione</option>${['Casa','Apartamento','Cobertura','Condomínio','Flat','Chalé'].map(v=>'<option '+(p?.detalhes?.tipo_imovel===v?'selected':'')+'>'+v+'</option>').join('')}</select></div><div><label>Banheiros</label><input name="banheiros" type="number" min="0" value="${p?.detalhes?.banheiros??''}"></div></div><div class="row"><div><label>Vagas de garagem</label><input name="vagas" type="number" min="0" value="${p?.detalhes?.vagas??''}"></div><div><label>Área útil (m²)</label><input name="area_m2" type="number" min="0" value="${p?.detalhes?.area_m2??''}"></div></div><div class="row"><div><label>Check-in</label><input name="checkin" value="${safe(p?.detalhes?.checkin||'')}" placeholder="Ex.: 16h"></div><div><label>Check-out</label><input name="checkout" value="${safe(p?.detalhes?.checkout||'')}" placeholder="Ex.: 13h"></div></div><label>Configuração das camas</label><textarea name="camas" rows="2" placeholder="Ex.: Suíte 1: cama de casal e solteiro; suíte 2: cama de casal">${safe(Array.isArray(p?.camas)?p.camas.join('\n'):p?.detalhes?.camas||'')}</textarea><label>Regras e observações</label><textarea name="regras" rows="2" placeholder="Ex.: Não permite festas; levar roupa de cama e banho">${safe(p?.detalhes?.regras||'')}</textarea><label>Informações adicionais</label><textarea name="observacoes" rows="2" placeholder="O que mais o hóspede precisa saber?">${safe(p?.detalhes?.observacoes||'')}</textarea></section><div class="amenity-editor"><label>Comodidades que valorizam o imóvel</label><div class="amenity-checks">${amenityOptions.map(name=>'<label><input type="checkbox" data-amenity="'+safe(name)+'" '+(amenityOrder.includes(name)?'checked':'')+'> '+safe(name)+'</label>').join('')}<label><input type="checkbox" name="ativo" ${p?.ativo!==false?'checked':''}> Ativo</label></div><p>Você pode mudar a ordem abaixo. As quatro primeiras ficam em destaque no anúncio.</p><div id="amenity-order-slot">${amenityOrderHtml()}</div></div><div class="description-ai-head"><label>Descrição do imóvel</label><button type="button" class="btn secondary" id="generate-description">✦ Gerar descrição com IA</button></div><textarea name="descricao" rows="5">${safe(p?.descricao||'')}</textarea><small class="field-help">A IA usa os dados cadastrados e o rascunho digitado como base. Revise o texto antes de salvar.</small><div id="photo-manager-slot">${photoHtml()}</div><label class="upload-zone" for="home-photos"><span class="upload-icon">＋</span><b>Adicionar fotos</b><small>Toque para escolher uma ou várias imagens</small><small>JPG, PNG ou WebP · até 25 MB por foto</small></label><input id="home-photos" name="fotos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden><div><label>Vídeo do YouTube <small>(opcional)</small></label><input id="home-youtube" type="url" inputmode="url" placeholder="Cole o link do YouTube (youtube.com ou youtu.be)" value="${safe((photoItems.find(x=>mediaIsYouTube(x))||{}).url||'')}"><small class="field-help">O vídeo fica hospedado no YouTube e aparece incorporado no anúncio. Sem link, nenhuma opção de vídeo aparece. Apague o link para tirar o vídeo.</small></div><div class="actions"><button type="button" class="btn secondary" data-close>Cancelar</button><button class="btn primary" type="submit">${p?'Salvar alterações':'Cadastrar imóvel'}</button></div></form></section>`;
document.body.append(ov);ensureOwnerProfiles().then(()=>{const dl=ov.querySelector('#owner-pick-list');if(dl)dl.innerHTML=ownerOptionsHtml(ov.querySelector('[name="proprietario"]')?.value||'');});const descField=ov.querySelector('[name="descricao"]');if(descField)descField.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='b'){e.preventDefault();const start=descField.selectionStart,end=descField.selectionEnd,selected=descField.value.slice(start,end);if(selected){descField.setRangeText('**'+selected+'**',start,end,'select')}else{descField.setRangeText('****',start,end,'end');descField.setSelectionRange(start+2,start+2)}}});const aiButton=ov.querySelector('#generate-description');if(aiButton)aiButton.onclick=()=>{if(!requireOnline('gerar descrição com IA'))return;const form=ov.querySelector('#home-form'),fd=new FormData(form),draft=String(fd.get('descricao')||'').trim(),details={titulo:fd.get('titulo'),bairro:fd.get('bairro'),capacidade:fd.get('capacidade'),dormitorios:fd.get('dormitorios'),suites:fd.get('suites'),distancia_praia:fd.get('distancia_praia'),comodidades:amenityOrder,tipo_imovel:fd.get('tipo_imovel'),banheiros:fd.get('banheiros'),vagas:fd.get('vagas'),area_m2:fd.get('area_m2'),camas:fd.get('camas'),checkin:fd.get('checkin'),checkout:fd.get('checkout'),regras:fd.get('regras'),observacoes:draft?('Rascunho da descrição, escrito pelo corretor — use como base e melhore: '+draft+(String(fd.get('observacoes')||'').trim()?'\nInformações adicionais: '+String(fd.get('observacoes')||'').trim():'')):fd.get('observacoes'),ar_condicionado:amenityOrder.includes('Ar-condicionado'),wifi:amenityOrder.includes('Wi-Fi'),pet_friendly:amenityOrder.includes('Pet friendly'),piscina_privativa:amenityOrder.includes('Piscina privativa'),cozinha_equipada:amenityOrder.includes('Cozinha equipada'),maquina_lavar:amenityOrder.includes('Máquina de lavar'),sala_jogos:amenityOrder.includes('Sala de jogos'),berco_infantil:amenityOrder.includes('Berço infantil'),varanda:amenityOrder.includes('Varanda')||amenityOrder.includes('Sacada'),vista_mar:amenityOrder.includes('Vista para o mar')};if(!details.titulo&&!draft&&!details.comodidades.length){say('Preencha alguns dados do imóvel (ou escreva um rascunho da descrição) antes de gerar.',true);return}if(descGen){say('A descrição já está sendo gerada em segundo plano.',true);return}uxSetBusy(aiButton,true,'Gerando em segundo plano…');const gen={draft};descGen=gen;(async()=>{try{const session=await db.auth.getSession();const response=await fetch('/api/generate-description',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+(session.data.session?.access_token||'')},body:JSON.stringify({property:details})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível gerar a descrição.');const text=String(result.description||'').trim();if(!text)throw new Error('A IA não devolveu uma descrição.');if(descGen!==gen)return;if(document.body.contains(ov)){const ta=form.elements.descricao;if(ta&&ta.value.trim()===draft){ta.value=text;say('Descrição gerada. Revise antes de salvar.')}else say('Descrição gerada, mas o texto foi alterado — toque em Gerar novamente para aplicar.',true)}else if(savedWhileGenerating){const swg=savedWhileGenerating;if(String(swg.descricao||'').trim()===draft){const realId=swg.tempId?resolvedHomeIds[swg.tempId]:swg.homeId;if(realId)applyGeneratedDescription(realId,{text:text,draft:draft});else if(swg.tempId)pendingDescByTempId[swg.tempId]={text:text,draft:draft}}}}catch(error){if(document.body.contains(ov))say(error.message||'Falha ao gerar descrição.',true)}finally{if(descGen===gen)descGen=null;uxSetBusy(aiButton,false)}})();};ov.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>{uxClose(ov,()=>newFiles.forEach(file=>URL.revokeObjectURL(file.preview)))});wirePhotos();ov.querySelectorAll('[data-amenity]').forEach(input=>input.onchange=()=>{const name=input.dataset.amenity;if(input.checked&&!amenityOrder.includes(name))amenityOrder.push(name);else if(!input.checked)amenityOrder=amenityOrder.filter(x=>x!==name);renderAmenities()});renderAmenities();
ov.querySelector('#home-youtube').onchange=e=>{const videoUrl=e.target.value.trim();const existing=photoItems.filter(x=>mediaIsYouTube(x));if(videoUrl&&!videoEmbedUrl(videoUrl)){say('Cole um link do YouTube (youtube.com ou youtu.be).',true);e.target.value=(existing[0]||{}).url||'';return}for(const item of existing){photoItems.splice(photoItems.indexOf(item),1);if(item.kind==='saved')removedPhotos.push(item)}if(videoUrl){const same=existing.find(x=>x.url===videoUrl);if(same&&same.kind==='saved'){photoItems.push(same);removedPhotos.splice(removedPhotos.indexOf(same),1)}else photoItems.push({kind:'video',url:videoUrl,legenda:'VIDEO'})}};
ov.querySelector('[name="fotos"]').onchange=e=>{const files=Array.from(e.target.files||[]);if(files.some(file=>!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024)){say('Use fotos JPG, PNG ou WebP de até 25 MB cada.',true);e.target.value='';return}for(const file of files){file.preview=URL.createObjectURL(file);newFiles.push(file);photoItems.push({kind:'new',file,preview:file.preview})}e.target.value='';renderPhotos();if(!isOnline())say('Foto nova só sobe com internet. Os campos do imóvel salvam offline normalmente.',true)};ov.querySelector('#home-form').onsubmit=async e=>{
 e.preventDefault();
 const f=new FormData(e.target),d={titulo:f.get('titulo').trim(),apelido_privado:String(f.get('apelido_privado')||'').trim()||null,bairro:f.get('bairro').trim()||null,proprietario:f.get('proprietario').trim()||null,updated_at:new Date().toISOString(),capacidade:Number(f.get('capacidade')),dormitorios:Number(f.get('dormitorios')),suites:Number(f.get('suites')||0),distancia_praia:f.get('distancia_praia')?Number(f.get('distancia_praia')):null,comodidades:amenityOrder,camas:String(f.get('camas')||'').split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),detalhes:{tipo_imovel:String(f.get('tipo_imovel')||''),banheiros:Number(f.get('banheiros')||0),vagas:Number(f.get('vagas')||0),area_m2:Number(f.get('area_m2')||0),checkin:String(f.get('checkin')||''),checkout:String(f.get('checkout')||''),camas:String(f.get('camas')||''),regras:String(f.get('regras')||''),observacoes:String(f.get('observacoes')||''),ar_condicionado:amenityOrder.includes('Ar-condicionado'),wifi:amenityOrder.includes('Wi-Fi'),pet_friendly:amenityOrder.includes('Pet friendly'),piscina_privativa:amenityOrder.includes('Piscina privativa'),vaga_garagem:amenityOrder.includes('Vaga de garagem'),cozinha_equipada:amenityOrder.includes('Cozinha equipada'),maquina_lavar:amenityOrder.includes('Máquina de lavar'),sala_jogos:amenityOrder.includes('Sala de jogos'),berco_infantil:amenityOrder.includes('Berço infantil'),varanda:amenityOrder.includes('Varanda')||amenityOrder.includes('Sacada'),vista_mar:amenityOrder.includes('Vista para o mar')},piscina:amenityOrder.includes('Piscina'),churrasqueira:amenityOrder.includes('Churrasqueira'),area_gourmet:amenityOrder.includes('Área gourmet'),servico_praia:amenityOrder.includes('Serviço de praia'),ativo:f.has('ativo'),descricao:f.get('descricao').trim()||null};
 if(!isOnline()||!sessionValid){
  /* Edição offline permitida e enfileirada (Andre, 2026-12-18):
   * texto, capacidade, comodidades, status etc. salvam sem internet
   * e sincronizam quando ela voltar. Foto nova/remover/reordenar e
   * imóvel novo precisam de conexão, com aviso claro. */
  if(!p?.id||String(p.id).startsWith('tmp-')){say('Sem internet: cadastrar imóvel novo precisa de conexão. Editar os que já estão salvos funciona offline.',true);return;}
  const savedOrder=state.photos.filter(x=>x.imovel_id===p.id).slice().sort((a,b)=>Number(a.ordem||0)-Number(b.ordem||0)).map(x=>x.id).join('|');
  const currentOrder=photoItems.filter(x=>x.kind==='saved').map(x=>x.id).join('|');
  const photoChanged=newFiles.length>0||removedPhotos.length>0||savedOrder!==currentOrder||photoItems.some(x=>x.crop&&x.crop.applied);
  if(photoChanged&&!confirm('Sem internet: foto nova, remover ou reordenar fotos precisa de conexão e NÃO vai salvar agora.\n\nSalvar só os campos do imóvel (texto, capacidade, comodidades…) na fila offline?'))return;
  const home=state.homes.find(h=>h.id===p.id)||p;
  const fields={...d};delete fields.updated_at;
  await enqueueHomeEdit(home,fields);
  Object.assign(home,fields);
  await snapshotNow();
  await updatePendingCount();
  uxClose(ov);
  shell();
  say('Alterações guardadas (offline — sincroniza quando a conexão voltar).');
  return;
 }
 const submit=e.target.querySelector('button[type="submit"]');
 uxSetBusy(submit,true,'Salvando…');
 const tempId=p?.id||('tmp-'+crypto.randomUUID());
 if(descGen)savedWhileGenerating={homeId:p?.id||null,tempId:p?null:tempId,descricao:d.descricao||''};
 const draft={d:d,p:p?{...p}:null,realId:p?.id||null,tempId:tempId,isEdit:!!p,photoItems:photoItems,removedPhotos:[...removedPhotos],newFiles:[...newFiles]};
 const firstImageIndex=photoItems.findIndex(photo=>!mediaIsVideo(photo));
 const optimisticPhotos=[];
 photoItems.forEach((photo,i)=>{
  const isCover=!mediaIsVideo(photo)&&i===firstImageIndex;
  if(photo.kind==='saved'){
   const sp=state.photos.find(x=>x.id===photo.id);
   if(sp){photo._oldOrder=sp.ordem;photo._oldCover=sp.capa;sp.ordem=i;sp.capa=isCover;sp._pending=true;}
  }else{
   const op={id:'tmp-photo-'+tempId+'-'+i,imovel_id:tempId,url:photo.preview||photo.url,legenda:photo.kind==='video'?'VIDEO':(photo.file?photo.file.name:'Foto'),ordem:i,capa:isCover,_pending:true};
   photo._optimistic=op;optimisticPhotos.push(op);
  }
 });
 const removedIds=new Set(removedPhotos.map(x=>x.id));
 if(removedIds.size)syncRemovedPhotoIds[tempId]=removedIds;
 state.photos=state.photos.filter(x=>!removedIds.has(x.id));
 state.photos.push(...optimisticPhotos);
 const optimisticHome={...d,id:tempId,created_at:p?.created_at||new Date().toISOString(),_syncing:true,_optimistic:true};
 if(p){const idx=state.homes.findIndex(h=>h.id===p.id);if(idx>=0)state.homes[idx]=optimisticHome;else state.homes.unshift(optimisticHome)}
 else state.homes.unshift(optimisticHome);
 bgSync[tempId]={total:photoItems.length+removedPhotos.length,done:0,failed:0};
 uxClose(ov);
 shell();
 saveHomeInBackground(draft);
};
}
/* SALVAMENTO EM BACKGROUND (cadastrar/editar): o registro do imovel e
 * salvo primeiro; as midias sobem depois, em paralelo e com retry. */
async function saveHomeInBackground(draft){
 const {d,photoItems,removedPhotos,tempId,isEdit,realId}=draft;
 let savedId=null;
 try{
  const r=isEdit?await dbOk(db.from('mare_imoveis').update(d).eq('id',realId).select('id').single()):await dbOk(db.from('mare_imoveis').insert(d).select('id').single());
  savedId=isEdit?realId:r.data.id;
  if(!isEdit){
   resolvedHomeIds[tempId]=savedId;
   const home=state.homes.find(h=>h.id===tempId);if(home)home.id=savedId;
   state.photos.forEach(f=>{if(f.imovel_id===tempId)f.imovel_id=savedId});
   if(bgSync[tempId]){bgSync[savedId]=bgSync[tempId];delete bgSync[tempId];}
   if(syncRemovedPhotoIds[tempId]){syncRemovedPhotoIds[savedId]=syncRemovedPhotoIds[tempId];delete syncRemovedPhotoIds[tempId];}
   const syncEl=document.querySelector('[data-sync-home="'+CSS.escape(tempId)+'"]');if(syncEl)syncEl.dataset.syncHome=savedId;
   if(pendingDescByTempId[tempId]){const pd=pendingDescByTempId[tempId];delete pendingDescByTempId[tempId];applyGeneratedDescription(savedId,pd);}
  }
  const home=state.homes.find(h=>h.id===savedId);if(home)delete home._syncing;
 }catch(error){
  /* Rede caiu no meio do salvamento de uma EDIÇÃO: os campos vão
   * para a fila offline (nada se perde); foto nova continua
   * precisando de internet e fica pendente para tentar de novo. */
  if(isEdit&&draft.p&&isNetworkError(error)){
   const fields={...d};delete fields.updated_at;
   await enqueueHomeEdit(draft.p,fields);
   const home=state.homes.find(h=>h.id===realId);
   if(home){Object.assign(home,fields);delete home._syncing;}
   delete bgSync[tempId];delete bgSync[realId];
   await snapshotNow();await updatePendingCount();
   if(state.page==='imoveis')shell();
   say('Conexão caiu — alterações guardadas offline e sincronizam quando ela voltar.',true);
   return;
  }
  rollbackOptimisticSave(draft);
  restoreDraft=draft;
  if(state.page==='imoveis')shell();
  homeModal({...d,id:isEdit?realId:null});
  say('Não foi possível salvar: '+(error.message||'erro de conexão')+'. Seus dados foram mantidos — confira e toque em Salvar novamente.',true);
  return;
 }
 let sync=null;
 try{sync=await syncHomeMedia(savedId,photoItems,removedPhotos);
  const newIds=classifyAfterSync[savedId]||[];delete classifyAfterSync[savedId];
  if(newIds.length)tagPhotosByIds(newIds).catch(()=>{});
 }
 catch(error){sync=bgSync[savedId]||{total:photoItems.length+removedPhotos.length,done:0,failed:photoItems.length};}
 const failed=sync?sync.failed:0;
 if(bgSync[savedId]===sync)delete bgSync[savedId];
 delete syncRemovedPhotoIds[savedId];
 refreshCardCover(savedId);
 paintSyncLine(savedId);
 draft.photoItems.forEach(ph=>{if(ph._uploaded&&ph.file&&ph.file.preview){try{URL.revokeObjectURL(ph.file.preview)}catch(e){}}});
 if(failed){
  const n=(pendingMedia[savedId]||[]).length;
  say('Imóvel salvo, mas '+(n||failed)+' '+((n||failed)===1?'mídia não foi enviada':'mídias não foram enviadas')+' (confira o tamanho do arquivo). Edite o imóvel para tentar de novo.',true);
 }else{
  say((isEdit?'Imóvel atualizado.':'Imóvel cadastrado.')+(photoItems.length?' Mídias organizadas e capa definida.':''));
 }
 snapshotNow();
}
function rollbackOptimisticSave(draft){
 const {tempId,isEdit,realId,photoItems,removedPhotos}=draft;
 if(isEdit){
  const idx=state.homes.findIndex(h=>h.id===realId);
  if(idx>=0&&draft.p)state.homes[idx]=draft.p;
  for(const photo of photoItems){
   if(photo.kind==='saved'){
    const sp=state.photos.find(x=>x.id===photo.id);
    if(sp){if(photo._oldOrder!==undefined)sp.ordem=photo._oldOrder;if(photo._oldCover!==undefined)sp.capa=photo._oldCover;delete sp._pending;}
   }
  }
 }else{
  state.homes=state.homes.filter(h=>h.id!==tempId);
 }
 state.photos=state.photos.filter(f=>!String(f.id||'').startsWith('tmp-photo-'));
 for(const r of removedPhotos){const row={...r};delete row.kind;delete row._optimistic;if(!state.photos.some(x=>x.id===row.id))state.photos.push(row);}
 delete bgSync[tempId];if(isEdit)delete bgSync[realId];
 delete syncRemovedPhotoIds[tempId];if(isEdit)delete syncRemovedPhotoIds[realId];
}
const classifyAfterSync={};
async function syncHomeMedia(homeId,items,removed){
 const sync=bgSync[homeId]||(bgSync[homeId]={total:items.length+removed.length,done:0,failed:0});
 sync.total=items.length+removed.length;
 const failedItems=[];
 const finish=ok=>{sync.done++;if(!ok)sync.failed++;paintSyncLine(homeId);};
 for(const photo of removed){
  let ok=false;
  try{await withRetry(()=>dbOk(db.from('mare_fotos_imovel').delete().eq('id',photo.id)));ok=true;}
  catch(e){}
  const set=syncRemovedPhotoIds[homeId];if(set){set.delete(photo.id);if(!set.size)delete syncRemovedPhotoIds[homeId];}
  finish(ok);
 }
 const firstImageIndex=items.findIndex(photo=>!mediaIsVideo(photo));
 let next=0;
 const runOne=async()=>{
  while(next<items.length){
   const i=next++;const photo=items[i],isCover=!mediaIsVideo(photo)&&i===firstImageIndex;
   try{await withRetry(()=>processHomeMediaItem(homeId,photo,i,isCover));photo._uploaded=true;finish(true);}
   catch(e){
    failedItems.push(photo);
    if(photo.kind==='saved'){const sp=state.photos.find(x=>x.id===photo.id);if(sp){if(photo._oldOrder!==undefined)sp.ordem=photo._oldOrder;if(photo._oldCover!==undefined)sp.capa=photo._oldCover;delete sp._pending;}}
    finish(false);
   }
  }
 };
 await Promise.all([runOne(),runOne(),runOne()]);
 const keep=failedItems.filter(x=>x.kind==='new'||x.kind==='video');
 if(keep.length)pendingMedia[homeId]=(pendingMedia[homeId]||[]).concat(keep);
 return sync;
}
async function processHomeMediaItem(homeId,photo,i,isCover){
 if(photo.kind==='saved'){
  if(mediaIsYouTube(photo)){
   await dbOk(db.from('mare_fotos_imovel').update({ordem:i,capa:false,legenda:'VIDEO'}).eq('id',photo.id));
   const sp=state.photos.find(f=>f.id===photo.id);if(sp){sp.ordem=i;sp.capa=false;sp.legenda='VIDEO';delete sp._pending;}
   return;
  }
  const savedCrop=photo.crop||readPhotoCrop(photo.url);let savedUrl=photoUrlWithCrop(photo.url);
  if(cropWasAdjusted(savedCrop))savedUrl=await uploadCroppedPhoto(photo.preview||photo.url,savedCrop,homeId);
  await dbOk(db.from('mare_fotos_imovel').update({ordem:i,capa:isCover,url:savedUrl}).eq('id',photo.id));
  const sp=state.photos.find(f=>f.id===photo.id);if(sp){sp.ordem=i;sp.capa=isCover;sp.url=savedUrl;delete sp._pending;}
  return;
 }
 if(photo.kind==='video'){
  const r=await dbOk(db.from('mare_fotos_imovel').insert({imovel_id:homeId,user_id:state.user.id,url:photo.url,legenda:'VIDEO',ordem:i,capa:false}).select('id,imovel_id,ordem,url,legenda,capa'));
  applySavedPhoto(homeId,photo,r.data);
  return;
 }
 const file=photo.file,path=state.user.id+'/'+homeId+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
 await dbOk(db.storage.from('mare-imoveis').upload(path,file,{contentType:file.type,upsert:false}));
 const publicUrl=db.storage.from('mare-imoveis').getPublicUrl(path).data.publicUrl;
 let finalPhotoUrl=publicUrl;
 if(cropWasAdjusted(photo.crop))finalPhotoUrl=await uploadCroppedPhoto(photo.preview,photo.crop,homeId);
 const legenda=file.name;
 const r=await dbOk(db.from('mare_fotos_imovel').insert({imovel_id:homeId,user_id:state.user.id,url:finalPhotoUrl,legenda,ordem:i,capa:isCover}).select('id,imovel_id,ordem,url,legenda,capa'));
 applySavedPhoto(homeId,photo,r.data);
 (classifyAfterSync[homeId]=classifyAfterSync[homeId]||[]).push(r.data.id);
}
function applySavedPhoto(homeId,photo,row){
 const op=photo._optimistic;
 if(op){op.id=row.id;op.url=row.url;op.ordem=row.ordem;op.capa=!!row.capa;if(row.legenda)op.legenda=row.legenda;delete op._pending;}
 else state.photos.push({id:row.id,imovel_id:homeId,url:row.url,legenda:row.legenda,ordem:row.ordem,capa:!!row.capa});
}
async function applyGeneratedDescription(homeId,pd){
 try{
  const home=state.homes.find(h=>h.id===homeId);
  if(home&&String(home.descricao||'').trim()!==String(pd.draft||'').trim())return;
  await dbOk(db.from('mare_imoveis').update({descricao:pd.text}).eq('id',homeId));
  if(home)home.descricao=pd.text;
  say('Descrição gerada e salva no imóvel.');
 }catch(e){}
}
function refreshCardCover(homeId){
 const line=document.querySelector('[data-sync-home="'+CSS.escape(String(homeId))+'"]');
 const card=line?line.closest('.home-card'):null;if(!card)return;
 const gallery=state.photos.filter(f=>f.imovel_id===homeId&&!mediaIsVideo(f)).sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0));
 const imgs=[...card.querySelectorAll('.cover img')];
 imgs.forEach((img,i)=>{if(gallery[i]&&img.getAttribute('src')!==gallery[i].url)img.src=gallery[i].url;});
 const coverEl=card.querySelector('.cover');
 const video=state.photos.find(f=>f.imovel_id===homeId&&mediaIsYouTube(f));
 const poster=video?mediaPosterUrl(video):'';
 if(coverEl&&poster&&coverEl.querySelector('.video-cover')&&!coverEl.querySelector('.video-cover img')){
  coverEl.innerHTML='<span class="video-cover has-poster"><img src="'+safe(poster)+'" alt="Capa do vídeo" loading="lazy" decoding="async"><span class="video-play">▶</span></span>';
 }
}
/* DATA LOADER: consulta o Supabase sem alterar registros existentes.
 * Nunca deixa a tela em branco: mostra "carregando" e, se falhar, mostra
 * o erro com botão de tentar de novo. */
let loadRunning=false,loadQueued=false;
async function load(){
 if(!state.user)return;
 if(loadRunning){loadQueued=true;return;}
 loadRunning=true;
 try{await loadInner();}finally{loadRunning=false;if(loadQueued){loadQueued=false;load();}}
}
async function loadInner(){
 /* Sem rede ou sem sessão válida (token vencido offline): mostra o
  * snapshot salvo e NÃO tenta rede nem apaga nada. Termos v1 seguem
  * valendo, mas o download do snapshot não depende deles. */
 if(!isOnline()||!sessionValid){
  if(!state.homes.length){
   const snap=await loadSnapshot(state.user.id);
   if(snap)applySnapshot(snap);
  }
  state.loading=false;state.loadError=null;
  shell();updatePendingCount();
  if(sessionValid)gateTerms();
  return;
 }
 /* Trava pós-login: equipe ou corretor do admin, senão barra com
  * mensagem + logout antes de buscar qualquer dado do catálogo. */
 if(!await ensureBancoImobAccess())return;
 /* Local-first também online: se já há snapshot na tela, ele fica
  * visível enquanto o servidor responde (sem skeleton por cima). */
 const hadLocal=state.homes.length>0;
 state.loading=!hadLocal;state.loadError=null;uxProgressStart();
  try{const profileResult=await db.from('mare_broker_profiles').select('display_name,whatsapp,creci,photo_url,creci_document_url,instagram_handle,instagram_url,access_level,can_view_owner_data').eq('user_id',state.user.id).maybeSingle();state.brokerProfile=profileResult.error?brokerProfileDefaults():{...brokerProfileDefaults(),...(profileResult.data||{})}}catch{state.brokerProfile=brokerProfileDefaults()}
 if(state.user)shell();refreshProfileNavAvatar();
 try{
  /* Fotos paginadas: o PostgREST corta a consulta em 1000 linhas, e o
   * selo de fotos sem cômodo mostrava "1000" como se fosse o total. */
  const fetchAllPhotos=async()=>{const all=[];for(let from=0;;from+=1000){const page=await db.from('mare_fotos_imovel').select('*').order('ordem',{ascending:true}).order('id',{ascending:true}).range(from,from+999);if(page.error)return{data:all,error:page.error};all.push(...(page.data||[]));if(!page.data||page.data.length<1000)break;}return{data:all,error:null};};
   const accessLevel=brokerAccessLevel();
   const reservationsQuery=['minimo','intermediario'].includes(accessLevel)?db.from('mare_reservas_calendario').select('*').order('data_inicio',{ascending:true}):db.from('mare_reservas').select('*').order('data_inicio',{ascending:true});
   const pricesQuery=accessLevel==='maximo'?db.from('mare_precos_imovel').select('*'):Promise.resolve({data:[],error:null});
   const homesQuery=accessLevel==='maximo'?db.rpc('mare_get_imoveis_completos').order('created_at',{ascending:false}):db.from('mare_imoveis_publicos').select('*').order('created_at',{ascending:false});
   const [h,f,dismissals,reservations,prices]=await Promise.all([homesQuery,fetchAllPhotos(),db.from('mare_review_dismissals').select('imovel_id,dismissed_updated_at').eq('user_id',state.user.id),reservationsQuery,pricesQuery]);
  if(h.error)throw new Error(h.error.message);
  /* Servidor devolveu vazio mas há snapshot cheio: é falha de
   * auth/RLS, não "apagaram tudo" — mantém o salvo, nunca sobrescreve. */
  if(!(h.data||[]).length&&hadLocal)throw new Error('resposta vazia do servidor');
  {const serverHomes=h.data||[];const serverPhotos=f.error?[]:(f.data||[]);const keepHomes=state.homes.filter(h=>h._syncing&&!serverHomes.some(x=>x.id===h.id));const keepPhotos=state.photos.filter(f=>f._pending&&[...serverHomes,...keepHomes].some(x=>x.id===f.imovel_id));const removedIds=new Set(Object.values(syncRemovedPhotoIds).flatMap(s=>[...s]));state.homes=[...serverHomes,...keepHomes];state.photos=[...serverPhotos.filter(x=>!removedIds.has(x.id)),...keepPhotos];}state.reviewDismissals=dismissals.error?[]:(dismissals.data||[]);state.reservations=reservations.error?[]:(reservations.data||[]);state.prices=prices.error?[]:(prices.data||[]);
  if(reservations.error)say('Não foi possível carregar o calendário: '+reservations.error.message,true);
  if(prices.error)say('Não foi possível carregar os preços: '+prices.error.message,true);
  state.offlineSnapshot=false;
  /* Fila pendente reaplicada por cima + snapshot gravado (aguardado)
   * + download verificado de todos os anúncios, tudo ANTES dos
   * termos: snapshot independe de termos aceitos. */
  applyQueueOverlay(await listQueue(state.user.id));
  await snapshotNow();
  state.loading=false;
 }catch(error){
  state.loading=false;
  if(!state.homes.length){
   const snap=state.user?await loadSnapshot(state.user.id):null;
   if(snap){applySnapshot(snap);state.loadError=null;say('Sem conexão com o servidor — mostrando os dados salvos neste aparelho.',true);}
   else{
    state.loadError=error?.message||'Falha de conexão';
    say('Não foi possível carregar os imóveis: '+state.loadError,true);
   }
  }else{
   state.loadError=null;
   if(!isOnline())updatePendingCount();
  }
 }
 uxProgressStop();
 if(state.user){await refreshAccountSwitchStatus();shell();ensureOwnerProfiles(true);refreshPendingReviewCounts();registerServiceWorker();syncPush(db);const pushTarget=new URLSearchParams(location.search).get('push');if(pushTarget){history.replaceState(null,'',location.pathname);if(pushTarget==='acessos'){state.page='acessos';shell()}else if(pushTarget==='avaliacoes'){openPendingReviews()}}updatePendingCount();if(isOnline()&&sessionValid)syncQueue();gateTerms();}
}
/* Skeleton de Imóveis na MESMA forma da tela real: mesmo cabeçalho,
 * busca, Lista/Grade, filtro de situação, painel de filtros fechado e
 * a fileira toda de cartões usando as classes reais (.cards/.home-card),
 * então altura/largura/colunas são idênticas por construção e nada pula
 * quando o conteúdo entra. Quantidade preenche a tela. */
function skeletonHomeCardHtml(){
 return '<div class="home-swipe-wrap" aria-hidden="true"><article class="home-card skel-home-card">'
  +'<div class="cover skeleton skel-cover"></div>'
  +'<p class="private-alias skel-alias"><span class="skeleton skel-line skel-w-alias"></span></p>'
  +'<div class="card-body">'
  +'<h3 class="skel-h3"><span class="skeleton skel-line skel-w-title"></span></h3>'
  +'<p class="card-description skel-desc"><span class="skeleton skel-line"></span><span class="skeleton skel-line skel-w-desc2"></span></p>'
  +'<div class="facts skel-facts"><span class="skeleton skel-line skel-w-facts"></span></div>'
  +'<div class="card-foot"><div class="card-actions"><span class="skeleton skel-btn"></span><span class="skeleton skel-btn skel-btn-menu"></span></div></div>'
  +'</div></article></div>';
}
function loadingHtml(){
 const list=state.viewMode==='list';
 const cols=list?1:(window.innerWidth>1050?3:(window.innerWidth>700?2:1));
 const rows=list?Math.max(8,Math.min(16,Math.ceil(window.innerHeight/96)+2)):Math.max(2,Math.ceil(window.innerHeight/430));
 const count=cols*rows;
 return '<div data-skel aria-busy="true" aria-label="Carregando imóveis">'
  +'<div class="heading imoveis-heading"><div><small class="kicker">CATÁLOGO</small><h1>Imóveis</h1></div></div>'
  +'<div class="toolbar"><div class="search-box"><input type="search" disabled aria-hidden="true" placeholder="Buscar por nome, apelido ou bairro…" tabindex="-1"></div>'
  +'<div class="view-switch" aria-hidden="true"><button type="button" disabled class="'+(state.viewMode==='list'?'active':'')+'">☷ Lista</button><button type="button" disabled class="'+(state.viewMode==='grid'?'active':'')+'">▦ Grade</button></div></div>'
  +'<div class="status-filter" aria-hidden="true"><button type="button" disabled aria-pressed="'+String(state.statusFilter==='todos')+'">Todos</button><button type="button" disabled aria-pressed="'+String(state.statusFilter==='disponivel')+'">Disponíveis</button><button type="button" disabled aria-pressed="'+String(state.statusFilter==='reservado')+'">Reservados</button><button type="button" disabled aria-pressed="'+String(state.statusFilter==='arquivado')+'">Arquivados</button></div>'
  +'<details class="rental-filter-panel"><summary><span>⌕ Filtros de hospedagem</span><small>Combine localização, capacidade, quartos e comodidades</small></summary></details>'
  +homeSortBarHtml()
  +'<div class="cards '+(list?'cards-list':'cards-grid')+'">'+Array.from({length:count},skeletonHomeCardHtml).join('')+'</div>'
  +'</div>';
}
function loadErrorHtml(){return '<div class="empty load-error"><b>Não foi possível carregar os imóveis.</b><br><span>'+safe(state.loadError||'Falha de conexão. Verifique a internet e tente novamente.')+'</span><br><br><button type="button" class="btn primary" data-retry-load>Tentar novamente</button></div>'}
function renderPageError(error){
 const html='<div class="empty load-error"><b>Algo deu errado ao mostrar esta página.</b><br><span>'+safe(error?.message||'Erro inesperado.')+'</span><br><br><button type="button" class="btn primary" onclick="location.reload()">Recarregar a página</button></div>';
 const c=document.querySelector('#content');
 if(c)c.innerHTML=html;
 else if(!document.querySelector('#login'))app.innerHTML='<main class="main"><section class="content">'+html+'</section></main>';
}
if(!window.__bancoimobErrorBound){window.__bancoimobErrorBound=true;window.addEventListener('unhandledrejection',e=>{if(!document.querySelector('#login')&&(!document.querySelector('#content')||!document.querySelector('#content').innerHTML.trim()))renderPageError(e.reason instanceof Error?e.reason:new Error('Falha ao carregar os dados.'))});}

/* Descrição longa no anúncio: prévia ~5 linhas com fade e Ver
 * mais/Ver menos (altura interrompível); se couber, sem botão. */
function wireDescriptionExpand(root){
 const box=root&&root.querySelector('[data-description]');if(!box)return;
 const body=box.querySelector('.description-body'),btn=box.querySelector('.description-toggle');
 if(!body||!btn)return;
 const collapsedPx=()=>{const p=body.querySelector('p');const lh=p?parseFloat(getComputedStyle(p).lineHeight)||28:28;return Math.round(lh*5)};
 const checkFit=()=>{if(body.classList.contains('is-collapsed')&&body.scrollHeight<=collapsedPx()+4){body.classList.remove('is-collapsed');btn.remove()}};
 checkFit();
 btn.onclick=()=>{
  const opening=body.classList.contains('is-collapsed');
  if(body._descAnim){body._descAnim.cancel();body._descAnim=null}
  const from=body.offsetHeight;body.classList.remove('is-collapsed');
  const to=opening?body.scrollHeight:collapsedPx();
  btn.setAttribute('aria-expanded',String(opening));btn.textContent=opening?'Ver menos':'Ver mais';
  if(uxReducedMotion()||!body.animate||Math.abs(to-from)<2){body.style.height='';if(!opening)body.classList.add('is-collapsed');return}
  body.style.height=from+'px';body.style.overflow='hidden';
  const anim=body.animate([{height:from+'px'},{height:to+'px'}],{duration:340,easing:'cubic-bezier(.22,1,.36,1)'});
  body._descAnim=anim;
  anim.onfinish=()=>{body._descAnim=null;body.style.height='';body.style.overflow='';if(!opening)body.classList.add('is-collapsed')};
  anim.oncancel=()=>{body.style.height='';body.style.overflow=''};
 };
}
async function publicListingPage(id){
 app.innerHTML='<main class="public-listing" aria-busy="true" aria-label="Carregando anúncio"><div class="skeleton skeleton-hero"></div><div class="skeleton skeleton-line skeleton-line-wide"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line skeleton-line-short"></div></main>';
 let p=null,offlineNote=false;
 if(isOnline()){
  try{
   const {data,error}=await db.rpc('mare_public_listing',{p_imovel_id:id});
   if(!error&&data)p=data;
  }catch(e){/* sem rede de verdade: cai para o snapshot abaixo */}
 }
 if(!p){
  /* Offline: abre QUALQUER anúncio salvo no aparelho (snapshot da
   * última conta, até 5 fotos) em vez de "indisponível". */
  const accountId=lastAccountId();
  const snap=accountId?await loadSnapshot(accountId):null;
  const home=snap?(snap.homes||[]).find(h=>h.id===id):null;
  if(home){
   offlineNote=true;
   p={...home,fotos:(snap.photos||[]).filter(f=>f.imovel_id===id)};
  }
 }
 if(!p){app.innerHTML='<main class="public-listing"><a href="/">BancoImob</a><h1>Anúncio indisponível</h1><p>Este link pode estar incorreto ou o imóvel não está mais publicado.</p></main>';return}
 const media=(Array.isArray(p.fotos)?p.fotos:[]).filter(f=>f.url);
 const photos=media.filter(f=>!mediaIsVideo(f));
 const videos=media.filter(f=>mediaIsYouTube(f));
 const orderedPhotos=[...photos].sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa)));
 const hero=orderedPhotos[0]||null,otherPhotos=orderedPhotos.slice(1);
 const heroVideo=videos[0]||null;
 const heroHtml=hero?'<figure class="public-hero"><img src="'+safe(hero.url)+'" alt="Foto principal do imóvel" fetchpriority="high" decoding="async"></figure>':heroVideo?'<figure class="public-hero public-hero-video">'+mediaMarkup(heroVideo,0)+'</figure>':'<div class="public-no-photo">Fotos em breve</div>';
 const galleryItems=otherPhotos.map((f,i)=>'<img src="'+safe(f.url)+'" alt="Foto do imóvel" loading="lazy" decoding="async">').join('')+videos.map((v,i)=>'<figure class="public-video">'+mediaMarkup(v,i)+'</figure>').join('');
 const galleryHtml=galleryItems?'<div class="public-gallery">'+galleryItems+'</div>':'';
 const d=p.detalhes||{};const dormN=Number(p.dormitorios)||0,suitesN=Number(p.suites)||0,dormLabel=dormN===1?'1 dormitório':dormN+' dormitórios',suitesLabel=suitesN===1?'1 suíte':suitesN+' suítes',dormSuites=dormN&&suitesN?(dormN===suitesN?suitesLabel:suitesN<dormN?dormLabel+', sendo '+suitesLabel:dormLabel+' · '+suitesLabel):dormN?dormLabel:suitesN?suitesLabel:'';const facts=[dormSuites,p.capacidade?p.capacidade+' hóspedes':'',d.banheiros?d.banheiros+' banheiros':'',d.vagas?d.vagas+' vagas':'',d.area_m2?d.area_m2+' m²':'',p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m da praia':''].filter(Boolean);
 const amenityItems=[...(Array.isArray(p.comodidades)?p.comodidades:[]),p.piscina?'Piscina':'',p.churrasqueira?'Churrasqueira':'',p.area_gourmet?'Área gourmet':'',p.servico_praia?'Serviço de praia':'',d.ar_condicionado?'Ar-condicionado':'',d.wifi?'Wi-Fi':'',d.pet_friendly?'Pet friendly':'',d.piscina_privativa?'Piscina privativa':'',d.cozinha_equipada?'Cozinha equipada':'',d.maquina_lavar?'Máquina de lavar':'',d.sala_jogos?'Sala de jogos':'',d.berco_infantil?'Berço infantil':'',d.varanda?'Varanda / sacada':'',d.vista_mar?'Vista para o mar':''].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i);
 const amenitiesHtml=amenityItems.length?'<section class="public-amenities-section"><h2>Comodidades</h2><div class="public-amenities">'+amenityItems.map(a=>'<span>'+safe(a)+'</span>').join('')+'</div></section>':'';const extraFacts=[d.tipo_imovel,d.checkin?'Check-in '+d.checkin:'',d.checkout?'Check-out '+d.checkout:''].filter(Boolean);const extraFactsHtml=extraFacts.length?'<section class="public-description"><h2>Outras informações</h2><p>'+extraFacts.map(safe).join(' · ')+'</p></section>':'';const beds=Array.isArray(p.camas)?p.camas:[];const bedsHtml=beds.length?'<section class="public-description"><h2>Configuração das camas</h2><p>'+beds.map(safe).join('<br>')+'</p></section>':'';const rulesText=[d.regras,d.observacoes].filter(Boolean).join('\n\n');const rulesHtml=rulesText?'<section class="public-description"><h2>Regras e observações</h2><p>'+safe(rulesText).replace(/\n/g,'<br>')+'</p></section>':'';
 const galleryTitle=(otherPhotos.length||videos.length)?'<h2 class="public-gallery-title">Fotos e vídeos do imóvel</h2>':'';
 app.innerHTML='<main class="public-listing"><header class="public-head"><a href="/">≈ BancoImob</a><span>Anúncio de temporada</span></header><section class="public-content">'+heroHtml+amenitiesHtml+extraFactsHtml+bedsHtml+galleryTitle+galleryHtml+'<p class="public-kicker">'+safe(p.bairro||p.cidade||'Litoral Norte')+'</p><h1>'+safe(p.titulo)+'</h1><p class="public-facts">'+facts.map(safe).join(' · ')+'</p>'+(p.descricao?'<section class="public-description'+(String(p.descricao).length>520?' description-long':'')+'"'+(String(p.descricao).length>520?' data-description':'')+'><h2>Sobre o imóvel</h2>'+(String(p.descricao).length>520?'<div class="description-body is-collapsed"><p>'+safe(p.descricao).replace(/\n/g,'<br>')+'</p></div><button type="button" class="description-toggle" aria-expanded="false">Ver mais</button>':'<p>'+safe(p.descricao).replace(/\n/g,'<br>')+'</p>')+'</section>':'')+rulesHtml+'<p class="public-note">'+(offlineNote?'Você está offline — mostrando o anúncio salvo neste aparelho. ':'')+'Consulte disponibilidade e condições para as datas desejadas.</p></section></main>';
 wireDescriptionExpand(app);
}
/* Elástico abençoado nas listas/modais/anúncio + puxe-para-atualizar
 * (atualiza de verdade: Acessos recarrega acessos, Proprietários
 * relê os perfis, o resto recarrega o catálogo), teclados certos,
 * foco que volta ao fechar popup e offline discreto com retry. */
installElastic({
 canPullRefresh:()=>Boolean(state.user)&&['imoveis','proprietarios','acessos','equipe','revisar','precos-datas'].includes(state.page)&&!document.querySelector('.backdrop,.crop-backdrop,.room-backdrop'),
 onPullRefresh:async()=>{
  if(state.page==='acessos'){analyticsGroupsLoad(true);await loadAnalytics(true);return}
  if(state.page==='proprietarios')ownerProfilesLoaded=false;
  await load();
 }
});
enhanceFields();
installFocusReturn();
installFocalModals();
installDateInputs();
registerOfflineSW();
window.addEventListener('offline',()=>{updatePendingCount();});
window.addEventListener('online',async()=>{
 uploadTermosAceite();
 if(state.user&&!sessionValid){
  /* Voltou a internet com token vencido: tenta renovar a sessão.
   * Se não der, o snapshot continua na tela e nada é apagado —
   * a pessoa entra de novo pelo Perfil quando quiser. */
  try{
   const {data}=await db.auth.getSession();
   if(data.session?.user){state.user=data.session.user;sessionValid=true;rememberLastAccount(state.user.id);await load();return;}
   say('Sessão expirada — mostrando os dados salvos. Entre de novo (Perfil → Logout → entrar) para sincronizar.',true);
  }catch(e){/* segue no snapshot */}
 }
 const pending=await updatePendingCount();
 if(pending&&sessionValid){syncQueue();return;}
 if(state.user)showOfflinePill('synced');
 const typing=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('input,textarea,select');
 if(state.user&&sessionValid&&!typing&&!document.querySelector('.backdrop,.crop-backdrop,.room-backdrop'))load();
});
if(!ready){setup()}else if(/^\/imovel\/[0-9a-f-]{36}$/i.test(location.pathname)){publicListingPage(location.pathname.split('/').pop())}else{
 /* BOOT LOCAL-FIRST: renderiza o snapshot da última conta ANTES de
  * auth/rede responder — offline (ou token vencido) abre a lista e
  * qualquer anúncio salvo; a sessão reconcilia em segundo plano.
  * Falha de auth/refresh NUNCA apaga snapshot/capas: só logout ou
  * troca de conta MANUAL (confirmLeaveAccount) limpa. */
 let bootSnapshotShown=false;
 /* Retorno do OAuth com erro (ex.: pessoa cancelou no Google ou o
  * provider recusou): limpa a URL e mostra o aviso na tela de login,
  * em vez de deixar parâmetro de erro pendurado no endereço. */
 try{
  const hashParams=new URLSearchParams(location.hash.replace(/^#/,'' )),queryParams=new URLSearchParams(location.search);
  if(hashParams.get('error')||queryParams.get('error')){
   oauthReturnError='Não foi possível entrar com Google. Usa e-mail por enquanto.';
   history.replaceState(null,'',location.pathname);
  }
 }catch(e){}
 const showSnapshotBoot=async()=>{
  const accountId=lastAccountId();
  if(!accountId)return false;
  const snap=await loadSnapshot(accountId);
  if(!snap||!(snap.homes||[]).length)return false;
  state.user=snap.user||{id:accountId,email:'',user_metadata:{}};
  lastSnapshotAccountId=accountId;
  applySnapshot(snap);
  bootSnapshotShown=true;
  state.loading=false;state.loadError=null;
  shell();updatePendingCount();
  return true;
 };
 db.auth.onAuthStateChange((event,session)=>{
  if(event==='PASSWORD_RECOVERY'){changePassword();return;}
  if(session?.user){
   const previousId=state.user?.id||null;
   state.user=session.user;sessionValid=true;manualLeave=false;
   rememberLastAccount(state.user.id);requestPersistentStorage();
   if(previousId&&previousId!==state.user.id){
    state.accountSwitch=null;state.brokerProfile=null;
    analyticsState.loaded=false;analyticsState.data=null;analyticsState.novos=0;
    state.homes=[];state.photos=[];state.reservations=[];state.prices=[];
   }
   load();
   return;
  }
  /* Sem sessão: pode ser token vencido offline, refresh que falhou
   * ou logout. Só o logout manual sai da tela; o resto fica no
   * snapshot, sem apagar nada. */
  sessionValid=false;
  if(manualLeave){manualLeave=false;state.user=null;login();return;}
  if(bootSnapshotShown||state.homes.length){if(oauthReturnError){say(oauthReturnError,true);oauthReturnError='';}updatePendingCount();return;}
  showSnapshotBoot().then(shown=>{if(!shown){login(oauthReturnError);oauthReturnError='';}});
 });
 (async()=>{
  const shown=await showSnapshotBoot();
  try{
   const sso=new URLSearchParams(location.search).get('sso');
   if(sso){
    history.replaceState(null,'',location.pathname);
    const {error:ssoError}=await db.auth.verifyOtp({token_hash:sso,type:'magiclink'});
    if(ssoError)say('Esse passe de entrada expirou. Entre com e-mail e senha.',true);
   }
  }catch(e){/* passe inválido: segue para a sessão normal */}
  try{
   const {data}=await db.auth.getSession();
   if(data.session?.user){
    state.user=data.session.user;sessionValid=true;
    rememberLastAccount(state.user.id);requestPersistentStorage();
    load();
   }else if(!shown&&!bootSnapshotShown){
    login(oauthReturnError);oauthReturnError='';
   }else{
    updatePendingCount();
   }
  }catch(error){
   if(!shown&&!bootSnapshotShown)renderPageError(error);
   else updatePendingCount();
  }
 })();
}
],['acessos','Acessos','◉'],['revisar','Revisão rápida','♡'],['importar','Importar anúncio','⇧']];
/* APP SHELL: navegação, sessão ativa e ações globais. */
/* NAVEGAÇÃO MOBILE-FIRST: sem header no topo. A barra inferior é a
 * navegação principal (estilo Instagram); Sair, tema e Sobre vivem no
 * menu de perfil, aberto pelo avatar. Importar/Equipe (admin) também. */
function brokerNavAvatarHtml(){const meta=state.user?.user_metadata||{},urls=[state.brokerProfile?.photo_url,meta.avatar_url,meta.picture,meta.photo_url].map(v=>String(v||'').trim()).filter((v,i,a)=>v&&a.indexOf(v)===i);if(!urls.length)return safe(initials(state.user));const fallback=urls[1]||'';return '<img src="'+safe(urls[0])+'" data-avatar-fallback="'+safe(fallback)+'" data-avatar-initials="'+safe(initials(state.user))+'" alt="" width="28" height="28" loading="eager" decoding="async" referrerpolicy="no-referrer" style="display:block!important;width:28px!important;height:28px!important;min-width:28px!important;max-width:28px!important;min-height:28px!important;max-height:28px!important;object-fit:cover!important;object-position:center!important;border-radius:50%!important;visibility:visible!important;opacity:1!important;flex:0 0 28px!important" onerror="if(!this.dataset.avatarTried&&this.dataset.avatarFallback){this.dataset.avatarTried=1;this.src=this.dataset.avatarFallback}else{this.remove();this.parentElement.textContent=this.dataset.avatarInitials}">'}
function refreshProfileNavAvatar(){const html=brokerNavAvatarHtml();document.querySelectorAll('.bottom-nav .user-mini').forEach(el=>{el.innerHTML=html;el.style.cssText='display:grid!important;place-items:center!important;width:28px!important;height:28px!important;min-width:28px!important;min-height:28px!important;max-width:28px!important;max-height:28px!important;overflow:hidden!important;border-radius:50%!important;flex:0 0 28px!important;line-height:1!important;';});}
function bottomNavHtml(){
 const items=nav().filter(([id])=>['imoveis','precos-datas','acessos','revisar'].includes(id));
 const target=state.page==='sensivel'?'imoveis':state.page;
 const profileActive=!items.some(([id])=>id===target);
 const activeItem=items.find(([id])=>id===target);
 const ballIcon=profileActive?'<span class="user user-mini" style="display:grid;place-items:center;width:28px;height:28px;min-width:28px;min-height:28px;overflow:hidden;border-radius:50%;flex:0 0 28px;line-height:1">'+brokerNavAvatarHtml()+'</span>':'<span>'+navIcon(activeItem?.[0] || 'imoveis')+'</span>';
 return '<span class="nav-indicator" aria-hidden="true"></span>'+items.map(([id,label,ico])=>'<button type="button" data-page="'+id+'" class="nav '+(target===id?'active':'')+'"><span>'+navIcon(id)+'</span>'+label+'</button>').join('')+'<button type="button" class="nav nav-profile'+(profileActive?' active':'')+'" id="profileBtn" data-page="perfil"><span class="user user-mini" style="display:grid;place-items:center;width:28px;height:28px;min-width:28px;min-height:28px;overflow:hidden;border-radius:50%;flex:0 0 28px;line-height:1">'+brokerNavAvatarHtml()+'</span>Perfil'+analyticsBadgeHtml()+'</button><button type="button" class="nav-ball" id="navBall" aria-label="Abrir navegação">'+ballIcon+'</button>';
}
/* Indicador da ilha de navegação: desliza até o item ativo com spring.
 * A tela inteira é remontada a cada troca de página, então a posição
 * visual atual (mesmo no meio do deslize) é capturada antes de remontar
 * e o indicador novo parte dela — interromper no meio não dá salto.
 * Sem posição anterior (primeira entrada) ou com reduced-motion, ele
 * já nasce no item ativo, sem animar. */
let navIndicatorFrom=null;
function captureNavIndicator(){const navEl=document.querySelector('.bottom-nav'),ind=navEl&&navEl.querySelector('.nav-indicator');if(!navEl||!ind||!ind.classList.contains('is-on'))return;navIndicatorFrom={left:ind.offsetLeft,width:ind.offsetWidth}}
function positionNavIndicator(animate=true){const navEl=document.querySelector('.bottom-nav');if(!navEl)return;const ind=navEl.querySelector('.nav-indicator'),active=navEl.querySelector('.nav.active');if(!ind||!active)return;const nr={width:navEl.offsetWidth};const target={left:active.offsetLeft+6,width:Math.max(0,active.offsetWidth-12)};const from=navIndicatorFrom;navIndicatorFrom=null;const reduced=uxReducedMotion();if(!animate||reduced||!from||Math.abs(from.left-target.left)<1){ind.style.transition='none';ind.style.transform='translateX('+target.left+'px)';ind.style.width=target.width+'px';ind.classList.add('is-on');requestAnimationFrame(()=>{ind.style.transition=''});return}
 /* Glide com stretch: a pílula estica (scaleX) e amassa (scaleY) no
  * caminho, proporcional à distância, e assenta com spring. A tela
  * remonta a cada troca, então `from` é o rect visual capturado antes
  * de remontar — mesmo no meio do deslize, com o stretch aplicado —
  * e a animação nova parte dele: interromper não dá salto. */
 const dist=target.left-from.left,stretch=Math.min(.3,Math.abs(dist)/Math.max(1,nr.width)*.55);
 ind.style.transition='none';ind.style.width=from.width+'px';ind.classList.add('is-on');
 const midLeft=from.left+dist*.55;
 const anim=ind.animate([
  {transform:'translateX('+from.left+'px) scale(1,1)',width:from.width+'px'},
  {transform:'translateX('+midLeft+'px) scale('+(1+stretch)+','+(1-stretch*.45)+')',width:((from.width+target.width)/2)+'px',offset:.45},
  {transform:'translateX('+target.left+'px) scale(1,1)',width:target.width+'px'}
 ],{duration:Math.round(220+Math.min(80,Math.abs(dist)*.2)),easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});
 anim.onfinish=()=>{ind.style.transform='translateX('+target.left+'px)';ind.style.width=target.width+'px';anim.cancel()};
}
window.addEventListener('resize',()=>positionNavIndicator(false));
/* Ilha encolhe ao rolar pra baixo e volta ao rolar pra cima/topo.
 * O estado vive fora do DOM porque o shell remonta a navegação a
 * cada troca de página; a classe é reaplicada no shell(). */
let navCompact=false,navLastY=window.scrollY||0,navScrollTick=false;
/* Ilha pílula -> bolinha: ~5s sem toque NELA encolhe; tocar na bolinha
 * abre. Rolagem não reseta (senão nunca encolhe); menu de perfil aberto
 * pausa. Estado fora do DOM: shell() remonta a navegação a cada página. */
let navBall=false,navBallTimer=null;
function applyNavBall(){const n=document.querySelector('.bottom-nav');if(!n)return;n.classList.remove('is-ball');n.querySelectorAll('.nav').forEach(b=>{b.tabIndex=0;b.setAttribute('aria-hidden','false')});const ball=n.querySelector('#navBall');if(ball){ball.tabIndex=-1;ball.setAttribute('aria-hidden','true')}}
/* A navegação permanece em formato de pílula; não há recolhimento automático. */
function armNavBall(){}
function wakeNavIsland(){navBall=false;applyNavBall();setTimeout(()=>positionNavIndicator(false),540)}
function applyNavCompact(){const n=document.querySelector('.bottom-nav');if(n)n.classList.toggle('nav-compact',navCompact)}
window.addEventListener('scroll',()=>{if(navScrollTick)return;navScrollTick=true;requestAnimationFrame(()=>{navScrollTick=false;const y=window.scrollY||0,dy=y-navLastY;if(y<70)navCompact=false;else if(dy>10)navCompact=true;else if(dy<-10)navCompact=false;if(Math.abs(dy)>4)navLastY=y;applyNavCompact()})},{passive:true});
/* Deslizar muda de aba: gesto claramente horizontal na área principal
 * troca pra aba vizinha (a pílula acompanha pelo glide de sempre).
 * Não briga com rolagem vertical (pan-y), galeria, sliders horizontais,
 * slide options dos cartões nem campos: quem tem gesto horizontal
 * próprio fica fora. Sem completar o limiar, volta com elástico. */
const TAB_ORDER=['imoveis','precos-datas','revisar'];
function uxSwipeTabs(mainEl){
 if(!mainEl||mainEl.dataset.uxTabs)return;mainEl.dataset.uxTabs='1';
 let sx=0,sy=0,dx=0,active=false,drag=false;
 const excluded=t=>!t||!t.closest||t.closest('input,textarea,select,[contenteditable],a,button,.cover-gallery,.owner-cards,.home-card,.review-card,.backdrop,.profile-menu,.menu,.cal-grid,.cal-alpha-rail,[data-review-swipe]');
 const hScrollable=t=>{let el=t;while(el&&el!==mainEl){if(el.scrollWidth>el.clientWidth+6){const ox=getComputedStyle(el).overflowX;if(ox==='auto'||ox==='scroll')return true}el=el.parentElement}return false};
 mainEl.addEventListener('pointerdown',e=>{active=false;drag=false;dx=0;
  if(e.pointerType==='mouse')return;
  if(!TAB_ORDER.includes(state.page))return;
  if(document.querySelector('.backdrop,.crop-backdrop,.room-backdrop'))return;
  if(excluded(e.target)||hScrollable(e.target))return;
  sx=e.clientX;sy=e.clientY;active=true;
 },{passive:true});
 mainEl.addEventListener('pointermove',e=>{if(!active)return;const mx=e.clientX-sx,my=e.clientY-sy;
  if(!drag){if(Math.abs(my)>10&&Math.abs(my)>=Math.abs(mx)){active=false;return}
   if(Math.abs(mx)<18||Math.abs(mx)<Math.abs(my)*1.8)return;drag=true}
  dx=mx;const shown=Math.sign(dx)*Math.min(30,Math.abs(dx)*.32);
  const c=document.querySelector('#content');if(c){c.style.transition='none';c.style.transform='translateX('+shown+'px)'}
 },{passive:true});
 const end=()=>{if(!active)return;active=false;const c=document.querySelector('#content');
  if(c){c.style.transition='transform .26s cubic-bezier(.22,1,.36,1)';c.style.transform='';
   setTimeout(()=>{if(c.isConnected){c.style.transition=''}},340)}
  if(!drag)return;drag=false;
  if(Math.abs(dx)<72)return;
  const visibleTabOrder=['imoveis','precos-datas'].includes(state.page)?['imoveis','precos-datas']:TAB_ORDER;
   const idx=visibleTabOrder.indexOf(state.page),next=idx+(dx<0?1:-1);
  if(next<0||next>=TAB_ORDER.length)return;
  state.page=TAB_ORDER[next];if(state.page==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}
  navCompact=false;shell();
 };
 mainEl.addEventListener('pointerup',end,{passive:true});
 mainEl.addEventListener('pointercancel',end,{passive:true});
}
const ACCOUNT_SWITCH_FLAG='bi:conta-acessada-pelo-admin';
async function refreshAccountSwitchStatus(){
 state.accountSwitch=null;
 try{
  /* "Voltar à conta admin" só existe se ESTA aba entrou na conta pelo
   * admin (marca na sessionStorage ao trocar). Login normal — mesmo
   * com cookie antigo sobrando no navegador — não mostra a volta e
   * ainda apaga esse cookie. */
  let flag='';try{flag=sessionStorage.getItem(ACCOUNT_SWITCH_FLAG)||''}catch{}
  const session=await db.auth.getSession(),token=session.data.session?.access_token;
  if(!token)return;
  const response=await fetch('/api/team-users?action=impersonation-status',{headers:{Authorization:'Bearer '+token},cache:'no-store'});
  const result=await response.json().catch(()=>({}));
  if(response.ok&&result.active&&flag&&flag===state.user?.id)state.accountSwitch=result;
  else if(response.ok&&result.active){
   await fetch('/api/team-users?action=impersonate-clear',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}'}).catch(()=>{});
  }
 }catch{state.accountSwitch=null;}
}
async function enterTeamAccount(user,button){
 if(!isAdmin()||!user)return;
 if(!confirm('Entrar na conta de '+(user.profile?.display_name||user.name||user.email)+' ('+user.email+')? Você volta à conta admin pelo menu Perfil.'))return;
 if(!await confirmLeaveAccount('trocar de conta'))return;
 if(button){uxSetBusy(button,true,'Abrindo…')}
 try{
  const session=await db.auth.getSession(),token=session.data.session?.access_token;
  const response=await fetch('/api/team-users?action=impersonate-start',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token||'')},body:JSON.stringify({targetUserId:user.id})});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.token_hash)throw new Error(result.error||'Não foi possível entrar na conta.');
  const auth=await db.auth.verifyOtp({token_hash:result.token_hash,type:'magiclink'});
  if(auth.error)throw auth.error;
  try{sessionStorage.setItem(ACCOUNT_SWITCH_FLAG,user.id)}catch{}
  state.page='imoveis';
  say('Conta acessada: '+(result.targetEmail||user.email)+'.');
 }catch(error){say(error.message||'Não foi possível entrar na conta.',true);if(button){uxSetBusy(button,false);button.textContent='Entrar na conta'}}
}
async function returnToAdmin(){
 if(!state.accountSwitch?.active)return;
 if(!await confirmLeaveAccount('voltar à conta admin'))return;
 try{
  const session=await db.auth.getSession(),token=session.data.session?.access_token;
  const response=await fetch('/api/team-users?action=impersonate-return',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token||'')},body:'{}'});
  const result=await response.json().catch(()=>({}));
  if(!response.ok||!result.token_hash)throw new Error(result.error||'Não foi possível voltar à conta admin.');
  const auth=await db.auth.verifyOtp({token_hash:result.token_hash,type:'magiclink'});
  if(auth.error)throw auth.error;
  try{sessionStorage.removeItem(ACCOUNT_SWITCH_FLAG)}catch{}
  state.page='equipe';
  say('Você voltou à conta de administrador.');
 }catch(error){say(error.message||'Não foi possível voltar à conta admin.',true)}
}
async function deleteTeamAccount(user,button){
 if(!isAdmin()||!user)return;
 const typed=prompt('Excluir a conta de '+(user.profile?.display_name||user.name||user.email)+' para sempre?\n\nOs imóveis dela serão transferidos para você (admin) antes da exclusão. O perfil público do corretor será apagado.\n\nPara confirmar, digite o e-mail da conta:');
 if(typed===null)return;
 if(typed.trim().toLowerCase()!==String(user.email||'').toLowerCase()){say('E-mail não confere. Exclusão cancelada.',true);return}
 if(button){uxSetBusy(button,true,'Excluindo…')}
 try{
  const result=await teamApi('PATCH',{action:'delete',userId:user.id,confirmEmail:typed.trim()});
  say('Conta excluída. '+(result.transferredHomes?result.transferredHomes+' imóvel(is) transferido(s) para o admin.':'Nenhum imóvel para transferir.'));
  loadTeam();
 }catch(error){say(error.message,true);if(button){uxSetBusy(button,false);button.textContent='Excluir conta'}}
}

// Preferências de apresentação ficam neste dispositivo e são separadas por conta.
let settingsSection='inicio',preferenceOwner=null,personalPreferences={};
const systemTheme=window.matchMedia('(prefers-color-scheme: dark)');
const preferenceKey=()=>preferenceOwner?'bi:preferencias:'+preferenceOwner:null;
function savePersonalPreference(key,value){
 personalPreferences={...personalPreferences,[key]:value};
 try{if(preferenceKey())localStorage.setItem(preferenceKey(),JSON.stringify(personalPreferences))}catch{}
}
function applyPersonalPreferences(){
 const owner=state.user?.id||null;
 if(owner!==preferenceOwner){
  preferenceOwner=owner;personalPreferences={};
  try{personalPreferences=JSON.parse(localStorage.getItem(preferenceKey())||'{}')||{}}catch{}
  let fallbackScale='1',fallbackTheme='light';
  try{fallbackScale=localStorage.getItem(uiScaleKey)||'1';fallbackTheme=localStorage.getItem(themeKey)||'light'}catch{}
  applyUiScale(personalPreferences.scale||fallbackScale);
  personalPreferences.theme ||= ['light','dark','black','system'].includes(fallbackTheme)?fallbackTheme:'light';
 }
 const position=navPositions.some(([v])=>v===personalPreferences.position)?personalPreferences.position:'auto';
 document.documentElement.dataset.navPosition=position;
 const theme=personalPreferences.theme||'light';
 applyTheme(theme==='system'?(systemTheme.matches?'dark':'light'):theme);
}
systemTheme.addEventListener('change',()=>{if(personalPreferences.theme==='system')applyTheme(systemTheme.matches?'dark':'light')});
function settingsSectionPage(){
 const section=settingsSection;
 if(section==='inicio')return settingsHub({ownerAllowed:canViewOwnerData(),analyticsAllowed:brokerAccessLevel()==='maximo',admin:isAdmin()});
 const back='<div class="settings-backline"><button type="button" data-settings-section="inicio">‹ Voltar às configurações</button></div>';
 if(section==='perfil')return back+brokerProfilePage();
 if(section==='aparencia')return settingsHeading('Tema e aparência','Escolha como o BancoImob aparece neste dispositivo.')+'<div class="settings-page">'+appearanceControls(personalPreferences.theme||'light')+'</div>';
 if(section==='acessibilidade')return settingsHeading('Acessibilidade','Ajuste o tamanho da interface neste dispositivo.')+'<div class="settings-page"><section class="settings-group"><h2>Tamanho da interface</h2><div class="settings-choices"><label class="ui-scale-heading"><span>Zoom da interface</span><strong data-ui-scale-label>'+uiScaleOptions.find(([v])=>v===currentUiScale)[1]+'</strong></label><div class="ui-scale-slider-wrap"><input data-ui-scale-slider type="range" min="0" max="4" step="1" value="'+uiScaleOptions.findIndex(([v])=>v===currentUiScale)+'" aria-label="Tamanho da interface"><div class="ui-scale-ticks" aria-hidden="true">'+uiScaleOptions.map(([v,label],i)=>'<span data-ui-scale-tick="'+i+'" class="'+(v===currentUiScale?'active':'')+'">'+label+'</span>').join('')+'</div></div></div></section></div>';
 if(section==='navegacao')return settingsHeading('Navegação e interface','Escolha onde a barra flutuante fica na tela.')+'<div class="settings-page">'+navigationControls(personalPreferences.position||'auto')+'</div>';
 if(section==='conta')return settingsHeading('Conta e segurança','Informações da conta conectada.')+'<div class="settings-page"><section class="settings-group"><h2>Conta atual</h2><div class="settings-choices"><p>'+safe(state.user?.email||'')+'</p><button type="button" class="btn secondary" data-settings-action="logout">Sair da conta</button>'+(state.accountSwitch?.active?'<button type="button" class="btn secondary" data-settings-action="return-admin">Voltar à conta admin</button>':'')+'</div></section></div>';
 if(section==='ferramentas'){
  const action=(id,label)=>'<button type="button" class="settings-action" data-settings-action="'+id+'">'+label+' <span aria-hidden="true">›</span></button>';
  const pageLink=(id,label)=>'<button type="button" class="settings-action" data-settings-page="'+id+'">'+label+' <span aria-hidden="true">›</span></button>';
  let tools=action('push','Notificações')+action('push-test','Enviar notificação de teste')+action('about','Sobre o BancoImob');
  if(brokerAccessLevel()==='maximo')tools+=action('reviews','Aprovar avaliações')+action('tag','Etiquetar fotos dos imóveis')+action('tags','Revisar etiquetas')+(isAdmin()?action('classification','Aplicar classificação das fotos'):'')+pageLink('importar','Importar anúncio');
  return settingsHeading('Ferramentas','Ações disponíveis para sua conta.')+'<div class="settings-page"><section class="settings-group"><h2>Ferramentas disponíveis</h2><div class="settings-rows">'+tools+'</div></section></div>';
 }
 return '';
}
function wireSettings(){
 const content=document.querySelector('#content');if(!content||state.page!=='perfil')return;
 content.querySelectorAll('[data-settings-section]').forEach(b=>b.onclick=()=>{settingsSection=b.dataset.settingsSection;if(settingsSection==='perfil')openBrokerProfile();else page();window.scrollTo(0,0)});
 content.querySelectorAll('[data-settings-page]').forEach(b=>b.onclick=()=>goToPage(b.dataset.settingsPage,b));
 content.querySelectorAll('[name="settings-theme"]').forEach(b=>b.onchange=()=>{savePersonalPreference('theme',b.value);applyTheme(b.value==='system'?(systemTheme.matches?'dark':'light'):b.value)});
 content.querySelectorAll('[name="settings-position"]').forEach(b=>b.onchange=()=>{savePersonalPreference('position',b.value);applyPersonalPreferences();requestAnimationFrame(()=>positionNavIndicator(false))});
 content.querySelectorAll('[data-settings-action]').forEach(b=>b.onclick=async()=>{
  const action=b.dataset.settingsAction;
  if(action==='logout')return doLogout();
  if(action==='return-admin')return returnToAdmin();
  if(action==='reviews')return openPendingReviews();
  if(action==='tag')return tagAllUntaggedPhotos();
  if(action==='tags')return openTagReview();
  if(action==='classification')return applyPhotoClassification();
  if(action==='about')return openAboutModal();
  if(action==='tutorial')return startDynamicTutorial();
  if(action==='push'||action==='push-test'){
   b.disabled=true;
   try{
    if(action==='push'){if(await pushState()==='on'){await disablePush(db);say('Notificações desativadas neste aparelho.')}else{await enablePush(db);say('Notificações ativadas neste aparelho.')}}
    else{const result=await testPush(db);say(result.sent?'Teste enviado para '+result.sent+' aparelho(s).':result.error||'Teste não enviado.',!result.sent)}
   }catch(error){say(error.message||'Não foi possível concluir a ação.',true)}finally{b.disabled=false}
  }
 });
}
function goToPage(id,origin){
 const change=()=>{if(id==='perfil')settingsSection='inicio';state.page=id;if(id==='acessos')analyticsState.refreshOnEnter=true;if(id==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}shell()};
 if(origin)navigateWithMotion(origin,change);else change();
}
function shell(){
 captureNavIndicator();uxCloseCardMenus();applyPersonalPreferences();
 app.innerHTML='<div class="layout"><main class="main"><section class="content" id="content"></section></main><nav class="bottom-nav" aria-label="Navegação principal"><div class="workspace-brand"><i aria-hidden="true">≈</i><span><b>BancoImob</b><small>Gestão de temporada</small></span></div>'+bottomNavHtml()+'</nav></div>';
 document.querySelectorAll('.bottom-nav [data-page]').forEach(b=>b.onclick=e=>{e.preventDefault();goToPage(b.dataset.page,b)});
 applyTheme(document.documentElement.dataset.theme||'light');try{page()}catch(error){renderPageError(error);}positionNavIndicator();applyNavCompact();applyNavBall();const navEl=document.querySelector('.bottom-nav');if(navEl){navEl.addEventListener('pointerdown',()=>{if(!navBall)armNavBall()},{passive:true});navEl.addEventListener('pointerenter',e=>{if(e.pointerType!=='mouse')return;if(navBall)wakeNavIsland();else clearTimeout(navBallTimer)});navEl.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!navBall)armNavBall()});const ballBtn=navEl.querySelector('#navBall');if(ballBtn)ballBtn.onclick=e=>{e.stopPropagation();try{navigator.vibrate&&navigator.vibrate(8)}catch{}wakeNavIsland()};if(!navBall)armNavBall()}uxSwipeTabs(document.querySelector('.main'));loadAnalyticsBadge();}
/*
 * FILTROS DE HOSPEDAGEM: regras comerciais do catálogo.
 * O orçamento usa uma diária válida para todo o intervalo ou a diária base
 * claramente identificada. Registros antigos ambíguos não entram no cálculo.
 */
const foldForMark=value=>[...String(value??'')].map(ch=>ch.normalize('NFD').replace(/[\u0300-\u036f]/g,'').charAt(0)||ch).join('').toLocaleLowerCase('pt-BR');
function highlightSearch(text,query){
 const q=foldForMark(String(query||'').trim());if(!q)return safe(text);
 const idx=foldForMark(text).indexOf(q);if(idx<0)return safe(text);
 return safe(String(text).slice(0,idx))+'<mark class="bi-mark">'+safe(String(text).slice(idx,idx+q.length))+'</mark>'+safe(String(text).slice(idx+q.length));
}
function normalizeSearchText(value){
 return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9\s]/g,' ').replace(/\s+/g,' ').trim();
}
function homeAmenitySet(home){
 const d=home.detalhes||{},items=new Set();
 const add=value=>{const key=normalizeSearchText(value);if(key)items.add(key)};
 (Array.isArray(home.comodidades)?home.comodidades:[]).forEach(add);
 if(home.piscina)add('Piscina');if(home.churrasqueira)add('Churrasqueira');if(home.area_gourmet)add('Área gourmet');if(home.servico_praia)add('Serviço de praia');
 if(d.ar_condicionado)add('Ar-condicionado');if(d.wifi)add('Wi-Fi');if(d.pet_friendly)add('Pet friendly');if(d.piscina_privativa)add('Piscina privativa');
 if(d.cozinha_equipada)add('Cozinha equipada');if(d.maquina_lavar)add('Máquina de lavar');if(d.sala_jogos)add('Sala de jogos');if(d.berco_infantil)add('Berço infantil');
 if(d.varanda||d.sacada)add('Varanda');if(d.vista_mar)add('Vista para o mar');if(Number(d.vagas||home.vagas||0)>0)add('Vaga de garagem');
 if(Number(home.distancia_praia)===0)add('Pé na areia');if(d.jacuzzi)add('Jacuzzi');if(d.condominio_fechado)add('Condomínio fechado');
 if(items.has('climatizada'))items.add('ar condicionado');
 return items;
}
/* SITUAÇÃO DO IMÓVEL: só existe em função das datas buscadas. Sem
 * check-in e check-out no filtro não há como saber — o card não mostra
 * rótulo de situação. Arquivado continua vindo de ativo, sempre. Não há
 * "pausado" em mare_imoveis: a coluna disponibilidade_status existe no
 * schema, mas o app nunca a lê nem a escreve. */
function hasPeriod(filters){const f=filters||state.filters;return Boolean(f&&f.startDate&&f.endDate&&f.endDate>f.startDate)}
function homeStatus(p,filters){
 if(p.ativo===false)return {key:'arquivado',label:'Arquivado'};
 const f=filters||state.filters;
 if(!hasPeriod(f))return null;
 return isHomeAvailable(p,f)?{key:'disponivel',label:'Disponível'}:{key:'reservado',label:'Reservado'};
}
/* Números do painel Sobre: calculados ao vivo dos dados carregados. */
function aboutPanelHtml(){
 const total=state.homes.length;
 const archived=state.homes.filter(h=>h.ativo===false).length;
 const active=total-archived;
 const hasDates=hasPeriod(state.filters);
 const avail=hasDates?state.homes.filter(h=>h.ativo!==false&&isHomeAvailable(h,state.filters)).length:null;
 const y=new Date().getFullYear(),revStart=y+'-12-27',revEnd=(y+1)+'-01-03';
 const revSet=new Set(state.reservations.filter(r=>['bloqueado','reservado','confirmado'].includes(String(r.status||'').toLowerCase())&&r.data_inicio<revEnd&&r.data_fim>revStart).map(r=>r.imovel_id));
 return '<dl><div><dt>Imóveis cadastrados</dt><dd>'+total+'</dd></div><div><dt>Arquivados</dt><dd>'+archived+'</dd></div><div><dt>Disponíveis no período</dt><dd>'+(avail===null?'Sem datas':avail+' de '+active)+'</dd></div><div><dt>Réveillon já reservados</dt><dd>'+revSet.size+' de '+active+'</dd></div></dl>';
}
/* Sobre (resumo) só no perfil de usuário: abre o mesmo painel num modal. */
function openAboutModal(){
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true" aria-labelledby="aboutModalTitle"><div class="modal-head"><div><small class="kicker">SOBRE O BANCOIMOB</small><h2 id="aboutModalTitle">Resumo</h2></div><div class="modal-head-actions"><button type="button" class="logout-btn theme-btn" id="about-theme">'+(document.documentElement.dataset.theme==='dark'?'☀ Modo claro':'☾ Modo escuro')+'</button><button type="button" class="logout-btn" data-logout>Logout ↗</button><button type="button" data-close aria-label="Fechar">×</button></div></div><div class="about-modal-body">'+aboutPanelHtml()+'</div></section>';
 document.body.append(overlay);
 const aboutTheme=overlay.querySelector('#about-theme');if(aboutTheme)aboutTheme.onclick=()=>toggleTheme(aboutTheme);
 overlay.querySelector('[data-logout]').onclick=()=>doLogout();
 overlay.querySelector('[data-close]').onclick=()=>uxClose(overlay);
 overlay.onclick=e=>{if(e.target===overlay)uxClose(overlay)};
}
/* ACESSOS AOS ANÚNCIOS (analytics, só admin): a pessoa abre o link,
 * faz o check-in do nome na caixinha e navega. Ao abrir o BI, um selo
 * no botão Perfil (e na entrada Acessos do menu) mostra quantos
 * acessos novos houve desde a última vez que a tela Acessos foi
 * aberta ("visto até" no localStorage deste aparelho; abrir a tela
 * marca como visto e zera o selo; acessos dos aparelhos da equipe não
 * contam). Perfil > Acessos mostra um card por pessoa — nome
 * confirmado no check-in ou código sequencial #1, #2, #3... — com o
 * relatório dela: rolagem, galeria, tempo total e acessos. A
 * navegação é em três níveis: pessoas -> imóveis visitados pela
 * pessoa -> log só daquele imóvel, sem misturar logs. Leitura, selo
 * e limpeza via /api/owner-profile (admin
 * autenticado); a tabela é fechada por RLS. Aparelhos da equipe são
 * marcados neste navegador (visitor_id salvo) ou tocando num visitante
 * e marcando como equipe; "Limpar acessos da equipe" apaga só os
 * acessos desses aparelhos. */
const analyticsState = { loading: false, loaded: false, error: '', data: null, visitorId: null, homeId: null, clearing: false, novos: 0, badgeAt: 0, badgeLoading: false, refreshOnEnter: false, refreshQueued: false, groupId: null, brokerFolderId: null, selecting: false, selected: [], logOldestFirst: false, grupos: null, gruposSynced: false, gruposServer: null, gruposLoading: false, gruposTried: false, gruposPushing: false, gruposPushQueued: false };
const ANALYTICS_SEEN_KEY = 'bancoimob:acessos-vistos-ate';
function analyticsSeenUntil() {
  try {
    const saved = localStorage.getItem(ANALYTICS_SEEN_KEY);
    if (saved && !Number.isNaN(new Date(saved).getTime())) return saved;
    /* Primeira vez: a base é agora, para o histórico antigo (testes)
     * não virar selo de "novo" — só acesso daqui pra frente conta. */
    const now = new Date().toISOString();
    localStorage.setItem(ANALYTICS_SEEN_KEY, now);
    return now;
  } catch { return new Date().toISOString(); }
}
function analyticsMarkSeen(iso) {
  const when = iso && !Number.isNaN(new Date(iso).getTime()) ? new Date(iso).toISOString() : new Date().toISOString();
  try { localStorage.setItem(ANALYTICS_SEEN_KEY, when); } catch {}
  analyticsState.novos = 0;
  analyticsUpdateBadgeDom();
}
function analyticsBadgeLabel(novos) {
  return novos > 99 ? '99+' : String(novos);
}
function analyticsBadgeHtml() {
  if (!isAdmin()) return '';
  const novos = analyticsState.novos || 0;
  return '<span class="acessos-badge" data-acessos-badge' + (novos > 0 ? '' : ' hidden') + '>' + (novos > 0 ? analyticsBadgeLabel(novos) : '') + '</span>';
}
function analyticsUpdateBadgeDom() {
  const novos = analyticsState.novos || 0;
  document.querySelectorAll('[data-acessos-badge]').forEach(el => {
    el.hidden = novos <= 0;
    el.textContent = novos > 0 ? analyticsBadgeLabel(novos) : '';
  });
}
/* Selo de novo acesso: busca leve ao abrir o BI (no máximo 1x/min nas
 * navegações seguintes). Qualquer falha = sem selo, sem erro na tela. */
async function loadAnalyticsBadge() {
  if (state.page === 'acessos' || analyticsState.badgeLoading) return;
  if (Date.now() - analyticsState.badgeAt < 60000) return;
  analyticsState.badgeLoading = true;
  analyticsState.badgeAt = Date.now();
  try {
    const session = await db.auth.getSession();
    const exclude = [...new Set([...analyticsTeamIds(), analyticsOwnVisitorId()].filter(Boolean))];
    const query = '/api/owner-profile?action=analytics-badge&since=' + encodeURIComponent(analyticsSeenUntil()) +
      (exclude.length ? '&exclude=' + encodeURIComponent(exclude.join(',')) : '');
    const response = await fetch(query, { headers: { Authorization: 'Bearer ' + (session.data.session?.access_token || '') } });
    const result = await response.json().catch(() => ({}));
    analyticsState.novos = response.ok && Number.isFinite(Number(result.novos)) ? Number(result.novos) : 0;
    analyticsUpdateBadgeDom();
  } catch {
    /* sem selo, sem barulho */
  } finally {
    analyticsState.badgeLoading = false;
  }
}
async function loadAnalytics(force = false) {
  if (analyticsState.loading) { if (force) analyticsState.refreshQueued = true; return; }
  if (analyticsState.loaded && !force) return;
  analyticsState.loading = true; analyticsState.error = ''; uxProgressStart();
  try {
    const session = await db.auth.getSession();
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 20000) : null;
    let response;
    try {
      response = await fetch('/api/owner-profile?action=analytics', { headers: { Authorization: 'Bearer ' + (session.data.session?.access_token || '') }, ...(controller ? { signal: controller.signal } : {}) });
    } catch (fetchError) {
      if (fetchError && fetchError.name === 'AbortError') throw new Error('Os acessos demoraram demais para carregar. Confira a conexão e toque em Tentar de novo.');
      throw fetchError;
    } finally { if (timer) clearTimeout(timer); }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Não foi possível carregar os acessos.');
    analyticsState.data = result; analyticsState.loaded = true;
    if (state.page === 'acessos') analyticsMarkSeen(result.atualizadoEm);
    analyticsGroupsLoad(force);
  } catch (error) {
    analyticsState.error = error.message || 'Não foi possível carregar os acessos.';
  } finally {
    analyticsState.loading = false; uxProgressStop();
    if (state.page === 'acessos') page();
    if (analyticsState.refreshQueued) { analyticsState.refreshQueued = false; loadAnalytics(true); }
  }
}
const ANALYTICS_TEAM_KEY = 'bancoimob:equipe-visitor-ids';
function analyticsTeamIds() {
  try {
    const value = JSON.parse(localStorage.getItem(ANALYTICS_TEAM_KEY) || '[]');
    return Array.isArray(value) ? value.filter(id => typeof id === 'string' && id) : [];
  } catch { return []; }
}
function analyticsSaveTeamIds(ids) {
  try { localStorage.setItem(ANALYTICS_TEAM_KEY, JSON.stringify([...new Set(ids)])); } catch {}
}
function analyticsOwnVisitorId() {
  try { return localStorage.getItem('bancoimob:visitor-id') || ''; } catch { return ''; }
}
/* GRUPOS DE PESSOAS NOS ACESSOS (pastas): Andre junta manualmente quem
 * acessou junto (ex.: o link que virou discussão no grupo da Ana Luiza)
 * numa pasta com nome, como pseudo-organização. Ninguém é agrupado
 * automaticamente por horário. A pasta guarda visitor_ids (a identidade
 * estável do card, com ou sem nome confirmado); pessoa pertence a no
 * máximo uma pasta — atribuir a outra move. Persistência: servidor
 * (mare_acesso_grupos + mare_acesso_grupo_membros via
 * /api/owner-profile, só admin) pra valer no celular e no PC; enquanto
 * as tabelas não existirem, funciona no localStorage deste aparelho e
 * sincroniza pro servidor na primeira vez que ele responder, sem perder
 * o que foi organizado localmente. Excluir a pasta não apaga pessoas
 * nem acessos. */
/* GRUPOS-ACESSOS-INICIO */
const ANALYTICS_GROUPS_KEY = 'bancoimob:acessos-grupos';
const ANALYTICS_FOLDER_SVG = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';
function analyticsNormalizeGroups(list) {
  const seen = new Set();
  const out = [];
  for (const g of Array.isArray(list) ? list : []) {
    if (!g || typeof g !== 'object') continue;
    const id = String(g.id || '').trim();
    const nome = String(g.nome || '').trim().slice(0, 80);
    if (!id || !nome || out.some(x => x.id === id)) continue;
    const membros = [];
    for (const m of Array.isArray(g.membros) ? g.membros : []) {
      const vid = String(m || '').trim();
      /* Exclusividade: a primeira pasta que contém a pessoa fica com ela. */
      if (vid && !seen.has(vid)) { seen.add(vid); membros.push(vid); }
    }
    out.push({ id, nome, membros });
  }
  return out;
}
function analyticsGroupsLocal() {
  try {
    const raw = localStorage.getItem(ANALYTICS_GROUPS_KEY);
    if (!raw) return { grupos: [], synced: false, exists: false };
    const parsed = JSON.parse(raw);
    return { grupos: analyticsNormalizeGroups(parsed?.grupos), synced: Boolean(parsed?.synced), exists: true };
  } catch { return { grupos: [], synced: false, exists: false }; }
}
function analyticsGroups() {
  if (!analyticsState.grupos) analyticsState.grupos = analyticsGroupsLocal().grupos;
  return analyticsState.grupos;
}
function analyticsGroupsSaveLocal(synced) {
  analyticsState.gruposSynced = Boolean(synced);
  try {
    localStorage.setItem(ANALYTICS_GROUPS_KEY, JSON.stringify({ grupos: analyticsGroups(), synced: Boolean(synced) }));
  } catch {}
}
function analyticsGroupOf(visitorId) {
  return analyticsGroups().find(g => g.membros.includes(visitorId)) || null;
}
function analyticsNewGroupId() {
  try { return crypto.randomUUID(); } catch {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
  }
}
/* União servidor + local ainda não sincronizado: o que foi organizado
 * neste aparelho vence (nome e atribuição), sem perder o resto. */
function analyticsMergeGroups(serverGroups, localGroups) {
  const merged = analyticsNormalizeGroups(serverGroups).map(g => ({ ...g, membros: [...g.membros] }));
  for (const local of analyticsNormalizeGroups(localGroups)) {
    for (const g of merged) g.membros = g.membros.filter(id => !local.membros.includes(id));
    const existing = merged.find(g => g.id === local.id);
    if (existing) {
      existing.nome = local.nome;
      existing.membros = [...new Set([...existing.membros, ...local.membros])];
    } else {
      merged.push({ id: local.id, nome: local.nome, membros: [...local.membros] });
    }
  }
  return analyticsNormalizeGroups(merged);
}
function analyticsGroupStats(grupo, visitantes) {
  const byId = new Map((visitantes || []).map(v => [v.visitor_id, v]));
  const presentes = (grupo?.membros || []).map(id => byId.get(id)).filter(Boolean);
  const sum = fn => presentes.reduce((total, v) => total + (Number(fn(v)) || 0), 0);
  const likes = presentes.filter(v => v.reacao === 'like').length;
  const dislikes = presentes.filter(v => v.reacao === 'dislike').length;
  return {
    pessoas: (grupo?.membros || []).length,
    presentes: presentes.length,
    ultimoAcesso: presentes.reduce((max, v) => (!max || new Date(v.ultimoAcesso) > new Date(max) ? v.ultimoAcesso : max), null),
    tempoTotalSeg: sum(v => v.tempoTotalSeg),
    acessos: sum(v => v.acessos || v.visitas),
    rolagemMax: presentes.reduce((max, v) => Math.max(max, Number(v.rolagem) || 0), 0),
    galeria: sum(v => v.galeria),
    slider: sum(v => v.slider),
    likes, dislikes,
    semReacao: presentes.length - likes - dislikes
  };
}
function analyticsGroupReactionText(stats) {
  const parts = [];
  if (stats.likes) parts.push('Gostei ' + stats.likes);
  if (stats.dislikes) parts.push('Não gostei ' + stats.dislikes);
  return parts.length ? parts.join(' · ') : 'Sem reação';
}
/* Toda mudança vale na tela na hora, grava local e empurra pro servidor;
 * se as tabelas ainda não existirem, fica só local até a migration. */
function analyticsGroupsChanged(message) {
  analyticsState.grupos = analyticsNormalizeGroups(analyticsGroups());
  analyticsGroupsSaveLocal(false);
  page();
  /* Primeiro contato com o servidor é sempre leitura+merge (load);
   * só empurra estado inteiro depois que ele já foi lido, pra um
   * envio velho não atropelar pasta criada no outro aparelho. */
  if (analyticsState.gruposServer === true) analyticsGroupsPush();
  else if (analyticsState.gruposServer === null) analyticsGroupsLoad();
  if (message) say(message);
}
function analyticsCreateGroup(nome) {
  const clean = String(nome || '').trim().slice(0, 80);
  if (!clean) return null;
  const grupo = { id: analyticsNewGroupId(), nome: clean, membros: [] };
  analyticsGroups().push(grupo);
  analyticsGroupsChanged();
  return grupo;
}
function analyticsRenameGroup(groupId, nome) {
  const clean = String(nome || '').trim().slice(0, 80);
  const grupo = analyticsGroups().find(g => g.id === groupId);
  if (!grupo || !clean) return false;
  grupo.nome = clean;
  analyticsGroupsChanged('Pasta renomeada para ' + clean + '.');
  return true;
}
function analyticsDeleteGroup(groupId) {
  const grupo = analyticsGroups().find(g => g.id === groupId);
  if (!grupo) return false;
  analyticsState.grupos = analyticsGroups().filter(g => g.id !== groupId);
  if (analyticsState.groupId === groupId) analyticsState.groupId = null;
  analyticsGroupsChanged('Pasta ' + grupo.nome + ' excluída. As pessoas e os acessos continuam.');
  return true;
}
/* Atribuir move (exclusividade); groupId null tira da pasta. */
function analyticsAssignVisitors(visitorIds, groupId) {
  const ids = [...new Set((visitorIds || []).map(id => String(id || '').trim()).filter(Boolean))];
  if (!ids.length) return false;
  for (const g of analyticsGroups()) g.membros = g.membros.filter(id => !ids.includes(id));
  const destino = groupId ? analyticsGroups().find(g => g.id === groupId) : null;
  if (destino) destino.membros = [...new Set([...destino.membros, ...ids])];
  analyticsGroupsChanged();
  return true;
}
async function analyticsGroupsRequest(action, body) {
  const session = await db.auth.getSession();
  const response = await fetch('/api/owner-profile?action=' + action, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization: 'Bearer ' + (session.data.session?.access_token || ''),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error || 'Não foi possível sincronizar as pastas.');
  return result;
}
async function analyticsGroupsPush() {
  if (analyticsState.gruposPushing) { analyticsState.gruposPushQueued = true; return; }
  analyticsState.gruposPushing = true;
  const snapshot = JSON.stringify(analyticsGroups());
  try {
    const result = await analyticsGroupsRequest('analytics-groups-save', { grupos: JSON.parse(snapshot) });
    if (result.pendingMigration) {
      analyticsState.gruposServer = false;
    } else {
      analyticsState.gruposServer = true;
      /* Só marca sincronizado se nada mudou durante o envio. */
      if (JSON.stringify(analyticsGroups()) === snapshot) analyticsGroupsSaveLocal(true);
    }
  } catch {
    /* Sem rede/servidor: fica local e tenta de novo na próxima abertura. */
  } finally {
    analyticsState.gruposPushing = false;
    if (analyticsState.gruposPushQueued) {
      analyticsState.gruposPushQueued = false;
      analyticsGroupsPush();
    }
  }
}
async function analyticsGroupsLoad(force = false) {
  if (analyticsState.gruposLoading) return;
  if (analyticsState.gruposTried && !force) return;
  analyticsState.gruposLoading = true;
  analyticsState.gruposTried = true;
  try {
    /* Não ler o servidor com um envio em voo: ele gravaria estado
     * velho por cima do que a leitura acabou de trazer. */
    while (analyticsState.gruposPushing) await new Promise(r => setTimeout(r, 50));
    const result = await analyticsGroupsRequest('analytics-groups');
    if (result.pendingMigration) {
      /* Tabelas ainda não existem: pastas vivem neste aparelho. */
      analyticsState.gruposServer = false;
      analyticsState.grupos = analyticsGroupsLocal().grupos;
      return;
    }
    analyticsState.gruposServer = true;
    const serverGroups = analyticsNormalizeGroups(result.grupos);
    const local = analyticsGroupsLocal();
    if (!local.exists || local.synced) {
      /* Servidor é a fonte da verdade (vale no celular e no PC). */
      analyticsState.grupos = serverGroups;
      analyticsGroupsSaveLocal(true);
    } else if (!local.grupos.length && serverGroups.length) {
      /* Aparelho esvaziou as pastas sem sincronizar: vale o local. */
      analyticsState.grupos = [];
      analyticsGroupsSaveLocal(false);
      analyticsGroupsPush();
    } else {
      /* Organizado local antes das tabelas existirem: une e sobe. */
      analyticsState.grupos = analyticsMergeGroups(serverGroups, local.grupos);
      analyticsGroupsSaveLocal(false);
      analyticsGroupsPush();
    }
  } catch {
    analyticsState.grupos = analyticsGroupsLocal().grupos;
  } finally {
    analyticsState.gruposLoading = false;
    if (state.page === 'acessos' && !analyticsState.visitorId) page();
  }
}
/* GRUPOS-ACESSOS-FIM */

async function analyticsClear(mode) {
  if (analyticsState.clearing) return;
  const teamIds = analyticsTeamIds();
  if (mode === 'team' && !teamIds.length) {
    say('Nenhum aparelho marcado como equipe ainda. Marque este aparelho ou um visitante como equipe primeiro.', true);
    return;
  }
  const question = mode === 'all'
    ? 'Limpar TODOS os acessos registrados? Isso apaga o histórico de todos os visitantes e a numeração recomeça do #1.'
    : 'Limpar só os acessos dos aparelhos marcados como equipe (' + teamIds.length + ')? Os acessos dos clientes ficam.';
  if (!confirm(question)) return;
  analyticsState.clearing = true; page();
  try {
    const session = await db.auth.getSession();
    const response = await fetch('/api/owner-profile?action=' + (mode === 'all' ? 'analytics-clear-all' : 'analytics-clear-team'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session.data.session?.access_token || '') },
      body: JSON.stringify(mode === 'team' ? { visitorIds: teamIds } : {})
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Não foi possível limpar os acessos.');
    if (result.pendingMigration) {
      say('A tabela de acessos ainda não existe no Supabase (migration pendente), então não há o que limpar.', true);
    } else {
      say(mode === 'all'
        ? 'Todos os acessos foram limpos' + (result.deleted ? ' (' + result.deleted + ' registros)' : '') + '. A numeração recomeça do #1.'
        : 'Acessos da equipe limpos' + (result.deleted ? ' (' + result.deleted + ' registros)' : '') + '.');
    }
    analyticsState.visitorId = null;
    analyticsState.homeId = null;
    analyticsState.loaded = false;
    analyticsMarkSeen();
    await loadAnalytics(true);
  } catch (error) {
    say(error.message || 'Não foi possível limpar os acessos.', true);
  } finally {
    analyticsState.clearing = false;
    if (state.page === 'acessos') page();
  }
}
function analyticsDuration(seconds) {
  if (seconds == null) return '—';
  const s = Math.max(0, Math.round(seconds));
  return Math.floor(s / 60) + 'min ' + (s % 60) + 's';
}
function analyticsWhen(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const day = new Date(d); day.setHours(0, 0, 0, 0);
  const diff = Math.round((today - day) / 86400000);
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (diff === 0) return 'hoje, ' + time;
  if (diff === 1) return 'ontem, ' + time;
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + time;
}
function analyticsHomeName(id) {
  const home = state.homes.find(h => h.id === id);
  return home ? (home.apelido_privado || home.titulo || 'Imóvel sem título') : 'Imóvel removido';
}
const analyticsClickLabels = {
  share_click: 'Compartilhar/copiar', expand_click: 'Ver mais', location_click: 'Localização',
  gallery_open: 'Galeria', counter_click: 'Contador de fotos', slider_open: 'Slider de fotos', slider_nav: 'Navegação no slider', room_click: 'Fotos de cômodo', amenity_click: 'Comodidade', like_click: 'Gostei', dislike_click: 'Não gostei', reaction_remove: 'Removeu o like/dislike', reserve_click: 'Falar com o corretor', phone_click: 'Telefone', contact_click: 'Contato',
  availability_click: 'Disponibilidade'
};
const analyticsSectionLabel = { fotos: 'viu as fotos', descricao: 'leu a descrição', comodidades: 'viu as comodidades', calendario: 'viu o calendário', avaliacoes: 'viu as avaliações', corretor: 'viu o corretor', contato: 'chegou ao contato', fim: 'foi até o fim' };
const analyticsSectionName = { fotos: 'Fotos', descricao: 'Descrição', comodidades: 'Comodidades', calendario: 'Calendário/preços', avaliacoes: 'Avaliações', corretor: 'Corretor', fim: 'Fim da página' };
const analyticsOriginLabel = { 'link-erica': 'link da Érica', 'link-andre': 'link do André', whatsapp: 'WhatsApp', google: 'Google', instagram: 'Instagram', facebook: 'Facebook', direto: 'link direto', outros: 'outra origem' };
function analyticsOriginText(origin){
 const value=String(origin||'');
 const match=value.match(/^link-corretor-([a-z0-9-]+)-([0-9a-f]{8})$/i);
 if(match)return 'link de '+match[1].split('-').filter(Boolean).map(part=>part.charAt(0).toUpperCase()+part.slice(1)).join(' ');
 return analyticsOriginLabel[value]||value||'link direto';
}
function analyticsBrokerFolder(v){
 const origin=String(v?.origem||'').toLowerCase();
 if(origin==='link-andre')return {id:'andre',name:'André'};
 if(origin==='link-erica')return {id:'erica',name:'Érica'};
 const match=origin.match(/^link-corretor-([a-z0-9-]+)-[0-9a-f]{8}$/i);
 if(!match)return null;
 const raw=match[1].split('-').filter(Boolean);
 const name=raw.map(part=>part.charAt(0).toUpperCase()+part.slice(1)).join(' ');
 if(/^(andre|andre-bronca|andre60|andre-bronca60|andre-60)$/i.test(match[1]))return {id:'andre',name:'André'};
 if(/^(erica|erica-bronca)$/i.test(match[1]))return {id:'erica',name:'Érica'};
 return {id:match[1],name};
}
function analyticsBrokerFolderDetailHtml(folderId,visitors){
 const people=(visitors||[]).filter(v=>analyticsBrokerFolder(v)?.id===folderId)
  .sort((a,b)=>new Date(b.ultimoAcesso)-new Date(a.ultimoAcesso));
 const folder=people.map(analyticsBrokerFolder).find(Boolean)||({id:folderId,name:folderId==='andre'?'André':folderId==='erica'?'Érica':folderId});
 const back='<button type="button" class="btn secondary analytics-back" data-analytics-broker-back>‹ Voltar às pastas</button>';
 return back+'<p class="analytics-breadcrumb">Acessos › '+safe(folder.name)+'</p><h2 class="analytics-home-title">'+safe(folder.name)+'</h2>'+
  '<p class="field-help">Visitantes que acessaram anúncios pelos links deste corretor.</p>'+
  analyticsPersonCardsHtml(people,'<section class="panel analytics-panel"><p class="field-help">Nenhum visitante registrado nesta pasta nos últimos 30 dias.</p></section>');
}
function analyticsBrokerFolderCardHtml(folder,visitors){
 const group={id:'broker:'+folder.id,nome:folder.name,membros:folder.people.map(v=>v.visitor_id)};
 const stats=analyticsGroupStats(group,visitors);
 const row=(label,value)=>'<div class="analytics-report-row"><span>'+label+'</span><b>'+value+'</b></div>';
 return '<div class="analytics-person-wrap"><button type="button" class="analytics-person analytics-group-card" data-analytics-broker-folder="'+safe(folder.id)+'">'+
  '<span class="analytics-person-head"><span class="analytics-folder-icon">'+ANALYTICS_FOLDER_SVG+'</span><b>'+safe(folder.name)+'</b><small>'+folder.people.length+' visitante(s) · '+(stats.ultimoAcesso?'último acesso '+safe(analyticsWhen(stats.ultimoAcesso)):'sem acessos recentes')+'</small></span>'+
  '<span class="analytics-report">'+row('Acessos',stats.acessos)+row('Tempo',analyticsDuration(stats.tempoTotalSeg))+'</span></button></div>';
}
const analyticsDeviceLabel = { celular: 'celular', tablet: 'tablet', pc: 'computador' };
function analyticsVisitorName(v) {
  return v.nome || ('#' + (v.codigo || '?'));
}
function analyticsClicksText(cliques) {
  return Object.entries(cliques || {})
    .filter(([, n]) => n > 0)
    .map(([type, n]) => (analyticsClickLabels[type] || type).toLowerCase() + (n > 1 ? ' ×' + n : ''))
    .join(' · ');
}
/* Relatório da pessoa dentro do card: rolagem máxima, aberturas da
 * galeria, tempo TOTAL somando as sessões e número de acessos. */
function analyticsReportHtml(v) {
  const galeria = v.galeria || 0;
  const slider = v.slider || 0;
  const row = (label, value, cls) => '<div class="analytics-report-row"><span>' + label + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + value + '</b></div>';
  const reacao = v.reacao === 'like' ? row('Reação', 'Gostei', 'analytics-like')
    : v.reacao === 'dislike' ? row('Reação', 'Não gostei', 'analytics-dislike')
    : row('Reação', 'Sem reação');
  return '<div class="analytics-report">' +
    reacao +
    row('Rolagem', (v.rolagem || 0) + '%') +
    row('Galeria', galeria + (galeria === 1 ? ' vez' : ' vezes')) +
    row('Slider', slider + (slider === 1 ? ' vez' : ' vezes')) +
    row('Tempo', analyticsDuration(v.tempoTotalSeg || 0)) +
    row('Acessos', v.acessos || v.visitas || 0) +
    '</div>';
}
/* Ações da tela Acessos num menu flutuante na página (botão flutuante
 * que abre as opções), sem textos explicativos na tela. */
function analyticsActionsHtml() {
  const ownId = analyticsOwnVisitorId();
  const teamIds = analyticsTeamIds();
  const ownMarked = Boolean(ownId && teamIds.includes(ownId));
  const busy = analyticsState.clearing ? ' disabled' : '';
  return '<div class="analytics-fab-wrap">' +
    '<div class="analytics-fab-menu" role="menu" aria-label="Opções de acessos">' +
    '<button type="button" role="menuitem" id="analytics-new-group"' + busy + '>Novo grupo</button>' +
    '<button type="button" role="menuitem" id="analytics-select-mode"' + busy + '>Selecionar pessoas</button>' +
    '<button type="button" role="menuitem" id="analytics-refresh"' + busy + '>Atualizar</button>' +
    '<button type="button" role="menuitem" id="analytics-mark-device"' + busy + '>' + (ownMarked ? 'Este aparelho é da equipe ✓' : 'Marcar este aparelho como equipe') + '</button>' +
    '<button type="button" role="menuitem" id="analytics-clear-team"' + busy + '>Limpar acessos da equipe</button>' +
    '<button type="button" role="menuitem" class="analytics-danger" id="analytics-clear-all"' + busy + '>Limpar todos os acessos</button>' +
    '</div>' +
    '<button type="button" class="analytics-fab" id="analytics-menu-btn" aria-haspopup="true" aria-expanded="false" aria-label="Opções de acessos">•••</button>' +
    '</div>';
}
/* Vínculo com lead do BancoLead (vem em data.vinculos): casa pelo nome
 * normalizado ou por qualquer aparelho da pessoa. */
function analyticsLeadLinkFor(v) {
  const links = analyticsState.data?.vinculos || [];
  const ids = v.visitor_ids?.length ? v.visitor_ids : [v.visitor_id];
  return links.find(l => (v.nome_normalizado && l.nome_normalizado === v.nome_normalizado)
    || (l.visitor_ids || []).some(id => ids.includes(id))) || null;
}
function analyticsPersonCardHtml(v) {
  const teamIds = analyticsTeamIds();
  const selected = analyticsState.selected.includes(v.visitor_id);
  return '<div class="analytics-person-wrap' + (analyticsState.selecting ? ' is-selecting' : '') + (selected ? ' is-selected' : '') + '">' +
    '<button type="button" class="analytics-person" data-analytics-visitor="' + safe(v.visitor_id) + '"' + (analyticsState.selecting ? ' aria-pressed="' + (selected ? 'true' : 'false') + '"' : '') + '>' +
      '<span class="analytics-check" aria-hidden="true">' + (selected ? '✓' : '') + '</span>' +
      '<span class="analytics-person-head"><b>' + safe(analyticsVisitorName(v)) + '</b>' +
      (teamIds.includes(v.visitor_id) ? '<span class="analytics-team-badge">equipe</span>' : '') +
      (() => { const link = analyticsLeadLinkFor(v); return link ? '<span class="analytics-lead-badge">Lead · ' + safe(link.lead_nome) + '</span>' : ''; })() +
      (v.corretorAtribuidoNome ? '<span class="analytics-lead-badge">Responsável · ' + safe(v.corretorAtribuidoNome) + '</span>' : '') +
      '<small>último acesso ' + safe(analyticsWhen(v.ultimoAcesso)) + '</small></span>' +
      analyticsReportHtml(v) +
    '</button>' +
    '<button type="button" class="analytics-person-menu-btn" data-analytics-person-menu="' + safe(v.visitor_id) + '" aria-label="Opções de ' + safe(analyticsVisitorName(v)) + '">•••</button>' +
  '</div>';
}
/* Pessoa da pasta sem acesso nos últimos 30 dias: continua na pasta,
 * dá pra tirar pelo •••; não inventa nome nem acesso. */
function analyticsGhostPersonHtml(visitorId) {
  const codigo = String(visitorId || '').replace(/-/g, '').slice(-6).toUpperCase();
  return '<div class="analytics-person-wrap">' +
    '<div class="analytics-person is-ghost">' +
      '<span class="analytics-person-head"><b>Aparelho ' + safe(codigo) + '</b>' +
      '<small>sem acessos nos últimos 30 dias</small></span>' +
    '</div>' +
    '<button type="button" class="analytics-person-menu-btn" data-analytics-person-menu="' + safe(visitorId) + '" aria-label="Opções deste aparelho">•••</button>' +
  '</div>';
}
function analyticsPersonCardsHtml(list, emptyHtml) {
  if (!list?.length) {
    return emptyHtml || '<section class="panel analytics-panel"><p class="field-help">Nenhum acesso registrado ainda. Assim que alguém abrir um anúncio, a pessoa aparece aqui como #1.</p></section>';
  }
  return '<div class="analytics-people">' + list.map(analyticsPersonCardHtml).join('') + '</div>';
}
function analyticsGroupCardHtml(grupo, visitantes) {
  const stats = analyticsGroupStats(grupo, visitantes);
  const row = (label, value) => '<div class="analytics-report-row"><span>' + label + '</span><b>' + value + '</b></div>';
  return '<div class="analytics-person-wrap">' +
    '<button type="button" class="analytics-person analytics-group-card" data-analytics-group="' + safe(grupo.id) + '">' +
      '<span class="analytics-person-head"><span class="analytics-folder-icon">' + ANALYTICS_FOLDER_SVG + '</span><b>' + safe(grupo.nome) + '</b>' +
      '<small>' + (stats.ultimoAcesso ? 'último acesso ' + safe(analyticsWhen(stats.ultimoAcesso)) : 'sem acessos recentes') + '</small></span>' +
      '<span class="analytics-report">' +
        row('Pessoas', stats.pessoas) +
        row('Tempo', analyticsDuration(stats.tempoTotalSeg)) +
        row('Acessos', stats.acessos) +
        row('Reações', safe(analyticsGroupReactionText(stats))) +
      '</span>' +
    '</button>' +
    '<button type="button" class="analytics-person-menu-btn" data-analytics-group-menu="' + safe(grupo.id) + '" aria-label="Opções da pasta ' + safe(grupo.nome) + '">•••</button>' +
  '</div>';
}
function analyticsSelectBarHtml() {
  if (!analyticsState.selecting) return '';
  const n = analyticsState.selected.length;
  return '<div class="analytics-select-bar"><b>' + n + (n === 1 ? ' selecionada' : ' selecionadas') + '</b>' +
    '<button type="button" class="btn secondary" id="analytics-select-cancel">Cancelar</button>' +
    '<button type="button" class="btn primary" id="analytics-select-assign"' + (n ? '' : ' disabled') + '>Atribuir a grupo</button></div>';
}
function analyticsGroupDetailHtml(grupo, visitantes) {
  const back = '<button type="button" class="btn secondary analytics-back" data-analytics-group-back>‹ Voltar aos acessos</button>';
  if (!grupo) return back + '<section class="panel analytics-panel"><p class="field-help">Pasta não encontrada.</p></section>';
  const stats = analyticsGroupStats(grupo, visitantes);
  const byId = new Map((visitantes || []).map(v => [v.visitor_id, v]));
  const presentes = grupo.membros.map(id => byId.get(id)).filter(Boolean)
    .sort((a, b) => new Date(b.ultimoAcesso) - new Date(a.ultimoAcesso));
  const fantasmas = grupo.membros.filter(id => !byId.has(id));
  const row = (label, value, cls) => '<div class="analytics-report-row"><span>' + label + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + value + '</b></div>';
  const aggregates = '<section class="panel analytics-panel"><div class="analytics-report">' +
    row('Pessoas', stats.pessoas) +
    row('Acessos', stats.acessos) +
    row('Tempo total', analyticsDuration(stats.tempoTotalSeg)) +
    row('Maior rolagem', stats.rolagemMax + '%') +
    row('Galeria', stats.galeria + (stats.galeria === 1 ? ' vez' : ' vezes')) +
    row('Slider', stats.slider + (stats.slider === 1 ? ' vez' : ' vezes')) +
    row('Gostei', stats.likes, stats.likes ? 'analytics-like' : '') +
    row('Não gostei', stats.dislikes, stats.dislikes ? 'analytics-dislike' : '') +
    '</div></section>';
  const people = (presentes.length || fantasmas.length)
    ? '<h2 class="analytics-section-title">Pessoas</h2><div class="analytics-people">' +
      presentes.map(analyticsPersonCardHtml).join('') + fantasmas.map(analyticsGhostPersonHtml).join('') + '</div>'
    : '<section class="panel analytics-panel"><p class="field-help">Pasta vazia. Volte aos acessos, toque nos ••• de uma pessoa ou selecione várias para jogar aqui dentro.</p></section>';
  return back +
    '<p class="analytics-breadcrumb">Acessos › ' + safe(grupo.nome) + '</p>' +
    '<div class="analytics-group-head"><span class="analytics-folder-icon">' + ANALYTICS_FOLDER_SVG + '</span>' +
    '<h2 class="analytics-home-title">' + safe(grupo.nome) + '</h2>' +
    '<button type="button" class="analytics-group-head-menu" data-analytics-group-menu="' + safe(grupo.id) + '" aria-label="Opções da pasta ' + safe(grupo.nome) + '">•••</button></div>' +
    aggregates + people + analyticsSelectBarHtml();
}
function analyticsListHtml(visitantes) {
  const grupos = analyticsGroups();
  const brokerMap=new Map([['andre',{id:'andre',name:'André',people:[]}],['erica',{id:'erica',name:'Érica',people:[]}]]);
  for(const v of visitantes||[]){
    const folder=analyticsBrokerFolder(v);
    if(!folder)continue;
    if(!brokerMap.has(folder.id))brokerMap.set(folder.id,{...folder,people:[]});
    brokerMap.get(folder.id).people.push(v);
  }
  const brokerFolders=[...brokerMap.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  let html = '';
  if (brokerFolders.length) {
    html += '<h2 class="analytics-section-title">Equipe · acessos por corretor</h2><div class="analytics-people analytics-groups">' +
      brokerFolders.map(folder=>analyticsBrokerFolderCardHtml(folder,visitantes)).join('') + '</div>';
  }
  if (grupos.length) {
    html += '<h2 class="analytics-section-title">Pastas personalizadas</h2><div class="analytics-people analytics-groups">' +
      grupos.map(g => analyticsGroupCardHtml(g, visitantes)).join('') + '</div>';
  }
  /* Sem seção "Outras origens": a lista mostra só pastas (corretor ou
   * personalizadas). Quem veio sem link de corretor continua contado
   * nos números do topo, mas não vira card solto aqui. */
  if (!(visitantes || []).length && !grupos.length && !brokerFolders.length) {
    html += analyticsPersonCardsHtml([]);
  }
  return html + analyticsSelectBarHtml();
}
/* Folhas (sheets) das pastas: atribuir, nomear/renomear e menu da pasta,
 * no mesmo modal do resto do BancoImob. */
function openAnalyticsSheet(title, subtitle, bodyHtml) {
  const overlay = document.createElement('div');
  overlay.className = 'backdrop';
  overlay.innerHTML = '<section class="modal analytics-sheet" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">ACESSOS</small><h2>' + safe(title) + '</h2>' +
    (subtitle ? '<p class="field-help">' + safe(subtitle) + '</p>' : '') +
    '</div><button type="button" data-sheet-close aria-label="Fechar">×</button></div>' + bodyHtml + '</section>';
  document.body.append(overlay);
  const close = () => uxClose(overlay);
  overlay.querySelector('[data-sheet-close]').onclick = close;
  overlay.onclick = e => { if (e.target === overlay) close(); };
  return { overlay, close };
}
function analyticsExitSelecting() {
  analyticsState.selecting = false;
  analyticsState.selected = [];
}
async function openAnalyticsBrokerAssignSheet(visitorId) {
  if (!isAdmin()) return;
  const visitor = (analyticsState.data?.visitantesDetalhe || []).find(v => v.visitor_id === visitorId);
  if (!visitor) return;
  try {
    const result = await teamApi('GET');
    const users = (result.users || []).filter(user => user.role !== 'Administrador' && (user.active !== false || user.id === visitor.corretorAtribuidoId));
    const options = ['<option value="">Sem responsável</option>'].concat(users.map(user => {
      const name = user.profile?.display_name || user.name || user.email;
      return '<option value="' + safe(user.id) + '"' + (user.id === visitor.corretorAtribuidoId ? ' selected' : '') + '>' + safe(name) + '</option>';
    })).join('');
    const body = '<label class="analytics-broker-assign-field">Corretor responsável<select id="analytics-broker-assign-select">' + options + '</select></label><div class="team-edit-actions"><button type="button" class="btn secondary" data-broker-assign-cancel>Cancelar</button><button type="button" class="btn primary" data-broker-assign-save>Salvar atribuição</button></div>';
    const { overlay, close } = openAnalyticsSheet('Reatribuir cliente', analyticsVisitorName(visitor), body);
    overlay.querySelector('[data-broker-assign-cancel]').onclick = close;
    overlay.querySelector('[data-broker-assign-save]').onclick = async buttonEvent => {
      const button = buttonEvent.currentTarget;
      const brokerUserId = overlay.querySelector('#analytics-broker-assign-select')?.value || '';
      uxSetBusy(button, true, 'Salvando…');
      try {
        const session = await db.auth.getSession();
        const response = await fetch('/api/owner-profile?action=analytics-assign-broker', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session.data.session?.access_token || '') },
          body: JSON.stringify({ visitorId, brokerUserId })
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.error || 'Não foi possível reatribuir o cliente.');
        close();
        analyticsState.loaded = false;
        await loadAnalytics(true);
        page();
        say(brokerUserId ? 'Cliente reatribuído ao corretor.' : 'Responsável removido do cliente.');
      } catch (error) {
        say(error.message || 'Não foi possível salvar a atribuição.', true);
        uxSetBusy(button, false);
      }
    };
  } catch (error) {
    say(error.message || 'Não foi possível carregar a equipe.', true);
  }
}
function openAnalyticsAssignSheet(visitorIds) {
  const ids = [...new Set((visitorIds || []).filter(Boolean))];
  if (!ids.length) return;
  const visitantes = analyticsState.data?.visitantesDetalhe || [];
  const names = ids.map(id => {
    const v = visitantes.find(x => x.visitor_id === id);
    return v ? analyticsVisitorName(v) : 'Aparelho ' + String(id).replace(/-/g, '').slice(-6).toUpperCase();
  });
  const grupos = analyticsGroups();
  const anyAssigned = ids.some(id => analyticsGroupOf(id));
  const items = grupos.map(g => {
    const current = ids.every(id => g.membros.includes(id));
    return '<button type="button" class="analytics-sheet-item' + (current ? ' is-current' : '') + '" data-assign-group="' + safe(g.id) + '">' +
      '<span class="analytics-folder-icon">' + ANALYTICS_FOLDER_SVG + '</span><span class="analytics-sheet-item-text"><b>' + safe(g.nome) + '</b><small>' +
      g.membros.length + (g.membros.length === 1 ? ' pessoa' : ' pessoas') + '</small></span>' +
      (current ? '<span class="analytics-sheet-check" aria-hidden="true">✓</span>' : '') + '</button>';
  }).join('');
  const body = '<div class="analytics-sheet-list">' +
    (ids.length === 1 ? '<button type="button" class="analytics-sheet-item" data-visitor-rename><span class="analytics-sheet-item-text"><b>Alterar nome do visitante</b><small>Nome interno, visível somente no BancoImob</small></span></button>' : '') +
    (ids.length === 1 ? '<button type="button" class="analytics-sheet-item" data-visitor-link-lead><span class="analytics-sheet-item-text"><b>Vincular a lead</b><small>Lead do BancoLead desta pessoa</small></span></button>' : '') +
    (ids.length === 1 && isAdmin() ? '<button type="button" class="analytics-sheet-item" data-visitor-assign-broker><span class="analytics-sheet-item-text"><b>Reatribuir corretor</b><small>Definir quem é o responsável por este cliente</small></span></button>' : '') +
    items +
    '<button type="button" class="analytics-sheet-item" data-assign-new><span class="analytics-sheet-item-text"><b>Novo grupo…</b></span></button>' +
    (anyAssigned ? '<button type="button" class="analytics-sheet-item analytics-danger" data-assign-remove><span class="analytics-sheet-item-text"><b>Remover do grupo</b></span></button>' : '') +
    '</div>';
  const { overlay, close } = openAnalyticsSheet('Atribuir a grupo', ids.length === 1 ? names[0] : ids.length + ' pessoas', body);
  const renameBtn = overlay.querySelector('[data-visitor-rename]');
  if (renameBtn && ids.length === 1) renameBtn.onclick = () => {
    const visitor = visitantes.find(v => v.visitor_id === ids[0]);
    close();
    openAnalyticsGroupNameSheet('Identificar visitante', visitor?.nome || '', 'Salvar nome', async nome => {
      try {
        const session = await db.auth.getSession();
        const response = await fetch('/api/owner-profile?action=analytics-rename-visitor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session.data.session?.access_token || '') },
          body: JSON.stringify({ visitorId: ids[0], name: nome })
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(result.error || 'Não foi possível alterar o nome.');
        if (analyticsState.data?.visitantesDetalhe) analyticsState.data.visitantesDetalhe.forEach(v => { if (v.visitor_id === ids[0]) { v.nome = nome; v.identificado = true; } });
        analyticsState.loaded = false;
        say('Visitante identificado como ' + nome + '.');
        await loadAnalytics(true);
      } catch (error) { say(error.message || 'Não foi possível alterar o nome.', true); }
    });
  };
  const linkBtn = overlay.querySelector('[data-visitor-link-lead]');
  if (linkBtn && ids.length === 1) linkBtn.onclick = () => { close(); openAnalyticsLeadLinkSheet(ids[0]); };
  const brokerAssignBtn = overlay.querySelector('[data-visitor-assign-broker]');
  if (brokerAssignBtn && ids.length === 1) brokerAssignBtn.onclick = () => { close(); openAnalyticsBrokerAssignSheet(ids[0]); };
  overlay.querySelectorAll('[data-assign-group]').forEach(btn => btn.onclick = () => {
    const grupo = grupos.find(g => g.id === btn.dataset.assignGroup);
    analyticsExitSelecting();
    analyticsAssignVisitors(ids, btn.dataset.assignGroup);
    close();
    say((ids.length === 1 ? names[0] : ids.length + ' pessoas') + ' na pasta ' + (grupo ? grupo.nome : '') + '.');
  });
  overlay.querySelector('[data-assign-new]').onclick = () => {
    close();
    openAnalyticsGroupNameSheet('Novo grupo', '', 'Criar e atribuir', nome => {
      const grupo = analyticsCreateGroup(nome);
      if (!grupo) return;
      analyticsExitSelecting();
      analyticsAssignVisitors(ids, grupo.id);
      say((ids.length === 1 ? names[0] : ids.length + ' pessoas') + ' na pasta ' + grupo.nome + '.');
    });
  };
  const removeBtn = overlay.querySelector('[data-assign-remove]');
  if (removeBtn) removeBtn.onclick = () => {
    analyticsExitSelecting();
    analyticsAssignVisitors(ids, null);
    close();
    say((ids.length === 1 ? names[0] : ids.length + ' pessoas') + ' fora da pasta.');
  };
}

/* Seletor de lead do BancoLead para vincular à pessoa de Acessos:
 * busca por nome/telefone, nome parecido primeiro (servidor ordena),
 * vincular/trocar/desvincular pelo mesmo lugar. */
async function openAnalyticsLeadLinkSheet(visitorId) {
  const visitantes = analyticsState.data?.visitantesDetalhe || [];
  const visitor = visitantes.find(v => v.visitor_id === visitorId);
  const nomePessoa = visitor ? analyticsVisitorName(visitor) : 'Visitante';
  const atual = visitor ? analyticsLeadLinkFor(visitor) : null;
  const body = '<div class="analytics-lead-link">' +
    (atual ? '<p class="field-help">Vinculado a <b>' + safe(atual.lead_nome) + '</b>' + (atual.lead_telefone ? ' · ' + safe(atual.lead_telefone) : '') + '</p>' : '') +
    '<label class="analytics-lead-search">Buscar lead<input type="search" data-lead-link-search placeholder="Nome ou telefone" autocomplete="off"></label>' +
    '<div class="analytics-sheet-list" data-lead-link-list>'+skeletonHtml('Carregando leads do BancoLead','row',3)+'</div>' +
    (atual ? '<button type="button" class="analytics-sheet-item analytics-danger" data-lead-link-unlink><span class="analytics-sheet-item-text"><b>Desvincular</b></span></button>' : '') +
    '</div>';
  const { overlay, close } = openAnalyticsSheet('Vincular a lead', nomePessoa, body);
  const listEl = overlay.querySelector('[data-lead-link-list]');
  const searchEl = overlay.querySelector('[data-lead-link-search]');
  let leads = [];
  const renderList = () => {
    const q = String(searchEl.value || '').trim().toLowerCase();
    const digits = q.replace(/\D/g, '');
    const shown = leads.filter(l => !q || String(l.nome || '').toLowerCase().includes(q)
      || (digits && String(l.telefone || '').replace(/\D/g, '').includes(digits)));
    listEl.innerHTML = shown.length ? shown.map(l =>
      '<button type="button" class="analytics-sheet-item' + (atual && atual.lead_id === l.id ? ' is-current' : '') + '" data-lead-link-id="' + safe(l.id) + '">' +
      '<span class="analytics-sheet-item-text"><b>' + safe(l.nome) + '</b><small>' + safe(l.telefone || 'sem telefone') +
      (l.vinculado_nome && !(atual && atual.lead_id === l.id) ? ' · já vinculado a ' + safe(l.vinculado_nome) : '') + '</small></span>' +
      (atual && atual.lead_id === l.id ? '<span class="analytics-sheet-check" aria-hidden="true">✓</span>' : '') + '</button>'
    ).join('') : '<p class="field-help">Nenhum lead encontrado.</p>';
    listEl.querySelectorAll('[data-lead-link-id]').forEach(btn => btn.onclick = () => saveLink(btn.dataset.leadLinkId, false));
  };
  const saveLink = async (leadId, unlink) => {
    try {
      const session = await db.auth.getSession();
      const response = await fetch('/api/owner-profile?action=lead-link-set', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (session.data.session?.access_token || '') },
        body: JSON.stringify({
          leadId, unlink,
          nomeNormalizado: visitor?.nome_normalizado || '',
          nome: visitor?.nome || '',
          visitorIds: visitor?.visitor_ids?.length ? visitor.visitor_ids : [visitorId],
          acessos: visitor?.acessos || 0,
          imoveis: visitor?.imoveis?.length || 0
        })
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Não foi possível salvar o vínculo.');
      close();
      say(unlink ? nomePessoa + ' desvinculado do lead.' : nomePessoa + ' vinculado a ' + (result.lead?.nome || 'lead') + '.');
      analyticsState.loaded = false;
      await loadAnalytics(true);
    } catch (error) { say(error.message || 'Não foi possível salvar o vínculo.', true); }
  };
  const unlinkBtn = overlay.querySelector('[data-lead-link-unlink]');
  if (unlinkBtn && atual) unlinkBtn.onclick = () => saveLink(atual.lead_id, true);
  searchEl.oninput = renderList;
  try {
    const session = await db.auth.getSession();
    const response = await fetch('/api/owner-profile?action=lead-link-list&nome=' + encodeURIComponent(visitor?.nome || ''), {
      headers: { Authorization: 'Bearer ' + (session.data.session?.access_token || '') }
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Não foi possível carregar os leads.');
    leads = Array.isArray(result.leads) ? result.leads : [];
    renderList();
  } catch (error) {
    listEl.innerHTML = '<p class="field-help">' + safe(error.message || 'Não foi possível carregar os leads do BancoLead.') + '</p>';
  }
}
function openAnalyticsGroupNameSheet(title, initial, submitLabel, onSubmit) {
  const body = '<form class="form" id="analytics-group-name-form"><label>Nome da pasta' +
    '<input name="nome" type="text" maxlength="80" autocomplete="off" placeholder="Ex.: Ana Luiza" value="' + safe(initial || '') + '" required></label>' +
    '<div class="actions"><button type="button" class="btn secondary" data-sheet-cancel>Cancelar</button>' +
    '<button type="submit" class="btn primary">' + safe(submitLabel) + '</button></div></form>';
  const { overlay, close } = openAnalyticsSheet(title, '', body);
  overlay.querySelector('[data-sheet-cancel]').onclick = close;
  const input = overlay.querySelector('[name="nome"]');
  overlay.querySelector('#analytics-group-name-form').onsubmit = e => {
    e.preventDefault();
    const nome = input.value.trim().slice(0, 80);
    if (!nome) { say('Dê um nome para a pasta.', true); return; }
    close();
    onSubmit(nome);
  };
  input.focus();
  input.select();
}
function openAnalyticsGroupMenuSheet(groupId) {
  const grupo = analyticsGroups().find(g => g.id === groupId);
  if (!grupo) return;
  const body = '<div class="analytics-sheet-list">' +
    '<button type="button" class="analytics-sheet-item" data-group-rename><span class="analytics-sheet-item-text"><b>Renomear grupo</b></span></button>' +
    '<button type="button" class="analytics-sheet-item" data-group-select><span class="analytics-sheet-item-text"><b>Selecionar pessoas</b></span></button>' +
    '<button type="button" class="analytics-sheet-item analytics-danger" data-group-delete><span class="analytics-sheet-item-text"><b>Excluir grupo</b><small>As pessoas e os acessos continuam</small></span></button>' +
    '</div>';
  const { overlay, close } = openAnalyticsSheet(grupo.nome, grupo.membros.length + (grupo.membros.length === 1 ? ' pessoa' : ' pessoas'), body);
  overlay.querySelector('[data-group-rename]').onclick = () => {
    close();
    openAnalyticsGroupNameSheet('Renomear grupo', grupo.nome, 'Salvar', nome => analyticsRenameGroup(groupId, nome));
  };
  overlay.querySelector('[data-group-select]').onclick = () => {
    close();
    analyticsState.groupId = groupId;
    analyticsState.visitorId = null;
    analyticsState.homeId = null;
    analyticsState.selecting = true;
    analyticsState.selected = [];
    page();
  };
  overlay.querySelector('[data-group-delete]').onclick = () => {
    if (!confirm('Excluir a pasta "' + grupo.nome + '"? As pessoas e os acessos continuam, só a pasta some.')) return;
    close();
    analyticsExitSelecting();
    analyticsDeleteGroup(groupId);
  };
}
function analyticsReactionHtml(reacao) {
  if (reacao === 'like') return '<small class="analytics-home-reaction analytics-like">Reação: Gostei</small>';
  if (reacao === 'dislike') return '<small class="analytics-home-reaction analytics-dislike">Reação: Não gostei</small>';
  return '<small class="analytics-home-reaction">Reação: Sem reação</small>';
}
function analyticsHomeReportHtml(h) {
  const cliques = h.cliques || {};
  return analyticsReportHtml({
    reacao: h.reacao,
    rolagem: h.rolagem || 0,
    galeria: h.galeria ?? cliques.gallery_open ?? 0,
    slider: h.slider ?? ((cliques.slider_open || 0) + (cliques.counter_click || 0)),
    tempoTotalSeg: h.tempoSeg || 0,
    acessos: h.acessos || h.visitas || 0,
  });
}
function analyticsEventLabel(event) {
  if (event.tipo === 'pageview') return 'Abriu o anúncio';
  if (event.tipo === 'identify') return 'Confirmou o nome no check-in';
  if (event.tipo === 'gallery_open') return 'Abriu a galeria';
  if (event.tipo === 'counter_click') return 'Abriu o slider pelo contador de fotos';
  if (event.tipo === 'slider_open') return 'Abriu o slider de fotos' + (event.foto ? ' na foto ' + event.foto : '');
  if (event.tipo === 'slider_nav') return 'Chegou à foto ' + (event.foto || '?') + (event.ambiente ? ' · ' + roomLabel(event.ambiente) : '');
  if (event.tipo === 'like_click') return 'Deu like (Gostei)';
  if (event.tipo === 'dislike_click') return 'Deu dislike (Não gostei)';
  if (event.tipo === 'reaction_remove') return 'Removeu o like/dislike';
  if (event.tipo === 'reserve_click') return 'Tocou em Falar com o corretor';
  if (event.tipo === 'amenity_click') return 'Tocou na comodidade ' + (event.detalhe || '') + (event.ambiente ? ' e viu a foto ' + ({ piscina: 'da piscina', churrasqueira: 'da churrasqueira', suite: 'da suíte', cozinha: 'da cozinha', garagem: 'da garagem', vista: 'da vista', varanda: 'da varanda', sauna: 'da sauna', sala: 'da sala', quarto: 'do quarto', banheiro: 'do banheiro', 'area-externa': 'da área externa' }[event.ambiente] || '') : '');
  if (event.tipo === 'section_time') return 'Passou ' + analyticsDuration(event.duracao) + ' em ' + (analyticsSectionName[event.detalhe] || event.detalhe || 'uma seção');
  if (event.tipo === 'photo_view') return 'Chegou à foto ' + (event.foto || '?') + (event.ambiente ? ' · ' + roomLabel(event.ambiente) : '');
  if (event.tipo === 'exit_report') return 'Saiu do anúncio';
  if (event.tipo === 'room_click') { const roomPhrase = { sala: 'da Sala', cozinha: 'da Cozinha', quarto: 'do Quarto', suite: 'da Suíte', banheiro: 'do Banheiro', piscina: 'da Piscina', sauna: 'da Sauna', varanda: 'da Varanda', 'area-externa': 'da Área externa', fachada: 'da Fachada', churrasqueira: 'da Churrasqueira', garagem: 'da Garagem', vista: 'da Vista', outros: 'de outros espaços' }; return 'Viu fotos ' + (roomPhrase[event.ambiente] || 'do cômodo'); }
  if (event.tipo === 'engagement') {
    const parts = [
      event.duracao ? 'permaneceu ' + analyticsDuration(event.duracao) : '',
      event.rolagem ? 'percorreu ' + event.rolagem + '% da página' : '',
      event.fotosDistintas ? 'visualizou ' + event.fotosDistintas + (event.fotosDistintas === 1 ? ' foto' : ' fotos') : '',
      event.foto ? 'chegou à foto ' + event.foto : '',
    ].filter(Boolean);
    return parts.length ? 'Na página: ' + parts.join(' · ') : 'Permaneceu na página';
  }
  return 'Clicou em ' + (analyticsClickLabels[event.tipo] || event.tipo).toLowerCase();
}
/* Nível 2 da hierarquia: imóveis visitados por esta pessoa. Tocar num
 * card abre o nível 3, com o log só daquele imóvel. Mesmo com um
 * imóvel só, o caminho é sempre pessoa -> imóvel -> log. */
function analyticsVisitorDetailHtml(v) {
  const grupoAtual = analyticsState.groupId
    ? analyticsGroups().find(g => g.id === analyticsState.groupId && g.membros.includes(analyticsState.visitorId))
    : null;
  const brokerFolder = analyticsState.brokerFolderId ? analyticsBrokerFolder((v||{})) : null;
  const back = '<button type="button" class="btn secondary analytics-back" data-analytics-visitor-back>' + (grupoAtual || brokerFolder ? '‹ Voltar à pasta' : '‹ Voltar às pessoas') + '</button>';
  if (!v) return back + '<section class="panel analytics-panel"><p class="field-help">Visitante não encontrado nos últimos 30 dias.</p></section>';
  if (analyticsState.homeId) {
    const home = (v.imoveis || []).find(h => h.imovel_id === analyticsState.homeId);
    return analyticsVisitorHomeLogHtml(v, home);
  }
  const isTeam = analyticsTeamIds().includes(v.visitor_id);
  /* Assinatura do aparelho: últimos 6 caracteres do visitor_id
   * (UUID guardado no aparelho), distinto do código sequencial #n. */
  const aparelhoCodigo = String(v.visitor_id || '').replace(/-/g, '').slice(-6).toUpperCase();
  const identity = [
    v.nome ? 'Nome informado na caixinha do anúncio' : 'Sem nome informado',
    (v.aparelhos > 1 ? v.aparelhos + ' aparelhos' : ''),
    (() => { const link = analyticsLeadLinkFor(v); return link ? 'lead do BancoLead: ' + link.lead_nome : ''; })(),
    'código #' + (v.codigo || '?'),
    aparelhoCodigo.length === 6 ? 'aparelho ' + aparelhoCodigo : '',
    isTeam ? 'aparelho da equipe' : '',
    'primeiro acesso ' + analyticsWhen(v.primeiroAcesso),
    'último acesso ' + analyticsWhen(v.ultimoAcesso),
     v.corretorAtribuidoNome ? 'responsável ' + v.corretorAtribuidoNome : '',
    'veio de ' + analyticsOriginText(v.origem),
    analyticsDeviceLabel[v.aparelho] || '',
    v.tela ? 'tela ' + v.tela : '',
    v.idioma ? 'idioma ' + v.idioma : '',
    [v.navegador, v.sistema].filter(Boolean).join(' · '),
  ].filter(Boolean).join(' · ');
  /* Imóveis visitados no card enxuto de Preços e datas: miniatura da
   * capa + apelido, com a visita da pessoa em linhas curtas. */
  const homesHtml = (v.imoveis || []).length
    ? '<section class="panel analytics-panel"><h2>Imóveis visitados</h2><div class="cal-home-list analytics-visited-homes">' + v.imoveis.map(h => {
        const home = state.homes.find(x => x.id === h.imovel_id);
        const clicks = analyticsClicksText(h.cliques);
        const reached = (h.secoes || []).map(section => analyticsSectionLabel[section]).filter(Boolean).join(' · ');
        const visitLine = [
          'permaneceu ' + analyticsDuration(h.tempoSeg),
          'percorreu ' + (h.rolagem || 0) + '%',
          h.fotosDistintas ? 'visualizou ' + h.fotosDistintas + (h.fotosDistintas === 1 ? ' foto' : ' fotos') : '',
          h.fotos ? 'chegou à foto ' + h.fotos + (h.fotoTotal ? ' de ' + h.fotoTotal : '') : '',
        ].filter(Boolean).join(' · ');
        const accessLine = [
          'último acesso ' + analyticsWhen(h.ultimoAcesso),
          h.visitas > 1 ? h.visitas + ' visitas' : '1 visita',
          clicks ? 'clicou em ' + clicks : '',
          reached,
        ].filter(Boolean).join(' · ');
        const thumb = home ? calHomeThumbHtml(home) : '<span class="cal-home-thumb is-empty" aria-hidden="true"></span>';
        return '<button type="button" class="analytics-visited-home" data-analytics-home="' + safe(h.imovel_id) + '" aria-label="Ver log de ' + safe(analyticsHomeName(h.imovel_id)) + '">' + thumb +
          '<span class="cal-home-text"><b>' + safe(analyticsHomeName(h.imovel_id)) + '</b>' +
          analyticsReactionHtml(h.reacao) +
          '<small>' + safe(visitLine) + '</small><small>' + safe(accessLine) + '</small></span>' +
          '<span class="analytics-home-chevron" aria-hidden="true">›</span></button>';
      }).join('') + '</div></section>'
    : '<section class="panel analytics-panel"><h2>Imóveis visitados</h2><p class="field-help">Nenhum imóvel registrado para esta pessoa nos últimos 30 dias.</p></section>';
  return back +
    '<p class="analytics-breadcrumb">Acessos › ' + (grupoAtual ? safe(grupoAtual.nome) : brokerFolder ? safe(brokerFolder.name) : '') + (grupoAtual || brokerFolder ? ' › ' : '') + safe(analyticsVisitorName(v)) + '</p>' +
    '<h2 class="analytics-home-title">' + safe(analyticsVisitorName(v)) + '</h2>' +
    '<p class="field-help analytics-visitor-identity">' + safe(identity) + '</p>' +
    '<section class="panel analytics-panel">' + analyticsReportHtml(v) +
      '<div class="analytics-actions"><button type="button" class="btn secondary" data-analytics-link-lead="' + safe(v.visitor_id) + '">' + (analyticsLeadLinkFor(v) ? 'Trocar lead vinculado' : 'Vincular a lead') + '</button><button type="button" class="btn secondary" data-analytics-assign-visitor="' + safe(v.visitor_id) + '">Atribuir a grupo</button>' + (isAdmin() ? '<button type="button" class="btn secondary" data-analytics-assign-broker="' + safe(v.visitor_id) + '">Reatribuir corretor</button>' : '') + '<button type="button" class="btn secondary" data-analytics-toggle-team="' + safe(v.visitor_id) + '">' + (isTeam ? 'Desmarcar da equipe' : 'Marcar como equipe') + '</button></div>' +
    '</section>' +
    homesHtml;
}
/* Nível 3 da hierarquia: log desta pessoa só neste imóvel, na ordem
 * cronológica. Nenhum evento de outro imóvel entra nesta lista. */

/* Atividade no anúncio estilo Shopify: onde a pessoa passou mais
 * tempo, em quais fotos parou e o que tocou. Só aparece quando há
 * evento novo registrado (section_time/photo_view/amenity_click). */
function analyticsActivityHtml(h) {
  const a = h.atividade || {};
  const secoes = Object.entries(a.secoesTempo || {}).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1]);
  const fotos = [...(a.fotosParadas || [])].sort((x, y) => y.segundos - x.segundos).slice(0, 5);
  const comodidades = Object.entries(a.comodidades || {}).sort((x, y) => y[1] - x[1]);
  if (!secoes.length && !fotos.length && !comodidades.length) return '';
  const maxSec = secoes.length ? secoes[0][1] : 1;
  const secoesHtml = secoes.length
    ? '<h3>Onde passou mais tempo</h3>' + secoes.map(([name, seconds]) =>
        '<div class="analytics-activity-row"><span>' + safe(analyticsSectionName[name] || name) + '</span>' +
        '<span class="analytics-activity-bar"><i style="width:' + Math.max(6, Math.round(seconds / maxSec * 100)) + '%"></i></span>' +
        '<b>' + safe(analyticsDuration(seconds)) + '</b></div>').join('')
    : '';
  const fotosHtml = fotos.length
    ? '<h3>Fotos onde parou</h3><p class="field-help">' + fotos.map(f =>
        'Foto ' + f.foto + (f.ambiente ? ' (' + safe(roomLabel(f.ambiente)) + ')' : '') + ' · ' + safe(analyticsDuration(f.segundos))).join('<br>') + '</p>'
    : '';
  const comodidadesHtml = comodidades.length
    ? '<h3>Comodidades que tocou</h3><p class="field-help">' + comodidades.map(([name, n]) => safe(name) + (n > 1 ? ' ×' + n : '')).join(' · ') + '</p>'
    : '';
  const rolagemHtml = h.rolagem ? '<p class="field-help">Rolou até ' + h.rolagem + '% da página.</p>' : '';
  return '<section class="panel analytics-panel analytics-activity"><h2>Atividade no anúncio</h2>' + secoesHtml + fotosHtml + comodidadesHtml + rolagemHtml + '</section>';
}
function analyticsVisitorHomeLogHtml(v, h) {
  const back = '<button type="button" class="btn secondary analytics-back" data-analytics-home-back>‹ Voltar aos imóveis</button>';
  if (!h) return back + '<section class="panel analytics-panel"><p class="field-help">Imóvel não encontrado nos acessos desta pessoa nos últimos 30 dias.</p></section>';
  /* A API nova já entrega os eventos dentro do imóvel; o filtro abaixo
   * só protege contra uma resposta antiga em cache durante o deploy. */
  const eventos = (h.eventos || (v.eventos || []).filter(event => event.imovel_id === h.imovel_id))
    .filter(event => !event.imovel_id || event.imovel_id === h.imovel_id);
  const orderedEvents = [...eventos].sort((a, b) => {
    const delta = new Date(a.t) - new Date(b.t);
    return analyticsState.logOldestFirst ? delta : -delta;
  });
  const visibleEvents = orderedEvents.filter(event => {
    if (event.tipo !== 'slider_nav') return true;
    return !orderedEvents.some(other => {
      if (other.tipo !== 'photo_view' || Number(other.foto) !== Number(event.foto)) return false;
      const diff = Math.abs(new Date(other.t).getTime() - new Date(event.t).getTime());
      const dwellMs = Math.max(0, Number(other.duracao) || 0) * 1000;
      return diff <= Math.max(15000, dwellMs + 5000);
    });
  });
  const logHeading = '<div class="analytics-log-heading"><h2>Log neste imóvel</h2><button type="button" class="btn secondary analytics-log-invert" data-analytics-toggle-log>' + (analyticsState.logOldestFirst ? 'Mais recentes primeiro' : 'Inverter log') + '</button></div>';
  const timelineHtml = visibleEvents.length
    ? '<section class="panel analytics-panel">' + logHeading + '<div class="analytics-timeline">' + visibleEvents.map(event => {
        const durationTag = event.tipo === 'photo_view' && Number(event.duracao) > 0
          ? '<span class="analytics-event-duration">' + safe(String(event.duracao)) + 's</span>' : '';
        const detail = event.tipo === 'exit_report' && event.detalhe ? '<small>' + safe(event.detalhe) + '</small>' : '';
        return '<div class="analytics-event"><span class="analytics-event-when">' + safe(analyticsWhen(event.t)) + '</span><span class="analytics-event-what"><b>' + safe(analyticsEventLabel(event)) + '</b>' + durationTag + detail + '</span></div>';
      }).join('') + '</div></section>'
    : '<section class="panel analytics-panel">' + logHeading + '<p class="field-help">Nenhuma atividade detalhada registrada neste imóvel.</p></section>';
  const identity = [
    analyticsVisitorName(v),
    h.visitas > 1 ? h.visitas + ' visitas' : '1 visita',
    h.primeiroAcesso ? 'primeiro acesso ' + analyticsWhen(h.primeiroAcesso) : '',
    'último acesso ' + analyticsWhen(h.ultimoAcesso),
  ].filter(Boolean).join(' · ');
  return back +
    '<p class="analytics-breadcrumb">Acessos › ' + safe(analyticsVisitorName(v)) + ' › ' + safe(analyticsHomeName(h.imovel_id)) + '</p>' +
    '<h2 class="analytics-home-title">' + safe(analyticsHomeName(h.imovel_id)) + '</h2>' +
    '<p class="field-help analytics-visitor-identity">' + safe(identity) + '</p>' +
    '<section class="panel analytics-panel">' + analyticsHomeReportHtml(h) + '</section>' +
    '<section class="panel analytics-panel"><button type="button" class="btn secondary" data-broker-message="' + safe(h.imovel_id) + '" data-message-visitors="' + safe((v.visitor_ids?.length ? v.visitor_ids : [v.visitor_id]).join(',')) + '">Enviar aviso ao locatário</button></section>' +
    analyticsActivityHtml(h) +
    timelineHtml;
}
/* Skeleton de Acessos na forma real: título de seção + grade
 * .analytics-people de cartões .analytics-person (cabeçalho + linhas
 * do relatório), preenchendo a fileira/tela. */
function analyticsSkeletonHtml(){
 const count=Math.max(6,Math.min(12,Math.ceil(window.innerHeight/150)*2));
 const card='<div class="analytics-person-wrap" aria-hidden="true"><div class="analytics-person skel-person">'
  +'<span class="analytics-person-head"><span class="skeleton skel-line skel-w-person-name"></span><span class="skeleton skel-line skel-w-person-when"></span></span>'
  +'<span class="analytics-report">'
  +'<span class="analytics-report-row"><span class="skeleton skel-line skel-w-report"></span><span class="skeleton skel-line skel-w-report-num"></span></span>'
  +'<span class="analytics-report-row"><span class="skeleton skel-line skel-w-report"></span><span class="skeleton skel-line skel-w-report-num"></span></span>'
  +'</span></div></div>';
 return '<div data-skel aria-busy="true" aria-label="Carregando acessos">'
  +'<h2 class="analytics-section-title">Equipe · acessos por corretor</h2>'
  +'<div class="analytics-people analytics-groups">'+Array.from({length:count},()=>card).join('')+'</div></div>';
}
function analyticsPage() {
  const head = '<div class="heading"><div><small class="kicker">ANÚNCIOS PÚBLICOS</small><h1>Acessos</h1></div></div>';
  if (analyticsState.loading && !analyticsState.data) return head + analyticsSkeletonHtml();
  if (analyticsState.error) return head + '<section class="panel analytics-panel"><p class="field-help">' + safe(analyticsState.error) + '</p><button type="button" class="btn secondary" id="analytics-refresh">Tentar de novo</button></section>';
  const data = analyticsState.data;
  if (!data) return head + analyticsSkeletonHtml();
  if (data.pendingMigration) {
    return head + '<section class="panel analytics-panel"><h2>Falta aplicar a migration no Supabase</h2><p class="field-help">A tabela de acessos (mare_anuncio_eventos) ainda não existe, então nada está sendo gravado. Os anúncios funcionam normalmente. Aplique a migration combinada mais recente e depois toque em Atualizar.</p><button type="button" class="btn secondary" id="analytics-refresh">Atualizar</button></section>';
  }
  if (analyticsState.visitorId) {
    const visitor = (data.visitantesDetalhe || []).find(v => v.visitor_id === analyticsState.visitorId);
    return head + analyticsVisitorDetailHtml(visitor);
  }
  if (analyticsState.brokerFolderId) return head + analyticsBrokerFolderDetailHtml(analyticsState.brokerFolderId,data.visitantesDetalhe||[]);
  if (analyticsState.groupId) {
    const grupo = analyticsGroups().find(g => g.id === analyticsState.groupId);
    return head + analyticsGroupDetailHtml(grupo, data.visitantesDetalhe || []);
  }
  return head + (analyticsState.selecting ? '' : analyticsActionsHtml()) +
    (data.pendingIntelligenceMigration ? '<section class="panel analytics-panel"><p class="field-help">Falta aplicar a migration combinada mais recente para registrar cliques e fotos distintas. O básico continua sendo medido.</p></section>' : '') +
    analyticsListHtml(data.visitantesDetalhe || []);
}

/* ORGANIZAR FOTOS POR CÔMODO: fluxo rápido estilo Revisão rápida —
 * foto grande, opções de cômodo numa barra flutuante na área do
 * polegar; tocar numa opção marca, salva de forma OTIMISTA em
 * background (sem esperar o servidor) e já vai para a próxima foto,
 * até o fim. Erro de salvamento não trava o fluxo nem perde a
 * marcação: fica na fila com botão de tentar de novo. A marcação mora
 * na coluna ambiente de mare_fotos_imovel. */
const ROOM_OPTIONS = [['fachada','Fachada'],['piscina','Piscina'],['sala','Sala'],['cozinha','Cozinha'],['suite','Suíte'],['quarto','Quarto'],['banheiro','Banheiro'],['varanda','Varanda'],['churrasqueira','Churrasqueira'],['sauna','Sauna'],['area-externa','Área externa'],['garagem','Garagem'],['vista','Vista'],['outros','Outros']];
function roomLabel(slug){const found=ROOM_OPTIONS.find(([s])=>s===slug);return found?found[1]:''}
/* ETIQUETAGEM AUTOMÁTICA DE CÔMODO (IA): foto sem ambiente é
 * classificada no servidor (Gemini visão); etiqueta manual nunca é
 * sobrescrita. Lotes de 6, progresso honesto numa pílula que não
 * trava a tela, com cancelar. Erro nunca impede salvar nada. */
let photoTagRun=null;
async function classifyPhotoChunk(ids){
 const session=await db.auth.getSession();
 const token=session.data.session?.access_token||'';
 const response=await fetch('/api/classify-photos',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({photoIds:ids})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.error||'Não foi possível etiquetar agora.');
 return Array.isArray(result.results)?result.results:[];
}
function untaggedPhotos(homeId=null){
 return state.photos.filter(f=>(!homeId||f.imovel_id===homeId)&&!f.ambiente&&!mediaIsVideo(f)&&/^[0-9a-f-]{36}$/i.test(String(f.id||'')));
}
async function tagPhotosByIds(ids,{quiet=false}={}){
 const unique=[...new Set(ids)].filter(Boolean);
 if(!unique.length)return {tagged:0,failed:0};
 if(photoTagRun){say('Já estou etiquetando fotos — espera terminar essa leva.');return {tagged:0,failed:0};}
 const run={cancelled:false};photoTagRun=run;
 const pill=document.createElement('div');pill.className='photo-tag-progress';pill.setAttribute('role','status');
 pill.innerHTML='<span class="photo-tag-progress-text"></span><span class="photo-tag-progress-bar"><i></i></span><button type="button">Cancelar</button>';
 pill.querySelector('button').onclick=()=>{run.cancelled=true;pill.querySelector('button').disabled=true;};
 document.body.append(pill);
 const textEl=pill.querySelector('.photo-tag-progress-text'),barEl=pill.querySelector('.photo-tag-progress-bar i');
 let done=0,tagged=0,failed=0;
 const paint=()=>{textEl.textContent='Etiquetando fotos… '+done+' de '+unique.length+(tagged?' · '+tagged+' pronta(s)':'');barEl.style.width=Math.round(done/unique.length*100)+'%';};
 paint();
 try{
  /* Duas passadas: o que falhar (cota/timeout) volta pra fila uma vez,
   * com respiro — em fila grande a cota gratuita oscila. */
  let queue=[...unique];
  for(let pass=0;pass<2&&queue.length&&!run.cancelled;pass++){
   if(pass)await new Promise(r=>setTimeout(r,4000));
   const retry=[];
   for(let i=0;i<queue.length;i+=6){
    if(run.cancelled)break;
    const chunk=queue.slice(i,i+6);
    try{
     const results=await classifyPhotoChunk(chunk);
     for(const r of results){
      if(r.ok&&r.ambiente){tagged++;const photo=state.photos.find(f=>f.id===r.id);if(photo){photo.ambiente=r.ambiente;photo.ambiente_fonte='ia';}}
      else if(!r.skipped){if(pass===0&&r.retryable!==false)retry.push(r.id);else failed++;}
     }
    }catch(error){if(pass===0)retry.push(...chunk);else failed+=chunk.length;if(!quiet&&pass===0&&i===0)say(error.message||'Não foi possível etiquetar as fotos.',true);}
    if(pass===0){done+=chunk.length;paint();}
   }
   queue=retry;
   if(queue.length&&!run.cancelled)textEl.textContent='Tentando de novo as que falharam ('+queue.length+')…';
  }
 }finally{
  photoTagRun=null;
  setTimeout(()=>pill.remove(),run.cancelled?300:900);
 }
 if(!quiet){
  if(run.cancelled)say('Etiquetagem cancelada: '+tagged+' foto(s) etiquetada(s).');
  else if(tagged)say(tagged+' foto(s) etiquetada(s) por cômodo ✓'+(failed?' '+failed+' não deu pra reconhecer.':''));
  else if(failed)say('Não consegui etiquetar as fotos agora. Tenta de novo em instantes.',true);
 }
 return {tagged,failed,cancelled:run.cancelled};
}
/* Confirmação no modal focal da casa — confirm() nativo é descartado
 * em alguns navegadores/webviews e o fluxo morria sem aviso. */
function confirmTagPhotosModal(count){
 return new Promise(resolve=>{
  const overlay=document.createElement('div');overlay.className='backdrop';
  overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true" aria-labelledby="tagPhotosTitle"><div class="modal-head"><div><small class="kicker">FERRAMENTAS</small><h2 id="tagPhotosTitle">Etiquetar fotos</h2></div><button type="button" data-tag-cancel aria-label="Fechar">×</button></div><p>Etiquetar <b>'+count+' foto(s)</b> sem cômodo com IA? Foto já marcada na mão não muda. Dá pra cancelar no meio e continuar usando o app.</p><div class="actions"><button type="button" class="btn secondary" data-tag-cancel>Cancelar</button><button type="button" class="btn primary" data-tag-confirm>Etiquetar agora</button></div></section>';
  document.body.append(overlay);
  let done=false;
  const finish=value=>{if(done)return;done=true;uxClose(overlay);resolve(value);};
  overlay.querySelector('[data-tag-confirm]').onclick=()=>finish(true);
  overlay.querySelectorAll('[data-tag-cancel]').forEach(b=>b.onclick=()=>finish(false));
  overlay.onclick=e=>{if(e.target===overlay)finish(false);};
  overlay.addEventListener('keydown',e=>{if(e.key==='Escape')finish(false);});
  overlay.querySelector('[data-tag-confirm]').focus();
 });
}
async function tagAllUntaggedPhotos(){
 if(!requireOnline('etiquetar fotos com IA'))return;
 try{
  const pending=untaggedPhotos();
  if(!pending.length){say('Todas as fotos já têm cômodo ✓');return;}
  if(!await confirmTagPhotosModal(pending.length))return;
  await tagPhotosByIds(pending.map(f=>f.id));
  if(state.page==='imoveis')shell();
 }catch(error){say(error?.message||'Não foi possível etiquetar as fotos agora.',true);}
}

/* APLICAR CLASSIFICAÇÃO DAS FOTOS (admin): grava a classificação
 * visual feita pelo Muse olhando as imagens (src/foto-classificacao.js,
 * import dinâmico pra não pesar o carregamento). Casa por
 * imovel_id+ordem, com o nome do arquivo da URL de reserva. Etiqueta
 * manual já existente e divergente (confirmada pelo Andre no swipe)
 * é preservada e contada. Idempotente: rodar de novo não muda nada.
 * Só mexe em ambiente/ambiente_fonte. */
let applyPhotoClassRun=false;
async function applyPhotoClassification(){
 if(!isAdmin()||applyPhotoClassRun)return;
 if(!requireOnline('aplicar a classificação das fotos'))return;
 applyPhotoClassRun=true;
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true" aria-labelledby="applyClassTitle"><div class="modal-head"><div><small class="kicker">FERRAMENTAS</small><h2 id="applyClassTitle">Aplicar classificação das fotos</h2></div><button type="button" data-apply-close aria-label="Fechar">×</button></div><p data-apply-status>Preparando…</p><div class="photo-tag-progress-bar" style="display:block;margin:10px 0"><i data-apply-bar style="display:block;height:100%;width:0"></i></div><div data-apply-list style="max-height:46vh;overflow:auto;font-size:.92rem;line-height:1.55"></div><div class="actions"><button type="button" class="btn primary" data-apply-start>Aplicar agora</button><button type="button" class="btn secondary" data-apply-close>Fechar</button></div></section>';
 document.body.append(overlay);
 const statusEl=overlay.querySelector('[data-apply-status]'),barEl=overlay.querySelector('[data-apply-bar]'),listEl=overlay.querySelector('[data-apply-list]'),startBtn=overlay.querySelector('[data-apply-start]');
 let data=null;
 try{
  const mod=await import('./foto-classificacao.js');
  data=mod.FOTO_CLASSIFICACAO;
  const total=data.reduce((a,x)=>a+x[2].length,0);
  statusEl.innerHTML='Gravar <b>'+total+' foto(s)</b> de <b>'+data.length+' imóveis</b> como etiqueta confirmada? Etiqueta que você já confirmou na mão e for diferente fica como está.';
 }catch(error){statusEl.textContent='Não carregou a classificação: '+(error?.message||error);startBtn.disabled=true;}
 const close=()=>{if(startBtn.disabled&&startBtn.textContent==='Aplicando…')return;applyPhotoClassRun=false;uxClose(overlay);};
 overlay.querySelectorAll('[data-apply-close]').forEach(b=>b.onclick=close);
 overlay.onclick=e=>{if(e.target===overlay)close();};
 startBtn.onclick=async()=>{
  if(!data)return;
  startBtn.disabled=true;startBtn.textContent='Aplicando…';
  let applied=0,preserved=0,already=0,missing=0,failed=0,doneHomes=0;
  try{
   for(const [imovelId,apelido,fotos] of data){
    statusEl.textContent='Aplicando '+(apelido||imovelId)+'… ('+(doneHomes+1)+' de '+data.length+')';
    let rows=[],from=0;
    for(;;){
     const {data:page,error}=await db.from('mare_fotos_imovel').select('id,ordem,url,ambiente,ambiente_fonte').eq('imovel_id',imovelId).order('ordem',{ascending:true}).range(from,from+499);
     if(error)throw error;
     rows=rows.concat(page||[]);
     if(!page||page.length<500)break;
     from+=500;
    }
    const byOrdem=new Map(rows.map(r=>[r.ordem,r]));
    const byFile=new Map(rows.map(r=>[String(r.url||'').split('?')[0].split('/').pop(),r]));
    const byRoom=new Map();let hApplied=0,hPreserved=0,hAlready=0,hMissing=0;
    for(const [ordem,ambiente,arquivo] of fotos){
     let row=byOrdem.get(ordem);
     const rowFile=row?String(row.url||'').split('?')[0].split('/').pop():'';
     if((!row||rowFile!==arquivo)&&byFile.has(arquivo))row=byFile.get(arquivo);
     if(!row){hMissing++;continue;}
     if(row.ambiente_fonte==='manual'&&row.ambiente&&row.ambiente!==ambiente){hPreserved++;continue;}
     if(row.ambiente===ambiente&&row.ambiente_fonte==='manual'){hAlready++;continue;}
     if(!byRoom.has(ambiente))byRoom.set(ambiente,[]);
     byRoom.get(ambiente).push(row.id);
    }
    for(const [ambiente,ids] of byRoom){
     for(let i=0;i<ids.length;i+=100){
      const chunk=ids.slice(i,i+100);
      let {error}=await db.from('mare_fotos_imovel').update({ambiente,ambiente_fonte:'manual'}).in('id',chunk);
      if(error&&/ambiente_fonte|column|schema cache/i.test(error.message||''))({error}=await db.from('mare_fotos_imovel').update({ambiente}).in('id',chunk));
      if(error){failed+=chunk.length;continue;}
      hApplied+=chunk.length;
      for(const id of chunk){const photo=state.photos.find(f=>f.id===id);if(photo){photo.ambiente=ambiente;photo.ambiente_fonte='manual';}markRoomConfirmed(id);}
     }
    }
    applied+=hApplied;preserved+=hPreserved;already+=hAlready;missing+=hMissing;doneHomes++;
    barEl.style.width=Math.round(doneHomes/data.length*100)+'%';
    const line=document.createElement('div');
    line.textContent='✓ '+(apelido||imovelId)+' — '+hApplied+' aplicada(s)'+(hAlready?', '+hAlready+' já estava':'')+(hPreserved?', '+hPreserved+' sua(s) preservada(s)':'')+(hMissing?', '+hMissing+' não encontrada(s)':'');
    listEl.append(line);listEl.scrollTop=listEl.scrollHeight;
   }
   statusEl.innerHTML='<b>Pronto:</b> '+applied+' aplicada(s), '+already+' já estava(m), '+preserved+' etiqueta(s) sua(s) preservada(s)'+(missing?', '+missing+' não encontrada(s)':'')+(failed?', '+failed+' falhou(ram) — roda de novo':'')+'.';
   say('Classificação aplicada: '+applied+' foto(s)'+(preserved?', '+preserved+' sua(s) preservada(s)':'')+' ✓');
  }catch(error){
   statusEl.textContent='Parou no meio: '+(error?.message||error)+' — o que já aplicou ficou; roda de novo pra continuar.';
   say('Aplicação interrompida. Roda de novo pra continuar.',true);
  }finally{
   startBtn.disabled=false;startBtn.textContent='Aplicar de novo';
   if(state.page==='imoveis')shell();
  }
 };
}

/* REVISAR ETIQUETAS (swipe): fila agrupada por cômodo em ordem
 * alfabética (sem etiqueta por último), das etiquetadas pela IA ainda
 * não confirmadas e das sem cômodo. Direita/Sim confirma (vira
 * manual, nunca sobrescrita); esquerda/Não abre chips pra classificar
 * na mão ou pedir pra IA de novo. Sair no meio guarda a posição por
 * grupo: confirmada sai da fila. */
const ROOM_CONFIRMED_KEY='bi:room-confirmed';
function roomConfirmedIds(){try{return new Set(JSON.parse(localStorage.getItem(ROOM_CONFIRMED_KEY)||'[]'))}catch{return new Set()}}
function markRoomConfirmed(id){const set=roomConfirmedIds();set.add(id);try{localStorage.setItem(ROOM_CONFIRMED_KEY,JSON.stringify([...set].slice(-3000)))}catch{}}
function reviewTagQueue(){
 const confirmed=roomConfirmedIds();
 return state.photos.filter(f=>f.ambiente_fonte!=='manual'&&!confirmed.has(f.id)&&!mediaIsVideo(f)&&/^[0-9a-f-]{36}$/i.test(String(f.id||'')));
}
async function saveRoomManual(photo,slug){
 photo.ambiente=slug;photo.ambiente_fonte='manual';markRoomConfirmed(photo.id);
 let {error}=await db.from('mare_fotos_imovel').update({ambiente:slug,ambiente_fonte:'manual'}).eq('id',photo.id);
 if(error&&/ambiente_fonte|column|schema cache/i.test(error.message||''))({error}=await db.from('mare_fotos_imovel').update({ambiente:slug}).eq('id',photo.id));
 if(error)say('Não salvou no servidor: '+error.message,true);
}
/* Fila agrupada por cômodo em ordem alfabética do nome exibido
 * (todas as de piscina juntas, depois quarto...), sem etiqueta por
 * último. Chips no topo pulam direto pra um cômodo; a posição é
 * salva por grupo (localStorage) pra sair e voltar onde parou. */
const TAG_REVIEW_POS_KEY='bi:tag-review-pos';
function tagReviewPos(){try{return JSON.parse(localStorage.getItem(TAG_REVIEW_POS_KEY)||'{}')}catch{return{}}}
function saveTagReviewPos(pos){try{localStorage.setItem(TAG_REVIEW_POS_KEY,JSON.stringify(pos))}catch{}}
function openTagReview(){
 const queue=reviewTagQueue();
 if(!queue.length){say('Nenhuma etiqueta esperando revisão ✓');return}
 const NO_TAG='__sem-etiqueta';
 const labelOf=slug=>slug===NO_TAG?'Sem etiqueta':(roomLabel(slug)||slug);
 const homeName=f=>{const h=state.homes.find(x=>x.id===f.imovel_id);return h?.apelido_privado||h?.titulo||''};
 const groups=new Map();
 for(const photo of queue){
  const slug=photo.ambiente||NO_TAG;
  if(!groups.has(slug))groups.set(slug,[]);
  groups.get(slug).push(photo);
 }
 for(const list of groups.values())list.sort((a,b)=>homeName(a).localeCompare(homeName(b),'pt-BR')||Number(a.ordem??999999)-Number(b.ordem??999999));
 const slugs=[...groups.keys()].sort((a,b)=>{
  if(a===NO_TAG)return 1;if(b===NO_TAG)return -1;
  return labelOf(a).localeCompare(labelOf(b),'pt-BR');
 });
 const total=queue.length;
 const resolved=new Set(); /* confirmadas/corrigidas nesta sessão */
 const skipped=new Set(); /* puladas nesta sessão: voltam numa próxima abertura */
 let confirmedCount=0,closed=false,announceGroup=true;
 const saved=tagReviewPos();
 const pointers={}; /* slug -> índice na lista do grupo */
 for(const slug of slugs){
  const list=groups.get(slug);
  const at=saved.byGroup?.[slug]?list.findIndex(f=>f.id===saved.byGroup[slug]):-1;
  pointers[slug]=at>=0?at:0;
 }
 let currentSlug=(saved.slug&&groups.has(saved.slug))?saved.slug:slugs[0];
 const layer=document.createElement('div');layer.className='room-backdrop tag-review-backdrop';
 document.body.append(layer);document.body.style.overflow='hidden';
 const pendingIn=slug=>groups.get(slug).filter(f=>!resolved.has(f.id)).length;
 const pendingTotal=()=>slugs.reduce((sum,slug)=>sum+pendingIn(slug),0);
 const persist=()=>{
  const byGroup={};
  for(const slug of slugs){const photo=groups.get(slug)[pointers[slug]];if(photo&&!resolved.has(photo.id))byGroup[slug]=photo.id;}
  saveTagReviewPos({slug:currentSlug,byGroup});
 };
 const close=()=>{if(closed)return;closed=true;persist();document.body.style.overflow='';layer.remove();if(state.page==='imoveis')shell();if(confirmedCount)say(confirmedCount+' etiqueta(s) confirmada(s) ✓');};
 /* Próxima foto pendente do grupo a partir do ponteiro (dá a volta
  * pras puladas); -1 se o grupo acabou. */
 const findNext=(slug,from)=>{
  const list=groups.get(slug);
  for(let step=0;step<list.length;step++){
   const i=(from+step)%list.length;
   if(!resolved.has(list[i].id)&&!skipped.has(list[i].id))return i;
  }
  return -1;
 };
 const advance=()=>{
  const nextIndex=findNext(currentSlug,pointers[currentSlug]+1);
  if(nextIndex>=0){pointers[currentSlug]=nextIndex;persist();render();return}
  /* Grupo acabou (ou só restam puladas): próximo grupo com pendente
   * não pulada nesta sessão. */
  const start=slugs.indexOf(currentSlug);
  for(let step=1;step<=slugs.length;step++){
   const slug=slugs[(start+step)%slugs.length];
   if(slug===currentSlug)continue;
   const i=findNext(slug,pointers[slug]);
   if(i>=0){currentSlug=slug;announceGroup=true;pointers[slug]=i;persist();render();return}
  }
  if(pendingTotal()===0){close();say('Revisão completa: '+total+' foto(s) ✓');return}
  /* Só restam puladas: fecha guardando a posição por grupo. */
  close();say('Ficaram '+pendingTotal()+' foto(s) pulada(s) pra depois.');
 };
 const skip=photo=>{skipped.add(photo.id);advance();};
 const groupChips=()=>'<div class="tag-review-groups" role="tablist" aria-label="Cômodos">'+slugs.map(slug=>{
   const pending=pendingIn(slug);
   return '<button type="button" role="tab" aria-selected="'+(slug===currentSlug)+'" class="tag-review-group-chip'+(slug===currentSlug?' is-current':'')+(pending?'':' is-done')+'" data-tr-group="'+safe(slug)+'"'+(pending?'':' disabled')+'>'+safe(labelOf(slug))+' <span>'+(pending||'✓')+'</span></button>';
  }).join('')+'</div>';
 const head=(title)=>{
  const list=groups.get(currentSlug);
  const position=Math.min(pointers[currentSlug]+1,list.length);
  return '<div class="room-head"><div><b>'+safe(title)+'</b><small>'+safe(labelOf(currentSlug))+' · '+position+' de '+list.length+' · faltam '+pendingTotal()+' de '+total+' no total</small></div><button type="button" data-tr-close aria-label="Fechar">×</button></div>'
   +groupChips()
   +'<div class="room-progress"><span>Arraste: direita é esse cômodo, esquerda não é</span><span class="room-progress-bar"><i style="width:'+Math.round((total-pendingTotal())/total*100)+'%"></i></span></div>'
   +(announceGroup?'<div class="tag-review-group-banner" aria-live="polite">Agora: <b>'+safe(labelOf(currentSlug))+'</b> · '+pendingIn(currentSlug)+' foto(s)</div>':'');
 };
 const wireHead=()=>{
  layer.querySelector('[data-tr-close]').onclick=close;
  layer.querySelectorAll('[data-tr-group]').forEach(b=>b.onclick=()=>{
   const slug=b.dataset.trGroup;
   if(slug===currentSlug||!pendingIn(slug))return;
   currentSlug=slug;announceGroup=true;
   const i=findNext(slug,pointers[slug]);if(i>=0)pointers[slug]=i;
   persist();render();
  });
  const active=layer.querySelector('.tag-review-group-chip.is-current');
  if(active)active.scrollIntoView({block:'nearest',inline:'center'});
 };
 const render=()=>{
  if(closed)return;
  const photo=groups.get(currentSlug)[pointers[currentSlug]];
  if(!photo||resolved.has(photo.id)){advance();return}
  if(!photo.ambiente){renderClassify(photo);return}
  const home=state.homes.find(h=>h.id===photo.imovel_id);
  layer.innerHTML='<section class="tag-review" role="dialog" aria-modal="true" aria-label="Revisar etiquetas">'
   +head('Revisar etiquetas')
   +'<div class="tag-review-card" data-tr-card><img src="'+safe(photo.url)+'" alt="Foto do imóvel" draggable="false">'
   +'<span class="tag-review-room">'+safe((roomLabel(photo.ambiente)||photo.ambiente).toUpperCase())+'</span>'
   +'<span class="tag-review-home">'+safe(home?.apelido_privado||home?.titulo||'')+'</span>'
   +'<span class="tag-review-stamp is-yes">SIM ✓</span><span class="tag-review-stamp is-no">NÃO ✕</span></div>'
   +'<div class="tag-review-actions"><button type="button" class="btn tag-review-no" data-tr-no>✕ Não é</button>'
   +'<button type="button" class="btn tag-review-skip" data-tr-skip>Pular</button>'
   +'<button type="button" class="btn tag-review-yes" data-tr-yes>✓ É isso</button></div></section>';
  announceGroup=false;
  wireHead();
  layer.querySelector('[data-tr-skip]').onclick=()=>skip(photo);
  layer.querySelector('[data-tr-yes]').onclick=()=>decide(photo,true);
  layer.querySelector('[data-tr-no]').onclick=()=>decide(photo,false);
  const card=layer.querySelector('[data-tr-card]');
  let startX=null,dx=0;
  card.addEventListener('pointerdown',e=>{startX=e.clientX;dx=0;card.setPointerCapture(e.pointerId);card.classList.add('dragging')});
  card.addEventListener('pointermove',e=>{
   if(startX===null)return;dx=e.clientX-startX;
   card.style.transform='translateX('+dx+'px) rotate('+(dx/28)+'deg)';
   card.querySelector('.is-yes').style.opacity=dx>24?Math.min(1,dx/110):0;
   card.querySelector('.is-no').style.opacity=dx<-24?Math.min(1,-dx/110):0;
  });
  const release=()=>{
   if(startX===null)return;startX=null;card.classList.remove('dragging');
   if(dx>90){fly(1);decide(photo,true);}
   else if(dx<-90){fly(-1);decide(photo,false);}
   else{card.style.transform='';card.querySelectorAll('.tag-review-stamp').forEach(el=>el.style.opacity=0);}
   dx=0;
  };
  const fly=dir=>{card.style.transition='transform .22s ease-out';card.style.transform='translateX('+(dir*window.innerWidth)+'px) rotate('+(dir*14)+'deg)';};
  card.addEventListener('pointerup',release);
  card.addEventListener('pointercancel',release);
 };
 const renderClassify=photo=>{
  /* Sem etiqueta (ou "não é"): chips pra classificar na mão, IA de
   * novo, ou pular. */
  const chips=[...ROOM_OPTIONS].sort((a,b)=>a[1].localeCompare(b[1],'pt-BR'));
  const home=state.homes.find(h=>h.id===photo.imovel_id);
  layer.innerHTML='<section class="tag-review" role="dialog" aria-modal="true" aria-label="Qual é o cômodo">'
   +head(photo.ambiente?'Então é o quê?':'Qual é o cômodo?')
   +'<div class="tag-review-card is-small"><img src="'+safe(photo.url)+'" alt="Foto do imóvel" draggable="false">'
   +'<span class="tag-review-home">'+safe(home?.apelido_privado||home?.titulo||'')+'</span></div>'
   +'<div class="room-chips-edit tag-review-chips">'+chips.map(([slug,label])=>'<button type="button" class="room-chip-edit" data-tr-chip="'+slug+'">'+label+'</button>').join('')+'</div>'
   +'<div class="tag-review-actions"><button type="button" class="btn secondary" data-tr-retry>✦ IA, tenta de novo</button>'
   +'<button type="button" class="btn secondary" data-tr-skip>Pular</button></div></section>';
  announceGroup=false;
  wireHead();
  layer.querySelector('[data-tr-skip]').onclick=()=>skip(photo);
  layer.querySelectorAll('[data-tr-chip]').forEach(b=>b.onclick=()=>{
   resolved.add(photo.id);confirmedCount++;saveRoomManual(photo,b.dataset.trChip);advance();
  });
  layer.querySelector('[data-tr-retry]').onclick=async e=>{
   if(!requireOnline('etiquetar com IA'))return;
   const btn=e.currentTarget;uxSetBusy(btn,true,'IA olhando…');
   try{
    const session=await db.auth.getSession();const token=session.data.session?.access_token||'';
    const response=await fetch('/api/classify-photos',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({photoIds:[photo.id],force:true})});
    const result=await response.json().catch(()=>({}));
    const r=(result.results||[])[0];
    if(r?.ok&&r.ambiente){photo.ambiente=r.ambiente;photo.ambiente_fonte='ia';render();}
    else{say('A IA não conseguiu dessa vez — escolhe no chip ou pula.',true);uxSetBusy(btn,false);btn.textContent='✦ IA, tenta de novo';}
   }catch{say('A IA não conseguiu dessa vez — escolhe no chip ou pula.',true);uxSetBusy(btn,false);btn.textContent='✦ IA, tenta de novo';}
  };
 };
 const decide=(photo,yes)=>{
  if(yes){resolved.add(photo.id);confirmedCount++;saveRoomManual(photo,photo.ambiente);setTimeout(advance,140);return}
  renderClassify(photo);
 };
 persist();
 render();
}


function openRoomOrganizer(homeId,startPhotoId=null,onClose=null){
  const home=state.homes.find(h=>h.id===homeId);
  const photos=state.photos.filter(f=>f.imovel_id===homeId).slice().sort((a,b)=>Number(a.ordem??999999)-Number(b.ordem??999999));
  if(!photos.length){say('Este imóvel ainda não tem fotos salvas para organizar.',true);return}
  let index=startPhotoId?photos.findIndex(f=>f.id===startPhotoId):photos.findIndex(f=>!f.ambiente);
  if(index<0)index=0;
  /* Fila de salvamento otimista: marcação vale na tela na hora; o
   * servidor recebe em background, um por vez, sempre o valor mais
   * recente de cada foto. Falha fica guardada para tentar de novo. */
  const pending=new Map(); /* photoId -> slug|null aguardando envio */
  const failed=new Map();  /* photoId -> {slug, message} */
  let sending=false;
  let closed=false;
  const layer=document.createElement('div');layer.className='room-backdrop';
  const statusText=()=>{
    if(failed.size)return failed.size+' marcação(ões) não salvou(aram) — toque em Tentar de novo.';
    if(pending.size||sending)return 'Salvando em segundo plano…';
    return 'Tudo salvo ✓';
  };
  const render=()=>{
    if(closed)return;
    const photo=photos[index];
    const tagged=photos.filter(f=>f.ambiente).length;
    const poster=mediaIsYouTube(photo)?mediaPosterUrl(photo):'';
    const media=mediaIsYouTube(photo)
      ? (poster?'<img src="'+safe(poster)+'" alt="Vídeo do imóvel" loading="lazy" decoding="async">':'<div class="room-video-placeholder">Vídeo do imóvel</div>')
      : '<img src="'+safe(photo.url)+'" alt="Foto do imóvel" loading="lazy" decoding="async">';
    layer.innerHTML='<section class="room-dialog" role="dialog" aria-modal="true" aria-label="Organizar fotos por cômodo">'+
      '<div class="room-head"><div><b>Organizar por cômodo</b><small>'+safe(home?.apelido_privado||home?.titulo||'')+'</small></div><button type="button" data-room-close aria-label="Fechar">×</button></div>'+
      '<div class="room-progress"><span>Foto '+(index+1)+' de '+photos.length+' · '+tagged+' marcada(s)</span><span class="room-progress-bar"><i style="width:'+Math.round(tagged/photos.length*100)+'%"></i></span></div>'+
      '<div class="room-photo">'+media+(photo.ambiente?'<span class="room-current">'+safe(roomLabel(photo.ambiente))+'</span>':'')+'</div>'+
      '<div class="room-thumb-bar">'+
      '<div class="room-save-status'+(failed.size?' is-error':'')+'"><span>'+safe(statusText())+'</span>'+(failed.size?'<button type="button" data-room-retry>Tentar de novo</button>':'')+'</div>'+
      '<div class="room-chips-edit">'+ROOM_OPTIONS.map(([slug,label])=>'<button type="button" class="room-chip-edit'+(photo.ambiente===slug?' is-current':'')+'" data-room-tag="'+slug+'">'+label+'</button>').join('')+'</div>'+
      '<div class="room-actions"><button type="button" class="btn secondary" data-room-prev'+(index===0?' disabled':'')+'>‹ Anterior</button>'+
      '<button type="button" class="btn secondary" data-room-clear>Sem cômodo</button>'+
      '<button type="button" class="btn secondary" data-room-skip>Pular ›</button></div>'+
      '</div></section>';
    layer.querySelector('[data-room-close]').onclick=close;
    layer.querySelectorAll('[data-room-tag]').forEach(b=>b.onclick=()=>tag(b.dataset.roomTag));
    layer.querySelector('[data-room-clear]').onclick=()=>tag(null);
    layer.querySelector('[data-room-prev]').onclick=()=>{if(index>0){index-=1;render()}};
    layer.querySelector('[data-room-skip]').onclick=advance;
    const retryBtn=layer.querySelector('[data-room-retry]');
    if(retryBtn)retryBtn.onclick=()=>{for(const [id,item] of failed)pending.set(id,item.slug);failed.clear();render();pump()};
  };
  const advance=()=>{
    if(index<photos.length-1){index+=1;render();return}
    const tagged=photos.filter(f=>f.ambiente).length;
    close();
    say(failed.size
      ? 'Fotos organizadas: '+tagged+' de '+photos.length+' com cômodo, mas '+failed.size+' marcação(ões) não salvou(aram) no servidor.'
      : 'Fotos organizadas: '+tagged+' de '+photos.length+' com cômodo.'+(pending.size||sending?' Salvando o restante em segundo plano…':' Tudo salvo ✓'),Boolean(failed.size));
  };
  const pump=async()=>{
    if(sending)return;
    sending=true;
    while(pending.size){
      const [photoId,slug]=pending.entries().next().value;
      pending.delete(photoId);
      let {error}=await db.from('mare_fotos_imovel').update({ambiente:slug,ambiente_fonte:'manual'}).eq('id',photoId);
      if(error&&/ambiente_fonte|column|schema cache/i.test(error.message||''))({error}=await db.from('mare_fotos_imovel').update({ambiente:slug}).eq('id',photoId));
      if(error){
        const missing=/ambiente|column|schema cache/i.test(error.message||'');
        failed.set(photoId,{slug,message:missing?'Falta aplicar a migration da coluna ambiente no Supabase para salvar os cômodos.':'Não foi possível salvar: '+error.message});
        say(failed.get(photoId).message,true);
      }
      render();
    }
    sending=false;
    render();
  };
  const tag=slug=>{
    const photo=photos[index];
    /* Otimista: vale na tela já, avança já; servidor em background. */
    photo.ambiente=slug;
    failed.delete(photo.id);
    pending.set(photo.id,slug);
    advance();
    pump();
  };
  const close=()=>{
    if(closed)return;
    if(failed.size&&!confirm('Há marcação que não salvou no servidor. Fechar mesmo assim? A marcação continua na tela, mas pode não aparecer no anúncio.'))return;
    closed=true;
    uxClose(layer);
    if(onClose)onClose();
  };
  layer.onclick=e=>{if(e.target===layer)close()};
  document.body.append(layer);
  render();
}

/* Ordenação por distância: mais perto da praia primeiro; sem distância informada vai para o fim. */
function distanceSort(a,b){if(state.filters.distance==='')return 0;const da=a.distancia_praia??Infinity,db=b.distancia_praia??Infinity;return da-db}
function hasActiveCatalogFilters(){
 const f=state.filters;
 return Boolean(state.query||state.statusFilter!=='todos'||f.guests||f.bedrooms||f.suites||f.bathrooms||f.distance||f.bairro||f.type||f.startDate||f.endDate||f.minPrice||f.maxPrice||f.amenities.length);
}
function stayNights(a,b){return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000)}
function getStayQuote(home,filters){
 const start=filters.startDate,end=filters.endDate;if(!start||!end||end<=start)return null;
 const nights=stayNights(start,end),rows=state.prices.filter(r=>r.imovel_id===home.id&&Number(r.valor)>0);
 const holidayMin=calStayMinimumNights(start,end);
 if(nights<holidayMin)return null;
 const pack=rows.find(r=>r.tipo==='pacote'&&r.data_inicio===start&&r.data_fim===end);
 if(pack&&nights>=(Number(pack.noites_minimas)||1))return {type:'pacote',amount:Number(pack.valor),nights,start,end,rate:null,row:pack};
 const daily=rows.filter(r=>r.tipo==='diaria');
 const base=daily.find(r=>!r.data_inicio&&!r.data_fim&&normalizeSearchText(r.nome_periodo)==='diaria base');
 let amount=0,used=[];
 for(let i=0;i<nights;i++){
  const d=new Date(start+'T12:00:00');d.setDate(d.getDate()+i);
  const day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const row=daily.filter(r=>r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<r.data_fim).sort((a,b)=>stayNights(a.data_inicio,a.data_fim)-stayNights(b.data_inicio,b.data_fim))[0]||base;
  if(!row)return null;
  amount+=Number(row.valor);used.push(row);
 }
 const minNights=Math.max(1,...used.map(r=>Number(r.noites_minimas)||1));
 if(nights<minNights)return null;
 return {type:'diaria',amount,nights,start,end,rate:amount/nights,row:used[0]};
}
function isHomeAvailable(home,filters){const start=filters.startDate,end=filters.endDate;if(!start||!end||end<=start)return true;if(stayNights(start,end)<calStayMinimumNights(start,end))return false;return !state.reservations.some(r=>r.imovel_id===home.id&&['bloqueado','reservado','confirmado'].includes(String(r.status||'').toLowerCase())&&r.data_inicio<end&&r.data_fim>start)}
/* A faixa de preço compara o valor total da hospedagem. */
function priceMatches(home,filters){const hasPrice=filters.minPrice!==''||filters.maxPrice!=='';if(!hasPrice)return true;if(!hasPeriod(filters))return true;const quote=getStayQuote(home,filters);if(!quote)return false;const min=filters.minPrice===''?null:Number(filters.minPrice),max=filters.maxPrice===''?null:Number(filters.maxPrice);if(min!==null&&(!Number.isFinite(min)||min<0))return false;if(max!==null&&(!Number.isFinite(max)||max<0))return false;return (min===null||quote.amount>=min)&&(max===null||quote.amount<=max)}
/* Faixa de preço do menu suspenso: chave "min-max" (vazio = sem limite). */
function priceRangeKey(mn,mx){if(mn===''&&mx==='')return '';const key=(mn||'')+'-'+(mx||'');return ['-5000','5000-10000','10000-25000','25000-50000','50000-'].includes(key)?key:''}
/* Mostra a composição do preço no cartão, sem alterar o registro original. */
function homePriceSummary(home){const q=getStayQuote(home,state.filters);if(!q)return '';const money=v=>Number(v).toLocaleString('pt-BR',{style:'currency',currency:'BRL',maximumFractionDigits:2});return '<div class="card-price-quote"><b>'+q.nights+' diárias</b><strong>'+money(q.amount)+'</strong><small>'+(q.type==='pacote'?'Pacote completo':money(q.rate)+' por noite')+'</small></div>'}

/* PREÇOS E DATAS — visão única estilo Airbnb: um calendário por imóvel
 * mostra a diária de cada dia. Selecionar um período permite definir o
 * preço e/ou bloquear/liberar as datas. Usa mare_precos_imovel +
 * mare_reservas, sem mudar o schema. */
const cal={homeId:null,month:null,selStart:null,selEnd:null};
const calIso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const calStatusLabel={bloqueado:'Bloqueado',reservado:'Reservado',confirmado:'Confirmado',concluido:'Concluído',cancelado:'Cancelado'};
/* PREÇOS E DATAS — quando foram atualizados pela última vez (por imóvel).
 * O carimbo vive em mare_imoveis.precos_datas_atualizado_em (migration
 * 20261211130000). É best-effort: se a coluna ainda não existir no banco
 * ao vivo, o salvamento de preço/data continua funcionando normalmente.
 * Não toca em updated_at, para não re-enfileirar o imóvel na Revisão. */
const PRICE_FRESHNESS_STALE_DAYS=30;
function priceFreshness(home){
 const raw=home&&home.precos_datas_atualizado_em?new Date(home.precos_datas_atualizado_em):null;
 if(!raw||isNaN(raw.getTime()))return {text:'Preços e datas sem atualização registrada',stale:false,iso:null};
 const days=Math.floor((Date.now()-raw.getTime())/86400000);
 let rel;
 if(days<=0)rel='atualizados hoje';
 else if(days===1)rel='atualizados ontem';
 else if(days<30)rel='atualizados há '+days+' dias';
 else if(days<365){const m=Math.floor(days/30);rel='atualizados há '+m+(m===1?' mês':' meses')}
 else{const y=Math.floor(days/365);rel='atualizados há '+y+(y===1?' ano':' anos')}
 return {text:'Preços e datas '+rel,stale:days>PRICE_FRESHNESS_STALE_DAYS,iso:raw.toISOString()};
}
function priceFreshnessHtml(home){
 const f=priceFreshness(home);
 const title=f.iso?('Última atualização: '+new Date(f.iso).toLocaleDateString('pt-BR')+' '+new Date(f.iso).toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'})):'';
 return '<small class="price-freshness'+(f.stale?' price-freshness-stale':'')+'"'+(title?' title="'+title+'"':'')+'>'+safe(f.text)+'</small>';
}
async function stampPricesDatesUpdated(imovelId){
 if(!imovelId)return;
 const now=new Date().toISOString();
 const h=state.homes.find(x=>x.id===imovelId);
 if(h)h.precos_datas_atualizado_em=now;
 try{const r=await db.from('mare_imoveis').update({precos_datas_atualizado_em:now}).eq('id',imovelId);if(r&&r.error)console.warn('Carimbo de preços/datas não gravado:',r.error.message)}catch(e){/* coluna ainda sem migration: o preço/data já foi salvo */}
}
function calDailyRate(home,day){
 const rows=state.prices.filter(r=>r.imovel_id===home.id&&Number(r.valor)>0);
 const packs=rows.filter(r=>r.tipo==='pacote'&&r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<=r.data_fim);
 const pack=packs.find(r=>r.data_inicio===day)||packs[0];
 if(pack){const packNights=Math.max(1,stayNights(pack.data_inicio,pack.data_fim)),share=Number(pack.valor)/packNights;return {label:'Pacote R$ '+share.toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'pacote',value:share,total:Number(pack.valor),nights:packNights,minNights:Math.max(1,Number(pack.noites_minimas)||packNights),row:pack}}
 const daily=rows.filter(r=>r.tipo==='diaria');
 const seasonal=daily.filter(r=>r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<r.data_fim).sort((a,b)=>stayNights(a.data_inicio,a.data_fim)-stayNights(b.data_inicio,b.data_fim))[0];
 if(seasonal)return {label:'R$ '+Number(seasonal.valor).toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'diaria',value:Number(seasonal.valor),minNights:Math.max(1,Number(seasonal.noites_minimas)||1),row:seasonal};
 const base=daily.find(r=>!r.data_inicio&&!r.data_fim&&normalizeSearchText(r.nome_periodo)==='diaria base');
 if(base)return {label:'R$ '+Number(base.valor).toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'base',value:Number(base.valor),minNights:Math.max(1,Number(base.noites_minimas)||1),row:base};
 return null;
}
function calDayReservation(home,day){return state.reservations.find(r=>r.imovel_id===home.id&&['bloqueado','reservado','confirmado'].includes(String(r.status||'').toLowerCase())&&r.data_inicio<=day&&r.data_fim>=day)||null}
/* SEMANTICA DE DATAS (regra do Andre): tocar no dia 1 e depois no dia 5
 * = check-in dia 1, checkout dia 5, 4 diarias (checkout - check-in).
 * Marcado/ocupado do check-in ate o checkout inclusive (1,2,3,4,5):
 * o dia do checkout aparece marcado, mas nao e uma diaria.
 * Armazenamento: data_inicio = check-in, data_fim = checkout (exclusiva
 * nas noites, como sempre foi no banco). Um toque so = check-in aguardando
 * checkout: nao salva nada; tocar o mesmo dia de novo limpa a selecao. */
function calSelRange(){if(!cal.selStart||!cal.selEnd||cal.selEnd<=cal.selStart)return null;return {start:cal.selStart,end:cal.selEnd}}
/* Pacote que cobre um dia do calendario (tipo='pacote', valor total). */
function calPackageForDay(home,day){if(!home)return null;const packs=state.prices.filter(r=>r.imovel_id===home.id&&r.tipo==='pacote'&&r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<=r.data_fim);return packs.find(r=>r.data_inicio===day)||packs[0]||null}

/* PACOTES DE FERIADO: feriado costuma ser pacote no litoral — os dias ja
 * vem agrupados e tocar em qualquer dia do pacote seleciona o pacote
 * inteiro. Fora de feriado e avulso: selecao manual dia a dia, como
 * sempre. Pacote de feriado e so agrupamento de dias: nao grava nada no
 * banco, nao tem valor preset e nao mexe em preco/reserva existente.
 * Datas em check-in -> checkout (start = check-in, end = checkout,
 * diarias = end - start; faixa visual cobre start..end inclusive).
 * Gerado por ano (computus p/ Pascoa), nao e lista de um ano so.
 * Regra de emenda p/ feriado fixo: seg = sab->seg (2); ter = sab->ter
 * (3, emenda seg); qua isolada = sem pacote; qui = qui->dom (3, emenda
 * sex); sex = sex->dom (2); sab = sex->dom (2); dom = sex->dom (2). */
/* HOLIDAY-PACKAGES:START */
const calHolidayCache={};
function calAddDays(iso,n){const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return calIso(d)}
function calEasterIso(year){const a=year%19,b=Math.floor(year/100),cc=year%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),h=(19*a+b-d-g+15)%30,i=Math.floor(cc/4),k=cc%4,l=(32+2*e+2*i-h-k)%7,mm=Math.floor((a+11*h+22*l)/451),month=Math.floor((h+l-7*mm+114)/31),day=((h+l-7*mm+114)%31)+1;return calIso(new Date(year,month-1,day))}
function calBridgePackage(name,iso){const dow=new Date(iso+'T12:00:00').getDay();if(dow===1)return{name,start:calAddDays(iso,-2),end:iso};if(dow===2)return{name,start:calAddDays(iso,-3),end:iso};if(dow===3)return null;if(dow===4)return{name,start:iso,end:calAddDays(iso,3)};if(dow===5)return{name,start:iso,end:calAddDays(iso,2)};if(dow===6)return{name,start:calAddDays(iso,-1),end:calAddDays(iso,1)};return{name,start:calAddDays(iso,-2),end:iso}}
function calHolidayPackages(year){
 if(calHolidayCache[year])return calHolidayCache[year];
 const easter=calEasterIso(year),fixed=(mo,d)=>calIso(new Date(year,mo-1,d));
 const list=[
  {name:'Aniversário de São Paulo',start:fixed(1,22),end:fixed(1,25)},
  {name:'Carnaval',start:calAddDays(easter,-50),end:calAddDays(easter,-45)},
  {name:'Semana Santa',start:calAddDays(easter,-3),end:easter},
  calBridgePackage('Tiradentes',fixed(4,21)),
  calBridgePackage('Dia do Trabalho',fixed(5,1)),
  {name:'Corpus Christi',start:calAddDays(easter,60),end:calAddDays(easter,63)},
  calBridgePackage('9 de Julho',fixed(7,9)),
  calBridgePackage('Independência',fixed(9,7)),
  calBridgePackage('Nossa Senhora Aparecida',fixed(10,12)),
  calBridgePackage('Finados',fixed(11,2)),
  calBridgePackage('Proclamação da República',fixed(11,15)),
  calBridgePackage('Consciência Negra',fixed(11,20)),
  {name:'Natal',start:fixed(12,22),end:fixed(12,27)},
  {name:'Réveillon',start:fixed(12,27),end:calIso(new Date(year+1,0,3))}
 ].filter(Boolean).sort((a,b)=>a.start.localeCompare(b.start));
 const merged=[];
 for(const p of list){const last=merged[merged.length-1];if(last&&p.start<last.end){if(p.end>last.end)last.end=p.end;if(!last.name.includes(p.name))last.name+=' + '+p.name}else merged.push({...p})}
 calHolidayCache[year]=merged;return merged;
}
function calHolidayForDay(day){const y=Number(day.slice(0,4)),all=[...calHolidayPackages(y-1),...calHolidayPackages(y)];return all.find(p=>p.start===day)||all.find(p=>day>=p.start&&day<=p.end)||null}
function calStayMinimumNights(start,end){const first=Number(start.slice(0,4))-1,last=Number(end.slice(0,4))+1;let minimum=1;for(let year=first;year<=last;year++)for(const holiday of calHolidayPackages(year)){if(normalizeSearchText(holiday.name).includes('carnaval')&&start<holiday.end&&end>holiday.start)minimum=Math.max(minimum,5)}return minimum}
function calHolidayForRange(start,end){const p=calHolidayForDay(start);return p&&p.start===start&&p.end===end?p:null}
/* Toque num dia do calendario -> nova selecao. Selecao manual em curso
 * (inicio sem fim) sempre fecha avulso, mesmo dentro de feriado. Pacote
 * de preco salvo tem precedencia sobre o de feriado. Tocar de novo no
 * pacote de feriado ja selecionado sai do pacote: aquele dia vira inicio
 * de selecao avulsa. */
function calNextSelection(sel,day,pricePack,holidayPack){
 const isNewYear=Boolean(holidayPack&&normalizeSearchText(holidayPack.name).includes('reveillon'));
 if(isNewYear){
  if(sel.selStart===holidayPack.start&&sel.selEnd===holidayPack.end)return{selStart:day,selEnd:null};
  return{selStart:holidayPack.start,selEnd:holidayPack.end};
 }
 if(sel.selStart&&!sel.selEnd){if(day>sel.selStart)return{selStart:sel.selStart,selEnd:day};if(day===sel.selStart)return{selStart:null,selEnd:null};return{selStart:day,selEnd:null}}
 if(pricePack){const s=pricePack.data_inicio,e=pricePack.data_fim;return sel.selStart===s&&sel.selEnd===e?{selStart:null,selEnd:null}:{selStart:s,selEnd:e}}
 if(holidayPack){return sel.selStart===holidayPack.start&&sel.selEnd===holidayPack.end?{selStart:day,selEnd:null}:{selStart:holidayPack.start,selEnd:holidayPack.end}}
 return{selStart:day,selEnd:null};
}
/* HOLIDAY-PACKAGES:END */

const ALPHABET='ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
function homeSortName(home){return String(home.apelido_privado||home.titulo||'').trim()}
function homeInitial(home){return homeSortName(home).normalize('NFD').replace(/\p{M}/gu,'').charAt(0).toLocaleUpperCase('pt-BR').replace(/[^A-Z]/,'#')}
function sortHomesAlphabetically(homes){return [...homes].sort((a,b)=>homeSortName(a).localeCompare(homeSortName(b),'pt-BR',{sensitivity:'base',ignorePunctuation:true})||String(a.id).localeCompare(String(b.id)))}
/* Ordenação da lista de imóveis, igual gerenciador de arquivos (pedido
 * do Andre): tocar num critério ordena, tocar de novo inverte ↑/↓.
 * Padrão Nome crescente = jeito atual. Escolha guardada no aparelho.
 * Com filtro de distância ativo e ordenação no padrão (Nome ↑), vale a
 * ordenação por distância de antes; qualquer outra escolha manda. */
const HOME_SORT_OPTIONS=[['nome','Nome'],['preco','Preço'],['capacidade','Capacidade'],['dormitorios','Dormitórios'],['distancia','Distância']];
const HOME_SORT_KEY='bi:home-sort';
let homeSort={key:'nome',dir:1};
try{const saved=JSON.parse(localStorage.getItem(HOME_SORT_KEY)||'null');if(saved&&HOME_SORT_OPTIONS.some(([k])=>k===saved.key))homeSort={key:saved.key,dir:saved.dir===-1?-1:1}}catch(e){}
function setHomeSort(key){
 if(homeSort.key===key)homeSort={key,dir:homeSort.dir*-1};
 else homeSort={key,dir:1};
 try{localStorage.setItem(HOME_SORT_KEY,JSON.stringify(homeSort))}catch(e){}
}
const homeSortIsDefault=()=>homeSort.key==='nome'&&homeSort.dir===1;
function homeSortPrice(home){
 const q=getStayQuote(home,state.filters);
 if(q)return q.amount;
 if(state.filters.startDate&&state.filters.endDate)return null;
 const base=state.prices.find(r=>r.imovel_id===home.id&&r.tipo==='diaria'&&!r.data_inicio&&!r.data_fim&&normalizeSearchText(r.nome_periodo)==='diaria base');
 const v=base?Number(base.valor):NaN;
 return Number.isFinite(v)&&v>0?v:null;
}
function homeSortValue(home,key){
 if(key==='preco')return homeSortPrice(home);
 if(key==='capacidade'){const v=Number(home.capacidade);return Number.isFinite(v)&&v>0?v:null}
 if(key==='dormitorios'){const v=Number(home.dormitorios);return home.dormitorios!=null&&Number.isFinite(v)&&v>=0?v:null}
 if(key==='distancia'){const v=Number(home.distancia_praia);return home.distancia_praia!=null&&Number.isFinite(v)&&v>=0?v:null}
 return null;
}
const homeNameCompare=(a,b)=>homeSortName(a).localeCompare(homeSortName(b),'pt-BR',{sensitivity:'base',ignorePunctuation:true})||String(a.id).localeCompare(String(b.id));
function sortHomes(homes){
 const {key,dir}=homeSort;
 if(key==='nome'){
  if(dir===1&&state.filters.distance!=='')return [...homes].sort((a,b)=>distanceSort(a,b)||homeNameCompare(a,b));
  return [...homes].sort((a,b)=>dir*homeNameCompare(a,b));
 }
 const values=new Map(homes.map(h=>[h.id,homeSortValue(h,key)]));
 return [...homes].sort((a,b)=>{
  const va=values.get(a.id),vb=values.get(b.id);
  if(va==null&&vb==null)return homeNameCompare(a,b);
  if(va==null)return 1;
  if(vb==null)return -1;
  return dir*(va-vb)||homeNameCompare(a,b);
 });
}
function homeSortBarHtml(){
 return '<div class="home-sort-bar" role="group" aria-label="Ordenar imóveis"><span class="home-sort-label" aria-hidden="true">Ordenar</span>'
  +HOME_SORT_OPTIONS.map(([key,label])=>{
   const active=homeSort.key===key;
   const arrow=active?(homeSort.dir===1?'↑':'↓'):'';
   const dirLabel=homeSort.dir===1?'crescente':'decrescente';
   return '<button type="button" data-home-sort="'+key+'" class="'+(active?'is-active':'')+'" aria-pressed="'+String(active)+'" aria-label="Ordenar por '+label+(active?', '+dirLabel+', tocar inverte':'')+'">'+label+(arrow?' <span class="home-sort-arrow" aria-hidden="true">'+arrow+'</span>':'')+'</button>';
  }).join('')+'</div>';
}
/* Foto de capa do imovel (miniatura em Precos e datas). */
function homeCoverUrl(home){const media=state.photos.filter(f=>f.imovel_id===home.id);const cover=media.find(f=>f.capa&&!mediaIsVideo(f))||media.find(f=>!mediaIsVideo(f));if(cover)return cover.url;const video=media.find(f=>mediaIsYouTube(f));return video?mediaPosterUrl(video):null}
function calHomeThumbHtml(home){const url=homeCoverUrl(home);return url?'<span class="cal-home-thumb"><img src="'+safe(url)+'" alt="" loading="lazy" decoding="async"></span>':'<span class="cal-home-thumb is-empty" aria-hidden="true"></span>'}
/* Índice lateral de bolinhas (Andre 18/12, igual ao BancoLead):
 * barrinha fina sem letras, só pontinhos; deslizar o dedo mostra o
 * popup da letra e pula pro primeiro imóvel dela. Some ao tocar em
 * outra coisa, volta ao tocar nela, atrás de menu/modal/ilha. */
function homeAlphaRailHtml(ordered){
 const letters=[...new Set(ordered.map(homeInitial))];
 if(ordered.length<8||letters.length<2)return '';
 return '<nav class="home-alpha-rail" aria-label="Índice de imóveis por letra"><span class="home-alpha-track" aria-hidden="true">'+letters.map(l=>'<span class="home-alpha-dot" data-alpha-dot="'+l+'"></span>').join('')+'</span></nav><div class="home-alpha-bubble" aria-hidden="true"></div>';
}
function setupHomeAlphaRail(){
 const rail=document.querySelector('.home-alpha-rail');if(!rail)return;
 const bubble=document.querySelector('.home-alpha-bubble');
 const dots=[...rail.querySelectorAll('[data-alpha-dot]')];
 const letters=dots.map(d=>d.dataset.alphaDot);
 let dragging=false,current='';
 const jump=(letter,smooth)=>{
  const cards=[...document.querySelectorAll('[data-home-initial="'+letter+'"]')];
  if(!cards.length)return;
  /* Sem pula-pula: se algum imóvel da letra já está visível na tela,
   * só marca — não rola. Só desce/sobe se nenhum estiver aparecendo. */
  const anyVisible=cards.some(c=>{const r=c.getBoundingClientRect();return r.bottom>70&&r.top<innerHeight-90});
  if(!anyVisible)cards[0].scrollIntoView({behavior:smooth?'smooth':'auto',block:'start'});
 };
 const setCurrent=letter=>{
  const changed=letter!==current;current=letter;
  dots.forEach(d=>d.classList.toggle('is-current',d.dataset.alphaDot===letter));
  /* Popup reaparece mesmo voltando pra mesma letra (hover de novo). */
  if(bubble){bubble.textContent=letter;bubble.classList.add('show')}
  if(!changed)return false;
  document.querySelectorAll('[data-home-initial]').forEach(c=>c.classList.toggle('alpha-preselected',c.dataset.homeInitial===letter));
  return true;
 };
 const fromPointer=e=>{
  const r=rail.getBoundingClientRect();
  const ratio=Math.min(.999,Math.max(0,(e.clientY-r.top)/r.height));
  return letters[Math.floor(ratio*letters.length)]||'';
 };
 const end=()=>{
  dragging=false;
  /* A marca FICA depois de soltar; só o popup da letra some. */
  setTimeout(()=>{bubble?.classList.remove('show')},350);
 };
 /* Dedo na barrinha: só o índice manda — rolagem da página e
  * puxe-para-atualizar desligados (touch-action:none no CSS, fora do
  * elástico/PTR no elastic.js e preventDefault aqui). Fora da
  * barrinha, tudo volta ao normal, inclusive recarregar puxando. */
 rail.addEventListener('touchstart',e=>{e.preventDefault()},{passive:false});
 rail.addEventListener('touchmove',e=>{e.preventDefault()},{passive:false});
 rail.addEventListener('pointerdown',e=>{
  e.preventDefault();
  dragging=true;rail.classList.remove('is-hidden');
  try{rail.setPointerCapture(e.pointerId)}catch{}
  const l=fromPointer(e);setCurrent(l);jump(l,true);biHaptic(4);
 });
 /* Notebook: passar o mouse na barrinha também identifica a letra
  * (popup + contorno nos imóveis dela), com o mesmo jump condicional:
  * só rola se nenhum imóvel da letra estiver visível. Sair com o
  * mouse some só o popup — a marca fica até clicar/tocar em outra
  * coisa (pointerdown fora, abaixo). */
 rail.addEventListener('pointerenter',e=>{
  if(e.pointerType!=='mouse'||dragging)return;
  rail.classList.remove('is-hidden');
  const l=fromPointer(e);if(l){setCurrent(l);jump(l,false)}
 });
 rail.addEventListener('pointerleave',e=>{
  if(e.pointerType!=='mouse'||dragging)return;
  setTimeout(()=>{if(!dragging)bubble?.classList.remove('show')},350);
 });
 rail.addEventListener('pointermove',e=>{
  if(!dragging){
   if(e.pointerType==='mouse'){
    rail.classList.remove('is-hidden');
    const l=fromPointer(e);
    if(l&&setCurrent(l))jump(l,false);
   }
   return;
  }
  e.preventDefault();
  const l=fromPointer(e);
  if(l!==current){setCurrent(l);jump(l,false);biHaptic(4)}
 });
 rail.addEventListener('pointerup',end);
 rail.addEventListener('pointercancel',end);
 document.addEventListener('pointerdown',e=>{
  if(!rail.isConnected)return;
  if(!e.target.closest?.('.home-alpha-rail')){
   rail.classList.add('is-hidden');
   document.querySelectorAll('.alpha-preselected').forEach(c=>c.classList.remove('alpha-preselected'));
   dots.forEach(d=>d.classList.remove('is-current'));current='';
  }
 },{passive:true});
}
function alphabetRailHtml(homes,scope){const available=new Set(homes.map(homeInitial));return '<nav class="cal-alpha-rail is-collapsed" data-alpha-rail="'+scope+'" aria-label="Índice alfabético"><button type="button" class="cal-alpha-toggle" data-alpha-toggle="'+scope+'" aria-expanded="false" aria-label="Mostrar índice alfabético">A–Z</button><div class="cal-alpha-letters">'+ALPHABET.map(letter=>'<button type="button" data-alpha-letter="'+letter+'" data-alpha-scope="'+scope+'" class="'+(available.has(letter)?'':'is-empty')+'" aria-label="Letra '+letter+(available.has(letter)?'':' (sem imóveis)')+'">'+letter+'</button>').join('')+'</div></nav><div class="cal-alpha-preview" data-alpha-preview="'+scope+'" aria-hidden="true"></div>'}
function pricesAndDatesPage(){
 if(state.loading&&!state.homes.length)return '<div class="heading"><div><small class="kicker">GESTÃO COMERCIAL</small><h1>Preços e datas</h1></div></div><section class="panel cal-panel">'+skeletonHtml('Carregando preços e datas','cal',1)+'</section>';
 const canManage=isAdmin();
 const homes=sortHomesAlphabetically(state.homes.filter(h=>h.ativo!==false));
 if(!cal.month){const n=new Date();cal.month=new Date(n.getFullYear(),n.getMonth(),1)}
 if(!homes.length)return '<div class="heading"><div><small class="kicker">GESTÃO COMERCIAL</small><h1>Preços e datas</h1><p>Calendário de preços e disponibilidade por imóvel.</p></div></div><div class="empty">Nenhum imóvel ativo. Cadastre um imóvel para gerenciar preços e datas.</div>';
 const home=homes.find(h=>h.id===cal.homeId);
 if(!home)return '<div class="heading"><div><small class="kicker">GESTÃO COMERCIAL</small><h1>Preços e datas</h1></div></div><section class="panel cal-select-panel"><h2>Selecione um imóvel</h2><p class="field-help">Escolha um imóvel para ver o calendário de preços e datas.</p><label class="cal-home-search-label"><span>Buscar imóvel</span><input type="search" data-cal-home-search="page" placeholder="Digite o nome do imóvel…"></label><div class="cal-home-list cal-home-list-indexed" data-alpha-list="page">'+homes.map(h=>'<button type="button" id="cal-home-page-'+safe(h.id)+'" data-cal-home-pick-inline="'+h.id+'">'+calHomeThumbHtml(h)+'<span class="cal-home-text"><b>'+safe(h.apelido_privado||h.titulo)+'</b><small>'+safe(h.proprietario||'Proprietário não informado')+'</small>'+priceFreshnessHtml(h)+'</span></button>').join('')+'</div></section>';
 const base=state.prices.find(x=>x.imovel_id===home.id&&x.tipo==='diaria'&&!x.data_inicio&&!x.data_fim&&normalizeSearchText(x.nome_periodo)==='diaria base');
 const year=cal.month.getFullYear(),mo=cal.month.getMonth(),first=new Date(year,mo,1),offset=first.getDay(),days=new Date(year,mo+1,0).getDate(),today=localTodayIso();
 const cells=Array.from({length:offset},()=>'<span class="cal-day empty"></span>');
 for(let day=1;day<=days;day++){
  const key=calIso(new Date(year,mo,day)),rate=calDailyRate(home,key),res=calDayReservation(home,key),past=key<today,holiday=calHolidayForDay(key);
  const inRange=cal.selStart&&cal.selEnd&&key>cal.selStart&&key<cal.selEnd;
  const cls=['cal-day',past?'is-past':'',res?'is-busy '+res.status:'',rate&&rate.type==='pacote'?'is-package':'',holiday?'is-holiday':'',inRange?'is-in-range':'',cal.selStart===key?'is-start':'',cal.selEnd===key?'is-end':'',key===today?'is-today':''].filter(Boolean).join(' ');
  const statusLabelDay=res?(res.status==='bloqueado'?'Bloqueado':'Reservado'):rate&&rate.type==='pacote'?'Pacote':holiday?'Feriado':'Livre';
  const dayText=(key===today?'hoje · ':'')+statusLabelDay+(rate?' · '+rate.label:'')+(rate&&rate.minNights>1?' · mín. '+rate.minNights+' noites':'')+(holiday&&statusLabelDay!=='Feriado'?' · '+safe(holiday.name):'');
  cells.push('<button type="button" class="'+cls+'" data-cal-day="'+key+'" '+(past?'disabled':'')+' aria-label="'+safe(new Date(year,mo,day).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}))+' · '+statusLabelDay+(key===today?' · hoje':'')+(holiday?' · '+safe(holiday.name):'')+'"><b>'+day+'</b><small>'+dayText+'</small></button>');
 }
 const range=calSelRange();
 const nights=range?stayNights(range.start,range.end):0;
 const rangeRates=range?Array.from({length:nights},(_,i)=>{const d=new Date(range.start+'T12:00:00');d.setDate(d.getDate()+i);return calDailyRate(home,calIso(d))}):[];
 const uniformRate=rangeRates.length&&rangeRates.every(r=>r&&r.type!=='pacote'&&r.value&&r.value===rangeRates[0].value)?rangeRates[0].value:'';
 const exactPack=range?state.prices.find(r=>r.imovel_id===home.id&&r.tipo==='pacote'&&r.data_inicio===range.start&&r.data_fim===range.end):null;
 const holidayPack=range?calHolidayForRange(range.start,range.end):null;
 const hasBlock=range?state.reservations.some(r=>r.imovel_id===home.id&&r.status==='bloqueado'&&r.data_inicio<range.end&&r.data_fim>range.start):false;
 const editor=range?canManage?'<section class="panel cal-editor"><h2>Período selecionado</h2><p>'+(holidayPack?'<b>'+safe(holidayPack.name)+'</b> · ':'')+'<b>'+date(range.start)+' → '+date(range.end)+'</b> · '+nights+' diária'+(nights===1?'':'s')+(exactPack?' · Pacote completo de '+brlFormat(exactPack.valor)+' ('+brlFormat(Number(exactPack.valor)/Math.max(1,stayNights(exactPack.data_inicio,exactPack.data_fim)))+' por noite)':'')+'</p><label>Valor (R$)<input id="cal-price-input" type="text" inputmode="decimal" autocomplete="off" placeholder="Informe o valor da diária ou do pacote" value="'+(exactPack?brlFormat(exactPack.valor):uniformRate?brlFormat(uniformRate):'')+'"></label><div class="actions"><button type="button" class="btn primary" data-cal-save-price>Salvar preço do período</button><button type="button" class="btn secondary" data-cal-block>Bloquear datas</button><button type="button" class="btn secondary" data-cal-unblock '+(hasBlock?'':'disabled')+'>Liberar datas</button><button type="button" class="btn secondary" data-cal-clear>Limpar seleção</button></div><p class="field-help">Primeiro toque é o check-in, segundo é o checkout: diárias são a diferença entre os dois (25/03 → 28/03 são 3 diárias); a marcação vai do check-in até o checkout, os dois inclusive. Ao salvar, escolha Pacote (valor total do período) ou Diária (valor de cada noite). Feriado já vem agrupado em pacote: tocar num dia seleciona o pacote todo, tocar de novo deixa selecionar avulso.</p></section>':'<section class="panel cal-editor"><h2>Período selecionado</h2><p><b>'+date(range.start)+' → '+date(range.end)+'</b> · '+nights+' diária'+(nights===1?'':'s')+(exactPack?' · Pacote completo: '+brlFormat(exactPack.valor):'')+(holidayPack?' · '+safe(holidayPack.name):'')+'</p></section>':canManage&&cal.selStart?'<section class="panel cal-editor"><h2>Check-in selecionado</h2><p><b>'+date(cal.selStart)+'</b> · toque no dia do checkout para fechar o período.</p><div class="actions"><button type="button" class="btn secondary" data-cal-clear>Limpar seleção</button></div></section>':'<p class="field-help">Toque nos dias para consultar os pacotes e períodos. Diárias são calculadas entre check-in e checkout; o checkout não é uma diária.</p>';
 const periods=state.reservations.filter(r=>r.imovel_id===home.id).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
 const listHtml=periods.length?periods.map(r=>'<div class="reservation-row"><div><b>'+date(r.data_inicio)+' → '+date(r.data_fim)+'</b> · '+stayNights(r.data_inicio,r.data_fim)+' diária'+(stayNights(r.data_inicio,r.data_fim)===1?'':'s')+'<small><span class="reservation-status '+safe(r.status)+'">'+safe(calStatusLabel[r.status]||r.status)+'</span>'+(canManage&&r.cliente_nome?' · '+safe(r.cliente_nome):'')+'</small>'+(canManage&&r.observacao?'<small>'+safe(r.observacao)+'</small>':'')+'</div>'+(canManage?'<div class="reservation-row-actions"><button type="button" data-cal-edit-period="'+home.id+'">Editar</button><button type="button" class="danger-text" data-cal-del-period="'+r.id+'">Excluir</button></div>':'')+'</div>').join(''):'<p class="field-help">Nenhum período registrado para este imóvel.</p>';
 return '<div class="heading"><div><small class="kicker">GESTÃO COMERCIAL</small><h1>Preços e datas</h1></div></div><button type="button" class="btn secondary cal-home-picker-btn" data-cal-home-picker>Selecionar imóvel</button><section class="panel cal-panel" id="cal-panel"><div class="cal-summary"><div class="cal-summary-home">'+calHomeThumbHtml(home)+'<div><b>'+safe(home.titulo)+'</b><small class="management-sub">'+safe(home.bairro||'')+' · '+(home.dormitorios||0)+' dorm. · '+(home.capacidade||0)+' hóspedes</small>'+priceFreshnessHtml(home)+'</div></div><div class="cal-base"><span>Diária-base: <strong>'+(base?brlFormat(base.valor):'Não definida')+'</strong></span>'+(canManage?'<button type="button" class="btn secondary" data-cal-edit-base="'+home.id+'">Alterar diária-base</button>':'')+'</div></div><div class="cal-month-nav"><button type="button" data-cal-prev aria-label="Mês anterior">‹</button><b>'+cal.month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})+'</b><button type="button" data-cal-next aria-label="Próximo mês">›</button></div><div class="cal-grid">'+['D','S','T','Q','Q','S','S'].map(x=>'<b>'+x+'</b>').join('')+cells.join('')+'</div><div class="reservation-legend"><span><i class="free"></i>Livre</span><span><i class="busy"></i>Reservado</span><span><i class="blocked-dot"></i>Bloqueado</span><span><i class="package"></i>Pacote</span><span><i class="holiday-dot"></i>Feriado</span><span><i class="today-dot"></i>Hoje</span><span><i class="cal-sel"></i>Início/Fim</span><span><i class="range-dot"></i>Período</span></div>'+editor+'</section><section class="panel"><h2>Períodos registrados</h2>'+listHtml+'</section>';
}
/* SELETOR DE IMÓVEL (Preços e datas): menu flutuante com apelido +
 * proprietário. Ao escolher, o card do imóvel aparece e a tela desliza
 * até o calendário. */
function openCalHomePicker(){
 const homes=sortHomesAlphabetically(state.homes.filter(h=>h.ativo!==false));
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal cal-home-picker" role="dialog" aria-modal="true" aria-labelledby="calHomePickerTitle"><div class="modal-head"><div><small class="kicker">PREÇOS E DATAS</small><h2 id="calHomePickerTitle">Selecionar imóvel</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><label class="cal-home-search-label"><span>Buscar imóvel</span><input type="search" data-cal-home-search="picker" placeholder="Digite o nome do imóvel…"></label><div class="cal-home-list cal-home-list-indexed" data-alpha-list="picker">'+(homes.length?homes.map(h=>'<button type="button" id="cal-home-picker-'+safe(h.id)+'" data-cal-home-pick="'+h.id+'" class="'+(h.id===cal.homeId?'chip-active':'')+'">'+calHomeThumbHtml(h)+'<span class="cal-home-text"><b>'+safe(h.apelido_privado||h.titulo)+'</b><small>'+safe(h.proprietario||'Proprietário não informado')+'</small>'+priceFreshnessHtml(h)+'</span></button>').join(''):'<p class="field-help">Nenhum imóvel ativo.</p>')+'</div></section>';
 document.body.append(overlay);
 const close=()=>uxClose(overlay);
 overlay.querySelector('[data-close]').onclick=close;
 overlay.onclick=e=>{if(e.target===overlay)close()};
 overlay.querySelectorAll('[data-cal-home-pick]').forEach(b=>b.onclick=()=>{cal.homeId=b.dataset.calHomePick;cal.selStart=null;cal.selEnd=null;close();page();const panel=document.querySelector('.cal-panel');if(panel)panel.scrollIntoView({behavior:'smooth',block:'start'})});
}
/* SALVAR PRECO: tres opcoes autoexplicativas — Pacote (total do periodo),
 * Diaria (valor de cada noite) ou Cancelar. Nada de confirmacao de sistema. */
function askCalPriceMode(){
 const range=calSelRange();if(!range)return;
 const input=document.querySelector('#cal-price-input'),value=input?brlNumber(input.value):NaN;
 if(!Number.isFinite(value)||value<=0){say('Informe um valor válido para o período.',true);return}
 const nights=stayNights(range.start,range.end),perNight=value/nights,totalDaily=value*nights;
 const overlay=document.createElement('div');overlay.className='backdrop';
 const holidayPack=calHolidayForRange(range.start,range.end);overlay.innerHTML='<section class="modal cal-price-choice" role="dialog" aria-modal="true" aria-labelledby="calPriceChoiceTitle"><div class="modal-head"><div><small class="kicker">PREÇOS E DATAS</small><h2 id="calPriceChoiceTitle">Salvar preço do período</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><p>'+(holidayPack?'<b>'+safe(holidayPack.name)+'</b> · ':'')+'<b>'+date(range.start)+' → '+date(range.end)+'</b> · '+nights+' diária'+(nights===1?'':'s')+' · Valor informado: <b>'+brlFormat(value)+'</b></p><div class="cal-price-choices"><button type="button" class="btn primary" data-mode="pacote">Pacote — '+brlFormat(value)+' no total ('+brlFormat(perNight)+' por noite)</button><button type="button" class="btn secondary" data-mode="diaria">Diária — '+brlFormat(value)+' por noite ('+brlFormat(totalDaily)+' no total)</button><button type="button" class="btn secondary" data-mode="cancelar">Cancelar</button></div><p class="field-help">Pacote é o valor fechado do período inteiro e fica marcado no calendário. Diária é o valor de cada noite, sem conta nenhuma.</p></section>';
 document.body.append(overlay);
 const close=()=>uxClose(overlay);
 overlay.querySelector('[data-close]').onclick=close;
 overlay.onclick=e=>{if(e.target===overlay)close()};
 overlay.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{const m=b.dataset.mode;close();if(m!=='cancelar')saveCalPrice(m)});
}
async function saveCalPrice(mode){
 const range=calSelRange();if(!range)return;
 const nights=stayNights(range.start,range.end);
 const input=document.querySelector('#cal-price-input'),value=input?brlNumber(input.value):NaN;
 if(!Number.isFinite(value)||value<=0){say('Informe um valor válido para o período.',true);return}
 const isPackage=mode==='pacote';
 const btn=document.querySelector('[data-cal-save-price]');if(btn){uxSetBusy(btn,true,'Salvando…')}
 if(!isOnline()||!sessionValid){
  /* Preço do período offline: enfileira com a base (linhas atuais
   * que se sobrepõem) para conflito servidor-vence na sincronização. */
  const holidayPack=calHolidayForRange(range.start,range.end);
  const row=isPackage
   ?{imovel_id:cal.homeId,user_id:state.user.id,tipo:'pacote',nome_periodo:holidayPack?holidayPack.name:'Pacote',data_inicio:range.start,data_fim:range.end,valor:value,noites_minimas:nights,observacao:'Pacote completo de '+nights+' diárias. Total: '+brlFormat(value)+' ('+brlFormat(value/nights)+' por noite).'}
   :{imovel_id:cal.homeId,user_id:state.user.id,tipo:'diaria',nome_periodo:'Tarifa do período',data_inicio:range.start,data_fim:range.end,valor:value,noites_minimas:1,observacao:'Definida no calendário de preços e datas como valor por diária.'};
  const baseRows=state.prices.filter(r=>r.imovel_id===cal.homeId&&['diaria','pacote'].includes(r.tipo)&&r.data_inicio&&r.data_fim&&r.data_inicio<range.end&&r.data_fim>range.start&&!String(r.id).startsWith('offline-'));
  await enqueueCalPrice(cal.homeId,row,baseRows);
  state.prices=state.prices.filter(r=>!(r.imovel_id===cal.homeId&&['diaria','pacote'].includes(r.tipo)&&r.data_inicio&&r.data_fim&&r.data_inicio<range.end&&r.data_fim>range.start));
  state.prices.push({...row,id:'offline-calprice-'+cal.homeId+':'+range.start+':'+range.end});
  cal.selStart=null;cal.selEnd=null;
  await snapshotNow();await updatePendingCount();shell();
  say('Preço guardado (offline — sincroniza quando a conexão voltar).');
  return;
 }
 const del=await db.from('mare_precos_imovel').delete().eq('imovel_id',cal.homeId).in('tipo',['diaria','pacote']).not('data_inicio','is',null).lt('data_inicio',range.end).gt('data_fim',range.start);
 if(del.error){say('Não foi possível atualizar o preço: '+del.error.message,true);if(btn){uxSetBusy(btn,false);btn.textContent='Salvar preço do período'}return}
 let rows=[];
 if(isPackage){
  // O pacote e UMA linha so (tipo='pacote', valor total): e um bloco de
  // locacao, nao diarias avulsas. O calendario identifica os dias dele
  // e tocar num dia do pacote seleciona o pacote inteiro.
  const holidayPack=calHolidayForRange(range.start,range.end);rows=[{imovel_id:cal.homeId,user_id:state.user.id,tipo:'pacote',nome_periodo:holidayPack?holidayPack.name:'Pacote',data_inicio:range.start,data_fim:range.end,valor:value,noites_minimas:nights,observacao:'Pacote completo de '+nights+' diárias. Total: '+brlFormat(value)+' ('+brlFormat(value/nights)+' por noite).'}];
 }else{
  rows=[{imovel_id:cal.homeId,user_id:state.user.id,tipo:'diaria',nome_periodo:'Tarifa do período',data_inicio:range.start,data_fim:range.end,valor:value,noites_minimas:1,observacao:'Definida no calendário de preços e datas como valor por diária.'}];
 }
 const ins=await db.from('mare_precos_imovel').insert(rows).select();
 if(btn){uxSetBusy(btn,false);btn.textContent='Salvar preço do período'}
 if(ins.error){say('Não foi possível salvar o preço: '+ins.error.message,true);return}
 await stampPricesDatesUpdated(cal.homeId);cal.selStart=null;cal.selEnd=null;await load();say(isPackage?'Pacote de '+nights+' diárias salvo: '+brlFormat(value)+' no total.':'Preço por diária atualizado para o período.');
}
async function setCalBlock(block){
 const range=calSelRange();if(!range)return;
 if(!isOnline()||!sessionValid){
  const baseIds=state.reservations.filter(r=>r.imovel_id===cal.homeId&&r.data_inicio<range.end&&r.data_fim>range.start&&!String(r.id).startsWith('offline-')).map(r=>r.id);
  await enqueueCalBlock(cal.homeId,range.start,range.end,block,baseIds);
  if(block){
   if(!state.reservations.some(r=>r.imovel_id===cal.homeId&&r.status==='bloqueado'&&r.data_inicio===range.start&&r.data_fim===range.end))
    state.reservations.push({id:'offline-block-'+cal.homeId+':'+range.start+':'+range.end,imovel_id:cal.homeId,user_id:state.user.id,data_inicio:range.start,data_fim:range.end,status:'bloqueado'});
  }else{
   state.reservations=state.reservations.filter(r=>!(r.imovel_id===cal.homeId&&r.status==='bloqueado'&&r.data_inicio<range.end&&r.data_fim>range.start));
  }
  cal.selStart=null;cal.selEnd=null;
  await snapshotNow();await updatePendingCount();shell();
  say((block?'Período bloqueado':'Bloqueios removidos')+' (offline — sincroniza quando a conexão voltar).');
  return;
 }
 if(block){
  const {error}=await db.from('mare_reservas').insert({imovel_id:cal.homeId,user_id:state.user.id,data_inicio:range.start,data_fim:range.end,status:'bloqueado'}).select().single();
  if(error){say(error.message.includes('sobrepõe')?error.message:'Não foi possível bloquear: '+error.message,true);return}
  say('Período bloqueado.');
 }else{
  const {error}=await db.from('mare_reservas').delete().eq('imovel_id',cal.homeId).eq('status','bloqueado').lt('data_inicio',range.end).gt('data_fim',range.start);
  if(error){say('Não foi possível liberar: '+error.message,true);return}
  say('Bloqueios removidos do período.');
 }
 await stampPricesDatesUpdated(cal.homeId);cal.selStart=null;cal.selEnd=null;await load();
}

function openBrokerPhotoCropper(file,onConfirm,onCancel=()=>{}){
 const objectUrl=URL.createObjectURL(file),backdrop=document.createElement('div');
 backdrop.className='crop-backdrop';
 backdrop.innerHTML='<section class="broker-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="broker-crop-title"><h2 id="broker-crop-title">Ajuste sua foto</h2><p>Arraste a imagem para posicionar e use o controle para aproximar.</p><canvas class="broker-crop-canvas" width="640" height="640"></canvas><label class="broker-crop-zoom">Zoom<input id="broker-crop-zoom" type="range" min="1" max="3" step="0.01" value="1"></label><div class="broker-crop-actions"><button type="button" class="btn secondary" data-crop-close>Cancelar</button><button type="button" class="btn primary" data-crop-confirm>Usar esta foto</button></div></section>';
 document.body.append(backdrop);
 const canvas=backdrop.querySelector('canvas'),ctx=canvas.getContext('2d'),zoomInput=backdrop.querySelector('#broker-crop-zoom'),img=new Image();
 let zoom=1,offsetX=0,offsetY=0,drag=null,closed=false;
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 const draw=()=>{
  if(!img.naturalWidth)return;
  const base=Math.max(canvas.width/img.naturalWidth,canvas.height/img.naturalHeight),scale=base*zoom,w=img.naturalWidth*scale,h=img.naturalHeight*scale;
  const limitX=Math.max(0,(w-canvas.width)/2),limitY=Math.max(0,(h-canvas.height)/2);
  offsetX=clamp(offsetX,-limitX,limitX);offsetY=clamp(offsetY,-limitY,limitY);
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,(canvas.width-w)/2+offsetX,(canvas.height-h)/2+offsetY,w,h);
 };
 const close=cancelled=>{if(closed)return;closed=true;URL.revokeObjectURL(objectUrl);uxClose(backdrop,()=>{if(cancelled)onCancel()})};
 img.onload=draw;img.onerror=()=>{say('Não foi possível abrir esta imagem.',true);close(true)};img.src=objectUrl;
 zoomInput.oninput=()=>{zoom=Number(zoomInput.value)||1;draw()};
 canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,ox:offsetX,oy:offsetY};canvas.setPointerCapture(e.pointerId)};
 canvas.onpointermove=e=>{if(!drag)return;const rect=canvas.getBoundingClientRect();offsetX=drag.ox+(e.clientX-drag.x)*(canvas.width/rect.width);offsetY=drag.oy+(e.clientY-drag.y)*(canvas.height/rect.height);draw()};
 canvas.onpointerup=()=>{drag=null};canvas.onpointercancel=()=>{drag=null};
 backdrop.querySelector('[data-crop-close]').onclick=()=>close(true);
 backdrop.querySelector('[data-crop-confirm]').onclick=()=>canvas.toBlob(blob=>{if(!blob){say('Não foi possível preparar a foto.',true);return}close(false);onConfirm(new File([blob],'foto-perfil.jpg',{type:'image/jpeg'}))},'image/jpeg',.9);
}

function brokerProfilePage(){
 if(state.brokerProfileLoading)return '<div class="heading"><div><small class="kicker">SUA CONTA</small><h1>Meu perfil</h1></div></div><section class="panel broker-profile-panel" aria-busy="true" aria-label="Carregando seu perfil"><div class="skeleton-profile"><div class="skeleton skeleton-avatar"></div><div class="skeleton skeleton-line skeleton-line-wide"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-field"></div><div class="skeleton skeleton-field"></div></div></section>';
 const p=state.brokerProfile||{},meta=state.user?.user_metadata||{},minimum=p.access_level==='minimo';
 const avatarSrc=state._brokerPhotoPreviewURL||p.photo_url;
 const avatar=avatarSrc?'<img class="broker-profile-preview" src="'+safe(avatarSrc)+'" alt="Foto do perfil" loading="eager" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span class="broker-profile-placeholder" hidden>'+safe(initials(state.user))+'</span>':'<span class="broker-profile-placeholder">'+safe(initials(state.user))+'</span>';
 const docUrl=safeHttpUrl(p.creci_document_url);
 const pendingDoc=state._brokerDocFile||null;
 const docPreviewUrl=pendingDoc?state._brokerDocPreviewURL:docUrl;
 const docIsPdf=pendingDoc?/pdf/i.test(pendingDoc.type)||/\.pdf$/i.test(pendingDoc.name):/\.pdf($|\?)/i.test(docUrl||'');
 const docPreview=docPreviewUrl?'<div class="broker-doc-preview" data-broker-doc-preview>'+(docIsPdf?'<iframe src="'+safe(docPreviewUrl)+'#toolbar=0&navpanes=0" title="Prévia do documento CRECI"></iframe>':'<img src="'+safe(docPreviewUrl)+'" alt="Prévia do documento CRECI" loading="lazy" decoding="async">')+'<small>'+(pendingDoc?safe(pendingDoc.name)+' · '+(pendingDoc.size/1048576).toFixed(2).replace('.',',')+' MB — toque em Salvar perfil para enviar':'Documento cadastrado ✓')+'</small></div>':'<div class="broker-doc-preview broker-doc-preview-empty" data-broker-doc-preview><span>📄</span><small>Nenhum documento ainda</small></div>';
 const docStatus=docUrl&&!pendingDoc?'<a class="broker-document-current" href="'+safe(docUrl)+'" target="_blank" rel="noopener noreferrer">Abrir documento cadastrado ↗</a>':'';
 const whatsappField=minimum?'':'<label>WhatsApp para reservas<input name="whatsapp" type="tel" inputmode="tel" maxlength="24" value="'+safe(p.whatsapp||'')+'" placeholder="(12) 98888-8888" required></label>';
 const instagramFields=minimum?'':'<label>Instagram (@ do corretor)<input name="instagram_handle" maxlength="60" value="'+safe(p.instagram_handle||'')+'" placeholder="Ex.: andrebronca.imoveis"></label><label>Link do Instagram<input name="instagram_url" type="url" maxlength="300" value="'+safe(p.instagram_url||'')+'" placeholder="https://instagram.com/seuusuario"></label>';
 const documentFields=minimum?'':'<div class="broker-doc-field"><span class="broker-doc-label">Documento profissional CRECI</span><div class="broker-doc-row"><button type="button" class="btn secondary" id="broker-doc-btn">'+(docUrl?'Substituir documento':'Enviar documento (PDF)')+'</button><span class="broker-doc-name" id="broker-doc-name">'+(pendingDoc?safe(pendingDoc.name):docUrl?'Documento cadastrado ✓':'Nenhum documento enviado ainda')+'</span></div><input id="broker-creci-document" name="creci_document" type="file" accept="application/pdf,.pdf,image/jpeg,image/png,image/webp" class="visually-hidden-file" tabindex="-1" aria-hidden="true"><small class="field-help">PDF, JPG, PNG ou WebP, até 5 MB.</small>'+docPreview+'</div>'+docStatus+(docUrl?'<label class="broker-remove-document"><input type="checkbox" name="remove_creci_document"> Remover documento cadastrado</label>':'');
 return '<div class="heading"><div><small class="kicker">SUA CONTA</small><h1>Meu perfil</h1></div></div>'+
 '<section class="panel broker-profile-panel"><form id="broker-profile-form" class="form">'+
 '<div class="broker-profile-photo-wrap"><button type="button" class="broker-profile-avatar-btn" id="broker-photo-btn" aria-label="Editar foto de perfil"><span class="broker-profile-avatar" data-broker-photo-preview>'+avatar+'</span><span class="broker-photo-camera" aria-hidden="true"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg><b>+</b></span></button><small class="field-help">JPG, PNG ou WebP, até 5 MB.</small></div>'+
 '<label>Nome público<input name="display_name" maxlength="100" value="'+safe(p.display_name||meta.full_name||meta.name||'')+'" required></label>'+
 '<label>CRECI<input name="creci" maxlength="30" value="'+safe(p.creci||'')+'" placeholder="Ex.: 327982-F"></label>'+
 whatsappField+instagramFields+
 '<input id="broker-profile-photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" class="visually-hidden-file" tabindex="-1" aria-hidden="true">'+
 documentFields+
 '<button class="btn primary" type="submit">Salvar perfil</button></form></section>';
}
function brokerProfileDefaults(){
 const meta=state.user?.user_metadata||{},email=String(state.user?.email||'').toLowerCase();
 const raw=String(meta.full_name||meta.name||email.split('@')[0]||'Corretor').trim();
 if(email==='ericabronca@gmail.com')return {display_name:'Érica Bronca',whatsapp:'5512981235534',creci:'199167-F',photo_url:null,creci_document_url:null,is_active:true,access_level:'maximo',can_view_owner_data:true};
 if(['andrebronca@gmail.com','andrebronca60@gmail.com'].includes(email))return {display_name:'André Bronca',whatsapp:'5512988806488',creci:'327982-F',photo_url:null,creci_document_url:null,is_active:true,access_level:'maximo',can_view_owner_data:true};
 return {display_name:raw,whatsapp:'',creci:'',photo_url:null,creci_document_url:null,is_active:true,access_level:'maximo',can_view_owner_data:true};
}
async function syncAndreProfile(){
 const email=String(state.user?.email||'').toLowerCase();
 if(!['andrebronca@gmail.com','andrebronca60@gmail.com'].includes(email))return null;
 try{
  const session=await db.auth.getSession(),token=session.data.session?.access_token;
  if(!token)return null;
  const response=await fetch('/api/team-users?action=sync-andre-profile',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:'{}'});
  const result=await response.json().catch(()=>({}));
  return response.ok?result.profile||null:null;
 }catch{return null}
}
async function openBrokerProfile(){
  if(!isOnline()){state.page='perfil';page();say('Sem internet — mostrando seu perfil salvo neste aparelho. Salvar perfil, foto ou documento precisa de conexão.',true);return;}
  state.page='perfil';state.brokerProfileLoading=true;page();uxProgressStart();
  try{
   let {data,error}=await db.from('mare_broker_profiles').select('display_name,whatsapp,creci,photo_url,creci_document_url,instagram_handle,instagram_url,is_active,access_level,can_view_owner_data').eq('user_id',state.user.id).maybeSingle();
   if(error&&/instagram/i.test(error.message||'')){const retry=await db.from('mare_broker_profiles').select('display_name,whatsapp,creci,photo_url,creci_document_url,is_active,access_level,can_view_owner_data').eq('user_id',state.user.id).maybeSingle();data=retry.data;error=retry.error}
   if(error)throw error;
   const defaults=brokerProfileDefaults();
   state.brokerProfile={...defaults,...(data||{})};
   const synced=await syncAndreProfile();
   if(synced)state.brokerProfile={...state.brokerProfile,...synced,photo_url:synced.photo_url||state.brokerProfile.photo_url||null};
   for(const key of ['display_name','whatsapp','creci','photo_url','creci_document_url'])if(!state.brokerProfile[key])state.brokerProfile[key]=defaults[key];
   const metaIg=state.user?.user_metadata||{};
   if(!state.brokerProfile.instagram_handle&&metaIg.instagram_handle)state.brokerProfile.instagram_handle=metaIg.instagram_handle;
   if(!state.brokerProfile.instagram_url&&metaIg.instagram_url)state.brokerProfile.instagram_url=metaIg.instagram_url;
   refreshProfileNavAvatar();
  }catch(error){
   say(/mare_broker_profiles|schema cache|does not exist/i.test(error.message||'')?'O perfil individual ainda precisa da migration no Supabase.':'Não foi possível carregar seu perfil: '+error.message,true);
   state.brokerProfile=state.brokerProfile||brokerProfileDefaults();
  }
  state.brokerProfileLoading=false;uxProgressStop();page();
}

const scrollMemory={};
let scrollMemoryTick=false;
window.addEventListener('scroll',()=>{if(scrollMemoryTick)return;scrollMemoryTick=true;requestAnimationFrame(()=>{scrollMemoryTick=false;if(state.user&&document.querySelector('#content')&&!document.querySelector('.backdrop,.crop-backdrop,.room-backdrop'))scrollMemory[state.page]=window.scrollY})},{passive:true});

function page(){uxCloseCardMenus();const c=document.querySelector('#content');if(!c)return;
 if(isMinimumBroker()&&!['imoveis','precos-datas','perfil'].includes(state.page))state.page='imoveis';
 if(brokerAccessLevel()==='intermediario'&&!['imoveis','precos-datas','perfil'].includes(state.page))state.page='imoveis';
 if(!canViewCalendar()&&state.page==='precos-datas')state.page='imoveis';
 if(!canViewOwnerData()&&state.page==='proprietarios')state.page='imoveis';
 if(!isAdmin()&&state.page==='equipe')state.page='imoveis';
 if(brokerAccessLevel()!=='maximo'&&['revisar','importar'].includes(state.page))state.page='imoveis';const hadSkeletonBefore=!!c.querySelector('[data-skel]');const keepScroll=state._lastPage===state.page,scrollY=keepScroll?window.scrollY:(scrollMemory[state.page]||0);const draft=state.filterDraft;
if(state.page==='precos'||state.page==='disponibilidade')state.page='precos-datas';
if(state.page==='perfil')c.innerHTML=settingsSectionPage();
if(state.page==='precos-datas')c.innerHTML=pricesAndDatesPage();
else if(state.page==='sensivel'&&isAdmin())c.innerHTML=sensitivePage();
else if(state.page==='acessos'){c.innerHTML=analyticsPage();if(analyticsState.refreshOnEnter){analyticsState.refreshOnEnter=false;loadAnalytics(true);}else if(!analyticsState.loaded&&!analyticsState.loading&&!analyticsState.error)loadAnalytics();}
else if(state.page==='imoveis'){if(state.loadError&&!state.homes.length){c.innerHTML=loadErrorHtml()}else if(state.loading&&!state.homes.length){c.innerHTML=loadingHtml()}else c.innerHTML=`<div class="heading imoveis-heading"><div><small class="kicker">CATÁLOGO</small><h1>Imóveis</h1></div></div><div class="toolbar"><div class="search-box"><input id="search" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" aria-label="Buscar imóveis" placeholder="Buscar por nome, apelido ou bairro…" value="${safe(state.searchDraft)}"><button type="button" class="search-go" id="apply-search-lupa" aria-label="Aplicar filtros"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/></svg></button></div><div class="view-switch" aria-label="Modo de visualização"><button type="button" data-view-mode="list" class="${state.viewMode==='list'?'active':''}" aria-pressed="${state.viewMode==='list'}">☷ Lista</button><button type="button" data-view-mode="grid" class="${state.viewMode==='grid'?'active':''}" aria-pressed="${state.viewMode==='grid'}">▦ Grade</button></div></div><div class="status-filter" role="group" aria-label="Filtrar por situação"><button type="button" data-status-filter="todos" aria-pressed="${state.statusFilter==='todos'}">Todos</button><button type="button" data-status-filter="disponivel" aria-pressed="${state.statusFilter==='disponivel'}">Disponíveis</button><button type="button" data-status-filter="reservado" aria-pressed="${state.statusFilter==='reservado'}">Reservados</button><button type="button" data-status-filter="arquivado" aria-pressed="${state.statusFilter==='arquivado'}">Arquivados</button></div><details class="rental-filter-panel" ${state.filterPanelOpen?'open':''}><summary><span>⌕ Filtros de hospedagem</span><small>Combine localização, capacidade, quartos e comodidades</small></summary><div class="filter-panel-head"><b>Filtros</b><button type="button" class="link-btn" id="clear-filters">Limpar filtros</button></div><div class="rental-filter-grid"><label>Check-in<input type="date" data-filter="startDate" value="${safe(draft.startDate)}"></label><label>Check-out<input type="date" data-filter="endDate" value="${safe(draft.endDate)}"></label><label>Hóspedes<select data-filter="guests"><option value="">Qualquer</option>${[2,4,6,8,10,12,15,20].map(n=>'<option value="'+n+'" '+(draft.guests===String(n)?'selected':'')+'>'+n+'+ hóspedes</option>').join('')}</select></label><label>Dormitórios<select data-filter="bedrooms"><option value="">Qualquer</option>${[1,2,3,4,5,6].map(n=>'<option value="'+n+'" '+(draft.bedrooms===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><label>Suítes<select data-filter="suites"><option value="">Qualquer</option>${[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(draft.suites===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><label>Banheiros<select data-filter="bathrooms"><option value="">Qualquer</option>${[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(draft.bathrooms===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><div class="distance-chips"><span>Distância da praia</span><div role="group" aria-label="Distância da praia">${[['','Qualquer'],['0','Pé na areia'],['100','Até 100 m'],['300','Até 300 m'],['1000','Até 1 km']].map(([v,l])=>'<button type="button" data-distance-chip="'+v+'" aria-pressed="'+String(draft.distance===v)+'" class="'+(draft.distance===v?'chip-active':'')+'">'+l+'</button>').join('')}</div></div><div class="price-filter-block"><div class="price-filter-title"><b>Orçamento total da hospedagem</b><small>O valor total considera a diária de cada dia no período escolhido.</small></div><label>Faixa de preço<select data-price-range>${[['','Qualquer valor'],['-5000','Até R$ 5.000'],['5000-10000','R$ 5.000 a R$ 10.000'],['10000-25000','R$ 10.000 a R$ 25.000'],['25000-50000','R$ 25.000 a R$ 50.000'],['50000-','Acima de R$ 50.000']].map(([v,l])=>'<option value="'+v+'" '+(priceRangeKey(draft.minPrice,draft.maxPrice)===v?'selected':'')+'>'+l+'</option>').join('')}</select></label><p class="filter-price-note">Sem datas, o valor não esconde nenhum imóvel.</p></div><label>Bairro / região<select data-filter="bairro"><option value="">Todos os bairros</option>${[...new Set(state.homes.map(p=>String(p.bairro||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(v=>'<option value="'+safe(v)+'" '+(draft.bairro===v?'selected':'')+'>'+safe(v)+'</option>').join('')}</select></label><label>Tipo de imóvel<select data-filter="type"><option value="">Todos os tipos</option>${['Casa','Apartamento','Cobertura','Condomínio','Flat','Chalé'].map(v=>'<option '+(draft.type===v?'selected':'')+'>'+v+'</option>').join('')}</select></label></div><div class="filter-amenities"><b>O que não pode faltar?</b><div>${['Piscina','Piscina privativa','Ar-condicionado','Wi-Fi','Churrasqueira','Área gourmet','Pé na areia','Vista para o mar','Serviço de praia','Pet friendly','Vaga de garagem','Cozinha equipada','Máquina de lavar','Varanda','Sala de jogos','Berço infantil','Jacuzzi','Condomínio fechado'].map(v=>'<label><input type="checkbox" data-filter-amenity="'+safe(v)+'" '+(draft.amenities.includes(v)?'checked':'')+'> '+safe(v)+'</label>').join('')}</div></div><div class="filter-footer"><span>${draft.amenities.length+(draft.guests?1:0)+(draft.bedrooms?1:0)+(draft.suites?1:0)+(draft.bathrooms?1:0)+(draft.distance!==''?1:0)+(draft.type?1:0)+(draft.startDate?1:0)+(draft.endDate?1:0)+(draft.priceType?1:0)+((draft.minPrice!==''||draft.maxPrice!=='')?1:0)} critérios ativos</span><button type="button" class="btn primary" id="apply-search-panel">Aplicar filtros</button></div></details>${homeSortBarHtml()}${cards(state.homes.filter(p=>{
 const d=p.detalhes||{},f=state.filters,amenities=homeAmenitySet(p);
 const haystack=[p.titulo,p.apelido_privado,p.bairro,p.cidade,p.proprietario,p.descricao,JSON.stringify(d),...(Array.isArray(p.comodidades)?p.comodidades:[]),...(Array.isArray(p.camas)?p.camas:[])].join(' ');
 const matchesText=!state.query||normalizeSearchText(haystack).includes(normalizeSearchText(state.query));
 const numericMatch=(actual,minimum)=>minimum===''||Number(actual??0)>=Number(minimum);
 const locationMatch=!f.bairro||normalizeSearchText(p.bairro)===normalizeSearchText(f.bairro);
 const typeMatch=!f.type||normalizeSearchText(d.tipo_imovel)===normalizeSearchText(f.type);
 const distanceMatch=f.distance===''||p.distancia_praia===null||p.distancia_praia===undefined||(f.distance==='0'?Number(p.distancia_praia)===0:Number(p.distancia_praia)<=Number(f.distance));
 const amenitiesMatch=f.amenities.every(item=>amenities.has(normalizeSearchText(item)));
 const st=isMinimumBroker()?null:homeStatus(p);
 const statusMatch=state.statusFilter==='todos'?p.ativo!==false:state.statusFilter==='arquivado'?p.ativo===false:(st?st.key===state.statusFilter:true);
 return matchesText&&numericMatch(p.capacidade,f.guests)&&numericMatch(p.dormitorios,f.bedrooms)&&numericMatch(p.suites,f.suites)&&numericMatch(d.banheiros??p.banheiros,f.bathrooms)&&locationMatch&&typeMatch&&distanceMatch&&amenitiesMatch&&priceMatches(p,f)&&statusMatch;
}).sort(distanceSort))}${isAdmin()?'<button type="button" class="fab fab-new" data-new-home aria-label="Novo imóvel">＋</button>':''}<button type="button" class="fab fab-filters" id="open-filters" aria-label="Abrir filtros"><span class="fab-filters-glyphs" aria-hidden="true"><span class="glyph-search">⌕</span><span class="glyph-close">×</span></span><span class="fab-filters-label">Filtros</span></button>`;}
if(state.page==='ofertas')c.innerHTML=`<div class="heading"><div><small class="kicker">ATENDIMENTO AO CLIENTE</small><h1>Monte uma oferta.</h1><p>Informe as datas, selecione imóveis e gere uma mensagem pronta para revisar e copiar.</p></div></div><div class="two-col"><section class="panel"><h2>O que o cliente procura?</h2><form id="offer" class="form"><label>Nome do cliente (opcional)</label><input name="cliente" placeholder="Nome do cliente"><div class="row"><div><label>Entrada</label><input name="inicio" type="date" required></div><div><label>Saída</label><input name="fim" type="date" required></div></div><label>Quantidade de hóspedes</label><input name="hospedes" type="number" min="1" value="2" required><label>Escolha os imóveis</label><div class="choices">${state.homes.filter(p=>p.ativo!==false).map(p=>`<label class="choice"><input type="checkbox" name="home" value="${p.id}"><span><b>${safe(p.titulo)}</b><small>${p.capacidade||0} hóspedes</small></span></label>`).join('')}</div><button class="btn primary full">Gerar mensagem →</button></form></section><section class="panel"><small class="kicker">PRÉVIA DA MENSAGEM</small><h2>Pronta para revisar.</h2><textarea id="message" rows="17" placeholder="Sua mensagem aparecerá aqui…" readonly>${safe(state.message)}</textarea><button id="copy" class="btn secondary full" ${state.message?'':'disabled'}>Copiar mensagem</button><button id="save-offer" class="btn primary full" disabled>Salvar oferta</button></section></div>`;
if(state.page==='importar')c.innerHTML=`<div class="heading"><div><small class="kicker">IMPORTAÇÃO DE ANÚNCIOS</small><h1>Traga os dados para cá.</h1><p>Cole o texto do anúncio ou informe um link. Você revisa tudo antes de cadastrar.</p></div></div><div class="two-col"><section class="panel"><h2>Origem do anúncio</h2><div class="tabs"><button data-mode="url" class="${state.mode==='url'?'selected':''}">Link do anúncio</button><button data-mode="texto" class="${state.mode==='texto'?'selected':''}">Colar texto (alternativa)</button></div><form id="import" class="form">${state.mode==='url'?'<label>Link do anúncio</label><input name="url" type="url" placeholder="Cole um link do TemporadaLivre, CasaTemporada ou Airbnb" required><p class="field-help">Compatível com TemporadaLivre, CasaTemporada e Airbnb. O BancoImob tentará buscar título, descrição, características e fotos automaticamente.</p>':'<label>Texto do anúncio</label><textarea name="texto" rows="10" placeholder="Cole aqui o título, descrição e informações do anúncio que você copiou do site."></textarea><p class="field-help">Use esta alternativa apenas se o site bloquear a leitura automática do link.</p>'}<button class="btn primary full">Preparar prévia →</button></form></section><section class="panel"><small class="kicker">REVISÃO</small><h2>Confira antes de salvar.</h2><div id="draft">Ainda não há dados para revisar.</div></section></div><div class="notice"><b>Importação responsável</b><p>O leitor tenta buscar título e descrição do anúncio. Se o site bloquear a leitura, use “Colar texto”. Revise os dados antes de cadastrar.</p></div>`;
if(state.page==='proprietarios')c.innerHTML=ownersPage();
if(state.page==='revisar')c.innerHTML=reviewPage();
if(state.page==='equipe'&&isAdmin())c.innerHTML='<div class="heading"><div><small class="kicker">GESTÃO DE ACESSOS</small><h1>Equipe</h1></div></div><section class="panel team-panel"><h2>Adicionar corretor</h2><form id="team-create" class="form"><div><label>Nome</label><input name="name" placeholder="Nome da pessoa" required></div><div><label>E-mail</label><input name="email" type="email" placeholder="pessoa@email.com" required></div><div><label>Senha inicial</label><input name="password" type="password" minlength="10" placeholder="Mínimo de 10 caracteres" required></div><label>Nível de acesso<select name="access_level"><option value="minimo" selected>• Mínimo</option><option value="intermediario">•• Intermediário</option><option value="maximo">••• Máximo</option></select></label><label class="team-owner-data-toggle"><input name="can_view_owner_data" type="checkbox"> Pode ver dados do proprietário</label><details class="team-home-access" open><summary>Anúncios autorizados</summary>${teamHomeChoicesHtml([])}</details><button class="btn primary">Adicionar à equipe</button></form></section><section class="panel team-panel"><h2>Pessoas da equipe</h2><div id="team-list"><div class="skeleton-list" aria-busy="true" aria-label="Carregando equipe"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></div></div></section>';
wire();window.scrollTo(0,scrollY);if(hadSkeletonBefore&&!c.querySelector('[data-skel]')){c.classList.remove('skel-crossfade');void c.offsetWidth;c.classList.add('skel-crossfade')}if(!keepScroll&&state._lastPage){c.classList.remove('ux-page-enter');void c.offsetWidth;c.classList.add('ux-page-enter')}state._lastPage=state.page;}
/* Campos principais que faltam num imóvel (critério da Revisão rápida).
 * Suítes = 0 + já revisado (há registro em mare_review_dismissals) =
 * sem suítes, OK — não é dado faltando. Nunca revisado é sinalizado. */
function reviewMissing(p,dismissed){
 const d=p.detalhes||{},media=state.photos.filter(x=>x.imovel_id===p.id);
 const missing=[];if(!p.proprietario)missing.push('Proprietário');if(!p.capacidade)missing.push('Hóspedes');if(!p.dormitorios)missing.push('Dormitórios');if(!p.suites&&!(p.suites===0&&dismissed.has(p.id)))missing.push('Suítes');if(p.distancia_praia==null)missing.push('Distância do mar');if(!p.descricao)missing.push('Descrição');if(!media.length)missing.push('Fotos');if(!d.banheiros)missing.push('Banheiros');if(!d.tipo_imovel)missing.push('Tipo de imóvel');
 return missing;
}
/* Dispensado continua fora da fila enquanto o cadastro não for
 * atualizado DEPOIS da dispensa (comparação tolerante a precisão de
 * timestamp e a updated_at nulo — igualdade exata fazia imóvel
 * dispensado voltar). */
function reviewDismissedCurrent(p,dismissed){
 if(!dismissed.has(p.id))return false;
 const u=new Date(p.updated_at).getTime(),d=new Date(dismissed.get(p.id)).getTime();
 if(Number.isNaN(u))return true;
 if(Number.isNaN(d))return false;
 return u<=d;
}
function reviewPage(){
 if(state.loading&&!state.homes.length)return '<div class="heading review-heading"><div><small class="kicker">REVISÃO RÁPIDA</small><h1>Revise seus imóveis</h1></div></div>'+skeletonHtml('Carregando revisão rápida','review',1);
 const dismissed=new Map(state.reviewDismissals.map(x=>[x.imovel_id,x.dismissed_updated_at]));
 /* Só imóvel INCOMPLETO entra na fila: imóvel 100% cadastrado não
  * aparece (antes a fila era todo imóvel ativo nunca dispensado, e
  * qualquer updated_at novo re-enfileirava até os completos). */
 const queue=state.homes.filter(p=>p.ativo!==false&&reviewMissing(p,dismissed).length&&!reviewDismissedCurrent(p,dismissed));
 if(!queue.length)return '<div class="heading"><div><small class="kicker">REVISÃO RÁPIDA</small><h1>Fila zerada</h1><p>Não há imóveis incompletos pendentes. Imóvel 100% cadastrado não entra na fila.</p></div></div><section class="review-empty">Tudo em dia. <span>Só volta para cá imóvel incompleto que for atualizado depois de dispensado.</span></section>';
 const p=queue[0],photos=state.photos.filter(x=>x.imovel_id===p.id&&!mediaIsVideo(x)).sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0)),videos=state.photos.filter(x=>x.imovel_id===p.id&&mediaIsYouTube(x));
 const d=p.detalhes||{},amenities=Array.isArray(p.comodidades)?p.comodidades:[];
 const missing=reviewMissing(p,dismissed);
 const gallery=photos.length?'<div class="review-gallery-track">'+photos.map((x,i)=>'<img src="'+safe(x.url)+'" alt="Foto '+(i+1)+'" loading="'+(i===0?'eager':'lazy')+'" decoding="async">').join('')+'</div>':videos.length?'<div class="review-gallery-track">'+videos.map(v=>{const poster=mediaPosterUrl(v);return poster?'<span class="review-video-thumb"><img src="'+safe(poster)+'" alt="Capa do vídeo do imóvel" loading="lazy" decoding="async"><span class="video-play">▶</span></span>':'<div class="review-no-photo">▶ Vídeo do imóvel</div>'}).join('')+'</div>':'<div class="review-no-photo">Sem fotos cadastradas</div>';
 const pencilSvg='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',trashSvg='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>';
 return '<div class="heading review-heading"><div><small class="kicker">REVISÃO RÁPIDA · '+queue.length+' NA FILA</small><h1>Revise seus imóveis</h1></div><span class="review-counter">'+queue.length+' restantes</span></div><div class="review-swipe-wrap"><div class="review-swipe-bg review-swipe-bg-dismiss" aria-hidden="true">'+trashSvg+'<span>Dispensar</span></div>'+(isAdmin()?'<div class="review-swipe-bg review-swipe-bg-edit" aria-hidden="true">'+pencilSvg+'<span>Editar</span></div>':'<div class="review-swipe-bg review-swipe-bg-dismiss-right" aria-hidden="true">'+trashSvg+'<span>Dispensar</span></div>')+'<article class="review-card" data-review-swipe="'+p.id+'"><div class="review-gallery-wrap">'+gallery+'<span class="review-photo-count">'+photos.length+' fotos'+(videos.length?' · '+videos.length+(videos.length===1?' vídeo':' vídeos'):'')+'</span></div><div class="review-card-content"><div class="review-title-row"><div><small class="kicker">'+safe(p.bairro||'Bairro não informado')+'</small><h2>'+safe(p.titulo||'Imóvel sem título')+'</h2><p class="review-private">'+safe(p.apelido_privado||'Sem apelido privado')+'</p></div><span class="review-capacity">♙ '+(p.capacidade||'—')+' hóspedes</span></div><div class="review-facts"><span>'+ (p.dormitorios??'—')+' dormitórios</span><span>'+ (p.suites??'—')+' suítes</span><span>'+ (d.banheiros||'—')+' banheiros</span><span>'+ (d.vagas||'—')+' vagas</span><span>'+ (d.area_m2?d.area_m2+' m²':'Área não informada')+'</span><span>'+(p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m do mar':'Distância não informada')+'</span></div><div class="review-owner"><b>Proprietário:</b> '+safe(p.proprietario||'Não informado')+'</div><div class="review-amenities">'+amenities.map(x=>'<span>'+safe(x)+'</span>').join('')+'</div>'+(p.descricao?'<p class="review-description">'+safe(p.descricao)+'</p>':'')+'<div class="review-missing"><b>Informações que faltam</b><div>'+(missing.length?missing.map(x=>'<span>'+safe(x)+'</span>').join(''):'<span class="complete">Cadastro preenchido nos campos principais</span>')+'</div></div><div class="review-actions"><button class="btn secondary" data-review-dismiss="'+p.id+'">↶ Dispensar</button>'+(isAdmin()?'<button class="btn primary" data-review-edit="'+p.id+'">Revisar / editar</button>':'')+'</div><small class="review-hint">Dispensar não exclui o imóvel. Ele só volta à fila se continuar incompleto e o cadastro for atualizado.</small></div></article></div>';
}
function dismissReview(id){
 const p=state.homes.find(x=>x.id===id);if(!p)return;
 db.from('mare_review_dismissals').upsert({user_id:state.user.id,imovel_id:id,dismissed_updated_at:p.updated_at},{onConflict:'user_id,imovel_id'}).then(({error})=>{if(error){say('Não foi possível dispensar: '+error.message,true);return}state.reviewDismissals=state.reviewDismissals.filter(x=>x.imovel_id!==id);state.reviewDismissals.push({imovel_id:id,dismissed_updated_at:p.updated_at});page();sayUndo('Imóvel dispensado da revisão.',async()=>{const r=await db.from('mare_review_dismissals').delete().eq('user_id',state.user.id).eq('imovel_id',id);if(r.error){say('Não foi possível desfazer: '+r.error.message,true);return}state.reviewDismissals=state.reviewDismissals.filter(x=>x.imovel_id!==id);page();say('Dispensa desfeita. O imóvel voltou para a fila.');});});
}
async function teamApi(method,body){
 const session=await db.auth.getSession(),token=session.data.session?.access_token;
 if(!token)throw new Error('Sua sessão expirou. Entre novamente.');
 const response=await fetch('/api/team-users',{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},...(body?{body:JSON.stringify(body)}:{})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok)throw new Error(result.error||'Não foi possível concluir a operação.');
 return result;
}
async function uploadAdminTeamFile(userId,file,kind){
 const extensions={'image/jpeg':'jpg','image/png':'png','image/webp':'webp','application/pdf':'pdf'},ext=extensions[file.type];
 if(!ext)throw new Error('Formato de arquivo não permitido.');
 const signed=await teamApi('PATCH',{action:'upload-token',userId,kind,contentType:file.type,extension:ext});
 const upload=await db.storage.from('broker-profiles').uploadToSignedUrl(signed.path,signed.token,file,{contentType:file.type});
 if(upload.error)throw upload.error;
 return db.storage.from('broker-profiles').getPublicUrl(signed.path).data.publicUrl;
}
function teamHomeChoicesHtml(selectedIds = []) {
  const selected = new Set(Array.isArray(selectedIds) ? selectedIds : []);
  const homes = (state.homes || []).filter(home => home && home.id && home.ativo !== false);
  if (!homes.length) return '<p class="field-help">Nenhum anúncio ativo disponível.</p>';
  return '<button type="button" class="team-home-select-all" data-select-all-home-access>Selecionar todos os anúncios</button><div class="team-home-choices">' + homes.map(home => {
    const label = home.apelido_privado || home.titulo || 'Imóvel';
    return '<label class="team-home-choice"><input type="checkbox" name="allowed_home_ids" value="' + safe(home.id) + '"' + (selected.has(home.id) ? ' checked' : '') + '><span>' + safe(label) + '</span></label>';
  }).join('') + '</div>';
}
function openTeamEditModal(user){
 if(!isAdmin()||!user||user.role==='Administrador')return;
 const p=user.profile||{},name=p.display_name||user.name||'';
 const photoHtml=p.photo_url?'<img class="team-edit-avatar" src="'+safe(p.photo_url)+'" alt="" loading="lazy" decoding="async">':'<span class="team-edit-avatar team-edit-avatar-empty">'+safe(String(name||'?').trim().charAt(0).toUpperCase())+'</span>';
 const overlay=document.createElement('div');overlay.className='backdrop';overlay.id='team-edit-modal';
 overlay.innerHTML='<section class="modal team-edit-modal" role="dialog" aria-modal="true" aria-labelledby="team-edit-title"><header class="modal-head"><div><small class="kicker">GESTÃO DA EQUIPE</small><h2 id="team-edit-title">Editar corretor</h2><p>'+safe(user.email)+'</p></div><button type="button" class="icon-btn" data-team-modal-close data-close aria-label="Fechar">×</button></header><form id="team-edit-form" class="form"><div class="team-edit-photo" data-team-photo-preview>'+photoHtml+'</div><label>Foto do corretor<input name="photo" id="team-edit-photo" type="file" accept="image/jpeg,image/png,image/webp"><small class="field-help">JPG, PNG ou WebP, até 5 MB. O recorte será confirmado antes de enviar.</small></label><label>Nome público<input name="name" maxlength="100" value="'+safe(name)+'" required></label><label>WhatsApp<input name="whatsapp" type="tel" inputmode="tel" maxlength="24" value="'+safe(p.whatsapp||'')+'"></label><label>CRECI<input name="creci" maxlength="30" value="'+safe(p.creci||'')+'"></label><label>Nível de acesso<select name="access_level"><option value="minimo" '+((p.access_level||'maximo')==='minimo'?'selected':'')+'>• Mínimo</option><option value="intermediario" '+(p.access_level==='intermediario'?'selected':'')+'>•• Intermediário</option><option value="maximo" '+((p.access_level||'maximo')==='maximo'?'selected':'')+'>••• Máximo</option></select></label><label class="team-owner-data-toggle"><input name="can_view_owner_data" type="checkbox" '+(p.can_view_owner_data!==false?'checked':'')+'> Pode ver dados do proprietário</label><details class="team-home-access" open><summary>Anúncios autorizados</summary>'+teamHomeChoicesHtml(p.allowed_home_ids||[])+'</details><label>Documento profissional CRECI<input name="document" type="file" accept="application/pdf,image/jpeg,image/png,image/webp"><small class="field-help">'+(p.creci_document_url?'<a href="'+safe(safeHttpUrl(p.creci_document_url))+'" target="_blank" rel="noopener noreferrer">Abrir documento atual ↗</a> · ':'')+'PDF, JPG, PNG ou WebP, até 5 MB.</small></label><label>Nova senha (opcional)<input name="password" type="password" minlength="10" maxlength="128" autocomplete="new-password" placeholder="Deixe em branco para manter a atual"><small class="field-help">Mínimo de 10 caracteres.</small></label><label class="team-active-toggle"><input name="active" type="checkbox" '+(user.active!==false?'checked':'')+'> Conta ativa — permite entrar no BancoImob</label><div class="team-edit-actions"><button type="button" class="btn secondary" data-team-modal-close data-close>Cancelar</button><button type="submit" class="btn primary">Salvar alterações</button></div><p class="field-help" id="team-edit-feedback">Desativar a conta não exclui o perfil, os imóveis nem o histórico de acessos.</p></form></section>';
 document.body.append(overlay);
 let croppedPhoto=null,previewUrl='';
 const form=overlay.querySelector('#team-edit-form'),photoInput=overlay.querySelector('#team-edit-photo'),docInput=form.elements.document,preview=overlay.querySelector('[data-team-photo-preview]');
 const close=()=>{uxClose(overlay,()=>{if(previewUrl)URL.revokeObjectURL(previewUrl)})};
 overlay.querySelectorAll('[data-team-modal-close]').forEach(button=>button.onclick=close);
 overlay.onclick=e=>{if(e.target===overlay)close()};
 photoInput.onchange=()=>{
  const file=photoInput.files?.[0];if(!file)return;
  if(!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>5*1024*1024){say('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.',true);photoInput.value='';return}
  openBrokerPhotoCropper(file,cropped=>{
   croppedPhoto=cropped;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=URL.createObjectURL(cropped);
   preview.innerHTML='<img class="team-edit-avatar" src="'+safe(previewUrl)+'" alt="Prévia da foto" loading="lazy" decoding="async">';
  },()=>{croppedPhoto=null;photoInput.value=''});
 };
 docInput.onchange=()=>{const file=docInput.files?.[0];if(file&&(!/^(application\/pdf|image\/(jpeg|png|webp))$/i.test(file.type)||file.size>5*1024*1024)){say('O documento deve ser PDF, JPG, PNG ou WebP de até 5 MB.',true);docInput.value=''}};
 form.onsubmit=async e=>{
  e.preventDefault();const data=new FormData(form),button=form.querySelector('button[type="submit"]'),feedback=form.querySelector('#team-edit-feedback');
  const display_name=String(data.get('name')||'').trim(),whatsapp=String(data.get('whatsapp')||'').replace(/\D/g,'').slice(0,15),creci=String(data.get('creci')||'').trim().slice(0,30),password=String(data.get('password')||''),accessLevel=String(data.get('access_level')||'maximo'),canViewOwnerData=data.get('can_view_owner_data')==='on',allowedHomeIds=data.getAll('allowed_home_ids').map(String);
  if(!display_name){say('Informe o nome público.',true);return}
  if(whatsapp&&(whatsapp.length<10||whatsapp.length>15)){say('Informe um WhatsApp válido com DDD.',true);return}
  if(password&&password.length<10){say('A nova senha precisa ter pelo menos 10 caracteres.',true);return}
  uxSetBusy(button,true,'Salvando…');feedback.textContent='Atualizando dados e arquivos…';uxUploadProgress(e.target,'Enviando arquivos do corretor…');
  try{
   let photo_url=p.photo_url||null,creci_document_url=p.creci_document_url||null;
   if(croppedPhoto)photo_url=await uploadAdminTeamFile(user.id,croppedPhoto,'photo');
   const documentFile=docInput.files?.[0];if(documentFile)creci_document_url=await uploadAdminTeamFile(user.id,documentFile,'document');
   await teamApi('PATCH',{action:'update',userId:user.id,name:display_name,whatsapp,creci,photo_url,creci_document_url,password,active:data.get('active')==='on',accessLevel,canViewOwnerData,allowedHomeIds});
   say('Dados do corretor atualizados.');close();loadTeam();
  }catch(error){feedback.textContent=error.message;say(error.message,true)}
  finally{uxUploadDone(form);if(button.isConnected){uxSetBusy(button,false)}}
 };
}
function loadTeam(){
 const host=document.querySelector('#team-list');if(!host)return;
 teamApi('GET').then(j=>{
  const users=(j.users||[]).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  const initialsFor=name=>String(name||'?').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase()||'?';
  const render=()=>{
   const input=host.querySelector('#team-search'),query=String(input?.value||'').trim().toLocaleLowerCase('pt-BR');
   const foldTeam=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');const filtered=users.filter(u=>foldTeam([u.name,u.email,u.role,u.profile?.display_name,u.profile?.whatsapp].join(' ')).includes(foldTeam(query)));
   const list=host.querySelector('#team-results');
   if(list)list.innerHTML=filtered.map(u=>{
    const p=u.profile||{},name=p.display_name||u.name||u.email,photo=p.photo_url?'<img src="'+safe(p.photo_url)+'" alt="" class="team-user-photo" loading="lazy" decoding="async">':'<span class="team-user-initials">'+safe(initialsFor(name))+'</span>';
    const level=p.access_level||'maximo',ready=Boolean(p.display_name&&p.photo_url&&(level==='minimo'?p.creci:p.whatsapp)),profileLine=ready?'Perfil configurado':'Perfil pendente · '+(!p.photo_url?'foto ':'')+(!p.display_name?'nome ':'')+(!p.creci?'CRECI ':'')+(level!=='minimo'&&!p.whatsapp?'WhatsApp':'');
    const status=u.active===false?'Desativado':'Ativo';
    const actions=u.role==='Administrador'?'':'<div class="team-user-actions"><button type="button" class="btn secondary" data-team-edit="'+safe(u.id)+'">Gerenciar</button>'+(u.active===false?'':'<button type="button" class="btn secondary" data-team-enter="'+safe(u.id)+'">Entrar na conta</button>')+'<button type="button" class="btn '+(u.active===false?'primary':'secondary')+'" data-team-toggle="'+safe(u.id)+'">'+(u.active===false?'Reativar':'Desativar')+'</button><button type="button" class="btn danger-outline" data-team-delete="'+safe(u.id)+'">Excluir conta</button></div>';
    return '<article class="team-user"><span class="team-level-badge" title="Nível de acesso">'+(level==='minimo'?'•':level==='intermediario'?'••':'•••')+'</span><div class="team-user-main"><div class="team-user-person">'+photo+'<div class="team-user-person-text"><b>'+safe(name)+'</b><span>'+safe(u.email)+'</span></div></div><span class="team-user-status '+(u.active===false?'inactive':'')+'">'+status+'</span><small>'+safe(profileLine)+' · Criado em '+(u.created_at?new Date(u.created_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'data indisponível')+' · '+(u.last_sign_in_at?'Último acesso '+new Date(u.last_sign_in_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Ainda não acessou')+(p.whatsapp?' · WhatsApp '+safe(p.whatsapp):'')+(p.creci?' · CRECI '+safe(p.creci):'')+(p.creci_document_url?' · Documento CRECI cadastrado':'')+' · '+(p.access_level==='minimo'?'Mínimo':p.access_level==='intermediario'?'Intermediário':'Máximo')+' · '+((p.allowed_home_ids||[]).length)+' anúncios autorizados'+(p.can_view_owner_data?' · Proprietário liberado':'')+'</small></div>'+actions+'</article>';
   }).join('')||(query?'<div class="empty"><b>Nenhuma pessoa com “'+safe(query)+'”</b><br><br><button type="button" class="btn secondary" id="team-search-clear">Limpar busca</button></div>':'<p>Nenhuma pessoa na equipe ainda.</p>');const teamClear=list&&list.querySelector('#team-search-clear');if(teamClear)teamClear.onclick=()=>{const i=host.querySelector('#team-search');if(i){i.value='';render();i.focus()}};
   const count=host.querySelector('#team-count');if(count)count.textContent=filtered.length+' de '+users.length+' pessoas';
  };
  host.innerHTML='<input id="team-search" type="search" placeholder="Buscar por nome, e-mail ou WhatsApp…" aria-label="Buscar equipe"><p id="team-count" class="field-help"></p><div id="team-results"></div>';
  host.querySelector('#team-search').addEventListener('input',render);
  host.onclick=async e=>{
   const edit=e.target.closest('[data-team-edit]');if(edit){const user=users.find(u=>u.id===edit.dataset.teamEdit);if(user)openTeamEditModal(user);return}
   const enter=e.target.closest('[data-team-enter]');if(enter){const user=users.find(u=>u.id===enter.dataset.teamEnter);if(user)enterTeamAccount(user,enter);return}
   const del=e.target.closest('[data-team-delete]');if(del){const user=users.find(u=>u.id===del.dataset.teamDelete);if(user)deleteTeamAccount(user,del);return}
   const toggle=e.target.closest('[data-team-toggle]');if(toggle){const user=users.find(u=>u.id===toggle.dataset.teamToggle);if(!user)return;const active=user.active===false;if(!active&&!confirm('Desativar esta conta? O acesso será interrompido, mas os imóveis e o histórico serão preservados.'))return;toggle.disabled=true;try{await teamApi('PATCH',{action:'update',userId:user.id,active});say(active?'Acesso reativado.':'Acesso desativado.');loadTeam()}catch(error){say(error.message,true);toggle.disabled=false}}
  };
  render();
 }).catch(e=>{host.textContent=e.message});
}
async function runDeleteHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(button){uxSetBusy(button,true,'Excluindo…');}
 const photoRows=state.photos.filter(photo=>photo.imovel_id===id);
 const storagePaths=photoRows.map(photo=>{try{const u=new URL(photo.url);const prefix='/storage/v1/object/public/mare-imoveis/';if(!u.pathname.includes(prefix))return '';return decodeURIComponent(u.pathname.split(prefix)[1]||'')}catch{return ''}}).filter(Boolean);
 const tasks=[
  ['vínculos de ofertas',()=>db.from('mare_oferta_imoveis').delete().eq('imovel_id',id)],
  ['fotos',()=>db.from('mare_fotos_imovel').delete().eq('imovel_id',id)],

  ['imóvel',()=>db.from('mare_imoveis').delete().eq('id',id)]
 ];
 for(const [label,run] of tasks){const result=await run();if(result.error){say('Não foi possível concluir a exclusão ('+label+'): '+result.error.message,true);if(button){uxSetBusy(button,false);button.textContent='Excluir'}return}}
 if(storagePaths.length){const storage=await db.storage.from('mare-imoveis').remove(storagePaths);if(storage.error)say('Imóvel excluído, mas algumas fotos antigas podem permanecer no armazenamento.',true)}
  say('Imóvel excluído.');await load();
}
async function deleteHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(!confirm('Excluir "'+p.titulo+'"? O imóvel, suas fotos e vínculos de ofertas serão removidos. Esta ação não pode ser desfeita.'))return;
 return runDeleteHome(id,button);
}
async function toggleHomeArchive(id,ativo,button,fromUndo=false){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 const applyLocal=()=>{p.ativo=ativo;if(!ativo){state.page='imoveis';state.sensitiveHomeId=null;}shell();};
 const queueIt=async()=>{
  await enqueueArchive(p,ativo);
  applyLocal();
  snapshotNow();
  await updatePendingCount();
  if(fromUndo)say((ativo?'Arquivamento desfeito':'Desarquivamento desfeito')+' (offline — sincroniza quando a conexão voltar).');
  else sayUndo((ativo?'Imóvel desarquivado':'Imóvel arquivado')+' (offline — sincroniza quando a conexão voltar).',()=>toggleHomeArchive(id,!ativo,null,true));
 };
 if(!isOnline()||!sessionValid){await queueIt();return;}
 if(button)uxSetBusy(button,true,ativo?'Desarquivando…':'Arquivando…');
 const result=await db.from('mare_imoveis').update({ativo}).eq('id',id);
 if(result.error){
  if(isNetworkError(result.error)){await queueIt();return;}
  say('Não foi possível '+(ativo?'desarquivar':'arquivar')+': '+result.error.message,true);
  if(button){uxSetBusy(button,false);button.textContent=ativo?'Desarquivar':'Arquivar imóvel';}
  return;
 }
 if(!ativo){state.page='imoveis';state.sensitiveHomeId=null;}
 await load();
 if(fromUndo)say(ativo?'Arquivamento desfeito. O imóvel voltou para a lista.':'Desarquivamento desfeito. O imóvel foi arquivado de novo.');
 else sayUndo(ativo?'Imóvel desarquivado.':'Imóvel arquivado.',()=>toggleHomeArchive(id,!ativo,null,true));
}
async function archiveHome(id,button){return toggleHomeArchive(id,false,button);}
async function unarchiveHome(id,button){return toggleHomeArchive(id,true,button);}
/* ÁREA SENSÍVEL: aberta a partir de Excluir no menu •••. Nada é apagado aqui
 * sem passar pela confirmação da própria página. */
function sensitivePage(){
 const p=state.homes.find(x=>x.id===state.sensitiveHomeId);
 if(!p)return '<div class="heading"><div><h1>Arquivar ou excluir</h1><p>Escolha um imóvel na lista para abrir esta área.</p></div></div><button class="btn secondary" data-back-imoveis>← Voltar para Imóveis</button>';
 const media=state.photos.find(f=>f.imovel_id===p.id&&f.capa&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id&&!mediaIsVideo(f));
 const coverUrl=media?media.url:homeCoverUrl(p);
 const cover=coverUrl?'<img src="'+safe(coverUrl)+'" alt="Foto de '+safe(p.titulo)+'" loading="lazy" decoding="async">':'<span class="no-photo-label">Fotos em breve</span>';
 const st=homeStatus(p);
 return '<div class="heading"><div><h1>Arquivar ou excluir este imóvel?</h1><p>Nada foi excluído ainda. Arquivar é reversível; excluir não.</p></div></div>'
 +'<p class="breadcrumb"><button class="text-btn" type="button" data-back-imoveis>Imóveis</button> / Arquivar ou excluir</p>'
 +'<section class="panel sensitive-hero"><div class="sensitive-cover">'+cover+'</div><div><b>'+safe(p.titulo)+'</b><small class="management-sub">'+safe(p.bairro||'Localização não informada')+' · '+(p.dormitorios||0)+' dormitórios · '+(p.capacidade||0)+' hóspedes</small>'+(st?'<span class="card-status status-'+st.key+'">'+safe(st.label)+'</span>':'')+'</div></section>'
 +'<div class="sensitive-grid"><section class="panel"><h2>Arquivar imóvel</h2><p>Recomendado quando o imóvel sai da oferta por um tempo. Ele some da lista, mas fotos, preços, datas e contratos gerados são mantidos — dá para desarquivar depois.</p><button class="btn primary" data-archive-home="'+p.id+'">Arquivar imóvel</button></section>'
 +'<section class="panel"><h2>Excluir definitivamente</h2><p>Apaga o cadastro, as fotos, os preços e as datas, e quebra o link do anúncio. Não dá para desfazer.</p><button class="btn danger-outline" data-delete-home-start="'+p.id+'">Excluir definitivamente…</button><div class="delete-confirm" id="deleteConfirm" hidden><h3>Confirmar exclusão definitiva</h3><p>Excluir "'+safe(p.titulo)+'" para sempre? O cadastro, as fotos, os preços e as datas serão apagados.</p><div class="actions"><button class="btn danger" data-delete-home-confirm="'+p.id+'">Sim, excluir definitivamente</button><button class="btn secondary" data-delete-home-cancel>Voltar</button></div></div></section></div>'
 +'<button class="btn secondary" data-back-imoveis>← Voltar para Imóveis sem fazer nada</button>';
}
function readPhotoCrop(url){
 const match=String(url||'').match(/#bi-crop=([\d.]+),([\d.]+),([\d.]+)/);
 if(!match)return {zoom:1,x:50,y:50,applied:false};
 return {zoom:Math.min(3,Math.max(1,Number(match[1])||1)),x:Math.min(100,Math.max(0,Number(match[2])||50)),y:Math.min(100,Math.max(0,Number(match[3])||50)),applied:true};
}
function photoUrlWithCrop(url){return String(url||'').split('#')[0]}
function cropWasAdjusted(crop){return Boolean(crop?.applied)}
function createCroppedPhotoBlob(url,crop){
 return new Promise((resolve,reject)=>{
  const image=new Image();image.crossOrigin='anonymous';
  image.onload=()=>{
   try{
    const iw=image.naturalWidth,ih=image.naturalHeight,targetRatio=1.5,zoom=Math.min(3,Math.max(1,Number(crop?.zoom)||1));
    let sw=iw,sh=ih;if(iw/ih>targetRatio)sw=ih*targetRatio;else sh=iw/targetRatio;
    sw/=zoom;sh/=zoom;
    const sx=Math.max(0,Math.min(iw-sw,(iw-sw)*(Number(crop?.x??50)/100)));
    const sy=Math.max(0,Math.min(ih-sh,(ih-sh)*(Number(crop?.y??50)/100)));
    const canvas=document.createElement('canvas');canvas.width=1500;canvas.height=1000;
    const ctx=canvas.getContext('2d');ctx.drawImage(image,sx,sy,sw,sh,0,0,1500,1000);
    canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Não foi possível gerar a foto recortada.')),'image/jpeg',.93);
   }catch(error){reject(error)}
  };
  image.onerror=()=>reject(new Error('Não foi possível abrir a foto para aplicar o corte. Verifique se o arquivo permite edição.'));
  image.src=photoUrlWithCrop(url);
 });
}
async function uploadCroppedPhoto(sourceUrl,crop,homeId){
 const blob=await createCroppedPhotoBlob(sourceUrl,crop);
 const path=state.user.id+'/'+homeId+'/capa-recortada-'+crypto.randomUUID()+'.jpg';
 const uploaded=await db.storage.from('mare-imoveis').upload(path,blob,{contentType:'image/jpeg',upsert:false});
 if(uploaded.error)throw uploaded.error;
 return db.storage.from('mare-imoveis').getPublicUrl(path).data.publicUrl;
}
function cards(list){
 if(!list.length)return hasActiveCatalogFilters()||state.query?'<div class="empty"><b>Nenhum imóvel encontrado</b><br><span>0 resultados com '+(state.query?'“'+safe(state.query)+'” e ':'')+'esses filtros. Confira a grafia ou limpe para ver todos.</span><br><br><button class="btn secondary" id="clear-filters-empty">Limpar busca e filtros</button></div>':'<div class="empty"><b>Nenhum imóvel ainda</b><br><span>Cadastre uma casa para começar.</span>'+(isAdmin()?'<br><br><button class="btn primary" data-new-home>Cadastrar imóvel</button>':'')+'</div>';
 const ordered=sortHomes(list);
 return '<div class="cards '+(state.viewMode==='list'?'cards-list':'cards-grid')+'" data-alpha-list="homes">'+ordered.map(p=>{
  const media=state.photos.find(f=>f.imovel_id===p.id&&f.capa&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id);
  const galleryPhotos=state.photos.filter(f=>f.imovel_id===p.id&&!mediaIsVideo(f)).sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0));
  const crop=media&&!mediaIsVideo(media)?readPhotoCrop(media.url):{zoom:1,x:50,y:50};
  const homeVideo=state.photos.find(f=>f.imovel_id===p.id&&mediaIsYouTube(f));
  const videoBadge=homeVideo&&galleryPhotos.length?'<span class="card-video-badge">▶ Vídeo</span>':'';
  const videoCover=homeVideo?(mediaPosterUrl(homeVideo)?'<span class="video-cover has-poster"><img src="'+safe(mediaPosterUrl(homeVideo))+'" alt="Capa do vídeo de '+safe(p.titulo)+'" loading="lazy" decoding="async"><span class="video-play">▶</span></span>':'<span class="video-cover"><span>▶</span><b>Vídeo do imóvel</b><small>Abrir anúncio</small></span>'):'';
  const cover=galleryPhotos.length>1?'<div class="cover-gallery">'+galleryPhotos.map((g,i)=>'<img src="'+safe(g.url)+'" alt="Foto '+(i+1)+' de '+safe(p.titulo)+'" loading="lazy" decoding="async">').join('')+'</div><span class="gallery-count">'+galleryPhotos.length+' fotos</span>'+videoBadge:media&&!mediaIsVideo(media)?'<img src="'+safe(media.url)+'" alt="Foto de '+safe(p.titulo)+'" style="width:100%;height:100%;object-fit:cover;object-position:'+crop.x+'% '+crop.y+'%;transform:scale('+crop.zoom+')" loading="lazy" decoding="async">'+videoBadge:videoCover||'<span class="no-photo-label">Fotos em breve</span>';
  const location=safe(p.bairro||'Localização não informada');
  const titleLine=String(p.titulo||'Imóvel')+(p.bairro&&!String(p.titulo||'').toLowerCase().includes(String(p.bairro).toLowerCase())?' — '+location:'');
  const distance=p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m do mar':'Distância não informada';
  const description=String(p.descricao||'').trim();
  const isList=state.viewMode==='list';
  const listDescription=description?'<p class="card-description">'+safe(description.length>170?description.slice(0,167).trim()+'…':description)+'</p>':'';
  const priceQuote=homePriceSummary(p);
  const st=homeStatus(p);
  const identity=cardIdentityHtml(p,{showOwner:canViewOwnerData()});
  const listHeading='<div class="list-card-heading"><h3 class="public-open-title" role="link" tabindex="0" data-open-public="'+p.id+'">'+highlightSearch(titleLine,state.query)+'</h3></div>';
  const listFacts='<div class="facts list-card-facts">'+(p.capacidade?'Até '+p.capacidade+' pessoas':'')+(p.capacidade&&p.dormitorios?' · ':'')+(p.dormitorios?p.dormitorios+' dormitórios':'')+(p.suites?' · '+p.suites+' suítes':'')+'</div>';
   const shareButton='<button type="button" class="btn-share" data-share-public-link="'+p.id+'" aria-label="Compartilhar anúncio">'+planeIconHtml+'Compartilhar</button>';
   const menuItems=(isAdmin()?'<button type="button" role="menuitem" data-edit="'+p.id+'">Editar</button>':'')+(isAdmin()&&p.ativo===false?'<button type="button" role="menuitem" data-unarchive-home="'+p.id+'">Desarquivar</button>':'')+(isAdmin()?'<button type="button" role="menuitem" class="danger-text" data-remove-home="'+p.id+'">Excluir imóvel</button>':'')+'<button type="button" role="menuitem" data-open-public="'+p.id+'">Abrir anúncio</button>'+(canViewCalendar()?'<button type="button" role="menuitem" data-open-calendar="'+p.id+'">Calendário</button>':'')+(canViewOwnerData()&&p.proprietario?'<button type="button" role="menuitem" data-open-owner-profile="'+safe(p.proprietario)+'">Proprietário</button>':'')+(brokerAccessLevel()==='maximo'?'<button type="button" role="menuitem" data-ask-review="'+p.id+'">Pedir avaliação</button><button type="button" role="menuitem" data-pending-reviews="'+p.id+'">Avaliações pendentes'+(state.pendingReviewCounts?.[p.id]?' ('+state.pendingReviewCounts[p.id]+')':'')+'</button><button type="button" role="menuitem" data-generate-contract="'+p.id+'">Gerar contrato</button>':'');
   const moreMenu=isMinimumBroker()?'':'<span class="menu-wrap"><button type="button" class="btn-menu" data-card-menu aria-haspopup="menu" aria-expanded="false" aria-label="Mais opções">•••</button><span class="menu" role="menu">'+menuItems+'</span></span>';
   const listActions='<div class="card-foot"><div class="card-actions">'+moreMenu+shareButton+'</div></div>';
   const gridActions='<div class="card-foot"><div class="card-actions">'+shareButton+moreMenu+'</div></div>';
   const swipeActions=isMinimumBroker()?'':(canViewOwnerData()?'<button type="button" class="home-swipe-bg home-swipe-bg-owner" data-slide-owner="'+p.id+'" tabindex="-1" aria-label="Chamar proprietário no WhatsApp"><span class="swipe-ico" aria-hidden="true">✆</span> Proprietário</button>':'')+(canViewCalendar()?'<button type="button" class="home-swipe-bg home-swipe-bg-cal" data-slide-calendar="'+p.id+'" tabindex="-1" aria-label="Abrir calendário de datas do imóvel">Datas <span class="swipe-ico" aria-hidden="true">▦</span></button>':'');
   return (isMinimumBroker()?'':'<div class="home-swipe-wrap">'+swipeActions)+'<article class="home-card" id="home-card-'+safe(p.id)+'" data-home-card data-home-initial="'+homeInitial(p)+'">'+(isList?'':'<button type="button" class="card-copy-corner" data-copy-corner="'+p.id+'" aria-label="Copiar link do anúncio">'+copyIconHtml+'</button>')+'<div class="cover public-open" role="link" tabindex="0" data-open-public="'+p.id+'" aria-label="Abrir anúncio público">'+cover+'</div>'+'<div class="card-body">'+(isList?listHeading+identity+listFacts:'<h3 class="public-open-title" role="link" tabindex="0" data-open-public="'+p.id+'">'+highlightSearch(titleLine,state.query)+'</h3>'+identity+listDescription+'<div class="facts">'+location+' · '+(p.dormitorios||0)+' dormitórios'+(p.suites?' · '+p.suites+' suítes':'')+' · '+distance+'</div>'+priceQuote+(st?'<button type="button" class="card-status card-status-btn status-'+st.key+'" data-card-status="'+p.id+'" aria-label="Situação: '+safe(st.label)+'. Abrir calendário do imóvel">'+safe(st.label)+'</button>':'')+(isMinimumBroker()?'':syncLineHtml(p)))+'</div>'+(isList?listActions:gridActions)+'</article>'+(isMinimumBroker()?'':'</div>');
 }).join('')+'</div>'+(homeSortIsDefault()&&state.filters.distance===''?homeAlphaRailHtml(ordered):'');
}

/* Lista de imóveis: seleção de bloco com mouse e teclado.
 * Passar o mouse marca a linha (clarinha + lift no CSS); setas
 * sobem/descem a seleção com o mesmo destaque e Enter abre o anúncio.
 * Não interfere em campo de texto, modal ou menu aberto. */
function setupListKeyboard(){
 const rows=[...document.querySelectorAll('.cards-list [data-home-card]')];
 if(!rows.length)return;
 const select=(row,focus)=>{
  rows.forEach(r=>{r.closest('.home-swipe-wrap')?.classList.toggle('is-selected',r===row);r.tabIndex=r===row?0:-1});
  if(focus)row.focus({preventScroll:true});
 };
 rows.forEach((row,i)=>{
  row.tabIndex=i===0?0:-1;
  row.addEventListener('mouseenter',()=>select(row,false));
  row.addEventListener('focus',()=>select(row,false));
  row.addEventListener('keydown',e=>{
   if(e.target!==row)return;
   const idx=rows.indexOf(row);
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();
    const next=rows[Math.max(0,Math.min(rows.length-1,idx+(e.key==='ArrowDown'?1:-1)))];
    select(next,true);
    next.scrollIntoView({block:'nearest'});
   }else if(e.key==='Enter'){
    e.preventDefault();
    row.querySelector('[data-open-public]')?.click();
   }
  });
 });
}

async function readContractHandoffResponse(response){
 const raw=await response.text();let data=null;
 try{data=raw?JSON.parse(raw):{}}catch{
  const excerpt=raw.replace(/\s+/g,' ').slice(0,220);
  throw new Error('A API do BancoImob respondeu em formato inesperado (HTTP '+response.status+'). '+(excerpt||'Resposta vazia.'));
 }
 if(!response.ok)throw new Error(data?.error||data?.message||'A API do BancoImob retornou HTTP '+response.status+'.');
 return data;
}
/* CONTRATO: pede as datas da locação num passo rápido e elas chegam
 * pré-preenchidas no Contract Generator (via token do handoff, sem
 * gravar data como dado permanente). Dá para seguir sem datas. */
function askContractDates(imovelId,button){
 if(!requireOnline('gerar contrato'))return;
 const home=state.homes.find(h=>h.id===imovelId);
 const preIn=state.filters.startDate||'',preOut=state.filters.endDate||'';
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal contract-dates" role="dialog" aria-modal="true" aria-labelledby="contractDatesTitle"><div class="modal-head"><div><small class="kicker">GERAR CONTRATO</small><h2 id="contractDatesTitle">Quais são as datas?</h2></div><button type="button" data-cd-close aria-label="Fechar">×</button></div><p class="field-help">'+safe(home?.apelido_privado||home?.titulo||'Imóvel')+' — as datas já entram preenchidas no contrato. Você pode ajustar lá.</p><div class="contract-dates-grid"><label>Check-in<input type="date" id="cd-checkin" value="'+safe(preIn)+'"></label><label>Check-out<input type="date" id="cd-checkout" value="'+safe(preOut)+'"></label></div><p class="contract-dates-status" id="cd-status" role="status"></p><div class="actions"><button type="button" class="btn secondary" data-cd-skip>Seguir sem datas</button><button type="button" class="btn primary" data-cd-go>Gerar contrato</button></div></section>';
 document.body.append(overlay);
 const inEl=overlay.querySelector('#cd-checkin'),outEl=overlay.querySelector('#cd-checkout'),status=overlay.querySelector('#cd-status');
 const nights=()=>{const a=inEl.value,b=outEl.value;if(!a||!b)return 0;return Math.round((new Date(b+'T12:00:00')-new Date(a+'T12:00:00'))/86400000)};
 const sync=()=>{outEl.min=inEl.value||'';const n=nights();status.textContent=!inEl.value||!outEl.value?'':n>0?n+(n===1?' diária':' diárias'):'Check-out precisa ser depois do check-in.';status.className='contract-dates-status '+(n>0?'ok':'bad')};
 inEl.onchange=sync;outEl.onchange=sync;sync();
 const close=()=>uxClose(overlay);
 overlay.querySelector('[data-cd-close]').onclick=close;
 overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
 overlay.querySelector('[data-cd-skip]').onclick=()=>{close();startContractHandoff(imovelId,button,null)};
 overlay.querySelector('[data-cd-go]').onclick=()=>{
  if(!inEl.value||!outEl.value){status.textContent='Escolha check-in e check-out, ou siga sem datas.';status.className='contract-dates-status bad';return}
  if(nights()<=0){status.textContent='Check-out precisa ser depois do check-in.';status.className='contract-dates-status bad';return}
  const dates={checkin:inEl.value,checkout:outEl.value};close();startContractHandoff(imovelId,button,dates);
 };
 try{inEl.focus({preventScroll:true})}catch(e){}
}
/* CONTRATO: abre uma referência temporária e autenticada do imóvel; não transfere dados pessoais do contrato. */
async function startContractHandoff(imovelId,button,dates){
 if(!requireOnline('gerar contrato (Clicksign)'))return;
 const popup=window.open('about:blank','_blank');
 if(!popup){say('Permita abrir uma nova janela para gerar o contrato.',true);return}
 if(button){uxSetBusy(button,true,'Preparando…')}
 try{
  const session=await db.auth.getSession();
  const accessToken=session.data.session?.access_token;
  if(!accessToken)throw new Error('Sua sessão expirou. Entre novamente no BancoImob.');
  const response=await fetch('/api/contract-handoff',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+accessToken},body:JSON.stringify({action:'create',imovelId,dates:dates||undefined})});
  const result=await readContractHandoffResponse(response);
  if(!response.ok)throw new Error(result.error||'Não foi possível preparar o contrato.');
  popup.opener=null;
  popup.location.href='https://contrato-generator-bronca.vercel.app/locacao-temporada.html?handoff='+encodeURIComponent(result.token);
 }catch(error){popup.close();say(error.message||'Falha ao abrir o gerador de contratos.',true)}
 finally{if(button){uxSetBusy(button,false);button.textContent='Gerar contrato'}}
}

/* CLIQUE DIREITO (mouse): fora de campos de texto, abre menu próprio.
 * Num card de imóvel, equivale aos ••• daquele imóvel, no cursor.
 * No resto da tela, ferramentas padrão + modo escuro. Esc ou clique
 * fora fecha; setas do teclado navegam. Em input/textarea/select o
 * menu nativo continua (colar etc.). */
(function setupContextMenu(){
 let generalMenu=null;
 const closeGeneral=()=>{if(generalMenu){const gm=generalMenu;generalMenu=null;uxClose(gm)}};
 const closeCardMenus=()=>uxCloseCardMenus();
 const place=(el,x,y)=>{el.style.visibility='hidden';document.body.append(el);const r=el.getBoundingClientRect();el.style.left=Math.max(8,Math.min(x,innerWidth-r.width-8))+'px';el.style.top=Math.max(8,Math.min(y,innerHeight-r.height-8))+'px';el.style.visibility=''};
 const goPage=id=>{state.page=id;if(id==='acessos')analyticsState.refreshOnEnter=true;if(id==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}shell()};
 function openGeneral(x,y){
  closeGeneral();closeCardMenus();
  const dark=document.documentElement.dataset.theme==='dark';
  const items=[
   [dark?'☀ Modo claro':'☾ Modo escuro',()=>toggleTheme()],
   ['⌂ Imóveis',()=>goPage('imoveis')],
   ['R$ Preços e datas',()=>goPage('precos-datas')],
   ['♡ Revisão rápida',()=>goPage('revisar')],
   ...(state.page==='imoveis'?[['⌕ Filtros',()=>{const b=document.querySelector('#open-filters');if(b)b.click()}]]:[]),
   ...[['⇧ Importar anúncio',()=>goPage('importar')],['◉ Acessos aos anúncios',()=>goPage('acessos')],['♟ Proprietários',()=>goPage('proprietarios')]],...(isAdmin()?[['＋ Adicionar imóvel',()=>homeModal()],['♙ Equipe',()=>goPage('equipe')]]:[]),
   ['↻ Atualizar lista',()=>load()],
   ['ⓘ Info',()=>openAboutModal()]
  ];
  generalMenu=document.createElement('div');generalMenu.className='ctx-menu';generalMenu.setAttribute('role','menu');
  addSwipeHandle(generalMenu);bindSwipeDismiss(generalMenu,closeGeneral);
  const head=document.createElement('div');head.className='tools-group';head.textContent='Ferramentas';generalMenu.append(head);
  items.forEach(([label,fn],i)=>{
   if(i===1||i===items.length-2){const hr=document.createElement('hr');generalMenu.append(hr)}
   const b=document.createElement('button');b.type='button';b.setAttribute('role','menuitem');b.textContent=label;
   b.onclick=()=>{closeGeneral();fn()};generalMenu.append(b);
  });
  place(generalMenu,x,y);
  const first=generalMenu.querySelector('button');if(first)first.focus({preventScroll:true});
 }
 function openCardMenu(card,x,y){
  closeGeneral();
  const menu=card.querySelector('.menu');if(!menu)return;
  const btn=card.querySelector('[data-card-menu]');
  uxOpenCardMenu(menu,btn,{x,y});
  const first=menu.querySelector('button');if(first)first.focus({preventScroll:true});
 }
 document.addEventListener('contextmenu',e=>{
  const t=e.target;
  if(t.closest('input,textarea,select,[contenteditable="true"]'))return;
  if(!state.user)return;
  e.preventDefault();
  const card=t.closest('[data-home-card]');
  if(card)openCardMenu(card,e.clientX,e.clientY);else openGeneral(e.clientX,e.clientY);
 });
 document.addEventListener('click',e=>{
  if(generalMenu&&!generalMenu.contains(e.target))closeGeneral();
  const ctxMenu=document.querySelector('.menu.menu-ctx.open');if(ctxMenu&&!ctxMenu.contains(e.target))uxCloseCardMenus();
 });
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){closeGeneral();closeCardMenus();return}
  if(e.key!=='ArrowDown'&&e.key!=='ArrowUp')return;
  const open=generalMenu||document.querySelector('.menu.open');
  if(!open)return;
  const btns=[...open.querySelectorAll('button')];if(!btns.length)return;
  e.preventDefault();
  const idx=btns.indexOf(document.activeElement);
  const next=e.key==='ArrowDown'?btns[(idx+1)%btns.length]:btns[(idx<=0?btns.length:idx)-1];
  next.focus({preventScroll:true});
 });
 window.addEventListener('scroll',e=>{closeGeneral();const m=document.querySelector('.menu.open');if(m&&!(e.target instanceof Node&&m.contains(e.target)))uxCloseCardMenus()},true);
 window.addEventListener('resize',()=>{closeGeneral();closeCardMenus()});
})();
/* AVALIAÇÕES DO ANÚNCIO: "Pedir avaliação" copia o link do anúncio já
 * na âncora do formulário (#avaliar). Avaliação nova entra pendente e
 * só aparece no anúncio após aprovação aqui (corretor: imóveis dele;
 * admin: todos — conferido no servidor). */
async function reviewsApi(path,options={}){
 const session=await db.auth.getSession();
 const token=session.data.session?.access_token||'';
 const response=await fetch(path,{...options,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok){const err=new Error(data.error||'Não foi possível concluir agora.');err.status=response.status;throw err;}
 return data;
}
async function refreshPendingReviewCounts(){
 if(!state.user)return;
 try{
  const data=await reviewsApi('/api/owner-profile?action=reviews-pending');
  const counts=data.counts&&typeof data.counts==='object'?data.counts:{};
  if(Array.isArray(data.reviews)){state.pendingReviews=data.reviews;snapshotNow();}
  if(JSON.stringify(counts)!==JSON.stringify(state.pendingReviewCounts)){
   state.pendingReviewCounts=counts;
   syncProfileReviewsBadge();
   if(state.page==='imoveis')page();
  }
 }catch(e){/* sem contagem o menu continua utilizável */}
}
function syncProfileReviewsBadge(){
 const badge=document.querySelector('#profile-reviews-badge');if(!badge)return;
 const total=Object.values(state.pendingReviewCounts||{}).reduce((a,n)=>a+(Number(n)||0),0);
 badge.textContent=String(total);badge.hidden=!total;
}
/* Sem imovelId: fila de TODOS os imóveis (Ferramentas → Aprovar
 * avaliações). Com imovelId: só aquele imóvel (item do ⋯ do cartão). */
function openPendingReviews(imovelId){
 const home=imovelId?state.homes.find(x=>x.id===imovelId):null;if(imovelId&&!home)return;
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">AVALIAÇÕES PENDENTES</small><h2>'+safe(home?(home.apelido_privado||home.titulo):'Aprovar avaliações')+'</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><p class="field-help">Avaliação aprovada aparece no anúncio com estrelas. Recusada não aparece.</p><div class="pending-reviews-body"><div class="skeleton-list" aria-busy="true" aria-label="Carregando avaliações"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></div></div></section>';
 document.body.append(overlay);
 overlay.querySelector('[data-close]').onclick=()=>uxClose(overlay);
 overlay.onclick=e=>{if(e.target===overlay)uxClose(overlay)};
 const body=overlay.querySelector('.pending-reviews-body');
 const stars=nota=>{const n=Math.max(0,Math.min(5,Math.round(Number(nota)/2)));return '★★★★★'.slice(0,n)+'☆☆☆☆☆'.slice(n)};
 const render=rows=>{
  if(!rows.length){body.innerHTML='<p class="field-help">'+(imovelId?'Nenhuma avaliação pendente neste imóvel.':'Nenhuma avaliação pendente.')+' 🎉</p>';return}
  body.innerHTML=rows.map(r=>{const rh=state.homes.find(x=>x.id===r.imovel_id);return '<article class="pending-review" data-review-card="'+safe(r.id)+'" data-review-home="'+safe(r.imovel_id)+'">'+(!imovelId&&rh?'<div class="pending-review-home">'+safe(rh.apelido_privado||rh.titulo)+'</div>':'')+(r.edicao?'<div class="pending-review-edited">Edição de avaliação já aprovada — a versão atual continua no anúncio até você aprovar esta.</div>':'')+'<div class="pending-review-head"><span class="pending-review-stars" aria-hidden="true">'+stars(r.nota)+'</span><b>'+Number(r.nota)+' de 10</b><small>'+safe(r.nome||'Hóspede')+' · '+safe(new Date(r.created_at).toLocaleDateString('pt-BR'))+'</small></div>'+(r.comentario?'<p>'+safe(r.comentario)+'</p>':'<p class="field-help">Sem comentário, só a nota.</p>')+'<div class="pending-review-actions"><button type="button" class="btn primary" data-review-approve="'+safe(r.id)+'">Aprovar</button><button type="button" class="btn secondary" data-review-recuse="'+safe(r.id)+'">Recusar</button></div></article>'}).join('');
  const moderate=async(id,decision,button)=>{
   const finishLocal=async(queued)=>{
    const card=overlay.querySelector('[data-review-card="'+CSS.escape(id)+'"]');
    const cardHome=card?.dataset.reviewHome||imovelId;
    state.pendingReviews=(state.pendingReviews||[]).filter(r=>r.id!==id);
    if(card)uxClose(card);
    if(cardHome&&state.pendingReviewCounts[cardHome]>0)state.pendingReviewCounts[cardHome]--;
    syncProfileReviewsBadge();
    snapshotNow();
    if(queued)await updatePendingCount();
    setTimeout(()=>{if(!body.querySelector('[data-review-card]'))render([]);},220);
    if(state.page==='imoveis')page();
    say(queued
     ?(decision==='aprovado'?'Avaliação aprovada (offline — sincroniza quando a conexão voltar).':'Avaliação recusada (offline — sincroniza quando a conexão voltar).')
     :(decision==='aprovado'?'Avaliação aprovada — já aparece no anúncio.':'Avaliação recusada — não aparece no anúncio.'));
   };
   const queueIt=async()=>{
    const card=overlay.querySelector('[data-review-card="'+CSS.escape(id)+'"]');
    await enqueueAction({accountId:state.user.id,type:'review',targetId:id,reviewId:id,homeId:card?.dataset.reviewHome||imovelId||null,decision});
    await finishLocal(true);
   };
   if(!isOnline()){await queueIt();return;}
   uxSetBusy(button,true,decision==='aprovado'?'Aprovando…':'Recusando…');
   try{
    await reviewsApi('/api/owner-profile?action=review-moderate',{method:'POST',body:JSON.stringify({id,decision})});
    await finishLocal(false);
   }catch(e){
    if(isNetworkError(e)){await queueIt();return;}
    uxSetBusy(button,false);button.textContent=decision==='aprovado'?'Aprovar':'Recusar';say(e.message,true);
   }
  };
  body.querySelectorAll('[data-review-approve]').forEach(b=>b.onclick=()=>moderate(b.dataset.reviewApprove,'aprovado',b));
  body.querySelectorAll('[data-review-recuse]').forEach(b=>b.onclick=()=>moderate(b.dataset.reviewRecuse,'recusado',b));
 };
 const renderSaved=()=>{
   render((state.pendingReviews||[]).filter(r=>!imovelId||r.imovel_id===imovelId));
  };
 if(!isOnline()){renderSaved();return;}
 reviewsApi('/api/owner-profile?action=reviews-pending')
  .then(data=>{
   state.pendingReviewCounts=data.counts&&typeof data.counts==='object'?data.counts:{};
   if(Array.isArray(data.reviews))state.pendingReviews=data.reviews;
   syncProfileReviewsBadge();
   snapshotNow();
   renderSaved();
  })
  .catch(e=>{
   if((state.pendingReviews||[]).length){renderSaved();say('Sem conexão com o servidor — mostrando as avaliações salvas neste aparelho.',true);}
   else body.innerHTML='<p class="field-help">'+safe(e.message)+'</p>';
  });
}
/* Preço: edição exclusiva da diária-base do imóvel. */
function openPriceManager(imovelId){
 const home=state.homes.find(x=>x.id===imovelId);if(!home||!isAdmin())return;
 const current=state.prices.find(x=>x.imovel_id===imovelId&&x.tipo==='diaria'&&!x.data_inicio&&!x.data_fim&&normalizeSearchText(x.nome_periodo)==='diaria base');
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">PREÇOS DO IMÓVEL</small><h2>'+safe(home.titulo)+'</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><p class="field-help">Altere apenas a diária-base para datas comuns.</p><form id="base-price-form" class="form"><label>Diária-base<input name="valor" type="text" inputmode="decimal" autocomplete="off" placeholder="R$ 0,00" value="'+(current?brlFormat(current.valor):'')+'" required></label><button type="submit" class="btn primary">Salvar diária</button></form></section>';
 document.body.append(overlay);overlay.querySelector('[data-close]').onclick=()=>uxClose(overlay);overlay.onclick=e=>{if(e.target===overlay)uxClose(overlay)};
 const input=overlay.querySelector('[name="valor"]');input.onfocus=()=>{const n=brlNumber(input.value);input.value=input.value?String(n).replace('.',','):''};input.onblur=()=>{if(input.value.trim())input.value=brlFormat(brlNumber(input.value))};
 overlay.querySelector('#base-price-form').onsubmit=async e=>{e.preventDefault();const value=brlNumber(input.value);if(!Number.isFinite(value)||value<=0){say('Informe uma diária válida.',true);return}
  const row={imovel_id:imovelId,user_id:state.user.id,tipo:'diaria',nome_periodo:'Diária base',data_inicio:null,data_fim:null,valor:value,noites_minimas:1,observacao:'Estimativa inicial; valor revisável manualmente.'};
  const queueIt=async()=>{
   await enqueueBasePrice(home,value,current);
   if(current){const local=state.prices.find(x=>x.id===current.id);if(local)local.valor=value;}
   else state.prices.push({...row,id:'offline-base-'+imovelId});
   snapshotNow();
   await updatePendingCount();
   uxClose(overlay);page();
   say('Diária guardada (offline — sincroniza quando a conexão voltar).');
  };
  if(!isOnline()||!sessionValid){await queueIt();return;}
  const button=e.currentTarget.querySelector('button[type="submit"]');uxSetBusy(button,true,'Salvando…');
  const result=current?await db.from('mare_precos_imovel').update(row).eq('id',current.id).select().single():await db.from('mare_precos_imovel').insert(row).select().single();
  uxSetBusy(button,false);button.textContent='Salvar diária';
  if(result.error){
   if(isNetworkError(result.error)){await queueIt();return;}
   say('Não foi possível salvar: '+result.error.message,true);return;
  }
  state.prices=state.prices.filter(x=>x.id!==result.data.id);state.prices.push(result.data);await stampPricesDatesUpdated(imovelId);snapshotNow();uxClose(overlay);page();say('Diária atualizada.');
 };
}
/* CALENDÁRIO ADMINISTRATIVO: mantém reservas e bloqueios existentes. */
function openReservationCalendar(imovelId){
 const p=state.homes.find(home=>home.id===imovelId);if(!p)return;
 let month=new Date();month.setDate(1);
 let sel={start:null,end:null};
 let formState={id:'',data_inicio:'',data_fim:'',status:'reservado',cliente_nome:'',observacao:'',title:'Registrar período'};
 const overlay=document.createElement('div');overlay.className='backdrop';
 const statusLabel={bloqueado:'Bloqueado',reservado:'Reservado',confirmado:'Confirmado',concluido:'Concluído',cancelado:'Cancelado'};
 const active=['bloqueado','reservado','confirmado'];
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const captureForm=()=>{
  const f=overlay.querySelector('#reservation-form');if(!f)return;
  formState={id:f.elements.id.value||'',data_inicio:f.elements.data_inicio.value||'',data_fim:f.elements.data_fim.value||'',status:f.elements.status.value||'reservado',cliente_nome:f.elements.cliente_nome.value||'',observacao:f.elements.observacao.value||'',title:overlay.querySelector('#reservation-form-title')?.textContent||'Registrar período'};
 };
 const paintSel=()=>{
  overlay.querySelectorAll('[data-res-day]').forEach(btn=>{
   const key=btn.dataset.resDay;
   btn.classList.toggle('is-start',sel.start===key);
   btn.classList.toggle('is-end',sel.end===key);
   btn.classList.toggle('is-in-range',Boolean(sel.start&&sel.end&&key>sel.start&&key<sel.end));
   btn.setAttribute('aria-pressed',String(sel.start===key||sel.end===key));
  });
  const note=overlay.querySelector('[data-res-sel-note]');
  if(note)note.textContent=sel.start?('Período selecionado: '+isoDayLabel(sel.start)+' → '+isoDayLabel(sel.end)+(sel.end?'':' · toque no dia da saída')):'Toque num dia para selecionar o período.';
 };
 const syncFormFromSel=()=>{
  const f=overlay.querySelector('#reservation-form');
  if(f){f.elements.data_inicio.value=sel.start||'';f.elements.data_fim.value=sel.end||''}
  formState.data_inicio=sel.start||'';formState.data_fim=sel.end||'';
 };
 const render=(preserve=true)=>{
  if(preserve)captureForm();
  const rows=state.reservations.filter(r=>r.imovel_id===imovelId).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
  const year=month.getFullYear(),mo=month.getMonth(),first=new Date(year,mo,1),offset=first.getDay(),days=new Date(year,mo+1,0).getDate(),today=localTodayIso();
  const cells=Array.from({length:offset},()=>'<span class="reservation-day empty" aria-hidden="true"></span>');
  for(let day=1;day<=days;day++){
   const key=iso(new Date(year,mo,day)),rate=calDailyRate(p,key),holiday=calHolidayForDay(key);
   const hit=rows.find(r=>active.includes(r.status)&&r.data_inicio<=key&&r.data_fim>=key);
   const label=hit?(hit.status==='bloqueado'?'Bloqueado':'Reservado'):rate&&rate.type==='pacote'?'Pacote':holiday?'Feriado':'Livre';
   const cls=['reservation-day',hit?'busy '+safe(hit.status):'',rate&&rate.type==='pacote'?'package-day':'',holiday?'holiday-day':'',key===today?'is-today':'',key<today?'is-past':'',sel.start===key?'is-start':'',sel.end===key?'is-end':'',sel.start&&sel.end&&key>sel.start&&key<sel.end?'is-in-range':''].filter(Boolean).join(' ');
   cells.push('<button type="button" class="'+cls+'" data-res-day="'+key+'" aria-pressed="'+String(sel.start===key||sel.end===key)+'" aria-label="'+safe(new Date(year,mo,day).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'long'}))+' · '+label+(key===today?' · hoje':'')+(holiday?' · '+safe(holiday.name):'')+'"><b>'+day+'</b><small>'+(key===today?'hoje · ':'')+label+'</small></button>');
  }
  const packageRows=state.prices.filter(r=>r.imovel_id===imovelId&&r.tipo==='pacote'&&r.data_inicio&&r.data_fim).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
  const packageList=packageRows.length?'<section class="reservation-packages"><h3>Pacotes cadastrados</h3>'+packageRows.map(r=>'<div class="reservation-row"><div><b>'+safe(r.nome_periodo||'Pacote')+'</b><small>'+date(r.data_inicio)+' → '+date(r.data_fim)+' · '+stayNights(r.data_inicio,r.data_fim)+' diárias · Total '+brlFormat(r.valor)+' · '+brlFormat(Number(r.valor)/Math.max(1,stayNights(r.data_inicio,r.data_fim)))+'/noite</small></div></div>').join('')+'</section>':'';
  const list=rows.length?rows.map(r=>'<div class="reservation-row"><div><b>'+date(r.data_inicio)+' → '+date(r.data_fim)+'</b> · '+stayNights(r.data_inicio,r.data_fim)+' diária'+(stayNights(r.data_inicio,r.data_fim)===1?'':'s')+'<small><span class="reservation-status '+safe(r.status)+'">'+safe(statusLabel[r.status]||r.status)+'</span>'+(isAdmin()&&r.cliente_nome?' · '+safe(r.cliente_nome):'')+'</small>'+(isAdmin()&&r.observacao?'<small>'+safe(r.observacao)+'</small>':'')+'</div>'+(isAdmin()?'<div class="reservation-row-actions"><button type="button" data-res-edit="'+r.id+'">Editar</button><button type="button" class="danger-text" data-res-delete="'+r.id+'">Excluir</button></div>':'')+'</div>').join(''):'<p class="field-help">Nenhum período registrado para este imóvel.</p>';
  overlay.querySelector('.reservation-calendar-body').innerHTML='<div class="reservation-month"><button type="button" data-month-prev aria-label="Mês anterior">‹</button><b>'+month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})+'</b><button type="button" data-month-next aria-label="Próximo mês">›</button></div><div class="reservation-grid">'+['D','S','T','Q','Q','S','S'].map(x=>'<b aria-hidden="true">'+x+'</b>').join('')+cells.join('')+'</div><div class="reservation-legend"><span><i class="free"></i>Livre</span><span><i class="busy"></i>Reservado</span><span><i class="blocked-dot"></i>Bloqueado</span><span><i class="package"></i>Pacote</span><span><i class="holiday-dot"></i>Feriado</span><span><i class="today-dot"></i>Hoje</span><span><i class="cal-sel"></i>Entrada/Saída</span><span><i class="range-dot"></i>Período</span></div><p class="field-help" data-res-sel-note role="status"></p>'+packageList+'<h3>Períodos registrados</h3><div class="reservation-list">'+list+'</div>'+(isAdmin()?'<form class="reservation-form" id="reservation-form"><h3 id="reservation-form-title">'+safe(formState.title)+'</h3><input type="hidden" name="id" value="'+safe(formState.id)+'"><div class="row"><label>Entrada<input type="date" name="data_inicio" required value="'+safe(formState.data_inicio)+'"></label><label>Saída<input type="date" name="data_fim" required value="'+safe(formState.data_fim)+'"></label></div><div class="row"><label>Situação<select name="status">'+['reservado','confirmado','bloqueado','concluido','cancelado'].map(s=>'<option value="'+s+'"'+(formState.status===s?' selected':'')+'>'+(s==='bloqueado'?'Bloqueado pelo proprietário':statusLabel[s])+'</option>').join('')+'</select></label><label>Cliente (opcional)<input name="cliente_nome" maxlength="120" placeholder="Nome do locatário" value="'+safe(formState.cliente_nome)+'"></label></div><label>Observação (opcional)<input name="observacao" maxlength="500" placeholder="Ex.: sinal recebido, aguardando contrato…" value="'+safe(formState.observacao)+'"></label><div class="actions"><button type="button" class="btn secondary" data-res-reset>Limpar</button><button type="submit" class="btn primary">Salvar período</button></div></form>':'');
  overlay.querySelectorAll('[data-month-prev]').forEach(b=>b.onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);render()});
  overlay.querySelectorAll('[data-month-next]').forEach(b=>b.onclick=()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);render()});
  attachMonthSwipe(overlay.querySelector('.reservation-grid'),
   ()=>{month=new Date(month.getFullYear(),month.getMonth()-1,1);render()},
   ()=>{month=new Date(month.getFullYear(),month.getMonth()+1,1);render()});
  overlay.querySelectorAll('[data-res-day]').forEach(b=>b.onclick=()=>{sel=nextRangeSelection(sel,b.dataset.resDay);syncFormFromSel();paintSel()});
  overlay.querySelectorAll('[data-res-edit]').forEach(b=>b.onclick=()=>{const r=rows.find(x=>x.id===b.dataset.resEdit);if(!r)return;formState={id:r.id,data_inicio:r.data_inicio,data_fim:r.data_fim,status:r.status,cliente_nome:r.cliente_nome||'',observacao:r.observacao||'',title:'Editar período'};sel={start:r.data_inicio,end:r.data_fim};month=new Date(Number(r.data_inicio.slice(0,4)),Number(r.data_inicio.slice(5,7))-1,1);render(false);const f=overlay.querySelector('#reservation-form');if(f)f.scrollIntoView({behavior:'smooth',block:'center'})});
  overlay.querySelectorAll('[data-res-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('Excluir este período do calendário?'))return;const target=state.reservations.find(x=>x.id===b.dataset.resDelete);if(!isOnline()||!sessionValid){if(target)await enqueueReservation({...target},target,true);state.reservations=state.reservations.filter(x=>x.id!==b.dataset.resDelete);await snapshotNow();await updatePendingCount();render();say('Período excluído (offline — sincroniza quando a conexão voltar).');return}const {error}=await db.from('mare_reservas').delete().eq('id',b.dataset.resDelete);if(error){if(isNetworkError(error)&&target){await enqueueReservation({...target},target,true);state.reservations=state.reservations.filter(x=>x.id!==b.dataset.resDelete);await snapshotNow();await updatePendingCount();render();say('Conexão caiu — exclusão guardada offline.',true);return}say(error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==b.dataset.resDelete);await stampPricesDatesUpdated(imovelId);snapshotNow();const freshEl=overlay.querySelector('#res-freshness');if(freshEl)freshEl.innerHTML=priceFreshnessHtml(state.homes.find(x=>x.id===imovelId)||{});render();say('Período excluído.')});
  const form=overlay.querySelector('#reservation-form');
  if(form){
   ['data_inicio','data_fim'].forEach(name=>form.elements[name].addEventListener('change',()=>{
    const a=form.elements.data_inicio.value||null,b=form.elements.data_fim.value||null;
    sel={start:a,end:b&&a&&b>a?b:null};formState.data_inicio=a||'';formState.data_fim=b||'';paintSel();
   }));
   form.onsubmit=async e=>{e.preventDefault();const fd=new FormData(form),start=String(fd.get('data_inicio')),end=String(fd.get('data_fim'));if(!start||!end||end<=start){say('A saída deve ser posterior à entrada.',true);return}if(String(fd.get('status'))!=='bloqueado'&&stayNights(start,end)<calStayMinimumNights(start,end)){say('No Carnaval, a estadia mínima é de 5 diárias.',true);return}const id=String(fd.get('id')||''),row={imovel_id:imovelId,user_id:state.user.id,data_inicio:start,data_fim:end,status:String(fd.get('status')),cliente_nome:String(fd.get('cliente_nome')||'').trim()||null,observacao:String(fd.get('observacao')||'').trim()||null};const queueReservation=async()=>{const base=id?state.reservations.find(x=>x.id===id)||null:null;const fullRow={...row,id:id||crypto.randomUUID()};await enqueueReservation(fullRow,base?{...base}:null,false);state.reservations=state.reservations.filter(x=>x.id!==fullRow.id);state.reservations.push(fullRow);state.reservations.sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));await snapshotNow();await updatePendingCount();sel={start:null,end:null};formState={id:'',data_inicio:'',data_fim:'',status:'reservado',cliente_nome:'',observacao:'',title:'Registrar período'};render(false);say((id?'Período atualizado':'Período registrado')+' (offline — sincroniza quando a conexão voltar).');};if(!isOnline()||!sessionValid){await queueReservation();return}const save=form.querySelector('button[type="submit"]');uxSetBusy(save,true,'Salvando…');const result=id?await db.from('mare_reservas').update(row).eq('id',id).select().single():await db.from('mare_reservas').insert(row).select().single();save.disabled=false;save.textContent='Salvar período';if(result.error){if(isNetworkError(result.error)){await queueReservation();return}say(result.error.message.includes('sobrepõe')?result.error.message:'Não foi possível salvar o período: '+result.error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==result.data.id);state.reservations.push(result.data);state.reservations.sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));await stampPricesDatesUpdated(imovelId);const freshEl=overlay.querySelector('#res-freshness');if(freshEl)freshEl.innerHTML=priceFreshnessHtml(state.homes.find(x=>x.id===imovelId)||{});sel={start:null,end:null};formState={id:'',data_inicio:'',data_fim:'',status:'reservado',cliente_nome:'',observacao:'',title:'Registrar período'};render(false);say(id?'Período atualizado.':'Período registrado.')};
   overlay.querySelector('[data-res-reset]').onclick=()=>{sel={start:null,end:null};formState={id:'',data_inicio:'',data_fim:'',status:'reservado',cliente_nome:'',observacao:'',title:'Registrar período'};render(false)};
  }
  paintSel();
 };
 overlay.innerHTML='<section class="modal reservation-modal" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">DISPONIBILIDADE</small><h2>'+safe(p.titulo)+'</h2><p class="field-help">'+safe(p.bairro||'')+'</p><span id="res-freshness">'+priceFreshnessHtml(p)+'</span></div><button type="button" data-res-close aria-label="Fechar">×</button></div><div class="reservation-calendar-body"></div></section>';
 document.body.append(overlay);overlay.querySelector('[data-res-close]').onclick=()=>uxClose(overlay);overlay.onclick=e=>{if(e.target===overlay)uxClose(overlay)};render();
}
/* BOTÃO FLUTUANTE DE FILTROS: vira um "×" (com transição) enquanto o
 * painel está aberto; volta a "Filtros" quando fecha por qualquer caminho. */
function syncFiltersFab(){
 const btn=document.querySelector('#open-filters');if(!btn)return;
 const panel=document.querySelector('.rental-filter-panel');
 const open=panel?panel.open:state.filterPanelOpen;
 btn.classList.toggle('is-open',open);
 btn.setAttribute('aria-label',open?'Fechar filtros':'Abrir filtros');
 const label=btn.querySelector('.fab-filters-label');if(label)label.textContent=open?'Fechar':'Filtros';
}
/* EVENT BINDINGS: conecta os controles renderizados às ações da aplicação. */
function setupAlphabetRails(){
 document.querySelectorAll('[data-cal-home-search]').forEach(input=>{const list=document.querySelector('[data-alpha-list="'+input.dataset.calHomeSearch+'"]');if(!list)return;input.addEventListener('input',()=>{const q=normalizeSearchText(input.value);list.querySelectorAll('button').forEach(button=>{button.hidden=!!q&&!normalizeSearchText(button.textContent).includes(q)})})});
 const findTarget=(scope,letter)=>{if(scope==='homes')return document.querySelector('[data-alpha-list="homes"] [data-home-initial="'+letter+'"]');const home=sortHomesAlphabetically(state.homes.filter(h=>h.ativo!==false)).find(h=>homeInitial(h)===letter);return home?document.getElementById('cal-home-'+scope+'-'+home.id):null};
 document.querySelectorAll('[data-alpha-rail]').forEach(rail=>{const scope=rail.dataset.alphaRail,list=document.querySelector('[data-alpha-list="'+scope+'"]');if(!list)return;let dragging=false;
  const choose=letter=>{const target=findTarget(scope,letter);rail.querySelectorAll('[data-alpha-letter]').forEach(b=>b.classList.toggle('is-active',b.dataset.alphaLetter===letter));const preview=document.querySelector('[data-alpha-preview="'+scope+'"]');if(preview){preview.textContent=letter;preview.classList.add('show')}if(!target)return;target.scrollIntoView({behavior:'auto',block:'center'})};
  const lettersBox=rail.querySelector('.cal-alpha-letters');
  const letterAt=e=>{const r=(lettersBox||rail).getBoundingClientRect(),i=Math.max(0,Math.min(25,Math.floor((e.clientY-r.top)/r.height*26)));return ALPHABET[i]||null};
  rail.querySelectorAll('[data-alpha-letter]').forEach(b=>b.onclick=()=>choose(b.dataset.alphaLetter));
  const toggle=rail.querySelector('[data-alpha-toggle]');
  const syncToggle=()=>{if(!toggle)return;const c=rail.classList.contains('is-collapsed');toggle.textContent=c?(rail.dataset.alphaCurrent||'A–Z'):'×';toggle.setAttribute('aria-expanded',String(!c));toggle.setAttribute('aria-label',c?'Mostrar índice alfabético':'Fechar índice alfabético')};
  rail._syncAlphaToggle=syncToggle;
  const setCollapsed=c=>{rail.classList.toggle('is-collapsed',c);syncToggle();if(c){const p=document.querySelector('[data-alpha-preview="'+scope+'"]');if(p)p.classList.remove('show')}};
  if(toggle)toggle.onclick=e=>{e.stopPropagation();setCollapsed(!rail.classList.contains('is-collapsed'))};
  if(!window.__alphaOutsideBound){window.__alphaOutsideBound=true;document.addEventListener('pointerdown',e=>{document.querySelectorAll('.cal-alpha-rail:not(.is-collapsed)').forEach(r=>{if(r.contains(e.target))return;r.classList.add('is-collapsed');if(r._syncAlphaToggle)r._syncAlphaToggle();const p=document.querySelector('[data-alpha-preview="'+r.dataset.alphaRail+'"]');if(p)p.classList.remove('show')})},{passive:true})}
  rail.addEventListener('pointerdown',e=>{if(e.target.closest('[data-alpha-toggle]'))return;if(rail.classList.contains('is-collapsed'))return;if(e.pointerType==='mouse'&&e.button!==0)return;dragging=true;rail.setPointerCapture(e.pointerId);const l=letterAt(e);if(l)choose(l);e.preventDefault()});
  rail.addEventListener('pointermove',e=>{if(dragging){const l=letterAt(e);if(l)choose(l);e.preventDefault()}});
  const end=()=>{dragging=false;const p=document.querySelector('[data-alpha-preview="'+scope+'"]');if(p)setTimeout(()=>p.classList.remove('show'),350);rail.querySelectorAll('.is-active').forEach(b=>b.classList.remove('is-active'))};
  rail.addEventListener('pointerup',end);rail.addEventListener('pointercancel',end);
  const update=()=>{const items=[...list.querySelectorAll('button[data-cal-home-pick-inline],button[data-cal-home-pick],article[data-home-card]')];if(!items.length)return;const top=scope==='page'?0:list.getBoundingClientRect().top;const current=items.reduce((best,x)=>Math.abs(x.getBoundingClientRect().top-top)<Math.abs(best.getBoundingClientRect().top-top)?x:best);const initial=current.dataset.homeInitial||(current.querySelector('b')?.textContent||'').normalize('NFD').replace(/\p{M}/gu,'').charAt(0).toUpperCase();const letter=/^[A-Z]$/.test(initial)?initial:'A–Z';rail.dataset.alphaCurrent=letter;rail.querySelectorAll('[data-alpha-letter]').forEach(b=>b.classList.toggle('is-current',b.dataset.alphaLetter===initial));if(rail.classList.contains('is-collapsed'))syncToggle()};
  list.addEventListener('scroll',update,{passive:true});window.addEventListener('scroll',update,{passive:true});const modalScroller=list.closest('.modal');if(modalScroller)modalScroller.addEventListener('scroll',update,{passive:true});update();syncToggle();
 });
}
function wire(){
wireSettings();
const brokerForm=document.querySelector('#broker-profile-form');
const brokerPhotoInput=document.querySelector('#broker-profile-photo');
if(brokerPhotoInput)brokerPhotoInput.onchange=()=>{
 const file=brokerPhotoInput.files?.[0],preview=document.querySelector('[data-broker-photo-preview]');
 if(!file||!preview)return;
 if(!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>5*1024*1024){say('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.',true);brokerPhotoInput.value='';return}
 openBrokerPhotoCropper(file,cropped=>{
  state._brokerPhotoCropped=cropped;
  if(state._brokerPhotoPreviewURL)URL.revokeObjectURL(state._brokerPhotoPreviewURL);
  state._brokerPhotoPreviewURL=URL.createObjectURL(cropped);
  preview.innerHTML='<img class="broker-profile-preview" src="'+safe(state._brokerPhotoPreviewURL)+'" alt="Prévia da foto de perfil" loading="lazy" decoding="async">';
 },()=>{
  state._brokerPhotoCropped=null;brokerPhotoInput.value='';
  if(state._brokerPhotoPreviewURL){URL.revokeObjectURL(state._brokerPhotoPreviewURL);state._brokerPhotoPreviewURL=null}
  preview.innerHTML=state.brokerProfile?.photo_url?'<img class="broker-profile-preview" src="'+safe(state.brokerProfile.photo_url)+'" alt="Foto do perfil" loading="lazy" decoding="async">':'<span class="broker-profile-placeholder">'+safe(initials(state.user))+'</span>';
 });
};
const brokerPhotoBtn=document.querySelector('#broker-photo-btn');
if(brokerPhotoBtn&&brokerPhotoInput)brokerPhotoBtn.onclick=()=>brokerPhotoInput.click();
const creciDocInput=document.querySelector('#broker-creci-document');
const brokerDocBtn=document.querySelector('#broker-doc-btn');
if(brokerDocBtn&&creciDocInput)brokerDocBtn.onclick=()=>creciDocInput.click();
const brokerDocType=file=>{
 const ext=String(file?.name||'').split('.').pop().toLowerCase();
 if(file?.type==='application/pdf'||ext==='pdf')return 'application/pdf';
 if(/^image\/(jpeg|png|webp)$/i.test(file?.type||''))return file.type.toLowerCase();
 return {jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'}[ext]||'';
};
if(creciDocInput)creciDocInput.onchange=()=>{
 const file=creciDocInput.files?.[0],nameEl=document.querySelector('#broker-doc-name');
 if(!file)return;
 if(!brokerDocType(file)){say('O documento deve ser PDF, JPG, PNG ou WebP.',true);creciDocInput.value='';return}
 if(file.size>5*1024*1024){say('O documento tem '+(file.size/1048576).toFixed(1).replace('.',',')+' MB — o limite é 5 MB. Comprima o PDF e tente de novo.',true);creciDocInput.value='';return}
 state._brokerDocFile=file;
 if(state._brokerDocPreviewURL)URL.revokeObjectURL(state._brokerDocPreviewURL);
 state._brokerDocPreviewURL=URL.createObjectURL(file);
 page();
};
if(brokerForm)brokerForm.onsubmit=async e=>{
 e.preventDefault();const f=new FormData(brokerForm),button=brokerForm.querySelector('button[type="submit"]');
 const display_name=String(f.get('display_name')||'').trim().slice(0,100);
 const minimum=(state.brokerProfile?.access_level||'maximo')==='minimo';
  const whatsapp=minimum?'':String(f.get('whatsapp')||'').replace(/[^0-9]/g,'').slice(0,15);
 const creci=String(f.get('creci')||'').trim().slice(0,30);
 let instagram_handle=minimum?'':String(f.get('instagram_handle')||'').trim().replace(/^@+/,'').replace(/[^A-Za-z0-9._]/g,'').slice(0,60);
 let instagram_url=minimum?'':String(f.get('instagram_url')||'').trim().slice(0,300);
 if(instagram_url&&!/^https?:\/\//i.test(instagram_url))instagram_url='https://'+instagram_url;
 if(!instagram_handle&&instagram_url){const m=instagram_url.match(/instagram\.com\/([A-Za-z0-9._]+)/i);if(m)instagram_handle=m[1]}
 if(!instagram_url&&instagram_handle)instagram_url='https://instagram.com/'+instagram_handle;
 const photo=state._brokerPhotoCropped||(f.get('photo')?.size?f.get('photo'):null);
 const documentFile=minimum?null:(state._brokerDocFile||f.get('creci_document')),removeDocument=!minimum&&f.get('remove_creci_document')==='on';
 if(!isOnline()){say((photo?.size||documentFile?.size)?'Sem internet: salvar perfil com foto/documento precisa de conexão. Tenta de novo quando ela voltar.':'Sem internet: salvar o perfil precisa de conexão. Tenta de novo quando ela voltar.',true);return;}
 if(!display_name){say('Informe o nome que aparecerá nos anúncios.',true);return}
 if(!minimum&&(whatsapp.length<10||whatsapp.length>15)){say('Informe um WhatsApp válido com DDD.',true);return}
 if(documentFile?.size&&!brokerDocType(documentFile)){say('O documento deve ser PDF, JPG, PNG ou WebP.',true);return}
 if(documentFile?.size>5*1024*1024){say('O documento passa de 5 MB. Comprima o PDF e tente de novo.',true);return}
 uxSetBusy(button,true,'Salvando…');
 const upHost=brokerForm;
 try{
  let photo_url=state.brokerProfile?.photo_url||null;
  let creci_document_url=removeDocument?null:(state.brokerProfile?.creci_document_url||null);
  if(photo&&photo.size){
   uxUploadProgress(upHost,'Enviando foto de perfil…');
   if(!/^image\/(jpeg|png|webp)$/i.test(photo.type)||photo.size>5*1024*1024)throw new Error('Escolha uma imagem JPG, PNG ou WebP de até 5 MB.');
   const path=state.user.id+'/perfil-'+Date.now()+'.jpg';
   const upload=await db.storage.from('broker-profiles').upload(path,photo,{upsert:false,contentType:'image/jpeg',cacheControl:'3600'});
   if(upload.error)throw upload.error;
   photo_url=db.storage.from('broker-profiles').getPublicUrl(path).data.publicUrl;
  }
  if(documentFile?.size){
   uxUploadProgress(upHost,'Enviando documento CRECI…');
   const docType=brokerDocType(documentFile);
   const ext=docType==='application/pdf'?'pdf':docType==='image/png'?'png':docType==='image/webp'?'webp':'jpg';
   const path=state.user.id+'/creci-documento-'+Date.now()+'-'+Math.random().toString(36).slice(2,8)+'.'+ext;
   const upload=await db.storage.from('broker-profiles').upload(path,documentFile,{upsert:true,contentType:docType,cacheControl:'3600'});
   if(upload.error)throw new Error('O documento não subiu: '+(upload.error.message||'erro no armazenamento'));
   creci_document_url=db.storage.from('broker-profiles').getPublicUrl(path).data.publicUrl;
  }
  uxUploadProgress(upHost,'Salvando perfil…');
   const row={display_name,whatsapp,creci,photo_url,creci_document_url,instagram_handle:instagram_handle||null,instagram_url:instagram_url||null};
   const session=await db.auth.getSession();
   const response=await fetch('/api/owner-profile?action=broker-profile-update',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+(session.data.session?.access_token||'')},body:JSON.stringify(row)});
   const result=await response.json().catch(()=>({}));
   if(!response.ok)throw new Error(result.error||'Não foi possível salvar o perfil.');
   const saved={data:result.profile||row,error:null};
  state.brokerProfile={...saved.data,instagram_handle:saved.data?.instagram_handle||instagram_handle||null,instagram_url:saved.data?.instagram_url||instagram_url||null};
  if(!minimum){try{await db.auth.updateUser({data:{instagram_handle:instagram_handle||null,instagram_url:instagram_url||null}})}catch{}}
  state._brokerPhotoCropped=null;state._brokerDocFile=null;
  if(state._brokerDocPreviewURL){URL.revokeObjectURL(state._brokerDocPreviewURL);state._brokerDocPreviewURL=null}
  if(documentFile?.size&&!saved.data?.creci_document_url)throw new Error('O documento subiu, mas não ficou salvo no perfil. Tente salvar de novo.');
  const synced=await syncAndreProfile();
  if(synced)state.brokerProfile={...state.brokerProfile,...synced,photo_url:synced.photo_url||state.brokerProfile.photo_url||null};
  if(state._brokerPhotoPreviewURL){URL.revokeObjectURL(state._brokerPhotoPreviewURL);state._brokerPhotoPreviewURL=null}
  refreshProfileNavAvatar();page();say('Perfil atualizado. Os próximos anúncios já usarão esses dados.');
 }catch(error){say('Não foi possível salvar o perfil: '+(error.message||'erro desconhecido'),true)}
 finally{uxUploadDone(upHost);uxSetBusy(button,false)}
};
document.querySelectorAll('[data-analytics-broker-folder]').forEach(b=>b.onclick=()=>{analyticsState.brokerFolderId=b.dataset.analyticsBrokerFolder;analyticsState.groupId=null;analyticsState.visitorId=null;analyticsState.homeId=null;analyticsState.selecting=false;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-broker-back]').forEach(b=>b.onclick=()=>{analyticsState.brokerFolderId=null;analyticsState.visitorId=null;analyticsState.homeId=null;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-visitor]').forEach(b=>b.onclick=()=>{if(analyticsState.selecting){const id=b.dataset.analyticsVisitor;analyticsState.selected=analyticsState.selected.includes(id)?analyticsState.selected.filter(x=>x!==id):[...analyticsState.selected,id];page();return}analyticsState.visitorId=b.dataset.analyticsVisitor;analyticsState.homeId=null;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-visitor-back]').forEach(b=>b.onclick=()=>{analyticsState.visitorId=null;analyticsState.homeId=null;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-home]').forEach(b=>b.onclick=()=>{analyticsState.homeId=b.dataset.analyticsHome;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-assign-broker]').forEach(b=>b.onclick=()=>openAnalyticsBrokerAssignSheet(b.dataset.analyticsAssignBroker));document.querySelectorAll('[data-analytics-toggle-log]').forEach(b=>b.onclick=()=>{analyticsState.logOldestFirst=!analyticsState.logOldestFirst;page()});document.querySelectorAll('[data-analytics-home-back]').forEach(b=>b.onclick=()=>{analyticsState.homeId=null;page();window.scrollTo(0,0)});const analyticsRefresh=document.querySelector('#analytics-refresh');if(analyticsRefresh)analyticsRefresh.onclick=()=>{analyticsState.loaded=false;analyticsState.error='';analyticsGroupsLoad(true);loadAnalytics(true)};const analyticsMenuBtn=document.querySelector('#analytics-menu-btn');if(analyticsMenuBtn)analyticsMenuBtn.onclick=e=>{e.stopPropagation();const wrap=analyticsMenuBtn.closest('.analytics-fab-wrap');const open=wrap.classList.toggle('open');analyticsMenuBtn.setAttribute('aria-expanded',open?'true':'false')};const analyticsFabMenu=document.querySelector('.analytics-fab-menu');if(analyticsFabMenu)analyticsFabMenu.addEventListener('click',e=>e.stopPropagation());const analyticsMarkDevice=document.querySelector('#analytics-mark-device');if(analyticsMarkDevice)analyticsMarkDevice.onclick=()=>{const ownId=analyticsOwnVisitorId();if(!ownId){say('Este aparelho ainda não abriu um anúncio público, então não tem código de visitante para marcar. Abra um anúncio neste aparelho e volte aqui.',true);return}const ids=analyticsTeamIds();if(ids.includes(ownId)){analyticsSaveTeamIds(ids.filter(x=>x!==ownId));say('Este aparelho foi desmarcado da equipe.')}else{analyticsSaveTeamIds([...ids,ownId]);say('Este aparelho foi marcado como equipe.')}page()};const analyticsClearTeam=document.querySelector('#analytics-clear-team');if(analyticsClearTeam)analyticsClearTeam.onclick=()=>analyticsClear('team');const analyticsClearAll=document.querySelector('#analytics-clear-all');if(analyticsClearAll)analyticsClearAll.onclick=()=>analyticsClear('all');
const analyticsNewGroup=document.querySelector('#analytics-new-group');if(analyticsNewGroup)analyticsNewGroup.onclick=()=>openAnalyticsGroupNameSheet('Novo grupo','','Criar pasta',nome=>{const grupo=analyticsCreateGroup(nome);if(grupo)say('Pasta '+grupo.nome+' criada. Toque nos ••• de uma pessoa ou selecione várias pra jogar dentro.')});
const analyticsSelectMode=document.querySelector('#analytics-select-mode');if(analyticsSelectMode)analyticsSelectMode.onclick=()=>{analyticsState.selecting=true;analyticsState.selected=[];page()};
const analyticsSelectCancel=document.querySelector('#analytics-select-cancel');if(analyticsSelectCancel)analyticsSelectCancel.onclick=()=>{analyticsExitSelecting();page()};
const analyticsSelectAssign=document.querySelector('#analytics-select-assign');if(analyticsSelectAssign)analyticsSelectAssign.onclick=()=>openAnalyticsAssignSheet([...analyticsState.selected]);
document.querySelectorAll('[data-analytics-person-menu]').forEach(b=>b.onclick=e=>{e.stopPropagation();openAnalyticsAssignSheet([b.dataset.analyticsPersonMenu])});
document.querySelectorAll('[data-broker-message]').forEach(b=>b.onclick=async()=>{
 const session=await db.auth.getSession();const token=session.data.session?.access_token;
 if(!token){say('Entre novamente para enviar o aviso.',true);return}
 openBrokerMessage({homeId:b.dataset.brokerMessage,visitorIds:b.dataset.messageVisitors.split(','),title:analyticsHomeName(b.dataset.brokerMessage),token,onSuccess:()=>say('Aviso enviado ao anúncio.')});
});
document.querySelectorAll('[data-analytics-link-lead]').forEach(b=>b.onclick=()=>openAnalyticsLeadLinkSheet(b.dataset.analyticsLinkLead));
document.querySelectorAll('[data-analytics-assign-visitor]').forEach(b=>b.onclick=()=>openAnalyticsAssignSheet([b.dataset.analyticsAssignVisitor]));
document.querySelectorAll('[data-analytics-group]').forEach(b=>b.onclick=()=>{analyticsState.groupId=b.dataset.analyticsGroup;analyticsState.visitorId=null;analyticsState.homeId=null;analyticsExitSelecting();page();window.scrollTo(0,0)});
document.querySelectorAll('[data-analytics-group-menu]').forEach(b=>b.onclick=e=>{e.stopPropagation();openAnalyticsGroupMenuSheet(b.dataset.analyticsGroupMenu)});
document.querySelectorAll('[data-analytics-group-back]').forEach(b=>b.onclick=()=>{analyticsState.groupId=null;analyticsExitSelecting();page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-toggle-team]').forEach(b=>b.onclick=()=>{const id=b.dataset.analyticsToggleTeam;const ids=analyticsTeamIds();if(ids.includes(id)){analyticsSaveTeamIds(ids.filter(x=>x!==id));say('Visitante desmarcado da equipe.')}else{analyticsSaveTeamIds([...ids,id]);say('Visitante marcado como equipe.')}page()});document.querySelectorAll('[data-home-card]').forEach(card=>card.addEventListener('click',e=>{const target=e.target;if(target.closest&&target.closest('button,a,input,select,textarea,[role="button"],[role="link"],[data-open-public],[data-toggle-home-details],.menu,.menu-wrap'))return;const opener=card.querySelector('[data-open-public]');if(opener)openListingFromCard(card,publicListingUrl(opener.dataset.openPublic),e)}));document.querySelectorAll('[data-open-public]').forEach(el=>{const go=e=>{e?.preventDefault();openListingFromCard(el.closest('[data-home-card]')||el,publicListingUrl(el.dataset.openPublic),e)};el.onclick=go;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go(e)}}});document.querySelectorAll('[data-manage-prices]').forEach(b=>b.onclick=()=>openPriceManager(b.dataset.managePrices));document.querySelectorAll('[data-open-calendar]').forEach(b=>b.onclick=()=>openReservationCalendar(b.dataset.openCalendar));document.querySelectorAll('[data-retry-load]').forEach(b=>b.onclick=()=>load());setupAlphabetRails();document.querySelectorAll('[data-cal-home-picker]').forEach(b=>b.onclick=()=>openCalHomePicker());document.querySelectorAll('[data-cal-home-pick-inline]').forEach(b=>b.onclick=()=>{cal.homeId=b.dataset.calHomePickInline;cal.selStart=null;cal.selEnd=null;page();const panel=document.querySelector('.cal-panel');if(panel)panel.scrollIntoView({behavior:'smooth',block:'start'})});document.querySelectorAll('[data-cal-prev]').forEach(b=>b.onclick=()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()-1,1);page()});document.querySelectorAll('[data-cal-next]').forEach(b=>b.onclick=()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()+1,1);page()});document.querySelectorAll('.cal-grid').forEach(g=>attachMonthSwipe(g,()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()-1,1);page()},()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()+1,1);page()}));document.querySelectorAll('[data-cal-day]').forEach(b=>b.onclick=()=>{if(b.disabled)return;const d=b.dataset.calDay;const home=state.homes.find(h=>h.id===cal.homeId);const sel=calNextSelection(cal,d,home?calPackageForDay(home,d):null,calHolidayForDay(d));cal.selStart=sel.selStart;cal.selEnd=sel.selEnd;page()});document.querySelectorAll('[data-cal-clear]').forEach(b=>b.onclick=()=>{cal.selStart=null;cal.selEnd=null;page()});document.querySelectorAll('[data-cal-edit-base]').forEach(b=>b.onclick=()=>openPriceManager(b.dataset.calEditBase));document.querySelectorAll('[data-cal-edit-period]').forEach(b=>b.onclick=()=>openReservationCalendar(b.dataset.calEditPeriod));document.querySelectorAll('[data-cal-del-period]').forEach(b=>b.onclick=async()=>{if(!confirm('Excluir este período do calendário?'))return;const target=state.reservations.find(x=>x.id===b.dataset.calDelPeriod);if(!isOnline()||!sessionValid){if(target)await enqueueReservation({...target},target,true);state.reservations=state.reservations.filter(x=>x.id!==b.dataset.calDelPeriod);await snapshotNow();await updatePendingCount();page();say('Período excluído (offline — sincroniza quando a conexão voltar).');return}const {error}=await db.from('mare_reservas').delete().eq('id',b.dataset.calDelPeriod);if(error){say(error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==b.dataset.calDelPeriod);await stampPricesDatesUpdated(cal.homeId);snapshotNow();page();say('Período excluído.')});document.querySelectorAll('[data-cal-save-price]').forEach(b=>b.onclick=()=>askCalPriceMode());const calPriceInput=document.querySelector('#cal-price-input');if(calPriceInput)calPriceInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();askCalPriceMode()}};document.querySelectorAll('[data-cal-block]').forEach(b=>b.onclick=()=>setCalBlock(true));document.querySelectorAll('[data-cal-unblock]').forEach(b=>b.onclick=()=>setCalBlock(false));document.querySelectorAll('[data-share-public-link]').forEach(b=>b.onclick=e=>{e.stopPropagation();shareListing(b,b.dataset.sharePublicLink)});document.querySelectorAll('[data-copy-corner]').forEach(b=>b.onclick=e=>{e.stopPropagation();copyListingCorner(b)});document.querySelectorAll('[data-ask-review]').forEach(b=>b.onclick=async e=>{e.stopPropagation();const url=publicListingUrl(b.dataset.askReview)+'&avaliar=1#avaliar';if(await copyTextToClipboard(url)){uxIconSwap(b,'✓ Link copiado');say('Link de avaliação copiado! Manda pro hóspede 🙂')}else prompt('Copie o link para pedir avaliação:',url)});document.querySelectorAll('[data-pending-reviews]').forEach(b=>b.onclick=()=>openPendingReviews(b.dataset.pendingReviews));document.querySelectorAll('[data-new-home]').forEach(b=>b.onclick=()=>homeModal());document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>navigateWithMotion(b,()=>{state.page=b.dataset.goto;if(state.page==='acessos')analyticsState.refreshOnEnter=true;if(state.page==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}shell()}));document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>homeModal(state.homes.find(p=>p.id===b.dataset.edit)));document.querySelectorAll('[data-generate-contract]').forEach(b=>b.onclick=()=>askContractDates(b.dataset.generateContract,b));document.querySelectorAll('[data-delete-home]').forEach(b=>b.onclick=()=>deleteHome(b.dataset.deleteHome,b));
document.querySelectorAll('[data-toggle-home-details]').forEach(b=>b.onclick=e=>{e.stopPropagation();const card=b.closest('[data-home-card]');const details=card?.querySelector('[data-home-details]');if(!details)return;const expanded=b.getAttribute('aria-expanded')==='true';details.hidden=expanded;b.setAttribute('aria-expanded',String(!expanded));b.setAttribute('aria-label',expanded?'Mostrar detalhes do imóvel':'Ocultar detalhes do imóvel');const arrow=b.querySelector('span');if(arrow)arrow.textContent='⌄';card.classList.toggle('is-details-open',!expanded)});document.querySelectorAll('[data-card-menu]').forEach(b=>b.onclick=e=>{e.stopPropagation();const openMenu=document.querySelector('.menu.menu-portal.open');if(openMenu&&openMenu._uxAnchor===b){uxCloseCardMenus();return}const menu=b.parentElement.querySelector('.menu');if(menu)uxOpenCardMenu(menu,b)});
document.querySelectorAll('[data-remove-home]').forEach(b=>b.onclick=()=>{state.sensitiveHomeId=b.dataset.removeHome;state.page='sensivel';shell()});
document.querySelectorAll('[data-back-imoveis]').forEach(b=>b.onclick=()=>{state.page='imoveis';state.sensitiveHomeId=null;shell()});
document.querySelectorAll('[data-archive-home]').forEach(b=>b.onclick=()=>archiveHome(b.dataset.archiveHome,b));
document.querySelectorAll('[data-unarchive-home]').forEach(b=>b.onclick=()=>unarchiveHome(b.dataset.unarchiveHome,b));
document.querySelectorAll('[data-delete-home-start]').forEach(b=>b.onclick=()=>{const c=document.querySelector('#deleteConfirm');if(c)c.hidden=false;b.hidden=true});
document.querySelectorAll('[data-delete-home-cancel]').forEach(b=>b.onclick=()=>{const c=document.querySelector('#deleteConfirm');if(c)c.hidden=true;const s=document.querySelector('[data-delete-home-start]');if(s)s.hidden=false});
document.querySelectorAll('[data-delete-home-confirm]').forEach(b=>b.onclick=()=>{state.page='imoveis';state.sensitiveHomeId=null;runDeleteHome(b.dataset.deleteHomeConfirm,b)});
document.querySelectorAll('[data-view-mode]').forEach(b=>b.onclick=()=>{state.viewMode=b.dataset.viewMode;page()});setupListKeyboard();document.querySelectorAll('[data-home-sort]').forEach(b=>b.onclick=()=>{setHomeSort(b.dataset.homeSort);if(typeof biHaptic==='function')biHaptic(8);page()});
document.querySelectorAll('[data-status-filter]').forEach(b=>b.onclick=()=>{const wanted=b.dataset.statusFilter;if((wanted==='disponivel'||wanted==='reservado')&&!hasPeriod(state.filters)){openFocalCalendar({mode:'range',confirm:true,confirmLabel:'Ver '+(wanted==='disponivel'?'disponíveis':'reservados'),kicker:'SITUAÇÃO',title:'Escolha o período',subtitle:'Sem período não dá pra saber quem está '+(wanted==='disponivel'?'disponível':'reservado')+'. Escolha check-in e check-out.',startLabel:'Check-in',endLabel:'Check-out',initialStart:state.filterDraft.startDate||state.filters.startDate||null,initialEnd:state.filterDraft.endDate||state.filters.endDate||null,opener:b,onConfirm:(start,end)=>{state.filters={...state.filters,startDate:start,endDate:end};state.filterDraft={...state.filterDraft,startDate:start,endDate:end};state.statusFilter=wanted;page()}});return}state.statusFilter=wanted;page()});document.querySelectorAll('[data-card-status]').forEach(b=>b.onclick=e=>{e.stopPropagation();openReservationCalendar(b.dataset.cardStatus)});

if(!window.__bancoimobDocBound){window.__bancoimobDocBound=true;document.addEventListener('click',e=>{const master=e.target.closest?.('[data-select-all-home-access]');if(!master)return;const box=master.closest('.team-home-access');if(!box)return;const inputs=[...box.querySelectorAll('input[name="allowed_home_ids"]')];const allSelected=inputs.length>0&&inputs.every(i=>i.checked);inputs.forEach(i=>{i.checked=!allSelected});master.textContent=allSelected?'Selecionar todos os anúncios':'Limpar seleção';});const closeOverlays=()=>{const pm=document.querySelector('#profileMenu');if(pm&&!pm.hidden){pm.hidden=true;const pb=document.querySelector('#profileBtn');if(pb)pb.setAttribute('aria-expanded','false')}uxCloseCardMenus();document.querySelectorAll('.analytics-fab-wrap.open').forEach(w=>{w.classList.remove('open');const b=w.querySelector('#analytics-menu-btn');if(b)b.setAttribute('aria-expanded','false')});};document.addEventListener('click',e=>{closeOverlays()});document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;const layers=[...document.querySelectorAll('.backdrop,.crop-backdrop,.room-backdrop')],top=layers[layers.length-1];if(top){const close=top.querySelector('[data-close],[data-cd-close],[data-crop-close],[data-room-close]');if(close){e.preventDefault();close.click();return}}const openMenu=document.querySelector('.menu.menu-portal.open');const anchor=openMenu&&openMenu._uxAnchor;const pm=document.querySelector('#profileMenu');const pmOpen=pm&&!pm.hidden;closeOverlays();if(anchor&&anchor.isConnected)anchor.focus({preventScroll:true});else if(pmOpen){const pb=document.querySelector('#profileBtn');if(pb)pb.focus({preventScroll:true})}});}document.querySelectorAll('[data-review-dismiss]').forEach(b=>b.onclick=()=>dismissReview(b.dataset.reviewDismiss));document.querySelectorAll('[data-review-edit]').forEach(b=>b.onclick=()=>homeModal(state.homes.find(p=>p.id===b.dataset.reviewEdit)));const teamAdd=document.querySelector('[data-team-add]'),teamModal=document.querySelector('#teamCreateModal');if(teamAdd&&teamModal)teamAdd.onclick=()=>{teamModal.hidden=false;teamModal.querySelector('[name="name"]')?.focus()};if(teamModal){teamModal.querySelector('[data-close]')?.addEventListener('click',()=>teamModal.hidden=true);teamModal.addEventListener('click',e=>{if(e.target===teamModal)teamModal.hidden=true})}const teamForm=document.querySelector('#team-create');if(teamForm)teamForm.onsubmit=async e=>{e.preventDefault();if(!requireOnline('criar acesso de corretor'))return;const f=new FormData(teamForm),button=teamForm.querySelector('button');uxSetBusy(button,true,'Criando…');try{const session=await db.auth.getSession();const response=await fetch('/api/team-users',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.data.session.access_token},body:JSON.stringify({name:f.get('name'),email:f.get('email'),password:f.get('password'),accessLevel:f.get('access_level'),canViewOwnerData:f.get('can_view_owner_data')==='on',allowedHomeIds:f.getAll('allowed_home_ids').map(String)})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível criar o acesso.');say('Acesso de corretor criado.');teamForm.reset();if(teamModal)teamModal.hidden=true;loadTeam()}catch(error){say(error.message,true)}finally{uxSetBusy(button,false);button.textContent='Adicionar à equipe'}};if(document.querySelector('#team-list'))loadTeam();document.querySelectorAll('[data-owner-edit]').forEach(b=>b.onclick=()=>ownerProfileModal(b.dataset.ownerEdit));document.querySelectorAll('[data-open-owner-profile]').forEach(b=>b.onclick=()=>ownerProfileModal(b.dataset.openOwnerProfile));const ownerSearch=document.querySelector('#owner-search');if(ownerSearch)ownerSearch.oninput=()=>{state.ownerSearch=ownerSearch.value;const pos=ownerSearch.selectionStart;page();const again=document.querySelector('#owner-search');if(again){again.focus();again.setSelectionRange(pos,pos)}};const ownerCardNew=document.querySelector('#owner-card-new');if(ownerCardNew)ownerCardNew.onclick=()=>{const name=prompt('Nome do proprietário');if(name&&name.trim())ownerProfileModal(name.trim())};const swipe=document.querySelector('[data-review-swipe]');
if(swipe){
 /* Revisão Rápida (Quick Review) melhorada: elástico além do limiar,
  * fundo/ícone crescendo com o progresso, limiar claro com vibração,
  * flick rápido também executa, retorno com spring e movimento
  * interrompível (tocar de novo no meio cancela a ação pendente).
  * Esquerda = editar (admin) / dispensar; direita = dispensar.
  * Os botões Dispensar/Revisar continuam na tela. */
 const wrap=swipe.closest('.review-swipe-wrap'),id=swipe.dataset.reviewSwipe,admin=isAdmin();
 let sx=0,sy=0,active=false,drag=false,dx=0,startT=0,crossed=false,pending=null;
 const spring='transform .26s cubic-bezier(.22,1,.36,1)';
 const rubber=(v,w)=>{const lim=w*.55;return Math.abs(v)<=lim?v:Math.sign(v)*(lim+(Math.abs(v)-lim)*.3)};
 const resetSwipe=()=>{swipe.style.transition=spring;swipe.style.transform='';if(wrap){wrap.classList.remove('swipe-show-dismiss','swipe-show-right');wrap.style.setProperty('--swipe-p','0')}};
 swipe.addEventListener('pointerdown',e=>{
  if(pending){clearTimeout(pending);pending=null;resetSwipe()}
  if(e.target.closest('button,a,input,textarea,select,.review-gallery-wrap'))return;
  if(e.pointerType==='mouse'&&e.button!==0)return;
  sx=e.clientX;sy=e.clientY;dx=0;active=true;drag=false;crossed=false;startT=performance.now();swipe.style.transition='none';
 });
 swipe.addEventListener('pointermove',e=>{
  if(!active)return;
  const mx=e.clientX-sx,my=e.clientY-sy;
  if(!drag){if(Math.abs(my)>8&&Math.abs(my)>=Math.abs(mx)){active=false;swipe.style.transition='';return}if(Math.abs(mx)<12||Math.abs(mx)<Math.abs(my)*1.5)return;drag=true;try{swipe.setPointerCapture(e.pointerId)}catch(_){}}
  dx=mx;const w=swipe.offsetWidth||1,shown=rubber(dx,w),threshold=Math.min(120,w*.28);
  swipe.style.transform='translateX('+shown+'px) rotate('+(shown/w*2.2)+'deg)';
  if(wrap){wrap.classList.toggle('swipe-show-dismiss',shown>8);wrap.classList.toggle('swipe-show-right',shown<-8);wrap.style.setProperty('--swipe-p',String(Math.min(1,Math.abs(dx)/threshold)))}
  const nowCrossed=Math.abs(dx)>=threshold;
  if(nowCrossed&&!crossed&&navigator.vibrate)navigator.vibrate(12);
  crossed=nowCrossed;
 });
 const endSwipe=()=>{
  if(!active)return;active=false;
  if(!drag){swipe.style.transition='';return}
  const w=swipe.offsetWidth||1,threshold=Math.min(120,w*.28);
  const flick=Math.abs(dx)>44&&(performance.now()-startT)<260;
  if(Math.abs(dx)<threshold&&!flick){resetSwipe();return}
  const dir=dx<0?-1:1;
  swipe.style.transition='transform .24s cubic-bezier(.22,1,.36,1)';
  swipe.style.transform='translateX('+(dir*1.25*w)+'px) rotate('+(dir*3)+'deg)';
  pending=setTimeout(()=>{pending=null;if(dir<0){if(admin)homeModal(state.homes.find(p=>p.id===id));else dismissReview(id)}else{dismissReview(id)}resetSwipe()},240);
 };
 swipe.addEventListener('pointerup',endSwipe);
 swipe.addEventListener('pointercancel',()=>{if(!active)return;active=false;resetSwipe()});
}
/* Slide options no cartão do imóvel (igual e-mail): direita revela
 * Proprietário (WhatsApp), esquerda revela Datas/calendário; deslize curto assenta aberto
 * e a opção revelada é tocável, longo executa direto. O menu •••
 * continua com todas as ações.
 * Rolamento vertical manda: touch-action:pan-y no cartão e trava de
 * direção — movimento com componente vertical relevante aborta o
 * deslize na hora e a página rola; só horizontal claro (bem maior que
 * o vertical) vira slide. A galeria de fotos fica fora do gesto: ela
 * tem o deslize horizontal próprio e o vertical sobre ela rola a
 * página pelo encadeamento nativo.
 * Executar é chamada direta, nunca clique sintético no item do menu:
 * o clique de supressão pós-arrasto (capture no cartão) engolia o
 * b.click() programático e nada acontecia. */
document.querySelectorAll('[data-home-card]').forEach(card=>{
 const wrap=card.closest('.home-swipe-wrap');if(!wrap||card.dataset.uxSwipe)return;card.dataset.uxSwipe='1';
 let sx=0,sy=0,active=false,drag=false,dx=0,openDir=0,suppress=false;
 const spring='transform .26s cubic-bezier(.22,1,.36,1)';
 const rubber=v=>{const lim=140;return Math.abs(v)<=lim?v:Math.sign(v)*(lim+(Math.abs(v)-lim)*.32)};
 const show=v=>{card.style.transform=v?'translateX('+v+'px)':'';wrap.classList.toggle('show-owner',v>10);wrap.classList.toggle('show-cal',v<-10)};
 const settle=dir=>{openDir=dir;card.style.transition=spring;wrap.classList.toggle('is-open-owner',dir===1);wrap.classList.toggle('is-open-cal',dir===-1);show(dir*112);if(dir)document.querySelectorAll('.home-swipe-wrap.is-open-owner,.home-swipe-wrap.is-open-cal').forEach(other=>{if(other!==wrap&&other._uxSettle)other._uxSettle(0)})};
 wrap._uxSettle=settle;
 const ownerBtn=wrap.querySelector('[data-slide-owner]'),calBtn=wrap.querySelector('[data-slide-calendar]');
 const executeOwner=()=>{if(!ownerBtn)return;settle(0);callOwnerWhatsapp(state.homes.find(h=>h.id===ownerBtn.dataset.slideOwner))};
 const executeCalendar=()=>{if(!calBtn)return;settle(0);openReservationCalendar(calBtn.dataset.slideCalendar)};
 if(ownerBtn)ownerBtn.onclick=e=>{e.stopPropagation();executeOwner()};
 if(calBtn)calBtn.onclick=e=>{e.stopPropagation();executeCalendar()};
 card.addEventListener('pointerdown',e=>{
  if(e.target.closest('input,textarea,select,[contenteditable],.menu'))return;
  if(e.pointerType==='mouse'&&e.button!==0)return;
  sx=e.clientX;sy=e.clientY;dx=0;active=true;drag=false;card.style.transition='none';
 });
 card.addEventListener('pointermove',e=>{
  if(!active)return;
  const mx=e.clientX-sx,my=e.clientY-sy;
  if(!drag){
   if(Math.abs(my)>10&&Math.abs(my)>=Math.abs(mx)){active=false;card.style.transition='';return}
   if(Math.abs(mx)<10||Math.abs(mx)<Math.abs(my)*1.2)return;
   drag=true;suppress=true;card.classList.add('is-swiping');try{card.setPointerCapture(e.pointerId)}catch(_){}
  }
  dx=mx;show(rubber(openDir*112+mx));
 });
 const finish=()=>{
  if(!active)return;active=false;card.classList.remove('is-swiping');
  setTimeout(()=>{suppress=false},60);
  if(!drag){card.style.transition='';if(openDir){suppress=true;settle(0)}return}
  const total=openDir*112+dx,w=card.offsetWidth||360;
  if(total>w*.35){executeOwner();return}
  if(total<-w*.35){executeCalendar();return}
  if(total>48)settle(1);else if(total<-48)settle(-1);else settle(0);
 };
 card.addEventListener('pointerup',finish);
 card.addEventListener('pointercancel',()=>{active=false;card.classList.remove('is-swiping');setTimeout(()=>{suppress=false},60);card.style.transition=spring;show(openDir*112)});
 card.addEventListener('click',e=>{if(suppress){e.preventDefault();e.stopPropagation()}},true);
});
document.querySelectorAll('.review-gallery-track').forEach(track=>{if(track.children.length<2)return;let index=0;track._timer=setInterval(()=>{if(!track.isConnected){clearInterval(track._timer);return}index=(index+1)%track.children.length;const el=track.children[index];if(el){const left=el.offsetLeft-track.offsetLeft-(track.clientWidth-el.clientWidth)/2;track.scrollTo({left:Math.max(0,left),behavior:'smooth'})}},4200)});// Os filtros são rascunhos até o clique explícito em Pesquisar.
setupHomeAlphaRail();
const searchInput=document.querySelector('#search');
 if(searchInput&&searchInput.value&&!document.querySelector('#search-clear')){const clearBtn=document.createElement('button');clearBtn.type='button';clearBtn.className='search-clear';clearBtn.id='search-clear';clearBtn.setAttribute('aria-label','Limpar busca');clearBtn.textContent='×';searchInput.after(clearBtn);clearBtn.onclick=()=>{state.searchDraft='';state.query='';biHaptic(8);page();const again=document.querySelector('#search');if(again)again.focus()};searchInput.addEventListener('keydown',e=>{if(e.key==='Escape'&&searchInput.value){e.preventDefault();clearBtn.onclick()}})}
 const ownerSearchClear=document.querySelector('#owner-search-clear,#owner-search-clear-empty');if(ownerSearchClear)ownerSearchClear.onclick=()=>{state.ownerSearch='';biHaptic(8);page();const again=document.querySelector('#owner-search');if(again)again.focus()};
if(searchInput){let searchTimer=null;searchInput.oninput=()=>{state.searchDraft=searchInput.value;clearTimeout(searchTimer);searchTimer=setTimeout(()=>{state.query=state.searchDraft.trim();const pos=searchInput.selectionStart;page();const after=document.querySelector('#search');if(after){after.focus();try{after.setSelectionRange(pos,pos)}catch{}}},300)};searchInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();document.querySelector('#apply-search-lupa')?.click()}}}
document.querySelectorAll('[data-distance-chip]').forEach(b=>b.onclick=()=>{state.filterDraft.distance=b.dataset.distanceChip;page()});document.querySelectorAll('[data-price-range]').forEach(s=>s.onchange=()=>{const parts=s.value.split('-');state.filterDraft.minPrice=parts[0]||'';state.filterDraft.maxPrice=parts[1]||'';page()});
const openFilters=document.querySelector('#open-filters');
if(openFilters)openFilters.onclick=()=>{const panel=document.querySelector('.rental-filter-panel');const willOpen=!(panel?panel.open:state.filterPanelOpen);state.filterPanelOpen=willOpen;if(panel){panel.open=willOpen;if(willOpen)panel.scrollIntoView({behavior:'smooth',block:'start'})}syncFiltersFab()};
syncFiltersFab();
document.querySelectorAll('[data-filter]').forEach(input=>{
 const key=input.dataset.filter;
 input.addEventListener('change',()=>{
  let value=input.value;
  if(key==='minPrice'||key==='maxPrice'){
   const parsed=value===''?null:brlNumber(value);
   if(parsed!==null&&(!Number.isFinite(parsed)||parsed<0||parsed>200000)){say('Informe um valor entre R$ 0,00 e R$ 200.000,00.',true);input.value=brlInputText(state.filterDraft[key]);return}
   value=parsed===null?'':String(parsed);
   const other=key==='minPrice'?state.filterDraft.maxPrice:state.filterDraft.minPrice;
   if(value!==''&&other!==''&&((key==='minPrice'&&Number(value)>Number(other))||(key==='maxPrice'&&Number(value)<Number(other)))){say('O valor mínimo não pode superar o máximo.',true);input.value=brlInputText(state.filterDraft[key]);return}
   input.value=brlInputText(value);
  }
  state.filterDraft[key]=value;
  if(key==='startDate'&&value){
   // Ao escolher check-in dentro de um pacote cadastrado, completa o
   // check-out com o fim do pacote. Se houver pacotes conflitantes entre
   // imóveis diferentes, não escolhe uma data arbitrariamente.
   const packs=state.prices.filter(r=>r.tipo==='pacote'&&r.data_inicio&&r.data_fim&&value>=r.data_inicio&&value<r.data_fim);
   const exact=packs.filter(r=>r.data_inicio===value);
   const candidates=exact.length?exact:packs;
   const ends=[...new Set(candidates.map(r=>r.data_fim).filter(end=>end>value))];
   if(ends.length===1){
    state.filterDraft.endDate=ends[0];
    const checkout=document.querySelector('[data-filter="endDate"]');
    if(checkout){checkout.value=ends[0];checkout.min=value}
   }else if(ends.length>1){
    say('Há pacotes diferentes para essa data em imóveis distintos. Escolha o check-out manualmente.',true);
   }
  }
  if(key==='startDate'){
   const checkout=document.querySelector('[data-filter="endDate"]');
   if(checkout)checkout.min=value||'';
  }
  if(key==='minPrice'||key==='maxPrice'){const slider=document.querySelector('[data-price-slider="'+(key==='minPrice'?'min':'max')+'"]');if(slider)slider.value=String(value===''?(key==='minPrice'?0:200000):Math.min(200000,Number(value)))}
 });
});
document.querySelectorAll('[data-price-slider]').forEach(slider=>slider.addEventListener('input',()=>{
 const isMin=slider.dataset.priceSlider==='min',key=isMin?'minPrice':'maxPrice',otherKey=isMin?'maxPrice':'minPrice';
 const field=document.querySelector('[data-filter="'+key+'"]'),otherField=document.querySelector('[data-filter="'+otherKey+'"]'),otherSlider=document.querySelector('[data-price-slider="'+(isMin?'max':'min')+'"]');
 if(field)field.value=!isMin&&Number(slider.value)===200000?'':brlInputText(slider.value);
 state.filterDraft[key]=!isMin&&Number(slider.value)===200000?'':String(Number(slider.value));
 // Impede que os dois limites se cruzem durante o arraste do controle.
 if(otherSlider&&((isMin&&Number(slider.value)>Number(otherSlider.value))||(!isMin&&Number(slider.value)<Number(otherSlider.value)))){
  otherSlider.value=slider.value;
  if(otherField)otherField.value=brlInputText(slider.value);
  state.filterDraft[otherKey]=String(Number(slider.value));
 }
}));
const filterPanel=document.querySelector('.rental-filter-panel');
if(filterPanel)filterPanel.addEventListener('toggle',()=>{state.filterPanelOpen=filterPanel.open;syncFiltersFab()});
document.querySelectorAll('[data-filter-amenity]').forEach(input=>input.onchange=()=>{const name=input.dataset.filterAmenity;state.filterDraft.amenities=input.checked?[...state.filterDraft.amenities,name]:state.filterDraft.amenities.filter(value=>value!==name)});
const clearAllFilters=()=>{const empty={guests:'',bedrooms:'',suites:'',bathrooms:'',distance:'',bairro:'',type:'',owner:'',startDate:'',endDate:'',priceType:'',minPrice:'',maxPrice:'',amenities:[]};state.filters={...empty,amenities:[]};state.filterDraft={...empty,amenities:[]};state.query='';state.searchDraft='';state.statusFilter='todos';state.filterPanelOpen=false;page()};
const clearFilters=document.querySelector('#clear-filters');
if(clearFilters)clearFilters.onclick=clearAllFilters;
const clearFiltersEmpty=document.querySelector('#clear-filters-empty');
if(clearFiltersEmpty)clearFiltersEmpty.onclick=clearAllFilters;
const applySearch=(focusSearch=true)=>{
 const f=state.filterDraft;
 if(Boolean(f.startDate)!==Boolean(f.endDate)){say('Informe check-in e check-out para pesquisar disponibilidade.',true);return}
 if(f.startDate&&f.endDate&&f.endDate<=f.startDate){say('O check-out precisa ser posterior ao check-in.',true);return}
 if(!hasPeriod(f)&&(state.statusFilter==='disponivel'||state.statusFilter==='reservado'))state.statusFilter='todos';
 if(f.minPrice!==''&&f.maxPrice!==''&&Number(f.minPrice)>Number(f.maxPrice)){say('O valor mínimo não pode superar o máximo.',true);return}
  state.filters={...f,amenities:[...f.amenities]};state.query=String(state.searchDraft||'').trim();state.filterPanelOpen=false;page();if(!focusSearch)return;const searchAfter=document.querySelector('#search');if(searchAfter){searchAfter.focus();try{searchAfter.setSelectionRange(searchAfter.value.length,searchAfter.value.length)}catch{}}
};
document.querySelectorAll('#apply-search-panel').forEach(button=>button.onclick=()=>applySearch(true));const lupa=document.querySelector('#apply-search-lupa');if(lupa)lupa.onclick=()=>applySearch(false);const o=document.querySelector('#offer');if(o)o.onsubmit=e=>{
 e.preventDefault();const f=new FormData(o),start=String(f.get('inicio')||''),end=String(f.get('fim')||''),guests=Number(f.get('hospedes'));
 const nights=Math.round((new Date(end+'T12:00:00')-new Date(start+'T12:00:00'))/86400000),ids=f.getAll('home');
 if(!start||!end||end<=start||!Number.isInteger(guests)||guests<1||!ids.length){say('Confira as datas, os hóspedes e selecione pelo menos um imóvel.',true);return}
 const oversized=ids.map(id=>state.homes.find(p=>p.id===id)).filter(p=>p&&Number(p.capacidade)>0&&Number(p.capacidade)<guests);
 if(oversized.length){say('Capacidade insuficiente para: '+oversized.map(p=>p.titulo).join(', '),true);return}
 const out=['Olá'+(f.get('cliente')?' '+String(f.get('cliente')).trim():'')+'! Separei algumas opções para sua estadia.','','📅 '+date(start)+' a '+date(end)+' ('+nights+' diárias)',guests+' hóspedes',''];
 ids.forEach((id,i)=>{const p=state.homes.find(x=>x.id===id);if(!p)return;
  out.push('OPÇÃO '+(i+1)+' — '+p.titulo,(p.dormitorios||0)+' dormitórios'+(p.suites?' ('+p.suites+' suítes)':'')+' · até '+(p.capacidade||0)+' hóspedes · '+(p.bairro||'Juquehy'));
  (Array.isArray(p.comodidades)&&p.comodidades.length?p.comodidades:[p.piscina?'Piscina':'',p.area_gourmet?'Área gourmet':'',p.churrasqueira?'Churrasqueira':'',p.servico_praia?'Serviço de praia':''].filter(Boolean)).slice(0,4).forEach(x=>out.push(x));
  if(p.distancia_praia!==null&&p.distancia_praia!==undefined)out.push(p.distancia_praia+' m da praia');

 });
 
 state.message=out.join('\n');state.offerIds=ids;state.offerForm={cliente:f.get('cliente')||null,inicio:start,fim:end,hospedes:guests};page();
};const copy=document.querySelector('#copy');if(copy)copy.onclick=async()=>{if(await copyTextToClipboard(state.message)){uxIconSwap(copy,'✓ Copiado');say('Mensagem copiada!')}else say('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.',true)};const save=document.querySelector('#save-offer');if(save){save.disabled=!state.message;save.onclick=async()=>{if(!state.offerForm||!state.offerIds.length)return;uxSetBusy(save,true,'Salvando…');const d=state.offerForm;const {data,error}=await db.from('mare_ofertas').insert({cliente_nome:d.cliente,data_inicio:d.inicio,data_fim:d.fim,hospedes:d.hospedes,mensagem:state.message,status:'rascunho'}).select().single();if(error){say(error.message,true);save.disabled=false;save.textContent='Salvar oferta';return}const nights=Math.round((new Date(d.fim+'T12:00:00')-new Date(d.inicio+'T12:00:00'))/86400000);const rows=state.offerIds.map(id=>{const p=state.homes.find(x=>x.id===id);return {oferta_id:data.id,imovel_id:id,imovel_snapshot:{titulo:p.titulo,bairro:p.bairro,capacidade:p.capacidade,dormitorios:p.dormitorios}}});const result=await db.from('mare_oferta_imoveis').insert(rows);if(result.error){say('Oferta salva, mas houve falha ao vincular imóveis: '+result.error.message,true);save.disabled=false;save.textContent='Salvar oferta';return}say('Oferta salva no BancoImob.');save.textContent='Oferta salva ✓'}};const im=document.querySelector('#import');if(im)im.onsubmit=async e=>{e.preventDefault();if(!requireOnline('importar anúncio'))return;const f=new FormData(im);let existingHomeId=null;let importedUrl='';let importedImage='';let importedImages=[];let importedVideo='';let importedDescription='';let importedTitle='';let importedContactPhone='';let text=String(f.get('texto')||'');if(state.mode==='url'){importedUrl=String(f.get('url')||'').trim();const submit=im.querySelector('button');uxSetBusy(submit,true,'Lendo anúncio…');try{const response=await fetch('/api/import-url',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:importedUrl})});const raw=await response.text();let result;try{result=JSON.parse(raw)}catch{throw new Error('O leitor recebeu uma resposta inválida do servidor. Atualize a página e tente novamente; se continuar, use “Colar texto”.')}if(!response.ok)throw new Error(result?.error||'Não consegui ler esse link.');importedTitle=String(result.title||'').trim();importedDescription=String(result.description||'').trim();importedImage=String(result.image||'').trim();importedImages=Array.isArray(result.images)?result.images.filter(x=>typeof x==='string'&&/^https:\/\//i.test(x)):[];if(importedImage&&!importedImages.includes(importedImage))importedImages.unshift(importedImage);importedImages=[...new Set(importedImages)];importedVideo=String(result.video||'').trim();importedContactPhone=String(result.contactPhone||'').trim();text=[result.title,result.description,result.text,importedContactPhone?'Contato/WhatsApp informado na origem: '+importedContactPhone:''].filter(Boolean).join('\n');if(!text.trim())throw new Error('Não encontrei dados suficientes nessa página.');}catch(error){say(error.message||'Falha ao importar o link.',true);uxSetBusy(submit,false);submit.textContent='Preparar prévia →';return}uxSetBusy(submit,false);submit.textContent='Preparar prévia →'}if(!text.trim()){say('Cole o texto do anúncio.',true);return}const pick=rx=>text.match(rx)?.[1]?.trim()||'';const normalized=text.replace(/\s+/g,' ').trim();const titleMatch=normalized.match(/Anúncio #\d+ \(Ref\. Imobiliária:[^)]+\)\s+(.+?)\s+Copiar link/i)||normalized.match(/(?:^|\s)(\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)[^.!?]{0,100}(?:pé na areia|beira-mar|frente para o mar|piscina)?)/i);const descriptionMatch=normalized.match(/Descrição\s+(?:do\s+)?imóvel\s+(.+?)(?=\s+Ref\.\s*TemporadaLivre\s*:)/i)||normalized.match(/((?:Casa|Apartamento|Sobrado|Chácara|Imóvel)\s+para\s+(?:aluguel|locação)\s+de\s+temporada\b.+?)(?=\s+Ref\.\s*TemporadaLivre\s*:)/i)||normalized.match(/(Casa\s+para\s+aluguel\s+de\s+temporada\b.+?)(?=\s+(?:Copiar link|Compartilhar|Adicionar aos favoritos)\b|$)/i);const cleanDescription=(descriptionMatch?.[1]||importedDescription||'').replace(/\s+/g,' ').replace(/^(?:Descrição\s+(?:do\s+)?imóvel\s*)/i,'').trim().slice(0,4000);const featureTitle=cleanDescription.match(/(?:^|[.!?]\s*)([^.!?]{0,100}(?:\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)|pé na areia|frente para o mar|beira-mar)[^.!?]{0,100})/i)?.[1]?.trim();const rawTitle=(titleMatch?.[1]||featureTitle||importedTitle.replace(/^Casa em .+? para Aluguel de Temporada\s*/i,'')).replace(/\s*#\s*\d+\s*$/,'').replace(/\s+/g,' ').trim();const genericTitle=/^casa em juquehy.*(?:aluguel|loca[cç][aã]o).*temporada/i.test(rawTitle)||/^an[uú]ncio\b/i.test(rawTitle);const cleanTitle=(genericTitle?'':rawTitle).slice(0,160);const suites=pick(/(\d+)\s*su[ií]tes?/i);const bedrooms=pick(/(\d+)\s*(?:dormit[oó]rios?|quartos?)/i)||suites;const guests=pick(/(\d+)\s*(?:pessoas|h[oó]spedes)/i)||pick(/(?:capacidade)\s*[:\-]?\s*(?:até\s*)?(\d+)/i);const distance=pick(/(\d+)\s*m(?:etros?)?\s*(?:do\s+mar|da\s+praia)/i);const amenityRules=[[/piscina/i,'Piscina'],[/churrasqueira/i,'Churrasqueira'],[/área\s+gourmet/i,'Área gourmet'],[/serviço\s+de\s+praia/i,'Serviço de praia'],[/jacuzzi/i,'Jacuzzi'],[/pé\s+na\s+areia/i,'Pé na areia'],[/vista\s+para\s+o\s+mar/i,'Vista para o mar'],[/ar[- ]condicionado|\b(a\/c|ar condicionado)\b/i,'Climatizada']];const amenities=amenityRules.filter(([pattern])=>pattern.test(normalized)).map(([,name])=>name);state.draft={texto:text,descricao:[cleanDescription,importedContactPhone?'Contato/WhatsApp: '+importedContactPhone:''].filter(Boolean).join('\n').slice(0,4000),titulo:cleanTitle||[pick(/(\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)[^.!?]{0,80}(?:pé na areia|frente para o mar|beira-mar)?)/i),pick(/(pé na areia[^.!?]{0,80})/i)].filter(Boolean).join(' ')||'Imóvel para temporada',bairro:pick(/\b(Juquehy|Barra do Una|Maresias|Boiçucanga|Camburi)\b/i),capacidade:guests,dormitorios:bedrooms,suites,distancia_praia:distance,comodidades:amenities,images:importedImages};document.querySelector('#draft').innerHTML=`<form id="review" class="form">${state.draft.images.length?'<div class="import-gallery-preview"><b>Fotos encontradas ('+state.draft.images.length+') — desmarque as que não são do imóvel</b><div>'+state.draft.images.map((src,i)=>'<figure><img src="'+safe(src)+'" alt="Foto '+(i+1)+'" loading="lazy" onerror="this.parentElement.classList.add(\'image-unavailable\');this.style.display=\'none\'" decoding="async"><figcaption>'+(i===0?'★ Capa ':'Foto '+(i+1)+' ')+'</figcaption><label class="import-photo-keep"><input type="checkbox" data-import-photo="'+i+'" checked> Manter</label></figure>').join('')+'</div></div>':'<div class="import-gallery-empty">Nenhuma foto foi detectada neste link. Se o anúncio bloquear as imagens, você poderá adicioná-las manualmente ao cadastro.</div>'}<label>Nome do anúncio</label><input name="titulo" value="${safe(state.draft.titulo)}" required><label>Apelido privado </label><input name="apelido_privado" placeholder="Casa da esquina"><small class="field-help">Nunca será exibido em anúncios, links públicos, compartilhamentos ou PDFs.</small><label>Bairro</label><input name="bairro" value="${safe(state.draft.bairro)}"><div class="row"><div><label>Hóspedes</label><input name="capacidade" type="number" min="1" value="${safe(state.draft.capacidade)}" required></div><div><label>Dormitórios</label><input name="dormitorios" type="number" min="0" value="${safe(state.draft.dormitorios)}" required></div></div><div class="row"><div><label>Suítes</label><input name="suites" type="number" min="0" value="${safe(state.draft.suites)}"></div><div><label>Distância da praia (m)</label><input name="distancia_praia" type="number" min="0" value="${safe(state.draft.distancia_praia)}"></div></div><label>Descrição do imóvel</label><textarea name="descricao" rows="4">${safe(state.draft.descricao)}</textarea><button class="btn primary full">Salvar imóvel</button></form>`;document.querySelector('#review').onsubmit=async ev=>{ev.preventDefault();if(!requireOnline('salvar o imóvel importado'))return;const reviewForm=ev.currentTarget,saveButton=reviewForm.querySelector('button[type="submit"]');if(saveButton){uxSetBusy(saveButton,true,'Salvando imóvel…')}const warnings=[];try{const d=new FormData(reviewForm);if(importedUrl){const existing=await db.from('mare_imoveis').select('id').eq('user_id',state.user.id).eq('url_origem',importedUrl).limit(1);if(existing.error)throw new Error('Não foi possível verificar se o imóvel já existe: '+existing.error.message);if(existing.data?.length){const existingId=existing.data[0].id;const existingPhotos=await db.from('mare_fotos_imovel').select('id',{count:'exact',head:true}).eq('imovel_id',existingId);if(existingPhotos.error)throw new Error('Não foi possível conferir as fotos do imóvel existente: '+existingPhotos.error.message);if((existingPhotos.count||0)>0){say('Este imóvel já está cadastrado e já possui fotos.');if(saveButton){saveButton.disabled=false;saveButton.textContent='Salvar imóvel'}return}existingHomeId=existingId;}}let homeId=existingHomeId;if(homeId){const update=await db.from('mare_imoveis').update({titulo:String(d.get('titulo')||'').trim(),apelido_privado:String(d.get('apelido_privado')||'').trim()||null,bairro:String(d.get('bairro')||'').trim()||null,capacidade:Number(d.get('capacidade')),dormitorios:Number(d.get('dormitorios')),suites:Number(d.get('suites')||0),distancia_praia:d.get('distancia_praia')?Number(d.get('distancia_praia')):null,comodidades:state.draft.comodidades||[],piscina:(state.draft.comodidades||[]).includes('Piscina'),churrasqueira:(state.draft.comodidades||[]).includes('Churrasqueira'),area_gourmet:(state.draft.comodidades||[]).includes('Área gourmet'),servico_praia:(state.draft.comodidades||[]).includes('Serviço de praia'),descricao:String(d.get('descricao')||''),url_origem:importedUrl||null}).eq('id',homeId).eq('user_id',state.user.id);if(update.error)throw new Error('Não foi possível atualizar o imóvel existente: '+update.error.message)}else{const {data:home,error}=await db.from('mare_imoveis').insert({user_id:state.user.id,titulo:String(d.get('titulo')||'').trim(),apelido_privado:String(d.get('apelido_privado')||'').trim()||null,bairro:String(d.get('bairro')||'').trim()||null,capacidade:Number(d.get('capacidade')),dormitorios:Number(d.get('dormitorios')),descricao:String(d.get('descricao')||''),url_origem:importedUrl||null}).select('id').single();if(error)throw new Error('Não foi possível salvar o imóvel: '+error.message);homeId=home.id;}const keptImages=importedImages.filter((_,index)=>{const box=reviewForm.querySelector('[data-import-photo="'+index+'"]');return !box||box.checked;});
if(keptImages.length){
 const photoRows=keptImages.map((imageUrl,index)=>({user_id:state.user.id,imovel_id:homeId,url:imageUrl,legenda:'Foto importada '+(index+1),ordem:index,capa:index===0}));
 // Grave primeiro os vínculos para que as fotos já apareçam no catálogo, mesmo se a cópia ao Storage demorar.
 const photoInsert=await db.from('mare_fotos_imovel').insert(photoRows).select('id,ordem,url');
 if(photoInsert.error){
  warnings.push('As fotos foram detectadas, mas não puderam ser vinculadas ao imóvel: '+photoInsert.error.message);
 }else{
  const savedRows=photoInsert.data||[];
  if(savedRows.length)setTimeout(()=>tagPhotosByIds(savedRows.map(r=>r.id),{quiet:true}).catch(()=>{}),1500);
  const copyOne=async row=>{
   try{
    const imageResponse=await fetch('/api/import-image',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({listingUrl:importedUrl,imageUrl:row.url})});
    if(!imageResponse.ok)throw new Error('cópia indisponível');
    const blob=await imageResponse.blob();
    if(!blob.type.startsWith('image/'))throw new Error('arquivo não é imagem');
    const ext=({'image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'})[blob.type]||'jpg';
    const path=state.user.id+'/'+homeId+'/importada-'+crypto.randomUUID()+'.'+ext;
    const uploaded=await db.storage.from('mare-imoveis').upload(path,blob,{contentType:blob.type,upsert:false});
    if(uploaded.error)throw uploaded.error;
    const savedUrl=db.storage.from('mare-imoveis').getPublicUrl(path).data.publicUrl;
    const updated=await db.from('mare_fotos_imovel').update({url:savedUrl}).eq('id',row.id);
    if(updated.error)warnings.push('A foto '+(row.ordem+1)+' ficou vinculada pelo link original.');
   }catch{
    // O vínculo original já está salvo; falhar ao copiar não remove a foto do imóvel.
   }
  };
  for(let i=0;i<savedRows.length;i+=4)await Promise.all(savedRows.slice(i,i+4).map(copyOne));
 }
}
if(videoEmbedUrl(importedVideo)){const videoInsert=await db.from('mare_fotos_imovel').insert({user_id:state.user.id,imovel_id:homeId,url:importedVideo,legenda:'VIDEO',ordem:1,capa:false});if(videoInsert.error)warnings.push('O vídeo não pôde ser vinculado: '+videoInsert.error.message)}
const imported=await db.from('mare_importacoes').insert({user_id:state.user.id,origem_tipo:importedUrl?'url':'texto',url_origem:importedUrl||null,texto_original:text,status:'concluida'});if(imported.error)warnings.push('O imóvel foi salvo, mas o histórico da importação não foi registrado: '+imported.error.message);state.page='imoveis';await load();say(warnings.length?'Imóvel salvo, com avisos: '+warnings.join(' · '):'Imóvel salvo com sucesso.');}catch(error){say(error?.message||'Não foi possível salvar a importação. Tente novamente.',true);if(saveButton){saveButton.disabled=false;saveButton.textContent='Salvar imóvel'}}};};}

/* DADOS CONTRATUAIS: perfis de proprietários (mare_owner_profiles). Os perfis
 * só existem via rota server-side (RLS service_role). O endereço contratual
 * do imóvel (mare_contract_property_details) é preenchido e salvo no
 * Contract Generator, na hora de gerar o contrato, via api/contract-handoff. */
const OWNER_BANKS=[['','Selecione o banco'],['001','001 = Banco do Brasil'],['033','033 = Santander'],['077','077 = Inter'],['104','104 = Caixa Econômica Federal'],['208','208 = BTG Pactual'],['212','212 = Banco Original'],['237','237 = Bradesco'],['260','260 = Nubank'],['290','290 = PagBank'],['336','336 = C6 Bank'],['341','341 = Itaú'],['403','403 = Cora'],['748','748 = Sicredi'],['756','756 = Sicoob']];
const bankOptionsHtml=selected=>OWNER_BANKS.map(([v,l])=>'<option value="'+v+'" '+(String(selected||'')===v?'selected':'')+'>'+l+'</option>').join('');
let ownerProfilesLoaded=false,ownerProfilesPromise=null;
async function ensureOwnerProfiles(silent){
  if(ownerProfilesLoaded)return state.ownerProfiles;
  if(ownerProfilesPromise)return ownerProfilesPromise;
  if(!silent)uxProgressStart();
  ownerProfilesPromise=(async()=>{
  try{
    const session=await db.auth.getSession();
    const token=session.data.session?.access_token;
    if(token){const response=await fetch('/api/owner-profile?action=list',{headers:{Authorization:'Bearer '+token}});
    const data=await response.json();
    if(response.ok&&Array.isArray(data.owners)){state.ownerProfiles=data.owners;ownerProfilesLoaded=true;}}
    /* Sem token ou resposta ruim NÃO marca como carregado: a próxima
     * chamada (abrir Proprietários, deslizar) tenta de novo. Marcar
     * aqui fazia os contatos sumirem a sessão inteira. */
  }catch(e){/* idem: degrada agora, tenta de novo depois */}
  if(!silent)uxProgressStop();
  return state.ownerProfiles;
  })();
  try{return await ownerProfilesPromise}finally{ownerProfilesPromise=null}
}
/* Relação proprietário do imóvel (nome curto) -> perfil com dados
 * contratuais (nome completo): mesmo critério do handoff do CG.
 * Só resolve quando um único perfil com dados casa (prefixo ou grafia
 * próxima do primeiro nome); ambíguo não associa. */
const normOwnerName=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const ownerEditDistance=(a,b)=>{if(Math.abs(a.length-b.length)>1)return 2;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=b.length;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur}return prev[b.length]};
const ownerHasData=o=>{const d=o?.details||{};return Boolean(d.cpf||d.cnpj||d.rg||d.street||d.cep||d.account||d.pix||d.job||d.civil||d.whatsapp)};
/* WhatsApp do proprietário é um token (baú trancado): o valor guardado nunca
 * é interpretado nem reescrito. A única derivação é montar o link do botão
 * na hora de exibir; se não der um link válido, o botão simplesmente não
 * aparece e o token fica como está. */
const ownerWhatsappHref=token=>{const digits=String(token||'').replace(/\D/g,'');if(digits.length===10||digits.length===11)return 'https://wa.me/55'+digits;if((digits.length===12||digits.length===13)&&digits.startsWith('55'))return 'https://wa.me/'+digits;return ''};
const ownerProfileForName=name=>{
  const input=normOwnerName(name);if(!input)return null;
  const matches=(state.ownerProfiles||[]).filter(o=>{
    const cand=normOwnerName(o.owner_name);
    if(cand===input||cand.startsWith(input+' '))return true;
    const it=input.split(' '),ct=cand.split(' ');
    return it[0].length>=4&&ownerEditDistance(it[0],ct[0])<=1&&it.slice(1).every((t,i)=>ct[i+1]===t);
  });
  const withData=matches.filter(ownerHasData);
  if(withData.length===1)return withData[0];
  if(!withData.length&&matches.length===1)return matches[0];
  return null;
};
/* Chamar o proprietário no WhatsApp a partir do cartão: a janela abre
 * ainda dentro do toque (senão o navegador bloqueia o popup depois do
 * await) e só então recebe o link; sem número cadastrado, fecha a
 * janela e abre o perfil para preencher. */
async function callOwnerWhatsapp(home){
  if(!home||!home.proprietario){say('Este imóvel não tem proprietário cadastrado.',true);return}
  const win=window.open('','_blank');
  await ensureOwnerProfiles();
  const profile=ownerProfileForName(home.proprietario);
  const href=ownerWhatsappHref(profile?.details?.whatsapp);
  if(href){biHaptic(10);if(win){win.opener=null;win.location.href=href}else location.href=href}
  else{if(win)win.close();say('Sem WhatsApp cadastrado para '+home.proprietario+'. Preencha no perfil do proprietário.',true);ownerProfileModal(home.proprietario)}
}
const ownerOptionsHtml=current=>{
  const names=new Map();
  (state.ownerProfiles||[]).forEach(o=>{const n=String(o.owner_name||'').trim();if(n)names.set(n.toLowerCase(),n)});
  state.homes.forEach(h=>{const n=String(h.proprietario||'').trim();if(!n)return;const profile=ownerProfileForName(n);const label=profile?String(profile.owner_name||'').trim():n;if(label&&!names.has(label.toLowerCase()))names.set(label.toLowerCase(),label)});
  if(current&&![...names.values()].includes(current))names.set(String(current).toLowerCase(),current);
  return [...names.values()].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(n=>'<option value="'+safe(n)+'"'+(n===current?' selected':'')+'>'+safe(n)+'</option>').join('');
};
function ownersPage(){
  const before=state.ownerProfiles.length;
  ensureOwnerProfiles().then(list=>{if(state.page==='proprietarios'&&(list.length!==before||state._ownersSkeleton)){state._ownersSkeleton=false;page()}});
  const byKey=new Map();
  (state.ownerProfiles||[]).forEach(o=>{const n=String(o.owner_name||'').trim();if(n)byKey.set(n.toLowerCase(),{name:n,hasData:ownerHasData(o),whatsapp:o.details?.whatsapp})});
  state.homes.forEach(h=>{const n=String(h.proprietario||'').trim();if(!n||byKey.has(n.toLowerCase()))return;const profile=ownerProfileForName(n);if(profile&&ownerHasData(profile))return;byKey.set(n.toLowerCase(),{name:n,hasData:false})});
  [...byKey.values()].forEach(o=>{if(o.hasData)return;const profile=ownerProfileForName(o.name);if(profile&&ownerHasData(profile)&&normOwnerName(profile.owner_name)!==normOwnerName(o.name))byKey.delete(o.name.toLowerCase())});
  const list=[...byKey.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  const q=String(state.ownerSearch||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const visible=list.filter(o=>!q||o.name.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().includes(q));
  if((state.loading||!ownerProfilesLoaded)&&!list.length){state._ownersSkeleton=true;return '<div class="heading"><div><small class="kicker">CONTRATOS</small><h1>Proprietários</h1></div></div><section class="panel owner-panel" data-skel aria-busy="true" aria-label="Carregando proprietários"><div class="owner-panel-head"><div class="owner-search-wrap"><input class="owner-search" type="search" disabled aria-hidden="true" placeholder="Buscar proprietário…" tabindex="-1"></div></div><div class="owner-cards" aria-hidden="true">'+Array.from({length:Math.max(6,Math.ceil(window.innerWidth/140))},()=>'<div class="owner-card skel-owner-card"><span class="owner-avatar skeleton skel-owner-avatar"></span><span class="skeleton skel-line skel-w-owner-name"></span><span class="skeleton skel-line skel-w-owner-sub"></span></div>').join('')+'</div></section>'}
  return '<div class="heading"><div><small class="kicker">CONTRATOS</small><h1>Proprietários</h1></div></div>'
  +'<section class="panel owner-panel"><div class="owner-panel-head"><div class="owner-search-wrap"><input class="owner-search" id="owner-search" type="search" inputmode="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar proprietário…" aria-label="Buscar proprietário" value="'+safe(state.ownerSearch||'')+'">'+(state.ownerSearch?'<button type="button" class="search-clear" id="owner-search-clear" aria-label="Limpar busca">×</button>':'')+'</div></div>'
  +'<div class="owner-cards">'+(isAdmin()?'<button type="button" class="owner-card blank" id="owner-card-new"><span class="owner-avatar">+</span><b>Cadastrar novo</b><small>proprietário</small></button>':'')
  +visible.map(o=>{const wa=ownerWhatsappHref(o.whatsapp);return '<div class="owner-card"><button type="button" class="owner-card-main" data-owner-edit="'+safe(o.name)+'"><span class="owner-avatar"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5v.5H4z"/></svg></span><b>'+highlightSearch(o.name,state.ownerSearch)+'</b><small>'+(o.hasData?'dados salvos':'só o nome')+'</small></button>'+(wa?'<a class="owner-whatsapp" href="'+safe(wa)+'" target="_blank" rel="noopener noreferrer">Chamar no WhatsApp</a>':'')+'</div>'}).join('')
  +(q&&!visible.length?'<div class="owner-empty" role="status"><b>Nenhum proprietário com “'+safe(state.ownerSearch)+'”</b><span>Confira a grafia ou limpe a busca para ver todos.</span><button type="button" class="btn secondary" id="owner-search-clear-empty">Limpar busca</button></div>':list.length?'':'<p class="field-help">Nenhum proprietário cadastrado.</p>')
  +'</div></section>';
}
async function ownerProfileModal(ownerName){
  await ensureOwnerProfiles();
  const existing=(state.ownerProfiles||[]).find(o=>String(o.owner_name||'').toLowerCase()===String(ownerName||'').toLowerCase());
  const d=existing?.details||{};
  const ov=document.createElement('div');ov.className='backdrop';
  ov.innerHTML=`<section class="modal"><div class="modal-head"><div><small class="kicker">PROPRIETÁRIOS</small><h2>Dados contratuais</h2></div><button data-close aria-label="Fechar">×</button></div><form id="owner-profile-form" class="form"><div><label>Nome do proprietário</label><input name="ownerName" value="${safe(ownerName||'')}" required placeholder="Nome completo ou razão social"></div><div><label>Tipo</label><select name="kind"><option value="PF" ${d.kind!=='PJ'?'selected':''}>Pessoa física</option><option value="PJ" ${d.kind==='PJ'?'selected':''}>Pessoa jurídica</option></select></div><div><label>WhatsApp do proprietário (interno)</label><input name="whatsapp" type="tel" inputmode="tel" autocomplete="tel" maxlength="24" value="${safe(d.whatsapp||'')}" placeholder="(12) 98888-8888"></div><div class="row"><div><label>RG</label><input name="rg" value="${safe(d.rg||'')}"></div><div><label>CPF</label><input name="cpf" value="${safe(d.cpf||'')}" maxlength="14"></div></div><div class="row"><div><label>CNPJ</label><input name="cnpj" value="${safe(d.cnpj||'')}"></div><div><label>Representante legal</label><input name="repName" value="${safe(d.repName||'')}"></div></div><div class="row"><div><label>RG do representante</label><input name="repRg" value="${safe(d.repRg||'')}"></div><div><label>CPF do representante</label><input name="repCpf" value="${safe(d.repCpf||'')}"></div></div><div class="row"><div><label>Estado civil</label><select name="civil">${['','solteiro(a)','casado(a)','divorciado(a)','viúvo(a)','união estável'].map(v=>'<option value="'+v+'" '+(String(d.civil||'')===v?'selected':'')+'>'+(v||'Selecione')+'</option>').join('')}</select></div><div><label>Profissão</label><input name="job" value="${safe(d.job||'')}"></div></div><h3>Endereço</h3><div class="row"><div><label>CEP</label><input name="cep" value="${safe(d.cep||'')}" maxlength="9" inputmode="numeric"></div><div><label>Logradouro</label><input name="street" value="${safe(d.street||'')}"></div></div><div class="row"><div><label>Número</label><input name="number" value="${safe(d.number||'')}"></div><div><label>Complemento</label><input name="comp" value="${safe(d.comp||'')}"></div></div><div class="row"><div><label>Bairro</label><input name="bairro" value="${safe(d.bairro||'')}"></div><div><label>Cidade</label><input name="city" value="${safe(d.city||'')}"></div></div><div class="row"><div><label>UF</label><input name="uf" maxlength="2" value="${safe(d.uf||'')}"></div></div><h3>Dados bancários</h3><div class="row"><div><label>Banco</label><select name="bankCode">${bankOptionsHtml(d.bankCode)}</select></div><div><label>Agência</label><input name="agency" value="${safe(d.agency||'')}"></div></div><div class="row"><div><label>Tipo de conta</label><select name="accountType"><option ${d.accountType!=='Poupança'?'selected':''}>CC (Corrente)</option><option ${d.accountType==='Poupança'?'selected':''}>Poupança</option></select></div><div><label>Conta</label><input name="account" value="${safe(d.account||'')}"></div></div><div><label>PIX</label><input name="pix" value="${safe(d.pix||'')}"></div><div class="actions"><button type="button" class="btn secondary" data-close>Cancelar</button><button class="btn primary" type="submit">Salvar dados contratuais</button></div></form></section>`;
  document.body.append(ov);
  ov.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>uxClose(ov));
  ov.onclick=e=>{if(e.target===ov)uxClose(ov)};
  const cepInput=ov.querySelector('[name="cep"]');
  if(cepInput){
    cepInput.addEventListener('input',()=>{const x=cepInput.value.replace(/\D/g,'').slice(0,8);cepInput.value=x.length>5?x.slice(0,5)+'-'+x.slice(5):x});
    cepInput.addEventListener('blur',async()=>{const cep=cepInput.value.replace(/\D/g,'');if(cep.length!==8)return;try{const r=await fetch('https://viacep.com.br/ws/'+cep+'/json/');const o=await r.json();if(o.erro)return;const set=(n,v)=>{const el=ov.querySelector('[name="'+n+'"]');if(el)el.value=v||''};set('street',o.logradouro);set('bairro',o.bairro);set('city',o.localidade);set('uf',o.uf);}catch(e){}});
  }
  const form=ov.querySelector('#owner-profile-form');
  form.onsubmit=async e=>{
    e.preventDefault();
    const f=new FormData(form),button=form.querySelector('button[type="submit"]');
    const details={};
    ['kind','rg','cpf','cnpj','repName','repRg','repCpf','civil','job','cep','street','number','comp','bairro','city','uf','bankCode','agency','accountType','account','pix'].forEach(k=>{const v=String(f.get(k)||'').trim();if(v)details[k]=v});
    /* Token: transfere exatamente como digitado, sem trim nem máscara.
     * A chave vai sempre (vazia = apagar de propósito); cliente antigo que
     * nem envia a chave não apaga o token no servidor. */
    details.whatsapp=String(f.get('whatsapp')??'');
    uxSetBusy(button,true,'Salvando…');
    try{
      const session=await db.auth.getSession();
      const response=await fetch('/api/owner-profile',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+(session.data.session?.access_token||'')},body:JSON.stringify({action:'save',ownerName:f.get('ownerName'),details})});
      const result=await response.json();
      if(!response.ok)throw new Error(result.error||'Não foi possível salvar os dados contratuais.');
      const saved=result.owner||{};
      const key=String(saved.owner_key||'').toLowerCase();
      const idx=state.ownerProfiles.findIndex(o=>String(o.owner_key||'').toLowerCase()===key);
      const row={owner_key:saved.owner_key,owner_name:saved.owner_name||String(f.get('ownerName')||'').trim(),details:details,updated_at:saved.updated_at||new Date().toISOString()};
      if(idx>=0)state.ownerProfiles[idx]=row;else state.ownerProfiles.push(row);
      uxClose(ov);
      say('Dados contratuais salvos.');
      if(state.page==='proprietarios')page();
    }catch(error){say(error.message||'Não foi possível salvar os dados contratuais.',true)}
    finally{uxSetBusy(button,false);button.textContent='Salvar dados contratuais';}
  };
}

/* FORMULÁRIO DO IMÓVEL: guarda dados de anúncio, características e mídia. */
function homeModal(p=null){
const ov=document.createElement('div');ov.className='backdrop';
const _restore=restoreDraft;restoreDraft=null;
let photoItems=(_restore?_restore.photoItems:state.photos.filter(f=>f.imovel_id===p?.id).map(f=>({kind:'saved',...f}))).filter(x=>!mediaIsLegacyVideo(x));
let removedPhotos=_restore?[..._restore.removedPhotos]:[];let newFiles=_restore?[..._restore.newFiles]:[];
if(p?.id&&pendingMedia[p.id]?.length){const _pend=pendingMedia[p.id];delete pendingMedia[p.id];for(const _item of _pend){photoItems.push(_item);if(_item.file&&!newFiles.includes(_item.file))newFiles.push(_item.file)}}
let descGen=null;let savedWhileGenerating=null;
const amenityOptions=['Piscina','Piscina privativa','Churrasqueira','Área gourmet','Serviço de praia','Jacuzzi','Pé na areia','Vista para o mar','Climatizada','Ar-condicionado','Wi-Fi','Piscina aquecida','Sauna','Lareira','Academia','Quadra de tênis','Condomínio fechado','Pet friendly','Vaga de garagem','Cozinha equipada','Máquina de lavar','Varanda','Sala de jogos','Berço infantil','Banheira infantil','Ducha externa','Jardim','Sacada','TV a cabo','Internet fibra'];
let amenityOrder=Array.isArray(p?.comodidades)&&p.comodidades.length?[...p.comodidades]:[p?.piscina?'Piscina':'',p?.churrasqueira?'Churrasqueira':'',p?.area_gourmet?'Área gourmet':'',p?.servico_praia?'Serviço de praia':''].filter(Boolean);
const amenityOrderHtml=()=>'<div class="amenity-order-list">'+(amenityOrder.length?amenityOrder.map((name,index)=>'<div class="amenity-order-item"><span>'+safe(index+1)+'. '+safe(name)+'</span><div><button type="button" data-amenity-up="'+index+'" '+(index===0?'disabled':'')+'>↑</button><button type="button" data-amenity-down="'+index+'" '+(index===amenityOrder.length-1?'disabled':'')+'>↓</button></div></div>').join(''):'<p class="muted">Marque as comodidades acima. As quatro primeiras ficam em destaque no anúncio.</p>')+'</div>';
const renderAmenities=()=>{const slot=ov.querySelector('#amenity-order-slot');if(slot)slot.innerHTML=amenityOrderHtml();ov.querySelectorAll('[data-amenity-up]').forEach(b=>b.onclick=()=>moveAmenity(Number(b.dataset.amenityUp),-1));ov.querySelectorAll('[data-amenity-down]').forEach(b=>b.onclick=()=>moveAmenity(Number(b.dataset.amenityDown),1))};
const moveAmenity=(index,delta)=>{const target=index+delta;if(target<0||target>=amenityOrder.length)return;[amenityOrder[index],amenityOrder[target]]=[amenityOrder[target],amenityOrder[index]];renderAmenities()};
const ordered=()=>photoItems;
const photoHtml=()=>{const photoOnly=photoItems.filter(x=>!mediaIsVideo(x));const firstPhotoIndex=photoOnly.findIndex(x=>!mediaIsVideo(x));return '<div class="photo-manager"><div class="photo-manager-head"><b>Fotos</b><span>'+photoOnly.length+' foto(s)</span>'+(p?.id&&photoItems.some(x=>x.kind==='saved')?'<button type="button" class="btn secondary" data-tag-rooms-ia>✦ Etiquetar com IA</button><button type="button" class="btn secondary" data-sort-rooms>Ordenar galeria</button><button type="button" class="btn secondary" data-organize-rooms>Organizar por cômodo</button>':'')+'</div><p>Arraste para ordenar. A primeira foto será a capa do anúncio. Toque numa foto salva para marcar o cômodo dela.</p><div class="photo-grid">'+photoOnly.map((photo)=>{const index=photoItems.indexOf(photo);return '<div class="photo-tile" draggable="true" data-photo-drag="'+index+'">'+mediaMarkup(photo,index)+'<span class="photo-order">'+(photoOnly.indexOf(photo)===firstPhotoIndex?'★ CAPA':(photoOnly.indexOf(photo)+1))+'</span>'+(photo.kind==='saved'&&photo.ambiente?'<span class="photo-room-badge">'+roomLabel(photo.ambiente)+'</span>':'')+'<div class="photo-controls"><button type="button" data-photo-crop="'+index+'" '+(mediaIsVideo(photo)?'disabled':'')+'>✂ Corte</button><button type="button" data-photo-up="'+index+'" '+(index===0?'disabled':'')+' aria-label="Mover mídia para cima">↑</button><button type="button" data-photo-down="'+index+'" '+(index===photoItems.length-1?'disabled':'')+' aria-label="Mover mídia para baixo">↓</button><button type="button" class="remove-photo" data-photo-remove="'+index+'" aria-label="Remover mídia">×</button></div></div>'}).join('')+(!photoOnly.length?'<div class="photo-empty">Nenhuma foto adicionada ainda.<br><span>Escolha imagens do imóvel.</span></div>':'')+'</div></div>'};
const renderPhotos=()=>{const host=ov.querySelector('#photo-manager-slot');if(host)host.innerHTML=photoHtml();wirePhotos()};
const openPhotoCrop=index=>{
 const photo=photoItems[index];if(!photo||mediaIsVideo(photo))return;
 const initial=photo.crop||readPhotoCrop(photo.url),source=photo.preview||String(photo.url||'').split('#')[0];
 const layer=document.createElement('div');layer.className='crop-backdrop';
 layer.innerHTML='<section class="crop-dialog" role="dialog" aria-modal="true"><div class="crop-dialog-head"><div><b>Ajustar enquadramento</b><small>O recorte será publicado no anúncio. A foto original será preservada.</small></div><button type="button" data-crop-close aria-label="Fechar">×</button></div><div class="crop-preview" data-crop-pan><img alt="Prévia do recorte" loading="lazy" decoding="async"></div><p class="crop-pan-hint">☝ Arraste a foto com a mãozinha para reposicionar.</p><label>Zoom <output data-crop-zoom-value></output><input type="range" data-crop-zoom min="1" max="3" step=".05"></label><div class="crop-dialog-actions"><button type="button" class="btn secondary" data-crop-reset>Centralizar posição</button><button type="button" class="btn primary" data-crop-save>Aplicar corte</button></div></section>';
 document.body.append(layer);const preview=layer.querySelector('[data-crop-pan]'),img=layer.querySelector('.crop-preview img');img.src=source;
 const zoom=layer.querySelector('[data-crop-zoom]'),x={value:initial.x},y={value:initial.y};
 const paint=()=>{const z=Number(zoom.value)||1;img.style.objectFit='cover';img.style.objectPosition='center';img.style.transform='translate('+((50-x.value)*(z-1))+'%, '+((50-y.value)*(z-1))+'%) scale('+z+')';layer.querySelector('[data-crop-zoom-value]').textContent=z.toFixed(2)+'×'};
 const set=(v)=>{zoom.value=v.zoom;x.value=v.x;y.value=v.y;paint()};set(initial);
 zoom.oninput=paint;
 let pointer=null,lastX=0,lastY=0;
 preview.onpointerdown=e=>{pointer=e.pointerId;lastX=e.clientX;lastY=e.clientY;preview.setPointerCapture(pointer);preview.classList.add('is-panning');e.preventDefault()};
 preview.onpointermove=e=>{if(pointer!==e.pointerId)return;const rect=preview.getBoundingClientRect(),dx=e.clientX-lastX,dy=e.clientY-lastY;if(Math.abs(dx)>0&&Number(zoom.value)<=1)zoom.value=1.25;x.value=Math.max(0,Math.min(100,x.value-dx/rect.width*100));y.value=Math.max(0,Math.min(100,y.value-dy/rect.height*100));lastX=e.clientX;lastY=e.clientY;paint()};
 const stopPan=e=>{if(pointer!==null&&e.pointerId===pointer){pointer=null;preview.classList.remove('is-panning')}};
 preview.onpointerup=stopPan;preview.onpointercancel=stopPan;
 const close=()=>uxClose(layer);layer.querySelector('[data-crop-close]').onclick=close;
 layer.onclick=e=>{if(e.target===layer)close()};
 layer.querySelector('[data-crop-reset]').onclick=()=>{x.value=50;y.value=50;paint()};
 layer.querySelector('[data-crop-save]').onclick=()=>{photo.crop={zoom:Number(zoom.value),x:Number(x.value),y:Number(y.value),applied:true};close();renderPhotos()};
};
const wirePhotos=()=>{const orgBtn=ov.querySelector('[data-organize-rooms]');if(orgBtn)orgBtn.onclick=()=>openRoomOrganizer(p.id,null,renderPhotos);const tagBtn=ov.querySelector('[data-tag-rooms-ia]');if(tagBtn)tagBtn.onclick=async()=>{const ids=photoItems.filter(x=>x.kind==='saved'&&!x.ambiente&&!mediaIsVideo(x)).map(x=>x.id);if(!ids.length){say('Todas as fotos deste imóvel já têm cômodo ✓');return}uxSetBusy(tagBtn,true,'Etiquetando…');await tagPhotosByIds(ids);photoItems.forEach(x=>{const sp=state.photos.find(f=>f.id===x.id);if(sp&&sp.ambiente)x.ambiente=sp.ambiente});renderPhotos()};const sortBtn=ov.querySelector('[data-sort-rooms]');if(sortBtn)sortBtn.onclick=()=>{const order=['fachada','piscina','sala','cozinha','suite','quarto','banheiro','varanda','churrasqueira','sauna','area-externa','garagem','vista','outros'];const before=[...photoItems];const rank=x=>{const i=order.indexOf(x.ambiente||'');return i<0?order.length:i};photoItems=[...photoItems].sort((a,b)=>rank(a)-rank(b));renderPhotos();sayUndo('Galeria ordenada por cômodo. Salva ao tocar em Salvar alterações.',()=>{photoItems=before;renderPhotos()})};ov.querySelectorAll('[data-photo-crop]').forEach(btn=>btn.onclick=()=>openPhotoCrop(Number(btn.dataset.photoCrop)));ov.querySelectorAll('[data-photo-up]').forEach(btn=>btn.onclick=()=>movePhoto(Number(btn.dataset.photoUp),-1));ov.querySelectorAll('[data-photo-down]').forEach(btn=>btn.onclick=()=>movePhoto(Number(btn.dataset.photoDown),1));ov.querySelectorAll('[data-photo-remove]').forEach(btn=>btn.onclick=()=>removePhoto(Number(btn.dataset.photoRemove)));let dragging=null;ov.querySelectorAll('[data-photo-drag]').forEach(tile=>{tile.ondragstart=e=>{dragging=Number(tile.dataset.photoDrag);e.dataTransfer.effectAllowed='move';tile.classList.add('dragging')};tile.ondragend=()=>{dragging=null;tile.classList.remove('dragging')};tile.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='move'};tile.ondrop=e=>{e.preventDefault();const target=Number(tile.dataset.photoDrag);if(dragging!==null&&dragging!==target){const moved=photoItems.splice(dragging,1)[0];photoItems.splice(target,0,moved);dragging=null;renderPhotos()}};let touchStart=null,touchMoved=false;tile.ontouchstart=e=>{dragging=Number(tile.dataset.photoDrag);tile.classList.add('dragging');const t=e.touches?.[0];touchStart=t?{x:t.clientX,y:t.clientY}:null;touchMoved=false};tile.ontouchmove=e=>{const t=e.touches?.[0];if(touchStart&&t&&Math.hypot(t.clientX-touchStart.x,t.clientY-touchStart.y)>12)touchMoved=true};tile.ontouchend=e=>{if(dragging===null)return;const wasDrag=touchMoved;const t=e.changedTouches?.[0],targetTile=t?document.elementFromPoint(t.clientX,t.clientY)?.closest('[data-photo-drag]'):null,target=Number(targetTile?.dataset.photoDrag);if(wasDrag&&targetTile&&Number.isInteger(target)&&target!==dragging){const moved=photoItems.splice(dragging,1)[0];photoItems.splice(target,0,moved)}dragging=null;tile.classList.remove('dragging');if(wasDrag)renderPhotos()};tile.onclick=e=>{if(e.target.closest('.photo-controls'))return;const item=photoItems[Number(tile.dataset.photoDrag)];if(p?.id&&item?.kind==='saved'&&item.id)openRoomOrganizer(p.id,item.id,renderPhotos)}})};
const movePhoto=(index,delta)=>{const target=index+delta;if(target<0||target>=photoItems.length)return;[photoItems[index],photoItems[target]]=[photoItems[target],photoItems[index]];renderPhotos()};
const removePhoto=index=>{const photo=photoItems[index];if(!photo)return;if(photo.kind==='saved')removedPhotos.push(photo);else if(photo.kind==='new'){URL.revokeObjectURL(photo.preview);newFiles=newFiles.filter(file=>file!==photo.file)}photoItems.splice(index,1);renderPhotos()};
ov.innerHTML=`<section class="modal"><div class="modal-head"><div><small class="kicker">IMÓVEIS</small><h2>${p?'Editar imóvel':'Novo imóvel'}</h2></div><button data-close aria-label="Fechar">×</button></div><form id="home-form" class="form"><div><label>Nome do anúncio</label><input name="titulo" value="${safe(p?.titulo||'')}" required placeholder="Casa Azul — Juquehy"></div><div><label>Apelido privado </label><input name="apelido_privado" value="${safe(p?.apelido_privado||'')}" placeholder="Casa da esquina"></div><div class="row"><div><label>Bairro</label><input name="bairro" value="${safe(p?.bairro||'')}"></div><div><label>Proprietário (interno)</label><input name="proprietario" list="owner-pick-list" value="${safe(p?.proprietario||'')}" placeholder="Nome do proprietário" autocomplete="off"><datalist id="owner-pick-list">${ownerOptionsHtml(p?.proprietario)}</datalist></div></div><div><label>Capacidade de hóspedes</label><input name="capacidade" type="number" min="1" value="${p?.capacidade||''}" required></div></div><div class="row"><div><label>Dormitórios</label><input name="dormitorios" type="number" min="0" value="${p?.dormitorios??''}" required></div><div><label>Suítes</label><input name="suites" type="number" min="0" value="${p?.suites??0}"></div></div><div><label>Distância da praia (m)</label><input name="distancia_praia" type="number" min="0" value="${p?.distancia_praia??''}"></div><section class="property-detail-editor"><h3>Características detalhadas</h3><div class="row"><div><label>Tipo de imóvel</label><select name="tipo_imovel"><option value="">Selecione</option>${['Casa','Apartamento','Cobertura','Condomínio','Flat','Chalé'].map(v=>'<option '+(p?.detalhes?.tipo_imovel===v?'selected':'')+'>'+v+'</option>').join('')}</select></div><div><label>Banheiros</label><input name="banheiros" type="number" min="0" value="${p?.detalhes?.banheiros??''}"></div></div><div class="row"><div><label>Vagas de garagem</label><input name="vagas" type="number" min="0" value="${p?.detalhes?.vagas??''}"></div><div><label>Área útil (m²)</label><input name="area_m2" type="number" min="0" value="${p?.detalhes?.area_m2??''}"></div></div><div class="row"><div><label>Check-in</label><input name="checkin" value="${safe(p?.detalhes?.checkin||'')}" placeholder="Ex.: 16h"></div><div><label>Check-out</label><input name="checkout" value="${safe(p?.detalhes?.checkout||'')}" placeholder="Ex.: 13h"></div></div><label>Configuração das camas</label><textarea name="camas" rows="2" placeholder="Ex.: Suíte 1: cama de casal e solteiro; suíte 2: cama de casal">${safe(Array.isArray(p?.camas)?p.camas.join('\n'):p?.detalhes?.camas||'')}</textarea><label>Regras e observações</label><textarea name="regras" rows="2" placeholder="Ex.: Não permite festas; levar roupa de cama e banho">${safe(p?.detalhes?.regras||'')}</textarea><label>Informações adicionais</label><textarea name="observacoes" rows="2" placeholder="O que mais o hóspede precisa saber?">${safe(p?.detalhes?.observacoes||'')}</textarea></section><div class="amenity-editor"><label>Comodidades que valorizam o imóvel</label><div class="amenity-checks">${amenityOptions.map(name=>'<label><input type="checkbox" data-amenity="'+safe(name)+'" '+(amenityOrder.includes(name)?'checked':'')+'> '+safe(name)+'</label>').join('')}<label><input type="checkbox" name="ativo" ${p?.ativo!==false?'checked':''}> Ativo</label></div><p>Você pode mudar a ordem abaixo. As quatro primeiras ficam em destaque no anúncio.</p><div id="amenity-order-slot">${amenityOrderHtml()}</div></div><div class="description-ai-head"><label>Descrição do imóvel</label><button type="button" class="btn secondary" id="generate-description">✦ Gerar descrição com IA</button></div><textarea name="descricao" rows="5">${safe(p?.descricao||'')}</textarea><small class="field-help">A IA usa os dados cadastrados e o rascunho digitado como base. Revise o texto antes de salvar.</small><div id="photo-manager-slot">${photoHtml()}</div><label class="upload-zone" for="home-photos"><span class="upload-icon">＋</span><b>Adicionar fotos</b><small>Toque para escolher uma ou várias imagens</small><small>JPG, PNG ou WebP · até 25 MB por foto</small></label><input id="home-photos" name="fotos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden><div><label>Vídeo do YouTube <small>(opcional)</small></label><input id="home-youtube" type="url" inputmode="url" placeholder="Cole o link do YouTube (youtube.com ou youtu.be)" value="${safe((photoItems.find(x=>mediaIsYouTube(x))||{}).url||'')}"><small class="field-help">O vídeo fica hospedado no YouTube e aparece incorporado no anúncio. Sem link, nenhuma opção de vídeo aparece. Apague o link para tirar o vídeo.</small></div><div class="actions"><button type="button" class="btn secondary" data-close>Cancelar</button><button class="btn primary" type="submit">${p?'Salvar alterações':'Cadastrar imóvel'}</button></div></form></section>`;
document.body.append(ov);ensureOwnerProfiles().then(()=>{const dl=ov.querySelector('#owner-pick-list');if(dl)dl.innerHTML=ownerOptionsHtml(ov.querySelector('[name="proprietario"]')?.value||'');});const descField=ov.querySelector('[name="descricao"]');if(descField)descField.addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='b'){e.preventDefault();const start=descField.selectionStart,end=descField.selectionEnd,selected=descField.value.slice(start,end);if(selected){descField.setRangeText('**'+selected+'**',start,end,'select')}else{descField.setRangeText('****',start,end,'end');descField.setSelectionRange(start+2,start+2)}}});const aiButton=ov.querySelector('#generate-description');if(aiButton)aiButton.onclick=()=>{if(!requireOnline('gerar descrição com IA'))return;const form=ov.querySelector('#home-form'),fd=new FormData(form),draft=String(fd.get('descricao')||'').trim(),details={titulo:fd.get('titulo'),bairro:fd.get('bairro'),capacidade:fd.get('capacidade'),dormitorios:fd.get('dormitorios'),suites:fd.get('suites'),distancia_praia:fd.get('distancia_praia'),comodidades:amenityOrder,tipo_imovel:fd.get('tipo_imovel'),banheiros:fd.get('banheiros'),vagas:fd.get('vagas'),area_m2:fd.get('area_m2'),camas:fd.get('camas'),checkin:fd.get('checkin'),checkout:fd.get('checkout'),regras:fd.get('regras'),observacoes:draft?('Rascunho da descrição, escrito pelo corretor — use como base e melhore: '+draft+(String(fd.get('observacoes')||'').trim()?'\nInformações adicionais: '+String(fd.get('observacoes')||'').trim():'')):fd.get('observacoes'),ar_condicionado:amenityOrder.includes('Ar-condicionado'),wifi:amenityOrder.includes('Wi-Fi'),pet_friendly:amenityOrder.includes('Pet friendly'),piscina_privativa:amenityOrder.includes('Piscina privativa'),cozinha_equipada:amenityOrder.includes('Cozinha equipada'),maquina_lavar:amenityOrder.includes('Máquina de lavar'),sala_jogos:amenityOrder.includes('Sala de jogos'),berco_infantil:amenityOrder.includes('Berço infantil'),varanda:amenityOrder.includes('Varanda')||amenityOrder.includes('Sacada'),vista_mar:amenityOrder.includes('Vista para o mar')};if(!details.titulo&&!draft&&!details.comodidades.length){say('Preencha alguns dados do imóvel (ou escreva um rascunho da descrição) antes de gerar.',true);return}if(descGen){say('A descrição já está sendo gerada em segundo plano.',true);return}uxSetBusy(aiButton,true,'Gerando em segundo plano…');const gen={draft};descGen=gen;(async()=>{try{const session=await db.auth.getSession();const response=await fetch('/api/generate-description',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+(session.data.session?.access_token||'')},body:JSON.stringify({property:details})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível gerar a descrição.');const text=String(result.description||'').trim();if(!text)throw new Error('A IA não devolveu uma descrição.');if(descGen!==gen)return;if(document.body.contains(ov)){const ta=form.elements.descricao;if(ta&&ta.value.trim()===draft){ta.value=text;say('Descrição gerada. Revise antes de salvar.')}else say('Descrição gerada, mas o texto foi alterado — toque em Gerar novamente para aplicar.',true)}else if(savedWhileGenerating){const swg=savedWhileGenerating;if(String(swg.descricao||'').trim()===draft){const realId=swg.tempId?resolvedHomeIds[swg.tempId]:swg.homeId;if(realId)applyGeneratedDescription(realId,{text:text,draft:draft});else if(swg.tempId)pendingDescByTempId[swg.tempId]={text:text,draft:draft}}}}catch(error){if(document.body.contains(ov))say(error.message||'Falha ao gerar descrição.',true)}finally{if(descGen===gen)descGen=null;uxSetBusy(aiButton,false)}})();};ov.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>{uxClose(ov,()=>newFiles.forEach(file=>URL.revokeObjectURL(file.preview)))});wirePhotos();ov.querySelectorAll('[data-amenity]').forEach(input=>input.onchange=()=>{const name=input.dataset.amenity;if(input.checked&&!amenityOrder.includes(name))amenityOrder.push(name);else if(!input.checked)amenityOrder=amenityOrder.filter(x=>x!==name);renderAmenities()});renderAmenities();
ov.querySelector('#home-youtube').onchange=e=>{const videoUrl=e.target.value.trim();const existing=photoItems.filter(x=>mediaIsYouTube(x));if(videoUrl&&!videoEmbedUrl(videoUrl)){say('Cole um link do YouTube (youtube.com ou youtu.be).',true);e.target.value=(existing[0]||{}).url||'';return}for(const item of existing){photoItems.splice(photoItems.indexOf(item),1);if(item.kind==='saved')removedPhotos.push(item)}if(videoUrl){const same=existing.find(x=>x.url===videoUrl);if(same&&same.kind==='saved'){photoItems.push(same);removedPhotos.splice(removedPhotos.indexOf(same),1)}else photoItems.push({kind:'video',url:videoUrl,legenda:'VIDEO'})}};
ov.querySelector('[name="fotos"]').onchange=e=>{const files=Array.from(e.target.files||[]);if(files.some(file=>!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024)){say('Use fotos JPG, PNG ou WebP de até 25 MB cada.',true);e.target.value='';return}for(const file of files){file.preview=URL.createObjectURL(file);newFiles.push(file);photoItems.push({kind:'new',file,preview:file.preview})}e.target.value='';renderPhotos();if(!isOnline())say('Foto nova só sobe com internet. Os campos do imóvel salvam offline normalmente.',true)};ov.querySelector('#home-form').onsubmit=async e=>{
 e.preventDefault();
 const f=new FormData(e.target),d={titulo:f.get('titulo').trim(),apelido_privado:String(f.get('apelido_privado')||'').trim()||null,bairro:f.get('bairro').trim()||null,proprietario:f.get('proprietario').trim()||null,updated_at:new Date().toISOString(),capacidade:Number(f.get('capacidade')),dormitorios:Number(f.get('dormitorios')),suites:Number(f.get('suites')||0),distancia_praia:f.get('distancia_praia')?Number(f.get('distancia_praia')):null,comodidades:amenityOrder,camas:String(f.get('camas')||'').split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),detalhes:{tipo_imovel:String(f.get('tipo_imovel')||''),banheiros:Number(f.get('banheiros')||0),vagas:Number(f.get('vagas')||0),area_m2:Number(f.get('area_m2')||0),checkin:String(f.get('checkin')||''),checkout:String(f.get('checkout')||''),camas:String(f.get('camas')||''),regras:String(f.get('regras')||''),observacoes:String(f.get('observacoes')||''),ar_condicionado:amenityOrder.includes('Ar-condicionado'),wifi:amenityOrder.includes('Wi-Fi'),pet_friendly:amenityOrder.includes('Pet friendly'),piscina_privativa:amenityOrder.includes('Piscina privativa'),vaga_garagem:amenityOrder.includes('Vaga de garagem'),cozinha_equipada:amenityOrder.includes('Cozinha equipada'),maquina_lavar:amenityOrder.includes('Máquina de lavar'),sala_jogos:amenityOrder.includes('Sala de jogos'),berco_infantil:amenityOrder.includes('Berço infantil'),varanda:amenityOrder.includes('Varanda')||amenityOrder.includes('Sacada'),vista_mar:amenityOrder.includes('Vista para o mar')},piscina:amenityOrder.includes('Piscina'),churrasqueira:amenityOrder.includes('Churrasqueira'),area_gourmet:amenityOrder.includes('Área gourmet'),servico_praia:amenityOrder.includes('Serviço de praia'),ativo:f.has('ativo'),descricao:f.get('descricao').trim()||null};
 if(!isOnline()||!sessionValid){
  /* Edição offline permitida e enfileirada (Andre, 2026-12-18):
   * texto, capacidade, comodidades, status etc. salvam sem internet
   * e sincronizam quando ela voltar. Foto nova/remover/reordenar e
   * imóvel novo precisam de conexão, com aviso claro. */
  if(!p?.id||String(p.id).startsWith('tmp-')){say('Sem internet: cadastrar imóvel novo precisa de conexão. Editar os que já estão salvos funciona offline.',true);return;}
  const savedOrder=state.photos.filter(x=>x.imovel_id===p.id).slice().sort((a,b)=>Number(a.ordem||0)-Number(b.ordem||0)).map(x=>x.id).join('|');
  const currentOrder=photoItems.filter(x=>x.kind==='saved').map(x=>x.id).join('|');
  const photoChanged=newFiles.length>0||removedPhotos.length>0||savedOrder!==currentOrder||photoItems.some(x=>x.crop&&x.crop.applied);
  if(photoChanged&&!confirm('Sem internet: foto nova, remover ou reordenar fotos precisa de conexão e NÃO vai salvar agora.\n\nSalvar só os campos do imóvel (texto, capacidade, comodidades…) na fila offline?'))return;
  const home=state.homes.find(h=>h.id===p.id)||p;
  const fields={...d};delete fields.updated_at;
  await enqueueHomeEdit(home,fields);
  Object.assign(home,fields);
  await snapshotNow();
  await updatePendingCount();
  uxClose(ov);
  shell();
  say('Alterações guardadas (offline — sincroniza quando a conexão voltar).');
  return;
 }
 const submit=e.target.querySelector('button[type="submit"]');
 uxSetBusy(submit,true,'Salvando…');
 const tempId=p?.id||('tmp-'+crypto.randomUUID());
 if(descGen)savedWhileGenerating={homeId:p?.id||null,tempId:p?null:tempId,descricao:d.descricao||''};
 const draft={d:d,p:p?{...p}:null,realId:p?.id||null,tempId:tempId,isEdit:!!p,photoItems:photoItems,removedPhotos:[...removedPhotos],newFiles:[...newFiles]};
 const firstImageIndex=photoItems.findIndex(photo=>!mediaIsVideo(photo));
 const optimisticPhotos=[];
 photoItems.forEach((photo,i)=>{
  const isCover=!mediaIsVideo(photo)&&i===firstImageIndex;
  if(photo.kind==='saved'){
   const sp=state.photos.find(x=>x.id===photo.id);
   if(sp){photo._oldOrder=sp.ordem;photo._oldCover=sp.capa;sp.ordem=i;sp.capa=isCover;sp._pending=true;}
  }else{
   const op={id:'tmp-photo-'+tempId+'-'+i,imovel_id:tempId,url:photo.preview||photo.url,legenda:photo.kind==='video'?'VIDEO':(photo.file?photo.file.name:'Foto'),ordem:i,capa:isCover,_pending:true};
   photo._optimistic=op;optimisticPhotos.push(op);
  }
 });
 const removedIds=new Set(removedPhotos.map(x=>x.id));
 if(removedIds.size)syncRemovedPhotoIds[tempId]=removedIds;
 state.photos=state.photos.filter(x=>!removedIds.has(x.id));
 state.photos.push(...optimisticPhotos);
 const optimisticHome={...d,id:tempId,created_at:p?.created_at||new Date().toISOString(),_syncing:true,_optimistic:true};
 if(p){const idx=state.homes.findIndex(h=>h.id===p.id);if(idx>=0)state.homes[idx]=optimisticHome;else state.homes.unshift(optimisticHome)}
 else state.homes.unshift(optimisticHome);
 bgSync[tempId]={total:photoItems.length+removedPhotos.length,done:0,failed:0};
 uxClose(ov);
 shell();
 saveHomeInBackground(draft);
};
}
/* SALVAMENTO EM BACKGROUND (cadastrar/editar): o registro do imovel e
 * salvo primeiro; as midias sobem depois, em paralelo e com retry. */
async function saveHomeInBackground(draft){
 const {d,photoItems,removedPhotos,tempId,isEdit,realId}=draft;
 let savedId=null;
 try{
  const r=isEdit?await dbOk(db.from('mare_imoveis').update(d).eq('id',realId).select('id').single()):await dbOk(db.from('mare_imoveis').insert(d).select('id').single());
  savedId=isEdit?realId:r.data.id;
  if(!isEdit){
   resolvedHomeIds[tempId]=savedId;
   const home=state.homes.find(h=>h.id===tempId);if(home)home.id=savedId;
   state.photos.forEach(f=>{if(f.imovel_id===tempId)f.imovel_id=savedId});
   if(bgSync[tempId]){bgSync[savedId]=bgSync[tempId];delete bgSync[tempId];}
   if(syncRemovedPhotoIds[tempId]){syncRemovedPhotoIds[savedId]=syncRemovedPhotoIds[tempId];delete syncRemovedPhotoIds[tempId];}
   const syncEl=document.querySelector('[data-sync-home="'+CSS.escape(tempId)+'"]');if(syncEl)syncEl.dataset.syncHome=savedId;
   if(pendingDescByTempId[tempId]){const pd=pendingDescByTempId[tempId];delete pendingDescByTempId[tempId];applyGeneratedDescription(savedId,pd);}
  }
  const home=state.homes.find(h=>h.id===savedId);if(home)delete home._syncing;
 }catch(error){
  /* Rede caiu no meio do salvamento de uma EDIÇÃO: os campos vão
   * para a fila offline (nada se perde); foto nova continua
   * precisando de internet e fica pendente para tentar de novo. */
  if(isEdit&&draft.p&&isNetworkError(error)){
   const fields={...d};delete fields.updated_at;
   await enqueueHomeEdit(draft.p,fields);
   const home=state.homes.find(h=>h.id===realId);
   if(home){Object.assign(home,fields);delete home._syncing;}
   delete bgSync[tempId];delete bgSync[realId];
   await snapshotNow();await updatePendingCount();
   if(state.page==='imoveis')shell();
   say('Conexão caiu — alterações guardadas offline e sincronizam quando ela voltar.',true);
   return;
  }
  rollbackOptimisticSave(draft);
  restoreDraft=draft;
  if(state.page==='imoveis')shell();
  homeModal({...d,id:isEdit?realId:null});
  say('Não foi possível salvar: '+(error.message||'erro de conexão')+'. Seus dados foram mantidos — confira e toque em Salvar novamente.',true);
  return;
 }
 let sync=null;
 try{sync=await syncHomeMedia(savedId,photoItems,removedPhotos);
  const newIds=classifyAfterSync[savedId]||[];delete classifyAfterSync[savedId];
  if(newIds.length)tagPhotosByIds(newIds).catch(()=>{});
 }
 catch(error){sync=bgSync[savedId]||{total:photoItems.length+removedPhotos.length,done:0,failed:photoItems.length};}
 const failed=sync?sync.failed:0;
 if(bgSync[savedId]===sync)delete bgSync[savedId];
 delete syncRemovedPhotoIds[savedId];
 refreshCardCover(savedId);
 paintSyncLine(savedId);
 draft.photoItems.forEach(ph=>{if(ph._uploaded&&ph.file&&ph.file.preview){try{URL.revokeObjectURL(ph.file.preview)}catch(e){}}});
 if(failed){
  const n=(pendingMedia[savedId]||[]).length;
  say('Imóvel salvo, mas '+(n||failed)+' '+((n||failed)===1?'mídia não foi enviada':'mídias não foram enviadas')+' (confira o tamanho do arquivo). Edite o imóvel para tentar de novo.',true);
 }else{
  say((isEdit?'Imóvel atualizado.':'Imóvel cadastrado.')+(photoItems.length?' Mídias organizadas e capa definida.':''));
 }
 snapshotNow();
}
function rollbackOptimisticSave(draft){
 const {tempId,isEdit,realId,photoItems,removedPhotos}=draft;
 if(isEdit){
  const idx=state.homes.findIndex(h=>h.id===realId);
  if(idx>=0&&draft.p)state.homes[idx]=draft.p;
  for(const photo of photoItems){
   if(photo.kind==='saved'){
    const sp=state.photos.find(x=>x.id===photo.id);
    if(sp){if(photo._oldOrder!==undefined)sp.ordem=photo._oldOrder;if(photo._oldCover!==undefined)sp.capa=photo._oldCover;delete sp._pending;}
   }
  }
 }else{
  state.homes=state.homes.filter(h=>h.id!==tempId);
 }
 state.photos=state.photos.filter(f=>!String(f.id||'').startsWith('tmp-photo-'));
 for(const r of removedPhotos){const row={...r};delete row.kind;delete row._optimistic;if(!state.photos.some(x=>x.id===row.id))state.photos.push(row);}
 delete bgSync[tempId];if(isEdit)delete bgSync[realId];
 delete syncRemovedPhotoIds[tempId];if(isEdit)delete syncRemovedPhotoIds[realId];
}
const classifyAfterSync={};
async function syncHomeMedia(homeId,items,removed){
 const sync=bgSync[homeId]||(bgSync[homeId]={total:items.length+removed.length,done:0,failed:0});
 sync.total=items.length+removed.length;
 const failedItems=[];
 const finish=ok=>{sync.done++;if(!ok)sync.failed++;paintSyncLine(homeId);};
 for(const photo of removed){
  let ok=false;
  try{await withRetry(()=>dbOk(db.from('mare_fotos_imovel').delete().eq('id',photo.id)));ok=true;}
  catch(e){}
  const set=syncRemovedPhotoIds[homeId];if(set){set.delete(photo.id);if(!set.size)delete syncRemovedPhotoIds[homeId];}
  finish(ok);
 }
 const firstImageIndex=items.findIndex(photo=>!mediaIsVideo(photo));
 let next=0;
 const runOne=async()=>{
  while(next<items.length){
   const i=next++;const photo=items[i],isCover=!mediaIsVideo(photo)&&i===firstImageIndex;
   try{await withRetry(()=>processHomeMediaItem(homeId,photo,i,isCover));photo._uploaded=true;finish(true);}
   catch(e){
    failedItems.push(photo);
    if(photo.kind==='saved'){const sp=state.photos.find(x=>x.id===photo.id);if(sp){if(photo._oldOrder!==undefined)sp.ordem=photo._oldOrder;if(photo._oldCover!==undefined)sp.capa=photo._oldCover;delete sp._pending;}}
    finish(false);
   }
  }
 };
 await Promise.all([runOne(),runOne(),runOne()]);
 const keep=failedItems.filter(x=>x.kind==='new'||x.kind==='video');
 if(keep.length)pendingMedia[homeId]=(pendingMedia[homeId]||[]).concat(keep);
 return sync;
}
async function processHomeMediaItem(homeId,photo,i,isCover){
 if(photo.kind==='saved'){
  if(mediaIsYouTube(photo)){
   await dbOk(db.from('mare_fotos_imovel').update({ordem:i,capa:false,legenda:'VIDEO'}).eq('id',photo.id));
   const sp=state.photos.find(f=>f.id===photo.id);if(sp){sp.ordem=i;sp.capa=false;sp.legenda='VIDEO';delete sp._pending;}
   return;
  }
  const savedCrop=photo.crop||readPhotoCrop(photo.url);let savedUrl=photoUrlWithCrop(photo.url);
  if(cropWasAdjusted(savedCrop))savedUrl=await uploadCroppedPhoto(photo.preview||photo.url,savedCrop,homeId);
  await dbOk(db.from('mare_fotos_imovel').update({ordem:i,capa:isCover,url:savedUrl}).eq('id',photo.id));
  const sp=state.photos.find(f=>f.id===photo.id);if(sp){sp.ordem=i;sp.capa=isCover;sp.url=savedUrl;delete sp._pending;}
  return;
 }
 if(photo.kind==='video'){
  const r=await dbOk(db.from('mare_fotos_imovel').insert({imovel_id:homeId,user_id:state.user.id,url:photo.url,legenda:'VIDEO',ordem:i,capa:false}).select('id,imovel_id,ordem,url,legenda,capa'));
  applySavedPhoto(homeId,photo,r.data);
  return;
 }
 const file=photo.file,path=state.user.id+'/'+homeId+'/'+crypto.randomUUID()+'-'+file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
 await dbOk(db.storage.from('mare-imoveis').upload(path,file,{contentType:file.type,upsert:false}));
 const publicUrl=db.storage.from('mare-imoveis').getPublicUrl(path).data.publicUrl;
 let finalPhotoUrl=publicUrl;
 if(cropWasAdjusted(photo.crop))finalPhotoUrl=await uploadCroppedPhoto(photo.preview,photo.crop,homeId);
 const legenda=file.name;
 const r=await dbOk(db.from('mare_fotos_imovel').insert({imovel_id:homeId,user_id:state.user.id,url:finalPhotoUrl,legenda,ordem:i,capa:isCover}).select('id,imovel_id,ordem,url,legenda,capa'));
 applySavedPhoto(homeId,photo,r.data);
 (classifyAfterSync[homeId]=classifyAfterSync[homeId]||[]).push(r.data.id);
}
function applySavedPhoto(homeId,photo,row){
 const op=photo._optimistic;
 if(op){op.id=row.id;op.url=row.url;op.ordem=row.ordem;op.capa=!!row.capa;if(row.legenda)op.legenda=row.legenda;delete op._pending;}
 else state.photos.push({id:row.id,imovel_id:homeId,url:row.url,legenda:row.legenda,ordem:row.ordem,capa:!!row.capa});
}
async function applyGeneratedDescription(homeId,pd){
 try{
  const home=state.homes.find(h=>h.id===homeId);
  if(home&&String(home.descricao||'').trim()!==String(pd.draft||'').trim())return;
  await dbOk(db.from('mare_imoveis').update({descricao:pd.text}).eq('id',homeId));
  if(home)home.descricao=pd.text;
  say('Descrição gerada e salva no imóvel.');
 }catch(e){}
}
function refreshCardCover(homeId){
 const line=document.querySelector('[data-sync-home="'+CSS.escape(String(homeId))+'"]');
 const card=line?line.closest('.home-card'):null;if(!card)return;
 const gallery=state.photos.filter(f=>f.imovel_id===homeId&&!mediaIsVideo(f)).sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0));
 const imgs=[...card.querySelectorAll('.cover img')];
 imgs.forEach((img,i)=>{if(gallery[i]&&img.getAttribute('src')!==gallery[i].url)img.src=gallery[i].url;});
 const coverEl=card.querySelector('.cover');
 const video=state.photos.find(f=>f.imovel_id===homeId&&mediaIsYouTube(f));
 const poster=video?mediaPosterUrl(video):'';
 if(coverEl&&poster&&coverEl.querySelector('.video-cover')&&!coverEl.querySelector('.video-cover img')){
  coverEl.innerHTML='<span class="video-cover has-poster"><img src="'+safe(poster)+'" alt="Capa do vídeo" loading="lazy" decoding="async"><span class="video-play">▶</span></span>';
 }
}
/* DATA LOADER: consulta o Supabase sem alterar registros existentes.
 * Nunca deixa a tela em branco: mostra "carregando" e, se falhar, mostra
 * o erro com botão de tentar de novo. */
let loadRunning=false,loadQueued=false;
async function load(){
 if(!state.user)return;
 if(loadRunning){loadQueued=true;return;}
 loadRunning=true;
 try{await loadInner();}finally{loadRunning=false;if(loadQueued){loadQueued=false;load();}}
}
async function loadInner(){
 /* Sem rede ou sem sessão válida (token vencido offline): mostra o
  * snapshot salvo e NÃO tenta rede nem apaga nada. Termos v1 seguem
  * valendo, mas o download do snapshot não depende deles. */
 if(!isOnline()||!sessionValid){
  if(!state.homes.length){
   const snap=await loadSnapshot(state.user.id);
   if(snap)applySnapshot(snap);
  }
  state.loading=false;state.loadError=null;
  shell();updatePendingCount();
  if(sessionValid)gateTerms();
  return;
 }
 /* Trava pós-login: equipe ou corretor do admin, senão barra com
  * mensagem + logout antes de buscar qualquer dado do catálogo. */
 if(!await ensureBancoImobAccess())return;
 /* Local-first também online: se já há snapshot na tela, ele fica
  * visível enquanto o servidor responde (sem skeleton por cima). */
 const hadLocal=state.homes.length>0;
 state.loading=!hadLocal;state.loadError=null;uxProgressStart();
  try{const profileResult=await db.from('mare_broker_profiles').select('display_name,whatsapp,creci,photo_url,creci_document_url,instagram_handle,instagram_url,access_level,can_view_owner_data').eq('user_id',state.user.id).maybeSingle();state.brokerProfile=profileResult.error?brokerProfileDefaults():{...brokerProfileDefaults(),...(profileResult.data||{})}}catch{state.brokerProfile=brokerProfileDefaults()}
 if(state.user)shell();refreshProfileNavAvatar();
 try{
  /* Fotos paginadas: o PostgREST corta a consulta em 1000 linhas, e o
   * selo de fotos sem cômodo mostrava "1000" como se fosse o total. */
  const fetchAllPhotos=async()=>{const all=[];for(let from=0;;from+=1000){const page=await db.from('mare_fotos_imovel').select('*').order('ordem',{ascending:true}).order('id',{ascending:true}).range(from,from+999);if(page.error)return{data:all,error:page.error};all.push(...(page.data||[]));if(!page.data||page.data.length<1000)break;}return{data:all,error:null};};
   const accessLevel=brokerAccessLevel();
   const reservationsQuery=['minimo','intermediario'].includes(accessLevel)?db.from('mare_reservas_calendario').select('*').order('data_inicio',{ascending:true}):db.from('mare_reservas').select('*').order('data_inicio',{ascending:true});
   const pricesQuery=accessLevel==='maximo'?db.from('mare_precos_imovel').select('*'):Promise.resolve({data:[],error:null});
   const homesQuery=accessLevel==='maximo'?db.rpc('mare_get_imoveis_completos').order('created_at',{ascending:false}):db.from('mare_imoveis_publicos').select('*').order('created_at',{ascending:false});
   const [h,f,dismissals,reservations,prices]=await Promise.all([homesQuery,fetchAllPhotos(),db.from('mare_review_dismissals').select('imovel_id,dismissed_updated_at').eq('user_id',state.user.id),reservationsQuery,pricesQuery]);
  if(h.error)throw new Error(h.error.message);
  /* Servidor devolveu vazio mas há snapshot cheio: é falha de
   * auth/RLS, não "apagaram tudo" — mantém o salvo, nunca sobrescreve. */
  if(!(h.data||[]).length&&hadLocal)throw new Error('resposta vazia do servidor');
  {const serverHomes=h.data||[];const serverPhotos=f.error?[]:(f.data||[]);const keepHomes=state.homes.filter(h=>h._syncing&&!serverHomes.some(x=>x.id===h.id));const keepPhotos=state.photos.filter(f=>f._pending&&[...serverHomes,...keepHomes].some(x=>x.id===f.imovel_id));const removedIds=new Set(Object.values(syncRemovedPhotoIds).flatMap(s=>[...s]));state.homes=[...serverHomes,...keepHomes];state.photos=[...serverPhotos.filter(x=>!removedIds.has(x.id)),...keepPhotos];}state.reviewDismissals=dismissals.error?[]:(dismissals.data||[]);state.reservations=reservations.error?[]:(reservations.data||[]);state.prices=prices.error?[]:(prices.data||[]);
  if(reservations.error)say('Não foi possível carregar o calendário: '+reservations.error.message,true);
  if(prices.error)say('Não foi possível carregar os preços: '+prices.error.message,true);
  state.offlineSnapshot=false;
  /* Fila pendente reaplicada por cima + snapshot gravado (aguardado)
   * + download verificado de todos os anúncios, tudo ANTES dos
   * termos: snapshot independe de termos aceitos. */
  applyQueueOverlay(await listQueue(state.user.id));
  await snapshotNow();
  state.loading=false;
 }catch(error){
  state.loading=false;
  if(!state.homes.length){
   const snap=state.user?await loadSnapshot(state.user.id):null;
   if(snap){applySnapshot(snap);state.loadError=null;say('Sem conexão com o servidor — mostrando os dados salvos neste aparelho.',true);}
   else{
    state.loadError=error?.message||'Falha de conexão';
    say('Não foi possível carregar os imóveis: '+state.loadError,true);
   }
  }else{
   state.loadError=null;
   if(!isOnline())updatePendingCount();
  }
 }
 uxProgressStop();
 if(state.user){await refreshAccountSwitchStatus();shell();ensureOwnerProfiles(true);refreshPendingReviewCounts();registerServiceWorker();syncPush(db);const pushTarget=new URLSearchParams(location.search).get('push');if(pushTarget){history.replaceState(null,'',location.pathname);if(pushTarget==='acessos'){state.page='acessos';shell()}else if(pushTarget==='avaliacoes'){openPendingReviews()}}updatePendingCount();if(isOnline()&&sessionValid)syncQueue();gateTerms();}
}
/* Skeleton de Imóveis na MESMA forma da tela real: mesmo cabeçalho,
 * busca, Lista/Grade, filtro de situação, painel de filtros fechado e
 * a fileira toda de cartões usando as classes reais (.cards/.home-card),
 * então altura/largura/colunas são idênticas por construção e nada pula
 * quando o conteúdo entra. Quantidade preenche a tela. */
function skeletonHomeCardHtml(){
 return '<div class="home-swipe-wrap" aria-hidden="true"><article class="home-card skel-home-card">'
  +'<div class="cover skeleton skel-cover"></div>'
  +'<p class="private-alias skel-alias"><span class="skeleton skel-line skel-w-alias"></span></p>'
  +'<div class="card-body">'
  +'<h3 class="skel-h3"><span class="skeleton skel-line skel-w-title"></span></h3>'
  +'<p class="card-description skel-desc"><span class="skeleton skel-line"></span><span class="skeleton skel-line skel-w-desc2"></span></p>'
  +'<div class="facts skel-facts"><span class="skeleton skel-line skel-w-facts"></span></div>'
  +'<div class="card-foot"><div class="card-actions"><span class="skeleton skel-btn"></span><span class="skeleton skel-btn skel-btn-menu"></span></div></div>'
  +'</div></article></div>';
}
function loadingHtml(){
 const list=state.viewMode==='list';
 const cols=list?1:(window.innerWidth>1050?3:(window.innerWidth>700?2:1));
 const rows=list?Math.max(8,Math.min(16,Math.ceil(window.innerHeight/96)+2)):Math.max(2,Math.ceil(window.innerHeight/430));
 const count=cols*rows;
 return '<div data-skel aria-busy="true" aria-label="Carregando imóveis">'
  +'<div class="heading imoveis-heading"><div><small class="kicker">CATÁLOGO</small><h1>Imóveis</h1></div></div>'
  +'<div class="toolbar"><div class="search-box"><input type="search" disabled aria-hidden="true" placeholder="Buscar por nome, apelido ou bairro…" tabindex="-1"></div>'
  +'<div class="view-switch" aria-hidden="true"><button type="button" disabled class="'+(state.viewMode==='list'?'active':'')+'">☷ Lista</button><button type="button" disabled class="'+(state.viewMode==='grid'?'active':'')+'">▦ Grade</button></div></div>'
  +'<div class="status-filter" aria-hidden="true"><button type="button" disabled aria-pressed="'+String(state.statusFilter==='todos')+'">Todos</button><button type="button" disabled aria-pressed="'+String(state.statusFilter==='disponivel')+'">Disponíveis</button><button type="button" disabled aria-pressed="'+String(state.statusFilter==='reservado')+'">Reservados</button><button type="button" disabled aria-pressed="'+String(state.statusFilter==='arquivado')+'">Arquivados</button></div>'
  +'<details class="rental-filter-panel"><summary><span>⌕ Filtros de hospedagem</span><small>Combine localização, capacidade, quartos e comodidades</small></summary></details>'
  +homeSortBarHtml()
  +'<div class="cards '+(list?'cards-list':'cards-grid')+'">'+Array.from({length:count},skeletonHomeCardHtml).join('')+'</div>'
  +'</div>';
}
function loadErrorHtml(){return '<div class="empty load-error"><b>Não foi possível carregar os imóveis.</b><br><span>'+safe(state.loadError||'Falha de conexão. Verifique a internet e tente novamente.')+'</span><br><br><button type="button" class="btn primary" data-retry-load>Tentar novamente</button></div>'}
function renderPageError(error){
 const html='<div class="empty load-error"><b>Algo deu errado ao mostrar esta página.</b><br><span>'+safe(error?.message||'Erro inesperado.')+'</span><br><br><button type="button" class="btn primary" onclick="location.reload()">Recarregar a página</button></div>';
 const c=document.querySelector('#content');
 if(c)c.innerHTML=html;
 else if(!document.querySelector('#login'))app.innerHTML='<main class="main"><section class="content">'+html+'</section></main>';
}
if(!window.__bancoimobErrorBound){window.__bancoimobErrorBound=true;window.addEventListener('unhandledrejection',e=>{if(!document.querySelector('#login')&&(!document.querySelector('#content')||!document.querySelector('#content').innerHTML.trim()))renderPageError(e.reason instanceof Error?e.reason:new Error('Falha ao carregar os dados.'))});}

/* Descrição longa no anúncio: prévia ~5 linhas com fade e Ver
 * mais/Ver menos (altura interrompível); se couber, sem botão. */
function wireDescriptionExpand(root){
 const box=root&&root.querySelector('[data-description]');if(!box)return;
 const body=box.querySelector('.description-body'),btn=box.querySelector('.description-toggle');
 if(!body||!btn)return;
 const collapsedPx=()=>{const p=body.querySelector('p');const lh=p?parseFloat(getComputedStyle(p).lineHeight)||28:28;return Math.round(lh*5)};
 const checkFit=()=>{if(body.classList.contains('is-collapsed')&&body.scrollHeight<=collapsedPx()+4){body.classList.remove('is-collapsed');btn.remove()}};
 checkFit();
 btn.onclick=()=>{
  const opening=body.classList.contains('is-collapsed');
  if(body._descAnim){body._descAnim.cancel();body._descAnim=null}
  const from=body.offsetHeight;body.classList.remove('is-collapsed');
  const to=opening?body.scrollHeight:collapsedPx();
  btn.setAttribute('aria-expanded',String(opening));btn.textContent=opening?'Ver menos':'Ver mais';
  if(uxReducedMotion()||!body.animate||Math.abs(to-from)<2){body.style.height='';if(!opening)body.classList.add('is-collapsed');return}
  body.style.height=from+'px';body.style.overflow='hidden';
  const anim=body.animate([{height:from+'px'},{height:to+'px'}],{duration:340,easing:'cubic-bezier(.22,1,.36,1)'});
  body._descAnim=anim;
  anim.onfinish=()=>{body._descAnim=null;body.style.height='';body.style.overflow='';if(!opening)body.classList.add('is-collapsed')};
  anim.oncancel=()=>{body.style.height='';body.style.overflow=''};
 };
}
async function publicListingPage(id){
 app.innerHTML='<main class="public-listing" aria-busy="true" aria-label="Carregando anúncio"><div class="skeleton skeleton-hero"></div><div class="skeleton skeleton-line skeleton-line-wide"></div><div class="skeleton skeleton-line"></div><div class="skeleton skeleton-line skeleton-line-short"></div></main>';
 let p=null,offlineNote=false;
 if(isOnline()){
  try{
   const {data,error}=await db.rpc('mare_public_listing',{p_imovel_id:id});
   if(!error&&data)p=data;
  }catch(e){/* sem rede de verdade: cai para o snapshot abaixo */}
 }
 if(!p){
  /* Offline: abre QUALQUER anúncio salvo no aparelho (snapshot da
   * última conta, até 5 fotos) em vez de "indisponível". */
  const accountId=lastAccountId();
  const snap=accountId?await loadSnapshot(accountId):null;
  const home=snap?(snap.homes||[]).find(h=>h.id===id):null;
  if(home){
   offlineNote=true;
   p={...home,fotos:(snap.photos||[]).filter(f=>f.imovel_id===id)};
  }
 }
 if(!p){app.innerHTML='<main class="public-listing"><a href="/">BancoImob</a><h1>Anúncio indisponível</h1><p>Este link pode estar incorreto ou o imóvel não está mais publicado.</p></main>';return}
 const media=(Array.isArray(p.fotos)?p.fotos:[]).filter(f=>f.url);
 const photos=media.filter(f=>!mediaIsVideo(f));
 const videos=media.filter(f=>mediaIsYouTube(f));
 const orderedPhotos=[...photos].sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa)));
 const hero=orderedPhotos[0]||null,otherPhotos=orderedPhotos.slice(1);
 const heroVideo=videos[0]||null;
 const heroHtml=hero?'<figure class="public-hero"><img src="'+safe(hero.url)+'" alt="Foto principal do imóvel" fetchpriority="high" decoding="async"></figure>':heroVideo?'<figure class="public-hero public-hero-video">'+mediaMarkup(heroVideo,0)+'</figure>':'<div class="public-no-photo">Fotos em breve</div>';
 const galleryItems=otherPhotos.map((f,i)=>'<img src="'+safe(f.url)+'" alt="Foto do imóvel" loading="lazy" decoding="async">').join('')+videos.map((v,i)=>'<figure class="public-video">'+mediaMarkup(v,i)+'</figure>').join('');
 const galleryHtml=galleryItems?'<div class="public-gallery">'+galleryItems+'</div>':'';
 const d=p.detalhes||{};const dormN=Number(p.dormitorios)||0,suitesN=Number(p.suites)||0,dormLabel=dormN===1?'1 dormitório':dormN+' dormitórios',suitesLabel=suitesN===1?'1 suíte':suitesN+' suítes',dormSuites=dormN&&suitesN?(dormN===suitesN?suitesLabel:suitesN<dormN?dormLabel+', sendo '+suitesLabel:dormLabel+' · '+suitesLabel):dormN?dormLabel:suitesN?suitesLabel:'';const facts=[dormSuites,p.capacidade?p.capacidade+' hóspedes':'',d.banheiros?d.banheiros+' banheiros':'',d.vagas?d.vagas+' vagas':'',d.area_m2?d.area_m2+' m²':'',p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m da praia':''].filter(Boolean);
 const amenityItems=[...(Array.isArray(p.comodidades)?p.comodidades:[]),p.piscina?'Piscina':'',p.churrasqueira?'Churrasqueira':'',p.area_gourmet?'Área gourmet':'',p.servico_praia?'Serviço de praia':'',d.ar_condicionado?'Ar-condicionado':'',d.wifi?'Wi-Fi':'',d.pet_friendly?'Pet friendly':'',d.piscina_privativa?'Piscina privativa':'',d.cozinha_equipada?'Cozinha equipada':'',d.maquina_lavar?'Máquina de lavar':'',d.sala_jogos?'Sala de jogos':'',d.berco_infantil?'Berço infantil':'',d.varanda?'Varanda / sacada':'',d.vista_mar?'Vista para o mar':''].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i);
 const amenitiesHtml=amenityItems.length?'<section class="public-amenities-section"><h2>Comodidades</h2><div class="public-amenities">'+amenityItems.map(a=>'<span>'+safe(a)+'</span>').join('')+'</div></section>':'';const extraFacts=[d.tipo_imovel,d.checkin?'Check-in '+d.checkin:'',d.checkout?'Check-out '+d.checkout:''].filter(Boolean);const extraFactsHtml=extraFacts.length?'<section class="public-description"><h2>Outras informações</h2><p>'+extraFacts.map(safe).join(' · ')+'</p></section>':'';const beds=Array.isArray(p.camas)?p.camas:[];const bedsHtml=beds.length?'<section class="public-description"><h2>Configuração das camas</h2><p>'+beds.map(safe).join('<br>')+'</p></section>':'';const rulesText=[d.regras,d.observacoes].filter(Boolean).join('\n\n');const rulesHtml=rulesText?'<section class="public-description"><h2>Regras e observações</h2><p>'+safe(rulesText).replace(/\n/g,'<br>')+'</p></section>':'';
 const galleryTitle=(otherPhotos.length||videos.length)?'<h2 class="public-gallery-title">Fotos e vídeos do imóvel</h2>':'';
 app.innerHTML='<main class="public-listing"><header class="public-head"><a href="/">≈ BancoImob</a><span>Anúncio de temporada</span></header><section class="public-content">'+heroHtml+amenitiesHtml+extraFactsHtml+bedsHtml+galleryTitle+galleryHtml+'<p class="public-kicker">'+safe(p.bairro||p.cidade||'Litoral Norte')+'</p><h1>'+safe(p.titulo)+'</h1><p class="public-facts">'+facts.map(safe).join(' · ')+'</p>'+(p.descricao?'<section class="public-description'+(String(p.descricao).length>520?' description-long':'')+'"'+(String(p.descricao).length>520?' data-description':'')+'><h2>Sobre o imóvel</h2>'+(String(p.descricao).length>520?'<div class="description-body is-collapsed"><p>'+safe(p.descricao).replace(/\n/g,'<br>')+'</p></div><button type="button" class="description-toggle" aria-expanded="false">Ver mais</button>':'<p>'+safe(p.descricao).replace(/\n/g,'<br>')+'</p>')+'</section>':'')+rulesHtml+'<p class="public-note">'+(offlineNote?'Você está offline — mostrando o anúncio salvo neste aparelho. ':'')+'Consulte disponibilidade e condições para as datas desejadas.</p></section></main>';
 wireDescriptionExpand(app);
}
/* Elástico abençoado nas listas/modais/anúncio + puxe-para-atualizar
 * (atualiza de verdade: Acessos recarrega acessos, Proprietários
 * relê os perfis, o resto recarrega o catálogo), teclados certos,
 * foco que volta ao fechar popup e offline discreto com retry. */
installElastic({
 canPullRefresh:()=>Boolean(state.user)&&['imoveis','proprietarios','acessos','equipe','revisar','precos-datas'].includes(state.page)&&!document.querySelector('.backdrop,.crop-backdrop,.room-backdrop'),
 onPullRefresh:async()=>{
  if(state.page==='acessos'){analyticsGroupsLoad(true);await loadAnalytics(true);return}
  if(state.page==='proprietarios')ownerProfilesLoaded=false;
  await load();
 }
});
enhanceFields();
installFocusReturn();
installFocalModals();
installDateInputs();
registerOfflineSW();
window.addEventListener('offline',()=>{updatePendingCount();});
window.addEventListener('online',async()=>{
 uploadTermosAceite();
 if(state.user&&!sessionValid){
  /* Voltou a internet com token vencido: tenta renovar a sessão.
   * Se não der, o snapshot continua na tela e nada é apagado —
   * a pessoa entra de novo pelo Perfil quando quiser. */
  try{
   const {data}=await db.auth.getSession();
   if(data.session?.user){state.user=data.session.user;sessionValid=true;rememberLastAccount(state.user.id);await load();return;}
   say('Sessão expirada — mostrando os dados salvos. Entre de novo (Perfil → Logout → entrar) para sincronizar.',true);
  }catch(e){/* segue no snapshot */}
 }
 const pending=await updatePendingCount();
 if(pending&&sessionValid){syncQueue();return;}
 if(state.user)showOfflinePill('synced');
 const typing=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('input,textarea,select');
 if(state.user&&sessionValid&&!typing&&!document.querySelector('.backdrop,.crop-backdrop,.room-backdrop'))load();
});
if(!ready){setup()}else if(/^\/imovel\/[0-9a-f-]{36}$/i.test(location.pathname)){publicListingPage(location.pathname.split('/').pop())}else{
 /* BOOT LOCAL-FIRST: renderiza o snapshot da última conta ANTES de
  * auth/rede responder — offline (ou token vencido) abre a lista e
  * qualquer anúncio salvo; a sessão reconcilia em segundo plano.
  * Falha de auth/refresh NUNCA apaga snapshot/capas: só logout ou
  * troca de conta MANUAL (confirmLeaveAccount) limpa. */
 let bootSnapshotShown=false;
 /* Retorno do OAuth com erro (ex.: pessoa cancelou no Google ou o
  * provider recusou): limpa a URL e mostra o aviso na tela de login,
  * em vez de deixar parâmetro de erro pendurado no endereço. */
 try{
  const hashParams=new URLSearchParams(location.hash.replace(/^#/,'' )),queryParams=new URLSearchParams(location.search);
  if(hashParams.get('error')||queryParams.get('error')){
   oauthReturnError='Não foi possível entrar com Google. Usa e-mail por enquanto.';
   history.replaceState(null,'',location.pathname);
  }
 }catch(e){}
 const showSnapshotBoot=async()=>{
  const accountId=lastAccountId();
  if(!accountId)return false;
  const snap=await loadSnapshot(accountId);
  if(!snap||!(snap.homes||[]).length)return false;
  state.user=snap.user||{id:accountId,email:'',user_metadata:{}};
  lastSnapshotAccountId=accountId;
  applySnapshot(snap);
  bootSnapshotShown=true;
  state.loading=false;state.loadError=null;
  shell();updatePendingCount();
  return true;
 };
 db.auth.onAuthStateChange((event,session)=>{
  if(event==='PASSWORD_RECOVERY'){changePassword();return;}
  if(session?.user){
   const previousId=state.user?.id||null;
   state.user=session.user;sessionValid=true;manualLeave=false;
   rememberLastAccount(state.user.id);requestPersistentStorage();
   if(previousId&&previousId!==state.user.id){
    state.accountSwitch=null;state.brokerProfile=null;
    analyticsState.loaded=false;analyticsState.data=null;analyticsState.novos=0;
    state.homes=[];state.photos=[];state.reservations=[];state.prices=[];
   }
   load();
   return;
  }
  /* Sem sessão: pode ser token vencido offline, refresh que falhou
   * ou logout. Só o logout manual sai da tela; o resto fica no
   * snapshot, sem apagar nada. */
  sessionValid=false;
  if(manualLeave){manualLeave=false;state.user=null;login();return;}
  if(bootSnapshotShown||state.homes.length){if(oauthReturnError){say(oauthReturnError,true);oauthReturnError='';}updatePendingCount();return;}
  showSnapshotBoot().then(shown=>{if(!shown){login(oauthReturnError);oauthReturnError='';}});
 });
 (async()=>{
  const shown=await showSnapshotBoot();
  try{
   const sso=new URLSearchParams(location.search).get('sso');
   if(sso){
    history.replaceState(null,'',location.pathname);
    const {error:ssoError}=await db.auth.verifyOtp({token_hash:sso,type:'magiclink'});
    if(ssoError)say('Esse passe de entrada expirou. Entre com e-mail e senha.',true);
   }
  }catch(e){/* passe inválido: segue para a sessão normal */}
  try{
   const {data}=await db.auth.getSession();
   if(data.session?.user){
    state.user=data.session.user;sessionValid=true;
    rememberLastAccount(state.user.id);requestPersistentStorage();
    load();
   }else if(!shown&&!bootSnapshotShown){
    login(oauthReturnError);oauthReturnError='';
   }else{
    updatePendingCount();
   }
  }catch(error){
   if(!shown&&!bootSnapshotShown)renderPageError(error);
   else updatePendingCount();
  }
 })();
}
