'use strict';
const $=id=>document.getElementById(id);
const data=JSON.parse($('browse-data').textContent);
const state={view:'table',folder:'',q:'',sort:'name',network:''};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function el(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}
function link(text,href){const a=el('a',text);a.href=href;return a;}
const networkRecords=data.networks.map(n=>({...n,id:'network:'+n.name,type:'network'}));
const organizer=window.CollectionFolders?.attach({
 records:[...data.datasets,...networkRecords],storageKey:'my-network.demo.collection-folders.v1.'+location.pathname,
 initialPath:r=>r.type==='network'?['Networks']:['Lists',r.category||'Other lists'],
 href:r=>'#'+new URLSearchParams({...state,...(r.type==='network'?{network:r.name,list:''}:{list:r.id})}),
 caption:r=>r.type==='network'?r.datasets+' datasets':r.rows+' listed',
 async preview(r,limit){
   if(r.type==='network'){const matches=data.datasets.filter(d=>d.networks.includes(r.name));return {rows:matches.slice(0,limit).map(d=>({name:d.name,detail:d.rows+' listed'})),total:matches.length,unit:'linked datasets',empty:'No linked datasets are available.'};}
   return {rows:r.members.slice(0,limit).map(m=>({name:m.name,detail:'Exact source identity'})),total:r.members.length};
 },
 onChange(next,edited){Object.assign(state,next);const p=new URLSearchParams(location.hash.slice(1));for(const [k,v] of Object.entries(state))p.set(k,v);try{history.replaceState(history.state,'','#'+p);}catch{}render(!edited);}
});
function route(){const p=new URLSearchParams(state);return '#'+p;}
function restore(){const p=new URLSearchParams(location.hash.slice(1));state.view=p.get('view')==='folders'?'folders':'table';state.folder=p.get('folder')||'';organizer?.restore(state);state.q=(p.get('q')||'').slice(0,1000);state.sort=['name','rows'].includes(p.get('sort'))?p.get('sort'):'name';state.network=data.networks.some(n=>n.name===p.get('network'))?p.get('network'):'';for(const key of ['q','sort','network'])$(key).value=state[key];}
function shownLists(){const terms=norm(state.q).trim().split(/\s+/).filter(Boolean);return data.datasets.filter(d=>(!organizer||organizer.within(d))&&(!state.network||d.networks.includes(state.network))&&terms.every(t=>norm([d.name,d.category,organizer?.pathText(d)||'',...d.networks].join(' ')).includes(t))).sort((a,b)=>state.sort==='rows'?b.rows-a.rows||a.name.localeCompare(b.name):a.name.localeCompare(b.name));}
function render(rebuildDetail=true){
 const rows=shownLists(),body=$('list-rows');body.replaceChildren();
 for(const d of rows){const row=el('tr'),title=el('td',d.name);title.append(el('small',d.category));const lineage=organizer?.lineage(d);if(lineage)title.append(lineage);const scope=el('td');
   if(d.networks.length){for(const [i,name] of d.networks.entries()){if(i)scope.append(document.createTextNode(' · '));scope.append(link(name,'Lists.html#network='+encodeURIComponent(name)));}}else scope.textContent='No network label in this index';
   const view=el('td');if(d.viewer)view.append(link('Browse collection',d.viewer));else view.textContent='Catalog only';
   row.append(title,el('td',d.rows.toLocaleString(),'num'),scope,view);body.append(row);
 }
 $('count').textContent=rows.length.toLocaleString()+' of '+data.datasets.length.toLocaleString()+' extracted datasets';$('empty').hidden=Boolean(rows.length);
 const networks=$('networks');networks.replaceChildren();
 const nrows=networkRecords.filter(n=>(!organizer||organizer.within(n))&&(!state.network||n.name===state.network)&&(!state.q||norm(n.name+' '+(organizer?.pathText(n)||'')).includes(norm(state.q))||rows.some(d=>d.networks.includes(n.name))));
 if(organizer){const nested=state.view==='folders';$('list-rows').closest('[data-catalog-flat]').hidden=nested;$('networks').closest('.table-scroll').hidden=nested;$('network-heading').hidden=nested;organizer.render([...rows,...nrows],state.q.trim());$('empty').hidden=Boolean(rows.length||nrows.length);$('count').textContent=rows.length+' lists · '+nrows.length+' networks';}
 for(const network of nrows){const row=el('tr'),name=el('td');name.append(link(network.name,'Lists.html#network='+encodeURIComponent(network.name)));const lineage=organizer?.lineage(network);if(lineage)name.append(lineage);row.append(name,el('td',network.datasets.toLocaleString(),'num'),el('td',network.observations.toLocaleString(),'num'));networks.append(row);}
 if(!rebuildDetail)return;
 const chosen=new URLSearchParams(location.hash.slice(1)).get('list');
 const dataset=data.datasets.find(d=>d.id===chosen);
 const detail=$('list-detail');detail.replaceChildren();const network=!dataset&&networkRecords.find(n=>n.name===state.network);
 detail.hidden=!dataset&&!network;
 if(network){detail.append(el('h2',network.name),el('p',network.datasets+' linked datasets.'));if(organizer)detail.append(organizer.editor(network),organizer.references(network));}
 if(dataset){
   detail.append(el('h2',dataset.name),el('p','Fictional members in this roster.'));
   const downloads=el('p','Download this roster ');
   for(const ext of ['csv','json']){
     const path='person-profiles/exports/collections/rosters/'+encodeURIComponent(dataset.id)+'.'+ext;
     const a=link(ext.toUpperCase(),path);
     a.download='';a.setAttribute('aria-label','Download '+dataset.name+' as '+ext.toUpperCase());
     if(ext==='json')downloads.append(document.createTextNode(' · '));
     downloads.append(a);
   }
   detail.append(downloads);if(organizer)detail.append(organizer.editor(dataset),organizer.references(dataset));
   const members=el('ul');
   for(const person of dataset.members){
     const item=el('li');item.append(link(person.name,'People.html#person='+encodeURIComponent(person.person_id)),el('small','Exact source identity'));members.append(item);
   }
   detail.append(members);
 }

}
for(const n of data.networks){const option=el('option',n.name);option.value=n.name;$('network').append(option);}
for(const key of ['q','sort','network'])$(key).addEventListener(key==='q'?'input':'change',()=>{state[key]=$(key).value;try{history.replaceState(history.state,'',route());}catch{}render();});
$('clear').addEventListener('click',()=>{state.folder='';organizer?.restore(state);state.q='';state.sort='name';state.network='';for(const k of ['q','sort','network'])$(k).value=state[k];try{history.replaceState(history.state,'',route());}catch{}render();$('q').focus();});
window.addEventListener('hashchange',()=>{restore();render();});restore();render();
