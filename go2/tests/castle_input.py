"""Native input smoke: choose the castle chapter, then play normally from its gate to the cistern.
No staged coordinates, HP, flags or combat steps.
Set CHROME for Chromium. GPU draws suppressed for CI software rendering, not game updates.
"""
from pathlib import Path
from urllib.parse import urlparse
import math
import threading,functools,os,time,traceback,re
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
src=Path(__file__).resolve().parents[1]
def pick_path(p,x,z,r=.45,door=None):
 # Pure geometry inspection to find rotation-independent waypoints; never mutate player.
 return p.evaluate("""({x,z,r,door})=>{const k=qa.keep,a=k.origin,h=qa.C.p,pt=h.clone(),room=k.R,H=40,N=8;
  const valid=(u,v)=>{pt.set(a.x+u/N,a.y,a.z+v/N);k.collide(pt);return Math.hypot(pt.x-a.x-u/N,pt.z-a.z-v/N)<.03};
  const tx=x-a.x,tz=z-a.z;
  pt.copy(h);k.collide(pt);
  const seed=[pt.x-a.x,pt.z-a.z],snap=[0,.5,-.5,1,-1];let sx,sz;
  outer:for(const dx of snap)for(const dz of snap){const u=Math.round((seed[0]+dx)*N),v=Math.round((seed[1]+dz)*N);if(valid(u,v)){sx=u;sz=v;break outer}}
  if(sx===undefined)return {error:'no safe grid seed',start:seed};
  const K=(u,v)=>u+' '+v;let queue=[[sx,sz]],span=new Map([[K(sx,sz),null]]);let at;
  let best=Infinity,bp=null;
  for(let i=0;i<queue.length;i++){
    const [u,v]=queue[i],dist=Math.hypot(u/N-tx,v/N-tz);
    if(dist<best){best=dist;bp=[u,v]}
    if(dist<=r){at=[u,v];break}
    for(const [du,dv] of [[4,0],[-4,0],[0,4],[0,-4],[4,4],[4,-4],[-4,4],[-4,-4]]){
      const U=u+du,V=v+dv,key=K(U,V);if(span.has(key))continue;
      if(Math.abs(U)>H*N||Math.abs(V)>H*N)continue;
      if(!valid(U,V)||!valid((u+U)/2,(v+V)/2))continue;span.set(key,[u,v]);queue.push([U,V])
    }
  }
  if(!at)return {error:'unreachable',best,bp,target:[tx,tz],start:[sx/N,sz/N]};
  let steps=[];while(at){steps.push(at);at=span.get(K(...at))}steps.reverse();
  const pass=(u,v)=>{const count=Math.ceil(Math.hypot(v[0]-u[0],v[1]-u[1])/2);for(let n=1;n<count;n++)if(!valid(u[0]+(v[0]-u[0])*n/count,u[1]+(v[1]-u[1])*n/count))return false;return true};
  let short=[steps[0]],i=0;while(i<steps.length-1){let j=steps.length-1;while(j>i+1&&!pass(steps[i],steps[j]))j--;short.push(steps[j]);i=j}
  return {path:short.filter(([u,v],index)=>index>0||Math.hypot(u/N+a.x-h.x,v/N+a.z-h.z)>.28).map(([u,v])=>[a.x+u/N,a.z+v/N]),best} }""",dict(x=x,z=z,r=r,door=door))

class S(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(S,directory=src));threading.Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:%s/index.html'%server.server_port
html=(src/'index.html').read_text().replace('const seeds=makeBreeze','window.qa={keep,get C(){return C},get w(){return w}};const seeds=makeBreeze')
keep=(src/'keep.js').read_text().replace('return {stage,tick,','return {get R(){return R},get doors(){return doors},get items(){return props},get origin(){return origin},get blocks(){return blocks},stage,tick,')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--num-raster-threads=1','--use-gl=angle','--use-angle=swiftshader','--mute-audio'])
 p=b.new_page(viewport=dict(width=800,height=450),has_touch=False);p.set_default_timeout(100000)
 p.on('pageerror',lambda e: print('ERROR',e,flush=True));p.on('console',lambda msg: print('LOG',msg.text,flush=True) if msg.type in ('log','warn','warning') and ('QA' in msg.text) else None)
 p.route(lambda url:urlparse(url).path in ('/','/index.html'),lambda r:r.fulfill(content_type='text/html',body=html));p.route('**/keep.js*',lambda r:r.fulfill(content_type='application/javascript',body=keep))
 p.route(re.compile(r'.*\.(mp3|wav|ogg|mp4|webm|mov).*'),lambda r:r.abort())
 p.add_init_script("""window.noDraw=true;for(let n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const f=WebGL2RenderingContext.prototype[n];WebGL2RenderingContext.prototype[n]=function(...args){if(!window.noDraw)f.apply(this,args)}}""")
 def boot():
  p.goto(url+'?chapterStart=select#castle',wait_until='domcontentloaded',timeout=120000);print('url',p.url,flush=True)
  p.wait_for_function('window.qa?.keep?.roomId==="out" && !keepAct.hidden',timeout=60000)
  print('READY',p.evaluate('({room:qa.keep.roomId,pos:qa.C.p.toArray(),state:qa.keep.data})'),flush=True)

 try:
  boot()
  # One stage-selection checkpoint, then only ordinary keyboard/mouse actions; diagnostics are read-only.
  def now():return p.evaluate("""()=>{let {keep:k,C:c,w}=qa;let a=k.origin;return {r:k.roomId,d:k.doors.map(d=>({...d,mesh:null})),x:c.p.x,z:c.p.z,a:a.toArray(),face:w.turn,hp:c.depart().kit.hp,items:k.items.map(o=>[o.id,o.p.x,o.p.z,o.kind]),enemy:k.targets.filter(g=>g.keep&&g.hp).map(g=>[g.tag,g.p.x,g.p.z,g.hp]),action:!keepAct.hidden&&keepAct.textContent,dialog:k.frozen,task:document.querySelector('#citadel header').innerText}} """)
  def speak():
   for _ in range(10):
    if not now()['dialog']:return
    p.keyboard.press('e')
  def go(x,z,rad=.46,room=None,t=12,threshold=None):
   start=time.monotonic();last=set();prev=None;stuck=0
   try:
    while time.monotonic()-start<t:
     s=now();dx=x-s['x'];dz=z-s['z'];length=math.hypot(dx,dz)
     if room and s['r']!=room or length<rad or threshold and threshold(s):return True
     if s['dialog']:speak();continue
     theta=s['face'];vx=(dx*math.cos(theta)+dz*math.sin(theta))/length;vz=(-dx*math.sin(theta)+dz*math.cos(theta))/length
     ix,iz=max([(X,Z) for X in [-1,0,1] for Z in [-1,0,1] if X or Z],key=lambda v:(v[0]*vx+v[1]*vz)/math.hypot(*v))
     keys=set(([('a' if ix<0 else 'd')] if ix else [])+([('w' if iz<0 else 's')] if iz else []))
     for k in last-keys:p.keyboard.up(k)
     for k in keys-last:p.keyboard.down(k)
     last=keys;p.wait_for_timeout(48)
     if prev and math.hypot(s['x']-prev[0],s['z']-prev[1])<.025:stuck+=1
     else:stuck=0
     if stuck>32:break
     prev=[s['x'],s['z']]
   finally:
    for key in last:p.keyboard.up(key)
   return False
  def path(x,z,r=.55):
   v=pick_path(p,x,z,r)
   if 'error' in v:raise Exception('no path '+str(v))
   for q in v['path']:
    if not go(*q,rad=.34,t=7):break
   return now()
  def gate(name):
   s=now();r=s['r'];g=next(d for d in s['d'] if d['to']==name);x=s['a'][0]+g['x'];z=s['a'][2]+g['z'];dx=g['dx'];dz=g['dz']
   for retry in range(4):
    if now()['r']!=r:break
    if g['stairs']:
     path(x,z,.64)
     if now()['r']==r:go(x,z,rad=.12,room=r,t=10)
    else:
     # Re-approach the centre of the jamb with the actual movement keys;
     # held diagonals can stop on the rim in a slow software-rendered frame.
     path(x-1.42*dx,z-1.42*dz,.53)
     go(x+dx*2,z+dz*2,rad=.12,room=r,t=15)
   q=now();print('NATIVE_CROSS',r,name,'actual',q['r'],[round(q['x'],2),round(q['z'],2)],flush=True);assert q['r']==name
  def fight():
   p.keyboard.press('3');start=time.monotonic();last=0
   try:
    while time.monotonic()-start<180:
     s=now()
     if not s['enemy']:break
     if s['dialog']:speak();continue
     if s['hp']<=1:p.keyboard.press('h')
     e=min(s['enemy'],key=lambda e:math.hypot(e[1]-s['x'],e[2]-s['z']))
     if time.monotonic()-last>8:print('combat',s['r'],[(x[0],x[-1]) for x in s['enemy']],s['hp'],flush=True);last=time.monotonic()
     if math.hypot(e[1]-s['x'],e[2]-s['z'])>1.3:go(e[1],e[2],rad=.91,t=1.6,threshold=lambda q:not q['enemy'])
     # Actual pointer aim using only camera projection and position of a visible foe.
     uv=p.evaluate("""id=>{const g=qa.keep.targets.find(g=>g.tag===id&&g.hp);if(!g)return null;const p=g.p.clone().add({x:0,y:.8,z:0}).project(qa.w.camera);return [(p.x+1)*innerWidth/2,(1-p.y)*innerHeight/2]}""",e[0])
     if uv and 0<uv[0]<800 and 0<uv[1]<450:p.mouse.move(*uv)
     p.keyboard.down('j')
     p.wait_for_timeout(450)
     p.keyboard.up('j')
   finally:p.keyboard.up('j')
   s=now();print('NATIVE_FIGHT',s['r'],s['enemy'],s['hp'],flush=True);assert not s['enemy'];speak()
  def action(id):
   s=now();obj=next(x for x in s['items'] if x[0]==id);s=path(obj[1],obj[2],1.45)
   print('NATIVE_ACTION',id,s['action'],flush=True);assert s['action'];p.keyboard.press('e');return now()
  # Native movement, combat and E interaction. Only the camera projection is read for aiming.
  p.keyboard.press('e');speak();fight()
  action('drainLever');go(now()['a'][0]-15,now()['a'][2]+24.8,rad=.44,t=22,threshold=lambda s:s['action']=='Спуститься в канализацию')
  p.keyboard.press('e');p.wait_for_function("qa.keep.roomId==='b8' && !document.body.classList.contains('landing')",timeout=35000)
  print('NATIVE_INFILTRATION',now()['r'],flush=True)
  action('b8');speak();gate('b9');fight();action('b9');speak();gate('b5');fight();gate('b1');action('b1')
  for key in ['Shift+Tab','Tab','Tab','Enter','Space','Tab','Tab','Enter']:p.keyboard.press(key)
  assert p.evaluate('qa.keep.data.flags.b1===true')
  speak();print('NATIVE_FIRST_PUZZLE',p.evaluate('qa.keep.data'),flush=True)
  assert p.evaluate("['out','b8','b9','b5','b1'].every(id=>qa.keep.data.flags[id+'!'])")
  print("PASS: native input from gate conversation through guards and drain to required keyboard-only cistern",flush=True)
  # Preserve only progress actually obtained above. Save through the game menu,
  # open the top-level landscape shell, and use its real title menu.
  p.locator('#southPause').click()
  p.locator('#saveSlot').click()
  assert p.locator('#saveSlot').inner_text()=='Игра сохранена'
  print("NATIVE_SAVE",p.evaluate("JSON.parse(localStorage.getItem('go2.save.manual')).keepRoom"),flush=True)
  p.goto(url+'?castleReload=1',wait_until='domcontentloaded')
  p.wait_for_function("document.querySelector('iframe[title=\"Кнопик ГО 2\"]')?.contentDocument?.querySelector('#titleLoad') || document.querySelector('#titleLoad')",timeout=60000)
  frame=p.locator('iframe[title="Кнопик ГО 2"]').element_handle().content_frame() if p.locator('iframe[title="Кнопик ГО 2"]').count() else p.main_frame
  print("COLD_TITLE",p.url,frame.url,flush=True)
  assert frame.locator('#skipReel').count()==0
  if frame.locator('#unlockReel').is_visible():frame.locator('#unlockReel').click()
  # The first intro plays naturally. A test must not invent a skip or mark it viewed.
  frame.locator('#titleLoad').click(timeout=90000)
  frame.locator('#manual').click()
  frame.wait_for_function('window.qa?.keep?.roomId==="b1" && qa.keep.data.flags.b1===true',timeout=90000)
  print("PASS_NATURAL_RESTORE",frame.evaluate('({room:qa.keep.roomId,opened:qa.keep.data.opened,flags:qa.keep.data.flags,retries:qa.keep.data.attempts})'),flush=True)
 except Exception:
  traceback.print_exc();raise
 finally:b.close();server.shutdown()
