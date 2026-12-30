"""Playwright regression checks for the port, beach cottages and photo mode.

Run python go2/tests/harbour.py with CHROME pointing to an installed Chrome.
Skip rasterization for the movement checks. Shaders still compile and link.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import threading
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/index.html'
html = (root / 'index.html').read_text().replace(
    'F().prepare();keep.prepare();',
    '''window.portQA={Harbour,Fl,Ws,t,h,get w(){return w},get player(){return k()},nt};
    F().prepare();keep.prepare();'''
).replace('const aBuilding=new', 'window.portContact=b;window.portSolids={roots,walls:a,plants:c};const aBuilding=new')
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 780}, is_mobile=True, has_touch=True)
    page.set_default_timeout(120000)
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda m: errors.append(m.text) if 'Shader Error' in m.text else None)
    page.route('**/index.html*', lambda r: r.fulfill(content_type='text/html', body=html))
    page.add_init_script("""for (const name of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])
        WebGL2RenderingContext.prototype[name]=()=>{}""")
    page.goto(url+'#shells', wait_until='domcontentloaded')
    page.wait_for_function('window.portQA?.player?.active && !!window.portContact')
    page.evaluate("""()=>{
      const {Harbour:H,Fl,Ws,player}=portQA;
      if(H.homes.length!==49)throw Error('Missing plots');
      for(const h of H.homes){
        H.clear();H.preview(h,true);
        const p=player.p.clone();
        if(h.ruin){
          if(h.group||h.doorArt||H.openHomes.includes(h))throw Error('Ruin opened: '+h.name);
          for(let offset of [-.46,0,.46]){
            const [x,z]=H.contact(...H.town(h,h.door+offset,h.l-.12),true);
            if(H.room||H.local(h,x,z)[1]<h.l+.4)throw Error('Walked through boards');
          }
          continue;
        }
        for(let i=0;i<32;i++){
          const [x,z]=Fl(...H.town(h,h.door,h.l+1.6-.08*i));
          p.set(x,h.base,z);portContact(p);
          if(Math.hypot(p.x-x,p.z-z)>.06)throw Error('Blocked entrance: '+h.name);
        }
        if(H.room!==h||!h.group.visible)throw Error('Missing interior: '+h.name);
        H.contact(...H.town(h,h.door,h.l+.3),true);
        if(H.room)throw Error('Blocked exit: '+h.name);
        H.preview(h,false);
      }
      // Survey the cuts between buildings and check for single protruding
      // triangles at the edges, not just at the centre of each step.
      for(const h of H.homes){
        for(let x=-h.r;x<=h.r;x+=.24)for(let z=-h.l;z<=h.l;z+=.24){
          if(Ws(...H.town(h,x,z))>h.base+.105)throw Error('Ground in room: '+h.name);
        }
      }
      if(H.flights.length!==13||H.paving(0,-75)==null)throw Error('Missing staircase');
      const p=player.p.clone();
      for(const f of H.flights){
        let last=f.slabs[0].y;
        for(const t of f.slabs){
          const n=(t.a+t.b)/2;
          if(t.step&&Math.abs(t.y-last-f.rise)>1e-6)throw Error('Unequal riser');
          if(!t.step&&Math.abs(t.y-last)>1e-6)throw Error('Sloped landing');
          last=t.y;
          for(let offset of [-.42,0,.42]){
            const [a,b]=Fl(f.x+offset,-n);
            p.set(a,H.floor(a,b),b);portContact(p);
            if(Math.hypot(p.x-a,p.z-b)>.05)throw Error('Blocked steps at '+[f.x,n]);
          }
          for(let dx=-f.width*.49;dx<=f.width*.49;dx+=.12){
            const x=f.x+dx;
            if(!t.edge && Math.abs(H.paving(x,-n)-t.y)>1e-6)throw Error('Twisted step');
            for(const z of [-t.a-.001,-n,-t.b+.001]){
              if(Ws(x,z)>H.paving(x,z)+.008)throw Error('Ground through steps at '+[x,z]);
            }
          }
        }
        for(const n of [f.lower,f.upper]){
          for(let dx=-.65;dx<=.65;dx+=.1){
            const x=f.x+dx,z=-n+(n===f.lower?.001:-.001);
            const street=H.floor(...Fl(x,z))??Ws(x,z);
            if(Math.abs(H.paving(x,-n)-street)>.042)throw Error('Raised joint at '+[x,z]);
          }
        }
      }
      // Walk each street in 20 cm increments. The edge of a market stall
      // or a decorative planter must never obstruct a path to a door.
      for(const [w,...points] of H.roads)for(let k=1;k<points.length;k++){
        const [x,z]=points[k-1],dx=points[k][0]-x,dz=points[k][1]-z;
        const count=Math.ceil(Math.hypot(dx,dz)*5);
        for(let i=0;i<=count;i++){
          const u=x+dx*i/count,v=z+dz*i/count;
          if(H.lot(u,v,.6))continue;
          const [a,b]=Fl(u,v);
          p.set(a,H.floor(a,b)??Ws(u,v),b);portContact(p);
          if(Math.hypot(p.x-a,p.z-b)>.05)throw Error('Blocked path '+[u,v]);
        }
      }
      const {roots,walls,plants}=portSolids;
      const probes=[...roots.values()].flat();
      const fences=walls.filter(w=>w[2]===.63);
      if(probes.length<1000||!fences.length)throw Error('Missing gardens or fences');
      for(const [x,z] of [...probes,...fences,...plants.filter(item=>item[3])]){
        const [a,b]=Fl(x+.017,z);
        p.set(a,Ws(x,z),b);portContact(p);
        if(Math.hypot(p.x-a,p.z-b)<.04)throw Error('Missing contact at '+[x,z]);
      }
      for(const z of [-30,-55,-80])
        if(H.paving(0,z)!==null)throw Error('Stairs cross the junction at '+z);
    }""")
    camera = """()=>{const {w,t,h}=portQA;
      return [w.camera.zoom, +w.camera.rotation.x.toFixed(5), w.camera.far,
        t.getPixelRatio(), h.shadow.mapSize.x, document.body.dataset.beachGraphics]}"""
    move = """z=>{const {Fl,Ws,player}=portQA;const [x,v]=Fl(0,z);player.p.set(x,Ws(0,z),v)}"""
    page.evaluate(move, -85)
    page.wait_for_function('portQA.Harbour.homes[25].doorArt.children[0].rotation.y>1.3')
    assert page.evaluate('portQA.Harbour.homes[25].group.visible')
    before = page.evaluate(camera)
    page.evaluate(move, -86.05)
    page.wait_for_function('portQA.Harbour.room?.i===25')
    assert before == page.evaluate(camera)
    for action in ('touch', 'mouse'):
        page.locator('#southPause').click()
        page.locator('#titleOptions').click()
        page.locator('[data-tab=video]').click()
        page.locator('[data-setting=southCam]').click()
        page.wait_for_function('portQA.w.photo')
        assert page.evaluate("""()=>[...document.body.children].filter(e=>
          e.offsetWidth&&e.offsetHeight&&getComputedStyle(e).visibility!=='hidden'
        ).map(e=>e.tagName)""") == ['CANVAS']
        assert page.evaluate(camera)[2] >= 2140
        if action == 'touch':
            page.touchscreen.tap(200,340)
            assert page.evaluate('portQA.w.photo')
            page.touchscreen.tap(200,340)
        else:
            page.mouse.dblclick(165,370)
        page.wait_for_function('!portQA.w.photo')
        assert before == page.evaluate(camera)
    page.goto(url+'?test=cottages#beach', wait_until='domcontentloaded')
    page.wait_for_function('window.portQA?.player?.cottages?.().length')
    for fixed in (True,False):
        page.evaluate('fixed=>{portQA.w.fixedMode(fixed);portQA.nt()}',fixed)
        move = """z=>{const {player}=portQA,b=player.cottages()[0];
          const [x,y]=b.point(0,z);player.p.set(x,b.y+.64,y)}"""
        for pos in (2.4,1.8,1,2.4):
            page.evaluate(move,pos)
            page.wait_for_function('portQA.player.indoors===' + ('true' if pos<2 else 'false'))
            page.wait_for_timeout(350)
            if pos==2.4:
                before = page.evaluate(camera)
            else:
                assert before == page.evaluate(camera)
    browser.close()
    assert not errors, errors
    print('OK: 46 doorways, 3 boarded houses, 13 staircases, photo controls and both cottage cameras')
