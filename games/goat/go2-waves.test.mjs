import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
const wave=runInNewContext(readFileSync(new URL('../../go2/waves.js',import.meta.url),'utf8')+'\nIslandWaves',{Math})

test('waves slow towards shore and cross the change of slope continuously',()=>{
  for(const k of [.324,.492]){
    const phase=s=>wave.travelPhase(k,s)
    const speed=s=>Math.sqrt(9.81*k)*.002/(phase(s+.001)-phase(s-.001))
    assert.ok(speed(1)<speed(7)&&speed(7)<speed(22))
    assert.ok(Math.abs(speed(140)-Math.sqrt(9.81/k))<.01)
    assert.ok(Math.abs(speed(9.002)-speed(8.998))<.005)
  }
})

test('run-up and draining leave a single moving waterline on the southern shelf',()=>{
  for(const wind of [0,1])for(const x of [1050,1080,1100]){
    let low=Infinity,high=-Infinity
    for(let i=0;i<180;i++){
      let wet=false
      for(let j=-80;j<=90;j++){
        const s=j*.1,bed=-s*(j<0?.083:.094)
        const y=wave.beach(x,s,i*.11,bed,wind)
        assert.ok(Number.isFinite(y))
        if(y>bed&&!wet){low=Math.min(low,s);high=Math.max(high,s);wet=true}
        if(wet)assert.ok(y>=bed,'detached wave at '+[x,s,i])
      }
      assert.ok(wet)
    }
    assert.ok(low<0&&high>0)
  }
})

test('wreck has stronger swell, wind adds energy and shallow depths limit amplitude',()=>{
  function energy(x,z,wind){
    let sum=0
    for(let i=0;i<1200;i++){
      const y=wave.ocean(x,z,i*.05,27,-10,wind)
      sum+=y*y
      assert.ok(Math.abs(wave.ocean(x,z,i*.05,1,-.2,wind))<.27)
    }
    return sum
  }
  assert.ok(energy(1470,2603,0)>2*energy(1300,2510,0))
  assert.ok(energy(1470,2603,1)>energy(1470,2603,0))
})

test('impact has a trough and attenuates with distance and time',()=>{
  assert.ok(wave.impulse(1,0)<0)
  assert.ok(wave.impulse(4.4,1)<wave.impulse(0,0))
  assert.equal(Math.abs(wave.impulse(5,1.6)),0)
})

test('damped hull follows the water independently of frame rate',()=>{
  function response(fps){
    const step=wave.spring()
    step(0,0,10)
    let y
    for(let i=0;i<fps/2;i++)y=step(1,1/fps,10)
    return y
  }
  assert.ok(response(30)>.94&&response(30)<1)
  assert.ok(Math.abs(response(30)-response(120))<1e-10)
})
