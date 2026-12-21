import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {deriveSouthBeachBattle} from './bake-south-beach-battle.mjs'
const original=new URL('../battle.js',import.meta.url), output=new URL('./swamp-battle-source.js',import.meta.url)
export function deriveSwampBattle(prototype){
 // The auto-generated beach adapter is the same tested projectile/gesture/HUD
 // core. Copy those mechanics without changing its source or its game state.
 let source=deriveSouthBeachBattle(prototype)
 const swap=(from,to)=>{if(source.split(from).length!==2)throw new Error('Review swamp battle adapter: '+from.slice(0,100));source=source.replace(from,()=>to)}
 swap('// Generated from ../battle.js by bake-south-beach-battle.mjs. Do not edit by hand.','// Generated from ../battle.js by bake-swamp-battle.mjs. Do not edit by hand.')
 swap("import {crab,scuttle} from '../crabs.js'\n",'')
 swap("import {models} from '../actors.js'\n",'')
 swap('export function battle(tools){','export function swampBattle(tools){')
 swap(' const {sahur,skebob}=models(tools)\n','')
 swap(' const fx=effectsSystem(tools),{fauna,furniture,insideBeach,projectEnemy,toWorld}=tools',' const fx=effectsSystem(tools),{fauna,furniture,insideBeach}=tools')
 const spawns=/ for\(const \[x,z\] of \[\[-1\.8,-3\.75\][\s\S]*? for\(const a of actors\)\{scene\.add\(a\.root\);a\.p=a\.root\.position\}\n/
 const old=source.match(spawns)?.[0];if(!old)throw new Error('Review mini-island foe placement')
 swap(old,' // Wetland foes are injected by the local rare encounter controller.\n')
 const localAI=/ function groundAI\(a,i,dt,d\)\{[\s\S]*?(?= function step\(dt,input\)\{)/.exec(source)?.[0]
 if(!localAI)throw new Error('Review mini-island AI blocks');swap(localAI,'')
 const localTick=/   actors\.forEach\(\(a,i\)=>\{[\s\S]*?(?=   if\(busy\))/.exec(source)?.[0]
 if(!localTick)throw new Error('Review mini-island AI tick');swap(localTick,'')
 swap("   const left=actors.filter(a=>a.hp>0).length\n   $('#left').textContent=peaceful?'Прогулка':!left?'Бухта спасена!':left+' враг'+(left===1?'':left>1&&left<=4?'а':'ов')", "   const status=$('#left'),label=tools.status(peaceful)\n   if(status.textContent!==label)status.textContent=label")
 swap('   if(!a.hp||peaceful&&!a.rabbit)return',`   if(a.worm){
     if(!peaceful&&a.hp>0&&a.damage(dmg)){
       const at=point||center(a)
       burst(at,5,[0x9a8748,0x63533e,0xd7b66c],2.55);play('choppy',at,.4,.8)
     }
     return
   }
   if(!a.hp||peaceful&&!a.rabbit)return`)
 swap('   health--;hurtTimer=.4;immune=1.48;update();play(\'cracky\',player,.42,.78);play(\'yelp\',player,.85,1.17);$(\'#hurt\').style.opacity=1', "   health--;hurtTimer=.4;immune=1.48;update();play('cracky',player,.42,.78);play('yelp',player,.85,1.17);$('#hurt').style.opacity=1;return true")
 swap(' const center=a=>a.p.clone().add(new V(0,a.air?.06:a.rabbit?.25:a.crab?.26:1,0))',' const center=a=>a.p.clone().add(new V(0,a.worm?(a.centerOffset??.48):a.air?.06:a.rabbit?.25:a.crab?.26:1,0))')
 swap('   if(!peaceful)for(const a of actors)if(a.hp)yield a','   if(!peaceful)for(const a of tools.targets())if(a.hp>0)yield a')
 swap('t=to.dot(dir),r=a.air?.57:a.rabbit?.31:a.crab?.42:.55','t=to.dot(dir),r=a.worm?(a.radius??.65):a.air?.57:a.rabbit?.31:a.crab?.42:.55')
 swap("   else if(!peaceful&&!cleared&&actors.every(a=>a.hp<=0)){\n     cleared=true;mark.visible=false;play('action4',player,.28,1.3)\n   }",'')
 swap('return {step,reset,equip,spray,actors,showWeapon(show){if(!show)rig.muzzle.parent.visible=false},heal()',"return {step,reset,equip,hurt,refreshHUD(){update();updateMagazine(0)},showWeapon(show){if(!show){rig.muzzle.parent.visible=false;rig.light.intensity=0;mark.visible=false}},heal()")
 return source
}
export function generateSwampBattle(){
 const bytes=deriveSwampBattle(readFileSync(original,'utf8'))
 try{if(readFileSync(output,'utf8')===bytes)return}catch(e){if(e.code!=='ENOENT')throw e}
 writeFileSync(output,bytes)
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)generateSwampBattle()
