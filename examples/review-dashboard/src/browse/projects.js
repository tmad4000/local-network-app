'use strict';
const $=id=>document.getElementById(id),data=JSON.parse($('browse-data').textContent);
const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const initialView=data.rows.some(r=>r.type!=='knowledge')?'catalog':'knowledge';
const people=new Map(data.rows.flatMap(r=>r.people.map(p=>[p.id,p.name])));
let descriptions=false;try{descriptions=localStorage.getItem('network-project-descriptions-v1')==='true';}catch{}
for(const row of data.rows)for(const relation of row.relations){if(relation.left==='self')people.set('self',relation.left_label);if(relation.right==='self')people.set('self',relation.right_label);}
const state={q:'',view:initialView,person:'',type:'',workflow:'',subtype:'',sort:'name',size:50,page:1};
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
const link=(text,href)=>{const a=el('a',text);a.href=href;return a;};
const findingURL=id=>'Review.html#'+new URLSearchParams({search:id});
const workLabels={unknown:'Unknown',not_acknowledged:'Not acknowledged',acknowledged:'Acknowledged',in_progress:'In progress',done:'Done'};
const subtypeLabels={technical:'Technical',gathering:'Gathering',other:'Other',unknown:'Unknown'};
const storagePrefix='network-project-owner-work-v1:';
const ownerEnabled=data.owner_tracking===true && location.protocol==='file:';
function tracked(row){
 if(!ownerEnabled)return null;
 try{const value=JSON.parse(localStorage.getItem(storagePrefix+row.id));return value && Object.hasOwn(workLabels,value.value) && typeof value.as_of==='string' && typeof value.responsible==='string' && typeof value.scope==='string' ? value:null;}catch{return null;}
}
function workValue(row){return tracked(row)?.value||row.workflow?.value||'unknown';}
function renderWork(row,cell,details){
 const owner=tracked(row),work=row.workflow||{value:'unknown'},fact=row.status;
 cell.append(el('strong',workLabels[workValue(row)]));
 if(owner)cell.append(el('small','My tracking · '+day(owner.as_of)),el('small',owner.responsible));
 else if(work.responsible)cell.append(el('small',work.responsible+' · '+day(work.as_of)));
 if(owner?.scope||work.scope)cell.append(el('small',owner?.scope||work.scope));
 details.append(el('p','Recorded description · '+fact.value.replace(/_/g,' ')+' · '+day(fact.as_of)));
 for(const [name,facet] of [['Work evidence',row.workflow],['Subtype',row.subtype],['Idea type',row.idea_kind]]){
  if(!facet?.basis)continue;
  const p=el('p',name+' · '+(facet===row.workflow?workLabels[facet.value]+' · '+facet.responsible+' · ':'')+facet.basis+' '+day(facet.as_of)+' ');
  for(const id of facet.finding_ids||[]){p.append(link('View cited finding',findingURL(id)),el('span',' '));}p.append(el('small',(facet.source_ids||[]).join(' · ')));details.append(p);
 }
 if(!ownerEnabled)return;
 const wrapper=el('label','My tracking '),select=el('select');select.setAttribute('aria-label','My work status for '+row.label);
 for(const [value,label] of [['','Use source status'],...Object.entries(workLabels)]){const option=el('option',label);option.value=value;select.append(option);}select.value=owner?.value||'';
 const party=el('input'),scope=el('input');party.type=scope.type='text';party.maxLength=120;scope.maxLength=240;
 party.value=owner?.responsible||work.responsible||'';scope.value=owner?.scope||work.scope||'';
 const partyLabel=el('label','Responsible party '),scopeLabel=el('label','Action ');partyLabel.append(party);scopeLabel.append(scope);
 const save=el('button','Save my status');save.type='button';const feedback=el('small');feedback.setAttribute('role','status');save.addEventListener('click',()=>{
  if(select.value&&select.value!=='unknown'&&(!party.value.trim()||!scope.value.trim())){feedback.textContent='Enter the responsible party and action for this status.';(!party.value.trim()?party:scope).focus();return;}
  try{if(select.value)localStorage.setItem(storagePrefix+row.id,JSON.stringify({value:select.value,as_of:new Date().toISOString(),responsible:party.value.trim(),scope:scope.value.trim()}));else localStorage.removeItem(storagePrefix+row.id);}
  catch{feedback.textContent='This browser could not save your change.';return;}
  render();const result=document.querySelector('[data-record="'+CSS.escape(row.id)+'"]');if(result){const d=result.querySelector('details');d.open=true;const edit=d.querySelector('.work-editor');edit.open=true;edit.querySelector('select').focus();}else{$('workflow').focus();}
 });wrapper.append(select);const editor=el('details');editor.className='work-editor';for(const input of [select,party,scope])input.addEventListener('input',()=>editor.setAttribute('data-unsaved','true'));editor.append(el('summary','Edit my tracking'),wrapper,partyLabel,scopeLabel,save,feedback,el('small','Saved in this browser. Published downloads use the source status.'));details.append(editor);

}
function ownerRecords(){return data.rows.filter(row=>row.type!=='knowledge'&&tracked(row)).map(row=>({id:row.id,label:row.label,owner_workflow:tracked(row).value,owner_as_of:tracked(row).as_of,responsible:tracked(row).responsible,action:tracked(row).scope,source_workflow:row.workflow?.value||'unknown'}));}
function downloadTracking(format){
 const rows=ownerRecords(),columns=['id','label','owner_workflow','owner_as_of','responsible','action','source_workflow'];
 const quote=value=>{let text=String(value??'');if(/^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(text))text="'"+text;return '"'+text.replace(/"/g,'""')+'"';};
 const text=format==='json'?JSON.stringify({scope:'My saved project statuses in this browser',rows},null,2):[columns,...rows.map(row=>columns.map(key=>row[key]))].map(row=>row.map(quote).join(',')).join('\r\n')+'\r\n';
 const url=URL.createObjectURL(new Blob([text],{type:format==='json'?'application/json':'text/csv;charset=utf-8'}));const a=link('Download',url);a.download='my-project-work-statuses.'+format;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function route(){return '#'+new URLSearchParams(state);}
function profileURL(id){return 'wiki/'+encodeURIComponent(id)+'.html?return='+encodeURIComponent('Projects.html'+route());}
const searchIndex=new Map(data.rows.map(r=>[r.id,norm([r.label,r.summary,r.status.value,...r.people.map(p=>p.name),...(r.origins||[]).map(o=>o.title),...r.relations.map(e=>e.left_label+' '+e.type+' '+e.right_label)].join(' '))]));
function restore(){
 const p=new URLSearchParams(location.hash.slice(1));state.q=(p.get('q')||'').slice(0,1000);state.person=people.has(p.get('person'))?p.get('person'):'';state.view=['catalog','knowledge'].includes(p.get('view'))?p.get('view'):initialView;state.type=['project','idea','project_idea','open_problem'].includes(p.get('type'))?p.get('type'):'';state.workflow=Object.hasOwn(workLabels,p.get('workflow'))?p.get('workflow'):'';state.subtype=Object.hasOwn(subtypeLabels,p.get('subtype'))?p.get('subtype'):'';state.sort=['name','latest','sources'].includes(p.get('sort'))?p.get('sort'):'name';state.size=[25,50,100].includes(Number(p.get('size')))?Number(p.get('size')):50;state.page=Math.max(1,Math.floor(Number(p.get('page'))||1));sync();
}
function sync(){for(const k of ['q','view','person','type','workflow','subtype','sort','size'])$(k).value=String(state[k]);for(const k of ['type','workflow','subtype'])$(k).disabled=state.view==='knowledge';}
function filtered(){const terms=norm(state.q).trim().split(/\s+/).filter(Boolean);return data.rows.filter(r=>(state.view==='knowledge'?r.type==='knowledge':r.type!=='knowledge')&&(!state.person||r.people.some(p=>p.id===state.person)||r.relations.some(e=>e.left===state.person||e.right===state.person))&&(state.view==='knowledge'||((!state.type||r.type===state.type||(state.type==='project_idea'&&r.idea_kind?.value==='project_idea'))&&(!state.workflow||workValue(r)===state.workflow)&&(!state.subtype||(r.type!=='open_problem'&&(r.subtype?.value||'unknown')===state.subtype))))&&terms.every(t=>searchIndex.get(r.id).includes(t))).sort((a,b)=>(state.sort==='latest'?b.latest.localeCompare(a.latest):state.sort==='sources'?b.source_count-a.source_count:0)||a.label.localeCompare(b.label)||a.id.localeCompare(b.id));}
function windowFor(total,page,size){const pages=Math.max(1,Math.ceil(total/size));page=Math.min(pages,Math.max(1,Number.isFinite(page)?Math.floor(page):1));return {page,pages,start:(page-1)*size,end:Math.min(page*size,total)};}
function paginate(target,total){
 target.replaceChildren();const w=windowFor(total,state.page,state.size);target.hidden=w.pages===1;if(target.hidden)return;
 target.append(el('span',`${w.start+1}–${w.end} of ${total}`));
 const button=(label,page,disabled)=>{const b=el('button',label);b.type='button';b.disabled=!!disabled;if(label===String(w.page))b.setAttribute('aria-current','page');b.addEventListener('click',()=>{state.page=page;location.hash=route();});target.append(b);};
 button('First',1,w.page===1);button('Previous',w.page-1,w.page===1);const pages=new Set([1,w.pages]);for(let n=Math.max(1,w.page-2);n<=Math.min(w.pages,w.page+2);n++)pages.add(n);let previous=0;for(const page of [...pages].sort((a,b)=>a-b)){if(previous&&page>previous+1)target.append(el('span','…'));button(String(page),page);previous=page;}button('Next',w.page+1,w.page===w.pages);button('Last',w.pages,w.page===w.pages);
}
function day(value){return value?value.slice(0,10):'Date unknown';}
function render(){
 window.projectGroupPreview?.close();
 const all=filtered(),w=windowFor(all.length,state.page,state.size);state.page=w.page;$('rows').replaceChildren();
 for(const row of all.slice(w.start,w.end)){
  const tr=el('tr');tr.setAttribute('data-record',row.id);const title=el('td');title.append(row.type==='knowledge'?link(row.label,findingURL(row.id)):el('strong',row.label));
  if(descriptions&&row.summary){const text=el('p',row.summary);text.className='record-summary';title.append(text);}
  const details=el('details'),summary=el('summary',row.source_count+' source'+(row.source_count===1?'':'s')+(row.relations.length?' · relationships':''));details.append(summary);if(!descriptions&&row.summary){const text=el('p',row.summary);text.className='record-summary';details.append(text);}const list=el('ul');for(const f of row.findings){const li=el('li');li.append(link(f.title,findingURL(f.id)));list.append(li);}if(row.catalog_snapshot){for(const sid of row.source_ids)list.append(el('li',sid));details.append(el('p','Source locators in the official catalog.'));}details.append(list);
  if(row.relations.length){const list=el('ul');for(const r of row.relations){const li=el('li');li.append(people.has(r.left)?link(r.left_label,profileURL(r.left)):el('span',r.left_label),el('span',' → '+r.type.replace(/_/g,' ')+' → '),people.has(r.right)?link(r.right_label,profileURL(r.right)):el('span',r.right_label),el('span',' · '+r.source_count+' source records'));list.append(li);}details.append(list);}title.append(details);
  const status=el('td');status.className='record-status';if(row.type!=='knowledge')renderWork(row,status,details);else status.append(el('span',row.status.value.toLowerCase()==='unknown'?'Status unknown':row.status.value.replace(/_/g,' ')),el('small',row.type==='knowledge'?'Finding status · '+day(row.status.as_of):'As of '+day(row.status.as_of)));
  const personCell=el('td');personCell.className='person-links';
  if(row.people.length){personCell.append(link(row.people[0].name,profileURL(row.people[0].id)));if(row.people.length>1){const more=el('details');more.append(el('summary','+'+(row.people.length-1)+' people'));for(const p of row.people.slice(1)){const line=el('div');line.append(link(p.name,profileURL(p.id)));more.append(line);}personCell.append(more);}}
  const origins=row.origins||[];
  for(const origin of origins){if(origin.kind==='group'&&window.projectGroupPreview){personCell.append(window.projectGroupPreview.origin(origin,data.group_previews?.[origin.id]));continue;}if(!row.people.length||descriptions){const label='From '+(origin.kind==='group'?'group conversation':origin.kind==='direct'?'direct conversation':'conversation')+': '+(origin.title||'name not recorded');const source=link(label,'Review.html#'+new URLSearchParams({conversation:origin.id}));source.className='origin';personCell.append(source);}}
  if(!row.people.length&&!origins.length)personCell.append(el('span','Origin not recorded'));
  const coverage=el('td');coverage.append(el('span',row.source_count+' sources · '+row.finding_ids.length+' findings'));if(descriptions)coverage.append(el('small','Latest: '+day(row.latest)));
  const kind=el('td',row.type==='knowledge'?'Knowledge finding':row.type==='project'?'Project':row.type==='open_problem'?'Open problem':row.idea_kind?.value==='project_idea'?'Project idea':'Idea');if(row.subtype?.value&&row.subtype.value!=='unknown')kind.append(el('small',subtypeLabels[row.subtype.value]));
  tr.append(title,kind,status,personCell,coverage);$('rows').append(tr);
 }
 $('owner-downloads').hidden=!ownerEnabled||!data.rows.some(row=>row.type!=='knowledge'&&tracked(row));
 $('status-column').textContent=state.view==='knowledge'?'Finding status':'Work status';
 $('count').textContent=all.length+' matching '+(state.view==='knowledge'?'knowledge findings':'catalog records')+(all.length?' · Showing '+(w.start+1)+'–'+w.end:'');$('caption').textContent=state.view==='knowledge'?'Published knowledge findings — not canonical project or idea entities. Status applies to each finding.':'Work status applies to the named action and date. Open evidence for the recorded description.';$('empty').hidden=all.length>0;for(const id of ['pager-top','pager-bottom'])paginate($(id),all.length);
}
for(const [id,name] of [...people].sort((a,b)=>a[1].localeCompare(b[1]))){const option=el('option',name);option.value=id;$('person').append(option);}
for(const key of ['q','view','person','type','workflow','subtype','sort','size'])$(key).addEventListener(key==='q'?'input':'change',()=>{state[key]=key==='size'?Number($(key).value):$(key).value;state.page=1;sync();render();try{history.replaceState(null,'',route());}catch{}});
$('clear').addEventListener('click',()=>{Object.assign(state,{q:'',view:initialView,person:'',type:'',workflow:'',subtype:'',sort:'name',size:50,page:1});sync();render();try{history.replaceState(null,'',route());}catch{}$('q').focus();});
$('descriptions').checked=descriptions;$('descriptions').addEventListener('change',()=>{descriptions=$('descriptions').checked;try{localStorage.setItem('network-project-descriptions-v1',String(descriptions));}catch{}render();});
for(const format of ['csv','json'])$('work-'+format)?.addEventListener('click',()=>downloadTracking(format));
window.addEventListener('app:before-refresh',event=>{if(document.querySelector('.work-editor[data-unsaved]')){event.preventDefault();event.detail.message='Save your project tracking change before refreshing.';}});
window.addEventListener('storage',event=>{if((event.key===null||event.key.startsWith(storagePrefix))&&!document.querySelector('.work-editor[data-unsaved]'))render();});
window.addEventListener('hashchange',()=>{restore();render();});restore();render();
