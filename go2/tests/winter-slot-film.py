"""Browser regression: real taps/keys, a fresh local profile, no user saves.
The optional read-only position probe inspects the actual winter simulation.
"""
import os,time,threading,functools,json,sys
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
class H(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def do_GET(self):
        try: super().do_GET()
        except (BrokenPipeError,ConnectionResetError):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=str(ROOT)))
threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{srv.server_port}/go2/'
chrome=os.getenv('CHROME','/usr/bin/chromium')
out=Path(os.getenv("GO2_EVIDENCE","/tmp"));out.mkdir(exist_ok=True,parents=True)
def printj(name,d):print(name,json.dumps(d,ensure_ascii=False),flush=True)
def child(page,suffix):
    page.wait_for_function("document.querySelector('iframe')?.contentWindow?.location.pathname.includes("+json.dumps(suffix)+")&&!document.querySelector('iframe').inert")
    return page.wait_for_selector('iframe').content_frame()
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=chrome,args=['--disable-dev-shm-usage','--enable-unsafe-swiftshader','--disable-gpu-sandbox','--mute-audio'])
    if '--winter-only' not in sys.argv:
        for mobile in [False,True]:
            p=browser.new_page(viewport={'width':844,'height':390} if mobile else {'width':800,'height':450},has_touch=mobile,is_mobile=mobile)
            p.set_default_timeout(120000)
            js=[]
            p.on('pageerror',lambda e:js.append(str(e)))
            printj('OPEN',{'mobile':mobile,'url':url});p.goto(url,wait_until='commit')
            f=child(p,'/go2/');printj('FRAME',f.url)
            button=f.locator('#skipReel')
            button.wait_for(state='visible');printj('SKIP_VISIBLE',button.bounding_box())
            box=button.bounding_box()
            assert box['height']>=44 and box['x']>=0 and box['y']>=0 and box['x']+box['width']<=p.viewport_size['width'] and box['y']+box['height']<=p.viewport_size['height'],box
            # A first run can be skipped using a touch affordance or Escape.
            if mobile:button.tap()
            else:button.focus();p.keyboard.press('Escape')
            f.locator('#gameStart').wait_for(state='visible')
            assert not button.is_visible()
            assert p.evaluate("localStorage.getItem('go2.ident.seen')")=='1'
            assert f.locator('#introScene').count()==0
            # The menu survives a full reload, and explicit replay remains possible.
            p.reload(wait_until='commit');f=child(p,'/go2/')
            f.locator('#gameStart').wait_for(state='visible')
            assert not f.locator('#skipReel').is_visible()
            replay=f.locator('#replay')
            replay.tap() if mobile else replay.click()
            f.locator('#skipReel').wait_for(state='visible')
            p.screenshot(path=str(out/('intro-skip-mobile.png' if mobile else 'intro-skip-desktop.png')))
            f.locator('#skipReel').tap() if mobile else f.locator('#skipReel').click()
            f.locator('#gameStart').wait_for(state='visible')
            assert f.locator('#introScene').count()==0 and not f.locator('#skipReel').is_visible()
            printj('INTRO',{'mobile':mobile,'hitRegion':box,'errors':js})
            assert not js
            p.close()
        # Interrupted first run: leaving while the media/scene is still being
        # prepared must not force another compulsory intro.
        p=browser.new_page(viewport={'width':800,'height':450})
        p.set_default_timeout(120000);p.goto(url,wait_until='commit');f=child(p,'/go2/')
        f.locator('#unlockReel').click()
        assert p.evaluate("localStorage.getItem('go2.ident.started')")=='1'
        p.reload(wait_until='commit');f=child(p,'/go2/')
        f.locator('#gameStart').wait_for(state='visible')
        assert not f.locator('#skipReel').is_visible()
        printj('INTRO_INTERRUPTED',p.evaluate("Object.fromEntries(Object.entries(localStorage).filter(([k])=>k.startsWith('go2.ident.')))"))
        p.close()
    # The repro of WIN-AUTO-LOAD uses the built game, not a title-only stub.
    p=browser.new_page(viewport={'width':640,'height':360});p.set_default_timeout(120000)
    if '--fast' in sys.argv:p.add_init_script("for (const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[n]=()=>{}")
    js=[];p.on('pageerror',lambda e:js.append(str(e)))
    # Probe does not set coordinates/HP or change any action.
    winter=(ROOT/'go2/winter.html').read_text()
    needle='function K(){let G=s.view()';assert winter.count(needle)==1
    winter=winter.replace(needle,"function K(){window.__winterAudit=()=>({p:[s.player.x,s.player.y],stage:s.chapter});let G=s.view()")
    p.route('**/winter.html*',lambda r:r.fulfill(content_type='text/html',body=winter))
    p.goto(url+'winter.html?chapterStart=select#chapter:journal',wait_until='commit');f=child(p,'winter.html')
    def peek():
        return f.locator('body').evaluate("""()=>({origin:performance.timeOrigin,url:location.href,t:performance.now(),
         title:document.body.classList.contains('at-title'),checkpoint:localStorage.getItem('go2.winter.1'),hero:window.__winterAudit?.(),slot:document.querySelector('#auto')?.innerText})""")
    def load(slot):
        f.locator('#pause').click();f.locator('#titleLoad').click()
        before=peek();assert before['title']
        assert f.locator('#'+slot).is_enabled()
        f.locator('#'+slot).click()
        p.wait_for_function("document.querySelector('iframe')?.contentWindow.performance.timeOrigin!=="+str(before['origin']),timeout=120000)
        f.locator('#pause').wait_for(state='visible')
        after=peek();assert before['origin']!=after['origin'] and not after['title']
        assert before['checkpoint']==after['checkpoint']=='chapter:journal'
        printj('LOAD_'+slot.upper(),{'before':before,'after':after})
        return after
    f.locator('#pause').click();f.locator('#saveSlot').click()
    assert 'chapter:journal' in p.evaluate("localStorage.getItem('go2.save.manual')")
    f.locator('#gameStart').click()
    load('auto')
    p.screenshot(path=str(out/'winter-auto-resumed.png'))
    # The loaded game's normal WASD still responds.
    f.locator('canvas').first.click(position={'x':120,'y':90},force=True)
    before=peek();p.keyboard.down('w');p.wait_for_timeout(1250);p.keyboard.up('w');after=peek()
    assert before['hero']['p']!=after['hero']['p']
    printj('WINTER_MOVED',{'before':before['hero'],'after':after['hero']})
    load('manual')
    assert not js,js
    printj('ERRORS',js);p.close()
    browser.close()
srv.shutdown()
