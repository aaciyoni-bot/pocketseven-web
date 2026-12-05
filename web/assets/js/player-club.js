const {
  useEffect,
  useState,
  useRef
} = React;
const groups = [['Portraits', 1, 18], ['Animals', 19, 9], ['Anime', 28, 9], ['Fantasy', 37, 9]];
const urlFor = n => '/assets/avatars/portraits/portrait-' + String(n).padStart(2, '0') + '.webp';
const downloadCSV = (rows, filename) => {
  const csv = '\uFEFF' + rows.map(r => r.map(x => `"${String(x ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], {
    type: 'text/csv;charset=utf-8'
  });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
const pendingCommands = new Map();
function psCommand(name, data) {
  const key = JSON.stringify([window.fb.auth.currentUser?.uid, name, data]);
  if (pendingCommands.has(key)) return pendingCommands.get(key);
  const body = {
    ...data,
    requestId: data.requestId || crypto.randomUUID()
  };
  const task = window.fb.fx(name, body).catch(e => {
    if (['functions/unavailable', 'functions/deadline-exceeded'].includes(e.code)) return window.fb.fx(name, body);
    throw e;
  }).finally(() => pendingCommands.delete(key));
  pendingCommands.set(key, task);
  return task;
}
function UnionPanel({
  clubId,
  expanded = false,
  showToast
}) {
  const [view, setView] = useState(null),
    [error, setError] = useState(''),
    [value, setValue] = useState('');
  const [version, reload] = useState(0),
    [busy, setBusy] = useState(false),
    [rates, setRates] = useState({});
  const [report, setReport] = useState(null),
    [inbox, setInbox] = useState([]),
    [open, setOpen] = useState(expanded);
  const lock = useRef(false);
  useEffect(() => {
    if (!open) return;
    let here = true;
    window.fb.fx('pkUnionView', {
      clubId
    }).then(async v => {
      if (!here) return;
      setView(v);
      if (v.permissions?.viewClubReports) {
        const items = await window.fb.fx('pkUnionInbox', {
          op: 'list',
          clubId
        });
        if (here) setInbox(items.items);
      }
    }).catch(e => here && setError(e.message));
    return () => {
      here = false;
    };
  }, [clubId, version, open]);
  const act = async fn => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await fn();
      reload(v => v + 1);
    } catch (e) {
      setError(e.message || 'Unable to complete the request.');
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const admin = (op, details) => act(async () => {
    await psCommand('pkUnionAdmin', {
      clubId,
      unionId: view.union?.id,
      op,
      ...details
    });
    setValue('');
    setReport(null);
    showToast('Union updated', 'success');
  });
  const rate = c => rates[c.clubId] ?? (c.clubRakeShareBps == null ? 10 : c.clubRakeShareBps / 100);
  const share = c => React.createElement("label", null, "Club rake share (%)", React.createElement("input", {
    type: "number",
    min: "0",
    max: "100",
    step: ".01",
    value: rate(c),
    onChange: e => setRates({
      ...rates,
      [c.clubId]: e.target.value
    })
  }));
  const exportReport = (r, received) => act(async () => {
    const entries = [];
    const args = received ? {
      clubId
    } : {
      unionId: view.union.id
    };
    for (let page = 0; page < r.header.pageCount; page++) {
      const result = await window.fb.fx(received ? 'pkUnionInbox' : 'pkUnionReport', {
        ...args,
        op: 'page',
        reportId: r.reportId,
        page
      });
      entries.push(...result.rows);
    }
    const rows = [['Section', 'Club ID', 'Name', 'Hands', 'Result', 'Gross rake', 'Club share', 'Union share']];
    entries.filter(x => ['clubs', 'players'].includes(x.group)).forEach(({
      group,
      value: v
    }) => rows.push([group, v.clubId, v.name, v.handCount, v.netCents / 100, v.grossRakeCents / 100, v.clubShareCents / 100, v.unionFeeCents / 100]));
    downloadCSV(rows, 'pocketseven-union-report.csv');
  });
  return React.createElement("details", {
    className: "ps-tools glass-panel",
    open,
    onToggle: e => setOpen(e.currentTarget.open)
  }, React.createElement("summary", null, "♛ Union"), error && React.createElement("p", {
    role: "alert"
  }, error, " ", React.createElement("button", {
    onClick: () => {
      setError('');
      reload(v => v + 1);
    }
  }, "Retry")), open && !view && !error && React.createElement("p", null, "Loading union…"), view && React.createElement("fieldset", {
    disabled: busy
  }, !view.union && view.permissions.clubOwner && (view.outgoing?.status === 'pending' ? React.createElement("p", null, "Join request pending ", React.createElement("button", {
    onClick: () => admin('withdraw', {
      unionId: view.outgoing.unionId,
      applicationId: view.outgoing.applicationId
    })
  }, "Withdraw")) : React.createElement("div", null, React.createElement("label", null, "Union name or 5-digit ID", React.createElement("input", {
    value: value,
    onChange: e => setValue(e.target.value)
  })), React.createElement("button", {
    disabled: value.trim().length < 2,
    onClick: () => admin('create', {
      name: value.trim()
    })
  }, "Create union"), React.createElement("button", {
    disabled: !/^\d{5}$/.test(value.trim()),
    onClick: () => admin('request', {
      unionId: value.trim()
    })
  }, "Request to join"))), view.union && React.createElement(React.Fragment, null, React.createElement("p", null, React.createElement("strong", null, view.role === 'master' ? 'Union Master' : 'Union member'), " · #", view.union.id), React.createElement("p", null, view.union.clubCount, " clubs · ", view.union.playerCount, " players"), view.union.clubs.map(c => React.createElement("div", {
    key: c.clubId
  }, c.name)), view.permissions.masterOwner && view.terms.filter(c => c.role === 'member').map(c => React.createElement("div", {
    className: "ps-union-row",
    key: c.clubId
  }, React.createElement("strong", null, c.name), share(c), React.createElement("button", {
    onClick: () => admin('setRakeShare', {
      targetClubId: c.clubId,
      expectedEpoch: c.epoch,
      expectedRateVersion: c.rateVersion,
      clubRakeShareBps: Math.round(Number(rate(c)) * 100)
    })
  }, "Save share"))), (view.incoming || []).map(c => React.createElement("div", {
    className: "ps-union-row",
    key: c.applicationId
  }, React.createElement("b", null, c.name), share(c), React.createElement("button", {
    onClick: () => admin('approve', {
      targetClubId: c.clubId,
      applicationId: c.applicationId,
      clubRakeShareBps: Math.round(Number(rate(c)) * 100)
    })
  }, "Approve"), React.createElement("button", {
    onClick: () => admin('reject', {
      targetClubId: c.clubId,
      applicationId: c.applicationId
    })
  }, "Decline"))), view.permissions.manageUnion && React.createElement("button", {
    onClick: () => act(async () => setReport(await window.fb.fx('pkUnionReport', {
      unionId: view.union.id,
      op: 'preview',
      from: Date.now() - 7 * 86400000,
      to: Date.now() + 1
    })))
  }, "Prepare 7-day report"), report && React.createElement("div", null, React.createElement("button", {
    onClick: () => exportReport(report, false)
  }, "Export union CSV"), view.union.clubs.filter(c => c.clubId !== clubId).map(c => React.createElement("button", {
    key: c.clubId,
    onClick: () => act(async () => {
      await psCommand('pkUnionSendReport', {
        unionId: view.union.id,
        clubId: c.clubId,
        reportId: report.reportId
      });
      showToast('Club report delivered', 'success');
    })
  }, "Send report to ", c.name)))), inbox.map(item => React.createElement("button", {
    key: item.id,
    onClick: async () => {
      try {
        const r = await window.fb.fx('pkUnionInbox', {
          op: 'open',
          clubId,
          reportId: item.id
        });
        await exportReport(r, true);
      } catch (e) {
        setError(e.message);
      }
    }
  }, "Download club report · ", new Date(item.from).toLocaleDateString()))));
}
function Portal() {
  const [viewer, setViewer] = useState(null),
    [ready, setReady] = useState(false),
    [profile, setProfile] = useState(null);
  const [group, setGroup] = useState(groups[0]),
    [choice, setChoice] = useState(0),
    [message, setMessage] = useState('');
  const [members, setMembers] = useState([]),
    [club, setClub] = useState(''),
    [busy, setBusy] = useState(false),
    [name, setName] = useState('');
  const [reports, setReports] = useState(location.pathname.includes('/club'));
  const [area, setArea] = useState(new URLSearchParams(location.search).get('view') === 'union' ? 'union' : 'reports');
  useEffect(() => {
    let stop = () => {},
      live = true;
    const start = () => {
      stop = window.fb.onAuthStateChanged(window.fb.auth, u => {
        if (live) {
          setViewer(u);
          setReady(true);
        }
      });
    };
    if (window.fb?.auth) start();else window.addEventListener('firebase-ready', start, {
      once: true
    });
    return () => {
      live = false;
      stop();
      window.removeEventListener('firebase-ready', start);
    };
  }, []);
  useEffect(() => {
    setProfile(null);
    setMembers([]);
    setClub('');
    if (!viewer) return;
    const f = window.fb;
    const endProfile = f.onSnapshot(f.doc(f.db, 'users', viewer.uid), s => setProfile(s.exists() ? s.data() : {}), e => setMessage(e.message));
    let version = 0;
    const endClub = f.onSnapshot(f.query(f.collection(f.db, 'memberships'), f.where('uid', '==', viewer.uid)), async snap => {
      const ticket = ++version;
      const records = await window.PocketSevenClubs.resolve(f, snap.docs.map(d => ({
        ...d.data(),
        ref: d.ref
      })));
      if (ticket !== version) return;
      setMembers(records.filter(m=>!m.archived));
      setClub(v => records.some(m => m.clubId === v) ? v : records.find(m => m.clubId === new URLSearchParams(location.search).get('club'))?.clubId || records[0]?.clubId || '');
    }, e => setMessage(e.message));
    return () => {
      ++version;
      endProfile();
      endClub();
    };
  }, [viewer?.uid]);
  const act = async task => {
    if (busy) return;
    setBusy(true);
    setMessage('');
    try {
      await task();
    } catch (e) {
      setMessage(e.message || 'Please try again.');
    } finally {
      setBusy(false);
    }
  };
  const save = () => act(async () => {
    if (!viewer || !choice) return;
    const f = window.fb;
    const patch = {
      photo: urlFor(choice),
      avatarSeed: 'portrait::' + String(choice).padStart(2, '0')
    };
    const ref = f.doc(f.db, 'users', viewer.uid);
    if (!(await f.getDoc(ref)).exists()) throw Error('Open the lobby once to finish creating your player profile.');
    await f.updateDoc(ref, patch);
    const results = await Promise.allSettled(members.map(m => f.updateDoc(m.ref, patch)));
    setMessage(results.some(r => r.status === 'rejected') ? 'Profile saved. Some club portraits could not be updated.' : 'Avatar saved.');
  });
  const membership = members.find(m => m.clubId === club);
  const manageUnion = ['club_owner','manager','super_admin'].includes(membership?.role);
  const unionOpen = manageUnion && area === 'union';
  const saved = Number(profile?.avatarSeed?.split('::')[1]) || 0;
  const current = choice || saved;
  const switchView = value => {
    location.assign((value?'/club/':'/avatars/')+(club?'?club='+encodeURIComponent(club):''));
  };
  return React.createElement("main", null, React.createElement("header", null, React.createElement("a", {
    href: club?"/?club="+encodeURIComponent(club):"/"
  }, React.createElement("img", {
    src: "/logo-wordmark.png?v=teal7",
    alt: "Pocket Seven"
  })), React.createElement("span", null, viewer ? profile?.username || viewer.displayName || 'Player' : 'Pocket Seven Club'), React.createElement("a", {
    href: club?"/?club="+encodeURIComponent(club):"/"
  }, club?"← Club lobby":"← My clubs")), React.createElement("nav", null, React.createElement("button", {
    "aria-pressed": !reports,
    onClick: () => switchView(false)
  }, "Avatars"), React.createElement("button", {
    "aria-pressed": reports,
    onClick: () => switchView(true)
  }, "Club reports")), !reports && React.createElement("section", {
    className: "panel"
  }, React.createElement("div", {
    className: "title"
  }, React.createElement("div", null, React.createElement("h1", null, "Player profile"), profile?.playerId && React.createElement("small", null, "Player ID · ", profile.playerId)), React.createElement("img", {
    className: "preview",
    src: current > 0 ? urlFor(current) : "/assets/icons/profile.svg",
    alt: "Selected avatar"
  })), React.createElement("div", {
    className: "tabs"
  }, groups.map(g => React.createElement("button", {
    key: g[0],
    "aria-pressed": group === g,
    onClick: () => setGroup(g)
  }, g[0]))), React.createElement("div", {
    className: "grid"
  }, Array.from({
    length: group[2]
  }, (_, i) => group[1] + i).map((n, i) => React.createElement("button", {
    className: "ps-portrait-choice",
    key: n,
    "aria-label": group[0] + ' ' + (i + 1),
    "aria-pressed": current === n,
    onClick: () => setChoice(n)
  }, React.createElement("img", {
    src: urlFor(n),
    alt: ""
  })))), viewer && React.createElement("button", {
    className: "primary",
    disabled: busy || !choice,
    onClick: save
  }, "Save avatar"),viewer && React.createElement("button",{onClick:()=>act(async()=>{await navigator.clipboard.writeText(profile?.playerId||'');setMessage('Player ID copied.');})},"Copy player ID"),viewer && React.createElement("button",{onClick:()=>act(async()=>{await window.fb.signOut(window.fb.auth);location.assign('/');})},"Sign out")), !viewer && React.createElement("section", {
    className: "panel"
  }, React.createElement("h2", null, reports ? 'Club sign-in' : 'Sign in to save your avatar'), React.createElement("button", {
    className: "primary",
    disabled: !ready || busy,
    onClick: () => act(() => window.fb.signIn())
  }, "Continue with Google"), React.createElement("form", {
    onSubmit: e => {
      e.preventDefault();
      act(() => window.fb.deviceGuest(name.trim()));
    }
  }, !localStorage.getItem('pocketseven.guest.id') && React.createElement("label", null, "Nickname", React.createElement("input", {
    required: true,
    minLength: 2,
    maxLength: 20,
    autoComplete: "nickname",
    value: name,
    onChange: e => setName(e.target.value)
  })), React.createElement("button", {
    disabled: !ready || busy
  }, "Play as a guest"))), reports && viewer && React.createElement("section", {
    className: "panel"
  }, React.createElement("h1", null, unionOpen ? "Club union" : "Club reports"), members.length > 0 ? React.createElement(React.Fragment, null, React.createElement("label", null, "Club", React.createElement("select", {
    value: club,
    onChange: e => setClub(e.target.value)
  }, members.map(m => React.createElement("option", {
    key: m.clubId,
    value: m.clubId
  }, m.clubName)))), manageUnion && React.createElement("nav", {"aria-label":"Club sections"},
    React.createElement("button", {"aria-pressed":!unionOpen,onClick:()=>setArea("reports")}, "Reports"),
    React.createElement("button", {"aria-pressed":unionOpen,onClick:()=>setArea("union")}, "Union")), !unionOpen && React.createElement(window.PokerSettlement.Settlement, {
    key: club,
    user: {
      uid: viewer.uid,
      ...profile,
      role: membership?.role
    },
    clubId: club,
    call: psCommand,
    showToast: setMessage
  }), manageUnion && React.createElement(React.Fragment, null, !unionOpen && React.createElement("details", null, React.createElement("summary", null, "Agents and rates"), React.createElement(window.PokerSettlement.SettlementMembers, {
    clubId: club,
    call: psCommand
  })), unionOpen && React.createElement(UnionPanel, {
    expanded:true,
    key: 'union-' + club,
    clubId: club,
    showToast: setMessage
  }))) : React.createElement("p", null, "Club reports are available after your club approves your membership. ", React.createElement("a", {
    href: club?"/?club="+encodeURIComponent(club):"/"
  }, "Go to lobby"))), React.createElement("p", {
    "aria-live": "polite",
    role: "status"
  }, message));
}
ReactDOM.createRoot(document.querySelector('#root')).render(React.createElement(Portal, null));