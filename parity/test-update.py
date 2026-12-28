from pathlib import Path
from playwright.sync_api import sync_playwright
import re
app=Path('candidate/app-update.js').read_text()
with sync_playwright() as p:
 for engine,options in [(p.chromium,{}),(p.chromium,p.devices['Pixel 7']),(p.webkit,p.devices['iPhone 13'])]:
  browser=engine.launch()
  for scenario in ('fresh','table','seated','tournament','union','stale','offline','new-seat'):
   ctx=browser.new_context(service_workers='block',**options);page=ctx.new_page();errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
   auth='null' if scenario=='fresh' else "{uid:'u'}"
   denied='true' if scenario in ('seated','tournament','union') else 'false'
   setup=f'''window.fb={{auth:{{authStateReady:async()=>{{}},currentUser:{auth}}},db:{{}},collection(){{}},where(){{}},query(){{}},doc(){{}},getDocs:async()=>({{metadata:{{fromCache:false}},docs:[{{data:()=>({{status:'approved',clubId:'c'}})}}]}}),fx:async()=>({{allowed:!{denied},uid:'u',clubId:'c'}}),getDocFromServer:async()=>({{exists:()=>false}})}};'''
   if scenario=='stale': setup+="localStorage.setItem('pkResume','old');"
   view='poker-table' if scenario=='table' else 'lobby'
   body=f'<meta name="app-version" content="474"><body><div id="room" class="{"poker-room" if scenario=="table" else "lobby"}"></div><script>{setup}</script><script>{app}</script><script>PokerAppUpdate.setView("{view}")</script>'
   def route(r):
    u=r.request.url
    if 'release.json' in u:r.fulfill(status=503) if scenario=='offline' else r.fulfill(json={'version':475})
    elif 'sw.js' in u:r.fulfill(status=404)
    elif 'appVersion=475' in u:
     if scenario=='new-seat':
      page.evaluate("document.querySelector('#room').className='poker-room';PokerAppUpdate.setView('poker-table')")
     r.fulfill(content_type='text/html',body='<meta name="app-version" content="475"><h1>Updated</h1>')
    else:r.fulfill(content_type='text/html',body=body)
   page.route('**/*',route);page.goto('https://pocketseven.test/')
   if scenario=='table':
    page.wait_for_timeout(1100);assert 'appVersion=475' not in page.url
    assert not page.locator('.app-update-notice:visible').count()
    page.evaluate("document.querySelector('#room').className='lobby';PokerAppUpdate.setView('lobby')")
   if scenario in ('seated','tournament','union','offline','new-seat'):
    page.wait_for_timeout(1600);assert 'appVersion=475' not in page.url,(scenario,page.url)
   else:page.wait_for_url(re.compile(r'appVersion=475'),timeout=12000)
   assert not errors,errors
   print('PASS', 'mobile' if options else 'desktop',scenario,flush=True);ctx.close()
  browser.close()
