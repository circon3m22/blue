"""Bake the real enemy rigs using the island model factories in Chromium."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright

import base64,os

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
globalThis.renderEnemies=()=>{

 const ids=Object.keys(enemyNames),T=be,art=CoveArt,{PI,sin,cos,max,abs}=Math
 const gear=keepArt(T,art)
 const meshes=ids.map(id=>{
   let g
   if(id==='worm')return $C(new T.Group()).head
   if(id==='blue'||id==='king')g=portraitBird(id==='king')
   else if(id==='wing'||id==='bomber'){
     g=makeBird()
     if(id==='bomber'){
       const load=hostileBombs(T,new T.Group(),()=>0,()=>{},()=>false).payload()
       load.position.y=-.33;load.scale.setScalar(1.46);g.root.add(load)
     }
   }else if(id.length===1){
     g=makeGuard(id);g.root.add(gear.gear(id,false))
     if(g.grip){g.grip.clear();g.grip.add(gear.gear(id,true))}
   }else if(['gun','grenadier','hammer','spear','captain','scout'].includes(id))g=window.makeFighter(id,new T.Group())
   else g=makeGuard(id==='sahur'?undefined:id)
   g.pose?.(.6,0,0,0);g.root.visible=true;return g.root
 })
 const sheet=document.createElement('canvas');sheet.width=960;sheet.height=800
 const paint=sheet.getContext('2d')
 const r=new be.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true});
 r.setClearColor(0,0);r.setPixelRatio(1);r.setSize(160,160);
 const scene=new be.Scene(),camera=new be.OrthographicCamera(-1,1,1,-1,.1,10);
 const key=new be.DirectionalLight(0xffebce,2.1);key.position.set(-2,4,4);
 const fill=new be.HemisphereLight(0xfff6eb,0xb6acc5,1.8);
 const rim=new be.DirectionalLight(0xc8e0ff,.78);rim.position.set(1,2,-3);
 scene.add(key,fill,rim);const results=[];
 for(let i=0;i<ids.length;i++){
   const mesh=meshes[i],id=ids[i];
   const item=mesh;item.position.set(0,0,0);item.rotation.set(0,0,0);scene.add(item);item.updateMatrixWorld(true);
   const bounds=new be.Box3().setFromObject(item),center=bounds.getCenter(new be.Vector3());
   camera.position.copy(center).add(new be.Vector3(.46,.28,1.45));camera.lookAt(center);camera.updateMatrixWorld(true);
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

   paint.drawImage(r.domElement,(i%6)*160,Math.floor(i/6)*160)
   scene.remove(item)
 }
 r.dispose();return sheet.toDataURL()
};
'''
book=(game/'field-book.js').read_text()
birds=(game/'eyrie.js').read_text()
probe=probe.replace(' const gear=',birds[birds.index('  function blue('):birds.index('  const ringGeo=',birds.index('  function blue('))].replace('function blue(','function portraitBird(')+' const gear=')
probe='const enemyNames='+book.split('const enemies=')[1].split('const weapons=')[0]+probe
html=html.replace(hook,hook+probe)
with sync_playwright() as pw:
    chrome=os.environ.get('CHROME')
    browser=pw.chromium.launch(executable_path=chrome,args=['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--disable-dev-shm-usage','--mute-audio'])
    page=browser.new_page(viewport={'width':700,'height':394})
    errors=[]
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.route(f'http://127.0.0.1:{server.server_port}/go2/',lambda route:route.fulfill(content_type='text/html',body=html))
    page.set_default_timeout(290000)

    page.on('pageerror',lambda e:print(e))
    page.route('**/go2/index.html*',lambda route:route.fulfill(content_type='text/html',body=html))
    page.route('**/rescue.js*',lambda r:r.fulfill(content_type='application/javascript',body=(game/'rescue.js').read_text().replace('  function fighter(role','  window.makeFighter=fighter;function fighter(role')))
    page.goto(f'http://127.0.0.1:{server.server_port}/go2/index.html#west',wait_until='domcontentloaded')
    page.wait_for_function('!!window.renderEnemies')
    result=page.evaluate('renderEnemies()')
    (game/'enemy-previews.png').write_bytes(base64.b64decode(result.split(',')[1]))
    browser.close()
server.shutdown()
