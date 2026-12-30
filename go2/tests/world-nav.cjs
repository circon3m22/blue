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
});
test('closed obstacle rejects direct route to house and routes around external wall',()=>{
 const nav=M.create({bounds:[0,100,0,100],paths:[[[10,50],[10,20],[90,20],[90,50]]],
  sample:()=>({y:1,depth:0}),solid:(a,b)=>{let x=(a.x+b.x)*.5,z=(a.z+b.z)*.5;return x>35&&x<65&&z>32&&z<70}});
 const route=nav.pathBetween({x:10,z:50,layer:'upper'},{x:90,z:50,layer:'upper'});
 assert.ok(route&&route.length>3);for(let i=1;i<route.length;i++)assert.equal(nav.clear(route[i-1],route[i]),true);
});
