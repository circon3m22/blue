"""Lightweight native title and wrapper route checks; no game world WebGL required.
CHROME=/path/to/chromium python go2/tests/ux-shell.py
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright
import os,json
ROOT=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
 def copyfile(self,source,outputfile):
  try:super().copyfile(source,outputfile)
  except (BrokenPipeError,ConnectionResetError):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)));server.daemon_threads=True;Thread(target=server.serve_forever,daemon=True).start()
base='http://127.0.0.1:'+str(server.server_port)+'/go2/'
out=os.getenv('GO2_UX_EVIDENCE');
def shot(p,name):
 if out:p.screenshot(path=str(Path(out)/(name+'.png')))
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,args=['--disable-webgl','--no-sandbox','--disable-dev-shm-usage','--mute-audio'])
 mobile=b.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2,reduced_motion='reduce')
 errors=[];mobile.on('pageerror',lambda e: errors.append(str(e)))
 mobile.goto(base,wait_until='commit');f=mobile.frame_locator('iframe').first;f.locator('#gameStart').wait_for(timeout=40000)
 assert mobile.locator('#turnDevice[open]').count()==0
 assert not f.locator('#goatBoot').is_visible()
 assert mobile.evaluate('()=>!document.querySelector("iframe").inert')
 shot(mobile,'ux-portrait-title')
 f.locator('#titleOptions').tap();settings=f.locator('#goSettings');settings.wait_for();shot(mobile,'ux-portrait-settings')
 for name in ['audio','video','controls']:
  settings.locator('[data-tab='+name+']').tap();assert settings.locator('#prefs-'+name).is_visible()
 assert '1–8' in settings.locator('#prefs-controls dl').inner_text() or 'Свайп' in settings.locator('#prefs-controls dl').inner_text()
 settings.locator('.leave').tap();settings.wait_for(state='hidden')
 f.locator('#titleJournal').scroll_into_view_if_needed();f.locator('#titleJournal').tap();f.locator('#storyJournal[open]').wait_for();shot(mobile,'ux-portrait-journal')
 f.locator('[data-journal-tab=radio]').tap();assert 'Сообщения' in f.locator('.journalEmpty').inner_text();f.locator('#storyJournal header button').tap()
 f.locator('#gameStart').scroll_into_view_if_needed();f.locator('#gameStart').tap();mobile.locator('#turnDevice[open]').wait_for();assert mobile.evaluate('()=>document.querySelector("iframe").inert')
 shot(mobile,'ux-rotate-on-play')
 mobile.locator('#turnMenu').tap();mobile.locator('#turnDevice[open]').wait_for(state='hidden');f.locator('#gameStart').wait_for()
 assert not mobile.evaluate('()=>document.fullscreenElement!==null')
 assert not errors,errors
 print('PORTRAIT PASS (title, settings, journal, rotate on Play, cancel, no automatic fullscreen)',flush=True)
 mobile.close()
 # Browser disabled renderer should expose the native boot error on each route.
 # This validates actual document navigation without loading a second heavy world.
 p=b.new_page(viewport={'width':844,'height':390},has_touch=True,is_mobile=True,reduced_motion='reduce')
 p.add_init_script("localStorage.setItem('go2.ident.v5.seen','1');localStorage.setItem('go2.campaign.1','island')")
 p.goto(base+'?v=ux-smoke&go2.r=R3&go2.retry=123#beach',wait_until='commit');f=p.frame_locator('iframe').first
 f.locator('#goatBoot[data-state=error]').wait_for(timeout=40000)
 first=f.locator('body').evaluate('()=>({url:location.href,t:performance.timeOrigin})');assert first['url'].endswith('#beach') and 'v=ux-smoke' in first['url'] and 'go2.r=R3' in first['url'] and 'go2.retry=123' in first['url'],first
 p.evaluate("()=>location.hash='#forest'")
 f.locator('body').evaluate('()=>location.href')
 p.wait_for_function("document.querySelector('iframe').contentWindow.location.hash==='#forest'&&document.querySelector('iframe').contentWindow.performance.timeOrigin!=="+str(first['t']),timeout=40000)
 f.locator('#goatBoot[data-state=error]').wait_for(timeout=40000)
 after=f.locator('body').evaluate('()=>({url:location.href,t:performance.timeOrigin})');assert after['url'].endswith('#forest') and 'v=ux-smoke' in after['url'] and 'go2.r=R3' in after['url'] and 'go2.retry=123' in after['url'] and first['t']!=after['t'],after
 p.go_back(wait_until='commit')
 p.wait_for_function("document.querySelector('iframe').contentWindow.location.hash==='#beach'&&document.querySelector('iframe').contentWindow.performance.timeOrigin!=="+str(after['t']),timeout=40000)
 back=f.locator('body').evaluate('()=>performance.timeOrigin');p.go_forward(wait_until='commit')
 p.wait_for_function("document.querySelector('iframe').contentWindow.location.hash==='#forest'&&document.querySelector('iframe').contentWindow.performance.timeOrigin!=="+str(back),timeout=40000)
 print('WRAPPER HASH/BACK/FORWARD PASS',first,after,flush=True)
 p.close();b.close()
server.shutdown()
