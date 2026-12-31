"""Real mandatory GO2 intro: preflight, interrupted HTTP audio, failed artwork.
CHROME=/path/to/chromium python go2/tests/title-recovery.py
Uses actual MP3 and original WebGL assets. No artificial media clock.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import time
from pathlib import Path
from threading import Event, Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
release = Event()
mode = 'normal'
network = []
audio = (root/'go2/audio/blue-intro.mp3').read_bytes()

class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
    def do_GET(self):
        if mode=='slow-graphics' and '/intro/art/bg_beach.jpg' in self.path:
            time.sleep(8)
        if '/audio/blue-intro.mp3' in self.path:
            dest = self.headers.get('Sec-Fetch-Dest','')
            network.append((mode,dest))
            if mode == 'error':
                self.send_error(404); return
            if mode == 'slow-audio': time.sleep(8)
            if mode == 'stalled':
                # A valid stream starts near BLUE PRESENTS; the connection
                # is left open without EOF, an error or further bytes.
                self.send_response(200)
                self.send_header('Content-Type','audio/mpeg')
                self.send_header('Content-Length',str(len(audio)))
                self.end_headers()
                try:
                    self.wfile.write(audio[:56000]);self.wfile.flush()
                    release.wait(90)
                except (BrokenPipeError, ConnectionResetError): pass
                return
        if mode == 'art' and '/intro/art/bg_beach.jpg' in self.path:
            self.send_error(404);return
        try: super().do_GET()
        except (BrokenPipeError, ConnectionResetError): pass

probe = """
window.cues=[]
const orig=HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play=function(...args){
 if(this.src.startsWith('blob:')){
    window.track=this
    cues.push(['play',performance.now(),this.src.startsWith('blob:')?'buffered':'native',navigator.userActivation.isActive])
    this.addEventListener('playing',()=>cues.push(['playing',performance.now(),this.currentTime]),{once:true})
 }
 return orig.apply(this,args)
}
new MutationObserver(records=>{
 for (const {target} of records) {
  if(target.id==='introScene'&&!target.hidden) cues.push(['collage',performance.now(),track?.currentTime])
  if(target.id==='introStatus'&&!target.hidden) cues.push(['status',performance.now(),target.textContent])
  if(target.id==='introFailure'&&!target.hidden) cues.push(['fault',performance.now()])
  if(target.id==='opening'&&target.hidden) cues.push(['finished',performance.now(),localStorage.getItem('go2.ident.v5.seen')])
 }
}).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden']})
"""

def open_game(browser, case, mobile=False):
    global mode
    mode=case;release.clear()
    page=browser.new_page(viewport={'width':844,'height':390} if mobile else {'width':800,'height':450},
        has_touch=mobile,is_mobile=mobile)
    page.set_default_timeout(90000);errors=[]
    page.on('pageerror', lambda e:errors.append(str(e)))
    page.add_init_script(probe)
    page.goto(f'http://127.0.0.1:{server.server_port}/go2/',wait_until='commit')
    frame=page.frame_locator('iframe').first
    return page,frame,errors

def start(frame,mobile=False):
    item=frame.locator('#unlockReel')
    item.tap() if mobile else item.click()

def scene_visible(f):
    return f.locator('#introScene:not([hidden])').count()>0

def complete(page,f):
    f.locator('#gameStart').wait_for()
    cues=f.locator('body').evaluate('()=>cues')
    assert f.locator('body').evaluate("()=>localStorage.getItem('go2.ident.v5.seen')")=='1', cues
    finishes=[q for q in cues if q[0]=='finished']
    assert finishes and finishes[-1][2]=='1', cues
    collage=[q for q in cues if q[0]=='collage']
    # The original first WebGL frame is prepared at time zero. Slow
    # software rendering may delay the mutation observer by a fraction
    # of a second; the runtime itself enforces a 650 ms cut guard.
    assert collage and 2.85<=collage[-1][2]<3.65,cues
    assert (finishes[-1][1]-collage[-1][1])>=11000,cues
    assert not f.locator('#introFailure').is_visible()
    assert not any(q[0]=='status' for q in cues),cues
    return cues

def proof(page,name):
    if os.getenv('QA_PROOF'):
        page.screenshot(path=str(Path(os.environ['QA_PROOF'])/('intro-'+name+'.png')))

def delayed_preflight(browser,case,mobile=False):
    p,f,errors=open_game(browser,case,mobile)
    f.locator('#opening').wait_for()
    p.wait_for_timeout(2000)
    # Both artwork and the complete audio precede the film clock. The
    # waiting frame is black, no overlay, no skip, and no playing media.
    assert f.locator('body').evaluate("()=>!window.track&&document.querySelector('#introStatus').hidden")
    assert not f.locator('#unlockReel').is_visible()
    assert f.locator('#skipReel,.go2-skip').count()==0
    assert not f.locator('#gameStart').is_visible()
    proof(p,case+'-preflight')
    start(f,mobile)
    f.locator('#introScene:not([hidden])').wait_for()
    for key in ('Escape','Space','Enter'):
        p.keyboard.press(key)
    assert not f.locator('#gameStart').is_visible()
    cues=complete(p,f)
    assert any(q[0]=='play' and q[2]=='buffered' for q in cues),cues
    assert (case,'empty') in network,network
    assert not any(k==case and d=='audio' for k,d in network),network
    print(case.upper(),'PREFLIGHT COMPLETED',cues[-6:],flush=True)
    release.set();p.close()
    assert not errors,errors

def failure(browser,case,mobile=False):
    global mode
    p,f,errors=open_game(browser,case,mobile)
    f.locator('#introFailure').wait_for()
    proof(p,case+'-fault')
    assert not f.locator('#gameStart').is_visible()
    assert f.locator('body').evaluate("()=>localStorage.getItem('go2.ident.v5.seen')") is None
    assert f.locator('#introRetry').is_visible() and f.locator('#introExit').is_visible()
    print(case.upper(),'FAULT',f.locator('#introStatus').inner_text(),flush=True)
    # Repair network and retry same document. No seen marker until the
    # final original collage frame has run; replay still uses the normal reel.
    mode='normal';release.set()
    if case=='stalled':
        f.locator('#introExit').click()
        f.locator('#gameStart').wait_for()
        assert f.locator('body').evaluate("()=>localStorage.getItem('go2.ident.v5.seen')") is None
        p.reload(wait_until='commit')
        f=p.frame_locator('iframe').first
        start(f)
    elif mobile:f.locator('#introRetry').tap()
    else:f.locator('#introRetry').click()
    # A browser that lost user activation while the retry preloaded may
    # require the pre-film icon. It never advances an active film.
    f.locator('#introScene:not([hidden]),#unlockReel:not([hidden])').first.wait_for()
    if f.locator('#unlockReel').is_visible():start(f,mobile)
    cues=complete(p,f);print(case.upper(),'RETRY COMPLETED',cues[-6:],flush=True)
    if case=='error':
        f.locator('#replay').click()
        f.locator('#introScene:not([hidden]),#unlockReel:not([hidden])').first.wait_for()
        if f.locator('#unlockReel').is_visible():start(f,mobile)
        f.locator('#introScene:not([hidden])').wait_for()
        assert not f.locator('#gameStart').is_visible()
        cues=complete(p,f);print('DESKTOP REPLAY',cues[-5:],flush=True)
    p.close()
    assert not errors,errors

def mandatory(browser):
    p,f,errors=open_game(browser,'normal')
    f.locator('#unlockReel').wait_for()
    # An obsolete dismissed marker from the former skip feature must not
    # suppress the first complete viewing.
    p.evaluate("localStorage.setItem('go2.ident.v5.dismissed','1')")
    p.reload(wait_until='commit');f=p.frame_locator('iframe').first
    start(f)
    f.locator('#introScene:not([hidden])').wait_for()
    for key in ('Escape','Space','Enter','ArrowRight'):
        p.keyboard.press(key)
    p.mouse.dblclick(400,220)
    assert f.locator('#skipReel,.go2-skip').count()==0
    assert not f.locator('#gameStart').is_visible()
    cues=complete(p,f);print('MANDATORY',cues[-6:],flush=True)
    p.close();assert not errors,errors

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root))
    server.daemon_threads=True
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,
             args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader',
                   '--autoplay-policy=document-user-activation-required','--disable-dev-shm-usage','--mute-audio'])
            mandatory(browser)
            delayed_preflight(browser,'slow-audio')
            delayed_preflight(browser,'slow-graphics',True)
            failure(browser,'error')
            failure(browser,'stalled')
            failure(browser,'art',True)
            browser.close()
    finally:
        release.set();server.shutdown()
