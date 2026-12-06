// All local views share the private store document, including on file URLs.
(() => {
  const host=document.querySelector('[data-vip-store]');
  if(!host)return;
  function unavailable(){
    if(!host.hidden || new URLSearchParams(location.hash.slice(1)).get('tag')!=='vip')return;
    const note=document.createElement('p');
    note.textContent='The VIP list is available in the configured owner copy.';
    host.after(note);
  }
  if(location.protocol!=='file:'){unavailable();return;}
  let selected=new Set(),ready=false;
  const nonce=crypto.randomUUID();
  const frame=document.createElement('iframe');
  frame.hidden=true;frame.title='Owner VIP selections';
  frame.src=host.dataset.vipStore+'#'+nonce;
  function choose(id,on){
    if(ready)frame.contentWindow.postMessage({channel:'vip-choice',nonce,id,selected:on},'*');
  }
  const filter=host.querySelector('[data-vip-filter]');
  const indexed=filter ? JSON.parse(document.getElementById('browse-data').textContent).people : [];
  const results=host.querySelector('[data-vip-results]');
  function search(){
    if(!results)return;
    results.replaceChildren();
    const query=host.querySelector('[data-vip-query]').value.trim().toLocaleLowerCase();
    if(!query)return;
    const matches=indexed.filter(p=>p.person_id!=='self'&&p.name.toLocaleLowerCase().includes(query)).slice(0,12);
    if(!matches.length)results.textContent='No matching people.';
    for(const person of matches){
      const item=document.createElement('li'),button=document.createElement('button');
      const on=selected.has(person.person_id);
      item.append(document.createTextNode(person.name+' · '));
      if(matches.some(p=>p!==person&&p.name===person.name))item.append(document.createTextNode(person.person_id+' · '));
      button.type='button';button.textContent=on?'Remove VIP':'Add VIP';
      button.setAttribute('aria-label',button.textContent+' · '+person.name);
      button.addEventListener('click',()=>choose(person.person_id,!on));
      item.append(button);results.append(item);
    }
  }
  const sync=tag=>{
    if(!filter)return;
    filter.value=tag==='vip'?'vip':'';
    host.querySelector('[data-vip-downloads]').hidden=tag!=='vip';
  };
  window.MyNetworkVip={has:id=>ready && selected.has(id),choose,sync};
  filter?.addEventListener('change',()=>window.dispatchEvent(new CustomEvent('my-network-vip-filter',{detail:filter.value})));
  host.querySelector('[data-vip-query]')?.addEventListener('input',search);
  // Export the complete tagged list, independent of the other table filters.
  function download(format){
    const rows=indexed.filter(p=>selected.has(p.person_id)).map(p=>({person_id:p.person_id,name:p.name,tag:'VIP'})).sort((a,b)=>a.name.localeCompare(b.name)||a.person_id.localeCompare(b.person_id));
    const columns=['person_id','name','tag'];
    const csvCell=value=>'"'+(/^[\s]*[=+@-]|^[\t\r\n]/.test(value)?"'":"")+value.replaceAll('"','""')+'"';
    const content=format==='json'?JSON.stringify({list:'VIP',records:rows},null,2):'\ufeff'+[columns,...rows.map(p=>columns.map(c=>p[c]))].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
    const href=URL.createObjectURL(new Blob([content],{type:format==='json'?'application/json':'text/csv;charset=utf-8'}));
    const link=document.createElement('a');link.href=href;link.download='my-vip-list.'+format;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(href),2000);
  }
  host.querySelectorAll('[data-vip-format]').forEach(button=>button.addEventListener('click',()=>download(button.dataset.vipFormat)));
  function update(){
    const toggle=host.querySelector('[data-vip-toggle]');
    if(toggle){
      const active=selected.has(host.dataset.vipPerson);
      toggle.setAttribute('aria-pressed',String(active));
      toggle.textContent=active?'Remove VIP tag':'Add VIP tag';
      host.querySelector('[data-vip-state]').textContent=active?'VIP':'No VIP tag';
    }
    search();
    window.dispatchEvent(new Event('my-network-vip-updated'));
  }
  host.querySelector('[data-vip-toggle]')?.addEventListener('click',()=>choose(host.dataset.vipPerson,!selected.has(host.dataset.vipPerson)));
  addEventListener('message',event=>{
    const m=event.data;
    if(event.source!==frame.contentWindow || event.origin!=='null' || !m || m.channel!=='vip-store' || m.nonce!==nonce || !Array.isArray(m.ids))return;
    selected=new Set(m.ids);ready=!m.error;host.hidden=false;
    const note=host.querySelector('[data-vip-notice]');if(note)note.textContent=m.error||'';
    const toggle=host.querySelector('[data-vip-toggle]');if(toggle)toggle.disabled=!ready;
    update();
  });
  document.body.append(frame);
  setTimeout(unavailable,3000);
})();
