"""South capes integration. Run with CHROME pointing to Chrome, optionally --mobile."""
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
url = f'http://127.0.0.1:{server.server_port}/index.html#west'
mobile = '--mobile' in sys.argv
html = (root / 'index.html').read_text().replace(
    'F().prepare();keep.prepare();',
    'F().prepare();keep.prepare();window.capes={CapeExplore,CapeWest,CapeEast,C,Mn,Cove};'
).replace('    function Ot(qt) {\n      if(keep?.active)',
          '    window.touchCape=Ot;function Ot(qt) {\n      if(keep?.active)')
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
    page.wait_for_selector('#eagle button',state='attached')
    result=page.evaluate("""()=>{
      const {CapeExplore:e,CapeWest:w,CapeEast:a,C,Mn,Cove}=capes,p=C.p;
      const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
      const subject=p.clone().set(a.arch.x,a.arch.y+1,a.arch.z);
      const eye=subject.clone();eye.y+=18;
      CapeWilds.orbit(subject,subject,eye);
      assert(eye.y-subject.y<11&&eye.y-subject.y>4,'orbit through rock');
      const claims=new Set(),loot={},faults=[];
      let steps=0,rise=0,push=0,transitions=0;
      const west=[...e.westApproach,...w.path.slice(0,6),...w.grotto.slice(1),
        ...w.grotto.slice().reverse().slice(1),...w.path.slice(6),[918.7,2671.8]];
      const east=[...e.eastApproach,...a.fullRoute.slice(1)];
      for(const path of [west,west.slice().reverse(),east,east.slice().reverse()]){
        let [x,z]=path[0];
        p.set(x,Mn(x,z),z);p.capeLayer='upper';
        for(const [u,v] of path.slice(1)){
          const n=Math.ceil(Math.hypot(u-x,v-z)/.1);
          for(let j=1;j<=n;j++){
            const before=p.clone(),layer=p.capeLayer;
            const tx=x+(u-x)*j/n,tz=z+(v-z)*j/n;
            p.x=tx;p.z=tz;
            e.walk(p,before,Mn);touchCape(.016);
            p.y=Cove.floor(p.x,p.z,p).floor;
            const diff=Math.abs(p.y-before.y),offset=Math.hypot(p.x-tx,p.z-tz);
            assert(Number.isFinite(diff+offset),'invalid contact');
            if((diff>.25||offset>.14)&&faults.length<5)faults.push([tx,tz,diff,offset]);
            rise=Math.max(diff,rise);push=Math.max(push,offset);
            steps++;
            if(p.capeLayer!==layer)transitions++;
            if(e.inside(p)){
              const q=w.cavity(p.x,p.z);
              assert(q.ceiling-p.y>1.6,'head clearance');
              assert(e.floorAt(p.x,p.z,Mn(p.x,p.z),{capeLayer:'upper'})>q.ceiling,'ceiling leak');
            }
            const m=e.nearbyReward(p,k=>claims.has(k),Mn);
            if(m)assert(e.grant(m,claims,loot)&&!e.grant(m,claims,loot),'duplicate reward');
          }
          x=u;z=v;
        }
        assert(p.capeLayer==='upper','stuck below');
      }
      return {steps,rise,push,transitions,claims:[...claims],loot,faults}
    }""")
    print(result)
    assert not result['faults'] and result['transitions']==4
    assert len(result['claims'])==4 and result['loot']=={'Дублон':4,'Янтарь':4}
    assert not errors,errors
    browser.close()
