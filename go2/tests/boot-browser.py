"""Real browser test of startup error overlay and recovery. No game/player state changes.
Run: CHROME=/path/to/chromium python go2/tests/boot-browser.py [--mobile] [--loss] [--webkit].
The --loss case uses the actual WEBGL_lose_context extension and real rendering.
The default simulates an unsupported GPU by launching Chromium with --disable-webgl.
WebKit uses the standard canvas API fault injection (getContext returns null). Set WEBKIT_BIN when using custom WPE.
"""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
from functools import partial
import os,threading,sys,json
from cloud_fixture import CloudFixture,envelope
SRC=Path(__file__).resolve().parents[1]
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
class S(ThreadingHTTPServer):
 daemon_threads=True
 def handle_error(self,*a):pass
server=S(('127.0.0.1',0),partial(H,directory=SRC))
threading.Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}/'
mobile='--mobile' in sys.argv
loss='--loss' in sys.argv
webkit='--webkit' in sys.argv
args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader']
if not loss:args.append('--disable-webgl')
out=Path(os.environ.get('GO2_SCREENSHOTS','/tmp'))
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=os.environ.get('WEBKIT_BIN')) if webkit else pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=args)
 p=b.new_page(viewport=dict(width=844 if mobile else 640,height=390 if mobile else 360),has_touch=mobile,reduced_motion='reduce')
 p.set_default_timeout(120000)
 CloudFixture(envelope({'go2.ident.v5.seen':'1','go2.campaign.1':'winter'})).install(p.context)
 if webkit and not loss:p.add_init_script("const nativeContext=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){if(type.startsWith('webgl'))return null;return nativeContext.call(this,type,...args)}")
 # Inspect only the actual drawing-context API; no simulated scene state.
 if loss:
  p.add_init_script("""(()=>{const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){const c=original.call(this,type,...args);if(c&&type==='webgl2')window.qaWebGL=c;return c}})()""")
 prefix='landscape.html?page='
 def frame(page):
  p.goto(base+prefix+page+('#intro:approach' if page=='winter' else '&query=%3FchapterStart%3Dselect#beach'),wait_until='domcontentloaded')
  f=p.frame_locator('iframe');f.locator('#goatBoot').wait_for(state='attached');return f
 def target(f,selector):
  n=f.locator(selector)
  assert n.is_visible(),selector
  return n.evaluate('e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}')
 def snapshot(f):
  return f.locator('#goatBoot').evaluate('e=>({state:e.dataset.state,hidden:e.hidden,root:document.documentElement.className,opening:getComputedStyle(document.documentElement,":after").content,label:e.innerText})')
 def state(f,st):f.locator('#goatBoot[data-state="'+st+'"]').wait_for(state='attached')
 def click(n): n.tap() if mobile else n.click()
 def shot(name):p.screenshot(path=str(out/('boot-'+('webkit-' if webkit else '')+('touch' if mobile else 'desktop')+'-'+name+'.png')))
 if loss:
  f=frame('winter');state(f,'ready')
  gl=f.locator('html').evaluate('()=>!!window.qaWebGL?.getExtension("WEBGL_lose_context")');assert gl
  f.locator('html').evaluate('()=>{window.qaLost=qaWebGL.getExtension("WEBGL_lose_context");qaLost.loseContext()}')
  state(f,'lost');assert target(f,'#goatBootReload') and target(f,'#bootExit');print('LOST',json.dumps(snapshot(f),ensure_ascii=False),flush=True);shot('lost')
  f.locator('html').evaluate('()=>qaLost.restoreContext()');state(f,'ready')
  result=snapshot(f);assert result['hidden'] and 'boot-interrupted' not in result['root'];print('RESTORE',json.dumps(result,ensure_ascii=False),flush=True)
 else:
  f=frame('winter');state(f,'error');assert target(f,'#goatBootReload') and target(f,'#bootExit');print('WINTER',json.dumps(snapshot(f),ensure_ascii=False),flush=True);shot('no-webgl-winter')
  # The old document already has data-state=error. Wait for the retry navigation first.
  winter=p.locator('iframe').element_handle().content_frame()
  click(f.locator('#goatBootReload'))
  winter.wait_for_url('**/winter.html?**go2.retry=**',wait_until='domcontentloaded',timeout=30000)
  # The iframe navigates; an error on the new document is allowed on the disabled GPU.
  state(f,'error');retry=f.locator('html').evaluate('()=>location.href');assert 'go2.retry=' in retry and retry.endswith('#intro:approach'),retry
  click(f.locator('#bootExit'));f.locator('#titleScene').wait_for(state='visible');print('RETRY RETURN',retry,flush=True)
  f=frame('island');state(f,'error');assert target(f,'#goatBootReload') and target(f,'#bootExit');print('ISLAND',json.dumps(snapshot(f),ensure_ascii=False),flush=True);shot('no-webgl-island')
 b.close()
server.shutdown()
