"""Run with Playwright for Python. Set CHROME to use an installed Chromium.
   python go2/tests/castle.py [--mobile] [--fast]
   The fast option skips GPU draws, retaining gameplay and shader compilation.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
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
    browser = pw.chromium.launch(executable_path=os.getenv('CHROME'), args=['--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 740} if mobile else
                            {'width': 868, 'height': 542}, has_touch=mobile)
    page.set_default_timeout(160000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    # These probes are injected into the test browser only.
    html = (root / 'index.html').read_text().replace('const seeds=makeBreeze',
        'window.qa={keep,get C(){return C},get w(){return w},snapshot};const seeds=makeBreeze')
    keep = (root / 'keep.js').read_text().replace('return {stage,tick,',
        'return {enter,get R(){return R},get doors(){return doors},get items(){return props},get origin(){return origin},stage,tick,')
    page.route('**/index.html*', lambda r: r.fulfill(content_type='text/html', body=html))
    page.route('**/keep.js*', lambda r: r.fulfill(content_type='application/javascript', body=keep))
    if '--fast' in sys.argv:
        page.add_init_script("for(let n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[n]=()=>{}")
    page.goto(url + '?chapterStart=select#castle', wait_until='domcontentloaded')
    page.wait_for_function('window.qa?.keep?.roomId==="out" && !keepAct.hidden')
    result = page.evaluate((root / 'tests' / 'route.js').read_text())
    print(result, flush=True)
    assert result['revives'] >= 1 and len(result['loot']) == 5
    from doorway import check_walks
    check_walks(page,mobile)
    # Save and load using the actual buttons, including full page boot.
    page.evaluate("()=>qa.keep.enter('l1','l0')")
    page.locator('#southPause').click()
    page.locator('#saveSlot').click()
    assert page.locator('#saveSlot').inner_text()=='Игра сохранена'
    page.evaluate("localStorage.setItem('go2.ident.seen','1')")
    page.goto(url, wait_until='domcontentloaded')
    page.locator('#titleLoad').click()
    page.locator('#manual').click()
    page.wait_for_function('window.qa?.keep?.roomId==="l1"')
    assert page.evaluate('qa.keep.data.end && !qa.keep.targets.some(g=>g.hp)')
    page.locator('#journal').click()
    page.wait_for_selector('.keepGrid .here')
    assert not errors, errors
    print('PASS: gate-to-drain approach, five floors, manual save through title UI, journal and completed campaign.',flush=True)
    browser.close()
server.shutdown()
