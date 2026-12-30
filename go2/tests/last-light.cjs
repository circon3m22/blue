const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {createHash}=require('node:crypto'),dir=path.join(__dirname,'..'),js=fs.readFileSync(path.join(dir,'last-light.js'),'utf8');
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three');
function setup(){
 const events=new Map(),values=new Map(),classes=new Set(),calls=[];let disposed=0;
 function node(){return {hidden:false,style:{setProperty:(k,v)=>values.set(k,v),removeProperty:k=>values.delete(k)},classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)},append(){},setAttribute(){}}}
 const body=node(),ctx={document:{body,createElement:node},addEventListener:(k,fn)=>events.set(k,fn)};
 const api=vm.runInNewContext(js+';LastLight',ctx);
 const gl={drawingBufferWidth:960,drawingBufferHeight:540,isContextLost:()=>false};
 const renderer={autoClear:true,getContext:()=>gl,getRenderTarget:()=>null,setRenderTarget(){},copyFramebufferToTexture(tex){if(!tex.listening){tex.listening=true;tex.addEventListener('dispose',()=>disposed++)}calls.push('capture')},render(){calls.push('post')}};
 return {api,events,classes,values,calls,gl,renderer,get disposed(){return disposed}};
}
test('death is once-only, fully hidden at teleport even at 4fps, unskippable, repeatable, and controls unlock',()=>{
 const s=setup();let order=[];s.api.bind(()=>order.push('lock'),()=>order.push('unlock'),()=>order.push('reanchor'));
 for(let run=0;run<2;run++){
  assert(s.api.begin(()=>{assert.equal(s.values.get('--black'),'1.000');order.push('restore')}));assert.equal(s.api.begin(()=>assert.fail()),false);
  for(const name of ['keydown','keyup','pointerdown','pointerup','click','touchend','wheel']){let blocked=0;s.events.get(name)({cancelable:true,preventDefault(){blocked++},stopImmediatePropagation(){blocked++}});assert.equal(blocked,2)}
  s.api.advance(0);assert.equal(s.api.elapsed,0);
  while(s.api.active)s.api.advance(.24);
  assert.deepEqual(order.splice(0),['lock','restore','reanchor','unlock']);assert(!s.classes.has('last-light'));
  s.events.get('keydown')({cancelable:true,preventDefault(){assert.fail()},stopImmediatePropagation(){assert.fail()}})
 }
});
test('perspective and orthographic lenses, hero pose and render state restored exactly, no normal-play post pass',()=>{
 for(const c of [new T.PerspectiveCamera(54,1.77,.06,770),new T.OrthographicCamera(-12,12,8,-8,.06,512)]){
  const s=setup(),rig=new T.Group();c.position.set(13,11,52);c.rotation.set(-.6,.38,.07);c.zoom=1.19;c.updateProjectionMatrix();c.updateMatrixWorld();rig.rotation.set(.21,1.66,-.13);s.api.begin(()=>{});s.api.advance(.24);
  const before=JSON.stringify([c.zoom,c.position,c.quaternion,c.projectionMatrix.elements,rig.rotation.toArray()]);let n=0;
  s.api.draw(T,s.renderer,c,rig,shot=>{n++;assert.notEqual(shot.zoom,1.19);assert.notEqual(rig.rotation.z,-.13)});
  assert.equal(n,1);assert.deepEqual(s.calls,['capture','post']);assert.equal(s.renderer.autoClear,true);
  assert.equal(JSON.stringify([c.zoom,c.position,c.quaternion,c.projectionMatrix.elements,rig.rotation.toArray()]),before);
  while(s.api.active)s.api.advance(.016);assert.equal(s.disposed,1);
  s.api.draw(T,s.renderer,c,rig,()=>n++);assert.equal(n,2);assert.equal(s.calls.length,2);
 }
});
test('oversize screen uses transfer-free fallback; no per-frame plate allocations at constant resolution',()=>{
 const s=setup(),c=new T.PerspectiveCamera();s.api.begin(()=>{});s.api.advance(.24);
 for(let i=0;i<5;i++)s.api.draw(T,s.renderer,c,null,()=>{});assert.equal(s.disposed,0);
 s.gl.drawingBufferWidth=4100;s.gl.drawingBufferHeight=2160;s.calls.length=0;s.api.draw(T,s.renderer,c,null,()=>{});
 assert.equal(s.disposed,1);assert.deepEqual(s.calls,['post']);
});
test('island and winter load identical cache-keyed film resources; no stale shader on release',()=>{
 for(const name of ['last-light.js','last-light.css']){const hash=createHash('sha256').update(fs.readFileSync(path.join(dir,name))).digest('hex').slice(0,12);
 for(const file of ['index.html','winter.html'])assert(fs.readFileSync(path.join(dir,file),'utf8').includes('./'+name+'?v=qa-'+hash+'"'));}
});
