// The port has its own camera and game state, but not a second set of Knopik/car art.
import {Puppet,type BeachPoseFrame} from '../lab/actor';
import {BuggyArt,type BuggyTiles,type BuggyModel} from '../lab/buggy-art';
import type {Sprite} from '../lab/batch';
import {ACTOR,DEPTH,stride,TAU} from '../lab/math';
import {rollDuration,rollTransform} from '../lab/roll';
import type {IslandSession} from './session';
import {missionEpisode} from './missions';
import {coastHeight,coastPhase,tideHeight} from './coast-art';
import {terrainAt} from './world-geo.mjs';

type WaterPose={swim?:{swimming:boolean};swimStroke?:number};
const openWaterPose=(s:IslandSession)=>!s.buggy.riding&&!s.hud.autoRide&&!missionEpisode(s.mission);
// A small treading baseline keeps the beach stroke alive while stationary;
// travel adds to its cadence instead of replacing it with a walk cycle.
const swimPhase=(s:IslandSession&WaterPose)=>s.time*2.8+2*(s.swimStroke??0);
const surfaceView=(s:IslandSession&WaterPose)=>{
  const exposed=openWaterPose(s);
  const swimming=exposed&&!!s.swim?.swimming;
  const water=exposed?Math.max(0,Math.min(1,s.surface.immersion)):0;
  const sand=exposed&&!swimming?s.surface.sink:0;
  return {swimming,water,sand};
};
/** Cast a contact shadow onto the ground pass, never onto the rotating rig.
 *  Called in unprojected world units before foreground props. */
export function drawPortActorShadow(g:CanvasRenderingContext2D,s?:IslandSession&WaterPose){
  if(!s?.player||s.buggy?.riding||s.hud?.autoRide||s.swim?.swimming)return;
  const {x,y}=s.player,depth=s.mission&&missionEpisode(s.mission)?0:s.surface?.immersion??0;
  if(depth>.34)return;
  const alpha=(1-Math.max(0,depth-.025)/.315)*.31;
  if(alpha<.012)return;
  const xc=Math.round(x)+2,yc=Math.round(y)+1,t=s.time??0;
  // Only test the wet edge. Footprints on bridges are on the deck even if
  // the shoreline tile underneath it has a negative bed height.
  const dry=(xx:number,yy:number)=>{
    if(depth<.02)return true;
    const floor=terrainAt(xx,yy,s);
    return floor==='bridge'||floor==='trail'||floor!=='water'&&coastHeight(xx,yy)+tideHeight(coastPhase(xx,yy),t)>=-2;
  };
  g.save();g.fillStyle='#4a394a';g.globalAlpha*=alpha;
  for(let row=-4;row<=4;row++){
    const width=Math.round(14*Math.sqrt(1-row*row/24)),yy=yc+row;
    if(depth<.02){g.fillRect(xc-width,yy,2*width+1,1);continue;}
    for(let i=-width;i<=width;i+=2)if(dry(xc+i,yy))g.fillRect(xc+i,yy,Math.min(2,width-i+1),1);
  }
  g.restore();
}

// Preserve the design-unit scale used by the story rig. In the original beach the
// car's pixel scale is the actor's unit scale divided by ACTOR; keep that ratio.
const rigUnit=77/108,artUnit=rigUnit/ACTOR;
type Tile=Sprite&{canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D};
function tile(w:number,h:number,ox:number,oy:number,u:number):Tile{
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  return {canvas,ctx:canvas.getContext('2d')!,w,h,ox,oy,u,v:0};
}
class IslandCar {
  art=new BuggyArt();
  slots=new Map<string,Tile>();
  seat={x:0,y:0};
  model:BuggyModel={x:0,y:0,driving:false,yaw:-Math.PI/2,steer:0,bank:0,pitch:0,heave:0,
    wheels:[[-24,-21],[-24,21],[24,-21],[24,21]].map(([f,s])=>({f,s,z:0,spin:0}))};
  // This sink receives exactly the two images the original BuggyArt would upload to
  // its atlas. There is no second illustration, fullscreen texture or pixel readback.
  sink:BuggyTiles={
    atlas:{add:(id,w,h,ox,oy)=>{
      let t=this.slots.get(id);if(!t){t=tile(w,h,ox,oy,this.slots.size);this.slots.set(id,t);}return t;
    }},
    update:(slot,data)=>(slot as Tile).ctx.putImageData(data,0,0),
    draw:()=>{}
  };
  private stamp='';
  update(s:IslandSession){
    const car=s.buggy,old=this.model;
    // Calibrate the actual physics pose to art pixels, not travel distance or
    // input direction. Reverse uses signed wheel rotation, including the
    // inner and outer tyres' individual phases while cornering.
    const quant=(n:number,s:number)=>Math.round(n/s)*s;
    const angle=(a:number,s:number)=>quant(Math.atan2(Math.sin(a),Math.cos(a)),s);
    const yaw=angle(car.yaw,TAU/192),steer=quant(car.steer,.02),heave=quant(car.heave,.2);
    const pitch=quant(car.pitch,.005),bank=quant(car.bank,.005);
    const wheels=car.wheels.map(w=>({f:w.f,s:w.s,z:quant(w.z,.2),spin:angle(w.spin,TAU/64)}));
    const stamp=[yaw,steer,heave,pitch,bank,car.riding,...wheels.flatMap(w=>[w.f,w.s,w.z,w.spin])].join('/');
    if(this.stamp!==stamp){
      this.stamp=stamp;
      // BuggyArt also checks object identity. Replace only on a changed pixel
      // pose so wheel suspension can invalidate an unchanged chassis sprite.
      this.model={x:car.x,y:car.y,driving:car.riding,yaw,steer,heave,pitch,bank,wheels};
    }else{old.x=car.x;old.y=car.y;}
    this.art.draw(this.sink,this.model,false);
    this.seat=this.art.seat;
  }
}
const cars=new WeakMap<object,IslandCar>();
const carFor=(s:IslandSession)=>{
  let car=cars.get(s.buggy);if(!car){car=new IslandCar();cars.set(s.buggy,car);}return car;
};
/** Draw at the car's world-space origin, independently of the car's depth. */
export function drawIslandBuggyShadow(g:CanvasRenderingContext2D,s:IslandSession){
  const yaw=s.buggy.yaw;g.save();g.scale(artUnit,artUnit/DEPTH);
  g.fillStyle='#59444848';g.beginPath();g.ellipse(3,3,Math.abs(Math.cos(yaw))*11+23,Math.abs(Math.sin(yaw))*11+12,0,0,TAU);g.fill();g.restore();
}
/** The same native mesh is used wherever the sorted pass puts the buggy. */
export function drawIslandBuggy(g:CanvasRenderingContext2D,s:IslandSession,paintShadow=true){
  if(paintShadow)drawIslandBuggyShadow(g,s);
  const car=carFor(s);car.update(s);
  const t=car.slots.get('buggy')!;g.save();g.scale(artUnit,artUnit/DEPTH);
  g.imageSmoothingEnabled=false;g.drawImage(t.canvas,-t.ox,-t.oy);g.restore();
}
export class PortActor {
  puppet:Puppet;
  frame:BeachPoseFrame={time:0,gait:0,run:0,sink:0,steps:0,swimming:false,gun:'glock',sinceShot:10,punch:0,
    moveX:0,moveY:0,land:0,winter:false,armed:false,pump:0,reloadPhase:0,roll:0,buggy:{steer:0},bursts:{wait:0}};
  private front:HTMLCanvasElement|null=null;
  private tails:SVGElement[];
  private previousTime=0;
  private reducedMotion=false;
  constructor(private svg:SVGSVGElement){
    this.puppet=new Puppet(svg);this.puppet.world=this.frame;
    // The shared rig still uses this path on land in its other games.
    // Hide it here only, since on Korda the World paints the shadow.
    svg.querySelector<SVGElement>('[data-knopik-shadow]')?.style.setProperty('display','none');
    this.tails=Array.from(svg.querySelectorAll<SVGElement>('[data-knopik-tail]'));
  }
  dispose(){this.front?.remove();this.front=null;}
  private showLayer(t:Tile,left:number,top:number,k:number){
    // Reuse the rasterizer's front canvas directly; no per-frame copying or encoding.
    if(this.front!==t.canvas){
      this.dispose();this.front=t.canvas;t.canvas.setAttribute('aria-hidden','true');
      t.canvas.className='kd-buggy-depth';this.svg.insertAdjacentElement('afterend',t.canvas);
    }
    this.front.style.cssText='position:absolute;pointer-events:none;image-rendering:pixelated;z-index:1;'
      +'left:'+left+'px;top:'+top+'px;width:'+t.w*k+'px;height:'+t.h*k+'px;';
  }
  place(s:IslandSession,left:number,top:number,zoom:number){
    const p=s.player,car=cars.get(s.buggy),riding=s.buggy.riding;
    const anchor=riding?s.buggy:p,ax=(anchor.x-left)*zoom,ay=(anchor.y-top)*zoom*DEPTH;
    const seat=riding&&car?car.seat:{x:0,y:0},k=zoom*artUnit;
    const {swimming,water,sand}=surfaceView(s);
    // The water plane is fixed at ground Y. Lower the body and independently
    // cut away the portion below the surface (including any roll/leg transform).
    const stroke=swimPhase(s);
    const bob=swimming&&!this.reducedMotion?Math.sin(stroke*2)*.9:0;
    const sink=swimming?17+water*10+bob:water*10+sand*2.7;
    const clip=swimming||water>.06?'clip-path:inset(0 0 '+(Math.round((82*19/115+sink-1.6)*zoom))+'px 0);':'';
    this.svg.style.cssText='left:'+(ax+seat.x*k)+'px;top:'+(ay+seat.y*k+sink*zoom)+'px;width:'+(77*zoom)+'px;height:'+(82*zoom)+'px;filter:none;'+clip;
    this.svg.dataset.swimming=String(swimming);
    if(this.svg.dataset.seated!==String(riding)){
      this.svg.dataset.seated=String(riding);for(const t of this.tails)t.style.visibility=riding?'hidden':'';
    }
    // The parked buggy participates only in the world's prop depth pass.
    // The sole DOM layer is the front half of the occupied cab, bridging
    // the front and back of the native mesh around the live SVG driver.
    const cab=riding?car?.slots.get('buggy-front'):null;
    if(cab){this.showLayer(cab,ax-cab.ox*k,ay-cab.oy*k,k);return;}
    if(this.front){this.front.remove();this.front=null;}
  }
  paint(s:IslandSession,reduced:boolean){
    this.reducedMotion=reduced;
    const p=s.player,f=this.frame,riding=s.buggy.riding,{swimming}=surfaceView(s);
    const delta=Math.min(.07,Math.max(0,s.time-this.previousTime));this.previousTime=s.time;
    // The original beach puppet has eight seated directions. The original
    // mesh and cab occlusion keep rotating independently and continuously.
    const yaw=cars.get(s.buggy)?.model.yaw??s.buggy.yaw;
    const angle=riding?Math.round(yaw*8/TAU)*TAU/8:(!s.distance&&!s.moving?Math.PI/4:Math.atan2(s.facing.y,s.facing.x));
    f.buggy!.steer=riding?s.buggy.steer:0;
    f.swimming=swimming;f.time=s.time;f.gait+=((s.moving&&!riding&&!swimming?1:0)-f.gait)*(1-Math.exp(-delta*18));
    f.steps=s.distance/(stride*artUnit);f.moveX=s.facing.x;f.moveY=s.facing.y;
    f.punch=!riding&&!swimming&&s.punchTime>0?(1-s.punchTime/.24)*.39:0;
    f.roll=!riding&&!swimming&&!reduced&&s.rollTime>0?(1-s.rollTime/.32)*rollDuration:0;
    // The pixel limbs, ears, stride and tucked roll below literally use the beach Puppet.
    this.puppet.animator.paint({player:{...p,angle,hp:s.cv.hp},area:'apartment',weapon:'fist',checkpoint:1,tutorialOpened:true,
      moving:s.moving&&!riding,time:s.time,walkDistance:f.steps*54,movementAngle:angle,punchTime:0,punchSerial:s.serial,
      dodgeTime:0,gaitWeight:0,gaitLoad:0,windMotion:reduced?0:.15,seated:riding,
      swimming:swimming?1:0,swimStroke:swimPhase(s)},reduced,angle);
    const turn=f.roll?rollTransform(f.roll/rollDuration,angle):'';
    const body=this.puppet.body;
    if(body.getAttribute('transform')!==turn)body.setAttribute('transform',turn);
  }
}
