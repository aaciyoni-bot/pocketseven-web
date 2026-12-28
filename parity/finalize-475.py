from pathlib import Path
import re,subprocess,json,hashlib
p=Path('candidate');old=(p/'index.html').read_text();s=old
def one(a,b):
 global s
 assert s.count(a)==1,(a[:80],s.count(a));s=s.replace(a,b,1)
# Keep actual/reported buy-in aligned with the prior exact stack; don't change
# a normal player's max or historical amounts. Applies equally to waitlist.
helper='''function psReturnBounds(s,t,uid,now=Date.now()) {
 const baseMin=buyInMin(s),baseMax=buyInMax(s),last=t?.leftStacks?.[uid];
 const active=!s.spinMode&&last&&Number.isFinite(last.amount)&&last.amount>0&&Number.isFinite(last.at)&&now>=last.at&&now-last.at<43200000;
 const min=active?Math.max(baseMin,round2(last.amount)):baseMin;
 return {min,max:Math.max(baseMax,min),active:!!active&&min>baseMin};
}
'''
one('const round2 = n => Math.round(n * 100) / 100;', 'const round2 = n => Math.round(n * 100) / 100;\n'+helper)
one('''    const left = (tableState.leftStacks || {})[user.uid];
    const lock = left && Date.now() - left.at < 12 * 60 * 60 * 1000 ? left.amount : 0;
    const minB = Math.max(buyInMin(setts), lock);
    if (buyAmt < minB) setBuyAmt(round2(minB));
    else if(buyAmt>buyInMax(setts)&&minB<=buyInMax(setts))setBuyAmt(buyInMax(setts));''','''    const {min,max}=psReturnBounds(setts,tableState,user.uid);
    if(buyAmt<min)setBuyAmt(min);else if(buyAmt>max)setBuyAmt(max);''')
one('const queuePriceChanged=!!queuedPlayer && (queuedBuyIn<buyInMin(setts)||queuedBuyIn>buyInMax(setts));','const queueBounds=psReturnBounds(setts,tableState,user.uid);\n  const queuePriceChanged=!!queuedPlayer && (queuedBuyIn<queueBounds.min||queuedBuyIn>queueBounds.max);')
one('''  const lockActive = leftLock && Date.now() - leftLock.at < 12 * 60 * 60 * 1000 && leftLock.amount > baseMinBuy;
  const minBuy = lockActive ? round2(Math.max(baseMinBuy, leftLock.amount)) : baseMinBuy;
  const maxBuy = Math.max(baseMaxBuy, minBuy);''','''  const {min:minBuy,max:maxBuy,active:lockActive}=psReturnBounds(setts,tableState,user.uid);''')
# Existing assets are untouched, including all design stylesheets.
one('<meta name="app-version" content="474">','<meta name="app-version" content="475">')
one('assets/js/app-update.js?v=474','assets/js/app-update.js?v=475')
one('assets/js/ps-strings.js?v=474','assets/js/ps-strings.js?v=475')
assert re.findall(r'<style\b[^>]*>.*?</style>',s,re.S)==re.findall(r'<style\b[^>]*>.*?</style>',old,re.S)
assert re.findall(r'<link\b[^>]*>',s)==re.findall(r'<link\b[^>]*>',old)
for m in re.finditer(r'<script\b([^>]*)>(.*?)</script\s*>',s,re.S|re.I):
 attrs,js=m.groups()
 if js.strip() and 'application/json' not in attrs:subprocess.run(['node','--input-type='+('module' if 'type="module"' in attrs else 'commonjs'),'--check','-'],input=js,text=True,check=True,stdout=subprocess.DEVNULL)
(p/'index.html').write_text(s)
sw=(p/'sw.js').read_text();assert sw.count('pocketseven-shell-v474')==1 and sw.count('version:474')==1 and 'client.navigate' not in sw
(p/'sw.js').write_text(sw.replace('pocketseven-shell-v474','pocketseven-shell-v475').replace('version:474','version:475'))
(p/'release.json').write_text('{\n  "version": 475\n}\n')
subprocess.run(['node','-e',helper+'''const assert=require('node:assert/strict'),buyInMin=s=>s.minBuyIn,buyInMax=s=>s.maxBuyIn,round2=n=>Math.round(n*100)/100;const s={minBuyIn:600,maxBuyIn:10000},t={leftStacks:{p:{amount:11013.78,at:900}}};assert.deepEqual(psReturnBounds(s,t,'p',1000),{min:11013.78,max:11013.78,active:true});assert.deepEqual(psReturnBounds(s,t,'q',1000),{min:600,max:10000,active:false});assert.deepEqual(psReturnBounds(s,t,'p',900+43200000),{min:600,max:10000,active:false});assert.deepEqual(psReturnBounds(s,t,'p',899),{min:600,max:10000,active:false});console.log('PASS return bounds, waitlist and player-only lock expiry');'''],check=True)
print('Verified 475 web candidate only; unchanged stylesheets and designs.');
(p/'manifest.json').write_text(json.dumps({f.name:hashlib.sha256(f.read_bytes()).hexdigest() for f in p.iterdir() if f.is_file() and f.name!='manifest.json'},sort_keys=True))
