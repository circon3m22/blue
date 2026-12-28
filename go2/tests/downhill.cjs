const test=require('node:test')
const assert=require('node:assert/strict')
const script=require('node:fs').readFileSync(__dirname+'/../downhill.js','utf8')
const film=require('node:vm').runInNewContext(script+';Downhill')

test('ski shots turn the camera, brake before the bank and return control',()=>{
  let spray=0,tracks=0
  const p={x:0,y:0,angle:0}
  const game={time:0,chapter:'descent',player:p,clearInput(){},changeChapter(n){this.chapter=n},
    field:{height:()=>2,carveSkis(){tracks++}}}
  const ski={onSkis:true,seconds:0,canStand:()=>true,nextSpray:0,
    mark(p){this.lastTrack={...p}},spray(){spray++},park(p){this.parked={...p}}}
  const step=()=>{
    game.time+=.05
    return film.direct(game,ski,.05,()=>1000)
  }
  for(let i=0;i<56;i++)step()
  assert.equal(film.frame(game),1)
  assert(!step())
  p.y=830;ski.speed=420
  for(let i=0;i<50;i++)step()
  assert.equal(game.chapter,'river')
  assert.equal(film.frame(game),0)
  assert.equal(ski.speed,0)
  assert(spray>5&&tracks>4)
  assert(ski.parked.y<950&&ski.parked.y>830)
})
test('avalanche follows the field, mixes snow and mist and settles',()=>{
  const output=[]
  const draw=t=>film.slide({strength:1,direction:-1},t,t=>Math.min(t,1),
    (_,u)=>u*100,(_,u)=>u*180,(x,y)=>10+x/100-y/100,(...args)=>output.push(args),36)
  draw(.75)
  assert(output.some(p=>p[4])&&output.some(p=>!p[4]))
  for(const [x,y,z,size] of output)assert(y>=10+x*.36-z*.36&&size>0)
  output.length=0;draw(3.45);assert.equal(output.length,0)
})
