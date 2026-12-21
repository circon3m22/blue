import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {terrain,ground,seabed} from './terrain.js'
import {shore,across} from './shore.js'
import {southBeachArt} from './south-beach-art.js'
const terrainScene=new T.Scene()
terrain(terrainScene)
function build({sites=[],reserved=[]}={}){
 const scene=new T.Scene(),obstacles=[],placements=[]
 let next=12
 const art=southBeachArt({scene,world:new T.Group(),template:()=>next++,place:(...a)=>placements.push(a),
   obstacles,sites,reserved,trees:[0,1,2],plants:[3,4,5],tuft:10,shell:9,boulder:11,homes:{near:()=>false},height:ground,bed:seabed})
 return {scene,obstacles,placements,art}
}
test('The southern habitat has deterministic placement and does not obstruct the starting route',()=>{
 const {obstacles,placements}=build()
 assert.deepEqual(placements,build().placements)
 assert.ok(placements.every(([id,x,z])=>x>884&&x<1604&&z>2350&&across(x,z)>-103&&across(x,z)<39))
 assert.ok(obstacles.every(([x,z,r])=>Math.abs(x-1080)>r+3.15))
 assert.ok(placements.length>100)
})
test('Native tall rosettes and palms fill the dry second line, not the shore or spokes',()=>{
 const sites=[[1043,shore(1043)-43],[1080,shore(1080)-37],[1094,shore(1094)-40],[1190,shore(1190)-42]]
 const reserved=[[1073,shore(1073)-15],[1088,shore(1088)-15.3]]
 const {art,placements,obstacles}=build({sites,reserved})
 const grassId=[...art.sourceDetailIds][0],band=(x,z)=>{const s=across(x,z);return s>=-41.8&&s<=-24.8}
 const pinned=placements.filter(([,x,z])=>!band(x,z))
 const packing=pinned.filter(([id])=>!art.treeLods.has(id)).map(v=>v.map(n=>n?.toFixed(5)??'').join(',')).join('\n')
 // The published arrangement at the entry, high dunes and water stays put.
 assert.equal(createHash('sha256').update(packing).digest('hex'),'1fe05829865785e9340b4b2227bb3f253d74bf55e90fd94238a2ce1e10817897')
 const additions=placements.slice(3642).filter(([id])=>!art.treeLods.has(id))
 const grass=additions.filter(([id])=>id===grassId),trees=additions.filter(([id])=>id<3)
 assert.ok(grass.length>=460&&trees.length>=30)
 assert.ok(grass.filter(r=>r[3]>=.92).length>=330)
 assert.ok(grass.filter(([,x])=>x>=1066&&x<=1096).length>=40)
 assert.ok(trees.some(([,x])=>x<1070)&&trees.some(([,x])=>x>1086&&x<1092))
 for(const [id,x,z] of additions){
  assert.ok(band(x,z)&&ground(x,z)>.78)
  assert.ok(Math.abs(x-1080)>3.15)
  const buffer=id<3?2.9:1.72
  for(const [a,s] of [[1077.35,-23.75],[1083.41,-28.47],[1084.5,-29.9],[1079,-31.74]]){
   const b=shore(a)+s*Math.hypot(1,(shore(a+1)-shore(a-1))*.5)
   assert.ok(Math.hypot(a-x,b-z)>buffer)
  }
 }
 assert.equal(obstacles.length-554-placements.filter(([id])=>art.treeLods.has(id)).length,trees.length,'grass and flowers do not create hard colliders')
})
test('New broadleaf trees stand behind the native palms without occupying the path or cottages',()=>{
 const sites=[[1043,shore(1043)-43],[1080,shore(1080)-37],[1094,shore(1094)-40],[1190,shore(1190)-42]]
 const {art,placements,obstacles}=build({sites})
 const trees=placements.filter(([id])=>art.treeLods.has(id))
 assert.equal(art.treeLods.size,2)
 assert.ok(trees.length>=24)
 assert.ok(trees.filter(([,x])=>x>1060&&x<1111).length>=5)
 const seen=new Set()
 for(const [id,x,z] of trees){
  const s=across(x,z)
  assert.ok(s>=-44&&s<=-33&&ground(x,z)>.97)
  assert.ok(Math.abs(x-1080)>4.5)
  assert.ok(sites.every(([a,b])=>Math.hypot(a-x,b-z)>6.2))
  assert.equal(obstacles.filter(([a,b])=>a===x&&b===z).length,1)
  seen.add(id)
 }
 assert.equal(seen.size,2)
 assert.ok(placements.every(([id])=>![...art.treeLods.values()].includes(id)),'far variants cannot get independent trunks')
})
test('Native habitat is active near the beach and culled outside it',()=>{
 const {scene,art}=build()
 const near=new T.Vector3(1080,2,shore(1080)-20),far=new T.Vector3(1400,10,shore(1400)-20)
 art.update(near,.016,100,near)
 const fauna=scene.getObjectByName('south-beach-habitat')
 assert.ok(fauna.visible&&fauna.children.length===2&&fauna.children.every(m=>m.count>0))
 art.update(far,.016,101,near);assert.equal(fauna.visible,false)
})
