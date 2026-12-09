const {chromium}=require(process.env.PLAYWRIGHT_CORE || 'playwright'), assert=require('node:assert/strict'), path=require('node:path'),{pathToFileURL}=require('node:url');
(async()=>{const b=await chromium.launch({executablePath:process.env.CHROME_PATH});try{
for(const file of process.argv.slice(2)){
 const p=await b.newPage();p.setDefaultTimeout(9000);await p.goto(pathToFileURL(path.resolve(file)).href);
 const box=p.locator('#folder-exports'),toggle=box.locator(':scope>summary');await toggle.click();
 const snapshot=async()=>{return await box.locator('a[data-format=json]').evaluate(async(a)=>await(await fetch(a.href)).json()).catch(async()=>{const wait=p.waitForEvent('download');await box.locator('a[data-format=json]').click();const d=await wait;return require('node:fs').readFileSync(await d.path(),'utf8')}).then(x=>typeof x==='string'?JSON.parse(x):x)};
 const all=await snapshot();let [x,y]=all;if(!x||!y)throw Error('Test needs two collections');
 const upl=box.locator('input[type=file]'),go=box.getByRole('button',{name:'Apply organization'}),st=box.locator('[role=status]');
 const up=async rows=>{await upl.setInputFiles({name:'organization.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(rows))});await p.waitForFunction(()=>document.querySelector('#folder-exports [role=status]')?.textContent)};
 const apply=async rows=>{await up(rows);await go.click();await p.waitForFunction(()=>document.querySelector('#folder-exports [role=status]').textContent.startsWith('Organization restored'))};
 await box.getByText('Restore organization from JSON',{exact:true}).click();
 // Pick a compatible pair by trying candidates (the synthetic combined view also includes networks).
 let linked=false;for(y of all.slice(1)){const rows=[{...x,parent_id:y.id,custom:true,custom_folder_path:['Test folder']}, {...y,parent_id:null}];await up(rows);if(await go.isEnabled()){await go.click();linked=true;break;}}
 assert(linked);await p.reload();await toggle.click();await box.getByText('Restore organization from JSON',{exact:true}).click();
 let exported=await snapshot();assert.equal(exported.find(r=>r.id===x.id).parent_id,y.id);assert.deepEqual(exported.find(r=>r.id===x.id).custom_folder_path,['Test folder']);
 await up([{...x,parent_id:y.id},{...y,parent_id:x.id}]);assert.match(await st.innerText(),/cycle/);assert(await go.isDisabled());
 await up([{...x,id:'absent-id'}]);assert(await go.isDisabled());assert.match(await st.innerText(),/unknown|matching view/);
 await apply(all);exported=await snapshot();assert.deepEqual(exported,all);
 console.log(path.basename(path.dirname(file)),path.basename(file),all.length,'persist, validation, restore OK');
 await p.close();
}}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
