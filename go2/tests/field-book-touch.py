"""Field book touch regression (real /go2/ landscape shell, synthetic returning profile).
CHROME=/path/to/chromium python go2/tests/field-book-touch.py
Optionally set WEBKIT=/path/to/pw_run.sh to run the cross-engine phone-layout checks.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
    def copyfile(self, source, outputfile):
        try: super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError): pass

def check(browser, engine, viewport, server):
    w, h = viewport
    ctx = browser.new_context(viewport={'width': w, 'height': h},
                              is_mobile=True, has_touch=True, device_scale_factor=2)
    ctx.add_init_script("""localStorage.setItem('go2.ident.v5.seen','1');
    localStorage.setItem('go2.fieldbook.1',JSON.stringify({ids:['crab','squirrel','fern','king'],places:{}}));
    window.qaDraws=0; const orig=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(...args){
      if(this.canvas.id==='reel')++window.qaDraws;return orig.apply(this,args)
    }""")
    p = ctx.new_page()
    errors = []
    p.on('pageerror', lambda e:errors.append(str(e)))
    p.goto(f'http://127.0.0.1:{server.server_port}/go2/', wait_until='commit')
    f = p.frame_locator('iframe').first
    btn, book = f.locator('#titleBook'), f.locator('#fieldBook[open]')
    btn.wait_for(state='visible', timeout=90000)
    btn.scroll_into_view_if_needed()
    p.wait_for_timeout(500)  # let the title appearance finish
    if engine=='chromium':
        cdp=ctx.new_cdp_session(p)
        def finger(x,y,delta=0):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
            p.wait_for_timeout(170)
            if delta:
                for i in range(1,11):
                    cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y+delta*i/10}]})
                    p.wait_for_timeout(20)
            cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        r=btn.bounding_box()
        finger(r['x']+1,r['y']+r['height']/2) # edge stays put from touchstart through synthetic click
    else:
        btn.tap()
    book.wait_for(state='visible', timeout=3500)
    draws=book.evaluate('()=>window.qaDraws')
    p.wait_for_timeout(350)
    assert book.evaluate('()=>window.qaDraws') == draws, 'underlying menu is repainting'
    section=book.locator('section')
    assert section.locator('article').count()>10
    if engine=='chromium':
        r=section.bounding_box();x=r['x']+.45*r['width'];y=r['y']+.75*r['height']
        assert section.evaluate('(s,[x,y])=>!!document.elementFromPoint(x,y).closest("article")',[x,y])
        finger(x,y,-.55*r['height'])
        p.wait_for_timeout(200)
        assert section.evaluate('s=>s.scrollTop')>0, 'swipe starting on a specimen was swallowed'
    tabs=book.locator('nav button')
    assert tabs.count()==7
    assert 'Постройки' in tabs.nth(5).inner_text()
    for i in range(tabs.count()):
        tabs.nth(i).tap()
        assert tabs.nth(i).get_attribute('aria-pressed')=='true'
        assert section.inner_text().strip()
        if i==3: assert section.locator('.specimen.enemy').count()==1
    tabs.nth(2).tap()
    assert 'Белка' in section.inner_text() and 'Краб' in section.inner_text()
    p.set_viewport_size({'width':h,'height':w})
    # Title/collections stay usable in portrait; only a play action requests rotation.
    assert p.locator('#turnDevice[open]').count()==0
    assert book.is_visible()
    p.set_viewport_size({'width':w,'height':h})
    p.locator('#turnDevice[open]').wait_for(state='hidden')
    assert book.is_visible()
    book.locator('header button').tap()
    book.wait_for(state='hidden')
    old=btn.evaluate('()=>window.qaDraws')
    p.wait_for_timeout(450)
    assert btn.evaluate('()=>window.qaDraws')>old, 'title reel did not resume'
    btn.tap()
    book.wait_for(state='visible')
    assert not errors, errors
    print(engine, viewport, 'PASS: open, categories, modal pause, rotation, close, reopen', flush=True)
    ctx.close()

if __name__=='__main__':
    root=Path(__file__).resolve().parents[2]
    s=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    s.daemon_threads=True
    Thread(target=s.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            ch=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,
                args=['--no-sandbox','--disable-dev-shm-usage','--mute-audio'])
            for size in [(844,390),(667,375),(568,262)]:
                check(ch,'chromium',size,s)
            ch.close()
            if os.getenv('WEBKIT'):
                wk=pw.webkit.launch(executable_path=os.environ['WEBKIT'])
                check(wk,'webkit',(844,390),s)
                wk.close()
    finally:
        s.shutdown()
