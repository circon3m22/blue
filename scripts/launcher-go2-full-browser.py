"""Full GO2 package: actual launcher, SHA-256 install, cloud-only gate + mandatory film on desktop/mobile and winter navigation.
CHROME=/path/to/chromium python scripts/launcher-go2-full-browser.py
Uses a disposable authenticated fixture and real repository assets, not user data.
--release-audience exercises the explicitly open launch switch with an ordinary
account on the temporary site; --preload-only verifies the normal prerelease
account downloads resources but cannot enter the actual world. No live BLUE access.
"""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
import hashlib,json,os,shutil,subprocess,tempfile,threading,time,sys
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'go2/tests'))
from cloud_fixture import CloudFixture,A,B,KEY,session
release_qa='--release-audience' in sys.argv
preload_qa='--preload-only' in sys.argv
assert not (release_qa and preload_qa)
ordinary=release_qa or preload_qa
verified_email='ordinary-player@test.invalid' if ordinary else 'gazan@knopik.local'
def sha(data):return hashlib.sha256(data).hexdigest()
class Handler(SimpleHTTPRequestHandler):
 def do_GET(self):
  self.server.requests.append(self.path.split('?')[0])
  super().do_GET()
 def log_message(self,*a):pass
 def send_head(self):
  if 'If-Modified-Since' in self.headers:del self.headers['If-Modified-Since']
  return super().send_head()
 def end_headers(self):self.send_header('Cache-Control','no-store');super().end_headers()

PROBE="""(() => {
  let saw=false,last=0;
  setInterval(()=>{
    const title=document.querySelector('#titleScene'),opening=document.querySelector('#opening'),scene=document.querySelector('#introScene');
    if(!title||!opening||opening.hidden||title.hidden)return;
    const visible=x=>x&&!x.hidden&&getComputedStyle(x).visibility!=='hidden'&&getComputedStyle(x).display!=='none';
    const pre=title.classList.contains('waiting-reel')||visible(document.querySelector('#unlockReel'));
    const playing=title.classList.contains('showReel')&&!pre&&!title.classList.contains('reel-faulted');
    if(playing&&!saw){saw=true;console.log('QA-FILM-START',performance.now())}
    if(playing&&visible(document.querySelector('#introStatus')))console.error('QA-OVERLAY',document.querySelector('#introStatus').textContent);
    if(playing&&document.querySelector('#skipReel'))console.error('QA-SKIP-PRESENT');
    if(playing&&scene&&!scene.hidden&&!last){last=performance.now();console.log('QA-COLLAGE',last)}
    if(title.classList.contains('reel-faulted'))console.error('QA-INTRO-FAULT',document.querySelector('#introStatus')?.textContent)
  },100);
})();"""
with tempfile.TemporaryDirectory(prefix='go2-full-cache-') as name:
 root=Path(name);site=root/'blue';site.mkdir();game=site/'go2'
 shutil.copytree(ROOT/'go2',game,ignore=shutil.ignore_patterns('tests','downloads','trailer','__pycache__'))
 shutil.copytree(ROOT/'games/snow/dist/audio',site/'games/snow/audio')
 scripts=['index.html','console.css','platform.js','go2-access.js','go2-install.js','sw.js','sounds.js','music.js','aura.js','playtime.js','play-shader.js']
 for file in scripts:shutil.copy2(ROOT/'launcher'/file,site/file)
 if release_qa or preload_qa:
  policy=site/'go2-access.js';source=policy.read_text();mode='preload' if preload_qa else 'blue-accounts'
  desired="const audience="+repr(mode)+";"
  candidate=source.replace("const audience='preload';",desired).replace("const audience='preview';",desired).replace("const audience='blue-accounts';",desired).replace("const audience='scheduled';",desired)
  assert candidate.count(desired)==1
  policy.write_text(candidate)
 cloud=CloudFixture();config,supa=cloud.scripts(verified_email=verified_email);(site/'auth-config.js').write_text(config);(site/'supabase.js').write_text(supa)
 subprocess.run(['node','--input-type=module','-e',f'import {{buildGo2Offline}} from {json.dumps((ROOT/"scripts/go2-offline.mjs").as_uri())};await buildGo2Offline({json.dumps(str(site))})'],check=True,capture_output=True,text=True)
 m=json.loads((game/'offline-manifest.js').read_text().split('=',1)[1].rstrip(';\n'))
 catalog={'go2':{'version':'1.0','release':m['release'],'bytes':m['bytes'],'paths':[e[0] for e in m['entries']],'launch':'./go2/landscape.html?query=launch%3Dblue'}}
 (site/'game-builds.js').write_text('window.BLUE_GAME_BUILDS='+json.dumps(catalog)+';window.BLUE_LAUNCHER_MUSIC=null;')
 shell=[*scripts,'auth-config.js','supabase.js']
 blue={'shell':shell,'shellVersion':'fixture','catalogPath':'game-builds.js','catalogVersion':sha((site/'game-builds.js').read_bytes())[:20],'packs':{},'optional':[],'mediaVersion':'fixture'}
 (site/'blue-manifest.js').write_text('self.BLUE_MANIFEST='+json.dumps(blue)+';')
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root));server.requests=[]
 threading.Thread(target=server.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{server.server_port}/blue/'
 print('FULL PACK',len(m['entries']),m['bytes'],flush=True)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--disable-gpu-sandbox'])
  try:
   for mobile in ([False] if '--desktop-only' in sys.argv else [True] if '--mobile-only' in sys.argv else [False,True]):
    label='mobile' if mobile else 'desktop'
    ctx=browser.new_context(service_workers='allow',reduced_motion='reduce',viewport={'width':844,'height':390} if mobile else {'width':1200,'height':800},has_touch=mobile,is_mobile=mobile)
    uid=B if mobile else A;cloud.install(ctx,uid,auth=not ordinary,route_assets=False,verified_email=verified_email)
    if ordinary:
     token=session(uid);token['user']['email']='ordinary-player@test.invalid'
     ctx.add_init_script(f"if(location.protocol==='http:'&&localStorage.getItem({json.dumps(KEY)})===null)localStorage.setItem({json.dumps(KEY)},{json.dumps(json.dumps(token))})")
    ctx.add_init_script(f'localStorage.setItem("blue:welcome:v1:{uid}","1");localStorage.setItem("go2-south-graphics","1");localStorage.setItem("go2.pref.resolution","50")')
    ctx.add_init_script(PROBE);p=ctx.new_page();p.set_default_timeout(120000)
    logs=[];errors=[];cues={}
    def message(msg):
     if msg.text.startswith('QA-'):
      logs.append((msg.type,msg.text));cues.setdefault(msg.text.split()[0],time.monotonic())
    p.on('console',message)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.goto(base+'?game=go2',wait_until='domcontentloaded')
    start_label='Предзагрузить' if preload_qa else 'Установить'
    p.wait_for_function("(label)=>document.querySelector('#lbl')?.textContent===label&&!document.querySelector('#play').disabled",arg=start_label)
    p.wait_for_function("navigator.serviceWorker.controller?.scriptURL.endsWith('/sw.js')")
    p.locator('#play').tap() if mobile else p.locator('#play').click()
    p.wait_for_function("(preload)=>document.querySelector('#lbl')?.textContent===(preload?'Релиз скоро':'Играть')&&document.querySelector('#play').disabled===preload",arg=preload_qa,timeout=180000)
    status=p.evaluate("()=>BluePlatform.request('status','go2')")
    assert status['installed'] and status['release']==m['release'],status
    print(label,'INSTALLED',status,flush=True)
    assert p.url.endswith('?game=go2')
    if preload_qa:
     assert p.locator('#cont').is_hidden()
     p.evaluate("async()=>{await launch('go2','play');await launch('go2','play',true)}")
     assert p.url.endswith('?game=go2')
     p.goto(base+'go2/landscape.html',wait_until='commit');p.locator('#cloudGateTitle',has_text='Игра ещё не вышла').wait_for(timeout=30000)
     assert p.evaluate("!document.querySelector('iframe').hasAttribute('src')")
     assert not any(request[0]==uid for request in cloud.requests)
     assert not any(text.startswith('QA-FILM-START') for _,text in logs)
     print(label,'PRELOADED ACTUAL GAME / DIRECT ENTRY BLOCKED / CLOUD SAVE UNTOUCHED',flush=True)
     ctx.close();continue
    prelaunch=len(server.requests)
    ctx.set_offline(True)
    p.locator('#play').tap() if mobile else p.locator('#play').click()
    p.wait_for_url('**/go2/**',timeout=120000)
    p.locator('#cloudGate').wait_for(state='visible',timeout=30000)
    assert p.evaluate("!document.querySelector('iframe').hasAttribute('src')")
    assert not any(request[0]==uid for request in cloud.requests)
    print(label,'OFFLINE GATE BLOCKS WORLD',p.url,flush=True)
    ctx.set_offline(False);p.locator('#cloudGateRetry').wait_for(state='visible',timeout=30000)
    p.locator('#cloudGateRetry').tap() if mobile else p.locator('#cloudGateRetry').click()
    began=time.monotonic();clicked=False;tried=False
    while time.monotonic()-began<120:
     f=next((x for x in p.frames if '/go2/' in x.url and '/intro/' not in x.url and not x.is_detached() and x.locator('#titleScene').count()),None)
     if not f:p.wait_for_timeout(300);continue
     try:
      if '/winter.html' in f.url:
       seen=f.evaluate("localStorage.getItem('go2.ident.v5.seen')")
       assert seen=='1',seen
       break
      if f.locator('#unlockReel').is_visible() and not clicked:
       f.locator('#unlockReel').tap() if mobile else f.locator('#unlockReel').click()
       clicked=True
      if any('QA-COLLAGE' in v for _,v in logs) and not tried:
       p.keyboard.press('Escape');p.keyboard.press('Enter');p.keyboard.press('Space');tried=True
     except Exception as e:
      if 'detached' not in str(e) and 'execution context' not in str(e).lower():raise
     p.wait_for_timeout(250)
    else:raise AssertionError((label,'did not enter winter',p.url,logs,errors))
    assert any(v.startswith('QA-FILM-START') for _,v in logs) and any(v.startswith('QA-COLLAGE') for _,v in logs),logs
    assert not any(v.startswith(('QA-OVERLAY','QA-SKIP','QA-INTRO-FAULT')) for _,v in logs),logs
    assert not errors,errors
    intro_refetch=[r for r in server.requests[prelaunch:] if '/go2/intro/' in r or '/go2/audio/blue-intro' in r]
    assert not intro_refetch,('intro not served from installed resources',intro_refetch)
    print(label,'INTRO ASSET NETWORK REFETCHES',len(intro_refetch),flush=True)
    assert time.monotonic()-cues['QA-COLLAGE']>=10.8,('collage ended early',logs)
    assert f.evaluate('async()=> (await Go2Storage.flush()).ok')
    assert cloud.state(uid)['save']['branches']['campaign']['go2.ident.v5.seen']=='1'
    assert not any(k['name'].startswith('go2.') and not k['name'].startswith('go2.pref.') and k['name']!='go2.music' for o in ctx.storage_state()['origins'] for k in o['localStorage'])
    print(label,'CLOUD LOGIN / FULL MANDATORY FILM AND WINTER PASS',logs,flush=True)
    ctx.close()
  finally:browser.close();server.shutdown()
