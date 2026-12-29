const test=require('node:test'),assert=require('node:assert/strict')
const code=require('node:fs').readFileSync(__dirname+'/../index.html','utf8')
test('island boot registers visibility events and pauses when rotated',()=>{
 const start=code.indexOf('function worldVisibility()')
 const events={},calls=[]
 const addEventListener=(name,fn)=>{events[name]=fn}
 const context={window:{go2Portrait:false},document:{hidden:false,addEventListener},addEventListener,
   W:true,w:{photo:false},gt(){},ft(){calls.push('resume')},qt:{pause(){calls.push('pause')}}}
 require('node:vm').runInNewContext(code.slice(start,code.indexOf('function J()',start)),context)
 for(const name of ['go2orientation','visibilitychange','pageshow','pagehide'])assert.equal(typeof events[name],'function')
 context.window.go2Portrait=true
 events.go2orientation()
 context.window.go2Portrait=false
 events.go2orientation()
 assert.deepEqual(calls,['pause','resume'])
})
