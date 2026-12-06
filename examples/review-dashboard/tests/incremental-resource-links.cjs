const fs=require('fs'),vm=require('vm'),assert=require('assert'),path=require('path');
const html=fs.readFileSync(path.join(__dirname,'../src/viewer.template.html'),'utf8');
const start=html.indexOf("  const resourceLinks = element(");
const end=html.indexOf("  const timing =",start);
assert(start>=0&&end>start);
function element(tag,text) {
  return {tag,text,children:[],append(child){this.children.push(child);},get childElementCount(){return this.children.length;}};
}
const href='https://example.org/paper';
const row={resource_urls:[href,href,'javascript:alert(1)','not a URL','https://user:password@example.org'],resource_titles:{[href]:'Example paper'}};
const card=element('div');
const ctx={URL,row,card,element};
vm.runInNewContext(html.slice(start,end),ctx);
assert.equal(card.children.length,1);
const entries=card.children[0].children;
assert.equal(entries.length,1);
const [title,link]=entries[0].children;
assert.equal(title.text,'Example paper');
assert.equal(link.href,href);
assert.equal(link.target,'_blank');
assert(link.rel.includes('noopener'));
const a=html.indexOf('function categoryMatches('),b=html.indexOf('function fillConversations(',a);
vm.runInNewContext(html.slice(a,b),ctx);
assert(ctx.categoryMatches({kind:'offer',category:'offers',introduction:{}},'offers'));
assert(ctx.categoryMatches({kind:'offer',category:'offers',introduction:{}},'introductions'));
assert(ctx.categoryMatches({kind:'connection',category:'reference',introduction:{}},'introductions'));
assert(ctx.categoryMatches({kind:'resource',category:'reference'},'reference'));
console.log('Resource URL safety/clickability and introduction/offer/resource facets pass.');
