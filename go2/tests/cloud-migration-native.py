"""Public GO2 entry gate + actual save-store/cloud-store, synthetic account/CAS.
Playwright uses native browser storage in separate contexts, no live BLUE traffic.
The title renderer is allowed to initialize. Does not do physical gameplay/FPS."""
import os,sys,threading,copy,json,time
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get('GO2_TEST_ROOT',str(Path(__file__).resolve().parents[2])))
TOUCH=os.environ.get('GO2_QA_TOUCH')=='1'
sys.path.insert(0,str(ROOT/'go2/tests'))
from cloud_fixture import CloudFixture,A,B,KEY,HOST,session,envelope
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=ROOT));srv.daemon_threads=True;srv.handle_error=lambda *a:None
threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}/go2/'
old=json.dumps({'bag':{'berry':17},'thermalHearts':6})
foreign=f'blue:save:{B}:go2:go2.armory.1'
def prepare(br,fixture,uid=A,auth=True,legacy=None):
 ctx=br.new_context(viewport={'width':844,'height':390},has_touch=TOUCH,is_mobile=TOUCH)
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base.rsplit('/go2/',1)[0]) or r.request.url.startswith(('blob:','data:')) else r.abort())
 fixture.install(ctx,uid,auth)
 ctx.add_init_script("""window.qaNative=window.localStorage;
 for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[n]=()=>{};
 localStorage.setItem('go2-south-graphics','1');localStorage.setItem('go2.pref.resolution','50');localStorage.setItem('go2.music','off');
 """)
 if legacy is not None:ctx.add_init_script("if (!localStorage.getItem('qa.seed.once')){localStorage.setItem('qa.seed.once','1');for(const [k,v] of Object.entries("+json.dumps(legacy)+"))localStorage.setItem(k,v)}")
 return ctx
def shell(page,path=''):
 page.goto(base+path,wait_until='commit',timeout=120000)
 page.locator('#cloudGate').wait_for(state='attached',timeout=120000)
 page.wait_for_function("window.Go2Storage&&Go2Storage.status.state!=='loading'",timeout=60000)
def waitReady(p):
 p.wait_for_function("window.go2CloudFrameReady&&Go2Storage.status.canWrite",timeout=60000)
def native(p,k):return p.evaluate("(k)=>qaNative.getItem(k)",k)
def press(button):return button.tap() if TOUCH else button.click()
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.environ.get('CHROME','/usr/bin/chromium'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--no-sandbox','--mute-audio'])
 f=CloudFixture()
 # Direct URL without verified account: no game world or local save.
 ctx=prepare(br,f,auth=False);p=ctx.new_page();shell(p,'#beach')
 assert p.evaluate("!window.go2CloudFrameReady&&!document.querySelector('iframe').hasAttribute('src')")
 assert p.evaluate("Go2Storage.status.state")=='signedout';assert native(p,'go2.save.store.v2') is None
 print('SIGNED OUT: direct route stayed locked, no local save',flush=True)
 # If the user signs into BLUE in a second tab while the cold gate is open,
 # explicit Retry must start a fresh cloud client, never reuse the fenced one.
 ctx.route(base+'signin-fixture',lambda r:r.fulfill(status=200,content_type='text/html',body='<meta charset=utf-8>'))
 signin=ctx.new_page();signin.goto(base+'signin-fixture',wait_until='commit')
 signin.evaluate('(s)=>localStorage.setItem('+json.dumps(KEY)+',JSON.stringify(s))',session(A))
 press(p.locator('#cloudGateRetry'));p.wait_for_function('window.go2CloudFrameReady&&Go2Storage.status.canWrite',timeout=12000)
 assert p.evaluate('Go2Storage.status.userId')==A and f.state(B)['revision']==0
 print('SIGNED IN ELSEWHERE: explicit retry opened the verified account; other account untouched',flush=True)
 ctx.close();f=CloudFixture()
 # Native legacy choice, offline first attempt, ACK and exact local removal.
 ctx=prepare(br,f,legacy={'go2.armory.1':old,'go2.ident.v5.seen':'1',foreign:'FOREIGN!'})
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 shell(p);p.locator('#cloudGateImport').wait_for(state='visible')
 assert native(p,'go2.armory.1')==old and f.state(A)['revision']==0
 f.reject=True;press(p.locator('#cloudGateImport'))
 p.wait_for_function("!document.querySelector('#cloudGateImport').disabled",timeout=40000)
 assert native(p,'go2.armory.1')==old and not p.evaluate('window.go2CloudFrameReady')
 f.reject=False;press(p.locator('#cloudGateImport'));waitReady(p)
 assert json.loads(f.state(A)['save']['branches']['campaign']['go2.armory.1'])['bag']['berry']==17
 assert native(p,'go2.armory.1') is None and native(p,foreign)=='FOREIGN!'
 assert native(p,'go2.ident.v5.seen') is None and native(p,'go2.save.store.v2') is None

 # Wait for the actual game child to boot and flush its first campaign change.
 # Testing only the gate's successful migration ACK would miss destructive
 # initialization that runs moments later when a legacy bag has no phase.
 p.wait_for_function("window.go2CloudFrameReady&&localStorage.getItem('go2.campaign.1')==='winter'",timeout=90000)
 assert p.evaluate("Go2Storage.flush()")['ok']
 assert json.loads(f.state(A)['save']['branches']['campaign']['go2.armory.1'])['bag']['berry']==17
 assert native(p,'go2.armory.1') is None and native(p,foreign)=='FOREIGN!'
 assert json.loads(f.state(A)['save']['branches']['campaign']['go2.armory.1'])['thermalHearts']==6
 print('BOOT: original markerless inventory survived actual child startup and second server acknowledgement',flush=True)
 # Actual persistent shell localStorage facade accepts an arbitrary GO2 key.
 p.evaluate("localStorage.setItem('go2.qa.progress','arbitrary progress');localStorage.setItem('go2.pref.resolution','60')")
 assert p.evaluate("Go2Storage.flush()")['ok'];assert native(p,'go2.qa.progress') is None
 assert f.state(A)['save']['branches']['campaign']['go2.qa.progress']=='arbitrary progress'
 assert native(p,'go2.pref.resolution')=='60'
 print('LEGACY: failure retained all bytes; confirmed cloud migration removed only own bytes, arbitrary progression no local write',flush=True)
 # An active game loses its connection: the gate freezes immediately and
 # the one in-memory update is not reported as durable until reconnect.
 ctx.set_offline(True);p.wait_for_function("window.go2CloudPaused",timeout=30000)
 p.evaluate("localStorage.setItem('go2.qa.pending','pending in RAM')")
 assert not p.evaluate("Go2Storage.flush()")['ok']
 assert native(p,'go2.qa.pending') is None and 'go2.qa.pending' not in f.state(A)['save']['branches']['campaign']
 ctx.set_offline(False);p.wait_for_function("Go2Storage.status.canWrite&&!window.go2CloudPaused",timeout=30000)
 assert p.evaluate("Go2Storage.flush()")['ok']
 assert f.state(A)['save']['branches']['campaign']['go2.qa.pending']=='pending in RAM' and native(p,'go2.qa.pending') is None
 print('OFFLINE: overlay froze active shell, pending save stayed only in RAM, reconnect confirmed server',flush=True)
 # Separate browser context on same account loads the actual remote progress.
 ctx2=prepare(br,f);q=ctx2.new_page();shell(q);waitReady(q)
 assert q.evaluate("localStorage.getItem('go2.qa.progress')")=='arbitrary progress'
 p.evaluate("localStorage.setItem('go2.qa.progress','first device')")
 assert p.evaluate("Go2Storage.flush()")['ok']
 q.evaluate("try{localStorage.setItem('go2.qa.progress','stale second device')}catch(e){}")
 stale=q.evaluate("Go2Storage.flush()")
 assert not stale['ok'] and q.evaluate("Go2Storage.status.state")=='readonly',(stale,q.evaluate("Go2Storage.status"))
 assert f.state(A)['save']['branches']['campaign']['go2.qa.progress']=='first device'
 assert native(q,'go2.qa.progress') is None
 print('CAS: second device read first save; stale second update rejected, remote intact',flush=True)
 ctx2.close()
 # Changing BLUE identity in a different same-origin tab fences old shell.
 ctx.route(base+'auth-fixture',lambda r:r.fulfill(status=200,content_type='text/html',body='<meta charset=utf-8>'))
 auth_page=ctx.new_page();auth_page.goto(base+'auth-fixture',wait_until='commit')
 auth_page.evaluate("(s)=>localStorage.setItem("+json.dumps(KEY)+",JSON.stringify(s))",session(B))
 p.wait_for_function("Go2Storage.status.state==='signedout'",timeout=30000)
 assert p.evaluate("(()=>{try{Go2Storage.exportSave();return false}catch{return true}})()")
 assert p.evaluate('window.go2CloudPaused');assert f.state(B)['revision']==0 and native(p,foreign)=='FOREIGN!'
 print('SWITCH: old account frozen, old draft inaccessible, other account untouched',flush=True)
 print('page errors:',errors,flush=True)
 assert not errors,errors
 ctx.close();br.close();srv.shutdown()
