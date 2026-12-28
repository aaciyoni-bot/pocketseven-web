/* PS: shared, fail-closed update gate. Never write to a game or wallet. */
(function(w){
 'use strict';
 const surfaces='.poker-room,.card-game-room,.w491-game,.ww-game,.ft-overlay,.wx-practice,.additional-table-lobby,dialog.wg501[open],dialog.pt-cup513-surface[open],dialog.pt-rummy514[open][data-full="true"],iframe[src^="casino/world483.html"]';
 let scene='auth',world=null,epoch=0,wasActive=false;
 const view=()=>String(scene||w.__pkAppView||'auth');
 const active=()=>view().endsWith('-table')||String(w.__pkAppView||'').endsWith('-table')||!!document.querySelector(surfaces);
 const notify=()=>w.dispatchEvent(new Event('pk-update-context-PS'));
 function sync(){const playing=active();document.documentElement.toggleAttribute('data-pk-playing-PS',playing);if(playing!==wasActive){wasActive=playing;epoch++;notify();}}
 function setView(v){const changed=scene!==v;if(changed){scene=v;epoch++}sync();if(changed)notify()}
 function setWorld(v){const next=v?{uid:String(v.uid||''),safe:v.safe===true}:null;
   const changed=JSON.stringify(next)!==JSON.stringify(world);if(changed){world=next;epoch++}sync();if(changed)notify();}
 const resume=()=>{try{return w.localStorage.getItem('pkResume')}catch{return 'unknown'}};
 function localSafe(v=view(),allowResume=false){
   if(document.hidden||active()||!['auth','clubs','lobby','world'].includes(String(v)))return false;
   if(!allowResume&&resume())return false;
   if(v==='world'&&(!world?.safe||world.uid!==w.fb?.auth?.currentUser?.uid))return false;
   return true;
 }
 function livePlayer(t,uid){const p=t?.players?.[uid];return !!p&&!t.archived&&!t.spinDone&&!t.tournament?.finished&&!t.tournament?.cancelled&&!p.left&&!['left','out'].includes(p.status)}
 function bounded(p,ms=8000){let timer;return Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('timeout')),ms)})]).finally(()=>clearTimeout(timer))}
 async function clearStaleResume(){
   try{
     const saved=resume(),f=w.fb,uid=f?.auth?.currentUser?.uid;
     if(!saved||!uid||!f.getDocFromServer||!localSafe(view(),true))return !saved;
     if(w.localStorage.getItem('pkUnionResume_'+uid))return false;
     const generation=epoch,r=await bounded(f.getDocFromServer(f.doc(f.db,'tables',saved)));
     if(epoch!==generation||f.auth.currentUser?.uid!==uid||resume()!==saved||!localSafe(view(),true))return false;
     if(r.exists()&&livePlayer(r.data(),uid))return false;
     w.localStorage.removeItem('pkResume');return true;
   }catch{return false}
 }
 async function verify(){
   const stamp=epoch;
   try{
     const f=w.fb;if(!f?.auth?.authStateReady||!localSafe(view(),true))return false;
     await bounded(f.auth.authStateReady());
     const uid=f.auth.currentUser?.uid;
     if(resume()&&(!uid||!await clearStaleResume()))return false;
     if(!localSafe()||stamp!==epoch)return false;
     if(!uid)return !f.auth.currentUser&&stamp===epoch&&localSafe();
     const a=await bounded(f.getDocs(f.query(f.collection(f.db,'memberships'),f.where('uid','==',uid))));
     if(a.metadata.fromCache||f.auth.currentUser?.uid!==uid||stamp!==epoch||!localSafe())return false;
     const clubs=[...new Set(a.docs.map(x=>x.data()).filter(x=>x.status==='approved').map(x=>x.clubId))];
     if(clubs.some(x=>typeof x!=='string'||!x))return false;
     const rows=await bounded(Promise.all(clubs.map(clubId=>f.fx('pkCanInstallUpdate',{clubId}))),12000);
     return rows.every((r,i)=>r?.allowed===true&&r.uid===uid&&r.clubId===clubs[i])&&f.auth.currentUser?.uid===uid&&stamp===epoch&&localSafe();
   }catch{return false}
 }
 // Any interaction or view change invalidates a pending automatic restart.
 for(const e of ['pointerdown','keydown','touchstart'])document.addEventListener(e,()=>{epoch++},{capture:true,passive:true});
 document.addEventListener('visibilitychange',()=>{epoch++;sync();notify()});
 function observe(){if(!document.body)return;new MutationObserver(records=>{
   if(records.some(r=>r.type==='attributes'||[...r.addedNodes,...r.removedNodes].some(el=>el.nodeType===1&&(el.matches(surfaces)||el.querySelector(surfaces)))))sync()
 }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','data-full']});sync()}
 if(document.body)observe();else document.addEventListener('DOMContentLoaded',observe,{once:true});
 w.PokerUpdateSafetyPS={active,localSafe,verify,clearStaleResume,setView,setWorld,stamp:()=>epoch};
})(window);

/* Refresh the app shell without clearing sign-in, saved settings or game data. */
(function(root){
  'use strict';
  const current=Number(document.querySelector('meta[name="app-version"]')?.content)||345;
  let view='auth',latest=current,checking,registration,banner,message,button,applying=false,verified=false;
  // A nested table can cover WORLD or a club without changing the parent route.
  const surfaces=[
    '.poker-room','.card-game-room','.w491-game','.ww-game','.ft-overlay','.wx-practice',
    '.additional-table-lobby','dialog.wg501[open]','dialog.pt-cup513-surface[open]',
    'dialog.pt-rummy514[open][data-full="true"]','iframe[src^="casino/world483.html"]'
  ].join(',');
  const atTable=()=>root.PokerUpdateSafetyPS?.active()===true || String(view).endsWith('-table') ||
    String(root.__pkAppView||'').endsWith('-table') || !!document.querySelector(surfaces);
  const pending='A new version is ready.';
  const paused='Return to the lobby before updating.';
  const dismissalKey='psDismissedWebRelease';
  let dismissed=0, changes, active=false, generation=0, autoPending=false, nextAuto=0;
  try { dismissed=Number(root.localStorage.getItem(dismissalKey))||0; } catch {}
  const hide=()=>{if(banner)banner.hidden=true;};
  const eligible=()=>verified && latest>current && latest!==dismissed;
 const canAuto=()=>verified&&latest>current&&!atTable()&&!applying&&root.PokerUpdateSafetyPS?.localSafe(view,true);
 function autoInstall(){
   if(autoPending||!canAuto()||Date.now()<nextAuto)return;
   autoPending=true;const scheduled=root.PokerUpdateSafetyPS?.stamp();
   setTimeout(async()=>{
     try{
       if(!canAuto()||scheduled!==root.PokerUpdateSafetyPS?.stamp())return;
       nextAuto=Date.now()+30000;
       await apply(false,true);
     }finally{autoPending=false;if(canAuto()&&Date.now()>=nextAuto)autoInstall();}
   },700);
 }
  const inLobby=()=>['clubs','lobby','world'].includes(root.__pkAppView||view);
  function dismiss(){
    if(latest>current&&verified){
      dismissed=latest;
      try {root.localStorage.setItem(dismissalKey,String(latest));} catch {}
    }
    hide();
    reconcile();
  }
  // Listen only while there is a prompt, deferred release or pending install.
  // Portal transitions do not all call setView. Never observe card animations or clocks.
  function observe(){
    if(!document.body||!root.MutationObserver)return;
    if(!changes){
      changes=new root.MutationObserver(records=>{
        for(const record of records){
          if(record.type==='attributes'||[...record.addedNodes,...record.removedNodes].some(el=>
            el.nodeType===1 && (el.matches(surfaces)||el.querySelector(surfaces)))){
            reconcile();return;
          }
        }
      });
      changes.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['open','data-full']});
    }
  }
  function reconcile(){
    const playing=atTable();
    if(playing&&!active)generation++;
    active=playing;
    if(playing)hide();
    else if(eligible()&&inLobby()&&!applying&&(!banner||banner.hidden))render(pending);
    else if(!inLobby()&&banner&&!banner.hidden&&message.textContent===pending)hide();
    if(checking||eligible()||applying||(banner&&!banner.hidden))observe();
    else if(changes){changes.disconnect();changes=null;}
    if(canAuto())autoInstall();
  }
  const offline='Could not check for updates. Check your connection and try again.';
  async function read(url,format){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
    try{
      const response=await fetch(url,{cache:'no-store',signal:controller.signal});
      if(!response.ok)throw Error('Update unavailable');
      return await response[format]();
    }finally{clearTimeout(timer);}
  }
  function render(text){
    if(atTable()){hide();return;}
    observe();
    if(!banner){
      banner=document.createElement('aside');banner.className='app-update-notice';banner.setAttribute('aria-label','App update');
      message=document.createElement('span');message.setAttribute('role','status');
      button=document.createElement('button');button.type='button';button.addEventListener('click',()=>apply(true));
      const close=document.createElement('button');close.type='button';close.textContent='×';close.setAttribute('aria-label','Dismiss update notice');close.addEventListener('click',dismiss);
      banner.append(message,button,close);document.body.append(banner);
    }
    banner.hidden=false;
    message.textContent=text||pending;
    button.textContent=applying?'Loading update…':latest>current?'Update now':'Reload app';
    button.hidden=!verified;button.disabled=atTable()||applying;
    const output=document.getElementById('repair-status');if(output)output.textContent=message.textContent;
  }
  async function check(manual=false, reloading=false){
    if(document.hidden&&!manual)return;
    const started=generation, blocked=atTable();
    if(manual||reloading)observe();
    if(!checking)checking=(async()=>{
      try{
        registration?.update().catch(()=>{});
        // A fresh URL also avoids an old CDN response at the installed app's origin.
        const release=await read('assets/release.json?check='+Date.now(),'json'),version=Number(release.version);
        if(!Number.isSafeInteger(version)||version<1)throw Error('Invalid release');
        verified=true;latest=version;
      }catch(_){verified=false;}
    })().finally(()=>checking=null);
    await checking;
    if(!verified){
      if(manual&&!blocked&&started===generation)render(offline);
      else if(!applying)hide();
      reconcile();
      return offline;
    }
    if(atTable()||blocked||started!==generation){
      reconcile();
      return latest>current?paused:'You’re up to date · v'+current;
    }
    if(manual&&latest>current)return apply();
    const result=latest>current?pending:'You’re up to date · v'+current;
    if(manual)render(result);
    else if(latest<=current&&banner&&message.textContent===pending)hide();
    reconcile();
    return result;
  }
  async function apply(force=false,automatic=false){
    if(atTable()){reconcile();return paused;}
    const started=generation, safety=root.PokerUpdateSafetyPS, stamp=safety?.stamp();
    if(applying)return 'Loading the latest app…';
    if(!verified)return offline;
    if(!force&&latest<=current)return 'You’re up to date · v'+current;
    applying=true;
    try{
      if(!safety||!await safety.verify()||atTable()||started!==generation||stamp!==safety.stamp()){
        if(!automatic&&!atTable())render(paused);
        return paused;
      }
      render('Loading the latest app…');
      const url=new URL(root.location.href);
      if(url.pathname.endsWith('/update.html'))url.pathname=url.pathname.slice(0,-'update.html'.length);
      // Keep v=lobby and other navigation parameters; appVersion is separate.
      url.searchParams.set('appVersion',String(latest));url.searchParams.set('reload',String(Date.now()));
      const html=await read(url.href,'text');
      const match=html.match(/<meta\s+name=["']app-version["']\s+content=["'](\d+)["']/i);
      if(!match||Number(match[1])<latest)throw Error('The latest app is not available yet');
      // A player can enter a table while the network request is pending.
      if(atTable()||started!==generation||stamp!==safety.stamp()||!safety.localSafe()){hide();return paused;}
      root.location.replace(url.href);
      return 'Starting the updated game…';
    }catch(_){if(atTable()||started!==generation){hide();return paused;}const result='The update could not load. Check your connection and try again.';render(result);return result;}
    finally{applying=false;if(button){button.disabled=atTable();button.textContent=latest>current?'Update now':'Reload app';}reconcile();}
  }
  const reload=async()=>{const started=generation,blocked=atTable();await check(false,true);if(blocked||atTable()||started!==generation)return paused;if(!verified){render(offline);return offline;}return apply(true);};
  root.PokerAppUpdate={version:current,check,reload,setView(next){view=next;root.PokerUpdateSafetyPS?.setView(next);reconcile();}};
  function start(){
    // A stuck registration must never prevent the version check from starting.
    if('serviceWorker' in navigator){
      navigator.serviceWorker.register('./sw.js?v='+String(current),{updateViaCache:'none'}).then(r=>{registration=r;}).catch(()=>{});
      navigator.serviceWorker.addEventListener?.('controllerchange',()=>check());
      navigator.serviceWorker.addEventListener?.('message',event=>{if(event.data?.type==='POCKETSEVEN_RELEASE')check();});
    }
    document.getElementById('repair-update')?.addEventListener('click',reload);
    check();
  }
  if(document.readyState==='complete')start();else root.addEventListener('load',start,{once:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)check();});
  for(const event of ['pageshow','focus','online'])root.addEventListener(event,()=>check());
  root.addEventListener('pk-update-context-PS',reconcile);
  setInterval(()=>{if(!document.hidden){check();reconcile();}},15000);
})(window);
