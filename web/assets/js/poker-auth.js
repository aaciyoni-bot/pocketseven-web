(function (root) {
  'use strict';
  const {createElement: h, useState, useRef} = root.React;
  const inputClass = 'w-full bg-slate-950 border border-white/20 rounded-xl px-4 py-3 text-white outline-none';
  const buttonClass = 'w-full btn-gold py-3 rounded-xl disabled:opacity-50';
  // Bound waiting in the UI. A late provider response cannot continue a timed
  // out login flow; Firebase remains the authority for any eventual sign-in.
  function withTimeout(promise, ms = 20000) {
    return new Promise((resolve, reject) => {
      const timer = root.setTimeout(() => reject(Object.assign(new Error('The connection took too long. Please try again.'), {code:'auth/timeout'})), ms);
      Promise.resolve(promise).then(resolve, reject).finally(() => root.clearTimeout(timer));
    });
  }
  function errorText(error) {
    const code = error && error.code || '';
    if (code === 'auth/timeout') return 'The connection took too long. Check your connection and try again.';
    if (code === 'auth/popup-blocked') return 'The Google sign-in window was blocked. Allow pop-ups for this site and try again.';
    if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return 'The Google sign-in window closed before sign-in was complete. Please try again.';
    if (code === 'functions/resource-exhausted') return 'Too many attempts. Please try again in 15 minutes.';
    if (code === 'auth/unauthorized-domain' || code === 'auth/operation-not-allowed') return 'Google sign-in is currently unavailable at this address.';
    return 'Unable to sign in right now. Check your connection and try again.';
  }
  root.PokerAuthUI = {errorText, withTimeout};
})(window);

(function(root) {
  'use strict';
  const {createElement:h,useState,useRef,useEffect}=root.React;
  const resumeKey='pocketseven-resume-guest';
  function pauseResume() { try { root.localStorage.removeItem(resumeKey); } catch {} }
  async function deviceAccount(nickname) {
    try {
    const key='pocketseven.guest.device';
    let deviceKey=root.localStorage.getItem(key);
    if(!deviceKey && !nickname)return null;
    if(!deviceKey) {
      deviceKey=Array.from(root.crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,'0')).join('');
      root.localStorage.setItem(key,deviceKey);
    }
    return {deviceKey,nickname:nickname||root.localStorage.getItem('pocketseven.guest.nickname')||''};
    } catch { throw Error('Device storage unavailable'); }
  }
  async function login(record) {
    if (!record || root.fb.auth.currentUser) return;
    const result=await root.PokerAuthUI.withTimeout(root.fb.fx('pkDeviceGuest',record));
    if (!root.fb.auth.currentUser) await root.fb.signInCode(result.token);
    try { root.localStorage.setItem('pocketseven.guest.id',result.playerId);
      if(record.nickname) root.localStorage.setItem('pocketseven.guest.nickname',record.nickname);
      root.localStorage.setItem(resumeKey,'1'); } catch {}
  }
  async function restore() {
    if(root.localStorage.getItem(resumeKey)!=='1') return;
    await login(await deviceAccount());
  }
  function GuestLogin({loading,onBack}) {
    const [name,setName]=useState(''), [saved,setSaved]=useState(null), [message,setMessage]=useState(''),
          [busy,setBusy]=useState(false), lock=useRef(false);
    useEffect(()=>{let live=true;deviceAccount().then(r=>{if(live&&r?.nickname)setSaved(r);}).catch(()=>{});return()=>{live=false;};},[]);
    async function enter(event) {
      event.preventDefault();
      if(loading||lock.current)return;
      const nickname=(saved?.nickname||name).trim();
      if(!nickname||Array.from(nickname).length>20||/[\u0000-\u001f\u007f]/u.test(nickname))return setMessage(PSLanguage.text("Enter a nickname of 1–20 characters."));
      lock.current=true;setBusy(true);setMessage('');
      try{await login(await deviceAccount(nickname));}
      catch(e){setMessage(e.code?root.PokerAuthUI.errorText(e):PSLanguage.text("Unable to open your account. Check that site storage is available and try again."));}
      finally{lock.current=false;setBusy(false);}
    }
    return h('div',{className:'login-code-panel'},
      h('form',{onSubmit:enter,className:'space-y-3 text-left'},
        saved?h('p',null,PSLanguage.text("Continue as {0}",saved.nickname)):h('label',null,PSLanguage.text("Player nickname"),h('input',{autoFocus:true,autoComplete:'nickname',required:true,value:name,onChange:e=>setName(e.target.value),className:'w-full rounded-xl px-3 mt-1'})),
        message&&h('p',{role:'alert',className:'auth-error'},PSLanguage.text(message)),
        h('button',{type:'submit',disabled:busy||loading,className:'w-full py-3 rounded-xl font-bold'},busy?PSLanguage.text("Opening lobby…"):PSLanguage.text("Enter lobby"))),
      h('button',{type:'button',className:'login-back',disabled:busy,onClick:onBack},PSLanguage.text("Back")));
  }
  function PlayerId({user,chips}) {
    const [message,notify]=useState('');
    if(!user?.playerId)return null;
    async function copy() {
      try {
        if(root.navigator.clipboard?.writeText)await root.navigator.clipboard.writeText(user.playerId);
        else {
          const el=document.createElement('textarea');el.value=user.playerId;el.style.position='fixed';el.style.opacity='0';
          document.body.appendChild(el);el.select();try{if(!document.execCommand('copy'))throw Error();}finally{el.remove();}
        }
        notify('Copied');
      } catch { notify('Select the ID to copy it'); }
    }
    return h('div',{className:'pt-player-public-id',dir:'ltr',style:{display:'flex',alignItems:'center',gap:6,justifyContent:'center',flexWrap:'wrap',fontSize:13}},
      PSLanguage.text("Player ID"),h('b',null,user.playerId),h('button',{type:'button',onClick:copy,'aria-label':PSLanguage.text("Copy player ID"),style:{padding:10,minWidth:40,minHeight:40}},h('svg',{width:15,height:15,viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:2,'aria-hidden':true},h('rect',{x:8,y:8,width:13,height:13,rx:2}),h('path',{d:'M15 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3'}))),
      Number.isFinite(chips)&&h('span',null,chips.toLocaleString('en-US')+(" "+PSLanguage.text("chips"))),h('small',{role:'status'},message));
  }
  function PlayerLookup({clubId,viewer,members,call,onSaved}) {
    const [id,setId]=useState(''),[found,setFound]=useState(null),[agent,setAgent]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),lock=useRef(false);
    const own=viewer.role==='agent',choices=members.filter(m=>m.status==='approved'&&!m.removedFromClub&&['agent','manager','club_owner'].includes(m.role));
    async function run(op) {
      if(lock.current)return;
      lock.current=true;setBusy(true);setMessage('');
      try{const result=await call('pkPlayerById',{clubId,op,playerId:id,...(op==='assign'?{agentUid:own?viewer.uid:agent}:{})});
        if(op==='find'){setFound(result);setAgent('');}else{setFound(null);setMessage(result.status==='pending'?PSLanguage.text("Assigned. Club approval is pending."):PSLanguage.text("Assigned. Open the cashier to send chips."));onSaved?.();}}
      catch(e){setMessage(e.message||PSLanguage.text("Request failed. Please retry."));}
      finally{lock.current=false;setBusy(false);}
    }
    return h('section',{className:'glass-panel rounded-xl p-4 mb-4',dir:'ltr'},h('form',{onSubmit:e=>{e.preventDefault();run('find');}},
      h('label',null,PSLanguage.text("Find player by public ID"),h('input',{className:'bg-slate-900 p-2 mx-2 rounded-lg',placeholder:'P123456789',maxLength:10,disabled:busy,value:id,onChange:e=>{setId(e.target.value.trim().toUpperCase());setFound(null);setMessage('');}})),
      h('button',{className:'btn-outline px-3 py-2',disabled:busy||!/^P\d{9}$/.test(id)},PSLanguage.text("Find player"))),
      found&&h('div',{className:'mt-3'},h('strong',null,found.nickname+' · '+found.playerId+' '),
        !own&&h('select',{'aria-label':PSLanguage.text("Agent"),className:'bg-slate-900 p-2',value:agent,onChange:e=>setAgent(e.target.value)},h('option',{value:''},PSLanguage.text("Choose an agent")),choices.map(m=>h('option',{key:m.uid,value:m.uid},m.username))),
        h('button',{type:'button',className:'btn-outline px-3 py-2',disabled:busy||(!own&&!agent),onClick:()=>run('assign')},own?PSLanguage.text("Assign to me"):PSLanguage.text("Assign player"))),
      h('p',{role:'status'},message));
  }
  Object.assign(root.PokerAuthUI,{GuestLogin,PlayerId,PlayerLookup,restore,pauseResume});
})(window);
