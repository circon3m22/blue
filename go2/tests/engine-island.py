"""Cross-engine real 3D smoke. Read-only pose observer injected; no state mutation.
Each backend gets a new ephemeral profile. Skip recorded intro only for focused smoke, not game chapters.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import os,threading,sys,json,math,traceback
DEP=Path(__file__).resolve().parents[1];OUT=Path(os.environ.get('GO2_SCREENSHOTS','/tmp'));
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=DEP));s.daemon_threads=True;s.handle_error=lambda *a:None;threading.Thread(target=s.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{s.server_port}/'
engine=sys.argv[1];touch='--touch' in sys.argv;tag=engine+('-touch' if touch else '-pc')+('-fast' if '--fast' in sys.argv else '')
html=(DEP/'index.html').read_text();hook='const seeds=makeBreeze';assert html.count(hook)==1
html=html.replace(hook,'window.qaKeys=[];addEventListener("keydown",e=>qaKeys.push([e.code,e.target.tagName,e.isTrusted]),true);window.qaObserve=()=>({p:k().p.toArray(),frame:t.info.render.frame,view:w.fixed,paused:KordaTitle.active,mission:rescue.chapter,focus:document.hasFocus(),keys:qaKeys.slice(-8),active:document.activeElement?.tagName});'+hook)
with sync_playwright() as pw:
 if engine=='webkit': b=pw.webkit.launch(headless=True,executable_path=os.environ.get('WEBKIT_BIN'))
 else:b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':390 if touch else 780,'height':844 if touch else 900},has_touch=touch,is_mobile=touch,reduced_motion='reduce')
 p.set_default_timeout(120000);errors=[];p.on('pageerror',lambda e: errors.append(str(e)));p.on('crash',lambda _:print('BROWSER CRASH',flush=True))
 p.route('**/*.mp3*',lambda rt:rt.abort()) # no audio test in this smoke
 p.route('**/*.webm*',lambda rt:rt.abort());p.route('**/*.mp4*',lambda rt:rt.abort())
 p.add_init_script("localStorage.setItem('go2.ident.v5.seen','1');localStorage.setItem('go2.pref.resolution','50');localStorage.setItem('go2-south-graphics','1')")
 if '--fast' in sys.argv:p.add_init_script("for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[n]=()=>{}")
 from urllib.parse import urlparse
 p.route('**/*',lambda rt:rt.fulfill(content_type='text/html',body=html) if urlparse(rt.request.url).path in ['/','/index.html'] else rt.fallback())
 # Direct staged chapter entry avoids keeping a discarded title scene in another renderer.
 p.set_viewport_size({'width':844 if touch else 640,'height':390 if touch else 360});p.goto(url+'landscape.html?page=island&query=%3FchapterStart%3Dselect#beach',wait_until='domcontentloaded');f=p.frame_locator('iframe')
 f.locator('#goatBoot[data-state=ready]').wait_for(state='attached',timeout=120000);a=f.locator('html').evaluate('()=>qaObserve()');print('READY',a,flush=True);p.screenshot(path=str(OUT/(tag+'-beach.png')),timeout=30000)
 # Keyboard PC, trusted pointer UI in all variants. Neither writes to the pose.
 if not touch:
  f.locator('body>canvas').first.focus()
  print('FOCUS',f.locator('html').evaluate('()=>qaObserve()'),flush=True)
  for key in ['KeyW','ArrowDown','KeyD']:
   p.keyboard.down(key);p.wait_for_timeout(2000);p.keyboard.up(key)
   z=f.locator('html').evaluate('()=>qaObserve()');print('WALK',key,z,flush=True)
   if math.dist(a['p'],z['p'])>.03:break
  assert math.dist(a['p'],z['p'])>.03,(a,z)
 def click(sel):
  q=f.locator(sel);q.tap() if touch else q.click()
 click('#journal');f.locator('#folio[open]').wait_for(state='visible');p.screenshot(path=str(OUT/(tag+'-map.png')));
 if touch:click('#shutBook')
 else:p.keyboard.press('Escape')
 f.locator('#folio').wait_for(state='hidden');print('MAP PASS',flush=True)
 click('#southPause');f.locator('#saveSlot').wait_for(state='visible');click('#saveSlot');text=f.locator('#saveSlot').inner_text();assert 'сохранена' in text.lower(),text;print('SAVE PASS',text,flush=True)
 p.screenshot(path=str(OUT/(tag+'-pause.png')));assert not errors,errors;print('PASS',tag,'draw calls suppressed' if '--fast' in sys.argv else 'native WebGL',flush=True);b.close()
s.shutdown()
