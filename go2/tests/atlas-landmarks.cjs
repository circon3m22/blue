const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {test}=require('node:test');
const root=path.join(__dirname,'..'),code=f=>fs.readFileSync(path.join(root,f),'utf8');
const sandbox={};vm.createContext(sandbox);vm.runInContext(code('atlas-landmarks.js')+'\n'+code('keep-art.js'),sandbox);
const art=sandbox.IslandAtlas,plan=JSON.parse(JSON.stringify(vm.runInContext('keepExteriorPlan()',sandbox)));
function canvas(){
  const calls=[],stack=[];
  const base={fillStyle:'',save(){stack.push(this.fillStyle);calls.push(['save'])},restore(){assert.ok(stack.length);this.fillStyle=stack.pop();calls.push(['restore'])}};
  for(const name of ['translate','rotate','scale','fillRect','beginPath','arc','fill','moveTo','lineTo','closePath'])
    base[name]=(...a)=>{assert(a.every(Number.isFinite),name+' has invalid coordinate');calls.push([name,...a,base.fillStyle])};
  return {calls,ctx:base,stack};
}
test('castle footprint shares all eight actual exterior towers and gate clearance',()=>{
  assert.deepEqual(plan.roof,[0,-6,56,40]);
  assert.deepEqual(plan.towers,[[-24,-23,4.6,27],[-24,21,4.6,18],[-13,-11,3.48,30],[-6,21,3.08,14],
    [24,-23,4.6,27],[24,21,4.6,18],[13,-11,3.48,30],[6,21,3.08,14]]);
  assert.ok(plan.entrance[1]>28.7);
  const x=(2050+2160)/3,z=(790+5128)/3,{ctx,calls,stack}=canvas();
  art.castle(ctx,x,z,plan);
  assert.deepEqual(calls[1].slice(0,3),['translate',x,z]);assert.equal(stack.length,0);
  for(const [tx,tz,r] of plan.towers)assert(calls.some(([kind,a,b,c])=>kind==='arc'&&a===tx&&b===tz&&Math.abs(c-(r+.6))<1e-8));
  assert(calls.some(([kind,a,b,w,d,color])=>kind==='fillRect'&&w===56&&d===40&&a===-28&&b===-26&&color==='#525571'));
});
test('native footprints for wreck, lighthouse cottage, mill and nests draw finite primitive geometry',()=>{
  const {ctx,calls,stack}=canvas(),roof=[];
  art.wreck(ctx,{x:1470.7,z:2600.56,yaw:-.24,side:-1});
  art.lighthouse(ctx,1119.333,1747.667,(...a)=>roof.push(a));
  assert.deepEqual(roof[0].slice(2,5),[8.15,6.65,0]);
  assert.ok(Math.abs(roof[0][0]-1109.333)<1e-6&&Math.abs(roof[0][1]-1743.667)<1e-6);
  art.mill(ctx,1163.333,2169.333);art.nest(ctx,875.667,1898.667);
  assert.equal(stack.length,0);assert(calls.length>50);assert(calls.some(([kind,x,z,r])=>kind==='arc'&&Math.abs(x-1163.333)<1e-6&&Math.abs(z-2169.333)<1e-6&&r===3.54));
});
test('map marker icon families have finite, distinctive and balanced canvas operations',()=>{
  const hashes=new Set();
  for(const k of ['castle','lighthouse','wreck','mill','bridge','camp','raid','cacheRaid','raided','nest','cave','arch','beach','town']){
    const {ctx,calls,stack}=canvas();
    art.marker(ctx,k,150,80,7.5);assert.equal(stack.length,0);
    assert.deepEqual(calls[1].slice(0,3),['translate',150,80]);
    hashes.add(JSON.stringify(calls));
  }
  assert.equal(hashes.size,14);
});
test('whole-island view sizes are valid and no fog/discovery state is touched',()=>{
  assert.deepEqual(JSON.parse(JSON.stringify(art.overview(360,416))),{cx:180,cy:208,zoom:1});
  const index=code('index.html');
  assert.match(index,/IslandAtlas\.castle\(g,\.\.\.Wilds\.sites\[1\],keepExteriorPlan\(\)\)/);
  assert.match(index,/for\(const hull of voyage\.wrecks\)IslandAtlas\.wreck/);
  assert.match(index,/IslandAtlas\.mill\(g,\.\.\.Wilds\.millSite\)/);
  assert.doesNotMatch(index,/allMap|Показать всю карту/);
  assert.match(index,/clouds\.draw\(ctx,/);
  assert.match(index,/const available=i=>openAt\(points\[i\]\[1\],points\[i\]\[2\]\)/);
  assert.match(index,/const visible=i=>available\(i\)/);
  assert.match(index,/points\.forEach\(\(\[name\],i\)=>\{\s*if\(!available\(i\)\)return/);
  assert.match(index,/poi\[5\]\|\|poi\.slice\(1,3\)/);
});
