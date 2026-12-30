"""Independent cross-browser winter checkpoint smoke. Real menu/pause/save/input.
The optional --fast instrument suppresses rasterization only, not game logic or saves.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
import os,threading,sys,json,math,traceback
src=Path(__file__).resolve().parents[1];out=Path(os.environ.get('GO2_SCREENSHOTS','/tmp'))
backend=sys.argv[1];touch='--touch' in sys.argv;fast='--fast' in sys.argv
name=backend+'-winter-'+('touch' if touch else 'pc')+('-fast' if fast else '')
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=src));s.daemon_threads=True;s.handle_error=lambda *a:None;threading.Thread(target=s.serve_forever,daemon=True).start();url=f'http://127.0.0.1:{s.server_port}/'
with sync_playwright() as pw:
 b=pw.webkit.launch(executable_path=os.environ.get('WEBKIT_BIN')) if backend=='webkit' else pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader'])
 p=b.new_page(viewport={'width':844 if touch else 640,'height':390 if touch else 360},has_touch=touch,is_mobile=touch,reduced_motion='reduce')
 p.set_default_timeout(120000);errors=[];p.on('pageerror',lambda e: errors.append(str(e)));p.on('crash',lambda _:print('BROWSER CRASH',flush=True))
 p.route('**/*.mp3*',lambda rt:rt.abort()) # separate audio tests elsewhere
 p.add_init_script("localStorage.setItem('go2.ident.v5.seen','1');localStorage.setItem('go2.pref.resolution','50')")
 if fast:p.add_init_script("for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[n]=()=>{}")
 p.goto(url+'landscape.html?page=winter&query=%3FchapterStart%3Dselect#chapter:journal',wait_until='domcontentloaded');f=p.frame_locator('iframe');f.locator('#goatBoot[data-state=ready]').wait_for(state='attached',timeout=120000)
 def image(tag):p.screenshot(path=str(out/(name+'-'+tag+'.png')),timeout=30000)
 def click(sel):
  q=f.locator(sel);q.tap() if touch else q.click()
 def state():return f.locator('html').evaluate('()=>({doc:performance.timeOrigin,stage:localStorage["go2.winter.1"],campaign:localStorage["go2.campaign.1"],title:document.body.classList.contains("at-title"),boot:document.querySelector("#goatBoot").dataset.state})')
 print('READY',state(),flush=True);image('scene')
 click('#pause');f.locator('#saveSlot').wait_for(state='visible');click('#saveSlot');assert 'сохранена' in f.locator('#saveSlot').inner_text().lower();image('save')
 click('#titleLoad');f.locator('#auto').wait_for(state='visible');print('AUTOSLOT',f.locator('#auto').inner_text(),flush=True);assert 'Рация' in f.locator('#auto').inner_text();a=state();click('#auto')
 f.locator('#goatBoot[data-state=ready]').wait_for(state='attached',timeout=120000);f.locator('#titleScene').wait_for(state='hidden');z=state();assert z['doc']!=a['doc'] and z['stage']==a['stage'] and not z['title'],(a,z);print('LOADED',a,z,flush=True);image('loaded')
 assert not errors,errors;print('PASS',name,'synthetic test profile; '+('draw suppressed' if fast else 'native WebGL rendered'),flush=True);b.close()
s.shutdown()
