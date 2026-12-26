(function(global){
  'use strict';
  const groups=['clubs','terms','players','periods'];
  const fields=['handCount','playerHands','netCents','grossRakeCents','clubShareCents','unionFeeCents'];
  const labels=['Hands','Player hands','Player result','Gross rake','Club share','Union fee'];
  const utc=ms=>new Date(ms).toISOString().replace('T',' ').replace('Z',' UTC');
  const dateOnly=ms=>new Date(ms).toISOString().slice(0,10);
  function exact(cents){
    if (!Number.isSafeInteger(cents)) throw Error('Invalid amount in report.');
    const digits=String(Math.abs(cents)).padStart(3,'0');
    return (cents<0?'-':'')+digits.slice(0,-2)+'.'+digits.slice(-2);
  }
  function numeric(cents) {
    // Excel preserves 15 significant digits. Beyond that bound keep exact decimal text.
    return Math.abs(cents)<=999999999999999 ? Number(exact(cents)) : exact(cents);
  }
  const amounts=row=>fields.map(f=>f.endsWith('Cents')?numeric(row[f]):row[f]);
  const col=(label,width,money=false)=>({label,width,money});
  const cols=[col('Club',24),col('Club ID',22),...labels.map((s,i)=>col(s,i<2?16:20,i>=2))];
  const playerCols=[col('Home club',25),col('Club ID',20),col('Player',26),col('Player ID',30),col('Hands',16),col('Player result',20,true),col('Gross rake',20,true)];
  const termsCols=[col('Home club',24),col('Club ID',20),col('Term version',16),col('Club share (%)',18),col('Gross rake',20,true),col('Club share',20,true),col('Union fee',20,true),col('First hand (UTC)',30),col('Last hand (UTC)',30),col('Affiliation ID',38)];
  function sheetName(raw,used) {
    let base=String(raw).replace(/[\\/:*?\[\]\x00-\x1f]/g,' ').replace(/^'+|'+$/g,'').trim()||'Club';
    if(base.toLowerCase()==='history') base+=' club';
    const limit=s=>Array.from(s).reduce((v,c)=>v.length+c.length<=31?v+c:v,'').replace(/'+$/g,'');
    let title=limit(base),n=1;
    while(used.has(title.toLowerCase())){
      const suffix=' ('+(++n)+')';
      title=Array.from(limit(base)).reduce((v,c)=>v.length+c.length+suffix.length<=31?v+c:v,'')+suffix;
    }
    used.add(title.toLowerCase());return title;
  }
  function workbook(report){
    const used=new Set(), sheets=[],byId=new Map(report.clubs.map(c=>[c.clubId,c]));
    const name=id=>byId.get(id)?.name||id;
    const range='From '+utc(report.from)+' inclusive through '+utc(report.to)+' exclusive.';
    const add=(label,title,columns,rows,totals,note)=>sheets.push({name:sheetName(label,used),columns,rows,totals,
      notes:[title,range,'Union '+report.unionName+' ('+report.unionId+') · Snapshot '+utc(report.asOf),note]});
    const players=r=>[name(r.clubId),r.clubId,r.name,r.uid,r.handCount,numeric(r.netCents),numeric(r.grossRakeCents)];
    const summaryNote='Player result already includes rake. Gross rake equals club share plus Union fee. Union fees on member clubs are shown once; they do not form part of the master club’s own gross rake. Hands in the total count each table hand once.';
    add('Summary',report.clubId?'Private club report — '+name(report.clubId):'Consolidated Union report',cols,
      report.clubs.map(c=>[c.name,c.clubId,...amounts(c)]),['Total','',...amounts(report.totals)],summaryNote);
    add('Rake terms','Rake at the terms recorded for each hand',termsCols,
      report.terms.map(t=>[name(t.clubId),t.clubId,t.rateVersion,t.clubRakeShareBps/100,numeric(t.grossRakeCents),numeric(t.clubShareCents),numeric(t.unionFeeCents),utc(t.firstHandAt),utc(t.lastHandAt),t.epoch]),
      ['Total','','','',numeric(report.totals.grossRakeCents),numeric(report.totals.clubShareCents),numeric(report.totals.unionFeeCents),'','',''],
      'The rate is the percentage of gross rake attributed to that home club. A rate change creates a new row when the next hand earns rake under it.');
    add('Affiliations','Club membership periods',[col('Club',26),col('Club ID',22),col('Joined (UTC)',32),col('Left (UTC)',32),col('Affiliation ID',38)],
      report.periods.map(p=>[name(p.clubId),p.clubId,utc(p.joinedAt),p.leftAt==null?'Open':utc(p.leftAt),p.epoch]),
      ['Membership periods',report.periods.length,'','',''],'Only periods relevant to this report are shown. Activity belongs to the home club where the player was seated and funded.');
    for(const c of report.clubs){
      add(c.name,'Players — '+c.name+' ('+c.clubId+')',playerCols,
        report.players.filter(p=>p.clubId===c.clubId).map(players),
        ['Total',c.clubId,'','',c.playerHands,numeric(c.netCents),numeric(c.grossRakeCents)],
        'Player result is the change in chips across completed hands, including rake. Unfinished hands, funding transfers and wallet balances are outside this report.');
    }
    const filename='POCKETSEVEN-Union-'+report.unionId+(report.clubId?'-Club-'+report.clubId:'')+'-'+dateOnly(report.from)+'-'+dateOnly(report.to-1)+'.xlsx';
    return {filename,sheets};
  }
  async function readReport(call,command,input) {
    const start=await call(command,input), report={...start.header,...Object.fromEntries(groups.map(k=>[k,[]]))};
    if(!Number.isSafeInteger(report.pageCount)||report.pageCount<0)throw Error('Incomplete report.');
    for(let page=0;page<report.pageCount;page++){
      const body=command==='pkUnionInbox'?{clubId:input.clubId}:{unionId:input.unionId};
      const result=await call(command,{...body,op:'page',reportId:start.reportId,page});
      if(!Array.isArray(result.rows))throw Error('Incomplete report page.');
      for(const row of result.rows){
        if(!groups.includes(row.group))throw Error('Unknown report row.');
        report[row.group].push(row.value);
      }
    }
    report.reportId=start.reportId;return report;
  }
  function privateReport(r,clubId){
    const club=r.clubs.find(c=>c.clubId===clubId);
    if(!club) throw Error('Select a club in the report.');
    return {version:r.version,unionId:r.unionId,unionName:r.unionName,clubId,from:r.from,to:r.to,asOf:r.asOf,
      clubs:[club],terms:r.terms.filter(t=>t.clubId===clubId),periods:r.periods.filter(p=>p.clubId===clubId),
      players:r.players.filter(p=>p.clubId===clubId),totals:Object.fromEntries(fields.map(k=>[k,club[k]]))};
  }
  function save(r) {global.ClubculationWorkbook.downloadReport(workbook(r));}
  const h=(...args)=>global.React.createElement(...args);
  const button=(label,onClick,disabled=false)=>h('button',{type:'button',className:'btn-outline rounded-lg px-3 py-2',onClick,disabled},label);
  function Result({report,send,working,status}){
    const {useState}=global.React,[target,choose]=useState(''),[exportError,setExportError]=useState('');
    return h('section',{'aria-label':PSLanguage.text("Report results")},h('h3',{},report.clubId?PSLanguage.text("Private club report"):PSLanguage.text("Consolidated Union report")),
      h('p',{},utc(report.from)+' – '+utc(report.to-1)),h('p',{},PSLanguage.text("Player result already includes rake.")),
      h('div',{style:{overflowX:'auto'}},h('table',{},h('thead',{},h('tr',{},...['Home club',...labels].map(label=>h('th',{key:label,scope:'col'},label)))),
        h('tbody',{},...report.clubs.map(c=>h('tr',{key:c.clubId},h('th',{scope:'row'},c.name),...amounts(c).map((v,i)=>h('td',{key:i},i<2?v:exact(c[fields[i]])))))),
        h('tfoot',{},h('tr',{},h('th',{scope:'row'},PSLanguage.text("Total")),...fields.map((k,i)=>h('td',{key:k},i<2?report.totals[k]:exact(report.totals[k]))))))),
      !report.totals.handCount&&h('p',{},PSLanguage.text("No completed shared hands in this period.")),
      report.terms.length>0&&h('details',{},h('summary',{},PSLanguage.text("Recorded rake shares")),...report.terms.map((t,i)=>h('p',{key:i},t.clubName+' · '+t.clubRakeShareBps/100+(PSLanguage.text("% · gross")+" ")+exact(t.grossRakeCents)+(" "+PSLanguage.text("· club")+" ")+exact(t.clubShareCents)+(" "+PSLanguage.text("· Union")+" ")+exact(t.unionFeeCents)))),
      button('Download Excel',()=>{try{save(report);setExportError('');}catch{setExportError(PSLanguage.text("The Excel file could not be downloaded."));}}),
      exportError&&h('p',{role:'alert'},exportError),
      send&&report.clubs.length>0&&h('div',{},h('label',{},(PSLanguage.text("Private report recipient")+" "),h('select',{value:target,onChange:e=>choose(e.target.value)},
        h('option',{value:''},PSLanguage.text("Choose a club")),...report.clubs.map(c=>h('option',{key:c.clubId,value:c.clubId},c.name+' ('+c.clubId+')')))),
        button('Download club Excel',()=>{try{save(privateReport(report,target));setExportError('');}catch{setExportError(PSLanguage.text("The club Excel file could not be downloaded."));}},!target||working),
        button('Send to club inbox',()=>send(target),!target||working)),status&&h('p',{role:'status'},status));
  }
  function PanelScoped({call,unionId}){
    const R=global.React,today=dateOnly(Date.now()),[from,setFrom]=R.useState(today.slice(0,7)+'-01'),[to,setTo]=R.useState(today);
    const [report,setReport]=R.useState(null),[working,busy]=R.useState(false),[message,notice]=R.useState('');
    const serial=R.useRef(0);
    R.useEffect(()=>{serial.current++;setReport(null);notice('');busy(false);return()=>{serial.current++;};},[unionId]);
    const run=async fn=>{const ticket=++serial.current;busy(true);notice('');try {await fn(()=>ticket===serial.current);}catch(e){if(ticket===serial.current)notice(e.code==='functions/permission-denied'?'Report access denied.':'The report request failed. Please try again.');}finally{if(ticket===serial.current)busy(false);}};
    const change=(setter,v)=>{serial.current++; setter(v);setReport(null);busy(false);notice('');};
    const show=()=>run(async current=>{setReport(null);const r=await readReport(call,'pkUnionReport',{op:'preview',unionId,from:Date.parse(from+'T00:00:00Z'),to:Date.parse(to+'T00:00:00Z')+86400000});if(current())setReport(r);});
    const send=cid=>run(async current=>{await call('pkUnionSendReport',{unionId,clubId:cid,reportId:report.reportId});if(current())notice('Delivered privately to '+(report.clubs.find(c=>c.clubId===cid)?.name||cid)+'.');});
    return h('section',{},h('h3',{},PSLanguage.text("Union reports")),h('label',{},(PSLanguage.text("From (UTC)")+" "),h('input',{type:'date',value:from,max:to,onChange:e=>change(setFrom,e.target.value)})),
      h('label',{},(" "+PSLanguage.text("Through (UTC)")+" "),h('input',{type:'date',value:to,min:from,max:today,onChange:e=>change(setTo,e.target.value)})),
      button(working?'Working…':'View report',show,working||!from||!to||from>to),report?h(Result,{key:report.reportId,report,send,working,status:message}):message&&h('p',{role:'status'},message));
  }
  function InboxScoped({call,clubId}){
    const R=global.React,[items,setItems]=R.useState([]),[cursor,setCursor]=R.useState(null),[report,setReport]=R.useState(null),[loading,busy]=R.useState(true),[message,notice]=R.useState('');
    const serial=R.useRef(0);
    const run=async fn=>{const id=++serial.current;busy(true);notice('');try{await fn(()=>id===serial.current);}catch{if(id===serial.current)notice('The private report could not be loaded.');}finally{if(id===serial.current)busy(false);}};
    const list=(after=null)=>run(async current=>{const res=await call('pkUnionInbox',{op:'list',clubId,...(after?{cursor:after}:{})});if(current()){setItems(prev=>after?[...prev,...res.items]:res.items);setCursor(res.nextCursor);}});
    R.useEffect(()=>{setItems([]);setReport(null);setCursor(null);list();return()=>{serial.current++;};},[clubId]);
    const open=id=>run(async current=>{setReport(null);const r=await readReport(call,'pkUnionInbox',{op:'open',clubId,reportId:id});if(current())setReport(r);});
    return h('section',{},h('h3',{},PSLanguage.text("Private Union reports")),button('Refresh inbox',()=>list(),loading),
      !items.length&&!loading&&!message&&h('p',{},PSLanguage.text("Your club has no delivered reports.")),h('ul',{},...items.map(r=>h('li',{key:r.id},button(r.unionName+' · '+dateOnly(r.from)+' – '+dateOnly(r.to-1)+' · received '+utc(r.deliveredAt),()=>open(r.id),loading)))),
      cursor&&button('Older reports',()=>list(cursor),loading),message&&h('p',{role:'status'},message),
      report&&h(Result,{key:report.reportId,report}));
  }
  function Panel(props){return h(PanelScoped,{...props,key:JSON.stringify([props.unionId,props.user?.uid])});}
  function Inbox(props){return h(InboxScoped,{...props,key:JSON.stringify([props.clubId,props.user?.uid])});}
  global.PokerUnionReports={Panel,Inbox,workbook,readReport,privateReport};
})(window);
