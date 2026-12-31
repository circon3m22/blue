"""Render authentic Korda launcher artwork with the game's own native WebGL scene.
Run from the repository with CHROME=/path/to/chromium, Python Playwright, and
an output directory. The capture-only instrumentation never enters game code.
All runtime saves are disposable; no connected services are accessed.
"""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer
from threading import Thread
import importlib.util,os,base64,json,hashlib
from playwright.sync_api import sync_playwright
from PIL import Image,ImageEnhance
ROOT=Path(__file__).resolve().parents[1]
OUT=Path(os.environ.get('GO2_WALLPAPER_OUT','/tmp/go2-wallpaper-render'))
OUT.mkdir(parents=True,exist_ok=True)
os.environ['GO2_CAPE_QA_OUT']=str(OUT)
spec=importlib.util.spec_from_file_location('cape_native',ROOT/'go2/tests/south-capes.py');m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
PROBE=r'''
window.wallpaperQA={
  shot({pos,target,time=86,fov=52,mode=4,fog=.0012,phase=3}){
    if(W)Yt(false); Zt(); N=false;
    if(this.phase===undefined){this.phase=0;document.getElementById('rainSetting').click()}
    while(this.phase!==phase){document.getElementById('daySetting').click();this.phase=(this.phase+1)%5}
    d0.value=dt=time;footLight.value.y=-9999;Brush.frame(null,time);
    mt.set(pos[0],Math.max(pos[1],Ge(pos[0],pos[2])+1.6),pos[2]);
    l.fov=fov;l.aspect=innerWidth/innerHeight;l.near=.22;l.far=32000;l.photo=true;l.updateProjectionMatrix();l.lookAt(new Z(...target));l.updateMatrixWorld(true);
    const aim=_M(l.getWorldDirection(new Z()),0);ot=aim.yaw;At=aim.pitch;P.reset(ot,At);
    topFrame.update(l);topFrame.ultra=true;
    skyCycle.update(mt,fenSample(fenGrid.blend,mt.x,mt.z)||0,Amber.mask(mt.x,mt.z),false);
    S(coastDusk(mt)>0,false,true,false,coastDusk(mt));c.fog.density=fog;
    v.update(mt,time,0,false,ot,At,0,0,false,false,null,p);v.hideWalker();
    v.followLight(new Z(...target));t.shadowMap.enabled=h.castShadow=shadowsSupported;
    KordaPro.shadow(t,h,mode>=4,regularShadow,mode===5);t.shadowMap.autoUpdate=true;
    t.setPixelRatio(1);t.setSize(innerWidth,innerHeight,false);t.setRenderTarget(null);
    f(mt,uy(mt.x,mt.y,mt.z,false).southern);beachLife.update(l,false);L(l,false,time,0,true);
    window.capeRaster=true;
    let modeResult=(e??=DM(t))(c,mode,l);
    if(modeResult==='pending')modeResult=e(c,mode,l);
    const png=t.domElement.toDataURL('image/png');window.capeRaster=false;
    const result={png,modeResult,pos:mt.toArray(),target,time,fov,mode,fog,phase,width:t.domElement.width,height:t.domElement.height,gpu:{...t.info.render},gl:t.getContext().getError(),lost:t.getContext().isContextLost()};
    return result;
  }
};
'''
# Lens from the east cape waterline towards the authored Wind Arch. The native
# island time cycle (185s ≈ 18:24), clear weather and actual volume/ink pipeline
# create the light; only mild one-texel contrast and saturation grading follow.
SHOT=dict(pos=[1393,13.4,2694],target=[1280,9,2629],fov=56,time=185,phase=0,fog=.0014)
html=(ROOT/'go2/index.html').read_text();assert html.count(m.HOOK)==1
html=html.replace(m.HOOK,m.HOOK+PROBE)
server=ThreadingHTTPServer(('127.0.0.1',0),partial(m.QuietHandler,directory=ROOT));server.daemon_threads=True;Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.getenv('CHROME','/tmp/chromium'),args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio','--no-sandbox','--disable-gpu-sandbox'])
 page=browser.new_page(viewport={'width':640,'height':360},reduced_motion='reduce')
 errors=[];gl=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('console',lambda e:gl.append(e.text[:1400]) if e.type=='error' and ('Shader' in e.text or 'WebGL' in e.text or 'THREE' in e.text) else None)
 page.add_init_script(m.INIT)
 page.add_init_script("localStorage.setItem('go2.ident.v5.seen','1');localStorage.setItem('go2.music','off');localStorage.setItem('go2-south-graphics','4');localStorage.setItem('go2-flight-graphics','4');localStorage.setItem('go2.pref.resolution','100')")
 page.route('**/go2/index.html*',lambda r:r.fulfill(content_type='text/html',body=html))
 page.route('**/go2/*',lambda r:r.fulfill(content_type='text/html',body=html) if r.request.url.split('?')[0].endswith('/go2/') else r.fallback())
 page.route('**/audio/**',lambda r:r.fulfill(status=404,body=''))
 page.set_default_timeout(180000)
 page.goto(f'http://127.0.0.1:{server.server_port}/go2/?chapterStart=select#beach',wait_until='domcontentloaded')
 page.wait_for_function("document.querySelector('#goatBoot')?.dataset.state==='ready'")
 print('READY',flush=True)
 result=page.evaluate('s=>wallpaperQA.shot(s)',SHOT)
 data=base64.b64decode(result.pop('png').split(',')[1]);(OUT/'korda-wallpaper-native.png').write_bytes(data)
 with Image.open(OUT/'korda-wallpaper-native.png') as frame:
  assert frame.size==(640,360),frame.size
  grade=ImageEnhance.Contrast(ImageEnhance.Color(frame.convert('RGB')).enhance(.94)).enhance(1.10)
  master=grade.resize((1920,1080),Image.Resampling.NEAREST)
  master.save(OUT/'korda-wallpaper.png')
  # Lossless WebP preserves the 3×3 native pixel blocks byte-for-byte.
  master.save(OUT/'go2-coast.webp',format='WEBP',lossless=True,method=6,exact=True)
  packed=(OUT/'go2-coast.webp').read_bytes()
  token=hashlib.sha256(packed).hexdigest()[:12]
  (OUT/f'go2-coast-{token}.webp').write_bytes(packed)
 print('FRAME',json.dumps(result), 'wallpaper', f'go2-coast-{token}.webp',flush=True)
 assert result['gl']==0 and not result['lost'] and result['modeResult']=='normal',result
 print('ERRORS',errors,gl,flush=True);assert not errors and not gl
 browser.close();server.shutdown()
