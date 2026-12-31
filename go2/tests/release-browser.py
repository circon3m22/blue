"""Bounded real Chromium smoke of GO2's public entry, native world and storage.
CHROME=/path/to/chromium [GO2_BROWSER_HELPER=/path/to/browser.py] python go2/tests/release-browser.py
Uses isolated browser storage; only test fixture grants items. Never publishes.
"""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
import threading,os,time,json,sys,importlib.util
from cloud_fixture import CloudFixture,envelope,A,B,KEY
ROOT=Path(__file__).resolve().parents[2]
class H(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
class S(ThreadingHTTPServer):
 daemon_threads=True
 def handle_error(self,*args):pass
server=S(('127.0.0.1',0),partial(H,directory=ROOT));threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/go2/'

def launch(pw):
 helper=os.environ.get('GO2_BROWSER_HELPER')
 if helper:
  spec=importlib.util.spec_from_file_location('go2_browser_helper',helper);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m.launch(pw,threads=3)
 return pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader'])

def game(tab):
 return next((f for f in tab.frames if f.parent_frame and '/go2/' in f.url and '/intro/' not in f.url and not f.is_detached()),tab.main_frame)

def until(tab,expression,timeout=120):
 end=time.monotonic()+timeout;last=None
 while time.monotonic()<end:
  try:
   f=game(tab);last=f.evaluate(expression)
   if last:return f,last
  except Exception as e:last=str(e)[:200]
  tab.wait_for_timeout(300)
 raise AssertionError(f'bounded browser check timed out: {expression}, last={last}')

def current(f):
 return f.evaluate("""()=>({url:location.href,timeOrigin:performance.timeOrigin,mode:Go2Storage.mode,health:Go2Storage.status,boot:document.querySelector('#goatBoot')?.dataset.state,bootDetail:document.querySelector('#goatBootDetail')?.textContent,auto:JSON.parse(localStorage.getItem('go2.save.auto')||'null')})""")

def state(f):
 data=current(f);return {k:v for k,v in data.items() if k!='auto'}|{'p':data['auto']['p'] if data['auto'] else None}

def log(name,value):print(name,json.dumps(value,ensure_ascii=False),flush=True)

with sync_playwright() as pw:
 browser=launch(pw);ctx=browser.new_context(viewport={'width':390,'height':844},screen={'width':390,'height':844},device_scale_factor=1,has_touch=True,is_mobile=True,reduced_motion='reduce')
 ctx.add_init_script("""localStorage.setItem('go2-south-graphics','1');localStorage.setItem('go2.pref.resolution','50');localStorage.setItem('go2.music','off')""")
 # Sibling Snow ambience is not part of this test. All graphics and game code
 # come from the exact local checkout, with native WebGL draw calls.
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) or r.request.url.startswith(('blob:','data:')) else r.abort())
 cloud=CloudFixture(envelope({'go2.ident.v5.seen':'1','go2.campaign.1':'winter'}));cloud.install(ctx)
 tab=ctx.new_page();errors=[];tab.on('pageerror',lambda e:errors.append(str(e)));tab.set_default_timeout(15000)
 try:
  tab.goto(base,wait_until='domcontentloaded',timeout=120000)
  # The updated UX permits the lightweight title in portrait, while the
  # actual world still requires landscape. A legacy shell gates the entire
  # launch. Verify either entry contract without booting a heavy winter world.
  if tab.evaluate('()=>!!window.go2PortraitMenu'):
   pf,_=until(tab,"()=>!!window.Go2Storage&&Go2Storage.canWrite&&!!document.querySelector('#gameStart')&&!document.querySelector('#titleScene').hidden",60)
   assert pf.evaluate("()=>document.querySelector('#goatBoot').dataset.state!=='ready'")
   pf.evaluate("()=>document.querySelector('#gameStart').click()")
   tab.locator('#turnDevice[open]').wait_for(timeout=15000)
   tab.locator('#turnMenu').tap();tab.locator('#turnDevice[open]').wait_for(state='hidden',timeout=15000)
   log('PORTRAIT TITLE / ROTATION CANCEL',True)
  else:
   tab.locator('#turnDevice[open]').wait_for(timeout=15000)
   assert tab.evaluate("!document.querySelector('iframe').hasAttribute('src')")
  tab.set_viewport_size({'width':844,'height':390})
  f,_=until(tab,"()=>!!window.Go2Storage&&Go2Storage.canWrite&&!!document.querySelector('#gameStart')&&!document.querySelector('#titleScene').hidden",60)
  assert f.evaluate('()=>parent.Go2Storage.activeMode===Go2Storage.mode')
  f.evaluate("()=>{Arsenal.give('berry',3);localStorage.setItem('qa-other-app-key','untouched')}")
  log('TITLE',state(f));assert current(f)['boot']!='error',(state(f),errors)
  assert f.evaluate("async()=> (await Go2Storage.flush()).ok")
  def cloud_bag(uid=A):return json.loads(cloud.state(uid)['save']['branches']['campaign']['go2.armory.1'])['bag']
  assert cloud_bag()['berry']==3
  # Two independent devices load the same cloud revision. A stale write from
  # the second cannot overwrite the first, and the gameplay gate freezes it.
  device=browser.new_context(viewport={'width':640,'height':360},reduced_motion='reduce')
  device.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) or r.request.url.startswith(('blob:','data:')) else r.abort());cloud.install(device)
  second=device.new_page();second.goto(base,wait_until='domcontentloaded',timeout=60000)
  g,_=until(second,"()=>!!window.Go2Storage&&Go2Storage.canWrite&&typeof Arsenal!=='undefined'",60)
  assert g.evaluate("()=>Arsenal.state.bag.berry") == 3
  f.evaluate("()=>Arsenal.give('berry',1)");assert f.evaluate("async()=> (await Go2Storage.flush()).ok")
  g.evaluate("()=>Arsenal.give('apple',1)");assert not g.evaluate("async()=> (await Go2Storage.flush()).ok")
  second.wait_for_function("window.go2CloudPaused===true&&Go2Storage.status.state==='readonly'")
  assert cloud_bag()['berry']==4 and cloud_bag().get('apple',0)==0
  assert f.evaluate("()=>localStorage.getItem('qa-other-app-key')==='untouched'")
  for browser_ctx in [ctx,device]:
   actual=[kv['name'] for o in browser_ctx.storage_state()['origins'] for kv in o['localStorage']]
   assert not any(key.startswith('go2.') and not key.startswith('go2.pref.') and key!='go2.music' for key in actual),actual
  log('SECOND DEVICE CAS',second.evaluate('()=>Go2Storage.status'));device.close()
  if '--light-only' in sys.argv:
   assert not errors,errors;print('GO2 LIGHT STORAGE SMOKE PASS',flush=True);sys.exit(0)
  # Fresh entry through actual shell, replay is isolated and does not erase the campaign.
  tab.set_viewport_size({'width':640,'height':360});tab.goto(base+'?chapterStart=select#beach',wait_until='domcontentloaded',timeout=120000)
  f,_=until(tab,"()=>document.querySelector('#goatBoot')?.dataset.state==='ready'&&document.body.classList.contains('walking')&&Go2Storage.canWrite",150)
  assert f.evaluate("()=>Go2Storage.mode==='replay'") and cloud_bag()['berry']==4
  log('BEACH',state(f));f.evaluate("()=>document.querySelector('#southPause').click()")
  assert f.evaluate("async()=> (await Go2Storage.flush()).ok");prior=current(f);assert prior['auto'] and len(prior['auto']['p'])==3;log('PAUSE SAVE',{'p':prior['auto']['p'],'hp':prior['auto']['kit']['hp']})
  f.evaluate("()=>{const gl=document.querySelector('body>canvas').getContext('webgl2');window.qaLoss=gl.getExtension('WEBGL_lose_context');if(!qaLoss)throw Error('missing loss extension');qaLoss.loseContext()}")
  f,_=until(tab,"()=>document.querySelector('#goatBoot')?.dataset.state==='lost'&&!document.querySelector('#goatBoot').hidden",40);log('LOST',state(f))
  f.evaluate('()=>qaLoss.restoreContext()');f,_=until(tab,"()=>document.querySelector('#goatBoot')?.dataset.state==='ready'",90);log('RESTORED',state(f))
  # A real network loss blocks gameplay; reconnect must verify server state.
  ctx.set_offline(True);tab.wait_for_function("window.go2CloudPaused===true&&!document.querySelector('#cloudGate').hidden")
  assert f.evaluate("()=>window.go2CloudPaused===true")
  ctx.set_offline(False);tab.wait_for_function("window.Go2CloudGate.ready",timeout=30000)
  # Actual pause-title load. Confirm a different document before inspecting save.
  f.evaluate("()=>document.querySelector('#titleLoad').click()");f.evaluate("()=>document.querySelector('#auto').click()")
  f,_=until(tab,f"()=>performance.timeOrigin!=={prior['timeOrigin']}&&document.querySelector('#goatBoot')?.dataset.state==='ready'&&document.body.classList.contains('walking')&&Go2Storage.canWrite",150)
  f.evaluate("()=>document.querySelector('#southPause').click()");new=current(f);assert new['auto']['p']==prior['auto']['p'] and new['auto']['kit']['hp']==prior['auto']['kit']['hp']
  log('RELOAD',{'p':new['auto']['p'],'hp':new['auto']['kit']['hp'],'mode':new['mode'],'newDocument':new['timeOrigin']!=prior['timeOrigin']})
  assert not errors,errors
  print('GO2 RELEASE SMOKE PASS',flush=True)
 finally:
  print('PAGE ERRORS',json.dumps(errors,ensure_ascii=False),flush=True);ctx.close();browser.close();server.shutdown()
