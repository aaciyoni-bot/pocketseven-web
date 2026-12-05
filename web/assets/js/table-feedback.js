(() => {
 const sound=document.getElementById('table-sound');
 const haptics=document.getElementById('turn-haptics');
 const preview=document.getElementById('test-table-sound');
 const Audio=window.AudioContext||window.webkitAudioContext;
 let ctx,noise,activeTurn='',heardTurn='',feltTurn='';
 function read(key){
  try{return localStorage.getItem('ps.table.'+key)!=='off';}catch{return true;}
 }
 function save(key,value){
  try{localStorage.setItem('ps.table.'+key,value?'on':'off');}catch{}
 }
 sound.checked=read('sounds');haptics.checked=read('haptics');
 haptics.parentElement.hidden=typeof navigator.vibrate!=='function';
 sound.disabled=!Audio;preview.disabled=!Audio||!sound.checked;
 function tone(at,hz,endHz,seconds,volume,type='sine'){
  const o=ctx.createOscillator(),g=ctx.createGain();
  o.type=type;o.frequency.setValueAtTime(hz,at);o.frequency.exponentialRampToValueAtTime(endHz,at+seconds);
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,at+.005);g.gain.exponentialRampToValueAtTime(.0001,at+seconds);
  o.connect(g);g.connect(ctx.destination);o.start(at);o.stop(at+seconds);
 }
 function brush(at,hz,seconds,volume){
  if(!noise){
   noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.18),ctx.sampleRate);
   const samples=noise.getChannelData(0);for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
  }
  const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),g=ctx.createGain();
  src.buffer=noise;filter.type='bandpass';filter.frequency.setValueAtTime(hz,at);filter.frequency.exponentialRampToValueAtTime(hz*.54,at+seconds);filter.Q.value=.85;
  g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,at+.008);g.gain.exponentialRampToValueAtTime(.0001,at+seconds);
  src.connect(filter);filter.connect(g);g.connect(ctx.destination);src.start(at);src.stop(at+seconds);
 }
 function play(kind){
  if(!sound.checked||!ctx||ctx.state!=='running'||document.hidden)return false;
  const t=ctx.currentTime+.008;
  switch(kind){
   case 'turn':tone(t,587,590,.105,.12);tone(t+.12,784,780,.18,.11);break;
   case 'deal':brush(t,4000,.09,.25);brush(t+.105,3400,.08,.19);break;
   case 'fold':brush(t,2200,.13,.23);break;
   case 'check':tone(t,320,130,.055,.15);tone(t+.09,300,125,.045,.12);break;
   case 'bet':case 'raise':case 'award':{
    const count=kind==='award'?6:kind==='raise'?4:2;
    for(let i=0;i<count;i++){const start=t+i*.041;tone(start,1700+i%3*285,830,.035,.077,'triangle');brush(start,4400,.028,.11);}
    break;
   }
  }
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
   ctx||=new Audio();
   if(ctx.state==='running')alertTurn();
   else ctx.resume().then(alertTurn).catch(()=>{});
  }catch{}
 }
 for(const event of ['click','pointerup','keydown'])document.addEventListener(event,unlock,{capture:true,passive:true});
 sound.onchange=()=>{save('sounds',sound.checked);preview.disabled=!Audio||!sound.checked;if(sound.checked)unlock();};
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
  if(s.high>prev.high)return 'raise';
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
 function reset(){activeTurn='';feltTurn='';heardTurn='';}
 window.tableFeedback={update,reset};
})();
