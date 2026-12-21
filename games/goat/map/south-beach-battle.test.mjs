import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {knopik} from '../knopik.js'
import {weapons} from '../weapons.js'
import {terrain,ground} from './terrain.js'
import {shore,wave} from './shore.js'
import {deriveSouthBeachBattle} from './bake-south-beach-battle.mjs'
import {mountSouthBeachBattle,isSouthBeach,southMiniPoint} from './south-beach-battle.js'
import {resort} from './resort.js'

const raw=f=>readFileSync(new URL(f,import.meta.url),'utf8')
test('the combat port reuses the full original implementation with explicit local revisions',()=>{
 const original=raw('../battle.js')
 assert.equal(deriveSouthBeachBattle(original),raw('./south-beach-battle-source.js'))
 for(const action of ['strike','advanceRounds','advanceBombs','arc','explode','groundAI','hurt','reload','updateMagazine','shoot'])
  assert.match(original,new RegExp('function '+action+'\\b'))
 const adapted=deriveSouthBeachBattle(original)
 assert.match(adapted,/height\(a\.p\.x,a\.p\.z\)<\.10/)
 assert.match(adapted,/groundY\(p\)<\.21/)
 assert.match(adapted,/y=max\(\.02,groundY\(point\)\)/)
 assert.deepEqual(weapons.map(w=>[w.name,w.capacity??0]),[['Лапа',0],['Пистолет',17],['Дубинка',0],['УЗИ',32]])
 assert.throws(()=>deriveSouthBeachBattle(original.replace('const fx=effectsSystem(tools)','const fx  =effectsSystem(tools)')),/Review GOAT beach adapter/)
})

test('translated encounter and pickup sites stay in the original south walking area',()=>{
 for(const z of [-18,-14,0,9,16,24,33])for(const x of [-15,-8,0,8,15]){
  const p=southMiniPoint(x,z)
  assert(isSouthBeach(p.x,p.z))
  assert.equal(p.x,1080+x)
 }
 assert(!isSouthBeach(883,shore(883)))
 assert(!isSouthBeach(2110,1660))
 assert(!isSouthBeach(1080,shore(1080)+39.01))
})

test('actual ported battlefield health, weapons, cross-water restriction and furniture lifecycle',()=>{
 const saved={document:globalThis.document,innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight}
 const node=()=>({textContent:'',hidden:false,style:{},classList:{toggle(){}},querySelector(){return node()},setAttribute(){},toggleAttribute(){}})
 const dom={},scene=new T.Scene()
 terrain(scene) // construct WebGL buffers before installing the HUD stub
 const get=id=>dom[id]??=node()
 globalThis.document={querySelector:s=>get(s.slice(1)),getElementById:get,querySelectorAll:()=>[node(),node(),node()]}
 globalThis.innerWidth=720;globalThis.innerHeight=405
 try{
  const {dog,head,arms}=knopik(scene),played=[]
  const group=(parent,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a}
  const audio={play(...args){played.push(args)}}
  const town=resort(scene,audio)
  const x=1080,z=shore(x)-14.5
  dog.position.set(x,ground(x,z),z)
  let wakes=0
  const water={wake(){wakes++},reset(){},surface:wave,blast(){wakes++}}
  const battle=mountSouthBeachBattle({scene,group,water,town,dog,head,arms,audio,revive(){}})
  battle.setActive(true);battle.reset()
  assert.equal(get('left').textContent,'13 врагов')
  assert.equal(get('count').textContent,'0 / 5')
  assert.equal(get('ammo').textContent,'17 / ∞')
  const camera=new T.PerspectiveCamera(48,720/405,.06,220)
  camera.position.set(x,dog.position.y+2,z-6);camera.lookAt(x,dog.position.y+1,z);camera.updateMatrixWorld(true)
  let t=0
  const frame=(overrides={})=>{t+=.05;scene.updateMatrixWorld(true);battle.step(.05,t,camera,{touch:true,...overrides})}
  battle.setPeace(true)
  assert.equal(get('left').textContent,'Прогулка')
  battle.equip(3);assert.equal(get('ammo').textContent,'32 / ∞')
  for(let i=0;i<8;i++)frame({fire:true})
  const spent=Number.parseInt(get('ammo').textContent,10)
  assert(spent>0&&spent<32)
  battle.equip(1);assert.equal(get('ammo').textContent,'17 / ∞')
  battle.equip(3);assert.equal(get('ammo').textContent,spent+' / ∞')
  for(let i=0;i<12;i++)frame({fire:true,swim:true})
  assert.equal(get('ammo').textContent,spent+' / ∞')
  battle.reload();for(let i=0;i<40;i++)frame()
  assert.equal(get('ammo').textContent,'32 / ∞')
  const chair=town.furniture.props.find(o=>!o.pole&&Math.abs(o.base.x-x)<12)
  assert(chair)
  assert.equal(chair.life,2)
  assert(town.obstacles.includes(chair.collider))
  town.furniture.breakProp(chair)
  assert(!town.obstacles.includes(chair.collider))
  assert(town.furniture.isBroken(chair.matrix))
  battle.reset()
  assert(town.obstacles.includes(chair.collider))
  assert.equal(chair.life,2)
  assert(played.some(row=>row[0]==='rattle'))
  assert(Number.isInteger(wakes))
 }finally{
  for(const [k,v] of Object.entries(saved)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}
 }
})
