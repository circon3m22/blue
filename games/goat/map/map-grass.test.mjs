import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {mapGrassPaint} from './map-grass-paint.js'
import {samplePainter,generate,side,worldSpan} from './bake-map-grass-paint.mjs'
import {terrainGrassWeight,mapGrassUniforms,mapGrassGLSL} from './map-grass.js'
import {townShader} from './village-surface.js'
import {southSandGLSL} from './south-beach-sand.js'

test('World paint is the actual miniature island source with its green palette and original texel scale',()=>{
 const png=Buffer.from(mapGrassPaint.split(',')[1],'base64')
 assert.deepEqual(png,generate())
 assert.equal(png.readUInt32BE(16),256);assert.equal(png.readUInt32BE(20),256);assert.ok(png.length<36000)
 const {patch,source,startX,startZ,greenRatio,sourceWidth}=samplePainter()
 assert.equal(worldSpan,12);assert.ok(greenRatio>.99)
 const colours=new Set()
 for(let n=0;n<side;n++)for(let c=0;c<3;c++){
  assert.equal(patch[(n*side)*3+c],patch[(n*side+side-1)*3+c])
  assert.equal(patch[n*3+c],patch[((side-1)*side+n)*3+c])
 }
 for(let z=18;z<side-18;z++)for(let x=18;x<side-18;x++){
  const i=(x+z*side)*3,j=(x+startX+(z+startZ)*sourceWidth)*3
  const p=patch.subarray(i,i+3)
  assert.deepEqual(p,source.subarray(j,j+3))
  colours.add(Buffer.from(p).toString('hex'))
 }
 for(const p of ['459d77','5ab579','68c675','83d16a','9cd864'])assert.ok(colours.has(p),p)
})

test('Only dry grass can opt into the world material; wets, cliffs, roads, sand, fen mud and neutral colour stay off',()=>{
 const green=[68,160,79,8,0,0,0,0,0,0,7]
 assert.ok(terrainGrassWeight(...green)>.99)
 for(const [index,n,label] of [[3,0,'water'],[4,.03,'wet shallows'],[5,.15,'sand'],[6,.26,'road'],
     [7,.61,'rock'],[8,.6,'mud'],[9,.18,'estuary'],[10,-.3,'sea'],[0,177,'beige'],[2,156,'water/grey']]){
  const altered=green.slice();altered[index]=n
  assert.equal(terrainGrassWeight(...altered),0,label)
 }
 const weak=green.slice();weak[6]=.15
 assert.ok(terrainGrassWeight(...weak)>0&&terrainGrassWeight(...weak)<.6,'existing grass feather preserves track boundary')
})

test('One material preserves alpha, has explicit filtered gradients, and never paints paving or the beach outside grass',()=>{
 const terrain=readFileSync(new URL('./terrain.js',import.meta.url),'utf8')
 assert.match(terrain,/float grassMask=sampledDiffuseColor\.a;\s*diffuseColor\.a=opacity;/)
 assert.match(terrain,/vec2 grassDX=dFdx\(st\),grassDY=dFdy\(st\);/)
 assert.match(terrain,/localSouthMask<\.001&&landPos\.y>\.72/)
 assert.match(mapGrassGLSL,/textureGrad\(mapGrassPaint,a\*meter\/12\./)
 assert.match(mapGrassGLSL,/textureGrad\(mapGrassPaint,b\*meter\/16\.57/)
 assert.match(mapGrassGLSL,/if\(px<\.27\)/)
 assert.match(mapGrassGLSL,/mapGrassReady<\.5\|\|mask<\.001\|\|px>=11\.\)return base/)
 assert.match(townShader,/path\.a<\.022&&d<-14\.&&landPos\.y>\.62/)
 assert.match(townShader,/soil=mix\(soil,path\.rgb/)
 assert.match(southSandGLSL,/if\(visibleInk>\.001\)sand=worldGrassInk/)
 assert.match(southSandGLSL,/float wash=beachWave\(p.x,s,coastClock,p.y\)/)
 assert.equal(mapGrassUniforms().mapGrassReady.value,0)
})
