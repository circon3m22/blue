"""Final merged native atlas and south checkpoints smoke (desktop plus mobile).
CHROME=/path/to/chromium GO2_CAPE_QA_OUT=/tmp/qa-capes python go2/tests/atlas-capes-smoke.py
Uses same response-only bridge as south-capes.py. GPU draws disabled for the
physics and chart sweeps; enabled explicitly for native game evidence.
"""
from pathlib import Path
import importlib.util,sys,os,base64,json,time,math,threading
from functools import partial
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
code=importlib.util.spec_from_file_location('cape_native',Path(__file__).with_name('south-capes.py'));m=importlib.util.module_from_spec(code);code.loader.exec_module(m)
ROOT,OUT=m.ROOT,m.OUT

def write_data(path,uri):path.write_bytes(base64.b64decode(uri.split(',')[1]))
def atlas(page,mode):
 tiles=set(m.state(page)['loot'].get('tiles',[]))
 if mode=='desktop':page.locator('#journal').click()
 else:page.locator('#journal').tap()
 page.wait_for_function("document.getElementById('folio').open&&document.getElementById('folio').classList.contains('atlas')",timeout=15000)
 assert page.locator('#folio.atlas').evaluate("""panel=>{
   const style=getComputedStyle(panel.querySelector('.bar')), rect=panel.querySelector('canvas').getBoundingClientRect();
   return style.backgroundColor==='rgba(0, 0, 0, 0)'&&style.backgroundImage==='none'&&
     rect.left===0&&rect.top===0&&rect.width===innerWidth&&rect.height===innerHeight
 }"""),'menu card obscures the top of the atlas or offsets its touch targets'
 canvas=page.locator('#folio.atlas canvas');fog=canvas.evaluate('(c)=>c.toDataURL()');write_data(OUT/(mode+'-atlas-fog.png'),fog)
 page.locator('#allMap').click();assert page.locator('#allMap').get_attribute('aria-pressed')=='true'
 clear=canvas.evaluate('(c)=>c.toDataURL()');assert clear!=fog;write_data(OUT/(mode+'-atlas-clear.png'),clear)
  
 page.locator("#folio").screenshot(path=str(OUT/(mode+"-map.png")))
 # Full overview icon chooses the actual walkable southern gate, not roof.
 spec=page.evaluate('capeQA.atlasSpecs()');w,h=canvas.evaluate('(c)=>[c.width,c.height]');scale=min(w/360,max(140,h-(20 if h<501 and w>540 else 108))/416)
 x,z=spec['castle'];px=round(w/2+((x-613)/3-180)*scale);py=round(h/2+((z-1618)/3-208)*scale)
 if mode=='mobile':canvas.tap(position={'x':px,'y':py})
 else:canvas.click(position={'x':px,'y':py})
 flag=m.state(page)['loot'].get('flag');gx,gz=spec['gate'];assert flag and math.hypot(flag[0]-x-gx,flag[1]-z-gz)<.05,('atlas castle gate pin',flag,[x+gx,z+gz])
 print('CASTLE_PIN',mode,flag,flush=True)
 # Actual atlas fog toggle is view-only; closing reopens original cloud mode.
 page.locator('#allMap').click();assert page.locator('#allMap').get_attribute('aria-pressed')=='false'
 if mode=='desktop':page.locator('#shutBook').click()
 else:page.locator('#shutBook').tap()
 assert not page.locator('#folio').is_visible()
 assert set(m.state(page)['loot'].get('tiles',[]))==tiles,'full map toggle changed explored cells'
 return {'fogChanged':clear!=fog,'canvas':canvas.count()}

def main():
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(m.QuietHandler,directory=ROOT));server.daemon_threads=True;threading.Thread(target=server.serve_forever,daemon=True).start()
 report={};errors=[]
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio','--no-sandbox'])
  for mode in ('desktop','mobile'):
   mobile=mode=='mobile';p=browser.new_page(viewport={'width':640 if mobile else 960,'height':360 if mobile else 540},reduced_motion='reduce',is_mobile=mobile,has_touch=mobile)
   p.add_init_script(m.INIT);p.on('pageerror',lambda e: errors.append(str(e)));p.on('console',lambda x:errors.append(x.text[:900]) if x.type=='error' and ('Shader' in x.text or 'WebGL' in x.text) else None)
   # The mobile shell loads the island at / in its landscape iframe.
   # Instrument the actual game document and keep native touch in page coordinates.
   tab=p
   tab.route('**/' if mobile else '**/index.html*',lambda r:r.fulfill(content_type='text/html',body=(ROOT/'index.html').read_text().replace(m.HOOK,m.HOOK+m.PROBE)))
   tab.route('**/audio/**',lambda r:r.fulfill(status=404,body=''))
   tab.set_default_timeout(300000)
   path='landscape.html?page=island' if mobile else 'index.html'
   tab.goto(f'http://127.0.0.1:{server.server_port}/{path}#west',wait_until='domcontentloaded')
   if mobile:p=tab.wait_for_selector('iframe').content_frame()
   p.wait_for_function("document.querySelector('#goatBoot')?.dataset.state==='ready'")
   p.evaluate("capeQA.visit('west')");m.frames(p,3);print('BOOT',mode,m.state(p)['p'],flush=True)
   chart=p.evaluate('capeQA.fullChart()');baked=OUT/(mode+'-atlas-baked.png');write_data(baked,chart)
   specs=p.evaluate('capeQA.atlasSpecs()');a=np.asarray(Image.open(baked).convert('RGB'));assert a.shape==(1248,1080,3)
   x,z=specs['castle'];i,j=round(x-613),round(z-1618);crop=a[j-35:j+35,i-36:i+36];colors=np.array([[82,85,113],[133,132,157],[48,53,79],[199,195,202]],dtype=np.uint8);solid=sum(np.all(crop==c,axis=2).sum() for c in colors);assert solid>500,('castle outline missing from baked atlas',solid)
   print('ATLAS_CASTLE_FOOTPRINT',mode,solid,specs,flush=True)
   r=atlas(p,mode);r['start']=m.state(p);print('ATLAS',mode,r['fogChanged'],flush=True)
   # Actual native entry checkpoints. Keep the desktop check keyboard-only;
   # mobile checks actual joystick along the start of each new cape.
   cdp=tab.context.new_cdp_session(tab) if mobile else None
   for side in ('west','east'):
    p.evaluate('(n)=>capeQA.visit(n)',side);m.frames(p,3);s=m.state(p);plan=p.evaluate('(n)=>capeQA.plan(n)',side);assert m.distance(s['p'],m.coord(plan['entry']))<1.6,(s,plan)
    q=[m.coord(z) for z in plan.get('route',[])];print('ENTRY',mode,side,s['p'],q[:2],flush=True);r[side]={'entry':s['p'],'camera':s['ortho'],'entryPlan':plan['entry'],'programs':s['programs']}
    if mobile:
     target=next(z for z in q if m.distance(s['p'],z)>1.3);r[side]['walk']=m.move(p,cdp,*target)
     if side=='east':p.evaluate('capeQA.place(1302,2639)');m.frames(p,3);r[side]['gpu']=m.capture(p,'east-arch-final')
     else:p.evaluate('capeQA.place(940,2667.5)');m.frames(p,3);r[side]['gpu']=m.capture(p,'west-grotto-final')
    elif side=='west':
     before=m.state(p)['p'];p.keyboard.down('KeyW');m.frames(p,15);p.keyboard.up('KeyW');after=m.state(p)['p'];r[side]['keyboardMove']=m.distance(before,(after[0],after[2]));assert r[side]['keyboardMove']>.02
   assert p.locator('#goatBoot').get_attribute('data-state')=='ready';report[mode]=r;tab.close()
  browser.close()
 server.shutdown();assert not errors,errors;(OUT/'final-smoke.json').write_text(json.dumps({'scenes':report,'errors':errors},ensure_ascii=False,indent=2));print('FINAL_SMOKE_OK',flush=True)
if __name__=='__main__':main()
