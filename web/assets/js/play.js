const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const clubId=params.get('club')||'main', game=params.get('game')||'NLH';
const labels={NLH:'No-Limit Hold’em',PLO:'4-card Omaha',PLO5:'5-card Omaha',PLO6:'6-card Omaha',PINE:'Pineapple'};
const tableId=params.get('table')||undefined;
$('back-club').href='../?'+new URLSearchParams({club:clubId});
const points=[[30,84],[13,56],[23,22],[62,15],[85,40],[82,75]];
let state=null,busy=false,user=null,timer,raiseStamp=null,pendingView=null;
function toggleRaise(open){
 $('raise-form').hidden=!open;$('raise-action').setAttribute('aria-expanded',String(open));$('raise-action').textContent=open?'Raise '+$('raise').value:'Raise';
}
function setRaise(value){
 $('raise').value=value;$('raise-range').value=value;if(!$('raise-form').hidden)$('raise-action').textContent='Raise '+value;
}
$('raise-range').oninput=()=>setRaise($('raise-range').value);
$('raise').oninput=()=>{$('raise-range').value=$('raise').value;$('raise-action').textContent='Raise '+$('raise').value;};
$('close-raise').onclick=()=>toggleRaise(false);
$('raise-action').onclick=()=>{if($('raise-form').hidden)toggleRaise(true);else $('raise-form').requestSubmit();};
document.querySelectorAll('[data-size]').forEach(b=>{b.onclick=()=>{
 const me=state?.seats.find(p=>p.seat===state.own);if(!me)return;
 const lo=Number($('raise').min),hi=Number($('raise').max),fraction=Number(b.dataset.size);
 const target=b.dataset.size==='min'?lo:state.high+(state.pot+Math.max(0,state.high-me.bet))*fraction;
 setRaise(Math.min(hi,Math.max(lo,Math.round(target*100)/100)));
};});
const grid=$('menu-grid');
function tile(id,label,icon,panel){
 const button=document.createElement('button');
 button.id=id;
 button.type='button';
 button.textContent=label;
 button.dataset.icon=icon;
 grid.append(button);
 if(panel)button.onclick=()=>{
  const details=panel.tagName==='DETAILS';
  if(details)panel.open=!panel.open;
  else panel.hidden=!panel.hidden;
  panel.scrollIntoView({block:'nearest'});
 };
 return button;
}
tile('lobby-tile','Back to lobby','lobby').onclick=()=>location.assign($('back-club').href);
tile('info-tile','Table details','info',$('table-facts'));
tile('straddle-tile','Straddle','straddle').hidden=true;
tile('pause-seat','Sit out','pause').hidden=true;
tile('chips-tile','Add chips','chips',$('topup')).hidden=true;
tile('history-tile','History','history',$('hand-log').parentElement);
tile('style-tile','My table','look',$('appearance'));
tile('sound-tile','Audio','audio',$('table-feedback'));
const newTable=tile('create-tile','New table','create');
newTable.hidden=true;
newTable.onclick=()=>location.assign('../?'+new URLSearchParams({club:clubId,panel:'cash'}));
tile('requests-tile','Requests','requests',$('manager')).hidden=true;
for(const id of ['profile-link','reports-link','manage-link','private-link','leave'])grid.append($(id));
let chatOpening=0,bubbleTimer;
$('open-chat').onclick=()=>openChat();
async function openChat(target){
 const opening=++chatOpening,viewer=user,select=$('chat-voice');
 select.replaceChildren(new Option('Myself',''));$('voice-label').hidden=true;$('chat-error').textContent='';
 $('chat-panel').showModal();$('chat-log').scrollTop=$('chat-log').scrollHeight;
 try{
  const result=await window.fb.fx('psClubPlay',{op:'chatVoices',clubId,game,tableId});
  if(opening!==chatOpening||viewer!==user||!$('chat-panel').open)return;
  for(const v of result.voices||[])select.add(new Option(v.name+' · Seat '+(v.seat+1),v.id));
  $('voice-label').hidden=select.length<2;
  if(target){
   select.value=target;
   if(!select.value)$('chat-error').textContent='Seat unavailable. Choose a sender.';
  }
 }catch{}
};
function paintChatBubbles(s){
 clearTimeout(bubbleTimer);
 const rail=$('rail-chat');rail.hidden=true;rail.textContent='';
 const now=s.chatTime??Date.now(),expiries=[];
 const recent=new Map();
 for(const m of s.chat||[]){
  const left=5000-(now-m.at);
  if(m.text&&left>0&&left<=5000)recent.set(m.seat??'rail',{m,left});
 }
 for(const [seat,{m,left}] of recent){
  const host=Number.isInteger(seat)?$('seats').querySelector('[data-seat="'+seat+'"]'):null;
  let bubble;
  if(host){
   bubble=document.createElement('span');bubble.className='seat-bubble';bubble.dir='auto';bubble.textContent=m.text;host.append(bubble);
  }else{bubble=rail;rail.textContent=m.name+' · '+m.text;rail.hidden=false;}
  expiries.push({bubble,until:performance.now()+left});
 }
 function expire(){
  const now=performance.now();let next=Infinity;
  for(const {bubble,until} of expiries){if(until<=now)bubble.hidden=true;else next=Math.min(next,until-now);}
  if(Number.isFinite(next))bubbleTimer=setTimeout(expire,Math.ceil(next));
 }
 expire();
}
$('close-chat').onclick=()=>$('chat-panel').close();
$('private-link').href='../?'+new URLSearchParams({club:clubId,panel:'private'});
$('manage-link').href='../?'+new URLSearchParams({club:clubId,panel:'manage'});
$('open-tools').onclick=async()=>{
 $('topup').hidden=true;
 $('tools-panel').showModal();
 const current=user;
 $('private-link').hidden=true;
 if(current)window.fb.fx('psClubPlay',{op:'accessView'}).then(v=>{
  if(user!==current)return;
  $('private-link').hidden=v.available!==true;
  if(!v.available)window.tableDesk.auth(null);
 }).catch(()=>{});
 if(state?.isOwner||state?.membership!=='approved')return;
 const viewer=user;
 try{
  const permissions=await window.fb.fx('psClubPlay',{op:'list',clubId});
  if(viewer===user)$('manage-link').hidden=!(permissions.isOwner||permissions.canOpen);
 }catch{$('manage-link').hidden=true;}
};
$('close-tools').onclick=()=>$('tools-panel').close();
$('tools-panel').addEventListener('click',e=>{if(e.target===$('tools-panel')){const box=e.target.getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)e.target.close();}});
if(document.fullscreenEnabled&&document.documentElement.requestFullscreen){
 const button=$('fullscreen');button.hidden=false;button.onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{$('error').textContent='Full screen is unavailable in this browser.';}};
 document.addEventListener('fullscreenchange',()=>{const label=document.fullscreenElement?'Exit full screen':'Full screen';button.title=label;button.setAttribute('aria-label',label);});
}

const styleSets=[
 ['felt-options','felt',{Original:'none',Green:'hue-rotate(302deg)',Blue:'hue-rotate(28deg)',Burgundy:'hue-rotate(166deg)',Purple:'hue-rotate(85deg)'}],
 ['back-options','back',{Teal:'#35606a',Blue:'#355d9a',Red:'#984650',Gold:'#988348'}],
 ['suit-options','suits',{'4-color':'four','Red / Black':'two'}]
];
for(const [container,key,values] of styleSets){
 const holder=$(container);let selected;
 try{selected=localStorage.getItem('pocketseven.table.'+key);}catch{}
 function apply(label){
  const value=values[label];
  if(key==='felt')document.querySelector('.table-felt').style.filter=value;
  if(key==='back')document.body.style.setProperty('--back-color',value);
  if(key==='suits')document.body.dataset.suits=value;
  for(const b of holder.children)b.setAttribute('aria-pressed',String(b.textContent===label));
 }
 for(const label of Object.keys(values)){const b=document.createElement('button');b.type='button';b.textContent=label;
  b.onclick=()=>{apply(label);try{localStorage.setItem('pocketseven.table.'+key,label);}catch{}};holder.append(b);}
 apply(Object.hasOwn(values,selected)?selected:Object.keys(values)[0]);
}
for(const symbol of ['🙂','👏','👍','♥','🏆']){
 const button=document.createElement('button');button.type='button';button.textContent=symbol;button.onclick=()=>{const input=$('send-chat').elements.text;input.value=(input.value+symbol).slice(0,200);input.focus();};$('chat-emoji').append(button);
}
const ranks=['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
function card(c){
 const el=document.createElement('span');el.className='card-face'+('♥♦'.includes(c.suit)?' red':'');
 const index=ranks.indexOf(c.val==='T'?'10':String(c.val));
 if(index>=0 && ['♣','♦','♥','♠'].includes(c.suit)) {
  el.classList.add('deck-face');
  el.style.setProperty('--rank-position',(100*index/(ranks.length-1))+'%');
 }
 const rank=document.createElement('b'),suit=document.createElement('span');rank.textContent=c.val;suit.textContent=c.suit;el.dataset.suit=c.suit;el.append(rank,suit);return el;
}
const formatChips=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
let watching=false,entryLimits=null,seating=false;
$('entry-back').href=$('back-club').href;
function chooseAmount(n){
 if(!entryLimits)return;
 const {min,cap}=entryLimits;
 const value=Math.max(min,Math.min(cap,Math.round(n)));
 $('amount').value=value.toFixed(2);$('buy-range').value=value;
}
function updateEntry(s,approved,me){
 $('supervision-notice').hidden=!s.room?.supervised;
 const eligible=approved&&!me&&!s.eventId;
 $('show-buyin').hidden=!eligible;
 if(!eligible){if($('entry-panel').open)$('entry-panel').close();entryLimits=null;return;}
 const room=s.room||{},min=room.minBuyIn??200,max=room.maxBuyIn??1000,sb=room.blinds??5;
 const cap=Math.max(min,Math.min(max,Math.floor(s.balance??0))),full=room.maxPlayers!=null&&s.seats.length>=room.maxPlayers;
 const initial=!entryLimits,changed=initial||entryLimits.min!==min||entryLimits.cap!==cap;
 entryLimits={min,cap,step:Math.max(1,Math.round(2*sb))};
 $('entry-blinds').textContent=sb+'/'+(2*sb);$('entry-balance').textContent=formatChips.format(s.balance??0);
 for(const field of [$('amount'),$('buy-range')]){field.min=min;field.max=cap;}
 if(initial)chooseAmount(100*sb);else if(changed)chooseAmount(Number($('amount').value)||min);
 $('buy-min').textContent='Min '+formatChips.format(min);$('buy-max').textContent='Max '+formatChips.format(max);
 $('sit').disabled=seating||full||s.balance<min;
 const message=full?'Table full. You can spectate.':s.balance<min?'Your club balance is below the minimum buy-in.':'';
 if($('seat-message').dataset.reason!==message){$('seat-message').textContent=message;$('seat-message').dataset.reason=message;}
 if(!watching&&!$('entry-panel').open)$('entry-panel').showModal();
}
$('buy-range').oninput=()=>chooseAmount(Number($('buy-range').value));
$('amount').oninput=()=>{$('buy-range').value=$('amount').value;};
$('amount').onblur=()=>chooseAmount(Number($('amount').value)||entryLimits?.min||0);
$('decrease').onclick=()=>chooseAmount(Number($('amount').value)-entryLimits.step);
$('increase').onclick=()=>chooseAmount(Number($('amount').value)+entryLimits.step);
$('spectate').onclick=()=>{watching=true;$('entry-panel').close();};
$('entry-panel').addEventListener('cancel',()=>{watching=true;});
$('show-buyin').onclick=()=>{watching=false;$('entry-panel').showModal();};
const chipTiers=[
 [5000,'#3787ba'],[1000,'#c78c23'],[500,'#8b58ba'],[100,'#3b4657'],
 [25,'#298365'],[5,'#be443f'],[1,'#c3c8cc'],[0.25,'#d38a55'],[0.01,'#56979d']
];
function chipPile(amount){
 const pile=document.createElement('span');pile.className='chip-pile';pile.setAttribute('aria-hidden','true');
 let cents=Math.round(amount*100);
 if(!Number.isSafeInteger(cents)||cents<=0)return pile;
 const maxColumns=amount>=1000?3:amount>=25?2:1,columns=[];
 for(const [value,color] of chipTiers){
  if(amount>=100&&value>amount/4)continue;
  const unit=Math.round(value*100),count=Math.floor(cents/unit);
  if(!count)continue;
  cents%=unit;
  columns.push({color,count});
 }
 // Keep the amount readable at phone scale while showing the dominant denominations.
 const shown=columns.slice(0,maxColumns);
 const biggest=shown[0];
 while(shown.length<maxColumns&&biggest.count>1){
  const portion=Math.floor(biggest.count/2);biggest.count-=portion;shown.push({color:biggest.color,count:portion});
 }
 for(const {color,count} of shown){
  const stack=document.createElement('span');stack.className='chip-column';stack.style.setProperty('--chip-ink',color);
  const layers=Math.min(count,5);
  for(let k=0;k<layers;k++){const disc=document.createElement('i');disc.style.setProperty('--layer',k);stack.append(disc);}
  pile.append(stack);
 }
 return pile;
}
function paintWagers(s){
 const holder=$('felt-wagers'),stage=holder.parentElement,stageBox=stage.getBoundingClientRect();
 holder.replaceChildren();
 if(!stageBox.width||!stageBox.height)return;
 const region=el=>{const b=el.getBoundingClientRect();return {x:b.left-stageBox.left,y:b.top-stageBox.top,w:b.width,h:b.height};};
 const overlaps=(a,b)=>Math.max(0,Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y));
 const obstacles=[...stage.querySelectorAll('.live-seat,.pot,#board .card-face,#extra-boards .card-face')].map(region);
 const wagers=[];
 for(const p of s.seats){
  if(!(p.bet>0))continue;
  const seat=$('seats').querySelector('[data-seat="'+p.seat+'"]');
  if(!seat)continue;
  const badge=document.createElement('span');badge.className='felt-wager';badge.dataset.seat=p.seat;
  const label=document.createElement('b');label.textContent=p.bet.toLocaleString('en-US');
  badge.append(chipPile(p.bet),label);holder.append(badge);wagers.push({badge,seat});
 }
 const sizes=wagers.map(({badge,seat})=>({w:badge.offsetWidth,h:badge.offsetHeight,seat:region(seat)}));
 wagers.forEach(({badge},i)=>{
  const {w,h,seat}=sizes[i],sx=seat.x+seat.w/2,sy=seat.y+seat.h/2;
  const dx=stageBox.width/2-sx,dy=stageBox.height*.48-sy,dist=Math.hypot(dx,dy)||1;
  let best,score=Infinity;
  for(const factor of [.43,.57,.7,.30])for(const offset of [0,16,-16,32,-32]){
   const x=Math.max(2,Math.min(stageBox.width-w-2,sx+dx*factor-dy/dist*offset-w/2));
   const y=Math.max(2,Math.min(stageBox.height-h-2,sy+dy*factor+dx/dist*offset-h/2));
   const box={x:x-2,y:y-2,w:w+4,h:h+4};
   const cost=obstacles.reduce((sum,item)=>sum+overlaps(box,item),0);
   if(cost<score){best={x,y,box};score=cost;}
  }
  badge.style.left=best.x+'px';badge.style.top=best.y+'px';obstacles.push(best.box);
 });
}
const moveLabels=new Set(['Check','Call','Bet','Raise','Fold','All-in','SB','BB','Ante','Straddle','Discard','Winner']);
function seatPortrait(img,p,s){
 const portrait=document.createElement('div');portrait.className='seat-portrait';portrait.append(img);
 const last=p.lastMove, current=p.action==='WINNER'?'Winner':p.action;
 const sameStreet=last && last.street===s.phase;
 const recent=last && (s.chatTime??Date.now())-last.at<3500;
 const showLast=last && (sameStreet||recent) && (!current||current===last.label||(current==='Raise'&&last.label==='Bet'));
 const label=showLast?last.label:current;
 if(!moveLabels.has(label))return portrait;
 const amount=showLast?last.amount:p.bet;
 const badge=document.createElement('span');badge.className='seat-move';
 badge.dataset.move=label;
 badge.textContent=label+((['Raise','Bet','All-in'].includes(label)||(label==='Call'&&showLast))&&amount>0?' '+formatChips.format(amount).replace(/\.00$/,''):'');
 badge.setAttribute('aria-label',p.name+' · '+badge.textContent);
 portrait.append(badge);return portrait;
}
let clockOffset=0;
function updateClocks(){
 const now=Date.now()+clockOffset;
 const seconds=until=>Math.max(0,Math.ceil((until-now)/1000));
 const limit=state?.room?.actionTime;
 const until=state?.turn!=null&&state.turnBegan&&limit?state.turnBegan+limit*1000:0;
 $('seat-clock').textContent=until&&seconds(until)?seconds(until)+'s':'';
 for(const link of $('other-tables').children){
  const left=seconds(Number(link.dataset.until));
  link.classList.toggle('due',left>0);
  link.lastChild.textContent=left?' · '+left+'s':'';
 }
}
setInterval(updateClocks,500);
let tableRefresh=0;
async function otherTables(s){
 if(!user||s.membership!=='approved'||document.hidden||Date.now()<tableRefresh)return;
 const viewer=user;
 tableRefresh=Date.now()+12000;
 try{
  const result=await window.fb.fx('psClubPlay',{op:'list',clubId});
  if(user!==viewer||state?.membership!=='approved')return;
  newTable.hidden=!result.canOpen;
  const links=result.tables.filter(t=>t.seated&&t.id!==tableId).map(t=>{
   const link=document.createElement('a');
   link.href='?'+new URLSearchParams({club:clubId,game:t.game,table:t.id});
   link.dataset.until=t.myTurnUntil||0;
   link.append(t.name,document.createElement('b'));
   return link;
  });
  $('other-tables').replaceChildren(...links);
  updateClocks();
 }catch{if(user===viewer)$('other-tables').replaceChildren();}
}
function openNote(p){
 const key='seat-note:'+p.noteKey;
 $('note-name').textContent=p.name;
 $('note-info').textContent='Seat '+(p.seat+1)+' · '+p.stack+' chips · '+p.status;
 try{$('note-body').value=localStorage.getItem(key)||'';}
 catch{$('error').textContent='Storage unavailable.';return;}
 $('save-note').onclick=event=>{
  try{
   const note=$('note-body').value.trim();
   if(note)localStorage.setItem(key,note);
   else localStorage.removeItem(key);
  }catch{event.preventDefault();$('note-info').textContent='Could not save the note.';}
 };
 $('player-note').showModal();
}
$('auto-check').onclick=()=>{
 const s=state;
 send('checkFold',{enabled:!s.checkFoldQueued,handNo:s.handNo,phase:s.phase});
};
$('show-hand').onclick=()=>send('showHand',{handNo:state.handNo});
function mePortrait(s){
 const player=s.seats.find(p=>p.seat===s.own);
 return player?.portrait||'/assets/avatars/portraits/portrait-'+String((player?.seat??0)+1).padStart(2,'0')+'.webp';
}
function paint(s){
 window.tableFeedback.update(state,s);state=s;
 clockOffset=(s.chatTime||Date.now())-Date.now();
 updateClocks();
 otherTables(s);
 $('final-badge').hidden=!s.finalTable;
 if(params.get('follow')==='1'&&s.assignedTable&&s.assignedTable!==tableId){params.set('table',s.assignedTable);location.replace('?'+params);return;}
 document.querySelectorAll('#menu-grid a').forEach(a=>{const u=new URL(a.href);u.searchParams.set('club',clubId);a.href=u.href;});
 const profileImage=mePortrait(s);
 $('profile-link').style.setProperty('--my-image','url("'+profileImage+'")');
 $('leave').textContent=s.eventId?'Return to club lobby':'Stand up';
 $('extra-boards').replaceChildren(...(s.boards||[]).map(b=>{const row=document.createElement('div');row.append(...b.map(card));return row;}));$('error').textContent='';$('title').textContent=s.room?.name||labels[game]||'Poker';
 $('details').textContent=(s.room?.supervised?'Supervised · ':'')+s.clubName+' · Blinds '+(s.room?.blinds??5)+'/'+((s.room?.blinds??5)*2);
 $('wallet-detail').textContent=s.balance==null?'':'Club wallet · '+s.balance.toLocaleString('en-US');
 if(s.level)$('details').textContent+=' · Level '+s.level+(s.inBreak?' · Break':'');
 $('board').replaceChildren(...s.board.map(card));$('pot').textContent=s.pot.toLocaleString('en-US');
 const collected=Math.max(0,s.pot-s.seats.reduce((n,p)=>n+(p.bet||0),0));
 $('pot-pile').replaceChildren(chipPile(collected));$('pot-pile').hidden=collected<0.005;
 const me=s.seats.find(p=>p.seat===s.own);
 const anchor=s.own??0;
 $('seats').replaceChildren(...s.seats.map(p=>{
  const count=Math.max(2,s.room?.maxPlayers||6),index=(p.seat-anchor+count)%count,theta=2*Math.PI*index/count;
  const pos=count===6?points[index]:[50-37*Math.sin(theta+.48),50+35*Math.cos(theta+.48)],el=document.createElement('div');
  el.dataset.seat=p.seat;
  el.className='live-seat'+(p.seat===s.turn?' turn':'')+(p.seat===s.own?' me':'')+(p.status==='folded'?' folded':'');el.style.left=pos[0]+'%';el.style.top=pos[1]+'%';
  const img=document.createElement('img');img.alt='';img.src=p.portrait||'../assets/avatars/portraits/portrait-'+String(p.seat+1).padStart(2,'0')+'.webp';
  const name=document.createElement('strong');name.textContent=p.name+(p.staffOperated?' · Staff':'')+(p.sittingOut?' · Sit out':'');
  const chips=document.createElement('small');chips.className='seat-bank';chips.append(chipPile(p.stack),document.createTextNode(p.stack.toLocaleString('en-US')));
  const hand=document.createElement('div');hand.className='live-hand';hand.append(...p.cards.map((value,i)=>{
   const face=card(value);
   if(p.seat===s.own){
    const offset=i-(p.cards.length-1)/2;
    face.style.setProperty('--fan-tilt',(offset*Math.min(10,28/Math.max(1,p.cards.length-1)))+'deg');
    face.style.setProperty('--fan-drop',(Math.abs(offset)*2)+'%');
   }
   return face;
  }));
  if(!p.cards.length && p.cardCount && p.status==='active'){hand.setAttribute('aria-label',p.cardCount+' face-down cards');for(let i=0;i<p.cardCount;i++){const back=document.createElement('i');back.className='card-back';hand.append(back);}}
  el.dataset.seat=p.seat;el.classList.toggle('high-seat',pos[1]<30);el.classList.toggle('near-left',pos[0]<25);el.classList.toggle('near-right',pos[0]>75);
  if(p.noteKey&&p.seat!==s.own){
   name.className='note-link';
   name.tabIndex=0;
   name.setAttribute('role','button');
   name.onclick=event=>{
    if(el.hasAttribute('data-mode'))return;
    event.stopPropagation();
    openNote(p);
   };
   name.onkeydown=event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();name.click();}};
  }
  el.append(seatPortrait(img,p,s),name,chips,hand);
  if(p.award>0){
   el.classList.add('won-pot');
   const award=document.createElement('span');
   award.className='award-value';
   award.textContent='+'+p.award.toLocaleString('en-US');
   el.append(award);
  }
  return el;
 }));
 const approved=s.membership==='approved',turn=me && s.turn===s.own;
 if(!approved){
  newTable.hidden=true;
  $('other-tables').replaceChildren();
 }
 $('auto-check').hidden=!(s.room?.editable&&me?.status==='active'&&me.stack>0&&!me.leaving&&!me.sittingOut&&!turn&&s.turn!=null&&!s.aof&&['preflop','flop','turn','river'].includes(s.phase));
 $('auto-check').setAttribute('aria-pressed',String(!!s.checkFoldQueued));
 $('auto-check').textContent=s.checkFoldQueued?'Cancel Check / Fold':'Check / Fold';
 $('show-hand').hidden=!(me?.cards.length&&s.phase==='showdown'&&!s.shown&&(me.status==='folded'||s.earlyWin));
 $('join').hidden=s.membership!=='none';updateEntry(s,approved,me);$('leave').hidden=!me;
 $('notice').textContent=!approved?(s.membership==='pending'?'Waiting for club approval.':'Club membership is required to sit.'):s.winners&&s.phase==='showdown'?s.winners+' won '+s.won:turn?'Your turn':s.phase==='discard'?'Discard one card':s.phase==='waiting'?'Waiting for players':s.seats.find(p=>p.seat===s.turn)?.name?('Turn: '+s.seats.find(p=>p.seat===s.turn).name):s.phase;
 if(me?.leaving)$('notice').textContent='Leaving after this hand.';
 const opts=$('table-options');opts.replaceChildren();
 function choice(label,op,extra,parent=opts){const b=document.createElement('button');b.className='action';b.textContent=label;b.onclick=()=>send(op,{stamp:s.stamp,...extra});parent.append(b);}
 if(s.runOffer){choice('Run '+s.runOffer+' boards','vote',{agree:true});choice('One board','vote',{agree:false});}
 if(s.canChoose){for(const variant of ['NLH','Pineapple','Omaha 4','Omaha 5','Omaha 6','Omaha 7'])if((s.room.maxPlayers||6)<=({ 'Omaha 5':8,'Omaha 6':7,'Omaha 7':5}[variant]||9))choice(variant,'choose',{variant});}
 const pause=$('pause-seat');
 pause.hidden=!me||me.leaving||me.stack<=0;
 const returning=me?.sittingOut||s.sitOutQueued;
 pause.textContent=me?.sittingOut?'Back in':s.sitOutQueued?'Cancel sit out':'Sit out';
 pause.dataset.icon=returning?'resume':'pause';
 pause.onclick=()=>{ $('tools-panel').close();send(returning?'resume':'sitOut'); };
 $('chips-tile').hidden=!s.topup;
 $('history-tile').hidden=!approved;
 $('requests-tile').hidden=!s.isOwner;
 if(me?.sittingOut&&!me.leaving&&me.stack>0)choice('I’m back','resume',{});
 const straddle=$('straddle-tile');
 straddle.hidden=!s.straddle||!me||!!s.eventId;
 straddle.textContent=s.straddleNext?'Cancel straddle':'Straddle';
 straddle.setAttribute('aria-pressed',String(!!s.straddleNext));
 straddle.onclick=()=>{
  $('tools-panel').close();
  send('straddle',{stamp:s.stamp,enabled:!s.straddleNext});
 };
 const room=s.room||{};
 $('table-facts').textContent=[
  $('title').textContent,$('details').textContent,
  room.maxPlayers&&room.maxPlayers+' seats',
  room.actionTime&&room.actionTime+'s per turn',
  !s.eventId&&room.minBuyIn!=null&&room.maxBuyIn!=null&&'Buy-in '+room.minBuyIn+' – '+room.maxBuyIn,
  !s.eventId&&room.rakePercent!=null&&'Rake '+room.rakePercent+'%'
 ].filter(Boolean).join(' · ');
 $('chips-tile').textContent=s.pendingTopUp>0?'Add chips (+'+s.pendingTopUp+')':'Add chips';
 if(s.eventId)$('leave').hidden=!me;
 if(s.leaveAfter>Date.now())$('notice').textContent='Leave notice until '+new Date(s.leaveAfter).toLocaleTimeString();
 if(s.actionDeal&&s.actionDeal!=='off')$('details').textContent+=' · Action deal: '+s.actionDeal;
 if(s.aof&&turn)$('notice').textContent='Your turn · all-in or fold';
 if(me?.sittingOut)$('notice').textContent='Sitting out';
 $('actions').hidden=!turn||me?.leaving||me?.sittingOut;$('call').textContent=me&&s.high>me.bet?'Call '+Math.min(me.stack,s.high-me.bet):'Check';
 const maxStack=me?Math.round((me.stack+me.bet)*100)/100:0;
 const minRaise=Math.min(maxStack,Math.round((s.high+s.minRaise)*100)/100);
 const callCost=me?Math.max(0,s.high-me.bet):0;
 const potRaise=Math.round((s.high+s.pot+callCost)*100)/100;
 const cap=s.potLimit===true?Math.min(maxStack,Math.max(minRaise,potRaise)):maxStack;
 const boundsChanged=$('raise').min!==String(minRaise)||$('raise').max!==String(cap);
 for(const field of [$('raise'),$('raise-range')]){field.min=minRaise;field.max=cap;}
 $('raise-action').disabled=!me||maxStack<=s.high;
 if(!turn||boundsChanged||raiseStamp!==s.stamp){toggleRaise(false);setRaise(minRaise);raiseStamp=s.stamp;}
 $('discard').replaceChildren();
 if(s.phase==='discard'&&me?.cards.length===3)me.cards.forEach((c,i)=>{const b=document.createElement('button');b.textContent='Discard '+c.val+c.suit;b.onclick=()=>send('discard',{index:i,stamp:s.stamp});$('discard').append(b)});
 $('open-chat').hidden=!approved;$('social').hidden=!approved;if(!s.topup)$('topup').hidden=true;
 const lines=(node,rows)=>node.replaceChildren(...rows.map(text=>Object.assign(document.createElement('p'),{textContent:text})));
 paintWagers(s);
 paintChatBubbles(s);
 const chatLog=$('chat-log'),stick=chatLog.scrollHeight-chatLog.scrollTop-chatLog.clientHeight<12;lines(chatLog,(s.chat||[]).map(x=>x.name+' · '+x.text));if(stick)chatLog.scrollTop=chatLog.scrollHeight;$('hand-log').replaceChildren(...(s.history||[]).slice().reverse().map(h=>{
  const row=document.createElement('article'),title=document.createElement('strong'),cards=document.createElement('div');title.textContent=h.game+' · '+h.winners+' · '+h.amount;
  cards.className='history-board';cards.append(...(h.board||[]).map(card));row.append(title,cards);return row;
 }));
 const queue=$('queue-tools');queue.replaceChildren();
 if(approved&&!me&&!s.eventId&&(s.waitCount||s.seats.length>=s.room?.maxPlayers)){
  const b=document.createElement('button');b.textContent=s.waitPosition?'Leave waitlist · #'+s.waitPosition:'Join waitlist';b.onclick=()=>extraAction('waitlist',{join:!s.waitPosition});queue.append(b);
 }
 $('manager').hidden=!s.isOwner;if(s.isOwner)$('manage-link').hidden=false;else if(!$('tools-panel').open)$('manage-link').hidden=true;
}
async function extraAction(op,params){
 if(pendingView)await pendingView;
 if(pendingView)await pendingView;
 if(busy||!user)return;busy=true;
 try{await window.fb.fx('psClubPlay',{clubId,game,tableId,op,requestId:crypto.randomUUID(),...params});}
 catch(e){$('error').textContent=e.message;return false;}
 finally{busy=false;}
 await send();return true;
}
$('send-chat').onsubmit=async e=>{
 e.preventDefault();const f=e.currentTarget,button=f.querySelector('button'),voice=$('chat-voice').value;
 if(button.disabled)return;button.disabled=true;$('chat-error').textContent='';
 try{
  if(await extraAction('chat',{text:f.elements.text.value,...(voice?{voice}:{})})){f.reset();$('chat-panel').close();}
  else $('chat-error').textContent=$('error').textContent||'Please try again.';
 }finally{button.disabled=false;}
};
$('topup').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget;if(await extraAction('topup',{amount:+f.elements.amount.value}))f.reset();};
async function send(op='view',extra={}){
 if(op!=='view'&&pendingView)await pendingView;
 if(busy||!user||(extra.stamp&&state?.stamp!==extra.stamp))return;
 busy=true;let release;
 if(op==='view')pendingView=new Promise(done=>{release=done;});
 const viewer=user;
 try{const s=await window.fb.fx('psClubPlay',{clubId,game,op,...(tableId?{tableId}:{}),...extra});if(user===viewer)paint(s);}
 catch(e){$('error').textContent=e.message||'Connection interrupted.';
  if(params.get('follow')==='1'&&params.get('event')&&e.code==='functions/not-found'){
   try{const v=await window.fb.fx('psClubPlay',{clubId,op:'list'}),event=v.events?.find(x=>x.id===params.get('event'));if(event?.table&&event.table!==tableId&&event.status==='running'){params.set('table',event.table);location.replace('?'+params);}else if(event?.status==='done')location.replace($('back-club').href);}catch{}
  }
 }
 finally{busy=false;if(release){pendingView=null;release();}clearTimeout(timer);if(user)timer=setTimeout(()=>send(),document.hidden?8000:state?.checkFoldQueued?650:2400)}
}
$('buyin').onsubmit=async e=>{
 e.preventDefault();if(seating||$('sit').disabled)return;seating=true;$('sit').disabled=true;
 try{await send('seat',{amount:Number($('amount').value),supervisionSeen:state?.room?.supervised===true});if($('entry-panel').open&&$('error').textContent)$('seat-message').textContent=$('error').textContent;}
 finally{seating=false;if(state&&$('entry-panel').open)updateEntry(state,state.membership==='approved',state.seats.find(p=>p.seat===state.own));}
};
$('join').onclick=()=>location.assign('../?'+new URLSearchParams({find:clubId}));$('leave').onclick=()=>{if(state?.eventId){location.assign($('back-club').href);return;}if(confirm('Stand up and return chips to the club wallet after the hand and any notice period?')){$('tools-panel').close();send('leave');}};
$('call').onclick=()=>send('act',{action:'call',stamp:state.stamp});$('fold').onclick=()=>send('act',{action:'fold',stamp:state.stamp});
$('raise-form').onsubmit=e=>{e.preventDefault();send('act',{action:'raise',amount:Number($('raise').value),stamp:state.stamp})};
async function requests(){
 if(!$('manager').open)return;
 try{const {requests}=await window.fb.fx('psClubPlay',{op:'requests',clubId,game});
 $('requests').replaceChildren(...requests.map(p=>{const row=document.createElement('form'),name=document.createElement('p'),amount=document.createElement('input'),btn=document.createElement('button');
 name.textContent=p.name+' · '+p.playerId;amount.type='number';amount.min='0';amount.step='1';amount.value='200';amount.setAttribute('aria-label','Chips from club owner');btn.textContent='Approve & send chips';
 row.append(name,amount,btn);row.onsubmit=async e=>{e.preventDefault();btn.disabled=true;try{await window.fb.fx('psClubPlay',{clubId,game,op:'admit',target:p.uid,amount:Number(amount.value)});await refreshRequests();}catch(e){$('error').textContent=e.message;btn.disabled=false}};return row;}));
 if(!requests.length)$('requests').textContent='No pending requests.';}catch(e){$('error').textContent=e.message}
}
const refreshRequests=requests;$('manager').ontoggle=refreshRequests;
function start(){window.fb.onAuthStateChanged(window.fb.auth,u=>{clearTimeout(timer);window.tableFeedback.reset();state=null;tableRefresh=0;newTable.hidden=true;
 $('other-tables').replaceChildren();
 if($('player-note').open)$('player-note').close();
 $('note-body').value='';
 ++chatOpening;if($('tools-panel').open)$('tools-panel').close();if($('chat-panel').open)$('chat-panel').close();$('chat-voice').replaceChildren();$('voice-label').hidden=true;$('private-link').hidden=true;user=u;window.tableDesk.auth(u);$('login').hidden=!!u;if(u)send();else $('notice').textContent='Continue with Google or play as a guest to take a seat.'})}
if(window.fb)start();else window.addEventListener('firebase-ready',start,{once:true});

new ResizeObserver(()=>{if(state)paintWagers(state);}).observe($('felt-wagers').parentElement);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&user&&!busy)send();});
