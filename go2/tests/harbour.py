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
).replace('const aBuilding=new', 'window.portContact=b;const aBuilding=new')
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
      const {Harbour:H,Fl,player}=portQA;
      if(H.homes.length!==26)throw Error('Missing plots');
      for(const h of H.homes){
        H.clear();H.preview(h,true);
        const p=player.p.clone();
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
      if(H.paving(0,-75)==null)throw Error('Missing staircase');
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
        page.locator('#pauseSettings').click()
        page.locator('#southCam').click()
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
    print('OK: 26 doorways, terrace, photo controls and both cottage cameras')
