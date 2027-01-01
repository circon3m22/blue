const {test}=require('node:test')
const assert=require('node:assert/strict')
const vm=require('node:vm')
const read=file=>require('node:fs').readFileSync(__dirname+'/../'+file,'utf8')
const user='11111111-1111-4111-8111-111111111111'
const key='blue:playtime:'+user+':go2:ms'
const settle=()=>new Promise(resolve=>setImmediate(resolve))
function setup(){
  let time=0,tick,playing=true,notify
  const values=new Map(),calls=[]
  const storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)}
  const cloud={status:{userId:user,state:'ok'},subscribe(fn){notify=fn;fn(this.status);return ()=>{}}}
  const document=Object.assign(new EventTarget(),{visibilityState:'visible',hasFocus:()=>true})
  const host=new EventTarget()
  const ctx={document,performance:{now:()=>time},AbortController,addEventListener:host.addEventListener.bind(host),
    setInterval(fn,ms){if(ms===1000)tick=fn},clearInterval(){},crypto:require('node:crypto'),
    Go2CloudGate:{ready:true},go2IsPlaying:()=>playing}
  ctx.window=ctx
  vm.runInNewContext(read('launcher/playtime.js')+'\n'+read('go2/game-time.js'),ctx)
  const client={async rpc(name,args){
    calls.push({name,account:args.p_account,...args.p_counters})
    if(ctx.legacy&&args.p_counters.go2)return {error:{code:'23514'}}
    return {data:[{game:'go2',own_ms:args.p_counters.go2||0,other_ms:4000}]}
  }}
  ctx.bindGo2Time({cloud,storage,client})
  return {ctx,calls,values,step(ms,active=true){time+=ms;playing=active;tick()},
    logout(){cloud.status={state:'signedout',userId:null};notify(cloud.status)}}
}
test('GO2 counts only the focused game, adds other devices once and stops on signout',async()=>{
  const {ctx,calls,values,step,logout}=setup()
  await settle()
  step(0);step(1000);step(60000);step(1000,false);step(30000,false)
  await settle()
  assert.equal(values.get(key),'2000')
  assert.equal(ctx.go2PlayedMs(),6000)
  assert.deepEqual(calls.at(-1),{name:'sync_blue_playtime',account:user,go2:2000})
  step(1);ctx.document.visibilityState='hidden';step(500);step(10000)
  assert.equal(values.get(key),'2500')
  logout();step(500);assert.equal(ctx.go2PlayedMs(),0)
})
test('old database keeps other games syncing and preserves the GO2 counter for retry',async()=>{
  const {ctx,calls,values,step}=setup()
  ctx.legacy=true
  values.set(key,'60000');values.set(key.replace('go2','ottisk'),'501')
  await settle()
  assert.equal(calls.length,2)
  assert.equal(calls[1].ottisk,501);assert.equal(calls[1].go2,undefined)
  ctx.legacy=false;step(0);step(1000,false);await settle()
  assert.equal(calls.at(-1).go2,61000)
})
test('GO2 becomes first on login, while explicit routes retain their selection',()=>{
  const html=read('launcher/index.html')
  const sync=html.slice(html.indexOf('function syncIslandCard()'),html.indexOf('function layout()'))
  for(const explicit of [true,false]){
    const tile=()=>({dataset:{},style:{setProperty(){}},remove(){}})
    const ctx={G:[{id:'a'},{id:'b'}],tiles:[tile(),tile()],i:1,user:{},islandGame:{id:'go2'},
      canSeeGo2:Boolean,requestedGame:explicit?1:-1,returnedGame:null,requestedParams:new URLSearchParams(),
      window:{},stage:{insertAdjacentHTML(){},firstElementChild:tile()},tileMarkup(){},layout(){},show(){},
      document:{createElement:()=>({setAttribute(){}})},dots:{prepend(){}}}
    vm.runInNewContext(sync+';syncIslandCard();syncIslandCard()',ctx)
    assert.equal(ctx.G.length,3);assert.equal(ctx.G[0].id,'go2')
    assert.equal(ctx.G[ctx.i].id,explicit?'b':'go2')
    assert.deepEqual(ctx.tiles.map(t=>t.dataset.k),[0,1,2])
  }
})
