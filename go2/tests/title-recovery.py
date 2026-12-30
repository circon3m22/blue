"""Real mandatory GO2 intro: interrupted HTTP media, recovery, failed artwork.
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
            if (mode == 'partial' and dest == 'audio') or mode == 'stalled':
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
 if(this.src.includes('/audio/blue-intro.mp3')||this.src.startsWith('blob:')){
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
    return f.locator('#introScene').is_visible()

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
    return cues

def proof(page,name):
    if os.getenv('QA_PROOF'):
        page.screenshot(path=str(Path(os.environ['QA_PROOF'])/('intro-'+name+'.png')))

def partial_audio(browser):
    global mode
    p,f,errors=open_game(browser,'partial')
    start(f)
    # First packet rendered, then real currentTime remains stuck in BLUE.
    p.wait_for_timeout(4500)
    state=f.locator('body').evaluate('()=>[track.currentTime,track.readyState]')
    assert .1<state[0]<3,state
    assert not scene_visible(f)
    assert not f.locator('#gameStart').is_visible()
    proof(p,'buffering')
    # Ordinary activation must not provide a shortcut while the first packet
    # is stuck. The explicit skip affordance (or Escape after BLUE) is tested separately.
    assert f.locator('#skipReel').is_visible()
    for key in ('Space','Enter'):
        p.keyboard.press(key)
    assert not f.locator('#gameStart').is_visible()
    cues=complete(p,f)
    assert any(q[0]=='play' and q[2]=='buffered' for q in cues),cues
    assert any(q[0]=='status' and 'Восстанавливаем' in q[2] for q in cues),cues
    assert ('partial','empty') in network,network
    print('PARTIAL RECOVERED',state,cues,flush=True)
    release.set();p.close()
    assert not errors,errors

def failure(browser,case,mobile=False):
    global mode
    p,f,errors=open_game(browser,case,mobile)
    if case!='art':start(f,mobile)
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
    cues=complete(p,f);print(case.upper(),'RETRY COMPLETED',cues[-6:],flush=True)
    if case=='error':
        f.locator('#replay').click()
        f.locator('#introScene').wait_for(state='visible')
        # Do not deliberately activate Skip when verifying the full replay.
        assert not f.locator('#gameStart').is_visible()
        cues=complete(p,f);print('DESKTOP REPLAY',cues[-5:],flush=True)
    p.close()
    assert not errors,errors

def deliberate_skip(browser):
    p,f,errors=open_game(browser,'stalled')
    start(f)
    skip=f.locator('#skipReel')
    skip.wait_for(timeout=8000)
    # A short pointer tap is not an accidental skip. Then deliberate hold
    # exits while the actual media is stalled; no fabricated watched marker.
    skip.click()
    assert not f.locator('#gameStart').is_visible()
    before=time.monotonic();skip.click(delay=850)
    f.locator('#gameStart').wait_for(timeout=2000)
    assert time.monotonic()-before<2.1
    assert f.locator('body').evaluate("()=>localStorage.getItem('go2.ident.v5.seen')") is None
    assert f.locator('body').evaluate("()=>localStorage.getItem('go2.ident.v5.dismissed')")=='1'
    p.reload(wait_until='commit');p.frame_locator('iframe').first.locator('#gameStart').wait_for(timeout=15000)
    release.set();p.close();assert not errors,errors
    print('DELIBERATE SKIP',flush=True)

def slow_graphics(browser):
    p,f,errors=open_game(browser,'slow-graphics')
    start(f)
    f.locator('#introStatus').filter(has_text='Загружаем графику').wait_for()
    proof(p,'graphics-wait')
    assert not f.locator('#gameStart').is_visible()
    assert f.locator('body').evaluate("()=>localStorage.getItem('go2.ident.v5.seen')") is None
    cues=complete(p,f);print('SLOW GRAPHICS',cues,flush=True)
    assert not errors,errors;p.close()

if __name__=='__main__':
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root))
    server.daemon_threads=True
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(executable_path=os.getenv('CHROME') or None,
             args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader',
                   '--autoplay-policy=document-user-activation-required','--disable-dev-shm-usage','--mute-audio'])
            deliberate_skip(browser)
            partial_audio(browser)
            failure(browser,'error')
            failure(browser,'stalled')
            failure(browser,'art',True)
            slow_graphics(browser)
            browser.close()
    finally:
        release.set();server.shutdown()
