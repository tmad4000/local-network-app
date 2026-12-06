/* One preview per page. Render labels as text and keep navigation to the source separate. */
(() => {
 const panel=document.createElement('section');
 panel.id='project-group-preview';panel.className='group-preview';panel.hidden=true;
 panel.setAttribute('role','dialog');panel.setAttribute('aria-labelledby','project-group-title');
 document.body.append(panel);
 let trigger=null,pinned=false,timeout=null,suppressFocus=false;
 const make=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};
 function close(restore=false){
  clearTimeout(timeout);if(!trigger)return;
  const old=trigger;trigger=null;pinned=false;panel.hidden=true;old.setAttribute('aria-expanded','false');
  if(restore&&old.isConnected){suppressFocus=true;old.focus({preventScroll:true});suppressFocus=false;}
 }
 function position(){
  if(!trigger)return;if(!trigger.isConnected){close();return;}
  const rect=trigger.getBoundingClientRect(),box=panel.getBoundingClientRect(),pad=10;
  const left=Math.max(pad,Math.min(innerWidth-box.width-pad,rect.left));
  const top=innerHeight-rect.bottom>=box.height+pad?rect.bottom+3:
   Math.max(pad,Math.min(innerHeight-box.height-pad,rect.top-box.height-3));
  panel.style.left=left+'px';panel.style.top=top+'px';
 }
 function schedule(){clearTimeout(timeout);timeout=setTimeout(()=>{
  if(!pinned&&!panel.matches(':hover')&&!panel.contains(document.activeElement)&&trigger!==document.activeElement)close();
 },180);}
 function download(format,d){
  const headers=['group_id','group','coverage','captured','first_reviewed_author_date','last_reviewed_author_date','active_records','named_labels','label'];
  const values=[d.group_id,d.group,d.coverage,d.captured,d.first,d.last,d.active_records,d.names.length];
  const csvCell=x=>{let v=String(x??'');if(/^[\s]*[=+@-]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"';};
  const csv=[headers,...(d.names.length?d.names:['']).map(label=>[...values,label])].map(r=>r.map(csvCell).join(',')).join('\r\n')+'\r\n';
  const blob=new Blob([format==='csv'?csv:JSON.stringify(d,null,2)+'\n'],{type:format==='csv'?'text/csv;charset=utf-8':'application/json'});
  const url=URL.createObjectURL(blob),a=make('a');a.href=url;a.download='group-'+d.group_id.replace(/[^\w-]/g,'-')+'.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function show(button,group,records){
  clearTimeout(timeout);if(suppressFocus)return;
  if(trigger===button)return;
  close();trigger=button;button.setAttribute('aria-expanded','true');
  const membership=records.mode==='roster',authors=records.mode==='authors',names=records.names||[];
  const title=make('h3',group.title||'Group conversation');title.id='project-group-title';
  const head=make('div');head.className='group-preview-head';const dismiss=make('button','Close');dismiss.type='button';dismiss.onclick=()=>close(true);head.append(title,dismiss);
  const desc=make('p');
  if(membership)desc.textContent=records.total+' active roster records at the '+records.captured+' archive capture (Pacific). '+names.length+' have a display name. Labels come from the roster or the exact WhatsApp account display name.';
  else if(authors)desc.textContent='A membership list is unavailable. These '+names.length+' display labels appear on authors of reviewed messages'+(records.first&&records.last?' from '+records.first+' to '+records.last:'')+'.';
  else desc.textContent='The available sources do not provide a membership list or named authors for this group.';
  panel.replaceChildren(head,desc);
  if(names.length){const list=make('ul');list.className='group-preview-list';list.tabIndex=0;list.setAttribute('aria-label',membership?'Archived member labels':'Reviewed author labels');for(const name of names)list.append(make('li',name));panel.append(list);}
  const actions=make('div');actions.className='group-preview-actions';const source=make('a','Open source conversation');source.href='Review.html#'+new URLSearchParams({conversation:group.id});actions.append(source);
  if(membership||authors){const exported={group_id:group.id,group:group.title,coverage:membership?'Archived active roster records':'Reviewed author labels only',captured:records.captured||null,first:records.first||null,last:records.last||null,active_records:membership?records.total:null,names};
   for(const [format,label] of [['csv','CSV'],['json','JSON']]){const b=make('button',label);b.type='button';b.setAttribute('aria-label','Download this group as '+label);b.onclick=()=>download(format,exported);actions.append(b);}}
  panel.append(actions);panel.hidden=false;position();
 }
 function origin(group,records){
  const line=make('div');line.className='origin group-origin';
  const button=make('button',group.title||'Group conversation');button.type='button';button.className='group-preview-trigger';button.setAttribute('aria-label',(group.title||'Group conversation')+' group details');button.setAttribute('aria-haspopup','dialog');button.setAttribute('aria-controls',panel.id);button.setAttribute('aria-expanded','false');
  const open=()=>show(button,group,records||{});button.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'&&(!pinned||trigger===button))open();});button.addEventListener('pointerleave',schedule);
  button.addEventListener('focus',()=>{if(!pinned||trigger===button)open();});button.addEventListener('blur',schedule);
  button.addEventListener('click',e=>{if(trigger===button&&pinned){close();return;}open();pinned=true;if(e.detail===0)panel.querySelector('button').focus();});
  const source=make('a','Source');source.href='Review.html#'+new URLSearchParams({conversation:group.id});source.setAttribute('aria-label','Open '+(group.title||'group')+' source conversation');
  line.append(button,source);return line;
 }
 panel.addEventListener('pointerenter',()=>clearTimeout(timeout));panel.addEventListener('pointerleave',schedule);
 panel.addEventListener('focusout',()=>setTimeout(()=>{if(trigger&&!panel.contains(document.activeElement)&&trigger!==document.activeElement)close();},0));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&trigger){e.preventDefault();close(panel.contains(document.activeElement)||trigger===document.activeElement);}});
 document.addEventListener('pointerdown',e=>{if(trigger&&!trigger.contains(e.target)&&!panel.contains(e.target))close();},true);
 addEventListener('resize',position);addEventListener('scroll',position,true);
 window.projectGroupPreview={origin,close};
})();
