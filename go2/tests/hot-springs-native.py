"""Native thermal spring scene, real rest and HUD. CHROME=/path/to/chromium python go2/tests/hot-springs-native.py. Uses a disposable replay, never real saves. Set GO2_THERMAL_QA_OUT for evidence PNGs."""
from pathlib import Path
import importlib.util,os,json,time,threading,math
from functools import partial
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
os.environ['GO2_CAPE_QA_OUT']=os.environ.get('GO2_THERMAL_QA_OUT','/tmp/hot-springs-evidence')
spec=importlib.util.spec_from_file_location('cape_native',ROOT/'tests/south-capes.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
out=Path(os.environ['GO2_CAPE_QA_OUT'])
html=(ROOT/'index.html').read_text()
probe=m.PROBE+'''
window.springQA={
 site(){return HotSprings.site},
 sample(x,z){return Cove.floor(x,z)},
 place(x,z){if(!T)capeQA.place(x,z);else{C.checkpoint(x,z);w.fixedMode(true);w.reset(C.p);C.refresh(w,dt);nt()}},
 state(){return {p:k().p.toArray(),extra:Arsenal.thermalHearts,rest:document.getElementById('springRest').textContent,hidden:document.getElementById('springRest').hidden,hearts:document.querySelectorAll('.thermal-heart').length,body:document.body.dataset.swamp,graphics:j}},
 advance(n){const p=k().p;for(let i=0;i<n;i++)springRest.update({p,dt:.12,eligible:true,moving:false,bonus:Arsenal.thermalHearts,energized:false});return Arsenal.thermalHearts},
 drink(){Arsenal.give('tea',1);return Arsenal.drink()},
 absorb(){return Arsenal.absorb()},
 route(x,z){return worldNavigation.resolve([x,z])},
 routeFrom(a,b){const p={x:a[0],z:a[1],y:Mn(...a)},t={x:b[0],z:b[1],layer:'upper'};const r=worldNavigation.guide(p,t);return r?{length:r.length}:null},
};
'''
assert html.count(m.HOOK)==1
html=html.replace(m.HOOK,m.HOOK+probe)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(m.QuietHandler,directory=ROOT.parent));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio','--no-sandbox','--disable-gpu-sandbox'])
 p=b.new_page(viewport={'width':960,'height':540},reduced_motion='reduce')
 errors=[];gl=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda e:gl.append(e.text[:1400]) if e.type=='error' and ('Shader' in e.text or 'WebGL' in e.text or 'THREE' in e.text) else None)
 p.add_init_script(m.INIT)
 p.add_init_script("localStorage.setItem('go2.ident.v5.seen','1');localStorage.setItem('go2.music','off');localStorage.setItem('go2-south-graphics','4');localStorage.setItem('go2.pref.resolution','50')")
 p.route('**/go2/index.html*',lambda r:r.fulfill(content_type='text/html',body=html))
 p.route('**/go2/*',lambda r:r.fulfill(content_type='text/html',body=html) if r.request.url.split('?')[0].endswith('/go2/') else r.fallback())
 p.route('**/audio/**',lambda r:r.fulfill(status=404,body=''))
 p.set_default_timeout(180000)
 p.goto(f'http://127.0.0.1:{server.server_port}/go2/?chapterStart=select#beach',wait_until='domcontentloaded')
 p.wait_for_function("document.querySelector('#goatBoot')?.dataset.state==='ready'")
 site=p.evaluate('springQA.site()'); print('SITE',json.dumps(site),flush=True);assert site
 for pool in site['pools']:
  sample=p.evaluate('p=>springQA.sample(p.x,p.z)',pool)
  print('WATER',pool['id'],sample,flush=True)
  assert sample['waterDepth']>.28 and sample['waterDepth']<.83,sample
 print('ROUTE',p.evaluate('p=>springQA.route(...p)',site['entry']),flush=True)
 assert p.evaluate('p=>springQA.route(...p)',site['entry'])
 guide=p.evaluate('s=>springQA.routeFrom(s.approach[0],s.entry)',site);print('GUIDE',guide,flush=True);assert guide and guide['length']<35
 # Real native 3D rendered shots. First outside, then within water.
 p.evaluate('p=>springQA.place(...p)',site['entry']);m.frames(p,4)
 p.evaluate('window.capeRaster=true');m.frames(p,3);p.screenshot(path=str(out/'spring-approach.png'));p.evaluate('window.capeRaster=false')
 pool=site['pools'][0]
 p.evaluate('p=>springQA.place(p.x,p.z)',pool);m.frames(p,4);p.evaluate('window.capeRaster=true');m.frames(p,2)
 p.screenshot(path=str(out/'spring-pool.png'))
 print('REST START',p.evaluate('springQA.state()'),flush=True)
 p.evaluate('window.capeRaster=false')
 # Let actual game fixed-step time run. Fast GPU-disabled frame updates still real time.
 end=time.monotonic()+50
 while time.monotonic()<end:
  state=p.evaluate('springQA.state()')
  if state['extra']>=1:break
  p.wait_for_timeout(500)
 print('REST REAL',state,flush=True)
 assert state['extra']>=1 and state['hearts']>=1,state
 assert p.evaluate('springQA.advance(1100)')==6
 print('CAP',p.evaluate('springQA.state()'),flush=True)
 assert p.evaluate('springQA.drink()')
 assert p.evaluate('springQA.state().extra')==5
 assert p.evaluate('springQA.absorb()') # active drink guard
 assert p.evaluate('springQA.state().extra')==5
 assert p.evaluate('springQA.absorb()')
 assert p.evaluate('springQA.state().extra')==4
 print('DRINK/DAMAGE',p.evaluate('springQA.state()'),flush=True)
 print('ERRORS',errors,gl,flush=True);assert not errors and not gl
 b.close();server.shutdown()
