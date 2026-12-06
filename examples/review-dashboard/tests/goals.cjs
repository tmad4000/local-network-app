// Unit and DOM-structure checks only. No browser, network or private raw archive access.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const base='site/';
const html=fs.readFileSync(base+'Goals.html','utf8');
const payload=JSON.parse(html.match(/<script id="browse-data" type="application\/json">([\s\S]*?)<\/script>/)[1]);
const script=fs.readFileSync('src/browse/goals.js','utf8');
function environment(saved,failStorage=false,fixture=payload) {
  const nodes=new Map(),store=new Map();if(saved)store.set('fictional-network-goals-v1',JSON.stringify(saved));
  class Node {
    constructor(tag='div',text=''){this.tagName=tag.toUpperCase();this._text=text;this.children=[];this.value='';this.handlers={};this.attributes={};}
    set id(value){this._id=value;nodes.set(value,this);}get id(){return this._id;}
    set textContent(value){this._text=String(value);this.children=[];}get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
    append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=[];this._text='';this.append(...nodes);}
    setAttribute(k,v){this.attributes[k]=String(v);}addEventListener(name,callback){this.handlers[name]=callback;}
  }
  const get=id=>{if(!nodes.has(id)){const n=new Node();n.id=id;}return nodes.get(id);};
  get('browse-data').textContent=JSON.stringify(fixture);
  const storage={getItem:key=>{if(failStorage)throw Error('blocked');return store.get(key)||null;},setItem:(key,v)=>{if(failStorage)throw Error('blocked');store.set(key,v);}};
  const ctx={document:{getElementById:get,createElement:tag=>new Node(tag),body:new Node('body')},localStorage:storage,Intl,Date,Set,Object,console};
  vm.createContext(ctx);vm.runInContext(script,ctx);return {get,store,ctx,run:code=>vm.runInContext(code,ctx)};
}
assert.equal(payload.goals.length,6);assert.equal(new Set(payload.goals.map(g=>g.id)).size,6);
assert(payload.goals.every(g=>g.links.length>=2));
const first=environment();assert.equal(first.get('goals').children.length,6);
const counted=environment(null,false,{goals:[{...payload.goals[0],id:'reconnect',match_count:1,tracking:'Conversation review',links:[],sections:[
  {label:'Introduction requests',links:[{label:'Cited finding',href:'Review.html#search=one'}]},
  {label:'Dropped introductions',links:[]}
]}]});
assert.equal(counted.get('goals').children[0].textContent,'Review past conversations');
const disclosure=counted.get('reconnect').children.flatMap(child=>child.children).find(child=>child.className==='goal-evidence');
assert.equal(disclosure.children[0].textContent,'Reviewed matches · 1');
assert.deepEqual(disclosure.children.filter(child=>child.tagName==='DETAILS').map(child=>child.children[0].textContent),['Introduction requests · 1']);
assert(disclosure.children.some(child=>child.tagName==='P'&&child.textContent==='Dropped introductions · 0'));
assert.equal(first.run('Object.keys(records).length'),0,'evidence must never prefill personal progress');
assert(!first.get('goal-summary').textContent.includes('%'));
for(const g of payload.goals)assert.equal(first.get('status-'+g.id).value,'unrecorded');
first.get('status-introductions').value='next_step';first.get('next-introductions').value='Review a later outcome before choosing a follow-up.';first.run("saveGoal('introductions')");
assert.equal(first.run("records.introductions.status"),'next_step');assert(first.get('saved-introductions').textContent.startsWith('Your assessment:'));
const exported=JSON.parse(first.store.get('fictional-network-goals-v1'));assert.equal(exported.kind,'user_recorded_goal_progress');assert.equal(exported.entries.length,1);
const restored=environment(exported);assert.equal(restored.get('status-introductions').value,'next_step');assert.equal(restored.get('next-introductions').value,exported.entries[0].next_action);assert(restored.get('goal-summary').textContent.startsWith('1 of 6'));
const unchanged=restored.run('JSON.stringify(records)');
for(const broken of [
 {schema_version:2,entries:[]},
 {schema_version:1,entries:[{...exported.entries[0],goal_id:'unknown'}]},
 {schema_version:1,entries:[{...exported.entries[0],status:'automatically_completed'}]},
 {schema_version:1,entries:[{...exported.entries[0],next_action:'x'.repeat(2001)}]},
 {schema_version:1,entries:[{...exported.entries[0],updated_at:'invalid'}]},
 {schema_version:1,entries:[exported.entries[0],exported.entries[0]]}
]){restored.ctx.bad=broken;assert.throws(()=>restored.run('validPackage(bad)'));assert.equal(restored.run('JSON.stringify(records)'),unchanged);}
const blocked=environment(null,true);blocked.get('status-reconnect').value='reviewing';blocked.get('next-reconnect').value='Review one relationship.';blocked.run("saveGoal('reconnect')");assert.equal(blocked.run('records.reconnect.status'),'reviewing');assert(blocked.get('goal-storage').textContent.includes('unavailable'));assert.equal(blocked.run('packageGoals().entries.length'),1);
// Text remains text even in a saved note; no innerHTML use or script injection.
const injection=environment({schema_version:1,entries:[{...exported.entries[0],next_action:'<img src=x onerror=alert(1)>'}]});assert.equal(injection.get('next-introductions').value,'<img src=x onerror=alert(1)>');assert(!script.includes('innerHTML'));
console.log('Passed six-goal rendering, zero inferred personal progress, save/readback/restore, export schema, invalid-load atomicity, blocked-storage fallback and literal-note handling.');
