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

function selectClub(id) {
  const club = memberships.find(row => row.clubId === id);
  selectedClub = club?.clubId || '';
  el('clubs').value = selectedClub;
  const balance = club?.balance;
  const hasBalance = typeof balance === 'number' && Number.isFinite(balance);
  el('wallet').hidden = !hasBalance;
  el('chip-count').textContent = hasBalance ? amount.format(balance) : '';
  el('wallet').setAttribute('aria-label', hasBalance ? 'Club balance: ' + amount.format(balance) : 'Club balance');
  document.querySelector('a[aria-label="Club reports"]').href = selectedClub
    ? './club/?club=' + encodeURIComponent(selectedClub) : './club/';
}

function showClubs(rows) {
  memberships = rows;
  el('clubs').replaceChildren(...rows.map(club => new Option(club.clubName, club.clubId)));
  el('clubs').hidden = !rows.length;
  el('club-message').textContent = rows.length ? '' : 'No approved clubs yet.';
  const saved = localStorage.getItem('pocketseven.club.' + viewerUid);
  const id = [selectedClub, saved, rows[0]?.clubId].find(key => rows.some(club => club.clubId === key));
  selectClub(id);
}

function showPlayer(user) {
  const current = ++session;
  endSubscriptions();
  memberships = [];
  viewerUid = user?.uid || '';
  selectClub('');
  status('');
  document.body.classList.toggle('signed-in', Boolean(user));
  el('guest-form').hidden = true;
  el('entry-feature').hidden = Boolean(user);
  el('lobby').hidden = !user;
  el('identity').hidden = !user;
  el('player-id').hidden = true;
  playerId = '';
  if (!user) return;
  const f = window.fb;
  el('player-name').textContent = user.displayName || 'Player';
  el('clubs').hidden = true;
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
    const rows = await window.PocketSevenClubs.resolve(f, snap.docs.map(d => d.data()));
    if (session === current && pending === revision) showClubs(rows);
  }, () => {
    if (session !== current) return;
    ++revision;
    showClubs([]);
    el('club-message').textContent = 'Club memberships could not be loaded.';
  });
  endSubscriptions = () => { stopProfile(); stopClubs(); };
}

el('clubs').onchange = () => {
  selectClub(el('clubs').value);
  if (selectedClub) localStorage.setItem('pocketseven.club.' + viewerUid, selectedClub);
};
const variantNames = {All:'No-Limit Hold’em', NLH:'No-Limit Hold’em', PLO:'4-card Omaha', PLO5:'5-card Omaha', PLO6:'6-card Omaha', PINE:'Pineapple'};
el('filters').onclick = event => {
  const button = event.target.closest('button[data-game]');
  if (!button) return;
  const game = button.dataset.game;
  for (const item of el('filters').children) item.setAttribute('aria-pressed',String(item === button));
  el('sample-title').textContent = variantNames[game];
  el('sample-table').href = game === 'All' ? './table/' : './table/?game=' + game;
};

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
