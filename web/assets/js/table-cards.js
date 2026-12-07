(() => {
 const stylesheet = document.createElement('link');
 stylesheet.rel = 'stylesheet';
 stylesheet.href = new URL('../css/table-cards.css?v=deck24',import.meta.url).href;
 document.head.append(stylesheet);
 const seats = document.querySelector('#seats');
 const wagers = document.querySelector('#felt-wagers');
 const stage = seats.closest('.table-stage');

 function spreadHands() {
  for (const hand of seats.querySelectorAll('.live-hand')) {
   const seat = hand.closest('.live-seat');
   hand.style.setProperty('--seat-x', parseFloat(seat.style.left) + 'cqw');
   const cards = Array.from(hand.children);
   cards.forEach((card, index) => {
    const offset = index - (cards.length - 1) / 2;
    const tilt = offset * Math.min(11, 26 / Math.max(1, cards.length - 1));
    card.style.setProperty('--fan-tilt', tilt + 'deg');
    card.style.setProperty('--fan-drop', Math.abs(tilt) * .42 + '%');
   });
  }
 }

 function keepChipsClear() {
  if (!wagers.childElementCount) return;
  const bounds = stage.getBoundingClientRect();
  const occupied = Array.from(stage.querySelectorAll('.live-seat,.live-hand > *,.pot,#board .card-face,#extra-boards .card-face'), tile => tile.getBoundingClientRect());
  const overlaps = (x,y,w,h) => occupied.some(r => x < r.right+2 && x+w > r.left-2 && y < r.bottom+2 && y+h > r.top-2);
  for (const badge of wagers.children) {
   const box = badge.getBoundingClientRect();
   if (overlaps(box.x,box.y,box.width,box.height)) {
    let found = false;
    for (let distance = 8; distance <= Math.max(bounds.width,bounds.height) && !found; distance += 8) {
     for (let i = 0; i < 16; i++) {
      const angle = 2 * Math.PI * i / 16;
      const x = box.x + distance * Math.cos(angle), y = box.y + distance * Math.sin(angle);
      if (x < bounds.x+2 || y < bounds.y+2 || x+box.width > bounds.right-2 || y+box.height > bounds.bottom-2 || overlaps(x,y,box.width,box.height)) continue;
      badge.style.left = (x - bounds.x) + 'px';
      badge.style.top = (y - bounds.y) + 'px';
      found = true;
      break;
     }
    }
   }
   occupied.push(badge.getBoundingClientRect());
  }
 }

 const observer = new MutationObserver(() => {spreadHands(); keepChipsClear();});
 observer.observe(seats,{childList:true});
 observer.observe(wagers,{childList:true});
 stylesheet.addEventListener('load', keepChipsClear, {once:true});
 spreadHands();
 keepChipsClear();
})();
