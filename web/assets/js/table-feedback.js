(() => {
 import('./table-cards.js?v=fan23').catch(() => {});
 const sound=document.getElementById('table-sound');
 const haptics=document.getElementById('turn-haptics');
 const preview=document.getElementById('test-table-sound');
 const Audio=window.AudioContext||window.webkitAudioContext;
 const audioPath=new URL('../audio/',document.currentScript.src);
 const files={turn:'attention',deal:'card_dealt',fold:'fold',check:'check',bet:'bet',raise:'raise',award:'chips_from_pot'};
 const buffers=new Map(),pending=new Map();
 let ctx,activeTurn='',heardTurn='',feltTurn='',generation=0;
 function read(key){
  try{return localStorage.getItem('ps.table.'+key)!=='off';}catch{return true;}
 }
 function save(key,value){
  try{localStorage.setItem('ps.table.'+key,value?'on':'off');}catch{}
 }
 sound.checked=read('sounds');haptics.checked=read('haptics');
 haptics.parentElement.hidden=typeof navigator.vibrate!=='function';
 sound.disabled=!Audio;preview.disabled=!Audio||!sound.checked;
 function load(kind){
  if(buffers.has(kind))return Promise.resolve(buffers.get(kind));
  if(!pending.has(kind)){
   const url=new URL(files[kind]+'.mp3',audioPath);
   const request=fetch(url).then(response=>{
    if(!response.ok)throw new Error('Audio unavailable');
    return response.arrayBuffer();
   }).then(data=>ctx.decodeAudioData(data)).then(buffer=>{
    buffers.set(kind,buffer);
    return buffer;
   }).catch(()=>null).finally(()=>pending.delete(kind));
   pending.set(kind,request);
  }
  return pending.get(kind);
 }
 function play(kind){
  if(!sound.checked||!ctx||ctx.state!=='running'||document.hidden)return false;
  const version=generation,turn=activeTurn,started=performance.now();
  function start(buffer){
   if(!buffer||!sound.checked||document.hidden||version!==generation||ctx.state!=='running')return;
   if(kind==='turn'?turn!==activeTurn:performance.now()-started>600)return;
   const source=ctx.createBufferSource();
   source.buffer=buffer;source.connect(ctx.destination);source.start();
  }
  if(buffers.has(kind))start(buffers.get(kind));
  else load(kind).then(buffer=>{
   if(!buffer&&kind==='turn'&&version===generation&&turn===activeTurn){heardTurn='';return;}
   start(buffer);
  });
  return true;
 }
 function alertTurn(){
  if(!activeTurn||document.hidden)return;
  if(heardTurn!==activeTurn&&play('turn'))heardTurn=activeTurn;
  if(feltTurn!==activeTurn&&haptics.checked&&typeof navigator.vibrate==='function'&&navigator.userActivation?.hasBeenActive!==false){
   if(navigator.vibrate([110,65,100]))feltTurn=activeTurn;
  }
 }
 function unlock(){
  if(!sound.checked||!Audio){alertTurn();return;}
  try{
   if(!ctx){
    ctx=new Audio();
    for(const kind of Object.keys(files))load(kind);
   }
   if(ctx.state==='running')alertTurn();
   else ctx.resume().then(alertTurn).catch(()=>{});
  }catch{}
 }
 for(const event of ['click','pointerup','keydown'])document.addEventListener(event,unlock,{capture:true,passive:true});
 sound.onchange=()=>{generation++;save('sounds',sound.checked);preview.disabled=!Audio||!sound.checked;if(sound.checked)unlock();};
 haptics.onchange=()=>{save('haptics',haptics.checked);if(!haptics.checked)navigator.vibrate?.(0);};
 preview.onclick=async()=>{unlock();if(ctx){try{await ctx.resume();play('turn');}catch{}}};
 function turnKey(s){
  const me=s.seats?.find(p=>p.seat===s.own);
  if(!me||me.leaving||me.sittingOut||s.membership!=='approved')return '';
  const hand=s.handNo??String(s.stamp||'').split('/')[0];
  if(s.canChoose)return hand+'/choose';
  if(s.phase==='discard'&&me.status==='active'&&me.cards?.length===3)return hand+'/discard';
  if(!['preflop','flop','turn','river'].includes(s.phase)||s.turn!==me.seat||me.status!=='active'||me.stack<=0)return '';
  return [hand,s.phase,me.seat,s.turnBegan??s.high].join('/');
 }
 function actionSound(prev,s){
  if(s.phase==='showdown'&&prev.phase!=='showdown'&&s.winners)return 'award';
  if((s.handNo!=null&&s.handNo!==prev.handNo&&s.phase!=='waiting')||s.board.length>prev.board.length||
     (s.phase==='preflop'&&prev.phase!=='preflop'))return 'deal';
  if(s.high>prev.high)return prev.high>0?'raise':'bet';
  for(const p of s.seats){
   const old=prev.seats.find(q=>q.seat===p.seat);
   if(!old)continue;
   if(p.status==='folded'&&old.status!=='folded')return 'fold';
   if(p.bet>old.bet)return 'bet';
   if(p.action==='Check'&&(old.action!=='Check'||(prev.turn===p.seat&&s.turn!==prev.turn)))return 'check';
  }
 }
 function update(prev,s){
  const key=turnKey(s);
  if(key!==activeTurn){heardTurn='';feltTurn='';activeTurn=key;}
  if(!document.hidden&&prev){const effect=actionSound(prev,s);if(effect)play(effect);}
  alertTurn();
 }
 function reset(){generation++;activeTurn='';feltTurn='';heardTurn='';}
 window.tableFeedback={update,reset};
})();
