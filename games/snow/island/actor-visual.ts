// The port has its own camera and game state, but not a second set of Knopik/car art.
import {Puppet,type BeachPoseFrame} from '../lab/actor';
import {BuggyArt,type BuggyTiles,type BuggyModel} from '../lab/buggy-art';
import type {Sprite} from '../lab/batch';
import {ACTOR,DEPTH,stride} from '../lab/math';
import {rollDuration,rollTransform} from '../lab/roll';
import type {IslandSession} from './session';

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
  driveDistance=0;lastTravel=0;wasRiding=false;
  update(s:IslandSession){
    const m=this.model,car=s.buggy;
    if(car.riding){
      if(this.wasRiding)this.driveDistance+=Math.max(0,s.distance-this.lastTravel);
      // A parked car faces up-beach. Keep it facing that way until it moves.
      if(s.moving)m.yaw=Math.round(car.angle/(Math.PI/16))*Math.PI/16;
      this.lastTravel=s.distance;
    }
    m.driving=car.riding;this.wasRiding=car.riding;
    // Coarse tread phases are sufficient on ~10-art-pixel wheels; an idle car
    // produces no new pixel buffer. No wheels/positions enter mission physics.
    const spin=Math.floor(this.driveDistance/(artUnit*3))%8*Math.PI/16;
    for(const w of m.wheels)w.spin=spin;
    this.art.draw(this.sink,m,false);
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
    const ax=(p.x-left)*zoom,ay=(p.y-top)*zoom*DEPTH,seat=riding&&car?car.seat:{x:0,y:0},k=zoom*artUnit;
    this.svg.style.cssText='left:'+(ax+seat.x*k)+'px;top:'+(ay+seat.y*k)+'px;width:'+(77*zoom)+'px;height:'+(82*zoom)+'px';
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
    if(this.front&&!this.front.hidden)this.front.style.display='none';
  }
  paint(s:IslandSession,reduced:boolean){
    const p=s.player,f=this.frame,riding=s.buggy.riding;
    const delta=Math.min(.07,Math.max(0,s.time-this.previousTime));this.previousTime=s.time;
    const angle=riding?(cars.get(s.buggy)?.model.yaw??s.buggy.angle):(!s.distance&&!s.moving?Math.PI/4:Math.atan2(s.facing.y,s.facing.x));
    f.time=s.time;f.gait+=((s.moving&&!riding?1:0)-f.gait)*(1-Math.exp(-delta*18));
    f.steps=s.distance/(stride*artUnit);f.moveX=s.facing.x;f.moveY=s.facing.y;
    f.punch=s.punchTime>0?(1-s.punchTime/.24)*.39:0;
    f.roll=!reduced&&s.rollTime>0?(1-s.rollTime/.32)*rollDuration:0;
    // The pixel limbs, ears, stride and tucked roll below literally use the beach Puppet.
    this.puppet.animator.paint({player:{...p,angle,hp:s.cv.hp},area:'apartment',weapon:'fist',checkpoint:1,tutorialOpened:true,
      moving:s.moving&&!riding,time:s.time,walkDistance:f.steps*54,movementAngle:angle,punchTime:0,punchSerial:s.serial,
      dodgeTime:0,gaitWeight:0,gaitLoad:0,windMotion:reduced?0:.15,seated:riding},reduced,angle);
    const turn=f.roll?rollTransform(f.roll/rollDuration,angle):'';
    const body=this.puppet.body;
    if(body.getAttribute('transform')!==turn)body.setAttribute('transform',turn);
  }
}
