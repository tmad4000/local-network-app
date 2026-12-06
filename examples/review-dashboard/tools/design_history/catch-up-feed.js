(() => {
'use strict';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text)n.textContent=text;if(cls)n.className=cls;return n;};
const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b;};
const localDate=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
const day=s=>Date.parse(s+'T00:00:00Z')/86400000;
const format=s=>new Intl.DateTimeFormat(undefined,{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'}).format(new Date(s+'T00:00:00Z'));
const key=$('feed').dataset.storageKey, views=['list','matrix','timeline','session'];
const route=()=>views.includes(location.hash.slice(1))?location.hash.slice(1):'list';
let edits={},leads=JSON.parse($('feed-data').textContent),view=route(),editing=null,today=localDate(new Date());
function load(){try{const data=JSON.parse(localStorage.getItem(key)||'{}');if(data&&typeof data==='object'&&!Array.isArray(data))edits=data;}catch{$('notice').textContent='Saved follow-ups could not be read in this browser.';}}
load();
function save(id,changes){
  edits[id]={...edits[id],...changes};
  try{localStorage.setItem(key,JSON.stringify(edits));}catch{$('notice').textContent='Changes are in this tab only. Download a copy before closing.';}
  render();
}
function rows(){
  const existing=leads.map(x=>({...x,...edits[x.id]}));
  for(const [id,x] of Object.entries(edits))if(id.startsWith('mine-'))existing.push({...x,id});
  return existing;
}
function score(x){
  const delta=s=>day(s)-day(today);
  if(x.mode==='deadline'&&x.end){const d=delta(x.end);return {value:Math.max(.08,Math.min(1,.88-d*.055)),focus:d<=7,label:d<0?'Deadline passed · '+format(x.end):d===0?'Due today':'Due '+format(x.end)};}
  if(x.mode==='window'&&x.start&&x.end){const a=delta(x.start),b=delta(x.end);
    const value=a>0?Math.max(.1,.47-a*.018):b<0?Math.min(.95,.72-b*.02):.5+.2*(1-b/Math.max(1,b-a));
    return {value,focus:a<=7,label:(x.suggestedWindow?'Suggested review · ':'')+(b<0?'Past your window · '+format(x.end):a>0?'Window opens '+format(x.start):'In your window · through '+format(x.end))};}
  return {value:.1,focus:x.importance===3||x.nextReview===true,label:x.nextReview?'Suggested for your next catch-up review':'No date set'};
}
function held(x){return x.snooze&&x.snooze>today;}
function card(x){
  const c=el('article',null,'card');c.append(el('span',x.done?'Completed':held(x)?'Review again '+format(x.snooze):score(x).label,'meta'),el('h3',x.title));
  if(x.reason)c.append(el('p',x.reason));if(x.goal)c.append(el('span',x.goal,'meta'));
  if(x.sourceUrl){const a=el('a',x.sourceLabel||'Source');a.href=x.sourceUrl;c.append(a);}
  const acts=el('div',null,'actions');c.append(acts);
  if(x.done||held(x))acts.append(button(x.done?'Reopen':'Review now',()=>save(x.id,{done:false,snooze:''})));
  else {
    acts.append(button('Plan',()=>edit(x)),button('Done',()=>save(x.id,{done:true,snooze:''})));
    const tomorrow=new Date();tomorrow.setDate(tomorrow.getDate()+1);let back=localDate(tomorrow);
    if(x.mode==='deadline'&&x.end<back)back=x.end;
    if(back>today)acts.append(button('Snooze a day',()=>save(x.id,{snooze:back})));
  }
  return c;
}
function column(title,items,empty){const box=el('section',null,'column');box.append(el('h2',title+' · '+items.length));for(const x of items)box.append(card(x));if(!items.length)box.append(el('p',empty,'empty'));return box;}
function render(){
  today=localDate(new Date());$('today').textContent=format(today);
  const all=rows(),active=all.filter(x=>!x.done&&!held(x)).sort((a,b)=>score(b).value-score(a).value||b.importance-a.importance||a.title.localeCompare(b.title));
  const focus=active.filter(x=>score(x).focus),later=active.filter(x=>!score(x).focus);
  for(const [id,name] of [['list','list'],['chart','matrix'],['timeline','timeline'],['session','session']])$(id+'-view').setAttribute('aria-pressed',String(view===name));
  const area=$('active');area.replaceChildren();
  if(view==='matrix'){const box=el('section',null,'chartbox');box.append(el('h2','Priority matrix'),priorityChart(active.map(x=>({row:x,label:x.title,kind:x.mode,caption:score(x).label,late:!!x.end&&x.end<today,urgency:x.mode==='none'?null:score(x).value,importance:(x.importance-1)/2})),item=>edit(item.row)));area.append(box);}
  else if(view==='timeline')area.append(timeline(active));
  else if(view==='session')area.append(session(active));
  else{const cols=el('div',null,'columns');cols.append(column('Today & soon',focus,'Nothing needs review soon.'),column('Can wait',later,'No other follow-ups.'));area.append(cols);}
  const closed=all.filter(x=>x.done||held(x));$('closed').hidden=!closed.length;$('closed-label').textContent='Snoozed and completed · '+closed.length;$('closed-items').replaceChildren(...closed.map(card));
}
function timeline(items){
 const box=el('section',null,'chartbox');box.append(el('h2','Timeline'));
 const dated=items.filter(x=>x.end&&x.mode!=='none').sort((a,b)=>(a.start||a.end).localeCompare(b.start||b.end));
 const left=Math.min(day(today)-3,...dated.map(x=>day(x.start||x.end))),right=Math.max(day(today)+14,...dated.map(x=>day(x.end)));
 const pct=s=>100*(day(s)-left)/(right-left);
 const stamp=n=>format(new Date(n*86400000).toISOString().slice(0,10));
 const axis=el('div',null,'week-scale');axis.append(el('span',stamp(left)),el('span','Today · '+format(today)),el('span',stamp(right)));box.append(axis);
 for(const x of [...dated,...items.filter(x=>!dated.includes(x))]){
   const row=el('div',null,'timeline-row');row.append(button(x.title,()=>edit(x)),el('small',score(x).label,'meta'));
   if(dated.includes(x)){
    const track=el('div',null,'time-band'),mark=el('i'),tick=el('b');mark.style.left='calc('+pct(x.start||x.end)+'% - 2px)';
    if(x.mode==='deadline')mark.className='pin';else mark.style.width=Math.max(1,pct(x.end)-pct(x.start))+'%';
    tick.style.left=pct(today)+'%';track.append(mark,tick);row.append(track);}
   box.append(row);
 }
 if(!items.length)box.append(el('p','Add a follow-up to see it here.','empty'));return box;
}
function session(items){
 const box=el('section',null,'chartbox'),bar=el('div',null,'session-tools');
 const minutes=Number(edits.preferences?.budget)||30,chosen=items.filter(x=>x.queued),used=chosen.reduce((n,x)=>n+(x.minutes||15),0);
 box.append(el('h2','Plan a session'));bar.append(el('span','Time available'));
 for(const n of [15,30,60]){const control=button(n+' min',()=>save('preferences',{budget:n}));control.setAttribute('aria-pressed',String(minutes===n));bar.append(control);}
 box.append(bar,el('p',used+' of '+minutes+' minutes planned'));
 for(const x of [...chosen,...items.filter(x=>!x.queued)]){
   const line=el('div',null,'session-row'),label=el('div');label.append(el('strong',x.title),el('small',(x.minutes||15)+' min','meta'));line.append(label);
   if(x.queued){const controls=el('div',null,'actions');controls.append(button('Done',()=>save(x.id,{done:true,queued:false})),button('Remove',()=>save(x.id,{queued:false})));line.append(controls);}
   else line.append(button('Add to session',()=>save(x.id,{queued:true})));box.append(line);
 }
 return box;
}
function timingFields(){const mode=$('mode').value;$('from-label').hidden=mode!=='window';$('until-label').hidden=mode==='none';$('until-text').textContent=mode==='deadline'?'Due on':'Through';$('from').required=mode==='window';$('until').required=mode!=='none';$('until').min=mode==='window'?$('from').value:'';}
function edit(x){
 const context=$('edit-context');context.replaceChildren();
 if(x?.reason)context.append(el('p',x.reason));
 if(x?.sourceUrl){const a=el('a',x.sourceLabel||'Source');a.href=x.sourceUrl;context.append(a);}
 editing=x?.id||null;$('name').value=x?.title||'';$('minutes').value=x?.minutes||15;$('importance').value=x?.importance||2;$('mode').value=x?.mode||'none';$('from').value=x?.start||today;$('until').value=x?.end||today;timingFields();$('editor').showModal();}
$('mode').onchange=timingFields;$('from').oninput=timingFields;$('cancel').onclick=()=>$('editor').close();$('new').onclick=()=>edit(null);
$('form').onsubmit=e=>{e.preventDefault();const title=$('name').value.trim();if(!title)return;const mode=$('mode').value;
 save(editing||'mine-'+crypto.randomUUID(),{title,importance:Number($('importance').value),minutes:Number($('minutes').value),suggestedWindow:false,mode,start:mode==='window'?$('from').value:'',end:mode!=='none'?$('until').value:'',snooze:''});$('editor').close();};
function exportFeed(type){const data=rows().map(x=>({...x,reviewStatus:x.done?'Completed':held(x)?'Snoozed':score(x).label}));const cols=['id','title','goal','reason','importance','minutes','mode','suggestedWindow','start','end','snooze','reviewStatus','sourceLabel','sourceUrl'];
 const cell=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const output=type==='json'?JSON.stringify({asOf:today,items:data},null,2):[cols,...data.map(x=>cols.map(k=>x[k]))].map(row=>row.map(cell).join(',')).join('\r\n');
 const a=el('a');a.href=URL.createObjectURL(new Blob([output],{type:type==='json'?'application/json':'text/csv'}));a.download='catch-ups-'+today+'.'+type;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
$('csv').onclick=()=>exportFeed('csv');$('json').onclick=()=>exportFeed('json');
$('timeline-view').onclick=()=>{location.hash='timeline';};$('session-view').onclick=()=>{location.hash='session';};
$('chart-view').onclick=()=>{location.hash='matrix';};$('list-view').onclick=()=>{location.hash='list';};addEventListener('hashchange',()=>{view=route();render();});
window.addEventListener('storage',e=>{if(e.key===key){load();render();}});
window.addEventListener('focus',render);setInterval(()=>{if(today!==localDate(new Date()))render();},60000);
render();
const asset=$('feed').dataset.ownerAsset;
if(asset&&location.protocol==='file:'){const s=el('script');s.src=asset;s.onload=()=>{
 const list=window.CATCH_UP_STUDIO_GOALS?.suggestions||[];
 leads=list.map(x=>({...x,importance:x.importance||2,nextReview:x.nextReview===true,mode:x.start&&x.end?'window':'none'}));render();
};s.onerror=()=>{$('notice').textContent='Goal suggestions could not be loaded. Your saved follow-ups are available.';};document.head.append(s);}
})();
