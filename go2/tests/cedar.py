"""North pass integration. Run with CHROME pointing to Chrome, optionally --mobile."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import sys
import threading
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/index.html#cedar'
mobile = '--mobile' in sys.argv
html = (root / 'index.html').read_text().replace(
    'F().prepare();keep.prepare();cedar.prepare();',
    'F().prepare();keep.prepare();cedar.prepare();window.checkCedar={Cedar,cedar,C,qt,Mn,Cove,groves,Wilds,w};'
).replace(
    'function* Bt() {\n      if (!z) for (let _ of i.targets())',
    'if(i.targets)window.hitCedar=Vt;function* Bt() {\n      if (!z) for (let _ of i.targets())')
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width':390,'height':780} if mobile else {'width':1080,'height':720},
                            has_touch=mobile,is_mobile=mobile)
    page.set_default_timeout(100000)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m: errors.append(m.text) if 'Shader Error' in m.text else None)
    page.route('**/index.html*',lambda r:r.fulfill(content_type='text/html',body=html))
    page.add_init_script("""for(const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])
        WebGL2RenderingContext.prototype[name]=()=>{}""")
    page.goto(url,wait_until='domcontentloaded')
    page.wait_for_function('window.checkCedar?.C?.active')
    print(page.evaluate("""()=>{
      const {Cedar:plan,cedar:v,C,qt,Mn,Cove,groves,Wilds,w}=checkCedar;
      const {X,Z,houses}=plan;
      const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
      const pos=(x,z)=>C.p.clone().set(X+x,Mn(X+x,Z+z),Z+z);
      assert(Math.abs(C.p.x-X-32)<1,'landing');
      assert(houses.length===10&&v.guards.length===7,'incomplete village');
      const p=pos(0,0);
      for(const h of houses){
        for(let i=20;i>=-20;i--){
          const a=h.door[0]+h.s*i*.1,b=h.door[1]+h.c*i*.1;
          p.copy(pos(a,b));v.contact(p);Wilds.contact(p);
          assert(Math.hypot(p.x-X-a,p.z-Z-b)<.04,'blocked door '+h.label);
        }
        v.draw(p,2,p);
        assert(v.room(p.x,p.z)===h&&!h.shell.visible&&h.inside.visible,'interior '+h.label);
        assert(Math.abs(Cove.floor(p.x,p.z).floor-h.y-.105)<.02,'floor');
        assert(v.trace(pos(h.x,h.z),pos(h.x-h.s*(h.l+1),h.z-h.c*(h.l+1)),1)<1,'shot through wall');
        for(let a=-h.u;a<h.u;a+=.25)for(let b=-h.v;b<h.v;b+=.25)
          assert(Mn(X+h.x+a,Z+h.z+b)<h.y+.115,'terrain in '+h.label);
      }
      // Flood the actual native terrain from the north pass using the same
      // obstacles and maximum traversable grade as the walking controller.
      const stride=144,open=new Uint8Array(stride*stride),todo=[];
      const idx=(x,z)=>Math.round(x*2+62)+stride*Math.round(z*2+62);
      const node=i=>pos((i%stride-62)/2,(Math.floor(i/stride)-62)/2);
      const start=idx(32,15);todo.push(start);open[start]=1;
      for(let i=0;i<todo.length;i++){
        const a=todo[i],base=node(a);
        for(const b of [a-1,a+1,a-stride,a+stride]){
          if(open[b]||b<0||b>=open.length||b%stride<1||b%stride>stride-2)continue;
          const q=node(b),x=q.x,z=q.z;
          if(Math.abs(q.y-base.y)>.82)continue;
          v.contact(q);Wilds.contact(q);
          if(Math.hypot(q.x-x,q.z-z)>.01)continue;
          if(groves.highland(x,z,2.4,t=>Math.hypot(t.x-x,t.z-z)<t.collar+.235))continue;
          open[b]=1;todo.push(b);
        }
      }
      for(const h of houses)assert(open[idx(h.x,h.z)],'unreachable '+h.label);
      assert(open[idx(38,0)]&&open[idx(-5,1)],'pass connection');
      const gate=pos(26,3);
      v.draw(gate,3,gate);assert(houses.every(h=>h.shell.visible),'hidden shell');
      let warned=false;
      for(let i=0;i<60;i++){
        v.tick(gate,.027,true);
        warned ||= v.targets.some(g=>g.ring.visible);
        for(const g of v.targets)assert(!v.room(g.p.x,g.p.z),'guard in house');
      }
      assert(warned,'guard did not signal attack');
      const g=v.guards[0];
      hitCedar(g,1);
      assert(g.hp===3&&g.hit>0,'combat hit');
      v.tick(pos(76,46),.03,true);assert(!v.targets.length,'distant encounter');
      v.tick(gate,.03,true);assert(g.hp===3&&v.targets.includes(g),'lost patrol state');
      for(const s of v.guards)hitCedar(s,99);
      v.tick(gate,.03,true);assert(!v.targets.length,'defeated guard returned');
      return 'OK: doors, terrain, visibility, sentries, hits, retreat and clearance';
    }"""))
    assert not errors,errors
    browser.close()
