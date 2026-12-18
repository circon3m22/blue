// The port has its own camera and game state, but not a second set of Knopik/car art.
import {Puppet,type BeachPoseFrame} from '../lab/actor';
import {BuggyArt,type BuggyTiles,type BuggyModel} from '../lab/buggy-art';
import type {Sprite} from '../lab/batch';
import {ACTOR,DEPTH,stride,TAU} from '../lab/math';
import {rollDuration,rollTransform} from '../lab/roll';
import type {IslandSession} from './session';
import {missionEpisode} from './missions';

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
/** Called by the painter at the car's world-space origin, inside its y-sorted pass. */
export function drawIslandBuggy(g:CanvasRenderingContext2D,s:IslandSession){
  const car=carFor(s);car.update(s);
  const t=car.slots.get('buggy')!;g.save();g.scale(artUnit,artUnit/DEPTH);
  g.fillStyle='#59444848';g.beginPath();g.ellipse(3,3,Math.abs(Math.cos(car.model.yaw))*11+23,Math.abs(Math.sin(car.model.yaw))*11+12,0,0,Math.PI*2);g.fill();
  g.imageSmoothingEnabled=false;g.drawImage(t.canvas,-t.ox,-t.oy);g.restore();
}
export class PortActor {
  puppet:Puppet;
  frame:BeachPoseFrame={time:0,gait:0,run:0,sink:0,steps:0,swimming:false,gun:'glock',sinceShot:10,punch:0,
    moveX:0,moveY:0,land:0,winter:false,armed:false,pump:0,reloadPhase:0,roll:0,buggy:{steer:0},bursts:{wait:0}};
  private front:HTMLCanvasElement|null=null;
  private tails:SVGElement[];
  private previousTime=0;
  constructor(private svg:SVGSVGElement){
    this.puppet=new Puppet(svg);this.puppet.world=this.frame;
    this.tails=Array.from(svg.querySelectorAll<SVGElement>('[data-knopik-tail]'));
  }
  dispose(){this.front?.remove();this.front=null;}
  private showLayer(t:Tile,left:number,top:number,k:number,crop?:[number,number,number,number]){
    // Reuse the rasterizer's front canvas directly; no per-frame copying or encoding.
    if(this.front!==t.canvas){
      this.dispose();this.front=t.canvas;t.canvas.setAttribute('aria-hidden','true');
      t.canvas.className='kd-buggy-depth';this.svg.insertAdjacentElement('afterend',t.canvas);
    }
    this.front.style.cssText='position:absolute;pointer-events:none;image-rendering:pixelated;z-index:1;'
      +'left:'+left+'px;top:'+top+'px;width:'+t.w*k+'px;height:'+t.h*k+'px;'
      +(crop?'clip-path:inset('+crop.map(v=>Math.max(0,Math.floor(v))+'px').join(' ')+');':'');
  }
  place(s:IslandSession,left:number,top:number,zoom:number){
    const p=s.player,car=cars.get(s.buggy),riding=s.buggy.riding;
    const anchor=riding?s.buggy:p,ax=(anchor.x-left)*zoom,ay=(anchor.y-top)*zoom*DEPTH;
    const seat=riding&&car?car.seat:{x:0,y:0},k=zoom*artUnit;
    const exposed=!riding&&!s.hud.autoRide&&!missionEpisode(s.mission);
    const water=exposed?s.surface.immersion:0,sand=exposed?s.surface.sink:0;
    const lowered=(water*9+sand*2.7)*zoom;
    const clip=water>.08?'clip-path:inset(0 0 '+((11+water*10)*zoom)+'px 0);':'';
    this.svg.style.cssText='left:'+(ax+seat.x*k)+'px;top:'+(ay+seat.y*k+lowered)+'px;width:'+(77*zoom)+'px;height:'+(82*zoom)+'px;'+clip;
    if(this.svg.dataset.seated!==String(riding)){
      this.svg.dataset.seated=String(riding);for(const t of this.tails)t.style.visibility=riding?'hidden':'';
    }
    if(car){
      const inFront=s.buggy.y>p.y+2;
      if(riding||(inFront&&Math.abs(s.buggy.x-p.x)<115&&s.buggy.y-p.y<200)){
        const t=car.slots.get(riding?'buggy-front':'buggy');
        if(t){
          const x=(s.buggy.x-left)*zoom-t.ox*k,y=(s.buggy.y-top)*zoom*DEPTH-t.oy*k;
          const clip:[number,number,number,number]|undefined=riding?undefined:[ay-103*zoom-y,(x+t.w*k)-(ax+52*zoom),(y+t.h*k)-(ay+16*zoom),ax-52*zoom-x];
          this.showLayer(t,x,y,k,clip);return;
        }
      }
    }
    if(this.front)this.front.style.display='none';
  }
  paint(s:IslandSession,reduced:boolean){
    const p=s.player,f=this.frame,riding=s.buggy.riding;
    const delta=Math.min(.07,Math.max(0,s.time-this.previousTime));this.previousTime=s.time;
    // The original beach puppet has eight seated directions. The original
    // mesh and cab occlusion keep rotating independently and continuously.
    const yaw=cars.get(s.buggy)?.model.yaw??s.buggy.yaw;
    const angle=riding?Math.round(yaw*8/TAU)*TAU/8:(!s.distance&&!s.moving?Math.PI/4:Math.atan2(s.facing.y,s.facing.x));
    f.buggy!.steer=riding?s.buggy.steer:0;
    f.time=s.time;f.gait+=((s.moving&&!riding?1:0)-f.gait)*(1-Math.exp(-delta*18));
    f.steps=s.distance/(stride*artUnit);f.moveX=s.facing.x;f.moveY=s.facing.y;
    f.punch=!riding&&s.punchTime>0?(1-s.punchTime/.24)*.39:0;
    f.roll=!riding&&!reduced&&s.rollTime>0?(1-s.rollTime/.32)*rollDuration:0;
    // The pixel limbs, ears, stride and tucked roll below literally use the beach Puppet.
    this.puppet.animator.paint({player:{...p,angle,hp:s.cv.hp},area:'apartment',weapon:'fist',checkpoint:1,tutorialOpened:true,
      moving:s.moving&&!riding,time:s.time,walkDistance:f.steps*54,movementAngle:angle,punchTime:0,punchSerial:s.serial,
      dodgeTime:0,gaitWeight:0,gaitLoad:0,windMotion:reduced?0:.15,seated:riding},reduced,angle);
    const turn=f.roll?rollTransform(f.roll/rollDuration,angle):'';
    const body=this.puppet.body;
    if(body.getAttribute('transform')!==turn)body.setAttribute('transform',turn);
  }
}
