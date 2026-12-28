const assert=require('node:assert/strict'),fs=require('fs');
const html=fs.readFileSync(process.argv[2]||'pocketseven-parity/candidate/index.html','utf8');
const start=html.indexOf('function PSSeatControls('),end=html.indexOf('\nfunction BotBuyInDialog(',start);
let saved=false,failReadback=false,stars=0,pauses=[],hooks=[],i=0,effect,scope='authorized';
const React={Fragment:'fragment',createElement:(type,props,...children)=>({type,props,children}),useState:v=>{const n=i++;if(!(n in hooks))hooks[n]=v;return [hooks[n],val=>hooks[n]=val]},useRef:v=>{const n=i++;return hooks[n]??(hooks[n]={current:v})},useEffect:fn=>effect=fn};
const props={user:{uid:'owner'},tableId:'table',settings:{baseGameType:'NLH'},seat:{isBot:true,uid:'bot',name:'Old Nick 42',fundingUid:'owner',seatIndex:2,seatStartedAt:123},disabled:false,showToast:()=>{}};
const f=new Function('React','CLUB_ID','psCharacterGame','psCharacterScope','PSLanguage','pokerCommand',html.slice(start,end)+'\nreturn PSSeatControls;')(React,'club',()=> 'NLH',()=>scope,{text:s=>s},async(_,d)=>{
 if(d.op==='seat-pause-capability')return {seatPauseVersion:1};
 if(d.op==='bot-sitout'){pauses.push(d);return {ok:true}}
 if(d.action==='read')return {ok:true,game:'NLH',favorites:saved?[{name:props.seat.name}]:[]};
 if(d.action==='star'){stars++;if(!failReadback)saved=true;return {starred:true,name:props.seat.name}}
 throw Error('unexpected');
});
const render=()=>{i=0;return f(props)},flush=()=>new Promise(r=>setImmediate(r)),mount=async()=>{hooks=[];render();const cleanup=effect();await flush();return cleanup};
const btn=n=>render().children[n];
(async()=>{let clean=await mount();assert.equal(btn(0).children[0],'Sit out');assert.equal(btn(1).children[0],'☆ Save to favorites');failReadback=true;await btn(1).props.onClick();assert.equal(btn(1).children[0],'☆ Retry');failReadback=false;await btn(1).props.onClick();assert.equal(btn(1).children[0],'★ Saved to favorites');assert(btn(1).props.disabled);clean();clean=await mount();assert.equal(btn(1).children[0],'★ Saved to favorites');assert.equal(stars,2);await btn(0).props.onClick();assert.equal(pauses[0].enabled,true);props.seat.sitOut=true;assert.equal(btn(0).children[0],'Back in');await btn(0).props.onClick();assert.equal(pauses[1].enabled,false);assert.equal(pauses[1].seatStartedAt,123);scope='';assert.equal(render(),null);clean();console.log('PASS exact PocketSeven card favorite readback, reopen, retry, sit out/back in and role validation');})().catch(e=>{console.error(e);process.exit(1)})
