function installAppUpdates(release) {
  if (window.AppUpdates) return;
  function mount() {
    const time = value => new Intl.DateTimeFormat(undefined, {
      month:'short', day:'numeric', year:'numeric', hour:'numeric', minute:'2-digit', second:'2-digit', timeZoneName:'short'
    }).format(new Date(value));
    const currentTime = Date.parse(release.builtAt);
    const development = release.channel === 'development';
    const detailedVersion = release.app === 'Knowledge Progress page';
    const preferenceKey = 'development-auto-update:' + release.app;
    const attemptKey = preferenceKey + ':attempt:' + location.pathname + location.search;
    let automatic = development;
    try { automatic = development && localStorage.getItem(preferenceKey) !== 'off'; } catch {}

    const host = document.createElement('div');
    host.setAttribute('data-app-version-control', '');
    if(detailedVersion)host.setAttribute('data-version-detail','');
    const shadow = host.attachShadow({mode:'open'});
    shadow.innerHTML = `<style>
      :host{display:inline-flex;align-items:center;font:12px/1.4 system-ui;color:CanvasText;color-scheme:light dark;z-index:5}
      :host([data-floating]){position:fixed;right:10px;bottom:9px}
      button{font:inherit;color:inherit;cursor:pointer;border:1px solid color-mix(in srgb,CanvasText 24%,transparent);border-radius:6px;background:Canvas;padding:4px 9px}
      button:focus-visible{outline:2px solid Highlight;outline-offset:2px}
      .version{white-space:nowrap;color:color-mix(in srgb,CanvasText 80%,Canvas)}
      :host([data-version-detail]) .version{white-space:normal;font-size:10px;line-height:1.35;text-align:left;max-width:calc(100vw - 28px)}
      .notice{margin:0;position:fixed;inset:auto 16px 16px auto;z-index:2147483645;width:max-content;min-width:208px;max-width:calc(100vw - 36px);box-sizing:border-box;border:1px solid color-mix(in srgb,CanvasText 22%,transparent);background:Canvas;color:CanvasText;border-radius:10px;box-shadow:0 4px 18px #0002;padding:12px 14px;text-align:left;letter-spacing:normal;text-transform:none;font:13px/1.45 system-ui}
      .notice[hidden]{display:none}.dismiss{position:absolute;top:7px;right:8px;border:0;background:transparent;padding:2px 6px;font-size:16px}
      strong{display:block;padding-right:24px}.summary,.status{margin:3px 0;color:color-mix(in srgb,CanvasText 78%,Canvas)}.status:empty{display:none}
      .preference{display:flex;align-items:center;gap:6px;margin-top:8px}.preference[hidden],.primary[hidden]{display:none}.actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:9px}.primary{background:CanvasText;color:Canvas;border-color:CanvasText}
    </style><button class="version" aria-haspopup="dialog" aria-expanded="false">Version</button>
      <section class="notice" role="dialog" aria-label="App version" hidden><button class="dismiss" aria-label="Dismiss version notice">×</button>
      <strong></strong><div class="summary"></div><div class="status" role="status"></div><label class="preference" hidden><input type="checkbox" class="auto">Auto-update development builds</label><div class="actions"><button class="primary" hidden>Refresh</button><button class="check">Check for updates</button></div></section>`;
    const toggle=shadow.querySelector('.version'), panel=shadow.querySelector('.notice'), summary=shadow.querySelector('.summary'), status=shadow.querySelector('.status');
    const slot=document.querySelector('[data-app-version-slot]') || document.querySelector('body > header, body > nav');
    if (!slot) host.setAttribute('data-floating','');
    (slot || document.body).append(host);
    // A body-level host keeps update notices visible even in a full-screen or map-only view.
    const tray=document.createElement('div');
    tray.setAttribute('data-app-version-tray','');
    tray.style.cssText='position:fixed;z-index:2147483645;inset:auto 0 0 auto;color-scheme:light dark';
    const shadowTray=tray.attachShadow({mode:'open'});
    shadowTray.append(shadow.querySelector('style').cloneNode(true),panel);
    document.body.append(tray);
    const probe=document.createElement('i');probe.hidden=true;probe.setAttribute('data-app-release-probe','');
    document.body.append(probe);
    const preference=shadowTray.querySelector('.preference'), checkbox=shadowTray.querySelector('.auto');
    const refreshButton=shadowTray.querySelector('.primary');
    preference.hidden=!development;
    checkbox.checked=automatic;
    let pending=null, checking=null, dismissed='', cycle=0, navigating=false, composing=false;
    let checkFailures=0, nextProbe=0, problem='', blockedUntil=0;
    let lastCheckResult=null,lastCheckedAt=null;
    const edited=new Set();
    function track(event) {
      const el=event.target;
      if(el.matches?.('textarea,input,[contenteditable]:not([contenteditable=false])'))edited.add(el);
    }
    document.addEventListener('input',track,true);
    document.addEventListener('compositionstart',()=>{composing=true;},true);
    document.addEventListener('compositionend',()=>{composing=false;},true);
    toggle.title='Current version · '+time(release.builtAt);
    function buildLabel(now=Date.now()) {
      const minutes=Math.max(0,Math.floor((now-currentTime)/60000));
      const state=pending?'Update ready':lastCheckResult===true?'Current':lastCheckResult===false?'Check failed':'Checking';
      return 'Build '+release.id.slice(0,8)+' · '+state+' · built '+minutes+'m ago';
    }
    function updateVersionLabel(){
      if(!detailedVersion)return;
      toggle.textContent=buildLabel();
      toggle.title='Displayed build '+release.id+' · '+time(release.builtAt)+(lastCheckedAt?' · Last update check '+time(lastCheckedAt):' · Update check pending')+(pending?' · Refresh available':'');
      toggle.setAttribute('aria-label',toggle.textContent+'. Open build details and refresh controls.');
    }
    updateVersionLabel();
    if(detailedVersion)setInterval(updateVersionLabel,60000);
    function open(show=true) {
      panel.hidden=!show;toggle.setAttribute('aria-expanded',String(show));
      if(show){
        shadowTray.querySelector('strong').textContent=pending?'Update available':release.app+' version';
        summary.textContent=detailedVersion?(pending?'New build ':'Displayed build ')+(pending||release).id.slice(0,8)+' · '+time((pending||release).builtAt):(pending?'New version · ':'Current version · ')+time((pending||release).builtAt);
        refreshButton.hidden=!(pending||problem);
      }
    }
    function setProblem(message,notify=false){
      problem=message;status.textContent=message;updateVersionLabel();
      refreshButton.hidden=!(pending||problem);
      if(notify && dismissed!==(pending?.id||'check'))open();
    }
    function prepareRefresh(origin='manual'){
      if(composing)return {ok:false,message:'Finish composing text before updating.'};
      if(document.querySelector('dialog[open]'))return {ok:false,message:'Finish or close the open dialog before updating.'};
      const preserved=new Set();
      const detail={origin,message:'',preserve:element=>{if(element)preserved.add(element);}};
      let handlerFailed=false;
      const onError=()=>{handlerFailed=true;};
      window.addEventListener('error',onError);
      let proceed;
      try { proceed=window.dispatchEvent(new CustomEvent('app:before-refresh',{cancelable:true,detail})); }
      finally { window.removeEventListener('error',onError); }
      if(!proceed||handlerFailed)return {ok:false,message:detail.message||'Your current view could not be saved. Keep this window open.'};
      for(const field of edited){
        if(!field.isConnected){edited.delete(field);continue;}
        if(preserved.has(field))continue;
        if(field.isContentEditable || field.matches('textarea,input:not([type]),input:is([type=text],[type=email],[type=tel],[type=url],[type=number],[type=password],[type=date],[type=datetime-local],[type=file])') && field.value!==field.defaultValue){
          return {ok:false,message:'Finish or save the edited field before updating.'};
        }
      }
      try{
        const containers=[];
        for(const el of document.querySelectorAll('[id]')){
          if(el.scrollTop||el.scrollLeft)containers.push([el.id,el.scrollLeft,el.scrollTop]);
        }
        const expanded=Array.from(document.querySelectorAll('details[id]'),el=>[el.id,el.open]);
        const searches=Array.from(document.querySelectorAll('input[type=search][id]'),el=>[el.id,el.value]);
        const focus=document.activeElement?.id;
        history.replaceState({...history.state,appReleaseView:{route:location.href,x:scrollX,y:scrollY,containers,expanded,searches,focus,coverageDefaultVersion:detailedVersion?1:undefined}},'');
      }catch{return {ok:false,message:'Could not preserve your position. Keep this window open and retry.'};}
      return {ok:true,message:''};
    }
    const savedView=history.state?.appReleaseView;
    if(savedView?.route===location.href){
      const restore=()=>{
        for(const [id,value] of savedView.searches||[]){
          const el=document.getElementById(id);
          if(el?.matches('input[type=search]') && el.value!==value){
            el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));
          }
        }
        for(const [id,expanded] of savedView.expanded||[]){
          const el=document.getElementById(id);if(el?.matches('details'))el.open=detailedVersion&&id==='review-coverage'&&savedView.coverageDefaultVersion!==1?true:expanded;
        }
        for(const [id,x,y] of savedView.containers||[]){
          const el=document.getElementById(id);if(el){el.scrollLeft=x;el.scrollTop=y;}
        }
        if(savedView.focus)document.getElementById(savedView.focus)?.focus({preventScroll:true});
        window.scrollTo(savedView.x,savedView.y);
        try{const {appReleaseView,...rest}=history.state||{};history.replaceState(rest,'');}catch{}
      };
      if(document.readyState==='complete')requestAnimationFrame(restore);
      else window.addEventListener('load',()=>requestAnimationFrame(restore),{once:true});
    }
    function refresh(origin='manual'){
      if(navigating)return false;
      if(origin==='auto'&&(!automatic||!pending||document.hidden||window.__markTreeNativeHandoff===true))return false;
      if(origin==='auto'){
        try{
          if(sessionStorage.getItem(attemptKey)===pending.id){
            setProblem('The installed page still reports the previous build. Refresh when the new page is ready.',true);
            return false;
          }
        }catch{setProblem('Automatic updating needs tab storage to prevent repeated reloads. Refresh manually.',true);return false;}
      }
      const decision=prepareRefresh(origin);
      if(!decision.ok){blockedUntil=Date.now()+15000;setProblem(decision.message,true);return false;}
      if(pending){
        try{sessionStorage.setItem(attemptKey,pending.id);}
        catch{if(origin==='auto'){setProblem('Could not record this update attempt. Refresh manually.',true);return false;}}
      }
      navigating=true;
      try{location.reload();}
      catch{navigating=false;setProblem('The page could not reload. Try Refresh again.',true);return false;}
      setTimeout(()=>{
        if(navigating){navigating=false;setProblem('The reload did not finish. Your current view is still open.',true);}
      },8000);
      return true;
    }
    function setAutoUpdate(value){
      automatic=development&&Boolean(value);
      checkbox.checked=automatic;
      try{localStorage.setItem(preferenceKey,automatic?'on':'off');}
      catch{status.textContent='This preference applies to this window.';}
      if(pending&&automatic){blockedUntil=0;refresh('auto');}
      return automatic;
    }
    function check(manual=false){
      if(navigating)return Promise.resolve(false);
      if(manual){open();status.textContent='Checking…';}
      if(checking)return checking;
      if(!manual&&Date.now()<nextProbe)return Promise.resolve(false);
      checking=new Promise(resolve=>{
        const link=document.createElement('link'),url=new URL(release.marker,location.href);
        url.searchParams.set('check',Date.now()+'-'+(++cycle));link.rel='stylesheet';link.href=url.href;
        let done=false;
        function finish(ok){
          if(done)return;done=true;clearTimeout(timer);
          const raw=ok?getComputedStyle(probe).getPropertyValue('--app-release-marker').trim().replace(/^["']|["']$/g,''):'';
          link.remove();checking=null;
          const [id,builtAt]=raw.split('|'),date=Date.parse(builtAt);
          if(!id||!Number.isFinite(date)){
            lastCheckResult=false;lastCheckedAt=Date.now();
            nextProbe=Date.now()+Math.min(300000,5000*2**Math.min(checkFailures++,6));
            setProblem('Could not check this version. Checking again automatically.',manual);resolve(false);return;
          }
          nextProbe=0;checkFailures=0;lastCheckResult=true;lastCheckedAt=Date.now();
          if(id!==release.id&&date>currentTime){
            if(pending?.id!==id){problem='';blockedUntil=0;dismissed='';}
            pending={id,builtAt};toggle.textContent='Update available';
            if(automatic&&!document.hidden&&(manual||Date.now()>=blockedUntil))refresh('auto');
            else if(!automatic||problem){if(!panel.hidden||dismissed!==id)open();status.textContent=problem;}
          }else{
            pending=null;dismissed='';problem='';blockedUntil=0;refreshButton.hidden=true;toggle.textContent='Version';
            if(!panel.hidden){open();status.textContent='Up to date';}
          }
          updateVersionLabel();
          resolve(true);
        }
        const timer=setTimeout(()=>finish(false),5000);
        link.onload=()=>finish(true);link.onerror=()=>finish(false);document.head.append(link);
      });
      return checking;
    }
    let retryTimer;
    function retryAfterEdit(){
      if(!pending||!automatic||!blockedUntil||navigating)return;
      clearTimeout(retryTimer);
      retryTimer=setTimeout(()=>{if(pending&&automatic&&!document.hidden)refresh('auto');},1200);
    }
    for(const event of ['click','focusout','compositionend','app:update-ready'])document.addEventListener(event,retryAfterEdit);
    checkbox.onchange=()=>setAutoUpdate(checkbox.checked);
    window.addEventListener('storage',event=>{
      if(event.key!==preferenceKey)return;
      automatic=development&&event.newValue!=='off';checkbox.checked=automatic;
      if(automatic&&pending)refresh('auto');
    });
    toggle.onclick=()=>{if(!panel.hidden){open(false);return;}open();check(true);};
    function dismiss(){dismissed=pending?.id||'check';open(false);}
    shadowTray.querySelector('.dismiss').onclick=()=>{dismiss();toggle.focus({preventScroll:true});};
    shadowTray.querySelector('.check').onclick=()=>check(true);
    refreshButton.onclick=()=>refresh('manual');
    panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();dismiss();toggle.focus({preventScroll:true});}});
    window.AppUpdates={check:()=>check(true),refresh:()=>refresh('manual'),prepareRefresh,
      prepareNativeHandoff:()=>{const {ok,message}=prepareRefresh('native');return {ok,reason:message};},
      setAutoUpdate,get autoUpdate(){return automatic;},
      version:Object.freeze({app:release.app,id:release.id,builtAt:release.builtAt,channel:release.channel||'stable'})};
    window.addEventListener('focus',()=>check());
    document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
    setInterval(()=>{if(!document.hidden)check();},30000);
    check();
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
}
