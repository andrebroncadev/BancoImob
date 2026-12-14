import { createClient } from '@supabase/supabase-js';
import './style.css';

const url = import.meta.env.VITE_SUPABASE_URL || '';
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '';
const ready = Boolean(url && key);
const db = ready ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } }) : null;
const app = document.querySelector('#app');
const themeKey='remax-unified-theme';
/* TEMA: sem botão flutuante (ele ficava por cima da barra inferior). O
 * controle vive no menu de perfil, aberto pelo avatar na navegação. */
function applyTheme(theme){const root=document.documentElement;root.dataset.theme=theme;const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=theme==='dark'?'#222326':'#ffffff';const label=document.querySelector('#profile-theme');if(label)label.textContent=theme==='dark'?'☀ Modo claro':'☾ Modo escuro';}
function toggleTheme(){const next=document.documentElement.dataset.theme==='dark'?'light':'dark';applyTheme(next);try{localStorage.setItem(themeKey,next)}catch(e){}}
(function initTheme(){let saved='light';try{saved=localStorage.getItem(themeKey)||'light'}catch(e){}applyTheme(saved)})();

const state = { user: null, homes: [], photos: [], ownerProfiles: [], reservations: [], prices: [], page: 'imoveis', query: '', searchDraft: '', minBedrooms: '', minSuites: '', maxBeachDistance: '', mode: 'url', draft: null, message: '', offerIds: [], offerForm: null, viewMode: 'list', loading: false, loadError: null, statusFilter: 'todos', filterPanelOpen: false, sensitiveHomeId: null, reviewDismissals: [], filters: { guests:'', bedrooms:'', suites:'', bathrooms:'', distance:'', bairro:'', type:'', owner:'', startDate:'', endDate:'', priceType:'', minPrice:'', maxPrice:'', amenities:[] }, filterDraft: { guests:'', bedrooms:'', suites:'', bathrooms:'', distance:'', bairro:'', type:'', owner:'', startDate:'', endDate:'', priceType:'', minPrice:'', maxPrice:'', amenities:[] } };
const isAdmin = () => String(state.user?.email||'').toLowerCase()==='andrebronca60@gmail.com';
const initials = user => { const meta=user?.user_metadata||{}; const full=String(meta.full_name||meta.name||'').trim(); if(full){const bits=full.split(/\s+/);return (bits.length>1?bits[0][0]+bits[bits.length-1][0]:bits[0].slice(0,2)).toUpperCase()} return String(user?.email||'A').split('@')[0].slice(0,2).toUpperCase(); };
const date = d => d ? new Date(d+'T12:00:00').toLocaleDateString('pt-BR') : '—';
// Converte valores digitados no padrão brasileiro sem perder centavos.
const brlNumber = value => { const raw=String(value??'').trim().replace(/[^0-9,.-]/g,''); if(!raw)return 0; const normalized=raw.includes(',')?raw.replace(/\./g,'').replace(',','.'):raw; const number=Number(normalized); return Number.isFinite(number)?number:NaN; };
const brlFormat = value => Number(value||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL',minimumFractionDigits:2,maximumFractionDigits:2});
const brlInputText = value => value===''||value===null||value===undefined?'':brlFormat(value);
const safe = s => String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeHttpUrl = raw => {try{const u=new URL(String(raw||'').trim());return ['http:','https:'].includes(u.protocol)?u.href:''}catch{return ''}};
const publicListingUrl = id => location.origin + '/imovel/' + encodeURIComponent(String(id || ''));
function videoEmbedUrl(raw){
 try{const u=new URL(String(raw||'').trim());if(!['https:','http:'].includes(u.protocol))return '';const host=u.hostname.toLowerCase().replace(/^www\./,'');
 if(host==='youtu.be'){const id=u.pathname.split('/').filter(Boolean)[0];return id?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id):''}
 if(['youtube.com','m.youtube.com','youtube-nocookie.com'].includes(host)){const id=u.searchParams.get('v')||u.pathname.match(/\/(?:embed|shorts)\/([^/?]+)/)?.[1];return id?'https://www.youtube-nocookie.com/embed/'+encodeURIComponent(id):''}
 if(['vimeo.com','player.vimeo.com'].includes(host)){const id=u.pathname.match(/\/(?:video\/)?(\d+)/)?.[1];return id?'https://player.vimeo.com/video/'+id:''}
 return /\.(mp4|webm|mov)$/i.test(u.pathname)?u.href:'';
 }catch{return ''}
}
const mediaIsVideo = media => media?.kind==='new-video' || /^video(?::|$)/i.test(String(media?.legenda||'')) || Boolean(videoEmbedUrl(media?.url));
/* Capa (poster) do vídeo: guardada na legenda como "VIDEO:<url do poster>".
 * Vídeos antigos têm só "VIDEO" (sem poster) e exibem o primeiro frame.
 * Link do YouTube tem miniatura pública derivável da URL. */
const mediaPosterUrl = media => {
 const match=String(media?.legenda||'').match(/^video:(https?:\/\/\S+)$/i);
 if(match)return match[1];
 const yt=videoEmbedUrl(media?.url).match(/youtube-nocookie\.com\/embed\/([^/?]+)/);
 return yt?'https://img.youtube.com/vi/'+yt[1]+'/hqdefault.jpg':'';
};
const videoLegenda = posterUrl => posterUrl?'VIDEO:'+posterUrl:'VIDEO';
function captureVideoPoster(source){
 return new Promise(resolve=>{
  let done=false;const finish=v=>{if(!done){done=true;resolve(v)}};
  const video=document.createElement('video');
  video.muted=true;video.playsInline=true;video.preload='auto';video.crossOrigin='anonymous';
  const timer=setTimeout(()=>finish(null),10000);
  video.onloadeddata=()=>{try{const t=Math.min(1,Math.max(0,(video.duration||2)/2));if(Math.abs(video.currentTime-t)<0.05)video.dispatchEvent(new Event('seeked'));else video.currentTime=t}catch(e){clearTimeout(timer);finish(null)}};
  video.onseeked=()=>{try{const w=video.videoWidth,h=video.videoHeight;if(!w||!h){clearTimeout(timer);return finish(null)}const scale=Math.min(1,1280/w);const canvas=document.createElement('canvas');canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);clearTimeout(timer);canvas.toBlob(blob=>finish(blob),'image/jpeg',.82)}catch(e){clearTimeout(timer);finish(null)}};
  video.onerror=()=>{clearTimeout(timer);finish(null)};
  video.src=source;
 });
}
async function uploadVideoPoster(source,homeId){
 try{
  const blob=await captureVideoPoster(source);
  if(!blob)return '';
  const path=state.user.id+'/'+homeId+'/video-capa-'+crypto.randomUUID()+'.jpg';
  const uploaded=await db.storage.from('mare-imoveis').upload(path,blob,{contentType:'image/jpeg',upsert:false});
  if(uploaded.error)return '';
  return db.storage.from('mare-imoveis').getPublicUrl(path).data.publicUrl;
 }catch(e){return ''}
}
function mediaMarkup(media,index=0){
 const src=String(media?.kind||'').startsWith('new')?media.preview:media?.url||'';
 if(mediaIsVideo(media)){const embed=videoEmbedUrl(src);if(embed&&!/\.(mp4|webm|mov)(?:$|\?)/i.test(embed))return '<iframe class="media-video-frame" src="'+safe(embed)+'" title="Vídeo do imóvel '+(index+1)+'" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>';const poster=mediaPosterUrl(media);return '<video class="media-video-frame" src="'+safe(src)+'"'+(poster?' poster="'+safe(poster)+'"':'')+' controls playsinline preload="metadata"></video>'}
 return '<img src="'+safe(src)+'" alt="Mídia '+(index+1)+'">';
}
const say = (s,bad=false) => { let t=document.querySelector('.toast');if(!t){t=document.createElement('div');t.className='toast';document.body.append(t)}t.textContent=s;t.classList.toggle('bad',bad);clearTimeout(say.t);say.t=setTimeout(()=>t.remove(),6500); };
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
const syncLineHtml=p=>{const s=bgSync[p.id]||(p._syncing?{total:0,done:0,failed:0}:null);return s?'<div class="sync-line" data-sync-home="'+safe(p.id)+'">'+safe(syncLineText(s))+'</div>':''};
const paintSyncLine=homeId=>{const s=bgSync[homeId];const el=document.querySelector('[data-sync-home="'+CSS.escape(String(homeId))+'"]');if(!el)return;if(!s){el.remove();return}el.textContent=syncLineText(s)};

function setup(){app.innerHTML=`
<main class="setup"><div class="logo"><i>≈</i><b>BancoImob</b></div><section class="setup-card"><small class="kicker">PRIMEIRO ACESSO</small><h1>Seu trabalho com temporada, em um só lugar.</h1><p>O BancoImob está em teste usando tabelas próprias com prefixo mare_ no projeto Supabase atual. As tabelas do Central Imóveis ficam separadas, mas o serviço de login é compartilhado durante o teste.</p><div class="checklist"><div>✓ <span><b>Tabelas separadas</b><small>Usa tabelas mare_ sem modificar as tabelas existentes.</small></span></div><div>✓ <span><b>Login privado</b><small>Acesso com e-mail e senha, com sessão persistente neste dispositivo.</small></span></div><div>✓ <span><b>Banco protegido</b><small>Dados compartilhados entre contas autenticadas durante a fase de teste.</small></span></div></div><aside><b>Próximo passo</b><p>Configure <code>VITE_SUPABASE_URL</code> e <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> no Render para testar a versão. Só publicaremos no Vercel depois da sua aprovação. As instruções estão no README do GitHub.</p></aside><a class="btn primary full" href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">Abrir Supabase ↗</a><small class="fine">Nenhum dado de imóvel é salvo neste modo de configuração.</small></section><footer>BancoImob · Gestão de temporada, sem complicação.</footer></main>`}
function login(feedback=''){
app.innerHTML=`<main class="auth-shell">
  <section class="auth-card" aria-labelledby="authTitle">
    
    <div class="auth-tool"><h1 id="authTitle">BancoImob</h1></div>
    <div class="auth-divider"></div>
    <h2>Acesse sua conta</h2><p class="auth-subtitle">Entre com seu e-mail e senha para continuar.</p>
    <form id="login" class="auth-form"><label for="authEmail">E-mail</label><input id="authEmail" type="email" name="email" autocomplete="username" placeholder="Seu e-mail" required><label for="authPassword">Senha</label><input id="authPassword" type="password" name="password" autocomplete="current-password" placeholder="Sua senha" required><button class="auth-submit" type="submit">Entrar <span aria-hidden="true">→</span></button><p id="feedback" class="auth-feedback" aria-live="polite">${safe(feedback)}</p></form>
    <button id="forgot-password" class="auth-forgot" type="button">Esqueci minha senha</button>
    <p class="auth-footnote">Acesso restrito à equipe autorizada.</p>
  </section>
</main>`;
document.querySelector('#forgot-password').onclick=async()=>{
const email=document.querySelector('#login [name="email"]').value.trim();
const p=document.querySelector('#feedback');
if(!email){p.textContent='Digite seu e-mail acima primeiro.';p.className='auth-feedback error';return}
const b=document.querySelector('#forgot-password');b.disabled=true;
const {error}=await db.auth.resetPasswordForEmail(email,{redirectTo:location.origin});
p.textContent=error?error.message:'Se houver uma conta para esse e-mail, você receberá instruções para redefinir a senha.';p.className='auth-feedback '+(error?'error':'success');b.disabled=false;
};
document.querySelector('#login').onsubmit=async e=>{
e.preventDefault();const form=e.target,b=form.querySelector('button[type="submit"]'),data=new FormData(form),email=String(data.get('email')).trim(),password=String(data.get('password'));
b.disabled=true;b.innerHTML='Entrando…';
const {error}=await db.auth.signInWithPassword({email,password});
const p=document.querySelector('#feedback');
if(error){p.textContent='Não foi possível entrar. Confira o e-mail e a senha.';p.className='auth-feedback error';b.disabled=false;b.innerHTML='Entrar <span aria-hidden="true">→</span>'}
};
}
function changePassword(){
app.innerHTML=`<main class="setup"><div class="logo"><i>≈</i><b>BancoImob</b></div><section class="setup-card"><small class="kicker">SEGURANÇA DA CONTA</small><h1>Defina uma nova senha.</h1><p>Escolha uma senha com pelo menos 6 caracteres.</p><form id="new-password" class="form"><label>Nova senha</label><input type="password" name="password" minlength="6" autocomplete="new-password" required><label>Confirme a nova senha</label><input type="password" name="confirm" minlength="6" autocomplete="new-password" required><button class="btn primary full">Salvar nova senha →</button><p id="feedback" aria-live="polite"></p></form></section><footer>BancoImob · Sua operação de temporada, mais simples.</footer></main>`;
document.querySelector('#new-password').onsubmit=async e=>{e.preventDefault();const f=new FormData(e.target),password=String(f.get('password')),confirm=String(f.get('confirm')),b=e.target.querySelector('button'),p=document.querySelector('#feedback');if(password!==confirm){p.textContent='As senhas não são iguais.';p.className='error';return}b.disabled=true;b.textContent='Salvando…';const {error}=await db.auth.updateUser({password});if(error){p.textContent=error.message;p.className='error';b.disabled=false;b.textContent='Salvar nova senha →';return}state.user=(await db.auth.getUser()).data.user;await load();};
}
const nav=()=>[['imoveis','Imóveis','⌂'],['precos-datas','Preços e datas','R$'],['revisar','Revisão rápida','♡'],...(isAdmin()?[['importar','Importar anúncio','⇧'],['equipe','Equipe','♙']]:[])];
/* APP SHELL: navegação, sessão ativa e ações globais. */
/* NAVEGAÇÃO MOBILE-FIRST: sem header no topo. A barra inferior é a
 * navegação principal (estilo Instagram); Sair, tema e Sobre vivem no
 * menu de perfil, aberto pelo avatar. Importar/Equipe (admin) também. */
function bottomNavHtml(){
 const items=nav().filter(([id])=>['imoveis','precos-datas','revisar'].includes(id));
 return items.map(([id,label,ico])=>'<button type="button" data-page="'+id+'" class="nav '+(state.page===id?'active':'')+'"><span>'+ico+'</span>'+label+'</button>').join('')+'<button type="button" class="nav nav-profile" id="profileBtn" aria-haspopup="true" aria-expanded="false"><span class="user user-mini">'+safe(initials(state.user))+'</span>Perfil'+analyticsBadgeHtml()+'</button>';
}
function profileMenuHtml(){
 return '<button type="button" id="profile-about">ⓘ Sobre o BancoImob</button><button type="button" id="profile-theme">☾ Modo escuro</button>'+(isAdmin()?'<button type="button" data-page="acessos">◉ Acessos aos anúncios'+analyticsBadgeHtml()+'</button><button type="button" data-page="importar">⇧ Importar anúncio</button><button type="button" data-page="equipe">♙ Equipe</button><button type="button" data-page="proprietarios">♟ Proprietários</button>':'')+'<button type="button" id="profile-logout" class="danger-text">Sair ↗</button>';
}
function shell(){app.innerHTML=`<div class="layout"><main class="main"><section class="content" id="content"></section></main><nav class="bottom-nav" aria-label="Navegação principal">${bottomNavHtml()}</nav><div class="profile-menu" id="profileMenu" hidden>${profileMenuHtml()}</div></div>`;document.querySelectorAll('[data-page]').forEach(b=>b.onclick=e=>{e.preventDefault();state.page=b.dataset.page;if(state.page==='acessos')analyticsState.refreshOnEnter=true;if(state.page==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}shell()});const profileBtn=document.querySelector('#profileBtn'),profileMenu=document.querySelector('#profileMenu');if(profileBtn&&profileMenu){const setMenu=open=>{profileMenu.hidden=!open;profileBtn.setAttribute('aria-expanded',String(open))};profileBtn.onclick=e=>{e.stopPropagation();setMenu(profileMenu.hidden)};profileMenu.onclick=e=>e.stopPropagation();const aboutBtn=document.querySelector('#profile-about');if(aboutBtn)aboutBtn.onclick=()=>{setMenu(false);openAboutModal()};const themeBtn=document.querySelector('#profile-theme');if(themeBtn)themeBtn.onclick=()=>{toggleTheme()};const logoutBtn=document.querySelector('#profile-logout');if(logoutBtn)logoutBtn.onclick=()=>db.auth.signOut();}applyTheme(document.documentElement.dataset.theme||'light');try{page()}catch(error){renderPageError(error);}loadAnalyticsBadge();}
/*
 * FILTROS DE HOSPEDAGEM: regras comerciais do catálogo.
 * O orçamento usa uma diária válida para todo o intervalo ou a diária base
 * claramente identificada. Registros antigos ambíguos não entram no cálculo.
 */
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
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true" aria-labelledby="aboutModalTitle"><div class="modal-head"><div><small class="kicker">SOBRE O BANCOIMOB</small><h2 id="aboutModalTitle">Resumo</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><div class="about-modal-body">'+aboutPanelHtml()+'</div></section>';
 document.body.append(overlay);
 overlay.querySelector('[data-close]').onclick=()=>overlay.remove();
 overlay.onclick=e=>{if(e.target===overlay)overlay.remove()};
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
const analyticsState = { loading: false, loaded: false, error: '', data: null, visitorId: null, homeId: null, clearing: false, novos: 0, badgeAt: 0, badgeLoading: false, refreshOnEnter: false, refreshQueued: false };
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
  if (!isAdmin() || state.page === 'acessos' || analyticsState.badgeLoading) return;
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
  analyticsState.loading = true; analyticsState.error = '';
  try {
    const session = await db.auth.getSession();
    const response = await fetch('/api/owner-profile?action=analytics', { headers: { Authorization: 'Bearer ' + (session.data.session?.access_token || '') } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Não foi possível carregar os acessos.');
    analyticsState.data = result; analyticsState.loaded = true;
    if (state.page === 'acessos') analyticsMarkSeen(result.atualizadoEm);
  } catch (error) {
    analyticsState.error = error.message || 'Não foi possível carregar os acessos.';
  } finally {
    analyticsState.loading = false;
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
  gallery_open: 'Galeria', counter_click: 'Contador de fotos', slider_open: 'Slider de fotos', slider_nav: 'Navegação no slider', room_click: 'Fotos de cômodo', like_click: 'Gostei', dislike_click: 'Não gostei', reaction_remove: 'Removeu o like/dislike', reserve_click: 'Quero reservar', phone_click: 'Telefone', contact_click: 'Contato',
  availability_click: 'Disponibilidade'
};
const analyticsSectionLabel = { fotos: 'viu as fotos', descricao: 'leu a descrição', contato: 'chegou ao contato', fim: 'foi até o fim' };
const analyticsOriginLabel = { whatsapp: 'WhatsApp', google: 'Google', instagram: 'Instagram', facebook: 'Facebook', direto: 'link direto', outros: 'outra origem' };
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
    '<button type="button" role="menuitem" id="analytics-refresh"' + busy + '>Atualizar</button>' +
    '<button type="button" role="menuitem" id="analytics-mark-device"' + busy + '>' + (ownMarked ? 'Este aparelho é da equipe ✓' : 'Marcar este aparelho como equipe') + '</button>' +
    '<button type="button" role="menuitem" id="analytics-clear-team"' + busy + '>Limpar acessos da equipe</button>' +
    '<button type="button" role="menuitem" class="analytics-danger" id="analytics-clear-all"' + busy + '>Limpar todos os acessos</button>' +
    '</div>' +
    '<button type="button" class="analytics-fab" id="analytics-menu-btn" aria-haspopup="true" aria-expanded="false" aria-label="Opções de acessos">•••</button>' +
    '</div>';
}
function analyticsPersonCardsHtml(list) {
  if (!list?.length) {
    return '<section class="panel analytics-panel"><p class="field-help">Nenhum acesso registrado ainda. Assim que alguém abrir um anúncio, a pessoa aparece aqui como #1.</p></section>';
  }
  const teamIds = analyticsTeamIds();
  return '<div class="analytics-people">' + list.map(v =>
    '<button type="button" class="analytics-person" data-analytics-visitor="' + safe(v.visitor_id) + '">' +
      '<span class="analytics-person-head"><b>' + safe(analyticsVisitorName(v)) + '</b>' +
      (teamIds.includes(v.visitor_id) ? '<span class="analytics-team-badge">equipe</span>' : '') +
      '<small>último acesso ' + safe(analyticsWhen(v.ultimoAcesso)) + '</small></span>' +
      analyticsReportHtml(v) +
    '</button>'
  ).join('') + '</div>';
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
  if (event.tipo === 'slider_nav') return 'Navegou no slider' + (event.foto ? ' até a foto ' + event.foto + (event.fotoTotal ? ' de ' + event.fotoTotal : '') : '');
  if (event.tipo === 'like_click') return 'Deu like (Gostei)';
  if (event.tipo === 'dislike_click') return 'Deu dislike (Não gostei)';
  if (event.tipo === 'reaction_remove') return 'Removeu o like/dislike';
  if (event.tipo === 'reserve_click') return 'Tocou em Quero reservar';
  if (event.tipo === 'room_click') { const roomPhrase = { sala: 'da Sala', cozinha: 'da Cozinha', quarto: 'do Quarto', suite: 'da Suíte', banheiro: 'do Banheiro', piscina: 'da Piscina', sauna: 'da Sauna', varanda: 'da Varanda', 'area-externa': 'da Área externa', fachada: 'da Fachada', outros: 'de outros espaços' }; return 'Viu fotos ' + (roomPhrase[event.ambiente] || 'do cômodo'); }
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
  const back = '<button type="button" class="btn secondary analytics-back" data-analytics-visitor-back>‹ Voltar às pessoas</button>';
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
    'código #' + (v.codigo || '?'),
    aparelhoCodigo.length === 6 ? 'aparelho ' + aparelhoCodigo : '',
    isTeam ? 'aparelho da equipe' : '',
    'primeiro acesso ' + analyticsWhen(v.primeiroAcesso),
    'último acesso ' + analyticsWhen(v.ultimoAcesso),
    'veio de ' + (analyticsOriginLabel[v.origem] || v.origem || 'link direto'),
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
    '<p class="analytics-breadcrumb">Acessos › ' + safe(analyticsVisitorName(v)) + '</p>' +
    '<h2 class="analytics-home-title">' + safe(analyticsVisitorName(v)) + '</h2>' +
    '<p class="field-help analytics-visitor-identity">' + safe(identity) + '</p>' +
    '<section class="panel analytics-panel">' + analyticsReportHtml(v) +
      '<div class="analytics-actions"><button type="button" class="btn secondary" data-analytics-toggle-team="' + safe(v.visitor_id) + '">' + (isTeam ? 'Desmarcar da equipe' : 'Marcar como equipe') + '</button></div>' +
    '</section>' +
    homesHtml;
}
/* Nível 3 da hierarquia: log desta pessoa só neste imóvel, na ordem
 * cronológica. Nenhum evento de outro imóvel entra nesta lista. */
function analyticsVisitorHomeLogHtml(v, h) {
  const back = '<button type="button" class="btn secondary analytics-back" data-analytics-home-back>‹ Voltar aos imóveis</button>';
  if (!h) return back + '<section class="panel analytics-panel"><p class="field-help">Imóvel não encontrado nos acessos desta pessoa nos últimos 30 dias.</p></section>';
  /* A API nova já entrega os eventos dentro do imóvel; o filtro abaixo
   * só protege contra uma resposta antiga em cache durante o deploy. */
  const eventos = (h.eventos || (v.eventos || []).filter(event => event.imovel_id === h.imovel_id))
    .filter(event => !event.imovel_id || event.imovel_id === h.imovel_id);
  const timelineHtml = eventos.length
    ? '<section class="panel analytics-panel"><h2>Log neste imóvel</h2><div class="analytics-timeline">' + eventos.map(event =>
        '<div class="analytics-event"><span class="analytics-event-when">' + safe(analyticsWhen(event.t)) + '</span><span class="analytics-event-what"><b>' + safe(analyticsEventLabel(event)) + '</b></span></div>'
      ).join('') + '</div></section>'
    : '<section class="panel analytics-panel"><h2>Log neste imóvel</h2><p class="field-help">Nenhuma atividade detalhada registrada neste imóvel.</p></section>';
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
    timelineHtml;
}
function analyticsPage() {
  const head = '<div class="heading"><div><small class="kicker">ANÚNCIOS PÚBLICOS</small><h1>Acessos</h1></div></div>';
  if (analyticsState.loading && !analyticsState.data) return head + '<section class="panel analytics-panel"><p class="field-help">Carregando acessos…</p></section>';
  if (analyticsState.error) return head + '<section class="panel analytics-panel"><p class="field-help">' + safe(analyticsState.error) + '</p><button type="button" class="btn secondary" id="analytics-refresh">Tentar de novo</button></section>';
  const data = analyticsState.data;
  if (!data) return head + '<section class="panel analytics-panel"><p class="field-help">Carregando acessos…</p></section>';
  if (data.pendingMigration) {
    return head + '<section class="panel analytics-panel"><h2>Falta aplicar a migration no Supabase</h2><p class="field-help">A tabela de acessos (mare_anuncio_eventos) ainda não existe, então nada está sendo gravado. Os anúncios funcionam normalmente. Aplique a migration combinada mais recente e depois toque em Atualizar.</p><button type="button" class="btn secondary" id="analytics-refresh">Atualizar</button></section>';
  }
  if (analyticsState.visitorId) {
    const visitor = (data.visitantesDetalhe || []).find(v => v.visitor_id === analyticsState.visitorId);
    return head + analyticsVisitorDetailHtml(visitor);
  }
  return head + analyticsActionsHtml() +
    (data.pendingIntelligenceMigration ? '<section class="panel analytics-panel"><p class="field-help">Falta aplicar a migration combinada mais recente para registrar cliques e fotos distintas. O básico continua sendo medido.</p></section>' : '') +
    analyticsPersonCardsHtml(data.visitantesDetalhe || []);
}

/* ORGANIZAR FOTOS POR CÔMODO: fluxo rápido estilo Revisão rápida —
 * foto grande, opções de cômodo numa barra flutuante na área do
 * polegar; tocar numa opção marca, salva de forma OTIMISTA em
 * background (sem esperar o servidor) e já vai para a próxima foto,
 * até o fim. Erro de salvamento não trava o fluxo nem perde a
 * marcação: fica na fila com botão de tentar de novo. A marcação mora
 * na coluna ambiente de mare_fotos_imovel. */
const ROOM_OPTIONS = [['sala','Sala'],['cozinha','Cozinha'],['quarto','Quarto'],['suite','Suíte'],['banheiro','Banheiro'],['piscina','Piscina'],['sauna','Sauna'],['varanda','Varanda'],['area-externa','Área externa'],['fachada','Fachada'],['outros','Outros']];
function roomLabel(slug){const found=ROOM_OPTIONS.find(([s])=>s===slug);return found?found[1]:''}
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
    const poster=mediaIsVideo(photo)?mediaPosterUrl(photo):'';
    const media=mediaIsVideo(photo)
      ? (poster?'<img src="'+safe(poster)+'" alt="Vídeo do imóvel">':'<div class="room-video-placeholder">Vídeo do imóvel</div>')
      : '<img src="'+safe(photo.url)+'" alt="Foto do imóvel">';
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
      const {error}=await db.from('mare_fotos_imovel').update({ambiente:slug}).eq('id',photoId);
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
    layer.remove();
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
 const packs=rows.filter(r=>r.tipo==='pacote'&&r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<r.data_fim);
 const pack=packs.find(r=>r.data_inicio===day)||packs[0];
 if(pack){const packNights=Math.max(1,stayNights(pack.data_inicio,pack.data_fim)),share=Number(pack.valor)/packNights;return {label:'Pacote R$ '+share.toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'pacote',value:share,total:Number(pack.valor),nights:packNights,row:pack}}
 const daily=rows.filter(r=>r.tipo==='diaria');
 const seasonal=daily.filter(r=>r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<r.data_fim).sort((a,b)=>stayNights(a.data_inicio,a.data_fim)-stayNights(b.data_inicio,b.data_fim))[0];
 if(seasonal)return {label:'R$ '+Number(seasonal.valor).toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'diaria',value:Number(seasonal.valor)};
 const base=daily.find(r=>!r.data_inicio&&!r.data_fim&&normalizeSearchText(r.nome_periodo)==='diaria base');
 if(base)return {label:'R$ '+Number(base.valor).toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'base',value:Number(base.valor)};
 return null;
}
function calDayReservation(home,day){return state.reservations.find(r=>r.imovel_id===home.id&&['bloqueado','reservado','confirmado'].includes(String(r.status||'').toLowerCase())&&r.data_inicio<=day&&r.data_fim>day)||null}
/* SEMANTICA DE DATAS (regra do Andre): tocar no dia 1 e depois no dia 5
 * = check-in dia 1, checkout dia 5, 4 diarias (checkout - check-in).
 * Ocupado do check-in ate a vespera do checkout (1,2,3,4).
 * Armazenamento: data_inicio = check-in, data_fim = checkout (exclusiva
 * nas noites, como sempre foi no banco). Um toque so = check-in aguardando
 * checkout: nao salva nada; tocar o mesmo dia de novo limpa a selecao. */
function calSelRange(){if(!cal.selStart||!cal.selEnd||cal.selEnd<=cal.selStart)return null;return {start:cal.selStart,end:cal.selEnd}}
/* Pacote que cobre um dia do calendario (tipo='pacote', valor total). */
function calPackageForDay(home,day){if(!home)return null;const packs=state.prices.filter(r=>r.imovel_id===home.id&&r.tipo==='pacote'&&r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<r.data_fim);return packs.find(r=>r.data_inicio===day)||packs[0]||null}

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
function calHolidayForDay(day){const y=Number(day.slice(0,4)),all=[...calHolidayPackages(y-1),...calHolidayPackages(y)];return all.find(p=>p.start===day)||all.find(p=>day>=p.start&&day<p.end)||null}
function calStayMinimumNights(start,end){const first=Number(start.slice(0,4))-1,last=Number(end.slice(0,4))+1;let minimum=1;for(let year=first;year<=last;year++)for(const holiday of calHolidayPackages(year)){if(normalizeSearchText(holiday.name).includes('carnaval')&&start<holiday.end&&end>holiday.start)minimum=Math.max(minimum,5)}return minimum}
function calHolidayForRange(start,end){const p=calHolidayForDay(start);return p&&p.start===start&&p.end===end?p:null}
/* Toque num dia do calendario -> nova selecao. Selecao manual em curso
 * (inicio sem fim) sempre fecha avulso, mesmo dentro de feriado. Pacote
 * de preco salvo tem precedencia sobre o de feriado. Tocar de novo no
 * pacote de feriado ja selecionado sai do pacote: aquele dia vira inicio
 * de selecao avulsa. */
function calNextSelection(sel,day,pricePack,holidayPack){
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
/* Foto de capa do imovel (miniatura em Precos e datas). */
function homeCoverUrl(home){const media=state.photos.filter(f=>f.imovel_id===home.id);const cover=media.find(f=>f.capa&&!mediaIsVideo(f))||media.find(f=>!mediaIsVideo(f));if(cover)return cover.url;const video=media.find(f=>mediaIsVideo(f)&&mediaPosterUrl(f));return video?mediaPosterUrl(video):null}
function calHomeThumbHtml(home){const url=homeCoverUrl(home);return url?'<span class="cal-home-thumb"><img src="'+safe(url)+'" alt="" loading="lazy"></span>':'<span class="cal-home-thumb is-empty" aria-hidden="true"></span>'}
function alphabetRailHtml(homes,scope){const available=new Set(homes.map(homeInitial));return '<nav class="cal-alpha-rail is-collapsed" data-alpha-rail="'+scope+'" aria-label="Índice alfabético"><button type="button" class="cal-alpha-toggle" data-alpha-toggle="'+scope+'" aria-expanded="false" aria-label="Mostrar índice alfabético">A–Z</button><div class="cal-alpha-letters">'+ALPHABET.map(letter=>'<button type="button" data-alpha-letter="'+letter+'" data-alpha-scope="'+scope+'" class="'+(available.has(letter)?'':'is-empty')+'" aria-label="Letra '+letter+(available.has(letter)?'':' (sem imóveis)')+'">'+letter+'</button>').join('')+'</div></nav><div class="cal-alpha-preview" data-alpha-preview="'+scope+'" aria-hidden="true"></div>'}
function pricesAndDatesPage(){
 const canManage=isAdmin();
 const homes=sortHomesAlphabetically(state.homes.filter(h=>h.ativo!==false));
 if(!cal.month){const n=new Date();cal.month=new Date(n.getFullYear(),n.getMonth(),1)}
 if(!homes.length)return '<div class="heading"><div><small class="kicker">GESTÃO COMERCIAL</small><h1>Preços e datas</h1><p>Calendário de preços e disponibilidade por imóvel.</p></div></div><div class="empty">Nenhum imóvel ativo. Cadastre um imóvel para gerenciar preços e datas.</div>';
 const home=homes.find(h=>h.id===cal.homeId);
 if(!home)return '<div class="heading"><div><small class="kicker">GESTÃO COMERCIAL</small><h1>Preços e datas</h1><p>Calendário por imóvel: a diária de cada dia, reservas e bloqueios — como no Airbnb.</p></div></div><section class="panel cal-select-panel"><h2>Selecione um imóvel</h2><p class="field-help">Escolha um imóvel para ver o calendário de preços e datas.</p><div class="cal-home-list cal-home-list-indexed" data-alpha-list="page">'+homes.map(h=>'<button type="button" id="cal-home-page-'+safe(h.id)+'" data-cal-home-pick-inline="'+h.id+'">'+calHomeThumbHtml(h)+'<span class="cal-home-text"><b>'+safe(h.apelido_privado||h.titulo)+'</b><small>'+safe(h.proprietario||'Proprietário não informado')+'</small>'+priceFreshnessHtml(h)+'</span></button>').join('')+'</div>'+alphabetRailHtml(homes,'page')+'</section>';
 const base=state.prices.find(x=>x.imovel_id===home.id&&x.tipo==='diaria'&&!x.data_inicio&&!x.data_fim&&normalizeSearchText(x.nome_periodo)==='diaria base');
 const year=cal.month.getFullYear(),mo=cal.month.getMonth(),first=new Date(year,mo,1),offset=first.getDay(),days=new Date(year,mo+1,0).getDate(),today=new Date().toISOString().slice(0,10);
 const cells=Array.from({length:offset},()=>'<span class="cal-day empty"></span>');
 for(let day=1;day<=days;day++){
  const key=calIso(new Date(year,mo,day)),rate=calDailyRate(home,key),res=calDayReservation(home,key),past=key<today,holiday=calHolidayForDay(key);
  const inRange=cal.selStart&&cal.selEnd&&key>cal.selStart&&key<cal.selEnd;
  const cls=['cal-day',past?'is-past':'',res?'is-busy '+res.status:'',rate&&rate.type==='pacote'?'is-package':'',holiday?'is-holiday':'',inRange?'is-in-range':'',cal.selStart===key?'is-start':'',cal.selEnd===key?'is-end':'',key===today?'is-today':''].filter(Boolean).join(' ');
  cells.push('<button type="button" class="'+cls+'" data-cal-day="'+key+'" '+(past?'disabled':'')+(holiday?' title="'+safe(holiday.name)+'"':'')+' aria-label="'+key+(holiday?' · '+safe(holiday.name):'')+'"><b>'+day+'</b><small>'+(res?safe(calStatusLabel[res.status]||res.status)+(rate&&rate.type==='pacote'?' · Pacote':holiday?' · Feriado':''):rate?rate.label:holiday?'Pacote '+safe(holiday.name):'—')+'</small></button>');
 }
 const range=calSelRange();
 const nights=range?stayNights(range.start,range.end):0;
 const rangeRates=range?Array.from({length:nights},(_,i)=>{const d=new Date(range.start+'T12:00:00');d.setDate(d.getDate()+i);return calDailyRate(home,calIso(d))}):[];
 const uniformRate=rangeRates.length&&rangeRates.every(r=>r&&r.type!=='pacote'&&r.value&&r.value===rangeRates[0].value)?rangeRates[0].value:'';
 const exactPack=range?state.prices.find(r=>r.imovel_id===home.id&&r.tipo==='pacote'&&r.data_inicio===range.start&&r.data_fim===range.end):null;
 const holidayPack=range?calHolidayForRange(range.start,range.end):null;
 const hasBlock=range?state.reservations.some(r=>r.imovel_id===home.id&&r.status==='bloqueado'&&r.data_inicio<range.end&&r.data_fim>range.start):false;
 const editor=range?canManage?'<section class="panel cal-editor"><h2>Período selecionado</h2><p>'+(holidayPack?'<b>'+safe(holidayPack.name)+'</b> · ':'')+'<b>'+date(range.start)+' → '+date(range.end)+'</b> · '+nights+' diária'+(nights===1?'':'s')+(exactPack?' · Pacote completo de '+brlFormat(exactPack.valor)+' ('+brlFormat(Number(exactPack.valor)/Math.max(1,stayNights(exactPack.data_inicio,exactPack.data_fim)))+' por noite)':'')+'</p><label>Valor (R$)<input id="cal-price-input" type="text" inputmode="decimal" autocomplete="off" placeholder="Informe o valor da diária ou do pacote" value="'+(exactPack?brlFormat(exactPack.valor):uniformRate?brlFormat(uniformRate):'')+'"></label><div class="actions"><button type="button" class="btn primary" data-cal-save-price>Salvar preço do período</button><button type="button" class="btn secondary" data-cal-block>Bloquear datas</button><button type="button" class="btn secondary" data-cal-unblock '+(hasBlock?'':'disabled')+'>Liberar datas</button><button type="button" class="btn secondary" data-cal-clear>Limpar seleção</button></div><p class="field-help">Primeiro toque é o check-in, segundo é o checkout: diárias são a diferença entre os dois; a ocupação vai do check-in até a véspera do checkout. Ao salvar, escolha Pacote (valor total do período) ou Diária (valor de cada noite). Feriado já vem agrupado em pacote: tocar num dia seleciona o pacote todo, tocar de novo deixa selecionar avulso.</p></section>':'<section class="panel cal-editor"><h2>Período selecionado</h2><p><b>'+date(range.start)+' → '+date(range.end)+'</b> · '+nights+' diária'+(nights===1?'':'s')+(exactPack?' · Pacote completo: '+brlFormat(exactPack.valor):'')+(holidayPack?' · '+safe(holidayPack.name):'')+'</p></section>':canManage&&cal.selStart?'<section class="panel cal-editor"><h2>Check-in selecionado</h2><p><b>'+date(cal.selStart)+'</b> · toque no dia do checkout para fechar o período.</p><div class="actions"><button type="button" class="btn secondary" data-cal-clear>Limpar seleção</button></div></section>':'<p class="field-help">Toque nos dias para consultar os pacotes e períodos. Diárias são calculadas entre check-in e checkout; o checkout não é uma diária.</p>';
 const periods=state.reservations.filter(r=>r.imovel_id===home.id).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
 const listHtml=periods.length?periods.map(r=>'<div class="reservation-row"><div><b>'+date(r.data_inicio)+' → '+date(r.data_fim)+'</b> · '+stayNights(r.data_inicio,r.data_fim)+' diária'+(stayNights(r.data_inicio,r.data_fim)===1?'':'s')+'<small><span class="reservation-status '+safe(r.status)+'">'+safe(calStatusLabel[r.status]||r.status)+'</span>'+(canManage&&r.cliente_nome?' · '+safe(r.cliente_nome):'')+'</small>'+(canManage&&r.observacao?'<small>'+safe(r.observacao)+'</small>':'')+'</div>'+(canManage?'<div class="reservation-row-actions"><button type="button" data-cal-edit-period="'+home.id+'">Editar</button><button type="button" class="danger-text" data-cal-del-period="'+r.id+'">Excluir</button></div>':'')+'</div>').join(''):'<p class="field-help">Nenhum período registrado para este imóvel.</p>';
 return '<div class="heading"><div><small class="kicker">GESTÃO COMERCIAL</small><h1>Preços e datas</h1><p>Calendário por imóvel: a diária de cada dia, reservas e bloqueios — como no Airbnb.</p></div></div><button type="button" class="btn secondary cal-home-picker-btn" data-cal-home-picker>Selecionar imóvel</button><section class="panel cal-panel" id="cal-panel"><div class="cal-summary"><div class="cal-summary-home">'+calHomeThumbHtml(home)+'<div><b>'+safe(home.titulo)+'</b><small class="management-sub">'+safe(home.bairro||'')+' · '+(home.dormitorios||0)+' dorm. · '+(home.capacidade||0)+' hóspedes</small>'+priceFreshnessHtml(home)+'</div></div><div class="cal-base"><span>Diária-base: <strong>'+(base?brlFormat(base.valor):'Não definida')+'</strong></span>'+(canManage?'<button type="button" class="btn secondary" data-cal-edit-base="'+home.id+'">Alterar diária-base</button>':'')+'</div></div><div class="cal-month-nav"><button type="button" data-cal-prev aria-label="Mês anterior">‹</button><b>'+cal.month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})+'</b><button type="button" data-cal-next aria-label="Próximo mês">›</button></div><div class="cal-grid">'+['D','S','T','Q','Q','S','S'].map(x=>'<b>'+x+'</b>').join('')+cells.join('')+'</div><div class="reservation-legend"><span><i class="free"></i>Disponível</span><span><i class="busy"></i>Ocupado</span><span><i class="package"></i>Pacote/Feriado</span><span><i class="cal-sel"></i>Selecionado</span></div>'+editor+'</section><section class="panel"><h2>Períodos registrados</h2>'+listHtml+'</section>';
}
/* SELETOR DE IMÓVEL (Preços e datas): menu flutuante com apelido +
 * proprietário. Ao escolher, o card do imóvel aparece e a tela desliza
 * até o calendário. */
function openCalHomePicker(){
 const homes=sortHomesAlphabetically(state.homes.filter(h=>h.ativo!==false));
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal cal-home-picker" role="dialog" aria-modal="true" aria-labelledby="calHomePickerTitle"><div class="modal-head"><div><small class="kicker">PREÇOS E DATAS</small><h2 id="calHomePickerTitle">Selecionar imóvel</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><div class="cal-home-list cal-home-list-indexed" data-alpha-list="picker">'+(homes.length?homes.map(h=>'<button type="button" id="cal-home-picker-'+safe(h.id)+'" data-cal-home-pick="'+h.id+'" class="'+(h.id===cal.homeId?'chip-active':'')+'">'+calHomeThumbHtml(h)+'<span class="cal-home-text"><b>'+safe(h.apelido_privado||h.titulo)+'</b><small>'+safe(h.proprietario||'Proprietário não informado')+'</small>'+priceFreshnessHtml(h)+'</span></button>').join(''):'<p class="field-help">Nenhum imóvel ativo.</p>')+'</div>'+(homes.length?alphabetRailHtml(homes,'picker'):'')+'</section>';
 document.body.append(overlay);
 const close=()=>overlay.remove();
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
 const close=()=>overlay.remove();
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
 const btn=document.querySelector('[data-cal-save-price]');if(btn){btn.disabled=true;btn.textContent='Salvando…'}
 const del=await db.from('mare_precos_imovel').delete().eq('imovel_id',cal.homeId).in('tipo',['diaria','pacote']).not('data_inicio','is',null).lt('data_inicio',range.end).gt('data_fim',range.start);
 if(del.error){say('Não foi possível atualizar o preço: '+del.error.message,true);if(btn){btn.disabled=false;btn.textContent='Salvar preço do período'}return}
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
 if(btn){btn.disabled=false;btn.textContent='Salvar preço do período'}
 if(ins.error){say('Não foi possível salvar o preço: '+ins.error.message,true);return}
 await stampPricesDatesUpdated(cal.homeId);cal.selStart=null;cal.selEnd=null;await load();say(isPackage?'Pacote de '+nights+' diárias salvo: '+brlFormat(value)+' no total.':'Preço por diária atualizado para o período.');
}
async function setCalBlock(block){
 const range=calSelRange();if(!range)return;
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

function page(){const c=document.querySelector('#content');if(!c)return;const keepScroll=state._lastPage===state.page,scrollY=keepScroll?window.scrollY:0;const draft=state.filterDraft;
if(state.page==='precos'||state.page==='disponibilidade')state.page='precos-datas';
if(state.page==='precos-datas')c.innerHTML=pricesAndDatesPage();
else if(state.page==='sensivel'&&isAdmin())c.innerHTML=sensitivePage();
else if(state.page==='acessos'&&isAdmin()){c.innerHTML=analyticsPage();if(analyticsState.refreshOnEnter){analyticsState.refreshOnEnter=false;loadAnalytics(true);}else if(!analyticsState.loaded&&!analyticsState.loading&&!analyticsState.error)loadAnalytics();}
else if(state.page==='imoveis'){if(state.loadError&&!state.homes.length){c.innerHTML=loadErrorHtml()}else if(state.loading&&!state.homes.length){c.innerHTML=loadingHtml()}else c.innerHTML=`<div class="heading imoveis-heading"><div><h1>Imóveis</h1></div></div><div class="toolbar"><div class="search-box"><input id="search" placeholder="Buscar por nome, apelido ou bairro…" value="${safe(state.searchDraft)}"><button type="button" class="search-go" id="apply-search-lupa" aria-label="Aplicar filtros"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/></svg></button></div><div class="view-switch" aria-label="Modo de visualização"><button type="button" data-view-mode="list" class="${state.viewMode==='list'?'active':''}" aria-pressed="${state.viewMode==='list'}">☷ Lista</button><button type="button" data-view-mode="grid" class="${state.viewMode==='grid'?'active':''}" aria-pressed="${state.viewMode==='grid'}">▦ Grade</button></div></div><div class="status-filter" role="group" aria-label="Filtrar por situação"><button type="button" data-status-filter="todos" aria-pressed="${state.statusFilter==='todos'}">Todos</button><button type="button" data-status-filter="disponivel" aria-pressed="${state.statusFilter==='disponivel'}" ${hasPeriod(state.filters)?'':'disabled'}>Disponíveis</button><button type="button" data-status-filter="reservado" aria-pressed="${state.statusFilter==='reservado'}" ${hasPeriod(state.filters)?'':'disabled'}>Reservados</button><button type="button" data-status-filter="arquivado" aria-pressed="${state.statusFilter==='arquivado'}">Arquivados</button></div><details class="rental-filter-panel" ${state.filterPanelOpen?'open':''}><summary><span>⌕ Filtros de hospedagem</span><small>Combine localização, capacidade, quartos e comodidades</small></summary><div class="filter-panel-head"><b>Filtros</b><button type="button" class="link-btn" id="clear-filters">Limpar filtros</button></div><div class="rental-filter-grid"><label>Check-in<input type="date" data-filter="startDate" value="${safe(draft.startDate)}"></label><label>Check-out<input type="date" data-filter="endDate" value="${safe(draft.endDate)}"></label><label>Hóspedes<select data-filter="guests"><option value="">Qualquer</option>${[2,4,6,8,10,12,15,20].map(n=>'<option value="'+n+'" '+(draft.guests===String(n)?'selected':'')+'>'+n+'+ hóspedes</option>').join('')}</select></label><label>Dormitórios<select data-filter="bedrooms"><option value="">Qualquer</option>${[1,2,3,4,5,6].map(n=>'<option value="'+n+'" '+(draft.bedrooms===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><label>Suítes<select data-filter="suites"><option value="">Qualquer</option>${[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(draft.suites===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><label>Banheiros<select data-filter="bathrooms"><option value="">Qualquer</option>${[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(draft.bathrooms===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><div class="distance-chips"><span>Distância da praia</span><div role="group" aria-label="Distância da praia">${[['','Qualquer'],['0','Pé na areia'],['100','Até 100 m'],['300','Até 300 m'],['1000','Até 1 km']].map(([v,l])=>'<button type="button" data-distance-chip="'+v+'" aria-pressed="'+String(draft.distance===v)+'" class="'+(draft.distance===v?'chip-active':'')+'">'+l+'</button>').join('')}</div></div><div class="price-filter-block"><div class="price-filter-title"><b>Orçamento total da hospedagem</b><small>O valor total considera a diária de cada dia no período escolhido.</small></div><label>Faixa de preço<select data-price-range>${[['','Qualquer valor'],['-5000','Até R$ 5.000'],['5000-10000','R$ 5.000 a R$ 10.000'],['10000-25000','R$ 10.000 a R$ 25.000'],['25000-50000','R$ 25.000 a R$ 50.000'],['50000-','Acima de R$ 50.000']].map(([v,l])=>'<option value="'+v+'" '+(priceRangeKey(draft.minPrice,draft.maxPrice)===v?'selected':'')+'>'+l+'</option>').join('')}</select></label><p class="filter-price-note">Sem datas, o valor não esconde nenhum imóvel.</p></div><label>Bairro / região<select data-filter="bairro"><option value="">Todos os bairros</option>${[...new Set(state.homes.map(p=>String(p.bairro||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(v=>'<option value="'+safe(v)+'" '+(draft.bairro===v?'selected':'')+'>'+safe(v)+'</option>').join('')}</select></label><label>Tipo de imóvel<select data-filter="type"><option value="">Todos os tipos</option>${['Casa','Apartamento','Cobertura','Condomínio','Flat','Chalé'].map(v=>'<option '+(draft.type===v?'selected':'')+'>'+v+'</option>').join('')}</select></label></div><div class="filter-amenities"><b>O que não pode faltar?</b><div>${['Piscina','Piscina privativa','Ar-condicionado','Wi-Fi','Churrasqueira','Área gourmet','Pé na areia','Vista para o mar','Serviço de praia','Pet friendly','Vaga de garagem','Cozinha equipada','Máquina de lavar','Varanda','Sala de jogos','Berço infantil','Jacuzzi','Condomínio fechado'].map(v=>'<label><input type="checkbox" data-filter-amenity="'+safe(v)+'" '+(draft.amenities.includes(v)?'checked':'')+'> '+safe(v)+'</label>').join('')}</div></div><div class="filter-footer"><span>${draft.amenities.length+(draft.guests?1:0)+(draft.bedrooms?1:0)+(draft.suites?1:0)+(draft.bathrooms?1:0)+(draft.distance!==''?1:0)+(draft.type?1:0)+(draft.startDate?1:0)+(draft.endDate?1:0)+(draft.priceType?1:0)+((draft.minPrice!==''||draft.maxPrice!=='')?1:0)} critérios ativos</span><button type="button" class="btn primary" id="apply-search-panel">Aplicar filtros</button></div></details>${cards(state.homes.filter(p=>{
 const d=p.detalhes||{},f=state.filters,amenities=homeAmenitySet(p);
 const haystack=[p.titulo,p.apelido_privado,p.bairro,p.cidade,p.proprietario,p.descricao,JSON.stringify(d),...(Array.isArray(p.comodidades)?p.comodidades:[]),...(Array.isArray(p.camas)?p.camas:[])].join(' ');
 const matchesText=!state.query||normalizeSearchText(haystack).includes(normalizeSearchText(state.query));
 const numericMatch=(actual,minimum)=>minimum===''||Number(actual??0)>=Number(minimum);
 const locationMatch=!f.bairro||normalizeSearchText(p.bairro)===normalizeSearchText(f.bairro);
 const typeMatch=!f.type||normalizeSearchText(d.tipo_imovel)===normalizeSearchText(f.type);
 const distanceMatch=f.distance===''||p.distancia_praia===null||p.distancia_praia===undefined||(f.distance==='0'?Number(p.distancia_praia)===0:Number(p.distancia_praia)<=Number(f.distance));
 const amenitiesMatch=f.amenities.every(item=>amenities.has(normalizeSearchText(item)));
 const st=homeStatus(p);
 const statusMatch=state.statusFilter==='todos'?p.ativo!==false:state.statusFilter==='arquivado'?p.ativo===false:(st?st.key===state.statusFilter:true);
 return matchesText&&numericMatch(p.capacidade,f.guests)&&numericMatch(p.dormitorios,f.bedrooms)&&numericMatch(p.suites,f.suites)&&numericMatch(d.banheiros??p.banheiros,f.bathrooms)&&locationMatch&&typeMatch&&distanceMatch&&amenitiesMatch&&priceMatches(p,f)&&statusMatch;
}).sort(distanceSort))}${isAdmin()?'<button type="button" class="fab fab-new" data-new-home aria-label="Novo imóvel">＋</button>':''}<button type="button" class="fab fab-filters" id="open-filters" aria-label="Abrir filtros"><span class="fab-filters-glyphs" aria-hidden="true"><span class="glyph-search">⌕</span><span class="glyph-close">×</span></span><span class="fab-filters-label">Filtros</span></button>`;}
if(state.page==='ofertas')c.innerHTML=`<div class="heading"><div><small class="kicker">ATENDIMENTO AO CLIENTE</small><h1>Monte uma oferta.</h1><p>Informe as datas, selecione imóveis e gere uma mensagem pronta para revisar e copiar.</p></div></div><div class="two-col"><section class="panel"><h2>O que o cliente procura?</h2><form id="offer" class="form"><label>Nome do cliente (opcional)</label><input name="cliente" placeholder="Nome do cliente"><div class="row"><div><label>Entrada</label><input name="inicio" type="date" required></div><div><label>Saída</label><input name="fim" type="date" required></div></div><label>Quantidade de hóspedes</label><input name="hospedes" type="number" min="1" value="2" required><label>Escolha os imóveis</label><div class="choices">${state.homes.filter(p=>p.ativo!==false).map(p=>`<label class="choice"><input type="checkbox" name="home" value="${p.id}"><span><b>${safe(p.titulo)}</b><small>${p.capacidade||0} hóspedes</small></span></label>`).join('')}</div><button class="btn primary full">Gerar mensagem →</button></form></section><section class="panel"><small class="kicker">PRÉVIA DA MENSAGEM</small><h2>Pronta para revisar.</h2><textarea id="message" rows="17" placeholder="Sua mensagem aparecerá aqui…" readonly>${safe(state.message)}</textarea><button id="copy" class="btn secondary full" ${state.message?'':'disabled'}>Copiar mensagem</button><button id="save-offer" class="btn primary full" disabled>Salvar oferta</button></section></div>`;
if(state.page==='importar')c.innerHTML=`<div class="heading"><div><small class="kicker">IMPORTAÇÃO DE ANÚNCIOS</small><h1>Traga os dados para cá.</h1><p>Cole o texto do anúncio ou informe um link. Você revisa tudo antes de cadastrar.</p></div></div><div class="two-col"><section class="panel"><h2>Origem do anúncio</h2><div class="tabs"><button data-mode="url" class="${state.mode==='url'?'selected':''}">Link do anúncio</button><button data-mode="texto" class="${state.mode==='texto'?'selected':''}">Colar texto (alternativa)</button></div><form id="import" class="form">${state.mode==='url'?'<label>Link do anúncio</label><input name="url" type="url" placeholder="Cole um link do TemporadaLivre, CasaTemporada ou Airbnb" required><p class="field-help">Compatível com TemporadaLivre, CasaTemporada e Airbnb. O BancoImob tentará buscar título, descrição, características e fotos automaticamente.</p>':'<label>Texto do anúncio</label><textarea name="texto" rows="10" placeholder="Cole aqui o título, descrição e informações do anúncio que você copiou do site."></textarea><p class="field-help">Use esta alternativa apenas se o site bloquear a leitura automática do link.</p>'}<button class="btn primary full">Preparar prévia →</button></form></section><section class="panel"><small class="kicker">REVISÃO</small><h2>Confira antes de salvar.</h2><div id="draft">Ainda não há dados para revisar.</div></section></div><div class="notice"><b>Importação responsável</b><p>O leitor tenta buscar título e descrição do anúncio. Se o site bloquear a leitura, use “Colar texto”. Revise os dados antes de cadastrar.</p></div>`;
if(state.page==='proprietarios'&&isAdmin())c.innerHTML=ownersPage();
if(state.page==='revisar')c.innerHTML=reviewPage();
if(state.page==='equipe'&&isAdmin())c.innerHTML='<div class="heading"><div><small class="kicker">ACESSOS</small><h1>Equipe BancoImob</h1><p>Contas de consulta não podem cadastrar, alterar ou excluir imóveis.</p></div></div><section class="panel team-panel"><h2>Criar acesso de consulta</h2><form id="team-create" class="form"><div><label>Nome</label><input name="name" placeholder="Nome da pessoa" required></div><div><label>E-mail</label><input name="email" type="email" placeholder="pessoa@email.com" required></div><div><label>Senha inicial</label><input name="password" type="password" minlength="10" placeholder="Mínimo de 10 caracteres" required></div><button class="btn primary">Criar acesso</button><p class="field-help">O usuário será criado como somente leitura. Ele poderá consultar imóveis, fotos e informações internas.</p></form></section><section class="panel team-panel"><h2>Usuários cadastrados</h2><p class="field-help">Mais recentes primeiro. Consulte quando cada conta foi criada e o último acesso.</p><div id="team-list">Carregando usuários…</div></section>';
wire();if(keepScroll)window.scrollTo(0,scrollY);else window.scrollTo(0,0);state._lastPage=state.page;}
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
 const dismissed=new Map(state.reviewDismissals.map(x=>[x.imovel_id,x.dismissed_updated_at]));
 /* Só imóvel INCOMPLETO entra na fila: imóvel 100% cadastrado não
  * aparece (antes a fila era todo imóvel ativo nunca dispensado, e
  * qualquer updated_at novo re-enfileirava até os completos). */
 const queue=state.homes.filter(p=>p.ativo!==false&&reviewMissing(p,dismissed).length&&!reviewDismissedCurrent(p,dismissed));
 if(!queue.length)return '<div class="heading"><div><small class="kicker">REVISÃO RÁPIDA</small><h1>Fila zerada</h1><p>Não há imóveis incompletos pendentes. Imóvel 100% cadastrado não entra na fila.</p></div></div><section class="review-empty">Tudo em dia. <span>Só volta para cá imóvel incompleto que for atualizado depois de dispensado.</span></section>';
 const p=queue[0],photos=state.photos.filter(x=>x.imovel_id===p.id&&!mediaIsVideo(x)).sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0)),videos=state.photos.filter(x=>x.imovel_id===p.id&&mediaIsVideo(x));
 const d=p.detalhes||{},amenities=Array.isArray(p.comodidades)?p.comodidades:[];
 const missing=reviewMissing(p,dismissed);
 const gallery=photos.length?'<div class="review-gallery-track">'+photos.map((x,i)=>'<img src="'+safe(x.url)+'" alt="Foto '+(i+1)+'" loading="'+(i<3?'eager':'lazy')+'">').join('')+'</div>':videos.length?'<div class="review-gallery-track">'+videos.map(v=>{const poster=mediaPosterUrl(v);return poster?'<span class="review-video-thumb"><img src="'+safe(poster)+'" alt="Capa do vídeo do imóvel" loading="lazy"><span class="video-play">▶</span></span>':'<div class="review-no-photo">▶ Vídeo do imóvel</div>'}).join('')+'</div>':'<div class="review-no-photo">Sem fotos cadastradas</div>';
 const pencilSvg='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',trashSvg='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>';
 return '<div class="heading review-heading"><div><small class="kicker">REVISÃO RÁPIDA · '+queue.length+' NA FILA</small><h1>Revise seus imóveis</h1><p>'+(isAdmin()?'Deslize para a esquerda para editar. Deslize para a direita para dispensar.':'Deslize para os lados para dispensar.')+'</p></div><span class="review-counter">'+queue.length+' restantes</span></div><div class="review-swipe-wrap"><div class="review-swipe-bg review-swipe-bg-dismiss" aria-hidden="true">'+trashSvg+'<span>Dispensar</span></div>'+(isAdmin()?'<div class="review-swipe-bg review-swipe-bg-edit" aria-hidden="true">'+pencilSvg+'<span>Editar</span></div>':'<div class="review-swipe-bg review-swipe-bg-dismiss-right" aria-hidden="true">'+trashSvg+'<span>Dispensar</span></div>')+'<article class="review-card" data-review-swipe="'+p.id+'"><div class="review-gallery-wrap">'+gallery+'<span class="review-photo-count">'+photos.length+' fotos'+(videos.length?' · '+videos.length+(videos.length===1?' vídeo':' vídeos'):'')+'</span></div><div class="review-card-content"><div class="review-title-row"><div><small class="kicker">'+safe(p.bairro||'Bairro não informado')+'</small><h2>'+safe(p.titulo||'Imóvel sem título')+'</h2><p class="review-private">'+safe(p.apelido_privado||'Sem apelido privado')+'</p></div><span class="review-capacity">♙ '+(p.capacidade||'—')+' hóspedes</span></div><div class="review-facts"><span>'+ (p.dormitorios??'—')+' dormitórios</span><span>'+ (p.suites??'—')+' suítes</span><span>'+ (d.banheiros||'—')+' banheiros</span><span>'+ (d.vagas||'—')+' vagas</span><span>'+ (d.area_m2?d.area_m2+' m²':'Área não informada')+'</span><span>'+(p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m do mar':'Distância não informada')+'</span></div><div class="review-owner"><b>Proprietário:</b> '+safe(p.proprietario||'Não informado')+'</div><div class="review-amenities">'+amenities.map(x=>'<span>'+safe(x)+'</span>').join('')+'</div>'+(p.descricao?'<p class="review-description">'+safe(p.descricao)+'</p>':'')+'<div class="review-missing"><b>Informações que faltam</b><div>'+(missing.length?missing.map(x=>'<span>'+safe(x)+'</span>').join(''):'<span class="complete">Cadastro preenchido nos campos principais</span>')+'</div></div><div class="review-actions"><button class="btn secondary" data-review-dismiss="'+p.id+'">↶ Dispensar</button>'+(isAdmin()?'<button class="btn primary" data-review-edit="'+p.id+'">Revisar / editar</button>':'')+'</div><small class="review-hint">Dispensar não exclui o imóvel. Ele só volta à fila se continuar incompleto e o cadastro for atualizado.</small></div></article></div>';
}
function dismissReview(id){
 const p=state.homes.find(x=>x.id===id);if(!p)return;
 db.from('mare_review_dismissals').upsert({user_id:state.user.id,imovel_id:id,dismissed_updated_at:p.updated_at},{onConflict:'user_id,imovel_id'}).then(({error})=>{if(error){say('Não foi possível dispensar: '+error.message,true);return}state.reviewDismissals=state.reviewDismissals.filter(x=>x.imovel_id!==id);state.reviewDismissals.push({imovel_id:id,dismissed_updated_at:p.updated_at});page()});
}
function loadTeam(){
 const host=document.querySelector('#team-list');if(!host)return;
 db.auth.getSession().then(({data})=>fetch('/api/team-users',{headers:{Authorization:'Bearer '+(data.session?.access_token||'')}})).then(r=>r.json().then(j=>({ok:r.ok,j}))).then(({ok,j})=>{
  if(!ok)throw new Error(j.error||'Falha ao carregar usuários');
  const users=(j.users||[]).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  const render=()=>{
   const input=host.querySelector('#team-search'),query=String(input?.value||'').trim().toLocaleLowerCase('pt-BR');
   const filtered=users.filter(u=>[u.name,u.email,u.role].join(' ').toLocaleLowerCase('pt-BR').includes(query));
   const list=host.querySelector('#team-results');
   if(list)list.innerHTML=filtered.map(u=>'<div class="team-user"><b>'+safe(u.name||u.email)+'</b><span>'+safe(u.email)+'</span><small>'+safe(u.role||'Consulta')+' · Criado em '+(u.created_at?new Date(u.created_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'data indisponível')+' · '+(u.last_sign_in_at?'Último acesso '+new Date(u.last_sign_in_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Ainda não acessou')+'</small></div>').join('')||'<p>Nenhum usuário encontrado.</p>';
   const count=host.querySelector('#team-count');if(count)count.textContent=filtered.length+' de '+users.length+' usuários';
  };
  host.innerHTML='<input id="team-search" type="search" placeholder="Buscar por nome ou e-mail…" aria-label="Buscar usuários"><p id="team-count" class="field-help"></p><div id="team-results"></div>';
  host.querySelector('#team-search').addEventListener('input',render);render();
 }).catch(e=>{host.textContent=e.message});
}
async function runDeleteHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(button){button.disabled=true;button.textContent='Excluindo…';}
 const photoRows=state.photos.filter(photo=>photo.imovel_id===id);
 const storagePaths=photoRows.map(photo=>{try{const u=new URL(photo.url);const prefix='/storage/v1/object/public/mare-imoveis/';if(!u.pathname.includes(prefix))return '';return decodeURIComponent(u.pathname.split(prefix)[1]||'')}catch{return ''}}).filter(Boolean);
 const tasks=[
  ['vínculos de ofertas',()=>db.from('mare_oferta_imoveis').delete().eq('imovel_id',id)],
  ['fotos',()=>db.from('mare_fotos_imovel').delete().eq('imovel_id',id)],

  ['imóvel',()=>db.from('mare_imoveis').delete().eq('id',id)]
 ];
 for(const [label,run] of tasks){const result=await run();if(result.error){say('Não foi possível concluir a exclusão ('+label+'): '+result.error.message,true);if(button){button.disabled=false;button.textContent='Excluir'}return}}
 if(storagePaths.length){const storage=await db.storage.from('mare-imoveis').remove(storagePaths);if(storage.error)say('Imóvel excluído, mas algumas fotos antigas podem permanecer no armazenamento.',true)}
  say('Imóvel excluído.');await load();
}
async function deleteHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(!confirm('Excluir "'+p.titulo+'"? O imóvel, suas fotos e vínculos de ofertas serão removidos. Esta ação não pode ser desfeita.'))return;
 return runDeleteHome(id,button);
}
async function archiveHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(button){button.disabled=true;button.textContent='Arquivando…'}
 const result=await db.from('mare_imoveis').update({ativo:false}).eq('id',id);
 if(result.error){say('Não foi possível arquivar: '+result.error.message,true);if(button){button.disabled=false;button.textContent='Arquivar imóvel'}return}
 say('Imóvel arquivado — dá para desarquivar depois.');state.page='imoveis';state.sensitiveHomeId=null;await load();
}
async function unarchiveHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(button){button.disabled=true;button.textContent='Desarquivando…'}
 const result=await db.from('mare_imoveis').update({ativo:true}).eq('id',id);
 if(result.error){say('Não foi possível desarquivar: '+result.error.message,true);if(button){button.disabled=false;button.textContent='Desarquivar'}return}
 say('Imóvel desarquivado.');await load();
}
/* ÁREA SENSÍVEL: aberta a partir de Excluir no menu •••. Nada é apagado aqui
 * sem passar pela confirmação da própria página. */
function sensitivePage(){
 const p=state.homes.find(x=>x.id===state.sensitiveHomeId);
 if(!p)return '<div class="heading"><div><h1>Arquivar ou excluir</h1><p>Escolha um imóvel na lista para abrir esta área.</p></div></div><button class="btn secondary" data-back-imoveis>← Voltar para Imóveis</button>';
 const media=state.photos.find(f=>f.imovel_id===p.id&&f.capa&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id&&!mediaIsVideo(f));
 const coverUrl=media?media.url:homeCoverUrl(p);
 const cover=coverUrl?'<img src="'+safe(coverUrl)+'" alt="Foto de '+safe(p.titulo)+'">':'<span class="no-photo-label">Fotos em breve</span>';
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
 if(!list.length)return hasActiveCatalogFilters()?'<div class="empty">Nenhum imóvel encontrado — 0 resultados com esses filtros. Tente outros filtros.<br><br><button class="btn secondary" id="clear-filters-empty">Limpar filtros</button></div>':'<div class="empty">Nenhum imóvel encontrado. Cadastre uma casa para começar.</div>';
 const ordered=sortHomesAlphabetically(list);
 return '<div class="cards '+((state.viewMode==='list'||window.innerWidth<=600)?'cards-list':'cards-grid')+'" data-alpha-list="homes">'+ordered.map(p=>{
  const media=state.photos.find(f=>f.imovel_id===p.id&&f.capa&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id);
  const galleryPhotos=state.photos.filter(f=>f.imovel_id===p.id&&!mediaIsVideo(f)).sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0));
  const crop=media&&!mediaIsVideo(media)?readPhotoCrop(media.url):{zoom:1,x:50,y:50};
  const homeVideo=state.photos.find(f=>f.imovel_id===p.id&&mediaIsVideo(f));
  const videoBadge=homeVideo&&galleryPhotos.length?'<span class="card-video-badge">▶ Vídeo</span>':'';
  const videoCover=homeVideo?(mediaPosterUrl(homeVideo)?'<span class="video-cover has-poster"><img src="'+safe(mediaPosterUrl(homeVideo))+'" alt="Capa do vídeo de '+safe(p.titulo)+'" loading="lazy"><span class="video-play">▶</span></span>':'<span class="video-cover"><span>▶</span><b>Vídeo do imóvel</b><small>Abrir anúncio</small></span>'):'';
  const cover=galleryPhotos.length>1?'<div class="cover-gallery">'+galleryPhotos.map((g,i)=>'<img src="'+safe(g.url)+'" alt="Foto '+(i+1)+' de '+safe(p.titulo)+'" loading="lazy">').join('')+'</div><span class="gallery-count">'+galleryPhotos.length+' fotos</span>'+videoBadge:media&&!mediaIsVideo(media)?'<img src="'+safe(media.url)+'" alt="Foto de '+safe(p.titulo)+'" style="width:100%;height:100%;object-fit:cover;object-position:'+crop.x+'% '+crop.y+'%;transform:scale('+crop.zoom+')">'+videoBadge:videoCover||'<span class="no-photo-label">Fotos em breve</span>';
  const location=safe(p.bairro||'Localização não informada');
  const titleLine=String(p.titulo||'Imóvel')+(p.bairro&&!String(p.titulo||'').toLowerCase().includes(String(p.bairro).toLowerCase())?' — '+location:'');
  const distance=p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m do mar':'Distância não informada';
  const description=String(p.descricao||'').trim();
  const isList=state.viewMode==='list';
  const listDescription=description?'<p class="card-description">'+safe(description.length>170?description.slice(0,167).trim()+'…':description)+'</p>':'';
  const priceQuote=homePriceSummary(p);
  const st=homeStatus(p);
  const privateAlias=p.apelido_privado?'<p class="private-alias">'+safe(p.apelido_privado)+'</p>':'';
  return '<article class="home-card" id="home-card-'+safe(p.id)+'" data-home-card data-home-initial="'+homeInitial(p)+'"><div class="cover public-open" role="link" tabindex="0" data-open-public="'+p.id+'" aria-label="Abrir anúncio público">'+cover+'</div>'+privateAlias+'<div class="card-body"><h3 class="public-open-title" role="link" tabindex="0" data-open-public="'+p.id+'">'+safe(titleLine)+'</h3>'+listDescription+'<div class="facts">'+location+' · '+(p.dormitorios||0)+' dormitórios'+(p.suites?' · '+p.suites+' suítes':'')+' · '+distance+'</div>'+priceQuote+''+(st?'<div class="card-status status-'+st.key+'">'+safe(st.label)+'</div>':'')+syncLineHtml(p)+'<div class="card-foot"><div class="card-actions">'+(p.ativo===false?'<button data-unarchive-home="'+p.id+'">Desarquivar</button>':'')+(isAdmin()?'<button data-edit="'+p.id+'">Editar</button>':'')+'<span class="menu-wrap"><button type="button" class="btn-menu" data-card-menu aria-haspopup="menu" aria-expanded="false" aria-label="Mais ações">•••</button><span class="menu" role="menu">'+(isAdmin()?'<button type="button" role="menuitem" class="danger-text" data-remove-home="'+p.id+'">Excluir imóvel</button>':'')+'<button type="button" role="menuitem" data-open-public="'+p.id+'">Abrir anúncio</button><button type="button" role="menuitem" data-open-calendar="'+p.id+'">Calendário</button>'+(p.proprietario?'<button type="button" role="menuitem" data-open-owner-profile="'+safe(p.proprietario)+'">Proprietário</button>':'')+'<button type="button" role="menuitem" data-copy-public-link="'+p.id+'">Copiar link do anúncio</button><button type="button" role="menuitem" data-send-whatsapp="'+p.id+'">Conversar no WhatsApp</button><button type="button" role="menuitem" data-generate-contract="'+p.id+'">Gerar contrato</button></span></span></div></div></div></article>';
 }).join('')+'</div>'+(state.page==='imoveis'?alphabetRailHtml(ordered,'homes'):'');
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
/* CONTRATO: abre uma referência temporária e autenticada do imóvel; não transfere dados pessoais do contrato. */
async function startContractHandoff(imovelId,button){
 const popup=window.open('about:blank','_blank');
 if(!popup){say('Permita abrir uma nova janela para gerar o contrato.',true);return}
 if(button){button.disabled=true;button.textContent='Preparando…'}
 try{
  const session=await db.auth.getSession();
  const accessToken=session.data.session?.access_token;
  if(!accessToken)throw new Error('Sua sessão expirou. Entre novamente no BancoImob.');
  const response=await fetch('/api/contract-handoff',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+accessToken},body:JSON.stringify({action:'create',imovelId})});
  const result=await readContractHandoffResponse(response);
  if(!response.ok)throw new Error(result.error||'Não foi possível preparar o contrato.');
  popup.opener=null;
  popup.location.href='https://contrato-generator-bronca.vercel.app/locacao-temporada.html?handoff='+encodeURIComponent(result.token);
 }catch(error){popup.close();say(error.message||'Falha ao abrir o gerador de contratos.',true)}
 finally{if(button){button.disabled=false;button.textContent='Gerar contrato'}}
}
/*
 * COMPARTILHAMENTO: mensagem manual, sem dependência do Gemini.
 * O rascunho fica salvo no navegador e separado por imóvel.
 * A mensagem é opcional: vazia, só o link do anúncio é enviado.
 */
function openWhatsAppComposer(imovelId,button){
 const p=state.homes.find(home=>home.id===imovelId);if(!p)return;
 const link=publicListingUrl(imovelId),storageKey='bancoimob:whatsapp-draft:'+imovelId;
 let saved='';try{saved=localStorage.getItem(storageKey)||''}catch(error){/* O editor continua funcionando sem armazenamento local. */}
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal wa-composer" role="dialog" aria-modal="true" aria-labelledby="waComposerTitle"><div class="modal-head"><div><small class="kicker">COMPARTILHAR IMÓVEL</small><h2 id="waComposerTitle">Mensagem para o cliente</h2></div><button type="button" data-wa-close aria-label="Fechar">×</button></div><p class="field-help">Escreva sua mensagem, se quiser — o campo pode ficar vazio e só o link do anúncio será enviado. O texto é salvo automaticamente neste aparelho para este imóvel.</p><label for="wa-message">Mensagem (opcional)</label><textarea id="wa-message" rows="9" placeholder="Digite sua mensagem para o cliente…">'+safe(saved)+'</textarea><div class="wa-link-preview"><small>LINK DO ANÚNCIO</small><span>'+safe(link)+'</span></div><div class="actions"><button type="button" class="btn secondary" data-wa-close>Cancelar</button><button type="button" class="btn primary" data-wa-send>Enviar no WhatsApp ↗</button></div></section>';
 document.body.append(overlay);
 const textarea=overlay.querySelector('#wa-message'),send=overlay.querySelector('[data-wa-send]');
 const saveDraft=()=>{try{localStorage.setItem(storageKey,textarea.value)}catch(error){say('Não foi possível salvar o rascunho neste navegador.',true)}};
 const close=()=>{saveDraft();overlay.remove()};
 overlay.querySelectorAll('[data-wa-close]').forEach(el=>el.onclick=close);
 overlay.onclick=e=>{if(e.target===overlay)close()};
 textarea.addEventListener('input',saveDraft);
 send.onclick=()=>{const message=textarea.value.trim();saveDraft();const finalMessage=!message?link:(message.includes(link)?message:message+'\n\n'+link);window.open('https://wa.me/?text='+encodeURIComponent(finalMessage),'_blank','noopener')};
 textarea.focus();
}
/* Preço: edição exclusiva da diária-base do imóvel. */
function openPriceManager(imovelId){
 const home=state.homes.find(x=>x.id===imovelId);if(!home||!isAdmin())return;
 const current=state.prices.find(x=>x.imovel_id===imovelId&&x.tipo==='diaria'&&!x.data_inicio&&!x.data_fim&&normalizeSearchText(x.nome_periodo)==='diaria base');
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">PREÇOS DO IMÓVEL</small><h2>'+safe(home.titulo)+'</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><p class="field-help">Altere apenas a diária-base para datas comuns.</p><form id="base-price-form" class="form"><label>Diária-base<input name="valor" type="text" inputmode="decimal" autocomplete="off" placeholder="R$ 0,00" value="'+(current?brlFormat(current.valor):'')+'" required></label><button type="submit" class="btn primary">Salvar diária</button></form></section>';
 document.body.append(overlay);overlay.querySelector('[data-close]').onclick=()=>overlay.remove();overlay.onclick=e=>{if(e.target===overlay)overlay.remove()};
 const input=overlay.querySelector('[name="valor"]');input.onfocus=()=>{const n=brlNumber(input.value);input.value=input.value?String(n).replace('.',','):''};input.onblur=()=>{if(input.value.trim())input.value=brlFormat(brlNumber(input.value))};
 overlay.querySelector('#base-price-form').onsubmit=async e=>{e.preventDefault();const value=brlNumber(input.value);if(!Number.isFinite(value)||value<=0){say('Informe uma diária válida.',true);return}
  const row={imovel_id:imovelId,user_id:state.user.id,tipo:'diaria',nome_periodo:'Diária base',data_inicio:null,data_fim:null,valor:value,noites_minimas:1,observacao:'Estimativa inicial; valor revisável manualmente.'};
  const button=e.currentTarget.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Salvando…';
  const result=current?await db.from('mare_precos_imovel').update(row).eq('id',current.id).select().single():await db.from('mare_precos_imovel').insert(row).select().single();
  button.disabled=false;button.textContent='Salvar diária';if(result.error){say('Não foi possível salvar: '+result.error.message,true);return}
  state.prices=state.prices.filter(x=>x.id!==result.data.id);state.prices.push(result.data);await stampPricesDatesUpdated(imovelId);overlay.remove();page();say('Diária atualizada.');
 };
}
/* CALENDÁRIO ADMINISTRATIVO: mantém reservas e bloqueios existentes. */
function openReservationCalendar(imovelId){
 const p=state.homes.find(home=>home.id===imovelId);if(!p)return;
 let month=new Date();month.setDate(1);
 const overlay=document.createElement('div');overlay.className='backdrop';
 const statusLabel={bloqueado:'Bloqueado',reservado:'Reservado',confirmado:'Confirmado',concluido:'Concluído',cancelado:'Cancelado'};
 const active=['bloqueado','reservado','confirmado'];
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const render=()=>{
  const rows=state.reservations.filter(r=>r.imovel_id===imovelId).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
  const year=month.getFullYear(),mo=month.getMonth(),first=new Date(year,mo,1),offset=first.getDay(),days=new Date(year,mo+1,0).getDate();
  const cells=Array.from({length:offset},()=>'<span class="reservation-day empty"></span>');
  for(let day=1;day<=days;day++){const key=iso(new Date(year,mo,day)),rate=calDailyRate(p,key),holiday=calHolidayForDay(key);const hit=rows.find(r=>active.includes(r.status)&&r.data_inicio<=key&&r.data_fim>key);const cls=(hit?'busy '+safe(hit.status):'')+(rate&&rate.type==='pacote'?' package-day':'')+(holiday?' holiday-day':'');const title=[hit?statusLabel[hit.status]+' · '+date(hit.data_inicio)+' a '+date(hit.data_fim):'Disponível',rate&&rate.type==='pacote'?'Pacote '+brlFormat(rate.total):'',holiday?holiday.name:''].filter(Boolean).join(' · ');const label=rate&&rate.type==='pacote'?'Pacote':holiday?'Feriado':hit?'Ocupado':'Livre';cells.push('<span class="reservation-day '+cls+'" title="'+safe(title)+'"><b>'+day+'</b><small>'+label+'</small></span>')}
  const packageRows=state.prices.filter(r=>r.imovel_id===imovelId&&r.tipo==='pacote'&&r.data_inicio&&r.data_fim).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
  const packageList=packageRows.length?'<section class="reservation-packages"><h3>Pacotes cadastrados</h3>'+packageRows.map(r=>'<div class="reservation-row"><div><b>'+safe(r.nome_periodo||'Pacote')+'</b><small>'+date(r.data_inicio)+' → '+date(r.data_fim)+' · '+stayNights(r.data_inicio,r.data_fim)+' diárias · Total '+brlFormat(r.valor)+' · '+brlFormat(Number(r.valor)/Math.max(1,stayNights(r.data_inicio,r.data_fim)))+'/noite</small></div></div>').join('')+'</section>':'';
  const list=rows.length?rows.map(r=>'<div class="reservation-row"><div><b>'+date(r.data_inicio)+' → '+date(r.data_fim)+'</b> · '+stayNights(r.data_inicio,r.data_fim)+' diária'+(stayNights(r.data_inicio,r.data_fim)===1?'':'s')+'<small><span class="reservation-status '+safe(r.status)+'">'+safe(statusLabel[r.status]||r.status)+'</span>'+(isAdmin()&&r.cliente_nome?' · '+safe(r.cliente_nome):'')+'</small>'+(isAdmin()&&r.observacao?'<small>'+safe(r.observacao)+'</small>':'')+'</div>'+(isAdmin()?'<div class="reservation-row-actions"><button type="button" data-res-edit="'+r.id+'">Editar</button><button type="button" class="danger-text" data-res-delete="'+r.id+'">Excluir</button></div>':'')+'</div>').join(''):'<p class="field-help">Nenhum período registrado para este imóvel.</p>';
  overlay.querySelector('.reservation-calendar-body').innerHTML='<div class="reservation-month"><button type="button" data-month-prev aria-label="Mês anterior">‹</button><b>'+month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})+'</b><button type="button" data-month-next aria-label="Próximo mês">›</button></div><div class="reservation-grid">'+['D','S','T','Q','Q','S','S'].map(x=>'<b>'+x+'</b>').join('')+cells.join('')+'</div><div class="reservation-legend"><span><i class="free"></i>Disponível</span><span><i class="busy"></i>Ocupado</span><span><i class="package"></i>Pacote</span><span><i class="cal-sel"></i>Feriado</span></div>'+packageList+'<h3>Períodos registrados</h3><div class="reservation-list">'+list+'</div>'+(isAdmin()?'<form class="reservation-form" id="reservation-form"><h3 id="reservation-form-title">Registrar período</h3><input type="hidden" name="id"><div class="row"><label>Entrada<input type="date" name="data_inicio" required></label><label>Saída<input type="date" name="data_fim" required></label></div><div class="row"><label>Situação<select name="status"><option value="reservado">Reservado</option><option value="confirmado">Confirmado</option><option value="bloqueado">Bloqueado pelo proprietário</option><option value="concluido">Concluído</option><option value="cancelado">Cancelado</option></select></label><label>Cliente (opcional)<input name="cliente_nome" maxlength="120" placeholder="Nome do locatário"></label></div><label>Observação (opcional)<input name="observacao" maxlength="500" placeholder="Ex.: sinal recebido, aguardando contrato…"></label><div class="actions"><button type="button" class="btn secondary" data-res-reset>Limpar</button><button type="submit" class="btn primary">Salvar período</button></div></form>':'');
  overlay.querySelectorAll('[data-month-prev]').forEach(b=>b.onclick=()=>{month.setMonth(month.getMonth()-1);render()});
  overlay.querySelectorAll('[data-month-next]').forEach(b=>b.onclick=()=>{month.setMonth(month.getMonth()+1);render()});
  overlay.querySelectorAll('[data-res-edit]').forEach(b=>b.onclick=()=>{const r=rows.find(x=>x.id===b.dataset.resEdit),f=overlay.querySelector('#reservation-form');if(!r||!f)return;f.elements.id.value=r.id;f.elements.data_inicio.value=r.data_inicio;f.elements.data_fim.value=r.data_fim;f.elements.status.value=r.status;f.elements.cliente_nome.value=r.cliente_nome||'';f.elements.observacao.value=r.observacao||'';overlay.querySelector('#reservation-form-title').textContent='Editar período';f.scrollIntoView({behavior:'smooth',block:'center'})});
  overlay.querySelectorAll('[data-res-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('Excluir este período do calendário?'))return;const {error}=await db.from('mare_reservas').delete().eq('id',b.dataset.resDelete);if(error){say(error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==b.dataset.resDelete);await stampPricesDatesUpdated(imovelId);const freshEl=overlay.querySelector('#res-freshness');if(freshEl)freshEl.innerHTML=priceFreshnessHtml(state.homes.find(x=>x.id===imovelId)||{});render();say('Período excluído.')});
  const form=overlay.querySelector('#reservation-form');if(form){form.onsubmit=async e=>{e.preventDefault();const fd=new FormData(form),start=String(fd.get('data_inicio')),end=String(fd.get('data_fim'));if(!start||!end||end<=start){say('A saída deve ser posterior à entrada.',true);return}if(String(fd.get('status'))!=='bloqueado'&&stayNights(start,end)<calStayMinimumNights(start,end)){say('No Carnaval, a estadia mínima é de 5 diárias.',true);return}const id=String(fd.get('id')||''),row={imovel_id:imovelId,user_id:state.user.id,data_inicio:start,data_fim:end,status:String(fd.get('status')),cliente_nome:String(fd.get('cliente_nome')||'').trim()||null,observacao:String(fd.get('observacao')||'').trim()||null};const save=form.querySelector('button[type="submit"]');save.disabled=true;save.textContent='Salvando…';const result=id?await db.from('mare_reservas').update(row).eq('id',id).select().single():await db.from('mare_reservas').insert(row).select().single();save.disabled=false;save.textContent='Salvar período';if(result.error){say(result.error.message.includes('sobrepõe')?result.error.message:'Não foi possível salvar o período: '+result.error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==result.data.id);state.reservations.push(result.data);state.reservations.sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));await stampPricesDatesUpdated(imovelId);const freshEl=overlay.querySelector('#res-freshness');if(freshEl)freshEl.innerHTML=priceFreshnessHtml(state.homes.find(x=>x.id===imovelId)||{});render();say(id?'Período atualizado.':'Período registrado.')};overlay.querySelector('[data-res-reset]').onclick=()=>{form.reset();form.elements.id.value='';overlay.querySelector('#reservation-form-title').textContent='Registrar período'};}
 };
 overlay.innerHTML='<section class="modal reservation-modal" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">DISPONIBILIDADE</small><h2>'+safe(p.titulo)+'</h2><p class="field-help">'+safe(p.bairro||'')+'</p><span id="res-freshness">'+priceFreshnessHtml(p)+'</span></div><button type="button" data-res-close aria-label="Fechar">×</button></div><div class="reservation-calendar-body"></div></section>';
 document.body.append(overlay);overlay.querySelector('[data-res-close]').onclick=()=>overlay.remove();overlay.onclick=e=>{if(e.target===overlay)overlay.remove()};render();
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
function wire(){document.querySelectorAll('[data-analytics-visitor]').forEach(b=>b.onclick=()=>{analyticsState.visitorId=b.dataset.analyticsVisitor;analyticsState.homeId=null;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-visitor-back]').forEach(b=>b.onclick=()=>{analyticsState.visitorId=null;analyticsState.homeId=null;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-home]').forEach(b=>b.onclick=()=>{analyticsState.homeId=b.dataset.analyticsHome;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-home-back]').forEach(b=>b.onclick=()=>{analyticsState.homeId=null;page();window.scrollTo(0,0)});const analyticsRefresh=document.querySelector('#analytics-refresh');if(analyticsRefresh)analyticsRefresh.onclick=()=>{analyticsState.loaded=false;analyticsState.error='';loadAnalytics(true)};const analyticsMenuBtn=document.querySelector('#analytics-menu-btn');if(analyticsMenuBtn)analyticsMenuBtn.onclick=e=>{e.stopPropagation();const wrap=analyticsMenuBtn.closest('.analytics-fab-wrap');const open=wrap.classList.toggle('open');analyticsMenuBtn.setAttribute('aria-expanded',open?'true':'false')};const analyticsFabMenu=document.querySelector('.analytics-fab-menu');if(analyticsFabMenu)analyticsFabMenu.addEventListener('click',e=>e.stopPropagation());const analyticsMarkDevice=document.querySelector('#analytics-mark-device');if(analyticsMarkDevice)analyticsMarkDevice.onclick=()=>{const ownId=analyticsOwnVisitorId();if(!ownId){say('Este aparelho ainda não abriu um anúncio público, então não tem código de visitante para marcar. Abra um anúncio neste aparelho e volte aqui.',true);return}const ids=analyticsTeamIds();if(ids.includes(ownId)){analyticsSaveTeamIds(ids.filter(x=>x!==ownId));say('Este aparelho foi desmarcado da equipe.')}else{analyticsSaveTeamIds([...ids,ownId]);say('Este aparelho foi marcado como equipe.')}page()};const analyticsClearTeam=document.querySelector('#analytics-clear-team');if(analyticsClearTeam)analyticsClearTeam.onclick=()=>analyticsClear('team');const analyticsClearAll=document.querySelector('#analytics-clear-all');if(analyticsClearAll)analyticsClearAll.onclick=()=>analyticsClear('all');document.querySelectorAll('[data-analytics-toggle-team]').forEach(b=>b.onclick=()=>{const id=b.dataset.analyticsToggleTeam;const ids=analyticsTeamIds();if(ids.includes(id)){analyticsSaveTeamIds(ids.filter(x=>x!==id));say('Visitante desmarcado da equipe.')}else{analyticsSaveTeamIds([...ids,id]);say('Visitante marcado como equipe.')}page()});document.querySelectorAll('[data-open-public]').forEach(el=>{const go=()=>window.open(publicListingUrl(el.dataset.openPublic),'_blank','noopener');el.onclick=go;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});document.querySelectorAll('[data-send-whatsapp]').forEach(b=>b.onclick=()=>openWhatsAppComposer(b.dataset.sendWhatsapp,b));document.querySelectorAll('[data-manage-prices]').forEach(b=>b.onclick=()=>openPriceManager(b.dataset.managePrices));document.querySelectorAll('[data-open-calendar]').forEach(b=>b.onclick=()=>openReservationCalendar(b.dataset.openCalendar));document.querySelectorAll('[data-retry-load]').forEach(b=>b.onclick=()=>load());setupAlphabetRails();document.querySelectorAll('[data-cal-home-picker]').forEach(b=>b.onclick=()=>openCalHomePicker());document.querySelectorAll('[data-cal-home-pick-inline]').forEach(b=>b.onclick=()=>{cal.homeId=b.dataset.calHomePickInline;cal.selStart=null;cal.selEnd=null;page();const panel=document.querySelector('.cal-panel');if(panel)panel.scrollIntoView({behavior:'smooth',block:'start'})});document.querySelectorAll('[data-cal-prev]').forEach(b=>b.onclick=()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()-1,1);page()});document.querySelectorAll('[data-cal-next]').forEach(b=>b.onclick=()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()+1,1);page()});document.querySelectorAll('[data-cal-day]').forEach(b=>b.onclick=()=>{if(b.disabled)return;const d=b.dataset.calDay;const home=state.homes.find(h=>h.id===cal.homeId);const sel=calNextSelection(cal,d,home?calPackageForDay(home,d):null,calHolidayForDay(d));cal.selStart=sel.selStart;cal.selEnd=sel.selEnd;page()});document.querySelectorAll('[data-cal-clear]').forEach(b=>b.onclick=()=>{cal.selStart=null;cal.selEnd=null;page()});document.querySelectorAll('[data-cal-edit-base]').forEach(b=>b.onclick=()=>openPriceManager(b.dataset.calEditBase));document.querySelectorAll('[data-cal-edit-period]').forEach(b=>b.onclick=()=>openReservationCalendar(b.dataset.calEditPeriod));document.querySelectorAll('[data-cal-del-period]').forEach(b=>b.onclick=async()=>{if(!confirm('Excluir este período do calendário?'))return;const {error}=await db.from('mare_reservas').delete().eq('id',b.dataset.calDelPeriod);if(error){say(error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==b.dataset.calDelPeriod);await stampPricesDatesUpdated(cal.homeId);page();say('Período excluído.')});document.querySelectorAll('[data-cal-save-price]').forEach(b=>b.onclick=()=>askCalPriceMode());const calPriceInput=document.querySelector('#cal-price-input');if(calPriceInput)calPriceInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();askCalPriceMode()}};document.querySelectorAll('[data-cal-block]').forEach(b=>b.onclick=()=>setCalBlock(true));document.querySelectorAll('[data-cal-unblock]').forEach(b=>b.onclick=()=>setCalBlock(false));document.querySelectorAll('[data-copy-public-link]').forEach(b=>b.onclick=async()=>{const url=publicListingUrl(b.dataset.copyPublicLink);try{await navigator.clipboard.writeText(url);say('Link público copiado!')}catch{prompt('Copie o link público:',url)}});document.querySelectorAll('[data-new-home]').forEach(b=>b.onclick=()=>homeModal());document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>{state.page=b.dataset.goto;if(state.page==='acessos')analyticsState.refreshOnEnter=true;if(state.page==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}shell()});document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>homeModal(state.homes.find(p=>p.id===b.dataset.edit)));document.querySelectorAll('[data-generate-contract]').forEach(b=>b.onclick=()=>startContractHandoff(b.dataset.generateContract,b));document.querySelectorAll('[data-delete-home]').forEach(b=>b.onclick=()=>deleteHome(b.dataset.deleteHome,b));
document.querySelectorAll('[data-card-menu]').forEach(b=>b.onclick=e=>{e.stopPropagation();const menu=b.parentElement.querySelector('.menu');if(!menu)return;const wasOpen=menu.classList.contains('open');document.querySelectorAll('.menu.open').forEach(m=>{m.classList.remove('open');const t=m.parentElement.querySelector('[data-card-menu]');if(t)t.setAttribute('aria-expanded','false')});if(!wasOpen){menu.classList.add('open');b.setAttribute('aria-expanded','true')}});
document.querySelectorAll('[data-remove-home]').forEach(b=>b.onclick=()=>{state.sensitiveHomeId=b.dataset.removeHome;state.page='sensivel';shell()});
document.querySelectorAll('[data-back-imoveis]').forEach(b=>b.onclick=()=>{state.page='imoveis';state.sensitiveHomeId=null;shell()});
document.querySelectorAll('[data-archive-home]').forEach(b=>b.onclick=()=>archiveHome(b.dataset.archiveHome,b));
document.querySelectorAll('[data-unarchive-home]').forEach(b=>b.onclick=()=>unarchiveHome(b.dataset.unarchiveHome,b));
document.querySelectorAll('[data-delete-home-start]').forEach(b=>b.onclick=()=>{const c=document.querySelector('#deleteConfirm');if(c)c.hidden=false;b.hidden=true});
document.querySelectorAll('[data-delete-home-cancel]').forEach(b=>b.onclick=()=>{const c=document.querySelector('#deleteConfirm');if(c)c.hidden=true;const s=document.querySelector('[data-delete-home-start]');if(s)s.hidden=false});
document.querySelectorAll('[data-delete-home-confirm]').forEach(b=>b.onclick=()=>{state.page='imoveis';state.sensitiveHomeId=null;runDeleteHome(b.dataset.deleteHomeConfirm,b)});
document.querySelectorAll('[data-view-mode]').forEach(b=>b.onclick=()=>{state.viewMode=b.dataset.viewMode;page()});
document.querySelectorAll('[data-status-filter]').forEach(b=>b.onclick=()=>{state.statusFilter=b.dataset.statusFilter;page()});

if(!window.__bancoimobDocBound){window.__bancoimobDocBound=true;const closeOverlays=()=>{const pm=document.querySelector('#profileMenu');if(pm&&!pm.hidden){pm.hidden=true;const pb=document.querySelector('#profileBtn');if(pb)pb.setAttribute('aria-expanded','false')}document.querySelectorAll('.menu.open').forEach(m=>{m.classList.remove('open');const t=m.parentElement.querySelector('[data-card-menu]');if(t)t.setAttribute('aria-expanded','false')});document.querySelectorAll('.analytics-fab-wrap.open').forEach(w=>{w.classList.remove('open');const b=w.querySelector('#analytics-menu-btn');if(b)b.setAttribute('aria-expanded','false')});};document.addEventListener('click',e=>{closeOverlays()});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeOverlays()});}document.querySelectorAll('[data-review-dismiss]').forEach(b=>b.onclick=()=>dismissReview(b.dataset.reviewDismiss));document.querySelectorAll('[data-review-edit]').forEach(b=>b.onclick=()=>homeModal(state.homes.find(p=>p.id===b.dataset.reviewEdit)));const teamForm=document.querySelector('#team-create');if(teamForm)teamForm.onsubmit=async e=>{e.preventDefault();const f=new FormData(teamForm),button=teamForm.querySelector('button');button.disabled=true;button.textContent='Criando…';try{const session=await db.auth.getSession();const response=await fetch('/api/team-users',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.data.session.access_token},body:JSON.stringify({name:f.get('name'),email:f.get('email'),password:f.get('password')})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível criar o acesso.');say('Acesso de consulta criado.');teamForm.reset();loadTeam()}catch(error){say(error.message,true)}finally{button.disabled=false;button.textContent='Criar acesso'}};if(document.querySelector('#team-list'))loadTeam();document.querySelectorAll('[data-owner-edit]').forEach(b=>b.onclick=()=>ownerProfileModal(b.dataset.ownerEdit));document.querySelectorAll('[data-open-owner-profile]').forEach(b=>b.onclick=()=>ownerProfileModal(b.dataset.openOwnerProfile));const ownerNewForm=document.querySelector('#owner-new-form');if(ownerNewForm)ownerNewForm.onsubmit=e=>{e.preventDefault();ownerProfileModal(String(new FormData(ownerNewForm).get('name')||'').trim())};const swipe=document.querySelector('[data-review-swipe]');if(swipe){const wrap=swipe.closest('.review-swipe-wrap'),id=swipe.dataset.reviewSwipe,admin=isAdmin();let sx=0,sy=0,active=false,drag=false,dx=0;const resetSwipe=()=>{swipe.style.transition='transform .25s ease';swipe.style.transform='';if(wrap)wrap.classList.remove('swipe-show-dismiss','swipe-show-right')};swipe.addEventListener('pointerdown',e=>{if(e.target.closest('button,a,input,textarea,select,.review-gallery-wrap'))return;if(e.pointerType==='mouse'&&e.button!==0)return;sx=e.clientX;sy=e.clientY;dx=0;active=true;drag=false;swipe.style.transition='none'});swipe.addEventListener('pointermove',e=>{if(!active)return;const mx=e.clientX-sx,my=e.clientY-sy;if(!drag){if(Math.abs(mx)<8)return;if(Math.abs(my)>Math.abs(mx)){active=false;swipe.style.transition='';return}drag=true;try{swipe.setPointerCapture(e.pointerId)}catch(_){}}dx=mx;const w=swipe.offsetWidth||1,clamped=Math.max(-w*.6,Math.min(w*.6,dx));swipe.style.transform='translateX('+clamped+'px)';if(wrap){wrap.classList.toggle('swipe-show-dismiss',clamped>8);wrap.classList.toggle('swipe-show-right',clamped<-8)}});const endSwipe=()=>{if(!active)return;active=false;if(!drag){swipe.style.transition='';return}if(Math.abs(dx)<=100){resetSwipe();return}const dir=dx<0?-1:1,w=swipe.offsetWidth||1;swipe.style.transition='transform .22s ease';swipe.style.transform='translateX('+(dir*1.25*w)+'px)';setTimeout(()=>{if(dir<0){if(admin)homeModal(state.homes.find(p=>p.id===id));else dismissReview(id)}else{dismissReview(id)}},220);setTimeout(resetSwipe,600)};swipe.addEventListener('pointerup',endSwipe);swipe.addEventListener('pointercancel',()=>{if(!active)return;active=false;resetSwipe()})}document.querySelectorAll('.review-gallery-track').forEach(track=>{if(track.children.length<2)return;let index=0;track._timer=setInterval(()=>{if(!track.isConnected){clearInterval(track._timer);return}index=(index+1)%track.children.length;const el=track.children[index];if(el){const left=el.offsetLeft-track.offsetLeft-(track.clientWidth-el.clientWidth)/2;track.scrollTo({left:Math.max(0,left),behavior:'smooth'})}},4200)});// Os filtros são rascunhos até o clique explícito em Pesquisar.
const searchInput=document.querySelector('#search');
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
};const copy=document.querySelector('#copy');if(copy)copy.onclick=async()=>{try{await navigator.clipboard.writeText(state.message)}catch{say('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.',true)}};const save=document.querySelector('#save-offer');if(save){save.disabled=!state.message;save.onclick=async()=>{if(!state.offerForm||!state.offerIds.length)return;save.disabled=true;save.textContent='Salvando…';const d=state.offerForm;const {data,error}=await db.from('mare_ofertas').insert({cliente_nome:d.cliente,data_inicio:d.inicio,data_fim:d.fim,hospedes:d.hospedes,mensagem:state.message,status:'rascunho'}).select().single();if(error){say(error.message,true);save.disabled=false;save.textContent='Salvar oferta';return}const nights=Math.round((new Date(d.fim+'T12:00:00')-new Date(d.inicio+'T12:00:00'))/86400000);const rows=state.offerIds.map(id=>{const p=state.homes.find(x=>x.id===id);return {oferta_id:data.id,imovel_id:id,imovel_snapshot:{titulo:p.titulo,bairro:p.bairro,capacidade:p.capacidade,dormitorios:p.dormitorios}}});const result=await db.from('mare_oferta_imoveis').insert(rows);if(result.error){say('Oferta salva, mas houve falha ao vincular imóveis: '+result.error.message,true);save.disabled=false;save.textContent='Salvar oferta';return}say('Oferta salva no BancoImob.');save.textContent='Oferta salva ✓'}};const im=document.querySelector('#import');if(im)im.onsubmit=async e=>{e.preventDefault();const f=new FormData(im);let existingHomeId=null;let importedUrl='';let importedImage='';let importedImages=[];let importedVideo='';let importedDescription='';let importedTitle='';let importedContactPhone='';let text=String(f.get('texto')||'');if(state.mode==='url'){importedUrl=String(f.get('url')||'').trim();const submit=im.querySelector('button');submit.disabled=true;submit.textContent='Lendo anúncio…';try{const response=await fetch('/api/import-url',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:importedUrl})});const raw=await response.text();let result;try{result=JSON.parse(raw)}catch{throw new Error('O leitor recebeu uma resposta inválida do servidor. Atualize a página e tente novamente; se continuar, use “Colar texto”.')}if(!response.ok)throw new Error(result?.error||'Não consegui ler esse link.');importedTitle=String(result.title||'').trim();importedDescription=String(result.description||'').trim();importedImage=String(result.image||'').trim();importedImages=Array.isArray(result.images)?result.images.filter(x=>typeof x==='string'&&/^https:\/\//i.test(x)):[];if(importedImage&&!importedImages.includes(importedImage))importedImages.unshift(importedImage);importedImages=[...new Set(importedImages)];importedVideo=String(result.video||'').trim();importedContactPhone=String(result.contactPhone||'').trim();text=[result.title,result.description,result.text,importedContactPhone?'Contato/WhatsApp informado na origem: '+importedContactPhone:''].filter(Boolean).join('\n');if(!text.trim())throw new Error('Não encontrei dados suficientes nessa página.');}catch(error){say(error.message||'Falha ao importar o link.',true);submit.disabled=false;submit.textContent='Preparar prévia →';return}submit.disabled=false;submit.textContent='Preparar prévia →'}if(!text.trim()){say('Cole o texto do anúncio.',true);return}const pick=rx=>text.match(rx)?.[1]?.trim()||'';const normalized=text.replace(/\s+/g,' ').trim();const titleMatch=normalized.match(/Anúncio #\d+ \(Ref\. Imobiliária:[^)]+\)\s+(.+?)\s+Copiar link/i)||normalized.match(/(?:^|\s)(\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)[^.!?]{0,100}(?:pé na areia|beira-mar|frente para o mar|piscina)?)/i);const descriptionMatch=normalized.match(/Descrição\s+(?:do\s+)?imóvel\s+(.+?)(?=\s+Ref\.\s*TemporadaLivre\s*:)/i)||normalized.match(/((?:Casa|Apartamento|Sobrado|Chácara|Imóvel)\s+para\s+(?:aluguel|locação)\s+de\s+temporada\b.+?)(?=\s+Ref\.\s*TemporadaLivre\s*:)/i)||normalized.match(/(Casa\s+para\s+aluguel\s+de\s+temporada\b.+?)(?=\s+(?:Copiar link|Compartilhar|Adicionar aos favoritos)\b|$)/i);const cleanDescription=(descriptionMatch?.[1]||importedDescription||'').replace(/\s+/g,' ').replace(/^(?:Descrição\s+(?:do\s+)?imóvel\s*)/i,'').trim().slice(0,4000);const featureTitle=cleanDescription.match(/(?:^|[.!?]\s*)([^.!?]{0,100}(?:\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)|pé na areia|frente para o mar|beira-mar)[^.!?]{0,100})/i)?.[1]?.trim();const rawTitle=(titleMatch?.[1]||featureTitle||importedTitle.replace(/^Casa em .+? para Aluguel de Temporada\s*/i,'')).replace(/\s*#\s*\d+\s*$/,'').replace(/\s+/g,' ').trim();const genericTitle=/^casa em juquehy.*(?:aluguel|loca[cç][aã]o).*temporada/i.test(rawTitle)||/^an[uú]ncio\b/i.test(rawTitle);const cleanTitle=(genericTitle?'':rawTitle).slice(0,160);const suites=pick(/(\d+)\s*su[ií]tes?/i);const bedrooms=pick(/(\d+)\s*(?:dormit[oó]rios?|quartos?)/i)||suites;const guests=pick(/(\d+)\s*(?:pessoas|h[oó]spedes)/i)||pick(/(?:capacidade)\s*[:\-]?\s*(?:até\s*)?(\d+)/i);const distance=pick(/(\d+)\s*m(?:etros?)?\s*(?:do\s+mar|da\s+praia)/i);const amenityRules=[[/piscina/i,'Piscina'],[/churrasqueira/i,'Churrasqueira'],[/área\s+gourmet/i,'Área gourmet'],[/serviço\s+de\s+praia/i,'Serviço de praia'],[/jacuzzi/i,'Jacuzzi'],[/pé\s+na\s+areia/i,'Pé na areia'],[/vista\s+para\s+o\s+mar/i,'Vista para o mar'],[/ar[- ]condicionado|\b(a\/c|ar condicionado)\b/i,'Climatizada']];const amenities=amenityRules.filter(([pattern])=>pattern.test(normalized)).map(([,name])=>name);state.draft={texto:text,descricao:[cleanDescription,importedContactPhone?'Contato/WhatsApp: '+importedContactPhone:''].filter(Boolean).join('\n').slice(0,4000),titulo:cleanTitle||[pick(/(\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)[^.!?]{0,80}(?:pé na areia|frente para o mar|beira-mar)?)/i),pick(/(pé na areia[^.!?]{0,80})/i)].filter(Boolean).join(' ')||'Imóvel para temporada',bairro:pick(/\b(Juquehy|Barra do Una|Maresias|Boiçucanga|Camburi)\b/i),capacidade:guests,dormitorios:bedrooms,suites,distancia_praia:distance,comodidades:amenities,images:importedImages};document.querySelector('#draft').innerHTML=`<form id="review" class="form">${state.draft.images.length?'<div class="import-gallery-preview"><b>Fotos encontradas ('+state.draft.images.length+') — desmarque as que não são do imóvel</b><div>'+state.draft.images.map((src,i)=>'<figure><img src="'+safe(src)+'" alt="Foto '+(i+1)+'" loading="lazy" onerror="this.parentElement.classList.add(\'image-unavailable\');this.style.display=\'none\'"><figcaption>'+(i===0?'★ Capa ':'Foto '+(i+1)+' ')+'</figcaption><label class="import-photo-keep"><input type="checkbox" data-import-photo="'+i+'" checked> Manter</label></figure>').join('')+'</div></div>':'<div class="import-gallery-empty">Nenhuma foto foi detectada neste link. Se o anúncio bloquear as imagens, você poderá adicioná-las manualmente ao cadastro.</div>'}<label>Nome do anúncio</label><input name="titulo" value="${safe(state.draft.titulo)}" required><label>Apelido privado <small>(somente na área interna)</small></label><input name="apelido_privado" placeholder="Casa da esquina"><small class="field-help">Nunca será exibido em anúncios, links públicos, compartilhamentos ou PDFs.</small><label>Bairro</label><input name="bairro" value="${safe(state.draft.bairro)}"><div class="row"><div><label>Hóspedes</label><input name="capacidade" type="number" min="1" value="${safe(state.draft.capacidade)}" required></div><div><label>Dormitórios</label><input name="dormitorios" type="number" min="0" value="${safe(state.draft.dormitorios)}" required></div></div><div class="row"><div><label>Suítes</label><input name="suites" type="number" min="0" value="${safe(state.draft.suites)}"></div><div><label>Distância da praia (m)</label><input name="distancia_praia" type="number" min="0" value="${safe(state.draft.distancia_praia)}"></div></div><label>Descrição do imóvel</label><textarea name="descricao" rows="4">${safe(state.draft.descricao)}</textarea><button class="btn primary full">Salvar imóvel</button></form>`;document.querySelector('#review').onsubmit=async ev=>{ev.preventDefault();const reviewForm=ev.currentTarget,saveButton=reviewForm.querySelector('button[type="submit"]');if(saveButton){saveButton.disabled=true;saveButton.textContent='Salvando imóvel…'}const warnings=[];try{const d=new FormData(reviewForm);if(importedUrl){const existing=await db.from('mare_imoveis').select('id').eq('user_id',state.user.id).eq('url_origem',importedUrl).limit(1);if(existing.error)throw new Error('Não foi possível verificar se o imóvel já existe: '+existing.error.message);if(existing.data?.length){const existingId=existing.data[0].id;const existingPhotos=await db.from('mare_fotos_imovel').select('id',{count:'exact',head:true}).eq('imovel_id',existingId);if(existingPhotos.error)throw new Error('Não foi possível conferir as fotos do imóvel existente: '+existingPhotos.error.message);if((existingPhotos.count||0)>0){say('Este imóvel já está cadastrado e já possui fotos.');if(saveButton){saveButton.disabled=false;saveButton.textContent='Salvar imóvel'}return}existingHomeId=existingId;}}let homeId=existingHomeId;if(homeId){const update=await db.from('mare_imoveis').update({titulo:String(d.get('titulo')||'').trim(),apelido_privado:String(d.get('apelido_privado')||'').trim()||null,bairro:String(d.get('bairro')||'').trim()||null,capacidade:Number(d.get('capacidade')),dormitorios:Number(d.get('dormitorios')),suites:Number(d.get('suites')||0),distancia_praia:d.get('distancia_praia')?Number(d.get('distancia_praia')):null,comodidades:state.draft.comodidades||[],piscina:(state.draft.comodidades||[]).includes('Piscina'),churrasqueira:(state.draft.comodidades||[]).includes('Churrasqueira'),area_gourmet:(state.draft.comodidades||[]).includes('Área gourmet'),servico_praia:(state.draft.comodidades||[]).includes('Serviço de praia'),descricao:String(d.get('descricao')||''),url_origem:importedUrl||null}).eq('id',homeId).eq('user_id',state.user.id);if(update.error)throw new Error('Não foi possível atualizar o imóvel existente: '+update.error.message)}else{const {data:home,error}=await db.from('mare_imoveis').insert({user_id:state.user.id,titulo:String(d.get('titulo')||'').trim(),apelido_privado:String(d.get('apelido_privado')||'').trim()||null,bairro:String(d.get('bairro')||'').trim()||null,capacidade:Number(d.get('capacidade')),dormitorios:Number(d.get('dormitorios')),descricao:String(d.get('descricao')||''),url_origem:importedUrl||null}).select('id').single();if(error)throw new Error('Não foi possível salvar o imóvel: '+error.message);homeId=home.id;}const keptImages=importedImages.filter((_,index)=>{const box=reviewForm.querySelector('[data-import-photo="'+index+'"]');return !box||box.checked;});
if(keptImages.length){
 const photoRows=keptImages.map((imageUrl,index)=>({user_id:state.user.id,imovel_id:homeId,url:imageUrl,legenda:'Foto importada '+(index+1),ordem:index,capa:index===0}));
 // Grave primeiro os vínculos para que as fotos já apareçam no catálogo, mesmo se a cópia ao Storage demorar.
 const photoInsert=await db.from('mare_fotos_imovel').insert(photoRows).select('id,ordem,url');
 if(photoInsert.error){
  warnings.push('As fotos foram detectadas, mas não puderam ser vinculadas ao imóvel: '+photoInsert.error.message);
 }else{
  const savedRows=photoInsert.data||[];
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
let ownerProfilesLoaded=false;
async function ensureOwnerProfiles(){
  if(ownerProfilesLoaded)return state.ownerProfiles;
  ownerProfilesLoaded=true;
  try{
    const session=await db.auth.getSession();
    const token=session.data.session?.access_token;
    if(!token)return state.ownerProfiles;
    const response=await fetch('/api/owner-profile?action=list',{headers:{Authorization:'Bearer '+token}});
    const data=await response.json();
    if(response.ok&&Array.isArray(data.owners))state.ownerProfiles=data.owners;
  }catch(e){ownerProfilesLoaded=false;}
  return state.ownerProfiles;
}
/* Relação proprietário do imóvel (nome curto) -> perfil com dados
 * contratuais (nome completo): mesmo critério do handoff do CG.
 * Só resolve quando um único perfil com dados casa (prefixo ou grafia
 * próxima do primeiro nome); ambíguo não associa. */
const normOwnerName=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const ownerEditDistance=(a,b)=>{if(Math.abs(a.length-b.length)>1)return 2;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=b.length;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur}return prev[b.length]};
const ownerHasData=o=>{const d=o?.details||{};return Boolean(d.cpf||d.cnpj||d.rg||d.street||d.cep||d.account||d.pix||d.job||d.civil)};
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
const ownerOptionsHtml=current=>{
  const names=new Map();
  (state.ownerProfiles||[]).forEach(o=>{const n=String(o.owner_name||'').trim();if(n)names.set(n.toLowerCase(),n)});
  state.homes.forEach(h=>{const n=String(h.proprietario||'').trim();if(!n)return;const profile=ownerProfileForName(n);const label=profile?String(profile.owner_name||'').trim():n;if(label&&!names.has(label.toLowerCase()))names.set(label.toLowerCase(),label)});
  if(current&&![...names.values()].includes(current))names.set(String(current).toLowerCase(),current);
  return [...names.values()].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(n=>'<option value="'+safe(n)+'"'+(n===current?' selected':'')+'>'+safe(n)+'</option>').join('');
};
function ownersPage(){
  const before=state.ownerProfiles.length;
  ensureOwnerProfiles().then(list=>{if(state.page==='proprietarios'&&list.length!==before)page();});
  const byKey=new Map();
  (state.ownerProfiles||[]).forEach(o=>{const n=String(o.owner_name||'').trim();if(n)byKey.set(n.toLowerCase(),{name:n,hasData:ownerHasData(o)})});
  state.homes.forEach(h=>{const n=String(h.proprietario||'').trim();if(!n||byKey.has(n.toLowerCase()))return;const profile=ownerProfileForName(n);if(profile&&ownerHasData(profile))return;byKey.set(n.toLowerCase(),{name:n,hasData:false})});
  [...byKey.values()].forEach(o=>{if(o.hasData)return;const profile=ownerProfileForName(o.name);if(profile&&ownerHasData(profile)&&normOwnerName(profile.owner_name)!==normOwnerName(o.name))byKey.delete(o.name.toLowerCase())});
  const list=[...byKey.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  return '<div class="heading"><div><small class="kicker">CONTRATOS</small><h1>Proprietários</h1><p>Dados contratuais usados para pré-preencher o contrato no Contract Generator.</p></div></div>'
  +'<section class="panel"><h2>Cadastrar proprietário</h2><form id="owner-new-form" class="form"><div><label>Nome do proprietário</label><input name="name" placeholder="Nome completo ou razão social" required></div><button class="btn primary">Cadastrar dados contratuais</button></form></section>'
  +'<section class="panel"><h2>Proprietários cadastrados</h2>'+(list.length?'<div class="owners-list">'+list.map(o=>'<div class="owner-row"><div><b>'+safe(o.name)+'</b><small>'+(o.hasData?'Dados contratuais cadastrados':'Sem dados contratuais')+'</small></div><button type="button" class="btn secondary" data-owner-edit="'+safe(o.name)+'">Editar dados</button></div>').join('')+'</div>':'<p class="field-help">Nenhum proprietário ainda. Cadastre um imóvel com proprietário ou use o formulário acima.</p>')+'</section>';
}
function ownerProfileModal(ownerName){
  const existing=(state.ownerProfiles||[]).find(o=>String(o.owner_name||'').toLowerCase()===String(ownerName||'').toLowerCase());
  const d=existing?.details||{};
  const ov=document.createElement('div');ov.className='backdrop';
  ov.innerHTML=`<section class="modal"><div class="modal-head"><div><small class="kicker">PROPRIETÁRIOS</small><h2>Dados contratuais</h2></div><button data-close aria-label="Fechar">×</button></div><form id="owner-profile-form" class="form"><div><label>Nome do proprietário</label><input name="ownerName" value="${safe(ownerName||'')}" required placeholder="Nome completo ou razão social"></div><div><label>Tipo</label><select name="kind"><option value="PF" ${d.kind!=='PJ'?'selected':''}>Pessoa física</option><option value="PJ" ${d.kind==='PJ'?'selected':''}>Pessoa jurídica</option></select></div><div class="row"><div><label>RG</label><input name="rg" value="${safe(d.rg||'')}"></div><div><label>CPF</label><input name="cpf" value="${safe(d.cpf||'')}" maxlength="14"></div></div><div class="row"><div><label>CNPJ</label><input name="cnpj" value="${safe(d.cnpj||'')}"></div><div><label>Representante legal</label><input name="repName" value="${safe(d.repName||'')}"></div></div><div class="row"><div><label>RG do representante</label><input name="repRg" value="${safe(d.repRg||'')}"></div><div><label>CPF do representante</label><input name="repCpf" value="${safe(d.repCpf||'')}"></div></div><div class="row"><div><label>Estado civil</label><select name="civil">${['','solteiro(a)','casado(a)','divorciado(a)','viúvo(a)','união estável'].map(v=>'<option value="'+v+'" '+(String(d.civil||'')===v?'selected':'')+'>'+(v||'Selecione')+'</option>').join('')}</select></div><div><label>Profissão</label><input name="job" value="${safe(d.job||'')}"></div></div><h3>Endereço</h3><div class="row"><div><label>CEP</label><input name="cep" value="${safe(d.cep||'')}" maxlength="9" inputmode="numeric"></div><div><label>Logradouro</label><input name="street" value="${safe(d.street||'')}"></div></div><div class="row"><div><label>Número</label><input name="number" value="${safe(d.number||'')}"></div><div><label>Complemento</label><input name="comp" value="${safe(d.comp||'')}"></div></div><div class="row"><div><label>Bairro</label><input name="bairro" value="${safe(d.bairro||'')}"></div><div><label>Cidade</label><input name="city" value="${safe(d.city||'')}"></div></div><div class="row"><div><label>UF</label><input name="uf" maxlength="2" value="${safe(d.uf||'')}"></div></div><h3>Dados bancários</h3><div class="row"><div><label>Banco</label><select name="bankCode">${bankOptionsHtml(d.bankCode)}</select></div><div><label>Agência</label><input name="agency" value="${safe(d.agency||'')}"></div></div><div class="row"><div><label>Tipo de conta</label><select name="accountType"><option ${d.accountType!=='Poupança'?'selected':''}>CC (Corrente)</option><option ${d.accountType==='Poupança'?'selected':''}>Poupança</option></select></div><div><label>Conta</label><input name="account" value="${safe(d.account||'')}"></div></div><div><label>PIX</label><input name="pix" value="${safe(d.pix||'')}"></div><div class="actions"><button type="button" class="btn secondary" data-close>Cancelar</button><button class="btn primary" type="submit">Salvar dados contratuais</button></div></form></section>`;
  document.body.append(ov);
  ov.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>ov.remove());
  ov.onclick=e=>{if(e.target===ov)ov.remove()};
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
    button.disabled=true;button.textContent='Salvando…';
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
      ov.remove();
      say('Dados contratuais salvos.');
      if(state.page==='proprietarios')page();
    }catch(error){say(error.message||'Não foi possível salvar os dados contratuais.',true)}
    finally{button.disabled=false;button.textContent='Salvar dados contratuais';}
  };
}

/* FORMULÁRIO DO IMÓVEL: guarda dados de anúncio, características e mídia. */
function homeModal(p=null){
const ov=document.createElement('div');ov.className='backdrop';
const _restore=restoreDraft;restoreDraft=null;
let photoItems=_restore?_restore.photoItems:state.photos.filter(f=>f.imovel_id===p?.id).map(f=>({kind:'saved',...f}));
let removedPhotos=_restore?[..._restore.removedPhotos]:[];let newFiles=_restore?[..._restore.newFiles]:[];
if(p?.id&&pendingMedia[p.id]?.length){const _pend=pendingMedia[p.id];delete pendingMedia[p.id];for(const _item of _pend){photoItems.push(_item);if(_item.file&&!newFiles.includes(_item.file))newFiles.push(_item.file)}}
let descGen=null;let savedWhileGenerating=null;
const amenityOptions=['Piscina','Piscina privativa','Churrasqueira','Área gourmet','Serviço de praia','Jacuzzi','Pé na areia','Vista para o mar','Climatizada','Ar-condicionado','Wi-Fi','Piscina aquecida','Sauna','Lareira','Academia','Quadra de tênis','Condomínio fechado','Pet friendly','Vaga de garagem','Cozinha equipada','Máquina de lavar','Varanda','Sala de jogos','Berço infantil','Banheira infantil','Ducha externa','Jardim','Sacada','TV a cabo','Internet fibra'];
let amenityOrder=Array.isArray(p?.comodidades)&&p.comodidades.length?[...p.comodidades]:[p?.piscina?'Piscina':'',p?.churrasqueira?'Churrasqueira':'',p?.area_gourmet?'Área gourmet':'',p?.servico_praia?'Serviço de praia':''].filter(Boolean);
const amenityOrderHtml=()=>'<div class="amenity-order-list">'+(amenityOrder.length?amenityOrder.map((name,index)=>'<div class="amenity-order-item"><span>'+safe(index+1)+'. '+safe(name)+'</span><div><button type="button" data-amenity-up="'+index+'" '+(index===0?'disabled':'')+'>↑</button><button type="button" data-amenity-down="'+index+'" '+(index===amenityOrder.length-1?'disabled':'')+'>↓</button></div></div>').join(''):'<p class="muted">Marque as comodidades acima. As quatro primeiras ficam em destaque no anúncio.</p>')+'</div>';
const renderAmenities=()=>{const slot=ov.querySelector('#amenity-order-slot');if(slot)slot.innerHTML=amenityOrderHtml();ov.querySelectorAll('[data-amenity-up]').forEach(b=>b.onclick=()=>moveAmenity(Number(b.dataset.amenityUp),-1));ov.querySelectorAll('[data-amenity-down]').forEach(b=>b.onclick=()=>moveAmenity(Number(b.dataset.amenityDown),1))};
const moveAmenity=(index,delta)=>{const target=index+delta;if(target<0||target>=amenityOrder.length)return;[amenityOrder[index],amenityOrder[target]]=[amenityOrder[target],amenityOrder[index]];renderAmenities()};
const ordered=()=>photoItems;
const photoHtml=()=>{const firstPhotoIndex=photoItems.findIndex(x=>!mediaIsVideo(x)),firstVideoIndex=photoItems.findIndex(x=>mediaIsVideo(x));return '<div class="photo-manager"><div class="photo-manager-head"><b>Fotos e vídeos</b><span>'+photoItems.length+' mídia(s)</span>'+(p?.id&&photoItems.some(x=>x.kind==='saved')?'<button type="button" class="btn secondary" data-organize-rooms>Organizar por cômodo</button>':'')+'</div><p>Arraste para ordenar. A primeira foto será a capa; sem fotos, a capa do vídeo vira a capa do anúncio. Toque numa foto salva para marcar o cômodo dela.</p><div class="photo-grid">'+photoItems.map((photo,index)=>'<div class="photo-tile" draggable="true" data-photo-drag="'+index+'">'+mediaMarkup(photo,index)+'<span class="photo-order">'+((!mediaIsVideo(photo)&&index===firstPhotoIndex)||(mediaIsVideo(photo)&&firstPhotoIndex===-1&&index===firstVideoIndex)?'★ CAPA':(index+1))+'</span>'+(photo.kind==='saved'&&photo.ambiente?'<span class="photo-room-badge">'+roomLabel(photo.ambiente)+'</span>':'')+'<div class="photo-controls"><button type="button" data-photo-crop="'+index+'" '+(mediaIsVideo(photo)?'disabled':'')+'>✂ Corte</button><button type="button" data-photo-up="'+index+'" '+(index===0?'disabled':'')+' aria-label="Mover mídia para cima">↑</button><button type="button" data-photo-down="'+index+'" '+(index===photoItems.length-1?'disabled':'')+' aria-label="Mover mídia para baixo">↓</button><button type="button" class="remove-photo" data-photo-remove="'+index+'" aria-label="Remover mídia">×</button></div></div>').join('')+(!photoItems.length?'<div class="photo-empty">Nenhuma foto ou vídeo adicionado ainda.<br><span>Escolha imagens, envie um vídeo ou cole um link de vídeo.</span></div>':'')+'</div></div>'};
const renderPhotos=()=>{const host=ov.querySelector('#photo-manager-slot');if(host)host.innerHTML=photoHtml();wirePhotos()};
const openPhotoCrop=index=>{
 const photo=photoItems[index];if(!photo||mediaIsVideo(photo))return;
 const initial=photo.crop||readPhotoCrop(photo.url),source=photo.preview||String(photo.url||'').split('#')[0];
 const layer=document.createElement('div');layer.className='crop-backdrop';
 layer.innerHTML='<section class="crop-dialog" role="dialog" aria-modal="true"><div class="crop-dialog-head"><div><b>Ajustar enquadramento</b><small>O recorte será publicado no anúncio. A foto original será preservada.</small></div><button type="button" data-crop-close aria-label="Fechar">×</button></div><div class="crop-preview" data-crop-pan><img alt="Prévia do recorte"></div><p class="crop-pan-hint">☝ Arraste a foto com a mãozinha para reposicionar.</p><label>Zoom <output data-crop-zoom-value></output><input type="range" data-crop-zoom min="1" max="3" step=".05"></label><div class="crop-dialog-actions"><button type="button" class="btn secondary" data-crop-reset>Centralizar posição</button><button type="button" class="btn primary" data-crop-save>Aplicar corte</button></div></section>';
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
 const close=()=>layer.remove();layer.querySelector('[data-crop-close]').onclick=close;
 layer.onclick=e=>{if(e.target===layer)close()};
 layer.querySelector('[data-crop-reset]').onclick=()=>{x.value=50;y.value=50;paint()};
 layer.querySelector('[data-crop-save]').onclick=()=>{photo.crop={zoom:Number(zoom.value),x:Number(x.value),y:Number(y.value),applied:true};close();renderPhotos()};
};
const wirePhotos=()=>{const orgBtn=ov.querySelector('[data-organize-rooms]');if(orgBtn)orgBtn.onclick=()=>openRoomOrganizer(p.id,null,renderPhotos);ov.querySelectorAll('[data-photo-crop]').forEach(btn=>btn.onclick=()=>openPhotoCrop(Number(btn.dataset.photoCrop)));ov.querySelectorAll('[data-photo-up]').forEach(btn=>btn.onclick=()=>movePhoto(Number(btn.dataset.photoUp),-1));ov.querySelectorAll('[data-photo-down]').forEach(btn=>btn.onclick=()=>movePhoto(Number(btn.dataset.photoDown),1));ov.querySelectorAll('[data-photo-remove]').forEach(btn=>btn.onclick=()=>removePhoto(Number(btn.dataset.photoRemove)));let dragging=null;ov.querySelectorAll('[data-photo-drag]').forEach(tile=>{tile.ondragstart=e=>{dragging=Number(tile.dataset.photoDrag);e.dataTransfer.effectAllowed='move';tile.classList.add('dragging')};tile.ondragend=()=>{dragging=null;tile.classList.remove('dragging')};tile.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='move'};tile.ondrop=e=>{e.preventDefault();const target=Number(tile.dataset.photoDrag);if(dragging!==null&&dragging!==target){const moved=photoItems.splice(dragging,1)[0];photoItems.splice(target,0,moved);dragging=null;renderPhotos()}};let touchStart=null,touchMoved=false;tile.ontouchstart=e=>{dragging=Number(tile.dataset.photoDrag);tile.classList.add('dragging');const t=e.touches?.[0];touchStart=t?{x:t.clientX,y:t.clientY}:null;touchMoved=false};tile.ontouchmove=e=>{const t=e.touches?.[0];if(touchStart&&t&&Math.hypot(t.clientX-touchStart.x,t.clientY-touchStart.y)>12)touchMoved=true};tile.ontouchend=e=>{if(dragging===null)return;const wasDrag=touchMoved;const t=e.changedTouches?.[0],targetTile=t?document.elementFromPoint(t.clientX,t.clientY)?.closest('[data-photo-drag]'):null,target=Number(targetTile?.dataset.photoDrag);if(wasDrag&&targetTile&&Number.isInteger(target)&&target!==dragging){const moved=photoItems.splice(dragging,1)[0];photoItems.splice(target,0,moved)}dragging=null;tile.classList.remove('dragging');if(wasDrag)renderPhotos()};tile.onclick=e=>{if(e.target.closest('.photo-controls'))return;const item=photoItems[Number(tile.dataset.photoDrag)];if(p?.id&&item?.kind==='saved'&&item.id)openRoomOrganizer(p.id,item.id,renderPhotos)}})};
const movePhoto=(index,delta)=>{const target=index+delta;if(target<0||target>=photoItems.length)return;[photoItems[index],photoItems[target]]=[photoItems[target],photoItems[index]];renderPhotos()};
const removePhoto=index=>{const photo=photoItems[index];if(!photo)return;if(photo.kind==='saved')removedPhotos.push(photo);else if(photo.kind==='new'||photo.kind==='new-video'){URL.revokeObjectURL(photo.preview);newFiles=newFiles.filter(file=>file!==photo.file)}photoItems.splice(index,1);renderPhotos()};
ov.innerHTML=`<section class="modal"><div class="modal-head"><div><small class="kicker">IMÓVEIS</small><h2>${p?'Editar imóvel':'Novo imóvel'}</h2></div><button data-close aria-label="Fechar">×</button></div><form id="home-form" class="form"><div><label>Nome do anúncio</label><input name="titulo" value="${safe(p?.titulo||'')}" required placeholder="Casa Azul — Juquehy"></div><div><label>Apelido privado <small>(somente na área interna)</small></label><input name="apelido_privado" value="${safe(p?.apelido_privado||'')}" placeholder="Casa da esquina"><small class="field-help">Nunca será exibido no anúncio público ou no compartilhamento do imóvel.</small></div><div class="row"><div><label>Bairro</label><input name="bairro" value="${safe(p?.bairro||'')}"></div><div><label>Proprietário (interno)</label><input name="proprietario" list="owner-pick-list" value="${safe(p?.proprietario||'')}" placeholder="Nome do proprietário" autocomplete="off"><datalist id="owner-pick-list">${ownerOptionsHtml(p?.proprietario)}</datalist><small class="field-help">Escolha um proprietário cadastrado ou digite um novo nome.</small></div></div><div><label>Capacidade de hóspedes</label><input name="capacidade" type="number" min="1" value="${p?.capacidade||''}" required></div></div><div class="row"><div><label>Dormitórios</label><input name="dormitorios" type="number" min="0" value="${p?.dormitorios??''}" required></div><div><label>Suítes</label><input name="suites" type="number" min="0" value="${p?.suites??0}"></div></div><div><label>Distância da praia (m)</label><input name="distancia_praia" type="number" min="0" value="${p?.distancia_praia??''}"></div><section class="property-detail-editor"><h3>Características detalhadas</h3><div class="row"><div><label>Tipo de imóvel</label><select name="tipo_imovel"><option value="">Selecione</option>${['Casa','Apartamento','Cobertura','Condomínio','Flat','Chalé'].map(v=>'<option '+(p?.detalhes?.tipo_imovel===v?'selected':'')+'>'+v+'</option>').join('')}</select></div><div><label>Banheiros</label><input name="banheiros" type="number" min="0" value="${p?.detalhes?.banheiros??''}"></div></div><div class="row"><div><label>Vagas de garagem</label><input name="vagas" type="number" min="0" value="${p?.detalhes?.vagas??''}"></div><div><label>Área útil (m²)</label><input name="area_m2" type="number" min="0" value="${p?.detalhes?.area_m2??''}"></div></div><div class="row"><div><label>Check-in</label><input name="checkin" value="${safe(p?.detalhes?.checkin||'')}" placeholder="Ex.: 16h"></div><div><label>Check-out</label><input name="checkout" value="${safe(p?.detalhes?.checkout||'')}" placeholder="Ex.: 13h"></div></div><label>Configuração das camas</label><textarea name="camas" rows="2" placeholder="Ex.: Suíte 1: cama de casal e solteiro; suíte 2: cama de casal">${safe(Array.isArray(p?.camas)?p.camas.join('\n'):p?.detalhes?.camas||'')}</textarea><label>Regras e observações</label><textarea name="regras" rows="2" placeholder="Ex.: Não permite festas; levar roupa de cama e banho">${safe(p?.detalhes?.regras||'')}</textarea><label>Informações adicionais</label><textarea name="observacoes" rows="2" placeholder="O que mais o hóspede precisa saber?">${safe(p?.detalhes?.observacoes||'')}</textarea></section><div class="amenity-editor"><label>Comodidades que valorizam o imóvel</label><div class="amenity-checks">${amenityOptions.map(name=>'<label><input type="checkbox" data-amenity="'+safe(name)+'" '+(amenityOrder.includes(name)?'checked':'')+'> '+safe(name)+'</label>').join('')}<label><input type="checkbox" name="ativo" ${p?.ativo!==false?'checked':''}> Ativo</label></div><p>Você pode mudar a ordem abaixo. As quatro primeiras ficam em destaque no anúncio.</p><div id="amenity-order-slot">${amenityOrderHtml()}</div></div><div class="description-ai-head"><label>Descrição do imóvel</label><button type="button" class="btn secondary" id="generate-description">✦ Gerar descrição com IA</button></div><textarea name="descricao" rows="5">${safe(p?.descricao||'')}</textarea><small class="field-help">A IA usa os dados cadastrados e o rascunho digitado como base. Revise o texto antes de salvar.</small><div id="photo-manager-slot">${photoHtml()}</div><label class="upload-zone" for="home-photos"><span class="upload-icon">＋</span><b>Adicionar fotos</b><small>Toque para escolher uma ou várias imagens</small><small>JPG, PNG ou WebP · até 25 MB por foto</small></label><input id="home-photos" name="fotos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden><button type="button" id="add-video-link" class="btn secondary full">Adicionar link de vídeo</button><label class="upload-zone video-upload-zone" for="home-videos"><span class="upload-icon">▶</span><b>Enviar arquivo de vídeo</b><small>MP4, WebM ou MOV · a capa do vídeo é gerada automaticamente</small></label><input id="home-videos" type="file" accept="video/mp4,video/webm,video/quicktime" multiple hidden><div class="actions"><button type="button" class="btn secondary" data-close>Cancelar</button><button class="btn primary" type="submit">${p?'Salvar alterações':'Cadastrar imóvel'}</button></div></form></section>`;
document.body.append(ov);ensureOwnerProfiles().then(()=>{const dl=ov.querySelector('#owner-pick-list');if(dl)dl.innerHTML=ownerOptionsHtml(ov.querySelector('[name="proprietario"]')?.value||'');});const aiButton=ov.querySelector('#generate-description');if(aiButton)aiButton.onclick=()=>{const form=ov.querySelector('#home-form'),fd=new FormData(form),draft=String(fd.get('descricao')||'').trim(),details={titulo:fd.get('titulo'),bairro:fd.get('bairro'),capacidade:fd.get('capacidade'),dormitorios:fd.get('dormitorios'),suites:fd.get('suites'),distancia_praia:fd.get('distancia_praia'),comodidades:amenityOrder,tipo_imovel:fd.get('tipo_imovel'),banheiros:fd.get('banheiros'),vagas:fd.get('vagas'),area_m2:fd.get('area_m2'),camas:fd.get('camas'),checkin:fd.get('checkin'),checkout:fd.get('checkout'),regras:fd.get('regras'),observacoes:draft?('Rascunho da descrição, escrito pelo corretor — use como base e melhore: '+draft+(String(fd.get('observacoes')||'').trim()?'\nInformações adicionais: '+String(fd.get('observacoes')||'').trim():'')):fd.get('observacoes'),ar_condicionado:amenityOrder.includes('Ar-condicionado'),wifi:amenityOrder.includes('Wi-Fi'),pet_friendly:amenityOrder.includes('Pet friendly'),piscina_privativa:amenityOrder.includes('Piscina privativa'),cozinha_equipada:amenityOrder.includes('Cozinha equipada'),maquina_lavar:amenityOrder.includes('Máquina de lavar'),sala_jogos:amenityOrder.includes('Sala de jogos'),berco_infantil:amenityOrder.includes('Berço infantil'),varanda:amenityOrder.includes('Varanda')||amenityOrder.includes('Sacada'),vista_mar:amenityOrder.includes('Vista para o mar')};if(!details.titulo&&!draft&&!details.comodidades.length){say('Preencha alguns dados do imóvel (ou escreva um rascunho da descrição) antes de gerar.',true);return}if(descGen){say('A descrição já está sendo gerada em segundo plano.',true);return}aiButton.disabled=true;aiButton.textContent='Gerando em segundo plano…';const gen={draft};descGen=gen;(async()=>{try{const session=await db.auth.getSession();const response=await fetch('/api/generate-description',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+(session.data.session?.access_token||'')},body:JSON.stringify({property:details})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível gerar a descrição.');const text=String(result.description||'').trim();if(!text)throw new Error('A IA não devolveu uma descrição.');if(descGen!==gen)return;if(document.body.contains(ov)){const ta=form.elements.descricao;if(ta&&ta.value.trim()===draft){ta.value=text;say('Descrição gerada. Revise antes de salvar.')}else say('Descrição gerada, mas o texto foi alterado — toque em Gerar novamente para aplicar.',true)}else if(savedWhileGenerating){const swg=savedWhileGenerating;if(String(swg.descricao||'').trim()===draft){const realId=swg.tempId?resolvedHomeIds[swg.tempId]:swg.homeId;if(realId)applyGeneratedDescription(realId,{text:text,draft:draft});else if(swg.tempId)pendingDescByTempId[swg.tempId]={text:text,draft:draft}}}}catch(error){if(document.body.contains(ov))say(error.message||'Falha ao gerar descrição.',true)}finally{if(descGen===gen)descGen=null;aiButton.disabled=false;aiButton.textContent='✦ Gerar descrição com IA'}})();};ov.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>{newFiles.forEach(file=>URL.revokeObjectURL(file.preview));ov.remove()});wirePhotos();ov.querySelectorAll('[data-amenity]').forEach(input=>input.onchange=()=>{const name=input.dataset.amenity;if(input.checked&&!amenityOrder.includes(name))amenityOrder.push(name);else if(!input.checked)amenityOrder=amenityOrder.filter(x=>x!==name);renderAmenities()});renderAmenities();
ov.querySelector('#add-video-link').onclick=()=>{const raw=prompt('Cole o link público do vídeo (YouTube, Vimeo ou arquivo MP4/WebM/MOV).');if(!raw)return;const videoUrl=raw.trim();if(!videoEmbedUrl(videoUrl)){say('Use um link público do YouTube, Vimeo ou arquivo MP4/WebM/MOV.',true);return}photoItems.push({kind:'video',url:videoUrl,legenda:'VIDEO'});renderPhotos()};
ov.querySelector('[name="fotos"]').onchange=e=>{const files=Array.from(e.target.files||[]);if(files.some(file=>!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024)){say('Use fotos JPG, PNG ou WebP de até 25 MB cada.',true);e.target.value='';return}for(const file of files){file.preview=URL.createObjectURL(file);newFiles.push(file);photoItems.push({kind:'new',file,preview:file.preview})}e.target.value='';renderPhotos()};ov.querySelector('#home-videos').onchange=e=>{const files=Array.from(e.target.files||[]);if(files.some(file=>!['video/mp4','video/webm','video/quicktime'].includes(file.type))){say('Use vídeos MP4, WebM ou MOV.',true);e.target.value='';return}for(const file of files){file.preview=URL.createObjectURL(file);newFiles.push(file);photoItems.push({kind:'new-video',file,preview:file.preview,legenda:'VIDEO'})}e.target.value='';renderPhotos()};
ov.querySelector('#home-form').onsubmit=e=>{
 e.preventDefault();
 const f=new FormData(e.target),d={titulo:f.get('titulo').trim(),apelido_privado:String(f.get('apelido_privado')||'').trim()||null,bairro:f.get('bairro').trim()||null,proprietario:f.get('proprietario').trim()||null,updated_at:new Date().toISOString(),capacidade:Number(f.get('capacidade')),dormitorios:Number(f.get('dormitorios')),suites:Number(f.get('suites')||0),distancia_praia:f.get('distancia_praia')?Number(f.get('distancia_praia')):null,comodidades:amenityOrder,camas:String(f.get('camas')||'').split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),detalhes:{tipo_imovel:String(f.get('tipo_imovel')||''),banheiros:Number(f.get('banheiros')||0),vagas:Number(f.get('vagas')||0),area_m2:Number(f.get('area_m2')||0),checkin:String(f.get('checkin')||''),checkout:String(f.get('checkout')||''),camas:String(f.get('camas')||''),regras:String(f.get('regras')||''),observacoes:String(f.get('observacoes')||''),ar_condicionado:amenityOrder.includes('Ar-condicionado'),wifi:amenityOrder.includes('Wi-Fi'),pet_friendly:amenityOrder.includes('Pet friendly'),piscina_privativa:amenityOrder.includes('Piscina privativa'),vaga_garagem:amenityOrder.includes('Vaga de garagem'),cozinha_equipada:amenityOrder.includes('Cozinha equipada'),maquina_lavar:amenityOrder.includes('Máquina de lavar'),sala_jogos:amenityOrder.includes('Sala de jogos'),berco_infantil:amenityOrder.includes('Berço infantil'),varanda:amenityOrder.includes('Varanda')||amenityOrder.includes('Sacada'),vista_mar:amenityOrder.includes('Vista para o mar')},piscina:amenityOrder.includes('Piscina'),churrasqueira:amenityOrder.includes('Churrasqueira'),area_gourmet:amenityOrder.includes('Área gourmet'),servico_praia:amenityOrder.includes('Serviço de praia'),ativo:f.has('ativo'),descricao:f.get('descricao').trim()||null};
 const submit=e.target.querySelector('button[type="submit"]');
 submit.disabled=true;submit.textContent='Salvando…';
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
   const op={id:'tmp-photo-'+tempId+'-'+i,imovel_id:tempId,url:photo.preview||photo.url,legenda:photo.kind==='new-video'?'VIDEO':(photo.file?photo.file.name:'Foto'),ordem:i,capa:isCover,_pending:true};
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
 ov.remove();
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
  rollbackOptimisticSave(draft);
  restoreDraft=draft;
  if(state.page==='imoveis')shell();
  homeModal({...d,id:isEdit?realId:null});
  say('Não foi possível salvar: '+(error.message||'erro de conexão')+'. Seus dados foram mantidos — confira e toque em Salvar novamente.',true);
  return;
 }
 let sync=null;
 try{sync=await syncHomeMedia(savedId,photoItems,removedPhotos);}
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
 const keep=failedItems.filter(x=>x.kind==='new'||x.kind==='new-video'||x.kind==='video');
 if(keep.length)pendingMedia[homeId]=(pendingMedia[homeId]||[]).concat(keep);
 return sync;
}
async function processHomeMediaItem(homeId,photo,i,isCover){
 if(photo.kind==='saved'){
  if(mediaIsVideo(photo)){
   /* Vídeo antigo sem capa: gera o poster agora (best-effort, nunca trava o salvamento). */
   let legenda=photo.legenda;
   if(!mediaPosterUrl(photo)&&/\.(mp4|webm|mov)(?:$|\?)/i.test(String(photo.url||''))){
    const poster=await uploadVideoPoster(photo.url,homeId);
    if(poster)legenda=videoLegenda(poster);
   }
   await dbOk(db.from('mare_fotos_imovel').update({ordem:i,capa:false,legenda}).eq('id',photo.id));
   const sp=state.photos.find(f=>f.id===photo.id);if(sp){sp.ordem=i;sp.capa=false;sp.legenda=legenda;delete sp._pending;}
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
 const legenda=photo.kind==='new-video'?videoLegenda(await uploadVideoPoster(photo.preview||publicUrl,homeId)):file.name;
 const r=await dbOk(db.from('mare_fotos_imovel').insert({imovel_id:homeId,user_id:state.user.id,url:finalPhotoUrl,legenda,ordem:i,capa:isCover}).select('id,imovel_id,ordem,url,legenda,capa'));
 applySavedPhoto(homeId,photo,r.data);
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
 const video=state.photos.find(f=>f.imovel_id===homeId&&mediaIsVideo(f));
 const poster=video?mediaPosterUrl(video):'';
 if(coverEl&&poster&&coverEl.querySelector('.video-cover')&&!coverEl.querySelector('.video-cover img')){
  coverEl.innerHTML='<span class="video-cover has-poster"><img src="'+safe(poster)+'" alt="Capa do vídeo"><span class="video-play">▶</span></span>';
 }
}
/* DATA LOADER: consulta o Supabase sem alterar registros existentes.
 * Nunca deixa a tela em branco: mostra "carregando" e, se falhar, mostra
 * o erro com botão de tentar de novo. */
async function load(){
 state.loading=true;state.loadError=null;
 if(state.user)shell();
 try{
  const [h,f,dismissals,reservations,prices]=await Promise.all([db.from('mare_imoveis').select('*').order('created_at',{ascending:false}),db.from('mare_fotos_imovel').select('*').order('ordem',{ascending:true}),db.from('mare_review_dismissals').select('imovel_id,dismissed_updated_at').eq('user_id',state.user.id),db.from('mare_reservas').select('*').order('data_inicio',{ascending:true}),db.from('mare_precos_imovel').select('*')]);
  if(h.error)throw new Error(h.error.message);
  {const serverHomes=h.data||[];const serverPhotos=f.error?[]:(f.data||[]);const keepHomes=state.homes.filter(h=>h._syncing&&!serverHomes.some(x=>x.id===h.id));const keepPhotos=state.photos.filter(f=>f._pending&&[...serverHomes,...keepHomes].some(x=>x.id===f.imovel_id));const removedIds=new Set(Object.values(syncRemovedPhotoIds).flatMap(s=>[...s]));state.homes=[...serverHomes,...keepHomes];state.photos=[...serverPhotos.filter(x=>!removedIds.has(x.id)),...keepPhotos];}state.reviewDismissals=dismissals.error?[]:(dismissals.data||[]);state.reservations=reservations.error?[]:(reservations.data||[]);state.prices=prices.error?[]:(prices.data||[]);
  if(reservations.error)say('Não foi possível carregar o calendário: '+reservations.error.message,true);
  if(prices.error)say('Não foi possível carregar os preços: '+prices.error.message,true);
  state.loading=false;
 }catch(error){
  state.loading=false;
  state.loadError=error?.message||'Falha de conexão';
  say('Não foi possível carregar os imóveis: '+state.loadError,true);
 }
 if(state.user)shell();
}
function loadingHtml(){return '<div class="empty loading-state"><b>Carregando imóveis…</b><br><span>Aguarde um instante.</span></div>'}
function loadErrorHtml(){return '<div class="empty load-error"><b>Não foi possível carregar os imóveis.</b><br><span>'+safe(state.loadError||'Falha de conexão. Verifique a internet e tente novamente.')+'</span><br><br><button type="button" class="btn primary" data-retry-load>Tentar novamente</button></div>'}
function renderPageError(error){
 const html='<div class="empty load-error"><b>Algo deu errado ao mostrar esta página.</b><br><span>'+safe(error?.message||'Erro inesperado.')+'</span><br><br><button type="button" class="btn primary" onclick="location.reload()">Recarregar a página</button></div>';
 const c=document.querySelector('#content');
 if(c)c.innerHTML=html;
 else if(!document.querySelector('#login'))app.innerHTML='<main class="main"><section class="content">'+html+'</section></main>';
}
if(!window.__bancoimobErrorBound){window.__bancoimobErrorBound=true;window.addEventListener('unhandledrejection',e=>{if(!document.querySelector('#login')&&(!document.querySelector('#content')||!document.querySelector('#content').innerHTML.trim()))renderPageError(e.reason instanceof Error?e.reason:new Error('Falha ao carregar os dados.'))});}

async function publicListingPage(id){
 app.innerHTML='<main class="public-listing"><p>Carregando anúncio…</p></main>';
 const {data,error}=await db.rpc('mare_public_listing',{p_imovel_id:id}),p=data;
 if(error||!p){app.innerHTML='<main class="public-listing"><a href="/">BancoImob</a><h1>Anúncio indisponível</h1><p>Este link pode estar incorreto ou o imóvel não está mais publicado.</p></main>';return}
 const media=(Array.isArray(p.fotos)?p.fotos:[]).filter(f=>f.url);
 const photos=media.filter(f=>!mediaIsVideo(f));
 const videos=media.filter(f=>mediaIsVideo(f));
 const orderedPhotos=[...photos].sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa)));
 const hero=orderedPhotos[0]||null,otherPhotos=orderedPhotos.slice(1);
 const heroVideo=videos[0]||null;
 const heroHtml=hero?'<figure class="public-hero"><img src="'+safe(hero.url)+'" alt="Foto principal do imóvel" fetchpriority="high"></figure>':heroVideo?'<figure class="public-hero public-hero-video">'+mediaMarkup(heroVideo,0)+'</figure>':'<div class="public-no-photo">Fotos em breve</div>';
 const galleryItems=otherPhotos.map((f,i)=>'<img src="'+safe(f.url)+'" alt="Foto do imóvel" loading="lazy">').join('')+videos.map((v,i)=>'<figure class="public-video">'+mediaMarkup(v,i)+'</figure>').join('');
 const galleryHtml=galleryItems?'<div class="public-gallery">'+galleryItems+'</div>':'';
 const d=p.detalhes||{};const dormN=Number(p.dormitorios)||0,suitesN=Number(p.suites)||0,dormLabel=dormN===1?'1 dormitório':dormN+' dormitórios',suitesLabel=suitesN===1?'1 suíte':suitesN+' suítes',dormSuites=dormN&&suitesN?(dormN===suitesN?suitesLabel:suitesN<dormN?dormLabel+', sendo '+suitesLabel:dormLabel+' · '+suitesLabel):dormN?dormLabel:suitesN?suitesLabel:'';const facts=[dormSuites,p.capacidade?p.capacidade+' hóspedes':'',d.banheiros?d.banheiros+' banheiros':'',d.vagas?d.vagas+' vagas':'',d.area_m2?d.area_m2+' m²':'',p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m da praia':''].filter(Boolean);
 const amenityItems=[...(Array.isArray(p.comodidades)?p.comodidades:[]),p.piscina?'Piscina':'',p.churrasqueira?'Churrasqueira':'',p.area_gourmet?'Área gourmet':'',p.servico_praia?'Serviço de praia':'',d.ar_condicionado?'Ar-condicionado':'',d.wifi?'Wi-Fi':'',d.pet_friendly?'Pet friendly':'',d.piscina_privativa?'Piscina privativa':'',d.cozinha_equipada?'Cozinha equipada':'',d.maquina_lavar?'Máquina de lavar':'',d.sala_jogos?'Sala de jogos':'',d.berco_infantil?'Berço infantil':'',d.varanda?'Varanda / sacada':'',d.vista_mar?'Vista para o mar':''].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i);
 const amenitiesHtml=amenityItems.length?'<section class="public-amenities-section"><h2>Comodidades</h2><div class="public-amenities">'+amenityItems.map(a=>'<span>'+safe(a)+'</span>').join('')+'</div></section>':'';const extraFacts=[d.tipo_imovel,d.checkin?'Check-in '+d.checkin:'',d.checkout?'Check-out '+d.checkout:''].filter(Boolean);const extraFactsHtml=extraFacts.length?'<section class="public-description"><h2>Outras informações</h2><p>'+extraFacts.map(safe).join(' · ')+'</p></section>':'';const beds=Array.isArray(p.camas)?p.camas:[];const bedsHtml=beds.length?'<section class="public-description"><h2>Configuração das camas</h2><p>'+beds.map(safe).join('<br>')+'</p></section>':'';const rulesText=[d.regras,d.observacoes].filter(Boolean).join('\n\n');const rulesHtml=rulesText?'<section class="public-description"><h2>Regras e observações</h2><p>'+safe(rulesText).replace(/\n/g,'<br>')+'</p></section>':'';
 const galleryTitle=(otherPhotos.length||videos.length)?'<h2 class="public-gallery-title">Fotos e vídeos do imóvel</h2>':'';
 app.innerHTML='<main class="public-listing"><header class="public-head"><a href="/">≈ BancoImob</a><span>Anúncio de temporada</span></header><section class="public-content">'+heroHtml+amenitiesHtml+extraFactsHtml+bedsHtml+galleryTitle+galleryHtml+'<p class="public-kicker">'+safe(p.bairro||p.cidade||'Litoral Norte')+'</p><h1>'+safe(p.titulo)+'</h1><p class="public-facts">'+facts.map(safe).join(' · ')+'</p>'+(p.descricao?'<section class="public-description"><h2>Sobre o imóvel</h2><p>'+safe(p.descricao).replace(/\n/g,'<br>')+'</p></section>':'')+rulesHtml+'<p class="public-note">Consulte disponibilidade e condições para as datas desejadas.</p></section></main>';
}
if(!ready){setup()}else if(/^\/imovel\/[0-9a-f-]{36}$/i.test(location.pathname)){publicListingPage(location.pathname.split('/').pop())}else{db.auth.onAuthStateChange((event,s)=>{state.user=s?.user||null;if(event==='PASSWORD_RECOVERY'){changePassword();return}if(!state.user)login();else load()});db.auth.getSession().then(({data})=>{state.user=data.session?.user||null;if(state.user)load();else login()}).catch(error=>renderPageError(error))}
],['revisar','Revisão rápida','♡'],...(isAdmin()?[['importar','Importar anúncio','⇧'],['equipe','Equipe','♙']]:[])];
/* APP SHELL: navegação, sessão ativa e ações globais. */
/* NAVEGAÇÃO MOBILE-FIRST: sem header no topo. A barra inferior é a
 * navegação principal (estilo Instagram); Sair, tema e Sobre vivem no
 * menu de perfil, aberto pelo avatar. Importar/Equipe (admin) também. */
function bottomNavHtml(){
 const items=nav().filter(([id])=>['imoveis','precos-datas','revisar'].includes(id));
 return items.map(([id,label,ico])=>'<button type="button" data-page="'+id+'" class="nav '+(state.page===id?'active':'')+'"><span>'+ico+'</span>'+label+'</button>').join('')+'<button type="button" class="nav nav-profile" id="profileBtn" aria-haspopup="true" aria-expanded="false"><span class="user user-mini">'+safe(initials(state.user))+'</span>Perfil'+analyticsBadgeHtml()+'</button>';
}
function profileMenuHtml(){
 return '<button type="button" id="profile-about">ⓘ Sobre o BancoImob</button><button type="button" id="profile-theme">☾ Modo escuro</button>'+(isAdmin()?'<button type="button" data-page="acessos">◉ Acessos aos anúncios'+analyticsBadgeHtml()+'</button><button type="button" data-page="importar">⇧ Importar anúncio</button><button type="button" data-page="equipe">♙ Equipe</button><button type="button" data-page="proprietarios">♟ Proprietários</button>':'')+'<button type="button" id="profile-logout" class="danger-text">Sair ↗</button>';
}
function shell(){app.innerHTML=`<div class="layout"><main class="main"><section class="content" id="content"></section></main><nav class="bottom-nav" aria-label="Navegação principal">${bottomNavHtml()}</nav><div class="profile-menu" id="profileMenu" hidden>${profileMenuHtml()}</div></div>`;document.querySelectorAll('[data-page]').forEach(b=>b.onclick=e=>{e.preventDefault();state.page=b.dataset.page;if(state.page==='acessos')analyticsState.refreshOnEnter=true;if(state.page==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}shell()});const profileBtn=document.querySelector('#profileBtn'),profileMenu=document.querySelector('#profileMenu');if(profileBtn&&profileMenu){const setMenu=open=>{profileMenu.hidden=!open;profileBtn.setAttribute('aria-expanded',String(open))};profileBtn.onclick=e=>{e.stopPropagation();setMenu(profileMenu.hidden)};profileMenu.onclick=e=>e.stopPropagation();const aboutBtn=document.querySelector('#profile-about');if(aboutBtn)aboutBtn.onclick=()=>{setMenu(false);openAboutModal()};const themeBtn=document.querySelector('#profile-theme');if(themeBtn)themeBtn.onclick=()=>{toggleTheme()};const logoutBtn=document.querySelector('#profile-logout');if(logoutBtn)logoutBtn.onclick=()=>db.auth.signOut();}applyTheme(document.documentElement.dataset.theme||'light');try{page()}catch(error){renderPageError(error);}loadAnalyticsBadge();}
/*
 * FILTROS DE HOSPEDAGEM: regras comerciais do catálogo.
 * O orçamento usa uma diária válida para todo o intervalo ou a diária base
 * claramente identificada. Registros antigos ambíguos não entram no cálculo.
 */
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
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true" aria-labelledby="aboutModalTitle"><div class="modal-head"><div><small class="kicker">SOBRE O BANCOIMOB</small><h2 id="aboutModalTitle">Resumo</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><div class="about-modal-body">'+aboutPanelHtml()+'</div></section>';
 document.body.append(overlay);
 overlay.querySelector('[data-close]').onclick=()=>overlay.remove();
 overlay.onclick=e=>{if(e.target===overlay)overlay.remove()};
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
const analyticsState = { loading: false, loaded: false, error: '', data: null, visitorId: null, homeId: null, clearing: false, novos: 0, badgeAt: 0, badgeLoading: false, refreshOnEnter: false, refreshQueued: false };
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
  if (!isAdmin() || state.page === 'acessos' || analyticsState.badgeLoading) return;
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
  analyticsState.loading = true; analyticsState.error = '';
  try {
    const session = await db.auth.getSession();
    const response = await fetch('/api/owner-profile?action=analytics', { headers: { Authorization: 'Bearer ' + (session.data.session?.access_token || '') } });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'Não foi possível carregar os acessos.');
    analyticsState.data = result; analyticsState.loaded = true;
    if (state.page === 'acessos') analyticsMarkSeen(result.atualizadoEm);
  } catch (error) {
    analyticsState.error = error.message || 'Não foi possível carregar os acessos.';
  } finally {
    analyticsState.loading = false;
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
  gallery_open: 'Galeria', counter_click: 'Contador de fotos', slider_open: 'Slider de fotos', slider_nav: 'Navegação no slider', room_click: 'Fotos de cômodo', like_click: 'Gostei', dislike_click: 'Não gostei', reaction_remove: 'Removeu o like/dislike', reserve_click: 'Quero reservar', phone_click: 'Telefone', contact_click: 'Contato',
  availability_click: 'Disponibilidade'
};
const analyticsSectionLabel = { fotos: 'viu as fotos', descricao: 'leu a descrição', contato: 'chegou ao contato', fim: 'foi até o fim' };
const analyticsOriginLabel = { whatsapp: 'WhatsApp', google: 'Google', instagram: 'Instagram', facebook: 'Facebook', direto: 'link direto', outros: 'outra origem' };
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
    '<button type="button" role="menuitem" id="analytics-refresh"' + busy + '>Atualizar</button>' +
    '<button type="button" role="menuitem" id="analytics-mark-device"' + busy + '>' + (ownMarked ? 'Este aparelho é da equipe ✓' : 'Marcar este aparelho como equipe') + '</button>' +
    '<button type="button" role="menuitem" id="analytics-clear-team"' + busy + '>Limpar acessos da equipe</button>' +
    '<button type="button" role="menuitem" class="analytics-danger" id="analytics-clear-all"' + busy + '>Limpar todos os acessos</button>' +
    '</div>' +
    '<button type="button" class="analytics-fab" id="analytics-menu-btn" aria-haspopup="true" aria-expanded="false" aria-label="Opções de acessos">•••</button>' +
    '</div>';
}
function analyticsPersonCardsHtml(list) {
  if (!list?.length) {
    return '<section class="panel analytics-panel"><p class="field-help">Nenhum acesso registrado ainda. Assim que alguém abrir um anúncio, a pessoa aparece aqui como #1.</p></section>';
  }
  const teamIds = analyticsTeamIds();
  return '<div class="analytics-people">' + list.map(v =>
    '<button type="button" class="analytics-person" data-analytics-visitor="' + safe(v.visitor_id) + '">' +
      '<span class="analytics-person-head"><b>' + safe(analyticsVisitorName(v)) + '</b>' +
      (teamIds.includes(v.visitor_id) ? '<span class="analytics-team-badge">equipe</span>' : '') +
      '<small>último acesso ' + safe(analyticsWhen(v.ultimoAcesso)) + '</small></span>' +
      analyticsReportHtml(v) +
    '</button>'
  ).join('') + '</div>';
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
  if (event.tipo === 'slider_nav') return 'Navegou no slider' + (event.foto ? ' até a foto ' + event.foto + (event.fotoTotal ? ' de ' + event.fotoTotal : '') : '');
  if (event.tipo === 'like_click') return 'Deu like (Gostei)';
  if (event.tipo === 'dislike_click') return 'Deu dislike (Não gostei)';
  if (event.tipo === 'reaction_remove') return 'Removeu o like/dislike';
  if (event.tipo === 'reserve_click') return 'Tocou em Quero reservar';
  if (event.tipo === 'room_click') { const roomPhrase = { sala: 'da Sala', cozinha: 'da Cozinha', quarto: 'do Quarto', suite: 'da Suíte', banheiro: 'do Banheiro', piscina: 'da Piscina', sauna: 'da Sauna', varanda: 'da Varanda', 'area-externa': 'da Área externa', fachada: 'da Fachada', outros: 'de outros espaços' }; return 'Viu fotos ' + (roomPhrase[event.ambiente] || 'do cômodo'); }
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
  const back = '<button type="button" class="btn secondary analytics-back" data-analytics-visitor-back>‹ Voltar às pessoas</button>';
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
    'código #' + (v.codigo || '?'),
    aparelhoCodigo.length === 6 ? 'aparelho ' + aparelhoCodigo : '',
    isTeam ? 'aparelho da equipe' : '',
    'primeiro acesso ' + analyticsWhen(v.primeiroAcesso),
    'último acesso ' + analyticsWhen(v.ultimoAcesso),
    'veio de ' + (analyticsOriginLabel[v.origem] || v.origem || 'link direto'),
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
    '<p class="analytics-breadcrumb">Acessos › ' + safe(analyticsVisitorName(v)) + '</p>' +
    '<h2 class="analytics-home-title">' + safe(analyticsVisitorName(v)) + '</h2>' +
    '<p class="field-help analytics-visitor-identity">' + safe(identity) + '</p>' +
    '<section class="panel analytics-panel">' + analyticsReportHtml(v) +
      '<div class="analytics-actions"><button type="button" class="btn secondary" data-analytics-toggle-team="' + safe(v.visitor_id) + '">' + (isTeam ? 'Desmarcar da equipe' : 'Marcar como equipe') + '</button></div>' +
    '</section>' +
    homesHtml;
}
/* Nível 3 da hierarquia: log desta pessoa só neste imóvel, na ordem
 * cronológica. Nenhum evento de outro imóvel entra nesta lista. */
function analyticsVisitorHomeLogHtml(v, h) {
  const back = '<button type="button" class="btn secondary analytics-back" data-analytics-home-back>‹ Voltar aos imóveis</button>';
  if (!h) return back + '<section class="panel analytics-panel"><p class="field-help">Imóvel não encontrado nos acessos desta pessoa nos últimos 30 dias.</p></section>';
  /* A API nova já entrega os eventos dentro do imóvel; o filtro abaixo
   * só protege contra uma resposta antiga em cache durante o deploy. */
  const eventos = (h.eventos || (v.eventos || []).filter(event => event.imovel_id === h.imovel_id))
    .filter(event => !event.imovel_id || event.imovel_id === h.imovel_id);
  const timelineHtml = eventos.length
    ? '<section class="panel analytics-panel"><h2>Log neste imóvel</h2><div class="analytics-timeline">' + eventos.map(event =>
        '<div class="analytics-event"><span class="analytics-event-when">' + safe(analyticsWhen(event.t)) + '</span><span class="analytics-event-what"><b>' + safe(analyticsEventLabel(event)) + '</b></span></div>'
      ).join('') + '</div></section>'
    : '<section class="panel analytics-panel"><h2>Log neste imóvel</h2><p class="field-help">Nenhuma atividade detalhada registrada neste imóvel.</p></section>';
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
    timelineHtml;
}
function analyticsPage() {
  const head = '<div class="heading"><div><small class="kicker">ANÚNCIOS PÚBLICOS</small><h1>Acessos</h1></div></div>';
  if (analyticsState.loading && !analyticsState.data) return head + '<section class="panel analytics-panel"><p class="field-help">Carregando acessos…</p></section>';
  if (analyticsState.error) return head + '<section class="panel analytics-panel"><p class="field-help">' + safe(analyticsState.error) + '</p><button type="button" class="btn secondary" id="analytics-refresh">Tentar de novo</button></section>';
  const data = analyticsState.data;
  if (!data) return head + '<section class="panel analytics-panel"><p class="field-help">Carregando acessos…</p></section>';
  if (data.pendingMigration) {
    return head + '<section class="panel analytics-panel"><h2>Falta aplicar a migration no Supabase</h2><p class="field-help">A tabela de acessos (mare_anuncio_eventos) ainda não existe, então nada está sendo gravado. Os anúncios funcionam normalmente. Aplique a migration combinada mais recente e depois toque em Atualizar.</p><button type="button" class="btn secondary" id="analytics-refresh">Atualizar</button></section>';
  }
  if (analyticsState.visitorId) {
    const visitor = (data.visitantesDetalhe || []).find(v => v.visitor_id === analyticsState.visitorId);
    return head + analyticsVisitorDetailHtml(visitor);
  }
  return head + analyticsActionsHtml() +
    (data.pendingIntelligenceMigration ? '<section class="panel analytics-panel"><p class="field-help">Falta aplicar a migration combinada mais recente para registrar cliques e fotos distintas. O básico continua sendo medido.</p></section>' : '') +
    analyticsPersonCardsHtml(data.visitantesDetalhe || []);
}

/* ORGANIZAR FOTOS POR CÔMODO: fluxo rápido estilo Revisão rápida —
 * foto grande, opções de cômodo numa barra flutuante na área do
 * polegar; tocar numa opção marca, salva de forma OTIMISTA em
 * background (sem esperar o servidor) e já vai para a próxima foto,
 * até o fim. Erro de salvamento não trava o fluxo nem perde a
 * marcação: fica na fila com botão de tentar de novo. A marcação mora
 * na coluna ambiente de mare_fotos_imovel. */
const ROOM_OPTIONS = [['sala','Sala'],['cozinha','Cozinha'],['quarto','Quarto'],['suite','Suíte'],['banheiro','Banheiro'],['piscina','Piscina'],['sauna','Sauna'],['varanda','Varanda'],['area-externa','Área externa'],['fachada','Fachada'],['outros','Outros']];
function roomLabel(slug){const found=ROOM_OPTIONS.find(([s])=>s===slug);return found?found[1]:''}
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
    const poster=mediaIsVideo(photo)?mediaPosterUrl(photo):'';
    const media=mediaIsVideo(photo)
      ? (poster?'<img src="'+safe(poster)+'" alt="Vídeo do imóvel">':'<div class="room-video-placeholder">Vídeo do imóvel</div>')
      : '<img src="'+safe(photo.url)+'" alt="Foto do imóvel">';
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
      const {error}=await db.from('mare_fotos_imovel').update({ambiente:slug}).eq('id',photoId);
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
    layer.remove();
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
 const packs=rows.filter(r=>r.tipo==='pacote'&&r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<r.data_fim);
 const pack=packs.find(r=>r.data_inicio===day)||packs[0];
 if(pack){const packNights=Math.max(1,stayNights(pack.data_inicio,pack.data_fim)),share=Number(pack.valor)/packNights;return {label:'Pacote R$ '+share.toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'pacote',value:share,total:Number(pack.valor),nights:packNights,row:pack}}
 const daily=rows.filter(r=>r.tipo==='diaria');
 const seasonal=daily.filter(r=>r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<r.data_fim).sort((a,b)=>stayNights(a.data_inicio,a.data_fim)-stayNights(b.data_inicio,b.data_fim))[0];
 if(seasonal)return {label:'R$ '+Number(seasonal.valor).toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'diaria',value:Number(seasonal.valor)};
 const base=daily.find(r=>!r.data_inicio&&!r.data_fim&&normalizeSearchText(r.nome_periodo)==='diaria base');
 if(base)return {label:'R$ '+Number(base.valor).toLocaleString('pt-BR',{maximumFractionDigits:0}),type:'base',value:Number(base.valor)};
 return null;
}
function calDayReservation(home,day){return state.reservations.find(r=>r.imovel_id===home.id&&['bloqueado','reservado','confirmado'].includes(String(r.status||'').toLowerCase())&&r.data_inicio<=day&&r.data_fim>day)||null}
/* SEMANTICA DE DATAS (regra do Andre): tocar no dia 1 e depois no dia 5
 * = check-in dia 1, checkout dia 5, 4 diarias (checkout - check-in).
 * Ocupado do check-in ate a vespera do checkout (1,2,3,4).
 * Armazenamento: data_inicio = check-in, data_fim = checkout (exclusiva
 * nas noites, como sempre foi no banco). Um toque so = check-in aguardando
 * checkout: nao salva nada; tocar o mesmo dia de novo limpa a selecao. */
function calSelRange(){if(!cal.selStart||!cal.selEnd||cal.selEnd<=cal.selStart)return null;return {start:cal.selStart,end:cal.selEnd}}
/* Pacote que cobre um dia do calendario (tipo='pacote', valor total). */
function calPackageForDay(home,day){if(!home)return null;const packs=state.prices.filter(r=>r.imovel_id===home.id&&r.tipo==='pacote'&&r.data_inicio&&r.data_fim&&day>=r.data_inicio&&day<r.data_fim);return packs.find(r=>r.data_inicio===day)||packs[0]||null}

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
function calHolidayForDay(day){const y=Number(day.slice(0,4)),all=[...calHolidayPackages(y-1),...calHolidayPackages(y)];return all.find(p=>p.start===day)||all.find(p=>day>=p.start&&day<p.end)||null}
function calStayMinimumNights(start,end){const first=Number(start.slice(0,4))-1,last=Number(end.slice(0,4))+1;let minimum=1;for(let year=first;year<=last;year++)for(const holiday of calHolidayPackages(year)){if(normalizeSearchText(holiday.name).includes('carnaval')&&start<holiday.end&&end>holiday.start)minimum=Math.max(minimum,5)}return minimum}
function calHolidayForRange(start,end){const p=calHolidayForDay(start);return p&&p.start===start&&p.end===end?p:null}
/* Toque num dia do calendario -> nova selecao. Selecao manual em curso
 * (inicio sem fim) sempre fecha avulso, mesmo dentro de feriado. Pacote
 * de preco salvo tem precedencia sobre o de feriado. Tocar de novo no
 * pacote de feriado ja selecionado sai do pacote: aquele dia vira inicio
 * de selecao avulsa. */
function calNextSelection(sel,day,pricePack,holidayPack){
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
/* Foto de capa do imovel (miniatura em Precos e datas). */
function homeCoverUrl(home){const media=state.photos.filter(f=>f.imovel_id===home.id);const cover=media.find(f=>f.capa&&!mediaIsVideo(f))||media.find(f=>!mediaIsVideo(f));if(cover)return cover.url;const video=media.find(f=>mediaIsVideo(f)&&mediaPosterUrl(f));return video?mediaPosterUrl(video):null}
function calHomeThumbHtml(home){const url=homeCoverUrl(home);return url?'<span class="cal-home-thumb"><img src="'+safe(url)+'" alt="" loading="lazy"></span>':'<span class="cal-home-thumb is-empty" aria-hidden="true"></span>'}
function alphabetRailHtml(homes,scope){const available=new Set(homes.map(homeInitial));return '<nav class="cal-alpha-rail is-collapsed" data-alpha-rail="'+scope+'" aria-label="Índice alfabético"><button type="button" class="cal-alpha-toggle" data-alpha-toggle="'+scope+'" aria-expanded="false" aria-label="Mostrar índice alfabético">A–Z</button><div class="cal-alpha-letters">'+ALPHABET.map(letter=>'<button type="button" data-alpha-letter="'+letter+'" data-alpha-scope="'+scope+'" class="'+(available.has(letter)?'':'is-empty')+'" aria-label="Letra '+letter+(available.has(letter)?'':' (sem imóveis)')+'">'+letter+'</button>').join('')+'</div></nav><div class="cal-alpha-preview" data-alpha-preview="'+scope+'" aria-hidden="true"></div>'}
function pricesAndDatesPage(){
 const homes=sortHomesAlphabetically(state.homes.filter(h=>h.ativo!==false));
 if(!cal.month){const n=new Date();cal.month=new Date(n.getFullYear(),n.getMonth(),1)}
 if(!homes.length)return '<div class="heading"><div><small class="kicker">GESTÃO COMERCIAL</small><h1>Preços e datas</h1><p>Calendário de preços e disponibilidade por imóvel.</p></div></div><div class="empty">Nenhum imóvel ativo. Cadastre um imóvel para gerenciar preços e datas.</div>';
 const home=homes.find(h=>h.id===cal.homeId);
 if(!home)return '<div class="heading"><div><small class="kicker">GESTÃO COMERCIAL</small><h1>Preços e datas</h1><p>Calendário por imóvel: a diária de cada dia, reservas e bloqueios — como no Airbnb.</p></div></div><section class="panel cal-select-panel"><h2>Selecione um imóvel</h2><p class="field-help">Escolha um imóvel para ver o calendário de preços e datas.</p><div class="cal-home-list cal-home-list-indexed" data-alpha-list="page">'+homes.map(h=>'<button type="button" id="cal-home-page-'+safe(h.id)+'" data-cal-home-pick-inline="'+h.id+'">'+calHomeThumbHtml(h)+'<span class="cal-home-text"><b>'+safe(h.apelido_privado||h.titulo)+'</b><small>'+safe(h.proprietario||'Proprietário não informado')+'</small>'+priceFreshnessHtml(h)+'</span></button>').join('')+'</div>'+alphabetRailHtml(homes,'page')+'</section>';
 const base=state.prices.find(x=>x.imovel_id===home.id&&x.tipo==='diaria'&&!x.data_inicio&&!x.data_fim&&normalizeSearchText(x.nome_periodo)==='diaria base');
 const year=cal.month.getFullYear(),mo=cal.month.getMonth(),first=new Date(year,mo,1),offset=first.getDay(),days=new Date(year,mo+1,0).getDate(),today=new Date().toISOString().slice(0,10);
 const cells=Array.from({length:offset},()=>'<span class="cal-day empty"></span>');
 for(let day=1;day<=days;day++){
  const key=calIso(new Date(year,mo,day)),rate=calDailyRate(home,key),res=calDayReservation(home,key),past=key<today,holiday=calHolidayForDay(key);
  const inRange=cal.selStart&&cal.selEnd&&key>cal.selStart&&key<cal.selEnd;
  const cls=['cal-day',past?'is-past':'',res?'is-busy '+res.status:'',rate&&rate.type==='pacote'?'is-package':'',holiday?'is-holiday':'',inRange?'is-in-range':'',cal.selStart===key?'is-start':'',cal.selEnd===key?'is-end':'',key===today?'is-today':''].filter(Boolean).join(' ');
  cells.push('<button type="button" class="'+cls+'" data-cal-day="'+key+'" '+(past?'disabled':'')+(holiday?' title="'+safe(holiday.name)+'"':'')+' aria-label="'+key+(holiday?' · '+safe(holiday.name):'')+'"><b>'+day+'</b><small>'+(res?safe(calStatusLabel[res.status]||res.status):rate?rate.label:'—')+'</small></button>');
 }
 const range=calSelRange();
 const nights=range?stayNights(range.start,range.end):0;
 const rangeRates=range?Array.from({length:nights},(_,i)=>{const d=new Date(range.start+'T12:00:00');d.setDate(d.getDate()+i);return calDailyRate(home,calIso(d))}):[];
 const uniformRate=rangeRates.length&&rangeRates.every(r=>r&&r.type!=='pacote'&&r.value&&r.value===rangeRates[0].value)?rangeRates[0].value:'';
 const exactPack=range?state.prices.find(r=>r.imovel_id===home.id&&r.tipo==='pacote'&&r.data_inicio===range.start&&r.data_fim===range.end):null;
 const holidayPack=range?calHolidayForRange(range.start,range.end):null;
 const hasBlock=range?state.reservations.some(r=>r.imovel_id===home.id&&r.status==='bloqueado'&&r.data_inicio<range.end&&r.data_fim>range.start):false;
 const editor=range?'<section class="panel cal-editor"><h2>Período selecionado</h2><p>'+(holidayPack?'<b>'+safe(holidayPack.name)+'</b> · ':'')+'<b>'+date(range.start)+' → '+date(range.end)+'</b> · '+nights+' diária'+(nights===1?'':'s')+(exactPack?' · Pacote completo de '+brlFormat(exactPack.valor)+' ('+brlFormat(Number(exactPack.valor)/Math.max(1,stayNights(exactPack.data_inicio,exactPack.data_fim)))+' por noite)':'')+'</p><label>Valor (R$)<input id="cal-price-input" type="text" inputmode="decimal" autocomplete="off" placeholder="Informe o valor da diária ou do pacote" value="'+(exactPack?brlFormat(exactPack.valor):uniformRate?brlFormat(uniformRate):'')+'"></label><div class="actions"><button type="button" class="btn primary" data-cal-save-price>Salvar preço do período</button><button type="button" class="btn secondary" data-cal-block>Bloquear datas</button><button type="button" class="btn secondary" data-cal-unblock '+(hasBlock?'':'disabled')+'>Liberar datas</button><button type="button" class="btn secondary" data-cal-clear>Limpar seleção</button></div><p class="field-help">Primeiro toque é o check-in, segundo é o checkout: diárias são a diferença entre os dois; a ocupação vai do check-in até a véspera do checkout. Ao salvar, escolha Pacote (valor total do período) ou Diária (valor de cada noite). Feriado já vem agrupado em pacote: tocar num dia seleciona o pacote todo, tocar de novo deixa selecionar avulso.</p></section>':cal.selStart?'<section class="panel cal-editor"><h2>Check-in selecionado</h2><p><b>'+date(cal.selStart)+'</b> · toque no dia do checkout para fechar o período.</p><div class="actions"><button type="button" class="btn secondary" data-cal-clear>Limpar seleção</button></div></section>':'<p class="field-help">Toque no dia do check-in e depois no dia do checkout. Diárias são a diferença entre os dois: dia 1 até dia 5 são 4 diárias; a ocupação vai do dia 1 ao dia 4, e dia 5 é o checkout.</p>';
 const periods=state.reservations.filter(r=>r.imovel_id===home.id).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
 const listHtml=periods.length?periods.map(r=>'<div class="reservation-row"><div><b>'+date(r.data_inicio)+' → '+date(r.data_fim)+'</b> · '+stayNights(r.data_inicio,r.data_fim)+' diária'+(stayNights(r.data_inicio,r.data_fim)===1?'':'s')+'<small><span class="reservation-status '+safe(r.status)+'">'+safe(calStatusLabel[r.status]||r.status)+'</span>'+(r.cliente_nome?' · '+safe(r.cliente_nome):'')+'</small>'+(r.observacao?'<small>'+safe(r.observacao)+'</small>':'')+'</div><div class="reservation-row-actions"><button type="button" data-cal-edit-period="'+home.id+'">Editar</button><button type="button" class="danger-text" data-cal-del-period="'+r.id+'">Excluir</button></div></div>').join(''):'<p class="field-help">Nenhum período registrado para este imóvel.</p>';
 return '<div class="heading"><div><small class="kicker">GESTÃO COMERCIAL</small><h1>Preços e datas</h1><p>Calendário por imóvel: a diária de cada dia, reservas e bloqueios — como no Airbnb.</p></div></div><button type="button" class="btn secondary cal-home-picker-btn" data-cal-home-picker>Selecionar imóvel</button><section class="panel cal-panel" id="cal-panel"><div class="cal-summary"><div class="cal-summary-home">'+calHomeThumbHtml(home)+'<div><b>'+safe(home.titulo)+'</b><small class="management-sub">'+safe(home.bairro||'')+' · '+(home.dormitorios||0)+' dorm. · '+(home.capacidade||0)+' hóspedes</small>'+priceFreshnessHtml(home)+'</div></div><div class="cal-base"><span>Diária-base: <strong>'+(base?brlFormat(base.valor):'Não definida')+'</strong></span><button type="button" class="btn secondary" data-cal-edit-base="'+home.id+'">Alterar diária-base</button></div></div><div class="cal-month-nav"><button type="button" data-cal-prev aria-label="Mês anterior">‹</button><b>'+cal.month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})+'</b><button type="button" data-cal-next aria-label="Próximo mês">›</button></div><div class="cal-grid">'+['D','S','T','Q','Q','S','S'].map(x=>'<b>'+x+'</b>').join('')+cells.join('')+'</div><div class="reservation-legend"><span><i class="free"></i>Disponível</span><span><i class="busy"></i>Ocupado</span><span><i class="package"></i>Pacote/Feriado</span><span><i class="cal-sel"></i>Selecionado</span></div>'+editor+'</section><section class="panel"><h2>Períodos registrados</h2>'+listHtml+'</section>';
}
/* SELETOR DE IMÓVEL (Preços e datas): menu flutuante com apelido +
 * proprietário. Ao escolher, o card do imóvel aparece e a tela desliza
 * até o calendário. */
function openCalHomePicker(){
 const homes=sortHomesAlphabetically(state.homes.filter(h=>h.ativo!==false));
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal cal-home-picker" role="dialog" aria-modal="true" aria-labelledby="calHomePickerTitle"><div class="modal-head"><div><small class="kicker">PREÇOS E DATAS</small><h2 id="calHomePickerTitle">Selecionar imóvel</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><div class="cal-home-list cal-home-list-indexed" data-alpha-list="picker">'+(homes.length?homes.map(h=>'<button type="button" id="cal-home-picker-'+safe(h.id)+'" data-cal-home-pick="'+h.id+'" class="'+(h.id===cal.homeId?'chip-active':'')+'">'+calHomeThumbHtml(h)+'<span class="cal-home-text"><b>'+safe(h.apelido_privado||h.titulo)+'</b><small>'+safe(h.proprietario||'Proprietário não informado')+'</small>'+priceFreshnessHtml(h)+'</span></button>').join(''):'<p class="field-help">Nenhum imóvel ativo.</p>')+'</div>'+(homes.length?alphabetRailHtml(homes,'picker'):'')+'</section>';
 document.body.append(overlay);
 const close=()=>overlay.remove();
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
 const close=()=>overlay.remove();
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
 const btn=document.querySelector('[data-cal-save-price]');if(btn){btn.disabled=true;btn.textContent='Salvando…'}
 const del=await db.from('mare_precos_imovel').delete().eq('imovel_id',cal.homeId).in('tipo',['diaria','pacote']).not('data_inicio','is',null).lt('data_inicio',range.end).gt('data_fim',range.start);
 if(del.error){say('Não foi possível atualizar o preço: '+del.error.message,true);if(btn){btn.disabled=false;btn.textContent='Salvar preço do período'}return}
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
 if(btn){btn.disabled=false;btn.textContent='Salvar preço do período'}
 if(ins.error){say('Não foi possível salvar o preço: '+ins.error.message,true);return}
 await stampPricesDatesUpdated(cal.homeId);cal.selStart=null;cal.selEnd=null;await load();say(isPackage?'Pacote de '+nights+' diárias salvo: '+brlFormat(value)+' no total.':'Preço por diária atualizado para o período.');
}
async function setCalBlock(block){
 const range=calSelRange();if(!range)return;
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

function page(){const c=document.querySelector('#content');if(!c)return;const keepScroll=state._lastPage===state.page,scrollY=keepScroll?window.scrollY:0;const draft=state.filterDraft;
if(state.page==='precos'||state.page==='disponibilidade')state.page='precos-datas';
if(state.page==='precos-datas'&&isAdmin())c.innerHTML=pricesAndDatesPage();
else if(state.page==='sensivel'&&isAdmin())c.innerHTML=sensitivePage();
else if(state.page==='acessos'&&isAdmin()){c.innerHTML=analyticsPage();if(analyticsState.refreshOnEnter){analyticsState.refreshOnEnter=false;loadAnalytics(true);}else if(!analyticsState.loaded&&!analyticsState.loading&&!analyticsState.error)loadAnalytics();}
else if(state.page==='imoveis'){if(state.loadError&&!state.homes.length){c.innerHTML=loadErrorHtml()}else if(state.loading&&!state.homes.length){c.innerHTML=loadingHtml()}else c.innerHTML=`<div class="heading imoveis-heading"><div><h1>Imóveis</h1></div></div><div class="toolbar"><div class="search-box"><input id="search" placeholder="Buscar por nome, apelido ou bairro…" value="${safe(state.searchDraft)}"><button type="button" class="search-go" id="apply-search-lupa" aria-label="Aplicar filtros"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.5" y2="16.5"/></svg></button></div><div class="view-switch" aria-label="Modo de visualização"><button type="button" data-view-mode="list" class="${state.viewMode==='list'?'active':''}" aria-pressed="${state.viewMode==='list'}">☷ Lista</button><button type="button" data-view-mode="grid" class="${state.viewMode==='grid'?'active':''}" aria-pressed="${state.viewMode==='grid'}">▦ Grade</button></div></div><div class="status-filter" role="group" aria-label="Filtrar por situação"><button type="button" data-status-filter="todos" aria-pressed="${state.statusFilter==='todos'}">Todos</button><button type="button" data-status-filter="disponivel" aria-pressed="${state.statusFilter==='disponivel'}" ${hasPeriod(state.filters)?'':'disabled'}>Disponíveis</button><button type="button" data-status-filter="reservado" aria-pressed="${state.statusFilter==='reservado'}" ${hasPeriod(state.filters)?'':'disabled'}>Reservados</button><button type="button" data-status-filter="arquivado" aria-pressed="${state.statusFilter==='arquivado'}">Arquivados</button></div><details class="rental-filter-panel" ${state.filterPanelOpen?'open':''}><summary><span>⌕ Filtros de hospedagem</span><small>Combine localização, capacidade, quartos e comodidades</small></summary><div class="filter-panel-head"><b>Filtros</b><button type="button" class="link-btn" id="clear-filters">Limpar filtros</button></div><div class="rental-filter-grid"><label>Check-in<input type="date" data-filter="startDate" value="${safe(draft.startDate)}"></label><label>Check-out<input type="date" data-filter="endDate" value="${safe(draft.endDate)}"></label><label>Hóspedes<select data-filter="guests"><option value="">Qualquer</option>${[2,4,6,8,10,12,15,20].map(n=>'<option value="'+n+'" '+(draft.guests===String(n)?'selected':'')+'>'+n+'+ hóspedes</option>').join('')}</select></label><label>Dormitórios<select data-filter="bedrooms"><option value="">Qualquer</option>${[1,2,3,4,5,6].map(n=>'<option value="'+n+'" '+(draft.bedrooms===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><label>Suítes<select data-filter="suites"><option value="">Qualquer</option>${[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(draft.suites===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><label>Banheiros<select data-filter="bathrooms"><option value="">Qualquer</option>${[1,2,3,4,5].map(n=>'<option value="'+n+'" '+(draft.bathrooms===String(n)?'selected':'')+'>'+n+'+</option>').join('')}</select></label><div class="distance-chips"><span>Distância da praia</span><div role="group" aria-label="Distância da praia">${[['','Qualquer'],['0','Pé na areia'],['100','Até 100 m'],['300','Até 300 m'],['1000','Até 1 km']].map(([v,l])=>'<button type="button" data-distance-chip="'+v+'" aria-pressed="'+String(draft.distance===v)+'" class="'+(draft.distance===v?'chip-active':'')+'">'+l+'</button>').join('')}</div></div><div class="price-filter-block"><div class="price-filter-title"><b>Orçamento total da hospedagem</b><small>O valor total considera a diária de cada dia no período escolhido.</small></div><label>Faixa de preço<select data-price-range>${[['','Qualquer valor'],['-5000','Até R$ 5.000'],['5000-10000','R$ 5.000 a R$ 10.000'],['10000-25000','R$ 10.000 a R$ 25.000'],['25000-50000','R$ 25.000 a R$ 50.000'],['50000-','Acima de R$ 50.000']].map(([v,l])=>'<option value="'+v+'" '+(priceRangeKey(draft.minPrice,draft.maxPrice)===v?'selected':'')+'>'+l+'</option>').join('')}</select></label><p class="filter-price-note">Sem datas, o valor não esconde nenhum imóvel.</p></div><label>Bairro / região<select data-filter="bairro"><option value="">Todos os bairros</option>${[...new Set(state.homes.map(p=>String(p.bairro||'').trim()).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(v=>'<option value="'+safe(v)+'" '+(draft.bairro===v?'selected':'')+'>'+safe(v)+'</option>').join('')}</select></label><label>Tipo de imóvel<select data-filter="type"><option value="">Todos os tipos</option>${['Casa','Apartamento','Cobertura','Condomínio','Flat','Chalé'].map(v=>'<option '+(draft.type===v?'selected':'')+'>'+v+'</option>').join('')}</select></label></div><div class="filter-amenities"><b>O que não pode faltar?</b><div>${['Piscina','Piscina privativa','Ar-condicionado','Wi-Fi','Churrasqueira','Área gourmet','Pé na areia','Vista para o mar','Serviço de praia','Pet friendly','Vaga de garagem','Cozinha equipada','Máquina de lavar','Varanda','Sala de jogos','Berço infantil','Jacuzzi','Condomínio fechado'].map(v=>'<label><input type="checkbox" data-filter-amenity="'+safe(v)+'" '+(draft.amenities.includes(v)?'checked':'')+'> '+safe(v)+'</label>').join('')}</div></div><div class="filter-footer"><span>${draft.amenities.length+(draft.guests?1:0)+(draft.bedrooms?1:0)+(draft.suites?1:0)+(draft.bathrooms?1:0)+(draft.distance!==''?1:0)+(draft.type?1:0)+(draft.startDate?1:0)+(draft.endDate?1:0)+(draft.priceType?1:0)+((draft.minPrice!==''||draft.maxPrice!=='')?1:0)} critérios ativos</span><button type="button" class="btn primary" id="apply-search-panel">Aplicar filtros</button></div></details>${cards(state.homes.filter(p=>{
 const d=p.detalhes||{},f=state.filters,amenities=homeAmenitySet(p);
 const haystack=[p.titulo,p.apelido_privado,p.bairro,p.cidade,p.proprietario,p.descricao,JSON.stringify(d),...(Array.isArray(p.comodidades)?p.comodidades:[]),...(Array.isArray(p.camas)?p.camas:[])].join(' ');
 const matchesText=!state.query||normalizeSearchText(haystack).includes(normalizeSearchText(state.query));
 const numericMatch=(actual,minimum)=>minimum===''||Number(actual??0)>=Number(minimum);
 const locationMatch=!f.bairro||normalizeSearchText(p.bairro)===normalizeSearchText(f.bairro);
 const typeMatch=!f.type||normalizeSearchText(d.tipo_imovel)===normalizeSearchText(f.type);
 const distanceMatch=f.distance===''||p.distancia_praia===null||p.distancia_praia===undefined||(f.distance==='0'?Number(p.distancia_praia)===0:Number(p.distancia_praia)<=Number(f.distance));
 const amenitiesMatch=f.amenities.every(item=>amenities.has(normalizeSearchText(item)));
 const st=homeStatus(p);
 const statusMatch=state.statusFilter==='todos'?p.ativo!==false:state.statusFilter==='arquivado'?p.ativo===false:(st?st.key===state.statusFilter:true);
 return matchesText&&numericMatch(p.capacidade,f.guests)&&numericMatch(p.dormitorios,f.bedrooms)&&numericMatch(p.suites,f.suites)&&numericMatch(d.banheiros??p.banheiros,f.bathrooms)&&locationMatch&&typeMatch&&distanceMatch&&amenitiesMatch&&priceMatches(p,f)&&statusMatch;
}).sort(distanceSort))}${isAdmin()?'<button type="button" class="fab fab-new" data-new-home aria-label="Novo imóvel">＋</button>':''}<button type="button" class="fab fab-filters" id="open-filters" aria-label="Abrir filtros"><span class="fab-filters-glyphs" aria-hidden="true"><span class="glyph-search">⌕</span><span class="glyph-close">×</span></span><span class="fab-filters-label">Filtros</span></button>`;}
if(state.page==='ofertas')c.innerHTML=`<div class="heading"><div><small class="kicker">ATENDIMENTO AO CLIENTE</small><h1>Monte uma oferta.</h1><p>Informe as datas, selecione imóveis e gere uma mensagem pronta para revisar e copiar.</p></div></div><div class="two-col"><section class="panel"><h2>O que o cliente procura?</h2><form id="offer" class="form"><label>Nome do cliente (opcional)</label><input name="cliente" placeholder="Nome do cliente"><div class="row"><div><label>Entrada</label><input name="inicio" type="date" required></div><div><label>Saída</label><input name="fim" type="date" required></div></div><label>Quantidade de hóspedes</label><input name="hospedes" type="number" min="1" value="2" required><label>Escolha os imóveis</label><div class="choices">${state.homes.filter(p=>p.ativo!==false).map(p=>`<label class="choice"><input type="checkbox" name="home" value="${p.id}"><span><b>${safe(p.titulo)}</b><small>${p.capacidade||0} hóspedes</small></span></label>`).join('')}</div><button class="btn primary full">Gerar mensagem →</button></form></section><section class="panel"><small class="kicker">PRÉVIA DA MENSAGEM</small><h2>Pronta para revisar.</h2><textarea id="message" rows="17" placeholder="Sua mensagem aparecerá aqui…" readonly>${safe(state.message)}</textarea><button id="copy" class="btn secondary full" ${state.message?'':'disabled'}>Copiar mensagem</button><button id="save-offer" class="btn primary full" disabled>Salvar oferta</button></section></div>`;
if(state.page==='importar')c.innerHTML=`<div class="heading"><div><small class="kicker">IMPORTAÇÃO DE ANÚNCIOS</small><h1>Traga os dados para cá.</h1><p>Cole o texto do anúncio ou informe um link. Você revisa tudo antes de cadastrar.</p></div></div><div class="two-col"><section class="panel"><h2>Origem do anúncio</h2><div class="tabs"><button data-mode="url" class="${state.mode==='url'?'selected':''}">Link do anúncio</button><button data-mode="texto" class="${state.mode==='texto'?'selected':''}">Colar texto (alternativa)</button></div><form id="import" class="form">${state.mode==='url'?'<label>Link do anúncio</label><input name="url" type="url" placeholder="Cole um link do TemporadaLivre, CasaTemporada ou Airbnb" required><p class="field-help">Compatível com TemporadaLivre, CasaTemporada e Airbnb. O BancoImob tentará buscar título, descrição, características e fotos automaticamente.</p>':'<label>Texto do anúncio</label><textarea name="texto" rows="10" placeholder="Cole aqui o título, descrição e informações do anúncio que você copiou do site."></textarea><p class="field-help">Use esta alternativa apenas se o site bloquear a leitura automática do link.</p>'}<button class="btn primary full">Preparar prévia →</button></form></section><section class="panel"><small class="kicker">REVISÃO</small><h2>Confira antes de salvar.</h2><div id="draft">Ainda não há dados para revisar.</div></section></div><div class="notice"><b>Importação responsável</b><p>O leitor tenta buscar título e descrição do anúncio. Se o site bloquear a leitura, use “Colar texto”. Revise os dados antes de cadastrar.</p></div>`;
if(state.page==='proprietarios'&&isAdmin())c.innerHTML=ownersPage();
if(state.page==='revisar')c.innerHTML=reviewPage();
if(state.page==='equipe'&&isAdmin())c.innerHTML='<div class="heading"><div><small class="kicker">ACESSOS</small><h1>Equipe BancoImob</h1><p>Contas de consulta não podem cadastrar, alterar ou excluir imóveis.</p></div></div><section class="panel team-panel"><h2>Criar acesso de consulta</h2><form id="team-create" class="form"><div><label>Nome</label><input name="name" placeholder="Nome da pessoa" required></div><div><label>E-mail</label><input name="email" type="email" placeholder="pessoa@email.com" required></div><div><label>Senha inicial</label><input name="password" type="password" minlength="10" placeholder="Mínimo de 10 caracteres" required></div><button class="btn primary">Criar acesso</button><p class="field-help">O usuário será criado como somente leitura. Ele poderá consultar imóveis, fotos e informações internas.</p></form></section><section class="panel team-panel"><h2>Usuários cadastrados</h2><p class="field-help">Mais recentes primeiro. Consulte quando cada conta foi criada e o último acesso.</p><div id="team-list">Carregando usuários…</div></section>';
wire();if(keepScroll)window.scrollTo(0,scrollY);else window.scrollTo(0,0);state._lastPage=state.page;}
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
 const dismissed=new Map(state.reviewDismissals.map(x=>[x.imovel_id,x.dismissed_updated_at]));
 /* Só imóvel INCOMPLETO entra na fila: imóvel 100% cadastrado não
  * aparece (antes a fila era todo imóvel ativo nunca dispensado, e
  * qualquer updated_at novo re-enfileirava até os completos). */
 const queue=state.homes.filter(p=>p.ativo!==false&&reviewMissing(p,dismissed).length&&!reviewDismissedCurrent(p,dismissed));
 if(!queue.length)return '<div class="heading"><div><small class="kicker">REVISÃO RÁPIDA</small><h1>Fila zerada</h1><p>Não há imóveis incompletos pendentes. Imóvel 100% cadastrado não entra na fila.</p></div></div><section class="review-empty">Tudo em dia. <span>Só volta para cá imóvel incompleto que for atualizado depois de dispensado.</span></section>';
 const p=queue[0],photos=state.photos.filter(x=>x.imovel_id===p.id&&!mediaIsVideo(x)).sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0)),videos=state.photos.filter(x=>x.imovel_id===p.id&&mediaIsVideo(x));
 const d=p.detalhes||{},amenities=Array.isArray(p.comodidades)?p.comodidades:[];
 const missing=reviewMissing(p,dismissed);
 const gallery=photos.length?'<div class="review-gallery-track">'+photos.map((x,i)=>'<img src="'+safe(x.url)+'" alt="Foto '+(i+1)+'" loading="'+(i<3?'eager':'lazy')+'">').join('')+'</div>':videos.length?'<div class="review-gallery-track">'+videos.map(v=>{const poster=mediaPosterUrl(v);return poster?'<span class="review-video-thumb"><img src="'+safe(poster)+'" alt="Capa do vídeo do imóvel" loading="lazy"><span class="video-play">▶</span></span>':'<div class="review-no-photo">▶ Vídeo do imóvel</div>'}).join('')+'</div>':'<div class="review-no-photo">Sem fotos cadastradas</div>';
 const pencilSvg='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>',trashSvg='<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>';
 return '<div class="heading review-heading"><div><small class="kicker">REVISÃO RÁPIDA · '+queue.length+' NA FILA</small><h1>Revise seus imóveis</h1><p>'+(isAdmin()?'Deslize para a esquerda para editar. Deslize para a direita para dispensar.':'Deslize para os lados para dispensar.')+'</p></div><span class="review-counter">'+queue.length+' restantes</span></div><div class="review-swipe-wrap"><div class="review-swipe-bg review-swipe-bg-dismiss" aria-hidden="true">'+trashSvg+'<span>Dispensar</span></div>'+(isAdmin()?'<div class="review-swipe-bg review-swipe-bg-edit" aria-hidden="true">'+pencilSvg+'<span>Editar</span></div>':'<div class="review-swipe-bg review-swipe-bg-dismiss-right" aria-hidden="true">'+trashSvg+'<span>Dispensar</span></div>')+'<article class="review-card" data-review-swipe="'+p.id+'"><div class="review-gallery-wrap">'+gallery+'<span class="review-photo-count">'+photos.length+' fotos'+(videos.length?' · '+videos.length+(videos.length===1?' vídeo':' vídeos'):'')+'</span></div><div class="review-card-content"><div class="review-title-row"><div><small class="kicker">'+safe(p.bairro||'Bairro não informado')+'</small><h2>'+safe(p.titulo||'Imóvel sem título')+'</h2><p class="review-private">'+safe(p.apelido_privado||'Sem apelido privado')+'</p></div><span class="review-capacity">♙ '+(p.capacidade||'—')+' hóspedes</span></div><div class="review-facts"><span>'+ (p.dormitorios??'—')+' dormitórios</span><span>'+ (p.suites??'—')+' suítes</span><span>'+ (d.banheiros||'—')+' banheiros</span><span>'+ (d.vagas||'—')+' vagas</span><span>'+ (d.area_m2?d.area_m2+' m²':'Área não informada')+'</span><span>'+(p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m do mar':'Distância não informada')+'</span></div><div class="review-owner"><b>Proprietário:</b> '+safe(p.proprietario||'Não informado')+'</div><div class="review-amenities">'+amenities.map(x=>'<span>'+safe(x)+'</span>').join('')+'</div>'+(p.descricao?'<p class="review-description">'+safe(p.descricao)+'</p>':'')+'<div class="review-missing"><b>Informações que faltam</b><div>'+(missing.length?missing.map(x=>'<span>'+safe(x)+'</span>').join(''):'<span class="complete">Cadastro preenchido nos campos principais</span>')+'</div></div><div class="review-actions"><button class="btn secondary" data-review-dismiss="'+p.id+'">↶ Dispensar</button>'+(isAdmin()?'<button class="btn primary" data-review-edit="'+p.id+'">Revisar / editar</button>':'')+'</div><small class="review-hint">Dispensar não exclui o imóvel. Ele só volta à fila se continuar incompleto e o cadastro for atualizado.</small></div></article></div>';
}
function dismissReview(id){
 const p=state.homes.find(x=>x.id===id);if(!p)return;
 db.from('mare_review_dismissals').upsert({user_id:state.user.id,imovel_id:id,dismissed_updated_at:p.updated_at},{onConflict:'user_id,imovel_id'}).then(({error})=>{if(error){say('Não foi possível dispensar: '+error.message,true);return}state.reviewDismissals=state.reviewDismissals.filter(x=>x.imovel_id!==id);state.reviewDismissals.push({imovel_id:id,dismissed_updated_at:p.updated_at});page()});
}
function loadTeam(){
 const host=document.querySelector('#team-list');if(!host)return;
 db.auth.getSession().then(({data})=>fetch('/api/team-users',{headers:{Authorization:'Bearer '+(data.session?.access_token||'')}})).then(r=>r.json().then(j=>({ok:r.ok,j}))).then(({ok,j})=>{
  if(!ok)throw new Error(j.error||'Falha ao carregar usuários');
  const users=(j.users||[]).sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0));
  const render=()=>{
   const input=host.querySelector('#team-search'),query=String(input?.value||'').trim().toLocaleLowerCase('pt-BR');
   const filtered=users.filter(u=>[u.name,u.email,u.role].join(' ').toLocaleLowerCase('pt-BR').includes(query));
   const list=host.querySelector('#team-results');
   if(list)list.innerHTML=filtered.map(u=>'<div class="team-user"><b>'+safe(u.name||u.email)+'</b><span>'+safe(u.email)+'</span><small>'+safe(u.role||'Consulta')+' · Criado em '+(u.created_at?new Date(u.created_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'data indisponível')+' · '+(u.last_sign_in_at?'Último acesso '+new Date(u.last_sign_in_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'Ainda não acessou')+'</small></div>').join('')||'<p>Nenhum usuário encontrado.</p>';
   const count=host.querySelector('#team-count');if(count)count.textContent=filtered.length+' de '+users.length+' usuários';
  };
  host.innerHTML='<input id="team-search" type="search" placeholder="Buscar por nome ou e-mail…" aria-label="Buscar usuários"><p id="team-count" class="field-help"></p><div id="team-results"></div>';
  host.querySelector('#team-search').addEventListener('input',render);render();
 }).catch(e=>{host.textContent=e.message});
}
async function runDeleteHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(button){button.disabled=true;button.textContent='Excluindo…';}
 const photoRows=state.photos.filter(photo=>photo.imovel_id===id);
 const storagePaths=photoRows.map(photo=>{try{const u=new URL(photo.url);const prefix='/storage/v1/object/public/mare-imoveis/';if(!u.pathname.includes(prefix))return '';return decodeURIComponent(u.pathname.split(prefix)[1]||'')}catch{return ''}}).filter(Boolean);
 const tasks=[
  ['vínculos de ofertas',()=>db.from('mare_oferta_imoveis').delete().eq('imovel_id',id)],
  ['fotos',()=>db.from('mare_fotos_imovel').delete().eq('imovel_id',id)],

  ['imóvel',()=>db.from('mare_imoveis').delete().eq('id',id)]
 ];
 for(const [label,run] of tasks){const result=await run();if(result.error){say('Não foi possível concluir a exclusão ('+label+'): '+result.error.message,true);if(button){button.disabled=false;button.textContent='Excluir'}return}}
 if(storagePaths.length){const storage=await db.storage.from('mare-imoveis').remove(storagePaths);if(storage.error)say('Imóvel excluído, mas algumas fotos antigas podem permanecer no armazenamento.',true)}
  say('Imóvel excluído.');await load();
}
async function deleteHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(!confirm('Excluir "'+p.titulo+'"? O imóvel, suas fotos e vínculos de ofertas serão removidos. Esta ação não pode ser desfeita.'))return;
 return runDeleteHome(id,button);
}
async function archiveHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(button){button.disabled=true;button.textContent='Arquivando…'}
 const result=await db.from('mare_imoveis').update({ativo:false}).eq('id',id);
 if(result.error){say('Não foi possível arquivar: '+result.error.message,true);if(button){button.disabled=false;button.textContent='Arquivar imóvel'}return}
 say('Imóvel arquivado — dá para desarquivar depois.');state.page='imoveis';state.sensitiveHomeId=null;await load();
}
async function unarchiveHome(id,button){
 const p=state.homes.find(home=>home.id===id);if(!p)return;
 if(button){button.disabled=true;button.textContent='Desarquivando…'}
 const result=await db.from('mare_imoveis').update({ativo:true}).eq('id',id);
 if(result.error){say('Não foi possível desarquivar: '+result.error.message,true);if(button){button.disabled=false;button.textContent='Desarquivar'}return}
 say('Imóvel desarquivado.');await load();
}
/* ÁREA SENSÍVEL: aberta a partir de Excluir no menu •••. Nada é apagado aqui
 * sem passar pela confirmação da própria página. */
function sensitivePage(){
 const p=state.homes.find(x=>x.id===state.sensitiveHomeId);
 if(!p)return '<div class="heading"><div><h1>Arquivar ou excluir</h1><p>Escolha um imóvel na lista para abrir esta área.</p></div></div><button class="btn secondary" data-back-imoveis>← Voltar para Imóveis</button>';
 const media=state.photos.find(f=>f.imovel_id===p.id&&f.capa&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id&&!mediaIsVideo(f));
 const coverUrl=media?media.url:homeCoverUrl(p);
 const cover=coverUrl?'<img src="'+safe(coverUrl)+'" alt="Foto de '+safe(p.titulo)+'">':'<span class="no-photo-label">Fotos em breve</span>';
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
 if(!list.length)return hasActiveCatalogFilters()?'<div class="empty">Nenhum imóvel encontrado — 0 resultados com esses filtros. Tente outros filtros.<br><br><button class="btn secondary" id="clear-filters-empty">Limpar filtros</button></div>':'<div class="empty">Nenhum imóvel encontrado. Cadastre uma casa para começar.</div>';
 const ordered=sortHomesAlphabetically(list);
 return '<div class="cards '+((state.viewMode==='list'||window.innerWidth<=600)?'cards-list':'cards-grid')+'" data-alpha-list="homes">'+ordered.map(p=>{
  const media=state.photos.find(f=>f.imovel_id===p.id&&f.capa&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id&&!mediaIsVideo(f))||state.photos.find(f=>f.imovel_id===p.id);
  const galleryPhotos=state.photos.filter(f=>f.imovel_id===p.id&&!mediaIsVideo(f)).sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa))||Number(a.ordem||0)-Number(b.ordem||0));
  const crop=media&&!mediaIsVideo(media)?readPhotoCrop(media.url):{zoom:1,x:50,y:50};
  const homeVideo=state.photos.find(f=>f.imovel_id===p.id&&mediaIsVideo(f));
  const videoBadge=homeVideo&&galleryPhotos.length?'<span class="card-video-badge">▶ Vídeo</span>':'';
  const videoCover=homeVideo?(mediaPosterUrl(homeVideo)?'<span class="video-cover has-poster"><img src="'+safe(mediaPosterUrl(homeVideo))+'" alt="Capa do vídeo de '+safe(p.titulo)+'" loading="lazy"><span class="video-play">▶</span></span>':'<span class="video-cover"><span>▶</span><b>Vídeo do imóvel</b><small>Abrir anúncio</small></span>'):'';
  const cover=galleryPhotos.length>1?'<div class="cover-gallery">'+galleryPhotos.map((g,i)=>'<img src="'+safe(g.url)+'" alt="Foto '+(i+1)+' de '+safe(p.titulo)+'" loading="lazy">').join('')+'</div><span class="gallery-count">'+galleryPhotos.length+' fotos</span>'+videoBadge:media&&!mediaIsVideo(media)?'<img src="'+safe(media.url)+'" alt="Foto de '+safe(p.titulo)+'" style="width:100%;height:100%;object-fit:cover;object-position:'+crop.x+'% '+crop.y+'%;transform:scale('+crop.zoom+')">'+videoBadge:videoCover||'<span class="no-photo-label">Fotos em breve</span>';
  const location=safe(p.bairro||'Localização não informada');
  const titleLine=String(p.titulo||'Imóvel')+(p.bairro&&!String(p.titulo||'').toLowerCase().includes(String(p.bairro).toLowerCase())?' — '+location:'');
  const distance=p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m do mar':'Distância não informada';
  const description=String(p.descricao||'').trim();
  const isList=state.viewMode==='list';
  const listDescription=description?'<p class="card-description">'+safe(description.length>170?description.slice(0,167).trim()+'…':description)+'</p>':'';
  const priceQuote=homePriceSummary(p);
  const st=homeStatus(p);
  const privateAlias=p.apelido_privado?'<p class="private-alias">'+safe(p.apelido_privado)+'</p>':'';
  return '<article class="home-card" id="home-card-'+safe(p.id)+'" data-home-card data-home-initial="'+homeInitial(p)+'"><div class="cover public-open" role="link" tabindex="0" data-open-public="'+p.id+'" aria-label="Abrir anúncio público">'+cover+'</div>'+privateAlias+'<div class="card-body"><h3 class="public-open-title" role="link" tabindex="0" data-open-public="'+p.id+'">'+safe(titleLine)+'</h3>'+listDescription+'<div class="facts">'+location+' · '+(p.dormitorios||0)+' dormitórios'+(p.suites?' · '+p.suites+' suítes':'')+' · '+distance+'</div>'+priceQuote+''+(st?'<div class="card-status status-'+st.key+'">'+safe(st.label)+'</div>':'')+syncLineHtml(p)+'<div class="card-foot"><div class="card-actions">'+(p.ativo===false?'<button data-unarchive-home="'+p.id+'">Desarquivar</button>':'')+(isAdmin()?'<button data-edit="'+p.id+'">Editar</button>':'')+'<span class="menu-wrap"><button type="button" class="btn-menu" data-card-menu aria-haspopup="menu" aria-expanded="false" aria-label="Mais ações">•••</button><span class="menu" role="menu">'+(isAdmin()?'<button type="button" role="menuitem" class="danger-text" data-remove-home="'+p.id+'">Excluir imóvel</button>':'')+'<button type="button" role="menuitem" data-open-public="'+p.id+'">Abrir anúncio</button><button type="button" role="menuitem" data-open-calendar="'+p.id+'">Calendário</button>'+(p.proprietario?'<button type="button" role="menuitem" data-open-owner-profile="'+safe(p.proprietario)+'">Proprietário</button>':'')+'<button type="button" role="menuitem" data-copy-public-link="'+p.id+'">Copiar link do anúncio</button><button type="button" role="menuitem" data-send-whatsapp="'+p.id+'">Conversar no WhatsApp</button><button type="button" role="menuitem" data-generate-contract="'+p.id+'">Gerar contrato</button></span></span></div></div></div></article>';
 }).join('')+'</div>'+(state.page==='imoveis'?alphabetRailHtml(ordered,'homes'):'');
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
/* CONTRATO: abre uma referência temporária e autenticada do imóvel; não transfere dados pessoais do contrato. */
async function startContractHandoff(imovelId,button){
 const popup=window.open('about:blank','_blank');
 if(!popup){say('Permita abrir uma nova janela para gerar o contrato.',true);return}
 if(button){button.disabled=true;button.textContent='Preparando…'}
 try{
  const session=await db.auth.getSession();
  const accessToken=session.data.session?.access_token;
  if(!accessToken)throw new Error('Sua sessão expirou. Entre novamente no BancoImob.');
  const response=await fetch('/api/contract-handoff',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+accessToken},body:JSON.stringify({action:'create',imovelId})});
  const result=await readContractHandoffResponse(response);
  if(!response.ok)throw new Error(result.error||'Não foi possível preparar o contrato.');
  popup.opener=null;
  popup.location.href='https://contrato-generator-bronca.vercel.app/locacao-temporada.html?handoff='+encodeURIComponent(result.token);
 }catch(error){popup.close();say(error.message||'Falha ao abrir o gerador de contratos.',true)}
 finally{if(button){button.disabled=false;button.textContent='Gerar contrato'}}
}
/*
 * COMPARTILHAMENTO: mensagem manual, sem dependência do Gemini.
 * O rascunho fica salvo no navegador e separado por imóvel.
 * A mensagem é opcional: vazia, só o link do anúncio é enviado.
 */
function openWhatsAppComposer(imovelId,button){
 const p=state.homes.find(home=>home.id===imovelId);if(!p)return;
 const link=publicListingUrl(imovelId),storageKey='bancoimob:whatsapp-draft:'+imovelId;
 let saved='';try{saved=localStorage.getItem(storageKey)||''}catch(error){/* O editor continua funcionando sem armazenamento local. */}
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal wa-composer" role="dialog" aria-modal="true" aria-labelledby="waComposerTitle"><div class="modal-head"><div><small class="kicker">COMPARTILHAR IMÓVEL</small><h2 id="waComposerTitle">Mensagem para o cliente</h2></div><button type="button" data-wa-close aria-label="Fechar">×</button></div><p class="field-help">Escreva sua mensagem, se quiser — o campo pode ficar vazio e só o link do anúncio será enviado. O texto é salvo automaticamente neste aparelho para este imóvel.</p><label for="wa-message">Mensagem (opcional)</label><textarea id="wa-message" rows="9" placeholder="Digite sua mensagem para o cliente…">'+safe(saved)+'</textarea><div class="wa-link-preview"><small>LINK DO ANÚNCIO</small><span>'+safe(link)+'</span></div><div class="actions"><button type="button" class="btn secondary" data-wa-close>Cancelar</button><button type="button" class="btn primary" data-wa-send>Enviar no WhatsApp ↗</button></div></section>';
 document.body.append(overlay);
 const textarea=overlay.querySelector('#wa-message'),send=overlay.querySelector('[data-wa-send]');
 const saveDraft=()=>{try{localStorage.setItem(storageKey,textarea.value)}catch(error){say('Não foi possível salvar o rascunho neste navegador.',true)}};
 const close=()=>{saveDraft();overlay.remove()};
 overlay.querySelectorAll('[data-wa-close]').forEach(el=>el.onclick=close);
 overlay.onclick=e=>{if(e.target===overlay)close()};
 textarea.addEventListener('input',saveDraft);
 send.onclick=()=>{const message=textarea.value.trim();saveDraft();const finalMessage=!message?link:(message.includes(link)?message:message+'\n\n'+link);window.open('https://wa.me/?text='+encodeURIComponent(finalMessage),'_blank','noopener')};
 textarea.focus();
}
/* Preço: edição exclusiva da diária-base do imóvel. */
function openPriceManager(imovelId){
 const home=state.homes.find(x=>x.id===imovelId);if(!home||!isAdmin())return;
 const current=state.prices.find(x=>x.imovel_id===imovelId&&x.tipo==='diaria'&&!x.data_inicio&&!x.data_fim&&normalizeSearchText(x.nome_periodo)==='diaria base');
 const overlay=document.createElement('div');overlay.className='backdrop';
 overlay.innerHTML='<section class="modal" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">PREÇOS DO IMÓVEL</small><h2>'+safe(home.titulo)+'</h2></div><button type="button" data-close aria-label="Fechar">×</button></div><p class="field-help">Altere apenas a diária-base para datas comuns.</p><form id="base-price-form" class="form"><label>Diária-base<input name="valor" type="text" inputmode="decimal" autocomplete="off" placeholder="R$ 0,00" value="'+(current?brlFormat(current.valor):'')+'" required></label><button type="submit" class="btn primary">Salvar diária</button></form></section>';
 document.body.append(overlay);overlay.querySelector('[data-close]').onclick=()=>overlay.remove();overlay.onclick=e=>{if(e.target===overlay)overlay.remove()};
 const input=overlay.querySelector('[name="valor"]');input.onfocus=()=>{const n=brlNumber(input.value);input.value=input.value?String(n).replace('.',','):''};input.onblur=()=>{if(input.value.trim())input.value=brlFormat(brlNumber(input.value))};
 overlay.querySelector('#base-price-form').onsubmit=async e=>{e.preventDefault();const value=brlNumber(input.value);if(!Number.isFinite(value)||value<=0){say('Informe uma diária válida.',true);return}
  const row={imovel_id:imovelId,user_id:state.user.id,tipo:'diaria',nome_periodo:'Diária base',data_inicio:null,data_fim:null,valor:value,noites_minimas:1,observacao:'Estimativa inicial; valor revisável manualmente.'};
  const button=e.currentTarget.querySelector('button[type="submit"]');button.disabled=true;button.textContent='Salvando…';
  const result=current?await db.from('mare_precos_imovel').update(row).eq('id',current.id).select().single():await db.from('mare_precos_imovel').insert(row).select().single();
  button.disabled=false;button.textContent='Salvar diária';if(result.error){say('Não foi possível salvar: '+result.error.message,true);return}
  state.prices=state.prices.filter(x=>x.id!==result.data.id);state.prices.push(result.data);await stampPricesDatesUpdated(imovelId);overlay.remove();page();say('Diária atualizada.');
 };
}
/* CALENDÁRIO ADMINISTRATIVO: mantém reservas e bloqueios existentes. */
function openReservationCalendar(imovelId){
 const p=state.homes.find(home=>home.id===imovelId);if(!p)return;
 let month=new Date();month.setDate(1);
 const overlay=document.createElement('div');overlay.className='backdrop';
 const statusLabel={bloqueado:'Bloqueado',reservado:'Reservado',confirmado:'Confirmado',concluido:'Concluído',cancelado:'Cancelado'};
 const active=['bloqueado','reservado','confirmado'];
 const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const render=()=>{
  const rows=state.reservations.filter(r=>r.imovel_id===imovelId).sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));
  const year=month.getFullYear(),mo=month.getMonth(),first=new Date(year,mo,1),offset=first.getDay(),days=new Date(year,mo+1,0).getDate();
  const cells=Array.from({length:offset},()=>'<span class="reservation-day empty"></span>');
  for(let day=1;day<=days;day++){const key=iso(new Date(year,mo,day));const hit=rows.find(r=>active.includes(r.status)&&r.data_inicio<=key&&r.data_fim>key);cells.push('<span class="reservation-day '+(hit?'busy '+safe(hit.status):'')+'" title="'+(hit?safe(statusLabel[hit.status]+' · '+date(hit.data_inicio)+' a '+date(hit.data_fim)):'Disponível')+'">'+day+'</span>')}
  const list=rows.length?rows.map(r=>'<div class="reservation-row"><div><b>'+date(r.data_inicio)+' → '+date(r.data_fim)+'</b> · '+stayNights(r.data_inicio,r.data_fim)+' diária'+(stayNights(r.data_inicio,r.data_fim)===1?'':'s')+'<small><span class="reservation-status '+safe(r.status)+'">'+safe(statusLabel[r.status]||r.status)+'</span>'+(r.cliente_nome?' · '+safe(r.cliente_nome):'')+'</small>'+(r.observacao?'<small>'+safe(r.observacao)+'</small>':'')+'</div>'+(isAdmin()?'<div class="reservation-row-actions"><button type="button" data-res-edit="'+r.id+'">Editar</button><button type="button" class="danger-text" data-res-delete="'+r.id+'">Excluir</button></div>':'')+'</div>').join(''):'<p class="field-help">Nenhum período registrado para este imóvel.</p>';
  overlay.querySelector('.reservation-calendar-body').innerHTML='<div class="reservation-month"><button type="button" data-month-prev aria-label="Mês anterior">‹</button><b>'+month.toLocaleDateString('pt-BR',{month:'long',year:'numeric'})+'</b><button type="button" data-month-next aria-label="Próximo mês">›</button></div><div class="reservation-grid">'+['D','S','T','Q','Q','S','S'].map(x=>'<b>'+x+'</b>').join('')+cells.join('')+'</div><div class="reservation-legend"><span><i class="free"></i>Disponível</span><span><i class="busy"></i>Ocupado</span></div><h3>Períodos registrados</h3><div class="reservation-list">'+list+'</div>'+(isAdmin()?'<form class="reservation-form" id="reservation-form"><h3 id="reservation-form-title">Registrar período</h3><input type="hidden" name="id"><div class="row"><label>Entrada<input type="date" name="data_inicio" required></label><label>Saída<input type="date" name="data_fim" required></label></div><div class="row"><label>Situação<select name="status"><option value="reservado">Reservado</option><option value="confirmado">Confirmado</option><option value="bloqueado">Bloqueado pelo proprietário</option><option value="concluido">Concluído</option><option value="cancelado">Cancelado</option></select></label><label>Cliente (opcional)<input name="cliente_nome" maxlength="120" placeholder="Nome do locatário"></label></div><label>Observação (opcional)<input name="observacao" maxlength="500" placeholder="Ex.: sinal recebido, aguardando contrato…"></label><div class="actions"><button type="button" class="btn secondary" data-res-reset>Limpar</button><button type="submit" class="btn primary">Salvar período</button></div></form>':'');
  overlay.querySelectorAll('[data-month-prev]').forEach(b=>b.onclick=()=>{month.setMonth(month.getMonth()-1);render()});
  overlay.querySelectorAll('[data-month-next]').forEach(b=>b.onclick=()=>{month.setMonth(month.getMonth()+1);render()});
  overlay.querySelectorAll('[data-res-edit]').forEach(b=>b.onclick=()=>{const r=rows.find(x=>x.id===b.dataset.resEdit),f=overlay.querySelector('#reservation-form');if(!r||!f)return;f.elements.id.value=r.id;f.elements.data_inicio.value=r.data_inicio;f.elements.data_fim.value=r.data_fim;f.elements.status.value=r.status;f.elements.cliente_nome.value=r.cliente_nome||'';f.elements.observacao.value=r.observacao||'';overlay.querySelector('#reservation-form-title').textContent='Editar período';f.scrollIntoView({behavior:'smooth',block:'center'})});
  overlay.querySelectorAll('[data-res-delete]').forEach(b=>b.onclick=async()=>{if(!confirm('Excluir este período do calendário?'))return;const {error}=await db.from('mare_reservas').delete().eq('id',b.dataset.resDelete);if(error){say(error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==b.dataset.resDelete);await stampPricesDatesUpdated(imovelId);const freshEl=overlay.querySelector('#res-freshness');if(freshEl)freshEl.innerHTML=priceFreshnessHtml(state.homes.find(x=>x.id===imovelId)||{});render();say('Período excluído.')});
  const form=overlay.querySelector('#reservation-form');if(form){form.onsubmit=async e=>{e.preventDefault();const fd=new FormData(form),start=String(fd.get('data_inicio')),end=String(fd.get('data_fim'));if(!start||!end||end<=start){say('A saída deve ser posterior à entrada.',true);return}if(String(fd.get('status'))!=='bloqueado'&&stayNights(start,end)<calStayMinimumNights(start,end)){say('No Carnaval, a estadia mínima é de 5 diárias.',true);return}const id=String(fd.get('id')||''),row={imovel_id:imovelId,user_id:state.user.id,data_inicio:start,data_fim:end,status:String(fd.get('status')),cliente_nome:String(fd.get('cliente_nome')||'').trim()||null,observacao:String(fd.get('observacao')||'').trim()||null};const save=form.querySelector('button[type="submit"]');save.disabled=true;save.textContent='Salvando…';const result=id?await db.from('mare_reservas').update(row).eq('id',id).select().single():await db.from('mare_reservas').insert(row).select().single();save.disabled=false;save.textContent='Salvar período';if(result.error){say(result.error.message.includes('sobrepõe')?result.error.message:'Não foi possível salvar o período: '+result.error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==result.data.id);state.reservations.push(result.data);state.reservations.sort((a,b)=>a.data_inicio.localeCompare(b.data_inicio));await stampPricesDatesUpdated(imovelId);const freshEl=overlay.querySelector('#res-freshness');if(freshEl)freshEl.innerHTML=priceFreshnessHtml(state.homes.find(x=>x.id===imovelId)||{});render();say(id?'Período atualizado.':'Período registrado.')};overlay.querySelector('[data-res-reset]').onclick=()=>{form.reset();form.elements.id.value='';overlay.querySelector('#reservation-form-title').textContent='Registrar período'};}
 };
 overlay.innerHTML='<section class="modal reservation-modal" role="dialog" aria-modal="true"><div class="modal-head"><div><small class="kicker">DISPONIBILIDADE</small><h2>'+safe(p.titulo)+'</h2><p class="field-help">'+safe(p.bairro||'')+'</p><span id="res-freshness">'+priceFreshnessHtml(p)+'</span></div><button type="button" data-res-close aria-label="Fechar">×</button></div><div class="reservation-calendar-body"></div></section>';
 document.body.append(overlay);overlay.querySelector('[data-res-close]').onclick=()=>overlay.remove();overlay.onclick=e=>{if(e.target===overlay)overlay.remove()};render();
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
function wire(){document.querySelectorAll('[data-analytics-visitor]').forEach(b=>b.onclick=()=>{analyticsState.visitorId=b.dataset.analyticsVisitor;analyticsState.homeId=null;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-visitor-back]').forEach(b=>b.onclick=()=>{analyticsState.visitorId=null;analyticsState.homeId=null;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-home]').forEach(b=>b.onclick=()=>{analyticsState.homeId=b.dataset.analyticsHome;page();window.scrollTo(0,0)});document.querySelectorAll('[data-analytics-home-back]').forEach(b=>b.onclick=()=>{analyticsState.homeId=null;page();window.scrollTo(0,0)});const analyticsRefresh=document.querySelector('#analytics-refresh');if(analyticsRefresh)analyticsRefresh.onclick=()=>{analyticsState.loaded=false;analyticsState.error='';loadAnalytics(true)};const analyticsMenuBtn=document.querySelector('#analytics-menu-btn');if(analyticsMenuBtn)analyticsMenuBtn.onclick=e=>{e.stopPropagation();const wrap=analyticsMenuBtn.closest('.analytics-fab-wrap');const open=wrap.classList.toggle('open');analyticsMenuBtn.setAttribute('aria-expanded',open?'true':'false')};const analyticsFabMenu=document.querySelector('.analytics-fab-menu');if(analyticsFabMenu)analyticsFabMenu.addEventListener('click',e=>e.stopPropagation());const analyticsMarkDevice=document.querySelector('#analytics-mark-device');if(analyticsMarkDevice)analyticsMarkDevice.onclick=()=>{const ownId=analyticsOwnVisitorId();if(!ownId){say('Este aparelho ainda não abriu um anúncio público, então não tem código de visitante para marcar. Abra um anúncio neste aparelho e volte aqui.',true);return}const ids=analyticsTeamIds();if(ids.includes(ownId)){analyticsSaveTeamIds(ids.filter(x=>x!==ownId));say('Este aparelho foi desmarcado da equipe.')}else{analyticsSaveTeamIds([...ids,ownId]);say('Este aparelho foi marcado como equipe.')}page()};const analyticsClearTeam=document.querySelector('#analytics-clear-team');if(analyticsClearTeam)analyticsClearTeam.onclick=()=>analyticsClear('team');const analyticsClearAll=document.querySelector('#analytics-clear-all');if(analyticsClearAll)analyticsClearAll.onclick=()=>analyticsClear('all');document.querySelectorAll('[data-analytics-toggle-team]').forEach(b=>b.onclick=()=>{const id=b.dataset.analyticsToggleTeam;const ids=analyticsTeamIds();if(ids.includes(id)){analyticsSaveTeamIds(ids.filter(x=>x!==id));say('Visitante desmarcado da equipe.')}else{analyticsSaveTeamIds([...ids,id]);say('Visitante marcado como equipe.')}page()});document.querySelectorAll('[data-open-public]').forEach(el=>{const go=()=>window.open(publicListingUrl(el.dataset.openPublic),'_blank','noopener');el.onclick=go;el.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();go()}}});document.querySelectorAll('[data-send-whatsapp]').forEach(b=>b.onclick=()=>openWhatsAppComposer(b.dataset.sendWhatsapp,b));document.querySelectorAll('[data-manage-prices]').forEach(b=>b.onclick=()=>openPriceManager(b.dataset.managePrices));document.querySelectorAll('[data-open-calendar]').forEach(b=>b.onclick=()=>openReservationCalendar(b.dataset.openCalendar));document.querySelectorAll('[data-retry-load]').forEach(b=>b.onclick=()=>load());setupAlphabetRails();document.querySelectorAll('[data-cal-home-picker]').forEach(b=>b.onclick=()=>openCalHomePicker());document.querySelectorAll('[data-cal-home-pick-inline]').forEach(b=>b.onclick=()=>{cal.homeId=b.dataset.calHomePickInline;cal.selStart=null;cal.selEnd=null;page();const panel=document.querySelector('.cal-panel');if(panel)panel.scrollIntoView({behavior:'smooth',block:'start'})});document.querySelectorAll('[data-cal-prev]').forEach(b=>b.onclick=()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()-1,1);page()});document.querySelectorAll('[data-cal-next]').forEach(b=>b.onclick=()=>{cal.month=new Date(cal.month.getFullYear(),cal.month.getMonth()+1,1);page()});document.querySelectorAll('[data-cal-day]').forEach(b=>b.onclick=()=>{if(b.disabled)return;const d=b.dataset.calDay;const home=state.homes.find(h=>h.id===cal.homeId);const sel=calNextSelection(cal,d,home?calPackageForDay(home,d):null,calHolidayForDay(d));cal.selStart=sel.selStart;cal.selEnd=sel.selEnd;page()});document.querySelectorAll('[data-cal-clear]').forEach(b=>b.onclick=()=>{cal.selStart=null;cal.selEnd=null;page()});document.querySelectorAll('[data-cal-edit-base]').forEach(b=>b.onclick=()=>openPriceManager(b.dataset.calEditBase));document.querySelectorAll('[data-cal-edit-period]').forEach(b=>b.onclick=()=>openReservationCalendar(b.dataset.calEditPeriod));document.querySelectorAll('[data-cal-del-period]').forEach(b=>b.onclick=async()=>{if(!confirm('Excluir este período do calendário?'))return;const {error}=await db.from('mare_reservas').delete().eq('id',b.dataset.calDelPeriod);if(error){say(error.message,true);return}state.reservations=state.reservations.filter(x=>x.id!==b.dataset.calDelPeriod);await stampPricesDatesUpdated(cal.homeId);page();say('Período excluído.')});document.querySelectorAll('[data-cal-save-price]').forEach(b=>b.onclick=()=>askCalPriceMode());const calPriceInput=document.querySelector('#cal-price-input');if(calPriceInput)calPriceInput.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();askCalPriceMode()}};document.querySelectorAll('[data-cal-block]').forEach(b=>b.onclick=()=>setCalBlock(true));document.querySelectorAll('[data-cal-unblock]').forEach(b=>b.onclick=()=>setCalBlock(false));document.querySelectorAll('[data-copy-public-link]').forEach(b=>b.onclick=async()=>{const url=publicListingUrl(b.dataset.copyPublicLink);try{await navigator.clipboard.writeText(url);say('Link público copiado!')}catch{prompt('Copie o link público:',url)}});document.querySelectorAll('[data-new-home]').forEach(b=>b.onclick=()=>homeModal());document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>{state.page=b.dataset.goto;if(state.page==='acessos')analyticsState.refreshOnEnter=true;if(state.page==='precos-datas'){cal.homeId=null;cal.selStart=null;cal.selEnd=null}shell()});document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>homeModal(state.homes.find(p=>p.id===b.dataset.edit)));document.querySelectorAll('[data-generate-contract]').forEach(b=>b.onclick=()=>startContractHandoff(b.dataset.generateContract,b));document.querySelectorAll('[data-delete-home]').forEach(b=>b.onclick=()=>deleteHome(b.dataset.deleteHome,b));
document.querySelectorAll('[data-card-menu]').forEach(b=>b.onclick=e=>{e.stopPropagation();const menu=b.parentElement.querySelector('.menu');if(!menu)return;const wasOpen=menu.classList.contains('open');document.querySelectorAll('.menu.open').forEach(m=>{m.classList.remove('open');const t=m.parentElement.querySelector('[data-card-menu]');if(t)t.setAttribute('aria-expanded','false')});if(!wasOpen){menu.classList.add('open');b.setAttribute('aria-expanded','true')}});
document.querySelectorAll('[data-remove-home]').forEach(b=>b.onclick=()=>{state.sensitiveHomeId=b.dataset.removeHome;state.page='sensivel';shell()});
document.querySelectorAll('[data-back-imoveis]').forEach(b=>b.onclick=()=>{state.page='imoveis';state.sensitiveHomeId=null;shell()});
document.querySelectorAll('[data-archive-home]').forEach(b=>b.onclick=()=>archiveHome(b.dataset.archiveHome,b));
document.querySelectorAll('[data-unarchive-home]').forEach(b=>b.onclick=()=>unarchiveHome(b.dataset.unarchiveHome,b));
document.querySelectorAll('[data-delete-home-start]').forEach(b=>b.onclick=()=>{const c=document.querySelector('#deleteConfirm');if(c)c.hidden=false;b.hidden=true});
document.querySelectorAll('[data-delete-home-cancel]').forEach(b=>b.onclick=()=>{const c=document.querySelector('#deleteConfirm');if(c)c.hidden=true;const s=document.querySelector('[data-delete-home-start]');if(s)s.hidden=false});
document.querySelectorAll('[data-delete-home-confirm]').forEach(b=>b.onclick=()=>{state.page='imoveis';state.sensitiveHomeId=null;runDeleteHome(b.dataset.deleteHomeConfirm,b)});
document.querySelectorAll('[data-view-mode]').forEach(b=>b.onclick=()=>{state.viewMode=b.dataset.viewMode;page()});
document.querySelectorAll('[data-status-filter]').forEach(b=>b.onclick=()=>{state.statusFilter=b.dataset.statusFilter;page()});

if(!window.__bancoimobDocBound){window.__bancoimobDocBound=true;const closeOverlays=()=>{const pm=document.querySelector('#profileMenu');if(pm&&!pm.hidden){pm.hidden=true;const pb=document.querySelector('#profileBtn');if(pb)pb.setAttribute('aria-expanded','false')}document.querySelectorAll('.menu.open').forEach(m=>{m.classList.remove('open');const t=m.parentElement.querySelector('[data-card-menu]');if(t)t.setAttribute('aria-expanded','false')});document.querySelectorAll('.analytics-fab-wrap.open').forEach(w=>{w.classList.remove('open');const b=w.querySelector('#analytics-menu-btn');if(b)b.setAttribute('aria-expanded','false')});};document.addEventListener('click',e=>{closeOverlays()});document.addEventListener('keydown',e=>{if(e.key==='Escape')closeOverlays()});}document.querySelectorAll('[data-review-dismiss]').forEach(b=>b.onclick=()=>dismissReview(b.dataset.reviewDismiss));document.querySelectorAll('[data-review-edit]').forEach(b=>b.onclick=()=>homeModal(state.homes.find(p=>p.id===b.dataset.reviewEdit)));const teamForm=document.querySelector('#team-create');if(teamForm)teamForm.onsubmit=async e=>{e.preventDefault();const f=new FormData(teamForm),button=teamForm.querySelector('button');button.disabled=true;button.textContent='Criando…';try{const session=await db.auth.getSession();const response=await fetch('/api/team-users',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.data.session.access_token},body:JSON.stringify({name:f.get('name'),email:f.get('email'),password:f.get('password')})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível criar o acesso.');say('Acesso de consulta criado.');teamForm.reset();loadTeam()}catch(error){say(error.message,true)}finally{button.disabled=false;button.textContent='Criar acesso'}};if(document.querySelector('#team-list'))loadTeam();document.querySelectorAll('[data-owner-edit]').forEach(b=>b.onclick=()=>ownerProfileModal(b.dataset.ownerEdit));document.querySelectorAll('[data-open-owner-profile]').forEach(b=>b.onclick=()=>ownerProfileModal(b.dataset.openOwnerProfile));const ownerNewForm=document.querySelector('#owner-new-form');if(ownerNewForm)ownerNewForm.onsubmit=e=>{e.preventDefault();ownerProfileModal(String(new FormData(ownerNewForm).get('name')||'').trim())};const swipe=document.querySelector('[data-review-swipe]');if(swipe){const wrap=swipe.closest('.review-swipe-wrap'),id=swipe.dataset.reviewSwipe,admin=isAdmin();let sx=0,sy=0,active=false,drag=false,dx=0;const resetSwipe=()=>{swipe.style.transition='transform .25s ease';swipe.style.transform='';if(wrap)wrap.classList.remove('swipe-show-dismiss','swipe-show-right')};swipe.addEventListener('pointerdown',e=>{if(e.target.closest('button,a,input,textarea,select,.review-gallery-wrap'))return;if(e.pointerType==='mouse'&&e.button!==0)return;sx=e.clientX;sy=e.clientY;dx=0;active=true;drag=false;swipe.style.transition='none'});swipe.addEventListener('pointermove',e=>{if(!active)return;const mx=e.clientX-sx,my=e.clientY-sy;if(!drag){if(Math.abs(mx)<8)return;if(Math.abs(my)>Math.abs(mx)){active=false;swipe.style.transition='';return}drag=true;try{swipe.setPointerCapture(e.pointerId)}catch(_){}}dx=mx;const w=swipe.offsetWidth||1,clamped=Math.max(-w*.6,Math.min(w*.6,dx));swipe.style.transform='translateX('+clamped+'px)';if(wrap){wrap.classList.toggle('swipe-show-dismiss',clamped>8);wrap.classList.toggle('swipe-show-right',clamped<-8)}});const endSwipe=()=>{if(!active)return;active=false;if(!drag){swipe.style.transition='';return}if(Math.abs(dx)<=100){resetSwipe();return}const dir=dx<0?-1:1,w=swipe.offsetWidth||1;swipe.style.transition='transform .22s ease';swipe.style.transform='translateX('+(dir*1.25*w)+'px)';setTimeout(()=>{if(dir<0){if(admin)homeModal(state.homes.find(p=>p.id===id));else dismissReview(id)}else{dismissReview(id)}},220);setTimeout(resetSwipe,600)};swipe.addEventListener('pointerup',endSwipe);swipe.addEventListener('pointercancel',()=>{if(!active)return;active=false;resetSwipe()})}document.querySelectorAll('.review-gallery-track').forEach(track=>{if(track.children.length<2)return;let index=0;track._timer=setInterval(()=>{if(!track.isConnected){clearInterval(track._timer);return}index=(index+1)%track.children.length;const el=track.children[index];if(el){const left=el.offsetLeft-track.offsetLeft-(track.clientWidth-el.clientWidth)/2;track.scrollTo({left:Math.max(0,left),behavior:'smooth'})}},4200)});// Os filtros são rascunhos até o clique explícito em Pesquisar.
const searchInput=document.querySelector('#search');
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
};const copy=document.querySelector('#copy');if(copy)copy.onclick=async()=>{try{await navigator.clipboard.writeText(state.message)}catch{say('Não foi possível copiar automaticamente. Selecione o texto e copie manualmente.',true)}};const save=document.querySelector('#save-offer');if(save){save.disabled=!state.message;save.onclick=async()=>{if(!state.offerForm||!state.offerIds.length)return;save.disabled=true;save.textContent='Salvando…';const d=state.offerForm;const {data,error}=await db.from('mare_ofertas').insert({cliente_nome:d.cliente,data_inicio:d.inicio,data_fim:d.fim,hospedes:d.hospedes,mensagem:state.message,status:'rascunho'}).select().single();if(error){say(error.message,true);save.disabled=false;save.textContent='Salvar oferta';return}const nights=Math.round((new Date(d.fim+'T12:00:00')-new Date(d.inicio+'T12:00:00'))/86400000);const rows=state.offerIds.map(id=>{const p=state.homes.find(x=>x.id===id);return {oferta_id:data.id,imovel_id:id,imovel_snapshot:{titulo:p.titulo,bairro:p.bairro,capacidade:p.capacidade,dormitorios:p.dormitorios}}});const result=await db.from('mare_oferta_imoveis').insert(rows);if(result.error){say('Oferta salva, mas houve falha ao vincular imóveis: '+result.error.message,true);save.disabled=false;save.textContent='Salvar oferta';return}say('Oferta salva no BancoImob.');save.textContent='Oferta salva ✓'}};const im=document.querySelector('#import');if(im)im.onsubmit=async e=>{e.preventDefault();const f=new FormData(im);let existingHomeId=null;let importedUrl='';let importedImage='';let importedImages=[];let importedVideo='';let importedDescription='';let importedTitle='';let importedContactPhone='';let text=String(f.get('texto')||'');if(state.mode==='url'){importedUrl=String(f.get('url')||'').trim();const submit=im.querySelector('button');submit.disabled=true;submit.textContent='Lendo anúncio…';try{const response=await fetch('/api/import-url',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url:importedUrl})});const raw=await response.text();let result;try{result=JSON.parse(raw)}catch{throw new Error('O leitor recebeu uma resposta inválida do servidor. Atualize a página e tente novamente; se continuar, use “Colar texto”.')}if(!response.ok)throw new Error(result?.error||'Não consegui ler esse link.');importedTitle=String(result.title||'').trim();importedDescription=String(result.description||'').trim();importedImage=String(result.image||'').trim();importedImages=Array.isArray(result.images)?result.images.filter(x=>typeof x==='string'&&/^https:\/\//i.test(x)):[];if(importedImage&&!importedImages.includes(importedImage))importedImages.unshift(importedImage);importedImages=[...new Set(importedImages)];importedVideo=String(result.video||'').trim();importedContactPhone=String(result.contactPhone||'').trim();text=[result.title,result.description,result.text,importedContactPhone?'Contato/WhatsApp informado na origem: '+importedContactPhone:''].filter(Boolean).join('\n');if(!text.trim())throw new Error('Não encontrei dados suficientes nessa página.');}catch(error){say(error.message||'Falha ao importar o link.',true);submit.disabled=false;submit.textContent='Preparar prévia →';return}submit.disabled=false;submit.textContent='Preparar prévia →'}if(!text.trim()){say('Cole o texto do anúncio.',true);return}const pick=rx=>text.match(rx)?.[1]?.trim()||'';const normalized=text.replace(/\s+/g,' ').trim();const titleMatch=normalized.match(/Anúncio #\d+ \(Ref\. Imobiliária:[^)]+\)\s+(.+?)\s+Copiar link/i)||normalized.match(/(?:^|\s)(\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)[^.!?]{0,100}(?:pé na areia|beira-mar|frente para o mar|piscina)?)/i);const descriptionMatch=normalized.match(/Descrição\s+(?:do\s+)?imóvel\s+(.+?)(?=\s+Ref\.\s*TemporadaLivre\s*:)/i)||normalized.match(/((?:Casa|Apartamento|Sobrado|Chácara|Imóvel)\s+para\s+(?:aluguel|locação)\s+de\s+temporada\b.+?)(?=\s+Ref\.\s*TemporadaLivre\s*:)/i)||normalized.match(/(Casa\s+para\s+aluguel\s+de\s+temporada\b.+?)(?=\s+(?:Copiar link|Compartilhar|Adicionar aos favoritos)\b|$)/i);const cleanDescription=(descriptionMatch?.[1]||importedDescription||'').replace(/\s+/g,' ').replace(/^(?:Descrição\s+(?:do\s+)?imóvel\s*)/i,'').trim().slice(0,4000);const featureTitle=cleanDescription.match(/(?:^|[.!?]\s*)([^.!?]{0,100}(?:\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)|pé na areia|frente para o mar|beira-mar)[^.!?]{0,100})/i)?.[1]?.trim();const rawTitle=(titleMatch?.[1]||featureTitle||importedTitle.replace(/^Casa em .+? para Aluguel de Temporada\s*/i,'')).replace(/\s*#\s*\d+\s*$/,'').replace(/\s+/g,' ').trim();const genericTitle=/^casa em juquehy.*(?:aluguel|loca[cç][aã]o).*temporada/i.test(rawTitle)||/^an[uú]ncio\b/i.test(rawTitle);const cleanTitle=(genericTitle?'':rawTitle).slice(0,160);const suites=pick(/(\d+)\s*su[ií]tes?/i);const bedrooms=pick(/(\d+)\s*(?:dormit[oó]rios?|quartos?)/i)||suites;const guests=pick(/(\d+)\s*(?:pessoas|h[oó]spedes)/i)||pick(/(?:capacidade)\s*[:\-]?\s*(?:até\s*)?(\d+)/i);const distance=pick(/(\d+)\s*m(?:etros?)?\s*(?:do\s+mar|da\s+praia)/i);const amenityRules=[[/piscina/i,'Piscina'],[/churrasqueira/i,'Churrasqueira'],[/área\s+gourmet/i,'Área gourmet'],[/serviço\s+de\s+praia/i,'Serviço de praia'],[/jacuzzi/i,'Jacuzzi'],[/pé\s+na\s+areia/i,'Pé na areia'],[/vista\s+para\s+o\s+mar/i,'Vista para o mar'],[/ar[- ]condicionado|\b(a\/c|ar condicionado)\b/i,'Climatizada']];const amenities=amenityRules.filter(([pattern])=>pattern.test(normalized)).map(([,name])=>name);state.draft={texto:text,descricao:[cleanDescription,importedContactPhone?'Contato/WhatsApp: '+importedContactPhone:''].filter(Boolean).join('\n').slice(0,4000),titulo:cleanTitle||[pick(/(\d+\s*(?:su[ií]tes?|dormit[oó]rios?|quartos?)[^.!?]{0,80}(?:pé na areia|frente para o mar|beira-mar)?)/i),pick(/(pé na areia[^.!?]{0,80})/i)].filter(Boolean).join(' ')||'Imóvel para temporada',bairro:pick(/\b(Juquehy|Barra do Una|Maresias|Boiçucanga|Camburi)\b/i),capacidade:guests,dormitorios:bedrooms,suites,distancia_praia:distance,comodidades:amenities,images:importedImages};document.querySelector('#draft').innerHTML=`<form id="review" class="form">${state.draft.images.length?'<div class="import-gallery-preview"><b>Fotos encontradas ('+state.draft.images.length+') — desmarque as que não são do imóvel</b><div>'+state.draft.images.map((src,i)=>'<figure><img src="'+safe(src)+'" alt="Foto '+(i+1)+'" loading="lazy" onerror="this.parentElement.classList.add(\'image-unavailable\');this.style.display=\'none\'"><figcaption>'+(i===0?'★ Capa ':'Foto '+(i+1)+' ')+'</figcaption><label class="import-photo-keep"><input type="checkbox" data-import-photo="'+i+'" checked> Manter</label></figure>').join('')+'</div></div>':'<div class="import-gallery-empty">Nenhuma foto foi detectada neste link. Se o anúncio bloquear as imagens, você poderá adicioná-las manualmente ao cadastro.</div>'}<label>Nome do anúncio</label><input name="titulo" value="${safe(state.draft.titulo)}" required><label>Apelido privado <small>(somente na área interna)</small></label><input name="apelido_privado" placeholder="Casa da esquina"><small class="field-help">Nunca será exibido em anúncios, links públicos, compartilhamentos ou PDFs.</small><label>Bairro</label><input name="bairro" value="${safe(state.draft.bairro)}"><div class="row"><div><label>Hóspedes</label><input name="capacidade" type="number" min="1" value="${safe(state.draft.capacidade)}" required></div><div><label>Dormitórios</label><input name="dormitorios" type="number" min="0" value="${safe(state.draft.dormitorios)}" required></div></div><div class="row"><div><label>Suítes</label><input name="suites" type="number" min="0" value="${safe(state.draft.suites)}"></div><div><label>Distância da praia (m)</label><input name="distancia_praia" type="number" min="0" value="${safe(state.draft.distancia_praia)}"></div></div><label>Descrição do imóvel</label><textarea name="descricao" rows="4">${safe(state.draft.descricao)}</textarea><button class="btn primary full">Salvar imóvel</button></form>`;document.querySelector('#review').onsubmit=async ev=>{ev.preventDefault();const reviewForm=ev.currentTarget,saveButton=reviewForm.querySelector('button[type="submit"]');if(saveButton){saveButton.disabled=true;saveButton.textContent='Salvando imóvel…'}const warnings=[];try{const d=new FormData(reviewForm);if(importedUrl){const existing=await db.from('mare_imoveis').select('id').eq('user_id',state.user.id).eq('url_origem',importedUrl).limit(1);if(existing.error)throw new Error('Não foi possível verificar se o imóvel já existe: '+existing.error.message);if(existing.data?.length){const existingId=existing.data[0].id;const existingPhotos=await db.from('mare_fotos_imovel').select('id',{count:'exact',head:true}).eq('imovel_id',existingId);if(existingPhotos.error)throw new Error('Não foi possível conferir as fotos do imóvel existente: '+existingPhotos.error.message);if((existingPhotos.count||0)>0){say('Este imóvel já está cadastrado e já possui fotos.');if(saveButton){saveButton.disabled=false;saveButton.textContent='Salvar imóvel'}return}existingHomeId=existingId;}}let homeId=existingHomeId;if(homeId){const update=await db.from('mare_imoveis').update({titulo:String(d.get('titulo')||'').trim(),apelido_privado:String(d.get('apelido_privado')||'').trim()||null,bairro:String(d.get('bairro')||'').trim()||null,capacidade:Number(d.get('capacidade')),dormitorios:Number(d.get('dormitorios')),suites:Number(d.get('suites')||0),distancia_praia:d.get('distancia_praia')?Number(d.get('distancia_praia')):null,comodidades:state.draft.comodidades||[],piscina:(state.draft.comodidades||[]).includes('Piscina'),churrasqueira:(state.draft.comodidades||[]).includes('Churrasqueira'),area_gourmet:(state.draft.comodidades||[]).includes('Área gourmet'),servico_praia:(state.draft.comodidades||[]).includes('Serviço de praia'),descricao:String(d.get('descricao')||''),url_origem:importedUrl||null}).eq('id',homeId).eq('user_id',state.user.id);if(update.error)throw new Error('Não foi possível atualizar o imóvel existente: '+update.error.message)}else{const {data:home,error}=await db.from('mare_imoveis').insert({user_id:state.user.id,titulo:String(d.get('titulo')||'').trim(),apelido_privado:String(d.get('apelido_privado')||'').trim()||null,bairro:String(d.get('bairro')||'').trim()||null,capacidade:Number(d.get('capacidade')),dormitorios:Number(d.get('dormitorios')),descricao:String(d.get('descricao')||''),url_origem:importedUrl||null}).select('id').single();if(error)throw new Error('Não foi possível salvar o imóvel: '+error.message);homeId=home.id;}const keptImages=importedImages.filter((_,index)=>{const box=reviewForm.querySelector('[data-import-photo="'+index+'"]');return !box||box.checked;});
if(keptImages.length){
 const photoRows=keptImages.map((imageUrl,index)=>({user_id:state.user.id,imovel_id:homeId,url:imageUrl,legenda:'Foto importada '+(index+1),ordem:index,capa:index===0}));
 // Grave primeiro os vínculos para que as fotos já apareçam no catálogo, mesmo se a cópia ao Storage demorar.
 const photoInsert=await db.from('mare_fotos_imovel').insert(photoRows).select('id,ordem,url');
 if(photoInsert.error){
  warnings.push('As fotos foram detectadas, mas não puderam ser vinculadas ao imóvel: '+photoInsert.error.message);
 }else{
  const savedRows=photoInsert.data||[];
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
let ownerProfilesLoaded=false;
async function ensureOwnerProfiles(){
  if(ownerProfilesLoaded)return state.ownerProfiles;
  ownerProfilesLoaded=true;
  try{
    const session=await db.auth.getSession();
    const token=session.data.session?.access_token;
    if(!token)return state.ownerProfiles;
    const response=await fetch('/api/owner-profile?action=list',{headers:{Authorization:'Bearer '+token}});
    const data=await response.json();
    if(response.ok&&Array.isArray(data.owners))state.ownerProfiles=data.owners;
  }catch(e){ownerProfilesLoaded=false;}
  return state.ownerProfiles;
}
/* Relação proprietário do imóvel (nome curto) -> perfil com dados
 * contratuais (nome completo): mesmo critério do handoff do CG.
 * Só resolve quando um único perfil com dados casa (prefixo ou grafia
 * próxima do primeiro nome); ambíguo não associa. */
const normOwnerName=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim().replace(/\s+/g,' ');
const ownerEditDistance=(a,b)=>{if(Math.abs(a.length-b.length)>1)return 2;let prev=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const cur=[i];for(let j=1;j<=b.length;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));prev=cur}return prev[b.length]};
const ownerHasData=o=>{const d=o?.details||{};return Boolean(d.cpf||d.cnpj||d.rg||d.street||d.cep||d.account||d.pix||d.job||d.civil)};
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
const ownerOptionsHtml=current=>{
  const names=new Map();
  (state.ownerProfiles||[]).forEach(o=>{const n=String(o.owner_name||'').trim();if(n)names.set(n.toLowerCase(),n)});
  state.homes.forEach(h=>{const n=String(h.proprietario||'').trim();if(!n)return;const profile=ownerProfileForName(n);const label=profile?String(profile.owner_name||'').trim():n;if(label&&!names.has(label.toLowerCase()))names.set(label.toLowerCase(),label)});
  if(current&&![...names.values()].includes(current))names.set(String(current).toLowerCase(),current);
  return [...names.values()].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(n=>'<option value="'+safe(n)+'"'+(n===current?' selected':'')+'>'+safe(n)+'</option>').join('');
};
function ownersPage(){
  const before=state.ownerProfiles.length;
  ensureOwnerProfiles().then(list=>{if(state.page==='proprietarios'&&list.length!==before)page();});
  const byKey=new Map();
  (state.ownerProfiles||[]).forEach(o=>{const n=String(o.owner_name||'').trim();if(n)byKey.set(n.toLowerCase(),{name:n,hasData:ownerHasData(o)})});
  state.homes.forEach(h=>{const n=String(h.proprietario||'').trim();if(!n||byKey.has(n.toLowerCase()))return;const profile=ownerProfileForName(n);if(profile&&ownerHasData(profile))return;byKey.set(n.toLowerCase(),{name:n,hasData:false})});
  [...byKey.values()].forEach(o=>{if(o.hasData)return;const profile=ownerProfileForName(o.name);if(profile&&ownerHasData(profile)&&normOwnerName(profile.owner_name)!==normOwnerName(o.name))byKey.delete(o.name.toLowerCase())});
  const list=[...byKey.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  return '<div class="heading"><div><small class="kicker">CONTRATOS</small><h1>Proprietários</h1><p>Dados contratuais usados para pré-preencher o contrato no Contract Generator.</p></div></div>'
  +'<section class="panel"><h2>Cadastrar proprietário</h2><form id="owner-new-form" class="form"><div><label>Nome do proprietário</label><input name="name" placeholder="Nome completo ou razão social" required></div><button class="btn primary">Cadastrar dados contratuais</button></form></section>'
  +'<section class="panel"><h2>Proprietários cadastrados</h2>'+(list.length?'<div class="owners-list">'+list.map(o=>'<div class="owner-row"><div><b>'+safe(o.name)+'</b><small>'+(o.hasData?'Dados contratuais cadastrados':'Sem dados contratuais')+'</small></div><button type="button" class="btn secondary" data-owner-edit="'+safe(o.name)+'">Editar dados</button></div>').join('')+'</div>':'<p class="field-help">Nenhum proprietário ainda. Cadastre um imóvel com proprietário ou use o formulário acima.</p>')+'</section>';
}
function ownerProfileModal(ownerName){
  const existing=(state.ownerProfiles||[]).find(o=>String(o.owner_name||'').toLowerCase()===String(ownerName||'').toLowerCase());
  const d=existing?.details||{};
  const ov=document.createElement('div');ov.className='backdrop';
  ov.innerHTML=`<section class="modal"><div class="modal-head"><div><small class="kicker">PROPRIETÁRIOS</small><h2>Dados contratuais</h2></div><button data-close aria-label="Fechar">×</button></div><form id="owner-profile-form" class="form"><div><label>Nome do proprietário</label><input name="ownerName" value="${safe(ownerName||'')}" required placeholder="Nome completo ou razão social"></div><div><label>Tipo</label><select name="kind"><option value="PF" ${d.kind!=='PJ'?'selected':''}>Pessoa física</option><option value="PJ" ${d.kind==='PJ'?'selected':''}>Pessoa jurídica</option></select></div><div class="row"><div><label>RG</label><input name="rg" value="${safe(d.rg||'')}"></div><div><label>CPF</label><input name="cpf" value="${safe(d.cpf||'')}" maxlength="14"></div></div><div class="row"><div><label>CNPJ</label><input name="cnpj" value="${safe(d.cnpj||'')}"></div><div><label>Representante legal</label><input name="repName" value="${safe(d.repName||'')}"></div></div><div class="row"><div><label>RG do representante</label><input name="repRg" value="${safe(d.repRg||'')}"></div><div><label>CPF do representante</label><input name="repCpf" value="${safe(d.repCpf||'')}"></div></div><div class="row"><div><label>Estado civil</label><select name="civil">${['','solteiro(a)','casado(a)','divorciado(a)','viúvo(a)','união estável'].map(v=>'<option value="'+v+'" '+(String(d.civil||'')===v?'selected':'')+'>'+(v||'Selecione')+'</option>').join('')}</select></div><div><label>Profissão</label><input name="job" value="${safe(d.job||'')}"></div></div><h3>Endereço</h3><div class="row"><div><label>CEP</label><input name="cep" value="${safe(d.cep||'')}" maxlength="9" inputmode="numeric"></div><div><label>Logradouro</label><input name="street" value="${safe(d.street||'')}"></div></div><div class="row"><div><label>Número</label><input name="number" value="${safe(d.number||'')}"></div><div><label>Complemento</label><input name="comp" value="${safe(d.comp||'')}"></div></div><div class="row"><div><label>Bairro</label><input name="bairro" value="${safe(d.bairro||'')}"></div><div><label>Cidade</label><input name="city" value="${safe(d.city||'')}"></div></div><div class="row"><div><label>UF</label><input name="uf" maxlength="2" value="${safe(d.uf||'')}"></div></div><h3>Dados bancários</h3><div class="row"><div><label>Banco</label><select name="bankCode">${bankOptionsHtml(d.bankCode)}</select></div><div><label>Agência</label><input name="agency" value="${safe(d.agency||'')}"></div></div><div class="row"><div><label>Tipo de conta</label><select name="accountType"><option ${d.accountType!=='Poupança'?'selected':''}>CC (Corrente)</option><option ${d.accountType==='Poupança'?'selected':''}>Poupança</option></select></div><div><label>Conta</label><input name="account" value="${safe(d.account||'')}"></div></div><div><label>PIX</label><input name="pix" value="${safe(d.pix||'')}"></div><div class="actions"><button type="button" class="btn secondary" data-close>Cancelar</button><button class="btn primary" type="submit">Salvar dados contratuais</button></div></form></section>`;
  document.body.append(ov);
  ov.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>ov.remove());
  ov.onclick=e=>{if(e.target===ov)ov.remove()};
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
    button.disabled=true;button.textContent='Salvando…';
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
      ov.remove();
      say('Dados contratuais salvos.');
      if(state.page==='proprietarios')page();
    }catch(error){say(error.message||'Não foi possível salvar os dados contratuais.',true)}
    finally{button.disabled=false;button.textContent='Salvar dados contratuais';}
  };
}

/* FORMULÁRIO DO IMÓVEL: guarda dados de anúncio, características e mídia. */
function homeModal(p=null){
const ov=document.createElement('div');ov.className='backdrop';
const _restore=restoreDraft;restoreDraft=null;
let photoItems=_restore?_restore.photoItems:state.photos.filter(f=>f.imovel_id===p?.id).map(f=>({kind:'saved',...f}));
let removedPhotos=_restore?[..._restore.removedPhotos]:[];let newFiles=_restore?[..._restore.newFiles]:[];
if(p?.id&&pendingMedia[p.id]?.length){const _pend=pendingMedia[p.id];delete pendingMedia[p.id];for(const _item of _pend){photoItems.push(_item);if(_item.file&&!newFiles.includes(_item.file))newFiles.push(_item.file)}}
let descGen=null;let savedWhileGenerating=null;
const amenityOptions=['Piscina','Piscina privativa','Churrasqueira','Área gourmet','Serviço de praia','Jacuzzi','Pé na areia','Vista para o mar','Climatizada','Ar-condicionado','Wi-Fi','Piscina aquecida','Sauna','Lareira','Academia','Quadra de tênis','Condomínio fechado','Pet friendly','Vaga de garagem','Cozinha equipada','Máquina de lavar','Varanda','Sala de jogos','Berço infantil','Banheira infantil','Ducha externa','Jardim','Sacada','TV a cabo','Internet fibra'];
let amenityOrder=Array.isArray(p?.comodidades)&&p.comodidades.length?[...p.comodidades]:[p?.piscina?'Piscina':'',p?.churrasqueira?'Churrasqueira':'',p?.area_gourmet?'Área gourmet':'',p?.servico_praia?'Serviço de praia':''].filter(Boolean);
const amenityOrderHtml=()=>'<div class="amenity-order-list">'+(amenityOrder.length?amenityOrder.map((name,index)=>'<div class="amenity-order-item"><span>'+safe(index+1)+'. '+safe(name)+'</span><div><button type="button" data-amenity-up="'+index+'" '+(index===0?'disabled':'')+'>↑</button><button type="button" data-amenity-down="'+index+'" '+(index===amenityOrder.length-1?'disabled':'')+'>↓</button></div></div>').join(''):'<p class="muted">Marque as comodidades acima. As quatro primeiras ficam em destaque no anúncio.</p>')+'</div>';
const renderAmenities=()=>{const slot=ov.querySelector('#amenity-order-slot');if(slot)slot.innerHTML=amenityOrderHtml();ov.querySelectorAll('[data-amenity-up]').forEach(b=>b.onclick=()=>moveAmenity(Number(b.dataset.amenityUp),-1));ov.querySelectorAll('[data-amenity-down]').forEach(b=>b.onclick=()=>moveAmenity(Number(b.dataset.amenityDown),1))};
const moveAmenity=(index,delta)=>{const target=index+delta;if(target<0||target>=amenityOrder.length)return;[amenityOrder[index],amenityOrder[target]]=[amenityOrder[target],amenityOrder[index]];renderAmenities()};
const ordered=()=>photoItems;
const photoHtml=()=>{const firstPhotoIndex=photoItems.findIndex(x=>!mediaIsVideo(x)),firstVideoIndex=photoItems.findIndex(x=>mediaIsVideo(x));return '<div class="photo-manager"><div class="photo-manager-head"><b>Fotos e vídeos</b><span>'+photoItems.length+' mídia(s)</span>'+(p?.id&&photoItems.some(x=>x.kind==='saved')?'<button type="button" class="btn secondary" data-organize-rooms>Organizar por cômodo</button>':'')+'</div><p>Arraste para ordenar. A primeira foto será a capa; sem fotos, a capa do vídeo vira a capa do anúncio. Toque numa foto salva para marcar o cômodo dela.</p><div class="photo-grid">'+photoItems.map((photo,index)=>'<div class="photo-tile" draggable="true" data-photo-drag="'+index+'">'+mediaMarkup(photo,index)+'<span class="photo-order">'+((!mediaIsVideo(photo)&&index===firstPhotoIndex)||(mediaIsVideo(photo)&&firstPhotoIndex===-1&&index===firstVideoIndex)?'★ CAPA':(index+1))+'</span>'+(photo.kind==='saved'&&photo.ambiente?'<span class="photo-room-badge">'+roomLabel(photo.ambiente)+'</span>':'')+'<div class="photo-controls"><button type="button" data-photo-crop="'+index+'" '+(mediaIsVideo(photo)?'disabled':'')+'>✂ Corte</button><button type="button" data-photo-up="'+index+'" '+(index===0?'disabled':'')+' aria-label="Mover mídia para cima">↑</button><button type="button" data-photo-down="'+index+'" '+(index===photoItems.length-1?'disabled':'')+' aria-label="Mover mídia para baixo">↓</button><button type="button" class="remove-photo" data-photo-remove="'+index+'" aria-label="Remover mídia">×</button></div></div>').join('')+(!photoItems.length?'<div class="photo-empty">Nenhuma foto ou vídeo adicionado ainda.<br><span>Escolha imagens, envie um vídeo ou cole um link de vídeo.</span></div>':'')+'</div></div>'};
const renderPhotos=()=>{const host=ov.querySelector('#photo-manager-slot');if(host)host.innerHTML=photoHtml();wirePhotos()};
const openPhotoCrop=index=>{
 const photo=photoItems[index];if(!photo||mediaIsVideo(photo))return;
 const initial=photo.crop||readPhotoCrop(photo.url),source=photo.preview||String(photo.url||'').split('#')[0];
 const layer=document.createElement('div');layer.className='crop-backdrop';
 layer.innerHTML='<section class="crop-dialog" role="dialog" aria-modal="true"><div class="crop-dialog-head"><div><b>Ajustar enquadramento</b><small>O recorte será publicado no anúncio. A foto original será preservada.</small></div><button type="button" data-crop-close aria-label="Fechar">×</button></div><div class="crop-preview" data-crop-pan><img alt="Prévia do recorte"></div><p class="crop-pan-hint">☝ Arraste a foto com a mãozinha para reposicionar.</p><label>Zoom <output data-crop-zoom-value></output><input type="range" data-crop-zoom min="1" max="3" step=".05"></label><div class="crop-dialog-actions"><button type="button" class="btn secondary" data-crop-reset>Centralizar posição</button><button type="button" class="btn primary" data-crop-save>Aplicar corte</button></div></section>';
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
 const close=()=>layer.remove();layer.querySelector('[data-crop-close]').onclick=close;
 layer.onclick=e=>{if(e.target===layer)close()};
 layer.querySelector('[data-crop-reset]').onclick=()=>{x.value=50;y.value=50;paint()};
 layer.querySelector('[data-crop-save]').onclick=()=>{photo.crop={zoom:Number(zoom.value),x:Number(x.value),y:Number(y.value),applied:true};close();renderPhotos()};
};
const wirePhotos=()=>{const orgBtn=ov.querySelector('[data-organize-rooms]');if(orgBtn)orgBtn.onclick=()=>openRoomOrganizer(p.id,null,renderPhotos);ov.querySelectorAll('[data-photo-crop]').forEach(btn=>btn.onclick=()=>openPhotoCrop(Number(btn.dataset.photoCrop)));ov.querySelectorAll('[data-photo-up]').forEach(btn=>btn.onclick=()=>movePhoto(Number(btn.dataset.photoUp),-1));ov.querySelectorAll('[data-photo-down]').forEach(btn=>btn.onclick=()=>movePhoto(Number(btn.dataset.photoDown),1));ov.querySelectorAll('[data-photo-remove]').forEach(btn=>btn.onclick=()=>removePhoto(Number(btn.dataset.photoRemove)));let dragging=null;ov.querySelectorAll('[data-photo-drag]').forEach(tile=>{tile.ondragstart=e=>{dragging=Number(tile.dataset.photoDrag);e.dataTransfer.effectAllowed='move';tile.classList.add('dragging')};tile.ondragend=()=>{dragging=null;tile.classList.remove('dragging')};tile.ondragover=e=>{e.preventDefault();e.dataTransfer.dropEffect='move'};tile.ondrop=e=>{e.preventDefault();const target=Number(tile.dataset.photoDrag);if(dragging!==null&&dragging!==target){const moved=photoItems.splice(dragging,1)[0];photoItems.splice(target,0,moved);dragging=null;renderPhotos()}};let touchStart=null,touchMoved=false;tile.ontouchstart=e=>{dragging=Number(tile.dataset.photoDrag);tile.classList.add('dragging');const t=e.touches?.[0];touchStart=t?{x:t.clientX,y:t.clientY}:null;touchMoved=false};tile.ontouchmove=e=>{const t=e.touches?.[0];if(touchStart&&t&&Math.hypot(t.clientX-touchStart.x,t.clientY-touchStart.y)>12)touchMoved=true};tile.ontouchend=e=>{if(dragging===null)return;const wasDrag=touchMoved;const t=e.changedTouches?.[0],targetTile=t?document.elementFromPoint(t.clientX,t.clientY)?.closest('[data-photo-drag]'):null,target=Number(targetTile?.dataset.photoDrag);if(wasDrag&&targetTile&&Number.isInteger(target)&&target!==dragging){const moved=photoItems.splice(dragging,1)[0];photoItems.splice(target,0,moved)}dragging=null;tile.classList.remove('dragging');if(wasDrag)renderPhotos()};tile.onclick=e=>{if(e.target.closest('.photo-controls'))return;const item=photoItems[Number(tile.dataset.photoDrag)];if(p?.id&&item?.kind==='saved'&&item.id)openRoomOrganizer(p.id,item.id,renderPhotos)}})};
const movePhoto=(index,delta)=>{const target=index+delta;if(target<0||target>=photoItems.length)return;[photoItems[index],photoItems[target]]=[photoItems[target],photoItems[index]];renderPhotos()};
const removePhoto=index=>{const photo=photoItems[index];if(!photo)return;if(photo.kind==='saved')removedPhotos.push(photo);else if(photo.kind==='new'||photo.kind==='new-video'){URL.revokeObjectURL(photo.preview);newFiles=newFiles.filter(file=>file!==photo.file)}photoItems.splice(index,1);renderPhotos()};
ov.innerHTML=`<section class="modal"><div class="modal-head"><div><small class="kicker">IMÓVEIS</small><h2>${p?'Editar imóvel':'Novo imóvel'}</h2></div><button data-close aria-label="Fechar">×</button></div><form id="home-form" class="form"><div><label>Nome do anúncio</label><input name="titulo" value="${safe(p?.titulo||'')}" required placeholder="Casa Azul — Juquehy"></div><div><label>Apelido privado <small>(somente na área interna)</small></label><input name="apelido_privado" value="${safe(p?.apelido_privado||'')}" placeholder="Casa da esquina"><small class="field-help">Nunca será exibido no anúncio público ou no compartilhamento do imóvel.</small></div><div class="row"><div><label>Bairro</label><input name="bairro" value="${safe(p?.bairro||'')}"></div><div><label>Proprietário (interno)</label><input name="proprietario" list="owner-pick-list" value="${safe(p?.proprietario||'')}" placeholder="Nome do proprietário" autocomplete="off"><datalist id="owner-pick-list">${ownerOptionsHtml(p?.proprietario)}</datalist><small class="field-help">Escolha um proprietário cadastrado ou digite um novo nome.</small></div></div><div><label>Capacidade de hóspedes</label><input name="capacidade" type="number" min="1" value="${p?.capacidade||''}" required></div></div><div class="row"><div><label>Dormitórios</label><input name="dormitorios" type="number" min="0" value="${p?.dormitorios??''}" required></div><div><label>Suítes</label><input name="suites" type="number" min="0" value="${p?.suites??0}"></div></div><div><label>Distância da praia (m)</label><input name="distancia_praia" type="number" min="0" value="${p?.distancia_praia??''}"></div><section class="property-detail-editor"><h3>Características detalhadas</h3><div class="row"><div><label>Tipo de imóvel</label><select name="tipo_imovel"><option value="">Selecione</option>${['Casa','Apartamento','Cobertura','Condomínio','Flat','Chalé'].map(v=>'<option '+(p?.detalhes?.tipo_imovel===v?'selected':'')+'>'+v+'</option>').join('')}</select></div><div><label>Banheiros</label><input name="banheiros" type="number" min="0" value="${p?.detalhes?.banheiros??''}"></div></div><div class="row"><div><label>Vagas de garagem</label><input name="vagas" type="number" min="0" value="${p?.detalhes?.vagas??''}"></div><div><label>Área útil (m²)</label><input name="area_m2" type="number" min="0" value="${p?.detalhes?.area_m2??''}"></div></div><div class="row"><div><label>Check-in</label><input name="checkin" value="${safe(p?.detalhes?.checkin||'')}" placeholder="Ex.: 16h"></div><div><label>Check-out</label><input name="checkout" value="${safe(p?.detalhes?.checkout||'')}" placeholder="Ex.: 13h"></div></div><label>Configuração das camas</label><textarea name="camas" rows="2" placeholder="Ex.: Suíte 1: cama de casal e solteiro; suíte 2: cama de casal">${safe(Array.isArray(p?.camas)?p.camas.join('\n'):p?.detalhes?.camas||'')}</textarea><label>Regras e observações</label><textarea name="regras" rows="2" placeholder="Ex.: Não permite festas; levar roupa de cama e banho">${safe(p?.detalhes?.regras||'')}</textarea><label>Informações adicionais</label><textarea name="observacoes" rows="2" placeholder="O que mais o hóspede precisa saber?">${safe(p?.detalhes?.observacoes||'')}</textarea></section><div class="amenity-editor"><label>Comodidades que valorizam o imóvel</label><div class="amenity-checks">${amenityOptions.map(name=>'<label><input type="checkbox" data-amenity="'+safe(name)+'" '+(amenityOrder.includes(name)?'checked':'')+'> '+safe(name)+'</label>').join('')}<label><input type="checkbox" name="ativo" ${p?.ativo!==false?'checked':''}> Ativo</label></div><p>Você pode mudar a ordem abaixo. As quatro primeiras ficam em destaque no anúncio.</p><div id="amenity-order-slot">${amenityOrderHtml()}</div></div><div class="description-ai-head"><label>Descrição do imóvel</label><button type="button" class="btn secondary" id="generate-description">✦ Gerar descrição com IA</button></div><textarea name="descricao" rows="5">${safe(p?.descricao||'')}</textarea><small class="field-help">A IA usa os dados cadastrados e o rascunho digitado como base. Revise o texto antes de salvar.</small><div id="photo-manager-slot">${photoHtml()}</div><label class="upload-zone" for="home-photos"><span class="upload-icon">＋</span><b>Adicionar fotos</b><small>Toque para escolher uma ou várias imagens</small><small>JPG, PNG ou WebP · até 25 MB por foto</small></label><input id="home-photos" name="fotos" type="file" accept="image/jpeg,image/png,image/webp" multiple hidden><button type="button" id="add-video-link" class="btn secondary full">Adicionar link de vídeo</button><label class="upload-zone video-upload-zone" for="home-videos"><span class="upload-icon">▶</span><b>Enviar arquivo de vídeo</b><small>MP4, WebM ou MOV · a capa do vídeo é gerada automaticamente</small></label><input id="home-videos" type="file" accept="video/mp4,video/webm,video/quicktime" multiple hidden><div class="actions"><button type="button" class="btn secondary" data-close>Cancelar</button><button class="btn primary" type="submit">${p?'Salvar alterações':'Cadastrar imóvel'}</button></div></form></section>`;
document.body.append(ov);ensureOwnerProfiles().then(()=>{const dl=ov.querySelector('#owner-pick-list');if(dl)dl.innerHTML=ownerOptionsHtml(ov.querySelector('[name="proprietario"]')?.value||'');});const aiButton=ov.querySelector('#generate-description');if(aiButton)aiButton.onclick=()=>{const form=ov.querySelector('#home-form'),fd=new FormData(form),draft=String(fd.get('descricao')||'').trim(),details={titulo:fd.get('titulo'),bairro:fd.get('bairro'),capacidade:fd.get('capacidade'),dormitorios:fd.get('dormitorios'),suites:fd.get('suites'),distancia_praia:fd.get('distancia_praia'),comodidades:amenityOrder,tipo_imovel:fd.get('tipo_imovel'),banheiros:fd.get('banheiros'),vagas:fd.get('vagas'),area_m2:fd.get('area_m2'),camas:fd.get('camas'),checkin:fd.get('checkin'),checkout:fd.get('checkout'),regras:fd.get('regras'),observacoes:draft?('Rascunho da descrição, escrito pelo corretor — use como base e melhore: '+draft+(String(fd.get('observacoes')||'').trim()?'\nInformações adicionais: '+String(fd.get('observacoes')||'').trim():'')):fd.get('observacoes'),ar_condicionado:amenityOrder.includes('Ar-condicionado'),wifi:amenityOrder.includes('Wi-Fi'),pet_friendly:amenityOrder.includes('Pet friendly'),piscina_privativa:amenityOrder.includes('Piscina privativa'),cozinha_equipada:amenityOrder.includes('Cozinha equipada'),maquina_lavar:amenityOrder.includes('Máquina de lavar'),sala_jogos:amenityOrder.includes('Sala de jogos'),berco_infantil:amenityOrder.includes('Berço infantil'),varanda:amenityOrder.includes('Varanda')||amenityOrder.includes('Sacada'),vista_mar:amenityOrder.includes('Vista para o mar')};if(!details.titulo&&!draft&&!details.comodidades.length){say('Preencha alguns dados do imóvel (ou escreva um rascunho da descrição) antes de gerar.',true);return}if(descGen){say('A descrição já está sendo gerada em segundo plano.',true);return}aiButton.disabled=true;aiButton.textContent='Gerando em segundo plano…';const gen={draft};descGen=gen;(async()=>{try{const session=await db.auth.getSession();const response=await fetch('/api/generate-description',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+(session.data.session?.access_token||'')},body:JSON.stringify({property:details})});const result=await response.json();if(!response.ok)throw new Error(result.error||'Não foi possível gerar a descrição.');const text=String(result.description||'').trim();if(!text)throw new Error('A IA não devolveu uma descrição.');if(descGen!==gen)return;if(document.body.contains(ov)){const ta=form.elements.descricao;if(ta&&ta.value.trim()===draft){ta.value=text;say('Descrição gerada. Revise antes de salvar.')}else say('Descrição gerada, mas o texto foi alterado — toque em Gerar novamente para aplicar.',true)}else if(savedWhileGenerating){const swg=savedWhileGenerating;if(String(swg.descricao||'').trim()===draft){const realId=swg.tempId?resolvedHomeIds[swg.tempId]:swg.homeId;if(realId)applyGeneratedDescription(realId,{text:text,draft:draft});else if(swg.tempId)pendingDescByTempId[swg.tempId]={text:text,draft:draft}}}}catch(error){if(document.body.contains(ov))say(error.message||'Falha ao gerar descrição.',true)}finally{if(descGen===gen)descGen=null;aiButton.disabled=false;aiButton.textContent='✦ Gerar descrição com IA'}})();};ov.querySelectorAll('[data-close]').forEach(btn=>btn.onclick=()=>{newFiles.forEach(file=>URL.revokeObjectURL(file.preview));ov.remove()});wirePhotos();ov.querySelectorAll('[data-amenity]').forEach(input=>input.onchange=()=>{const name=input.dataset.amenity;if(input.checked&&!amenityOrder.includes(name))amenityOrder.push(name);else if(!input.checked)amenityOrder=amenityOrder.filter(x=>x!==name);renderAmenities()});renderAmenities();
ov.querySelector('#add-video-link').onclick=()=>{const raw=prompt('Cole o link público do vídeo (YouTube, Vimeo ou arquivo MP4/WebM/MOV).');if(!raw)return;const videoUrl=raw.trim();if(!videoEmbedUrl(videoUrl)){say('Use um link público do YouTube, Vimeo ou arquivo MP4/WebM/MOV.',true);return}photoItems.push({kind:'video',url:videoUrl,legenda:'VIDEO'});renderPhotos()};
ov.querySelector('[name="fotos"]').onchange=e=>{const files=Array.from(e.target.files||[]);if(files.some(file=>!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>25*1024*1024)){say('Use fotos JPG, PNG ou WebP de até 25 MB cada.',true);e.target.value='';return}for(const file of files){file.preview=URL.createObjectURL(file);newFiles.push(file);photoItems.push({kind:'new',file,preview:file.preview})}e.target.value='';renderPhotos()};ov.querySelector('#home-videos').onchange=e=>{const files=Array.from(e.target.files||[]);if(files.some(file=>!['video/mp4','video/webm','video/quicktime'].includes(file.type))){say('Use vídeos MP4, WebM ou MOV.',true);e.target.value='';return}for(const file of files){file.preview=URL.createObjectURL(file);newFiles.push(file);photoItems.push({kind:'new-video',file,preview:file.preview,legenda:'VIDEO'})}e.target.value='';renderPhotos()};
ov.querySelector('#home-form').onsubmit=e=>{
 e.preventDefault();
 const f=new FormData(e.target),d={titulo:f.get('titulo').trim(),apelido_privado:String(f.get('apelido_privado')||'').trim()||null,bairro:f.get('bairro').trim()||null,proprietario:f.get('proprietario').trim()||null,updated_at:new Date().toISOString(),capacidade:Number(f.get('capacidade')),dormitorios:Number(f.get('dormitorios')),suites:Number(f.get('suites')||0),distancia_praia:f.get('distancia_praia')?Number(f.get('distancia_praia')):null,comodidades:amenityOrder,camas:String(f.get('camas')||'').split(/\\r?\\n/).map(x=>x.trim()).filter(Boolean),detalhes:{tipo_imovel:String(f.get('tipo_imovel')||''),banheiros:Number(f.get('banheiros')||0),vagas:Number(f.get('vagas')||0),area_m2:Number(f.get('area_m2')||0),checkin:String(f.get('checkin')||''),checkout:String(f.get('checkout')||''),camas:String(f.get('camas')||''),regras:String(f.get('regras')||''),observacoes:String(f.get('observacoes')||''),ar_condicionado:amenityOrder.includes('Ar-condicionado'),wifi:amenityOrder.includes('Wi-Fi'),pet_friendly:amenityOrder.includes('Pet friendly'),piscina_privativa:amenityOrder.includes('Piscina privativa'),vaga_garagem:amenityOrder.includes('Vaga de garagem'),cozinha_equipada:amenityOrder.includes('Cozinha equipada'),maquina_lavar:amenityOrder.includes('Máquina de lavar'),sala_jogos:amenityOrder.includes('Sala de jogos'),berco_infantil:amenityOrder.includes('Berço infantil'),varanda:amenityOrder.includes('Varanda')||amenityOrder.includes('Sacada'),vista_mar:amenityOrder.includes('Vista para o mar')},piscina:amenityOrder.includes('Piscina'),churrasqueira:amenityOrder.includes('Churrasqueira'),area_gourmet:amenityOrder.includes('Área gourmet'),servico_praia:amenityOrder.includes('Serviço de praia'),ativo:f.has('ativo'),descricao:f.get('descricao').trim()||null};
 const submit=e.target.querySelector('button[type="submit"]');
 submit.disabled=true;submit.textContent='Salvando…';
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
   const op={id:'tmp-photo-'+tempId+'-'+i,imovel_id:tempId,url:photo.preview||photo.url,legenda:photo.kind==='new-video'?'VIDEO':(photo.file?photo.file.name:'Foto'),ordem:i,capa:isCover,_pending:true};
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
 ov.remove();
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
  rollbackOptimisticSave(draft);
  restoreDraft=draft;
  if(state.page==='imoveis')shell();
  homeModal({...d,id:isEdit?realId:null});
  say('Não foi possível salvar: '+(error.message||'erro de conexão')+'. Seus dados foram mantidos — confira e toque em Salvar novamente.',true);
  return;
 }
 let sync=null;
 try{sync=await syncHomeMedia(savedId,photoItems,removedPhotos);}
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
 const keep=failedItems.filter(x=>x.kind==='new'||x.kind==='new-video'||x.kind==='video');
 if(keep.length)pendingMedia[homeId]=(pendingMedia[homeId]||[]).concat(keep);
 return sync;
}
async function processHomeMediaItem(homeId,photo,i,isCover){
 if(photo.kind==='saved'){
  if(mediaIsVideo(photo)){
   /* Vídeo antigo sem capa: gera o poster agora (best-effort, nunca trava o salvamento). */
   let legenda=photo.legenda;
   if(!mediaPosterUrl(photo)&&/\.(mp4|webm|mov)(?:$|\?)/i.test(String(photo.url||''))){
    const poster=await uploadVideoPoster(photo.url,homeId);
    if(poster)legenda=videoLegenda(poster);
   }
   await dbOk(db.from('mare_fotos_imovel').update({ordem:i,capa:false,legenda}).eq('id',photo.id));
   const sp=state.photos.find(f=>f.id===photo.id);if(sp){sp.ordem=i;sp.capa=false;sp.legenda=legenda;delete sp._pending;}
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
 const legenda=photo.kind==='new-video'?videoLegenda(await uploadVideoPoster(photo.preview||publicUrl,homeId)):file.name;
 const r=await dbOk(db.from('mare_fotos_imovel').insert({imovel_id:homeId,user_id:state.user.id,url:finalPhotoUrl,legenda,ordem:i,capa:isCover}).select('id,imovel_id,ordem,url,legenda,capa'));
 applySavedPhoto(homeId,photo,r.data);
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
 const video=state.photos.find(f=>f.imovel_id===homeId&&mediaIsVideo(f));
 const poster=video?mediaPosterUrl(video):'';
 if(coverEl&&poster&&coverEl.querySelector('.video-cover')&&!coverEl.querySelector('.video-cover img')){
  coverEl.innerHTML='<span class="video-cover has-poster"><img src="'+safe(poster)+'" alt="Capa do vídeo"><span class="video-play">▶</span></span>';
 }
}
/* DATA LOADER: consulta o Supabase sem alterar registros existentes.
 * Nunca deixa a tela em branco: mostra "carregando" e, se falhar, mostra
 * o erro com botão de tentar de novo. */
async function load(){
 state.loading=true;state.loadError=null;
 if(state.user)shell();
 try{
  const [h,f,dismissals,reservations,prices]=await Promise.all([db.from('mare_imoveis').select('*').order('created_at',{ascending:false}),db.from('mare_fotos_imovel').select('*').order('ordem',{ascending:true}),db.from('mare_review_dismissals').select('imovel_id,dismissed_updated_at').eq('user_id',state.user.id),db.from('mare_reservas').select('*').order('data_inicio',{ascending:true}),db.from('mare_precos_imovel').select('*')]);
  if(h.error)throw new Error(h.error.message);
  {const serverHomes=h.data||[];const serverPhotos=f.error?[]:(f.data||[]);const keepHomes=state.homes.filter(h=>h._syncing&&!serverHomes.some(x=>x.id===h.id));const keepPhotos=state.photos.filter(f=>f._pending&&[...serverHomes,...keepHomes].some(x=>x.id===f.imovel_id));const removedIds=new Set(Object.values(syncRemovedPhotoIds).flatMap(s=>[...s]));state.homes=[...serverHomes,...keepHomes];state.photos=[...serverPhotos.filter(x=>!removedIds.has(x.id)),...keepPhotos];}state.reviewDismissals=dismissals.error?[]:(dismissals.data||[]);state.reservations=reservations.error?[]:(reservations.data||[]);state.prices=prices.error?[]:(prices.data||[]);
  if(reservations.error)say('Não foi possível carregar o calendário: '+reservations.error.message,true);
  if(prices.error)say('Não foi possível carregar os preços: '+prices.error.message,true);
  state.loading=false;
 }catch(error){
  state.loading=false;
  state.loadError=error?.message||'Falha de conexão';
  say('Não foi possível carregar os imóveis: '+state.loadError,true);
 }
 if(state.user)shell();
}
function loadingHtml(){return '<div class="empty loading-state"><b>Carregando imóveis…</b><br><span>Aguarde um instante.</span></div>'}
function loadErrorHtml(){return '<div class="empty load-error"><b>Não foi possível carregar os imóveis.</b><br><span>'+safe(state.loadError||'Falha de conexão. Verifique a internet e tente novamente.')+'</span><br><br><button type="button" class="btn primary" data-retry-load>Tentar novamente</button></div>'}
function renderPageError(error){
 const html='<div class="empty load-error"><b>Algo deu errado ao mostrar esta página.</b><br><span>'+safe(error?.message||'Erro inesperado.')+'</span><br><br><button type="button" class="btn primary" onclick="location.reload()">Recarregar a página</button></div>';
 const c=document.querySelector('#content');
 if(c)c.innerHTML=html;
 else if(!document.querySelector('#login'))app.innerHTML='<main class="main"><section class="content">'+html+'</section></main>';
}
if(!window.__bancoimobErrorBound){window.__bancoimobErrorBound=true;window.addEventListener('unhandledrejection',e=>{if(!document.querySelector('#login')&&(!document.querySelector('#content')||!document.querySelector('#content').innerHTML.trim()))renderPageError(e.reason instanceof Error?e.reason:new Error('Falha ao carregar os dados.'))});}

async function publicListingPage(id){
 app.innerHTML='<main class="public-listing"><p>Carregando anúncio…</p></main>';
 const {data,error}=await db.rpc('mare_public_listing',{p_imovel_id:id}),p=data;
 if(error||!p){app.innerHTML='<main class="public-listing"><a href="/">BancoImob</a><h1>Anúncio indisponível</h1><p>Este link pode estar incorreto ou o imóvel não está mais publicado.</p></main>';return}
 const media=(Array.isArray(p.fotos)?p.fotos:[]).filter(f=>f.url);
 const photos=media.filter(f=>!mediaIsVideo(f));
 const videos=media.filter(f=>mediaIsVideo(f));
 const orderedPhotos=[...photos].sort((a,b)=>Number(Boolean(b.capa))-Number(Boolean(a.capa)));
 const hero=orderedPhotos[0]||null,otherPhotos=orderedPhotos.slice(1);
 const heroVideo=videos[0]||null;
 const heroHtml=hero?'<figure class="public-hero"><img src="'+safe(hero.url)+'" alt="Foto principal do imóvel" fetchpriority="high"></figure>':heroVideo?'<figure class="public-hero public-hero-video">'+mediaMarkup(heroVideo,0)+'</figure>':'<div class="public-no-photo">Fotos em breve</div>';
 const galleryItems=otherPhotos.map((f,i)=>'<img src="'+safe(f.url)+'" alt="Foto do imóvel" loading="lazy">').join('')+videos.map((v,i)=>'<figure class="public-video">'+mediaMarkup(v,i)+'</figure>').join('');
 const galleryHtml=galleryItems?'<div class="public-gallery">'+galleryItems+'</div>':'';
 const d=p.detalhes||{};const dormN=Number(p.dormitorios)||0,suitesN=Number(p.suites)||0,dormLabel=dormN===1?'1 dormitório':dormN+' dormitórios',suitesLabel=suitesN===1?'1 suíte':suitesN+' suítes',dormSuites=dormN&&suitesN?(dormN===suitesN?suitesLabel:suitesN<dormN?dormLabel+', sendo '+suitesLabel:dormLabel+' · '+suitesLabel):dormN?dormLabel:suitesN?suitesLabel:'';const facts=[dormSuites,p.capacidade?p.capacidade+' hóspedes':'',d.banheiros?d.banheiros+' banheiros':'',d.vagas?d.vagas+' vagas':'',d.area_m2?d.area_m2+' m²':'',p.distancia_praia===0?'Pé na areia':p.distancia_praia!=null?p.distancia_praia+' m da praia':''].filter(Boolean);
 const amenityItems=[...(Array.isArray(p.comodidades)?p.comodidades:[]),p.piscina?'Piscina':'',p.churrasqueira?'Churrasqueira':'',p.area_gourmet?'Área gourmet':'',p.servico_praia?'Serviço de praia':'',d.ar_condicionado?'Ar-condicionado':'',d.wifi?'Wi-Fi':'',d.pet_friendly?'Pet friendly':'',d.piscina_privativa?'Piscina privativa':'',d.cozinha_equipada?'Cozinha equipada':'',d.maquina_lavar?'Máquina de lavar':'',d.sala_jogos?'Sala de jogos':'',d.berco_infantil?'Berço infantil':'',d.varanda?'Varanda / sacada':'',d.vista_mar?'Vista para o mar':''].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i);
 const amenitiesHtml=amenityItems.length?'<section class="public-amenities-section"><h2>Comodidades</h2><div class="public-amenities">'+amenityItems.map(a=>'<span>'+safe(a)+'</span>').join('')+'</div></section>':'';const extraFacts=[d.tipo_imovel,d.checkin?'Check-in '+d.checkin:'',d.checkout?'Check-out '+d.checkout:''].filter(Boolean);const extraFactsHtml=extraFacts.length?'<section class="public-description"><h2>Outras informações</h2><p>'+extraFacts.map(safe).join(' · ')+'</p></section>':'';const beds=Array.isArray(p.camas)?p.camas:[];const bedsHtml=beds.length?'<section class="public-description"><h2>Configuração das camas</h2><p>'+beds.map(safe).join('<br>')+'</p></section>':'';const rulesText=[d.regras,d.observacoes].filter(Boolean).join('\n\n');const rulesHtml=rulesText?'<section class="public-description"><h2>Regras e observações</h2><p>'+safe(rulesText).replace(/\n/g,'<br>')+'</p></section>':'';
 const galleryTitle=(otherPhotos.length||videos.length)?'<h2 class="public-gallery-title">Fotos e vídeos do imóvel</h2>':'';
 app.innerHTML='<main class="public-listing"><header class="public-head"><a href="/">≈ BancoImob</a><span>Anúncio de temporada</span></header><section class="public-content">'+heroHtml+amenitiesHtml+extraFactsHtml+bedsHtml+galleryTitle+galleryHtml+'<p class="public-kicker">'+safe(p.bairro||p.cidade||'Litoral Norte')+'</p><h1>'+safe(p.titulo)+'</h1><p class="public-facts">'+facts.map(safe).join(' · ')+'</p>'+(p.descricao?'<section class="public-description"><h2>Sobre o imóvel</h2><p>'+safe(p.descricao).replace(/\n/g,'<br>')+'</p></section>':'')+rulesHtml+'<p class="public-note">Consulte disponibilidade e condições para as datas desejadas.</p></section></main>';
}
if(!ready){setup()}else if(/^\/imovel\/[0-9a-f-]{36}$/i.test(location.pathname)){publicListingPage(location.pathname.split('/').pop())}else{db.auth.onAuthStateChange((event,s)=>{state.user=s?.user||null;if(event==='PASSWORD_RECOVERY'){changePassword();return}if(!state.user)login();else load()});db.auth.getSession().then(({data})=>{state.user=data.session?.user||null;if(state.user)load();else login()}).catch(error=>renderPageError(error))}
