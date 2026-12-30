const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const source=fs.readFileSync(__dirname+'/../still-capture.js','utf8')
function setup(){
 const doc=new EventTarget(),events=[],writes=[]
 let live=true,error=null,defer=null
 doc.addEventListener('go2capturestatus',e=>events.push(e.detail))
 const api=vm.runInNewContext(source+';KordaStill',{
  document:doc,CustomEvent,matchMedia:()=>({matches:false}),
  KordaPhotoGallery:{async save(blob,meta){writes.push([blob,meta]);if(error)throw error;if(defer)await defer;return 'record-1'}}
 })
 const control=api.controller(()=>live,()=>'Остров')
 return {api,control,doc,events,writes,set live(v){live=v},set error(v){error=v},set defer(v){defer=v}}
}
const trigger=h=>h.doc.dispatchEvent(new Event('go2capture'))
const next=()=>new Promise(r=>setImmediate(r))
const blob=new Blob(['native PNG test payload'],{type:'image/png'})
const frame=quality=>({width:1920,height:1080,quality,encoded:Promise.resolve(blob)})
test('capture dimensions preserve aspect and respect both native hardware constraints and the memory budget',()=>{
 const {api}=setup(),gl={MAX_VIEWPORT_DIMS:1,MAX_RENDERBUFFER_SIZE:2,getParameter:k=>k===1?[1920,1080]:2048}
 const r={getContext:()=>gl,capabilities:{maxTextureSize:8192}}
 for(const [w,h,mob,economy] of [[844,390,true,true],[1920,1080,false,false],[390,844,true,false],[240,120,false,false]]){
  r.economy=economy;const b=api.limits(r,mob),s=api.plan(w,h,b)
  assert(w*s<=1920.000001 && h*s<=1080.000001 && (w*s)*(h*s)<=b.pixels+.000001)
 }
 assert.throws(()=>api.plan(0,0,{pixels:1,maxWidth:1,maxHeight:1}))
})
test('PRO status can appear only after an active capture, successful PNG encode and committed gallery write',async()=>{
 const h=setup();let release;h.defer=new Promise(r=>release=r)
 h.live=false;trigger(h);assert.equal(h.control.queued,false)
 h.live=true;trigger(h);trigger(h);assert.equal(h.events.length,1);let renders=0
 h.control.flush(()=>{renders++;return frame('PRO')});trigger(h);await next()
 assert.equal(renders,1);assert.deepEqual(h.events.map(e=>e.state),['busy']);assert.equal(h.writes.length,1)
 release();await next()
 assert.equal(h.events[1].quality,'PRO');assert.equal(h.events[1].id,'record-1');assert.equal(h.events[1].location,'Остров')
 trigger(h);h.control.flush(()=>frame('COMPAT'));await next();assert.equal(h.events.at(-1).quality,'COMPAT')
})
test('exit, rejected render/encode and failed gallery transactions do not report a saved photo',async()=>{
 const h=setup();trigger(h);h.live=false
 h.control.flush(()=>{throw Error('must not render')});assert.equal(h.events.at(-1).state,'error')
 h.live=true;trigger(h);h.control.flush(()=>{throw Error('context lost')});assert.equal(h.events.at(-1).state,'error')
 trigger(h);h.control.flush(()=>({...frame('PRO'),encoded:Promise.reject(Error('encoder'))}));await next()
 assert.equal(h.writes.length,0);assert.equal(h.events.at(-1).state,'error')
 h.error=new Error('storage full');trigger(h);h.control.flush(()=>frame('PRO'));await next()
 const last=h.events.at(-1);assert.equal(last.state,'error');assert.equal(last.blob,blob)
 assert(!h.events.some(e=>e.state==='saved'),'no false confirmation')
})
