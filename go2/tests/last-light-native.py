"""Exercise the two real island combat controllers and the winter river, using an ephemeral save.
Injected test-only setup gives a lethal final hit through the real damage system; renderer, clock,
checkpoint, input and return to play run normally. Use GO2_SHOTS for optional contact sheets.
"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
import sys,threading,os,json
ROOT=Path(__file__).resolve().parents[2]; dest=Path(os.environ.get('GO2_SHOTS','/tmp')); case=sys.argv[1];winter=case=='winter';touch='--touch' in sys.argv
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=ROOT));srv.daemon_threads=True;srv.handle_error=lambda *a:None;threading.Thread(target=srv.serve_forever,daemon=True).start()
h=(ROOT/'go2'/('winter.html' if winter else 'index.html')).read_text();sel='    const frame=t.info.render.frame\n    renderWinter()' if winter else '    function drawLastLight(){'
if winter: probe='''    window.sampleDeath=()=>({t:LastLight.elapsed,active:LastLight.active,p:[d.player.x,d.player.y],hp:d.player.hp,phase:d.chapter,down:d.riverRun?.down,frame:t.info.render.frame});
    window.stageRiver=()=>{if(!d.riverRun)d.enterRiver()};window.wound=()=>{const r=d.riverRun;if(!r)return false;d.player.hp=1;d.player.x=r.center+21;r.fall(d.player);r.waterTime=r.damageAt;r.chill(.02,d.player);return r.down};\n'''
else: probe='''    window.sampleDeath=()=>({active:LastLight.active,t:LastLight.elapsed,p:k().p.toArray(),hp:k().depart().kit?.hp,phase:keep.roomId,frame:t.info.render.frame,view:w.fixed,zoom:w.topSpan.value,paused:qt.paused,keys:[...lt],focus:document.hasFocus(),frozen:keep.frozen,dialog:!!document.querySelector("dialog[open]")});
    window.wound=()=>{const state=k().depart().kit;if(!state)return false;O('loadKit',{...state,hp:1});return O('hurt')};
    window.testRoom=()=>{const room='b1';castle.restore(room,{...castle.data,started:true},k().p);return keep.roomId};\n'''
assert h.count(sel)==1;h=h.replace(sel,probe+sel)
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio']);ctx=br.new_context(viewport={'width':700 if not touch else 720,'height':394 if not touch else 390},is_mobile=touch,has_touch=touch)
 pg=ctx.new_page();pg.set_default_timeout(120000);errors=[];pg.on('pageerror',lambda e:(errors.append(str(e)),print('ERROR',e,flush=True)));pg.on('console',lambda msg:errors.append(msg.text) if msg.type=='error' and 'shader' in msg.text.lower() else None)
 ctx.add_init_script("localStorage.setItem('go2.ident.v5.seen','1');localStorage.setItem('go2-south-graphics','1');localStorage.setItem('go2.rescue.1','7')")
 def route(rt):
  path=urlparse(rt.request.url).path
  if path.endswith('/go2/winter.html') if winter else path.endswith('/go2/') or path.endswith('/go2/index.html'):rt.fulfill(content_type='text/html',body=h)
  else:rt.continue_()
 ctx.route('**/*',route);uri=('winter.html?chapterStart=select#chapter:river' if winter else '?chapterStart=select#'+case);pg.goto('http://127.0.0.1:%s/go2/'%srv.server_port+uri,wait_until='commit');
 def target():
  for frame in pg.frames:
   if ('/winter.html' in frame.url if winter else (urlparse(frame.url).path.endswith('/go2/') and not frame.child_frames)):return frame
 pg.wait_for_timeout(800);fr=target()
 if not fr:pg.wait_for_timeout(1500);fr=target()
 assert fr,[(f.name,f.url) for f in pg.frames];fr.wait_for_function("document.querySelector('#goatBoot')?.dataset.state==='ready'&&typeof sampleDeath==='function'");
 if winter:fr.evaluate('stageRiver()')
 if case=='castle':print('ROOM',fr.evaluate('testRoom()'),flush=True)
 fr.evaluate('''()=>{const step=LastLight.advance.bind(LastLight);window.proofStop=.9;LastLight.advance=dt=>step(Math.min(dt,Math.max(0,proofStop-LastLight.elapsed)))}''');start=fr.evaluate('sampleDeath()');print('START',case,start,flush=True)
 fr.wait_for_function('LastLight.active||wound()',polling=250);fr.wait_for_function('LastLight.active');print('WOUND',fr.evaluate('sampleDeath()'),flush=True)
 tag=case+('-touch' if touch else '-pc');fr.evaluate('document.activeElement?.blur()');pg.keyboard.press('Escape');pg.keyboard.press('Space');pg.keyboard.down('KeyW');
 fr.wait_for_function('LastLight.active&&LastLight.elapsed>=.68');p=fr.evaluate('sampleDeath()');print('RED',p,flush=True);assert p['hp']==0 and p['active'];assert fr.locator('#lastLight strong').inner_text()=='МЕРТВ';pg.screenshot(path=str(dest/(tag+'-red.jpg')),type='jpeg',quality=84)
 fr.evaluate('window.proofStop=2.95');fr.wait_for_function('LastLight.elapsed>=2.75');p=fr.evaluate('sampleDeath()');print('REVIVE',p,flush=True);assert p['hp']==3;pg.screenshot(path=str(dest/(tag+'-revive.jpg')),type='jpeg',quality=84)
 fr.evaluate('window.proofStop=Infinity');pg.keyboard.up('KeyW');fr.wait_for_function('!LastLight.active');end=fr.evaluate('sampleDeath()');print('END',end,'errors',errors,flush=True);assert end['hp']==3 and end['phase']==start['phase'] and not errors;assert fr.locator('#lastLight').is_hidden();pg.screenshot(path=str(dest/(tag+'-play.jpg')),type='jpeg',quality=84)
 if not touch:
  if 'view' in start:assert (start['view'],start['zoom'])==(end['view'],end['zoom'])
  fr.locator('body>canvas').first.focus()
  import math
  for key in ['KeyW','ArrowDown','KeyD']:
   pg.keyboard.down(key);pg.wait_for_timeout(1200);now=fr.evaluate('sampleDeath()');pg.keyboard.up(key);print('INPUT',key,now,flush=True)
   if math.dist(now['p'],end['p'])>.02:break
  assert math.dist(now['p'],end['p'])>.02,(end,now)
 print('PASS',tag,flush=True);br.close()
srv.shutdown()
