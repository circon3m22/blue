const test=require('node:test')
const assert=require('node:assert/strict')
const T=require('node:module').createRequire(__dirname+'/../../games/goat/package.json')('three')
const load=(file,name)=>require('node:vm').runInNewContext(require('node:fs').readFileSync(__dirname+'/../'+file+'.js','utf8')+';'+name)
const spill=load('blast','fuelSpill')
const {beach}=load('waves','IslandWaves')
const lighting=load('lightscape','islandLight')
const point=x=>new T.Vector3(x,0,0)

test('a wave extinguishes individual patches, their damage and their light permanently',()=>{
  let line=-10
  const fx=spill(T,new T.Scene(),point(0),()=>0,p=>p.x<line ? .05 : -.04)
  const clock={value:0},lights=lighting(T,clock)
  lights.flash('fire',point(0),fx.light)
  const step=t=>{clock.value=t;const visible=fx.update(t);lights.update();return visible}
  assert.ok(step(.4))
  assert.ok(fx.burns(point(-1),.4)&&fx.burns(point(1),.4))
  assert.equal(lights.uniforms.lightCount.value,1)
  line=0
  step(.55)
  assert.ok(!fx.burns(point(-1),.55)&&fx.burns(point(1),.55))
  assert.ok(lights.uniforms.lamps.value[0].x>.5)
  line=-10
  step(.7)
  assert.ok(!fx.burns(point(-1),.7)&&fx.burns(point(1),.7))
  line=10
  assert.ok(step(.9),'steam after last patch')
  assert.equal(lights.uniforms.lightCount.value,0)
  line=-10
  assert.ok(!fx.burns(point(1),1))
  assert.ok(!step(1.8))
})

test('real south beach run-up on a slope quenches a dry spill before it expires',()=>{
  let time=0
  const floor=p=>-.083*p.z,water=p=>beach(p.x,p.z,time,floor(p),0)
  const p=new T.Vector3(1080,.083,-1)
  while(time<6 && (water(p)>p.y || beach(p.x,p.z,time+.5,p.y,0)>p.y))time+=.05
  assert.ok(time<6)
  const fx=spill(T,new T.Scene(),p,floor,water)
  const start=time
  let lit=false,quenched=false
  for(let age=0;age<4.6;age+=.025){
    time=start+age
    fx.update(age)
    if(age>.25&&fx.burns(p,age))lit=true
    if(lit&&water(p)>p.y+.001){
      assert.ok(!fx.burns(p,age))
      quenched=true
    }
  }
  assert.ok(lit&&quenched)
})
