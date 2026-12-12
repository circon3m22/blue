/** One quality tier drives every scene. Simulation, collision and rewards never depend on it. */
export type GraphicsQuality='low'|'medium'|'high'|'very-high'|'ultra';
export type FpsPosition='bottom'|'top';
/** The Ultra render ID is retained for existing saves, shaders and CSS. The
 * player-facing High preset selects that complete pipeline. */
export const GRAPHICS_QUALITIES=[
 {id:'low',title:'Низкая',tag:'Скорость',detail:'Минимум деталей и эффектов. Максимальная скорость.'},
 {id:'medium',title:'Средняя',tag:'Баланс',detail:'Чёткая пиксельная графика и лёгкие эффекты.'},
 {id:'ultra',title:'Высокая',tag:'Максимум',detail:'Объёмный свет, туман, отражения и полная детализация.'},
] as const;
export type GraphicsPreset=typeof GRAPHICS_QUALITIES[number]['id'];
export const sanitizeGraphicsQuality=(value:unknown):GraphicsQuality=>value==='low'||value==='high'||value==='very-high'||value==='ultra'?value:'medium';
export const sanitizeFpsPosition=(value:unknown):FpsPosition=>value==='top'?'top':'bottom';
export function migrateGraphicsQuality(value:unknown,world:unknown,runner:unknown):GraphicsPreset{
 if(value==='low'||value==='medium'||value==='ultra')return value;
 if(value==='high'||value==='very-high')return 'ultra';
 if(world==='extreme'||runner==='extreme'||world==='cinematic'||runner==='cinematic'||world==='ultra'||runner==='ultra')return 'ultra';
 if(world==='fast'||runner==='fast')return 'low';
 return 'medium';
}
export function graphicsModes(quality:GraphicsQuality){
 return quality==='ultra'?{world:'extreme' as const,runner:'extreme' as const}:quality==='very-high'?{world:'cinematic' as const,runner:'cinematic' as const}:quality==='high'?{world:'ultra' as const,runner:'ultra' as const}:quality==='low'?{world:'fast' as const,runner:'fast' as const}:{world:'soft' as const,runner:'auto' as const};
}
export const VISUAL_PROFILES={
 low:{detail:0,particles:.15,lighting:false,premium:false,runnerDistance:330,pixelRatio:.65},
 medium:{detail:1,particles:.25,lighting:false,premium:false,runnerDistance:440,pixelRatio:1},
 high:{detail:2,particles:1,lighting:true,premium:false,runnerDistance:600,pixelRatio:3},
 'very-high':{detail:3,particles:1,lighting:true,premium:true,runnerDistance:600,pixelRatio:3.5},
 ultra:{detail:4,particles:1,lighting:true,premium:true,runnerDistance:650,pixelRatio:4},
} as const;
let current:GraphicsQuality='medium';
let requested:GraphicsQuality='medium';
const qualityCaps=new Map<symbol,'medium'|'low'>();
let fpsLimit:30|45|60|120=60;
export const getVisualFpsLimit=()=>fpsLimit;
export function setVisualFpsLimit(value:30|45|60|120){fpsLimit=value===30||value===45||value===120?value:60;}
const listeners=new Set<()=>void>();
export const getGraphicsQuality=()=>current;
export const getVisualProfile=()=>VISUAL_PROFILES[current];
export const subscribeGraphicsQuality=(change:()=>void)=>{listeners.add(change);return()=>{listeners.delete(change);};};
function publishGraphicsQuality(){
 let next=requested;
 for(const cap of qualityCaps.values()){
  if(cap==='low')next='low';
  else if(next!=='low')next='medium';
 }

 if(typeof document!=='undefined')document.documentElement.dataset.knopikGraphics=next;
 if(next===current)return;
 current=next;for(const change of listeners)change();
}

/** A temporary scene budget never writes the user's saved preference. */
export function setGraphicsQuality(value:GraphicsQuality){requested=sanitizeGraphicsQuality(value);publishGraphicsQuality();}
export function setSceneQualityCap(owner:symbol,cap:'medium'|'low'|null){
 if(cap===null)qualityCaps.delete(owner);else qualityCaps.set(owner,cap);
 publishGraphicsQuality();
}
