"""Browser-visible HUD and dialogue/pause regression.
CHROME=/path/to/chromium python go2/tests/castle_ui.py
Separate synthetic checkpoints to b8 and a visited atlas floor exercise the
ammo and scroll layouts. Shots, reload, pause, dialogue, viewports and beach entry are UI actions.
Headless tabs do not always emit a hidden visibility state; in this case
dispatch the normal visibilitychange directly so the normal app handler runs."""
import os,sys,threading,functools,json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
src=Path(__file__).resolve().parents[1]
out=Path(os.environ.get('CASTLE_SCREENSHOTS','/tmp'));tag='castle-ui'
chrome=os.environ.get('CHROME')
class Server(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Server,directory=src));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/index.html'
html=(src/'index.html').read_text().replace('const seeds=makeBreeze','window.qa={keep,get C(){return C},get w(){return w},snapshot};const seeds=makeBreeze')
keep=(src/'keep.js').read_text().replace('return {stage,tick,','return {enter,story,get R(){return R},get doors(){return doors},get items(){return props},get origin(){return origin},stage,tick,')
def expose(p):
 p.route('**/index.html*',lambda r:r.fulfill(content_type='text/html',body=html));p.route('**/keep.js*',lambda r:r.fulfill(content_type='application/javascript',body=keep));p.route('**/*.mp3*',lambda r:r.abort())
def state(p,selectors):
 return p.evaluate("""ids=>{let results={};for(const id of ids){const n=document.querySelector(id);if(!n||!n.checkVisibility()) {results[id]=null;continue;}
  const r=n.getBoundingClientRect();const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
  const corners=[[.2,.2],[.8,.2],[.2,.8],[.8,.8]].map(([x,y])=>{const e=document.elementFromPoint(r.x+r.width*x,r.y+r.height*y);return !!e&&n.contains(e)});
  results[id]={rect:[Math.round(r.x),Math.round(r.y),Math.round(r.width),Math.round(r.height)],visible:n.contains(hit),cornerHits:corners,
    coveredBy:n.contains(hit)?null:hit?.id||hit?.className||hit?.tagName,text:n.textContent.slice(0,120),inert:n.closest('[inert]')?.id||null}
  }return results}""",selectors)
def frames(p,n):
 p.evaluate('(n)=>new Promise(r=>{const f=()=>--n?requestAnimationFrame(f):r();requestAnimationFrame(f)})',n)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=chrome,args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 context=b.new_context(viewport=dict(width=844,height=390),has_touch=True);p=context.new_page();p.set_default_timeout(120000)
 errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 expose(p)
 p.goto(url+'?chapterStart=select#castle',wait_until='domcontentloaded');p.wait_for_function('window.qa?.keep?.roomId==="out" && qa.keep.data.started')
 p.evaluate("""qa.keep.story([['Черемша','Проверка связи.']])""")
 p.locator('#citadel section').wait_for(state='visible')
 dialog=p.locator('#citadel section').inner_text();print('chapter',dialog,flush=True)
 bg=p.context.new_page();bg.bring_to_front();bg.wait_for_timeout(250)
 p.bring_to_front();p.wait_for_timeout(250)
 paused=p.locator('#titleScene').is_visible()
 mode='background tab'
 if not paused:
  p.evaluate("""()=>{Object.defineProperty(document,'hidden',{get:()=>true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}""")
  mode='simulated visibilitychange'
 bg.close()
 pause=state(p,['#gameStart','#citadel section button'])
 print('AUTO-PAUSE',mode,paused or p.locator('#titleScene').is_visible(),pause,flush=True)

 if os.environ.get('CASTLE_SCREENSHOTS'):p.screenshot(path=str(out/f'{tag}-dialog-pause.png'))
 before=bool(pause.get('#gameStart') and pause['#gameStart']['visible'])
 if before:
  p.locator('#gameStart').tap(timeout=4000)
  assert p.locator('#citadel section').inner_text()==dialog
  assert p.locator('#titleScene').is_hidden()
  assert state(p,['#citadel section button'])['#citadel section button']['visible']
  print('resume dialogue same',flush=True)
 else:
  # Recover the test to continue independent HUD assessment; failure captured.
  p.locator('#gameStart').evaluate('e=>e.click()')
 while p.locator('#citadel section').is_visible():p.locator('#citadel section button').first.tap(force=True)
 # B8 no enemies; real ammo use has no combat AI confound.
 p.evaluate("""()=>{const k=qa.keep;k.enter('b8','out');let o=k.items.find(o=>o.id==='b8');let pos=qa.C.p;pos.copy(o.p);pos.z+=1.3;k.collide(pos);qa.w.reset(pos)}""")
 p.keyboard.press('2');frames(p,3)
 initial=p.evaluate('qa.C.depart().kit')
 print('GUN',initial,flush=True)
 p.keyboard.down('j');frames(p,18);p.keyboard.up('j');frames(p,3)
 after=p.evaluate('qa.C.depart().kit')
 print('SHOTS',after,flush=True)
 for width,height in [(844,390),(568,320),(390,844),(320,568)]:
  p.set_viewport_size(dict(width=width,height=height));frames(p,3)
  m=state(p,['#ammo','#keepAct','#keepAid','#eagle button','#fire','#roll','#southPad','#journal','#southPause'])
  print('HUD',width,height,json.dumps(m,ensure_ascii=False),flush=True)

  if os.environ.get('CASTLE_SCREENSHOTS'):p.screenshot(path=str(out/f'{tag}-mobile-{width}x{height}.png'))
  if m['#ammo'] and m['#ammo']['visible'] and width==568:
   p.locator('#ammo').tap(timeout=3000);print('reload tap',p.evaluate('qa.C.depart().kit'),flush=True)
 p.keyboard.press('r')
 p.wait_for_function('qa.C.depart().kit.ammo===17',timeout=20000)
 print('reload done',p.evaluate('qa.C.depart().kit'),errors,flush=True)
 if True:
  assert before
  assert p.evaluate("document.getElementById('ammo').closest('#citadel')!==null")
  h=p.evaluate("()=>{const a=ammo.getBoundingClientRect(),c=document.querySelector('#citadel header').getBoundingClientRect(),s=document.querySelector('#citadel header small').getBoundingClientRect();return [a.y,s.bottom,c.bottom,a.bottom]}");assert h[0]>=h[1] and h[3]<=h[2],h
  # Dense atlas fixture: a visited basement floor creates a scrollable panel.
  # The real touch starts over a room cell, not a blank margin; touch-action
  # must permit vertical panning even on a child button.
  p.set_viewport_size(dict(width=568,height=320));frames(p,3)
  p.evaluate("""()=>{const k=qa.keep;for(const r of Object.keys(keepPlan().rooms).filter(r=>r.startsWith('b'))){k.data.seen[r]=true;k.data.flags[r]=true;k.data.flags[r+'!']=true}}""")
  p.locator('#journal').tap();p.locator('#citadel section').wait_for(state='visible')
  cdp=p.context.new_cdp_session(p)
  scroll=lambda:p.evaluate("()=>document.querySelector('#citadel section').scrollTop")
  initial=scroll()
  x,y=p.evaluate("""()=>{const e=[...document.querySelectorAll('.keepGrid>*')].find(e=>{let r=e.getBoundingClientRect();return r.top>85&&r.bottom<290});let r=e.getBoundingClientRect();return [r.x+r.width*.5,r.y+r.height*.66]}""")
  for i,Y in enumerate([y,y-10,y-35,y-65,y-94,y-110]):
   cdp.send('Input.dispatchTouchEvent',{'type':'touchStart' if not i else 'touchMove','touchPoints':[{'id':1,'x':x,'y':Y}]});p.wait_for_timeout(40)
  cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});p.wait_for_timeout(300)
  assert scroll()>initial,('atlas failed to pan',initial,scroll())
  p.get_by_role('button',name='Вернуться',exact=True).tap(timeout=3000);assert p.locator('#citadel section').is_hidden()
  print('actual scroll/tap return PASS',flush=True)
  # The same control moves back to the island HUD after leaving the castle.
  p.goto(url+'?island=1#beach',wait_until='domcontentloaded');p.wait_for_function("document.body.classList.contains('walking')&&window.qa")
  p.keyboard.press('2');p.wait_for_function("document.getElementById('ammo').parentElement.id==='southBattleHud'")
  assert not p.evaluate("document.body.hasAttribute('data-keep')")
  print('non-castle HUD restore PASS',flush=True)
 assert not errors,errors
 b.close()
