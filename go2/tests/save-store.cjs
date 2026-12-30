const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const fs=require('node:fs');
const S=require('../save-store.js');
const originalCampaign=fs.readFileSync(__dirname+'/../campaign.js','utf8');
const validSlot={p:[1080,1.2846409654,2549.239524],state:['0','{"done":false,"med":0}','{"tiles":[1],"loot":{}}'],kit:{hp:3,slot:0,reload:0},place:'Южный пляж',yaw:0,arsenal:{bag:{berry:3},clips:[0,0,0,0]},date:100};
function memory(initial={}){const data=new Map(Object.entries(initial));let fail=null;return {data,getItem:k=>data.get(k)??null,setItem(k,v){if(fail?.(k,v))throw Object.assign(Error('quota'),{name:'QuotaExceededError'});data.set(k,String(v));},removeItem:k=>data.delete(k),fail(fn){fail=fn}};}
const rawCore=(raw,owner)=>S.makeCore(raw,{owner,now:()=>1000});
function values(raw,mode='campaign'){return JSON.parse(raw.getItem(S.KEY)).branches[mode];}
test('valid legacy inventory and old slots migrate without overwriting original bytes or unrelated BLUE keys',()=>{
 const old=JSON.stringify(validSlot),raw=memory({'go2.save.auto':old,'go2.armory.1':'{"bag":{"berry":3},"clips":[0,0,0,0]}','other-app-key':'secret'});
 const a=rawCore(raw,'a');assert.ok(a.status.canWrite);assert.equal(a.get('campaign','go2.save.auto'),old);assert.equal(raw.getItem('go2.save.auto'),old);assert.equal(raw.getItem('other-app-key'),'secret');
 assert.ok(S.validateSlot(JSON.parse(values(raw)['go2.save.auto'])));assert.equal(JSON.parse(raw.getItem(S.KEY)).version,2);a.close();
});
test('malformed slots and nested state are rejected, but valid manual survives migration',()=>{
 const bad=JSON.stringify({...validSlot,state:'abc'}),manual=JSON.stringify(validSlot),raw=memory({'go2.save.auto':bad,'go2.save.manual':manual});
 const a=rawCore(raw,'a');assert.equal(a.get('campaign','go2.save.auto'),null);assert.equal(raw.getItem('go2.save.auto'),bad);assert.equal(a.get('campaign','go2.save.manual'),manual);
 for(const v of [{...validSlot,p:[1,Infinity,3]},{...validSlot,state:['0','bad','{}']},{...validSlot,keepData:{flags:null}},{...validSlot,state:['0','{"outposts":"bad"}','{}']}, {...validSlot,kit:{hp:0}}, {...validSlot,state:[null,null,'{"tiles":"abc"}']}])assert.equal(S.validateSlot(v),false);
 assert.equal(S.validateSlot({winter:'chapter:journal',date:114,arsenal:{bag:{tea:3}}}),true);a.close();
});
test('two tabs cannot replace the other tab inventory; second can export its volatile branch, no stale takeover',()=>{
 const raw=memory();const a=rawCore(raw,'a'),b=rawCore(raw,'b');assert.equal(b.status.state,'readonly');
 a.set('campaign','go2.armory.1','{"bag":{"berry":3},"clips":[0,0,0,0]}',a.epoch);
 assert.throws(()=>b.set('campaign','go2.armory.1','{"bag":{"apple":1},"clips":[0,0,0,0]}',b.epoch));
 assert.equal(JSON.parse(values(raw)['go2.armory.1']).bag.berry,3);assert.equal(b.retry().ok,false);assert.equal(JSON.parse(JSON.parse(b.exportSave()).branches.campaign['go2.armory.1']).bag.apple,1);
 a.close();const c=rawCore(raw,'c');assert.equal(c.status.state,'ok');assert.equal(c.get('campaign','go2.armory.1'),values(raw)['go2.armory.1']);b.close();c.close();
});
test('quota at atomic commit keeps old complete slot, mode and quest, ordinary write retains draft for retry',()=>{
 const raw=memory({'go2.save.auto':JSON.stringify(validSlot),'go2.delivery.2':'{"done":true,"med":2}'}),a=rawCore(raw,'a');const old=raw.getItem(S.KEY);
 raw.fail(k=>k===S.KEY);assert.throws(()=>a.transaction(()=>{a.remove('campaign','go2.save.auto',a.epoch);a.set('campaign','go2.delivery.2','{"done":false,"med":0}',a.epoch);a.select('replay');}));
 assert.equal(raw.getItem(S.KEY),old);assert.equal(a.get('campaign','go2.save.auto'),JSON.stringify(validSlot));assert.equal(a.activeMode,'campaign');
 assert.throws(()=>a.set('campaign','go2.rescue.1','2',a.epoch));assert.equal(a.status.state,'error');assert.equal(a.get('campaign','go2.rescue.1'),'2');assert.equal(raw.getItem(S.KEY),old);
 raw.fail(null);assert.equal(a.retry().ok,true);assert.equal(values(raw)['go2.rescue.1'],'2');a.close();
});
test('replay and creative branches are independent; departing old page writes only old branch; import fences old documents',()=>{
 const raw=memory({'go2.save.auto':JSON.stringify(validSlot),'go2.armory.1':'{"bag":{"berry":3},"clips":[0,0,0,0]}'}),a=rawCore(raw,'a');
 a.select('replay');a.set('replay','go2.armory.1','{"bag":{"berry":12},"clips":[0,0,0,0]}',a.epoch);a.select('creative');a.set('creative','go2.armory.1','{"bag":{"apple":4},"clips":[0,0,0,0]}',a.epoch);a.select('campaign');
 const oldToken=a.epoch;assert.equal(JSON.parse(values(raw)['go2.armory.1']).bag.berry,3);assert.equal(JSON.parse(values(raw,'replay')['go2.armory.1']).bag.berry,12);assert.equal(JSON.parse(values(raw,'creative')['go2.armory.1']).bag.apple,4);
 const good=a.exportSave();assert.equal(a.importSave('{"evil":true}').ok,false);assert.equal(a.importSave(good).ok,true);assert.throws(()=>a.set('campaign','go2.rescue.1','3',oldToken));assert.equal(values(raw)['go2.rescue.1'],undefined);a.close();
});
test('Web Locks keeps parser writes volatile until granted, competing lock never commits',async()=>{
 let held=false;const locks={request(_n,_o,callback){return Promise.resolve().then(()=>{if(held)return callback(null);held=true;return Promise.resolve(callback({name:'go2'})).finally(()=>{held=false;});});}};
 const raw=memory(),a=S.makeCore(raw,{owner:'a',now:()=>1000,locks});assert.equal(a.status.state,'loading');a.set('campaign','go2.rescue.1','4',a.epoch);assert.equal(raw.getItem(S.KEY),null);await new Promise(r=>setImmediate(r));assert.equal(a.status.state,'ok');assert.equal(values(raw)['go2.rescue.1'],'4');
 const b=S.makeCore(raw,{owner:'b',now:()=>1000,locks});b.set('campaign','go2.rescue.1','5',b.epoch);await new Promise(r=>setImmediate(r));assert.equal(b.status.state,'readonly');assert.equal(values(raw)['go2.rescue.1'],'4');a.close();b.close();await new Promise(r=>setImmediate(r));
});
test('corrupt primary uses previous verified backup and quarantines original corrupt bytes',()=>{
 const raw=memory(),a=rawCore(raw,'a');a.set('campaign','go2.rescue.1','1',a.epoch);a.set('campaign','go2.rescue.1','2',a.epoch);a.close();raw.setItem(S.KEY,'truncated{');const b=rawCore(raw,'b');assert.equal(b.get('campaign','go2.rescue.1'),'1');assert.equal(raw.getItem('go2.save.damaged.v2'),'truncated{');b.close();
});
function campaign(core,hash,search='',pathname='/blue/go2/',session=memory()){
 let mode=core.activeMode;const epoch=core.epoch;
 const ls={getItem:k=>core.get(mode,k),setItem:(k,v)=>core.set(mode,k,v,epoch),removeItem:k=>core.remove(mode,k,epoch)};
 const facade={validateSlot:S.validateSlot,get mode(){return mode;},get canWrite(){return core.status.canWrite;},transaction(fn,o){const before=mode;try{return core.transaction(fn,o)}catch(e){mode=before;throw e;}},enterMode(next,{activate=false}={}){core.select(next,{allowVolatile:activate});if(activate)mode=next;return {ok:true};}};
 const location=new URL(pathname+search+hash,'https://blue.test/');const nav=url=>location.href=new URL(url,location.href).href;location.replace=nav;
 const api=vm.runInNewContext(originalCampaign+';Campaign',{location,localStorage:ls,sessionStorage:session,history:{replaceState:(_s,_t,url)=>nav(url)},URL,URLSearchParams,document:{documentElement:{classList:{add(){},remove(){}}}},window:{addEventListener(){}},console,Go2Storage:facade,Arsenal:{state:{bag:{}}}});return {location,api};
}
test('actual Campaign chapter selection uses isolated replay, canonical save untouched, beacon direct lock and explicit replay',()=>{
 const raw=memory({'go2.campaign.1':'island','go2.save.auto':JSON.stringify(validSlot),'go2.armory.1':'{"bag":{"berry":3},"clips":[0,0,0,0]}','go2.delivery.2':'{"done":true,"next":7}'}),a=rawCore(raw,'a');const before=JSON.stringify(values(raw));
 const locked=campaign(a,'#beacon');assert.equal(locked.location.hash,'#load-auto');assert.equal(JSON.stringify(values(raw)),before);
 const stage=campaign(a,'#beacon','?chapterStart=select');assert.equal(stage.location.hash,'#beacon');assert.equal(a.activeMode,'replay');assert.equal(JSON.stringify(values(raw)),before);assert.equal(JSON.parse(values(raw,'replay')['go2.keep.1']).eyrie.line.complete,true);assert.equal(JSON.parse(values(raw,'replay')['go2.keep.1']).ending.step,0);
 a.select('campaign');assert.equal(a.get('campaign','go2.save.auto'),JSON.stringify(validSlot));a.close();
});

test('direct new-game URL cannot reset canonical saves; confirmed one-time token permits the explicit restart only once',()=>{
 const raw=memory({'go2.campaign.1':'island','go2.save.auto':JSON.stringify(validSlot),'go2.save.manual':JSON.stringify(validSlot),'go2.delivery.2':'{"done":true,"next":5}'}),a=rawCore(raw,'a'),session=memory();const before=JSON.stringify(values(raw));
 const direct=campaign(a,'#intro:approach','?chapterStart=new','/blue/go2/winter.html',session);assert.equal(direct.location.pathname,'/blue/go2/');assert.equal(direct.location.hash,'#load-auto');assert.equal(JSON.stringify(values(raw)),before);
 const issued=campaign(a,'','','/blue/go2/',session).api.newGameRoute();const url=new URL(issued,'https://blue.test');assert.ok(url.searchParams.get('go2.newToken'));
 const launch=campaign(a,url.hash,url.search,'/blue/go2/winter.html',session);assert.equal(launch.location.hash,'#intro:approach');assert.equal(a.get('campaign','go2.save.auto'),null);assert.equal(a.get('campaign','go2.campaign.1'),'winter');assert.equal(a.get('campaign','go2.save.manual'),JSON.stringify(validSlot));
 a.set('campaign','go2.winter.1','chapter:journal',a.epoch);const repeat=campaign(a,url.hash,url.search,'/blue/go2/winter.html',session);assert.equal(repeat.location.hash,'#chapter:journal');assert.equal(a.get('campaign','go2.winter.1'),'chapter:journal');a.close();
});
