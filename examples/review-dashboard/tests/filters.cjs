// Run against the fictional fixture shipped with this repository.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const path=require('path');const root=path.join(__dirname,'..'); const source = fs.readFileSync(path.join(root,'src/viewer.template.html'), 'utf8');
const data = JSON.parse(fs.readFileSync(path.join(root,'sample/network.json'), 'utf8'));
const state = {kinds:'',category:'all',person:'',conversation:'',chatType:'',provider:'',search:'',dateFrom:'',dateTo:'',reviewState:'',channel:'',sort:'desc'};
const context = {data,state,Intl,Map,Set,console,maps:{people:new Map(data.people.map(p=>[p.person_id,p])),sources:new Map(data.sources.map(p=>[p.source_id,p])),conversations:new Map(data.conversations.map(p=>[p.conversation_id,p]))}};
vm.createContext(context);
function section(start,end){return source.slice(source.indexOf(start),source.indexOf(end));}
vm.runInContext(section('function categoryMatches(', 'function fillConversations(')+section('function normalizeSearch(', 'function renderProfile(')+section('function matchingPeople(', 'function fillPeople('),context);
const run = code => vm.runInContext(code,context);
assert.equal(run('visibleFindings().length'),data.items.length);
for (const kinds of [['resource'], ['knowledge'], ['task'], ['resource','knowledge']]) {
  state.kinds=kinds.join(',');
  const expected=data.items.filter(row=>kinds.includes(row.kind)).map(row=>row.canonical_id).sort();
  assert(expected.length>0);
  assert.deepEqual(Array.from(run('visibleFindings()'),row=>row.canonical_id).sort(),expected);
}
state.kinds='';
const asks = data.items.filter(row => row.kind === 'ask');
assert(asks.length);
const selectedAsk = asks[0];
const selectedId = selectedAsk.decision_id || selectedAsk.canonical_id;
context.NetworkTaskStatus = {state: id => id === selectedId ? 'done' : 'unreviewed'};
state.followUp = 'done';
assert.deepEqual(Array.from(run('visibleFindings()'), row => row.canonical_id), [selectedAsk.canonical_id]);
state.followUp = 'unreviewed';
assert.equal(run('visibleFindings().length'), asks.length - 1);
state.followUp = '';
state.channel='imessage';const im=run('visibleFindings()');assert(im.length>0);assert(im.every(r=>r.source_ids.some(s=>s.startsWith('imessage:'))));
state.channel='whatsapp';assert(run('visibleFindings()').every(r=>r.source_ids.some(s=>s.startsWith('whatsapp:'))));
const mixed=data.items.filter(r=>['imessage','whatsapp'].every(c=>r.source_ids.some(s=>s.startsWith(c+':'))));
for(const c of ['imessage','whatsapp']){state.channel=c;const ids=new Set(run('visibleFindings()').map(r=>r.canonical_id));assert(mixed.every(r=>ids.has(r.canonical_id)));}
vm.runInContext(section('function pageWindow(', 'function renderPagination('),context);
for (const [total,requested,wantPage,start,end] of [[0,1,1,0,0],[100,1,1,0,100],[101,2,2,100,101],[1798,18,18,1700,1798],[12,18,1,0,12]]) {
 const w=run(`pageWindow(${total},${requested},100)`);assert.equal(w.page,wantPage);assert.equal(w.start,start);assert.equal(w.end,end);assert(w.numbers.includes(1));assert(w.numbers.includes(w.pages));
}
console.log('Passed numbered-pagination boundaries and filter-shrink clamping.');

state.channel='';state.person='demo-person-1';assert.equal(run('visibleFindings().length'),48);state.search='zzzznotfound';assert.equal(run('visibleFindings().length'),0);console.log('Synthetic person/search checks passed.');

state.person='';state.search='';
selectedAsk.ask_timing={through:'2020-10-04',confidence:'dated'};
selectedAsk.roles={asked_by:[{actor_id:'source-actor'}],asked_of:[{actor_id:'self'}]};
state.askTiming='expired';state.askDirection='incoming';
assert.deepEqual(Array.from(run('visibleFindings()'),row=>row.canonical_id),[selectedAsk.canonical_id]);
assert.equal(run("askTimingOutcome(data.items.find(r=>r.ask_timing), '2020-10-04')"),'scheduled');
assert.equal(run("findingStatus({status_summary:'postponed'})"),'deferred');
assert.equal(run("findingStatus({status_summary:'open', current_obligation_verified:true})"),'open');
assert.equal(run("findingStatus(data.items.find(r=>r.ask_timing))"),'not_set');
assert.equal(run("findingStatus({kind:'resource', status_summary:'source_reviewed'})"),'archived');
assert.equal(run("findingStatus({kind:'offer', status_summary:'source_reviewed'})"),'not_set');
selectedAsk.routine_coordination=true;
assert.equal(run('visibleFindings().length'),0);
state.coordination='all';
assert.equal(run('visibleFindings().length'),1);
selectedAsk.routine_coordination=false;
state.coordination='';
selectedAsk.status_summary='postponed';state.askStatus='deferred';
assert.deepEqual(Array.from(run('visibleFindings()'),row=>row.canonical_id),[selectedAsk.canonical_id]);
state.askDirection='outgoing';assert.equal(run('visibleFindings().length'),0);
selectedAsk.ask_timing.confidence='likely';
state.askTiming='likely_expired';state.askDirection='incoming';
assert.equal(run('visibleFindings().length'),1);
state.askTiming=state.askStatus=state.askDirection='';
assert.equal(run('visibleFindings().length'),data.items.length - 1);
state.askTiming='all';assert.equal(run('visibleFindings().length'),data.items.length);
state.askTiming='';state.search=selectedAsk.canonical_id;
assert.deepEqual(Array.from(run('visibleFindings()'),row=>row.canonical_id),[selectedAsk.canonical_id]);
state.search='';
assert.equal(run("askDirection({roles:{asked_by:[{actor_id:'a'}], asked_of:[{actor_id:'b'}]}})"),'unknown');
assert.equal(run("askDirection({owner_verified:true,roles:{asked_by:[{actor_id:'a'}], asked_of:[{actor_id:'b'}]}})"),'others');

context.conversationType=c=>c.type==='direct'?'Direct':'Group';
context.element=(tag,text)=>({tag,text,children:[],open:false,get childElementCount(){return this.children.length;},append(...nodes){this.children.push(...nodes);},setAttribute(){},addEventListener(name,callback){this[name]=callback;}});
context.findingCard=row=>({id:row.canonical_id});
context.textButton=(text,callback)=>({tag:'button',text,click:callback});
vm.runInContext(section('function dateText(', 'function label('),context);
vm.runInContext(section('const findingGroupOpen', 'function renderFindings('),context);
context.fixtureRows=[selectedAsk];
const group=run("groupFindings(fixtureRows,'chat')[0]");
assert(group.name.includes(context.maps.conversations.get(selectedAsk.conversation_id).title));
context.group=group;
const disclosure=run("findingGroup(group,'chat',true)");
assert.equal(disclosure.tag,'details');assert.equal(disclosure.children[0].tag,'summary');
assert.equal(disclosure.children[0].children.at(-1).text,'1 finding');
assert.equal(disclosure.children[1].children.length,1);
disclosure.open=false;disclosure.toggle();
assert.equal(run("findingGroup(group,'chat',true).open"),false);
assert.equal(run("groupFindings(fixtureRows,'to')[0].rows.length"),1);
const mixedRows = [
  {...selectedAsk, canonical_id:'time:1', conversation_id:'za', conversation_ids:['za','aa'], source_created_at:'2025-04-04T11:00:00-07:00'},
  {...selectedAsk, canonical_id:'time:2', conversation_id:'za', conversation_ids:['za'], source_created_at:'2025-04-04T14:00:00+00:00'},
  {...selectedAsk, canonical_id:'time:3', conversation_id:'aa', conversation_ids:['aa'], source_created_at:'2025-04-01T11:00:00-07:00'},
];
const groupingChats = [
  {conversation_id:'za',title:'Zebra',type:'direct',channel:'imessage',last_message_at:'2025-05-10T12:00:00+00:00',
   last_message_by_channel:{imessage:'2025-05-10T12:00:00+00:00',sms:'2025-05-08'}},
  {conversation_id:'aa',title:'Albatross',type:'group',channel:'whatsapp',last_message_at:'2025-05-09T11:00:00+00:00'},
];
for (const chat of groupingChats) context.maps.conversations.set(chat.conversation_id,chat);
data.conversations.push(...groupingChats);
run('lastChatDates = undefined');
context.fixtureRows=mixedRows;
state.askStatus=state.askDirection='';state.sort='asc';
assert.deepEqual(Array.from(run("groupFindings(visibleFindings(fixtureRows),'chat','alpha')"),g=>g.key),['aa','za']);
assert.deepEqual(Array.from(run("groupFindings(visibleFindings(fixtureRows),'chat','recent')"),g=>g.key),['za','aa']);
const within = () => Array.from(run("groupFindings(visibleFindings(fixtureRows),'chat','recent')[0].rows"),r=>r.canonical_id);
assert.deepEqual(within(),['time:2','time:1']);
state.sort='desc';assert.deepEqual(within(),['time:1','time:2']);
assert.equal(run("groupFindings([fixtureRows[0]],'chat','alpha','aa')[0].key"),'aa');
const sms={...mixedRows[0], canonical_id:'time:4', primary_event_source_id:'sms:za:1',
  evidence_events:[{source_id:'sms:za:1',conversation_id:'za'}]};
context.fixtureRows.push(sms);
const split=run("findingChannels(groupFindings(visibleFindings(fixtureRows),'chat','recent','',true),'chat')");
assert.deepEqual(Array.from(split,channel=>channel.children[0].text),['iMessage','SMS','WhatsApp']);
assert.equal(split[0].children[1].children[0].children[0].text,' · iMessage');
assert.equal(split[0].children[1].children[0].children[1].text,' · Last contact May 10, 2025');
assert.equal(split[1].children[1].children[0].children[1].text,' · Last contact May 8, 2025');
assert.equal(split[0].children[1].children[0].children.at(-1).text,'2 findings');
assert.equal(split[0].children[1].children.length,1,'closed sections should not mount cards');
assert.equal(run("effectiveGroupOrder('chat','')"),'recent');
assert.equal(run("effectiveGroupOrder('chat','alpha')"),'alpha');
const recentChannels=run("findingChannels(groupFindings(visibleFindings(fixtureRows),'chat','recent','',true),'chat','recent')");
assert.deepEqual(Array.from(recentChannels,channel=>channel.children[0].text),['iMessage','WhatsApp','SMS']);
assert.equal(recentChannels[0].children[1].open,true);
const groupedIds=run("groupFindings(visibleFindings(fixtureRows),'chat','recent','',true).flatMap(group=>group.rows.map(row=>row.canonical_id))");
assert.deepEqual(Array.from(groupedIds).sort(),mixedRows.map(row=>row.canonical_id).sort());
const combined=run("groupFindings(visibleFindings(fixtureRows),'chat','recent')[0]");
assert.equal(combined.rows.length,3);
assert.deepEqual([...combined.channels].sort(),['SMS','iMessage']);
context.bigGroup={key:'many',name:'Many',channels:new Set(),rows:Array.from({length:27},(_,i)=>({canonical_id:'fixture:'+i}))};
const long=run("findingGroup(bigGroup,'chat',true)").children[1];
assert.equal(long.children.length,26);
assert.equal(long.children.at(-1).text,'Show 2 more');
console.log('Passed source status and direction filters, group headers and collapsed-state preservation.');
