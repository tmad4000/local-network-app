(() => {
  const $=id=>document.getElementById(id), data=JSON.parse($('data').textContent);
  const key='local-network:'+data.workspace, sections=['All findings','Their asks','For them','Open Gestalts','Knowledge'];
  const states=['Open Gestalt','In progress','Done','Deferred','Knowledge','Archived'];
  let person='', section=sections[0], limit=40, edits={}, ready=false, server=false;
  function node(tag,text,cls){const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;}
  function button(label,fn,cls){const b=node('button',label,cls);b.type='button';b.onclick=fn;return b;}
  function stored(k){try{return localStorage.getItem(k);}catch{return null;}}
  function restore(){const q=new URLSearchParams(location.hash.slice(1));person=q.get('person')||'';section=sections.includes(q.get('section'))?q.get('section'):sections[0];}
  function go(name,tab){location.hash=new URLSearchParams({person:name,section:tab});}
  function status(r){return edits[r.id]?.status || r.status || (['knowledge','resource'].includes(r.kind.toLowerCase())?'Knowledge':'');}
  function matches(r){
    const s=status(r),active=s==='Open Gestalt'||s==='In progress';
    if(person && !r.people.includes(person))return false;
    if(r.brief&&!$('brief').checked&&!active)return false;
    const d=new Date(), today=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
    if(!$('past').checked && (r.coordination&&!active||r.through&&r.through<today))return false;
    if(section==='Open Gestalts' && !active)return false;
    if(section==='Knowledge' && s!=='Knowledge')return false;
    if(section==='Their asks' && (s==='Knowledge'||r.kind.toLowerCase()!=='ask'||!r.asked_by||person&&r.asked_by!==person))return false;
    if(section==='For them' && (s==='Knowledge'||(!r.asked_of&&!r.assigned_to)||person&&![r.asked_of,r.assigned_to].includes(person)))return false;
    const text=[r.title,r.context,r.source,r.handle,...r.resources.map(link=>link.title+' '+link.url),...r.people,...r.tags.map(t=>['todo','to-do'].includes(t)?'#todo #to-do':'#'+t)].join(' ').toLowerCase();
    return $('search').value.toLowerCase().trim().split(/\s+/).every(t=>text.includes(t));
  }
  function source(r){
    $('panel-title').textContent=r.title;const panel=$('context');panel.replaceChildren();
    for(const [label,value] of [['Status',status(r)],['Asked by',r.asked_by],['Asked of',r.asked_of],['Assigned to',r.assigned_to],['Contact',r.handle],['Through',r.through]])if(value)panel.append(node('p',label+' · '+value));
    if(r.context)panel.append(node('p','From the conversation · '+r.context));
    for(const e of r.evidence)panel.append(node('p',e.text,e.cited?'cited':''));
    const a=node('a','Open full conversation');a.href=data.sources.find(s=>s.name===r.source).url;panel.append(a);
    $('panel').showModal();
  }
  async function save(r,value,feedback,select){
    const prev=edits[r.id]?.revision||0;
    select.disabled=true;
    try{
      if(server){
        const response=await fetch('/status',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:r.id,status:value,revision:prev})});
        if(response.status===409){await load();throw Error('Changed in another tab. Review the current value and try again.');}
        if(!response.ok)throw Error('Could not save this status.');edits[r.id]=await response.json();
      }else{
        const latest=JSON.parse(stored(key)||'{}');
        latest[r.id]={status:value,revision:prev+1};localStorage.setItem(key,JSON.stringify(latest));edits=latest;
      }
      render();
    }catch(e){select.value=edits[r.id]?.status||'';feedback.textContent=e.message;select.disabled=false;}
  }
  function card(r){
    const article=node('article',null,'entry');article.append(node('h3',r.title));
    if(r.context&&r.context.trim().toLowerCase()!==r.title.trim().toLowerCase())article.append(node('p','From the conversation · '+r.context,'context'));
    for(const resource of r.resources){
      const a=node('a',resource.title===r.title?resource.url:resource.title);
      a.href=resource.url;a.target='_blank';a.rel='noopener noreferrer';article.append(a);
    }
    if(r.handle)article.append(node('p',r.handle,'context'));
    const meta=node('div',null,'meta');meta.append(node('span',[r.kind,r.assigned_to?'Assigned to '+r.assigned_to:'',r.asked_by&&r.asked_of?r.asked_by+' → '+r.asked_of:'',r.tags.map(t=>'#'+t).join(' '),r.through?'Through '+r.through:''].filter(Boolean).join(' · ')));
    const select=node('select');select.setAttribute('aria-label','Status of '+r.title);
    for(const s of ['',...states]){const o=node('option',s||('Source status · '+(r.status||'Unreviewed')));o.value=s;select.append(o);}
    select.value=edits[r.id]?.status||'';select.disabled=!ready;
    const feedback=node('span');feedback.setAttribute('role','status');select.onchange=()=>save(r,select.value,feedback,select);
    meta.append(select,button('View source',()=>source(r),'link'),feedback);article.append(meta);return article;
  }
  let displayedProfile;
  function renderBrief(){
    const host=$('profile-overview');
    const current=section===sections[0] && !$('search').value.trim() ? person : '';
    if(displayedProfile===current)return;
    displayedProfile=current;
    host.replaceChildren();host.hidden=true;
    if(!current)return;
    const records=data.items.filter(row=>row.profile_person===current);
    const contact=data.latest_contacts?.[current];
    if(!records.length&&!contact)return;
    function fact(row,tag='li'){
      const line=node(tag);
      line.append(node('span',row.title));
      if(row.observed_on)line.append(node('small','Reported '+row.observed_on));
      line.append(button('View source',()=>source(row),'link'));
      return line;
    }
    const career=records.filter(row=>row.brief_rank).sort((a,b)=>a.brief_rank-b.brief_rank||a.id.localeCompare(b.id)).slice(0,3);
    const personal=records.filter(row=>row.profile_kind==='Personal update'&&row.observed_on).sort((a,b)=>b.observed_on.localeCompare(a.observed_on)||a.id.localeCompare(b.id))[0];
    const context=records.filter(row=>!['Personal update','Professional detail'].includes(row.profile_kind));
    if(career.length)host.append(fact(career[0],'p'));
    if(contact){
      const date=new Intl.DateTimeFormat(undefined,{dateStyle:'medium'}).format(new Date(contact.sent_at));
      const line=node('p','Latest found · '+date+' · ');
      const link=node('a',contact.channel);
      link.href=contact.url;
      line.append(link);
      if(contact.direction)line.append(contact.direction==='in'?' · They wrote':' · You wrote');
      if(contact.excerpt)line.append(node('span','“'+contact.excerpt+'”','latest-contact-preview'));
      host.append(line);
    }
    host.hidden=false;
    if(!records.length)return;
    if(personal||context.length){
      host.append(node('h2','Conversation brief'));
      for(const [label,rows] of [['Personal',personal?[personal]:[]],...context.map(row=>[row.profile_kind,[row]])]){
        if(!rows.length)continue;
        const list=node('ul');
        for(const row of rows)list.append(fact(row));
        host.append(node('h3',label),list);
      }
    }
    const details=node('details'),all=node('ul');
    details.append(node('summary','All professional and personal details'));
    for(const row of records)all.append(fact(row));
    details.append(all);host.append(details);host.hidden=false;
  }
  function render(){
    renderBrief();
    const names=[...new Set(data.items.flatMap(r=>r.people))].sort((a,b)=>(data.latest_contacts?.[b]?.sent_at||'').localeCompare(data.latest_contacts?.[a]?.sent_at||'')||a.localeCompare(b));
    $('people').replaceChildren();for(const n of ['',...names]){const b=button(n||'Everyone',()=>go(n,sections[0]));b.setAttribute('aria-current',String(n===person));$('people').append(b);}
    $('title').textContent=person||'All findings';document.title=[person,section,'My Network'].filter(Boolean).join(' · ');
    $('sections').replaceChildren();for(const s of sections){const b=button(s,()=>go(person,s));b.setAttribute('aria-current',String(s===section));$('sections').append(b);}
    const visible=data.items.filter(matches);$('count').textContent=visible.length+' '+(visible.length===1?'entry':'entries');
    $('items').replaceChildren(...visible.slice(0,limit).map(card));if(visible.length>limit)$('items').append(button('Show more',()=>{limit+=40;render();}));
    $('sources').replaceChildren();
    for(const s of data.sources.filter(s=>s.name.toLowerCase().includes($('search').value.trim().toLowerCase()))){
      const li=node('li'),a=node('a',s.name);a.href=s.url;li.append(a);$('sources').append(li);
    }
  }
  function sidebar(open){$('directory').hidden=!open;document.querySelector('.layout').classList.toggle('compact',!open);$('toggle').textContent=open?'Hide people list':'Show people list';$('toggle').setAttribute('aria-expanded',String(open));}
  $('toggle').onclick=()=>{const open=$('directory').hidden;sidebar(open);try{localStorage.setItem(key+':sidebar',String(open));}catch{}};
  $('scope').textContent={ordinary:'My Network',dating:'Dating CRM',all:'Including confidential'}[data.view];
  $('close').onclick=()=>$('panel').close();
  for(const id of ['search','past','brief'])$(id).oninput=()=>{limit=40;render();};
  addEventListener('hashchange',()=>{restore();limit=40;render();});
  async function load(){
    if(location.protocol.startsWith('http') && document.querySelector('meta[name="local-status"]')){
      server=true;const res=await fetch('/status',{cache:'no-store'});if(!res.ok)throw Error();edits=await res.json();
    }else{try{edits=JSON.parse(stored(key)||'{}');}catch{edits={};}}
    ready=true;
  }
  addEventListener('storage',()=>load().then(render));addEventListener('focus',()=>load().then(render).catch(()=>{}));
  restore();sidebar(stored(key+':sidebar')!=='false');render();load().then(render).catch(()=>{$('count').textContent+=' · Saved statuses unavailable';});
})();
