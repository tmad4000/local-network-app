// Run against the generated fictional page by default, or pass local catalog HTML paths.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const {chromium}=require(process.env.PLAYWRIGHT_CORE||'playwright-core');
(async()=>{const browser=await chromium.launch({channel:'chrome'});try{
 for(const file of process.argv.slice(2).length?process.argv.slice(2):[path.join(__dirname,'../site/Lists.html')]){
  const page=await browser.newPage({viewport:{width:390,height:840}}),url=pathToFileURL(path.resolve(file)).href,errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);const catalog=await page.evaluate(()=>{const d=JSON.parse(document.getElementById('browse-data').textContent);
   return d.datasets?{field:'list',rows:d.datasets.map(r=>({id:r.id,name:r.name,n:r.rows}))}:{field:'collection',rows:d.collections.filter(c=>d.mode==='lists'?c.kind!=='network':c.kind==='network').map(r=>({id:r.id,name:r.name,n:r.listing_count}))};});
  const target=[...catalog.rows].sort((a,b)=>Math.abs(a.n-8)-Math.abs(b.n-8))[0],hosts=catalog.rows.filter(r=>r.id!==target.id).slice(0,2);
  const open=async r=>{await page.goto(url+'#'+catalog.field+'='+encodeURIComponent(r.id));await page.locator('.included-lists').waitFor();};
  const refs=page.locator('.included-lists'),picker=refs.locator('.included-picker'),cards=refs.locator('.included-cards');
  const read=async(ext)=>{
    const box=page.locator('#folder-exports');await box.evaluate(n=>{n.open=true;n.dispatchEvent(new Event('toggle'));});
    const dl=page.waitForEvent('download');await box.locator('[data-format='+ext+']').click();const value=fs.readFileSync(await (await dl).path(),'utf8');return ext==='json'?JSON.parse(value):value;
  };
  for(const host of hosts){
    await open(host);await picker.locator('summary').click();await picker.locator('input').fill(target.name);
    await picker.locator('select').selectOption(target.id);await picker.getByRole('button').press('Enter');
    await cards.locator('.included-preview li').first().waitFor();
    assert.equal(await cards.locator('.included-preview li').count(),Math.min(5,target.n));
    assert.match(await cards.innerText(),new RegExp('Showing '+Math.min(5,target.n)+' of '+target.n));
    assert.equal(await cards.locator('.included-lists').count(),0);assert.equal(await refs.getByRole('link',{name:'Open original '+target.name}).count(),1);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const summary=cards.locator('summary');await summary.press('Enter');assert(!(await cards.locator('details').evaluate(n=>n.open)));
    await picker.locator('summary').click();const choices=await picker.locator('select option').evaluateAll(ns=>ns.map(n=>n.value));assert(!choices.includes(target.id)&&!choices.includes(host.id));
  }
  await page.reload();await cards.locator('summary').waitFor();await cards.locator('summary').click();await cards.locator('.included-preview li').first().waitFor();
  const snapshot=await read('json');for(const h of hosts){const row=snapshot.find(r=>r.id===h.id);assert.deepEqual(row.included_ids,[target.id]);assert.equal(row.parent_id,null);}
  assert.match(await read('csv'),/included_ids/);
  const original=await cards.getByRole('link',{name:'Open original '+target.name}).getAttribute('href');
  assert.equal(new URLSearchParams(original.slice(1)).get(catalog.field),target.id);
  await cards.getByRole('button',{name:'Remove '+target.name+' from here'}).click();assert.equal(await cards.locator('article').count(),0);
  await open(hosts[0]);await cards.locator('summary').waitFor();
  const backup=page.locator('#folder-exports'),restore=backup.getByText('Restore organization from JSON',{exact:true});await backup.evaluate(n=>n.open=true);await restore.click();
  const upload=backup.locator('input[type=file]'),apply=backup.getByRole('button',{name:'Apply organization'});
  await upload.setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify([{...snapshot[0],included_ids:['unknown']}]))});await backup.getByText(/included collection is unknown/).waitFor();assert(await apply.isDisabled());
  await upload.setInputFiles({name:'good.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(snapshot))});await backup.getByText(/Ready to apply/).waitFor();await apply.click();await backup.getByText(/Organization restored/).waitFor();
  await open(hosts[1]);await cards.locator('summary').waitFor();
  await open(target);assert.equal(await cards.locator('article').count(),0);assert(await page.getByLabel('Download '+target.name+' as JSON').count());
  assert.deepEqual(errors,[]);console.log(path.basename(file)+': multi-host references, five-row preview, source link, keyboard, mobile, unlink, reload, CSV/JSON and validated restore passed.');await page.close();
 }
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1)});
