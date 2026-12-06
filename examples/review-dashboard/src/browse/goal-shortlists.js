(() => {
  let data, started = false;
  const element = (tag, text) => { const node = document.createElement(tag); if(text)node.textContent=text;return node; };
  const key = 'my-network-owner-shortlist-v1';
  let choices = {added:[],removed:[]};
  const link = (title, url) => {
    const a = element('a',title); a.href=url; return a;
  };
  function save(update) {
    try { localStorage.setItem(key,JSON.stringify(update));choices=update; render(); }
    catch { document.getElementById('shortlist-notice').textContent='This browser could not save your change.'; }
  }
  function button(title,action) {
    const b=element('button',title);b.type='button';b.addEventListener('click',action);return b;
  }
  function add(name) {
    name=name.trim().slice(0,120);if(!name)return;
    const current=[...data.nominations,...choices.added].find(n=>n.name.toLocaleLowerCase()===name.toLocaleLowerCase());
    if(current){save({...choices,removed:choices.removed.filter(id=>id!==current.id)});return;}
    const today=new Date(), date=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
    save({...choices,added:[...choices.added,{id:crypto.randomUUID(),name,date,source:'Your selection'}]});
  }
  function detail(title) {
    const d=element('details');d.append(element('summary',title));return d;
  }
  function life(target) {
    target.replaceChildren();
    const selected=[...data.nominations,...choices.added].filter(n=>!choices.removed.includes(n.id));
    if(!selected.length)target.append(element('p','No current nominations.'));
    const list=element('ul');list.className='shortlist-items';
    for(const n of selected){
      const item=element('li');item.append(element('strong',n.name),element('small',n.source+' · '+n.date));
      if(n.note)item.append(element('p',n.note));
      if(n.evidence){const evidence=detail('Nomination source');evidence.append(element('p',n.evidence));item.append(evidence);}
      list.append(item);
    }
    target.append(list);
    const edit=detail('Edit shortlist');
    const form=element('form'),label=element('label','Name'),input=element('input');
    input.maxLength=120;input.required=true;label.append(input);form.append(label);
    const submit=element('button','Add person');submit.type='submit';form.append(submit);
    form.onsubmit=e=>{e.preventDefault();add(input.value);};edit.append(form);
    for(const n of selected)edit.append(button('Remove '+n.name,()=>save({...choices,removed:[...choices.removed,n.id]})));
    target.append(edit);
    const status=element('p');status.id='shortlist-notice';status.setAttribute('role','status');target.append(status);
    if(data.historical.length){
      const older=detail('Earlier leads ('+data.historical.length+')');
      older.append(element('p','Historical conversations. Current interest and availability are unverified.'));
      const list=element('ul');list.className='shortlist-items';
      for(const r of data.historical){
        const li=element('li');li.append(element('strong',r.name),link('Reviewed exchange · '+r.date,r.url));
        list.append(li);
      }
      older.append(list);target.append(older);
    }
  }
  function draftRow(r) {
    const li=element('li');li.append(element('strong',r.title),element('small',r.source+' · '+r.date+' · '+r.status));
    if(r.note)li.append(element('p',r.note));
    const d=detail('Read draft');const body=element('p',r.body.trim());body.className='draft-text';d.append(body,link('Open original in Gmail',r.source_url));
    if(r.outcome_url)d.append(document.createTextNode(' · '),link('View outcome in Gmail',r.outcome_url));li.append(d);return li;
  }
  function drafts(target) {
    target.replaceChildren();
    const pending=data.drafts.filter(r=>r.status!=='Introduction confirmed');
    const list=element('ul');list.className='shortlist-items';for(const r of pending)list.append(draftRow(r));target.append(list);
    if(!pending.length)target.append(element('p','No verified drafts awaiting an outcome.'));
    const completed=data.drafts.filter(r=>r.status==='Introduction confirmed');
    if(completed.length){
      const d=detail('Confirmed introductions ('+completed.length+')'),l=element('ul');l.className='shortlist-items';
      for(const r of completed)l.append(draftRow(r));d.append(l);target.append(d);
    }
  }
  function download(type) {
    const nominees=[...data.nominations,...choices.added].filter(n=>!choices.removed.includes(n.id));
    const payload={version:1,exported_at:new Date().toISOString(),nominations:nominees,historical_leads:data.historical,drafts:data.drafts};
    let text=JSON.stringify(payload,null,2)+'\n',mime='application/json';
    if(type==='csv'){
      const columns=['list','name','date','status','source','context','text','original_url','outcome_url'];
      const rows=[
        ...nominees.map(n=>['Nominations',n.name,n.date,'Nominated',n.source,n.note,n.evidence,'','']),
        ...data.historical.map(r=>['Earlier leads',r.name,r.date,'Historical lead','WhatsApp','','',r.url,'']),
        ...data.drafts.map(r=>['Introduction drafts',r.title,r.date,r.status,r.source,r.note,r.body,r.source_url,r.outcome_url])
      ];
      const field=value=>{let cell=String(value??'');if(/^\s*[=+@-]/.test(cell))cell="'"+cell;return '"'+cell.replaceAll('"','""')+'"';};
      text=[columns,...rows].map(row=>row.map(field).join(',')).join('\r\n')+'\r\n';mime='text/csv;charset=utf-8';
    }
    const url=URL.createObjectURL(new Blob([text],{type:mime})),a=element('a');
    a.href=url;a.download='my-private-goal-shortlists.'+type;document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function exportsFor(grid){
    if(document.getElementById('private-shortlist-exports'))return;
    const section=detail('Download private shortlists');section.id='private-shortlist-exports';section.className='goal-backup';
    section.append(button('Download CSV',()=>download('csv')),button('Download JSON',()=>download('json')));
    grid.after(section);
  }
  function render(){
    const grid=document.getElementById('goals'),lifeList=document.getElementById('shortlist-life-mate'),draftList=document.getElementById('shortlist-introductions');
    if(!grid||!lifeList||!draftList)return;
    if(data){life(lifeList);drafts(draftList);exportsFor(grid);return;}
    if(started||location.protocol!=='file:'||!grid.dataset.ownerSource)return;
    started=true;
    try {const prior=JSON.parse(localStorage.getItem(key));if(prior && Array.isArray(prior.added) && Array.isArray(prior.removed))choices=prior;}catch{}
    document.addEventListener('my-network-owner-goals',e=>{data=e.detail;render();},{once:true});
    const script=document.createElement('script');script.src=grid.dataset.ownerSource;document.head.append(script);
  }
  window.renderOwnerGoalShortlists=render;
})();
