'use strict';
const $ = id => document.getElementById(id);
const data = JSON.parse($('browse-data').textContent);
const people = new Map(data.people.map(p => [p.person_id,p]));
const state = {q:'',sort:'contact',channel:'',relationship:'all',person:''};
const norm = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
function el(tag,text,className) { const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(className)n.className=className;return n; }
function link(text,href) {const a=el('a',text);a.href=href;return a;}
function route(person=state.person) {const p=new URLSearchParams({q:state.q,sort:state.sort,channel:state.channel});if(state.tag==='vip')p.set('tag','vip');if(state.relationship!=='all')p.set('relationship',state.relationship);if(person)p.set('person',person);return '#'+p;}
function restore() {const p=new URLSearchParams(location.hash.slice(1));state.tag=p.get('tag')==='vip'?'vip':'';state.q=(p.get('q')||'').slice(0,1000);state.sort=['contact','name','findings','latest'].includes(p.get('sort'))?p.get('sort'):'contact';state.channel=data.channels.includes(p.get('channel'))?p.get('channel'):'';state.relationship=['close','weak','unassessed'].includes(p.get('relationship'))?p.get('relationship'):'all';state.person=people.has(p.get('person'))?p.get('person'):'';for(const k of ['q','sort','channel','relationship'])$(k).value=state[k];}
function matchesAssessment(person) {
  if(state.relationship==='all')return true;
  if(state.relationship==='unassessed')return person.person_id!=='self'&&!person.relationship_strength;
  return person.relationship_strength===state.relationship;
}
function shownPeople() {
  const terms=norm(state.q).trim().split(/\s+/).filter(Boolean);
  return data.people.filter(p=>(state.tag!=='vip'||window.MyNetworkVip?.has(p.person_id))&&matchesAssessment(p)&&terms.every(t=>norm(p.name).includes(t))&&(!state.channel||p.channels.includes(state.channel))).sort((a,b)=>state.sort==='contact'?(b.contact_at||'').localeCompare(a.contact_at||'')||a.name.localeCompare(b.name):state.sort==='findings'?b.findings-a.findings||a.name.localeCompare(b.name):state.sort==='latest'?b.latest.localeCompare(a.latest)||a.name.localeCompare(b.name):a.name.localeCompare(b.name));
}
function renderDetail() {
  const detail=$('person-detail'),person=people.get(state.person);detail.replaceChildren();detail.hidden=!person;
  if(!person)return;
  detail.append(link('← Back to the people table',route('')),el('h2',person.name),el('p',person.person_id,'identity'));
  const facts=el('dl',undefined,'facts');
  for(const [name,value] of [['Findings',person.findings.toLocaleString()],['Cited sources',person.sources.toLocaleString()],['Conversations',person.conversations.toLocaleString()],['Latest cited evidence',person.latest||'Unknown']]) {const d=el('div');d.append(el('dt',name),el('dd',value));facts.append(d);}
  detail.append(facts,el('p','These counts cover recorded roles or authorship in the classic findings snapshot. They do not represent the person’s complete history.','muted'));
  if(person.roles.length)detail.append(el('p','Recorded roles · '+person.roles.join(', '),'muted'));
  const links=el('div',undefined,'detail-links');links.append(link('View this person’s findings','Review.html#person='+encodeURIComponent(person.person_id)));
  if(person.profile_href)links.append(link('Read thematic profile',person.profile_href));
  detail.append(links);
}
function render() {
 if(window.MyNetworkVip)window.MyNetworkVip.sync(state.tag);
  const rows=shownPeople(),body=$('people-rows');body.replaceChildren();
  for(const person of rows) {
    const row=el('tr'),name=el('td');name.append(link(person.name,route(person.person_id)));
    const n=el('td',person.findings.toLocaleString(),'num');const sources=el('td',person.sources.toLocaleString(),'num optional-column');
    if(window.MyNetworkVip?.has(person.person_id))name.append(el('small','VIP'));if(person.relationship_strength){
      const assessment=el('small',person.relationship_strength==='close'?'Close tie':'Weak tie');
      assessment.title='Owner assessment'+(person.relationship_as_of?' · '+person.relationship_as_of:'');
      name.append(assessment);
    }
    row.append(name,el('td',person.contact_label||'—'),n,sources,el('td',person.channels.join(' + '),'optional-column'),el('td',person.latest||'Unknown','num'));body.append(row);
  }
  $('count').textContent=rows.length.toLocaleString()+' of '+data.people.length.toLocaleString()+' people';
  $('empty').hidden=Boolean(rows.length);renderDetail();
}
const returnParam=new URLSearchParams(location.search).get('return');
if(returnParam&&/^Review\.html(?:#[^\r\n]*)?$/.test(returnParam)){$('return-review').href=returnParam;$('return-review').hidden=false;}
for(const channel of data.channels){const option=el('option',channel);option.value=channel;$('channel').append(option);}
for(const key of ['q','sort','channel','relationship'])$(key).addEventListener(key==='q'?'input':'change',()=>{state[key]=$(key).value;try{history.replaceState(history.state,'',route());}catch{}render();});
$('clear').addEventListener('click',()=>{state.tag='';state.q='';state.sort='contact';state.channel='';state.relationship='all';for(const k of ['q','sort','channel','relationship'])$(k).value=state[k];try{history.replaceState(history.state,'',route());}catch{}render();$('q').focus();});
window.addEventListener('hashchange',()=>{restore();render();if(state.person){$('person-detail').focus({preventScroll:true});$('person-detail').scrollIntoView({block:'start'});}});
restore();render();

window.addEventListener('my-network-vip-updated',()=>render());
window.addEventListener('my-network-vip-filter',event=>{
 state.tag=event.detail;state.page=1;
 try {history.replaceState(history.state,'',route(''));}catch{}
 render();
});
