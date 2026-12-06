'use strict';
const $=id=>document.getElementById(id);
const data=JSON.parse($('browse-data').textContent);
const state={q:'',sort:'name',network:''};
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function el(tag,text,className){const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n;}
function link(text,href){const a=el('a',text);a.href=href;return a;}
function route(){const p=new URLSearchParams(state);return '#'+p;}
function restore(){const p=new URLSearchParams(location.hash.slice(1));state.q=(p.get('q')||'').slice(0,1000);state.sort=['name','rows'].includes(p.get('sort'))?p.get('sort'):'name';state.network=data.networks.some(n=>n.name===p.get('network'))?p.get('network'):'';for(const key of ['q','sort','network'])$(key).value=state[key];}
function shownLists(){const terms=norm(state.q).trim().split(/\s+/).filter(Boolean);return data.datasets.filter(d=>(!state.network||d.networks.includes(state.network))&&terms.every(t=>norm([d.name,d.category,...d.networks].join(' ')).includes(t))).sort((a,b)=>state.sort==='rows'?b.rows-a.rows||a.name.localeCompare(b.name):a.name.localeCompare(b.name));}
function render(){
 const rows=shownLists(),body=$('list-rows');body.replaceChildren();
 for(const d of rows){const row=el('tr'),title=el('td',d.name);title.append(el('small',d.category));const scope=el('td');
   if(d.networks.length){for(const [i,name] of d.networks.entries()){if(i)scope.append(document.createTextNode(' · '));scope.append(link(name,'Lists.html#network='+encodeURIComponent(name)));}}else scope.textContent='No network label in this index';
   const view=el('td');if(d.viewer)view.append(link('Browse collection',d.viewer));else view.textContent='Catalog only';
   row.append(title,el('td',d.rows.toLocaleString(),'num'),scope,view);body.append(row);
 }
 $('count').textContent=rows.length.toLocaleString()+' of '+data.datasets.length.toLocaleString()+' extracted datasets';$('empty').hidden=Boolean(rows.length);
 const networks=$('networks');networks.replaceChildren();
 for(const network of data.networks.filter(n=>(!state.network||n.name===state.network)&&(!state.q||norm(n.name).includes(norm(state.q))||rows.some(d=>d.networks.includes(n.name))))){const row=el('tr'),name=el('td');name.append(link(network.name,'Lists.html#network='+encodeURIComponent(network.name)));row.append(name,el('td',network.datasets.toLocaleString(),'num'),el('td',network.observations.toLocaleString(),'num'));networks.append(row);}
 const chosen=new URLSearchParams(location.hash.slice(1)).get('list');
 const dataset=data.datasets.find(d=>d.id===chosen);
 const detail=$('list-detail');detail.replaceChildren();detail.hidden=!dataset;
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
   detail.append(downloads);
   const members=el('ul');
   for(const person of dataset.members){
     const item=el('li');item.append(link(person.name,'People.html#person='+encodeURIComponent(person.person_id)),el('small','Exact source identity'));members.append(item);
   }
   detail.append(members);
 }

}
for(const n of data.networks){const option=el('option',n.name);option.value=n.name;$('network').append(option);}
for(const key of ['q','sort','network'])$(key).addEventListener(key==='q'?'input':'change',()=>{state[key]=$(key).value;try{history.replaceState(history.state,'',route());}catch{}render();});
$('clear').addEventListener('click',()=>{state.q='';state.sort='name';state.network='';for(const k of ['q','sort','network'])$(k).value=state[k];try{history.replaceState(history.state,'',route());}catch{}render();$('q').focus();});
window.addEventListener('hashchange',()=>{restore();render();});restore();render();
