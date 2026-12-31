const {test}=require('node:test')
const assert=require('node:assert/strict')
const {runInNewContext}=require('node:vm')
const script=require('node:fs').readFileSync(__dirname+'/../campaign.js','utf8')
const journal=require('node:fs').readFileSync(__dirname+'/../story-journal.js','utf8')

function boot(data,hash='',search='',pathname='/blue/go2/'){
  const classes=new Set()
  // Match a real Location: href/hash/search/pathname change together after
  // same-origin navigation, while .url records the API argument for assertions.
  const location=new URL(pathname+search+hash,'https://blue.example.test')
  function navigate(url){
    location.url=String(url)
    location.href=new URL(url,location.href).href
  }
  location.replace=navigate
  const localStorage={getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v,removeItem:k=>delete data[k]}
  const history={replaceState:(state,title,url)=>navigate(url)}
  const document={documentElement:{classList:{add:k=>classes.add(k),remove:k=>classes.delete(k)}}}
  const {api,story}=runInNewContext(journal+';\n'+script+';({api:Campaign,story:StoryJournal})',{Arsenal:{state:{bag:{tea:1}}},location,localStorage,history,URL,URLSearchParams,document,window:{addEventListener(){}}})
  return {api,story,classes,location}
}
test('first opening clears only GO 2 progress once, then follows the winter checkpoint',()=>{
  const keys=['go2.save.auto','go2.save.manual','go2.delivery.2','go2.journal.1','go2.keep.1','go2.rescue.1','go2.started']
  const data=Object.fromEntries(keys.map(key=>[key,'old']))
  Object.assign(data,{'goat-snow-checkpoint':'old','go2.music':'off','go2-south-graphics':'3'})
  const first=boot(data)
  assert.equal(first.location.url,undefined)
  assert.equal(first.classes.has('boarding'),false)
  assert.equal(first.api.destination(),'./winter.html')
  for(const key of keys)assert.equal(data[key],undefined)
  data['go2.winter.1']='chapter:wind'
  data['go2.save.manual']='fresh'
  assert.equal(boot(data).api.destination(),'./winter.html#chapter:wind')
  assert.equal(data['go2.save.manual'],'fresh')
  assert.equal(data['goat-snow-checkpoint'],'old')
  assert.equal(data['go2.music'],'off')
  assert.equal(data['go2-south-graphics'],'3')
})
test('the first island frame ends loading and subsequent visits restore the autosave',()=>{
  const data={}
  const {classes,api}=boot(data,'#arrival')
  assert.ok(classes.has('boarding'))
  api.ready()
  assert.ok(!classes.has('boarding'))
  assert.equal(boot(data).api.destination(),'#arrival')
  data['go2.save.auto']=JSON.stringify({p:[1,2,3],state:[null,null,null]})
  const menu=boot(data)
  assert.equal(menu.location.url,undefined)
  assert.equal(menu.classes.has('boarding'),false)
  assert.equal(menu.api.destination(),'#load-auto')
})
test('selecting a mission removes the previous autosave but a reload preserves progress',()=>{
  for(let n=2;n<=6;n++){
    const data={'go2.delivery.2':JSON.stringify({done:true,next:n}),'go2.campaign.1':'island','go2.save.manual':'keep','go2.save.auto':'old'}
    const hash='#mission'+n
    const {location}=boot(data,hash,'?chapterStart=1')
    assert.equal(location.url,'/blue/go2/'+hash)
    assert.equal(data['go2.save.manual'],'keep')
    assert.equal(data['go2.save.auto'],undefined)
    assert.equal(JSON.parse(data['go2.delivery.2']).next,n)
    data['go2.delivery.2']='advanced'
    boot(data,hash)
    assert.equal(data['go2.delivery.2'],'advanced')
  }
})

test('locked links and chapter restarts leave existing saves intact',()=>{
  for(const hash of ['#mission3','#mission5','#mission6','#castle','#nests']){
    for(const search of ['','?chapterStart=1']){
      const data={'go2.campaign.1':'island','go2.delivery.2':'{"done":true,"next":2}','go2.save.auto':'old'}
      const original={...data}
      assert.equal(boot(data,hash,search).location.url,'#beach')
      assert.deepEqual(data,original)
    }
  }
})

test('manual winter checkpoint restores the saved stage and bag independently of automatic progress',()=>{
  const data={'go2.campaign.1':'winter','go2.winter.1':'chapter:river'}
  const path='/blue/go2/winter.html'
  assert.equal(boot(data,'','',path).api.saveWinter(),true)
  const manual=JSON.parse(data['go2.save.manual'])
  data['go2.winter.1']='voyage'
  boot(data,'#chapter:river','?manual='+manual.date,path)
  assert.equal(data['go2.winter.1'],'chapter:river')
  assert.equal(JSON.parse(data['go2.armory.1']).bag.tea,1)
  assert.doesNotMatch(script,/Этап игры|Перейти на этап/)
})
test('explicit stage selection starts locked chapters without touching manual saves or render quality',()=>{
 for(const id of ['mission3','mission4','mission5','mission6','castle','nests']){
  const data={'go2.campaign.1':'winter','go2.save.manual':'protected','go2.pref.resolution':'70'}
  const {api,location}=boot(data,'#'+id,'?chapterStart=select')
  assert.equal(location.url,'/blue/go2/#'+id)
  assert.equal(data['go2.save.manual'],'protected')
  assert.equal(api.resolution,.7)
  assert.equal(JSON.parse(data['go2.delivery.2']).next,Number(id.slice(7))||7)
 }
 assert.equal(boot({}).api.resolution,.9)
})
test('loading a legacy winter slot discards future island state and updates the automatic slot',()=>{
 const path='/blue/go2/winter.html'
 const data={'go2.campaign.1':'island','go2.save.manual':JSON.stringify({winter:'chapter:journal',date:114,arsenal:{bag:{tea:3}}})}
 const future=['go2.keep.1','go2.delivery.2','go2.journal.1','go2.rescue.1','go2.save.auto','go2.started']
 for(const k of future)data[k]='{"next":7,"end":true}'
 const {api}=boot(data,'#chapter:journal','?manual=114',path)
 for(const k of future)assert.equal(data[k],undefined)
 assert.equal(JSON.parse(data['go2.armory.1']).bag.tea,3)
 assert.equal(api.winterAuto().winter,'chapter:journal')
 assert.match(api.winterAuto().place,/Рация/)
 assert.ok(api.winterAuto().date>0)
 api.ready()
 assert.equal(boot(data).api.destination(),'#arrival')
 assert.equal(api.winterAuto(),undefined)
})
test('selected nests require the castle victory and stay unlocked on reload',()=>{
 for(const data of [{},{'go2.campaign.1':'island','go2.keep.1':'{"end":true}'}]){
   boot(data,'#nests','?chapterStart=select')
   assert.equal(JSON.parse(data['go2.keep.1']).end,true)
   assert.equal(boot(data,'#nests').location.url,undefined)
 }
})
test('selecting a chapter replaces a completed run including cave checkpoints',()=>{
 for(const id of ['arrival','beach','mission2','mission3','mission4','mission5','mission6','castle','nests']){
   const data={'go2.campaign.1':'island','go2.save.manual':'protected','go2.save.auto':'stale',
     'go2.keep.1':JSON.stringify({end:true,eyrie:{done:true,saved:7,dead:{king:true},checkpoint:5}}),
     'go2.delivery.2':JSON.stringify({next:7,stage:4,valves:3,freed:true})}
   boot(data,'#'+id,'?chapterStart=select')
   assert.equal(data['go2.save.manual'],'protected')
   assert.equal(data['go2.save.auto'],undefined)
   if(id==='nests')assert.deepEqual(JSON.parse(data['go2.keep.1']).eyrie,{done:false,saved:0,dead:{}})
   else assert.equal(data['go2.keep.1'],undefined)
   if(['arrival','beach'].includes(id))assert.equal(data['go2.delivery.2'],undefined)
   else assert.deepEqual(JSON.parse(data['go2.delivery.2']),{done:true,club:true,dead:31,next:Number(id.slice(7))||7,stage:-1})
 }
})
test('stage jumps carry inventory, exploration and camp loot, and back up the old position',()=>{
 const snapshot=JSON.stringify({p:[4,5,6],state:[null,null,null]})
 const carry={opened:5,med:3,outposts:[{dead:3,taken:true}]}
 const data={'go2.campaign.1':'island','go2.save.auto':snapshot,'go2.save.manual':'mine',
  'go2.journal.1':'map','go2.armory.1':'{"bag":{"tea":2}}','go2.delivery.2':JSON.stringify({...carry,stage:3,valves:3})}
 boot(data,'#mission3','?chapterStart=select')
 assert.equal(data['go2.save.previous'],snapshot)
 assert.equal(data['go2.save.manual'],'mine')
 assert.equal(data['go2.journal.1'],'map')
 assert.equal(JSON.parse(data['go2.armory.1']).bag.tea,2)
 assert.deepEqual(JSON.parse(data['go2.delivery.2']),{...carry,stage:-1,next:3,done:true,club:true,dead:31})
 boot(data,'#intro:approach','?chapterStart=new','/blue/go2/winter.html')
 assert.equal(data['go2.armory.1'],undefined)
 assert.equal(data['go2.delivery.2'],undefined)
})
test('the three expeditions start after the flock, in order, even from a completed slot',()=>{
 const ids=['rail','tide','zenith']
 for(const [chapter,id] of ids.entries()){
   const data={'go2.campaign.1':'island','go2.keep.1':'{"end":true,"eyrie":{"done":true,"line":{"complete":true}}}','go2.armory.1':'{"bag":{"tea":2}}'}
   boot(data,'#'+id,'?chapterStart=select')
   const saved=JSON.parse(data['go2.keep.1'])
   assert.ok(saved.end&&saved.eyrie.done)
   assert.equal(saved.eyrie.saved,7)
   assert.deepEqual(saved.eyrie.line,{chapter,step:0})
   assert.equal(boot(data,'#'+id).location.url,undefined)
   assert.equal(JSON.parse(data['go2.armory.1']).bag.tea,2)
   if(chapter<2)assert.equal(boot(data,'#'+ids[chapter+1]).location.hash,'#beach')
 }
})

test('difficulty is optional: legacy profiles keep story, explicit challenge preference is read',()=>{
 assert.equal(boot({}).api.challenge,'story')
 assert.equal(boot({}).api.sahurPace,.79)
 assert.equal(boot({'go2.pref.challenge':'challenge'}).api.sahurPace,1)
 assert.equal(boot({'go2.pref.challenge':'challenge'}).api.challenge,'challenge')
 assert.equal(boot({'go2.pref.challenge':'invalid'}).api.challenge,'story')
})

const note=(id)=>JSON.stringify({version:1,entries:[{id,type:'clue',title:id,text:id,at:0}]})
test('restoring a winter manual slot reloads the narrative journal before the next radio message',()=>{
 const before=note('future-ending'),earlier=note('found-radio'),data={'go2.campaign.1':'island','go2.storyjournal.1':before,
  'go2.save.manual':JSON.stringify({winter:'chapter:journal',date:114,storyJournal:earlier})}
 const {story}=boot(data,'#chapter:journal','?manual=114','/blue/go2/winter.html')
 assert.deepEqual(Array.from(story.entries,e=>e.id),['found-radio']);story.recordRadio('Черемша','Приём.')
 assert.deepEqual(JSON.parse(data['go2.storyjournal.1']).entries.filter(e=>e.type==='clue').map(e=>e.id),['found-radio'])
})
test('a fresh game and an explicit chapter replay do not resurrect completed objectives or spoilers',()=>{
 for(const [hash,search,path] of [['#intro:approach','?chapterStart=new','/blue/go2/winter.html'],['#mission3','?chapterStart=select','/blue/go2/']]){
  const data={'go2.campaign.1':'island','go2.storyjournal.1':note('end-spoiler')}
  const {story}=boot(data,hash,search,path)
  assert.deepEqual(Array.from(story.entries),[]);story.task({id:'goal',title:'Цель',text:'Ищи рацию.'})
  assert.deepEqual(JSON.parse(data['go2.storyjournal.1']).entries.map(e=>e.id),['goal'])
 }
})
