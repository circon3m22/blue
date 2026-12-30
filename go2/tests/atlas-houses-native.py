"""Native atlas verification: 73 actual residences, each settlement, castle entrance, desktop and touch landscape. CHROME=/path/to/chromium python go2/tests/atlas-houses-native.py."""
from pathlib import Path
import importlib.util,os,base64,json,time,math,threading
from functools import partial
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
os.environ.setdefault('GO2_CAPE_QA_OUT','/tmp/go2-atlas-native')
root=Path(__file__).resolve().parents[1]
spec=importlib.util.spec_from_file_location('cape_native',root/'tests/south-capes.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
out=Path(os.environ['GO2_CAPE_QA_OUT'])
html=(root/'index.html').read_text()
probe=m.PROBE+'''
window.atlasQA={
 houses(){return IslandAtlas.houses({Harbour,Fl,G2,Cedar,Cove,Wilds,beach:islandSurvey.beach})},
 survey(h){Journey.trace({x:h.x,z:h.z})},
 pin(){return Journey.pin},
 resolve(door){const q=worldNavigation.resolve(door,'upper');return q?[q.x,q.z]:null},
 keep(){return {center:Wilds.sites[1],plan:keepExteriorPlan()}},
};
'''
html=html.replace(m.HOOK,m.HOOK+probe)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(m.QuietHandler,directory=root.parent));threading.Thread(target=server.serve_forever,daemon=True).start()
def run():
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio','--no-sandbox','--disable-gpu-sandbox','--disable-setuid-sandbox'])
  for mobile in [False,True]:
   label='mobile' if mobile else 'desktop'
   p=browser.new_page(viewport={'width':844 if mobile else 1100,'height':390 if mobile else 670},reduced_motion='reduce',is_mobile=mobile,has_touch=mobile)
   errors=[];p.on('pageerror',lambda e:errors.append(str(e)))
   p.add_init_script(m.INIT);p.add_init_script("localStorage.setItem('go2.ident.v5.seen','1');localStorage.setItem('go2.music','off')")
   p.route('**/go2/index.html*',lambda r:r.fulfill(content_type='text/html',body=html))
   p.route('**/go2/*',lambda r:r.fulfill(content_type='text/html',body=html) if r.request.url.split('?')[0].endswith('/go2/') else r.fallback())
   p.route('**/audio/**',lambda r:r.fulfill(status=404,body=''))
   p.set_default_timeout(240000)
   path='landscape.html?page=island' if mobile else 'index.html'
   p.goto(f'http://127.0.0.1:{server.server_port}/go2/{path}'+('&' if '?' in path else '?')+'chapterStart=select#west',wait_until='domcontentloaded')
   tab=p
   if mobile:p=tab.wait_for_selector('iframe').content_frame()
   p.wait_for_function("document.querySelector('#goatBoot')?.dataset.state==='ready'")
   p.evaluate("capeQA.visit('west')");m.frames(p,3)
   houses=p.evaluate('atlasQA.houses()')
   groups={g:sum(h['door'] is not None and h['group']==g for h in houses) for g in set(h['group'] for h in houses)}
   assert sum(groups.values())==73,groups
   assert len({h['id'] for h in houses})==len(houses)
   resolved=p.evaluate("(rows)=>rows.filter(h=>h.door).map(h=>({id:h.id,door:h.door,target:atlasQA.resolve(h.door)}))",houses)
   assert all(r['target'] and math.dist(r['door'],r['target'])<3.1 for r in resolved),[r for r in resolved if not r['target'] or math.dist(r['door'],r['target'])>=3.1]
   print(label,'REGISTRY',groups,'SNAPPED',sum(r['door']!=r['target'] for r in resolved),flush=True)
   chart=p.evaluate('capeQA.fullChart()');(out/(label+'-baked.png')).write_bytes(base64.b64decode(chart.split(',')[1]))
   fort=p.evaluate('atlasQA.keep()')
   # Mark actual residences and castle explored by the game's own trace method,
   # on a disposable save; atlas must NOT modify discovered cells.
   p.evaluate('(rows)=>rows.forEach(h=>atlasQA.survey(h))',houses)
   p.evaluate('h=>atlasQA.survey({x:h[0],z:h[1]})',fort['center'])
   p.wait_for_timeout(900)
   select=p.locator('#folio select')
   p.locator('#journal').tap() if mobile else p.locator('#journal').click()
   p.wait_for_function("document.querySelector('#folio.atlas')?.open")
   rows=select.locator('option').evaluate_all("(rows)=>rows.map(o=>({name:o.textContent,v:o.value,g:o.parentElement.label}))")
   assert len([r for r in rows if r['v'].startswith('house-')])==73,rows
   for group in groups:
    show=next(h for h in houses if h['group']==group and h['door'])
    select.select_option('house-'+show['id'])
    assert p.evaluate('atlasQA.pin()')==p.evaluate('(door)=>atlasQA.resolve(door)',show['door']),(show,p.evaluate('atlasQA.pin()'))
    p.locator('#folio').screenshot(path=str(out/(label+'-'+show['id']+'.png')))
    print(label,'DOOR',show['id'],show['door'],flush=True)
   # Zoom around the selected roof centre. Clicking the centre should use
   # the roof hit target rather than preserving a raw, blocked world point.
   show=next(h for h in houses if h['id']=='cedar-0')
   select.select_option('house-cedar-0')
   canvas=p.locator('#folio canvas')
   for _ in range(3):
    canvas.evaluate("c=>c.dispatchEvent(new WheelEvent('wheel',{clientX:c.width/2,clientY:c.height/2,deltaY:-450}))")
   box=canvas.bounding_box()
   if mobile:canvas.tap(position={'x':box['width']/2,'y':box['height']/2})
   else:canvas.click(position={'x':box['width']/2,'y':box['height']/2})
   assert p.evaluate('atlasQA.pin()')==p.evaluate('(door)=>atlasQA.resolve(door)',show['door'])
   castle=next(r for r in rows if r['name']=='Замок сахуров')
   select.select_option(castle['v'])
   assert p.evaluate('atlasQA.pin()')==p.evaluate('(door)=>atlasQA.resolve(door)',[fort['center'][0]+fort['plan']['entrance'][0],fort['center'][1]+fort['plan']['entrance'][1]])
   canvas=p.locator('#folio canvas')
   canvas.evaluate("c=>c.dispatchEvent(new WheelEvent('wheel',{clientX:c.width/2,clientY:c.height/2,deltaY:-450}))")
   canvas.evaluate("c=>c.dispatchEvent(new WheelEvent('wheel',{clientX:c.width/2,clientY:c.height/2,deltaY:-450}))")
   p.locator('#folio').screenshot(path=str(out/(label+'-castle.png')))
   print(label,'CASTLE',p.evaluate('atlasQA.pin()'),'errors',errors,flush=True)
   assert not errors,errors
   tab.close()
  browser.close()
run()
server.shutdown()
