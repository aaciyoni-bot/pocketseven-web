// Generated from the read-only workbook model and src/clubculation.jsx.
/* Excel export of an already authorized settlement response. No data requests or writes. */
(function (global) {
'use strict';
const MIME='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const NS='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const day=n=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).format(n);
const stamp=n=>new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jerusalem',dateStyle:'short',timeStyle:'short'}).format(n);
const amount=n=>n==null?null:Number.isSafeInteger(n)?n/100:(()=>{throw Error('The report contains an invalid amount. Refresh and try again.');})();
const xml=value=>String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,'').slice(0,32767).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const col=n=>{let name='';for(n++;n;n=Math.floor((n-1)/26))name=String.fromCharCode(65+(n-1)%26)+name;return name;};

const sum=(rows,key)=>rows.reduce((n,p)=>n+(p[key]??0),0);
const handCount=n=>Number.isSafeInteger(n)&&n>=0?n:null;
const counted=rows=>rows.some(p=>p.hands!=null)?sum(rows,'hands'):null;
const coverage=rows=>rows.every(p=>p.hands!=null)&&rows.every(p=>p.handStatus==='Recorded cash hands')?'Recorded cash hands':rows.some(p=>p.hands!=null)?'Partial history; recorded cash hands only':'Not recorded';
const money=(key,label,width=23)=>({key,label,width,money:true});
const countStatus={key:'handStatus',label:'Hand count coverage',width:39};
const handsColumn={key:'hands',label:'Recorded cash hands',width:22};
const playerColumn={key:'name',label:'Player',width:28};
const agentColumn={key:'agent',label:'Agent',width:28};
const resultColumn=money('result','Profit / loss (chips)');
const rakeColumn=money('rake','Rake (included in result)',25);
const idColumn={key:'id',label:'Player ID',width:30};
// Excel names are limited to 31 UTF-16 units and unique ignoring case. Keep
// complete agent names in the sheet title when a tab name needs shortening.
function tabName(label,used){
 const clean=String(label||'Agent').replace(/[\\/?*\[\]:\u0000-\u001f\ufffe\uffff]/g,' ').replace(/\s+/g,' ').trim().replace(/^'+|'+$/g,'').trim()||'Agent';
 const cut=(text,length)=>{let out='';for(const ch of text){if(out.length+ch.length>length)break;out+=ch;}return out.replace(/'+$/g,'')||'Agent';};
 let suffix='',name=cut(clean,31),n=2;
 while(used.has(name.toLowerCase())){suffix=` (${n++})`;name=cut(clean,31-suffix.length)+suffix;}
 used.add(name.toLowerCase());return name;
}

// Only report accounts identify agents. The funds list also contains ordinary players.
function reportAgency(data){
 const accounts=data.legacy?data.legacyReport.agents||[]:data.agents||[data.agent].filter(Boolean);
 const ids=new Set(accounts.map(a=>a.uid||a.agentId).filter(Boolean));
 return (playerId,assigned)=>ids.has(playerId)?playerId:assigned||'club';
}

function reportModel(data,userId){
 const staff=data.role!=='player',agents=data.legacy?data.legacyReport.agents||[]:data.agents||[data.agent].filter(Boolean);
 const agency=reportAgency(data);
 const names=new Map(agents.map(a=>[a.uid||a.agentId,a.name||a.agentName]));
 for(const f of data.funds||[])if(!names.has(f.uid))names.set(f.uid,f.name||f.uid);
 const agentName=id=>id==='club'?'Direct / no agent':names.get(id)||id;
 let segments=[];
 if(data.legacy){
  segments=data.legacyReport.players.filter(p=>staff||p.uid===userId).map(p=>({id:p.uid,name:p.name,agentId:agency(p.uid,p.agentUid),result:p.result,rake:p.rake,chips:p.chips,hands:handCount(p.recordedHands),handStatus:p.handCountStatus||'Not recorded'}));
 }else if(!staff){
  const p=data.player;if(!p||p.playerId!==userId)throw Error('Your player report is unavailable.');
  segments=[{id:p.playerId,name:p.playerName,...p.totals,hands:handCount(p.totals.hands),handStatus:(p.rows||[]).some(r=>r.kind==='tournament')?'Cash only; tournament counts not recorded':'Recorded cash hands',chips:data.chips??data.balance,agentId:'club'}];
 }else{
  segments=(data.details||[]).map(p=>({id:p.playerId,name:p.playerName,agentId:agency(p.playerId,p.agentId),...p.totals,hands:handCount(p.totals.hands),handStatus:(p.rows||[]).some(r=>r.kind==='tournament')?'Cash only; tournament counts not recorded':'Recorded cash hands'}));
  for(const p of data.funds||[]){
   // Wallets are displayed once per player, never repeated in group subtotals.
   const own=segments.filter(s=>s.id===p.uid);
   if(own.length)for(const row of own)row.chips=p.chips??p.balance;
   else if(!(data.role==='agent'&&p.uid===userId))segments.push({id:p.uid,name:p.name||p.uid,agentId:agency(p.uid,p.agentId|| (data.role==='agent'?userId:'club')),result:0,rake:0,hands:0,games:0,handStatus:'Recorded cash hands',chips:p.chips??p.balance});
  }
 }
 const byId=new Map(),groups=new Map();
 for(const s of segments){
  s.agent=agentName(s.agentId);
  if(!byId.has(s.id))byId.set(s.id,[]);byId.get(s.id).push(s);
  if(!groups.has(s.agentId))groups.set(s.agentId,[]);groups.get(s.agentId).push(s);
 }
 const combine=rows=>({id:rows[0].id,name:rows[0].name,agent:[...new Set(rows.map(s=>s.agent))].join(', '),result:sum(rows,'result'),rake:sum(rows,'rake'),hands:counted(rows),handStatus:coverage(rows),games:sum(rows,'games'),chips:rows.find(s=>s.chips!=null)?.chips});
 const players=[...byId.values()].map(combine).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
 if(staff)for(const a of agents){const id=a.uid||a.agentId;if(!groups.has(id))groups.set(id,[]);}
 const grouped=[...groups].map(([id,segments])=>{
  const byPlayer=new Map();for(const s of segments){if(!byPlayer.has(s.id))byPlayer.set(s.id,[]);byPlayer.get(s.id).push(s);}
  const rows=[...byPlayer.values()].map(combine).sort((a,b)=>String(a.name).localeCompare(String(b.name))),a=agents.find(a=>(a.uid||a.agentId)===id);
  return{id,agent:agentName(id),rows,players:rows.length,result:sum(rows,'result'),rake:sum(rows,'rake'),hands:counted(rows),handStatus:coverage(rows),commission:id==='club'?0:a?.commission??null};
 }).sort((a,b)=>a.agent.localeCompare(b.agent));
 return{players,groups:grouped,staff};
}

function buildReport(data,{clubId,userId,now=Date.now(),omitZeroResults=false}){
 if(!data||data.needsPeriodStart||!data.cycle||!['owner','agent','player'].includes(data.role)||!data.legacy&&!data.active)throw Error('Load a complete report with confirmed dates before downloading.');
 const range=data.dateRange,closed=data.legacy&&!range&&data.cycle.status!=='open';
 const from=range?.fromAt??data.cycle.startAt,to=range?.toAt??(data.cycle.status==='open'?null:data.cycle.endAt);
 const period=range?`${day(from)} to ${day(to-1)} (inclusive)`:`${data.cycle.id}: ${stamp(from)} to ${to==null?'open':stamp(to)}`;
 const basis=(range?'Profit/loss uses cash-outs and completed tournaments recorded in these dates. Hands use cash journal segments recorded in these dates; older history may be missing.':closed?'Saved cycle results. Historical hand counts may not have been recorded.':'Selected cycle results include settled open-table activity. Hand counts cover recorded cash hands; tournament hand counts are unavailable.')+' Positive result = won; negative result = lost.';
 const {players,groups,staff}=reportModel(data,userId),asOf=data.legacyReport?.asOf??now;
 const resultRows=rows=>omitZeroResults?rows.filter(p=>p.result!==0):rows;
 const listedPlayers=resultRows(players);
 const exportNote=omitZeroResults?' Player rows with zero profit/loss are omitted. Financial and hand totals cover the full report period.':'';
 const context=[period,`Club: ${clubId}   |   As of: ${stamp(asOf)} (Asia/Jerusalem)`];
 const totalRow=rows=>({name:'Total',agent:'Total',result:sum(rows,'result'),rake:sum(rows,'rake'),hands:counted(rows),handStatus:coverage(rows),games:sum(rows,'games'),chips:rows.every(p=>p.chips!=null)?sum(rows,'chips'):null,commission:rows.every(p=>p.commission!=null)?sum(rows,'commission'):null});
 const sheet=(name,title,columns,rows,totals,note)=>({name,columns,notes:[title,...context,note+exportNote],rows:rows.map(p=>columns.map(c=>c.money?amount(p[c.key]):p[c.key]??null)),rowKinds:rows.map(p=>p.kind||''),totals:columns.map(c=>c.money?amount(totals[c.key]):totals[c.key]??null)});
 const sheets=[],tabs=new Map();
 if(staff){
  const used=new Set(['agents','players','by agent','history']);
  const agents=groups.map(g=>{
   const players=resultRows(g.rows).length;
   const name=tabName(g.agent,used);
   const tab=players||!omitZeroResults?name:null;
   if(tab)tabs.set(g.id,tab);
   return {...g,players,tab};
  });
  const totals={...totalRow(players),players:listedPlayers.length,commission:groups.every(g=>g.commission!=null)?sum(groups,'commission'):null};
  sheets.push(sheet('Agents','POCKETSEVEN — Agent summary',[agentColumn,{key:'players',label:'Players',width:14},resultColumn,rakeColumn,handsColumn,countStatus,money('commission','Recorded commission'),{key:'tab',label:'Player details tab',width:28},{key:'id',label:'Agent ID',width:30}],agents,totals,basis+' Agent results are net totals of their players. Hand totals count player participations. A player may appear under several agents; the total counts unique players.'));
 }
 sheets.push(sheet('Players','POCKETSEVEN — Player totals',[playerColumn,...(staff?[agentColumn]:[]),resultColumn,...(staff?[rakeColumn]:[]),handsColumn,countStatus,...(!data.legacy?[{key:'games',label:'Recorded segments',width:22}]:[]),money('chips',closed?'Chips at closing':'Current chips (wallet + tables)',29),idColumn],listedPlayers,totalRow(players),basis+(closed?'':' Current chips are a current balance, not period profit.')));
 if(staff){
  const detail=[];
  for(const g of groups){
   const rows=resultRows(g.rows);
   if(omitZeroResults&&!rows.length)continue;
   detail.push({kind:'group',agent:g.agent,name:`${rows.length} player${rows.length===1?'':'s'}`,id:g.id});
   detail.push(...rows.map(p=>({...p,agent:g.agent})));
   detail.push({...totalRow(g.rows),kind:'subtotal',agent:g.agent,name:'Agent subtotal'});
  }
  sheets.push(sheet('By agent','POCKETSEVEN — Players by agent',[agentColumn,playerColumn,resultColumn,rakeColumn,handsColumn,countStatus,idColumn],detail,totalRow(players),basis+(data.legacy?' Agent grouping uses the membership assignment in this report.':' Each segment keeps its recorded agent. The Players sheet combines each player once.')));
  for(const g of groups)if(tabs.has(g.id))sheets.push(sheet(tabs.get(g.id),`POCKETSEVEN — ${g.agent} — Player details`,[playerColumn,resultColumn,rakeColumn,handsColumn,countStatus,...(!data.legacy?[{key:'games',label:'Recorded segments',width:22}]:[]),idColumn],resultRows(g.rows),totalRow(g.rows),basis+(data.legacy?' Agent grouping uses the membership assignment in this report.':' Only activity recorded under this agent is included. The Players sheet combines each player across agents.')));
 }
 return {sheets,filename:`pocketseven-agents-${String(clubId).replace(/[^a-zA-Z0-9_-]/g,'_')}-${day(from)}-${day(to==null?asOf:range?to-1:to)}.xlsx`};
}

// Minimal Open XML workbook: typed numbers and inline text, including names
// beginning with '='. No formulas or external links are accepted from report data.
function workbookXml(report){
 const last=col(report.columns.length-1),end=6+report.rows.length;
 const numeric=value=>{if(!Number.isFinite(value))throw Error('The report contains an invalid number. Refresh and try again.');return value;};
 const cell=(value,r,c,style)=>value==null?`<c r="${col(c)}${r}" s="${style}"/>`:typeof value==='number'?
  `<c r="${col(c)}${r}" s="${style}" t="n"><v>${numeric(value)}</v></c>`:
  `<c r="${col(c)}${r}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${xml(value)}</t></is></c>`;
 const notes=report.notes.map((n,i)=>`<row r="${i+1}" ht="${i===3?80:28}" customHeight="1">${cell(n,i+1,0,i===0?1:2)}</row>`).join('');
 const headers=`<row r="6" ht="38" customHeight="1">${report.columns.map((c,i)=>cell(c.label,6,i,3)).join('')}</row>`;
 const body=report.rows.map((row,i)=>`<row r="${i+7}" ht="${Math.max(23,...row.map((v,j)=>typeof v==='string'?Math.ceil(v.length/(report.columns[j].width-2))*16+7:23))}" customHeight="1">${row.map((v,j)=>cell(v,i+7,j,report.rowKinds?.[i]==='group'||report.rowKinds?.[i]==='subtotal'?(report.columns[j].money?5:6):(report.columns[j].money?4:0))).join('')}</row>`).join('');
 const total=!report.totals?'':`<row r="${end+1}" ht="27" customHeight="1">${report.totals.map((v,j)=>cell(v,end+1,j,report.columns[j].money?5:6)).join('')}</row>`;
 return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="${NS}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${last}${end+1}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="6" topLeftCell="A7" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="23"/><cols>${report.columns.map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${c.width}" customWidth="1"/>`).join('')}</cols><sheetData>${notes}${headers}${body}${total}</sheetData>${report.rows.length&&report.name!=='By agent'?`<autoFilter ref="A6:${last}${end}"/>`:''}<mergeCells count="4">${report.notes.map((_,i)=>`<mergeCell ref="A${i+1}:${last}${i+1}"/>`).join('')}</mergeCells><pageMargins left="0.25" right="0.25" top="0.3" bottom="0.3" header="0.1" footer="0.1"/><pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>`;
}
const styles=`<?xml version="1.0" encoding="UTF-8"?><styleSheet xmlns="${NS}"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00;[Red]-#,##0.00"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="18"/><color rgb="FF123C46"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD5EFE9"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="7"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center" horizontal="left" indent="1"/></xf><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center" horizontal="left" indent="1"/></xf><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyAlignment="1" applyFill="1" applyFont="1"><alignment wrapText="1" vertical="center" horizontal="left" indent="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" horizontal="right" indent="1"/></xf><xf numFmtId="164" fontId="2" fillId="2" borderId="0" xfId="0" applyNumberFormat="1" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center" horizontal="right" indent="1"/></xf><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment wrapText="1" vertical="center" horizontal="left" indent="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

// ZIP STORE avoids a network dependency and works offline in mobile browsers.
// Standard local headers, CRC-32 and central directory, with UTF-8 filenames.
function zip(files){
 const encoder=new global.TextEncoder(),parts=[],directory=[];let offset=0;
 const crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
 const header=n=>{const bytes=new Uint8Array(n);return {bytes,view:new DataView(bytes.buffer)};};
 for(const [path,content] of Object.entries(files)){
  const name=encoder.encode(path),data=encoder.encode(content);let crc=0xffffffff;
  for(const byte of data)crc=crcTable[(crc^byte)&255]^(crc>>>8);crc=(crc^0xffffffff)>>>0;
  const local=header(30),central=header(46),l=local.view,c=central.view;
  l.setUint32(0,0x04034b50,true);l.setUint16(4,20,true);l.setUint16(6,0x800,true);l.setUint16(12,33,true);l.setUint32(14,crc,true);l.setUint32(18,data.length,true);l.setUint32(22,data.length,true);l.setUint16(26,name.length,true);
  c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x800,true);c.setUint16(14,33,true);c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,offset,true);
  parts.push(local.bytes,name,data);directory.push(central.bytes,name);offset+=30+name.length+data.length;
 }
 const size=directory.reduce((n,p)=>n+p.length,0),end=header(22),e=end.view;
 e.setUint32(0,0x06054b50,true);e.setUint16(8,directory.length/2,true);e.setUint16(10,directory.length/2,true);e.setUint32(12,size,true);e.setUint32(16,offset,true);
 return new global.Blob([...parts,...directory,end.bytes],{type:MIME});
}
function createFile(report){
 const files={
  '[Content_Types].xml':`<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${report.sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
  '_rels/.rels':`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
  'xl/workbook.xml':`<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${report.sheets.map((s,i)=>`<sheet name="${xml(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`,
  'xl/_rels/workbook.xml.rels':`<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${report.sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="${REL}/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="styles" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
  'xl/styles.xml':styles
 };
 report.sheets.forEach((sheet,i)=>{files[`xl/worksheets/sheet${i+1}.xml`]=workbookXml(sheet);});
 return {blob:zip(files),filename:report.filename};
}
function downloadReport(report){
 const {blob,filename}=createFile(report),url=global.URL.createObjectURL(blob),a=global.document.createElement('a');
 a.href=url;a.download=filename;global.document.body.appendChild(a);
 try{a.click();}finally{a.remove();global.setTimeout(()=>global.URL.revokeObjectURL(url),30000);}
}
global.ClubculationWorkbook={buildReport,downloadReport,reportAgency};
global.PokerSettlementExcel={
  createFile(data,options){return createFile(buildReport(data,{...options,omitZeroResults:true}));},
  download(data,options){return downloadReport(buildReport(data,{...options,omitZeroResults:true}));}
};
})(window);

function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
// POCKETSEVEN edition of the CLUBCULATION staff office. All figures are provided
// by the signed-in account's settlement report for the selected club and period.
(function (global) {
  'use strict';

  const {
    useEffect,
    useMemo,
    useState
  } = React;
  const CLUB_TIME_ZONE = 'Asia/Jerusalem';
  const date = n => n ? new Date(n).toLocaleString('en-US', {
    timeZone: CLUB_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }) : '—';
  const status = {
    open: "Open",
    closed: "Closed",
    locked: "Locked",
    all: "All cycles",
    range: "Date range · Read only"
  };
  const clubClock = new Intl.DateTimeFormat('en-GB', {
    timeZone: CLUB_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  });
  const clubParts = epoch => Object.fromEntries(clubClock.formatToParts(new Date(epoch)).filter(p => p.type !== 'literal').map(p => [p.type, Number(p.value)]));
  const clubWall = epoch => {
    const p = clubParts(epoch);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  };
  // Resolve calendar inputs in the same club timezone as report timestamps.
  // Checking both sides of a transition rejects nonexistent and repeated wall times.
  function clubEpoch(target) {
    const offsets = new Set([-36, 0, 36].map(hours => {
      const epoch = target + hours * 3600000;
      return clubWall(epoch) - epoch;
    }));
    const matches = [...offsets].map(offset => target - offset).filter(epoch => clubWall(epoch) === target);
    return matches.length === 1 ? matches[0] : null;
  }
  function clubDayStart(value, nextDay = false) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return null;
    const [year, month, day] = value.split('-').map(Number),
      check = new Date(Date.UTC(year, month - 1, day));
    if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
    return clubEpoch(Date.UTC(year, month - 1, day + (nextDay ? 1 : 0)));
  }
  const clubDay = n => {
    if (!Number.isFinite(n)) return '';
    const p = clubParts(n);
    return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
  };
  const rangeDates = range => clubDay(range.fromAt) + " – " + clubDay(range.toAt - 1);
  function ReportDates({
    data,
    range,
    onRange,
    onCurrent,
    busy,
    filters,
    changeFilters
  }) {
    const {
      from,
      to
    } = filters;
    const [error, setError] = useState('');
    const setFrom = from => changeFilters({
        from
      }),
      setTo = to => changeFilters({
        to
      });
    if (!data.supportsDateRange) return null;
    return /*#__PURE__*/React.createElement("details", {
      className: "st-panel",
      open: !!range || !!from || !!to
    }, /*#__PURE__*/React.createElement("summary", {
      style: {
        minHeight: 44,
        cursor: 'pointer',
        fontWeight: 750
      }
    }, PSLanguage.text("Report dates · View history")), /*#__PURE__*/React.createElement("p", {
      className: "st-muted"
    }, PSLanguage.text("The current cycle stays open until a manager closes it manually. Viewing history does not reset the cycle or change balances.")), /*#__PURE__*/React.createElement("form", {
      className: "st-filters",
      "aria-label": PSLanguage.text("Report date range"),
      onSubmit: e => {
        e.preventDefault();
        const fromAt = clubDayStart(from),
          toAt = clubDayStart(to, true);
        if (!Number.isFinite(fromAt) || !Number.isFinite(toAt) || fromAt >= toAt) {
          setError(PSLanguage.text("Choose a valid start and end date. The end date must be on or after the start date."));
          return;
        }
        setError('');
        onRange({
          fromAt,
          toAt
        });
      }
    }, /*#__PURE__*/React.createElement("label", null, PSLanguage.text("From date"), /*#__PURE__*/React.createElement("input", {
      type: "date",
      required: true,
      value: from,
      onChange: e => setFrom(e.target.value)
    })), /*#__PURE__*/React.createElement("label", null, PSLanguage.text("To date (inclusive)"), /*#__PURE__*/React.createElement("input", {
      type: "date",
      required: true,
      value: to,
      onChange: e => setTo(e.target.value)
    })), /*#__PURE__*/React.createElement("button", {
      disabled: busy,
      className: "st-primary"
    }, PSLanguage.text("View date range"))), error && /*#__PURE__*/React.createElement("p", {
      role: "alert",
      className: "st-error"
    }, error), /*#__PURE__*/React.createElement("p", {
      className: "st-muted"
    }, PSLanguage.text("All dates use club time (Asia/Jerusalem). Both selected dates are included. Historical reports use cash-outs and completed tournaments recorded within the selected dates. Chips shown are the current balance.")), range && /*#__PURE__*/React.createElement("div", {
      className: "st-actions"
    }, /*#__PURE__*/React.createElement("strong", null, (PSLanguage.text("Date range · Read only ·")+" "), rangeDates(range)), /*#__PURE__*/React.createElement("button", {
      disabled: busy,
      onClick: onCurrent
    }, PSLanguage.text("Back to current cycle"))));
  }
  function previousCycle(data) {
    const current = (data.cycles || []).find(c => c.id === data.currentCycleId);
    return (data.cycles || []).filter(c => c.id !== data.currentCycleId && ['closed', 'locked'].includes(c.status) && (!current || c.number < current.number)).sort((a, b) => b.number - a.number)[0] || null;
  }
  function CyclePicker({
    data,
    cycleId,
    setCycleId
  }) {
    const previous = previousCycle(data),
      selected = cycleId || data.currentCycleId;
    return /*#__PURE__*/React.createElement("div", {
      className: "st-cycle-picker"
    }, /*#__PURE__*/React.createElement("div", {
      className: "st-tabs",
      "aria-label": PSLanguage.text("Cycle period")
    }, /*#__PURE__*/React.createElement("button", {
      type: "button",
      "aria-pressed": selected === data.currentCycleId,
      onClick: () => setCycleId('')
    }, PSLanguage.text("Current cycle")), /*#__PURE__*/React.createElement("button", {
      type: "button",
      disabled: !previous,
      "aria-pressed": !!previous && selected === previous.id,
      onClick: () => setCycleId(previous.id)
    }, PSLanguage.text("Previous cycle"))), /*#__PURE__*/React.createElement("details", null, /*#__PURE__*/React.createElement("summary", null, PSLanguage.text("Older cycles")), /*#__PURE__*/React.createElement("label", null, PSLanguage.text("Cycle"), /*#__PURE__*/React.createElement("select", {
      "aria-label": PSLanguage.text("Select cycle"),
      value: selected,
      onChange: e => setCycleId(e.target.value)
    }, data.cycles.map(c => /*#__PURE__*/React.createElement("option", {
      key: c.id,
      value: c.id
    }, c.id === data.currentCycleId ? PSLanguage.text("Current cycle") : c.id === previous?.id ? PSLanguage.text("Previous cycle") : (PSLanguage.text("Cycle")+" ") + c.number, " \xB7 ", date(c.startAt), " \xB7 ", status[c.status]))))));
  }
  const number = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 2
  });
  const value = v => v == null ? '—' : typeof v === 'number' ? number.format(v) : String(v);
// Private owner reports. Never merge the isolated lifetime chip book into a poker cycle.

  function officeSheets(data, options) {
    const report = global.ClubculationWorkbook.buildReport(data, options);
    const accounts = data.legacy ? data.legacyReport.agents || [] : data.agents || [data.agent].filter(Boolean);
    const dues = new Map(accounts.map(a => [a.uid || a.agentId, a]));
    const sheets = report.sheets.filter(s => s.name !== 'By agent').map(sheet => {
      const agentSummary = sheet.name === 'Agents';
      const columns = sheet.columns.map((c, index) => ({
        ...c,
        index
      })).filter(c => !['id', 'tab'].includes(c.key));
      const idIndex = sheet.columns.findIndex(c => c.key === 'id');
      const resultIndex = sheet.columns.findIndex(c => c.key === 'result');
      function cells(row, total = false) {
        const result = columns.map(c => row[c.index]);
        if (agentSummary) {
          const account = !total && dues.get(row[idIndex]);
          const originalResult = data.legacy ? account?.result : account?.playersResult;
          const groupedResult = row[resultIndex];
          let due = account?.toClub;
          if (Number.isSafeInteger(due) && Number.isSafeInteger(originalResult) && Number.isFinite(groupedResult)) {
            due += originalResult - Math.round(groupedResult * 100);
          }
          result.push(Number.isSafeInteger(due) ? due / 100 : null);
        }
        return result;
      }
      const visible = columns.map(({
        index,
        ...column
      }) => column);
      if (agentSummary) visible.push({
        key: 'toClub',
        label: 'Net due to club (+) / agent (−)',
        width: 31,
        money: true
      });
      return {
        ...sheet,
        columns: visible,
        rows: sheet.rows.map(row => cells(row)),
        totals: sheet.totals && cells(sheet.totals, true),
        notes: [sheet.notes[0], sheet.notes[1], options.clubName + ' · ' + sheet.notes[2], sheet.notes[3]]
      };
    });
    return {
      ...report,
      sheets
    };
  }
  function ReportTable({
    sheet
  }) {
    return /*#__PURE__*/React.createElement("table", {
      className: "cc-table"
    }, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, sheet.columns.map(c => /*#__PURE__*/React.createElement("th", {
      key: c.key,
      scope: "col"
    }, c.label)))), /*#__PURE__*/React.createElement("tbody", null, sheet.rows.map((row, i) => /*#__PURE__*/React.createElement("tr", {
      key: i
    }, row.map((v, j) => /*#__PURE__*/React.createElement("td", {
      key: j,
      dir: "auto",
      className: typeof v === 'number' ? 'cc-number' : undefined
    }, value(v)))))), sheet.totals && /*#__PURE__*/React.createElement("tfoot", null, /*#__PURE__*/React.createElement("tr", null, sheet.totals.map((v, j) => /*#__PURE__*/React.createElement("td", {
      key: j
    }, value(v))))));
  }
  function printReport(sheet) {
    // Only the selected, authorized rows enter the print document. Browser print
    // sees this document, including all pages, regardless of screen pagination.
    const page = document.createElement('iframe');
    page.className = 'cc-print-frame';
    page.title = 'CLUBCULATION print report';
    document.body.appendChild(page);
    const view = page.contentWindow,
      doc = page.contentDocument;
    const add = (parent, tag, text) => {
      const e = doc.createElement(tag);
      if (text != null) e.textContent = text;
      parent.appendChild(e);
      return e;
    };
    let fallback;
    const dispose = () => {
      clearTimeout(fallback);
      page.remove();
    };
    try {
      doc.title = 'POCKETSEVEN · CLUBCULATION';
      doc.documentElement.lang = 'en';
      add(doc.head, 'style', '@page{size:landscape;margin:12mm}body{font:10pt system-ui,sans-serif;color:#172336}h1{font-size:18pt}p{margin:3pt 0}table{margin-top:9pt;width:100%;border-collapse:collapse;font-size:8pt}th,td{border-bottom:1px solid #bdc7d1;padding:4pt;text-align:start;overflow-wrap:anywhere}th{background:#eef1f4}thead{display:table-header-group}tr{break-inside:avoid}tfoot{display:table-row-group;font-weight:bold}');
      add(doc.body, 'h1', 'CLUBCULATION · POCKETSEVEN');
      sheet.notes.forEach(note => add(doc.body, 'p', note));
      const table = add(doc.body, 'table'),
        head = add(add(table, 'thead'), 'tr');
      sheet.columns.forEach(c => add(head, 'th', c.label));
      const body = add(table, 'tbody');
      const row = (container, cells) => {
        const tr = add(container, 'tr');
        cells.forEach(v => add(tr, 'td', value(v)).dir = 'auto');
      };
      sheet.rows.forEach(cells => row(body, cells));
      if (sheet.totals) row(add(table, 'tfoot'), sheet.totals);
      view.addEventListener('afterprint', dispose, {
        once: true
      });
      fallback = setTimeout(dispose, 300000);
      view.focus();
      view.print();
    } catch (error) {
      dispose();
      throw error;
    }
  }
  function searchReport(sheet, term, column) {
    if (!term) return sheet;
    return {
      ...sheet,
      rows: sheet.rows.filter(row => String(row[column] ?? '').toLocaleLowerCase().includes(term)),
      totals: null,
      notes: [...sheet.notes.slice(0, 3), sheet.notes[3] + ' Filtered rows only.']
    };
  }
  function ReportView({
    data,
    clubId,
    clubName,
    userId,
    filters,
    changeFilters
  }) {
    const {
      selection,
      query,
      page
    } = filters;
    const [notice, setNotice] = useState('');
    const report = useMemo(() => officeSheets(data, {
      clubId,
      clubName,
      userId
    }), [data, clubId, clubName, userId]);
    const base = report.sheets.find(s => s.name === selection) || report.sheets.find(s => s.name === 'Players');
    const term = query.trim().toLocaleLowerCase();
    const searchCol = base.columns.findIndex(c => c.key === (base.name === 'Agents' ? 'agent' : 'name'));
    const sheet = useMemo(() => searchReport(base, term, searchCol), [base, term, searchCol]);
    const pages = Math.max(1, Math.ceil(sheet.rows.length / 25)),
      shownPage = Math.min(page, pages - 1);
    const preview = {
      ...sheet,
      rows: sheet.rows.slice(shownPage * 25, (shownPage + 1) * 25),
      totals: shownPage === pages - 1 ? sheet.totals : null
    };
    const select = s => {
      changeFilters({
        selection: s,
        query: '',
        page: 0
      });
      setNotice('');
    };
    function output(kind) {
      setNotice('');
      try {
        if (kind === 'print') {
          printReport(sheet);
          return;
        }
        const excel = officeSheets(data, {
          clubId,
          clubName,
          userId,
          omitZeroResults: true
        });
        const selected = excel.sheets.find(s => s.name === base.name);
        const result = selected && searchReport(selected, term, searchCol);
        if (!result || !result.rows.length) {
          setNotice(PSLanguage.text("No results to export."));
          return;
        }
        const name = report.filename.replace('pocketseven-agents-', 'POCKETSEVEN-CLUBCULATION-').replace('.xlsx', '-' + sheet.name.replace(/[^a-z0-9_-]/gi, '_') + '.xlsx');
        global.ClubculationWorkbook.downloadReport({
          filename: name,
          sheets: [result]
        });
      } catch {
        setNotice(kind === 'print' ? PSLanguage.text("Printing could not open. Try your web browser.") : PSLanguage.text("The Excel file could not be downloaded. Please try again."));
      }
    }
    return /*#__PURE__*/React.createElement("section", {
      className: "cc-panel",
      "aria-label": PSLanguage.text("Clubculation report")
    }, /*#__PURE__*/React.createElement("div", {
      className: "cc-tools"
    }, /*#__PURE__*/React.createElement("label", null, PSLanguage.text("Report"), /*#__PURE__*/React.createElement("select", {
      value: base.name,
      onChange: e => select(e.target.value)
    }, report.sheets.map(s => /*#__PURE__*/React.createElement("option", {
      key: s.name,
      value: s.name
    }, s.name === 'Agents' ? PSLanguage.text("Agent summary") : s.name === 'Players' ? PSLanguage.text("Player totals") : s.notes[0].replace(/^POCKETSEVEN — /, ''))))), /*#__PURE__*/React.createElement("label", null, base.name === 'Agents' ? PSLanguage.text("Search agents") : PSLanguage.text("Search players"), /*#__PURE__*/React.createElement("input", {
      type: "search",
      value: query,
      onChange: e => {
        changeFilters({
          query: e.target.value,
          page: 0
        });
      }
    })), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => output('excel')
    }, PSLanguage.text("Export Excel")), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => output('print')
    }, PSLanguage.text("Print report"))), global.__POCKETSEVEN_NATIVE__ && /*#__PURE__*/React.createElement("a", {
      className: "cc-browser",
      href: "https://pocketseven.com/backoffice.html",
      target: "_blank",
      rel: "noopener noreferrer"
    }, PSLanguage.text("Open in browser to print or save files")), notice && /*#__PURE__*/React.createElement("p", {
      role: "alert"
    }, notice), /*#__PURE__*/React.createElement("h2", null, base.notes[0].replace(/^POCKETSEVEN — /, '')), /*#__PURE__*/React.createElement("p", {
      className: "cc-muted"
    }, base.notes[1], " \xB7 ", sheet.rows.length, (" "+PSLanguage.text("rows"))), sheet.rows.length ? /*#__PURE__*/React.createElement("div", {
      className: "cc-scroll"
    }, /*#__PURE__*/React.createElement(ReportTable, {
      sheet: preview
    })) : /*#__PURE__*/React.createElement("p", {
      role: "status"
    }, PSLanguage.text("No matching records.")), pages > 1 && /*#__PURE__*/React.createElement("div", {
      className: "cc-pager"
    }, /*#__PURE__*/React.createElement("button", {
      disabled: !shownPage,
      onClick: () => changeFilters({
        page: shownPage - 1
      })
    }, PSLanguage.text("Previous")), /*#__PURE__*/React.createElement("span", null, shownPage + 1, " / ", pages), /*#__PURE__*/React.createElement("button", {
      disabled: shownPage >= pages - 1,
      onClick: () => changeFilters({
        page: shownPage + 1
      })
    }, PSLanguage.text("Next"))));
  }

  // Report amounts are integer hundredths of a chip, including signed net results.
  function addCents(a, b) {
    return Number.isSafeInteger(a) && Number.isSafeInteger(b) && Number.isSafeInteger(a + b) ? a + b : null;
  }
  function settlementRow(id, name) {
    return {
      id,
      name: name || id,
      result: 0,
      rake: 0,
      cashRake: 0,
      tournamentNet: 0,
      tournamentRake: 0,
      active: false
    };
  }

  // Allocate the agreed total in whole hundredths, preserving the same cent total
  // for a single agent and for that agent's players in the club-wide report.
  function allocateRake(pool, amounts, players) {
    let base = 0;
    for (const amount of amounts.values()) base = addCents(base, amount);
    if (pool === null || base === null || base === 0) {
      for (const [id, amount] of amounts) {
        if (amount !== 0 && pool !== 0) players.get(id).cashRake = null;
      }
      return base === 0 && pool !== null ? pool : 0;
    }
    const parts = [];
    let remainder = Math.abs(pool);
    for (const [id, amount] of amounts) {
      const numerator = BigInt(amount) * BigInt(Math.abs(pool));
      const whole = Number(numerator / BigInt(base));
      parts.push({
        id,
        whole,
        fraction: numerator % BigInt(base)
      });
      remainder -= whole;
    }
    parts.sort((a, b) => a.fraction === b.fraction ? a.id < b.id ? -1 : a.id > b.id ? 1 : 0 : a.fraction > b.fraction ? -1 : 1);
    parts.forEach(({
      id,
      whole
    }, index) => {
      const player = players.get(id);
      player.cashRake = addCents(player.cashRake, Math.sign(pool) * (whole + (index < remainder ? 1 : 0)));
    });
    return 0;
  }
  function rateAmount(base, bps) {
    if (!Number.isSafeInteger(base) || base < 0) return null;
    return Number((BigInt(base) * BigInt(bps) + 5000n) / 10000n);
  }
  const editKey = (agentId, playerId) => JSON.stringify([agentId, playerId]);
  function applyRowEdit(row, record) {
    const edit = record?.edit;
    const originalResult = row.result;
    const due = Object.hasOwn(row, 'closing') ? row.closing : originalResult;
    const discount = edit?.discount ? Number.isSafeInteger(due) ? Math.min(edit.discount, Math.max(0, -due)) : null : 0;
    return {
      ...row,
      source: row,
      originalResult,
      discount,
      record,
      due,
      result: addCents(originalResult, discount),
      ...(Object.hasOwn(row, 'closing') ? {
        closing: addCents(row.closing, discount)
      } : {}),
      cashRake: edit?.cashBps != null ? rateAmount(row.rake, edit.cashBps) : row.cashRake,
      tournamentRake: edit?.tournamentBps != null ? rateAmount(row.buyIns, edit.tournamentBps) : row.tournamentRake
    };
  }
  function summaryModel(data, userId, selectedAgent, terms, edits = new Map(), reportExclusions = new Set()) {
    const legacy = data.legacyReport;
    const accounts = data.legacy ? legacy.agents || [] : data.agents || [data.agent].filter(Boolean);
    const agents = new Map(accounts.map(a => [a.uid || a.agentId, a.name || a.agentName || a.uid || a.agentId]));
    const agency = global.ClubculationWorkbook.reportAgency(data);
    const groups = new Map();
    function getPlayer(agentId, id, name) {
      if (!groups.has(agentId)) groups.set(agentId, new Map());
      const group = groups.get(agentId);
      if (!group.has(id)) group.set(id, {
        ...settlementRow(id, name),
        agentId,
        buyIns: 0
      });
      return group.get(id);
    }
    const inScope = id => (data.role !== 'agent' || id === userId) && (!selectedAgent || id === selectedAgent);
    for (const entry of data.legacy ? legacy.players : data.details) {
      const id = data.legacy ? entry.uid : entry.playerId;
      if (data.legacy && id === legacy.ownerUid) continue;
      const agentId = agency(id, data.legacy ? entry.agentUid : entry.agentId);
      if (data.role === 'agent' && agentId !== userId) continue;
      if (!agents.has(agentId)) agents.set(agentId, agentId);
      if (!inScope(agentId)) continue;
      const values = data.legacy ? entry : entry.totals;
      const player = getPlayer(agentId, id, entry.name || entry.playerName);
      player.result = addCents(player.result, values?.result);
      player.rake = addCents(player.rake, values?.rake);
      if (!data.legacy && 'closing' in entry) {
        if (!Object.hasOwn(player, 'closing')) player.closing = 0;
        player.closing = addCents(player.closing, entry.closing);
      }
      player.active ||= [values?.result, values?.rake, values?.winnings, values?.losses, values?.hands, values?.games, entry.closing].some(v => Number.isSafeInteger(v) && v !== 0);
    }
    for (const line of data.tournamentSettlement?.rows || []) {
      if (data.role === 'agent' && line.agentId !== userId) continue;
      if (!agents.has(line.agentId)) agents.set(line.agentId, line.agentName || line.agentId);
      if (!inScope(line.agentId)) continue;
      const player = getPlayer(line.agentId, line.uid, line.name);
      player.buyIns = addCents(player.buyIns, line.buyIns);
      player.active = true;
      player.tournamentNet = addCents(player.tournamentNet, line.tournamentNet);
      player.tournamentRake = addCents(player.tournamentRake, line.share);
    }
    if (agents.has('club')) agents.set('club', 'No agent');
    const frozen = data.cycle.status === 'closed' && !data.dateRange || data.cycle.id === 'all';
    const recorded = new Map(accounts.map(a => [a.uid || a.agentId, data.legacy ? a.commission : a.gross]));
    const ids = frozen ? new Set([...groups.keys(), ...recorded.keys()]) : groups.keys();
    let cashTotal = 0;
    // Direct players contribute 100% of existing recorded cash rake, not a new charge.
    for (const p of groups.get('club')?.values() || []) p.cashRake = p.rake;
    const adjustments = [];
    for (const id of ids) {
      if (id === 'club' || !inScope(id)) continue;
      const group = groups.get(id) || new Map();
      const amounts = new Map([...group].map(([uid, p]) => [uid, p.rake]));
      const base = [...amounts.values()].reduce(addCents, 0);
      const rate = agreementRate(terms?.get(id));
      const pool = frozen ? recorded.has(id) ? recorded.get(id) ?? null : base === 0 ? 0 : null : base === 0 ? 0 : base === null || rate === null ? null : Math.round(base * rate / 100);
      const unallocated = allocateRake(pool, amounts, group);
      if (unallocated !== 0) {
        const row = settlementRow('recorded:' + id, 'Recorded rake · ' + (agents.get(id) || id));
        row.cashRake = unallocated;
        row.adjustment = true;
        adjustments.push(row);
      }
    }
    const players = new Map(),
      excluded = [];
    for (const group of groups.values()) for (const part of group.values()) {
      if (!part.active && part.result !== null && part.rake !== null) continue;
      const adjusted = applyRowEdit(part, edits.get(editKey(part.agentId, part.id)));
      if (adjusted.record?.edit?.excluded || reportExclusions.has(editKey(part.agentId,part.id))) {
        excluded.push({...adjusted, reportExcluded:reportExclusions.has(editKey(part.agentId,part.id))});
        continue;
      }
      if (!players.has(part.id)) players.set(part.id, {
        ...settlementRow(part.id, part.name),
        parts: [],
        originalResult: 0,
        discount: 0
      });
      const row = players.get(part.id);
      row.parts.push(adjusted);
      for (const key of ['originalResult', 'result', 'rake', 'cashRake', 'tournamentNet', 'tournamentRake', 'discount']) {
        row[key] = addCents(row[key], adjusted[key]);
      }
      if ('closing' in adjusted) row.closing = addCents('closing' in row ? row.closing : 0, adjusted.closing);
    }
    const rows = [...players.values()].sort((a, b) => a.name.localeCompare(b.name, 'en') || a.id.localeCompare(b.id)).concat(adjustments);
    cashTotal = rows.reduce((sum, p) => addCents(sum, p.cashRake), 0);
    const net = rows.reduce((sum, p) => addCents(sum, p.result), 0);
    const tournamentRake = rows.reduce((sum, p) => addCents(sum, p.tournamentRake), 0);
    const rake = addCents(cashTotal, tournamentRake);
    const cashRate = selectedAgent === 'club' ? 100 : !frozen && selectedAgent ? agreementRate(terms?.get(selectedAgent)) : null;
    return {
      rows,
      excluded,
      agents,
      net,
      rake,
      cashTotal,
      cashRate,
      tournamentRake,
      frozen,
      total: addCents(net, rake)
    };
  }
  function agreementRate(agreement) {
    if (agreement?.agentType === 'result') return 0;
    if (agreement?.agentType && agreement.agentType !== 'rake') return null;
    const pct = agreement?.agentPct;
    return Number.isFinite(pct) && pct >= 0 && pct <= 100 ? pct : null;
  }
  const summaryDate = new Intl.DateTimeFormat('en-GB', {
    timeZone: CLUB_TIME_ZONE,
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
  function summaryDates(start, end) {
    if (summaryDate.formatRange && end >= start) return summaryDate.formatRange(start, end);
    const first = summaryDate.format(start),
      last = summaryDate.format(end);
    return first === last ? first : first + ' – ' + last;
  }
  const summaryMoney = cents => cents === null ? '—' : number.format(cents / 100).replace('-', '−');
  function TournamentAgreement({
    clubId,
    call
  }) {
    const [rate, setRate] = useState(''),
      [date, setDate] = useState(''),
      [pending, setPending] = useState(false),
      [message, setMessage] = useState('');
    async function save(event) {
      event.preventDefault();
      if (pending) return;
      setPending(true);
      setMessage('');
      try {
        const answer = await call('pkSettlementTerms', {
          clubId,
          action: 'enableTournamentEntryShare',
          percent: Number(rate),
          startAt: clubDayStart(date),
          requestId: crypto.randomUUID()
        });
        if (!answer?.ok) throw Error('Could not save the agreement.');
        setMessage(PSLanguage.text("Agreement saved."));
        global.dispatchEvent(new Event('pk-club-changed'));
      } catch (error) {
        setMessage(error.message || PSLanguage.text("Could not save the agreement."));
      } finally {
        setPending(false);
      }
    }
    return /*#__PURE__*/React.createElement("details", {
      className: "st-panel"
    }, /*#__PURE__*/React.createElement("summary", null, PSLanguage.text("Tournament entry agreement")), /*#__PURE__*/React.createElement("form", {
      className: "st-filters",
      onSubmit: save
    }, /*#__PURE__*/React.createElement("label", null, PSLanguage.text("Tournament rake (%)"), /*#__PURE__*/React.createElement("input", {
      required: true,
      type: "number",
      min: "1",
      max: "100",
      step: "1",
      value: rate,
      onChange: e => setRate(e.target.value)
    })), /*#__PURE__*/React.createElement("label", null, PSLanguage.text("Effective from"), /*#__PURE__*/React.createElement("input", {
      required: true,
      type: "date",
      value: date,
      onChange: e => setDate(e.target.value)
    })), /*#__PURE__*/React.createElement("button", {
      disabled: pending,
      type: "submit"
    }, PSLanguage.text("Save tournament agreement"))), message && /*#__PURE__*/React.createElement("p", {
      role: "status"
    }, message));
  }
  function RowEditForm({
    part,
    split,
    save,
    onClose
  }) {
    const original = part.record?.edit;
    const formatRate = bps => bps == null ? '' : String(bps / 100);
    const parseRate = text => text === '' ? null : Math.round(Number(text) * 100);
    const [cash, setCash] = useState(formatRate(original?.cashBps)),
      [tournament, setTournament] = useState(formatRate(original?.tournamentBps));
    const [credit, setCredit] = useState(original?.discount ? String(original.discount / 100) : '');
    const [excluded, setExcluded] = useState(original?.excluded === true),
      [busy, setBusy] = useState(false),
      [error, setError] = useState('');
    const pending = React.useRef(false);
    const edit = {
      cashBps: parseRate(cash),
      tournamentBps: parseRate(tournament),
      discount: Math.round(Number(credit) * 100),
      excluded
    };
    const preview = applyRowEdit(part.source, {
      edit
    });
    const rateField = (label, value, set) => /*#__PURE__*/React.createElement("label", null, label, /*#__PURE__*/React.createElement("input", {
      type: "number",
      min: "0",
      max: "100",
      step: "0.01",
      value: value,
      placeholder: PSLanguage.text("Use agreement"),
      onChange: e => set(e.target.value)
    }));
    async function commit(value) {
      if (pending.current) return;
      pending.current = true;
      setBusy(true);
      setError('');
      try {
        await save(part, value);
        onClose();
      } catch (e) {
        setError(e.message || PSLanguage.text("Could not save this row."));
      } finally {
        pending.current = false;
        setBusy(false);
      }
    }
    return /*#__PURE__*/React.createElement("form", {
      onSubmit: e => {
        e.preventDefault();
        commit(edit);
      }
    }, /*#__PURE__*/React.createElement("fieldset", {
      disabled: busy
    }, rateField(PSLanguage.text("Cash rake (%)"), cash, setCash), split && rateField(PSLanguage.text("Tournament rake (% of eligible buy-ins)"), tournament, setTournament), /*#__PURE__*/React.createElement("label", null, PSLanguage.text("Discount on player debt (chips)"), /*#__PURE__*/React.createElement("input", {
      type: "number",
      min: "0",
      step: "0.01",
      max: Number.isSafeInteger(part.due) ? Math.max(original?.discount || 0, -part.due, 0) / 100 : 0,
      value: credit,
      placeholder: "0",
      onChange: e => setCredit(e.target.value)
    })), /*#__PURE__*/React.createElement("label", {
      className: "cc-exclude"
    }, /*#__PURE__*/React.createElement("input", {
      type: "checkbox",
      checked: excluded,
      onChange: e => setExcluded(e.target.checked)
    }), PSLanguage.text("Exclude from this settlement")), /*#__PURE__*/React.createElement("p", {
      role: "status"
    }, excluded ? PSLanguage.text("Excluded from totals") : (PSLanguage.text("Result")+" ") + summaryMoney(preview.result) + (" "+PSLanguage.text("· Rake")+" ") + summaryMoney(addCents(preview.cashRake, preview.tournamentRake))), /*#__PURE__*/React.createElement("div", {
      className: "cc-edit-actions"
    }, /*#__PURE__*/React.createElement("button", {
      type: "submit",
      className: "st-primary"
    }, busy ? PSLanguage.text("Saving…") : PSLanguage.text("Save changes")), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: onClose
    }, PSLanguage.text("Cancel")), original && /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => commit(null)
    }, PSLanguage.text("Restore original row")))), error && /*#__PURE__*/React.createElement("p", {
      role: "alert"
    }, error));
  }
  function RowEditor({
    parts,
    agents,
    split,
    save,
    onClose
  }) {
    const ref = React.useRef(null),
      [index, setIndex] = useState(0);
    const part = parts[index];
    useEffect(() => {
      const dlg = ref.current;
      if (dlg.showModal) dlg.showModal();else dlg.setAttribute('open', '');
      return () => {
        if (dlg.open && dlg.close) dlg.close();
      };
    }, []);
    return /*#__PURE__*/React.createElement("dialog", {
      ref: ref,
      className: "cc-row-dialog",
      "aria-labelledby": "cc-row-title",
      onCancel: e => {
        e.preventDefault();
        if (!ref.current.querySelector('fieldset:disabled')) onClose();
      }
    }, /*#__PURE__*/React.createElement("h3", {
      id: "cc-row-title"
    }, (PSLanguage.text("Edit settlement ·")+" "), /*#__PURE__*/React.createElement("bdi", null, part.name)), parts.length > 1 && /*#__PURE__*/React.createElement("label", null, PSLanguage.text("Agent"), /*#__PURE__*/React.createElement("select", {
      value: index,
      onChange: e => setIndex(Number(e.target.value))
    }, parts.map((p, i) => /*#__PURE__*/React.createElement("option", {
      key: p.agentId,
      value: i
    }, agents.get(p.agentId) || p.agentId)))), /*#__PURE__*/React.createElement(RowEditForm, {
      key: part.agentId,
      part: part,
      split: split,
      save: save,
      onClose: onClose
    }));
  }
  function PlayerSummary({
    data,
    userId,
    agent,
    setAgent,
    call,
    clubId
  }) {
    const selected = data.role === 'agent' ? userId : agent;
    const needsTerms = data.cycle.status !== 'closed' && data.cycle.id !== 'all' || !!data.dateRange;
    const [agreements, setAgreements] = useState(null),
      [retry, setRetry] = useState(0);
    useEffect(() => {
      if (!needsTerms) return;
      let active = true;
      const load = async () => {
        try {
          const request = call('pkSettlementTerms', {
            clubId,
            action: 'list'
          });
          const answer = await request;
          if (!Array.isArray(answer.members) || answer.role !== data.role) throw Error('Invalid agreement list');
          if (active) setAgreements({
            data,
            terms: new Map(answer.members.map(m => [m.uid, m]))
          });
        } catch {
          if (active) setAgreements({
            data,
            error: true
          });
        }
      };
      load();
      return () => {
        active = false;
      };
    }, [data, call, clubId, needsTerms, retry]);
    const current = agreements?.data === data ? agreements : null;
    const info = data.summaryEdits;
    const period = data.dateRange ? {kind:'range',fromAt:data.dateRange.fromAt,toAt:data.dateRange.toAt} : {kind:'cycle',cycleId:data.cycle.id,startAt:data.cycle.startAt};
    const periodKey=JSON.stringify(period);
    const manager=data.role==='owner';
    const [preferences,setPreferences]=useState(null), [prefRetry,setPrefRetry]=useState(0);
    const [selection,setSelection]=useState(new Set()), [confirm,setConfirm]=useState(false), [savingBulk,setSavingBulk]=useState(false), [bulkError,setBulkError]=useState(false);
    const bulkLock=React.useRef(false);
    const selectionScope=JSON.stringify([clubId,periodKey,selected]);
    function validatePrefs(answer) {
      if(!answer?.ok||!Number.isSafeInteger(answer.revision)||!Array.isArray(answer.rows)||answer.rows.some(p=>typeof p.agentId!=='string'||typeof p.playerId!=='string')) throw Error('Invalid report preferences');
      return {key:periodKey, rows:answer.rows};
    }
    useEffect(()=>{
      if(!manager)return;
      let active=true;
      setPreferences(null);
      call('pkSettlementTerms',{clubId,action:'listSummaryExclusions476',period}).then(a=>{
        const next=validatePrefs(a);if(active)setPreferences(next);
      }).catch(()=>{if(active)setPreferences({key:periodKey,error:true});});
      return()=>{active=false;};
    },[manager,clubId,periodKey,prefRetry,call]);
    useEffect(()=>{setSelection(new Set());setConfirm(false);setBulkError(false);},[selectionScope]);
    const reportExclusions=useMemo(()=>new Set((preferences?.key===periodKey?preferences.rows||[]:[]).map(p=>editKey(p.agentId,p.playerId))),[preferences,periodKey]);
    const canBulk=manager&&preferences?.key===periodKey&&!preferences.error;
    function toggleRow(id,checked){setSelection(last=>{const next=new Set(last);if(checked)next.add(id);else next.delete(id);return next;});}
    async function saveBulk(parts,exclude){
      if(!canBulk||bulkLock.current||!parts.length)return;
      const pairs=parts.map(p=>({agentId:p.agentId,playerId:p.id}));
      bulkLock.current=true;setSavingBulk(true);setBulkError(false);
      try{
        const answer=await call('pkSettlementTerms',{clubId,action:'setSummaryExclusions476',period,rows:pairs,excluded:exclude});
        setPreferences(validatePrefs(answer));setSelection(new Set());setConfirm(false);
      }catch{setBulkError(true);}
      finally{bulkLock.current=false;setSavingBulk(false);}
    }

    const [saved, setSaved] = useState(new Map()),
      [editing, setEditing] = useState(null);
    const edits = useMemo(() => {
      const resolved = new Map(saved);
      for (const item of info?.rows || []) {
        const key = editKey(item.agentId, item.playerId);
        if ((resolved.get(key)?.revision || 0) <= item.revision) resolved.set(key, item);
      }
      return resolved;
    }, [info, saved]);
    const {
      rows,
      excluded,
      agents,
      net,
      rake,
      cashTotal,
      cashRate,
      tournamentRake,
      frozen,
      total
    } = useMemo(() => summaryModel(data, userId, selected, current?.terms, edits, reportExclusions), [data, userId, selected, current, edits, reportExclusions]);
    async function saveRow(part, edit) {
      const key = editKey(part.agentId, part.id);
      try {
        const reply = await call('pkSettlementTerms', {
          action: 'saveSummaryRow',
          clubId,
          period: info.period,
          playerId: part.id,
          agentId: part.agentId,
          revision: part.record?.revision || 0,
          requestId: crypto.randomUUID(),
          edit
        });
        if (!reply?.ok || !Number.isSafeInteger(reply.revision)) throw Error('Could not verify the saved edit.');
        setSaved(previous => new Map(previous).set(key, {
          revision: reply.revision,
          edit: reply.edit
        }));
        global.dispatchEvent(new Event('pk-club-changed'));
      } catch (e) {
        if (String(e?.code).endsWith('aborted')) global.dispatchEvent(new Event('pk-club-changed'));
        throw e;
      }
    }
    const selectable=rows.filter(row=>row.parts?.length);
    const selectedRows=selectable.filter(row=>selection.has(row.id));
    const chosenParts=selectedRows.flatMap(row=>row.parts);
    const h=React.createElement, tr=s=>PSLanguage.text(s);
    const controls={display:'flex',alignItems:'center',flexWrap:'wrap',gap:8,padding:'8px 12px',borderBottom:'1px solid #c8d8d6'};
    const btn={border:'1px solid #76918e',borderRadius:6,padding:'7px 10px',background:'#fff',color:'#234947',font:'inherit',cursor:'pointer'};
    const start = data.dateRange?.fromAt ?? data.cycle.startAt;
    const end = data.dateRange ? data.dateRange.toAt - 1 : data.cycle.endAt ?? data.legacyReport?.asOf ?? Date.now();
    const split = data.tournamentSettlement;
    const hasActivity = rows.length > 0 || excluded.length > 0 || cashTotal !== 0;
    const direction = amount => amount === null ? 'Pending' : amount < 0 ? 'Owes' : amount > 0 ? 'Is owed' : 'Even';
    const money = (cents, note) => /*#__PURE__*/React.createElement("td", null, /*#__PURE__*/React.createElement("bdi", {
      dir: "ltr"
    }, summaryMoney(cents)), note && /*#__PURE__*/React.createElement("small", null, note));
    function rateNote(row, field) {
      const overridden = row.parts?.filter(p => p.record?.edit?.[field] != null) || [];
      const notes=overridden.map(p => (row.parts.length > 1 ? (agents.get(p.agentId) || p.agentId) + ' ' : '') + p.record.edit[field] / 100 + '%');
      if(manager&&field==='cashBps'&&row.parts?.length){
        if(row.parts.some(p=>p.agentId==='club'&&p.record?.edit?.cashBps==null))notes.push(tr('100% · Club'));
        if(row.rake===null)notes.push(tr('Poker rake source incomplete'));
        else if(row.rake!==row.cashRake)notes.push(tr('Recorded cash rake')+' '+summaryMoney(row.rake));
      }
      return notes.join(' · ');
    }
    const hasCustomRate = field => rows.some(row => row.parts?.some(p => p.record?.edit?.[field] != null));
    return /*#__PURE__*/React.createElement("section", {
      id: "cc-player-summary",
      className: "cc-summary",
      "aria-labelledby": "cc-summary-heading"
    }, data.canConfigureTournamentEntryShare && /*#__PURE__*/React.createElement(TournamentAgreement, {
      clubId: clubId,
      call: call
    }), data.role === 'owner' && /*#__PURE__*/React.createElement("label", {
      className: "cc-summary-filter"
    }, PSLanguage.text("Filter by agent"), /*#__PURE__*/React.createElement("select", {
      value: agent,
      disabled:savingBulk,
      onChange: e => {
        if(savingBulk)return;setEditing(null);setSelection(new Set());setConfirm(false);
        setAgent(e.target.value);
      }
    }, /*#__PURE__*/React.createElement("option", {
      value: ""
    }, PSLanguage.text("Entire club")), [...agents].sort((a, b) => a[1].localeCompare(b[1], 'en')).map(([id, name]) => /*#__PURE__*/React.createElement("option", {
      key: id,
      value: id
    }, name)), agent && !agents.has(agent) && /*#__PURE__*/React.createElement("option", {
      value: agent
    }, PSLanguage.text("Selected agent")))), /*#__PURE__*/React.createElement("div", {
      className: "cc-paper"
    }, /*#__PURE__*/React.createElement("header", null, /*#__PURE__*/React.createElement("h2", {
      id: "cc-summary-heading"
    }, PSLanguage.text("Player settlement")), /*#__PURE__*/React.createElement("span", {
      dir: "ltr"
    }, summaryDates(start, end))),
    manager&&!canBulk&&h('div',{style:controls,role:preferences?.error?'alert':'status'},tr(preferences?.error?'Report exclusions could not be loaded':'Loading report exclusions…'),preferences?.error&&h('button',{type:'button',style:btn,onClick:()=>setPrefRetry(n=>n+1)},tr('Retry'))),
    canBulk&&h('div',{className:'cc-bulk-actions',style:controls},
      h('button',{type:'button',style:btn,disabled:savingBulk||!selectable.length,onClick:()=>{setSelection(new Set(selectable.map(r=>r.id)));setConfirm(false);}},tr('Select all visible')),
      h('button',{type:'button',style:btn,disabled:savingBulk||!selectedRows.length,onClick:()=>{setSelection(new Set());setConfirm(false);}},tr('Clear selection')),
      h('span',null,selectedRows.length,' ',tr('selected')),
      h('button',{type:'button',style:btn,disabled:savingBulk||!chosenParts.length||chosenParts.length>1000,onClick:()=>setConfirm(true)},tr('Exclude selected')),
      confirm&&h('div',{role:'group',style:{width:'100%'}},
        h('p',null,tr('Remove selected players from this period’s report and report totals only. Balances and history stay unchanged.')),
        h('button',{type:'button',style:btn,disabled:savingBulk,onClick:()=>saveBulk(chosenParts,true)},tr(savingBulk?'Saving…':'Confirm exclusion')),
        h('button',{type:'button',style:btn,disabled:savingBulk,onClick:()=>{setConfirm(false);setBulkError(false);}},tr('Cancel'))),
      bulkError&&h('p',{role:'alert',style:{width:'100%'}},tr('Report exclusions could not be saved'))),
    /*#__PURE__*/React.createElement("div", {
      className: "cc-summary-scroll",
      tabIndex: "0",
      role: "region",
      "aria-labelledby": "cc-summary-heading"
    }, /*#__PURE__*/React.createElement("table", null, /*#__PURE__*/React.createElement("thead", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
      scope: "col"
    }, PSLanguage.text("Player")), split && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("th", {
      scope: "col"
    }, PSLanguage.text("Cash")), /*#__PURE__*/React.createElement("th", {
      scope: "col"
    }, PSLanguage.text("Cash rake"), cashRate !== null && /*#__PURE__*/React.createElement("small", null, " (", hasCustomRate('cashBps') ? (PSLanguage.text("default")+" ") : '', cashRate, "%)")), /*#__PURE__*/React.createElement("th", {
      scope: "col"
    }, PSLanguage.text("Tournament")), /*#__PURE__*/React.createElement("th", {
      scope: "col"
    }, PSLanguage.text("Tournament rake"), /*#__PURE__*/React.createElement("small", null, " (", hasCustomRate('tournamentBps') ? (PSLanguage.text("default")+" ") : '', split.percent, "%)"))), /*#__PURE__*/React.createElement("th", {
      scope: "col"
    }, PSLanguage.text("Total result")), /*#__PURE__*/React.createElement("th", {
      scope: "col"
    }, PSLanguage.text("Total rake"), !split && cashRate !== null && /*#__PURE__*/React.createElement("small", null, " (", hasCustomRate('cashBps') ? (PSLanguage.text("default")+" ") : '', cashRate, "%)")))), /*#__PURE__*/React.createElement("tbody", null, rows.map(row => {
      const due = Object.hasOwn(row, 'closing') ? row.closing : row.result;
      return /*#__PURE__*/React.createElement("tr", {
        key: row.id
      }, /*#__PURE__*/React.createElement("th", {
        scope: "row"
      }, canBulk&&row.parts?.length>0&&h('input',{type:'checkbox',style:{width:18,height:18,verticalAlign:'middle',marginInlineEnd:6,accentColor:'#245e59'},checked:selection.has(row.id),disabled:savingBulk||confirm,'aria-label':tr('Select')+' '+row.name+' '+tr('for exclusion'),onChange:e=>toggleRow(row.id,e.target.checked)}), /*#__PURE__*/React.createElement("bdi", null, row.name), info?.canEdit && row.parts && /*#__PURE__*/React.createElement("button", {
        type: "button",
        className: "cc-row-more",
        "aria-label": (PSLanguage.text("Edit settlement for")+" ") + row.name,
        "aria-haspopup": "dialog",
        onClick: () => setEditing(row.parts)
      }, "\u22EF"), row.parts?.some(p => p.record?.edit) && /*#__PURE__*/React.createElement("small", {
        className: "cc-edited"
      }, PSLanguage.text("Edited"))), split && /*#__PURE__*/React.createElement(React.Fragment, null, money(row.tournamentNet === null ? null : addCents(row.originalResult ?? (row.adjustment ? 0 : null), -row.tournamentNet)), money(row.cashRake, rateNote(row, 'cashBps')), money(row.tournamentNet), money(row.tournamentRake, rateNote(row, 'tournamentBps'))), /*#__PURE__*/React.createElement("td", {
        className: "cc-result"
      }, /*#__PURE__*/React.createElement("bdi", {
        dir: "ltr"
      }, summaryMoney(row.result)), row.discount > 0 && /*#__PURE__*/React.createElement("small", null, PSLanguage.text("Discount +"), summaryMoney(row.discount)), !row.adjustment && /*#__PURE__*/React.createElement("small", null, direction(due), due !== null && due !== row.result && /*#__PURE__*/React.createElement(React.Fragment, null, " ", /*#__PURE__*/React.createElement("bdi", {
        dir: "ltr"
      }, summaryMoney(Math.abs(due)))))), money(addCents(row.cashRake, row.tournamentRake), !split && rateNote(row, 'cashBps')));
    })), hasActivity && /*#__PURE__*/React.createElement("tfoot", null, /*#__PURE__*/React.createElement("tr", null, /*#__PURE__*/React.createElement("th", {
      scope: "row",
      colSpan: split ? 5 : 1
    }, PSLanguage.text("Total")), money(net), money(rake))))), hasActivity && /*#__PURE__*/React.createElement("div", {
      className: "cc-settlement-total",
      "aria-label": PSLanguage.text("Settlement total")
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("strong", null, PSLanguage.text("Total result + total rake")), /*#__PURE__*/React.createElement("span", {
      dir: "ltr"
    }, summaryMoney(net), " + ", summaryMoney(rake))), /*#__PURE__*/React.createElement("bdi", {
      dir: "ltr"
    }, summaryMoney(total))), h(CarryoverReport,{data,clubId,call,rows,excluded,selected,net,ready:canBulk&&Number.isSafeInteger(net)}), canBulk&&excluded.some(p=>p.reportExcluded)&&h('details',{className:'cc-excluded'},h('summary',null,tr('Excluded rows'),' (',excluded.filter(p=>p.reportExcluded).length,')'),excluded.filter(p=>p.reportExcluded).map(p=>h('button',{type:'button',key:editKey(p.agentId,p.id),disabled:savingBulk,onClick:()=>saveBulk([p],false)},p.name,' · ',agents.get(p.agentId)||p.agentId,' · ',tr('Restore to report')))), info?.canEdit && excluded.length > 0 && /*#__PURE__*/React.createElement("details", {
      className: "cc-excluded"
    }, /*#__PURE__*/React.createElement("summary", null, PSLanguage.text("Excluded players ("), excluded.length, ")"), excluded.map(p => /*#__PURE__*/React.createElement("button", {
      type: "button",
      key: editKey(p.agentId, p.id),
      onClick: () => setEditing([p])
    }, /*#__PURE__*/React.createElement("bdi", null, p.name), " \xB7 ", agents.get(p.agentId) || p.agentId, (" "+PSLanguage.text("· Review"))))), editing && /*#__PURE__*/React.createElement(RowEditor, {
      parts: editing,
      agents: agents,
      split: split,
      save: saveRow,
      onClose: () => setEditing(null)
    }), frozen && cashTotal !== 0 && /*#__PURE__*/React.createElement("p", null, PSLanguage.text("Recorded rake is allocated in proportion to each player’s recorded rake.")), !hasActivity && /*#__PURE__*/React.createElement("p", {
      role: "status"
    }, PSLanguage.text("No activity for this period and selection.")), cashTotal === null && needsTerms && !current && /*#__PURE__*/React.createElement("p", {
      role: "status"
    }, PSLanguage.text("Loading agent agreements…")), cashTotal === null && current?.error && /*#__PURE__*/React.createElement("p", {
      role: "alert"
    }, (PSLanguage.text("Could not load agent agreements.")+" "), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => setRetry(n => n + 1)
    }, PSLanguage.text("Retry"))), split && tournamentRake === null && /*#__PURE__*/React.createElement("p", {
      role: "alert"
    }, PSLanguage.text("A paid tournament entry could not be verified. The settlement total is pending.")), total === null && tournamentRake !== null && !(cashTotal === null && needsTerms && (!current || current.error)) && /*#__PURE__*/React.createElement("p", {
      role: "status"
    }, PSLanguage.text("A required amount or agent agreement is unavailable for this period."))));
  }
  function readFilters(key) {
    const defaults = {
      cycle: '',
      range: null,
      from: '',
      to: '',
      agent: '',
      selection: 'Players',
      query: '',
      page: 0
    };
    try {
      const saved = JSON.parse(global.localStorage.getItem(key));
      if (!saved || typeof saved !== 'object') return defaults;
      const restored = {
        ...defaults
      };
      for (const k of ['cycle', 'agent', 'selection', 'query']) if (typeof saved[k] === 'string') restored[k] = saved[k];
      for (const k of ['from', 'to']) if (clubDayStart(saved[k]) != null) restored[k] = saved[k];
      if (Number.isSafeInteger(saved.page) && saved.page >= 0) restored.page = saved.page;
      const range = saved.range;
      if (range && Number.isSafeInteger(range.fromAt) && Number.isSafeInteger(range.toAt) && range.fromAt >= 0 && range.fromAt < range.toAt && range.toAt <= 8640000000000000) {
        restored.range = {
          fromAt: range.fromAt,
          toAt: range.toAt
        };
        restored.cycle = '';
      }
      return restored;
    } catch {
      return defaults;
    }
  }
  function Office(props) {
    const identity = JSON.stringify([props.clubId, props.user.uid, props.user.role]);
    return /*#__PURE__*/React.createElement(ScopedOffice, _extends({
      key: identity,
      storageKey: 'pocketseven:report-filters:' + identity
    }, props));
  }
  function ScopedOffice({
    user,
    clubId,
    clubName,
    call,
    onBack,
    initialSummary = false,
    storageKey
  }) {
    const [filters, setFilters] = useState(() => readFilters(storageKey));
    const changeFilters = patch => setFilters(previous => ({
      ...previous,
      ...patch
    }));
    const {
      agent,
      cycle,
      range
    } = filters;
    const setAgent = agent => changeFilters({
        agent
      }),
      setCycle = cycle => changeFilters({
        cycle,
        range: null,
        page: 0
      });
    useEffect(() => {
      try {
        global.localStorage.setItem(storageKey, JSON.stringify(filters));
      } catch {}
    }, [storageKey, filters]);
    const [summary, setSummary] = useState(initialSummary),
      [attempt, setAttempt] = useState(0),
      [state, setState] = useState(null);
    const scope = JSON.stringify([clubId, user.uid, user.role, cycle, range, attempt, summary]);
    const fresh = state?.scope === scope ? state : null;
    useEffect(() => {
      let alive = true,
        pending = false;
      const load = async () => {
        if (pending) return;
        pending = true;
        try {
          const request = call('pkSettlementReport', {
            clubId,
            ...(summary ? {
              entryBreakdown: true
            } : {}),
            ...(range || (cycle ? {
              cycleId: cycle
            } : {}))
          });
          const d = await request;
          if (!alive) return;
          if (!['owner', 'agent'].includes(d.role)) {
            setState({
              scope,
              error: 'Club manager or agent access is required.'
            });
          } else if (range && (d.dateRange?.fromAt !== range.fromAt || d.dateRange?.toAt !== range.toAt || !d.readOnly)) {
            setState({
              scope,
              error: 'The selected period could not be verified.'
            });
          } else if (cycle && d.cycle?.id !== cycle) {
            setState({
              scope,
              error: 'The selected cycle could not be verified.'
            });
          } else {
            setState({
              scope,
              data: d
            });
          }
        } catch (e) {
          if (!alive) return;
          const code = String(e?.code || '').split('/').pop();
          const error = code === 'permission-denied' ? 'Club manager or agent access is required.' : code === 'unauthenticated' ? 'Sign in to view this club report.' : 'Unable to load this club report. Please try again.';
          const temporary = ['timeout', 'unavailable', 'deadline-exceeded', 'network-request-failed'].includes(code);
          setState(previous => temporary && previous?.scope === scope && previous.data ? {
            ...previous,
            refreshFailed: true
          } : {
            scope,
            error
          });
        } finally {
          pending = false;
        }
      };
      const wake = () => {
        if (!document.hidden) load();
      };
      load();

      global.addEventListener('pk-club-changed', wake);
      document.addEventListener('visibilitychange', wake);
      return () => {
        alive = false;

        global.removeEventListener('pk-club-changed', wake);
        document.removeEventListener('visibilitychange', wake);
      };
    }, [scope, call]);
    const d = fresh?.data,
      reset = () => changeFilters({
        cycle: '',
        range: null,
        from: '',
        to: '',
        page: 0
      });
    return /*#__PURE__*/React.createElement("main", {
      className: "cc-office settlement-app",
      dir: "ltr"
    }, /*#__PURE__*/React.createElement("header", {
      className: "cc-head"
    }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("p", null, "POCKETSEVEN \xB7 ", clubName || clubId), /*#__PURE__*/React.createElement("h1", null, summary ? PSLanguage.text("Summary") : 'CLUBCULATION'), d && !summary && /*#__PURE__*/React.createElement("p", null, d.role === 'agent' ? PSLanguage.text("Agent reports") : PSLanguage.text("Club management reports"))), /*#__PURE__*/React.createElement("div", {
      className: "cc-tools"
    }, d && /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: () => setSummary(!summary)
    }, summary ? PSLanguage.text("Detailed reports") : PSLanguage.text("Summary")), /*#__PURE__*/React.createElement("button", {
      type: "button",
      onClick: onBack
    }, PSLanguage.text("Back to management")))), fresh?.error ? /*#__PURE__*/React.createElement("div", {
      className: "cc-panel",
      role: "alert"
    }, fresh.error, " ", /*#__PURE__*/React.createElement("button", {
      onClick: () => setAttempt(n => n + 1)
    }, PSLanguage.text("Retry"))) : !d ? /*#__PURE__*/React.createElement("p", {
      role: "status"
    }, PSLanguage.text("Loading your club report…")) : /*#__PURE__*/React.createElement(React.Fragment, null, fresh?.refreshFailed && /*#__PURE__*/React.createElement("p", {
      role: "status"
    }, PSLanguage.text("Showing the last loaded report. Refresh is pending.")), /*#__PURE__*/React.createElement("div", {
      className: "cc-period"
    }, React.createElement("button",{type:"button",onClick:()=>setAttempt(n=>n+1)},PSLanguage.text("Refresh report")), !range && d.cycles?.length > 0 && /*#__PURE__*/React.createElement(CyclePicker, {
      data: d,
      cycleId: cycle,
      setCycleId: setCycle
    }), /*#__PURE__*/React.createElement(ReportDates, {
      data: d,
      range: range,
      filters: filters,
      changeFilters: changeFilters,
      onRange: range => changeFilters({
        range,
        cycle: '',
        page: 0
      }),
      onCurrent: reset,
      busy: false
    })), d.needsPeriodStart || !d.legacy && !d.active ? /*#__PURE__*/React.createElement("p", {
      role: "status"
    }, PSLanguage.text("A confirmed reporting period is required. Select a previous cycle or date range.")) : summary ? /*#__PURE__*/React.createElement(PlayerSummary, {
      key: JSON.stringify([clubId, user.uid, d.role, d.cycle.id, d.cycle.startAt, d.dateRange?.fromAt, d.dateRange?.toAt]),
      call: call,
      clubId: clubId,
      data: d,
      userId: user.uid,
      agent: agent,
      setAgent: setAgent
    }) : /*#__PURE__*/React.createElement(ReportView, {
      data: d,
      clubId: clubId,
      clubName: clubName || clubId,
      userId: user.uid,
      filters: filters,
      changeFilters: changeFilters
    })), (!d || fresh?.error) && (cycle || range) && /*#__PURE__*/React.createElement("button", {
      onClick: reset
    }, PSLanguage.text("Back to current cycle")));
  }
  // Opening balances are deliberately separate from all game and wallet operations.
  function carryoverCents(input) {
    const s=String(input).trim();
    if(!/^[+-]?\d+(?:[.,]\d{1,2})?$/.test(s))return null;
    const neg=s[0]==='-',parts=s.replace(/^[+-]/,'').replace(',','.').split('.');
    const amount=(Number(parts[0])*100+Number((parts[1]||'').padEnd(2,'0')))*(neg?-1:1);
    return Number.isSafeInteger(amount)&&Math.abs(amount)<=1e12?amount:null;
  }
  function carryoverModel(records,rows,excluded,selected) {
    const visible=new Map(rows.map(r=>[r.id,r]));
    const omitted=new Set(excluded.map(p=>p.id||p.playerId));
    const result=[];
    for(const r of records){
      const entry=r.opening;
      if(!entry||selected&&entry.agentId!==selected||excluded.some(p=>(p.id||p.playerId)===r.playerId&&p.agentId===entry.agentId)||omitted.has(r.playerId)&&!visible.has(r.playerId))continue;
      const current=visible.has(r.playerId)?visible.get(r.playerId).result:0;
      result.push({id:r.playerId,name:visible.get(r.playerId)?.name||r.name,prior:entry.cents,current,total:addCents(current,entry.cents)});
    }
    return {rows:result,prior:result.reduce((n,r)=>addCents(n,r.prior),0)};
  }
  function CarryoverReport({data,clubId,call,rows,excluded,selected,net,ready=true}) {
    const h=React.createElement,tr=s=>global.PSLanguage?.text?global.PSLanguage.text(s):s;
    const period=data.dateRange?{kind:'range',fromAt:data.dateRange.fromAt,toAt:data.dateRange.toAt}:{kind:'cycle',cycleId:data.cycle.id,startAt:data.cycle.startAt};
    const scope=JSON.stringify([clubId,period]);
    const valid=data.role==='owner'&&period.cycleId!=='all'&&Number.isSafeInteger(period.fromAt??period.startAt)&&(ready);
    const [state,setState]=useState(null),[retry,setRetry]=useState(0),[player,setPlayer]=useState(''),[mode,setMode]=useState('next'),[amount,setAmount]=useState(''),[confirm,setConfirm]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
    const activeScope=React.useRef(scope),lock=React.useRef(false);activeScope.current=scope;
    useEffect(()=>{
      if(!valid)return;
      let live=true;setState(null);setConfirm(false);setAmount('');setPlayer('');setMessage('');
      call('pkSettlementTerms',{clubId,action:'listCarryovers542',period}).then(a=>{
        if(!a?.ok||!Array.isArray(a.rows)||!Array.isArray(a.roster)||!Number.isSafeInteger(a.start))throw Error('Invalid opening balances');
        if(live){setState({...a,scope});setMode(a.end===null?'opening':'next');}
      }).catch(()=>{if(live)setState({scope,error:true})});
      return()=>{live=false};
    },[valid,scope,call,retry]);
    useEffect(()=>{setConfirm(false);setPlayer('');setAmount('');},[selected]);
    if(data.role!=='owner')return null;
    if(period.cycleId==='all')return h('p',null,tr('Opening balances are available for a single cycle or date range.'));
    const current=state?.scope===scope?state:null;
    const btn={type:'button',className:'cc-row-more',style:{width:'auto',height:'auto',padding:'8px 10px',margin:0,minHeight:40}};
    const date=at=>new Date(at).toLocaleDateString('en-GB',{timeZone:'Asia/Jerusalem'});
    if(!valid)return h('p',{role:'status'},tr('Opening balances require a confirmed, complete report.'));
    if(!current||current.error)return h('div',{role:current?.error?'alert':'status'},tr(current?.error?'Could not load opening balances. Totals exclude opening balances.':'Loading opening balances…'),current?.error&&h('button',{...btn,onClick:()=>setRetry(n=>n+1)},tr('Retry')));
    const model=carryoverModel(current.rows,rows,excluded,selected);
    const roster=new Map(current.roster.map(m=>[m.playerId,m]));
    for(const r of current.rows)if(!roster.has(r.playerId))roster.set(r.playerId,{playerId:r.playerId,name:r.name,agentId:r.opening?.agentId||r.next?.agentId||'club'});
    const people=[...roster.values()].filter(m=>!selected||m.agentId===selected).sort((a,b)=>a.name.localeCompare(b.name));
    const saved=current.rows.find(r=>r.playerId===player);
    const existing=mode==='next'?saved?.next:saved?.opening;
    const parsed=carryoverCents(amount);
    const targetDate=mode==='next'?current.end:current.start;
    function choose(id,nextMode){
      setPlayer(id);setMode(nextMode);setConfirm(false);setMessage('');
      const r=current.rows.find(r=>r.playerId===id),v=nextMode==='next'?r?.next:r?.opening;
      setAmount(v?String(v.cents/100):'');
    }
    async function save(){
      if(!confirm||lock.current||parsed===null||!player||targetDate===null)return;
      lock.current=true;setBusy(true);setMessage('');
      try{
        const reply=await call('pkSettlementTerms',{clubId,action:'saveCarryover542',period,playerId:player,mode,amountCents:parsed,revision:saved?.revision||0});
        if(!reply?.ok||reply.row?.playerId!==player||!Number.isSafeInteger(reply.row.revision))throw Error('Invalid response');
        if(activeScope.current===scope){setState(s=>s?.scope===scope?{...s,rows:[...s.rows.filter(r=>r.playerId!==player),reply.row]}:s);setConfirm(false);setMessage(tr('Opening balance saved. Game chips unchanged.'));}
      }catch(e){if(activeScope.current===scope){setConfirm(false);setMessage(tr('Could not save opening balance. Reload this report and try again.'));}}
      finally{lock.current=false;setBusy(false)}
    }
    const money=n=>h('bdi',{dir:'ltr'},summaryMoney(n));
    return h('section',{'aria-label':tr('Opening balances'),className:'cc-carryovers',style:{padding:'12px 0',borderTop:'1px solid #c8d8d6'}},
      h('h3',null,tr('Opening balances')),
      h('p',null,tr('Accounting only. These amounts never change game chips.')),
      h('div',{style:{display:'flex',gap:8,flexWrap:'wrap',alignItems:'end'}},
        h('label',null,tr('Player'),h('select',{'aria-label':tr('Player'),value:player,disabled:busy,onChange:e=>choose(e.target.value,mode)},h('option',{value:''},tr('Choose player')),people.map(m=>h('option',{key:m.playerId,value:m.playerId},m.name)))),
        h('label',null,tr('Effective period'),h('select',{'aria-label':tr('Effective period'),value:mode,disabled:busy,onChange:e=>choose(player,e.target.value)},current.end!==null&&h('option',{value:'next'},tr('Carry to next period')+' · '+date(current.end)),h('option',{value:'opening'},tr('Opening balance for selected period')+' · '+date(current.start)))),
        h('label',null,tr('Signed amount'),h('input',{'aria-label':tr('Signed amount'),value:amount,disabled:busy,inputMode:'decimal',placeholder:'-500 / +200',onChange:e=>{setAmount(e.target.value);setConfirm(false);},style:{width:120}})),
        h('button',{...btn,disabled:busy||!player||parsed===null||targetDate===null,onClick:()=>setConfirm(true)},tr('Review opening balance'))),
      current.end===null&&h('small',null,tr('To carry an amount forward without closing the current cycle, select a date range.')),
      confirm&&h('div',{role:'group'},h('p',null,people.find(m=>m.playerId===player)?.name,' · ',date(targetDate),' · ',existing?money(existing.cents):'—',' → ',money(parsed),' · ',tr('This replaces the opening balance; it does not add chips.')),
        h('button',{...btn,disabled:busy,onClick:save},tr(busy?'Saving…':'Confirm opening balance')),
        h('button',{...btn,disabled:busy,onClick:()=>setConfirm(false)},tr('Cancel'))),
      message&&h('p',{role:'status'},message),
      model.rows.length>0&&h('div',{className:'cc-summary-scroll',tabIndex:0},h('table',{'aria-label':tr('Opening balance breakdown')},
        h('thead',null,h('tr',null,...['Player','Opening balance','Current result','Result including opening balance'].map(t=>h('th',{key:t,scope:'col'},tr(t))))),
        h('tbody',null,model.rows.map(r=>h('tr',{key:r.id},h('th',{scope:'row'},r.name),h('td',null,money(r.prior)),h('td',null,money(r.current)),h('td',null,money(r.total))))))),
      h('div',{className:'cc-settlement-total'},h('div',null,h('strong',null,tr('Total result including opening balances')),h('span',null,money(net),' + ',money(model.prior))),money(addCents(net,model.prior))),
      current.rows.some(r=>r.next&&(!selected||r.next.agentId===selected))&&h('details',null,h('summary',null,tr('Saved for next period')),current.rows.filter(r=>r.next&&(!selected||r.next.agentId===selected)).map(r=>h('p',{key:r.playerId},r.name,' · ',money(r.next.cents),' · ',date(r.next.effectiveAt))))
    );
  }

  global.PokerClubculation = {
    Office
  };
})(window);
