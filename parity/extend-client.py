from pathlib import Path
import re, json, subprocess
p=Path('parity'); cand=Path('candidate'); base=Path('web')
s=(cand/'index.html').read_text()
wallet=(p/'wallet-period.js').read_text().replace('WalletPeriod534','PSWalletPeriod').replace('pt.wallet.period.v1:','ps.wallet.period.v1:')
# New form uses existing PocketSeven classes rather than PokerTen-specific colors and style.
wallet=re.sub(r"  const inputStyle=\{[^\n]+\};", "  const inputClass='w-full rounded-xl border border-white/15 px-3 py-2 bg-slate-950 text-white';",wallet)
wallet=wallet.replace('style:inputStyle','className:inputClass').replace("style:{background:'#101e2c'}","className:'glass-panel mt-4 p-3 rounded-xl'").replace("className:'mt-4 p-3 rounded-xl',className:","className:")
wallet=wallet.replace('Recorded sessions only; casino activity may be reported separately.','Recorded poker sessions only.')
labels=['My results by date','From date','To date','Show results','Loading results…','Recorded net result','Choose a valid date range.','Your results could not be loaded. Please try again.','Both dates included (club time). Recorded poker sessions only. Your current chip balance and settlement cycle do not change.','Personal results by date']
for k in labels: wallet=wallet.replace(repr(k),f'PSLanguage.text({json.dumps(k,ensure_ascii=False)})')
assert s.count('function PlayerWallet(')==1
s=s.replace('function PlayerWallet(',wallet+'\nfunction PlayerWallet(',1)
marker="h('div',{className:'classic-wallet-service'" # includes existing class suffix
marker="h('div',{className:'classic-wallet-service glass-panel p-5 rounded-2xl mb-5'}"
assert s.count(marker)==1
s=s.replace(marker,"h(PSWalletPeriod,{key:scope,user,clubId:CLUB_ID}),\n      "+marker,1)
# Preserve existing styles and every existing script reference.
original=(base/'index.html').read_text()
assert re.findall(r'<style\b[^>]*>.*?</style>',s,re.S)==re.findall(r'<style\b[^>]*>.*?</style>',original,re.S)
assert re.findall(r'<(?:script|link)\b[^>]*(?:src|href)=[^>]*>',s)==re.findall(r'<(?:script|link)\b[^>]*(?:src|href)=[^>]*>',original)
(cand/'index.html').write_text(s)
# Prepared isolated candidate; preserve original stylesheet and assets.
(cand/'app-update.js').write_text((p/'safe-update.js').read_text())
(cand/'sw.js').write_text((p/'safe-sw.js').read_text())
strings=(base/'assets/js/ps-strings.js').read_text();addition=json.loads((p/'extra-strings.json').read_text())
assert all(json.dumps(k,ensure_ascii=False)+':' not in strings for k in addition)
strings=re.sub(r'\n\}\);\s*
 subprocess.run(['node','--check',str(f)],check=True)
for m in re.finditer(r'<script\b([^>]*)>(.*?)</script\s*>',s,re.S|re.I):
 attrs,js=m.groups()
 if js.strip() and not ('application/json' in attrs):subprocess.run(['node','--input-type='+('module' if 'type="module"' in attrs else 'commonjs'),'--check','-'],input=js,text=True,check=True,stdout=subprocess.DEVNULL)
print('PASS Wallet and safe-update source syntax; original CSS and script links unchanged')
,lambda _: ',\n'+',\n'.join('  '+json.dumps(k,ensure_ascii=False)+':'+json.dumps(v,ensure_ascii=False) for k,v in addition.items())+'\n});\n',strings)
(cand/'ps-strings.js').write_text(strings)
for f in [cand/'app-update.js',cand/'sw.js',cand/'ps-strings.js']:
 subprocess.run(['node','--check',str(f)],check=True)
for m in re.finditer(r'<script\b([^>]*)>(.*?)</script\s*>',s,re.S|re.I):
 attrs,js=m.groups()
 if js.strip() and not ('application/json' in attrs):subprocess.run(['node','--input-type='+('module' if 'type="module"' in attrs else 'commonjs'),'--check','-'],input=js,text=True,check=True,stdout=subprocess.DEVNULL)
print('PASS Wallet and safe-update source syntax; original CSS and script links unchanged')
