const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm')
const read=name=>fs.readFileSync(__dirname+'/../'+name,'utf8')
const campaign=read('campaign.js'),title=read('title.js'),winter=read('winter.html')
const method=title.slice(title.indexOf('    photo(){')+4,title.indexOf('    leaveSettings(){')).trim().replace(/,$/,'')
function cold(state){
  const location=new URL('https://blue.example.test/blue/go2/?v=release&go2.r=release')
  location.assign=url=>location.href=new URL(url,location).href
  const localStorage={getItem:k=>state[k]??null,setItem:(k,v)=>state[k]=String(v),removeItem:k=>delete state[k]}
  const ctx=vm.createContext({location,localStorage,history:{},URL,URLSearchParams,window:{addEventListener(){}},
    winter:false,returnToGame:null,read:()=>JSON.parse(state['go2.save.auto']||'null'),enter:t=>{ctx.entered=t}})
  vm.runInContext(campaign+';({'+method+'}).photo()',ctx)
  return ctx
}
const consumer=winter.slice(winter.indexOf(' const initialURL=new URL(location.href)'),winter.indexOf(" monitor.stage('webgl')",winter.indexOf(' const initialURL=new URL(location.href)')))
const opening=winter.match(/if\(pendingPhoto&&!monitor\.needsFrame&&!KordaTitle\.active&&x\.openPhoto\(\)\)pendingPhoto=false/)[0]
function receive(url){
  const location=new URL(url);let opened=0,playable=false
  const ctx=vm.createContext({location,URL,history:{state:{id:'keep'},replaceState(state,title,url){assert.deepEqual(state,{id:'keep'});location.href=new URL(url,location).href}},monitor:{needsFrame:false},KordaTitle:{active:false},x:{openPhoto(){if(playable)opened++;return playable}}})
  vm.runInContext(consumer,ctx)
  return {location,frames:()=>vm.runInContext(opening,ctx),unlock:()=>playable=true,opened:()=>opened}
}
test('cold photo respects the saved winter checkpoint, never starts the island, and does not restart photo on reload',()=>{
  const state={'go2.campaign.1':'winter','go2.winter.1':'chapter:river','go2.save.manual':'untouched'}
  const before={...state},src=cold(state)
  assert.deepEqual(state,before);assert.equal(src.entered,undefined)
  assert.equal(src.location.pathname,'/blue/go2/winter.html');assert.equal(src.location.hash,'#chapter:river')
  assert.equal(src.location.searchParams.get('go2.photo'),'1')
  const target=receive(src.location.href);assert.equal(target.location.searchParams.has('go2.photo'),false)
  for(const key of ['v','go2.r'])assert.equal(target.location.searchParams.get(key),'release')
  target.frames();assert.equal(target.opened(),0,'do not interrupt a cinematic')
  target.unlock();target.frames();target.frames();assert.equal(target.opened(),1)
  const reload=receive(target.location.href);reload.unlock();reload.frames();assert.equal(reload.opened(),0)
})
test('new winter player follows the prologue; cold island player retains the correct inventory and position',()=>{
  assert.equal(cold({'go2.campaign.1':'winter'}).location.pathname,'/blue/go2/winter.html')
  const save={p:[3,17,29],state:[null,'{"done":true}',null],arsenal:{flask:1}}
  const src=cold({'go2.campaign.1':'island','go2.save.auto':JSON.stringify(save)})
  assert.equal(src.location.pathname,'/blue/go2/')
  assert.deepEqual(JSON.parse(JSON.stringify(src.entered)),{...save,photo:true})
})
