"""Castle state regression with explicit scripted fixtures.
Uses the real WebGL application, native room entry and save/load implementation.
Test-only hooks arrange unlocked rooms, combat damage and collection to isolate
state persistence, inactive previews and boss phase invariants (not a human playthrough).
Set CHROME for a local executable and CASTLE_SCREENSHOTS for output, if desired.
"""
import os,sys,threading,functools,json
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
src=Path(__file__).resolve().parents[1];out=Path(os.environ.get('CASTLE_SCREENSHOTS','/tmp'))
class Server(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Server,directory=src));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/index.html'
html=(src/'index.html').read_text().replace('const seeds=makeBreeze','window.qa={keep,get C(){return C},get w(){return w},snapshot};const seeds=makeBreeze')
keep=(src/'keep.js').read_text().replace('return {stage,tick,','return {enter,get R(){return R},get doors(){return doors},get items(){return props},get blocks(){return blocks},get origin(){return origin},stage,tick,')
def expose(p):
 p.route('**/index.html*',lambda r:r.fulfill(content_type='text/html',body=html));p.route('**/keep.js*',lambda r:r.fulfill(content_type='application/javascript',body=keep))
def game(p):
 print('navigating',flush=True);p.goto(url+'?chapterStart=select#castle',wait_until='domcontentloaded',timeout=160000);p.wait_for_function('window.qa?.keep?.roomId==="out" && qa.keep.data.started',timeout=150000);print('ready',flush=True)
def frames(p,n):
 p.evaluate('(n)=>new Promise(r=>{const f=()=>--n?requestAnimationFrame(f):r();requestAnimationFrame(f)})',n)
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
 p=b.new_page(viewport={'width':960,'height':590});p.set_default_timeout(120000)
 errors=[];p.on('pageerror',lambda e: errors.append(str(e)))
 expose(p);game(p)
 pre=p.evaluate("""()=>{const {keep:k,C,w}=qa;k.data.flags['b8!']=true;k.enter('b8',null);k.tick(C.p,.03,true);
 const names=k.stage.getObjectByName('CastleInteriors').children.map(m=>[m.name,m.children.map(c=>c.name)]);
 const preview=k.stage.getObjectByName('CastlePreviewFixtures:b9'),n=preview.geometry.getAttribute('position').count;
 const proof={names,count:n,visible:preview.visible,light:preview.material.color.r,
  foreignTargets:k.targets.filter(g=>g.tag?.startsWith('b9.')).length,foreignItems:k.items.filter(o=>o.id.startsWith('b9')).length};
 let a=k.origin,d=k.doors.find(d=>d.to==='b9');C.p.set(a.x+d.x-d.dx*.9,a.y,a.z+d.z-d.dz*.9);w.reset(C.p);return proof}""")
 print('PREVIEW_INITIAL',json.dumps(pre),flush=True)
 assert pre['visible'] and abs(pre['light']-.29)<.003 and pre['foreignTargets']==pre['foreignItems']==0,pre
 frames(p,6);p.screenshot(path=str(out/'after-neighbor-items.png'))
 loot=p.evaluate("""()=>{const {keep:k,C}=qa;k.data.flags['b9!']=true;k.enter('b9','b8');
 // Fixtures in active hall are hidden; real items are the only interactables.
 const pv=k.stage.getObjectByName('CastlePreviewFixtures:b9');const barrel=k.items.find(o=>o.kind==='barrel'),chest=k.items.find(o=>o.kind==='chest');
 const proof={activePreviewVisible:pv?.visible??false,barrel:!!barrel,chest:!!chest};barrel.damage();
 C.p.copy(chest.p);C.p.z+=1;k.tick(C.p,.02,true);keepAct.click();
 proof.used=[k.data.used['b9-cask'],k.data.used.b9];k.enter('b8','b9');
 const dim=k.stage.getObjectByName('CastlePreviewFixtures:b9');proof.countAfter=dim.geometry.getAttribute('position').count;
 proof.darken=dim.material.color.r;proof.foreign=k.items.some(o=>o.id.startsWith('b9'));return proof}""")
 print('PREVIEW_LOOT',json.dumps(loot),flush=True)
 assert loot['activePreviewVisible']==False and loot['barrel'] and loot['chest'] and all(loot['used']) and loot['countAfter']<pre['count'] and not loot['foreign'],loot
 boss=p.evaluate("""()=>{const {keep:k,C}=qa;k.data.flags.r0=k.data.flags.r3=true;k.data.seen.r9=true;
 k.enter('r5','r9');const king=k.targets.find(g=>g.role==='K');
 const intro=!!k.frozen,heading=document.querySelector('#citadel section h2').textContent;
 k.map();const still=heading===document.querySelector('#citadel section h2').textContent;
 for(let i=0;i<8;i++){const btn=document.querySelector('#citadel section button');if(!k.frozen||!btn)break;btn.click()}
 const a=k.origin,hit=n=>{king.hp-=k.damage(king,n);k.struck(king)};
 hit(100);const guard=k.targets.find(g=>g.tag==='r5.20');guard.hp=0;k.struck(guard);
 const phase2=[k.phase,king.hp,k.data.bossHP,k.data.dead['r5.20']];
 hit(100);hit(7);const phase3=[k.phase,king.hp,k.data.bossHP];
 // A hidden pillar must have no invisible blocker; rocks still exist.
 const hasPillar=k.blocks.some(o=>Math.abs(Math.abs(o.x-a.x)-7)<.01&&Math.abs(Math.abs(o.z-a.z)-6.4)<.01&&Math.abs(o.w-.65)<.01&&Math.abs(o.d-.65)<.01);
 const pos=C.p.toArray();const saved=qa.snapshot('manual');
 return {intro,still,introRead:k.data.bossIntro,phase2,phase3,hasPillar,pos,saved}}""")
 print('BOSS_BEFORE_RELOAD',json.dumps(boss),flush=True)
 assert boss['intro'] and boss['still'] and boss['introRead'] and boss['phase2']==[2,48,48,True] and boss['phase3']==[3,17,17] and not boss['hasPillar'] and boss['saved'],boss
 p.goto(url+'#load-manual',wait_until='domcontentloaded');p.reload(wait_until='domcontentloaded')
 p.wait_for_function("window.qa?.keep?.roomId==='r5'",timeout=150000)
 restored=p.evaluate("""()=>{const {keep:k,C}=qa,king=k.targets.find(g=>g.role==='K'),a=k.origin;
 const result={room:k.roomId,hp:king.hp,phase:k.phase,frozen:k.frozen,guard20:k.targets.some(g=>g.tag==='r5.20'&&g.hp),guard21:k.targets.some(g=>g.tag==='r5.21'&&g.hp),bossHP:k.data.bossHP,position:C.p.toArray(),ghost:k.blocks.some(o=>Math.abs(Math.abs(o.x-a.x)-7)<.01&&Math.abs(Math.abs(o.z-a.z)-6.4)<.01&&Math.abs(o.w-.65)<.01&&Math.abs(o.d-.65)<.01)};
 k.revive();result.afterDeath=[k.phase,king.hp,k.frozen];
 k.enter('r9','r5');k.enter('r5','r9');
 result.reentry=[k.phase,k.targets.find(g=>g.role==='K').hp,k.frozen];return result}""")
 print('BOSS_RESTORED',json.dumps(restored),flush=True)
 assert restored['hp']==17 and restored['phase']==3 and not restored['frozen'] and not restored['guard20'] and restored['guard21'] and not restored['ghost'] and restored['afterDeath']==[3,17,False] and restored['reentry']==[3,17,False],restored
 assert not errors,errors
 frames(p,4);p.screenshot(path=str(out/'after-boss-reload.png'));print('PASS',flush=True);b.close()
