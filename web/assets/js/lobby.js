const el = id => document.getElementById(id);
const status = text => { el('status').textContent = text; };
const buttons = ['google', 'guest'];
let playerId = '';
let endSubscriptions = () => {};
let busy = false;

function showClubs(records) {
  const container = el('clubs');
  container.replaceChildren();
  if (!records.length) {
    container.textContent = 'You have no approved club memberships yet.';
    return;
  }
  records.forEach(club => {
    const link = document.createElement('a');
    const arrow = document.createElement('span');
    link.href = './club/?club=' + encodeURIComponent(club.clubId);
    link.textContent = club.clubName || club.clubId;
    arrow.textContent = '›';
    arrow.setAttribute('aria-hidden', 'true');
    link.append(arrow);
    container.append(link);
    if (['club_owner','manager','super_admin'].includes(club.role)) {
      const union = document.createElement('a');
      union.href = link.href + '&view=union';
      union.textContent = 'Union · ' + (club.clubName || club.clubId);
      container.append(union);
    }
  });
}

function showPlayer(user) {
  endSubscriptions();
  el('guest-form').hidden = true;
  el('login').hidden = Boolean(user);
  el('lobby').hidden = !user;
  el('identity').hidden = !user;
  el('player-id').hidden = true;
  playerId = '';
  if (!user) return;
  const f = window.fb;
  el('player-name').textContent = user.displayName || 'Player';
  el('clubs').textContent = 'Loading memberships…';
  const stopProfile = f.onSnapshot(f.doc(f.db,'users',user.uid), snap => {
    const profile = snap.data() || {};
    el('player-name').textContent = profile.username || user.displayName || 'Player';
    playerId = String(profile.playerId || '');
    el('player-id').textContent = 'ID · ' + playerId;
    el('player-id').hidden = !playerId;
  }, () => status('Your profile could not be loaded.'));
  const query = f.query(f.collection(f.db,'memberships'), f.where('uid','==',user.uid));
  const stopClubs = f.onSnapshot(query, snap => showClubs(snap.docs.map(d => d.data()).filter(m => m.status === 'approved' && !m.removedFromClub)), () => { el('clubs').textContent = 'Club memberships could not be loaded.'; });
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
