import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {generate,side} from './bake-south-beach-grass.mjs'
import {grassPaintUniforms,southGrassGLSL} from './south-beach-grass.js'
import {grassPaint} from './south-beach-grass-paint.js'
import {sandPaintUniforms,southSandGLSL} from './south-beach-sand.js'

test('Baked tuft map is reproducible and low density, with all three material channels',()=>{
 const png=Buffer.from(grassPaint.split(',')[1],'base64'),idats=[]
 assert.deepEqual(png,generate())
 assert.equal(png.readUInt32BE(16),side);assert.equal(png.readUInt32BE(20),side)
 assert.equal(png[25],2)
 assert.ok(png.length<45000)
 for(let i=8;i<png.length;){
  const n=png.readUInt32BE(i),key=png.subarray(i+4,i+8).toString()
  if(key==='IDAT')idats.push(png.subarray(i+8,i+8+n))
  i+=n+12
 }
 const raw=inflateSync(Buffer.concat(idats)),n=side*side
 const bright=[0,0,0],covered=[0,0,0],stride=3*side
 for(let y=0;y<side;y++){
  const t=(stride+1)*y;assert.equal(raw[t],1)
  const row=Buffer.alloc(stride)
  for(let i=0;i<stride;i++){
   row[i]=raw[t+i+1]+(i<3?0:row[i-3])
   bright[i%3]+=Number(row[i]>100)
   covered[i%3]+=Number(row[i]>0)
  }
 }
 assert.ok(bright[0]>n*.045&&bright[0]<n*.28,JSON.stringify(bright))
 assert.ok(bright[1]>n*.025&&bright[1]<n*.21,JSON.stringify(bright))
 assert.ok(bright[2]>n*.002&&bright[2]<n*.08,JSON.stringify(bright))
 assert.ok(covered.every(x=>x<n*.52),'Do not turn the dry terrain into painted grass')
})
test('Grass uses derivative-correct world mips only on the two existing green paint fractions',()=>{
 const terrain=readFileSync(new URL('./terrain.js',import.meta.url),'utf8')
 assert.match(terrain,/southBeachSand\(diffuseColor\.rgb,landPos,px,dFdx\(st\),dFdy\(st\)\)/)
 assert.match(southGrassGLSL,/textureGrad\(grassPaint,uv,frame\*gx\*\.114,frame\*gy\*\.114\)/)
 assert.match(southGrassGLSL,/s>=-23\.\|\|s<=-47\./)
 assert.match(southGrassGLSL,/base\.g<=base\.r\+\.026\|\|base\.g<=base\.b\+\.048/)
 assert.match(southGrassGLSL,/smoothstep\(3\.35,5\.55,trail\)/)
 assert.doesNotMatch(southGrassGLSL,/coastClock|cameraPosition/)
 assert.equal([...southGrassGLSL.matchAll(/textureGrad\(grassPaint/g)].length,1)
 assert.match(southSandGLSL,/turf\*=smoothstep\(-35\.,-28\.,s\)\*\(1\.-smoothstep\(-17\.,-12\.,s\)\);/)
 assert.match(southSandGLSL,/paintBand=smoothstep\(-35\.,-31\.,s\)\*\(1\.-smoothstep\(-26\.,-21\.,s\)\);/)
 assert.match(southSandGLSL,/sand=mix\(bare,meadow,planted\*\.82\);[\s\S]*southGrassInk\(sand,bare/)
 assert.match(southSandGLSL,/visibleInk=paintBand\*\.89\*smoothstep\(\.096,\.245,planted\)/)
 assert.match(southSandGLSL,/float wash=beachWave\(p.x,s,coastClock,p.y\)/)
})
test('Synchronous no-image fallback is inert (Node and failed image load)',()=>{
 const a=grassPaintUniforms(),b=sandPaintUniforms()
 assert.strictEqual(a.grassPaintReady,b.grassPaintReady)
 assert.equal(a.grassPaint.value,null);assert.equal(b.grassPaintReady.value,0)
 assert.match(southGrassGLSL,/grassPaintReady<\.5\|\|crisp<\.001\)return grass/)
})
