import { randomUUID } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const validId = value => UUID.test(String(value || ''));
const headers = key => ({ apikey:key, Authorization:'Bearer ' + key });
const reply = (res, code, data) => { res.setHeader('Cache-Control','no-store'); return res.status(code).json(data); };
function config() {
  return {base:(process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').replace(/\/+$/,''),
    secret:process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || ''};
}
function bodyOf(req) {
  if (typeof req.body !== 'string') return req.body || {};
  try { return JSON.parse(req.body); } catch { return {}; }
}
export async function countListingViews(cfg, id, since) {
  const q = new URLSearchParams({imovel_id:'eq.'+id,event_type:'eq.pageview',select:'id'});
  if (since) q.set('created_at','gte.'+since.toISOString());
  const r = await fetch(cfg.base+'/rest/v1/mare_anuncio_eventos?'+q, {
    method:'HEAD', headers:{...headers(cfg.secret),Prefer:'count=exact'}
  });
  if (!r.ok) throw new Error('Não foi possível consultar os acessos.');
  const n = Number((r.headers.get('content-range') || '').split('/')[1]);
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Contagem indisponível.');
  return n;
}
// Períodos de calendário no fuso de São Paulo.
export function listingViewPeriods(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone:'America/Sao_Paulo', year:'numeric', month:'2-digit', day:'2-digit'
  }).formatToParts(now).map(p => [p.type,p.value]));
  const date = new Date(Date.UTC(+parts.year,+parts.month-1,+parts.day));
  const weekday = date.getUTCDay();
  const midnight = d => new Date(d.getTime() + 3*3600000);
  return {
    today:midnight(date),
    week:midnight(new Date(date.getTime()-((weekday+6)%7)*86400000)),
    month:midnight(new Date(Date.UTC(+parts.year,+parts.month-1,1)))
  };
}

export async function listingViews(req,res) {
  if (req.method !== 'GET') return reply(res,405,{error:'Método não permitido.'});
  const id=String(req.query?.imovel_id || '');
  if (!validId(id)) return reply(res,400,{error:'Imóvel inválido.'});
  const cfg=config();
  if (!cfg.base || !cfg.secret) return reply(res,503,{error:'Visualizações indisponíveis.'});
  try {
    if (req.query?.detail === '1') {
      const periods=listingViewPeriods();
      const [total,today,week,month]=await Promise.all(
        [null,periods.today,periods.week,periods.month].map(s=>countListingViews(cfg,id,s))
      );
      return reply(res,200,{total,today,week,month});
    }
    return reply(res,200,{total:await countListingViews(cfg,id,null)});
  } catch { return reply(res,503,{error:'Visualizações indisponíveis.'}); }
}

export async function publicEngagement(req,res,route) {
  const cfg=config();
  if (!cfg.base || !cfg.secret) return reply(res,503,{error:'Serviço indisponível.'});
  try {
    if (route==='visitor-inbox' && req.method==='POST') {
      const {imovel_id:id,visitor_id:visitor}=bodyOf(req);
      if (!validId(id) || !validId(visitor)) return reply(res,400,{error:'Identificação inválida.'});
      const q=new URLSearchParams({select:'id,detalhe,created_at',imovel_id:'eq.'+id,
        visitor_id:'eq.'+visitor,event_type:'eq.broker_message',order:'created_at.desc',limit:'30'});
      const r=await fetch(cfg.base+'/rest/v1/mare_anuncio_eventos?'+q,{headers:headers(cfg.secret)});
      if (!r.ok) throw new Error('Avisos indisponíveis.');
      const rows=await r.json();
      const messages=rows.flatMap(row=>{
        try { const d=JSON.parse(row.detalhe); return typeof d.body==='string' ? [{id:row.id,body:d.body,created_at:row.created_at}] : []; }
        catch { return []; }
      });
      return reply(res,200,{messages});
    }
    return reply(res,405,{error:'Método não permitido.'});
  } catch { return reply(res,503,{error:'Não foi possível carregar os dados agora.'}); }
}

// Executado dentro da sessão de corretor já validada pelo painel.
export async function brokerMessage(req,res,cfg) {
  const body=bodyOf(req);
  const id=String(body.imovel_id || '');
  const visitors=[...new Set((Array.isArray(body.visitor_ids)?body.visitor_ids:[]).filter(validId))].slice(0,10);
  if (!validId(id) || !visitors.length) return reply(res,400,{error:'Selecione um visitante e um imóvel.'});
  try {
    const q=new URLSearchParams({select:'visitor_id,event_type,created_at',imovel_id:'eq.'+id,
      visitor_id:'in.('+visitors.join(',')+')',event_type:'in.(pageview,like_click,dislike_click,reaction_remove)',
      order:'created_at.desc',limit:'2000'});
    const r=await fetch(cfg.base+'/rest/v1/mare_anuncio_eventos?'+q,{headers:headers(cfg.secret)});
    if (!r.ok) throw new Error('Não foi possível consultar a atividade.');
    const events=await r.json();
    const eligible=new Set(events.filter(e=>e.event_type==='pageview'||e.event_type==='like_click').map(e=>e.visitor_id));
    if (!eligible.size) return reply(res,404,{error:'Não há acesso registrado deste visitante ao imóvel.'});
    const total=await countListingViews(cfg,id,null);
    if (body.mode==='context') {
      const previousQuery=new URLSearchParams({select:'detalhe',imovel_id:'eq.'+id,event_type:'eq.broker_message',order:'created_at.desc',limit:'1'});
      const previous=await fetch(cfg.base+'/rest/v1/mare_anuncio_eventos?'+previousQuery,{headers:headers(cfg.secret)});
      let external=0;
      if (previous.ok) {
        const [row]=await previous.json();
        try { const n=JSON.parse(row?.detalhe || '{}').external_count; if(Number.isSafeInteger(n) && n>=0) external=n; } catch {}
      }
      return reply(res,200,{total,recipients:eligible.size,external_count:external});
    }
    if (body.mode!=='send') return reply(res,400,{error:'Ação inválida.'});
    const external=Number(body.external_count);
    if (!Number.isSafeInteger(external) || external<0 || external>1000000000)
      return reply(res,400,{error:'Informe um número inteiro a partir de zero.'});
    const note=String(body.note || '').trim().slice(0,400);
    const titleResponse=await fetch(cfg.base+'/rest/v1/mare_imoveis?'+new URLSearchParams({id:'eq.'+id,select:'titulo',limit:'1'}),{headers:headers(cfg.secret)});
    if (!titleResponse.ok) throw new Error('Imóvel indisponível.');
    const [home]=await titleResponse.json();
    if (!home) return reply(res,404,{error:'Imóvel não encontrado.'});
    const latestReaction=new Map();
    for (const event of events) {
      if (['like_click','dislike_click','reaction_remove'].includes(event.event_type) && !latestReaction.has(event.visitor_id))
        latestReaction.set(event.visitor_id,event.event_type);
    }
    const rows=[...eligible].map(visitor=>{
      const liked=latestReaction.get(visitor)==='like_click';
      const message='Sobre o anúncio '+String(home.titulo || 'do imóvel')+(liked?' que você curtiu':'')+
        ': registramos '+total+' acesso(s) no BancoImob'+
        (external ? ' e o corretor informou '+external+' visita(s) em outros canais. Soma informada: '+(total+external)+' (pode haver repetição entre canais)' : '')+
        '. Ainda tem interesse nas datas?'+(note?' '+note:'');
      return {imovel_id:id,visitor_id:visitor,session_id:randomUUID(),
        event_type:'broker_message',detalhe:JSON.stringify({body:message,external_count:external,total_at_send:total})};
    });
    const saved=await fetch(cfg.base+'/rest/v1/mare_anuncio_eventos',{method:'POST',
      headers:{...headers(cfg.secret),'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify(rows)});
    if (!saved.ok) throw new Error('Não foi possível enviar o aviso.');
    return reply(res,200,{ok:true,recipients:rows.length,total,external_count:external});
  } catch (error) { return reply(res,503,{error:error.message || 'Não foi possível enviar o aviso.'}); }
}
