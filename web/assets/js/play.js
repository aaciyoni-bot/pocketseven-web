const $=id=>document.getElementById(id);
const params=new URLSearchParams(location.search);
const clubId=params.get('club')||'main', game=params.get('game')||'NLH';
const labels={NLH:'No-Limit Hold’em',PLO:'4-card Omaha',PLO5:'5-card Omaha',PLO6:'6-card Omaha',PINE:'Pineapple'};
const tableId=params.get('table')||undefined;
$('back-club').href='../?'+new URLSearchParams({club:clubId});
const points=[[50,86],[16,67],[18,30],[50,13],[82,30],[84,67]];
let state=null,busy=false,user=null,timer;
function card(c){
 const el=document.createElement('span');el.className='card-face'+('♥♦'.includes(c.suit)?' red':'');
 el.append(document.createTextNode(c.val),document.createElement('br'),document.createTextNode(c.suit));return el;
}
function paint(s){
 state=s;$('error').textContent='';$('title').textContent=s.room?.name||labels[game]||'Poker';
 $('details').textContent=s.clubName+' · Blinds '+(s.room?.blinds??5)+'/'+((s.room?.blinds??5)*2)+(s.balance==null?'':' · Wallet '+s.balance.toLocaleString('en-US'));
 if(s.room){
  const input=$('amount');input.min=s.room.minBuyIn;input.max=s.room.maxBuyIn;
  if(!input.value||Number(input.value)<s.room.minBuyIn||Number(input.value)>s.room.maxBuyIn)input.value=s.room.minBuyIn;
  document.querySelector('label[for=amount]').textContent='Buy-in · '+s.room.minBuyIn.toLocaleString('en-US')+'–'+s.room.maxBuyIn.toLocaleString('en-US')+' chips';
 }
 $('board').replaceChildren(...s.board.map(card));$('pot').textContent=s.pot.toLocaleString('en-US');
 const me=s.seats.find(p=>p.seat===s.own);
 const anchor=s.own??0;
 $('seats').replaceChildren(...s.seats.map(p=>{
  const pos=points[(p.seat-anchor+6)%6],el=document.createElement('div');
  el.className='live-seat'+(p.seat===s.turn?' turn':'')+(p.seat===s.own?' me':'')+(p.status==='folded'?' folded':'');el.style.left=pos[0]+'%';el.style.top=pos[1]+'%';
  const img=document.createElement('img');img.alt='';img.src=p.portrait||'../assets/avatars/portraits/portrait-'+String(p.seat+1).padStart(2,'0')+'.webp';
  const name=document.createElement('strong');name.textContent=p.name+(p.computer?' · CPU':'');
  const chips=document.createElement('small');chips.textContent=p.stack.toLocaleString('en-US')+(p.bet?' · Bet '+p.bet:'');
  const hand=document.createElement('div');hand.className='live-hand';hand.append(...p.cards.map(card));
  if(!p.cards.length && p.cardCount && p.status==='active')hand.textContent='🂠'.repeat(p.cardCount);
  el.append(img,name,chips,hand);return el;
 }));
 const approved=s.membership==='approved',turn=me && s.turn===s.own;
 const needsRules=approved&&!me&&!s.rulesAccepted;
 $('club-entry').href='../?'+new URLSearchParams({club:clubId,game,...(tableId?{table:tableId}:{})});
 $('club-entry').hidden=!needsRules;
 $('join').hidden=s.membership!=='none';$('buyin').hidden=!approved||!!me||needsRules;$('leave').hidden=!me;
 $('notice').textContent=!approved?(s.membership==='pending'?'Waiting for club approval.':'Club membership is required to sit.'):s.winners&&s.phase==='showdown'?s.winners+' won '+s.won:turn?'Your turn':s.phase==='discard'?'Discard one card':s.phase==='waiting'?'Waiting for players':s.seats.find(p=>p.seat===s.turn)?.name?('Turn: '+s.seats.find(p=>p.seat===s.turn).name):s.phase;
 if(me?.leaving)$('notice').textContent='Leaving after this hand.';
 $('actions').hidden=!turn||me?.leaving;$('call').textContent=me&&s.high>me.bet?'Call '+Math.min(me.stack,s.high-me.bet):'Check';
 const minimum=me?Math.min(me.stack+me.bet,s.high+s.minRaise):0;
 if(document.activeElement!==$('raise'))$('raise').value=minimum;
 $('raise').min=minimum;$('raise').max=me?me.stack+me.bet:0;
 $('discard').replaceChildren();
 if(s.phase==='discard'&&me?.cards.length===3)me.cards.forEach((c,i)=>{const b=document.createElement('button');b.textContent='Discard '+c.val+c.suit;b.onclick=()=>send('discard',{index:i,stamp:s.stamp});$('discard').append(b)});
 $('manager').hidden=!s.isOwner;
}
async function send(op='view',extra={}){
 if(busy||!user)return;
 busy=true;
 try{const s=await window.fb.fx('psClubPlay',{clubId,game,op,...(tableId?{tableId}:{}),...extra});paint(s);}
 catch(e){$('error').textContent=e.message||'Connection interrupted.';}
 finally{busy=false;clearTimeout(timer);if(user)timer=setTimeout(()=>send(),document.hidden?8000:2400)}
}
$('buyin').onsubmit=e=>{e.preventDefault();send('seat',{amount:Number($('amount').value)})};
$('join').onclick=()=>location.assign('../?'+new URLSearchParams({find:clubId}));$('leave').onclick=()=>send('leave');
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
function start(){window.fb.onAuthStateChanged(window.fb.auth,u=>{clearTimeout(timer);user=u;$('login').hidden=!!u;if(u)send();else $('notice').textContent='Sign in with your Pocket Seven player ID to take a seat.'})}
if(window.fb)start();else window.addEventListener('firebase-ready',start,{once:true});
