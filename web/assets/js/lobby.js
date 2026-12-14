const el = id => document.getElementById(id);
const status = text => { el('status').textContent = text; };
const buttons = ['google', 'guest'];
let playerId = '';
let eventCommands=[],extraFields=[],hasPrivateAccess=false,canDelegate=false;
let endSubscriptions = () => {};
let busy = false;

let memberships = [];
let selectedClub = '';
let viewerUid = '';
let session = 0;
const amount = new Intl.NumberFormat('en-US', {maximumFractionDigits: 2});

const pendingRows = new Map();
let activeClub = new URL(location.href).searchParams.get('club') || '';
let searchVersion = 0;
function enterRoom(club,href){location.assign(href);}
function clubCode(id) {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return String(100000 + hash % 900000);
}
function clubButton(title, detail, click) {
  const button = document.createElement('button');
  button.className = 'club-row';
  const name = document.createElement('strong'), description = document.createElement('small');
  name.textContent=title; description.textContent=detail; button.append(name, description);
  button.onclick=click;return button;
}
const cardCache=new Map();
let selectedWallet='',audioSystem=null,musicTimer=null;
function pickWallet(club){
 if(!club)return;
 selectedWallet=club.clubId;el('picker-wallet').hidden=false;
 el('picker-balance').textContent=Number.isFinite(club.balance)?Number(club.balance).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'—';
 el('balance-club').textContent=club.clubName;
}
function renderPicker(active){
 document.body.classList.toggle('picking-club',!!viewerUid&&!active);
 if(active||!viewerUid)return;
 const holder=el('clubs'),oldScroll=holder.scrollLeft,viewer=viewerUid;
 const sum=memberships.reduce((v,m)=>v+(Number(m.balance)||0),0);
 el('picker-chips').textContent=amount.format(sum)+' chips';
 holder.replaceChildren(...memberships.map(c=>{
  const btn=clubButton(c.clubName,'ID '+clubCode(c.clubId)+' · Your club',()=>openClub(c.clubId));btn.className='club-ticket';btn.dataset.club=c.clubId;
  const logo=document.createElement('img');logo.alt='';logo.src='./mark.svg?v=teal7';btn.prepend(logo);
  const metrics=document.createElement('span');metrics.className='ticket-stats';btn.append(metrics);
  btn.onfocus=()=>pickWallet(c);
  const cached=cardCache.get(c.clubId);
  let task=cached?.expires>Date.now()?cached.task:null;
  if(!task){task=window.fb.fx('psClubPlay',{op:'clubCard',clubId:c.clubId});cardCache.set(c.clubId,{task,expires:Date.now()+30000});}
  task.then(info=>{
   if(viewerUid!==viewer)return;
   if(info.logo?.startsWith('data:image/jpeg;base64,'))logo.src=info.logo;
   if(Number.isFinite(info.playing)){
    metrics.textContent=info.playing+' playing · '+info.tableCount+' open tables';
    btn.append(textNode('small','Total players '+info.memberCount));
   }
   if(info.unionRole){const badge=textNode('b','♛　'+(info.unionRole==='master'?'Union Master':'Union member'));badge.className='union-tag';btn.append(badge);}
  }).catch(()=>{if(viewerUid===viewer)cardCache.delete(c.clubId);});
  return btn;
 }));
 holder.scrollLeft=oldScroll;
 el('prev-clubs').parentElement.hidden=memberships.length<2;
 el('picker-wallet').hidden=!memberships.length;
 pickWallet(memberships.find(m=>m.clubId===selectedWallet)||memberships[0]);
}
function moveClub(dir){const row=el('clubs'),card=row.firstElementChild;if(card)row.scrollBy({left:dir*(card.getBoundingClientRect().width+12),behavior:'smooth'});}
el('prev-clubs').onclick=()=>moveClub(-1);el('next-clubs').onclick=()=>moveClub(1);
el('clubs').onscroll=()=>{const row=el('clubs');if(!row.clientWidth)return;const x=row.getBoundingClientRect().left;
 const nearest=Array.from(row.children).reduce((best,n)=>!best||Math.abs(n.getBoundingClientRect().left-x)<Math.abs(best.getBoundingClientRect().left-x)?n:best,null);
 pickWallet(memberships.find(c=>c.clubId===nearest?.dataset.club));
};
el('search-code').addEventListener('input',()=>{
 const field=el('search-code');field.value=field.value.replace(/[^0-9]/g,'').slice(0,6);
 [...document.querySelectorAll('.code-slots i')].forEach((slot,i)=>{slot.textContent=field.value[i]||'';slot.classList.toggle('next',i===field.value.length);});
 if(field.value.length===6)el('search-form').requestSubmit();
});
el('copy-picker-id').onclick=async()=>{try{await navigator.clipboard.writeText(playerId);el('picker-feedback').textContent='Player ID copied.';}catch{el('picker-feedback').textContent=playerId;}};
el('picker-logout').onclick=()=>window.fb.signOut(window.fb.auth);
el('picker-update').onclick=async()=>{try{
 const r=await fetch('./release.json',{cache:'no-store'});if(!r.ok)throw Error();const {version}=await r.json();
 if(version!=='desk28'){location.reload();return;}el('picker-feedback').textContent='You are up to date.';
 }catch{el('picker-feedback').textContent='Could not check for an update.';}};
function tone(hz,duration,volume){
 const osc=audioSystem.createOscillator(),gain=audioSystem.createGain(),now=audioSystem.currentTime;
 osc.frequency.value=hz;gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(volume,now+.04);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);osc.connect(gain).connect(audioSystem.destination);osc.start();osc.stop(now+duration);
}
async function audioReady(){audioSystem||=new (window.AudioContext||window.webkitAudioContext)();await audioSystem.resume();}
el('picker-sound').onclick=async()=>{try{await audioReady();tone(523,.36,.12);}catch{el('picker-feedback').textContent='Sound is unavailable.';}};
function stopMusic(){clearInterval(musicTimer);musicTimer=null;el('picker-music').textContent='♫ Music off';el('picker-music').setAttribute('aria-pressed','false');}
el('picker-music').onclick=async()=>{if(musicTimer){stopMusic();return;}try{await audioReady();let i=0;const motif=[196,247,294,370,330,247,220,294];const tick=()=>tone(motif[i++%motif.length],.9,.033);tick();musicTimer=setInterval(tick,900);el('picker-music').textContent='♫ Music on';el('picker-music').setAttribute('aria-pressed','true');}catch{el('picker-feedback').textContent='Music is unavailable.';}};
document.addEventListener('visibilitychange',()=>{if(document.hidden&&musicTimer)stopMusic();});
function openClub(id, push=true) {

  activeClub=id;if(musicTimer)stopMusic();
  if(push){const url=new URL(location.href);url.searchParams.delete('panel');if(id)url.searchParams.set('club',id);else url.searchParams.delete('club');history.pushState(null,'',url);}
  renderClubs();
  if(push)window.scrollTo(0,0);
}
function renderClubs() {
  const club=memberships.find(c=>c.clubId===activeClub);
  document.body.classList.toggle('club-open',!!viewerUid&&!!club);
  el('header-club').textContent=club?.clubName||'';el('header-club').hidden=!club;el('club-wallet').hidden=!club;
  el('lobby').hidden=!viewerUid||!!club;el('live-tables').hidden=!viewerUid||!club;
  renderPicker(club);
  el('club-message').textContent=memberships.length?'':'Find a club below to request membership.';
  el('pending-section').hidden=!pendingRows.size;
  el('pending-clubs').replaceChildren(...Array.from(pendingRows.values(),m=>{const p=document.createElement('p');p.textContent=m.clubName||'Club '+clubCode(m.clubId);return p;}));
  el('wallet').hidden=!club||!Number.isFinite(club.balance);
  el('chip-count').textContent=club&&Number.isFinite(club.balance)?amount.format(club.balance):'';
  el('wallet').setAttribute('aria-label','Club balance '+el('chip-count').textContent);
  document.querySelector('a[aria-label="My profile"]').href=club?'./avatars/?club='+encodeURIComponent(club.clubId):'./avatars/';
  const reports=document.querySelector('a[aria-label="Club reports"]');
  reports.href=club?'./club/?club='+encodeURIComponent(club.clubId):'./club/';
  if(!club){resetRooms();return;}
  el('reports-link').href=reports.href;el('active-club-name').textContent=club.clubName;
  el('club-code').textContent='Club '+clubCode(club.clubId);
  const url=new URL(location.href),room=url.searchParams.get('table'),game=url.searchParams.get('game')||'NLH';
  if(room&&/^(?:ps_(?:room|live)_[a-f0-9]{24}|tour_event_[a-f0-9]{24}_\d+)$/.test(room)){
   url.searchParams.delete('table');url.searchParams.delete('game');history.replaceState(null,'',url);
   enterRoom(club,'./play/?'+new URLSearchParams({club:activeClub,game,table:room}));
  }
  loadRooms(club.clubId);
}
const roomForm=el('room-form');
let roomContext='',roomVersion=0,roomTimer,opening=false,requestId='';
let roomRows=[],eventRows=[],owner=false,canCreate=false,gameFilter='All';
const chipPrice=new Intl.NumberFormat('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
function icon(name){
 const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg'),use=document.createElementNS(ns,'use');
 svg.setAttribute('aria-hidden','true');svg.setAttribute('class','icon');use.setAttribute('href','./assets/icons/club.svg?v=lobby14#'+name);svg.append(use);return svg;
}
function emptyLobby(iconName,title){
 const box=textNode('div','');box.className='lobby-empty';box.append(icon(iconName),textNode('strong',title));return box;
}
function tableCard(t){
 const row=textNode('article','');row.className='cash-row';row.dataset.game=t.game;
 const link=document.createElement('a');link.className='cash-link';
 link.href='./play/?'+new URLSearchParams({club:activeClub,game:t.game,table:t.id});
 const badge=textNode('span',t.game);badge.className='game-tile';
 const count=t.occupied,capacity=t.maxPlayers;
 const meter=textNode('span',(count??'–')+'/'+capacity);meter.className='seat-meter';
 meter.style.setProperty('--filled',(count==null?0:Math.min(100,count/capacity*100))+'%');
 meter.setAttribute('aria-label',(count??'Unknown')+' of '+capacity+' seats occupied');
 const copy=textNode('span','');copy.className='cash-copy';
 const title=textNode('span','');title.className='cash-title';title.append(textNode('strong',t.name));
 if(t.seated){const yours=textNode('span',"You’re seated");yours.className='seated-tag';title.append(yours);}
 const blinds=textNode('b',amount.format(t.blinds)+'/'+amount.format(t.blinds*2));blinds.className='blinds';
 const line=textNode('span','');line.className='cash-meta';
 if(t.phase){const state=textNode('span',t.phase==='waiting'?'Waiting':'Running');state.dataset.running=String(t.phase!=='waiting');line.append(state);}
 if(t.supervised)line.append(textNode('span','Supervised table'));
 if(t.occupancy)line.append(textNode('span',t.occupancy.human+' human · '+t.occupancy.house+' house'));
 if(Number.isFinite(t.recentHands))line.append(textNode('span',t.recentHands+' '+(t.recentHands===1?'hand':'hands')+' / 10 min'));
 copy.append(title,blinds,line);link.append(badge,meter,copy);
 const price=textNode('span','');price.className='cash-price';price.append(textNode('small','Buy-in'),textNode('b',t.minBuyIn==null?'—':chipPrice.format(t.minBuyIn)));link.append(price);row.append(link);
 if(owner){
  const actions=textNode('span','');actions.className='cash-tools';
  const info=action('Table statistics',()=>{const d=boardDialog(t.name);d.append(textNode('p','Seats · '+meter.textContent),textNode('p','Blinds · '+blinds.textContent),textNode('p','Buy-in · '+chipPrice.format(t.minBuyIn)+' – '+chipPrice.format(t.maxBuyIn)));if(t.phase)d.append(textNode('p','Status · '+(t.phase==='waiting'?'Waiting':'Running')));if(Number.isFinite(t.recentHands))d.append(textNode('p','Hands in the last 10 minutes · '+t.recentHands));});
  const close=action('Close table',async()=>{if(!confirm('Close '+t.name+'?'))return;await clubCall('closeRoom',{tableId:t.id});await loadRooms(activeClub);});
  for(const [b,label,symbol] of [[info,'Table statistics','bar-chart'],[close,'Close table','trash3']]){b.setAttribute('aria-label',label+' · '+t.name);b.title=label;b.replaceChildren(icon(symbol));actions.append(b);}
  row.append(actions);
 }
 return row;
}
function paintResume(){
 const nav=el('resume-games');
 const targets=roomRows.filter(t=>t.seated).map(t=>({name:t.name,params:{game:t.game,table:t.id}}));
 for(const e of eventRows)if(e.mine&&e.status==='running'&&e.table)targets.push({name:e.name,params:{game:e.game,table:e.table,event:e.id,follow:'1'}});
 nav.replaceChildren(...targets.map(target=>{
  const link=document.createElement('a');
  link.href='./play/?'+new URLSearchParams({club:activeClub,...target.params});
  link.append(icon('poker-table'),textNode('strong','Return to game'),textNode('span',target.name));
  return link;
 }));
 nav.hidden=!targets.length;
}
function paintRooms(){
 paintResume();
 const filtered=roomRows.filter(t=>gameFilter==='All'||t.game===gameFilter);
 el('play-links').replaceChildren(...(filtered.length?filtered.map(tableCard):[emptyLobby('poker-table',gameFilter==='All'?'No open poker tables.':'No open '+gameFilter+' tables.')]));
 paintEvents();
}
function updateEventClocks(){
 for(const clock of el('events').querySelectorAll('[data-start]')){
  const seconds=Math.max(0,Math.ceil((Number(clock.dataset.start)-Date.now())/1000));
  const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60),sec=String(seconds%60).padStart(2,'0');
  clock.textContent=hours?hours+':'+String(minutes).padStart(2,'0')+':'+sec:minutes+':'+sec;
 }
}
setInterval(()=>{if(!document.hidden)updateEventClocks();},1000);
el('table-filters').onclick=e=>{
 const selected=e.target.closest('button[data-game]');if(!selected)return;
 gameFilter=selected.dataset.game;
 for(const option of el('table-filters').children)option.setAttribute('aria-pressed',String(option===selected));
 paintRooms();
};
function resetRooms(){
  roomRows=[];eventRows=[];el('resume-games').hidden=true;el('resume-games').replaceChildren();owner=false;el('cashier').hidden=true;canCreate=false;el('event-form').hidden=true;el('admin-view').hidden=true;el('new-event').hidden=true;el('club-admin').hidden=true;el('game-catalog').hidden=false;gameFilter='All';for(const b of el('table-filters').children)b.setAttribute('aria-pressed',String(b.dataset.game==='All'));
  clearTimeout(roomTimer);++roomVersion;roomContext='';requestId='';opening=false;
  roomForm.hidden=true;roomForm.reset();el('room-cancel').disabled=false;
  roomForm.querySelector('.primary').disabled=false;el('new-table').hidden=true;
  el('play-links').replaceChildren();el('room-status').textContent='';
}
async function loadRooms(cid){
  const context=session+'/'+cid;
  if(roomContext!==context){resetRooms();roomContext=context;}
  const ticket=++roomVersion;
  clearTimeout(roomTimer);
  try{
    const result=await window.fb.fx('psClubPlay',{op:'list',clubId:cid});
    if(roomVersion!==ticket||cid!==activeClub)return;
    el('club-news').replaceChildren(...[result.announcement,result.message].filter(Boolean).map(value=>textNode('p',value)));
    canCreate=!!result.canOpen;owner=!!result.isOwner;el('cashier').hidden=!owner;eventRows=result.events||[];
    el('new-table').hidden=el('new-event').hidden=!canCreate;el('club-admin').hidden=!(owner||canCreate);
    roomRows=result.tables||[];applyPanel();
    if(!result.canOpen)roomForm.hidden=true;
    paintRooms();
  }catch(e){if(ticket===roomVersion)el('room-status').textContent=e.message||'Could not load tables.';}
  finally{if(ticket===roomVersion)roomTimer=setTimeout(()=>loadRooms(cid),12000);}
}
el('new-table').onclick=()=>{if(!roomForm.hidden)return;requestId=crypto.randomUUID();openPanel('cash');loadTemplates();roomForm.hidden=false;roomForm.elements.name.focus();el('room-status').textContent='';};
el('room-cancel').onclick=()=>{roomForm.reset();closePanel();loadRooms(activeClub);};
roomForm.onsubmit=async e=>{
  e.preventDefault();if(opening)return;
  const cid=activeClub,context=roomContext,fields=Object.fromEntries(new FormData(roomForm));
  for(const k of ['blinds','maxPlayers','minBuyIn','maxBuyIn','actionTime','autoStart','anteSize','straddleMax','maxRuns','bombEvery','bombAnte','aofEvery','leaveNoticeMins','leaveNoticeBB','rakePercent']){
   if(fields[k]==='')delete fields[k];else if(fields[k]!=='orbit')fields[k]=Number(fields[k]);
  }
  for(const item of extraFields.filter(x=>x.form==='cash')){
   if(item.type==='number'){if(fields[item.key]==='')delete fields[item.key];else fields[item.key]=Number(fields[item.key]);}
   if(item.type==='checkbox')fields[item.key]=fields[item.key]==='on';
  }
  fields.omahaPotLimit=fields.omahaPotLimit!=='no';delete fields.templateName;
  opening=true;roomForm.querySelector('.primary').disabled=true;el('room-cancel').disabled=true;
  try{
    await window.fb.fx('psClubPlay',{op:'open',clubId:cid,requestId,...fields});
    if(context!==roomContext)return;
    roomForm.reset();closePanel();gameFilter='All';for(const b of el('table-filters').children)b.setAttribute('aria-pressed',String(b.dataset.game==='All'));await loadRooms(cid);
  }catch(e){if(context===roomContext)el('room-status').textContent=e.message||'Could not open table.';}
  finally{if(context===roomContext){opening=false;roomForm.querySelector('.primary').disabled=false;el('room-cancel').disabled=false;}}
};

el('header-club').onclick=el('choose-again').onclick=()=>openClub('');
el('club-wallet').onclick=()=>{
 const club=memberships.find(m=>m.clubId===activeClub);if(!club)return;
 const box=boardDialog('Club wallet');
 box.append(textNode('h3',club.clubName),textNode('p','Club '+clubCode(club.clubId)),textNode('p','Club balance · '+amount.format(club.balance)));
 if(playerId)box.append(action('Copy player ID · '+playerId,()=>el('player-id').click()));
 const profile=textNode('a','My profile');profile.className='action';profile.href='./avatars/?club='+encodeURIComponent(club.clubId);box.append(profile);
 const reports=textNode('a','Club reports');reports.className='action';reports.href='./club/?club='+encodeURIComponent(club.clubId);box.append(reports);
};
window.addEventListener('popstate',()=>{activeClub=new URL(location.href).searchParams.get('club')||'';renderClubs();});
el('search-form').onsubmit=async e=>{
  e.preventDefault();const ticket=++searchVersion, version=session;
  const target=el('search-result'),code=el('search-code').value.trim();target.textContent='Searching…';
  try{
    const result=await window.fb.fx('psFindClub',{code});
    if(ticket!==searchVersion||version!==session)return;
    target.replaceChildren();
    if(!result.clubs.length){target.textContent='No club found with that code.';return;}
    for(const c of result.clubs){
      const approved=memberships.some(m=>m.clubId===c.id),pending=pendingRows.has(c.id)||c.status==='pending';
      const row=clubButton(c.name,approved?'Enter club  ›':pending?'Request pending':c.status==='none'?'Request to join  +':'Membership unavailable',async()=>{
        if(approved){openClub(c.id);return;}
        row.disabled=true;
        try{
          await window.fb.fx('psClubPlay',{clubId:c.id,op:'request'});
          if(ticket===searchVersion&&version===session)row.lastElementChild.textContent='Request pending';
        }catch(error){
          if(ticket!==searchVersion||version!==session)return;
          row.disabled=false;
          row.lastElementChild.textContent=error.message||'Request failed. Try again.';
        }
      });
      row.disabled=!approved&&(pending||c.status!=='none');target.append(row);
    }
  }catch(error){if(ticket===searchVersion&&version===session)target.textContent=error.message||'Search failed. Please try again.';}
};
function showPlayer(user) {
  const current = ++session;cardCache.clear();selectedWallet='';el('picker-chips').textContent='';el('copy-picker-id').textContent='';
  endSubscriptions();
  memberships = [];
  viewerUid = user?.uid || '';
  pendingRows.clear();
  ++searchVersion;el('search-result').replaceChildren();
  el('search-form').reset();const findId=new URL(location.href).searchParams.get('find');if(findId)el('search-code').value=clubCode(findId);
  el('archived-clubs').replaceChildren();renderClubs();
  status('');
  document.body.classList.toggle('signed-in', Boolean(user));
  el('guest-form').hidden = true;
  el('entry-feature').hidden = Boolean(user);
  el('lobby').hidden = !user;
  el('live-tables').hidden = true;
  el('identity').hidden = !user;
  el('player-id').hidden = true;
  playerId = '';
  if(el('info-panel').open)el('info-panel').close();
  el('info-body').replaceChildren();
  hasPrivateAccess=false;canDelegate=false;extraFields=[];eventCommands=[];
  document.querySelectorAll('.private-settings').forEach(button=>{
    button.hidden=true;
    button.textContent='';
  });
  el('info-title').textContent='';
  el('events').replaceChildren();
  el('extra-cash').replaceChildren();el('extra-event').replaceChildren();
  if (!user) return;
  window.fb.fx('psClubPlay',{op:'accessView'}).then(v=>{
   if(session!==current||v.available!==true)return;
   hasPrivateAccess=true;canDelegate=v.owner===true;extraFields=v.fields||[];eventCommands=v.eventCommands||[];
   document.querySelectorAll('.private-settings').forEach(b=>{b.textContent=v.title||'Private settings';b.hidden=false;});
   const settingsUrl=new URL(location.href);
   if(settingsUrl.searchParams.get('panel')==='private'){settingsUrl.searchParams.delete('panel');history.replaceState(null,'',settingsUrl);showPrivateSettings();}
   for(const item of extraFields){
    const label=textNode('label',item.label),field=document.createElement(item.type==='select'?'select':'input');
    if(item.options)field.append(...item.options.map(v=>new Option(v,v)));else field.type=item.type;
    field.name=item.key;if(item.min!=null)field.min=item.min;if(item.max!=null)field.max=item.max;
    label.append(field);el('extra-'+item.form).append(label);
   }
  }).catch(()=>{});
  const f = window.fb;
  el('player-name').textContent = user.displayName || 'Player'; el('picker-name').textContent=el('player-name').textContent;
  el('clubs').replaceChildren();
  el('club-message').textContent = 'Loading clubs…';
  const stopProfile = f.onSnapshot(f.doc(f.db,'users',user.uid), snap => {
    if (session !== current) return;
    const profile = snap.data() || {};
    el('player-name').textContent = profile.username || user.displayName || 'Player';
    el('picker-name').textContent=el('player-name').textContent;
    const seed=Number(String(profile.avatarSeed||'').split('::')[1]);
    el('picker-avatar').src=/^\/assets\/avatars\/portraits\/portrait-\d\d\.webp$/.test(profile.photo||'')?profile.photo:'./assets/avatars/portraits/portrait-'+String(seed>=1&&seed<=45?seed:1).padStart(2,'0')+'.webp';
    playerId = String(profile.playerId || '');
    el('copy-picker-id').textContent=playerId?'Player ID　'+playerId+'　⧉':'';
    el('player-id').textContent = 'ID · ' + playerId;
    el('player-id').hidden = !playerId;
  }, () => { if (session === current) status('Your profile could not be loaded.'); });
  let revision = 0;
  const query = f.query(f.collection(f.db,'memberships'), f.where('uid','==',user.uid));
  const stopClubs = f.onSnapshot(query, async snap => {
    const pending = ++revision;
    const all=snap.docs.map(d=>d.data());
    const rows=await window.PocketSevenClubs.resolve(f,all);
    if(session!==current||pending!==revision)return;
    memberships=rows.filter(m=>!m.archived);paintArchived(rows.filter(m=>m.archived&&m.ownerUid===viewerUid));pendingRows.clear();for(const m of all)if(m.status==='pending'&&!m.removedFromClub)pendingRows.set(m.clubId,m);
    renderClubs();
  }, () => {
    if (session !== current) return;
    ++revision;
    memberships=[];pendingRows.clear();renderClubs();
    el('club-message').textContent = 'Club memberships could not be loaded.';
  });
  endSubscriptions = () => { stopProfile(); stopClubs(); };
}

async function signIn(action) {
  if (busy) return;
  busy = true;
  document.querySelectorAll('#login button').forEach(b => { b.disabled = true; });
  status('');
  try { await action(); }
  catch (error) { status(error.message || 'Sign-in failed. Please try again.'); }
  finally {
    busy = false;
    document.querySelectorAll('#login button').forEach(b => { b.disabled = false; });
  }
}

function start() {
  const f = window.fb;
  buttons.forEach(id => { el(id).disabled = false; });
  f.onAuthStateChanged(f.auth, showPlayer);
  el('guest-back').onclick=()=>{el('guest-form').hidden=true;el('guest').focus();};
  el('google').onclick = () => signIn(() => f.signIn());
  el('guest').onclick = () => {
    if (localStorage.getItem('pocketseven.guest.id')) return signIn(() => f.deviceGuest(''));
    el('guest-form').hidden = false;
    el('nickname').focus();
  };
  el('guest-form').onsubmit = event => {
    event.preventDefault();
    const name = el('nickname').value.trim();
    if (name.length < 2) { status('Enter a nickname of at least two characters.'); return; }
    signIn(() => f.deviceGuest(name));
  };
  el('player-id').onclick = async () => {
    try { await navigator.clipboard.writeText(playerId); status('Player ID copied.'); }
    catch { status('Your player ID is ' + playerId); }
  };
}
const eventForm=el('event-form');
const gameTypes={NLH:'NLH',PLO:'Omaha 4',PLO5:'Omaha 5',PLO6:'Omaha 6',PLO7:'Omaha 7',PINE:'Pineapple'};
const clubCall=(op,extra={})=>window.fb.fx('psClubPlay',{clubId:activeClub||'main',op,requestId:crypto.randomUUID(),...extra});
const textNode=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
function action(label,work){
 const b=textNode('button',label);b.type='button';b.className='action';
 b.onclick=async()=>{if(b.disabled)return;b.disabled=true;try{await work();}catch(e){el('room-status').textContent=e.message||'Please try again.';}finally{b.disabled=false;}};return b;
}
function openPanel(panel){
 const u=new URL(location.href);u.searchParams.set('panel',panel);
 history.pushState({clubPanel:true},'',u);applyPanel();scrollTo(0,0);
}
function closePanel(){
 const u=new URL(location.href);u.searchParams.delete('panel');history.replaceState(null,'',u);applyPanel();el('room-status').textContent='';scrollTo(0,0);
}
function applyPanel(){
 const panel=new URL(location.href).searchParams.get('panel');
 if(canCreate&&panel==='cash'&&!requestId){
  requestId=crypto.randomUUID();
  loadTemplates();
 }
 roomForm.hidden=!(canCreate&&panel==='cash');
 eventForm.hidden=!(canCreate&&panel==='tournament');
 const managing=(owner||canCreate)&&panel==='manage';
 const entering=managing&&el('admin-view').hidden;
 el('admin-view').hidden=!managing;
 el('poker-manager-tools').hidden=!canCreate;
 for(const id of ['club-requests','manage-tables','room-editor','staff-tools'])el(id).hidden=!owner;
 el('archive-club').hidden=!owner||activeClub==='main';
 if(entering&&owner)paintManagement();
 el('game-catalog').hidden=!(roomForm.hidden&&eventForm.hidden&&el('admin-view').hidden);
}
el('cash-back').onclick=el('event-back').onclick=el('event-cancel').onclick=el('admin-back').onclick=closePanel;
window.addEventListener('popstate',applyPanel);
const eventDate=value=>{const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);};
let eventRequest='';
el('new-event').onclick=()=>{eventForm.reset();eventForm.elements.startAt.value=eventDate(Date.now()+3600000);eventRequest=crypto.randomUUID();openPanel('tournament');eventForm.elements.name.focus();};
function capGame(form,game,field){
 const cap={PLO5:8,PLO6:7,PLO7:5,DC:7}[game]||9;
 for(const option of form.elements[field].options)option.disabled=Number(option.value)>cap;
 if(Number(form.elements[field].value)>cap)form.elements[field].value=cap;
 if(form===roomForm){
  const n=Number(form.elements.maxPlayers.value);
  form.elements.autoStart.value=Math.min(+form.elements.autoStart.value,n);
  form.elements.maxRuns.disabled=game==='PLO7';if(game==='PLO7')form.elements.maxRuns.value=1;
  form.elements.omahaPotLimit.disabled=game==='PLO7';if(game==='PLO7')form.elements.omahaPotLimit.value='yes';
 }
}
roomForm.onchange=()=>capGame(roomForm,roomForm.elements.game.value,'maxPlayers');
eventForm.elements.game.onchange=()=>capGame(eventForm,eventForm.elements.game.value,'tableSize');
const templateKey=()=>JSON.stringify(['pocketseven.tables',viewerUid,activeClub]);
function templates(){try{return JSON.parse(localStorage.getItem(templateKey())||'{}');}catch{return {};}}
function loadTemplates(){el('templates').replaceChildren(new Option('Choose template',''),...Object.keys(templates()).map(n=>new Option(n,n)));}
el('save-template').onclick=()=>{const n=roomForm.elements.templateName.value.trim();if(!n){roomForm.elements.templateName.focus();return;}const saved=templates();Object.defineProperty(saved,n,{value:Object.fromEntries(new FormData(roomForm)),enumerable:true,configurable:true});localStorage.setItem(templateKey(),JSON.stringify(saved));loadTemplates();el('templates').value=n;el('room-status').textContent='Template saved on this device.';};
el('templates').onchange=e=>{const data=templates()[e.target.value];if(!data)return;for(const [key,val] of Object.entries(data))if(roomForm.elements.namedItem(key)){const field=roomForm.elements.namedItem(key);if(field.type==='checkbox')field.checked=val==='on';else field.value=val;}capGame(roomForm,roomForm.elements.game.value,'maxPlayers');};
eventForm.onsubmit=async e=>{
 e.preventDefault();const button=eventForm.querySelector('.primary');if(button.disabled)return;
 const f=eventForm.elements,settings={},cid=activeClub;button.disabled=true;
 try{
  for(const item of new FormData(eventForm)){
   const [k,v]=item;if(v==='')continue;
   if(f[k].type==='checkbox')settings[k]=true;
   else if(f[k].type==='number')settings[k]=Number(v);
   else if(f[k].type==='datetime-local')settings[k]=new Date(v).getTime();
   else settings[k]=v;
  }
  settings.pokerType=gameTypes[settings.game];settings.reentryToPrizePool=settings.reentryToPrizePool==='yes';
  settings.payouts=settings.payouts.split(',').map(x=>Number(x.trim()));
  if(settings.levels){
   settings.structure=settings.levels.trim().split(/\n/).map(line=>{const n=line.split(',').map(x=>Number(x.trim()));if(n.length!==4||!n.every(Number.isFinite))throw Error('Enter SB, BB, ante and minutes on each level row.');return {sb:n[0],bb:n[1],ante:n[2],mins:n[3]};});
  }else settings.structure=Array.from({length:25},(_,i)=>{const sb=Math.round(settings.firstBlind*1.5**i);return {sb,bb:sb*2,ante:i+1<settings.anteFromLevel||settings.anteType==='none'?0:settings.anteType==='bb'?sb*2:sb,mins:settings.levelMins};});
  delete settings.game;delete settings.levels;delete settings.firstBlind;
  eventRequest ||= crypto.randomUUID();await clubCall('event',{action:'create',requestId:eventRequest,settings});
  if(activeClub===cid){eventRequest='';closePanel();await loadRooms(cid);}
 }catch(err){el('room-status').textContent=err.message;el('room-status').scrollIntoView({block:'nearest'});}finally{button.disabled=false;}
};
function paintEvents(){
 const target=el('events');target.replaceChildren();
 for(const ev of eventRows.filter(v=>gameFilter==='All'||v.game===gameFilter)){
  const box=document.createElement('article');box.className='event-card';box.dataset.status=ev.status;box.dataset.game=ev.game;
  const label=textNode('span',ev.game+' · '+({reg:'Registration open',running:'Live',done:'Ended'}[ev.status]||ev.status));label.className='variant';
  if(ev.finalTableId){const badge=textNode('strong','FINAL TABLE');badge.className='final-table-badge';box.append(badge);}
  const summary=textNode('div','');summary.className='event-summary';
  const title=textNode('h3','');const details=action(ev.name,()=>eventInfo(ev));details.className='event-name';details.title='Tournament details';title.append(details);
  summary.append(title,textNode('p',ev.game+' · Buy-in '+chipPrice.format(ev.buyIn??ev.entry)+' · Stack '+amount.format(ev.stack)),textNode('p','Prizes '+ev.payouts.join('/')+'%'));
  box.append(summary);if(ev.supervised)box.append(textNode('p','Supervised event · Table staff can review all hole cards and the upcoming board live.'));if(ev.status!=='reg')box.append(label,textNode('p',ev.registered+'/'+ev.max+' registered · Prize pool '+chipPrice.format(ev.pool)));
  if(ev.status==='reg'&&Number.isFinite(ev.start)){const timing=textNode('div','');timing.className='event-clock';const time=textNode('b','');time.dataset.start=ev.start;const date=new Date(ev.start);timing.append(textNode('small','Starts in'),time,textNode('small',date.toLocaleDateString(undefined,{day:'2-digit',month:'2-digit'})+' · '+date.toLocaleTimeString(undefined,{hour:'2-digit',minute:'2-digit'})));box.append(timing);}
  for(const r of ev.results)box.append(textNode('p',r.rank+'. '+r.name+' · '+amount.format(r.prize)));
  if(ev.level)box.append(textNode('p','Level '+ev.level));
  const controls=document.createElement('footer'),club=memberships.find(m=>m.clubId===activeClub);
  const run=async op=>{await clubCall('event',{action:op,tournamentId:ev.id,supervisionSeen:ev.supervised===true});await loadRooms(activeClub);};
  if(ev.table&&ev.status==='running')controls.append(action('Return to table',()=>enterRoom(club,'./play/?'+new URLSearchParams({club:activeClub,game:ev.game,table:ev.table,event:ev.id,follow:'1'}))));
  if(ev.finalTableId&&!ev.table)controls.append(action('Watch final table',()=>enterRoom(club,'./play/?'+new URLSearchParams({club:activeClub,game:ev.game,table:ev.finalTableId,event:ev.id}))));
  if(!ev.mine&&(ev.status==='reg'||ev.status==='running'&&ev.canRegister)){
   const reg=action('Register ('+chipPrice.format(ev.entry)+')',()=>run('register'));reg.classList.add('register-event');if(ev.status==='reg')box.append(reg);else controls.append(reg);

  }
  if(ev.mine&&ev.status==='reg')controls.append(action('Unregister',()=>run('unregister')));
  if(ev.mine&&ev.status==='running'&&ev.addon)controls.append(action('Add-on',()=>run('addon')));
  if(ev.status==='done')controls.append(action('Final table · Champions',()=>eventInfo(ev)));if(controls.childElementCount)box.append(controls);target.append(box);
 }
 if(!target.childElementCount)target.append(emptyLobby('trophy',gameFilter==='All'?'No tournaments right now.':'No '+gameFilter+' tournaments.'));
 updateEventClocks();
}
let modalWork=null;
function nameDialog(title,label,work){
 el('club-action-title').textContent=title;el('club-action-label').textContent=label;el('club-action-name').setAttribute('aria-label',label);el('club-action-name').value='';el('club-action-error').textContent='';modalWork=work;el('club-action').showModal();
}
el('club-action-back').onclick=()=>el('club-action').close();
el('club-action').querySelector('form').onsubmit=async e=>{e.preventDefault();const b=e.submitter;if(!b||b.disabled)return;b.disabled=true;try{await modalWork(el('club-action-name').value.trim());el('club-action').close();}catch(ex){el('club-action-error').textContent=ex.message;}finally{b.disabled=false;}};
el('create-club').onclick=()=>nameDialog('Create club','Club name',async name=>{const r=await clubCall('createClub',{name});openClub(r.id);});
function paintArchived(rows){
 const box=el('archived-clubs');box.replaceChildren();if(!rows.length)return;
 const section=document.createElement('details');section.append(textNode('summary','Archived clubs'));
 for(const m of rows)section.append(action('Restore '+m.clubName,async()=>{await clubCall('restoreClub',{clubId:m.clubId});location.reload();}));box.append(section);
}
el('archive-club').onclick=()=>{
 const c=memberships.find(m=>m.clubId===activeClub);
 nameDialog('Remove club','Type “'+c.clubName+'” to archive this club. Balances and reports are kept.',async name=>{await clubCall('archiveClub',{name});location.assign('./');});
};
async function paintManagement(){
 clubStaff().catch(e=>el('room-status').textContent=e.message);
 const cid=activeClub;el('archive-club').hidden=cid==='main';
 const box=el('club-requests'),rooms=el('manage-tables');box.replaceChildren(textNode('h3','Join requests'));rooms.replaceChildren(textNode('h3','Open cash tables'));
 for(const t of roomRows){const row=textNode('article',t.name+' ');row.append(action('Close table',async()=>{if(!confirm('Close '+t.name+'?'))return;await clubCall('closeRoom',{tableId:t.id});await loadRooms(cid);await paintManagement();}));if(t.editable)row.append(editTableButton(t));rooms.append(row);}
 try{
 const res=await clubCall('requests');if(cid!==activeClub)return;
 if(!res.requests.length)box.append(textNode('p','No pending requests.'));
 for(const p of res.requests){
  const row=textNode('article',p.name+' · '+p.playerId+' '),n=document.createElement('input');n.type='number';n.min=0;n.step=1;n.value=0;n.setAttribute('aria-label','Starting chips');
  row.append(n,action('Approve',async()=>{await clubCall('admit',{target:p.uid,amount:Number(n.value)});await paintManagement();}),action('Decline',async()=>{await clubCall('decline',{target:p.uid});await paintManagement();}));box.append(row);
 }
 }catch(e){el('room-status').textContent=e.message;}
}
el('club-admin').onclick=()=>openPanel('manage');
el('manage-new-table').onclick=()=>el('new-table').click();
el('manage-new-event').onclick=()=>el('new-event').click();

if (window.fb) start(); else window.addEventListener('firebase-ready', start, { once:true });
function labelled(title,type='text',value=''){
 const label=textNode('label',title),input=document.createElement('input');input.type=type;input.value=value;label.append(input);return [label,input];
}
async function clubStaff(){
 const cid=activeClub,box=el('staff-tools');box.replaceChildren();
 const v=await clubCall('members');if(cid!==activeClub)return;
 const settings=document.createElement('details');settings.append(textNode('summary','Club settings'));
 const [nameLabel,name]=labelled('Club name','text',v.name),[rakeLabel,rake]=labelled('Default rake (%)','number',v.rake),[noticeLabel,notice]=labelled('Club announcement');
 const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp';const fileLabel=textNode('label','Club logo');fileLabel.append(file);
 settings.append(fileLabel,action('Save club logo',async()=>{
  const item=file.files[0];if(!item||item.size>8000000)throw Error('Choose an image smaller than 8 MB.');
  const url=URL.createObjectURL(item),img=new Image();
  try{img.src=url;await img.decode();const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
   const ctx=canvas.getContext('2d'),scale=Math.min(192/img.width,192/img.height);ctx.fillStyle='#0d1c25';ctx.fillRect(0,0,192,192);ctx.drawImage(img,(192-img.width*scale)/2,(192-img.height*scale)/2,img.width*scale,img.height*scale);
   await clubCall('clubLogo',{logo:canvas.toDataURL('image/jpeg',.85)});cardCache.delete(cid);file.value='';el('room-status').textContent='Club logo saved.';
  }finally{URL.revokeObjectURL(url);}
 }));
 settings.append(nameLabel,rakeLabel,action('Save settings',async()=>{await clubCall('clubSettings',{name:name.value,rake:+rake.value});location.reload();}),noticeLabel,action('Publish announcement',async()=>{await clubCall('broadcast',{text:notice.value});await loadRooms(cid);el('room-status').textContent='Announcement saved.';}));
 box.append(settings,textNode('h3','Players · chips · roles'));
 const [searchLabel,search]=labelled('Search by player name or ID','search');box.append(searchLabel);
 const list=document.createElement('div');box.append(list);
 function draw(){
  list.replaceChildren();const term=search.value.toLowerCase().trim();
  for(const p of v.members.filter(x=>(x.name+' '+x.playerId).toLowerCase().includes(term))){
   const row=document.createElement('details');row.append(textNode('summary',p.name+' · '+amount.format(p.balance)+' · '+p.role));
   let built=false;
   row.ontoggle=async()=>{
    if(built||!row.open)return;built=true;
    try{
     const d=await clubCall('playerDetail',{target:p.uid});row.append(textNode('p','Player ID · '+(p.playerId||'—')));
     const [pl,phone]=labelled('Phone','tel',d.phone),[nl,notes]=labelled('Notes','text',d.notes);
     row.append(pl,nl,action('Save player details',async()=>{await clubCall('playerInfo',{target:p.uid,phone:phone.value,notes:notes.value});el('room-status').textContent='Player details saved.';}));
     if(p.uid!==viewerUid){
      for(const dir of ['add','remove'])row.append(action(dir==='add'?'Add chips':'Remove chips',()=>walletSheet(p,dir)));
      const role=document.createElement('select');role.setAttribute('aria-label','Club role');role.append(...['player','agent','manager'].map(x=>new Option(x,x)));role.value=p.role;
      const agent=document.createElement('select');agent.setAttribute('aria-label','Assigned agent');agent.append(new Option('No assigned agent',''),...v.members.filter(x=>x.uid!==p.uid&&['agent','manager'].includes(x.role)).map(x=>new Option(x.name,x.uid)));agent.value=p.agentUid;
      const [pctLabel,pct]=labelled('Agent share (%)','number',p.agentPct);
      row.append(role,agent,pctLabel,action('Save role and assignment',async()=>{await clubCall('role',{target:p.uid,role:role.value,agentUid:agent.value,agentPct:+pct.value});await clubStaff();}));
     }
     const [msgLabel,msg]=labelled('Message to player');row.append(msgLabel,action('Send club message',async()=>{await clubCall('messagePlayer',{target:p.uid,text:msg.value});el('room-status').textContent='Message saved in the player’s club lobby.';}));
     row.append(textNode('h4','Game log'));if(!d.rows.length)row.append(textNode('p','No games recorded.'));
     if(d.rows.length){
      const total=key=>d.rows.reduce((sum,entry)=>sum+Math.round((entry[key]||0)*100),0)/100;
      row.append(textNode('strong','Last '+d.rows.length+' records · Net '+chipPrice.format(total('result'))+' · Rake '+chipPrice.format(total('rake'))));
     }
     for(const log of d.rows)row.append(textNode('p',new Date(log.at).toLocaleDateString()+' · '+log.game+' · '+amount.format(log.result)+' · rake '+amount.format(log.rake)));
    }catch(e){built=false;el('room-status').textContent=e.message;}
   };list.append(row);
  }
 }
 search.oninput=draw;draw();
}
async function openCashier(){
 const cid=activeClub,ticket=session;
 const box=boardDialog('Cashier');
 const message=textNode('p','Loading balances…');
 box.append(message);
 let result;
 try{result=await clubCall('members');}
 catch(error){message.textContent=error.message;return;}
 if(cid!==activeClub||session!==ticket||!message.isConnected)return;
 const mine=result.members.find(p=>p.uid===viewerUid);
 message.textContent='My balance · '+chipPrice.format(mine?.balance??0);
 const [label,search]=labelled('Find player by name or ID','search');
 const list=textNode('div','');
 list.className='cashier-list';
 box.append(label,list);
 function draw(){
  const query=search.value.trim().toLowerCase();
  const rows=result.members.filter(p=>p.uid!==viewerUid&&(p.name+' '+p.playerId).toLowerCase().includes(query));
  list.replaceChildren();
  for(const person of rows){
   const row=textNode('article','');
   const identity=textNode('strong',person.name);
   identity.append(textNode('small',person.playerId+' · '+person.role));
   row.append(identity,textNode('b',chipPrice.format(person.balance)));
   for(const direction of ['add','remove']){
    const button=action(direction==='add'?'Add chips':'Remove chips',()=>walletSheet(person,direction,true));
    button.dataset.transfer=direction;
    row.append(button);
   }
   list.append(row);
  }
  if(!rows.length)list.append(textNode('p','No matching players.'));
 }
 search.oninput=draw;
 draw();
}
el('cashier').onclick=openCashier;
function walletSheet(person,direction,fromCashier=false){
 const cid=activeClub,viewer=viewerUid;
 let transferId=crypto.randomUUID();
 let previousAmount=null;
 const adding=direction==='add',label=adding?'Add chips':'Remove chips',box=boardDialog(person.name);
 const title=textNode('p','Current balance · '+chipPrice.format(person.balance));title.className='balance-now';
 const [field,input]=labelled('Chip amount','number',100);input.min='.01';input.step='.01';if(!adding)input.max=person.balance;
 const presets=document.createElement('div');presets.className='chip-presets';
 for(const n of [100,500,1000,5000,10000])presets.append(action('+'+amount.format(n),()=>{input.value=(+input.value||0)+n;preview();}));
 if(!adding)presets.append(action('All',()=>{input.value=person.balance;preview();}));
 const after=textNode('strong',''),error=textNode('p',''),apply=action(label,async()=>{
  const n=+input.value;if(!input.reportValidity()||!(n>0))return;
  if(activeClub!==cid||viewerUid!==viewer)return;
  if(previousAmount!==n)transferId=crypto.randomUUID();
  previousAmount=n;
  const currentBox=apply.parentElement;
  try{
   await clubCall('wallet',{target:person.uid,direction,amount:n,requestId:transferId});
   if(activeClub!==cid||viewerUid!==viewer||!currentBox.contains(apply))return;
   if(fromCashier)await openCashier();
   else{el('info-panel').close();await clubStaff();}
  }
  catch(e){error.textContent=e.message;}
 });
 function preview(){const n=+input.value;after.textContent='New balance · '+chipPrice.format(person.balance+(adding?n:-n));apply.disabled=!input.checkValidity()||!(n>0);}
 after.className='wallet-preview '+direction;apply.classList.add('wallet-apply',direction);box.append(title,field,presets,after,error,apply);input.oninput=preview;preview();
 if(fromCashier)box.append(action('Back to cashier',openCashier));
}
function editTableButton(t){
 return action('Edit settings',()=>{
  const box=el('room-editor');box.replaceChildren(textNode('h3',t.name));const inputs={};
  for(const [key,label] of [['blinds','Small blind'],['rakePercent','Rake (%)'],['minBuyIn','Minimum buy-in'],['maxBuyIn','Maximum buy-in']]){
   const [l,n]=labelled(label,'number',t[key]);n.step='.01';inputs[key]=n;box.append(l);
  }
  box.append(action('Save table settings',async()=>{await clubCall('editRoom',{tableId:t.id,...Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,+v.value]))});box.replaceChildren();el('room-status').textContent='Saved. Blinds and rake apply from the next hand.';}),action('Cancel',()=>box.replaceChildren()));box.scrollIntoView({block:'nearest'});
 });
}

function boardDialog(title){
 const dlg=el('info-panel');el('info-title').textContent=title;const box=el('info-body');box.className='';box.replaceChildren();if(!dlg.open)dlg.showModal();return box;
}
el('info-back').onclick=()=>el('info-panel').close();
el('club-ranks').onclick=()=>{
 const box=boardDialog('Club leaderboard'),tabs=document.createElement('div'),list=document.createElement('ol');tabs.className='game-pills';box.append(tabs,list);let rev=0;
 async function render(period){const ticket=++rev;list.textContent='Loading…';
   try{const result=await clubCall('ranks',{period});if(rev!==ticket)return;list.replaceChildren(...result.rows.map((p,i)=>textNode('li',p.name+' · '+p.score)));if(!result.rows.length)list.textContent='No ranked results yet.';}
   catch(e){if(rev===ticket)list.textContent=e.message;}
   for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.period===period));
 }
 for(const [period,label] of [['wins','All-time wins'],['week','Last 7 days'],['trophies','Tournament wins']]){const b=action(label,()=>render(period));b.dataset.period=period;tabs.append(b);}render('wins');
};
async function showPrivateSettings(){
 if(!hasPrivateAccess)return;
 const ticket=session,box=boardDialog(document.querySelector('.private-settings').textContent);
 box.append(textNode('p',canDelegate?'Owner access is active for your verified Google account. Open a table to use its supervision controls.':'Access is active. Open a table to use its supervision controls.'));
 if(!canDelegate)return;
 box.append(textNode('h3','Grant access to another account'));
 const mail=document.createElement('input');mail.type='email';mail.required=true;mail.setAttribute('aria-label','Google account email');mail.placeholder='Google account email';
 const feedback=textNode('p',''),list=document.createElement('div');
 async function reload(){const v=await clubCall('accessList');if(ticket!==session)return;list.replaceChildren(...v.accounts.map(a=>{
  const row=textNode('p',a.email+' ');row.append(action('Revoke access',async()=>{if(!confirm('Revoke access for '+a.email+'?'))return;try{await clubCall('accessRevoke',{target:a.uid});await reload();}catch(e){feedback.textContent=e.message;}}));return row;
 }));}
 box.append(mail,action('Grant access',async()=>{if(!mail.reportValidity())return;if(mail.value.trim().toLowerCase()===window.fb.auth.currentUser?.email?.toLowerCase()){feedback.textContent='Your owner access is already active.';return;}try{await clubCall('accessGrant',{email:mail.value});mail.value='';await reload();}catch(e){feedback.textContent=e.message;}}),list,feedback);
 try{await reload();}catch(e){feedback.textContent=e.message;}
}
document.querySelectorAll('.private-settings').forEach(b=>b.onclick=showPrivateSettings);
function eventInfo(ev){
 const box=boardDialog(ev.name);box.append(textNode('p',ev.game+' · '+ev.registered+'/'+ev.max+' entries · Prize pool '+amount.format(ev.pool)));
 if(ev.status==='done'){
  const top=ev.results.filter(p=>p.rank<=3).sort((a,b)=>a.rank-b.rank);
  const rankName=p=>['Champion','Runner-up','3rd Place'][p.rank-1]||'Place '+p.rank;
  const share=(text)=>action('Share results',async()=>{if(navigator.share)await navigator.share({title:ev.name,text});else{await navigator.clipboard.writeText(text);box.append(textNode('p','Results copied.'));}});
  const medal=p=>{const m=textNode('span',['🥇','🥈','🥉'][p.rank-1]);m.className='prize-medal';return m;};
  function portrait(p){
   box.replaceChildren(textNode('small','FINAL TABLE'),medal(p),textNode('h2',rankName(p)),textNode('h3',p.name),textNode('strong','+'+chipPrice.format(p.prize)));
   box.className='winning-player';box.append(share(ev.name+' · '+rankName(p)+' · '+p.name+' · '+chipPrice.format(p.prize)),action('Back to podium',()=>eventInfo(ev)));
  }
  box.append(textNode('h3','Final table'));const podium=document.createElement('div');podium.className='champions-podium';
  for(const p of [...top].sort((a,b)=>[2,1,3].indexOf(a.rank)-[2,1,3].indexOf(b.rank))){const b=action(p.name,()=>portrait(p));b.className='prize-place rank-'+p.rank;b.replaceChildren(medal(p),textNode('b',p.name),textNode('small',rankName(p)),textNode('strong','+'+chipPrice.format(p.prize)));podium.append(b);}
  box.append(podium);
  for(const p of ev.results.filter(p=>p.rank>3))box.append(textNode('p',p.rank+'. '+p.name+' · '+chipPrice.format(p.prize)));
  box.append(share(ev.name+'\n'+ev.results.map(p=>p.rank+'. '+p.name+' · '+amount.format(p.prize)).join('\n')));
 }else{
 const rows=document.createElement('ol');for(const level of ev.structure||[])rows.append(textNode('li',level.sb+' / '+level.bb+' · ante '+level.ante+' · '+level.mins+' min'));box.append(textNode('h3','Blind structure'),rows);
 const ranks=document.createElement('ol');for(const p of ev.standings||[])ranks.append(textNode('li',p.name+(p.out?' · Eliminated':' · In play')));box.append(textNode('h3','Entrants'),ranks);
 if(canCreate){
  if(hasPrivateAccess&&(ev.status==='reg'||ev.canRegister))for(const cmd of eventCommands){
   box.append(action(cmd.label,async()=>{await clubCall('event',{action:cmd.action,tournamentId:ev.id});el('info-panel').close();await loadRooms(activeClub);}));
  }
  const [lbl,level]=labelled('Late registration through level','number',ev.lateLevel||0);box.append(lbl,action('Update registration',async()=>{await clubCall('event',{action:'registration',tournamentId:ev.id,lateRegUntilLevel:+level.value});await loadRooms(activeClub);el('info-panel').close();}));
  if(ev.status==='reg'){
   const eventAction=async op=>{await clubCall('event',{action:op,tournamentId:ev.id});el('info-panel').close();await loadRooms(activeClub);};
   box.append(action('Start tournament',()=>eventAction('start')),action('Cancel tournament',()=>{if(confirm('Cancel '+ev.name+' and refund entries?'))return eventAction('cancel');}));
   const [pl,prize]=labelled('House-funded prize','number',ev.added||0),[bl,bonus]=labelled('Early registration bonus (%)','number',ev.early||0);
   box.append(pl,bl,action('Save prizes',async()=>{await clubCall('event',{action:'prizeconfig',tournamentId:ev.id,prizePoolMode:ev.poolMode||'entries',addedPrize:+prize.value,earlyRegistrationBonusPct:+bonus.value,earlyRegistrationBonusUntilStart:!!ev.earlyUntil});await loadRooms(activeClub);el('info-panel').close();}));
  }
 }
 }
}
