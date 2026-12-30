const test=require('node:test'),assert=require('node:assert/strict')
const T=require('three'),vm=require('node:vm'),fs=require('node:fs')
const read=file=>fs.readFileSync(__dirname+'/../'+file+'.js','utf8')
const api=vm.runInNewContext(read('world-stream')+';WorldStream')
const view=vm.runInNewContext(read('lightscape').split('const overheadParticle')[0]+';islandView')(T)
const point=(x,y,z)=>new T.Vector3(x,y,z)

test('forest selection matches the exhaustive cell and swept-shadow tests',()=>{
  const cells=new Map(),ridge=new Map()
  for(let i=32;i<=68;i++)for(let j=76;j<=112;j++){
    const bottom=Math.sin(i)*17,top=bottom+6+(j%8)*4
    cells.set(i+128*j,{bottom,top})
    ridge.set(i+128*j,{rows:[{x:24*i+6,y:bottom,z:24*j+3,height:9,s:1},{x:24*i+19,y:top,z:24*j+21,height:1,s:.4}]})
  }
  const forest=api.forest(cells),high=api.forest(ridge,true)
  const ball=new T.Sphere(),player=point(1206,0,2259)
  for(let n=0;n<36;n++){
    const camera=n%3?new T.OrthographicCamera(-18,18,9,-9,.1,500):new T.PerspectiveCamera(54,2,.1,900)
    camera.position.set(1111+85*Math.cos(n),28+n*2,2080+72*Math.sin(n))
    camera.lookAt(1111,5,2080);camera.updateMatrixWorld();view.update(camera)
    const fr=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const sun=point(Math.sin(n),n%2?.1:.85,Math.cos(n)).normalize()
    const r=[12,14,18][n%3]
    const actual=forest(fr,sun,view.active,50,94,r).map(v=>v.i+128*v.j)
    const expected=[]
    for(let i=50-r;i<=50+r;i++)for(let j=94-r;j<=94+r;j++){
      const id=i+128*j,c=cells.get(id)
      ball.center.set(i*22+11,(c.top+c.bottom)*.5,j*22+11);ball.radius=21+(c.top-c.bottom)*.5
      if(view.sees(fr,ball,sun)||Math.abs(i-50)+Math.abs(j-94)<=2)expected.push(id)
    }
    assert.deepEqual(new Set(actual),new Set(expected))
    const candidates=new Set(high(fr,sun,view.active,50,94,18,player).map(v=>v.cell))
    for(const c of ridge.values())for(const p of c.rows){
      ball.center.set(p.x,p.y+p.height*.4,p.z);ball.radius=p.height*.64+p.s*2
      if(view.sees(fr,ball,sun)||Math.abs(player.x-p.x)<3&&Math.abs(player.z-p.z)<3)assert.ok(candidates.has(c))
    }
  }
})

test('static vegetation skips uploads, tracks bending, resets and compacts after tree removal',()=>{
  let near=false,removed=false,observed=0
  const mesh=new T.InstancedMesh(new T.BufferGeometry(),new T.MeshBasicMaterial(),4)
  const cache=api.instances(T,{near:()=>near,bend:m=>m.elements[4]+=.5},
    {observe(){observed++;return removed}})
  const tree={x:1,y:2,z:3,a:.57,stemY:3},leaf={x:4,y:5,z:6,rot:1.26,pitch:.4,roll:.2}
  const attr=mesh.instanceMatrix
  function frame(scale=1){
    mesh.count=0;attr.clearUpdateRanges()
    cache.add(mesh,tree,2,true,0,0)
    cache.add(mesh,leaf,scale,false,.5,.5)
    cache.flush(mesh)
  }
  frame()
  const original=attr.array.slice()
  const ref=new T.Object3D()
  ref.position.set(4,5,6);ref.rotation.set(.4,1.26,.2,'YXZ');ref.updateMatrix()
  assert.deepEqual(original.slice(16,32),Float32Array.from(ref.matrix.elements))
  frame();assert.equal(attr.version,1);assert.equal(observed,2)
  near=true;frame();assert.deepEqual(attr.updateRanges,[{start:16,count:16}])
  frame();assert.equal(attr.version,2)
  near=false;frame();assert.deepEqual(attr.array,original)
  removed=true;frame();assert.equal(mesh.count,1);assert.deepEqual(attr.array.slice(0,16),original.slice(16,32))
  removed=false;frame(.75);assert.equal(mesh.count,2);assert.notDeepEqual(attr.array,original)
  frame();assert.deepEqual(attr.array,original)
})

test('incremental terrain matches full LOD, shadow, sand and cave decisions through movement and teleports',()=>{
  const tiles=[],levels=[0,1,2],pos=point(0,0,0)
  let checks=0
  for(let x=650;x<1650;x+=85)for(let z=1650;z<2820;z+=85){
    const box=new T.Box3(point(x,-2,z),point(x+85,z<2075?100:23,z+85))
    const geo={boundingBox:{...box,distanceToPoint(p){checks++;return box.distanceToPoint(p)}},setIndex(i){this.index=i}}
    if(x===905&&z===2670){geo.caveOutside=5;geo.caveInside=6}
    if(x%2)geo.sandDetail=4
    tiles.push({geo,box,shade:{},top:1,southern:z>2400})
  }
  const update=api.terrain(T,tiles,levels)
  let total=0
  for(let n=0;n<600;n++){
    const v={active:n%160<110,ultra:n%120<20,radius:n%140<50?40:19}
    const cut=n%75<6,bias=(n%39)/38
    pos.set(960+Math.sin(n*.013)*170,n%200<190?35:450,2700-(n%200)*4.5)
    checks=0;update(pos,bias,cut,v);total+=checks
    checks=0;update(pos,bias,cut,v);assert.equal(checks,0)
    for(const {geo:g,box,shade,southern} of tiles){
      const {min:a,max:b}=box,d=box.distanceToPoint(pos),e=southern?bias:0
      const gorge=a.x<1173&&b.x>1115&&a.z<2100&&b.z>1945,crown=b.y>78&&a.z<2110
      const port=a.x<1530&&b.x>1290&&a.z<2330&&b.z>2120
      let level=v.ultra&&d<680||v.active&&d<v.radius+46||port&&d<165||gorge&&d<485||crown&&d<255?0:
        Math.min(crown&&d<510?1:2,d<82+32*e?0:d<214+50*e?1:2)
      if(g.sandDetail&&d<(a.z<1930?156:98))level=4
      if(g.caveOutside&&(cut||d<390))level=cut?6:5
      assert.equal(g.index,level);assert.equal(shade.visible,d<Math.max(80,v.radius+46))
    }
  }
  assert.ok(total<600*tiles.length*.6)
  console.log('Terrain distance checks:',total,'of',600*tiles.length)
})

test('port candidates preserve every visible batch, mesh LOD, shadow and unbending through moves and modes',()=>{
  const far=1000,records=Array.from({length:534},(_,i)=>({id:i,detail:i%3,shrubs:i%8===0,m:{boundingSphere:new T.Sphere(new T.Vector3((i%31-15)*7,Math.sin(i)*10,(Math.floor(i/31)-8)*9),.8+i%6)}}))
  const stream=api.portBatches(records),states=new Map()
  function decision(b,p,v,prev){
    const L=p.distanceTo(b.m.boundingSphere.center)-b.m.boundingSphere.radius
    return {visible:v.ultra||(v.active?L<v.radius+70:b.detail===2?L<48:!b.detail||L<85),
      lod:v.ultra||v.active||L<(b.shrubs?14:32),
      shadow:L<(v.ultra?96:v.active?v.radius+70:36),
      bent:!!b.shrubs&&L<15}
  }
  const viewpoints=[
    [far,0,far,{active:true,radius:28,ultra:false}],
    [far+2,0,far+10,{active:true,radius:28,ultra:false}],
    [3,0,-12,{active:true,radius:28,ultra:false}],
    [111,0,10,{active:true,radius:16,ultra:false}],
    [3,0,0,{active:true,radius:90,ultra:false}],
    [3,30,0,{active:false,radius:24,ultra:false}],
    [far,0,far,{active:false,radius:24,ultra:false}],
    [far+2,0,far+8,{active:false,radius:24,ultra:false}],
    [2,0,4,{active:true,radius:300,ultra:true}],
    [-110,4,50,{active:false,radius:20,ultra:true}],
    [far,0,far,{active:false,radius:20,ultra:true}],
    [far+5,0,far+10,{active:false,radius:20,ultra:true}]
  ]
  for(let i=0;i<viewpoints.length;i++){
    const [x,y,z,view]=viewpoints[i],p=point(x,y,z)
    const n=stream(p,view,b=>states.set(b.id,decision(b,p,view,states.get(b.id))))
    for(const b of records)assert.deepEqual(states.get(b.id),decision(b,p,view),`batch ${b.id} at ${i}`)
    if([1,7,11].includes(i))assert.equal(n,0,'no work in a remote stable mode')
  }
})
