"""Castle combat regression (Chromium/Playwright). Run from any directory:
    CHROME=/path/to/chromium python go2/tests/castle_combat.py [--mobile]

Enter via the real #castle page. Test-browser-only probes stage each authored
room, remove unrelated sentries, set the current weapon/nearby player position,
and inspect colliders. Club and pistol damage use actual keyboard J or a held
native touch on the attack control, not a direct health mutation. A guard
winds up via keep.tick; flashbang ignition and the independent trap are fixtures
using the original gameplay methods. No hooks are shipped in production.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import os
import tempfile
import threading
import sys
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
mobile = '--mobile' in sys.argv
out = Path(os.environ.get('ARTIFACTS') or tempfile.mkdtemp(prefix='go2-combat-'))
out.mkdir(parents=True, exist_ok=True)

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Quiet, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/go2/?chapterStart=select#castle'
html = (root / 'go2/index.html').read_text().replace('const seeds=makeBreeze',
    'window.qa={keep,get C(){return C},get w(){return w},Bombs};const seeds=makeBreeze')
html = html.replace('    function Et(_, J, ct = !1, ft = null, yt = null',
    '    window.testRay=(a,b,x,projectile)=>Et(a,b,false,null,x,projectile);function Et(_, J, ct = !1, ft = null, yt = null')
keep = (root / 'go2/keep.js').read_text().replace('return {stage,tick,',
    'return {enter,get R(){return R},get items(){return props},get origin(){return origin},get warnings(){return warnings},hazard,stage,tick,')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get('CHROME'), args=[
        '--enable-unsafe-swiftshader', '--disable-dev-shm-usage',
        '--num-raster-threads=1', '--renderer-process-limit=1'])
    page = browser.new_page(viewport={'width': 844, 'height': 390} if mobile else
        {'width': 768, 'height': 464}, device_scale_factor=1, has_touch=mobile,
        reduced_motion='reduce')
    page.set_default_timeout(120000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/go2/', lambda r: r.fulfill(content_type='text/html', body=html))
    page.route('**/keep.js*', lambda r: r.fulfill(content_type='application/javascript', body=keep))
    # Use the actual renderer for screenshots; bypass only GPU draw calls
    # during timed native-input gameplay to keep software-render tests stable.
    page.add_init_script('''window.noDraw=false;
        for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){
            const f=WebGL2RenderingContext.prototype[n];
            WebGL2RenderingContext.prototype[n]=function(...args){if(!window.noDraw)f.apply(this,args)}
        }''')
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function('window.qa?.keep?.roomId==="out" && qa.keep.data.started')
    page.evaluate('''()=>{qa.keep.enter('b9',null);let p=qa.C.p,a=qa.keep.origin;
        p.set(a.x,a.y,a.z+1);qa.w.reset(p)}''')
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    page.screenshot(path=str(out/'combat-before.png'))
    page.evaluate('window.noDraw=true')

    geometry = page.evaluate('''()=>{const k=qa.keep,p=qa.C.p,barrel=k.items.find(o=>o.kind==='barrel');
        for(const g of k.targets)if(g.keep&&g.hp){g.hp=0;k.struck(g)}k.tick(p,.05,true);
        const a=barrel.p.clone();a.y+=.67;a.z+=1.05;a.x+=.22;
        p.copy(a);p.y=barrel.p.y;k.collide(p);qa.w.reset(p);qa.C.dog.rotation.y=Math.PI;
        const target=barrel.p.clone();target.y+=.53;
        const wall=k.origin.clone();wall.y+=.67;wall.x=k.origin.x+k.R.w/2-.2;wall.z=k.origin.z+3;
        const end=wall.clone();end.x+=1.4;
        return {targetRay:testRay(a,target,barrel),wallRay:testRay(wall,end),solid:testRay(a,target),bulletRay:testRay(a,target,null,true)};}''')
    print('rays', geometry, flush=True)
    assert geometry['targetRay'] == 1 and 0 < geometry['wallRay'] < 1 and 0 < geometry['solid'] < 1 and geometry['bulletRay'] == 1, geometry

    def native_attack(slot):
        stage = page.evaluate('''slot=>{const k=qa.keep,c=qa.C,o=k.items.find(o=>o.kind==='barrel'),p=c.p;
            const approaches=slot===1?[[2.45,2.45],[-2.45,2.45],[2.45,-2.45],[-2.45,-2.45]]:[[.22,1.05]];
            let found=false;for(const [x,z] of approaches){p.copy(o.p);p.x+=x;p.z+=z;k.collide(p);
                const a=p.clone(),b=o.p.clone();a.y+=.82;b.y+=.53;
                if(slot!==1||Math.abs(p.x-o.p.x-x)+Math.abs(p.z-o.p.z-z)<.15&&testRay(a,b,o)===1){found=true;break}}
            if(!found)throw Error('Missing clear diagonal approach');qa.w.reset(p);
            c.dog.rotation.y=Math.atan2(o.p.x-p.x,o.p.z-p.z);c.attack('equip',slot);document.activeElement?.blur();
            return {dx:p.x-o.p.x,dz:p.z-o.p.z};}''', slot)
        if slot == 1:
            assert min(abs(stage['dx']), abs(stage['dz'])) > 2.2, stage
        if mobile:
            rect = page.locator('#fire').bounding_box()
            x, y = rect['x']+rect['width']/2, rect['y']+rect['height']/2
            cdp = page.context.new_cdp_session(page)
            cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'id':2,'x':x,'y':y}]})
            page.wait_for_timeout(1750)
            cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
        else:
            page.keyboard.down('j')
            page.wait_for_timeout(1750)
            page.keyboard.up('j')
        page.wait_for_timeout(150)
        result = page.evaluate('''()=>{const k=qa.keep,o=k.items.find(o=>o.kind==='barrel');
            return {hp:o.hp,used:!!k.data.used[k.roomId+'-cask'],ammo:document.querySelector('#ammo').textContent}}''')
        print('pistol' if slot == 1 else 'club', stage, result, flush=True)
        assert result['hp'] == 0 and result['used'], result

    native_attack(2)
    page.evaluate('window.noDraw=false')
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    page.screenshot(path=str(out/'combat-after-club.png'))
    page.evaluate('window.noDraw=true')
    page.evaluate('''()=>{qa.keep.enter('b8',null);for(const g of qa.keep.targets)if(g.keep&&g.hp){g.hp=0;qa.keep.struck(g)}qa.keep.tick(qa.C.p,.05,true)}''')
    native_attack(1)

    flash = page.evaluate('''()=>{const k=qa.keep,p=qa.C.p;k.enter('b5',null);const g=k.targets.find(o=>o.keep&&o.hp);
        for(const other of k.targets)if(other!==g&&other.keep&&other.hp){other.hp=0;k.struck(other)}
        g.p.copy(k.origin);g.p.z+=1;k.collide(g.p,.45);p.copy(g.p);p.z+=1.13;k.collide(p);g.timer=0;g.alert=true;g.wind=0;
        k.tick(p,.005,true);const pending=k.warnings.filter(w=>w.source===g).length;
        const trap=p.clone();trap.x+=3;k.hazard(trap,1,.65,null);
        qa.Bombs.ignite(k.stage,g.p.clone(),3,false,()=>{},()=>[g],()=>{},()=>true);
        const stunned=!!g.gearStun;k.tick(p,.02,true);
        return {pending,stunned,remaining:k.warnings.filter(w=>w.source===g).length,independent:k.warnings.filter(w=>!w.source).length};}''')
    print('flash',flash,flush=True)
    assert flash['pending']>0 and flash['stunned'] and flash['remaining']==0 and flash['independent']==1,flash
    flame = page.evaluate('''()=>{const k=qa.keep,p=k.origin.clone();p.y+=1.4;const here=k.floor(p.x,p.z);
        qa.Bombs.ignite(k.stage,p,1,false,()=>{},()=>[],()=>{},()=>true);qa.Bombs.tick(k.stage,.2,false);
        let f=k.stage.children.at(-1),y=f.position.y,n=f.count;qa.Bombs.tick(k.stage,0,true);return {floor:here,flame:y,count:n};}''')
    print('flame',flame,flush=True)
    assert abs(flame['floor']+.02-flame['flame'])<1e-4 and flame['count']==144,flame
    assert not errors, errors
    browser.close()
server.shutdown()
print(f'PASS; screenshots: {out}')
