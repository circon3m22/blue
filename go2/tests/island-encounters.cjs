const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const root=__dirname+'/../',E=vm.runInNewContext(fs.readFileSync(root+'island-encounters.js','utf8')+';IslandEncounters');
const S=E.sites({port:(x,z)=>[x,z],map:(x,z)=>[x,z],cove:[230,1000],cedar:[1900,100]});
function game(s,done=new Set,rand=()=>0,options={}){
  let activeViews=0,released=0,meshes=[],vis=[],notices=[],claims=[];
  const ev=E.create({sites:[s],seen:k=>done.has(k),claim:k=>{claims.push(k);done.add(k)},floor:()=>3.5,
    notify:q=>notices.push(q),random:rand,...options,visual:(art,scene,s)=>{
      activeViews++;assert.equal(activeViews,1);
      const n={creel:2,wake:5,letters:4,sun:2,swifts:4}[s.id];meshes=Array.from({length:n},()=>({position:{set(x,y,z){Object.assign(this,{x,y,z})}},rotation:{set(){}},scale:{setScalar(){}}}));
      return {nodes:meshes,hide:b=>vis.push(!b),release(){released++;activeViews--}}}});
  function run(p,n=1,gate=true){for(let i=0;i<n;i++)ev.update({x:p[0],y:p[2]??3.5,z:p[1]},.1,gate)}
  const get=()=>({meshes,notices,claims,vis,released,activeViews});
  return {run,get,ev}
}
test('scene budgets, spatial streaming, candidate rate and overlap guards',()=>{
  let tries=0;const g=game(S[0],new Set,()=>{tries++;return 0});
  g.run([1e4,0],15000);assert.equal(g.get().activeViews,0);assert.ok(tries<1750);
  const a=S[0].points[0];g.run(a,200,false);assert.equal(g.ev.current,null);
  g.run(a,80);assert.equal(g.ev.current,'creel');assert.equal(g.get().activeViews,1);
  g.run(a,60,'pause');assert.equal(g.get().vis.at(-1),false);
  g.run(a,1,false);assert.equal(g.get().released,1);
  g.run(a,3000);assert.equal(g.ev.current,null);
  g.run([1e4,0],50);g.run(a,125);assert.equal(g.ev.current,'creel');
});
test('all five discoveries have distinct actual objectives; one stamp / save across revisit, no currency',()=>{
  const done=new Set;
  for(const s of S){
    const g=game(s,done),p=s.points;
    const remote=[p[0][0]+11,p[0][1]];g.run(remote,122);assert.equal(g.ev.current,s.id);assert.equal(g.get().claims.length,0);
    if(s.id==='letters'){
      for(const q of p.slice(1))g.run(q,15);assert.equal(g.get().claims.length,0);
      g.run(p[0],10);for(const q of [p[2],p[3],p[1]])g.run(q,10);assert.equal(g.get().claims.length,0);g.run(p[0],4)
    }else if(s.id==='wake'){
      g.run(p[3],15);assert.equal(g.get().claims.length,0);
      for(const q of p)g.run(q,17)
    }else if(s.id==='sun'){
      g.run(p[0],14);assert.equal(g.get().claims.length,0);
      for(let i=0;i<20;i++){const m=g.get().meshes[1].position;g.run([m.x,m.z])}
    }else if(s.id==='swifts'){
      for(let i=0;i<40;i++)g.run([p[0][0]+((i%2)*.4),p[0][1]]);assert.equal(g.get().claims.length,0);g.run(p[0],43)
    }else{g.run([p[0][0],p[0][1],10],40);assert.equal(g.get().claims.length,0);g.run(p[0],14)}
    assert.deepEqual(g.get().claims,[E.key(s.id)]);assert.ok(g.get().notices.includes(s.ending));
    g.run(p[0],260);assert.equal(g.ev.current,null);assert.equal(g.get().released,1);
    const cold=game(s,done);cold.run(p[0],230);assert.equal(cold.ev.current,s.id);assert.deepEqual(cold.get().notices,[]);assert.deepEqual(cold.get().claims,[])
  }
  assert.equal(done.size,5);
});
test('mesh builders finite, small budgets and use the game art pipeline',()=>{
  const counts={creel:2,wake:5,letters:4,sun:2,swifts:4},ops={};
  for(const [id,n] of Object.entries(counts))for(let i=0;i<n;i++){let count=0;
    const art=new Proxy({}, {get:(_,k)=>(...args)=>{assert.ok(args.flat().every(Number.isFinite),[id,i,k]);count++;ops[k]=(ops[k]||0)+1}});
    E.form(art,id,i);assert.ok(count>0&&count<75,[id,i,count])
  }
  assert.ok(ops.rod>40&&ops.tri>10);
});

test('combat & sunlight eligibility are entirely dormant away from a site and cancel active scenes safely',()=>{
  let calm=false,sun=false,calls=0;
  const s=S[3],g=game(s,new Set,()=>0,{calm:()=>{calls++;return calm},suitable:()=>sun});
  g.run([1e4,0],900);assert.equal(calls,0);
  g.run(s.points[0],250);assert.equal(calls,0);assert.equal(g.ev.current,null);
  sun=true;g.run(s.points[0],35);assert.ok(calls>0);assert.equal(g.ev.current,null);
  calm=true;g.run(s.points[0],35);assert.equal(g.ev.current,'sun');
  calm=false;g.run(s.points[0],1);assert.equal(g.ev.current,null);assert.equal(g.get().released,1);
});
