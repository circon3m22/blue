import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

const original=new URL('../battle.js',import.meta.url), output=new URL('./south-beach-battle-source.js',import.meta.url)
export function deriveSouthBeachBattle(source){
 // Explicit, one-use substitutions keep all gameplay math in the original.
 // If an upstream mechanic moves, fail loudly rather than silently drift.
 const swap=(from,to)=>{
  if(source.split(from).length!==2)throw new Error('Review GOAT beach adapter: '+from)
  source=source.replace(from,()=>to)
 }
 for(const mod of ['effects','weapons','crabs','actors'])swap("'./"+mod+".js'","'../"+mod+".js'")
 swap("import {wildlife} from './wildlife.js'\n",'')
 swap("const fx=effectsSystem(tools),fauna=wildlife(tools),furniture=tools.furniture","const fx=effectsSystem(tools),{fauna,furniture,insideBeach,projectEnemy,toWorld}=tools")
 swap("actors.push({...a,x,z,air:false})","actors.push({...a,...projectEnemy(x,z),air:false})")
 swap("actors.push({...crab(tools,purple),x,z,air:false})","actors.push({...crab(tools,purple),...projectEnemy(x,z,true),air:false})")
 swap("if(o.life)play('tool',p,.42,1.14)","if(o.life){furniture.impact?.(o,p,dir,amount);play('tool',p,.42,1.14)}")
 swap("if(!ignoreGround)for(let f=.2/len;f<fraction;f+=.2/len){\n     if(from.y+f*v.y<height(from.x+v.x*f,from.z+v.z*f)){fraction=f;if(contact)contact.prop=null;break}\n   }","for(let f=.2/len;f<fraction;f+=.2/len){\n     const x=from.x+v.x*f,z=from.z+v.z*f\n     if(!insideBeach(x,z)||!ignoreGround&&from.y+f*v.y<height(x,z)){fraction=f;if(contact)contact.prop=null;break}\n   }")
 swap("const p=a.p,dx=player.x-p.x,dz=player.z-p.z","const p=a.p,dx=player.x-p.x,dz=player.z-p.z,previous=p.clone()")
 swap("if(groundY(p)<-1.31)p.addScaledVector(dir,-dt*2.6)","if(groundY(p)<.21)p.addScaledVector(dir,-dt*2.6)\n       if(!insideBeach(p.x,p.z))p.copy(previous)")
 swap("const orbit=new V(6.6*sin(angle),4.94+.55*sin(angle*2),-5-6.3*cos(angle))","const {x,z}=toWorld(6.6*sin(angle),-5-6.3*cos(angle))\n   const orbit=new V(x,height(x,z)+3.42+.55*sin(angle*2),z)")
 swap("if(a.crab)scuttle(a,dt,player,active,elapsed,height,obstacles,hurt,play)","if(a.crab){\n       const previous=a.p.clone();scuttle(a,dt,player,active,elapsed,height,obstacles,hurt,play)\n       if(!insideBeach(a.p.x,a.p.z)||height(a.p.x,a.p.z)<.10)a.p.copy(previous)\n     }")
 // The source sea datum is -1.52. Korda's is zero; preserve each
 // shoreline threshold relative to mean water, not its absolute value.
 swap("y=max(-1.5,groundY(point))","y=max(.02,groundY(point))")
 swap("return {step,reset,equip,spray,heal()","return {step,reset,equip,spray,actors,showWeapon(show){if(!show)rig.muzzle.parent.visible=false},heal()")
 return '// Generated from ../battle.js by bake-south-beach-battle.mjs. Do not edit by hand.\n'+source
}
export function generate(){
 const code=deriveSouthBeachBattle(readFileSync(original,'utf8'))
 try{if(readFileSync(output,'utf8')===code)return}catch(err){if(err.code!=='ENOENT')throw err}
 writeFileSync(output,code)
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)generate()
