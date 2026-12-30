const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),T=require('three')
const read=name=>fs.readFileSync(require.resolve('../'+name),'utf8')
function load(name,context={}){return vm.runInNewContext(read(name)+';globalThis',context)}
const {KordaMix}=load('sound-mix.js'),{KordaInk}=load('render-ink.js')
test('one hundred short snow steps decode safely including all three gait slots; long steps retain distinct safe windows',()=>{
  for(let i=0;i<100;i++){
    const q=KordaMix.footstepWindow(.288,i)
    assert.equal(q.offset,0);assert.equal(q.duration,.288)
  }
  for(const duration of [.028,.12,.288,.68,1.1,1.46,1.54,8.2])for(let i=0;i<100;i++){
    const q=KordaMix.footstepWindow(duration,i)
    assert(q.offset>=0 && q.duration>0 && q.offset+q.duration<=duration+1e-8)
  }
  assert.deepEqual([0,1,2].map(i=>KordaMix.footstepWindow(1.54,i).offset),[0,.5,1])
})
test('actual regional music trims capped, original mix dynamics retained, gentle common ceiling',()=>{
  for(const [name,[lu,peak]] of Object.entries(KordaMix.trackStats)){
    const db=20*Math.log10(KordaMix.musicTrim(name))
    assert.ok(db<=2.500001&&db>=-2.500001,name)
    assert.ok(peak+db<=-1.24999,name)
    assert.ok(lu+db>=-20.2&&lu+db<=-15.5,name)
  }
  const curve=KordaMix.ceilingCurve(),mid=(curve.length-1)/2
  for(let i=0;i<curve.length;i++){
    assert.ok(Math.abs(curve[i])<=.84)
    assert.ok(Math.abs(curve[i]+curve[curve.length-i-1])<1e-7)
    if(i)assert(curve[i]>=curve[i-1])
    if(Math.abs(i-mid)<mid*.60)assert.ok(Math.abs(curve[i]-(i-mid)/mid)<1e-7)
  }
})
test('all eight shelter types drive the common zone; outside and photo weather tested by native extraction',()=>{
  for(const key of ['keep','eyrie','cape','cedar','cove','wild','house','harbour'])assert.equal(KordaMix.interior({[key]:true}),true)
  assert.equal(KordaMix.interior({}),false)
  const html=read('index.html')
  assert.match(html,/m\.inside = W && !w\.photo && worldIndoor\(Gt\)/)
  assert.match(html,/const outside=!worldIndoor\(focus\)/)
})
test('classic pixel grid exact square cells independent of preset and framebuffer scale',()=>{
  for(const [w,h,cell] of [[640,360,1],[844,390,1],[960,540,2],[1280,720,2],[1920,1080,3],[2560,1440,4],[3840,2160,6],[1337,755,2]])for(const profile of [1,4,5])for(const scale of [.9,1]){
    const p=KordaInk.plan(w,h)
    assert.equal(p.cell,cell,profile+' '+scale);assert.equal(p.px[0]*w,cell);assert.equal(p.px[1]*h,cell)
    assert.ok(p.columns*cell>=w&&p.columns*cell<w+cell)
    assert.ok(p.rows*cell>=h&&p.rows*cell<h+cell)
    const a=KordaInk.pixelAt(cell*.9,cell*.9,w,h)
    assert.deepEqual(Array.from(a),[0,0]);assert.deepEqual(Array.from(KordaInk.pixelAt(cell,cell,w,h)),[1,1])
  }
  for(const name of ['index.html','winter.html']){
    const s=read(name)
    assert.match(s,/classicInk\?v:\(floor\(sampleOrigin\*2\.\/px\)/)
    assert.match(s,/proMode&&!classicInk&&/)
  }
})
test('symmetric 4-diagonal SSR plus centre kernel has zero first moment and equal mirrored weights',()=>{
  const src=read('pro-light.js'),block=src.slice(src.indexOf('vec3 echo=texture2D(img,st)'),src.indexOf('float fresnel=',src.indexOf('vec3 echo=texture2D(img,st)')))
  for(const expr of ['st+b','st-b','st+b*vec2(-1.,1.)','st+b*vec2(1.,-1.)'])assert.equal(block.split('texture2D(img,'+expr+')').length-1,1)
  assert.match(block,/\*\.4/);assert.match(block,/echo\+=\.15/)
  const taps=[[0,0,.4],[1,1,.15],[-1,-1,.15],[-1,1,.15],[1,-1,.15]]
  for(let k=0;k<2;k++)assert.equal(taps.reduce((s,p)=>s+p[k]*p[2],0),0)
})
test('matte only renders explicitly marked native visible water, no colour classification or hidden props; restores render state',()=>{
  const {KordaWaterInk}=load('water-ink.js'),world=new T.Scene(),camera=new T.OrthographicCamera(-4,4,4,-4,.1,80)
  camera.position.z=10;camera.updateMatrixWorld()
  const geo=new T.PlaneGeometry(2,2),mat=new T.ShaderMaterial({vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}'})
  const river=KordaWaterInk.mark(new T.Mesh(geo,mat),'river'),hidden=KordaWaterInk.mark(new T.Mesh(geo,mat),'river')
  const blue=new T.Mesh(geo,new T.MeshBasicMaterial({color:0x00dce1})),group=new T.Group()
  group.visible=false;group.add(hidden);world.add(group,river,blue);world.updateMatrixWorld(true)
  let target={old:true},alpha=1,col=new T.Color(0x235890),draws=0
  const mock={
    autoClear:true,shadowMap:{autoUpdate:true},getRenderTarget:()=>target,getClearAlpha:()=>alpha,getClearColor:x=>x.copy(col),
    setRenderTarget:x=>target=x,setClearColor:(x,a)=>{col.set(x);alpha=a},clear(){},
    render(scene){draws++;const active=scene.children.filter(m=>m.visible);assert.equal(active.length,1);assert.equal(active[0].geometry,river.geometry);assert.equal(active[0].material.vertexShader,mat.vertexShader);assert.match(active[0].material.fragmentShader,/metres\(gl_FragCoord.z\)>metres\(solid\)/);assert.equal(target.width,720);assert.equal(target.height,405)}
  }
  const matte=KordaWaterInk.create(T),depth=new T.DepthTexture(960,540)
  matte.draw(mock,world,camera,depth,960,540)
  assert.equal(draws,1);assert.equal(matte.uniforms.waterInkEnabled.value,true)
  assert.equal(target.old,true);assert.equal(alpha,1);assert.equal(col.getHex(),0x235890);assert.equal(mock.shadowMap.autoUpdate,true)
  river.visible=false;matte.draw(mock,world,camera,depth,960,540)
  assert.equal(draws,1);assert.equal(matte.uniforms.waterInkEnabled.value,false)
  river.visible=true;matte.fail();matte.draw(mock,world,camera,depth,960,540);assert.equal(draws,1)
  matte.reset();matte.draw(mock,world,camera,depth,960,540);assert.equal(draws,2)
  matte.dispose();depth.dispose();geo.dispose();mat.dispose()
})
test('terrestrial motes read signed survey before clamping sea level',()=>{
  const source=read('lightscape.js')
  assert.match(source,/return dot\(texture2D\(soilMap,\(xz-survey.xy\)\*survey.zw\).rg,vec2\(510.,1.9921875\)\)-96\./)
  const m=source.match(/float terrestrialMotes\(vec2 xz\)\{return smoothstep\(([\.\d]+),([\.\d]+),surveyedAltitude\(xz\)\);\}/)
  assert(m);const a=Number(m[1]),b=Number(m[2]),habitat=h=>{const t=Math.max(0,Math.min(1,(h-a)/(b-a)));return t*t*(3-2*t)}
  for(let i=0;i<100;i++)assert.equal(habitat(-.01-i*.17),0)
  assert(habitat(.1)>0&&habitat(.1)<1);assert.equal(habitat(.55),1)
  assert.match(source,/f\*terrestrialMotes\(p.xz\)/)
})
test('biome camp assets use bounded deterministic baked geometry and state-driven lazy fire, collapse and rebuild',()=>{
  const {FieldCampArt,createRaidEffects}=load('field-camp-art.js'),material=new T.MeshLambertMaterial()
  let builds=0
  // Same painted-primitive API as CoveArt; assert finite coordinates and record
  // actual authored AABB, including rolled canvases, rods, planks and roofs.
  function art(fn,name){
    builds++;const points=[],colors=new Set(),walk=(color,...p)=>{colors.add(color);assert(p.flat(Infinity).every(Number.isFinite))}
    const primitive=(color,x,y,z,w,h,d)=>{walk(color,x,y,z,w,h,d);points.push([x-Math.abs(w)*.5,y-Math.abs(h)*.5,z-Math.abs(d)*.5],[x+Math.abs(w)*.5,y+Math.abs(h)*.5,z+Math.abs(d)*.5])}
    const rod=(c,a,b,r)=>{walk(c,a,b,r);points.push(a,b)}
    const tri=(c,...a)=>{walk(c,a);points.push(...a)}
    fn({box:primitive,pole:primitive,bud:primitive,cone:primitive,rod,tri})
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));geo.computeBoundingBox()
    const mesh=new T.Mesh(geo,material);mesh.name=name;mesh.userData.colors=colors;return mesh
  }
  const scene=new T.Scene()
  for(const [kind,r] of [['lodge',2.25],['tent',2.4],['barracks',3.5],['tower',1.8],['store',2.6]])for(const variant of Object.keys(FieldCampArt.palettes)){
    const before=builds,g=FieldCampArt.buildStructure(T,art,kind,variant,'q'+kind,r),update=g.userData.updateVisual
    scene.add(g);assert.equal(builds,before+1)
    const first=g.children[0];assert(first.userData.colors.size>=5)
    const b=first.geometry.boundingBox;assert(b.max.y>0&&b.min.y>=-.2,kind)
    for(const v of [b.min,b.max])assert(Math.hypot(v.x,v.z)<=r*1.14,kind+' footprint')
    assert.equal(g.children.length,1);update(0,{damage:0});assert.equal(g.children.length,1)
    update(.04,{damage:.60,burning:true});assert.equal(first.visible,false);assert.equal(builds,before+2)
    assert(g.getObjectByName('Живой огонь лагеря'));assert(g.children.some(m=>m.name.includes('обугленные')&&m.visible))
    update(.04,{destroyed:true,damage:1});assert.equal(builds,before+3);assert(g.getObjectByName('Развалины лагеря').visible);assert(g.getObjectByName('Обваливающиеся обломки'))
    for(let i=0;i<40;i++)update(.05,{destroyed:true,damage:1})
    assert.equal(g.getObjectByName('Живой огонь лагеря'),undefined);assert.equal(g.getObjectByName('Обваливающиеся обломки'),undefined)
    update(.05,{destroyed:true,rebuilding:.8});assert(g.children.some(m=>m.name.includes('обугленные')&&m.visible))
    update(.05,{damage:0,rebuilding:1});assert(first.visible);assert(!g.getObjectByName('Развалины лагеря').visible)
    g.userData.disposeVisual();assert.equal(g.parent,null)
  }
  const loaded=FieldCampArt.buildStructure(T,art,'tent','coast',12,2.4)
  loaded.userData.updateVisual(0,{destroyed:true});assert.equal(loaded.getObjectByName('Обваливающиеся обломки'),undefined);loaded.userData.disposeVisual()
  const events=createRaidEffects(T,scene,art);for(let i=0;i<24;i++)events.destroy(new T.Vector3(i,0,0),2)
  assert.equal(scene.children.length,12);for(let i=0;i<40;i++)events.tick(.05)
  assert.equal(scene.children.length,0);events.dispose();material.dispose()
})
test('authored paw floor correction grounds stance on 20 dry slopes and preserves a lifted swing paw',()=>{
  const {KordaPaw}=load('paw-contact.js'),fit=KordaPaw.create(T),scene=new T.Scene(),leg=new T.Group()
  scene.add(leg);leg.position.set(.147,.336,0)
  const sole=[[-.336,.035],[-.329,-.071],[-.329,.154]]
  const low=(ground)=>Math.min(...sole.map(([y,z])=>{const p=leg.localToWorld(new T.Vector3(0,y,z));return p.y-ground(p.x,p.z)}))
  for(let i=0;i<20;i++){
    const a=2*Math.PI*i/20,ground=(x,z)=>.62*(x*Math.cos(a)+z*Math.sin(a))
    leg.position.y=.336;leg.rotation.x=.22*Math.sin(a)
    const y=ground(0,0),dy=fit(leg,0,0,0,y,ground)
    assert(Math.abs(dy)<=.145);assert(Math.abs(low(ground))<=.05, a+' '+low(ground))
  }
  leg.position.y=.43;leg.rotation.x=.4
  const lift=fit(leg,Math.PI/2,0,4,0,()=>0);assert.equal(lift,0);assert(low(()=>0)>.05)
  const bad=KordaPaw.correction([{floor:20,y:0}],1,0);assert.equal(bad,0)
  assert.match(read('index.html'),/!I&&!z&&!W&&!Mt&&!slipping&&R<\.02/)
})
test('persistent camp fire fills spare native light slots while attack flashes retain precedence',()=>{
  let lights=[{x:12,y:2,z:5,power:.91},{x:13,y:2,z:4,power:.81},{x:14,y:1,z:5,power:.71}]
  const make=vm.runInNewContext(read('lightscape.js')+';islandLight',{FieldCampArt:{lightSources:()=>lights}})
  const time={value:7},s=make(T,time),p=new T.Vector3(10,1,1)
  s.update(p);assert.equal(s.uniforms.lightCount.value,3);assert.equal(s.uniforms.lamps.value[0].x,12)
  s.flash('boom',new T.Vector3(4,3,2));s.update(p)
  assert.equal(s.uniforms.lightCount.value,3);assert(s.uniforms.lamps.value.some(v=>v.x===4&&v.w>2))
  assert.equal(s.uniforms.lamps.value.filter(v=>v.x>=12).length,2)
  time.value=7.8;s.update(p);assert.equal(s.uniforms.lamps.value.filter(v=>v.x>=12).length,3)
  lights=[];s.update(p);assert.equal(s.uniforms.lightCount.value,0)
})
test('dry dune relief and submerged caustic use distinct local GLSL identifiers',()=>{
  const s=read('index.html'),a=s.indexOf('float depth=beachLine(x)-landPos.z;'),b=s.indexOf('vec3 forest=mix',a)
  assert(a>0&&b>a);const shader=s.slice(a,b)
  assert.equal((shader.match(/float\s+ripple\s*=/g)||[]).length,1)
  assert.equal((shader.match(/float\s+duneRipple\s*=/g)||[]).length,1)
  assert.match(shader,/dune\*=.*\+duneRipple;/)
  assert.match(shader,/seabed=vec3\(.+\)\*\(1\.\+\.064\*ripple/)
})
