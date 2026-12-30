"""Real browser + IndexedDB gallery regression. CHROME=/path/to/chromium python go2/tests/photo-gallery.py.
The PNG fixture is synthetic test data; this test deliberately doesn't change
or load a real player's world or inspect anyone's real saves."""
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright
import functools,threading,os,sys,hashlib,time
D=Path(os.environ.get('GO2_ROOT',Path(__file__).resolve().parents[1]))
proof=Path(os.environ.get('PHOTO_GALLERY_QA','/tmp'))
class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
s=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=D))
s.daemon_threads=True;s.handle_error=lambda *a:None;threading.Thread(target=s.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{s.server_port}/index.html'
opts=dict(args=['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--mute-audio'])
if os.environ.get('CHROME'):opts['executable_path']=os.environ['CHROME']
def active_frame(tab):
 for k in range(120):
  tab.wait_for_timeout(200)
  f=[f for f in tab.frames[1:] if not f.is_detached() and '/landscape.html' not in f.url and f.url.startswith('http://127.0.0.1:')]
  if f:return f[-1]
  if tab.locator('#titleGallery').count():return tab
 return tab
seed="""if(!localStorage.getItem('gallery.qa.seed')){
localStorage.setItem('gallery.qa.seed','1');localStorage.setItem('go2.ident.v5.seen','1');
localStorage.setItem('go2.campaign.1','island');
localStorage.setItem('go2.rescue.1','7');
localStorage.setItem('go2.save.manual',JSON.stringify({p:[1,2,3],state:[null,null,null],place:'fixture-manual-unchanged'}));
}"""
save="""async(n)=>{
 const c=document.createElement('canvas');c.width=1280;c.height=720;
 const x=c.getContext('2d');const g=x.createLinearGradient(0,0,1280,720);
 g.addColorStop(0,'#2c2747');g.addColorStop(1,'#ffb244');x.fillStyle=g;x.fillRect(0,0,1280,720);
 x.fillStyle='#19273f';x.fillRect(140+n*17,150,310,420);
 x.fillStyle='#fef2ca';x.font='80px monospace';x.fillText('TEST '+n,340,350);
 const blob=await new Promise(r=>c.toBlob(r,'image/png'));
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');
 const id=await KordaPhotoGallery.save(blob,{quality:'PRO',createdAt:1700000000000+n,width:1280,height:720});
 return {id,digest,size:blob.size};
}"""
# Stub only the heavy world renderer. Exercise the real menu, album and controls.
def isolate_world(ctx):
 script=(D/'title.js').read_text().replace('start=fn', '''start=mode=>{
   if(mode!=='photo')throw Error('wrong launch mode')
   dismiss()
   document.body.dataset.beachView='photo'
 }''')
 ctx.route('**/title.js*',lambda r:r.fulfill(content_type='application/javascript',body=script))
with sync_playwright() as pw:
 b=pw.chromium.launch(**opts)
 ctx=b.new_context(viewport={'width':568,'height':262},is_mobile=True,has_touch=True,accept_downloads=True)
 isolate_world(ctx)
 ctx.add_init_script(seed)
 # A test-only share API stub: never posts any files or invokes an OS sheet.
 ctx.add_init_script("""Object.defineProperty(navigator,'canShare',{configurable:true,value:x=>x.files?.length===1});
 Object.defineProperty(navigator,'share',{configurable:true,value:async x=>window.qaShare=x.files.map(f=>[f.name,f.type,f.size])});""")
 tab=ctx.new_page();tab.set_default_timeout(120000)
 tab.route('**/*.mp3*',lambda r:r.abort())
 errors=[];tab.on('pageerror',lambda e:errors.append(str(e)))
 tab.goto(url,wait_until='domcontentloaded',timeout=120000);f=active_frame(tab)
 f.locator('#titleGallery').wait_for(state='visible')
 # A short landscape viewport uses full touch rows and a bounded scroll area.
 # Verify the bottom controls after a real touch drag, not just CSS min-height.
 menu=f.locator('#titleActions')
 row_heights=menu.evaluate('(e)=>Array.from(e.querySelectorAll("button:not([hidden])"),b=>[b.id,b.getBoundingClientRect().height])')
 assert row_heights and all(h>=44 for _,h in row_heights),row_heights
 hit=lambda selector:f.locator(selector).evaluate('(b)=>{let r=b.getBoundingClientRect();return r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("button")===b}')
 if not hit('#titleExit'):
  r=menu.bounding_box();x=r['x']+r['width']*.45;y=r['y']+r['height']*.85
  before=menu.evaluate('e=>e.scrollTop')
  cdp=ctx.new_cdp_session(tab)
  cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'id':1,'x':x,'y':y}]})
  for i in range(1,11):
   cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'id':1,'x':x,'y':y-i*r['height']*.066}]});tab.wait_for_timeout(18)
  cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});tab.wait_for_timeout(350)
  assert menu.evaluate('e=>e.scrollTop')>before
 assert hit('#titleExit') and hit('#titleGallery'),row_heights
 f.locator('#gameStart').press('ArrowUp')
 assert f.evaluate('document.activeElement?.id')=='titleExit' and hit('#titleExit')
 print('TITLE',row_heights,'scroll',menu.evaluate('e=>e.scrollTop'),'Exit hit',hit('#titleExit'),flush=True)
 f.locator('#titleGallery').tap();f.locator('#go2OpenAlbum').wait_for()
 tab.screenshot(path=str(proof/"toolbar.png"))
 f.locator('#go2OpenAlbum').tap();f.locator('#go2PhotoGallery[open]').wait_for(state='visible')
 f.wait_for_function("document.querySelector('#photoAlbumGrid .photo-empty')")
 tab.screenshot(path=str(proof/'go2-album-empty.png'))
 f.locator('#photoAlbumClose').tap();assert not f.locator('#go2PhotoGallery').is_visible()
 items=[f.evaluate(save,i) for i in range(16)]
 print('SAVED',len(items),len({i['id'] for i in items}),sum(i['size'] for i in items),flush=True)
 # Simulate a real transaction failure on the second store, ensure no orphan
 # entry and no loss from the first sixteen committed writes.
 failure=f.evaluate("""async()=>{
  const canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;
  const png=await new Promise(r=>canvas.toBlob(r,'image/png')),add=IDBObjectStore.prototype.add;
  IDBObjectStore.prototype.add=function(...args){if(this.name==='photos')throw new DOMException('fixture','QuotaExceededError');return add.apply(this,args)};
  try{await KordaPhotoGallery.save(png);return 'incorrect success'}catch(error){return error.message}
  finally{IDBObjectStore.prototype.add=add}
 }""")
 print('QUOTA',failure,flush=True);assert 'недостаточно места' in failure
 # Real reload through top URL; data comes back from IndexedDB, not RAM.
 print('RELOAD START',tab.url,f.url,flush=True)
 with tab.expect_event('framenavigated',predicate=lambda q:q==f,timeout=60000):
  tab.evaluate("document.querySelector('iframe').contentWindow.location.reload()")
 f=active_frame(tab);print('RELOADED',f.url,flush=True)
 f.locator('#titleGallery').wait_for(state='visible');f.locator('#titleGallery').tap();f.locator('#go2OpenAlbum').tap();print('GALLERY REOPEN',f.url,flush=True)
 f.wait_for_function("document.querySelectorAll('.photo-album-tile').length===16")
 print('TILES',f.locator('.photo-album-tile').count(),flush=True)
 f.wait_for_function("Array.from(document.querySelectorAll('.photo-album-thumb img')).some(i=>i.complete&&i.naturalWidth)",timeout=20000)
 grid=f.locator('#photoAlbumGrid')
 before=grid.evaluate('(e)=>[e.scrollTop,e.scrollHeight,e.clientHeight]')
 r=grid.bounding_box();x=r['x']+r['width']*.60;y=r['y']+r['height']*.85
 cdp=ctx.new_cdp_session(tab)
 cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
 for i in range(1,11):
  cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y-i*r['height']*.065}]});tab.wait_for_timeout(18)
 cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]});tab.wait_for_timeout(400)
 after=grid.evaluate('(e)=>[e.scrollTop,e.scrollHeight,e.clientHeight]')
 print('TOUCH SCROLL',before,after,flush=True);assert after[0]>before[0]+5,(before,after)
 tab.screenshot(path=str(proof/'go2-album-scroll.png'))
 grid.evaluate('(e)=>e.scrollTop=0');f.locator('.photo-album-tile').first.tap()
 f.locator('#photoAlbumDetail').wait_for(state='visible')
 f.wait_for_function("document.getElementById('photoAlbumOriginal').naturalWidth===1280")
 assert f.locator('#photoAlbumOriginal').evaluate('e=>[e.naturalWidth,e.naturalHeight]')==[1280,720]
 tab.screenshot(path=str(proof/'go2-album-detail.png'))
 # The original bytes, not a thumbnail or recoded PNG, are downloaded.
 f.locator('#photoAlbumDownload').scroll_into_view_if_needed()
 with tab.expect_download(timeout=20000) as event:f.locator('#photoAlbumDownload').tap()
 download=event.value
 digest=hashlib.sha256(download.path().read_bytes()).hexdigest()
 print('DOWNLOAD',digest,items[-1]['digest'],flush=True);assert digest==items[-1]['digest']
 f.locator('#photoAlbumShare').scroll_into_view_if_needed();f.locator('#photoAlbumShare').tap()
 assert f.evaluate('window.qaShare[0][1]')=='image/png';assert f.evaluate('window.qaShare[0][2]')==items[-1]['size']
 f.locator('#photoAlbumDelete').scroll_into_view_if_needed();f.locator('#photoAlbumDelete').tap()
 f.locator('#photoAlbumConfirm').wait_for(state='visible');f.locator('#photoAlbumCancel').scroll_into_view_if_needed();f.locator('#photoAlbumCancel').tap()
 assert f.locator('#photoAlbumOriginal').is_visible()
 f.locator('#photoAlbumDelete').tap();f.locator('#photoAlbumYes').scroll_into_view_if_needed();f.locator('#photoAlbumYes').tap()
 f.wait_for_function("document.querySelectorAll('.photo-album-tile').length===15")
 f.locator('#photoAlbumClose').tap()
 assert f.locator('#go2OpenAlbum').is_visible()
 f.wait_for_function("!document.documentElement.classList.contains('go2-album-open')")
 assert f.evaluate("!KordaTitle.active")
 assert f.evaluate("JSON.parse(localStorage['go2.save.manual']).place")== 'fixture-manual-unchanged'
 assert f.evaluate("localStorage['go2.rescue.1']")=='7'
 # One more genuine reload tests committed deletion, not just DOM removal.
 with tab.expect_event('framenavigated',predicate=lambda q:q==f,timeout=60000):
  tab.evaluate("document.querySelector('iframe').contentWindow.location.reload()")
 f=active_frame(tab);f.locator('#titleGallery').tap();f.locator('#go2OpenAlbum').tap()
 f.wait_for_function("document.querySelectorAll('.photo-album-tile').length===15")
 f.locator('#photoAlbumClose').tap()
 print('MOBILE PASS: confirmation cancel/confirm, committed deletion across reload, unchanged synthetic campaign values',flush=True)
 ctx.close();b.close()
 b=pw.chromium.launch(**opts)
 # Separate desktop profile and a genuine mouse/keyboard, not a larger touch viewport.
 pc=b.new_context(viewport={'width':960,'height':540},is_mobile=False,has_touch=False,accept_downloads=True)
 isolate_world(pc)
 pc.add_init_script(seed)
 desktop=pc.new_page();desktop.on('pageerror',lambda e:errors.append(str(e)))
 desktop.route('**/*.mp3*',lambda r:r.abort())
 desktop.goto(url,wait_until='domcontentloaded',timeout=120000);d=active_frame(desktop)
 d.locator('#titleGallery').wait_for(state='visible')
 assert d.evaluate("navigator.maxTouchPoints===0")
 for n in range(3):d.evaluate(save,n)
 d.locator('#titleGallery').click();d.locator('#go2OpenAlbum').click();d.wait_for_function("document.querySelectorAll('.photo-album-tile').length===3")
 # Reopen synchronously before the old native "close" event is delivered.
 d.evaluate("async()=>{document.querySelector('#go2PhotoGallery').close();await KordaPhotoGallery.open();await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}")
 assert d.evaluate("KordaPhotoGallery.isOpen&&document.documentElement.classList.contains('go2-album-open')&&document.querySelectorAll('.photo-album-tile').length===3")
 desktop.screenshot(path=str(proof/'go2-album-desktop.png'))
 d.locator('.photo-album-tile').first.focus()
 desktop.keyboard.press('Space');d.locator('#photoAlbumDetail').wait_for(state='visible')
 assert d.evaluate("KordaPhotoGallery.isOpen&&!KordaTitle.active")
 desktop.keyboard.press('Escape')
 d.wait_for_function("!KordaPhotoGallery.isOpen&&!KordaTitle.active&&document.activeElement?.id==='go2OpenAlbum'")
 print('PASS gallery local persistence, real touch scroll, original PNG, quota, share, confirmed deletion and keyboard',errors,flush=True)
 assert not errors,errors
 b.close()
