(function(window, React) {
  'use strict';
  const h=React.createElement, {useState,useEffect,useRef}=React;
  function useTablePages(scope,clubId,call) {
    const [view,setView]=useState(null), current=useRef(null), caller=useRef(call);
    caller.current=call;
    useEffect(()=>{
      if(!scope)return;
      const page={scope,rows:new Map(),pages:0,next:null,cursors:new Set(),ready:false,running:false,error:'',failed:'refresh'};
      current.current=page;
      let active=true,dirty=false;
      const publish=()=>{
        if(active)setView({scope,data:page.ready?{tables:[...page.rows.values()]}:null,next:page.next,
          busy:page.running,loadingMore:page.running&&page.operation==='more',error:page.error});
      };
      const load=async(kind='refresh')=>{
        if(!active||page.running||(kind==='more'&&!page.next))return;
        page.running=true;page.operation=kind;page.error='';publish();
        try {
          const append=kind==='more', limit=append?1:Math.max(1,page.pages);
          const rows=append?new Map(page.rows):new Map(), seen=append?new Set(page.cursors):new Set();
          let cursor=append?page.next:null, count=append?page.pages:0;
          for(let i=0;i<limit;i++){
            if(cursor)seen.add(cursor);
            const result=await caller.current('pkUnionPlay',{op:'lobby',clubId,...(cursor?{cursor}:{})});
            if(!active)return;
            if(!Array.isArray(result?.tables)||(result.nextCursor!==null &&
                (typeof result.nextCursor!=='string'||!result.nextCursor||seen.has(result.nextCursor))))throw Error('Unable to continue the shared table list.');
            for(const t of result.tables){const id=t.docId||t.id;if(id)rows.set(id,t);}
            count++;cursor=result.nextCursor;
            if(!cursor)break;
          }
          page.rows=rows;page.pages=count;page.next=cursor;page.cursors=seen;page.ready=true;
        }catch(error){if(active){page.error=error.message||'Unable to load union tables.';page.failed=kind;}}
        finally{
          page.running=false;publish();
          if(active&&dirty){dirty=false;load();}
        }
      };
      page.more=()=>load('more');
      page.retry=()=>load(page.error?page.failed:'refresh');
      const refresh=()=>{if(document.visibilityState!=='hidden')load();};
      const changed=()=>{if(page.running)dirty=true;else refresh();};
      load();
      const timer=setInterval(refresh,20000);
      window.addEventListener('pt-union-changed',changed);document.addEventListener('visibilitychange',refresh);
      return()=>{active=false;clearInterval(timer);window.removeEventListener('pt-union-changed',changed);document.removeEventListener('visibilitychange',refresh);};
    },[scope,clubId]);
    const live=()=>current.current?.scope===scope?current.current:null;
    return {...(view?.scope===scope?view:{}),more:()=>live()?.more(),retry:()=>live()?.retry()};
  }
  function Tables({club,user,tables,tableGame,variant,call,onOpen,Dialog,buyInMin,buyInMax,money}) {
    const badge=club.unionBadge, clubId=club.id, uid=user.uid;
    const resource=useTablePages(badge&&badge.role!=='master'?JSON.stringify([uid,clubId,badge.id]):'',clubId,call);
    const [buy,setBuy]=useState(null),[amount,setAmount]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
    const lock=useRef(false), request=useRef(null), alive=useRef(true);
    useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
    if(!badge || (badge.role==='master'&&club.ownerUid!==uid))return null;
    const gameOf=tableGame || (t=>t.settings?.baseGameType||'NLH');
    const partner=(resource.data?.tables||[]).filter(t=>window.sevenTable(t)&&t.clubId!==clubId &&
      (!variant || variant==='all' || variant==='live' || gameOf(t)===variant));
    const host=badge.role==='master' && club.ownerUid===uid;
    const options=host?tables.filter(t=>t.type==='poker' && t.authorityVersion===2 && t.settings?.serverEngine && !t.tournamentId && !t.settings.spinMode &&
      !t.archived && !t.closeRequested && (t.unionId===badge.id || t.unionShareEligible===true)):[];
    const handle=async(key,task)=>{
      if(lock.current)return;
      lock.current=true;setBusy(true);setError('');
      if(request.current?.key!==key)request.current={key,id:crypto.randomUUID()};
      try{await task(request.current.id);if(alive.current){request.current=null;window.PokerUnions.signal();}}
      catch(e){if(alive.current){setError(e.message||PSLanguage.text("Could not update this table."));resource.retry();}}
      finally{if(alive.current){lock.current=false;setBusy(false);}}
    };
    const join=t=>{
      const row={...t,docId:t.docId||t.id,homeClubId:clubId,shared:true};
      if(t.viewerSeated){onOpen(row);return;}
      request.current=null;setError('');setBuy(row);setAmount(String(buyInMin(t.settings||{})));
    };
    const valid=buy && /^\d+(\.\d{1,2})?$/.test(amount) && Number(amount)>0 && Number(amount)>=buyInMin(buy.settings||{}) && Number(amount)<=buyInMax(buy.settings||{}) && Number(amount)<=Number(user.balance||0);
    const game=t=>gameOf(t);
    const name=t=>t.settings?.tableName||t.settings?.name||game(t);
    return h('section',{className:'pu-tables','aria-label':PSLanguage.text("Union tables")},h('h3',null,PSLanguage.text("Union cash tables")),
      resource.error&&h('div',{role:'alert'},resource.error,' ',h('button',{type:'button',onClick:resource.retry},PSLanguage.text("Retry"))),
      !host&&!resource.data&&!resource.error?h('p',{role:'status'},PSLanguage.text("Loading tables…")):
      partner.length?h('ul',null,partner.map((t,index,all)=>h('li',{key:t.id||t.docId,className:'pu-row','data-lobby-game':gameOf(t)},
        h('span',null,h('strong',{dir:'auto'},name(t)),h('small',null,(t.hostClubName||t.clubName||PSLanguage.text("Union Master"))+' · '+game(t)+' · '+Object.keys(t.players||{}).length+'/'+(t.settings?.maxPlayers||6)+(" "+PSLanguage.text("seats")))),
        h('button',{type:'button',disabled:busy||(!t.viewerSeated && (t.closeRequested||Object.keys(t.players||{}).length>=(t.settings?.maxPlayers||6))),onClick:()=>join(t)},t.viewerSeated?PSLanguage.text("Resume"):PSLanguage.text("Buy in"))))):
      (host||(resource.data&&!resource.next))&&h('p',{className:'pu-muted'},host?PSLanguage.text("Your shared tables appear in the member clubs’ lobbies."):variant&&variant!=='all'?PSLanguage.text("No matching shared tables."):PSLanguage.text("The Union Master has no shared cash tables available.")),
      resource.next&&!host&&h('button',{type:'button',onClick:resource.more,disabled:resource.busy||busy},resource.loadingMore?PSLanguage.text("Loading more…"):PSLanguage.text("Load more tables")),
      options.length>0&&h('details',null,h('summary',null,PSLanguage.text("Share a home table")),h('ul',null,options.map(t=>{
        const shared=t.unionId===badge.id;
        const tableId=t.docId||t.id;
        return h('li',{key:tableId,className:'pu-row'},h('span',{dir:'auto'},name(t)),h('button',{type:'button',disabled:busy || (shared && (Object.keys(t.players||{}).length>0 || !!t.waitlist?.length)),onClick:()=>handle(JSON.stringify([tableId,shared]),rid=>call('pkUnionPlay',{op:'share',clubId,tableId,enabled:!shared,requestId:rid}))},shared?PSLanguage.text("Stop sharing"):PSLanguage.text("Share with union")));
      }))),
      error&&!buy&&h('p',{role:'alert'},error),
      buy&&h(Dialog,{title:(PSLanguage.text("Buy in to")+" ")+name(buy),busy,onClose:()=>{if(!lock.current){setBuy(null);setError('');}}},h('form',{className:'pu-dialog',onSubmit:e=>{
        e.preventDefault();if(!valid)return;
        handle(JSON.stringify(['join',buy.docId,clubId,amount]),async rid=>{
          await call('pkSeat',{op:'join',tableId:buy.docId,homeClubId:clubId,amount:Number(amount),requestId:rid});
          if(alive.current){setBuy(null);onOpen(buy);}
        });
      }},h('p',null,(PSLanguage.text("Paid from your")+" ")+club.name+' balance of '+money(user.balance||0)+'.'),
        h('label',{className:'pu-field'},PSLanguage.text("Buy-in amount"),h('input',{type:'number',inputMode:'decimal',required:true,step:'.01',min:buyInMin(buy.settings||{}),max:buyInMax(buy.settings||{}),value:amount,onChange:e=>setAmount(e.target.value)})),
        h('small',null,(PSLanguage.text("Table limits")+" ")+money(buyInMin(buy.settings||{}))+' – '+money(buyInMax(buy.settings||{}))),
        error&&h('p',{role:'alert'},error),h('div',{className:'pu-actions'},h('button',{type:'button',disabled:busy,onClick:()=>{setBuy(null);setError('');}},PSLanguage.text("Cancel")),
          h('button',{className:'pu-primary',disabled:busy||!valid},busy?PSLanguage.text("Joining…"):PSLanguage.text("Confirm buy-in"))))));
  }
  window.PokerUnionTables={Tables};
})(window,window.React);
