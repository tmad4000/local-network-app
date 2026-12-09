/* Folders organize collection records only. Roster membership remains source-owned. */
window.CollectionFolders = (() => {
  const element = (tag, text) => {
    const item = document.createElement(tag);
    if (text !== undefined) item.textContent = text;
    return item;
  };
  const clean = value => String(value || '').split('/').map(s => s.trim()).filter(Boolean);
  const encode = path => JSON.stringify(path);
  const prefix = (path, parent) => parent.every((part, i) => path[i] === part);
  const ordered = (a, b) => a.localeCompare(b, undefined, {numeric: true});
  function attach({records, storageKey, initialPath, href, caption, preview, onChange}) {
    const collapsed=new Set(), paths = new Map(), parents=new Map(), byId=new Map(records.map(r=>[r.id,r])), expanded = new Set();
    const kind=r=>r.type==='network'||r.kind==='network'?'network':'list';
    // Folder disclosures are per-view preferences. Searching never writes them.
    const disclosureKey=storageKey+'.disclosures';
    try{
      const saved=JSON.parse(localStorage.getItem(disclosureKey)||'{}');
      for(const [key,open] of Object.entries(saved))if(typeof open==='boolean')(open?expanded:collapsed).add(key);
    }catch{}
    function rememberFolder(key,open){
      (open?expanded:collapsed).add(key);(open?collapsed:expanded).delete(key);
      try{
        const prefs=Object.create(null);
        for(const k of expanded)if(!k.startsWith('record:'))prefs[k]=true;
        for(const k of collapsed)prefs[k]=false;
        localStorage.setItem(disclosureKey,JSON.stringify(prefs));
      }catch{}
    }
    let storageAvailable = true, refs=new Map();
    try {
      const raw = JSON.parse(localStorage.getItem(storageKey) || '[]');
      for (const pair of raw) {
        if (Array.isArray(pair) && typeof pair[0] === 'string' && Array.isArray(pair[1]) && pair[1].every(s => typeof s === 'string')) paths.set(pair[0], pair[1]);
      }
      const saved=JSON.parse(localStorage.getItem(storageKey+'.parents')||'[]');
      for(const [id,parent] of saved){
        if(!validParent(id,parent))continue;
        parents.set(id,parent);
      }
      refs=readLinks();
    } catch {storageAvailable = false;}
    function ancestors(id){
      const found=[], seen=new Set([id]);
      for(let parent=parents.get(id);byId.has(parent)&&!seen.has(parent);parent=parents.get(parent)){
        found.unshift(byId.get(parent));seen.add(parent);
      }
      return found;
    }
    function validParent(id,parent){
      return id!==parent && byId.has(id) && byId.has(parent) && kind(byId.get(id))===kind(byId.get(parent)) && !ancestors(parent).some(a=>a.id===id);
    }
    const pathOf = r => {const root=ancestors(r.id)[0]||r; return paths.get(root.id)||initialPath(root);};
    const folder = document.getElementById('collection-folder'), view = document.getElementById('collection-view'), pane = document.getElementById('folder-tree');
    const locationKey = path => path.join(' / ');
    const choices = () => {
      const options = new Map();
      for (const r of records) {
        const path = pathOf(r);
        path.forEach((_, i) => {const prefix = path.slice(0,i+1); options.set(encode(prefix), locationKey(prefix));});
      }
      return [...options].sort((a,b) => ordered(a[1],b[1]));
    };
    function fillSelect() {
      const old = folder.value; folder.replaceChildren(new Option('All folders', ''));
      for (const [value, label] of choices()) folder.add(new Option(label, value));
      folder.value = old; if (folder.selectedIndex < 0) folder.value = '';
    }
    fillSelect();
    function restore(state) {
      view.value = state.view === 'folders' ? 'folders' : 'table';
      folder.value = state.folder || '';
      if (folder.selectedIndex < 0) folder.value = '';
    }
    for (const control of [folder, view]) control.addEventListener('change', () => onChange({folder:folder.value,view:view.value}));
    function within(r) {return !folder.value || prefix(pathOf(r), JSON.parse(folder.value));}
    function render(rows, searching) {
      pane.replaceChildren(); pane.hidden = view.value !== 'folders'; if (pane.hidden || !rows.length) return;
      const root = {children:new Map(), items:[], path:[], count:0};
      const visibleIds=new Set(rows.map(r=>r.id)), children=new Map(), top=new Map();
      for(const r of rows){
        const chain=[...ancestors(r.id),r];top.set(chain[0].id,chain[0]);
        for(let i=1;i<chain.length;i++){
          if(!children.has(chain[i-1].id))children.set(chain[i-1].id,new Map());
          children.get(chain[i-1].id).set(chain[i].id,chain[i]);
        }
        let node=root;
        for(const name of pathOf(r)){
          if(!node.children.has(name))node.children.set(name,{children:new Map(),items:[],path:[...node.path,name],count:0});
          node=node.children.get(name);node.count++;
        }
      }
      for(const r of top.values()){
        let node=root;for(const name of pathOf(r))node=node.children.get(name);node.items.push(r);
      }
      function recordRow(r){
        const row=element('li'), a=element('a',r.name);a.href=href(r);
        const info=element('small',visibleIds.has(r.id)?caption(r):'Parent collection');
        const kids=children.get(r.id);
        if(!kids){row.append(a,info);return row;}
        row.className='parent-collection';
        const detail=element('details'),summary=element('summary'),num=element('small',kids.size+' nested');
        summary.append(a,num);detail.append(summary);row.append(detail);
        const body=element('div');body.className='folder-contents';detail.append(body);
        body.append(info);
        const list=element('ul');body.append(list);
        for(const child of kids.values())list.append(recordRow(child));
        detail.open=Boolean(searching||folder.value)||expanded.has('record:'+r.id);
        detail.addEventListener('toggle',()=>{if(!searching&&!folder.value){if(detail.open)expanded.add('record:'+r.id);else expanded.delete('record:'+r.id);}});
        return row;
      }
      function populate(host, node) {
        for (const [name, child] of [...node.children].sort(([a],[b])=>ordered(a,b))) {
          const detail=element('details'), summary=element('summary'), count=element('small',child.count.toLocaleString());
          count.setAttribute('aria-label',child.count+' collections');
          summary.append(document.createTextNode(name+' '),count); detail.append(summary); host.append(detail);
          const body=element('div'); body.className='folder-contents'; detail.append(body);
          let loaded=false;
          const fill=()=>{if(!loaded){loaded=true;populate(body,child);}};
          const key=encode(child.path), auto=Boolean(searching || folder.value);
          const initial=node===root && (name.toLocaleLowerCase()==='atlas'||node.children.size===1);
          detail.open=auto || expanded.has(key) || (initial&&!collapsed.has(key));
          let priorOpen=detail.open;
          if(detail.open)fill();
          detail.addEventListener('toggle',()=>{if(detail.open)fill();if(detail.open!==priorOpen&&!auto)rememberFolder(key,detail.open);priorOpen=detail.open;});
        }
        if (node.items.length) {
          const list=element('ul');
          for(const r of node.items)list.append(recordRow(r));
          host.append(list);
        }
      }
      populate(pane,root);
    }
    function validLinks(host, ids){
      return Array.isArray(ids)&&ids.length<=byId.size&&new Set(ids).size===ids.length&&ids.every(id=>
        id!==host && byId.has(host) && byId.has(id) && kind(byId.get(host))===kind(byId.get(id)));
    }
    function readLinks(){
      const parsed=JSON.parse(localStorage.getItem(storageKey+'.references')||'[]');
      if(!Array.isArray(parsed))throw Error('Invalid saved list references');
      return new Map(parsed.filter(pair=>Array.isArray(pair)&&pair.length===2&&validLinks(pair[0],pair[1])));
    }
    function references(host){
      const plural=kind(host)==='network'?'networks':'lists', noun=kind(host), limit=5;
      const area=element('section'),heading=element('h3','Included '+plural),cards=element('div');
      const chooser=element('details'),open=element('summary','Add existing '+noun),search=element('input'),pick=element('select');
      const searchLabel=element('label','Find a '+noun),pickerLabel=element('label','Available '+plural),add=element('button','Include '+noun);
      const hint=element('p','An included '+noun+' shows its original roster here. Your own roster and its count stay the same.');
      const msg=element('p'); msg.setAttribute('role','status');
      area.className='included-lists';cards.className='included-cards';chooser.className='included-picker';msg.className='included-feedback';
      hint.className='muted';search.type='search';search.autocomplete='off';search.maxLength=160;add.type='button';
      searchLabel.append(search);pickerLabel.append(pick);chooser.append(open,searchLabel,pickerLabel,add);
      area.append(heading,cards,chooser,msg);
      const ids=()=>refs.get(host.id)||[];
      const normalized=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase();
      function options(){
        const query=normalized(search.value).trim().split(/\s+/).filter(Boolean);
        const selected=pick.value,linked=new Set(ids());
        const options=records.filter(r=>r.id!==host.id&&!linked.has(r.id)&&kind(r)===noun&&query.every(w=>normalized(r.name+' '+(r.description||r.category||'')).includes(w))).sort((a,b)=>ordered(a.name,b.name));
        pick.replaceChildren(new Option(options.length?'Choose a '+noun:'No matching '+plural,''));
        for(const r of options)pick.add(new Option(r.name,r.id));
        pick.value=options.some(r=>r.id===selected)?selected:options.length===1?options[0].id:'';
        add.disabled=!pick.value;
      }
      function change(id,insert){
        try{
          const next=readLinks(),old=next.get(host.id)||[];
          const result=insert?[...new Set([...old,id])]:old.filter(k=>k!==id);
          if(!validLinks(host.id,result))throw Error('That '+noun+' is unavailable.');
          if(result.length)next.set(host.id,result);else next.delete(host.id);
          localStorage.setItem(storageKey+'.references',JSON.stringify([...next]));refs=next;
        }catch{msg.textContent='Your change could not be saved in this browser.';return false;}
        window.dispatchEvent(new Event('collection-references-changed'));updateExports();return true;
      }
      const openIds=new Set();
      function draw(){
        cards.replaceChildren();
        if(!ids().length){cards.append(hint);return;}
        for(const id of ids()){
          const target=byId.get(id);if(!target)continue;
          const card=element('article'),detail=element('details'),label=element('summary',target.name),count=element('small',caption(target));
          const source=element('small','Included '+noun+' · '+locationKey(pathOf(target)));source.className='included-origin';
          const original=element('a','Open original'),actions=element('div'),remove=element('button','Remove from here'),content=element('div');
          label.append(document.createTextNode(' '),count);detail.append(label,source,content,remove);card.append(detail,actions);cards.append(card);
          content.className='included-preview';actions.className='included-actions';remove.type='button';
          original.href=href(target);original.setAttribute('aria-label','Open original '+target.name);
          remove.setAttribute('aria-label','Remove '+target.name+' from here');actions.append(original);
          let loading=false,loaded=false;
          async function fetchPreview(){
            if(loading||loaded)return;loading=true;content.replaceChildren(element('p','Loading original roster…'));
            try{
              const result=await preview(target,limit);
              if(!area.isConnected)return;
              const names=result.rows.slice(0,limit),list=element('ul');content.replaceChildren();
              for(const r of names){const li=element('li',r.name);if(r.detail)li.append(element('small',r.detail));list.append(li);}
              if(names.length)content.append(list);
              const foot=names.length?'Showing '+names.length+' of '+result.total+' '+(result.unit||'roster entries')+'.':(result.empty||'No eligible roster entries are available.');
              content.append(element('small',foot));loaded=true;
            }catch{
              content.replaceChildren(element('span','The original roster could not be loaded. '));
              const retry=element('button','Retry preview');retry.type='button';retry.addEventListener('click',fetchPreview);content.append(retry);
            }finally{loading=false;}
          }
          detail.open=openIds.has(id);
          detail.addEventListener('toggle',()=>{if(detail.open){openIds.add(id);fetchPreview();}else openIds.delete(id);});
          remove.addEventListener('click',()=>{
            if(!change(id,false))return;openIds.delete(id);draw();options();open.focus();msg.textContent=target.name+' was removed from this page. Its original is unchanged.';
          });
        }
      }
      add.addEventListener('click',()=>{
        const id=pick.value;if(!id||!change(id,true))return;
        openIds.add(id);msg.textContent=byId.get(id).name+' is included here.';chooser.open=false;search.value='';draw();options();
        cards.querySelectorAll('summary')[ids().indexOf(id)]?.focus();
      });
      search.addEventListener('input',options);pick.addEventListener('change',()=>add.disabled=!pick.value);
      draw();options();return area;
    }

    function editor(r) {
      const wrap=element('details'),summary=element('summary',kind(r)==='network'?'Organize network':'Organize list'),label=element('label','Folder path'),input=element('input'),hint=element('small'),save=element('button','Save folder'),reset=element('button','Use suggested folder'),msg=element('span');
      wrap.className='folder-editor';
      input.type='text';input.maxLength=240;input.value=locationKey(pathOf(r));input.autocomplete='off';label.append(input);save.type=reset.type='button';
      hint.textContent='Separate levels with /. Suggested folder: '+locationKey(initialPath(r))+'. Changes are saved in this browser.';
      msg.setAttribute('role','status');
      const parentLabel=element('label',kind(r)==='network'?'Parent network':'Parent list'),parent=element('select'),parentSave=element('button','Save parent');
      parent.append(new Option('None — top level',''));parentSave.type='button';
      for(const candidate of records.filter(c=>validParent(r.id,c.id)).sort((a,b)=>ordered(a.name,b.name)))parent.add(new Option(candidate.name,candidate.id));
      parent.value=parents.get(r.id)||'';parentLabel.append(parent);
      const family=element('p'),note=element('small','Each collection keeps its own members and downloads. Nested collections follow their parent’s folder.');
      const refreshFamily=()=>{
        family.replaceChildren();const ancestor=byId.get(parents.get(r.id));
        const add=(label,x)=>{const a=element('a',x.name);a.href=href(x);family.append(document.createTextNode(label),a);};
        if(ancestor)add('Parent: ',ancestor);
        const kids=records.filter(c=>parents.get(c.id)===r.id);kids.forEach((x,i)=>add(i?', ':(ancestor?' · ':'')+'Nested: ',x));
        family.hidden=!ancestor&&!kids.length;input.disabled=save.disabled=reset.disabled=Boolean(ancestor);input.value=locationKey(pathOf(r));
      };
      refreshFamily();
      parentSave.addEventListener('click',()=>{
        const id=parent.value;if(id&&!validParent(r.id,id)){msg.textContent='A collection cannot be nested under itself or its descendants.';return;}
        const next=new Map(parents);if(id)next.set(r.id,id);else next.delete(r.id);
        try{localStorage.setItem(storageKey+'.parents',JSON.stringify([...next]));}catch{msg.textContent='Browser storage is unavailable. Your change was not saved.';return;}
        if(id)parents.set(r.id,id);else parents.delete(r.id);fillSelect();refreshFamily();onChange({folder:folder.value,view:view.value},true);msg.textContent=id?'Parent saved.':'Moved to the top level.';
      });
      const update=(clear)=>{
        const parts=clean(input.value);
        if(!clear && (!parts.length || parts.length>12 || parts.some(s=>s.length>80))){msg.textContent='Enter 1–12 folder names, up to 80 characters each.';return;}
        const next=new Map(paths); if(clear)next.delete(r.id);else next.set(r.id,parts);
        try {
          localStorage.setItem(storageKey,JSON.stringify([...next])); storageAvailable=true;
        }catch{msg.textContent='Browser storage is unavailable. Your folder was not saved.';return;}
        if(clear)paths.delete(r.id);else paths.set(r.id,parts);
        input.value=locationKey(pathOf(r));fillSelect();onChange({folder:folder.value,view:view.value},true);msg.textContent=clear?'Suggested folder restored.':'Folder saved.';
      };
      save.addEventListener('click',()=>update(false));reset.addEventListener('click',()=>update(true));
      input.addEventListener('keydown',e=>{if(e.key==='Enter' && !e.isComposing){e.preventDefault();update(false);}});
      wrap.append(summary,family,parentLabel,parentSave,note,label,hint,save,reset,msg);
      if(!storageAvailable)msg.textContent='Browser storage may be unavailable.';
      return wrap;
    }
    const exports=document.getElementById('folder-exports'); const urls=[];
    function updateExports(){
      if(!exports)return;
      while(urls.length)URL.revokeObjectURL(urls.pop());
      const rows=records.map(r=>({id:r.id,name:r.name,folder_path:pathOf(r),custom_folder_path:paths.get(r.id)||null,parent_id:parents.get(r.id)||null,custom:paths.has(r.id),included_ids:refs.get(r.id)||[]}));
      const csv=s=>'"'+String(s).replaceAll('"','""')+'"';
      const content={json:JSON.stringify(rows,null,2),csv:'id,name,folder_path,parent_id,custom,included_ids\r\n'+rows.map(r=>[r.id,r.name,locationKey(r.folder_path),r.parent_id||'',r.custom,JSON.stringify(r.included_ids)].map(csv).join(',')).join('\r\n')};
      for (const a of exports.querySelectorAll('[download]')){const ext=a.dataset.format,url=URL.createObjectURL(new Blob([content[ext]],{type:ext==='csv'?'text/csv;charset=utf-8':'application/json'}));a.href=url;urls.push(url);}
    }
    // Restore only organization for recognized records. Rosters stay source-owned.
    if(exports){
      const restoreFiles=element('details'),summary=element('summary','Restore organization from JSON');
      const help=element('p','Choose a previously downloaded index. Applying it updates these lists or networks on this browser. Members are unchanged.');
      const input=element('input'),apply=element('button','Apply organization'),status=element('span');
      input.type='file';input.accept='.json,application/json';input.setAttribute('aria-label','Organization JSON file');
      apply.type='button';apply.disabled=true;status.setAttribute('role','status');
      restoreFiles.append(summary,help,input,apply,status);exports.append(restoreFiles);
      let pending=null;
      const validate=rows=>{
        if(!Array.isArray(rows)||!rows.length||rows.length>byId.size)throw Error('Use a JSON index downloaded from this collection view.');
        const nextPaths=new Map(paths),nextParents=new Map(parents),nextRefs=new Map(refs),seen=new Set();
        for(const row of rows){
          if(!row||!byId.has(row.id)||seen.has(row.id))throw Error('The index contains an unknown or duplicate collection. Open the matching view and try again.');
          seen.add(row.id);
          if(Object.hasOwn(row,'included_ids')){
            if(!validLinks(row.id,row.included_ids))throw Error('An included collection is unknown, repeated, or invalid. No changes were applied.');
            if(row.included_ids.length)nextRefs.set(row.id,[...row.included_ids]);else nextRefs.delete(row.id);
          }
          if(typeof row.custom!=='boolean'||!Object.hasOwn(row,'parent_id'))throw Error('The index is missing its organization fields.');
          if(row.custom){
            const path=row.custom_folder_path??row.folder_path;
            if(!Array.isArray(path)||path.length<1||path.length>12||!path.every(s=>typeof s==='string'&&s.trim()===s&&s&&s.length<=80&&!s.includes('/')))throw Error('The index contains an invalid folder path.');
            nextPaths.set(row.id,path);
          }else nextPaths.delete(row.id);
          const p=row.parent_id;
          if(p===null)nextParents.delete(row.id);
          else if(!byId.has(p)||kind(byId.get(p))!==kind(byId.get(row.id)))throw Error('A parent is missing or has the wrong collection type.');
          else nextParents.set(row.id,p);
        }
        const checked=new Set();
        for(const key of seen){
          let k=key;const chain=new Set();
          while(nextParents.has(k)&&!checked.has(k)){
            if(chain.has(k))throw Error('The index would create a cycle. No changes were applied.');
            chain.add(k);k=nextParents.get(k);
          }
          for(const id of chain)checked.add(id);
        }
        return {nextPaths,nextParents,nextRefs};
      };
      input.addEventListener('change',async()=>{
        const file=input.files[0];pending=null;apply.disabled=true;status.textContent='';
        if(!file)return;
        try{
          if(file.size>4000000)throw Error('Choose an index smaller than 4 MB.');
          const rows=JSON.parse(await file.text());if(input.files[0]!==file)return;
          validate(rows);pending=rows;apply.disabled=false;
          status.textContent='Ready to apply organization for '+rows.length+' collections.';
        }catch(e){status.textContent=e instanceof SyntaxError?'This file does not contain valid JSON.':e.message;}
      });
      apply.addEventListener('click',()=>{
        if(!pending)return;
        try{
          const {nextPaths,nextParents,nextRefs}=validate(pending);
          const batch=[[storageKey,nextPaths],[storageKey+'.parents',nextParents],[storageKey+'.references',nextRefs]];
          const prior=batch.map(([key])=>localStorage.getItem(key));let written=0;
          try{for(const [key,map] of batch){localStorage.setItem(key,JSON.stringify([...map]));written++;}}
          catch(e){for(let i=0;i<written;i++){if(prior[i]===null)localStorage.removeItem(batch[i][0]);else localStorage.setItem(batch[i][0],prior[i]);}throw e;}
          paths.clear();parents.clear();for(const [k,v] of nextPaths)paths.set(k,v);for(const [k,v] of nextParents)parents.set(k,v);refs=nextRefs;
          fillSelect();onChange({folder:folder.value,view:view.value});
          // Refresh an open roster editor as well, without navigating or changing its filters.
          window.dispatchEvent(new Event('hashchange'));
          updateExports();status.textContent='Organization restored for '+pending.length+' collections.';pending=null;apply.disabled=true;input.value='';
        }catch(e){status.textContent='Could not restore organization. '+e.message;}
      });
    }
    exports?.addEventListener('toggle',()=>{if(exports.open)updateExports();});
    exports?.addEventListener('focusin',updateExports);
    function lineage(r){
      const parent=byId.get(parents.get(r.id));const kids=records.filter(c=>parents.get(c.id)===r.id);
      if(!parent&&!kids.length)return null;
      const note=element('small');if(parent){const a=element('a',parent.name);a.href=href(parent);note.append(document.createTextNode(kind(r)==='network'?'Subnetwork of ':'Sublist of '),a);}
      if(kids.length)note.append(document.createTextNode((parent?' · ':'')+kids.length+(kind(r)==='network'?' subnetwork':' sublist')+(kids.length===1?'':'s')));
      return note;
    }
    return {restore,render,editor,references,includedIds:hostId=>[...(refs.get(hostId)||[])],within,lineage,pathText:r=>locationKey([...pathOf(r),...ancestors(r.id).map(a=>a.name)]),updateExports};
  }
  return {attach};
})();
