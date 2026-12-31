"""One real tap must start audible playback, even after a slow cold load."""
import os
import threading
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
release = threading.Event()


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path.startswith('/audio/blue-intro.mp3'):
            release.wait(90)
        try:
            super().do_GET()
        except (BrokenPipeError, ConnectionResetError):
            # Chromium can cancel the preload when the test closes its page.
            pass


probe = """
window.cues = []
const play = HTMLMediaElement.prototype.play
HTMLMediaElement.prototype.play = function() {
  if (this.src.includes('blue-intro.mp3') || this.src.startsWith('blob:')) {
    cues.push(['play',navigator.userActivation.isActive])
    window.track = this
    this.addEventListener('playing', () => {
      cues.push(['sound', !this.muted && this.volume > 0, this.currentTime])
    }, {once:true})
  }
  return play.call(this)
}
new MutationObserver(records => {
  for (const {target} of records) {
    if (target.id === 'introScene' && !target.hidden) {
      const r=target.getBoundingClientRect()
      cues.push(['collage',track.currentTime,r.left<=.5&&r.top<=.5&&r.right>=innerWidth-.5&&r.bottom>=innerHeight-.5])
    }
  }
}).observe(document,{subtree:true,attributes:true,attributeFilter:['hidden']})
"""


def check(browser, mobile):
    if mobile:
        release.clear()
    else:
        release.set()
    page = browser.new_page(viewport={'width': 844, 'height': 390} if mobile else {'width': 800, 'height': 450},
                            has_touch=mobile, is_mobile=mobile)
    page.set_default_timeout(90000)
    page.add_init_script(probe)
    page.on('pageerror', lambda e: print(e))
    page.goto(f'http://127.0.0.1:{server.server_port}/', wait_until='commit')
    # Desktop and touch both use the persistent landscape shell now.
    page.wait_for_url('**/landscape.html*', wait_until='commit')
    game = page.wait_for_selector('iframe').content_frame()
    assert game.locator('#skipReel,.go2-skip').count()==0
    button = game.locator('#unlockReel')
    if mobile:
        # Slow cold network: the unlock only appears when the complete
        # audio and artwork are locally ready. No media clock can run yet.
        game.locator('#opening').wait_for()
        time.sleep(4.5)
        assert game.evaluate('!window.track && document.getElementById("introStatus").hidden')
        release.set()
        button.tap()
    else:
        button.click()
    game.wait_for_selector('#gameStart')
    game.wait_for_function("track.src.includes('/audio/title.mp3') && !track.paused && track.currentTime > .1")
    assert game.evaluate("localStorage.getItem('go2.ident.v5.seen')")== '1'
    cues = game.evaluate('cues')
    print('mobile' if mobile else 'desktop', cues)
    assert cues[0] == ['play', True]
    # The authored cut follows the already-prepared first frame.
    assert any(c[:2] == ['sound', True] for c in cues)
    assert any(c[0] == 'collage' and 3 <= c[1] < 15 for c in cues)
    if mobile:
        assert any(c[0] == 'collage' and c[2] for c in cues)
    assert game.evaluate('track.loop && !track.muted && track.volume > 0')

    def press(selector):
        item = game.locator(selector)
        item.tap() if mobile else item.click()

    press('#titleOptions')
    assert game.locator('#prefs-general').is_visible()
    assert not game.locator('#goSettings h3').count()
    assert game.locator('#prefs-general option[value$="#mission6"]').is_enabled()
    for tab in ('audio','video','general','controls'):
        press('[data-tab='+tab+']')
        section = game.locator('#prefs-'+tab)
        assert section.is_visible()
        assert section.evaluate('el => el.scrollWidth <= el.clientWidth + 1')
        if tab == 'audio':
            game.locator('[data-setting=musicLevel]').fill('60')
            assert game.evaluate('Math.abs(track.volume - .57*.60) < .001')
        if tab == 'video':
            game.locator('[data-setting=resolutionLevel]').fill('70')
            assert game.evaluate('Campaign.resolution === .7')
            game.locator('[data-setting=profile]').select_option('4')
            assert game.evaluate('KordaPro.read() === 4')
        if tab == 'controls':
            game.locator('[data-setting=lookLevel]').fill('150')
            game.locator('[data-setting=verticalLevel]').fill('85')
            if mobile:
                game.locator('[data-setting=swipeLevel]').fill('125')
                assert game.evaluate('Campaign.swipe === 1.25')
            press('[data-setting=invert]')
            assert game.evaluate('Campaign.lookX === 1.5 && Campaign.lookY === -.85')
    press('#goSettings .leave')
    game.wait_for_selector('#goSettings',state='detached')
    assert game.locator('#gameStart').is_visible()
    press('#titleLoad')
    assert game.locator('#newGame').is_visible()
    page.close()


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=root))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('CHROME','/usr/bin/chromium'),
            args=['--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
                  '--autoplay-policy=document-user-activation-required', '--disable-dev-shm-usage'])
        check(browser, True)
        check(browser, False)
        browser.close()
    server.shutdown()
