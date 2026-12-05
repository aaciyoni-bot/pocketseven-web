const el = id => document.getElementById(id);
const status = text => { el('status').textContent = text; };
const buttons = ['google', 'guest'];
let playerId = '';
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
const clubRulesVersion='club-rules-v2';
const hebrewClubRules=/^he(?:-|$)/i.test(navigator.language);
if(hebrewClubRules){
 const dialog=el('club-rules');dialog.lang='he';dialog.dir='rtl';
 el('rules-heading').textContent='תקנון המועדון';el('rules-cancel').textContent='ביטול';
 el('club-play-info').textContent='המשחק מתנהל בצ׳יפים וירטואליים. בעת בחירת מהלך, הבוטים יכולים להשתמש בקלפים הפרטיים של היריבים ובקלפים הבאים שייפתחו על השולחן.';
 el('read-club-label').textContent='קראתי את תקנון המועדון שנשלח אליי';
}
const acknowledgedClubs=new Set();
let deferredRules=null,confirming=false;
function showClubRules(name,label,action){
 const box=el('club-rules');if(box.open)return;
 deferredRules=action;el('read-club-rules').checked=false;el('rules-club').textContent=name;el('rules-error').textContent='';
 el('rules-continue').textContent=hebrewClubRules?(label==='Enter table'?'כניסה לשולחן':'בקשת הצטרפות'):label;box.showModal();
}
el('rules-cancel').onclick=()=>el('club-rules').close();
el('club-rules').addEventListener('cancel',e=>{if(confirming)e.preventDefault();});
el('club-rules').querySelector('form').onsubmit=async e=>{
 e.preventDefault();if(confirming||!deferredRules||!el('read-club-rules').checked)return;
 const version=session,action=deferredRules;confirming=true;
 el('rules-cancel').disabled=el('rules-continue').disabled=true;
 try{await action();if(session===version)el('club-rules').close();}
 catch(error){if(session===version)el('rules-error').textContent=error.message||'Please try again.';}
 finally{confirming=false;el('rules-cancel').disabled=el('rules-continue').disabled=false;}
};
function enterRoom(club,href){
 if(club.clubRulesVersion===clubRulesVersion||acknowledgedClubs.has(club.clubId)){location.assign(href);return;}
 const version=session;
 showClubRules(club.clubName,'Enter table',async()=>{
  await window.fb.fx('psClubPlay',{clubId:club.clubId,op:'acceptClubRules',rulesVersion:clubRulesVersion,readClubRules:true});
  if(version===session&&activeClub===club.clubId){acknowledgedClubs.add(club.clubId);location.assign(href);}
 });
}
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
function openClub(id, push=true) {
  activeClub=id;
  if(push){const url=new URL(location.href);if(id)url.searchParams.set('club',id);else url.searchParams.delete('club');history.pushState(null,'',url);}
  renderClubs();
  if(push)window.scrollTo(0,0);
}
function renderClubs() {
  const club=memberships.find(c=>c.clubId===activeClub);
  el('lobby').hidden=!viewerUid||!!club;el('live-tables').hidden=!viewerUid||!club;
  el('clubs').replaceChildren(...memberships.map(c=>clubButton(c.clubName, 'Club '+clubCode(c.clubId)+'  ›',()=>openClub(c.clubId))));
  el('club-message').textContent=memberships.length?'':'Find a club below to request membership.';
  el('pending-section').hidden=!pendingRows.size;
  el('pending-clubs').replaceChildren(...Array.from(pendingRows.values(),m=>{const p=document.createElement('p');p.textContent=m.clubName||'Club '+clubCode(m.clubId);return p;}));
  el('wallet').hidden=!club||!Number.isFinite(club.balance);
  el('chip-count').textContent=club&&Number.isFinite(club.balance)?amount.format(club.balance):'';
  el('wallet').setAttribute('aria-label','Club balance '+el('chip-count').textContent);
  const reports=document.querySelector('a[aria-label="Club reports"]');
  reports.href=club?'./club/?club='+encodeURIComponent(club.clubId):'./club/';
  if(!club){resetRooms();return;}
  el('reports-link').href=reports.href;el('active-club-name').textContent=club.clubName;
  el('club-code').textContent='Club '+clubCode(club.clubId);
  const url=new URL(location.href),room=url.searchParams.get('table'),game=url.searchParams.get('game')||'NLH';
  if(room&&/^ps_(?:room|live)_[a-f0-9]{24}$/.test(room)){
   url.searchParams.delete('table');url.searchParams.delete('game');history.replaceState(null,'',url);
   enterRoom(club,'./play/?'+new URLSearchParams({club:activeClub,game,table:room}));
  }
  loadRooms(club.clubId);
}
const roomForm=el('room-form');
let roomContext='',roomVersion=0,roomTimer,opening=false,requestId='';
let roomRows=[],gameFilter='All';
function paintRooms(){
  const filtered=roomRows.filter(t=>gameFilter==='All'||t.game===gameFilter);
    el('play-links').replaceChildren(...filtered.map(t=>{
      const a=document.createElement('a');a.className='club-row';
      a.href='./play/?'+new URLSearchParams({club:activeClub,game:t.game,table:t.id});
      const name=document.createElement('strong'),details=document.createElement('small');name.textContent=t.name;
      details.textContent=t.game+' · '+t.blinds+' / '+(t.blinds*2)+' · '+(t.occupied==null?t.maxPlayers+' seats':t.occupied+'/'+t.maxPlayers+' seated')+'  ›';
      a.append(name,details);
      const club=memberships.find(c=>c.clubId===activeClub);
      if(club)a.onclick=e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;e.preventDefault();enterRoom(club,a.href);};
      return a;
    }));
    if(roomForm.hidden)el('room-status').textContent=filtered.length?'':gameFilter==='All'?'No open tables.':'No open '+gameFilter+' tables.';
}
el('table-filters').onclick=e=>{
 const selected=e.target.closest('button[data-game]');if(!selected)return;
 gameFilter=selected.dataset.game;
 for(const option of el('table-filters').children)option.setAttribute('aria-pressed',String(option===selected));
 paintRooms();
};
function resetRooms(){
  roomRows=[];gameFilter='All';for(const b of el('table-filters').children)b.setAttribute('aria-pressed',String(b.dataset.game==='All'));
  clearTimeout(roomTimer);++roomVersion;roomContext='';requestId='';opening=false;
  roomForm.hidden=true;roomForm.reset();roomForm.querySelector('[type=button]').disabled=false;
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
    el('new-table').hidden=!result.canOpen;
    if(!result.canOpen)roomForm.hidden=true;
    roomRows=result.tables;paintRooms();
  }catch(e){if(ticket===roomVersion)el('room-status').textContent=e.message||'Could not load tables.';}
  finally{if(ticket===roomVersion)roomTimer=setTimeout(()=>loadRooms(cid),12000);}
}
el('new-table').onclick=()=>{if(!roomForm.hidden)return;requestId=crypto.randomUUID();roomForm.hidden=false;roomForm.elements.name.focus();el('room-status').textContent='';};
el('room-cancel').onclick=()=>{roomForm.reset();roomForm.hidden=true;loadRooms(activeClub);};
roomForm.onsubmit=async e=>{
  e.preventDefault();if(opening)return;
  const cid=activeClub,context=roomContext,fields=Object.fromEntries(new FormData(roomForm));
  for(const k of ['blinds','maxPlayers','minBuyIn','maxBuyIn','actionTime'])fields[k]=Number(fields[k]);
  opening=true;roomForm.querySelector('.primary').disabled=true;el('room-cancel').disabled=true;
  try{
    await window.fb.fx('psClubPlay',{op:'open',clubId:cid,requestId,...fields});
    if(context!==roomContext)return;
    roomForm.reset();roomForm.hidden=true;gameFilter='All';for(const b of el('table-filters').children)b.setAttribute('aria-pressed',String(b.dataset.game==='All'));await loadRooms(cid);
  }catch(e){if(context===roomContext)el('room-status').textContent=e.message||'Could not open table.';}
  finally{if(context===roomContext){opening=false;roomForm.querySelector('.primary').disabled=false;el('room-cancel').disabled=false;}}
};

el('choose-again').onclick=()=>openClub('');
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
        showClubRules(c.name,'Request to join',async()=>{
          await window.fb.fx('psClubPlay',{clubId:c.id,op:'request',rulesVersion:clubRulesVersion,readClubRules:true});
          if(ticket===searchVersion&&version===session){row.disabled=true;row.lastElementChild.textContent='Request pending';}
        });
      });
      row.disabled=!approved&&(pending||c.status!=='none');target.append(row);
    }
  }catch(error){if(ticket===searchVersion&&version===session)target.textContent=error.message||'Search failed. Please try again.';}
};
function showPlayer(user) {
  const current = ++session;acknowledgedClubs.clear();deferredRules=null;if(el('club-rules').open)el('club-rules').close();
  endSubscriptions();
  memberships = [];
  viewerUid = user?.uid || '';
  pendingRows.clear();
  ++searchVersion;el('search-result').replaceChildren();
  el('search-form').reset();const findId=new URL(location.href).searchParams.get('find');if(findId)el('search-code').value=clubCode(findId);
  renderClubs();
  status('');
  document.body.classList.toggle('signed-in', Boolean(user));
  el('guest-form').hidden = true;
  el('entry-feature').hidden = Boolean(user);
  el('lobby').hidden = !user;
  el('live-tables').hidden = true;
  el('identity').hidden = !user;
  el('player-id').hidden = true;
  playerId = '';
  if (!user) return;
  const f = window.fb;
  el('player-name').textContent = user.displayName || 'Player';
  el('clubs').replaceChildren();
  el('club-message').textContent = 'Loading clubs…';
  const stopProfile = f.onSnapshot(f.doc(f.db,'users',user.uid), snap => {
    if (session !== current) return;
    const profile = snap.data() || {};
    el('player-name').textContent = profile.username || user.displayName || 'Player';
    playerId = String(profile.playerId || '');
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
    memberships=rows;pendingRows.clear();for(const m of all)if(m.status==='pending'&&!m.removedFromClub)pendingRows.set(m.clubId,m);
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
if (window.fb) start(); else window.addEventListener('firebase-ready', start, { once:true });
