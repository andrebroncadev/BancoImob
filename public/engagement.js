(function(){
  'use strict';
  var root=document.querySelector('[data-property-id]');
  if(!root)return;
  var id=root.dataset.propertyId, statsButton=root.querySelector('[data-stats-toggle]'),
    inboxButton=root.querySelector('[data-inbox-toggle]'), statsPanel=root.querySelector('#public-stats-panel'),
    inboxPanel=root.querySelector('#public-inbox-panel'), list=root.querySelector('[data-inbox-list]'),
    badge=root.querySelector('[data-unread]'), toast=root.querySelector('.engagement-toast');
  var stats=null, messages=[], toastTimer, notified=new Set(), read=new Set();
  var number=new Intl.NumberFormat('pt-BR');
  function visitor(){try{return localStorage.getItem('bancoimob:visitor-id')||'';}catch(e){return '';}}
  function readKey(){return 'bancoimob:read-notices:'+id;}
  try{read=new Set(JSON.parse(localStorage.getItem(readKey())||'[]'));}catch(e){}
  function closePanels(){
    if(statsPanel.open)statsPanel.close();inboxPanel.hidden=true;
    statsButton.setAttribute('aria-expanded','false');inboxButton.setAttribute('aria-expanded','false');
  }
  function toggle(button,panel){
    var open=panel.hidden;closePanels();panel.hidden=!open;button.setAttribute('aria-expanded',String(open));
  }
  function renderStats(){
    if(!stats)return;
    root.querySelector('[data-total-views]').textContent=number.format(stats.total);
    var dl=root.querySelector('[data-stats-list]');dl.replaceChildren();
    [['Última hora','hour'],['Hoje','today'],['Esta semana','week'],['Este mês','month']].forEach(function(pair){
      var row=document.createElement('div'), dt=document.createElement('dt'), dd=document.createElement('dd');
      dt.textContent=pair[0];dd.textContent=number.format(stats[pair[1]]);row.append(dt,dd);dl.append(row);
    });
  }
  async function loadStats(){
    try{
      var r=await fetch('/api/preview?__route=public-stats&imovel_id='+encodeURIComponent(id),{cache:'no-store'});
      if(!r.ok)throw Error();stats=await r.json();renderStats();
    }catch(e){
      if(!stats){root.querySelector('[data-total-views]').textContent='';statsButton.textContent='Acessos indisponíveis';statsButton.removeAttribute('href');statsButton.setAttribute('aria-disabled','true');}
    }
  }
  function markRead(){
    messages.forEach(function(m){read.add(m.id);});
    try{localStorage.setItem(readKey(),JSON.stringify(Array.from(read)));}catch(e){}
    updateBadge();
  }
  function updateBadge(){
    var n=messages.filter(function(m){return !read.has(m.id);}).length;
    badge.textContent=number.format(n);badge.hidden=!n;
  }
  function renderInbox(){
    list.replaceChildren();
    if(!messages.length){var p=document.createElement('p');p.textContent='Nenhum aviso para este anúncio.';list.append(p);return;}
    messages.forEach(function(m){
      var item=document.createElement('div'), text=document.createElement('p'), time=document.createElement('small');
      item.className='engagement-message';text.textContent=m.body;
      time.textContent=new Date(m.created_at).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
      item.append(text,time);list.append(item);
    });
  }
  function showNotice(message){
    toast.textContent='Novo aviso do corretor. '+message.body;toast.hidden=false;
    clearTimeout(toastTimer);toastTimer=setTimeout(function(){toast.hidden=true;},7000);
  }
  async function loadInbox(){
    var vid=visitor();if(!vid)return;
    try{
      var r=await fetch('/api/preview?__route=visitor-inbox',{method:'POST',
        headers:{'Content-Type':'application/json'},body:JSON.stringify({imovel_id:id,visitor_id:vid})});
      if(!r.ok)return;
      var data=await r.json(), incoming=Array.isArray(data.messages)?data.messages:[];
      var fresh=incoming.find(function(m){return !read.has(m.id)&&!notified.has(m.id);});
      if(fresh&&inboxPanel.hidden){showNotice(fresh);notified.add(fresh.id);}
      messages=incoming;renderInbox();updateBadge();if(!inboxPanel.hidden)markRead();
    }catch(e){}
  }
  statsButton.addEventListener('click',function(e){
    e.preventDefault();if(statsButton.getAttribute('aria-disabled')==='true')return;
    closePanels();statsPanel.showModal();statsButton.setAttribute('aria-expanded','true');loadStats();
  });
  statsPanel.querySelector('[data-stats-close]').addEventListener('click',function(){statsPanel.close();});
  statsPanel.addEventListener('close',function(){statsButton.setAttribute('aria-expanded','false');});
  statsPanel.addEventListener('click',function(e){
    if(e.target!==statsPanel)return;
    var r=statsPanel.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)statsPanel.close();
  });
  inboxButton.addEventListener('click',function(){toggle(inboxButton,inboxPanel);if(!inboxPanel.hidden){markRead();renderInbox();loadInbox();}});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'&&!statsPanel.open){closePanels();}});
  document.addEventListener('click',function(e){if(!root.contains(e.target))closePanels();});
  loadStats();loadInbox();
  setInterval(function(){if(document.visibilityState==='visible')loadInbox();},30000);
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'){loadInbox();loadStats();}});
})();
