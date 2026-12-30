"""Native input integration, e.g. CHROME=/usr/bin/chromium python go2/tests/native.py
Synthetic checkpoints place the character once at the dungeon inlet and once
by a cleared stairwell; the latter avoids playing all five floors merely to
exercise stairs. All subsequent walking, fighting, death, item interaction,
pause, journal and load actions use actual CDP touch and keyboard input.
Default skips GPU draws for speed; --render enables rasterization/screenshots.
No direct tick, damage, item callbacks or save writes."""
import os,sys,threading,functools,json,math,time
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
src=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('CASTLE_SCREENSHOTS','/tmp'));tag='castle-native'
chrome=os.environ.get('CHROME')
class Server(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Server,directory=src));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/index.html'
html=(src/'index.html').read_text().replace('const seeds=makeBreeze','window.qa={keep,get C(){return C},get w(){return w},snapshot};const seeds=makeBreeze')
keep=(src/'keep.js').read_text().replace('return {stage,tick,','return {enter,get R(){return R},get doors(){return doors},get items(){return props},get origin(){return origin},stage,tick,')
def expose(p):
 p.route('**/index.html*',lambda r:r.fulfill(content_type='text/html',body=html));p.route('**/keep.js*',lambda r:r.fulfill(content_type='application/javascript',body=keep));p.route('**/*.mp3*',lambda r:r.abort())
def state(p):
 return p.evaluate("""()=>{let {keep:k,C,w}=qa;let room=k.R,a=k.origin;const kit=C.depart().kit;
  return {room:k.roomId,x:C.p.x,z:C.p.z,y:C.p.y,origin:a.toArray(),face:w.turn,hp:kit.hp,slot:kit.slot,kit,
   attempts:k.data.attempts,flags:k.data.flags,used:k.data.used,seen:k.data.seen,task:document.querySelector('#citadel header').innerText,
   action:keepAct.hidden?'':keepAct.textContent,dialog:!document.querySelector('#citadel section').hidden,doors:k.doors.map(d=>({...d,mesh:null})),
   enemy:k.targets.filter(g=>g.keep&&g.hp).map(g=>({id:g.tag,hp:g.hp,x:g.p.x,z:g.p.z,role:g.role,wind:g.wind})),
   items:k.items.filter(o=>o.group.visible&&!k.data.used[o.id]).map(o=>({kind:o.kind,id:o.id,x:o.p.x,z:o.p.z}))} }""")
def do_talk(p):
 for i in range(10):
  if not p.locator('#citadel section').is_visible():return
  buttons=p.locator('#citadel section button')
  assert buttons.count()==1,buttons.all_text_contents()
  buttons.first.click()
 raise RuntimeError('dialog exceeded 10')
def frames(p,n):
 p.evaluate('(n)=>new Promise(r=>{const f=()=>--n?requestAnimationFrame(f):r();requestAnimationFrame(f)})',n)
def screenshot(p,name):
 if '--render' in sys.argv:p.screenshot(path=str(out/(tag+'-'+name+'.png')))
def pick_path(p,x,z,r=.45,door=None):
 # Pure geometry inspection to find rotation-independent waypoints; never mutate player.
 return p.evaluate("""({x,z,r,door})=>{const k=qa.keep,a=k.origin,h=qa.C.p,pt=h.clone(),room=k.R,H=40,N=8;
  const valid=(u,v)=>{pt.set(a.x+u/N,a.y,a.z+v/N);k.collide(pt);return Math.hypot(pt.x-a.x-u/N,pt.z-a.z-v/N)<.03};
  const tx=x-a.x,tz=z-a.z;
  let sx=Math.round((h.x-a.x)*N),sz=Math.round((h.z-a.z)*N);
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
  return {path:short.slice(1).map(([u,v])=>[a.x+u/N,a.z+v/N]),best} }""",dict(x=x,z=z,r=r,door=door))
def walker(p,cdp):
 touch=None
 def release():
  nonlocal touch
  if touch:cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});touch=None
 def step(vx,vz):
  nonlocal touch
  if not touch:
   x,y,rad=p.evaluate("()=>{const r=southPad.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2,r.width*.43]}")
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'id':1,'x':x,'y':y}]});touch=(x,y,rad)
  x,y,rad=touch
  cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'id':1,'x':x+vx*rad,'y':y+vz*rad}]})
 def go(x,z,d=.32,until=None,seconds=12):
  start=time.monotonic();initial=state(p)['room']
  prev=None;same=0
  try:
   while time.monotonic()-start<seconds:
    s=state(p)
    if (until and until(s)) or (s['room']!=initial):return s
    dx=x-s['x'];dz=z-s['z'];length=math.hypot(dx,dz)
    if length<d:return s
    angle=s['face'];vx=(dx*math.cos(angle)+dz*math.sin(angle))/length;vz=(-dx*math.sin(angle)+dz*math.cos(angle))/length
    power=min(1,max(.4,length/1.1))
    step(vx*power,vz*power);p.wait_for_timeout(90)
    if prev and math.hypot(s['x']-prev[0],s['z']-prev[1])<.025:same+=1
    else:same=0
    prev=(s['x'],s['z'])
    if same>14:raise RuntimeError('stuck '+str([(x,z),s]))
   raise RuntimeError('walk timeout '+str((x,z,state(p))))
  finally:release()
 def path(x,z,r=.6):
  way=pick_path(p,x,z,r)
  if 'error' in way:raise RuntimeError('no path '+str(way))
  for j,pt in enumerate(way['path']):go(*pt,d=.25)
  return state(p)
 return go,path
def ui_action(p,title):
 p.wait_for_function("(title)=>!keepAct.hidden&&keepAct.textContent===title",arg=title,timeout=4000)
 p.locator('#keepAct').tap()
def gate(p,dst,go,path):
 s=state(p);a=s['origin'];d=next(x for x in s['doors'] if x['to']==dst)
 dx,dz=d.get('dx') or 0,d.get('dz') or 0
 if d.get('stairs'):
  path(a[0]+d['x'],a[2]+d['z'],.75)
  if state(p)['room']!=dst:go(a[0]+d['x'],a[2]+d['z'],d=.10,until=lambda v:v['room']==dst)
  assert state(p)['room']==dst,(dst,state(p))
 else:
  x=a[0]+d['x'];z=a[2]+d['z']
  near_door=math.hypot(s['x']-x,s['z']-z)<2.1
  if near_door:
   go(x-dx*1.35,z-dz*1.35,d=.22)
  else:path(x-dx*1.35,z-dz*1.35,.35)
  go(x+dx*2,z+dz*2,until=lambda v:v['room']==dst)
  assert state(p)['room']==dst,(dst,state(p))
 print('native crossed',s['room'],dst,flush=True)
def move_to_obj(p,id,go,path):
 s=state(p);obj=next(x for x in s['items'] if x['id']==id)
 # An external collision field may force one side; settle in interaction radius.
 return path(obj['x'],obj['z'],1.55)
def fight(p,go,path):
 # No damage/kill shortcuts: club held by the native J key, use aiming/camera.
 p.keyboard.press('3');p.keyboard.down('j')
 start=time.monotonic()
 try:
  while time.monotonic()-start<40:
   s=state(p)
   if not s['enemy']:
    p.wait_for_timeout(180);return
   if s['hp']<=1:p.locator('#keepAid').tap()
   e=min(s['enemy'],key=lambda x:math.hypot(x['x']-s['x'],x['z']-s['z']))
   # Move to the live foe; let the automatic melee target selection fire.
   dist=math.hypot(e['x']-s['x'],e['z']-s['z'])
   if dist>2.3:
    try:go(e['x'],e['z'],d=1.5,until=lambda st:not st['enemy'],seconds=3)
    except RuntimeError as err:print('combat approach retry',str(err)[:100],flush=True)
   else:p.wait_for_timeout(230)
  raise RuntimeError('native battle timed out '+str(state(p)))
 finally:p.keyboard.up('j')
def inspect_hud(p):
 for width,height in [(844,390),(390,844),(568,320),(320,568)]:
  p.set_viewport_size(dict(width=width,height=height));frames(p,4)
  def surface():
   return p.evaluate("""()=>{const selectors=['#citadel header','#citadel aside','#keepAct','#eagle button','#journal','#southPause','#weapon','#fire','#southPad'];
    const rs={}; for(const id of selectors){const n=document.querySelector(id);if(!n||!n.checkVisibility())continue;const r=n.getBoundingClientRect();
     const overlap=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);rs[id]={rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],covered:overlap?.closest(id)?null:overlap?.id||overlap?.tagName};}
    return rs }""")
  print('HUD',width,height,json.dumps(surface(),ensure_ascii=False),flush=True);screenshot(p,f'hud-{width}x{height}')
  p.locator('#journal').tap();p.locator('#citadel section').wait_for(state='visible')
  print('MAP',width,height,p.evaluate("""()=>{const s=document.querySelector('#citadel section'),b=s.getBoundingClientRect();return [b.x,b.y,b.width,b.height,s.scrollHeight,s.clientHeight,s.querySelectorAll('.keepGrid>*').length,[...s.querySelectorAll('button')].map(e=>[e.textContent,e.getBoundingClientRect().bottom])]}"""),flush=True)
  screenshot(p,f'map-{width}x{height}')
  p.get_by_role('button',name='Вернуться',exact=True).tap()
 p.set_viewport_size(dict(width=844,height=390));frames(p,4)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=chrome,args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport=dict(width=844,height=390),has_touch=True);p.set_default_timeout(120000)
 errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 expose(p)
 if '--render' not in sys.argv:p.add_init_script("for(let n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[n]=()=>{}")
 p.goto(url+'?chapterStart=select#castle',wait_until='domcontentloaded');p.wait_for_function('window.qa?.keep?.roomId==="out" && !keepAct.hidden')
 cdp=p.context.new_cdp_session(p);go,path=walker(p,cdp)
 # Use a realistic state just after infiltration, in which the player started
 # the campaign and got the external gates open, and has not seen b9.
 p.evaluate("""()=>{const k=qa.keep;k.data.started=true;k.data.flags['out!']=true;k.data.flags.watch=true;k.data.flags.cart=true;k.enter('b8','out')}""")
 frames(p,5);assert state(p)['room']=='b8';print('baseline',tag,state(p),flush=True)
 move_to_obj(p,'b8',go,path);ui_action(p,'Прочесть');do_talk(p)
 print('read note',state(p)['used'],flush=True)
 move_to_obj(p,'b8-cask',go,path);ui_action(p,'Разбить бочку')
 p.wait_for_function("qa.keep.data.used['b8-cask']");print('b8-cask broken',flush=True)
 gate(p,'b9',go,path)
 # Wait without retaliation: actual hostile blows by NPCs, revive triggered by damage.
 for i in range(6):
   s=state(p)
   if s['attempts']>=1:break
   print('death attempt',i,'hp',s['hp'],'enemy',s['enemy'],'player',[s['x'],s['z']],flush=True)
   e=min(s['enemy'],key=lambda x:math.hypot(x['x']-s['x'],x['z']-s['z']))
   if math.hypot(e['x']-s['x'],e['z']-s['z'])>1.3:
    try:path(e['x'],e['z'],1.15)
    except RuntimeError as err:print('death path',str(err)[:200],flush=True)
   p.wait_for_timeout(1450)
 assert state(p)['attempts']>=1, state(p)
 print('dead/revived',state(p),flush=True)
 assert state(p)['room']=='b9'
 fight(p,go,path);p.wait_for_function("qa.keep.data.flags['b9!']");print('cleared',flush=True)
 move_to_obj(p,'b9',go,path);ui_action(p,'Открыть сундук');do_talk(p);p.wait_for_function("qa.keep.data.used.b9")
 move_to_obj(p,'b9-cask',go,path);ui_action(p,'Разбить бочку');p.wait_for_function("qa.keep.data.used['b9-cask']")
 inspect_hud(p)
 gate(p,'b5',go,path)
 gate(p,'b9',go,path)
 assert not state(p)['items'],state(p)
 p.locator('#southPause').tap();p.locator('#saveSlot').tap();assert p.locator('#saveSlot').inner_text()=='Игра сохранена';p.evaluate("localStorage.setItem('go2.ident.v5.seen','1')");p.goto(url+'?fixture='+tag,wait_until='domcontentloaded');p.locator('#titleLoad').tap();p.locator('#manual').tap();p.wait_for_function('window.qa?.keep?.roomId==="b9"')
 assert not state(p)['items']
 # A separate cleared checkpoint at the base of a flight lets us exercise
 # both directions with normal input; no staged movement up its steps.
 p.evaluate("""()=>{const k=qa.keep;k.data.flags['b3!']=true;k.data.flags['c3!']=true;k.data.seen.b3=k.data.seen.c3=true;
    const plan=keepPlan().rooms;['b3','c3'].forEach(id=>[...plan[id].army].forEach((_,i)=>k.data.dead[id+'.'+i]=true));k.enter('b3',null)}""")
 frames(p,5);gate(p,'c3',go,path);gate(p,'b3',go,path)
 assert state(p)['room']=='b3'
 print('PASS: staged keyboard and touch progression, death/revive, chest/barrels, map/orientation, save and reload',tag,errors,state(p),flush=True)
 assert not errors,errors
 b.close()
