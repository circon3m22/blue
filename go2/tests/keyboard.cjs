const assert=require('node:assert/strict')
const test=require('node:test')
const fs=require('node:fs')
const vm=require('node:vm')
const create=vm.runInNewContext(fs.readFileSync(require.resolve('../keyboard.js'),'utf8')+';keyboardDrive')

test('keyboard ramps equally at different frame rates, brakes quickly and resets',()=>{
  for(const fps of [30,60,120]){
    const drive=create(), keys=new Set(['KeyW'])
    const advance=seconds=>{
      let value
      for(let i=0;i<Math.round(fps*seconds);i++)value=drive.step(keys,1/fps)
      return Array.from(value)
    }
    assert.ok(Math.abs(advance(.1)[1]+.8)<1e-6)
    assert.deepEqual(advance(.1),[0,-1])
    keys.clear()
    assert.ok(drive.step(keys,1/fps)[1]<0)
    assert.deepEqual(advance(.1),[0,0])
    keys.add('ArrowRight')
    assert.deepEqual(advance(.2),[1,0])
    drive.reset()
    keys.clear()
    assert.deepEqual(advance(.1),[0,0])
  }
})
test('keyboard normalizes diagonals and eases through changes in direction',()=>{
  const drive=create(), keys=new Set(['KeyW','ArrowUp','KeyD'])
  for(let i=0;i<12;i++)drive.step(keys,1/60)
  const [x,z]=drive.step(keys,1/60)
  assert.ok(Math.abs(Math.hypot(x,z)-1)<1e-6 && x===-z)
  keys.clear()
  keys.add('KeyA')
  const [nextX,nextZ]=drive.step(keys,1/60)
  assert.ok(nextX>0 && nextX<x && nextZ>z && nextZ<0)
})
