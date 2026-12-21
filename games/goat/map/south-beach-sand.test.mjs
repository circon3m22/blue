import {test} from 'node:test'
import assert from 'node:assert/strict'
import {inflateSync} from 'node:zlib'
import {beachPaint} from './south-beach-sand-paint.js'
import {sandPaintUniforms,southSandGLSL} from './south-beach-sand.js'

test('Original sand tile decodes locally to the source colours at the native scale',()=>{
 const png=Buffer.from(beachPaint.split(',')[1],'base64'),idats=[]
 assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10])
 assert.equal(png.readUInt32BE(16),384);assert.equal(png.readUInt32BE(20),384)
 assert.equal(png[25],2)
 assert.ok(png.length<40000)
 for(let i=8;i<png.length;){
  const n=png.readUInt32BE(i),key=png.subarray(i+4,i+8).toString()
  if(key==='IDAT')idats.push(png.subarray(i+8,i+n+8))
  i+=n+12
 }
 const raw=inflateSync(Buffer.concat(idats))
 let next=0,pixel=0
 const width=384*3,bytes=Buffer.alloc(width*384)
 for(let y=0;y<384;y++){
  assert.equal(raw[next++],1)
  for(let n=0;n<width;n++,pixel++)bytes[pixel]=raw[next++]+(n<3?0:bytes[pixel-3])
 }
 const pick=(x,y)=>bytes.subarray(x*3+y*width,x*3+y*width+3)
 for(let i=0;i<384;i++){
  assert.deepEqual(pick(0,i),pick(383,i))
  assert.deepEqual(pick(i,0),pick(i,383))
 }
 const palette=new Set()
 for(let x=18;x<366;x+=2)for(let y=18;y<366;y+=2)palette.add(pick(x,y).toString('hex'))
 for(const shade of ['ffe6b4','fff0c1','ffdfa7'])assert.ok(palette.has(shade))
 assert.ok(palette.size>10,'prototype painted flecks survived the bake')
})

test('Sand shader retains the previous tide and stays bounded to the beach',()=>{
 assert.match(southSandGLSL,/p\.x<=830\.\|\|p\.x>=1660\.\|\|p\.z<=2350\./)
 assert.match(southSandGLSL,/float wash=beachWave\(p.x,s,coastClock,p.y\)/)
 assert.match(southSandGLSL,/texture2D\(sandPaint,painted\)/)
 assert.match(southSandGLSL,/1\.173/)
 assert.equal(sandPaintUniforms().sandPaintReady.value,0,'headless terrain tests must not start a network/DOM load')
})
