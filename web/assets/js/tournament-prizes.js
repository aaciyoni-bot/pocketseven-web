/* Tournament prize editor and public schedule. Settlement remains server-authoritative. */
(function () {
  'use strict';
  const h=React.createElement;
  const defaultCurrencies=['ILS','USD','EUR','GBP','CAD','AUD','JPY','KWD','CHF'];
  const currencyCodes=typeof Intl.supportedValuesOf==='function'?Intl.supportedValuesOf('currency'):defaultCurrencies;
  const number=n=>new Intl.NumberFormat('en-US',{maximumFractionDigits:2}).format(Number(n)||0);
  const field=(label,element)=>h('label',{className:'prize-field'},h('span',null,label),element);
  const button=(text,onClick,props={})=>h('button',{type:'button',onClick,...props},text);
  const error=message=>{throw new Error(message);};
  function minorDigits(currency) {
    return new Intl.NumberFormat('en-US',{style:'currency',currency}).resolvedOptions().maximumFractionDigits;
  }
  function parseUnits(value,digits) {
    const raw=String(value??'').trim();
    if(!/^\d+(\.\d+)?$/.test(raw))return NaN;
    const [whole,fraction='']=raw.split('.');
    if(fraction.length>digits)return NaN;
    const units=Number(whole+fraction.padEnd(digits,'0'));
    return Number.isSafeInteger(units)?units:NaN;
  }
  function describeAward(award) {
    if(!award?.label)return '';
    if(!Number.isSafeInteger(award.valueMinor)||!award.currency)return award.label;
    const amount=award.valueMinor/10**minorDigits(award.currency);
    return award.label+' · Declared value '+new Intl.NumberFormat('en-US',{style:'currency',currency:award.currency,currencyDisplay:'code'}).format(amount);
  }
  function fromSchedule(schedule) {
    return {cash:schedule.cash.map(r=>({rank:String(r.rank),percent:String(r.bps/100)})),
      external:schedule.external.map(r=>({rank:String(r.rank),label:r.label,currency:r.currency||'ILS',
        amount:r.valueMinor==null?'':String(r.valueMinor/10**minorDigits(r.currency))}))};
  }
  function initialDraft(value) {
    const payout=Array.isArray(value.payouts)&&value.payouts.length?value.payouts:[35,30,20,15];
    return {cash:payout.map((v,i)=>({rank:String(i+1),percent:String(v)})).filter(r=>Number(r.percent)>0),external:[]};
  }
  function draftOf(value) {
    if(value.prizeScheduleDraft!==undefined)return value.prizeScheduleDraft;
    return value.prizeSchedule?.version===1?fromSchedule(value.prizeSchedule):null;
  }
  function validate(value) {
    const draft=draftOf(value);if(!draft)return null;
    const max=Math.min(180,Number(value.maxPlayers)||180);
    function ranks(rows,name) {
      const set=new Set();
      for(const row of rows){
        const n=Number(row.rank);
        if(!Number.isInteger(n)||n<1||n>max)error('Choose a finishing place from 1 to '+max+' for every '+name+'.');
        if(set.has(n))error('Place '+n+' appears twice in the '+name+' list.');
        set.add(n);
      }
    }
    ranks(draft.cash,'pool share');ranks(draft.external,'external prize');
    const cash=draft.cash.map(r=>{
      const bps=parseUnits(r.percent,2);
      if(!(bps>0&&bps<=10000))error('Each pool share must be between 0.01% and 100%.');
      return {rank:Number(r.rank),bps};
    }).sort((a,b)=>a.rank-b.rank);
    if(!cash.length){
      if(!draft.external.length)error('Choose at least one chip or external prize.');
      const funded=Number(value.addedPrize)>0||Number(value.buyIn)>0||
        (value.reentry&&value.reentryToPrizePool!==false&&Number(value.reentryBuyIn)>0);
      if(funded||value.prizePoolMode==='fixed')error('Choose pool-paying places for a funded tournament. For external prizes only, choose entry funding with a zero buy-in and zero house contribution.');
    }
    if(cash.length&&cash.reduce((sum,r)=>sum+r.bps,0)!==10000)error('The pool shares must total 100%.');
    if(cash.length&&Number(value.minPlayers)>0&&cash[0].rank>Number(value.minPlayers))error('At least one pool prize must be reachable by the minimum field.');
    const external=draft.external.map(r=>{
      const label=String(r.label||'').trim();
      if(!label||Array.from(label).length>100||/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/.test(label))error('Name each external prize in 1 to 100 characters.');
      const entry={rank:Number(r.rank),label};
      if(String(r.amount??'').trim()!==''){
        if(!currencyCodes.includes(r.currency))error('Choose a valid currency for the external prize.');
        const amount=parseUnits(r.amount,minorDigits(r.currency));
        if(!Number.isSafeInteger(amount)||amount>1e12)error('Enter a valid declared value in '+r.currency+'.');
        entry.valueMinor=amount; entry.currency=r.currency;
      }
      return entry;
    }).sort((a,b)=>a.rank-b.rank);
    return {version:1,cash,external};
  }
  function createSettings(opts) {
    const {prizeScheduleDraft,prizeSchedule,...base}=opts;
    const schedule=validate(opts);
    return schedule?{...base,prizeSchedule:schedule}:base;
  }
  function editFields(value,original) {
    if(value.prizeScheduleDraft===undefined)return {};
    return {prizeSchedule:validate(value),expectedPrizeConfigRevision:Number(original.prizeConfigRevision??original.prizeConfigChanges?.length)||0};
  }
  function awardAt(t,rank) {return t?.prizeSchedule?.external?.find(r=>r.rank===Number(rank));}
  function cashByRank(t) {
    const schedule=t.prizeSchedule;
    const largest=Math.max(0,...schedule.cash.map(r=>r.rank),...schedule.external.map(r=>r.rank));
    const amounts=Array(largest).fill(0);
    if(t.status==='done'){
      for(const r of t.results||[])if(Number.isInteger(r.rank)&&r.rank>0&&r.rank<=largest)amounts[r.rank-1]=Number(r.prize)||0;
      return amounts;
    }
    const entrants=Object.values(t.players||{}).filter(p=>p&&!p.removed).length;
    const eligible=schedule.cash.filter(r=>t.status!=='running'||!entrants||r.rank<=entrants);
    const total=eligible.reduce((s,r)=>s+r.bps,0);
    if(!total)return amounts;
    const pool=Math.round((Number(t.prizePool)||0)*100);
    let remainder=pool;
    for(const row of eligible){const minor=Math.floor(pool*row.bps/total);amounts[row.rank-1]=minor/100;remainder-=minor;}
    amounts[eligible[0].rank-1]=Math.round((amounts[eligible[0].rank-1]*100+remainder))/100;
    return amounts;
  }
  function Editor({value,onChange}) {
    const d=draftOf(value),max=Math.min(180,Number(value.maxPlayers)||180);
    const update=next=>onChange({...value,prizeScheduleDraft:next});
    function nextPlace(list,avoid) {
      for(let i=1;i<=max;i++)if(!list.some(r=>Number(r.rank)===i)&&(!avoid||!avoid.some(r=>Number(r.rank)===i)))return i;
      return null;
    }
    function rowChange(kind,i,key,v) { update({...d,[kind]:d[kind].map((r,j)=>i===j?{...r,[key]:v}:r)}); }
    function input(kind,i,row,key,props={}) {return h('input',{type:'text',value:row[key]??'',onChange:e=>rowChange(kind,i,key,e.target.value),...props});}
    function rank(kind,row,i){return field(PSLanguage.text("Place"),input(kind,i,row,'rank',{type:'number',min:1,max,step:1,'aria-label':(kind==='cash'?'Pool':'External')+' place '+(i+1)}));}
    function remove(kind,i){return button('Remove',()=>update({...d,[kind]:d[kind].filter((_,j)=>i!==j)}),{className:'prize-remove','aria-label':'Remove '+(kind==='cash'?'pool share':'external prize')+' '+(i+1)});}
    const addCash=d&&nextPlace(d.cash), addExtra=d&&(nextPlace(d.external,d.cash)||nextPlace(d.external));
    return h('section',{className:'pt-prize-editor-box','aria-label':PSLanguage.text("Prize schedule")},
      h('label',{className:'prize-switch'},h('input',{type:'checkbox',checked:!!d,onChange:e=>update(e.target.checked?initialDraft(value):null)}),h('strong',null,PSLanguage.text("Customize prizes by finishing place"))),
      d&&h(React.Fragment,null,
        h('h4',null,PSLanguage.text("Prize pool shares")),h('p',null,PSLanguage.text("Assign 100% of the chip pool to the places you choose. For an external-only event, leave the chip pool and its list empty.")),
        d.cash.map((r,i)=>h('div',{key:i,className:'prize-pool-row'},rank('cash',r,i),field(PSLanguage.text("Share (%)"),input('cash',i,r,'percent',{inputMode:'decimal','aria-label':'Pool percentage '+(i+1)})),remove('cash',i))),
        h('div',{className:'prize-toolbar'},button('Add pool share',()=>update({...d,cash:[...d.cash,{rank:String(addCash),percent:''}]}),{disabled:!addCash}),h('output',null,(PSLanguage.text("Total")+" "),number(d.cash.reduce((s,r)=>s+(Number(r.percent)||0),0)),'%')),
        h('h4',null,PSLanguage.text("External prizes")),h('p',null,PSLanguage.text("The organizer delivers these awards. Their declared value is separate from the chip pool.")),
        d.external.map((r,i)=>h('div',{key:i,className:'prize-external-row'},rank('external',r,i),
          field(PSLanguage.text("Prize name"),input('external',i,r,'label',{maxLength:100,placeholder:'e.g. Smart TV','aria-label':'External prize name '+(i+1)})),
          field(PSLanguage.text("Declared value (optional)"),input('external',i,r,'amount',{inputMode:'decimal','aria-label':'External prize value '+(i+1)})),
          field(PSLanguage.text("Currency"),h('select',{'aria-label':(PSLanguage.text("External prize currency")+" ")+(i+1),value:r.currency,onChange:e=>rowChange('external',i,'currency',e.target.value)},currencyCodes.map(c=>h('option',{key:c,value:c},c)))),remove('external',i))),
        button('Add external prize',()=>update({...d,external:[...d.external,{rank:String(addExtra),label:'',amount:'',currency:'ILS'}]}),{disabled:!addExtra})
      ));
  }
  function Schedule({tournament:t}) {
    if(!t.prizeSchedule)return null;
    const plan=t.prizeSchedule, amounts=cashByRank(t), ranks=[...new Set([...plan.cash,...plan.external].map(r=>r.rank))].sort((a,b)=>a-b);
    const fieldSize=Object.values(t.players||{}).filter(p=>p&&!p.removed).length;
    const paid=t.prizeAsBonus?'bonus chips':'club chips';
    return h('section',{className:'pt-prize-schedule','aria-label':PSLanguage.text("Tournament prize schedule")},
      h('header',null,h('h4',null,PSLanguage.text("Prize schedule")),plan.cash.length>0&&h('span',null,number(t.prizePool),' ',paid)),
      h('ol',null,ranks.map(rank=>{
        const cash=plan.cash.find(r=>r.rank===rank),external=awardAt(t,rank),unreached=t.status==='running'&&fieldSize>0&&rank>fieldSize;
        return h('li',{key:rank,value:rank,'data-prize-rank':rank},h('span',{className:'prize-rank'},PSLanguage.text("Place {0}",rank)),
          h('span',{className:'prize-lines'},cash&&h('span',null,h('strong',null,unreached?PSLanguage.text("Outside the current field"):number(amounts[rank-1])+' '+paid),h('small',null,number(cash.bps/100)+PSLanguage.text("% of scheduled pool"))),
            external&&h('span',null,h('strong',null,external.label),h('small',null,[describeAward(external).slice(external.label.length).replace(/^ · /,''),unreached?'Outside the current field':''].filter(Boolean).join(' · ')||PSLanguage.text("External prize")))));
      })),plan.external.length>0&&h('p',null,PSLanguage.text("External prizes are delivered by the organizer.")),
      plan.cash.length>0&&h('p',null,PSLanguage.text("If fewer players finish, the full pool is divided among the eligible pool places.")));
  }
  window.TournamentPrizes={Editor,Schedule,draftOf,validate,createSettings,editFields,describeAward,awardAt,cashByRank};
})();
