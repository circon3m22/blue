"""Playable island encounter QA; Playwright + Chromium and SwiftShader.
Synthetic profile after chapter 1. Only the local test response gains the
deterministic clock/random and travel/observation helpers. Verify native
controls, then exercise the actual game actors, heights, meshes and save slot.
"""
from functools import partial
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
import os,json,time,re,sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[2]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
    def copyfile(self,r,o):
        try:super().copyfile(r,o)
        except (BrokenPipeError,ConnectionResetError):pass
srv=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root));srv.daemon_threads=True
Thread(target=srv.serve_forever,daemon=True).start()
src=(root/'go2/index.html').read_text()
src=src.replace('sites:IslandEncounters.sites({port:Fl','random:()=>0,sites:IslandEncounters.sites({port:Fl')
needle='islandEncounters.update(ep,GtFrame,encounterGate);'
assert src.count(needle)==1
src=src.replace(needle,needle+'globalThis.encGate=encounterGate;')
hook='Object.assign(islandSurvey,{groves,wet:V,beach:v});'
assert src.count(hook)==1
src=src.replace(hook,hook+'''
 globalThis.encQA=(()=>{
  let index=0;
  const sites=IslandEncounters.sites({port:Fl,cove:[Cove.X,Cove.Z0],cedar:[Cedar.X,Cedar.Z],map:(u,v)=>[mapX(u),mapZ(v)]});
  const rows=()=>Object.keys(Arsenal.state.opened).filter(k=>k.startsWith('island:encounter:')).sort();
  const next=(x,z)=>{let pt=k().p;pt.set(x,questFloor(x,z),z)};
  function simulate(n){for(let j=0;j<n;j++)islandEncounters.update(k().p,.1,globalThis.encGate)}
  const ds=()=>({gate:globalThis.encGate,ch:rescue.chapter,mission:rescue.inMission,keep:keep.active,indoors:v.indoors,swim:k().swimming,
    stage:islandEncounters.current,paused:qt.paused,title:KordaTitle.active,pt:k().p.toArray(),seen:rows(),stored:JSON.parse(localStorage.getItem('go2.armory.1'))?.opened||{},bag:{...Arsenal.state.bag}});
  const meshes=()=>c.children.filter(n=>n.name&&n.name.startsWith(sites[index].name+' '));
  return {ds,points:()=>sites[index].points,sim:simulate,subjects:()=>meshes().map(n=>({name:n.name,pos:n.position.toArray(),v:n.geometry.attributes.position.count,visible:n.visible})),
   begin(i){index=i;const p=sites[i].points[0];Yt(true,false,Cove.district(...p));C.checkpoint(...p);
     C.p.y=questFloor(...p);w.reset(C.p);C.refresh(w,dt);nt();return ds()},
   at(i){next(...sites[index].points[i])},nearby(dx,dz){const [x,z]=sites[index].points[0];next(x+dx,z+dz)},
   followShadow(){const q=meshes()[1].position;next(q.x,q.z)},save(){snapshot('manual');return JSON.parse(localStorage.getItem('go2.save.manual'))?.arsenal?.opened},rows};
 })();''')
with sync_playwright() as pw:
 for mode in sys.argv[1:] or ['desktop','touch']:
    mobile=mode=='touch'
    browser=pw.chromium.launch(executable_path=os.environ.get('CHROME') or '/usr/bin/chromium',args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio'])
    c=browser.new_context(viewport={'width':844,'height':390} if mobile else {'width':800,'height':450},has_touch=mobile,is_mobile=mobile,device_scale_factor=1)
    c.add_init_script('''if(!localStorage.getItem('go2.campaign.1')){
       localStorage.setItem('go2.campaign.1','island');localStorage.setItem('go2.rescue.1','15');
       localStorage.setItem('go2.delivery.2',JSON.stringify({done:true,next:2,stage:-1}));
       localStorage.setItem('go2.ident.v5.seen','1')
    }''')
    if os.environ.get('GO2_QA_FAST'):c.add_init_script("for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[n]=()=>{}")
    page=c.new_page();errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.route(re.compile(r'^http://127\.0\.0\.1:'+str(srv.server_port)+r'/go2/(?:\?.*)?$'),lambda r:r.fulfill(content_type='text/html',body=src))
    page.set_default_timeout(120000)
    def frame():
        for _ in range(160):
            for f in page.frames:
                try:
                    if f.evaluate("!!window.encQA&&document.querySelector('#goatBoot')?.dataset.state==='ready'"):return f
                except:pass
            time.sleep(.65)
        raise AssertionError(('boot',errors))
    page.goto(f'http://127.0.0.1:{srv.server_port}/go2/#cove',wait_until='domcontentloaded')
    f=frame()
    def ev(s):return f.evaluate(s)
    print('BOOT',mode,ev('encQA.ds()'),flush=True)
    if ev('KordaTitle.active'):
        f.locator('#gameStart').click(force=True);f.wait_for_function('!KordaTitle.active')
    for i,name in enumerate(['creel','wake','letters','sun','swifts']):
        ev(f'encQA.begin({i})');f.wait_for_function('window.encGate===true',timeout=20000)
        # Accelerate only the peaceful encounter clock. Enter from the actual
        # site while bypassing skipped travel time between biomes.
        ev('encQA.nearby(49,0);encQA.sim(1800);encQA.nearby(4.5,0)')
        ev(f"for(let n=0;n<1800&&encQA.ds().stage!=='{name}';n++)encQA.sim(1)")
        if ev('encQA.ds().stage')!=name:raise AssertionError((name,ev('encQA.ds()')))
        models=ev('encQA.subjects()');assert len(models) in [2,4,5] and all(x['v']>8 for x in models),(name,models)
        if i==1:
            ev('encQA.at(0);encQA.sim(13);encQA.nearby(12,.74)');before=ev('encQA.ds().pt')
            moved="Math.hypot(encQA.ds().pt[0]-("+str(before[0])+"),encQA.ds().pt[2]-("+str(before[2])+"))>.055"
            if mobile:
                cd=c.new_cdp_session(page);box=f.locator('#southPad').bounding_box();sx=box['x']+box['width']/2;sy=box['y']+box['height']/2
                def finger(kind,l):cd.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':l})
                finger('touchStart',[{'x':sx,'y':sy,'id':1}]);finger('touchMove',[{'x':sx+box['width']*.32,'y':sy,'id':1}])
                try:f.wait_for_function(moved,timeout=14000)
                finally:finger('touchEnd',[])
            else:
                page.keyboard.down('d')
                try:f.wait_for_function(moved,timeout=14000)
                finally:page.keyboard.up('d')
            after=ev('encQA.ds().pt');assert sum((x-y)**2 for x,y in zip(before,after))>.001,(before,after)
            for j in [1,2,3]:ev(f'encQA.at({j});encQA.sim(15)')
        elif i==2:
            for j in [0,2,3,1,0]:ev(f'encQA.at({j});encQA.sim(9)')
        elif i==3:ev('for(let j=0;j<20;j++){encQA.followShadow();encQA.sim(1)}')
        else:ev('encQA.at(0);encQA.sim(35)')
        if not os.environ.get('GO2_QA_FAST') and os.environ.get('GO2_QA_SHOTS') and i in [0,1,3]:
            ev("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            page.screenshot(path=str(Path(os.environ['GO2_QA_SHOTS'])/f'go2-event-{mode}-{name}.jpg'),type='jpeg',quality=82,timeout=60000)
        state=ev('encQA.ds()');assert 'island:encounter:v1:'+name in state['seen'],(name,state)
        print(name,len(models),'meshes',sum(x['v'] for x in models),'vertices;',state['pt'],'completed',flush=True)
    saved=ev('encQA.save()');assert len([k for k in saved if k.startswith('island:encounter:')])==5
    page.reload(wait_until='domcontentloaded');f=frame()
    assert len(ev('encQA.rows()'))==5 and not errors,(ev('encQA.ds()'),errors)
    print('COLD RELOAD',mode,'5 remembered; no browser JS errors',flush=True)
    browser.close()
srv.shutdown()
