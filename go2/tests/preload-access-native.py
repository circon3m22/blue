"""Normal GO2 entry and mutable root release policy, verified account fixtures.
This exercises the actual cloud shell and child without production accounts or
production RPCs. The same game HTML stays installed when the switch changes.
CHROME=/path/to/chromium python go2/tests/preload-access-native.py [--touch]
"""
import os,json,re,sys,threading
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
from cloud_fixture import CloudFixture,A,KEY,envelope
ROOT=Path(__file__).resolve().parents[2]
POLICY=(ROOT/'launcher/go2-access.js').read_text(encoding='utf-8')
TOUCH='--touch' in sys.argv
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=ROOT));server.daemon_threads=True
server.handle_error=lambda *a:None
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/go2/'
stored=envelope({'go2.campaign.1':'winter','go2.ident.v5.seen':'1','go2.armory.1':'{"bag":{"berry":17},"clips":[0,0,0,0,0,0,0,0]}'})
old='{"bag":{"thermalHeart":1,"berry":8},"clips":[0,0,0,0,0,0,0,0]}'
def prepare(browser,f,verified_email,legacy=False,mode='preload'):
 context=browser.new_context(viewport={'width':844,'height':390},has_touch=TOUCH,is_mobile=TOUCH)
 context.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base.rsplit('/go2/',1)[0]) or r.request.url.startswith(('blob:','data:')) else r.abort())
 f.install(context,verified_email=verified_email)
 context.add_init_script("""window.qaNative=window.localStorage;localStorage.setItem('go2-south-graphics','1');localStorage.setItem('go2.pref.resolution','50');localStorage.setItem('go2.music','off')""")
 if legacy:context.add_init_script("if (!localStorage.getItem('qa.seed.once')){localStorage.setItem('qa.seed.once','1');localStorage.setItem('go2.armory.1',"+json.dumps(old)+")}")
 policy={'mode':mode,'requests':[]}
 def response(route):
  policy['requests'].append(route.request.url)
  assert 'fresh=' in route.request.url
  if policy['mode']=='unavailable':return route.abort()
  body=re.sub(r"const audience='[^']+';", "const audience='"+policy['mode']+"';", POLICY)
  route.fulfill(status=200,content_type='application/javascript',body=body)
 context.route('**/go2-access.js*',response)
 return context,policy
def enter(p,path=''):
 p.goto(base+path,wait_until='domcontentloaded',timeout=90000)
def no_frame(p):
 assert p.evaluate("!window.go2CloudFrameReady&&!document.querySelector('iframe').hasAttribute('src')")
def unlocked(p):
 p.wait_for_function("window.go2CloudFrameReady&&Go2Storage.status.canWrite&&document.querySelector('iframe').hasAttribute('src')",timeout=60000)
def press(locator): locator.tap() if TOUCH else locator.click()
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--no-sandbox','--mute-audio'])
 f=CloudFixture(stored);before=f.state(A)
 ctx,policy=prepare(br,f,'ordinary@example.test',legacy=True);p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 # Direct island, winter, and explicit chapter routes cannot bypass preload.
 for path in ['#beach','winter.html#intro:approach','landscape.html?page=island&query=?chapterStart%3Dselect#beacon']:
  enter(p,path);p.locator('#cloudGateTitle',has_text='Игра ещё не вышла').wait_for(timeout=30000)
  no_frame(p);assert f.requests==[] and f.state(A)==before
  assert p.evaluate("qaNative.getItem('go2.armory.1')")==old and not p.locator('#cloudGateImport').is_visible()
  assert json.loads(p.evaluate("(k)=>qaNative.getItem(k)",KEY))['user']['email']=='gazan@knopik.local' # untrusted browser metadata
 print('ORDINARY: all direct routes closed, no save RPC or migration (even local spoofed reviewer email)',flush=True)
 # Flip only the separately fetched root policy and retry the unchanged page.
 # No game asset/hash update is needed to open the existing installed pack.
 enter(p);p.locator('#cloudGateTitle',has_text='Игра ещё не вышла').wait_for(timeout=30000)
 prior=policy['requests'][-1];policy['mode']='blue-accounts';press(p.locator('#cloudGateRetry'))
 p.locator('#cloudGateTitle',has_text='Найден старый прогресс').wait_for(timeout=30000)
 assert policy['requests'][-1]!=prior and f.requests==[(A,'blue_go2_load')]
 assert p.evaluate("qaNative.getItem('go2.armory.1')")==old
 press(p.locator('#cloudGateSkip'));unlocked(p)
 assert not errors,errors;print('RELEASE: same direct page reloaded fresh policy; ordinary account enters without deleting original legacy',flush=True)
 ctx.close()
 # Verified Gazan may enter the exact preloaded build.
 f=CloudFixture(stored);ctx,_=prepare(br,f,'GAZAN@KNOPIK.LOCAL');p=ctx.new_page();enter(p);unlocked(p)
 assert f.requests and f.requests[0]==(A,'blue_go2_load')
 print('REVIEWER: verified case-insensitive reviewer enters before release',flush=True);ctx.close()
 # Missing policy is an honest access failure even for Gazan.
 f=CloudFixture(stored);ctx,_=prepare(br,f,'gazan@knopik.local',legacy=True,mode='unavailable');p=ctx.new_page();enter(p)
 p.locator('#cloudGateText',has_text='Не удалось получить правила доступа').wait_for(timeout=30000)
 no_frame(p);assert not f.requests;assert p.evaluate("qaNative.getItem('go2.armory.1')")==old
 print('MISSING POLICY: fail closed; no migration or save hydration',flush=True);ctx.close()
 # First connect was offline even before cloud-store could await its failed
 # policy fetch. A single Retry after reconnection must fetch a new policy,
 # not require two taps to discover that the old promise resolved to null.
 f=CloudFixture(stored);ctx,policy=prepare(br,f,'gazan@knopik.local',mode='unavailable')
 ctx.add_init_script("""window.qaOffline=sessionStorage.getItem('qa.online')!=='1';Object.defineProperty(navigator,'onLine',{get:()=>!window.qaOffline})""")
 p=ctx.new_page();enter(p);p.wait_for_function("Go2Storage.status.state==='offline'",timeout=30000)
 p.wait_for_function("async()=> (await window.BlueGo2AccessReady)===null",timeout=30000)
 no_frame(p);assert not f.requests
 policy['mode']='preload';p.evaluate("window.qaOffline=false;sessionStorage.setItem('qa.online','1')")
 press(p.locator('#cloudGateRetry'))
 p.wait_for_function("window.go2CloudFrameReady&&Go2Storage.status.canWrite",timeout=10000)
 assert len(policy['requests'])>=2 and f.requests[0]==(A,'blue_go2_load')
 print('COLD RECONNECT: one retry after network recovery reloads unavailable policy; reviewer enters',flush=True)
 ctx.close();br.close();server.shutdown()
