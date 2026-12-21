(function(){
  'use strict';
  var root=document.querySelector('[data-listing-views]');
  if(!root)return;
  var demo=root.hasAttribute('data-demo'), id=root.dataset.propertyId;
  var format=new Intl.NumberFormat('pt-BR');
  var eye='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
  root.innerHTML='<button type="button" class="views-trigger" aria-haspopup="dialog">'+eye+'<span class="views-label">Visualizações</span><span class="views-count" hidden></span></button>';
  var trigger=root.querySelector('button'), label=root.querySelector('.views-label'), count=root.querySelector('.views-count');
  var dialog=document.createElement('dialog');
  dialog.className='views-dialog';
  dialog.setAttribute('aria-labelledby','views-title');
  dialog.innerHTML='<div class="views-dialog-inner"><header><div><span class="views-kicker">ATIVIDADE DO ANÚNCIO</span><h2 id="views-title">Visualizações</h2></div><button type="button" class="views-close" aria-label="Fechar">×</button></header><div class="views-content" aria-live="polite"></div></div>';
  document.body.append(dialog);
  var content=dialog.querySelector('.views-content'), close=dialog.querySelector('.views-close');
  var sample={total:328,today:12,week:64,month:219};
  function setCount(n){
    if(!Number.isSafeInteger(n)||n<0)return;
    count.textContent=format.format(n);count.hidden=false;label.textContent='visualizações';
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
    var caption=document.createElement('span'), value=document.createElement('strong');
    caption.textContent='Total registrado';value.textContent=format.format(data.total);
    total.append(caption,value);content.append(total);
    var list=document.createElement('dl');list.className='views-periods';
    rows.forEach(function(row){
      var item=document.createElement('div'), term=document.createElement('dt'), number=document.createElement('dd');
      term.textContent=row[0];number.textContent=format.format(row[1]);
      item.append(term,number);list.append(item);
    });
    content.append(list);
    var note=document.createElement('p');note.className='views-note';
    note.textContent=demo?'Dados ilustrativos desta demonstração.':'Cada abertura registrada conta como uma visualização. A mesma pessoa pode acessar mais de uma vez.';
    content.append(note);
  }
  async function details(){
    content.textContent='Carregando visualizações…';
    try{render(await load(true));}
    catch(e){
      content.replaceChildren();
      var p=document.createElement('p'), retry=document.createElement('button');
      p.textContent='Não foi possível carregar as visualizações.';
      retry.type='button';retry.className='views-retry';retry.textContent='Tentar novamente';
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
