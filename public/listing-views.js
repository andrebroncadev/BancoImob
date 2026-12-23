(function(){
  'use strict';
  var root=document.querySelector('[data-listing-views]');
  if(!root)return;
  var demo=root.hasAttribute('data-demo'), id=root.dataset.propertyId;
  var format=new Intl.NumberFormat('pt-BR');
  function inline(el,css){el.style.cssText=css;return el;}
  inline(root,'display:inline-flex!important;align-items:center!important;justify-content:flex-start!important;flex:0 0 auto!important;max-width:100%!important;');
  var eye='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  var trigger=root.querySelector('.views-trigger');
  if(!trigger){root.innerHTML='<button type="button" class="views-trigger" aria-haspopup="dialog">'+eye+'<span class="views-label">Visualizações</span><span class="views-count" hidden></span></button>';trigger=root.querySelector('.views-trigger');}
  var label=trigger.querySelector('.views-label'), count=trigger.querySelector('.views-count');
  if(!label){label=document.createElement('span');label.className='views-label';label.textContent='Visualizações';trigger.append(label);}
  if(!count){count=document.createElement('span');count.className='views-count';count.hidden=true;trigger.append(count);}
  inline(trigger,'display:inline-flex!important;flex-direction:row!important;align-items:center!important;justify-content:center!important;gap:8px!important;width:auto!important;min-width:0!important;max-width:100%!important;min-height:44px!important;height:auto!important;padding:8px 14px!important;margin:0!important;border:1px solid #cbd6df!important;border-radius:999px!important;background:#f5f8fa!important;color:#294761!important;font:600 14px/1.2 system-ui,sans-serif!important;white-space:nowrap!important;box-shadow:none!important;');
  var triggerIcon=trigger.querySelector('svg');if(triggerIcon)inline(triggerIcon,'display:block!important;width:22px!important;height:22px!important;min-width:22px!important;max-width:22px!important;flex:0 0 22px!important;margin:0!important;');
  inline(label,'display:inline!important;flex:0 1 auto!important;margin:0!important;padding:0!important;font:600 14px/1.2 system-ui,sans-serif!important;color:inherit!important;white-space:nowrap!important;');
  inline(count,'display:none!important;flex:0 0 auto!important;margin:0!important;padding:0!important;font:800 14px/1.2 system-ui,sans-serif!important;font-variant-numeric:tabular-nums!important;color:inherit!important;');
  var dialog=document.createElement('dialog');
  dialog.className='views-dialog';
  inline(dialog,'box-sizing:border-box!important;width:min(420px,calc(100vw - 32px))!important;max-width:calc(100vw - 32px)!important;max-height:calc(100dvh - 32px)!important;margin:auto!important;padding:0!important;border:1px solid #d6dfe6!important;border-radius:18px!important;background:#fffefa!important;color:#17345b!important;box-shadow:0 20px 70px #10243838!important;overflow:auto!important;font-family:system-ui,sans-serif!important;');
  dialog.setAttribute('aria-labelledby','views-title');
  dialog.innerHTML='<div class="views-dialog-inner"><header><div><span class="views-kicker">ATIVIDADE DO ANÚNCIO</span><h2 id="views-title">Visualizações</h2></div><button type="button" class="views-close" aria-label="Fechar">×</button></header><div class="views-content" aria-live="polite"></div></div>';
  document.body.append(dialog);
  var inner=dialog.querySelector('.views-dialog-inner'), header=dialog.querySelector('header'), heading=dialog.querySelector('h2'), kicker=dialog.querySelector('.views-kicker');
  inline(inner,'display:block!important;padding:20px!important;background:#fffefa!important;color:#17345b!important;');
  inline(header,'display:flex!important;flex-direction:row!important;align-items:flex-start!important;justify-content:space-between!important;gap:12px!important;margin:0!important;padding:0!important;background:transparent!important;border:0!important;');
  inline(heading,'display:block!important;margin:5px 0 16px!important;padding:0!important;color:#17345b!important;font:700 24px/1.2 system-ui,sans-serif!important;');
  if(kicker)inline(kicker,'display:block!important;margin:0!important;padding:0!important;color:#71879a!important;font:800 10px/1.3 system-ui,sans-serif!important;letter-spacing:.12em!important;');
  var content=dialog.querySelector('.views-content'), close=dialog.querySelector('.views-close');
  inline(content,'display:block!important;width:100%!important;margin:0!important;padding:0!important;color:#17345b!important;');
  inline(close,'display:grid!important;place-items:center!important;flex:0 0 36px!important;width:36px!important;height:36px!important;min-width:36px!important;padding:0!important;border:0!important;border-radius:50%!important;background:#edf2f5!important;color:#294761!important;font:24px/1 system-ui,sans-serif!important;');
  var sample={total:328,today:12,week:64,month:219};
  function setCount(n){
    if(!Number.isSafeInteger(n)||n<0)return;
    count.textContent=format.format(n);count.hidden=false;count.style.cssText='display:inline!important;flex:0 0 auto!important;margin:0!important;padding:0!important;font:800 14px/1.2 system-ui,sans-serif!important;font-variant-numeric:tabular-nums!important;color:inherit!important;';label.textContent='visualizações';
    trigger.setAttribute('aria-label','Visualizações do anúncio, '+format.format(n));
  }
  async function load(detail){
    if(demo)return sample;
    var url='/api/preview?__route=listing-views&imovel_id='+encodeURIComponent(id)+(detail?'&detail=1':'');
    var response=await fetch(url,{cache:'no-store'});
    if(!response.ok)throw Error('indisponível');
    return response.json();
  }
  function render(data){
    setCount(data.total);
    var rows=[['Hoje',data.today],['Esta semana',data.week],['Este mês',data.month]];
    content.replaceChildren();
    var total=document.createElement('div');
    total.className='views-total';
    inline(total,'display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;width:100%!important;margin:0!important;padding:14px 16px!important;border:0!important;border-radius:12px!important;background:#edf3f7!important;color:#17345b!important;');
    var caption=document.createElement('span'), value=document.createElement('strong');
    caption.textContent='Total registrado';value.textContent=format.format(data.total);
    inline(caption,'display:block!important;margin:0!important;color:#4e6577!important;font:500 13px/1.3 system-ui,sans-serif!important;');
    inline(value,'display:block!important;margin:0!important;color:#17345b!important;font:750 30px/1.1 system-ui,sans-serif!important;font-variant-numeric:tabular-nums!important;');
    total.append(caption,value);content.append(total);
    var list=document.createElement('dl');list.className='views-periods';
    inline(list,'display:grid!important;grid-template-columns:1fr!important;gap:0!important;margin:12px 0!important;padding:0!important;');
    rows.forEach(function(row){
      var item=document.createElement('div'), term=document.createElement('dt'), number=document.createElement('dd');
      term.textContent=row[0];number.textContent=format.format(row[1]);
      inline(item,'display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;gap:12px!important;margin:0!important;padding:11px 2px!important;border-bottom:1px solid #e0e6ea!important;color:#17345b!important;font:14px/1.35 system-ui,sans-serif!important;');
      inline(term,'display:block!important;margin:0!important;color:#4e6577!important;font:14px/1.35 system-ui,sans-serif!important;');
      inline(number,'display:block!important;margin:0!important;color:#17345b!important;font:700 15px/1.35 system-ui,sans-serif!important;font-variant-numeric:tabular-nums!important;');
      item.append(term,number);list.append(item);
    });
    content.append(list);
    var note=document.createElement('p');note.className='views-note';
    note.textContent=demo?'Dados ilustrativos desta demonstração.':'Cada abertura registrada conta como uma visualização. A mesma pessoa pode acessar mais de uma vez.';
    inline(note,'display:block!important;margin:14px 0 0!important;padding:0!important;color:#4e6577!important;font:13px/1.5 system-ui,sans-serif!important;');
    content.append(note);
  }
  async function details(){
    content.textContent='Carregando visualizações…';inline(content,'display:block!important;width:100%!important;margin:0!important;padding:0!important;color:#4e6577!important;font:14px/1.5 system-ui,sans-serif!important;');
    try{render(await load(true));}
    catch(e){
      content.replaceChildren();
      var p=document.createElement('p'), retry=document.createElement('button');
      p.textContent='Não foi possível carregar as visualizações.';
      inline(p,'display:block!important;margin:0 0 14px!important;padding:12px 0!important;color:#4e6577!important;font:14px/1.5 system-ui,sans-serif!important;');
      retry.type='button';retry.className='views-retry';retry.textContent='Tentar novamente';
      inline(retry,'display:inline-flex!important;align-items:center!important;justify-content:center!important;min-height:44px!important;padding:10px 16px!important;border:1px solid #294761!important;border-radius:999px!important;background:#294761!important;color:#fff!important;font:650 14px/1.2 system-ui,sans-serif!important;cursor:pointer!important;');
      retry.addEventListener('click',details);content.append(p,retry);
    }
  }
  trigger.addEventListener('click',function(){dialog.showModal();details();});
  close.addEventListener('click',function(){dialog.close();});
  dialog.addEventListener('click',function(e){
    if(e.target!==dialog)return;
    var r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  dialog.addEventListener('close',function(){trigger.focus({preventScroll:true});});
  load(false).then(function(data){setCount(data.total);}).catch(function(){});
})();
