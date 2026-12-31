const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const M=vm.runInNewContext(fs.readFileSync(__dirname+'/../world-nav.js','utf8')+';WorldNav');
test('raw pins outside the finite world or in deep ocean are rejected; wet edge snaps only locally',()=>{
 const nav=M.create({bounds:[10,90,10,90],paths:[],sample:(x,z)=>({y:1,depth:x>50?2:0})});
 assert.equal(nav.resolve([4,8]),null);assert.equal(nav.resolve([80,70]),null);
 const q=nav.resolve([52,40]);assert.ok(q&&q.x<=50&&Math.abs(q.z-40)<8);
});
test('route follows genuine bridge bends rather than straight across bare water',()=>{
 const nav=M.create({bounds:[0,100,0,100],paths:[[[10,50],[10,14],[90,14],[90,50]]],
   sample:(x,z)=>({y:1,depth:x>40&&x<60&&Math.abs(z-14)>1.9?4:0})});
 const a={x:10,z:50,layer:'upper'},b={x:90,z:50,layer:'upper'};
 assert.equal(nav.clear(a,b),false);
 const p=nav.pathBetween(a,b);assert.ok(p&&p.length>3);
 for(let i=1;i<p.length;i++)assert.equal(nav.clear(p[i-1],p[i]),true);
 assert.ok(p.some(q=>q.x>40&&q.x<60&&Math.abs(q.z-14)<2));
 assert.ok(nav.stats().nodes>20);
});
test('upper and lower paths only connect at true cave portals, with real height',()=>{
 const nav=M.create({bounds:[0,90,0,90],paths:[
  {points:[[5,20],[20,20],[45,20]],layer:'upper',fine:true},
  {points:[[20,20],[45,20]],layer:'lower',fine:true}],
  sample:(x,z,layer)=>({y:layer==='lower'&&x>22?-(Math.min(3,(x-22)*.35)):0,depth:0,
    portal:Math.abs(x-20)<2,walkable:layer==='upper'||x>=18&&z===20})});
 const a={x:5,z:20,layer:'upper'},b={x:45,z:20,layer:'lower'};
 const p=nav.pathBetween(a,b);assert.ok(p&&p.some(q=>q.layer==='upper')&&p.some(q=>q.layer==='lower'));
 for(let i=1;i<p.length;i++)if(p[i].layer!==p[i-1].layer)assert.ok(p[i].portal&&p[i-1].portal);
 assert.equal(p.at(-1).layer,'lower');assert.equal(p.at(-1).y,-3);
 assert.equal(nav.guide({x:17,z:20,y:0},b).heading.layer,'upper','approach the actual portal before changing layers');
 const drop=nav.guide({x:19,z:20,y:0},b).heading;assert.ok(drop.layer==='lower'&&drop.portal);
 assert.equal(nav.guide({x:20,z:20,y:0,capeLayer:'lower'},b).heading.x,45,'route continues after descent');

});
test('closed obstacle rejects direct route to house and routes around external wall',()=>{
 const nav=M.create({bounds:[0,100,0,100],paths:[[[10,50],[10,20],[90,20],[90,50]]],
  sample:()=>({y:1,depth:0}),solid:(a,b)=>{let x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;return x>35&&x<65&&z>32&&z<70}});
 const route=nav.pathBetween({x:10,z:50,layer:'upper'},{x:90,z:50,layer:'upper'});
 assert.ok(route&&route.length>3);for(let i=1;i<route.length;i++)assert.equal(nav.clear(route[i-1],route[i]),true);
});
test('live guidance rounds the real bridge corner instead of crossing water or turning back to a visited node',()=>{
 const path=[[10,50],[10,15],[90,15],[90,50]];
 const dist=(x,z,[u,v],[p,q])=>{const t=Math.min(1,Math.max(0,((x-u)*(p-u)+(z-v)*(q-v))/((p-u)**2+(q-v)**2)));return Math.hypot(x-u-t*(p-u),z-v-t*(q-v))};
 const nav=M.create({bounds:[0,100,0,100],paths:[path],sample:(x,z)=>({y:1,depth:path.slice(1).some((b,i)=>dist(x,z,path[i],b)<.6)?0:4})});
 const b={x:90,z:46,layer:'upper'},player=(x,z)=>({x,z,y:1,layer:'upper'});
 const a=player(10,17),route=nav.guide(a,b);
 assert.ok(nav.clear(a,route.heading),'within 2.9 m of the corner, but skipping it would point across water');
 assert.deepEqual([route.heading.x,route.heading.z],[10,15]);
 const turn=nav.guide(player(10,15),b).heading;assert.ok(turn.x>13);
 const after=nav.guide(player(14,15),b);
 assert.equal(after.heading.x,turn.x,'the old bridge corner must stay consumed');
 assert.ok(nav.clear(player(14,15),after.heading));
});
