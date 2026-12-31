"""Native raid HUD regression on desktop and small mobile landscape.
Uses a disposable authenticated fixture, actual world/raid simulation and
real input at a captive cage; no production test hook or network access.
CHROME=/path/to/chromium python go2/tests/raid-hud-native.py [touch|desktop]
GO2_RAID_HUD_OUT=/tmp/raid-hud optionally stores proof screenshots.
"""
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
 c(){return rescue.raidsOnLand.camps.find(a=>a.spec.size==='large')},
 alarm(){const c=this.c();rescue.raidsOnLand.signalNoise(c.units[0].p,20,'shot')},
 hearts(){for(let i=0;i<6;i++)Arsenal.gainThermal();Arsenal.renderThermalHearts()},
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
  page.goto(f'http://127.0.0.1:{srv.server_port}/go2/?chapterStart=select#mission2',wait_until='commit')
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
  f.evaluate("qaCamp.place('center')");f.wait_for_function("!document.querySelector('#campStatus').hidden&&qaCamp.read().guards>0")
  f.evaluate("qaCamp.alarm();window.qaOffset+=20000")
  f.wait_for_function("document.querySelector('#campStatus').dataset.stage==='alarm'")
  snap="""()=>{
    const selectors=['#campStatus','#southVitals','#southHeaderActions','#shieldCount','#ammo','#fieldTools',
      '#saveHealthNotice','#goatPostModeStatus','#rescue > button.gold','#southPad','#southTouchActions','#rescue .panel'];
    const row={vw:innerWidth,vh:innerHeight};
    for(const s of selectors){const e=document.querySelector(s);if(!e)continue;
      const r=e.getBoundingClientRect(),c=getComputedStyle(e);
      if(r.width&&r.height&&c.visibility==='visible')row[s]={x:r.x,y:r.y,w:r.width,h:r.height};
    }
    const a=row['#campStatus'];row.overlap=[];
    if(a)for(const [k,b] of Object.entries(row)){if(!b||!Number.isFinite(b.x)||k==='#campStatus')continue;
      if(Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x)>.5&&Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y)>.5)row.overlap.push(k)
    }
    const camp=document.querySelector('#campStatus'),source=document.querySelector('#rescue .panel span'),mission=camp.querySelector('.campMission span');
    row.campText=camp.textContent;
    const prefix=camp.querySelector('b').textContent.split(' · ')[0]+' · ';
    row.source=source.textContent.startsWith(prefix)?source.textContent.slice(prefix.length):source.textContent;
    row.merged=mission&&!mission.hidden?mission.textContent:'';
    return row
  }"""
  def check(w,h,label):
   page.set_viewport_size({'width':w,'height':h});m.frames(f,5)
   row=f.evaluate(snap);a=row.get('#campStatus')
   assert a and '#rescue .panel' not in row,('not one card',row)
   assert row['source']==row['merged'],('mission text lost',row)
   assert not row['overlap'],('HUD overlap',row)
   assert a['x']>=-1 and a['x']+a['w']<=w+1 and a['y']>=-1 and a['y']+a['h']<=h+1,('offscreen',row)
   assert a['y']<h*.36,('not upper HUD',row)
   out=os.environ.get('GO2_RAID_HUD_OUT')
   if out:Path(out).mkdir(parents=True,exist_ok=True);page.screenshot(path=str(Path(out)/(f'{mode}-{label}-{w}x{h}.png')))
   print('PASS',mode,label,w,h,round(a['x']),round(a['y']),round(a['h']),flush=True)
  for size in [(844,390),(667,375),(568,262),(1024,576),(1366,768)]:check(*size,'alert')
  f.evaluate("qaCamp.hearts()")
  for size in [(667,375),(568,262)]:check(*size,'extra-hearts')
  f.evaluate("qaCamp.prepare();qaCamp.place('cage')")
  f.wait_for_function("qaCamp.read().cur==='rescueCaptive'&&!document.querySelector('#rescue button.gold').hidden")
  for size in [(667,375),(568,262)]:check(*size,'captive')
  # The separate native interaction never becomes a clone/second action.
  page.bring_to_front();action=f.locator('#rescue > button.gold')
  assert action.evaluate("""n=>{const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}""")
  if mobile:action.tap()
  else:action.focus();page.keyboard.press('e')
  f.wait_for_function("qaCamp.read().once===1")
  f.evaluate("qaCamp.place('away')")
  f.wait_for_function("document.querySelector('#campStatus').hidden")
  assert f.locator('#rescue .panel').is_visible(),'ordinary campaign panel did not restore'
  assert not errs,errs;print('PASS native action and ordinary mission restored',mode,flush=True)
  ctx.close()
 br.close()
srv.shutdown()
