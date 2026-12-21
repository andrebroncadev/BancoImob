export function openBrokerMessage({homeId, visitorIds, title, token, onSuccess}) {
  const dialog=document.createElement('dialog');
  dialog.className='broker-message-dialog';
  dialog.innerHTML=`<form>
    <h2>Enviar aviso ao locatário</h2><p data-message-home></p>
    <p data-message-count>Consultando acessos…</p>
    <label>Visitas informadas em outros canais
      <input name="external" type="number" min="0" max="1000000000" step="1" value="0" required>
    </label>
    <p class="field-help">Use a quantidade registrada em outros canais, como Temporada Livre. Pode ser zero.</p>
    <p data-message-sum></p>
    <label>Mensagem adicional (opcional)<textarea name="note" maxlength="400" rows="3" placeholder="Ex.: Posso ajudar com as datas?"></textarea></label>
    <p class="field-help">O aviso aparece no anúncio para este visitante quando ele estiver com a página aberta ou voltar a ela.</p>
    <p role="status" data-message-status></p>
    <div class="broker-message-actions"><button type="button" class="btn secondary" data-cancel>Cancelar</button>
    <button class="btn primary" type="submit" disabled>Enviar aviso</button></div>
  </form>`;
  document.body.append(dialog);
  dialog.querySelector('[data-message-home]').textContent=title;
  const form=dialog.querySelector('form'), input=form.elements.external, submit=form.querySelector('[type=submit]'),
    status=form.querySelector('[data-message-status]'), sum=form.querySelector('[data-message-sum]');
  let total=null;
  const update=()=>{if(total!==null)sum.textContent='Soma informada: '+new Intl.NumberFormat('pt-BR').format(total+Number(input.value||0))+' (pode incluir a mesma pessoa em canais diferentes).';};
  async function request(mode) {
    const r=await fetch('/api/owner-profile?action=broker-message',{method:'POST',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},
      body:JSON.stringify({mode,imovel_id:homeId,visitor_ids:visitorIds,
        external_count:Number(input.value),note:form.elements.note.value})});
    const data=await r.json();if(!r.ok)throw Error(data.error||'Não foi possível enviar o aviso.');return data;
  }
  form.querySelector('[data-cancel]').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});
  input.addEventListener('input',update);
  form.onsubmit=async e=>{
    e.preventDefault();if(total===null||!form.reportValidity())return;
    submit.disabled=true;status.textContent='Enviando…';
    try{await request('send');dialog.close();onSuccess?.();}
    catch(error){status.textContent=error.message;submit.disabled=false;}
  };
  dialog.showModal();
  request('context').then(data=>{
    total=data.total;input.value=String(data.external_count || 0);form.querySelector('[data-message-count]').textContent='Acessos medidos no BancoImob: '+new Intl.NumberFormat('pt-BR').format(total);
    update();submit.disabled=false;
  }).catch(error=>{form.querySelector('[data-message-count]').textContent=error.message;});
}
