const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const waves=require('node:vm').runInThisContext(fs.readFileSync(require.resolve('../waves.js'),'utf8')+';IslandWaves')
const {beach,surfCycle,swashHead,sandMoisture,current}=waves
const shelf=s=>s<0?-.083*s:-.094*s-.085*Math.max(0,s-9)

test('each swell takes about five seconds and slows to a stop before ebbing',()=>{
  for(const x of [1020,1080,1106,1197,1242]){
    let start=0,previous=surfCycle(x,0)
    for(let i=1;i<=2000;i++){
      const time=i/50,cycle=surfCycle(x,time)
      if(Math.floor(cycle)>Math.floor(previous)){
        if(start)assert.ok(time-start>4.3&&time-start<5.4)
        start=time
      }
      const speed=(swashHead(x,cycle,0)-swashHead(x,previous,0))*50/.083
      assert.ok(speed<6&&speed> -4)
      previous=cycle
    }
    const head=t=>swashHead(x,t,0)
    assert.ok(head(.4)>head(.3)&&head(.4)>head(.5))
    assert.ok(Math.abs(head(.401)-head(.399))<.00002)
  }
})
test('continuous wash from the surf zone to the sand, even in storm conditions',()=>{
  for(const x of [1030,1080,1203])for(const wind of [0,1.74])for(let t=0;t<27;t+=.17){
    let wet=false
    const head=swashHead(x,surfCycle(x,t),wind)
    for(let s=-9;s<17;s+=.2){
      const bed=shelf(s),level=beach(x,s,t,bed,wind)
      assert.ok(Number.isFinite(level))
      if(s<1.9)assert.equal(level>bed,head>bed)
      if(wet)assert.ok(level>bed)
      wet=level>bed
    }
    assert.ok(wet)
  }
  assert.ok(current(1080,1.8,5,-.17,0)>.1)
  assert.ok(current(1080,1.8,6,-.17,0)<-.1)
  assert.equal(current(1080,-8,3,shelf(-8),0),0)
})
test('a high wash leaves damp sand above the next smaller waves and drains gradually',()=>{
  const wet=phase=>sandMoisture(1080,phase-1,.389,0)
  assert.ok(wet(1.5)>.97)
  assert.ok(wet(1.95)>.6)
  assert.ok(wet(2.4)<wet(1.95)&&wet(2.4)>wet(3.4)&&wet(3.4)>0)
  assert.ok(Math.abs(wet(1.99999)-wet(2.00001))<.001)
  assert.equal(sandMoisture(1080,1.4,.75,1.74),0)
  for(const name of ['beach','surfCycle','swashHead','sandMoisture'])assert.ok(waves.coastShader.includes('float '+name+'('))
})
test('the wash bends over several metres without short kinks',()=>{
  let bend=0
  for(const wind of [0,1.74])for(let t=0;t<27;t+=.4){
    const edge=x=>swashHead(x,surfCycle(x,t),wind)/.083
    for(let x=1015;x<1255;x+=.5){
      const offset=span=>Math.abs(edge(x)-(edge(x-span)+edge(x+span))/2)
      assert.ok(offset(.5)<.01)
      bend=Math.max(bend,offset(6))
    }
  }
  assert.ok(bend>.3&&bend<1)
})
test('a rising crest cannot darken exposed sand ahead of the visible film',()=>{
  for(const x of [1018,1080,1138,1205])for(const wind of [0,1.74]){
    for(let i=1;i<2000;i++){
      const now=i*.013,turn=surfCycle(x,now)
      if(turn%1>=.4)continue
      const bed=swashHead(x,turn,wind)+.002
      if(bed<0)continue
      assert(beach(x,-bed/.083,now,bed,wind)<bed)
      const last=sandMoisture(x,surfCycle(x,now-.013),bed,wind)
      assert(sandMoisture(x,turn,bed,wind)<=last+1e-6)
    }
  }
})
test('fresh stains wait for the backwash even under a transparent advancing sheet',()=>{
  for(const x of [1018,1080,1138,1205])for(const wind of [0,1.74]){
    for(let i=0;i<8;i++)for(let bed=0;bed<.69;bed+=.013){
      let last=sandMoisture(x,i,bed,wind)
      for(let j=1;j<=99;j++){
        const turn=i+j/100,wet=sandMoisture(x,turn,bed,wind)
        if(j<=40||swashHead(x,turn,wind)>=bed)assert(wet<=last+1e-6)
        last=wet
      }
    }
  }
})

test('the same breaker advances inland and slows on the shallow shelf',()=>{
  const peaks=[]
  for(const s of [13,10,7,5,3,2]){
    // Ignore the receding tail of the preceding wave at the start of the sample.
    const level=i=>beach(1080,s,i/100,shelf(s),0)
    let best=-Infinity,at=0
    for(let i=100;i<575;i++){
      const h=level(i)
      if(h>best&&h>=level(i-1)&&h>level(i+1)){best=h;at=i/100}
    }
    assert.ok(at>0)
    peaks.push(at)
    assert.ok(best<.61*Math.abs(shelf(s)))
  }
  for(let i=1;i<peaks.length;i++)assert.ok(peaks[i]>peaks[i-1])
  assert.ok((peaks[4]-peaks[2])/4>(peaks[1]-peaks[0])/3)
})

test('both sides of Shell Bay have a continuous advancing and receding waterline',()=>{
  for(const [u,v] of [[0,0],[-68,69]]){
    const x=1423.33333+(2*u+v)/Math.sqrt(5),z=2262.66667+(2*v-u)/Math.sqrt(5)
    const levels=Array.from({length:601},(_,i)=>waves.ocean(x,z,i/60,0,.1,0))
    assert.ok(Math.max(...levels)>.14&&Math.min(...levels)<.05)
    for(let i=1;i<levels.length;i++)assert.ok(Math.abs(levels[i]-levels[i-1])<.006)
  }
})
test('newly exposed sand stays dark all the way to the receding edge',()=>{
  for(let turn=0;turn<10;turn++)for(let i=43;i<81;i++){
    const cycle=turn+i/100,bed=swashHead(1080,cycle,0)+.003
    if(bed>.01&&swashHead(1080,turn+.4,0)-bed>.02)
      assert.ok(sandMoisture(1080,cycle,bed,0)>.9)
  }
})
