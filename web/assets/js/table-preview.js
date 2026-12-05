const cards = ['As','Ks','4d','8c','3h','6d','2s','7s','Jd','5s','9h','Qd','Qh','Jc','10c','8h','4c'];
const sizes = {NLH:2, PLO:4, PLO5:5, PLO6:6, PINE:2};
const labels = {s:'spades',d:'diamonds',h:'hearts',c:'clubs'};
const streets = ['Flop','Turn','River','Showdown'];
const captions = ['Three community cards are on the table.', 'The fourth community card is dealt.', 'The fifth and final community card is dealt.', 'Your ace-high flush wins this sample hand.'];
const board = ['2s','7s','Jd','5s','9h'];
const model = new URL(location.href);
const select = document.querySelector('#game');
const next = document.querySelector('#next');
let stage = 0;
if (Object.hasOwn(sizes,model.searchParams.get('game'))) select.value = model.searchParams.get('game');
function face(code) {
  const element = document.createElement('span');
  const i = cards.indexOf(code);
  element.className = 'playing-card';
  element.setAttribute('role','img');
  element.setAttribute('aria-label',code.slice(0,-1)+' of '+labels[code.slice(-1)]);
  element.style.backgroundPosition = (100*i/(cards.length-1))+'% center';
  return element;
}
function back() {
  const element=document.createElement('span');
  element.className='back-card';
  element.setAttribute('aria-label','Face-down card');
  return element;
}
const stageButtons = streets.map((name,index) => {
  const button=document.createElement('button');
  button.textContent=name;
  button.onclick=()=>{stage=index; render();};
  document.querySelector('.street-nav').append(button);
  return button;
});
function render() {
  const count=sizes[select.value];
  document.querySelector('#hero-hand').replaceChildren(...cards.slice(0,count).map(face));
  document.querySelector('#board').replaceChildren(...board.slice(0,Math.min(5,stage+3)).map(face));
  document.querySelector('#rival-hand').replaceChildren(...(stage===3 ? cards.slice(11,11+count).map(face) : Array.from({length:count},back)));
  document.querySelector('#street-caption').textContent=captions[stage]+(stage===0 && select.value==='PINE'?' Both players have discarded one card.':'');
  stageButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===stage)));
  next.textContent=['Deal the turn','Deal the river','Show result','Replay hand'][stage];
}
select.onchange=()=>{stage=0;model.searchParams.set('game',select.value);history.replaceState(null,'',model);render();};
next.onclick=()=>{stage=(stage+1)%streets.length;render();};
render();
