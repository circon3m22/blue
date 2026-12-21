import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {terrain,ground,seabed} from './terrain.js'
import {shore,across} from './shore.js'
import {southBeachArt} from './south-beach-art.js'
const terrainScene=new T.Scene()
terrain(terrainScene)
function build(){
 const scene=new T.Scene(),obstacles=[],placements=[]
 let next=12
 const art=southBeachArt({scene,world:new T.Group(),template:()=>next++,place:(...a)=>placements.push(a),
   obstacles,sites:[],reserved:[],trees:[0,1,2],plants:[3,4,5],tuft:10,shell:9,boulder:11,homes:{near:()=>false},height:ground,bed:seabed})
 return {scene,obstacles,placements,art}
}
test('The southern habitat has deterministic placement and does not obstruct the starting route',()=>{
 const {obstacles,placements}=build()
 assert.deepEqual(placements,build().placements)
 assert.ok(placements.every(([id,x,z])=>x>884&&x<1604&&z>2350&&across(x,z)>-103&&across(x,z)<39))
 assert.ok(obstacles.every(([x,z,r])=>Math.abs(x-1080)>r+3.15))
 assert.ok(placements.length>100)
})
test('Native habitat is active near the beach and culled outside it',()=>{
 const {scene,art}=build()
 const near=new T.Vector3(1080,2,shore(1080)-20),far=new T.Vector3(1400,10,shore(1400)-20)
 art.update(near,.016,100,near)
 const fauna=scene.getObjectByName('south-beach-habitat')
 assert.ok(fauna.visible&&fauna.children.length===2&&fauna.children.every(m=>m.count>0))
 art.update(far,.016,101,near);assert.equal(fauna.visible,false)
})
