"""Render actual GO2 loot meshes into the inventory sprite atlas.

Requires Playwright Chromium with WebGL and Pillow; run from any directory:
CHROME=/path/to/chromium python go2/tests/render-trophy-previews.py
The testing route injects only a read-only art/loot probe, not the live game.
"""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
from PIL import Image
import base64,io,json,os

root=Path(__file__).resolve().parents[2]
game=root/'go2'
class Handler(SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def copyfile(self,source,outputfile):
        try: super().copyfile(source,outputfile)
        except (BrokenPipeError,ConnectionResetError): pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Handler,directory=root))
server.daemon_threads=True
Thread(target=server.serve_forever,daemon=True).start()
hook='Object.assign(islandSurvey,{groves,wet:V,beach:v});'
html=(game/'index.html').read_text(encoding='utf-8')
assert html.count(hook)==1
probe=r'''
globalThis.renderTrophyAtlas=()=>{
 const ids=['carcass','game_crab','game_purple','game_squirrel','game_hedgehog','game_rabbit','game_iguana','game_lizard','game_toad','game_worm','game_coati','game_dartfrog'];
 const p=k().p.clone(),start=supplies.group.children.length;
 Arsenal.scatter(p,{carcass:1});
 Arsenal.drop({crab:true,p});Arsenal.drop({crab:true,purple:true,p});
 for(const species of ['squirrel','hedgehog','rabbit','iguana'])Arsenal.drop({rabbit:true,species,p});
 for(const species of ['lizard','toad'])Arsenal.drop({wild:true,species,p});
 Arsenal.scatter(p,{game_worm:1});
 for(const species of ['coati','dartfrog'])Arsenal.drop({rabbit:true,species,p});
 const meshes=supplies.group.children.slice(start);
 if(meshes.length!==ids.length)throw Error('Missing a world trophy');
 const r=new be.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 r.setClearColor(0,0);r.setPixelRatio(1);r.setSize(160,160);
 const scene=new be.Scene(),camera=new be.OrthographicCamera(-1,1,1,-1,.1,10);
 const key=new be.DirectionalLight(0xffebce,2.1);key.position.set(-2,4,4);
 const fill=new be.HemisphereLight(0xfff6eb,0xb6acc5,1.8);
 const rim=new be.DirectionalLight(0xc8e0ff,.78);rim.position.set(1,2,-3);
 scene.add(key,fill,rim);const results=[];
 for(let i=0;i<ids.length;i++){
   const mesh=meshes[i],id=ids[i],expected=Arsenal.catalog[id][0];
   if(i&&mesh.name!==expected)throw Error('Wrong world model: '+mesh.name);
   const item=mesh.clone();item.position.set(0,0,0);item.rotation.set(0,0,0);scene.add(item);item.updateMatrixWorld(true);
   const bounds=new be.Box3().setFromObject(item),center=bounds.getCenter(new be.Vector3());
   camera.position.copy(center).add(new be.Vector3(.58,.88,1.45));camera.lookAt(center);camera.updateMatrixWorld(true);
   let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
   item.traverse(o=>{
     if(!o.isMesh)return;
     const positions=o.geometry.attributes.position,pt=new be.Vector3();
     for(let k=0;k<positions.count;k++){
       pt.fromBufferAttribute(positions,k).applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
       minX=Math.min(minX,pt.x);maxX=Math.max(maxX,pt.x);minY=Math.min(minY,pt.y);maxY=Math.max(maxY,pt.y);
     }
   });
   const half=Math.max(maxX-minX,maxY-minY)/2/.86,midX=(maxX+minX)/2,midY=(maxY+minY)/2;
   Object.assign(camera,{left:midX-half,right:midX+half,bottom:midY-half,top:midY+half});camera.updateProjectionMatrix();
   r.clear();r.render(scene,camera);
   results.push({id,vertices:mesh.geometry.attributes.position.count,png:r.domElement.toDataURL('image/png')});
   scene.remove(item);
 }
 r.dispose();r.forceContextLoss();return results;
};
'''
html=html.replace(hook,hook+probe)
with sync_playwright() as pw:
    chrome=os.environ.get('CHROME')
    browser=pw.chromium.launch(executable_path=chrome,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio'])
    page=browser.new_page(viewport={'width':700,'height':394})
    errors=[]
    page.on('pageerror',lambda e: (errors.append(str(e)),print(e.stack)))
    page.route(f'http://127.0.0.1:{server.server_port}/go2/?*',lambda route:route.fulfill(content_type='text/html',body=html))
    import runpy
    page.add_init_script(runpy.run_path(str(game/'tests/south-capes.py'))['INIT'])
    from cloud_fixture import CloudFixture,envelope
    CloudFixture(envelope({'go2.ident.v5.seen':'1','go2.campaign.1':'island'})).install(page.context)
    page.set_default_timeout(240000)
    page.goto(f'http://127.0.0.1:{server.server_port}/go2/index.html?chapterStart=select#west',wait_until='domcontentloaded')
    page.frame_locator('iframe').locator('#goatBoot').wait_for(state='attached')
    page=next(f for f in page.frames if f.parent_frame)
    page.wait_for_function("document.querySelector('#goatBoot')?.dataset.state==='ready'")
    page.evaluate("window.capeRaster=true")
    results=page.evaluate('renderTrophyAtlas()')
    atlas=Image.new('RGBA',(800,480))
    for i,res in enumerate(results):
        pic=Image.open(io.BytesIO(base64.b64decode(res['png'].split(',')[1]))).convert('RGBA')
        box=pic.getbbox()
        assert pic.size==(160,160) and box and max(box[2]-box[0],box[3]-box[1])>=125
        assert box[0]>=3 and box[1]>=3 and box[2]<=157 and box[3]<=157
        atlas.paste(pic,((i%5)*160,(i//5)*160))
        print(res['id'],res['vertices'],box)
    assert not errors,errors
    atlas.save(game/'trophy-previews.png',optimize=True)
    browser.close()
server.shutdown()
