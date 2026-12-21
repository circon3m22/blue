import {test} from 'node:test'
import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {across} from './shore.js'
import {terrain} from './terrain.js'
import {beachWalkFog,flightReachSettings,terrainReachLevel} from './south-beach-reach.js'
const visible=(fog,at)=>Math.exp(-((fog*at)**2))

test('The southern view actually reveals distant scenery while nearby port optics stay exact',()=>{
 for(const [x,z] of [[2195.537,1735.678],[2119.17,1678.35],[1580,1950],[1450,716]]){
  const settings=flightReachSettings(x,78,z)
  assert.ok(settings.southern<.004)
  assert.equal(settings.far,22000)
  if(z!==1950)assert.equal(settings.fog,.00023/(1+78*.0014))
 }
 assert.deepEqual([beachWalkFog(true,false,true),beachWalkFog(false,false,true),beachWalkFog(false,true,true)],[.0045,.0068,.0031])
 assert.ok(visible(beachWalkFog(false,false),475)>.08)
 assert.ok(visible(.0068,475)<.00004)
 assert.ok(visible(beachWalkFog(false,true),980)>.05)
 assert.ok(visible(.0031,980)<.0002)
 const p=flightReachSettings(1161,556,2439)
 assert.ok(across(1161,2439)<-20)
 assert.equal(p.far,32000);assert.equal(p.southern,1)
 assert.ok(visible(p.fog,2700)>visible(.00023/(1+556*.0014),2700))
 const camera=new PerspectiveCamera(58,1.9,.35,p.far)
 assert.ok(new Vector3(0,0,-26000).project(camera).z<1)
 assert.ok(flightReachSettings(1250,3200,3200,true).atlas)
})

test('Terrain extends only southern visible-bay detail and retains the one-draw overview',()=>{
 for(const [d,base,after] of [[265,1,0],[715,2,1],[1765,3,2],[1950,3,3]]){
  assert.equal(terrainReachLevel(d),base);assert.equal(terrainReachLevel(d,1),after)
 }
 const world=new Scene(),set=terrain(world),p=new Vector3(1080,330,2740)
 set(p,0)
 const sector=world.children[1].children.filter(x=>x.isMesh&&x.material.map)
 const before=sector.map(x=>x.geometry.index.count)
 set(p,1)
 let raised=0
 for(const [i,m] of sector.entries())if(m.geometry.index.count!==before[i]){
  const {min,max}=m.geometry.boundingBox
  assert.ok(max.x>820&&min.x<1680&&max.z>2290&&min.z<2890)
  assert.ok(m.geometry.index.count>before[i]);raised++
 }
 assert.ok(raised>0&&raised<=20)
 set(new Vector3(1250,3251,3218),1)
 assert.ok(world.children[0].visible);assert.ok(!world.children[1].visible)
})
