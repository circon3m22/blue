"""Desktop/mobile Chromium, real island, cage controls and persisted occupation.
A disposable checkpoint supplies a defeated guard squad, teleports between the
courtyard and its outer perimeter, and advances the occupation clock only.
No mock raid manager, direct rescue/loot invocation or shipping test hook."""
import os, threading, importlib.util, time, sys
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from cloud_fixture import CloudFixture,envelope
ROOT=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('capes',ROOT/'tests/south-capes.py')
m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
origin=(ROOT/'index.html').read_text();assert origin.count(m.HOOK)==1
source=origin.replace(m.HOOK,m.HOOK+m.PROBE+'''
window.qaCamp={
 c(){return rescue.raidsOnLand.camps.find(a=>a.id==='legacy-0')},
 place(where){const c=this.c(),p=where==='cage'?c.prisoners[0].p:where==='away'?{x:c.center.x+110,z:c.center.z}:c.center;
 if(!W||!T){if(W)Yt(false);Yt(true,false,Cove.island)}
 const a=where==='cage'?c.center.clone().sub(p):new Z();a.y=0;a.normalize();const x=p.x+1.5*a.x,z=p.z+1.5*a.z;k().p.set(x,questFloor(x,z),z);w.reset(k().p,true)},
 prepare(){const c=this.c();for(const g of c.units){if(!g.hp)continue;g.hp=0;g.silentKill=true;rescue.raidsOnLand.struck(g)}},
 read(){const c=this.c();return {p:k().p.toArray(),cage:c.prisoners[0].p.toArray(),visible:c.group.visible,paused:qt.paused,res:c.data.rescued,once:c.data.everRescued,dead:c.data.dead,cycle:c.data.cycle,t:c.data.respawnAt,alarm:c.data.alarm,waves:c.data.waves,air:c.data.airRaid,expected:c.roles.length,
   quiet:c.data.temporary,guards:c.units.filter(g=>g.hp>0).length,
   stored:JSON.parse(localStorage.getItem('go2.delivery.2')).outposts.find(o=>o.id===c.id).everRescued,cur:rescue.current?.kind,sameCaptive:rescue.current?.kind==='rescueCaptive'&&rescue.current?.camp===c&&rescue.current?.prisoner===0}}
};
''')
class Quiet(ThreadingHTTPServer):
 daemon_threads=True
 def handle_error(self,*args):pass
srv=Quiet(('127.0.0.1',0),partial(m.QuietHandler,directory=ROOT.parent))
threading.Thread(target=srv.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio'])
 for mode in sys.argv[1:] or ['desktop','touch']:
  assert mode in ('desktop','touch'),mode
  mobile=mode=='touch'
  ctx=br.new_context(is_mobile=mobile,has_touch=mobile,viewport={'width':844,'height':390})
  # A disposable account uses the real cloud shell (never reach a production service).
  ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(f'http://127.0.0.1:{srv.server_port}/') or r.request.url.startswith(('blob:','data:')) else r.abort())
  CloudFixture(envelope({'go2.ident.v5.seen':'1'})).install(ctx)
  errs=[];page=ctx.new_page();page.on('pageerror',lambda e:errs.append(str(e)))
  ctx.add_init_script(m.INIT);ctx.add_init_script("window.qaOffset=0;localStorage.setItem('go2.music','off')")
  ctx.route('**/go2/*',lambda r:r.fulfill(content_type='text/html',body=source) if r.request.url.split('?')[0].endswith(('/go2/','/go2/index.html')) else r.fallback())
  ctx.route('**/raids.js*',lambda r:r.fulfill(content_type='application/javascript',body=(ROOT/'raids.js').read_text().replace('api.now||(()=>Date.now())','api.now||(()=>Date.now()+window.qaOffset)')))
  ctx.route('**/audio/**',lambda r:r.fulfill(status=404,body=''))
  page.goto(f'http://127.0.0.1:{srv.server_port}/go2/?chapterStart=select#beach',wait_until='commit')
  # The phone may replace the top-level document with the landscape host
  # after navigation. Detect a ready playable frame rather than a URL.
  start=time.monotonic();f=None
  while not f and time.monotonic()-start<180:
   for candidate in page.frames:
    try:
     if candidate.evaluate("!!window.qaCamp&&document.querySelector('#goatBoot')?.dataset.state==='ready'"):
      f=candidate;break
    except Exception:pass
   if not f:page.wait_for_timeout(250)
  assert f,('game boot failed',[(candidate.url) for candidate in page.frames],errs)
  f.evaluate("qaCamp.place('away')");f.wait_for_function('qaCamp.read().guards>0')
  f.evaluate("qaCamp.prepare();qaCamp.place('cage')");m.frames(f,3);print('AT CAGE',mobile,f.evaluate('qaCamp.read()'),flush=True);f.wait_for_function("qaCamp.read().cur==='rescueCaptive'&&!document.querySelector('#rescue button.gold:not(#rescueHint)').hidden")
  print('INPUT',f.url,f.evaluate("[document.querySelector('#fieldCarry').hidden,document.querySelector('#rescue > button.gold').textContent,document.activeElement?.tagName]"),flush=True)
  page.bring_to_front()
  if mobile:f.locator('#rescue > button.gold').tap()
  else:
   # The BLUE shell initially owns keyboard focus, not the embedded scene.
   # Focus an actual in-game control; only the real E key activates rescue.
   f.locator('#rescue > button.gold').focus()
   assert f.evaluate('document.hasFocus()')
   page.keyboard.press('e')
  m.frames(f,3);print('AFTER RESCUE',mobile,f.evaluate('qaCamp.read()'),flush=True)
  f.wait_for_function('qaCamp.read().quiet&&qaCamp.read().stored===1')
  f.evaluate("window.qaOffset+=200000");m.frames(f,3);assert f.evaluate('qaCamp.read().t===0')
  f.evaluate("qaCamp.place('away')");f.wait_for_function('qaCamp.read().t>0')
  f.evaluate("window.qaOffset+=181000;qaCamp.place('center')");f.wait_for_function('qaCamp.read().t===0');assert f.evaluate('qaCamp.read().cycle===0&&qaCamp.read().guards===0')
  f.evaluate("qaCamp.place('away')");f.wait_for_function('qaCamp.read().t>0')
  f.evaluate("window.qaOffset+=181000");f.wait_for_function('qaCamp.read().cycle===1')
  f.evaluate("qaCamp.place('cage')");f.wait_for_function('qaCamp.read().guards>0')
  m.frames(f,3);result=f.evaluate('qaCamp.read()');print('RETURNED',mobile,result,flush=True);assert result['res']==1 and result['once']==1 and result['stored']==1 and not result.get('sameCaptive')
  assert not errs,errs;print('PASS',('touch' if mobile else 'desktop'),result,flush=True);ctx.close()
 br.close()
srv.shutdown()
