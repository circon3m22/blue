"""Real browser regression for both South capes.
CHROME=/path/to/chromium python go2/tests/south-capes.py
GO2_CAPE_QA_OUT=/tmp/qa-capes optionally collects real raster evidence and results.
No test hook enters shipping code: only the HTTP response is instrumented.
The authored checkpoints are used to start each measured traversal; subsequent
movement and discoveries use actual native touch input and frame updates.
"""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
import threading,os,time,math,json,sys,base64
ROOT=Path(os.environ.get('GO2_ROOT',Path(__file__).resolve().parents[1]))
OUT=Path(os.environ.get('GO2_CAPE_QA_OUT','/tmp/go2-capes-qa'));OUT.mkdir(parents=True,exist_ok=True)
CAPES=os.getenv('GO2_CAPES','west,east').split(',')
HOOK='Object.assign(islandSurvey,{groves,wet:V,beach:v});'
PROBE=r'''
window.capeQA={
 visit(which){ if(W)Yt(false);visitWild(which==='west'?15:16);w.fixedMode(true);w.reset(k().p);nt(); },
 place(x,z){if(W)Yt(false);Yt(true,false,Cove.district(x,z));C.checkpoint(x,z);w.fixedMode(true);w.reset(C.p);C.refresh(w,dt);nt()},
 getModule(which){return which==='west'?(globalThis.CapeWest??CapeWest):(globalThis.CapeEast??CapeEast)},
 plan(which){const M=this.getModule(which);return {entry:M.entry,route:M.route??M.path,fullRoute:M.fullRoute,pools:M.pools,routes:M.routes,landmarks:M.landmarks,caves:M.caves||null,approach:CapeExplore.westApproach,colliders:M.debug?.()}},
 state(){const p=k().p,q=Cove.floor(p.x,p.z,p);return {p:p.toArray(),terrain:Mn(p.x,p.z),floor:q.floor,water:q.waterDepth,
    title:Wilds.title(p.x,p.z),region:T?.id||'beach',angle:w.turn,ortho:w.camera.isOrthographicCamera,
    frame:t.info.render.frame,programs:t.info.programs?.length||0,graphics:j,webgl2:t.getContext() instanceof WebGL2RenderingContext,
    toast:document.getElementById('catchNote').textContent,loot:JSON.parse(localStorage.getItem('go2.journal.1')||'{}'),gpu:window.capeDraws}},
 samples(points){return points.map(([x,z])=>{const cave=CapeWest.cavity?.(x,z),p=new Z(x,Mn(x,z),z);if((cave?.covered||cave?.portal)&&cave.q<=.7)p.capeLayer='lower';const f=Cove.floor(x,z,p);p.y=f.floor;Wilds.contact(p);Cove.contact(p);Ridge.rail(p);
    return {x,z,ground:Mn(x,z),floor:f.floor,bed:f.bed,water:f.waterDepth,push:Math.hypot(p.x-x,p.z-z),after:p.toArray()}})},
 fullChart(){return aerialChart(613,1618,360,416).toDataURL('image/png')},
 atlasSpecs(){return {castle:Wilds.sites[1],gate:keepExteriorPlan().entrance,lighthouse:[mapX(1198),mapZ(115)],mill:Wilds.millSite,nests:Ridge.nests,wrecks:voyage.wrecks}},
 survey(){return {coast:Wilds.intertidalStats?.(),wet:Vr.map(r=>({id:r.id,trees:V.trees.filter(t=>t.zone===r.id).length,berries:V.cranberries.filter(q=>q.zone===r.id).length}))}}
};
'''
INIT=r'''(()=>{window.capeRaster=false;let calls=0,triangles=0,instances=0;
 function capture(){if(calls)window.capeDraws={calls,triangles,instances};calls=triangles=instances=0;requestAnimationFrame(capture)}requestAnimationFrame(capture);
 for(const [name,index,num] of [['drawArrays',2,-1],['drawElements',1,-1],['drawArraysInstanced',2,3],['drawElementsInstanced',1,4]]){
  const p=WebGL2RenderingContext.prototype,orig=p[name];p[name]=function(...args){const n=args[index],count=num===-1?1:args[num];calls++;instances+=count;triangles+=count*(args[0]===4?n/3:args[0]===5||args[0]===6?Math.max(0,n-2):0);if(window.capeRaster)return orig.apply(this,args)};
 }})()'''
ROUTES={
 'west':[(962.5,2667.7),(958,2672),(952,2677),(947.5,2680),(941,2681.5),(935,2680),(929,2677),(923,2675),(917,2673)],
 'east':[(1270,2578),(1280,2598),(1286,2616),(1292,2630),(1302,2639),(1311,2637),(1318,2627)]}
class QuietHandler(SimpleHTTPRequestHandler):
 def log_message(self,*_):pass

def state(page):return page.evaluate('capeQA.state()')
def frames(page,n=3):page.evaluate('(n)=>new Promise(resolve=>{const f=()=>--n?requestAnimationFrame(f):resolve();requestAnimationFrame(f)})',n)
def distance(p,q):return math.hypot(p[0]-q[0],p[2]-q[1])
def coord(q):
 if isinstance(q,dict):return float(q['x']),float(q['z'])
 return float(q[0]),float(q[1])

def move(page,cdp,x,z,tolerance=.52,limit=20):
 '''Real joystick. Recalculate heading every step, then release on arrival.'''
 before=state(page);last=before['p'];same=0;start=time.monotonic();near=distance(last,(x,z));max_height_step=0;travel=0
 stick=page.locator('#southPad').bounding_box();assert stick,'missing native joystick'
 ox=stick['x']+stick['width']/2;oy=stick['y']+stick['height']/2;radius=min(stick['width'],stick['height'])*.40
 started=False
 try:
  for n in range(500):
   s=state(page);p=s['p'];angle=s['angle'];dx=x-p[0];dz=z-p[2];left=math.hypot(dx,dz)
   assert all(math.isfinite(v) for v in p),s
   assert s['ortho'],'lost actual top camera'
   assert p[1]>-6,'player fell below traversable coast'
   max_height_step=max(max_height_step,abs(p[1]-last[1]));travel+=distance(p,(last[0],last[2]))
   if left<=tolerance:break
   if time.monotonic()-start>limit:raise RuntimeError(('route timed out',(x,z),left,s))
   power=min(1,max(.40,left/1.5));vx=(dx*math.cos(angle)+dz*math.sin(angle))/left*power;vz=(-dx*math.sin(angle)+dz*math.cos(angle))/left*power
   if not started:cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'id':1,'x':ox,'y':oy}]});started=True
   cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'id':1,'x':ox+vx*radius,'y':oy+vz*radius}]})
   page.wait_for_timeout(75)
   same=same+1 if distance(p,(last[0],last[2]))<.018 else 0;last=p
   if same>=20:raise RuntimeError(('stuck on measured traversal',(x,z),left,s))
  else:raise RuntimeError(('too many input frames',(x,z),state(page)))
 finally:
  if started:cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
 after=state(page)
 assert distance(after['p'],(x,z))<tolerance+.38,('arrival drift',after,x,z)
 return {'target':[x,z],'start':before['p'],'end':after['p'],'distance':round(travel,3),'initial':round(near,3),'yStep':round(max_height_step,3)}

def capture(page,name):
 if os.getenv('GO2_CAPES_NO_RASTER'):return None
 css=page.add_style_tag(content='body>*:not(canvas):not(script):not(link):not(style){visibility:hidden!important}')
 try:
  page.evaluate('window.capeRaster=true');frames(page,3)
  s=state(page);getattr(page,'page',page).screenshot(path=str(OUT/(name+'.png')),timeout=100000)
  return s.get('gpu')
 finally:
  page.evaluate('window.capeRaster=false');css.evaluate('(x)=>x.remove()')

def main():
 html=(ROOT/'index.html').read_text();assert html.count(HOOK)==1
 html=html.replace(HOOK,HOOK+PROBE)
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=ROOT));server.daemon_threads=True;threading.Thread(target=server.serve_forever,daemon=True).start()
 report={};errors=[]
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio','--no-sandbox'])
  page=browser.new_page(viewport={'width':640,'height':360},reduced_motion='reduce',is_mobile=True,has_touch=True)
  page.add_init_script(INIT);page.on('pageerror',lambda e: errors.append(str(e)));page.on('console',lambda m:errors.append(m.text[:700]) if m.type=='error' and ('Shader' in m.text or 'WebGL' in m.text) else None)
  page.route('**/index.html*',lambda r:r.fulfill(content_type='text/html',body=(ROOT/'index.html').read_text().replace(HOOK,HOOK+PROBE)));page.route('**/audio/**',lambda r:r.fulfill(status=404,body=''))
  page.set_default_timeout(120000)
  page.goto(f'http://127.0.0.1:{server.server_port}/index.html#{CAPES[0]}',wait_until='domcontentloaded');page.wait_for_function("['ready','error','lost'].includes(document.querySelector('#goatBoot')?.dataset.state)")
  assert page.locator('#goatBoot').get_attribute('data-state')=='ready',errors
  print('READY',json.dumps(state(page),ensure_ascii=False),flush=True)
  cdp=page.context.new_cdp_session(page)
  survey=page.evaluate('capeQA.survey()');print('survey',json.dumps(survey,ensure_ascii=False),flush=True)
  assert dict((w['id'],w['berries']) for w in survey['wet'])=={'mangrove':27,'marsh':16};assert min(survey['coast']['directions'].values())>0
  for name in CAPES:
   page.evaluate('(x)=>capeQA.visit(x)',name);frames(page,3);s=state(page);plan=page.evaluate('(n)=>capeQA.plan(n)',name);assert plan['entry'] and plan['landmarks'],plan
   print('PLAN',name,json.dumps(plan,ensure_ascii=False),flush=True)
   assert distance(s['p'],coord(plan['entry']))<1.6,(s,plan)
   assert s['webgl2'] and s['ortho'] and s['graphics']==1
   route=[coord(q) for q in (plan.get('route') or ROUTES[name])];
   if name=='east' and (1323.,2621.) in route:route.insert(route.index((1323.,2621.)),(1322.,2622.))
   r={'plan':plan,'start':s,'segments':[],'captures':{}}
   line=[coord(q) for q in (plan.get('approach') or [])]+route if name=='west' else [coord(q) for q in (plan.get('fullRoute') or route)]
   points=[]
   for a,b in zip(line,line[1:]):
    count=max(1,math.ceil(math.hypot(a[0]-b[0],a[1]-b[1])/.7))
    points.extend([[a[0]+(b[0]-a[0])*i/count,a[1]+(b[1]-a[1])*i/count] for i in range(count+1)])
   samples=page.evaluate('(x)=>capeQA.samples(x)',points);r['routeSamples']=samples
   max_push=max(q['push'] for q in samples);water=max(q['water'] for q in samples);step=max(abs(a['floor']-b['floor']) for a,b in zip(samples,samples[1:]));assert max_push<.12 and water<.30 and step<.75,(name,max_push,water,step)
   print('FLOOR',name,len(samples),'max contact push',max_push,'water',water,'max step',step,flush=True)
   if name=='east' and plan.get('pools'):
    baths=page.evaluate('(x)=>capeQA.samples(x)',[list(coord(q)) for q in plan['pools']]);r['tidePoolSamples']=baths
    assert all(q['bed']<.16 for q in baths),('empty tide basins',baths)
   if os.getenv('GO2_CAPES_EXTRA_RASTER'):r['captures']['entry']=capture(page,name+'-entry')
   look=plan['landmarks'];old=s['loot']
   for i,(x,z) in enumerate(route):
    p=move(page,cdp,x,z);r['segments'].append(p);print('WALK',name,i,json.dumps(p),flush=True)
    if (name=='west' and i==len(route)//2) or (name=='east' and (x,z)==(1302.,2639.)):r['captures']['interior']=capture(page,name+'-interior')
   r['captures']['end']=capture(page,name+'-end');territory=state(page)
   # Exercise a separate grotto branch rather than jumping into the cache.
   if name=='west':
    for point in look:
     if point['id']=='west-tide':
      q=move(page,cdp,*coord(point),tolerance=.50);r['segments'].append(q);frames(page,5)
    for i,pt in enumerate([(923,2675),(929,2677),(935,2680),(938,2673),(940,2667.8)]):
     q=move(page,cdp,*pt);r['segments'].append(q);print('GROTTO',i,json.dumps(q),flush=True)
    r['captures']['grotto']=capture(page,name+'-grotto')
   # Verify both the actual inventory and one-time persisted ID. No reward
   # callback is invoked by this test, only physical touch approaches.
   for point in look:
    x,z=coord(point);dist=distance(state(page)['p'],(x,z));rad=float(point.get('radius',1.8))
    ids=state(page)['loot'].get('capes',[])
    if point['id'] not in ids:
     move(page,cdp,x,z,tolerance=min(.52,rad*.4));frames(page,5)
   current=state(page)['loot'];known=set(old.get('capes',[]));expected={q['id'] for q in look};new=set(current.get('capes',[]));assert expected<=new,('missing discovery',name,expected-new,current)
   for k in set(q['loot'] for q in look):
    prize=sum(q['count'] for q in look if q['loot']==k and q['id'] not in known)
    assert current.get('loot',{}).get(k,0)-old.get('loot',{}).get(k,0)==prize,('incorrect reward delta',k,prize,old,current)
   print('CLAIMS',name,sorted(new),current.get('loot'),flush=True)
   # A round trip through every landmark must preserve the same capes and loot.
   if name=='west':back=[(938,2673),(935,2680),(941,2681.5),(947.5,2680),(952,2677),(958,2672),(962.5,2667.7)]
   else:back=[*route[-2::-1]]
   for i,pt in enumerate(back):
    q=move(page,cdp,*pt);r['segments'].append(q);print('RETURN',name,i,json.dumps(q),flush=True)
   after=state(page);assert set(after['loot'].get('capes',[]))==new and after['loot'].get('loot')==current.get('loot'),('repeat claim',current,after)
   assert distance(after['p'],coord(plan['entry']))<2.8,('cannot exit cape',after,plan)
   r['after']=after;report[name]=r;print('RESULT',name,json.dumps({'end':after['p'],'claims':after['loot'].get('capes'),'loot':after['loot'].get('loot')},ensure_ascii=False),flush=True)
  # Reload once to validate persistence and include the latest atlas build.
  expected=state(page)['loot'];page.reload(wait_until='domcontentloaded');page.wait_for_function("document.querySelector('#goatBoot')?.dataset.state==='ready'")
  restored=state(page)['loot'];assert set(restored.get('capes',[]))==set(expected.get('capes',[])) and restored.get('loot')==expected.get('loot'),('save/reload claim regression',restored,expected)
  print('RELOAD',restored.get('capes'),restored.get('loot'),flush=True)
  # Native journal/atlas open, close and retain the actual discoveries.
  chart=page.evaluate('capeQA.fullChart()');(OUT/'atlas-baked.png').write_bytes(base64.b64decode(chart.split(',')[1]))
  page.locator('#journal').tap();page.wait_for_function("document.getElementById('folio').open&&document.getElementById('folio').classList.contains('atlas')")
  canvas=page.locator('#folio.atlas canvas');fog=canvas.evaluate('(c)=>c.toDataURL()');(OUT/'atlas-mobile-fog.png').write_bytes(base64.b64decode(fog.split(',')[1]))
  assert page.locator('#allMap').count()==0
  assert not page.locator('#titleScene').is_visible()
  page.locator('#shutBook').tap();assert not page.locator('#folio').is_visible()
  page.locator('#portrait').tap();page.wait_for_function("document.getElementById('folio').open")
  assert not page.locator("#folio summary").count()
  page.evaluate("document.getElementById('shutBook').click();FieldBook.open()")
  page.locator("#fieldBook nav button").last.tap()
  assert all(page.locator("#fieldBook section").inner_text().find(q["label"])>=0 for q in page.evaluate("Object.entries(JSON.parse(localStorage.getItem('go2.fieldbook.1')).places).filter(([id])=>id.startsWith('cape')).map(([id,label])=>({id:id.slice(4),label}))") if q["id"] in restored.get("capes",[]))
  page.locator("#fieldBook header button").tap()
  assert not errors,errors
  assert page.locator('#goatBoot').get_attribute('data-state')=='ready'
  browser.close()
 server.shutdown();(OUT/'report.json').write_text(json.dumps({'scenes':report,'errors':errors,'survey':survey},ensure_ascii=False,indent=2))
if __name__=='__main__':main()
