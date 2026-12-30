const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const three=require('three'),water=vm.runInNewContext(fs.readFileSync(require.resolve('../water-ink.js'),'utf8')+';KordaWaterInk')
function section(file,from,to){
 const source=fs.readFileSync(__dirname+'/../'+file,'utf8'),start=source.indexOf(from),end=source.indexOf(to,start)
 assert(start>=0&&end>start,'missing production capture section');return source.slice(start,end)
}
const island=section('index.html','    function still(w,C,canReduce','    return (\n      (S.noteShaderError')
function islandRig(reason,initial='normal'){
 const calls=[]
 const source=`let f=initial,fault=null,usedRaw=false,shadowsSupported=true,heroEnabled=true,stillProbe=null,recheckPreview=false,A=false,d=false;
 const restores=new Map(),badPrograms=new Set(),rejected=new Set();
 const target=()=>({width:4,height:3,texture:{type:1},setSize(){},dispose(){}});
 const s=target(),r=target(),l={uniforms:{proMode:{value:false}}},air={healthy:true,disable(){}};const waterInk=water.create(three);
 const i={getContext:()=>({isContextLost:()=>false}),domElement:{}};
 const KordaCompat={specialize(){}},KordaStill={drain(){},checked:()=>true,snapshot:()=>({png:true})};
 function v(w,mode){calls.push(mode);if(mode!==4||!w.large)return true;
  if(reason==="shader")stillProbe.rejected=true;return false}
 function M(){calls.push('direct');return 'degraded'}
 `+island+`;still`
 return {calls,draw:vm.runInNewContext(source,{initial,calls,reason,water,three})}
}
test('island: recoverable high-resolution error retries smaller PRO before any lower grade',()=>{
 const r=islandRig('memory')
 assert.throws(()=>r.draw({large:true},{},true),/PRO/)
 assert.equal(r.draw({large:false},{},false).quality,'PRO')
 assert.deepEqual(r.calls,[4,4])
})
test('island: unsupported shader / previously degraded R3 never labelled PRO',()=>{
 const rejected=islandRig('shader');assert.equal(rejected.draw({large:true},{},true).quality,'MEDIUM');assert.deepEqual(rejected.calls,[4,1])
 const degraded=islandRig('shader','degraded');assert.equal(degraded.draw({large:true},{},true).quality,'COMPAT');assert.deepEqual(degraded.calls,['direct'])
})
const winter=section('winter.html',' function winterStill(scene,camera,plus=false){',' const root=document.documentElement')
function winterRig(reason,plus=false){
 const calls=[]
 const gl={isContextLost:()=>false},target={id:'preview'},t={
  ratio:1,target,getContext:()=>gl,getPixelRatio(){return this.ratio},setPixelRatio(v){this.ratio=v},
  getSize:()=>({x:640,y:360}),setSize(){},getRenderTarget(){return this.target},setRenderTarget(v){this.target=v},
  shadowMap:{autoUpdate:true},debug:{onShaderError:null},info:{render:{frame:10,calls:1}}
 }
 const n=(world,mode,cam,still)=>{
  assert(still);calls.push([mode,t.ratio]);t.info.render.frame++
  if(mode===4&&t.ratio===4&&reason==='shader')t.debug.onShaderError()
  return !(mode===4&&t.ratio===4&&reason==='memory')
 }
 const api={limits:()=>({pixels:8294400}),plan:(x,y,b)=>b.pixels>1800000?4:2,drain(){},checked:()=>true,snapshot:()=>({png:true})}
 const draw=vm.runInNewContext(winter+';winterStill',{t,n,KordaStill:api,pt:class{},e:{}})
 const result=draw({children:[]},{layers:{mask:5}},plus);assert.equal(t.ratio,1);assert.equal(t.target,target);assert.equal(t.debug.onShaderError,null)
 return {calls,result}
}
test('winter: framebuffer-memory failure retains PRO at a smaller resolution; shader failure remains visibly MEDIUM',()=>{
 const a=winterRig('memory'),b=winterRig('shader')
 assert.equal(a.result.quality,'PRO');assert.deepEqual(a.calls,[[4,4],[4,2]])
 assert.equal(b.result.quality,'MEDIUM');assert.deepEqual(b.calls,[[4,4],[1,4]])
})
test('PRO+ captures use their selected lighting on both maps',()=>{
 const island=islandRig()
 assert.equal(island.draw({}, {}, false, true).quality,'PRO+')
 assert.deepEqual(island.calls,[5])
 const winter=winterRig(null,true)
 assert.equal(winter.result.quality,'PRO+')
 assert.deepEqual(winter.calls,[[5,4]])
})
