'use strict';
const $ = id => document.getElementById(id);
const data = JSON.parse($('browse-data').textContent);
const goalIds = new Set(data.goals.map(g => g.id));
const states = {unrecorded:'Not recorded',reviewing:'Reviewing evidence',next_step:'Next step chosen',acting:'Following through',paused:'Paused',satisfied:'Satisfied for now'};
const storageKey = data.storage_key || 'fictional-network-goals-v1';
let records = {};
let stored = true;
let unsavedGoals = false;
function el(tag,text,cls) {const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;}
function a(text,href) {const n=el('a',text);n.href=href;return n;}
function validPackage(value) {
  if(!value||value.schema_version!==1||!Array.isArray(value.entries)||value.entries.length>goalIds.size)throw Error('Invalid goal package');
  const next={};
  for(const row of value.entries) {
    if(!row||!goalIds.has(row.goal_id)||Object.hasOwn(next,row.goal_id)||!Object.hasOwn(states,row.status)||typeof row.next_action!=='string'||row.next_action.length>2000||typeof row.updated_at!=='string'||!Number.isFinite(Date.parse(row.updated_at)))throw Error('Invalid goal entry');
    next[row.goal_id]={status:row.status,next_action:row.next_action,updated_at:row.updated_at};
  }
  return next;
}
function packageGoals() {return {schema_version:1,exported_at:new Date().toISOString(),kind:'user_recorded_goal_progress',entries:Object.entries(records).map(([goal_id,row])=>({goal_id,...row}))};}
function showStorage(message) {$('goal-storage').textContent=message;}
function persist() {
  const value=JSON.stringify(packageGoals());
  try {localStorage.setItem(storageKey,value);stored=localStorage.getItem(storageKey)===value;}catch{stored=false;}
  unsavedGoals=!stored;
  showStorage(stored?'Saved locally · download for backup.':'Browser storage is unavailable. Your edits remain in this open page; download a copy before closing.');
}
try {const saved=localStorage.getItem(storageKey);if(saved)records=validPackage(JSON.parse(saved));}catch{stored=false;}
function saveGoal(id) {
  if(!goalIds.has(id))return;
  const status=$('status-'+id).value,next_action=$('next-'+id).value.trim();
  if(!Object.hasOwn(states,status)||next_action.length>2000)return;
  records[id]={status,next_action,updated_at:new Date().toISOString()};
  persist();if(stored)$('next-'+id).value=next_action;updateReceipt(id);updateSummary();
}
function updateReceipt(id) {
  const row=records[id];
  $('goal-status-'+id).textContent=states[row?.status||'unrecorded'];
  $('goal-note-'+id).textContent=row?.next_action||'';
  $('goal-note-'+id).hidden=!row?.next_action;
  $('goal-status-'+id).hidden=!row||row.status==='unrecorded';
  $('goal-note-'+id).title=row?.next_action||'No next step recorded';
  $('saved-'+id).textContent=row?'Your assessment: '+states[row.status]+' · saved '+new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Los_Angeles'}).format(new Date(row.updated_at))+' PT':'No personal progress recorded yet.';
}
function updateSummary() {
  const recorded=Object.values(records).filter(row=>row.status!=='unrecorded'||row.next_action).length;
  const active=Object.values(records).filter(r=>['reviewing','next_step','acting'].includes(r.status)).length,satisfied=Object.values(records).filter(r=>r.status==='satisfied').length;
  $('goal-summary').textContent=recorded ? recorded+' of '+data.goals.length+' goals tracked · '+active+' in progress · '+satisfied+' satisfied' : '';
}
function matchList(links) {
  const list=el('ul');
  for(const link of links) {
    const item=el('li');
    item.append(a(link.label,link.href));
    list.append(item);
  }
  return links.length ? list : el('p','No matching evidence in this sample.','muted');
}
function goalEvidence(goal) {
  const evidence=el('details',undefined,'goal-evidence');
  const count=goal.match_count;
  evidence.append(el('summary', Number.isInteger(count) ? 'Reviewed matches · '+count.toLocaleString() : 'Evidence available'));
  if(goal.coverage)evidence.append(el('p',goal.coverage));
  if(goal.limit)evidence.append(el('p',goal.limit,'muted'));
  for(const section of goal.sections || []) {
    const label=section.label+' · '+section.links.length.toLocaleString();
    if(!section.links.length) {
      evidence.append(el('p',label,'muted'));
      continue;
    }
    const disclosure=el('details');
    disclosure.append(el('summary',label),matchList(section.links));
    evidence.append(disclosure);
  }
  if(goal.links?.length || !goal.sections?.length)evidence.append(matchList(goal.links || []));
  return evidence;
}
function render() {
  const target=$('goals');target.replaceChildren();
  const primary=['life-mate','introductions'];
  const groups=[
    ['People lists',['life-mate','invite','workshops']],
    ['Introductions and follow-ups',['introductions','scientists','resources']],
    ['Staying in touch',['reconnect']],
    ['Open questions',['answers','questions']]
  ];
  const known=new Set(groups.flatMap(([,ids])=>ids));
  groups.push(['Other goals',data.goals.map(g=>g.id).filter(id=>!known.has(id))]);
  for(const [label,ids] of groups){
    const goals=ids.map(id=>data.goals.find(g=>g.id===id)).filter(Boolean);
    if(!goals.length)continue;
    const section=el('section',undefined,'goal-group');
    const heading=el('h2',label);heading.id='group-'+goals[0].id;
    section.setAttribute('aria-labelledby',heading.id);section.append(heading);target.append(section);
    for(const goal of goals)renderGoal(section,goal,primary.includes(goal.id));
  }
  updateSummary();
  globalThis.renderOwnerGoalShortlists?.();
}
function renderGoal(target,goal,first) {
    const card=el(first?'section':'details',undefined,first?'goal-card':'goal-card goal-secondary');card.id=goal.id;
    const heading=el(first?'div':'summary',undefined,'goal-heading'),badge=el('span',undefined,'goal-status');badge.id='goal-status-'+goal.id;
    const title={'life-mate':'Life-mate candidates','introductions':'Recovered introduction drafts'}[goal.id]||goal.title;
    heading.append(el(first?'h3':'span',title),badge);card.append(heading);
    if(first){
      const shortlist=el('div',undefined,'goal-shortlist');shortlist.id='shortlist-'+goal.id;
      shortlist.append(el('p','Open your local Goals page to view this private list.','muted'));card.append(shortlist);
    }
    const preview=el('p',undefined,'goal-note-preview');preview.id='goal-note-'+goal.id;card.append(preview);
    const evidenceDetails=el('details',undefined,'goal-more');evidenceDetails.append(el('summary','Evidence & suggested next step'),el('p',goal.outcome,'goal-outcome'));
    evidenceDetails.append(goalEvidence(goal));
    evidenceDetails.append(el('p','Suggested next step · '+goal.next_step,'goal-next'));card.append(evidenceDetails);
    const edit=el('details',undefined,'goal-edit');edit.append(el('summary','Update my progress'));
    const controls=el('div',undefined,'goal-controls');
    const statusLabel=el('label','Your status'),select=el('select');select.id='status-'+goal.id;
    for(const [key,label] of Object.entries(states)){const option=el('option',label);option.value=key;select.append(option);}select.value=records[goal.id]?.status||'unrecorded';statusLabel.append(select);
    const noteLabel=el('label','Your next step or outcome note'),note=el('textarea');note.id='next-'+goal.id;note.rows=2;note.maxLength=2000;note.value=records[goal.id]?.next_action||'';note.placeholder='A decision, person to review, or next action you choose';noteLabel.append(note);
    const save=el('button','Save my progress');save.type='button';save.addEventListener('click',()=>saveGoal(goal.id));controls.append(statusLabel,noteLabel,save);edit.append(controls);
    const receipt=el('p',undefined,'muted');receipt.id='saved-'+goal.id;receipt.setAttribute('aria-live','polite');edit.append(receipt);card.append(edit);target.append(card);updateReceipt(goal.id);
}
$('download-goals').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(packageGoals(),null,2)+'\n'],{type:'application/json'}),url=URL.createObjectURL(blob),link=a('Download',url);link.download='my-network-personal-goals.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),500);
});
$('load-goals').addEventListener('click',()=>$('goal-file').click());
$('goal-file').addEventListener('change',async event=>{
  const file=event.target.files[0];if(!file)return;
  try {if(file.size>50000)throw Error('Too large');const next=validPackage(JSON.parse(await file.text()));records=next;persist();render();showStorage((stored?'Loaded and saved in this browser.':'Loaded in this page; browser storage is unavailable.')+' Download a copy before closing if needed.');}
  catch{showStorage('That file could not be loaded. Your existing goal notes are unchanged.');}
  finally{event.target.value='';}
});
render();
showStorage(stored?'Personal progress · saved in this browser. Source findings unchanged.':'Saved notes could not be read. Save your changes, then use Download goals to keep a copy.');

globalThis.addEventListener?.('app:before-refresh', event => {
  const edited = data.goals.some(({id}) =>
    $('status-'+id).value !== (records[id]?.status || 'unrecorded') ||
    $('next-'+id).value !== (records[id]?.next_action || '')
  );
  if (edited) {
    event.preventDefault();
    event.detail.message = 'Save your goal edits before refreshing.';
  } else if(unsavedGoals) {
    event.preventDefault();
    event.detail.message = 'These goal notes exist only in this window. Keep it open and save your notes before updating.';
  } else {
    for(const {id} of data.goals)event.detail.preserve?.($('next-'+id));
  }
});
