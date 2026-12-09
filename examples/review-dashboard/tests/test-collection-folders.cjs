const assert=require('node:assert/strict'), fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 for(const arg of (process.argv.length>2?process.argv.slice(2):[path.resolve(__dirname,'../site/Lists.html')])){
  const page=await browser.newPage({viewport:{width:1100,height:800}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const url=pathToFileURL(path.resolve(arg)).href;await page.goto(url);await page.waitForSelector('#collection-folder option:nth-child(2)',{state:'attached'});
  const records=await page.evaluate(()=>{const d=JSON.parse(document.getElementById('browse-data').textContent);return d.datasets||d.collections.filter(c=>d.mode==='lists'?c.kind!=='network':c.kind==='network');});
  assert(records.length>=2);const [parent,child]=records;
  const demo=await page.locator('#list-rows').count()>0;const type=demo?'list':'collection',form='.folder-editor';
  const open=async(id,tail='')=>{await page.goto(url+'#'+type+'='+encodeURIComponent(id)+tail);await page.locator(form+' summary').waitFor();if(!await page.locator(form).evaluate(n=>n.open))await page.locator(form+' summary').click();};
  await open(child.id);await page.locator(form+' select').selectOption(parent.id);await page.getByRole('button',{name:'Save parent',exact:true}).click();assert.match(await page.locator(form+' [role=status]').innerText(),/saved/i);
  await page.reload();await page.locator(form+' summary').waitFor();if(!await page.locator(form).evaluate(n=>n.open))await page.locator(form+' summary').click();assert.equal(await page.locator(form+' select').inputValue(),parent.id);assert.equal(await page.locator(form+' input').isDisabled(),true);
  await open(parent.id);const ids=await page.locator(form+' select option').evaluateAll(nodes=>nodes.map(n=>n.value));assert(!ids.includes(child.id)&&!ids.includes(parent.id));
  await page.locator(form+' input').fill('Review / Active');await page.getByRole('button',{name:'Save folder',exact:true}).click();
  await page.locator('#collection-view').selectOption('folders');await page.locator('#q').fill(child.name);await page.waitForSelector('#folder-tree li a',{state:'visible'});assert(await page.locator('#folder-tree').getByText(child.name,{exact:true}).isVisible());
  assert.match(await page.locator('#folder-tree').innerText(),/Review/);assert.match(await page.locator('#folder-tree').innerText(),/Active/);
  await page.locator('#q').fill('Review Active');const sel=page.locator('#collection-folder');await sel.selectOption({label:'Review / Active'});
  assert(await page.locator('#folder-tree').getByText(child.name,{exact:true}).isVisible());assert(await page.locator('#folder-tree').getByRole('link',{name:parent.name,exact:true}).isVisible());
  const href=await page.locator('#folder-tree').getByText(child.name,{exact:true}).getAttribute('href');assert.equal(new URLSearchParams(href.split('#')[1]).get(type),child.id);
  await page.locator('#folder-exports > summary').click();const dl=page.waitForEvent('download');await page.locator('#folder-exports [data-format=json]').click();const file=await (await dl).path();const rows=JSON.parse(fs.readFileSync(file));assert(rows.length>=records.length);assert.equal(rows.find(r=>r.id===child.id).parent_id,parent.id);
  assert.deepEqual(rows.find(r=>r.id===child.id).folder_path,['Review','Active']);
  await page.locator('#folder-tree').getByText(child.name,{exact:true}).click();await page.waitForFunction(x=>new URLSearchParams(location.hash.slice(1)).get(x.type)===x.id,{type,id:child.id});await page.getByLabel('Download '+child.name+' as JSON',{exact:true}).waitFor({state:'attached'});
  await page.setViewportSize({width:390,height:840});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1),'horizontal overflow on phone');
  await open(child.id);await page.locator(form+' select').selectOption('');await page.getByRole('button',{name:'Save parent',exact:true}).click();assert.equal(await page.locator(form+' input').isEnabled(),true);
  assert.deepEqual(errors,[]);console.log(path.basename(arg),records.length,'verified nesting, stable links, cycle rejection, descendant search, persistence, parent removal, narrow layout and exports.');await page.close();
 }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
