"""Real Chromium BLUE Launcher GO2 install flow, isolated auth and tiny package fixture.
Uses the actual launcher page, installer, root and GO2 service workers; does not
boot the heavy game. CHROME=/path/to/chromium python scripts/launcher-go2-browser.py
"""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
import hashlib,json,os,shutil,subprocess,tempfile,threading

ROOT=Path(__file__).resolve().parents[1]
def sha(data):return hashlib.sha256(data).hexdigest()
class Server(ThreadingHTTPServer):
 def handle_error(self,*a):pass
class Handler(SimpleHTTPRequestHandler):
 def do_GET(self):
  self.server.requests.append(self.path.split('?')[0])
  super().do_GET()
 def log_message(self,*a):pass
 def send_head(self):
  if 'If-Modified-Since' in self.headers:del self.headers['If-Modified-Since']
  return super().send_head()
 def end_headers(self):
  self.send_header('Cache-Control','no-store');super().end_headers()

with tempfile.TemporaryDirectory(prefix='blue-go2-launcher-') as name:
 root=Path(name);site=root/'blue';site.mkdir();game=site/'go2';game.mkdir()
 snow=site/'games/snow/audio';snow.mkdir(parents=True)
 # Actual launcher UI and scripts, no real account, commercial audio, or
 # artwork downloads from the network. The package builder hashes fixture bytes.
 scripts=['index.html','console.css','platform.js','go2-access.js','go2-install.js','sw.js','sounds.js','music.js','aura.js','playtime.js','play-shader.js']
 for file in scripts:shutil.copy2(ROOT/'launcher'/file,site/file)
 policy=site/'go2-access.js';candidate=policy.read_text().replace("const audience='preview';","const audience='preload';").replace("const audience='blue-accounts';","const audience='preload';").replace("const audience='scheduled';","const audience='preload';")
 assert "const audience='preload';" in candidate;policy.write_text(candidate)
 (site/'auth-config.js').write_text('window.BLUE_AUTH={url:"https://example.test",key:"test",storageKey:"fixture"}')
 (site/'supabase.js').write_text('''window.supabase={createClient:()=>({
  auth:{getSession:async()=>({data:{session:{user:{id:"launcher-fixture",email:localStorage.getItem("qa.email")||"gazan@knopik.local"}}}}),onAuthStateChange(){}},
  rpc:async()=>({data:0,error:null})
 })};''')
 for file in ['offline-sw.js','offline.js']:shutil.copy2(ROOT/'go2'/file,game/file)
 (game/'index.html').write_text('<html><h1>GO2 release one</h1></html>')
 (game/'winter.html').write_text('<html><h1>Winter fixture</h1></html>')
 (game/'landscape.html').write_text('''<html><body><h1>GO2 shell</h1><iframe src="./index.html"></iframe></body></html>''')
 (game/'app.webmanifest').write_text('{}')
 (game/'asset.bin').write_bytes(b'0123456789AB')
 (snow/'waves.mp3').write_bytes(b'test-bytes-not-audio')
 # Build a real dedicated manifest and the same catalog metadata as Pages.
 def build():
  subprocess.run(['node','--input-type=module','-e',f'import {{buildGo2Offline}} from {json.dumps((ROOT/"scripts/go2-offline.mjs").as_uri())};await buildGo2Offline({json.dumps(str(site))})'],check=True,capture_output=True,text=True)
  m=json.loads((game/'offline-manifest.js').read_text().split('=',1)[1].rstrip(';\n'))
  catalog={'go2':{'version':'1.0','release':m['release'],'bytes':m['bytes'],'paths':[e[0] for e in m['entries']],'launch':'./go2/landscape.html?query=launch%3Dblue'}}
  (site/'game-builds.js').write_text('window.BLUE_GAME_BUILDS='+json.dumps(catalog)+';window.BLUE_LAUNCHER_MUSIC=null;')
  shell=[*scripts,'auth-config.js','supabase.js']
  blue={'shell':shell,'shellVersion':'fixture','catalogPath':'game-builds.js','catalogVersion':sha((site/'game-builds.js').read_bytes())[:20],'packs':{},'optional':[],'mediaVersion':'fixture'}
  (site/'blue-manifest.js').write_text('self.BLUE_MANIFEST='+json.dumps(blue)+';')
  return m
 manifest=build()
 server=Server(('127.0.0.1',0),partial(Handler,directory=root));server.requests=[]
 threading.Thread(target=server.serve_forever,daemon=True).start()
 base=f'http://127.0.0.1:{server.server_port}/blue/'
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--disable-dev-shm-usage','--no-sandbox'])
  try:
   # Ordinary accounts can download, check, repair and remove the actual
   # pack, but even a stale Continue button and forced keyboard paths cannot
   # navigate to the gameplay shell. Reviewer regression runs separately.
   for mobile in [False,True]:
    ctx=browser.new_context(service_workers='allow',reduced_motion='reduce',viewport={'width':390,'height':844} if mobile else {'width':1200,'height':800},has_touch=mobile,is_mobile=mobile)
    ctx.add_init_script('localStorage.setItem("qa.email","regular@test.invalid");localStorage.setItem("blue:welcome:v1:launcher-fixture","1");localStorage.setItem("bluelauncher.lastGame.launcher-fixture","go2")')
    p=ctx.new_page();p.set_default_timeout(25000);documents=[];p.on('framenavigated',lambda frame:documents.append(frame.url));p.goto(base+'?game=go2')
    p.wait_for_function("document.querySelector('#lbl')?.textContent==='Предзагрузить'&&!document.querySelector('#play').disabled")
    p.wait_for_function("navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js')")
    p.wait_for_function("document.querySelector('#cont').hidden && document.querySelector('#install-feedback').textContent.includes('Предзагрузка')")
    p.locator('#install-feedback').wait_for(state='visible')
    assert p.locator('#cont').is_hidden() and 'Предзагрузка' in p.locator('#install-feedback').text_content()
    click=lambda loc:loc.tap() if mobile else loc.click()
    click(p.locator('#play'))
    p.wait_for_function("document.querySelector('#lbl')?.textContent==='Релиз скоро'&&document.querySelector('#play').disabled",timeout=60000)
    st=p.evaluate("()=>BluePlatform.request('status','go2')");assert st['installed'] and st['release']==manifest['release'],st
    assert p.locator('#cont').is_hidden()
    assert p.locator('#remove-game').is_enabled()
    # The reveal countdown uses Khabarovsk's absolute time, updates without
    # a reload, clamps to zero, and never opens a preloaded game.
    p.evaluate("""()=>{window.realNow=Date.now;window.qaNow=Date.parse('2026-12-31T16:59:58+10:00');Date.now=()=>window.qaNow}""")
    p.wait_for_function("document.querySelector('#go2-button-countdown').textContent==='00:00:02'")
    assert p.locator('#play #go2-button-countdown').is_visible() and p.locator('#lbl').is_hidden()
    p.evaluate("()=>{window.qaNow+=1000}")
    p.wait_for_function("document.querySelector('#go2-button-countdown').textContent==='00:00:01'")
    p.evaluate("()=>{window.qaNow+=1000}")
    p.wait_for_function("document.querySelector('#go2-button-countdown').textContent==='00:00:00'")
    assert 'Ожидаем открытия доступа' in p.locator('#install-feedback').text_content()
    assert p.locator('#play').is_disabled() and p.evaluate("!BlueGo2Access.canPlay({id:'ordinary',email:'ordinary@test.invalid'})")
    p.evaluate("()=>{window.qaNow+=86400000}")
    assert p.evaluate("go2Countdown().value")== '00:00:00'
    p.locator('#back').click()
    assert p.locator('#go2-shelf-countdown, #go2-detail-countdown').count()==0
    p.locator('#go2-button-countdown').wait_for(state='hidden')
    p.locator('#shelfAction').click()
    p.evaluate("()=>{Date.now=window.realNow;renderGo2Countdown()}")
    # Normal activation, stale last-game shortcut and direct launcher calls
    # all use the same permission gate.
    p.evaluate("async()=>{await launch('go2','play');await launch('go2','play',true);await document.querySelector('#play').onclick();await document.querySelector('#cont').onclick()}")
    p.keyboard.press('Enter')
    assert p.url.endswith('?game=go2') and p.locator('#play').is_disabled()
    # The full game files were downloaded as assets only; no document
    # navigation and no startup frame.
    assert not any('/go2/' in url for url in documents),documents
    assert p.evaluate("!document.querySelector('iframe')")
    # Enter may legitimately activate the accessible Back action when Play
    # is disabled; revisit the card before testing its repair button.
    p.goto(base+'?game=go2');p.wait_for_function("document.querySelector('#lbl')?.textContent==='Релиз скоро'&&document.querySelector('#play').disabled")
    p.locator('#play').wait_for(state='visible')
    p.evaluate("""async()=>{const marker=new URL('go2/.go2-offline-complete',location.href);
      for(const name of await caches.keys())if(name.startsWith('go2-offline-v2-')){
        const cache=await caches.open(name);if(await cache.match(marker))await cache.delete(new URL('go2/asset.bin',location.href))
      }}""")
    p.evaluate("()=>syncInstalled()")
    p.wait_for_function("document.querySelector('#lbl')?.textContent==='Восстановить'&&!document.querySelector('#play').disabled")
    click(p.locator('#play'))
    p.wait_for_function("document.querySelector('#lbl')?.textContent==='Релиз скоро'&&document.querySelector('#play').disabled",timeout=60000)
    p.goto(base+'?game=go2');p.wait_for_function("document.querySelector('#lbl')?.textContent==='Релиз скоро'&&document.querySelector('#play').disabled")
    assert p.locator('#cont').is_hidden()
    p.on('dialog',lambda dialog:dialog.accept());click(p.locator('#remove-game'))
    p.wait_for_function("document.querySelector('#lbl')?.textContent==='Предзагрузить'&&!document.querySelector('#play').disabled")
    assert p.evaluate("async()=>!(await navigator.serviceWorker.getRegistrations()).some(r=>r.scope.endsWith('/go2/'))")
    print(('MOBILE' if mobile else 'DESKTOP')+' ORDINARY PRELOAD / NO PLAY / REPAIR / REMOVE PASS',flush=True)
    ctx.close()
   for mobile in [False,True]:
    ctx=browser.new_context(service_workers='allow',reduced_motion='reduce',viewport={'width':390,'height':844} if mobile else {'width':1200,'height':800},has_touch=mobile,is_mobile=mobile)
    ctx.add_init_script('localStorage.setItem("blue:welcome:v1:launcher-fixture","1")')
    p=ctx.new_page();p.set_default_timeout(25000)
    start=len(server.requests);p.goto(base+'?game=go2')
    p.wait_for_function("document.querySelector('#lbl')?.textContent==='Установить'&&!document.querySelector('#play').disabled")
    p.wait_for_function("navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js')")
    assert p.evaluate("async()=>!(await navigator.serviceWorker.getRegistrations()).some(r=>r.scope.endsWith('/go2/'))")
    assert not any(path in server.requests[start:] for path in ['/blue/go2/landscape.html','/blue/go2/index.html','/blue/go2/offline-sw.js'])
    p.wait_for_function("document.querySelector('#mSize').textContent.includes('МБ')")
    p.evaluate('''()=>{window.progress=[];navigator.serviceWorker.addEventListener('message',e=>{
      if(e.data?.type==='GO2_OFFLINE_PROGRESS')progress.push(e.data)})}''')
    (p.locator('#play').tap() if mobile else p.locator('#play').click())
    p.wait_for_function("document.querySelector('#lbl')?.textContent==='Играть'&&!document.querySelector('#play').disabled",timeout=60000)
    status=p.evaluate("()=>BluePlatform.request('status','go2')")
    assert status['installed'] and status['release']==manifest['release'] and not status['updateAvailable'],status
    assert p.url.endswith('?game=go2'),'install automatically navigated'
    progress=p.evaluate("progress")
    assert any(event.get('phase')=='verify' for event in progress),progress
    assert any(event.get('state')=='ready' and event.get('loadedBytes')==manifest['bytes'] for event in progress),progress
    # Damage a required key and ensure the visible launcher card stops
    # being playable. Repair while still on launcher; never open the intro.
    p.evaluate("""async()=>{const marker=new URL('go2/.go2-offline-complete',location.href);
      for(const name of await caches.keys())if(name.startsWith('go2-offline-v2-')){
        const cache=await caches.open(name);if(await cache.match(marker))await cache.delete(new URL('go2/asset.bin',location.href))
      }}""")
    p.evaluate("()=>syncInstalled()")
    p.wait_for_function("document.querySelector('#lbl')?.textContent==='Восстановить'")
    (p.locator('#play').tap() if mobile else p.locator('#play').click())
    p.wait_for_function("document.querySelector('#lbl')?.textContent==='Играть'&&!document.querySelector('#play').disabled",timeout=60000)
    assert p.url.endswith('?game=go2')
    # No network fetches at all during game launch. Real worker scope must
    # serve the landscape entry, iframe document, range and sibling ambience.
    ctx.set_offline(True)
    (p.locator('#play').tap() if mobile else p.locator('#play').click())
    p.wait_for_url('**/go2/landscape.html?query=launch%3Dblue')
    assert p.locator('h1').inner_text()=='GO2 shell'
    assert p.frame_locator('iframe').locator('h1').inner_text()=='GO2 release one'
    assert p.evaluate("navigator.serviceWorker.controller?.scriptURL.endsWith('/go2/offline-sw.js')")
    result=p.evaluate("""async()=>{const r=await fetch('./asset.bin?v=anything',{headers:{Range:'bytes=2-5'}});
      return [r.status,r.headers.get('Content-Range'),await r.text(),await (await fetch('../games/snow/audio/waves.mp3')).text()]}""")
    assert result==[206,'bytes 2-5/12','2345','test-bytes-not-audio'],result
    print(('MOBILE' if mobile else 'DESKTOP')+' INSTALL / VERIFY / REPAIR / OFFLINE PLAY PASS',flush=True)
    # Back to cached launcher, same root worker, no duplicate game download.
    p.goto(base+'?game=go2');p.wait_for_function("document.querySelector('#lbl')?.textContent==='Играть'")
    assert p.evaluate("navigator.serviceWorker.controller?.scriptURL.endsWith('/blue/sw.js')")
    p.on('dialog',lambda dialog:dialog.accept())
    (p.locator('#remove-game').tap() if mobile else p.locator('#remove-game').click())
    p.wait_for_function("document.querySelector('#lbl')?.textContent==='Установить'")
    assert p.evaluate("async()=>!(await navigator.serviceWorker.getRegistrations()).some(r=>r.scope.endsWith('/go2/'))")
    print(('MOBILE' if mobile else 'DESKTOP')+' SCOPE-SAFE REMOVE PASS',flush=True)
    ctx.close()
   # A failed explicit update on a new Pages release must retain the old
   # package. A successful retry changes the installed release only; it must
   # not launch the game, and unchanged bytes can be reused.
   ctx=browser.new_context(service_workers='allow',reduced_motion='reduce')
   ctx.add_init_script('localStorage.setItem("qa.email","regular@test.invalid");localStorage.setItem("blue:welcome:v1:launcher-fixture","1")')
   p=ctx.new_page();p.set_default_timeout(25000);p.goto(base+'?game=go2')
   p.wait_for_function("document.querySelector('#lbl')?.textContent==='Предзагрузить'")
   p.locator('#play').click()
   p.wait_for_function("document.querySelector('#lbl')?.textContent==='Релиз скоро'&&document.querySelector('#play').disabled",timeout=60000)
   (game/'index.html').write_text('<html><h1>GO2 release two</h1></html>')
   good=b'new-valid-asset';(game/'asset.bin').write_bytes(good);updated=build()
   (game/'asset.bin').write_bytes(b'broken-length-mismatch')
   # Actual root shell worker/catalogue update; the special GO2 worker must
   # not download anything merely because the catalogue became newer.
   start=len(server.requests)
   p.evaluate("()=>BluePlatform.checkForUpdates(true)")
   p.wait_for_function("(release)=>window.BLUE_GAME_BUILDS?.go2?.release===release",arg=updated['release'],timeout=60000)
   p.wait_for_function("document.querySelector('#lbl')?.textContent==='Релиз скоро'&&document.querySelector('#play').disabled&&!document.querySelector('#update-game').hidden")
   assert '/blue/go2/asset.bin' not in server.requests[start:]
   p.locator('#update-game').click()
   p.wait_for_function("document.querySelector('#update-label')?.textContent==='Повторить обновление'",timeout=60000)
   old=p.evaluate("()=>BluePlatform.request('status','go2')")
   assert old['installed'] and old['release']==manifest['release'] and old['updateAvailable'],old
   assert p.url.endswith('?game=go2')
   (game/'asset.bin').write_bytes(good)
   p.locator('#update-game').click()
   p.wait_for_function("document.querySelector('#lbl')?.textContent==='Релиз скоро'&&document.querySelector('#play').disabled&&document.querySelector('#update-game').hidden&&!launching.has('go2')&&!installing.has('go2')",timeout=60000)
   current=p.evaluate("()=>BluePlatform.request('status','go2')")
   assert current['installed'] and current['release']==updated['release'] and not current['updateAvailable'],current
   assert p.url.endswith('?game=go2')
   # Schedule the authorized release in the shared policy, without
   # changing the GO2 manifest. A live launcher must unlock at the boundary.
   assert p.locator('#play').is_disabled()
   access=site/'go2-access.js';candidate=access.read_text().replace("const audience='preload';","const audience='scheduled';")
   assert "const audience='scheduled';" in candidate;access.write_text(candidate)
   ctx.add_init_script("window.qaReleaseNow=Date.parse('2026-12-31T16:59:59+10:00');Date.now=()=>window.qaReleaseNow")
   start=len(server.requests);p.reload()
   p.wait_for_function("document.querySelector('#lbl')?.textContent==='Релиз скоро'&&document.querySelector('#play').disabled")
   p.wait_for_function("document.querySelector('#go2-button-countdown').textContent==='00:00:01'&&!document.querySelector('#go2-button-countdown').hidden")
   assert not p.evaluate("BlueGo2Access.canPlay({id:'ordinary',email:'ordinary@test.invalid'})")
   p.evaluate("window.qaReleaseNow+=1000")
   p.wait_for_function("document.querySelector('#lbl')?.textContent==='Играть'&&!document.querySelector('#play').disabled")
   assert p.locator('#go2-button-countdown').is_hidden()
   assert p.evaluate("BlueGo2Access.canPlay({id:'ordinary',email:'ordinary@test.invalid'})&&!BlueGo2Access.canPlay(null)")
   assert p.evaluate("()=>BluePlatform.request('status','go2')")['release']==updated['release']
   assert '/blue/go2/asset.bin' not in server.requests[start:]
   p.locator('#play').click();p.wait_for_url('**/go2/landscape.html?query=launch%3Dblue')
   assert p.frame_locator('iframe').locator('h1').inner_text()=='GO2 release two'
   print('ORDINARY UPDATE / FAILED UPDATE RETENTION / RETRY / RELEASE WITHOUT REDOWNLOAD PASS',flush=True)
   ctx.close()
  finally:browser.close();server.shutdown()
