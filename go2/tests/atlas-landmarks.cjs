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
  assert.deepEqual(plan.foundation,[0,-2,54,48]);
  assert.equal(plan.halls.length,5);assert.equal(plan.courts.length,2);assert.equal(plan.curtains.length,6);
  assert.deepEqual(plan.towers,[[-24,-23,4.6,27],[-24,21,4.6,18],[-13,-11,3.48,30],[-6,21,3.08,14],
    [24,-23,4.6,27],[24,21,4.6,18],[13,-11,3.48,30],[6,21,3.08,14]]);
  assert.ok(plan.entrance[1]>28.7);
  assert.ok(art.castleHit(0,-18,plan));assert.ok(art.castleHit(-27,-24,plan));assert.ok(!art.castleHit(0,31,plan));
  const x=(2050+2160)/3,z=(790+5128)/3,{ctx,calls,stack}=canvas();
  art.castle(ctx,x,z,plan);
  assert.deepEqual(calls[1].slice(0,3),['translate',x,z]);assert.equal(stack.length,0);
  for(const [tx,tz,r] of plan.towers)assert(calls.some(([kind,a,b,c])=>kind==='arc'&&a===tx&&b===tz&&Math.abs(c-(r+.6))<1e-8));
  assert(!calls.some(([kind,a,b,w,d,color])=>kind==='fillRect'&&w===56&&d===40&&color==='#525571'));
  for(const [x,z] of plan.halls)assert(calls.some(([kind,a,b])=>kind==='translate'&&a===x&&b===z));
  for(const [x,z,w,d] of plan.courts)assert(calls.some(([kind,a,b,c,e,color])=>kind==='fillRect'&&Math.abs(a-(x-w/2))<1e-8&&Math.abs(b-(z-d/2))<1e-8&&color==='#77717e'));
  assert.match(code('keep-art.js'),/hall\(\.\.\.plan.halls\[0\]\)/);
  assert.match(code('keep-art.js'),/curtain\(\.\.\.plan.curtains\[4\]\)/);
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
  const markers=['atelier','castle','lighthouse','wreck','mill','bridge','camp','raid','cacheRaid','raided','nest','cave','arch','beach','town'];
  for(const k of markers){
    const {ctx,calls,stack}=canvas();
    art.marker(ctx,k,150,80,7.5);assert.equal(stack.length,0);
    assert.deepEqual(calls[1].slice(0,3),['translate',150,80]);
    hashes.add(JSON.stringify(calls));
  }
  assert.equal(hashes.size,markers.length);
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

test('registry derives every settlement roof, distinct IDs and exterior door transforms, including rotated beach huts',()=>{
 const rows=JSON.parse(JSON.stringify(art.houses({
  Harbour:{homes:[{i:0,x:20,z:20,a:0,r:3,l:4,door:1,name:'Дом'},{i:1,x:0,z:0,a:0,r:3,l:4,door:0,ruin:true}],town:(h,x,z)=>[h.x+x,h.z+z]},Fl:(x,z)=>[x+100,z+200],G2:0,
  Cedar:{X:500,Z:600,name:'Кедровый Звон',houses:[{i:0,x:10,z:20,w:8,d:6,a:Math.PI/2,s:1,c:0,door:[13,20],label:'Кузня'}]},
  Cove:{houses:[{id:0,x:70,z:80,dir:-1,room:'Чайная'}]},
  Wilds:{rooms:[{id:0,x:90,z:100,w:10,d:8,name:'Стан'}]},
  beach:{cottages:()=>[{point:(u,v)=>[110+v*1.23,120-u*1.23]}]}
 })));
 assert.equal(rows.length,6);assert.equal(new Set(rows.map(r=>r.id)).size,6);
 assert.deepEqual(rows[0].door,[121,225]);assert.equal(rows[1].door,null);
 assert.deepEqual(rows[2].door,[513.85,620]);assert.deepEqual(rows[3].door,[70,76.2]);
 assert.deepEqual(rows[4].door,[90,104.85]);assert.deepEqual(rows[5].door,[112.214,120]);assert.equal(rows[5].a,Math.PI/2);
 assert.equal(art.houseHit([[0,0,rows[2]],[8,0,rows[3]]],7,0,1).id,'cove-0');
 assert.equal(art.houseHit([[0,0,rows[2]]],0,4,1).id,'cedar-0');
 assert.equal(art.houseHit([[0,0,rows[2]]],50,0,1),null);
});
test('outpost layout follows saved sites, construction damage and stable field book keys',()=>{
  const tower={p:{x:52,z:38},kind:'tower',data:{hp:9},r:1.8,angle:.61}
  const camp={id:'north',data:{x:41,z:33},spec:{size:'large'},name:'Север',chest:{x:40,z:31},radius:22,structures:[tower]}
  const voyage={sites:{port:[0,1],camp:[2,3],sluice:[4,5],bogfort:[6,7]},palisade:[],garrison:[]}
  const draw=()=>{
    const {ctx,calls,stack}=canvas()
    art.districts(ctx,[camp],voyage)
    assert.equal(stack.length,0)
    assert.ok(calls.some(([f,x,z])=>f==='translate'&&x===52&&z===38))
    return calls.map(c=>c.at(-1))
  }
  assert.ok(draw().includes('#526878'))
  tower.data.hp=0
  assert.ok(!draw().includes('#526878'))
  const rows=art.buildings([],[camp],voyage,[1,2],[4,3],[2,1],[9,9])
  assert.ok(rows.some(row=>row.id==='raid-north'&&row.x===41&&row.z===33))
})
test('the atlas follows the current objective from the coast through the fortress and beyond',()=>{
 const fort=[950,2050],gate=[0,25],court={x:937.69,z:2074.76}
 const mission={pos:{x:930,z:2690},name:'Пирс'},rescue={mapGoal:()=>mission}
 const keep={data:{},signal:()=>({target:court})},next={destination:{x:970,z:1900},followup:'Маяк'}
 const read=()=>art.objective(rescue,keep,next,fort,gate)
 assert.equal(read(),mission)
 rescue.mapGoal=()=>null;rescue.finale=true
 assert.deepEqual([read().pos.x,read().pos.z],[950,2075])
 keep.data.started=true;assert.equal(read().pos,court)
 keep.data.end=true;assert.equal(read().pos,next.destination)
 const {ctx,calls,stack}=canvas()
 art.objectivePin(ctx,77,43)
 assert.equal(stack.length,0);assert.deepEqual(calls[1].slice(0,3),['translate',77,43])
 next.destination=null;assert.equal(read(),null)
})
