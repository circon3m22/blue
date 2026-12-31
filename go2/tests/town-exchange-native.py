"""Actual GO2 entry/room/modal/save mirror + synthetic BLUE CAS/economic RPCs.
CHROME=/path/to/chromium python go2/tests/town-exchange-native.py [--touch|--small-touch] [--lost-ack]
Never contacts the production ledger or changes a real account.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import os,json,sys,copy,base64,time,re
from pathlib import Path
from threading import Thread
from urllib.parse import urlparse
from playwright.sync_api import sync_playwright
ROOT=Path(os.environ.get('GO2_TEST_ROOT',Path(__file__).resolve().parents[2]))
sys.path.insert(0,str(ROOT/'go2/tests'))
from cloud_fixture import CloudFixture,A,KEY,HOST,envelope
small='--small-touch' in sys.argv
touch='--touch' in sys.argv or small
class ExchangeFixture(CloudFixture):
 def __init__(self):
  journal=lambda d:json.dumps({'tiles':[],'loot':{'Дублон':d},'stamps':[],'capes':[],'timber':[],'events':[]},ensure_ascii=False)
  delivery=json.dumps({'done':True,'next':2,'stage':-1,'club':True,'dead':31})
  arm={'bag':{'club':1},'wear':{},'hp':{},'clips':[0]*8,'opened':{},'weapon':2}
  slot={'p':[1410.364,4.0,2236.73],'state':['15',delivery,journal(41)],'kit':{'hp':3,'slot':2,'reload':0},'place':'Ракушки','yaw':0,'arsenal':arm,'date':100000,'port':True,'inland':False}
  values={'go2.journal.1':journal(41),'go2.campaign.1':'island','go2.delivery.2':delivery,'go2.rescue.1':'15','go2.armory.1':json.dumps(arm),'go2.ident.v5.seen':'1'}
  for k,d in [('auto',41),('manual',54),('previous',38)]:
   v=copy.deepcopy(slot);v['state'][2]=journal(d);values['go2.save.'+k]=json.dumps(v,ensure_ascii=False)
  super().__init__(envelope(values))
  self.aura=2;self.exchange_ops={};self.exchange_calls=[];self.lose='--lost-ack' in sys.argv
 def rpc(self,r):
  action=urlparse(r.request.url).path.split('/')[-1]
  if action not in ['get_go2_exchange_status','exchange_go2_doubloons']:return super().rpc(r)
  req=r.request;headers={'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'apikey, authorization, content-type, accept','access-control-max-age':'120'}
  def response(status,row):r.fulfill(status=status,headers=headers,content_type='application/json',body=json.dumps(row))
  if req.method=='OPTIONS':return response(200,{})
  token=req.headers.get('authorization','').replace('Bearer ','').split('.')
  try:
   uid=json.loads(base64.urlsafe_b64decode(token[1]+'='*(-len(token[1])%4)))['sub'];assert uid==A
  except Exception:return response(401,{})
  with self.lock:
   row=self.state(uid);save=row['save'];branch=save['branches']['campaign'];journal=json.loads(branch['go2.journal.1']);balance=int(journal['loot'].get('Дублон',0))
   def receipt(**kw):return {**row,'doubloons':balance,'aura':self.aura,'rate':10,'mode':save['mode'],'valid':True,**kw}
   if action=='get_go2_exchange_status':return response(200,receipt())
   args=req.post_data_json;op=args['p_request_id'];n=args['p_units'];self.exchange_calls.append((op,n))
   if op in self.exchange_ops:
    prior=self.exchange_ops[op];assert prior['n']==n
    return response(200,receipt(status='applied',delta=n,spent=10*n,exchange_id=op,fresh=False,applied_revision=prior['rev']))
   if row['revision']!=args['p_expected_revision']:return response(200,receipt(status='conflict',delta=0,spent=0,fresh=False))
   if save['mode']!='campaign':return response(200,receipt(status='not_campaign',delta=0,spent=0,fresh=False,exchange_id=op))
   if balance<10*n:return response(200,receipt(status='insufficient',delta=0,spent=0,fresh=True,exchange_id=op))
   assert isinstance(n,int) and 1<=n<=1000000
   balance-=10*n;self.aura+=n;journal['loot']['Дублон']=balance;branch['go2.journal.1']=json.dumps(journal)
   for k in ['go2.save.auto','go2.save.manual','go2.save.previous']:
    if k not in branch:continue
    slot=json.loads(branch[k])
    if len(slot.get('state',[]))==3 and slot['state'][2]:
     sj=json.loads(slot['state'][2]);sj.setdefault('loot',{})['Дублон']=balance;slot['state'][2]=json.dumps(sj);branch[k]=json.dumps(slot)
   row={'save':save,'revision':row['revision']+1,'updated_at':'2026-01-01T00:00:02Z'}
   self.rows[uid]=row;self.exchange_ops[op]={'n':n,'rev':row['revision']}
   if self.lose:
    self.lose=False;return r.abort('failed')
   return response(200,receipt(status='applied',delta=n,spent=10*n,exchange_id=op,fresh=True,applied_revision=row['revision']))
 def coins(self):return json.loads(self.state(A)['save']['branches']['campaign']['go2.journal.1'])['loot']['Дублон']

class H(SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=ROOT));server.daemon_threads=True
server.handle_error=lambda *args:None
Thread(target=server.serve_forever,daemon=True).start()
src=(ROOT/'go2/index.html').read_text()
hook='Object.assign(islandSurvey,{groves,wet:V,beach:v});'
assert src.count(hook)==1
src=src.replace(hook,hook+'''
 window.txQA={
  show(){return {p:k().p.toArray(),near:townExchangeReady(),available:!exchangeButton.hidden,room:Harbour.room?.i??-1,coins:Journey.coinCount}},
  atDesk(){
    const h=Harbour.homes[25],p=k().p,xy=(x,z)=>Fl(...Harbour.town(h,x,z));
    Harbour.clear();
    const [x,z]=xy(h.door,h.l+1.4);p.set(x,h.base+.115,z);
    for(let i=0;i<80;i++){
      const [a,b]=xy(h.door,h.l+1.4-.061*i);
      p.set(a,h.base+.115,b);v.portContact(p);
    }
    if(Harbour.room!==h)throw Error('real room not entered');
    const target=xy(0,-1.49);
    for(let i=0;i<260;i++){
      const dx=target[0]-p.x,dz=target[1]-p.z,d=Math.hypot(dx,dz);
      if(d<.08)break;
      p.x+=dx*Math.min(1,.068/d);p.z+=dz*Math.min(1,.068/d);v.portContact(p);
      p.y=Harbour.floor(p.x,p.z)??h.base+.115;
    }
    if(!townExchangeReady())throw Error('desk blocked '+JSON.stringify([p.toArray(),Harbour.local(h,...Nf(p.x,p.z))]));
    Harbour.draw(p);w.reset(p);nt();
    return this.show();
  },
  away(){const h=Harbour.homes[25],p=k().p,[x,z]=Fl(...Harbour.town(h,h.door,h.l+1.4));Harbour.clear();p.set(x,h.base+.115,z);w.reset(p);return this.show()},
  persist(){Journey.save();return Go2Storage.flush()},
  pick(){Journey.acquire("Дублон");Journey.save();return Go2Storage.flush()}
 };
''')
url=f'http://127.0.0.1:{server.server_port}/go2/';site=url.rsplit('/go2/',1)[0]
fixture=ExchangeFixture()
with sync_playwright() as pw:
 br=pw.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio'])
 ctx=br.new_context(viewport={'width':568,'height':262} if small else {'width':844,'height':390} if touch else {'width':1024,'height':576},has_touch=touch,is_mobile=touch,device_scale_factor=1,reduced_motion='reduce')
 # The production account/ledger and every outside URL are inaccessible.
 ctx.route('**/*',lambda r:r.continue_() if r.request.url.startswith(site) or r.request.url.startswith(('blob:','data:')) else r.abort())
 fixture.install(ctx)
 ctx.route(re.compile(re.escape(url)+r'(?:index\.html)?(?:\?.*)?$'),lambda r:r.fulfill(content_type='text/html',body=src))
 ctx.add_init_script('''window.qaNative=window.localStorage;localStorage.setItem('go2-south-graphics','1');localStorage.setItem('go2.pref.resolution','50');localStorage.setItem('go2.music','off');
 for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[n]=()=>{};
 ''')
 p=ctx.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.set_default_timeout(120000)
 def game():
  for f in p.frames:
   if f.parent_frame and '/go2/' in f.url and not '/intro/' in f.url:
    try:
     if f.evaluate('!!window.txQA'):return f
    except Exception:pass
  return None
 try:
  p.goto(url+'#shells',wait_until='commit')
  limit=time.monotonic()+120;f=None
  while time.monotonic()<limit:
   try:
    f=game()
    if f and f.evaluate("document.querySelector('#goatBoot')?.dataset.state==='ready'"):break
   except Exception:pass
   p.wait_for_timeout(300)
  assert f and f.evaluate("document.querySelector('#goatBoot')?.dataset.state==='ready'"),'actual island not ready'
  before=f.evaluate('txQA.show()');assert before['coins']==41 and not before['near'] and not before['available'],before
  location=f.evaluate('txQA.atDesk()');print('DESK',location,flush=True)
  f.wait_for_function("!document.querySelector('#townExchange').hidden",timeout=30000)
  if touch:f.locator('#townExchange').tap()
  else:
   f.locator('body').evaluate("b=>{b.tabIndex=-1;b.focus({preventScroll:true})}");p.keyboard.press('KeyE')
  f.wait_for_function("document.querySelector('#folio.exchange[open] [data-doubloons]')?.textContent==='41'")
  assert f.locator('[data-aura]').inner_text()=='2'
  def swipe_content(selector):
   # Use a physical touch sequence on real text, not an artificial scrollTop
   # assignment or Playwright's automatic scrolling around a button click.
   dlg=f.locator('#folio[open]');el=f.locator(selector).first
   dlg.evaluate("n=>n.scrollTop=0")
   assert dlg.evaluate("n=>n.scrollHeight>n.clientHeight+10"),'fixture should overflow'
   r=el.bounding_box();x=r['x']+r['width']/2;y=r['y']+r['height']/2
   assert el.evaluate("(n,[x,y])=>n.contains(document.elementFromPoint(x,y))",[x,y]),(selector,x,y)
   c=ctx.new_cdp_session(p)
   try:
    c.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
    for i in range(1,11):
     c.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x,'y':y-i*7}]})
     p.wait_for_timeout(18)
    c.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    f.wait_for_function("document.querySelector('#folio').scrollTop>8",timeout=3000)
   finally:c.detach()
   print('FINGER SCROLL',selector,dlg.evaluate("n=>n.scrollTop"),flush=True)
  if small:swipe_content('[data-doubloons]')
  act=lambda loc:loc.tap() if touch else loc.click()
  act(f.locator('[data-inc]'));assert f.locator('[data-spent]').inner_text()=='20 ◈'
  act(f.locator('[data-confirm]'))
  if '--lost-ack' in sys.argv:
   f.wait_for_function("document.querySelector('[data-confirm]')?.textContent==='Повторить обмен'")
   assert f.evaluate('txQA.show().coins')==41 and fixture.coins()==21
   assert f.locator('#shutBook').is_disabled()
   if not touch:p.keyboard.press('Escape');assert f.locator('#folio').evaluate('(d)=>d.open')
   # The live wrapper's recovery may itself resolve the transaction while
   # the child dialog remains open behind the account gate. Never click a
   # second transfer after this receipt merely because the old button says Retry.
   p.locator('#cloudGateRetry').wait_for(state='visible')
   act(p.locator('#cloudGateRetry'))
  f.wait_for_function("document.querySelector('[data-aura]')?.textContent==='4'")
  assert f.locator('[data-confirm]').inner_text()=='Обменять'
  assert f.locator('[data-doubloons]').inner_text()=='21'
  assert f.evaluate('txQA.show().coins')==21
  assert fixture.coins()==21 and fixture.aura==4 and len(fixture.exchange_ops)==1
  vals=fixture.state(A)['save']['branches']['campaign'];assert all(json.loads(json.loads(vals['go2.save.'+k])['state'][2])['loot']['Дублон']==21 for k in ['auto','manual','previous'])
  assert len(fixture.exchange_calls)==(2 if '--lost-ack' in sys.argv else 1),fixture.exchange_calls
  assert len({k for k,n in fixture.exchange_calls})==1
  print('EXCHANGE canonical ledger',fixture.coins(),fixture.aura,fixture.exchange_calls,flush=True)
  if os.environ.get('GO2_EXCHANGE_PROOF'):p.screenshot(path=os.environ['GO2_EXCHANGE_PROOF'])
  if touch:act(f.locator('#shutBook'))
  else:
   f.locator('#shutBook').focus();p.keyboard.press('Escape')
  f.wait_for_function("!document.querySelector('#folio').open",timeout=30000)
  if small:
   f.locator('#portrait').tap()
   f.wait_for_function("document.querySelector('#folio.satchel[open] .reserves b')")
   swipe_content('#folio.satchel .reserves b')
   assert f.locator('#folio .turntable canvas').evaluate("n=>getComputedStyle(n).touchAction")=='none'
   f.locator('#shutBook').tap()
   f.wait_for_function("!document.querySelector('#folio').open")
  assert f.evaluate('txQA.persist()')['ok'] and fixture.coins()==21,'stale live journal resurrected debit'
  assert f.evaluate('txQA.pick()')['ok'] and fixture.coins()==22,'new pickup did not build on post-exchange balance'
  assert f.evaluate("qaNative.getItem('go2.journal.1')===null"),'progress copied to device storage'
  f.evaluate('txQA.away()');f.wait_for_function("document.querySelector('#townExchange').hidden")
  assert not errors,errors
  print('PASS desktop/touch',touch,'native entrance, E/tap, atomic fixture, live wallet and next save, close and leave',flush=True)
 finally:
  print('PAGE ERRORS',errors,flush=True);ctx.close();br.close();server.shutdown()
