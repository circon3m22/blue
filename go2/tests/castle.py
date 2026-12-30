"""Run with Playwright for Python. Set CHROME to use an installed Chromium.
   python go2/tests/castle.py [--mobile] [--fast]
   The fast option skips GPU draws, retaining gameplay and shader compilation.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from urllib.parse import urlparse
import sys
import threading
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
mobile = '--mobile' in sys.argv
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=root))
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/index.html'
errors = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'), args=['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--num-raster-threads=1'])
    page = browser.new_page(viewport={'width': 844, 'height': 390} if mobile else
                            {'width': 868, 'height': 542}, has_touch=mobile)
    page.set_default_timeout(160000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: print(m.text,flush=True) if m.type=='log' and m.text.startswith('castle:') else None)
    # These probes are injected into the test browser only.
    html = (root / 'index.html').read_text().replace('const seeds=makeBreeze',
        'window.qa={keep,get C(){return C},get w(){return w},snapshot};const seeds=makeBreeze')
    keep = (root / 'keep.js').read_text().replace('return {stage,tick,',
        'return {enter,get R(){return R},get doors(){return doors},get items(){return props},get origin(){return origin},stage,tick,')
    page.route(lambda url:urlparse(url).path in ('/','/index.html'), lambda r: r.fulfill(content_type='text/html', body=html))
    page.route('**/keep.js*', lambda r: r.fulfill(content_type='application/javascript', body=keep))
    if '--fast' in sys.argv:
        page.add_init_script("for(let n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[n]=()=>{}")
    def world():
        # Both direct desktop deep links and the real mobile landscape shell.
        page.wait_for_function("document.querySelector('iframe[title=\"Кнопик ГО 2\"]')?.contentDocument?.querySelector('#goatBoot') || document.querySelector('#goatBoot')",timeout=60000)
        return page.locator('iframe[title="Кнопик ГО 2"]').element_handle().content_frame() if page.locator('iframe[title="Кнопик ГО 2"]').count() else page.main_frame

    def activate(locator):
        locator.tap() if mobile else locator.click()

    page.goto(url + '?chapterStart=select#castle', wait_until='domcontentloaded')
    game=world()
    game.wait_for_function('window.qa?.keep?.roomId==="out" && qa.keep.data.started')
    result = game.evaluate((root / 'tests' / 'route.js').read_text())
    print(result, flush=True)
    assert result['revives'] >= 1 and len(result['loot']) == 5
    from doorway import check_walks
    check_walks(page,mobile,game)
    # Save and load using the actual buttons, including full page boot.
    game.evaluate("()=>qa.keep.enter('l1','l0')")
    activate(game.locator('#southPause'))
    activate(game.locator('#saveSlot'))
    assert game.locator('#saveSlot').inner_text()=='Игра сохранена'
    game.evaluate("localStorage.setItem('go2.ident.v5.seen','1')")
    # A hash-only navigation can stay in the current document. Use a distinct
    # URL (and keep storage), forcing title initialization in a fresh document.
    page.goto(url+'?castleReload=1', wait_until='domcontentloaded')
    # The real landscape shell owns the world in an iframe. Interact with
    # that existing game frame, not the outer shell and not a direct bypass.
    page.wait_for_function("document.querySelector('iframe[title=\"Кнопик ГО 2\"]')?.contentDocument?.querySelector('#titleLoad') || document.querySelector('#titleLoad')",timeout=60000)
    frame=page.locator('iframe[title="Кнопик ГО 2"]').element_handle().content_frame() if page.locator('iframe[title="Кнопик ГО 2"]').count() else page.main_frame
    print('cold title',page.url,frame.url,frame.evaluate('({hasTitle:!!document.querySelector("#titleScene"),body:document.body.className})'),errors,flush=True)
    activate(frame.locator('#titleLoad'))
    activate(frame.locator('#manual'))
    frame.wait_for_function('window.qa?.keep?.roomId==="l1"')
    assert frame.evaluate('qa.keep.data.end && !qa.keep.targets.some(g=>g.hp)')
    activate(frame.locator('#journal'))
    frame.wait_for_selector('.keepGrid .here')
    assert not errors, errors
    print('PASS: gate-to-drain approach, five floors, manual save through title UI, journal and completed campaign.',flush=True)
    browser.close()
server.shutdown()
