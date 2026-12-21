// Surface physics for the two local, traversable wetlands. No current,
// geometry, global water line or force is authored here: samples come from
// the same terrain/water layer that is rendered by the active wetland.
const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const unit=x=>Number.isFinite(x)?clamp(x):0
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,x)=>{const f=clamp((x-a)/(b-a));return f*f*(3-2*f)}
const blend=(from,to,perSecond,dt)=>mix(from,to,-Math.expm1(-perSecond*dt))
export const SWAMP_MUD_MAX_DEPTH=.62
export const SWAMP_MUD_MIN_SPEED=.46
export const SWAMP_WADE_ENTER=.77
export const SWAMP_WADE_EXIT=.63

export function resetSwampMud(out={}){
 Object.assign(out,{kind:null,id:null,material:null,floor:0,waterY:-Infinity,waterDepth:0,mudDepth:0,
  softness:0,hummock:0,trackHold:0,wet:false,swimming:false,
  speedScale:1,driveRate:15,stopRate:15,sink:0,jumpScale:1,slosh:0,
  rebound:0,deepMud:false,grabSusceptibility:0})
 return out
}
export function swampMudSample(raw,wasSwimming=false,out={}){
 const id=raw?.id??(raw?.kind==='bog'?'marsh':raw?.kind)
 if(id!=='mangrove'&&id!=='marsh')return resetSwampMud(out)
 const isPeatland=id==='marsh',kind=isPeatland?'bog':'mangrove'
 const floor=Number.isFinite(raw.floor)?raw.floor:Number.isFinite(raw.ground)?raw.ground:Number.isFinite(raw.bed)?raw.bed:0
 const waterY=Number.isFinite(raw.waterY)?raw.waterY:-Infinity
 const waterDepth=clamp(waterY-floor,0,9),hummock=unit(raw.hummock)
 const trail=unit(raw.trail)
 const value=Number.isFinite(raw.mudDepth)?raw.mudDepth:SWAMP_MUD_MAX_DEPTH*unit(raw.mud)**1.11
 const mudDepth=clamp(value,0,SWAMP_MUD_MAX_DEPTH)*(1-smooth(.36,.94,hummock))*(1-.74*smooth(.28,.92,trail))
 const explicit=raw.mudKind==='silt'||raw.mudKind==='peat'||raw.mudKind==='deep'?raw.mudKind:null
 const material=explicit??(mudDepth>.39?'deep':isPeatland&&waterDepth<.14?'peat':'silt')
 // Silt is thin and liquid; peat compresses and springs back; deep clay
 // drags even in still water. Joint weights turn the shoulder and mid-depth
 // boundaries into a blend rather than a speed discontinuity when crossed.
 const squish=smooth(.018,.58,mudDepth)
 const sat=smooth(.018,.27,waterDepth)
 const heavy=smooth(.25,.57,mudDepth)
 const deep=heavy*(material==='deep'?1:material==='peat'?.60:.68)
 const peat=unit(raw.peat??(material==='peat'?.87:isPeatland?.48:.23))*(1-.57*sat)
 const liquid=(1-peat)*(1-.54*deep)
 const wet=waterDepth>.024,swimming=waterDepth>(wasSwimming?SWAMP_WADE_EXIT:SWAMP_WADE_ENTER)
 let speedScale=1
 if(swimming)speedScale=mix(.72,1,smooth(.62,1.31,waterDepth))
 else speedScale=Math.max(SWAMP_MUD_MIN_SPEED,1-.115*squish-.105*peat*squish-.39*deep-.28*sat-.055*liquid*sat)
 const sink=swimming?0:Math.min(.168,mudDepth*(.122+.057*peat+.155*deep+(material==='deep'?.017*deep:0)))
 const trackHold=(1-smooth(.012,.17,waterDepth))*smooth(.016,.205,mudDepth)
 const grabDistance=Number.isFinite(raw.pathDistance)?raw.pathDistance:0
 const deepMud=material==='deep'&&raw.soft!==false&&mudDepth>=.36&&waterDepth>=.03&&waterDepth<=.45&&grabDistance>=5
 const slosh=wet?clamp(.24+.54*liquid+.27*deep)*smooth(.025,.17,waterDepth):deep*.46
 const grabSusceptibility=deepMud?smooth(.34,.56,mudDepth)*smooth(.03,.11,waterDepth)*(1-smooth(.33,.45,waterDepth)):0
 Object.assign(out,{kind,id,material,floor,waterY,waterDepth,mudDepth,softness:squish,hummock,trackHold,wet,swimming,
  speedScale,sink,slosh,deepMud,grabSusceptibility,rebound:swimming?0:.043*peat*squish*(1-deep),
  driveRate:swimming?6.2:15-2.7*sat-2.2*peat*squish-4.9*deep,
  stopRate:swimming?6.2:15+3.1*sat+3.5*peat*squish+7.5*deep,
  jumpScale:swimming?1:1-.087*squish-.138*deep})
 return out
}
export function swampMudVelocity(velocity,x,z,baseSpeed,dt,surface){
 // No recovery direction or artificial forward push: an exit is possible
 // in every direction and stopping does not let the mud creep underfoot.
 const length=Math.hypot(x,z),speed=Math.max(0,baseSpeed)/(Math.max(1,length))
 const target=speed*(surface?.speedScale??1)
 const rate=length>.018?surface?.driveRate??15:surface?.stopRate??15
 const t=Number.isFinite(dt)?clamp(dt,0,.1):0
 velocity.x=blend(velocity.x,length>.018?x*target:0,rate,t)
 velocity.z=blend(velocity.z,length>.018?z*target:0,rate,t)
 return velocity
}
export function swampMudSink(current,target,dt){
 const t=Number.isFinite(dt)?clamp(dt,0,.1):0
 return blend(clamp(current,0,.175),clamp(target,0,.168),target>current?9:15,t)
}
