import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {knopik} from '../knopik.js'
import {swampBattle} from './swamp-battle-source.js'

function arena(callback){
 const saved={document:globalThis.document,innerWidth:globalThis.innerWidth,innerHeight:globalThis.innerHeight}
 const dom={},hearts=[],played=[],damage=[],scene=new T.Scene()
 const node=()=>{const tokens=new Set();return {textContent:'',hidden:false,style:{},tokens,classList:{toggle(k,on){if(on)tokens.add(k);else tokens.delete(k)}},querySelector(){return node()},setAttribute(){},toggleAttribute(){}}}
 for(let i=0;i<3;i++)hearts.push(node())
 const get=id=>dom[id]??=node(),alive=()=>hearts.filter(h=>!h.tokens.has('empty')).length
 globalThis.document={querySelector:s=>get(s.slice(1)),querySelectorAll:s=>{assert.equal(s,'.heart');return hearts}}
 globalThis.innerWidth=720;globalThis.innerHeight=405
 try{
  const {dog,head,arms}=knopik(scene),cursor=new T.Vector2(),point=new T.Vector3(0,.84,1.12)
  const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,8,6),poly=new T.DodecahedronGeometry(1),axis=new T.Vector3(0,1,0)
  const group=(parent,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);parent.add(a);return a}
  const material=new T.MeshLambertMaterial({color:0xffffff})
  const mesh=(g,geometry,x,y,z,w=1,h=1,d=1)=>{const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m);return m}
  const box=(g,c,...a)=>mesh(g,cube,...a),blob=(g,c,...a)=>mesh(g,poly,...a),ball=(g,c,...a)=>mesh(g,sphere,...a)
  const tube=(g,c,x,y,z,rt,rb,h,n=12)=>mesh(g,new T.CylinderGeometry(rt,rb,h,n),x,y,z)
  const rod=(g,c,a,b,r)=>{const v=b.clone().sub(a),m=tube(g,c,...a.clone().lerp(b,.5),r,r,v.length(),8);m.quaternion.setFromUnitVectors(axis,v.normalize());return m}
  const no=()=>{},sea={visible:false,surface:()=>-.6,wake:no,blast:no,reset:no}
  let revives=0,t=0,expose=true
  const target={worm:true,hp:3,p:point,radius:.52,centerOffset:0,damage(n){damage.push(n);return true}}
  const battle=swampBattle({scene,dog,head,arms,group,box,ball,blob,tube,rod,
   height:()=>0,sea,reefs:[],furniture:{props:[],reset:no,breakProp:no},fauna:{rabbits:[],reset:no,tick:no,frighten:no},
   bushes:{impulse:no},obstacles:[],insideBeach:()=>true,status:peace=>peace?'Прогулка':'Мангры',
   targets:()=>expose?[target]:[],audio:{play(id){played.push(id)}},revive(){revives++;dog.position.set(1,0,0)}})
  const camera=new T.PerspectiveCamera(48,720/405,.06,220)
  camera.position.set(0,1.91,-4.25);camera.lookAt(0,.73,3);camera.updateMatrixWorld(true)
  function step(seconds,overrides={}){
   for(let i=0;i<Math.round(seconds/.02);i++){
    t+=.02;scene.updateMatrixWorld(true)
    battle.step(.02,{time:t,camera,cursor,fire:false,touch:true,moving:false,rolling:false,swim:false,...overrides})
   }
  }
  battle.reset();step(.02)
  callback({damage,played,battle,step,get,alive,dog,point,get revives(){return revives},hide(){expose=false}})
 }finally{
  for(const [k,v] of Object.entries(saved)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}
 }
}

test('generated wetland combat uses all original weapon slots and actually damages only supplied targets',()=>arena(a=>{
 const {battle,step,get,damage}=a
 assert.equal(get('left').textContent,'Мангры');assert.equal(a.alive(),3);assert.equal(get('ammo').textContent,'17 / ∞')
 battle.equip(0);assert.equal(get('ammo').textContent,'Лапа');step(.28,{fire:true});assert.deepEqual(damage,[1]);step(.20)
 battle.equip(2);assert.equal(get('ammo').textContent,'Дубинка');step(.52,{fire:true});assert.deepEqual(damage,[1,2]);step(.20)
 battle.equip(1);step(.10,{fire:true});assert.equal(get('ammo').textContent,'16 / ∞');assert.deepEqual(damage,[1,2,1]);step(.20)
 battle.equip(3);assert.equal(get('ammo').textContent,'32 / ∞');step(.08,{fire:true});assert.equal(get('ammo').textContent,'31 / ∞');assert.deepEqual(damage,[1,2,1,1]);step(.20)
 battle.reload();step(.12);assert.match(get('ammo').textContent,/^Смена/)
 step(2,{swim:true,fire:true});assert.match(get('ammo').textContent,/^Смена/)
 step(2);assert.equal(get('ammo').textContent,'32 / ∞')
 // A real throw uses the same authored grenade path and arrives at the target.
 a.point.z=5.81;battle.start();step(.10);battle.toss();step(.80);assert.deepEqual(damage,[1,2,1,1,4])
 a.hide();a.point.z=1.12;step(.2,{fire:true});assert.deepEqual(damage,[1,2,1,1,4])
 assert.equal(get('left').textContent,'Мангры');assert.equal(a.alive(),3)
}))

test('swamp battle locks damage while rolling and revives the local avatar exactly once',()=>arena(a=>{
 const {battle,step,get,damage}=a
 step(.1,{rolling:true});assert.equal(battle.hurt(),undefined);assert.equal(a.alive(),3)
 step(.02);assert.equal(battle.hurt(),true);assert.equal(a.alive(),2);assert.equal(battle.hurt(),undefined)
 step(1.50);assert.equal(battle.hurt(),true);assert.equal(a.alive(),1)
 step(1.50);assert.equal(battle.hurt(),true);assert.equal(a.alive(),0)
 step(.02);assert.equal(a.alive(),3);assert.equal(a.revives,1);assert.equal(a.dog.position.x,1)
 assert.equal(battle.hurt(),undefined);step(2.40);assert.equal(a.revives,1)
 battle.peaceful(true);assert.equal(get('left').textContent,'Прогулка');battle.equip(3);step(.7,{fire:true});assert.deepEqual(damage,[])
 battle.peaceful(false);assert.equal(get('left').textContent,'Мангры');assert.equal(a.alive(),3)
}))
