/* PocketSeven club unions. The server supplies roles, affiliation and player counts. */
(function (window, React) {
  'use strict';
  const h = React.createElement;
  const {useState,useRef,useEffect} = React;
  const id = () => crypto.randomUUID();
  const info = (text, alert=false) => h('p',{role:alert?'alert':'status',className:alert?'pu-error':'pu-muted'},text);
  const button = (label, onClick, props={}) => h('button',{type:'button',onClick,...props},label);
  const field = (label, attrs) => h('label',{className:'pu-field'},h('span',null,label),h('input',attrs));
  const roleName = role => role === 'master' ? 'Union Master' : 'Union member';
  const fmtCount = n => Number.isInteger(n) ? n.toLocaleString('en-US') : '…';
  const pct = bps => Number.isInteger(bps) ? String(bps/100) : '—';
  const parseBps = s => /^\d{1,3}(\.\d{1,2})?$/.test(s) && Number(s)<=100 ? Math.round(Number(s)*100) : null;
  const signal = () => window.dispatchEvent(new Event('pt-union-changed'));

  function useRead(scope, fetch, repeat=0) {
    const [state,setState]=useState(null), [attempt,retry]=useState(0);
    const ref=useRef(fetch);
    ref.current=fetch;
    useEffect(()=>{
      if (!scope) return;
      let active=true, serial=0;
      const read=async()=>{
        const ticket=++serial;
        try {
          const data=await ref.current();
          if(active && ticket===serial) setState({scope,data,error:''});
        } catch(err) {
          if(active && ticket===serial) setState({scope,error:err.message||'Unable to load union information.'});
        }
      };
      const refresh=()=>{if(document.visibilityState!=='hidden')read();};
      read();
      const timer=repeat?setInterval(refresh,repeat):null;
      window.addEventListener('pt-union-changed',refresh);
      document.addEventListener('visibilitychange',refresh);
      return ()=>{active=false;clearInterval(timer);window.removeEventListener('pt-union-changed',refresh);document.removeEventListener('visibilitychange',refresh);};
    },[scope,attempt,repeat]);
    return {...(state?.scope===scope?state:{}),retry:()=>retry(n=>n+1)};
  }
  function useCards(clubs,uid,call) {
    const keys=clubs.filter(c=>c.id&&!c.archived).map(c=>[c.id,c.unionBadge?.id||'',c.unionBadge?.role||'']).sort();
    const scope=keys.length?JSON.stringify([uid,keys]):'';
    return useRead(scope,async()=>{
      const cards={};
      for(let i=0;i<keys.length;i+=30) {
        const response=await call('pkUnionView',{op:'cards',clubIds:keys.slice(i,i+30).map(row=>row[0])});
        Object.assign(cards,response.cards);
      }
      return cards;
    },20000);
  }
  function Mark({name}) {
    const paths={
      crown:'M3 7l4 3 5-7 5 7 4-3-2 11H5z M6 21h12',
      link:'M10 13a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-3 3 M14 11a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l3-3',
      people:'M3 20v-2a4 4 0 0 1 4-4h3a4 4 0 0 1 4 4v2 M5.5 7a3.2 3.2 0 1 0 6.4 0 3.2 3.2 0 1 0-6.4 0 M15 4a3.2 3.2 0 0 1 0 6.4 M17 14a4 4 0 0 1 4 4v2',
      table:'M7 5h10a7 7 0 0 1 0 14H7A7 7 0 0 1 7 5z M7 9h10a3 3 0 0 1 0 6H7a3 3 0 0 1 0-6z'
    };
    return h('svg',{className:'pu-mark',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor',strokeWidth:1.8,strokeLinecap:'round',strokeLinejoin:'round','aria-hidden':true,focusable:false},h('path',{d:paths[name]}));
  }
  function Badge({club,card,compact=false}) {
    const badge=card?.id?card:club?.unionBadge;
    if(!badge?.id)return null;
    const label=roleName(badge.role);
    return h('span',{className:'pu-badge'+(compact?' pu-corner-badge':''),title:label,'aria-label':label},
      h(Mark,{name:'crown'}),label);
  }
  const countsHint='Total players includes registered players and computer-controlled players. Playing now counts each player currently playing once, including computer-controlled players. For union clubs, Total players covers all member clubs. Playing now and Open tables show activity on the Union Master’s tables, including shared tables. Your lobby shows which tables you can join.';
  function numberText(value) {
    return Number.isSafeInteger(value)&&value>=0?value.toLocaleString('en-US'):'—';
  }
  function countSummary(card) {
    const n=k=>numberText(card?.[k])==='—'?'unavailable':numberText(card[k]);
    return (card?.id?'Union activity. ':'Club activity. ')+'Playing now: '+n('playingNow')+'. Open tables: '+n('openTables')+'. Total players: '+n('totalPlayers')+'.';
  }
  function Counts({card,club}) {
    const stat=(key,label,icon)=>h('span',{className:'pu-stat'},
      h('span',{className:'pu-stat-value'},h(Mark,{name:icon}),h('b',null,numberText(card?.[key]))),
      h('span',{className:'pu-stat-label'},PSLanguage.text(label)));
    return h('span',{className:'pu-counts',role:'group','aria-label':(card?.id||club?.unionBadge?.id)?PSLanguage.text("Union activity"):PSLanguage.text("Club activity"),title:countsHint},
      h('span',{className:'pu-live-counts'},stat('playingNow','Playing now','people'),stat('openTables','Open tables','table')),
      h('span',{className:'pu-total'},h('span',null,PSLanguage.text("Total players")),h('strong',null,numberText(card?.totalPlayers)),(card?.id||club?.unionBadge?.id)&&h('span',{className:'pu-pool'},PSLanguage.text("Union pool"))));
  }
  function CountHelp({error,onRetry}) {
    return h('div',{className:'pu-count-help'},
      h('details',null,h('summary',null,PSLanguage.text("About these counts")),h('p',null,countsHint)),
      error&&h('div',{role:'status'},(PSLanguage.text("Activity counts are unavailable.")+" "),button('Retry',onRetry)));
  }
  function PickerCard({club,card,code,owner}) {
    return h('div',{className:'pu-picker-card'},
      h('span',{className:'pu-picker-art'},club.logo?h('img',{src:club.logo,alt:'',draggable:false,decoding:'async'}):
        h('span',{className:'pu-picker-monogram','aria-hidden':true},(club.name||'Club').trim().split(/\s+/).slice(0,2).map(w=>w.charAt(0)).join('').toUpperCase()),h(Badge,{club,card,compact:true})),
      h('span',{className:'pu-picker-identity'},h('strong',{dir:'auto'},club.name),h('span',null,'ID ',code,owner?(" "+PSLanguage.text("· Your club")):'')),
      h(Counts,{card,club}));
  }
  function Discovery({clubs,uid,call,onSelect}) {
    const [query,setQuery]=useState(''),[limit,setLimit]=useState(8);
    const publicClubs=clubs.filter(c=>(c.unionBadge?.id||c.public===true||c.isPublic===true||c.visibility==='public') && !c.archived && c.isPublic!==false && c.public!==false && c.visibility!=='private');
    const found=publicClubs.filter(c=>(c.name+' '+(c.unionBadge?.name||'')).toLowerCase().includes(query.trim().toLowerCase()));
    const summary=useCards(found.slice(0,limit),uid,call),cards=summary.data||{};
    if(!publicClubs.length)return null;
    return h('section',{className:'pu-directory','aria-label':PSLanguage.text("Discover clubs")},
      h('h2',null,PSLanguage.text("Discover clubs")),field(PSLanguage.text("Find a club or union"),{type:'search',value:query,onChange:e=>{setQuery(e.target.value);setLimit(8);}}),
      h(CountHelp,{error:summary.error,onRetry:summary.retry}),
      found.length?h('ul',{className:'pu-directory-grid'},found.slice(0,limit).map(c=>h('li',{key:c.id},
        button(h(React.Fragment,null,c.logo?h('img',{src:c.logo,alt:''}):h('span',{className:'pu-monogram','aria-hidden':true},(c.name||'C').slice(0,1)),
          h('span',null,h('strong',{dir:'auto'},c.name),h(Badge,{club:c,card:cards[c.id]}),h(Counts,{card:cards[c.id],club:c}))),
          ()=>onSelect(c),{'aria-label':'Request to join '+c.name,'aria-description':countSummary(cards[c.id])})))):info('No matching clubs.'),
      found.length>limit&&button('More clubs',()=>setLimit(n=>n+8)));
  }
  function Roster({union}) {
    return h('details',{className:'pu-roster'},h('summary',null,fmtCount(union.clubCount)+(" "+PSLanguage.text("clubs ·")+" ")+fmtCount(union.playerCount)+(" "+PSLanguage.text("players"))),
      h('ul',null,(union.clubs||[]).map(c=>h('li',{key:c.clubId},h('span',{dir:'auto'},c.name),h('small',null,roleName(c.role))))));
  }
  function Rate({value,onChange,label='Club share of its players’ rake'}) {
    return field(label+' (%)',{type:'number',step:'.01',min:'0',max:'100',inputMode:'decimal',required:true,value,onChange:e=>onChange(e.target.value)});
  }
  function Application({request,run,busy}) {
    const [share,setShare]=useState('90');
    return h('li',{className:'pu-box'},h('strong',{dir:'auto'},request.name),h(Rate,{value:share,onChange:setShare}),
      h('div',{className:'pu-actions'},
        button('Approve',()=>run('approve',{targetClubId:request.clubId,applicationId:request.applicationId,clubRakeShareBps:parseBps(share)}),{className:'pu-primary',disabled:busy||parseBps(share)===null,'aria-label':'Approve '+request.name}),
        button('Reject',()=>run('reject',{targetClubId:request.clubId,applicationId:request.applicationId}),{disabled:busy,'aria-label':'Reject '+request.name})));
  }
  function TermsRow({term,edit,run,busy}) {
    const [rate,setRate]=useState(pct(term.clubRakeShareBps));
    useEffect(()=>{setRate(pct(term.clubRakeShareBps));},[term.rateVersion,term.clubRakeShareBps]);
    return h('li',{className:'pu-box'},h('strong',{dir:'auto'},term.name),h('span',null,pct(term.clubRakeShareBps)+PSLanguage.text("% club share")),
      edit&&h('details',null,h('summary',null,PSLanguage.text("Change future rate")),h(Rate,{value:rate,onChange:setRate}),
        button('Save rate for future hands',()=>run('setRakeShare',{targetClubId:term.clubId,expectedEpoch:term.epoch,expectedRateVersion:term.rateVersion,clubRakeShareBps:parseBps(rate)}),
          {disabled:busy||parseBps(rate)===null||parseBps(rate)===term.clubRakeShareBps})));
  }
  function Managers({call,clubId,managers,run,busy}) {
    const [open,setOpen]=useState(false),[choice,setChoice]=useState(''),[query,setQuery]=useState('');
    const members=useRead(open?clubId:'',()=>call('pkClubDirectory',{clubId,directoryOnly:true}));
    const candidates=(members.data?.members || members.data?.users || []).filter(m=>m.uid && m.status==='approved' && !m.isBot && !managers.some(x=>x.uid===m.uid) &&
      (m.username+' '+m.playerId).toLowerCase().includes(query.toLowerCase()));
    return h('section',{className:'pu-group'},h('h3',null,PSLanguage.text("Union managers")),
      h('ul',null,managers.map(m=>h('li',{key:m.uid,className:'pu-row'},h('span',null,m.name||m.playerId||m.uid),button('Revoke',()=>run('revokeManager',{targetUid:m.uid}),{disabled:busy,'aria-label':'Revoke '+m.name})))),
      button('Assign manager',()=>setOpen(v=>!v),{'aria-expanded':open}),open&&h('div',null,
        field(PSLanguage.text("Find an approved master-club member"),{type:'search',value:query,onChange:e=>{setQuery(e.target.value);setChoice('');}}),
        members.error?info(members.error,true):!members.data?info('Loading members…'):h('label',{className:'pu-field'},PSLanguage.text("Member"),
          h('select',{'aria-label':PSLanguage.text("Member"),value:choice,onChange:e=>setChoice(e.target.value)},h('option',{value:''},PSLanguage.text("Select a member")),candidates.map(m=>h('option',{key:m.uid,value:m.uid},(m.username||m.uid)+(m.playerId?' · '+m.playerId:''))))),
        button('Grant union access',async()=>{if(await run('grantManager',{targetUid:choice})){setOpen(false);setChoice('');}},{disabled:busy||!choice})));
  }
  function Hub({club,user,call,Dialog,showToast,location='lobby'}) {
    const clubId=club.id, scope=user.uid+'|'+clubId;
    const resource=useRead(club.ownerUid===user.uid||club.unionBadge?.id?scope:'',()=>call('pkUnionView',{clubId}),30000);
    const [open,setOpen]=useState(false),[tab,setTab]=useState('Union'),[code,setCode]=useState(''),[name,setName]=useState(''),[lookup,setLookup]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[confirm,setConfirm]=useState(null);
    const mounted=useRef(true),lock=useRef(false),retryKey=useRef(null),serial=useRef(0);
    useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;serial.current++;};},[]);
    const data=resource.data,union=data?.union, permissions=data?.permissions||{},outgoing=data?.outgoing;
    const knownOwner=club.ownerUid===user.uid;
    const run=async(op,extra={})=>{
      if(lock.current)return false;
      lock.current=true;setBusy(true);setError('');
      const args={op,clubId,...(union?{unionId:union.id}:{}),...extra},key=JSON.stringify(args);
      if(retryKey.current?.key!==key)retryKey.current={key,requestId:id()};
      try{
        await call('pkUnionAdmin',{...args,requestId:retryKey.current.requestId});
        if(!mounted.current)return false;
        retryKey.current=null;setConfirm(null);setLookup(null);setName('');setCode('');signal();
        showToast?.(({create:'Union created.',request:'Application sent.',approve:'Club approved.',reject:'Application rejected.',withdraw:'Application withdrawn.',setRakeShare:'Rate saved for future hands.'})[op]||PSLanguage.text("Union updated."),'success');
        return true;
      }catch(err){if(mounted.current){setError(err.message||PSLanguage.text("Could not update the union."));resource.retry();}return false;}
      finally{if(mounted.current){lock.current=false;setBusy(false);}}
    };
    const find=async()=>{
      if(!/^\d{5}$/.test(code))return;
      const ticket=++serial.current;setError('');setLookup(null);
      try{const r=await call('pkUnionView',{clubId,unionId:code});if(mounted.current&&serial.current===ticket){setLookup(r.lookup);if(!r.lookup)setError(PSLanguage.text("No active union has this code."));}}
      catch(err){if(mounted.current&&serial.current===ticket)setError(err.message||PSLanguage.text("Unable to find that union."));}
    };
    if(!knownOwner && !club.unionBadge && !union && !permissions.manageUnion)return null;
    const pending=data?.incoming?.length||0;
    const tabs=['Union',...(permissions.manageUnion?['Requests','Reports']:[]),...(permissions.viewClubReports?['Club inbox']:[])];
    const actualTab=tabs.includes(tab)?tab:'Union';
    const close=()=>{if(!lock.current){setOpen(false);setConfirm(null);setError('');setLookup(null);serial.current++;}};
    const affiliation=union?{id:union.id,role:data.role}:club.unionBadge;
    const publicBadge=location!=='admin'&&affiliation?.id;
    const hubLabel=publicBadge?roleName(affiliation.role):
      (union?.name||club.unionBadge?.name||(location==='admin'?'Union management':'Club union'));
    return h('div',{className:'pu-hub'},button(h(React.Fragment,null,
      publicBadge?h(Badge,{card:affiliation}):h(React.Fragment,null,h(Mark,{name:'link'}),h('span',null,hubLabel)),
      !publicBadge&&union&&h('small',null,roleName(data.role)+' · '+fmtCount(union.playerCount)+(" "+PSLanguage.text("players"))),
      pending>0&&h('b',{className:'pu-pending'},pending+(" "+PSLanguage.text("pending")))),
      ()=>{setOpen(true);resource.retry();},{'aria-haspopup':'dialog','aria-label':hubLabel+(pending?' · '+pending+' pending requests':'')}),
      open&&h(Dialog,{title:publicBadge?hubLabel:(union?.name||PSLanguage.text("Club union")),busy,onClose:close},
        h('div',{className:'pu-dialog'},
          h('div',{className:'pu-row'},h('strong',{dir:'auto'},club.name),button('Close',close,{disabled:busy})),
          resource.error&&h('div',null,info(resource.error,true),button('Retry',resource.retry)),
          !resource.error&&!data&&info('Loading union…'),
          error&&info(error,true),
          data&&h(React.Fragment,null,h('div',{className:'pu-tabs','aria-label':PSLanguage.text("Union sections")},tabs.map(t=>button(t==='Requests'&&pending?'Requests ('+pending+')':t,()=>{setTab(t);setConfirm(null);},{key:t,'aria-pressed':actualTab===t}))),
            actualTab==='Union'&&(!union?
              permissions.clubOwner&&h(React.Fragment,null,outgoing?.status==='pending'?h('section',{className:'pu-group'},
                h('h3',null,PSLanguage.text("Application pending")),h('p',null,outgoing.name+' · '+outgoing.unionId),button('Withdraw application',()=>run('withdraw',{unionId:outgoing.unionId,applicationId:outgoing.applicationId}),{disabled:busy})):
                h(React.Fragment,null,outgoing?.status==='rejected'&&info('Your application to '+outgoing.name+' was declined.'),
                  h('form',{className:'pu-group',onSubmit:e=>{e.preventDefault();find();}},h('h3',null,PSLanguage.text("Join a union")),
                    field(PSLanguage.text("Five-digit union code"),{inputMode:'numeric',pattern:'[0-9]{5}',maxLength:5,value:code,required:true,dir:'ltr',onChange:e=>{serial.current++;setLookup(null);setError('');setCode(e.target.value.replace(/\D/g,'').slice(0,5));}}),
                    h('button',{type:'submit',disabled:busy||code.length!==5},PSLanguage.text("Find union")),
                    lookup&&h('div',{className:'pu-box'},h('strong',null,lookup.name),h('small',null,(PSLanguage.text("Union Master ·")+" ")+lookup.masterClubName),
                      h('p',{id:'pu-application-terms'},PSLanguage.text("Once approved, the Union Master opens and manages all tables and tournaments. Your club keeps managing its players, and games underway can finish.")),
                      button('Apply to join',()=>run('request',{unionId:lookup.id}),{disabled:busy,className:'pu-primary','aria-describedby':'pu-application-terms'}))),
                  h('form',{className:'pu-group',onSubmit:e=>{e.preventDefault();if(name.trim())run('create',{name:name.trim()});}},h('h3',null,PSLanguage.text("Create a union")),
                    field(PSLanguage.text("Union name"),{required:true,minLength:2,maxLength:60,value:name,onChange:e=>setName(e.target.value)}),h('button',{className:'pu-primary',disabled:busy||name.trim().length<2},PSLanguage.text("Create union"))))):
              h('section',{className:'pu-group'},h('p',{className:'pu-code'},(PSLanguage.text("Union code")+" "),h('b',{dir:'ltr'},union.id),' ',button('Copy code',async()=>{try{await navigator.clipboard.writeText(union.id);showToast?.(PSLanguage.text("Union code copied."),'success');}catch{setError(PSLanguage.text("Select the five-digit code to copy it."));}})),h(Roster,{union}),
                (data.terms||[]).length>0&&h('div',null,h('h3',null,PSLanguage.text("Club rake shares")),h('ul',null,data.terms.map(term=>h(TermsRow,{key:term.clubId,term,edit:permissions.masterOwner&&term.clubId!==union.masterClubId,busy,run})))),
                permissions.masterOwner&&h(Managers,{call,clubId,managers:data.managers||[],run,busy}),
                permissions.masterOwner&&union.clubs?.some(c=>c.clubId!==clubId)&&h('details',null,h('summary',null,PSLanguage.text("Manage affiliated clubs")),h('ul',null,union.clubs.filter(c=>c.clubId!==clubId).map(c=>h('li',{key:c.clubId,className:'pu-row'},c.name,button('Remove',()=>setConfirm({op:'remove',targetClubId:c.clubId,expectedEpoch:data.terms?.find(t=>t.clubId===c.clubId)?.epoch,label:'Remove '+c.name+' from this union?'}),{disabled:busy}))))),
                permissions.clubOwner&&button(permissions.masterOwner?'Close union':'Leave union',()=>setConfirm({op:permissions.masterOwner?'close':'leave',expectedEpoch:data.terms?.find(t=>t.clubId===clubId)?.epoch,label:permissions.masterOwner?'Close this union?':'Leave this union?'}),{disabled:busy}),
                confirm&&h('div',{className:'pu-box'},h('strong',null,confirm.label),h('div',{className:'pu-actions'},button('Cancel',()=>setConfirm(null)),button('Confirm',()=>run(confirm.op,{...(confirm.targetClubId?{targetClubId:confirm.targetClubId}:{}),...(confirm.expectedEpoch?{expectedEpoch:confirm.expectedEpoch}:{})}),{disabled:busy}))))),
            actualTab==='Requests'&&h('section',{className:'pu-group'},h('h3',null,PSLanguage.text("Incoming club requests")),pending?h('ul',null,data.incoming.map(r=>h(Application,{key:r.applicationId,request:r,busy,run}))):info('No pending applications.')),
            actualTab==='Reports'&&window.PokerUnionReports&&h(window.PokerUnionReports.Panel,{call,clubId,unionId:union?.id,user,clubs:union?.clubs||[]}),
            actualTab==='Club inbox'&&window.PokerUnionReports&&h(window.PokerUnionReports.Inbox,{call,clubId,user})
          ))));
  }
  window.PokerUnions={Hub,Badge,Discovery,Counts,CountHelp,PickerCard,countSummary,useCards,useRead,signal};
})(window,window.React);
