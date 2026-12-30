const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'..');
const bay=vm.runInNewContext(fs.readFileSync(path.join(root,'bay.js'),'utf8')+';ShellBay');
const floor=(x,z)=>bay.shoreHeight(x,z,1.8);
function survey(){
 const solids=[],geo=[];
 const yard=bay.fishingYard((build,name)=>{
   const m={name,visible:true,rotation:{},at:[0,0,0],calls:[],position:{set(...p){m.at=p}}};
   const A=Object.fromEntries(['box','rod','pole','cone','tri'].map(k=>[k,(color,...v)=>{
     assert.ok(Number.isInteger(color)&&color>=0&&color<=0xffffff);
     assert(v.flat().every(Number.isFinite));
     if(k==='tri'){
       const [p,q,r]=v,dx=q.map((n,i)=>n-p[i]),dy=r.map((n,i)=>n-p[i]);
       assert(Math.hypot(dx[1]*dy[2]-dx[2]*dy[1],dx[2]*dy[0]-dx[0]*dy[2],dx[0]*dy[1]-dx[1]*dy[0])>1e-8,'zero area face');
     }else if(k==='rod')assert(Math.hypot(...v[0].map((n,i)=>n-v[1][i]))>1e-5&&v[2]>0);
     else assert(v.slice(3,6).every(n=>n>0),'positive scale');
     m.calls.push({k,color,v});
   }]));
   build(A);geo.push(m);return m;
 },floor,solids);
 return {yard,geo,solids}
}
test('four authored work areas build three bounded batches of finite geometry on dry terrain',()=>{
 const {geo,solids}=survey();
 assert.equal(geo.length,3); assert.equal(bay.fishingStations.length,4);
 assert(new Set(geo.map(g=>g.name)).size===3);
 const verts={box:36,pole:96,rod:96,cone:42,tri:3};
 const budget=geo.reduce((t,g)=>t+g.calls.reduce((sum,c)=>sum+verts[c.k],0),0);
 assert(budget<25000,'merged geometry should remain inexpensive');
 assert(geo[1].calls.filter(c=>c.k==='tri').length>300,'net, wicker and coiled rope detail');
 assert(geo[2].calls.filter(c=>c.k==='rod').length===7,'seven hanging fish');
 for(const s of bay.fishingStations){
   assert(floor(s.x,s.z)>.7);
   assert(solids.some(([x,z])=>Math.hypot(s.x-x,s.z-z)<2.5));
 }
 assert(solids.length>12&&solids.length<=24);
});
test('shoreline route, cottage doors and original net frames stay open',()=>{
 const {solids}=survey();
 const free=(x,z,margin)=>solids.every(([u,v,r])=>Math.hypot(u-x,v-z)>r+margin);
 // The quay-local road builder picks a different horizontal door offset per home.
 const doors=bay.homes.filter(h=>h[1]>50);
 assert.equal(doors.length,3);
 for(let i=0;i<doors.length;i++){
   const [cx,cz,w,d,,a]=doors[i],u=(i-1)*.31*w;
   for(let v=d*.5+.35;v<d*.5+7;v+=.15)
    for(const offset of [-.57,0,.57])assert(free(cx+(u+offset)*Math.cos(a)+v*Math.sin(a),cz-(u+offset)*Math.sin(a)+v*Math.cos(a),.30));
 }
 for(let x=-96;x<=-37;x+=.16)for(const z of [71.6,72,72.4])assert(free(x,z,.3));
 for(const x of [-90,-76,-60,-46]){
   const z=80+Math.max(0,x+59)*.3;
   for(let n=-1.52;n<=2.05;n+=.15)assert(free(x+n,z,.50));
 }
});
test('one pivot animates the whole fish line; close detail disappears before far silhouettes',()=>{
 const {yard}=survey(),{body,detail,line,tick}=yard;
 const [x,y,z]=Array.from(line.at);assert.equal(x,bay.fishingStations[1].x);assert(y>floor(x,z)+2);
 const eye={x:-72,y:11,z:78};tick(eye,0);const a=line.rotation.x;tick(eye,.85);
 assert.notEqual(a,line.rotation.x);assert(body.visible&&detail.visible&&line.visible);
 tick({x:-67,y:4,z:168},1);assert(body.visible&&line.visible&&!detail.visible);
 tick({x:-67,y:4,z:205},1);assert(body.visible&&!line.visible&&!detail.visible);
 const b=line.rotation.x;tick({x:-67,y:4,z:270},9);assert(!body.visible&&!line.visible&&!detail.visible);assert.equal(b,line.rotation.x);
});
