"""Public GO2 entry -> isolated chapter replay -> lighthouse, diary and map.
Uses native Chromium/input and a synthetic BLUE account, never the live service.
CHROME=/usr/bin/chromium python go2/tests/story-release-native.py [--touch]
"""
import json, os, sys, threading
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from cloud_fixture import CloudFixture,envelope
ROOT=Path(__file__).resolve().parents[2]
class H(SimpleHTTPRequestHandler):
 def log_message(self,*args):pass
class S(ThreadingHTTPServer):
 daemon_threads=True
 def handle_error(self,*args):pass
srv=S(('127.0.0.1',0),partial(H,directory=ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}/go2/';touch='--touch' in sys.argv
prior=json.dumps({'version':1,'entries':[{'id':'campaign-only','title':'После финала','text':'Секрет кампании.','type':'clue','at':1}]})
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-angle=swiftshader','--mute-audio'])
 ctx=br.new_context(viewport={'width':844 if touch else 704,'height':390 if touch else 396},device_scale_factor=1,has_touch=touch,is_mobile=touch)
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) or r.request.url.startswith(('blob:','data:')) else r.abort())
 f=CloudFixture(envelope({'go2.campaign.1':'island','go2.ident.v5.seen':'1','go2.storyjournal.1':prior}));f.install(ctx)
 ctx.add_init_script("localStorage.setItem('go2.pref.resolution','50');localStorage.setItem('go2-south-graphics','1');localStorage.setItem('go2.music','off')")
 p=ctx.new_page();p.set_default_timeout(60000);errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
 try:
  p.goto(base+'?chapterStart=select#beacon',wait_until='commit')
  box=p.frame_locator('iframe').first
  action=box.locator('#beaconFinale .act');action.wait_for(state='visible',timeout=150000)
  world=action.element_handle().owner_frame()
  print('ENTRY',world.url,action.inner_text(),flush=True)
  assert world.evaluate('Go2Storage.mode')=='replay'
  assert not world.evaluate("StoryJournal.entries.some(e=>e.id==='campaign-only')")
  assert 'пластину' in action.inner_text()
  def press(el):el.tap() if touch else el.click()
  press(action);d=world.locator('#beaconDialogue');d.wait_for(state='visible')
  for i in range(3):press(d.locator('button'))
  d.wait_for(state='detached')
  world.wait_for_function("StoryJournal.entries.some(e=>e.id==='beacon-step1'&&e.text.includes('архиве'))")
  print('ARCHIVE',world.evaluate("StoryJournal.entries.filter(e=>e.id==='beacon-step1')"),flush=True)
  atlas=world.locator('#journal');press(atlas);chart=world.locator('#beaconFinale canvas');chart.wait_for(state='visible');press(chart);chart.wait_for(state='hidden')
  print('MAP opens/closes',flush=True)
  # This is the actual game save mirror, not a localStorage substitute.
  assert world.evaluate('async()=> (await Go2Storage.flush()).ok')
  branches=f.state()['save']['branches'];assert branches['campaign']['go2.storyjournal.1']==prior
  replay=json.loads(branches['replay']['go2.storyjournal.1'])['entries']
  assert any(e['id']=='beacon-step1' and 'архиве' in e['text'] for e in replay)
  assert all(e['id']!='campaign-only' for e in replay) and not errors,(replay,errors)
  print('PASS: replay objective synced, campaign diary unchanged; errors',errors,flush=True)
 finally:
  ctx.close();br.close();srv.shutdown()
