"""Playable island landscape regression (real Chromium WebGL2; no draw stubs).
CHROME=/path/to/chrome python go2/tests/island-landscape.py
Optional GO2_ROOT, GO2_QA_OUTPUT (screenshots and measured counts), GO2_QA_SCENES.
GO2_COUNT_ONLY=1 profiles submissions with suppressed rasterization (not a visual test).
GO2_QA_TITLE_START=1 taps through the actual splash and Play, as a mobile player returning to the island.
Scenes are staged using the game's own authored checkpoint/region handlers; boot,
input, visibility, game logic, artefacts and shaders remain the real game.
"""
import json, os, threading
from functools import partial
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright
ROOT = Path(os.environ.get("GO2_ROOT", Path(__file__).resolve().parents[1]))
OUT = Path(os.environ["GO2_QA_OUTPUT"]) if os.getenv("GO2_QA_OUTPUT") else None
TITLE_START = bool(os.getenv('GO2_QA_TITLE_START'))
COUNT_ONLY = bool(os.getenv('GO2_COUNT_ONLY')) # alternate profiling mode: submits no GPU draws
SCENES = os.getenv("GO2_QA_SCENES", "mangroves,swamp,mountains,west,east,lighthouse,forest,meadow,beach").split(",")
class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass
# This response-local test probe never enters the shipped HTML.
HOOK = "Object.assign(islandSurvey,{groves,wet:V,beach:v});"
PROBE = r"""
window.landQA={
 visit(s){
  if(W)Yt(false);
  if(s==='mangroves'||s==='swamp')Yt(true,false,Bg(s==='swamp'?'marsh':'mangrove'));
  else if(s==='mountains')climbPass();
  else if(s==='lighthouse')visitHeights(1198,153);
  else if(s==='falls')visitFalls();
  else if(s==='beach')Yt(true,false,null);
  else visitWild({west:15,east:16,forest:14,meadow:10}[s]);
 },
 position(){return k().p.toArray()},
 state(){return {p:k().p.toArray(),terrain:Mn(k().p.x,k().p.z),camera:w.camera.position.toArray(),
  graphics:j,zone:T?.id||'beach',programs:t.info.programs.length,visible:c.children.length,
  frame:t.info.render.frame,stats:V.drawStats(),gpu:window.mapGLFrame,webgl2:t.getContext() instanceof WebGL2RenderingContext}},
 survey(){
  const stats={},faults=[],tally=(map,key)=>map[key]=(map[key]||0)+1;
  for(const z of Vr){
   const o=stats[z.id]={trees:{},ground:{},berries:0,blocked:0,points:0,habitat:[1,0]};
   for(const p of V.trees.filter(r=>r.zone===z.id)){
    tally(o.trees,p.form??p.kind);
    const q=Wf(p.x,p.z);
    if(q&&Number.isFinite(q.habitat)){
     o.habitat[0]=Math.min(o.habitat[0],q.habitat);o.habitat[1]=Math.max(o.habitat[1],q.habitat);
     if(Math.abs(q.waterDepth-Math.max(0,q.waterY-q.bed))>.0001||Math.abs(q.bed-Mn(p.x,p.z))>.001)faults.push(['bed',p.id]);
    }
    if(!q||!Number.isFinite(p.x+p.y+p.z+p.collar+p.height+p.scale)||
     !(p.collar>0&&p.height>0)||Math.abs(q.bed-p.y)>.28||q.pathDistance<p.collar+.5)faults.push(['tree',p.id]);
   }
   for(const p of V.plants.filter(r=>r.zone===z.id)){
    tally(o.ground,p.art??p.kind);
    if(!Number.isFinite(p.x+p.y+p.z+p.scale)||!(p.scale>0))faults.push(['plant',p.id]);
   }
   o.berries=V.cranberries.filter(r=>r.zone===z.id).length;
   for(let i=1;i<z.path.length;i++){
    const [x0,z0]=z.path[i-1],[x1,z1]=z.path[i],n=Math.ceil(Math.hypot(x1-x0,z1-z0)/.9);
    for(let j=0;j<=n;j++){const f=j/n,x=x0+f*(x1-x0),y=z0+f*(z1-z0);
     o.points++;if(V.blocked(x,y,.38,z.id))o.blocked++;}
   }
  }
  return {stats,faults:faults.slice(0,8),coasts:Wilds.intertidalStats?.()||null}
 }};
"""
def main():
    if OUT: OUT.mkdir(parents=True,exist_ok=True)
    html = (ROOT / 'index.html').read_text()
    assert html.count(HOOK)==1, 'entry changed: update the inspection hook'
    html = html.replace(HOOK,HOOK+PROBE)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=ROOT));server.daemon_threads=True
    threading.Thread(target=server.serve_forever,daemon=True).start()
    errors=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROME'),args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--disable-accelerated-2d-canvas','--mute-audio'])
        page=browser.new_page(viewport={'width':640,'height':360},reduced_motion='reduce',is_mobile=TITLE_START,has_touch=TITLE_START)
        # Count native submissions across passes rather than Three's last postprocess triangle.
        page.add_init_script("""(()=>{let calls=0,triangles=0,instances=0;
          function cap(){if(calls)window.mapGLFrame={calls,triangles,instances};calls=triangles=instances=0;requestAnimationFrame(cap)}requestAnimationFrame(cap);
          const proto=WebGL2RenderingContext.prototype;
          for(const [name,index,num] of [['drawArrays',2,-1],['drawElements',1,-1],['drawArraysInstanced',2,3],['drawElementsInstanced',1,4]]){
           const orig=proto[name];proto[name]=function(...args){
            const mode=args[0],n=args[index],count=num===-1?1:args[num];
            calls++;instances+=count;triangles+=count*(mode===4?n/3:mode===5||mode===6?Math.max(0,n-2):0);
            if(!MAP_COUNT_ONLY)return orig.apply(this,args)};
          }
        })()""".replace("MAP_COUNT_ONLY", "true" if COUNT_ONLY else "false"))
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda m: errors.append(m.text[:600]) if m.type=='error' and ('Shader' in m.text or 'WebGL' in m.text) else None)
        page.route('http://127.0.0.1:%s/index.html*'%server.server_port,lambda route:route.fulfill(content_type='text/html',body=html))
        page.set_default_timeout(100000)
        tab=page
        base='http://127.0.0.1:%s/'%server.server_port
        if TITLE_START:
            tab.route(base,lambda route:route.fulfill(content_type='text/html',body=html))
            tab.add_init_script("localStorage.setItem('go2.campaign.1','island')")
            tab.set_viewport_size({'width':360,'height':640})
            tab.goto(base+'landscape.html?page=island')
            tab.wait_for_selector('#turnDevice[open]')
            assert tab.locator('iframe').get_attribute('src') is None
            tab.set_viewport_size({'width':640,'height':360})
            page=tab.wait_for_selector('iframe').content_frame()
            page.locator('#unlockReel').tap()
            page.wait_for_selector('#introScene')
            assert page.locator('#skipReel').count()==0
            page.locator('#gameStart').tap()
        else:
            page.goto(base+'index.html#mangroves',wait_until='domcontentloaded')

        page.wait_for_function("['ready','error','lost'].includes(document.querySelector('#goatBoot')?.dataset.state)")
        assert page.locator('#goatBoot').get_attribute('data-state')=='ready', (page.locator('#goatBootDetail').inner_text(),errors)
        if TITLE_START and page.locator('#landfall button').is_visible():
            page.locator('#landfall button').tap()
            page.wait_for_function("!document.body.classList.contains('landing')")
        survey=page.evaluate('landQA.survey()')
        print('survey',json.dumps(survey,ensure_ascii=False),flush=True)
        assert not survey['faults'],survey['faults']
        strand=survey['coasts']
        if (ROOT/'coastal-strand.js').exists():
            assert strand and set(strand['directions'])==set('NESW'),strand
            assert min(strand['directions'].values())>0 and len(strand['families'])==8 and min(strand['families'])>0,strand
            assert strand['total']==sum(strand['families'])==sum(strand['directions'].values()),strand
        for z,data in survey['stats'].items():
            assert len(data['ground'])>=6 and len(data['trees'])>=3,(z,data)
            assert data['points']>100 and data['blocked']==0,(z,data)
            assert data['berries']=={'mangrove':27,'marsh':16}[z],(z,data)
            if data['habitat']!=[1,0]:assert 0<=data['habitat'][0]<data['habitat'][1]<=1 and data['habitat'][1]-data['habitat'][0]>.65,(z,data)
            if (ROOT/'wetland-art.js').exists():assert len(data['ground'])>=12 and len(data['trees'])>={'mangrove':8,'marsh':5}[z],(z,data)
        # Exclude HUD only from evidence images, without changing simulation.
        if OUT: page.add_style_tag(content='body>*:not(canvas):not(script):not(link):not(style){visibility:hidden!important}')
        report={}
        for name in SCENES:
            if name!='mangroves' or TITLE_START:page.evaluate('(s)=>landQA.visit(s)',name)
            page.evaluate("()=>new Promise(r=>{let n=0;function f(){if(++n===3)r();else requestAnimationFrame(f)}requestAnimationFrame(f)})")
            s=page.evaluate('landQA.state()')
            assert s['webgl2'] and len(s['p'])==3 and all(isinstance(v,(int,float)) for v in s['p']+s['camera']),s
            assert s['frame']>0 and s['programs']>2,s
            if OUT and not COUNT_ONLY: tab.screenshot(path=str(OUT/(name+'.png')),timeout=100000)
            report[name]=s
            print(name,json.dumps(s,ensure_ascii=False),flush=True)
        # Send actual native key input and ensure the active character can move.
        before=page.evaluate('landQA.position()')
        if TITLE_START:
            # Evidence capture hides the HUD with CSS; restore it for a real tap.
            page.add_style_tag(content='#southBeachHud{visibility:visible!important}')
            stick=page.locator('#southPad').bounding_box();assert stick, 'mobile joystick missing'
            cdp=tab.context.new_cdp_session(tab)
            tx=stick['x']+stick['width']/2;ty=stick['y']+stick['height']/2
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'id':1,'x':tx,'y':ty}]})
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'id':1,'x':tx-stick['width']*.28,'y':ty-stick['height']*.26}]})
        else:page.keyboard.down('KeyW')
        page.evaluate("()=>new Promise(r=>{let n=0;function f(){if(++n===7)r();else requestAnimationFrame(f)}requestAnimationFrame(f)})")
        if TITLE_START:cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        else:page.keyboard.up('KeyW')
        after=page.evaluate('landQA.position()')
        moved=((after[0]-before[0])**2+(after[2]-before[2])**2)**.5
        assert moved>.02,('walker did not move',before,after)
        assert not errors,errors
        assert page.locator('#goatBoot').get_attribute('data-state')=='ready'
        print('Native movement',moved,'metres; zero JS/shader failures.',flush=True)
        if OUT:(OUT/'report.json').write_text(json.dumps({'scenes':report,'survey':survey,'walk':moved,'errors':errors,'count_only':COUNT_ONLY},ensure_ascii=False,indent=2))
        browser.close()
    server.shutdown()
if __name__=='__main__':main()
