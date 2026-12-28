from pathlib import Path
import re
import sys
base=Path(sys.argv[1])
s=base.read_text()
def change(a,b):
 global s
 if s.count(a)!=1:raise ValueError(f'{s.count(a)} matches: {a[:120]}')
 s=s.replace(a,b,1)
helper=r"""
// PocketSeven-only character tools. Uses the existing dialog, portraits and button styles.
function psCharacterGame(s={}){
 if(s.spinMode||s.demoOnly||s.isDealerChoice)return null;
 const g=s.baseGameType||'NLH',m=/^Omaha ?([4567])$/.exec(g);
 return g==='NLH'?'NLH':m?(s.omahaPotLimit===false&&m[1]!=='7'?'NLO':'PLO')+m[1]:null;
}
function psCharacterScope(user,cid){
 return user?.uid===window.fb?.auth?.currentUser?.uid&&isGodUser(user)&&canManageGame(user,'poker')&&cid===CLUB_ID?JSON.stringify([user.uid,cid]):'';
}
function usePSCharacters(user,settings,count,table,disabled){
 const h=React.createElement,cid=CLUB_ID,game=psCharacterGame(settings),scope=psCharacterScope(user,cid);
 const valid=!!scope&&!!game&&count>0&&!table?.unionId&&!table?.tournamentId&&!table?.closeRequested&&!table?.archived;
 const key=valid?JSON.stringify([scope,game,count,table?.docId||table?.id||'new']):'';
 const [data,setData]=React.useState(null),[query,setQuery]=React.useState(''),[state,setState]=React.useState(null),[open,setOpen]=React.useState(false);
 const picks=state?.key===key?state.names:[];
 React.useEffect(()=>{let active=true;setData(null);setOpen(false);setQuery('');setState(null);
  if(key)pokerCommand('pkTableManage',{op:'club-characters',clubId:cid,game,action:'read'}).then(v=>{
   if(active&&scope===psCharacterScope(user,cid)&&v?.ok===true&&v.version===1&&Array.isArray(v.favorites)&&Array.isArray(v.firstNames)&&Array.isArray(v.lastNames)&&Array.isArray(v.nicknames))setData(v);
  }).catch(()=>{});
  return()=>{active=false};
 },[key]);
 const occupied=new Set(Object.values(table?.players||{}).map(p=>p.name));
 const rows=data?Array.from(new Set([...data.favorites.map(p=>p.name),...data.nicknames,...data.firstNames.flatMap(f=>data.lastNames.map(l=>f+' '+l))])).filter(n=>n.toLowerCase().includes(query.toLowerCase())):[];
 const toggle=n=>{if(disabled||scope!==psCharacterScope(user,cid)||occupied.has(n))return;
  if(picks.includes(n))setState({key,names:picks.filter(p=>p!==n)});
  else if(count===1)setState({key,names:[n]});
  else if(picks.length<count)setState({key,names:[...picks,n]});
 };
 const btn=(txt,fn,extra={})=>h('button',{type:'button',className:'w-full mt-2 bg-slate-800 border border-white/15 text-white py-2 rounded-xl font-bold text-xs',onClick:fn,...extra},txt);
 const picker=data&&key&&h('div',{className:'mt-2'},btn(PSLanguage.text('Choose characters')+' · '+picks.length+'/'+count,()=>setOpen(!open),{disabled,'aria-expanded':open}),
  picks.length>0&&h('p',{className:'text-xs text-amber-200 mt-1'},picks.join(' · ')),
  open&&h('div',null,h('input',{type:'search',placeholder:PSLanguage.text('Search by name'),value:query,onChange:e=>setQuery(e.target.value),className:'w-full mt-2 rounded-xl bg-slate-950 border border-white/15 text-white px-3 py-2'}),
   h('div',{className:'max-h-48 overflow-y-auto'},rows.slice(0,query?75:40).map(n=>btn(h(React.Fragment,null,h('img',{src:avatarUrl({avatarSeed:data.favorites.find(p=>p.name===n)?.avatarSeed||'pt522:'+n}),width:26,height:26,alt:'',className:'inline-block mr-1 rounded-full'}),picks.includes(n)?'✓ ':'',data.favorites.some(p=>p.name===n)?'★ ':'',n),()=>toggle(n),{key:n,disabled:disabled||occupied.has(n)||(!picks.includes(n)&&count>1&&picks.length>=count),'aria-pressed':picks.includes(n)}))),
   btn(PSLanguage.text('Use selection'),()=>setOpen(false))));
 return {picker,payload:()=>{if(!picks.length)return {};if(!valid||scope!==psCharacterScope(user,cid)||picks.length>count)throw Error('Choose characters again');return {characterNames:picks,characterGame:game}}};
}
function PSSeatControls({user,tableId,settings,seat,disabled,showToast}){
 const h=React.createElement,cid=CLUB_ID,game=psCharacterGame(settings),scope=psCharacterScope(user,cid),lock=React.useRef(false);
 const [phase,setPhase]=React.useState('hidden'),[busy,setBusy]=React.useState(false),[support,setSupport]=React.useState(false);
 const key=JSON.stringify([scope,tableId,game,seat.uid,seat.name,seat.seatIndex,seat.seatStartedAt??null]);
 const live=React.useRef('');live.current=key;
 const permitted=()=>!!scope&&scope===psCharacterScope(user,cid)&&!!game&&seat.isBot===true&&!!seat.fundingUid&&!seat.leaveReq&&!seat.leavingAt&&!seat.lineupRequest;
 const command=extra=>pokerCommand('pkTableManage',{op:'club-characters',clubId:cid,game,...extra});
 const read=async()=>{const v=await command({action:'read'});if(v?.ok!==true||v.game!==game||!Array.isArray(v.favorites))throw Error('Favorites unavailable');return v.favorites.some(p=>p.name===seat.name)};
 React.useEffect(()=>{let active=true;setPhase('hidden');setSupport(false);
  if(permitted()){
   read().then(saved=>{if(active&&permitted())setPhase(saved?'done':'ready')}).catch(()=>{if(active&&permitted())setPhase('error')});
   pokerCommand('pkTableManage',{op:'seat-pause-capability',tableId}).then(r=>{if(active&&permitted()&&r?.seatPauseVersion===1)setSupport(true)}).catch(()=>{});
  }
  return()=>{active=false};
 },[key]);
 const run=async mode=>{if(lock.current||disabled||!permitted())return;lock.current=true;setBusy(true);
  const target={tableId,targetUid:seat.uid,seatIndex:seat.seatIndex,seatStartedAt:seat.seatStartedAt??null};
  try{
   if(mode==='star'){
    const v=await command({action:'star',...target});if(v?.starred!==true||v.name!==seat.name||!await read())throw Error('Favorite not confirmed');
    if(live.current===key&&permitted())setPhase('done');
   }else{
    const r=await pokerCommand('pkTableManage',{op:'bot-sitout',...target,enabled:!(seat.sitOut||seat.sitOutNext)});
    if(r?.ok!==true)throw Error('Sit out not confirmed');
   }
  }catch(e){if(live.current===key&&permitted()){if(mode==='star')setPhase('error');showToast?.(e.message,'error')}}
  finally{lock.current=false;if(live.current===key)setBusy(false)}
 };
 if(!permitted())return null;
 const btn=(label,mode,off=false)=>h('button',{type:'button',disabled:disabled||busy||off,onClick:()=>run(mode),className:'w-full mt-2 bg-slate-800 border border-white/15 text-white py-2 rounded-xl font-bold text-xs'},label);
 return h(React.Fragment,null,support&&btn(PSLanguage.text(seat.sitOut?'Back in':seat.sitOutNext?'Cancel sit-out (queued for end of hand)':'Sit out'),'pause'),
  phase!=='hidden'&&btn((phase==='done'?'★ ':'☆ ')+PSLanguage.text(phase==='done'?'Saved to favorites':phase==='error'?'Retry':'Save to favorites'),'star',phase==='done'));
}
"""
change('function BotBuyInDialog({settings,count,fill,onClose,onConfirm}){',helper+'\nfunction BotBuyInDialog({settings,count,fill,onClose,onConfirm,user,table}){\n  const choices=usePSCharacters(user,settings,count,table,false);')
change('if(valid)onConfirm(Number(value));','if(valid)onConfirm(Number(value),choices.payload());')
change("h(BotBuyInField,{settings,value,onChange:setValue}),","h(BotBuyInField,{settings,value,onChange:setValue}),choices.picker,")
change("const botCount = Number(seats) - Number(vacancies);","const botCount = Number(seats) - Number(vacancies);\n  const choices=usePSCharacters(user,{baseGameType:game,omahaPotLimit:true},botCount,null,busy);")
change("botCount:vacancies === '0' ? 'full' : botCount});","botCount:vacancies === '0' ? 'full' : botCount,...choices.payload()});")
change("      valid && React.createElement('p', {'aria-label':PSLanguage.text(\"Initial bot funding\")","      choices.picker,valid && React.createElement('p', {'aria-label':PSLanguage.text(\"Initial bot funding\")")
change("const fillFromLobby=async(t,amount,expectedSeats)=>{","const fillFromLobby=async(t,amount,expectedSeats,choice={})=>{")
change("tableId:id,op:'fillbots',amount,expectedSeats}","tableId:id,op:'fillbots',amount,expectedSeats,...choice}")
change("key:fillTableId,settings:fillTable.settings||{},fill:true,","key:fillTableId,settings:fillTable.settings||{},fill:true,user,table:fillTable,")
change("onConfirm:amount=>fillFromLobby(fillTable,amount,(fillTable.settings?.maxPlayers||6)-Object.keys(fillTable.players||{}).length)","onConfirm:(amount,choice)=>fillFromLobby(fillTable,amount,(fillTable.settings?.maxPlayers||6)-Object.keys(fillTable.players||{}).length,choice)")
change("const handleAddBot = async (fill=false,amount,expectedSeats) => {","const handleAddBot = async (fill=false,amount,expectedSeats,choice={}) => {")
change("...(expectedSeats!==undefined?{expectedSeats}:{})});showToast(fill?","...(expectedSeats!==undefined?{expectedSeats}:{}),...choice});showToast(fill?")
change("React.createElement(BotBuyInDialog,{settings:setts,fill:botEntry.fill,","React.createElement(BotBuyInDialog,{settings:setts,fill:botEntry.fill,user,table:tableState,")
change("onConfirm:amount=>handleAddBot(botEntry.fill,amount,botEntry.fill?(setts.maxPlayers||6)-Object.keys(players).length:undefined)","onConfirm:(amount,choice)=>handleAddBot(botEntry.fill,amount,botEntry.fill?(setts.maxPlayers||6)-Object.keys(players).length:undefined,choice)")
change("  guardControl,\n  onBotTopUp,","  guardControl,\n  botSitControl,\n  onBotTopUp,")
change("    lineupActions,\n    React.createElement(\"div\", {","    botSitControl,lineupActions,\n    React.createElement(\"div\", {")
change("    lineupActions:lineupSeat && React.createElement(","    botSitControl:canSetLineup && !unionShared && players[peek.uid]?.isBot===true && React.createElement(PSSeatControls,{key:tableDocId+':'+peek.uid,user,tableId:tableDocId,settings:setts,seat:players[peek.uid],disabled:lineupBusy,showToast}),\n    lineupActions:lineupSeat && React.createElement(")
change("['bot-seat','bot-rotation'].includes(data?.op)","['bot-seat','bot-rotation','bot-sitout','seat-pause-capability','club-characters'].includes(data?.op)")
change("(tableState.tournamentId || fixedLineup && p.isBot) ? PSLanguage.text(\"Sit out\")","(tableState.tournamentId || !Number.isFinite(p.sitOutAt) || p.sitOutAt<=0 || fixedLineup && p.isBot && p.operatorSitOut!==true) ? PSLanguage.text(\"Sit out\")")
Path(sys.argv[2]).write_text(s)
print('PocketSeven UI feature candidate: existing styles and layout untouched')
