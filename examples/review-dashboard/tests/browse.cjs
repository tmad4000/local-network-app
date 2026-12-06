// Deterministic DOM-structure tests, not browser or visual QA. No dependencies.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const base = 'site/';
class Node {
  constructor(tag='text',text='') {this.tagName=tag.toUpperCase();this.children=[];this._text=text;this.value='';this.dataset={};this.style={};this.hidden=false;this.attributes={};this.className='';this.classList={add:v=>{this.className+=' '+v;},toggle:()=>{}};}
  set textContent(value){this._text=String(value);this.children=[];}
  get textContent(){return this._text+this.children.map(n=>n.textContent).join('');}
  get childNodes(){return this.children;}
  get childElementCount(){return this.children.length;}
  append(...nodes){this.children.push(...nodes.map(n=>typeof n==='string'?new Node('text',n):n));}
  prepend(...nodes){this.children.unshift(...nodes);}
  replaceChildren(...nodes){this.children=[];this._text='';this.append(...nodes);}
  setAttribute(key,value){this.attributes[key]=String(value);}
  addEventListener(){} focus(){} scrollIntoView(){}
}
function setup(json,hash='',search='') {
  const nodes=new Map();
  const get=id=>{if(!nodes.has(id))nodes.set(id,new Node('div'));return nodes.get(id);};
  get('data').textContent=JSON.stringify(json);get('browse-data').textContent=JSON.stringify(json);
  const location={hash,search};
  const history={state:{},replaceState:(s,unused,url)=>{history.state=s;if(url.startsWith('#'))location.hash=url;}};
  const ctx={document:{getElementById:get,createElement:tag=>new Node(tag),createTextNode:text=>new Node('text',text),querySelectorAll:()=>[]},window:{addEventListener(){}},URLSearchParams,location,history,Intl,Date,Map,Set,console};
  vm.createContext(ctx);return {ctx,nodes,get,run:code=>vm.runInContext(code,ctx)};
}
function page(name,id) {const html=fs.readFileSync(base+name,'utf8');return JSON.parse(html.match(new RegExp('<script id="'+id+'" type="application/json">([\\s\\S]*?)</script>'))[1]);}
function links(node){return [...(node.tagName==='A'?[node]:[]),...node.children.flatMap(links)];}
const current=fs.readFileSync(base+'Review.html','utf8');
const data=page('Review.html','data');
const script=[...current.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)][1][1];
const review=setup(data);
review.run(script.slice(0,script.indexOf('const searchable')));
review.run(script.slice(script.indexOf('function sourceChannel('),script.indexOf('function visibleFindings(')));
review.run("state.category='reference';state.search='research';state.channel='whatsapp';state.page=3;");
const before=review.run('JSON.stringify(state)');
const known=data.people.find(p=>p.finding_ids.length);
review.ctx.personID=known.person_id;
const anchor=review.run("personLink({actor_id:personID}, 'Known person')");
assert.equal(anchor.tagName,'A');
assert.equal(new URLSearchParams(anchor.href.split('#')[1]).get('person'),known.person_id);
const returnPath=new URLSearchParams(anchor.href.split('?')[1].split('#')[0]).get('return');
assert(returnPath.includes('category=reference'));assert(returnPath.includes('page=3'));assert(returnPath.includes('search=research'));
assert.equal(review.run('JSON.stringify(state)'),before,'following an identity must not mutate filters');
assert.equal(review.run("personLink({label:'Unresolved name'}).tagName"),'SPAN');
assert.equal(review.run("personLink({actor_id:'not-in-snapshot'},'Unresolved').tagName"),'SPAN');
let personLinks=0;
for(const row of data.items){
  review.ctx.row=row;
  const card=review.run('findingCard(row)');
  for(const a of links(card)){
    const params=new URLSearchParams(a.href.split('#')[1]);
    if (a.href.startsWith('Review.html#')) {
      assert.equal(params.get('layoutMode'),'chats');
      assert(row.conversation_ids.includes(params.get('chatPane')));
    } else {
      assert(a.href.startsWith('People.html?return='));
      assert(data.people.some(p=>p.person_id===params.get('person')));
      personLinks++;
    }
  }
}
assert(personLinks >= data.items.length);
// Exact direct-chat identity mapping must exclude the owner and refuse ambiguity.
assert(review.run("[...directPeople.values()].every(ids=>!ids.has('self'))"));
review.run("directPeople.set('test-direct',new Set([personID]));");
assert.equal(links(review.run("conversationLabel({conversation_id:'test-direct',type:'direct',is_group:false,title:'Direct title'})")).length,1);
review.run("directPeople.get('test-direct').add('unresolved-second-actor');");
assert.equal(links(review.run("conversationLabel({conversation_id:'test-direct',type:'direct',is_group:false,title:'Direct title'})")).length,0);
// Restoration starts from defaults so stale hidden filters cannot follow a new URL.
review.run("const typeMenu=new Set(data.items.map(item=>item.kind));fillConversations=()=>{};fillPeople=()=>{};validDateOnly=value=>typeof value==='string'&&/^\\d{4}-\\d{2}-\\d{2}$/.test(value);");
review.ctx.location.hash='#person='+known.person_id+'&category=offers&page=2&view=relationships&decision=keep&dateFrom=2020-01-01';
review.run('restoreReview()');assert.equal(review.run('state.person'),known.person_id);assert.equal(review.run('state.search'),'');assert.equal(review.run('state.channel'),'');assert.equal(review.run('state.page'),2);assert.equal(review.run('currentView'),'relationships');assert.equal(review.get('decision-filter').value,'keep');
review.ctx.location.hash='#person=not-known&category=not-valid&page=-10';review.run('restoreReview()');assert.equal(review.run('state.person'),'');assert.equal(review.run('state.category'),'all');assert.equal(review.run('state.page'),1);

const peopleData=page('People.html','browse-data');
const people=setup(peopleData,'#person='+known.person_id,'?return='+encodeURIComponent(returnPath));
people.run(fs.readFileSync('src/browse/people.js','utf8'));
assert.equal(people.get('people-rows').children.length,peopleData.people.length);assert(!people.get('person-detail').hidden);assert.equal(people.get('return-review').href,returnPath);
people.run("state.q='zzzz_no_match';render()");assert.equal(people.get('people-rows').children.length,0);assert(!people.get('empty').hidden);
people.run("state.q='';state.sort='findings';render()");const ordered=people.run('shownPeople()');assert(ordered.every((p,i)=>!i||ordered[i-1].findings>=p.findings));
people.run("state.channel=data.channels[0];render()");assert(people.run('shownPeople().every(p=>p.channels.includes(state.channel))'));
const invalidReturn=setup(peopleData,'','?return='+encodeURIComponent('https://example.com'));invalidReturn.run(fs.readFileSync('src/browse/people.js','utf8'));assert.notEqual(invalidReturn.get('return-review').href,'https://example.com');
assert.deepEqual(new Set(peopleData.people.map(p=>p.person_id)),new Set(data.people.map(p=>p.person_id)));
assert(!JSON.stringify(peopleData).includes('reviewed_excerpts'));

const listsData=page('Lists.html','browse-data');const lists=setup(listsData);
lists.run(fs.readFileSync('src/browse/lists.js','utf8'));
assert.equal(lists.get('list-rows').children.length,listsData.datasets.length);assert.equal(lists.get('networks').children.length,listsData.networks.length);
lists.run("state.network=data.networks[0].name;render()");assert(lists.run('shownLists().every(d=>d.networks.includes(state.network))'));assert(lists.get('list-rows').children.length>0);
lists.run("state.q='zzzz_no_match';render()");assert.equal(lists.get('list-rows').children.length,0);assert(!lists.get('empty').hidden);
lists.run("state.q='';state.network='';state.sort='rows';render()");const datasets=lists.run('shownLists()');assert(datasets.every((d,i)=>!i||datasets[i-1].rows>=d.rows));
console.log('Passed '+personLinks+' canonical person links, exact/ambiguous direct-chat identity, filter return restoration, People filtering/sorting and fictional catalog checks.');
