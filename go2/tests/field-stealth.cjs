const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),T=require('three');
const code=fs.readFileSync(__dirname+'/../field-stealth.js','utf8');const boot=()=>vm.runInNewContext(code+';FieldStealth');
function actor(x=0,z=0){return {hp:3,p:new T.Vector3(x,0,z),root:{rotation:{y:0}},role:'scout',camp:{id:'test',alert:false,data:{cycle:0}},bit:1}}
test('native sight cone, cover, night, footsteps and rear quiet strike use one contract',()=>{
 const S=boot(),g=actor(),front=new T.Vector3(0,0,5),back=new T.Vector3(0,0,-1.2);
 assert.equal(S.perceive(g,front,{visible:(a,b)=>a.y===g.p.y&&b.y===front.y}).visible,true);
 assert.equal(S.perceive(g,front,{visible:()=>false}).visible,false);
 assert.equal(S.perceive(g,new T.Vector3(0,0,10),{night:true}).visible,false);
 assert.equal(S.perceive(g,new T.Vector3(0,0,19),{night:false}).visible,true);
 assert.equal(S.perceive(g,new T.Vector3(0,0,10),{crouch:true}).visible,false);
 assert.equal(S.perceive(g,back,{crouch:true,visible:true}).detected,false);
 assert.equal(S.perceive(g,back,{crouch:false,visible:true}).detected,true);
 assert.equal(S.perceive(g,new T.Vector3(0,0,-.3),{crouch:true,visible:true}).detected,true);
 assert.equal(S.silentStrike(g,back,0),true);assert.equal(S.silentStrike(g,new T.Vector3(0,0,1),0),false);
 assert.equal(S.silentStrike(g,back,1),false);
 S.noise(back,3,'shot');assert.equal(S.perceive(g,back,{visible:false}).audible,true);assert.equal(S.silentStrike(g,back,0),false);
 S.setCrouch(true);assert.equal(S.movementScale(),.54);g.camp.alert=true;assert.equal(S.silentStrike(g,back,2),false);
});
test('world body remains real mesh, E drags and throws it, landing noise and save/clear hook survive',()=>{
 const S=boot(),enemy=actor(),parent=new T.Group(),body=new T.Group();body.position.set(0,.42,-1);parent.add(body);
 const notes=[],records={};S.configure({floor:()=>0,trace:()=>1,noise:(p,r,kind)=>notes.push(kind),saveBody:r=>records[r.id]=r,clearBodies:camp=>{for(const [id,row] of Object.entries(records))if(row.campId===camp)delete records[id]}});
 const b=S.onDeath(enemy,{body,room:false,age:3.1,bed:0});assert.equal(b.body,body);assert.equal(records[b.id].campId,'test');
 let player=new T.Vector3(0,0,0);S.update(player,.02,{active:true});assert.equal(S.available(player),b);assert.ok(S.interact(player));assert.equal(S.isCarrying(),true);
 for(let i=0;i<60;i++){player.z+=.02;S.update(player,1/60,{active:true,yaw:0,floor:()=>0,trace:()=>1})}
 assert.ok(body.position.z>-.95);assert.equal(S.movementScale(),.55);assert.ok(S.interact(player,0));assert.equal(S.isCarrying(),false);
 for(let i=0;i<60;i++)S.update(player,1/60,{active:true,yaw:0,floor:()=>0,trace:()=>1});
 assert.ok(body.position.z>1);assert.equal(b.flight,null);assert.ok(notes.includes('body'));assert.equal(records[b.id].p[2],body.position.z);
 S.clearCamp('test');assert.equal(body.parent,null);assert.equal(S.bodies.length,0);assert.equal(Object.keys(records).length,0);
});
test('drag stops at an actual world trace and releases before teleport, corpses require witnessed LOS',()=>{
 const S=boot(),g=actor(),parent=new T.Group(),body=new T.Group();body.position.set(0,.42,1.2);parent.add(body);
 const b=S.onDeath(g,{body,room:false,age:3.1,bed:0});const p=new T.Vector3(0,0,0);
 S.update(p,.02,{active:true});assert.equal(S.corpseSight(g,{visible:false}),null);assert.equal(S.corpseSight(g,{visible:true}),b);
 assert.ok(S.interact(p));const before=body.position.clone();S.update(new T.Vector3(0,0,-1),.1,{active:true,trace:()=>0,floor:()=>0});assert.ok(before.distanceTo(body.position)<1e-6);
 S.update(new T.Vector3(0,0,-30),.1,{active:true,room:'b1',trace:()=>1});assert.equal(S.isCarrying(),false);assert.equal(S.corpseSight(g,{visible:true}),null);
});

test('standalone camp classic script can discover the actual stealth API on globalThis',()=>{
 const context=vm.createContext({});vm.runInContext(code,context);assert.equal(typeof context.FieldStealth.perceive,'function');assert.equal(typeof context.FieldStealth.clearCamp,'function');
});
test('a body behind a solid wall cannot be picked up through it',()=>{
 const S=boot(),g=actor(),parent=new T.Group(),body=new T.Group();body.position.set(0,.42,1.2);parent.add(body);
 let blocked=true;S.configure({trace:(a,b)=>blocked?.4:1});
 const b=S.onDeath(g,{body,room:false,age:3.1,bed:0}),p=new T.Vector3(0,0,0);
 S.update(p,.02,{active:true});assert.equal(S.available(p),null);assert.equal(S.interact(p),false);
 blocked=false;assert.equal(S.available(p),b);assert.ok(S.interact(p));
});
test('a wall blocks a rear takedown and muffles footsteps, but a gunshot still carries',()=>{
 const s=boot(),g=actor(),p=new T.Vector3(0,0,-1.2)
 s.configure({trace:()=>.45})
 assert.equal(s.silentStrike(g,p,2),false)
 s.noise(p,2.6,'step')
 assert.equal(s.perceive(g,p,{visible:()=>false}).audible,false)
 s.noise(p,10,'shot')
 assert.equal(s.perceive(g,p,{visible:()=>false}).audible,true)
 s.update(p,.05,{room:'new',active:true})
 assert.equal(s.perceive(g,p,{visible:()=>false}).audible,false)
})
test('a pause freezes the drag and ignores input until gameplay resumes',()=>{
 const s=boot(),g=actor(),parent=new T.Group(),body=new T.Group();body.position.set(0,.42,1);parent.add(body);
 const p=new T.Vector3();s.onDeath(g,{body,room:false,age:4,bed:0});s.update(p,.02,{active:true});assert.ok(s.interact(p));
 s.update(p,.02,{paused:true});assert.ok(s.isCarrying());assert.equal(s.interact(p),false);
 s.update(p,.02,{active:true});assert.ok(s.interact(p));assert.equal(s.isCarrying(),false);
});
test('cold saves restore closest bodies in a bounded batch, not a full scan every frame',()=>{
 const s=boot(),p=new T.Vector3(),rows={},calls=[];let scans=0;
 for(let i=119;i>=0;i--)rows['b'+i]={id:'b'+i,room:false,role:'guard',p:[i/2,0,0]};
 s.configure({readBodies(){scans++;return rows},restoreBody(r){calls.push(r.id);const body=new T.Group();body.position.fromArray(r.p);new T.Group().add(body);s.onDeath(actor(),{body,age:4,room:false,bed:0},r)}});
 s.update(p,.01,{active:true});assert.deepEqual(calls,['b0','b1','b2','b3']);for(let i=0;i<2000;i++)s.update(p,.01,{active:true});
 assert.equal(calls.length,64);assert.ok(scans<65);
});
test('hearing a dropped body locates the actual sound, not the invisible player',()=>{
 const s=boot(),g=actor(),player=new T.Vector3(10,0,-10),impact=new T.Vector3(-3,0,-1);
 s.noise(impact,5,'body');assert.equal(s.perceive(g,player,{visible:()=>false}).audible,false);
 const q=s.perceive(g,player,{visible:()=>true});assert.equal(q.audible,true);assert.equal(q.visible,false);assert.equal(q.point.x,impact.x);
});
test('a large outpost captain has a narrow silent route; bosses and alerted guards do not',()=>{
 const s=boot(),g=actor(),p=new T.Vector3(0,0,-1.1);g.role='captain';assert.equal(s.silentStrike(g,p,0),false);
 s.setCrouch(true);for(const w of [0,2])assert.equal(s.silentStrike(g,p,w),true);
 assert.equal(s.silentStrike(g,new T.Vector3(1,0,-.5),2),false);g.suspicion=.6;assert.equal(s.silentStrike(g,p,2),false);
 g.suspicion=0;g.king=true;assert.equal(s.silentStrike(g,p,2),false);
});

test('E frees an adjacent prisoner before picking up a body; a held body can always be dropped',()=>{
 const html=fs.readFileSync(__dirname+'/../index.html','utf8'),fn=html.match(/function keyboardCarryAllowed\(\)\{[^}]+\}/)?.[0];
 assert.ok(fn);assert.ok(html.includes('e.code==="KeyE"&&keyboardCarryAllowed()&&carryAct()'));
 const probe=(body,panel,action,holding)=>vm.runInNewContext(fn+';keyboardCarryAllowed()',{carryButton:{hidden:!body},rescueAction:{hidden:!action,parentElement:{hidden:!panel}},FieldStealth:{isCarrying:()=>holding}});
 assert.equal(probe(true,true,true,false),false);assert.equal(probe(true,true,true,true),true);
 assert.equal(probe(true,true,false,false),true);assert.equal(probe(true,false,true,false),true);
 assert.equal(probe(false,true,true,true),false);
});
