import {test} from 'node:test'
import assert from 'node:assert/strict'
import {WebGLRenderer,REVISION} from 'three'
import {startMapRenderer} from './map-renderer-start.js'

// Exercise the real pinned Three renderer, not a stub that returns success.
// A small CPU mock supplies GL calls; native readback is a separate QA task.
const noop=()=>{}
function driver(canLose){
 let value=0,lost=false,losses=0
 const constants=new Map()
 const gl=new Proxy({
  isContextLost:()=>lost,getContextAttributes:()=>({alpha:true}),get lossCount(){return losses},
  getExtension:id=>id==='WEBGL_lose_context'&&canLose?{loseContext(){losses++;lost=true}}:null,
  getSupportedExtensions:()=>[],getShaderPrecisionFormat:()=>({rangeMin:127,rangeMax:127,precision:23}),createTexture:()=>({}),
  getParameter(n){
   if(n===constants.get('VERSION'))return 'WebGL 2.0 (CPU mock)'
   if(n===constants.get('SCISSOR_BOX')||n===constants.get('VIEWPORT'))return [0,0,300,150]
   return 16
  }
 },{get(o,k){
  if(k in o)return o[k]
  if(typeof k!=='string')return
  if(!/^[A-Z][A-Z0-9_]*$/.test(k))return noop
  if(!constants.has(k))constants.set(k,++value)
  return constants.get(k)
 }})
 return gl
}
function browser(allow,{canLose=true}={}){
 const calls=[],canvases=[],contexts=[]
 let mounted
 class Canvas extends EventTarget{
  constructor(attributes={id:'canvas',class:'map-full',role:'presentation'}){
   super();this.number=canvases.push(this);this.attributes={...attributes};this.style={};this.width=300;this.height=150
  }
  setAttribute(k,v){this.attributes[k]=v}
  cloneNode(deep){assert.equal(deep,false);return new Canvas(this.attributes)}
  replaceWith(other){assert.equal(mounted,this);mounted=other}
  getContext(kind,attrs){
   assert.equal(kind,'webgl2')
   calls.push([this.number,attrs?.powerPreference??'bare',attrs?.antialias??'bare'])
   if(this.gl)return this.gl
   if(!allow(this.number,attrs))return null
   const gl=driver(canLose);this.gl=gl;contexts.push(gl)
   this.requestedAttributes=attrs
   return gl
  }
 }
 const original=new Canvas();mounted=original
 return {original,canvases,contexts,calls,get mounted(){return mounted}}
}
const high=options=>options?.powerPreference==='high-performance'
const normal=options=>options?.powerPreference==='default'&&options.antialias
const primaryError='Error creating WebGL context.'
const attributeError='Error creating WebGL context with your selected attributes.'

// Known exact calls, cleanup and clear-alpha behavior of the deployed r180.
test('healthy original canvas uses existing high-performance settings without cloning',()=>{
 assert.equal(REVISION,'180')
 const b=browser((_,o)=>high(o)),{canvas,renderer}=startMapRenderer(WebGLRenderer,b.original)
 assert.equal(canvas,b.original);assert.equal(renderer.domElement,b.original)
 assert.equal(renderer.getClearAlpha(),1);assert.equal(b.canvases.length,1)
 assert.deepEqual(b.calls,[[1,'high-performance',true]])
})

test('two null native results create one real alternate renderer and one native allocation',()=>{
 const b=browser((i,o)=>i===2&&normal(o)),{canvas,renderer}=startMapRenderer(WebGLRenderer,b.original)
 assert.notEqual(canvas,b.original);assert.equal(b.mounted,canvas);assert.equal(renderer.domElement,canvas)
 assert.equal(b.contexts.length,1);assert.equal(renderer.getContext(),b.contexts[0]);assert.equal(renderer.getClearAlpha(),1)
 assert.deepEqual(b.calls,[[1,'high-performance',true],[1,'bare','bare'],[2,'default',true],[2,'default',true]])
 assert.deepEqual({...canvas.attributes}, {id:'canvas',class:'map-full',role:'presentation','data-engine':'three.js r180'})
 assert.deepEqual(canvas.requestedAttributes,{...b.canvases[0].requestedAttributes,alpha:true,depth:true,stencil:false,antialias:true,premultipliedAlpha:true,preserveDrawingBuffer:false,powerPreference:'default',failIfMajorPerformanceCaveat:false})
})

test('a successful bare diagnostic context is lost before the fresh one is allocated',()=>{
 let b
 b=browser((i,o)=>{
  if(i===1)return o===undefined
  assert.equal(b.contexts.length,1);assert.equal(b.contexts[0].isContextLost(),true)
  return normal(o)
 })
 const {canvas,renderer}=startMapRenderer(WebGLRenderer,b.original)
 assert.equal(b.mounted,canvas);assert.equal(renderer.getContext(),b.contexts[1]);assert.equal(b.contexts[0].lossCount,1)
 assert.equal(b.contexts.filter(gl=>!gl.isContextLost()).length,1)
 assert.deepEqual(b.calls,[[1,'high-performance',true],[1,'bare','bare'],[1,'bare','bare'],[2,'default',true],[2,'default',true]])
})

test('unreleasable diagnostic context never consumes a second allocation',()=>{
 const b=browser((_,o)=>o===undefined,{canLose:false})
 assert.throws(()=>startMapRenderer(WebGLRenderer,b.original),{message:attributeError})
 assert.equal(b.mounted,b.original);assert.equal(b.canvases.length,1);assert.equal(b.contexts.length,1)
})

test('disabled WebGL fails exactly once on a fresh canvas and preserves the primary diagnostic',()=>{
 const b=browser(()=>false)
 assert.throws(()=>startMapRenderer(WebGLRenderer,b.original),{message:primaryError})
 assert.equal(b.mounted,b.original);assert.equal(b.contexts.length,0)
 assert.deepEqual(b.calls,[[1,'high-performance',true],[1,'bare','bare'],[2,'default',true]])
})

test('a freshly allocated context is explicitly released if Three cannot take ownership',()=>{
 const b=browser((i,o)=>i===2&&normal(o))
 class FailingRenderer extends WebGLRenderer{
  constructor(opts){if(opts.canvas.number===2)throw new Error('injected Three initialize issue');super(opts)}
 }
 assert.throws(()=>startMapRenderer(FailingRenderer,b.original),{message:primaryError})
 assert.equal(b.mounted,b.original);assert.equal(b.contexts.length,1);assert.equal(b.contexts[0].lossCount,1)
})

test('unrelated initialization errors including misleading bind prose do not replace the original',()=>{
 for(const message of ['injected renderer error','Unrelated operation: BindToCurrentSequence failed']){
  const b=browser(()=>true),error=new Error(message)
  class FailingRenderer extends WebGLRenderer{constructor(){throw error}}
  assert.throws(()=>startMapRenderer(FailingRenderer,b.original),e=>e===error)
  assert.equal(b.mounted,b.original);assert.equal(b.canvases.length,1);assert.equal(b.contexts.length,0)
 }
})
