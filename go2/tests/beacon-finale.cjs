const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),T=require('three');
const src=fs.readFileSync(__dirname+'/../beacon-finale.js','utf8'),nil=()=>{};
function make(saved={end:true,eyrie:{done:true,saved:7,line:{chapter:2,step:6,complete:true}}},{peace=false,cover=false}={}){
 const p=new T.Vector3(),scene=new T.Scene(),nodes={},dialogs=[],rewards=[],journal=[],log=[];let checkpoint=null,persisted,hurts=0;
 function Node(tag){this.tag=tag;this.hidden=true;this.children=[];this.style={};this.textContent='';}
 Node.prototype.append=function(...v){this.children.push(...v)};Node.prototype.querySelector=function(q){return nodes[q]??=new Node(q)};Node.prototype.remove=nil;Node.prototype.focus=nil;Node.prototype.showModal=function(){this.open=true;dialogs.push(this)};Node.prototype.close=function(){this.open=false;this.onclose?.()};
 Node.prototype.getContext=()=>({fillRect:nil,fillText:nil});
 const env=vm.createContext({document:{createElement:tag=>new Node(tag),getElementById:()=>new Node(),body:new Node('body')},StoryJournal:{record:o=>journal.push(o),task:o=>log.push(o),complete:nil}});
 vm.runInContext(fs.readFileSync(__dirname+'/../skebob.js','utf8')+';'+src,env);
 const plan=vm.runInContext('BeaconFinale',env),castle={data:saved,persist(){persisted=JSON.stringify(saved)}};
 const api={beacon:{x:1200,z:1800},floor:(x,z)=>26+.5*Math.sin(x*.17+z*.13),guard:()=>({root:new T.Group(),pose:nil}),fixed:()=>true,dodge:()=>false,peace:()=>peace,cover:()=>cover,play:nil,paused:()=>false,stop:nil,travel:v=>p.copy(v),checkpoint:v=>{checkpoint=v.clone()},change:nil,hurt:()=>hurts++,music:nil,coin:()=>rewards.push('coin'),heal:()=>rewards.push('heal'),supply:x=>rewards.push(x),save:nil,film(title,lines,frame,finish){assert.equal(title,saved.ending.complete?'КОРДА  ·  СВОБОДНЫЙ ФАРВАТЕР':({1:'ГОРОД ПОД МАЯКОМ',6:'СЕРДЦЕ МАЯКА',8:'ПОСЛЕДНИЙ СВЕТ'})[saved.ending.step]);const cam=new T.PerspectiveCamera();frame(cam,4,(a,b)=>Math.max(0,Math.min(1,(4-a)/(b-a))));assert(cam.position.toArray().every(Number.isFinite));finish?.()}};
 const art=(draw,name)=>{const check=(...args)=>assert.ok(args.flat(Infinity).every(Number.isFinite),name+' NaN');draw({box:check,bud:check,rod:check,pole:check,cone:check,tri:check});return new T.Group()};
 const b=env.createBeaconFinale(T,scene,art,castle,api),at=q=>{p.set(api.beacon.x+q[0],b.geometryFloor,api.beacon.z+20+q[1]);b.tick(p,.05,true)},tick=()=>b.tick(p,.05,true),act=()=>{assert.equal(nodes['.act'].hidden,false,nodes.small?.textContent);nodes['.act'].onclick();tick()},finishDialog=()=>{let d=dialogs.at(-1),button=d.children.at(-1);for(let i=0;d.open&&i<20;i++)button.onclick();assert.equal(d.open,false)};
 return {p,b,scene,nodes,plan,api,saved,rewards,journal,log,get checkpoint(){return checkpoint},get persisted(){return persisted},get hurts(){return hurts},at,tick,act,finishDialog};
}
const plans=vm.runInNewContext(src+';BeaconFinale');
test('all mechanisms and archives are connected; the true core is sealed until authorization',()=>{
 const grid=plans.layout(),start=plans.key(...plans.sites.entry),locked=plans.path(grid,start,true),full=plans.path(grid,start,false);
 for(const a of [plans.sites.archive,plans.sites.sluice,plans.sites.guard,...plans.sites.switches,...plans.sites.records])assert.ok(locked[plans.key(...a)]>=0);
 for(const a of [plans.sites.core,...plans.sites.pylons]){assert.equal(locked[plans.key(...a)],-1);assert.ok(full[plans.key(...a)]>=0)}
 assert.ok(grid.reduce((n,x)=>n+x,0)>850);
 for(let k=0;k<grid.length;k++)if(grid[k])assert.ok(full[k]>=0,'all cell paths back to the lift');
});
test('every switch combination preserving the power invariant is solvable; bad saves are sanitized',()=>{
 for(let a=0;a<3;a++)for(let b=0;b<3;b++)for(let c=0;c<3;c++)if((a+b+c)%3===0){let s=[a,b,c];for(const m of plans.solution(s))s=plans.rotate(s,m);assert.deepEqual(Array.from(s),[0,0,0]);}
 const s=plans.normalize({step:99,gears:[0,0,1],records:14,pylons:9,dead:15,anchor:[NaN,0]});assert.equal(s.step,0);assert.deepEqual(Array.from(s.gears),[1,2,0]);assert.equal(s.records,6);assert.equal(s.pylons,1);assert.equal(s.dead,7);assert.equal(s.anchor,null);
});
test('no final entrance before the earlier main story, and legacy Zenith completion now exposes lighthouse',()=>{
 const a=make({end:true,eyrie:{done:true,line:{chapter:1,step:0}}});assert.equal(a.b.destination,null);assert.equal(a.b.enter(),false);
 const m=make();assert.ok(m.b.destination);assert.match(m.b.followup,/Финал/);assert.ok(m.b.geometryFloor+6.6<m.b.roof-3);
});
test('actual state-machine walkthrough: lighthouse, power puzzle, tide, fighting, three clues, active wave, finale and free exploration',()=>{
 const m=make(),{b,p,plan,nodes,saved}=m;
 p.copy(b.destination);m.tick();assert.match(nodes['.act'].textContent,/пластину/);m.act();m.finishDialog();assert.ok(b.inside);assert.equal(saved.ending.step,1);
 m.at(plan.sites.archive);m.act();m.finishDialog();assert.equal(saved.ending.step,2);
 for(const i of plan.solution(saved.ending.gears)){m.at(plan.sites.switches[i]);m.act()}
 assert.equal(saved.ending.step,3);
 m.at(plan.sites.sluice);for(let i=0;i<200&&nodes['.act'].hidden;i++)m.tick();m.act();assert.equal(saved.ending.step,4);
 m.at(plan.sites.guard);assert.equal(b.targets.length,3);assert.ok(nodes['.act'].hidden);
 for(const g of b.targets){g.hp=0;b.struck(g)}m.tick();m.act();assert.equal(saved.ending.step,5);
 for(const i of [1,2,0]){m.at(plan.sites.records[i]);m.act()}
 assert.equal(saved.ending.records,7);assert.equal(saved.ending.step,6);assert.equal(m.journal.filter(x=>x.type==='clue').length,4);
 for(const [phase,i] of [2,0,1].entries()){
   m.at(plan.sites.pylons[i])
   assert.equal(b.targets.length,phase===2?3:2)
   assert.ok(nodes['.act'].hidden)
   for(const g of b.targets){g.hp=0;b.struck(g)}
   m.tick();m.act()
 }
 assert.equal(saved.ending.siege,127)
 assert.equal(saved.ending.pylons,7);assert.equal(saved.ending.step,7);
 m.at(plan.sites.core);m.act();assert.equal(saved.ending.step,8);
 m.at(plan.sites.entry);m.act();assert.ok(saved.ending.complete&&saved.ending.rewarded);assert.equal(b.destination,null);assert.equal(b.followup,null);assert.equal(b.inside,false);m.finishDialog();
 assert.equal(m.rewards.filter(x=>x==='coin').length,12);assert.equal(m.rewards.filter(x=>x==='heal').length,1);
 b.enter();assert.ok(b.inside);m.at(plan.sites.entry);m.act();assert.equal(m.rewards.filter(x=>x==='coin').length,12);assert.equal(b.inside,false);
});
test('partial puzzle, archive and encounter restore from persisted checkpoint; smoke alternative is possible',()=>{
 const m=make({end:true,eyrie:{done:true,saved:7,line:{complete:true}},ending:{step:4,gears:[0,0,0],dead:1,records:0,anchor:[17,9]}},{cover:true});
 m.b.enter(true,new T.Vector3(1217,m.b.geometryFloor,1829));m.at(m.plan.sites.guard);assert.equal(m.b.targets.length,2);m.act();assert.equal(m.saved.ending.step,5);
 m.at(m.plan.sites.records[2]);m.act();assert.equal(m.saved.ending.records,4);const after=make(JSON.parse(m.persisted));after.b.enter(true);after.b.revive();assert.deepEqual(after.p.toArray(),[1200,after.b.geometryFloor,1837]);assert.equal(after.saved.ending.records,4);assert.equal(after.saved.ending.step,5);
});

test('native wave threatens standing hero, but a timely dodge protects him',()=>{
 const base={end:true,eyrie:{done:true,line:{complete:true}},ending:{step:6,pylons:0,records:7,anchor:[0,27]}};
 for(const dodge of [false,true]){
   const m=make(JSON.parse(JSON.stringify(base)));m.api.dodge=()=>dodge;m.b.enter();m.at([0,41]);
   for(let i=0;i<80;i++)m.tick();assert.equal(m.hurts>0,!dodge);
 }
});

test('seven indoor lamps illuminate the playable floor without adding per-enemy lights',()=>{
 const m=make();m.b.enter();const lights=m.b.stage.children.filter(x=>x.isPointLight);
 assert.equal(lights.length,7);assert.equal(m.b.stage.userData.hazeSources.length,3);
 for(const lamp of lights){assert.ok(lamp.intensity>=16&&lamp.intensity<=30);assert.ok(lamp.position.y-m.b.geometryFloor>=2.6);assert.equal(lamp.distance,17)}
});

test('core guard losses survive a reload and peace mode never requires a kill',()=>{
 const base={end:true,eyrie:{done:true,line:{complete:true}},ending:{step:6,pylons:1,records:7}}
 const m=make(base);m.b.enter();m.at(m.plan.sites.core)
 const g=m.b.targets[0];g.hp=0;m.b.struck(g)
 const after=make(JSON.parse(m.persisted));after.b.enter(true);after.at(after.plan.sites.core)
 assert.equal(after.b.targets.length,3)
 const calm=make(base,{peace:true});calm.b.enter()
 for(const i of [1,2]){calm.at(calm.plan.sites.pylons[i]);calm.act()}
 assert.equal(base.ending.step,7)
})


test('the first visit and a later re-entry show actionable, stage-specific journal and radio directions',()=>{
 const m=make();m.b.enter()
 assert.match(m.log.at(-1).text,/смотрител/i)
 assert.notEqual(m.log.at(-1).text,m.log.at(-1).title)
 const n=make({end:true,eyrie:{done:true,line:{complete:true}},ending:{step:5,records:1,anchor:[0,17]}})
 n.b.enter();n.tick()
 assert.match(n.log.at(-1).text,/запис|улики/i);assert.notEqual(n.log.at(-1).title,n.log.at(-1).text)
 assert.doesNotMatch(n.nodes.small.textContent,/Найди смотрителя/)
})
test('the archive puzzle map pin and hint agree even when a nearer unaligned lever is a detour',()=>{
 const m=make({end:true,eyrie:{done:true,line:{complete:true}},ending:{step:2,gears:[0,2,1]}})
 m.b.enter();const i=m.plan.solution([0,2,1])[0],other=(i+1)%3
 m.at(m.plan.sites.switches[other]);const actual=m.b.signal().target
 assert.deepEqual([actual.x-m.api.beacon.x,actual.z-m.api.beacon.z-20],Array.from(m.plan.sites.switches[i]))
 assert.match(m.nodes['.act'].textContent,new RegExp('рукоять '+(other+1)))
})
test('the collapsing ceiling locks its mark, then stops permanently after the final film',()=>{
 const m=make({end:true,eyrie:{done:true,line:{complete:true}},ending:{step:8,anchor:[0,38]}})
 let films=0
 m.api.curtain=(mouth,done)=>{
   films++
   assert.equal(m.b.inside,false)
   assert.ok(JSON.parse(m.persisted).ending.complete)
   assert.ok(m.checkpoint.distanceTo(mouth)<2)
   done()
 }
 m.b.enter(true)
 m.at([0,38]);m.at([0,34])
 for(let i=0;i<32;i++)m.tick()
 assert.equal(m.hurts,0)
 for(let i=0;i<50;i++)m.tick()
 assert.equal(m.hurts,1)
 m.at(m.plan.sites.entry);m.act()
 assert.equal(films,1)
 m.b.enter();m.at([0,38])
 for(let i=0;i<110;i++)m.tick()
 assert.equal(m.hurts,1)
 m.at(m.plan.sites.entry);m.act()
 assert.equal(films,1)
})
test('top camera keeps Knopik centred below sea level after entry and restore',()=>{
 const html=fs.readFileSync(__dirname+'/../index.html','utf8')
 const cameraCode=html.slice(html.indexOf('  var { PI: Zl, sin: ws'),html.indexOf('  function RM(i = !1)'))
 const resize=html.slice(html.indexOf('  function kg(i, t, e)'),html.indexOf('  function Uy(i, t)'))
 const camera=vm.runInNewContext(resize+cameraCode+';rV',{bi:T.OrthographicCamera,sn:T.PerspectiveCamera,Z:T.Vector3,
   keep:{inside:true},eyrie:{inside:true},CapeExplore:{underground:()=>false},topFrame:{update:nil},_g:()=>1})
 for(const [x,y,z] of [[1119,-14,1757],[1104,-20,1774]]){
   const view=camera({ground:()=>7,seabed:()=>5}),p=new T.Vector3(x,y,z)
   view.resize(844,390);view.fixedMode(true);view.reset(p);view.setTopSpan(7)
   for(let i=0;i<180;i++){
     const cam=view.frame(p,1/60,null,[],y)
     const centre=p.clone().add(new T.Vector3(0,1.04,0)).project(cam)
     assert(Math.abs(centre.y)<.01&&Math.abs(centre.x)<.01&&Math.abs(centre.z)<1)
   }
 }
})
