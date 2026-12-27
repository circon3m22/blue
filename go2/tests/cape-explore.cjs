/** Shared cape engine regression; exact production modules, no browser/GPU. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const sandbox={};
for(const name of ['cape-west.js','cape-east.js','cape-explore.js'])vm.runInNewContext(read(name),sandbox);
const E=sandbox.CapeExplore;
test('both authored capes expose real accessible pins and unique journal rewards',()=>{
  const w=E.entry('west'),e=E.entry('east'),labels=E.landmarks();
  assert.ok(w[0]<1000&&e[0]>1255&&w[1]>2600&&e[1]>2550);
  assert.ok(labels.length>=3&&new Set(labels.map(x=>x.id)).size===labels.length);
  for(const l of labels){
    assert.ok(l.x<1000||l.x>1255);
    assert.ok(['Янтарь','Дублон','Перо'].includes(l.loot));
    assert.ok(l.radius>=1&&l.radius<=2.4);
  }
  assert.ok(E.route().length>=3);
  assert.ok(E.route().every(points=>points.length>1&&points.every(p=>p.length===2&&p.every(Number.isFinite))));
});
test('automatic nearby discovery respects walking height, never duplicates loot, and survives native journal serialization',()=>{
  const claims=new Set(),loot={Дублон:7};
  for(const l of E.landmarks()){
    const p={x:l.x,y:3,z:l.z};
    assert.equal(E.nearbyReward({...p,x:l.x+4},id=>claims.has(id),()=>3),null);
    assert.equal(E.nearbyReward({...p,y:8},id=>claims.has(id),()=>3),null);
    const prize=E.nearbyReward(p,id=>claims.has(id),()=>3);
    assert.equal(prize.id,l.id);
    const before=loot[l.loot]??0;
    assert.equal(E.grant(prize,claims,loot),true);
    assert.equal(loot[l.loot],before+l.count);
    assert.equal(E.grant(prize,claims,loot),false);
    assert.equal(E.nearbyReward(p,id=>claims.has(id),()=>3),null);
  }
  const snapshot=JSON.parse(JSON.stringify({loot,capes:[...claims]}));
  for(const l of E.landmarks())assert.equal(E.grant(l,new Set(snapshot.capes),snapshot.loot),false);
  assert.deepEqual(snapshot.loot,loot);
});
test('height/soil mutators affect only authored cape bounds and preserve protected beach, bridge and path cells',()=>{
  const w=769,h=897,step=4/3,x0=653+1/3,z0=1642+2/3,n=w*h;
  const cn=new Float32Array(n).fill(4),dune=new Uint8Array(n).fill(100);
  const old=cn.slice(),dOld=dune.slice(),soil=new Uint8Array(4*n).fill(90),surface=new Uint8Array(4*n);
  const protect=(x,z)=>x>1013&&x<1255||x>969&&x<971&&z>2600&&z<2640;
  E.sculpt(cn,dune,w,h,x0,z0,step,protect);
  E.paint(soil,surface,cn,x0,z0,step,w,h);
  let num=0;
  for(let k=0;k<n;k++){
    const x=x0+k%w*step,z=z0+Math.floor(k/w)*step;
    assert.ok(Number.isFinite(cn[k]));
    if(protect(x,z)){assert.equal(cn[k],old[k]);assert.equal(dune[k],dOld[k]);}
    if(cn[k]!==old[k]){
      assert.ok(z>=2535&&z<=2705&&(x>=890&&x<=1021||x>=1250&&x<=1382));num++;
    }
  }
  assert.ok(num>1000);
  // Check that the actual shared western approach has no steep centreline jumps.
  const sampler=(x,z)=>{
    const u=(x-x0)/step,v=(z-z0)/step,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=i+j*w;
    return a+b<=1?cn[k]*(1-a-b)+cn[k+1]*a+cn[k+w]*b:cn[k+1+w]*(a+b-1)+cn[k+w]*(1-a)+cn[k+1]*(1-b);
  }
  for(const [x,z,y] of E.westApproach.slice(1,-1)){
    if(protect(x,z))continue;
    assert.ok(Math.abs(sampler(x,z)-y)<.75, 'approach failed to sculpt '+x+','+z);
    assert.ok(E.reserved(x,z,.1));
  }
});
test('production hooks share the real shoreline, both walker contact paths, and persisted mobile-safe discovery',()=>{
  const html=read('index.html');
  assert.match(html,/CapeExplore\.sculpt\(cn,duneWeights,Se,Hs,xOrigin,zOrigin,Ue/);
  const at=html.indexOf('CapeExplore.sculpt(cn,duneWeights'),shore=html.indexOf('// Recompute distance over the final bed for breakers and spray.',at);
  assert.ok(at>0&&shore>at);
  assert.match(html,/CapeExplore\.contact\(p\);Cove\.limit\(p\)/);
  assert.match(html,/intertidal\.contact\(p\);\s*CapeExplore\.contact\(p\)/);
  assert.match(html,/C\.checkpoint\(\.\.\.CapeExplore\.entry\(n===15\?"west":"east"\)\)/);
  assert.match(html,/if\(W&&!w\.photo&&!qt\.paused\)Journey\.capeVisit/);
  assert.match(html,/capes:\[\.\.\.capeStamps\]/);
  assert.match(html,/capeDraw\(viewer,ht,te,W&&!w\.photo,Journey\.capeClaimed\)/);
});
