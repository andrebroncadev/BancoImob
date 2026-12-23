(function(){
  'use strict';
  var root=document.querySelector('[data-property-id]');
  if(!root)return;
  var id=root.dataset.propertyId, inboxButton=root.querySelector('[data-inbox-toggle]'),
    inboxPanel=root.querySelector('#public-inbox-panel'), list=root.querySelector('[data-inbox-list]'),
    badge=root.querySelector('[data-unread]'), toast=root.querySelector('.engagement-toast');
  inboxButton.style.cssText='display:inline-flex!important;align-items:center!important;justify-content:flex-start!important;gap:8px!important;width:auto!important;min-width:0!important;min-height:40px!important;padding:8px 12px!important;margin:0!important;border:1px solid #cbd6df!important;border-radius:999px!important;background:#f5f8fa!important;color:#294761!important;font:600 14px/1.2 system-ui,sans-serif!important;text-decoration:none!important;box-shadow:none!important;';
  var inboxIcon=inboxButton.querySelector('svg');if(inboxIcon)inboxIcon.style.cssText='display:block!important;width:19px!important;height:19px!important;flex:0 0 19px!important;';
  if(inboxPanel)inboxPanel.style.cssText='box-sizing:border-box!important;width:min(420px,calc(100vw - 32px))!important;max-width:100%!important;margin-top:8px!important;padding:14px!important;border:1px solid #d6dce3!important;border-radius:14px!important;background:#fffefa!important;color:#17345b!important;box-shadow:0 6px 18px #17345b16!important;';
  var messages=[], toastTimer, notified=new Set(), read=new Set();
  var number=new Intl.NumberFormat('pt-BR');
  function visitor(){try{return localStorage.getItem('bancoimob:visitor-id')||'';}catch(e){return '';}}
  function readKey(){return 'bancoimob:read-notices:'+id;}
  try{read=new Set(JSON.parse(localStorage.getItem(readKey())||'[]'));}catch(e){}
  function closePanels(){
    inboxPanel.hidden=true;inboxButton.setAttribute('aria-expanded','false');
  }
  function toggle(button,panel){
    var open=panel.hidden;closePanels();panel.hidden=!open;button.setAttribute('aria-expanded',String(open));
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
  inboxButton.addEventListener('click',function(){toggle(inboxButton,inboxPanel);if(!inboxPanel.hidden){markRead();renderInbox();loadInbox();}});
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){closePanels();}});
  document.addEventListener('click',function(e){if(!root.contains(e.target))closePanels();});
  loadInbox();
  setInterval(function(){if(document.visibilityState==='visible')loadInbox();},30000);
  document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'){loadInbox();}});
})();
