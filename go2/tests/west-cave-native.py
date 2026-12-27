"""Native west cave visual/physical regression. Run with:
CHROME=/path/to/chromium GO2_CAVE_QA_OUT=/tmp/cave-final python go2/tests/west-cave-native.py
Optional GO2_ROOT pointing to an earlier revision; GO2_CAVE_VISUAL_ONLY=1 for baseline.
No test probe enters the shipped game. Only authored checkpoints and real physical
movement are used during traversal. A direct surface placement is used for the
separate roof test; native renderer screenshots are captured from actual DM.
"""
from pathlib import Path
import sys,os,base64,json,time,threading,math,importlib.util,hashlib
from functools import partial
from http.server import ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get('GO2_ROOT',Path(__file__).resolve().parents[1]));OUT=Path(os.environ.get('GO2_CAVE_QA_OUT','/tmp/go2-cave-native'));OUT.mkdir(parents=True,exist_ok=True)
spec=importlib.util.spec_from_file_location('cape_native',ROOT/'tests'/'south-capes.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
EXTRA=r'''
window.caveEvidence={
 stage(x,z,kind,yaw,pitch,distance){
  capeQA.place(x,z);
  this.camera(kind,yaw,pitch,distance);
  return this.info();
 },
 camera(kind,yaw=0,pitch=.22,distance=8.6){
  w.fixedMode(kind!=='orbit');w.reset(k().p);
  if(kind==='orbit')w.pan((-w.turn-yaw)/.007,(pitch-.22)/.006),w.wheel((distance-8.6)/.005);
  C.refresh(w,dt);nt();
 },
 info(){const p=k().p,cam=w.camera;return {...capeQA.state(),pos:cam.position.toArray(),forward:cam.getWorldDirection(new Z()).toArray(),nativeFov:cam.fov??0,pitch:Math.asin(-cam.getWorldDirection(new Z()).y),inside:CapeExplore.inside(p),layer:p.capeLayer??null,upper:Cove.floor(p.x,p.z),actual:Cove.floor(p.x,p.z,p),cavity:CapeWest.cavity?.(p.x,p.z)??null}},
 masks(){let masks=[],seen=new Set(),lower=[];
  c.traverse(o=>{const g=o.geometry;if(g?.caveOutside&&!seen.has(g.uuid)){seen.add(g.uuid);masks.push({outside:g.caveOutside.count,inside:g.caveInside.count,current:g.index?.count,counts:g.caveStats,selected:g.index===g.caveInside?'inside':g.index===g.caveOutside?'outside':'lod'})}
  if(o.name?.includes('нижний пласт родного рельефа'))lower.push({name:o.name,visible:o.visible,triangles:g?.index?.count/3||0})});
  return {masks,lower};
 },
 protrusions(){const rows=[];const root=c.children.find(o=>o.name?.includes('Западный мыс')&&o.isGroup);if(!root)return {error:'no west art root'};
  c.updateMatrixWorld(true);root.traverse(o=>{if(!o.isMesh||!o.geometry?.attributes.position)return;const a=o.geometry.attributes.position,p=new Z();let covered=0,above=0,max=-Infinity;
    for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);const q=CapeWest.cavity?.(p.x,p.z);if(!q?.covered||q.portal||q.q>-.35)continue;const d=p.y-Mn(p.x,p.z);covered++;if(d>.30)above++;max=Math.max(max,d)}
    if(covered)rows.push({name:o.name,covered,above,max});
  });return {rows,root:root.name};
 },
 survey(){const before=window.qaPreCape;if(!before)return null;return {w:Se,h:Hs,x0:xOrigin,z0:zOrigin,step:Ue,before:this.enc(before),after:this.enc(cn)}},
 enc(a){const b=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let i=0;i<b.length;i+=65536)s+=String.fromCharCode.apply(null,b.subarray(i,i+65536));return btoa(s)},
 state(){return capeQA.plan('west')}
};
'''
SHOTS=[
 ('east-approach-top',958,2672,'top',0,0,0),
 ('east-mouth-top',951,2677,'top',0,0,0),
 ('north-perimeter-top',940,2659,'top',0,0,0),
 ('northeast-perimeter-top',951,2664,'top',0,0,0),
 ('west-exit-top',918,2672,'top',0,0,0),
 ('east-mouth-orbit',952.2,2677.0,'orbit',2.22,.14,6.4),
 ('west-exit-orbit',918,2673,'orbit',-1.42,.11,11.6),
]
SELECT=os.getenv('CAVE_SHOTS','').split(',') if os.getenv('CAVE_SHOTS') else [x[0] for x in SHOTS]
VISUAL_ONLY=bool(os.getenv('GO2_CAVE_VISUAL_ONLY'));QUICK=bool(os.getenv('GO2_CAVE_QUICK'));SNAP_MARK='te = (e ??= DM(t))(c, j, ht);'

def info(page):return page.evaluate('caveEvidence.info()')
def masks(page):return page.evaluate('caveEvidence.masks()')
def native(page,name):
 # Data URL is captured immediately after the real composite pass, not an
 # imitation. Stop GPU submissions once the native frame is complete.
 page.evaluate("window.qaCapture=null;window.qaTake=true;window.capeRaster=true")
 page.wait_for_function("typeof window.qaCapture==='string'",timeout=120000)
 data=page.evaluate('window.qaCapture');(OUT/(name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]));s=info(page);s['masks']=masks(page)
 print('CAPTURE',name,s['p'],s['inside'],s['layer'],s['gpu'],flush=True);return s

def boot(page,url):
 page.goto(url,wait_until='domcontentloaded');page.wait_for_function("['ready','error','lost'].includes(document.querySelector('#goatBoot')?.dataset.state)")
 assert page.locator('#goatBoot').get_attribute('data-state')=='ready'

def travel(page,cdp,targets,tag,states):
 for i,(x,z) in enumerate(targets):
  move=m.move(page,cdp,x,z);s=info(page);states.append({'tag':tag,'i':i,'move':move,'state':s})
  print('WALK',tag,i,s['p'],s['inside'],s['layer'],flush=True)
  assert all(math.isfinite(a) for a in s['p']);assert abs(s['p'][1]-s['actual']['floor'])<.8,(tag,s)
 return info(page)

def main():
 raw=(ROOT/'index.html').read_text();assert raw.count(m.HOOK)==1 and raw.count(SNAP_MARK)==1
 fingerprints={p:hashlib.sha256((ROOT/p).read_bytes()).hexdigest() for p in ('index.html','cape-west.js','cape-explore.js','cape-terrain.js','coastal-strand.js') if (ROOT/p).exists()};print('SOURCE',json.dumps(fingerprints),flush=True)
 point='CapeExplore.sculpt(cn,duneWeights,Se,Hs,xOrigin,zOrigin,Ue,'
 if point in raw:raw=raw.replace(point,'window.qaPreCape=new Float32Array(cn);'+point,1)
 html=raw.replace(m.HOOK,m.HOOK+m.PROBE+EXTRA).replace(SNAP_MARK,SNAP_MARK+"if(window.qaTake){window.qaCapture=t.domElement.toDataURL('image/png');window.qaTake=false;window.capeRaster=false;}")
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(m.QuietHandler,directory=ROOT));server.daemon_threads=True;threading.Thread(target=server.serve_forever,daemon=True).start()
 url=f'http://127.0.0.1:{server.server_port}/index.html';errors=[];result={};states=[]
 with sync_playwright() as pw:
  browser=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio','--no-sandbox'])
  page=browser.new_page(viewport={'width':768,'height':353},device_scale_factor=1,is_mobile=True,has_touch=True,reduced_motion='reduce')
  page.add_init_script(m.INIT);page.on('pageerror',lambda e: errors.append(str(e)));page.on('console',lambda q:errors.append(q.text[:900]) if q.type=='error' and ('Shader' in q.text or 'WebGL' in q.text) else None)
  page.route('**/index.html*',lambda r:r.fulfill(content_type='text/html',body=html));page.route('**/audio/**',lambda r:r.fulfill(status=404,body=''))
  page.set_default_timeout(120000);boot(page,url+'#west')
  page.evaluate("capeQA.visit('west')");m.frames(page,3);print('READY',info(page)['p'],flush=True)
  s=page.evaluate('caveEvidence.survey()')
  if s:
   for k in ('before','after'):(OUT/(k+'.f32')).write_bytes(base64.b64decode(s.pop(k)))
   (OUT/'height-meta.json').write_text(json.dumps(s));print('HEIGHTS',OUT,s,flush=True)
  for name,x,z,kind,yaw,pitch,distance in SHOTS:
   if name not in SELECT:continue
   page.evaluate('(q)=>caveEvidence.stage(...q)',[x,z,kind,yaw,pitch,distance]);m.frames(page,3)
   result[name]=native(page,name)
  if not VISUAL_ONLY:
   # Real upper surface remains at its original elevation at the covered
   # footprint; walking it cannot switch down to the hidden layer.
   page.evaluate('caveEvidence.stage(935,2680,"top",0,0,0)');m.frames(page,3);s=info(page)
   assert not s['inside'] and s['cavity'] and s['cavity']['covered'] and s['layer']!='lower',s
   assert s['upper']['floor']-s['cavity']['floor']>1.8,s
   result['upper-roof-top']=native(page,'upper-roof-top')
   protrusions=page.evaluate('caveEvidence.protrusions()');print('MESHPROOF',json.dumps(protrusions,ensure_ascii=False),flush=True)
   assert 'error' not in protrusions,protrusions
   assert not any(a['above']>3 and a['max']>1 for a in protrusions['rows']),('separate above-ground cave cap',protrusions)
   cdp=page.context.new_cdp_session(page)
   # Actual waypoint on the same roof away from the mouth, no teleport/fall.
   q=m.move(page,cdp,937,2678);s=info(page);assert not s['inside'] and s['layer']!='lower',s
   page.evaluate("capeQA.visit('west')");m.frames(page,3);initial=info(page);assert not initial['inside'] and initial['layer']!='lower',initial
   route=[(962.5,2667.7),(958,2672),(952,2677),(947.5,2680),(941,2681.5),(935,2680)]
   s=travel(page,cdp,route,'enter-east',states);assert s['inside'] and s['layer']=='lower',s
   assert s['upper']['floor']-s['actual']['floor']>1.8,s;result['inside-main-top']=native(page,'inside-main-top')
   assert any(q['selected']=='inside' and q['inside']<q['outside'] for q in result['inside-main-top']['masks']['masks']),result['inside-main-top']['masks']
   # Native jump must never promote the lower actor onto the restored roof.
   page.locator('#southJump').tap();jump=page.evaluate("()=>new Promise(r=>{let n=36,rows=[];function f(){const a=caveEvidence.info();rows.push([a.p[1],a.cavity?.ceiling,a.layer]);--n?requestAnimationFrame(f):r(rows)}requestAnimationFrame(f)})")
   assert all(layer=='lower' and ceiling is not None and height+1.42<=ceiling+.18 for height,ceiling,layer in jump),('ceiling jump clipping',jump)
   page.wait_for_function("Math.abs(caveEvidence.info().p[1]-caveEvidence.info().actual.floor)<.15",timeout=5000)
   # Real native orbit stays under the true ceiling and can be restored.
   page.evaluate('caveEvidence.camera("orbit",1.1,.12,8.6)');m.frames(page,3);result['inside-main-orbit']=native(page,'inside-main-orbit');page.evaluate('caveEvidence.camera("top")');m.frames(page,3)
   s=travel(page,cdp,[(938,2673),(940,2667.8)],'grotto',states);assert s['inside'] and s['layer']=='lower',s;result['inside-grotto-top']=native(page,'inside-grotto-top')
   assert 'west-grotto' in s['loot'].get('capes',[]),s['loot']
   if QUICK:
    result['final']=s;result['protrusions']=protrusions
   else:
    # Save in actual lower cave through pause UI. Reload the save, ensuring
    # historical X/Z overlap with roof cannot restore player above ground.
    expected=s['p'];page.locator('#southPause').tap();page.locator('#saveSlot').tap();assert 'Игра сохранена' in page.locator('#saveSlot').inner_text();page.goto(url+'#load-manual',wait_until='domcontentloaded');page.reload(wait_until='domcontentloaded');page.wait_for_function("document.querySelector('#goatBoot')?.dataset.state==='ready'");m.frames(page,4)
    s=info(page);assert s['inside'] and s['layer']=='lower' and math.dist(s['p'],expected)<.9,(s,expected)
    assert 'west-grotto' in s['loot'].get('capes',[]),s['loot'];print('SAVE_RESTORED',s['p'],s['layer'],flush=True)
    cdp=page.context.new_cdp_session(page);s=travel(page,cdp,[(938,2673),(935,2680),(929,2677),(923,2675),(917,2673),(918.7,2671.8)],'exit-west',states);assert not s['inside'] and s['layer']!='lower',s
    claims=set(s['loot'].get('capes',[]));loot=s['loot'].get('loot',{});assert {'west-grotto','west-tide'}<=claims,(claims,loot)
    assert loot.get('Янтарь',0)==2 and loot.get('Дублон',0)==3,loot
    s=travel(page,cdp,[(923,2675),(929,2677),(935,2680)],'enter-west',states);assert s['inside'] and s['layer']=='lower',s
    s=travel(page,cdp,[(941,2681.5),(947.5,2680),(952,2677),(958,2672),(962.5,2667.7)],'exit-east',states);assert not s['inside'] and s['layer']!='lower',s
    assert set(s['loot'].get('capes',[]))==claims and s['loot'].get('loot',{})==loot,('duplicate reward',s)
    result['final']=s;result['protrusions']=protrusions
  assert not errors,errors;browser.close()
 server.shutdown();(OUT/'report.json').write_text(json.dumps({'sources':fingerprints,'quick':QUICK,'scenes':result,'moves':states,'errors':errors},ensure_ascii=False,indent=2));print('WEST_CAVE_QUICK_OK' if QUICK else 'WEST_CAVE_NATIVE_OK',flush=True)
if __name__=='__main__':main()
