"""Actual GO2 atlas styles + toolbar markup, no world generation/GPU cost.
CHROME=/path/to/chromium python go2/tests/atlas-legend-layout.py
"""
from html.parser import HTMLParser
from pathlib import Path
import os,re,threading
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
src=(ROOT/'index.html').read_text()
class Styles(HTMLParser):
 def __init__(self):super().__init__();self.css=[];self.inline=False
 def handle_starttag(self,k,attrs):
  a=dict(attrs)
  if k=='style':self.inline=True
  if k=='link' and a.get('rel')=='stylesheet':
   p=ROOT/a['href'].split('?')[0];self.css.append(p.read_text())
 def handle_data(self,s):
  if self.inline:self.css.append(s)
 def handle_endtag(self,k):
  if k=='style':self.inline=False
s=Styles();s.feed(src)
bar=re.search(r'''open\("atlas",bar\('([^']+)'\)''',src)[1]
legend=re.search(r"legend.innerHTML='([^']+)'",src)[1]
buttons=''.join('<button aria-label="'+label+'">'+name+'</button>' for name,label in re.findall(r"^      tool\('([^']+)','([^']+)',",src,re.M))
assert buttons.count('<button')==3
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=ROOT))
threading.Thread(target=server.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{server.server_port}'
page=f"""<!doctype html><meta name=viewport content="width=device-width,initial-scale=1"><base href="{origin}/">
<style>{''.join(s.css)}</style><body class=walking><dialog id=folio class=atlas><div class=bar>{bar}<button id=shutBook aria-label="Закрыть">×</button><button class=mapGoal>Болотный гарнизон · Освободи гнома · 142 м</button></div><canvas></canvas><select class=atlasPlaces><option>Места на карте</option></select><nav class="controls atlasTools">{buttons}<details class=atlasLegend>{legend}</details></nav></dialog>
<script>folio.showModal();shutBook.onclick=()=>folio.close()</script>"""
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox','--disable-gpu','--disable-dev-shm-usage'])
 try:
  for w,h in [(568,262),(667,375),(844,390)]:
   ctx=br.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True)
   p=ctx.new_page();p.set_default_timeout(4000)
   # Use the game's local origin so the actual Tiny face loads as on island.
   p.goto(origin+'/turn.css')
   p.set_content(page);p.evaluate("document.fonts.ready")
   summary=p.locator('.atlasLegend summary');before=summary.bounding_box();summary.tap()
   assert p.locator('.atlasLegend[open]').count()==1
   after=summary.bounding_box()
   assert abs(before['x']-after['x'])<1 and abs(before['y']-after['y'])<1,(w,h,before,after)
   copy=p.locator('.atlasLegendCopy')
   assert copy.evaluate("""n=>{const r=n.getBoundingClientRect();return r.top>=0&&r.left>=0&&r.bottom<=innerHeight&&r.right<=innerWidth}""")
   assert copy.evaluate("""n=>{n.scrollTop=n.scrollHeight;return n.scrollHeight-n.clientHeight<=n.scrollTop+1}""")
   for e in p.locator('.atlasTools button,#shutBook,.mapGoal,.atlasPlaces').all():
    assert e.evaluate("""n=>{const r=n.getBoundingClientRect();return n.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}"""),(w,h,e.get_attribute('aria-label'))
   p.locator('#shutBook').tap();assert not p.locator('#folio').evaluate('d=>d.open')
   print(w,h,'PASS open legend, stable toolbar and touch close',flush=True)
   ctx.close()
 finally:br.close();server.shutdown()
