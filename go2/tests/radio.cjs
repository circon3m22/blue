const test=require('node:test'),assert=require('node:assert/strict')
const read=file=>require('node:fs').readFileSync(__dirname+'/../'+file+'.js','utf8')
test('transmissions use a single portrait panel and the master bus, without reading prompts',()=>{
 let next=0,panel,started=0,stopped=0
 const bus={},nodes={}
 const ctx={state:'running',sampleRate:24000,
   createBuffer:(_,n)=>({getChannelData:()=>new Float32Array(n)}),
   createBufferSource:()=>({connect(dest){assert.equal(dest,bus)},start(){started++},stop(){stopped++}})
 }
 const node=()=>({setAttribute(){},getContext:()=>({fillRect(){}}),querySelector:key=>nodes[key]??=node()})
 const {FieldRadio:r,WinterFilm:w}=require('node:vm').runInNewContext(read('radio')+';'+read('prologue')+';({FieldRadio,WinterFilm})',{
   document:{head:{append(){}},body:{append(el){panel=el}},createElement:node},
   setTimeout:fn=>{next=fn},clearTimeout(){}
 })
 r.bind(ctx,bus)
 const e={say:r.show}
 w.call(e)
 assert.equal(nodes.b.textContent,'Кнопик')
 for(const line of e.transmission)e.say(...line)
 assert.equal(nodes.b.textContent,'Черемша')
 assert(!r.quote('Осталось сахуров · 2'))
 assert(r.quote('Черемша  /  по рации · Приём!',3))
 assert.equal(nodes['div div'].textContent,'Приём!')
 assert.equal(started,7)
 next()
 assert(panel.hidden)
 assert.equal(stopped,started)
 assert(r.quote('Катрол · Вижу огни у плотины.',3));assert.equal(nodes.b.textContent,'Катрол')
})
