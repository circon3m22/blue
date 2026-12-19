import {riverEdge,riverFarBank,RIVER_Y} from './snow-ski-course';
import {clamp,ease} from './snow-route';
import {snowRandom} from './snow-random';
import {SnowIceSheet,iceHeight,onIcePiece,riverCrossCurrent,riverCurrent,type IceEventKind,type IcePiece} from './snow-ice-sheet';

type Point={x:number;y:number};
type Player=Point & {angle:number;hp:number};
type BurstKind=IceEventKind|'crack'|'splash'|'wake';
export type RiverCueKind=BurstKind|'hurt'|'step';
type WaterBurst=Point & {at:number;power:number;kind:BurstKind;seed:number;angle:number;span:number};
type AudioCue=Point & {serial:number;at:number;power:number;kind:RiverCueKind;seed:number;span:number};
type Climb=Point & {piece?:IcePiece};
type Leap={at:number;length:number;from:Point;vx:number;vy:number;target:Climb|null};
export const roadY=RIVER_Y+3660;
const BREAK_DEPTH=600,DRIFT_LIMIT=738;
const FROST_AFTER=3,DAMAGE_AFTER=7,DAMAGE_INTERVAL=2.5;
const aboveIce=(x:number,y:number)=>y>=riverEdge(x)&&y<riverFarBank(x);
const ambienceProbes=[[0,0],[44,0],[-46,0],[10,56],[-12,-52],[88,-25],[-84,28],[11,103]] as const;

export class SnowRiverCrossing{
  ice:SnowIceSheet;
  readonly bursts:WaterBurst[]=[];
  readonly sounds:AudioCue[]=[];
  seconds=0;
  crackAt=Infinity;
  crackOrigin:Point|null=null;
  waterTime=0;
  frost=0;
  swimming=false;
  finished=false;
  moving=false;
  gait=0;
  depth=0;
  surface=0;
  lift=0;
  stroke=0;
  cueSerial=0;
  private readonly swell={height:0,tiltX:0,tiltY:0,vx:0,vy:0};
  private readonly listener={x:0,y:0};
  private shockAt=-Infinity;
  private shockPower=0;
  private shockDirection=1;
  private revealAt=-Infinity;
  private launch:Leap|null=null;
  private support:IcePiece|null=null;
  private vx=0;
  private vy=0;
  private damageAt=DAMAGE_AFTER;
  private lastDamage=-Infinity;
  private retryAt=Infinity;
  private nextWake=0;
  private fallAt=-Infinity;
  private nextFoot=0;
  private nearLedge=false;
  private readonly onIceEvent=(point:Point,power:number,kind:IceEventKind,angle:number,span:number)=>{
    const dx=point.x-this.listener.x,dy=point.y-this.listener.y;
    if(Math.abs(dx)>820||Math.abs(dy)>850)return;
    this.emit(point,kind,power,angle,span);
    if(kind==='break'&&this.ice.count===1)this.revealAt=this.seconds;
    if(kind==='sink'||kind==='break'||kind==='impact')this.jolt(point,power*(kind==='impact'?.42:1));
  };
  private readonly random:()=>number;

  constructor(readonly center:number,private readonly seed:number){
    this.random=snowRandom(seed^0x566097);
    this.ice=new SnowIceSheet(center,seed);
  }

  get age(){return this.seconds-this.crackAt;}
  get broken(){return this.ice.count>0;}
  get cue(){return this.sounds[this.sounds.length-1]?.kind??'crack';}
  get hurtFlash(){return 1-ease(0,.66,this.seconds-this.lastDamage);}
  get jumping(){return !!this.launch;}
  get down(){return this.retryAt!==Infinity;}
  get jumpPhase(){return this.launch?clamp((this.seconds-this.launch.at)/this.launch.length,0,1):1;}
  get climbing(){return !!this.launch?.target;}
  get fallPitch(){
    return this.swimming&&!this.climbing?Math.sin(this.stroke)*3+
      11*ease(0,.14,this.seconds-this.fallAt)*(1-ease(.15,.55,this.seconds-this.fallAt)):0;
  }
  get cameraShock(){
    const t=this.seconds-this.shockAt;
    return t<.69?Math.sin(t*23)*Math.exp(-t*7)*this.shockPower*this.shockDirection*10:0;
  }
  get cameraReveal(){
    const t=this.seconds-this.revealAt;
    return t<3?ease(0,.63,t)*(1-ease(1.34,3,t)):0;
  }
  get underwater(){
    return this.swimming?ease(30,46,this.depth):0;
  }
  waterPresence(x:number,y:number){
    if(!this.broken)return 0;
    let open=0;
    for(const [dx,dy] of ambienceProbes)if(!this.safe(x+dx,y+dy)&&!this.ice.supportAt(x+dx,y+dy))open++;
    return open/ambienceProbes.length;
  }
  get stop(){return {x:this.center,y:roadY-100}}
  atStop(p:Point){
    return this.finished&&!this.swimming&&!this.jumping&&!this.down&&Math.hypot(p.x-this.stop.x,p.y-this.stop.y)<80;
  }
  get status(){
    if(this.down)return 'К берегу…';
    if(this.swimming)return this.nearLedge?'Нажми прыжок, чтобы выбраться':'Подплыви к кромке льдины';
    if(this.finished)return 'Спустись к автобусной остановке';
    if(this.broken)return 'Прыгай по льдинам к дальнему берегу';
    if(this.crackOrigin)return 'Лёд трещит!';
    return 'Перейти реку по льду';
  }

  private safe(x:number,y:number){
    return !aboveIce(x,y)||!this.ice.originalAt(x,y)?.free;
  }
  canStand(x:number,y:number){
    return Number.isFinite(x+y)&&Math.abs(x-this.center)<=DRIFT_LIMIT
      &&y>=riverEdge(x)-150&&y<=roadY+145
      &&(this.safe(x,y)||!!this.ice.supportAt(x,y));
  }
  private climbTarget(p:Player,input?:Point):Climb|null{
    const x=p.x,y=p.y,near=riverEdge(x),far=riverFarBank(x);
    if(Math.abs(y-far)<36)return {x,y:far+14};
    if(Math.abs(y-near)<30)return {x,y:near-14};
    const strength=input?Math.max(.5,Math.hypot(input.x,input.y)):1;
    const ix=(input?.x??0)/strength,iy=(input?.y??0)/strength;
    let best:Climb|null=null,distance=Infinity;
    for(const piece of this.ice.piecesNear(x,y,33)){
      if(piece.chip||piece.submerged>.57||!onIcePiece(piece,x,y,32))continue;
      const dx=piece.x-x,dy=piece.y-y;
      let a=0,b=1;
      for(let i=0;i<7;i++){
        const t=(a+b)*.5;
        if(onIcePiece(piece,x+dx*t,y+dy*t,-10))b=t;else a=t;
      }
      const direction=(dx*ix+dy*iy)/Math.max(1,Math.hypot(dx,dy));
      const cost=Math.hypot(dx,dy)*b-46*direction+piece.submerged*26;
      if(cost>=distance)continue;
      distance=cost;
      const u=x+dx*b,v=y+dy*b;
      if(!piece.free){best={x:u,y:v};continue;}
      const c=Math.cos(piece.angle),s=Math.sin(piece.angle);
      best={x:(u-piece.x)*c+(v-piece.y)*s,y:(v-piece.y)*c-(u-piece.x)*s,piece};
    }
    return best;
  }
  private climbPoint(target:Climb){
    const {piece}=target;
    if(!piece)return target;
    const c=Math.cos(piece.angle),s=Math.sin(piece.angle);
    return {x:piece.x+target.x*c-target.y*s,y:piece.y+target.x*s+target.y*c};
  }
  canJump(_p:Player){return !this.down&&!this.jumping&&(!this.swimming||this.nearLedge);}

  jump(p:Player,input:Point){
    if(this.down||this.launch)return false;
    const target=this.swimming?this.climbTarget(p,input):null;
    if(this.swimming&&!target)return false;
    const angle=Math.hypot(input.x,input.y)>.16?Math.atan2(input.y,input.x):p.angle;
    const grip=target?this.climbPoint(target):null;
    p.angle=grip?Math.atan2(grip.y-p.y,grip.x-p.x):angle;
    const vx=(this.support?.vx??0)+this.vx,vy=(this.support?.vy??0)+this.vy;
    const along=clamp(vx*Math.cos(angle)+vy*Math.sin(angle),0,200);
    const speed=200+along*.14;
    this.launch={at:this.seconds,from:{x:p.x,y:p.y},length:target ? .64 : .66,
      vx:Math.cos(angle)*speed+vx*.065,vy:Math.sin(angle)*speed+vy*.065,target};
    if(this.support)this.ice.loadFloe(this.support,p.x,p.y,.41,this.seconds);
    this.support=null;
    this.lift=1;
    if(target)this.emit(p,'wake',.47,p.angle,13);
    return true;
  }
  private sound(p:Point,kind:RiverCueKind,power:number,span=0,seed=this.random()){
    this.sounds.push({x:p.x,y:p.y,at:this.seconds,kind,power,seed,span,serial:++this.cueSerial});
    if(this.sounds.length>18)this.sounds.shift();
  }
  private emit(p:Point,kind:BurstKind,power:number,angle=0,span=16){
    const seed=this.random();
    this.bursts.push({x:p.x,y:p.y,at:this.seconds,power,kind,seed:seed*6.28,angle,span});
    if(this.bursts.length>30)this.bursts.shift();
    this.sound(p,kind,power,span,seed);
  }
  private jolt(p:Point,power:number){
    const distance=Math.hypot(p.x-this.listener.x,(p.y-this.listener.y)*.86);
    const strength=power*(1-ease(55,400,distance));
    const last=this.shockPower*Math.exp((this.shockAt-this.seconds)*6);
    if(strength<.17||strength<last)return;
    this.shockAt=this.seconds;this.shockPower=strength;
    this.shockDirection=p.x<this.listener.x?-1:1;
  }

  step(dt:number,p:Player,input:Point,run:boolean){
    this.seconds+=dt;
    this.listener.x=p.x;this.listener.y=p.y;
    while(this.bursts.length&&this.seconds-this.bursts[0].at>2.8)this.bursts.shift();
    if(this.down){
      if(this.seconds>=this.retryAt)this.reset(p);
      return;
    }
    if(this.crackOrigin)this.updateIce(dt,p);
    const fromX=p.x,fromY=p.y;
    if(this.launch)this.stepLeap(dt,p,input,this.launch);
    else this.stepTravel(dt,p,input,run);
    const dx=p.x-fromX,dy=p.y-fromY;
    this.moving=!this.launch&&!this.swimming&&Math.hypot(input.x,input.y)>.10&&Math.hypot(dx,dy)>.08;
    if(this.moving){
      this.gait+=Math.hypot(dx,dy);
      if(this.gait>=this.nextFoot){
        this.nextFoot=this.gait+(run?46:37);
        const pressure=run?.68:.41;
        if(this.support)this.ice.loadFloe(this.support,p.x,p.y,pressure,this.seconds);
        else if(this.crackOrigin)this.ice.loadAt(p.x,p.y,this.seconds,pressure);
        if(aboveIce(p.x,p.y))this.sound(p,'step',pressure);
      }
    }
    if(!this.finished&&!this.crackOrigin&&p.y>=riverEdge(p.x)+BREAK_DEPTH){
      this.crackAt=this.seconds;
      this.crackOrigin={x:p.x,y:p.y};
      this.ice.start(p.x,p.y,this.seconds);
      this.emit(p,'crack',.78);
      this.jolt(p,.57);
    }
    if(this.swimming&&!this.launch){
      this.nearLedge=!!this.climbTarget(p);
      this.chill(dt,p);
    }
    else{
      if(!this.climbing)this.depth*=Math.exp(-dt*12);
      this.frost*=Math.exp(-dt*.63);
    }
    if(p.y>riverFarBank(p.x)+24&&!this.swimming&&!this.launch)this.finished=true;
  }

  private updateIce(dt:number,p:Player){
    const support=this.support;
    const px=support?.x??0,py=support?.y??0,angle=support?.angle??0;
    this.ice.step(dt,this.seconds,support?{x:p.x,y:p.y,piece:support}:null,this.onIceEvent,p);
    if(support){
      const turn=support.angle-angle;
      const u=p.x-px,v=p.y-py;
      p.x=support.x+u*Math.cos(turn)-v*Math.sin(turn);
      p.y=support.y+u*Math.sin(turn)+v*Math.cos(turn);
    }
  }

  private stepTravel(dt:number,p:Player,input:Point,run:boolean){
    const amount=Math.max(1,Math.hypot(input.x,input.y)),ix=input.x/amount,iy=input.y/amount;
    const swell=this.swimming?this.ice.waterMotion(p.x,p.y,this.seconds,this.swell):null;
    const flow=this.swimming?riverCurrent(this.seconds,p.x,p.y)+(swell?.vx??0)*.62:0;
    const effort=Math.hypot(ix,iy);
    const age=this.seconds-this.fallAt;
    if(this.swimming)this.stroke+=dt*(run?10.4:7.6)*(.62+effort*.38);
    const pulse=.90+.18*Math.pow(.5+.5*Math.sin(this.stroke),3);
    const speed=this.swimming?(run?126:77)*pulse*ease(.08,.51,age):run?193:137;
    const response=1-Math.exp(-dt*(this.swimming?6.8:effort>.08?23:36));
    this.vx+=(ix*speed+flow-this.vx)*response;
    const acrossFlow=this.swimming?riverCrossCurrent(this.seconds,p.x,p.y)+(swell?.vy??0)*.62:0;
    this.vy+=(iy*speed+acrossFlow-this.vy)*response;
    if(this.swimming)this.swimmerContact(p);
    const left=this.center-DRIFT_LIMIT,right=this.center+DRIFT_LIMIT;
    let x=clamp(p.x+this.vx*dt,left,right),y=clamp(p.y+this.vy*dt,riverEdge(x)-150,roadY+145);
    const drift=this.ice.supportAt(x,y);
    if(this.swimming&&(drift||this.safe(x,y))){
      const side=this.ice.supportAt(p.x,y);
      const across=this.ice.supportAt(x,p.y);
      if(side||this.safe(p.x,y))y=p.y;
      if(across||this.safe(x,p.y))x=p.x;
      if(this.ice.supportAt(x,y)||this.safe(x,y)){x=p.x;y=p.y;}
    }
    p.x=x;p.y=y;
    if(Math.hypot(ix,iy)>.11)p.angle=Math.atan2(iy,ix);
    if(this.swimming)return;
    const onSolid=this.safe(x,y);
    this.support=onSolid?null:drift;
    this.surface=this.support?iceHeight(this.support,x,y):0;
    if(!onSolid&&!drift){
      const speed=Math.hypot(this.vx,this.vy);
      if(speed>20){
        const ax=this.vx*5.2/speed,ay=this.vy*5.2/speed;
        if((this.safe(x+ax,y+ay)||this.ice.supportAt(x+ax,y+ay))
          &&(this.safe(x-ax,y-ay)||this.ice.supportAt(x-ax,y-ay)))return;
      }
      this.fall(p);
    }
  }

  private swimmerContact(p:Player){
    const covering=this.ice.supportAt(p.x,p.y);
    if(!covering)return;
    let best=Infinity,nx=0,ny=0;
    for(const side of covering.mesh){
      const depth=(side.x-p.x)*side.nx+(side.y-p.y)*side.ny;
      if(depth<best){best=depth;nx=side.nx;ny=side.ny;}
    }
    const x=p.x+nx*(best+.37),y=p.y+ny*(best+.37);
    if(this.safe(x,y)||this.ice.supportAt(x,y))return;
    p.x=x;p.y=y;
  }

  private stepLeap(dt:number,p:Player,input:Point,leap:Leap){
    const phase=this.jumpPhase;
    this.surface=0;
    if(leap.target){
      const a=ease(.10,1,phase);
      const pull=ease(.05,.79,phase);
      const target=this.climbPoint(leap.target);
      p.x=clamp(leap.from.x+(target.x-leap.from.x)*a,this.center-DRIFT_LIMIT,this.center+DRIFT_LIMIT);
      p.y=leap.from.y+(target.y-leap.from.y)*a;
      this.depth=26*(1-pull);
      this.lift=(8*Math.sin(phase*Math.PI)+Math.max(0,leap.target.piece?.bob??0))*pull;
    }else{
      const amount=Math.hypot(input.x,input.y);
      if(amount>.27){
        const blend=dt*1.85*(1-phase);
        leap.vx+=(input.x/Math.max(1,amount)*228-leap.vx)*blend;
        leap.vy+=(input.y/Math.max(1,amount)*228-leap.vy)*blend;
      }
      p.x=clamp(p.x+leap.vx*dt,this.center-DRIFT_LIMIT,this.center+DRIFT_LIMIT);
      p.y=clamp(p.y+leap.vy*dt,riverEdge(p.x)-150,roadY+145);
      this.lift=49*4*phase*(1-phase);
    }
    if(phase<1)return;
    this.launch=null;
    this.lift=0;
    this.vx=leap.target?0:leap.vx*.57;
    this.vy=leap.target?0:leap.vy*.57;
    this.support=this.safe(p.x,p.y)?null:this.ice.supportAt(p.x,p.y);
    if(this.safe(p.x,p.y)||this.support){
      this.swimming=false;this.depth=this.waterTime=0;this.damageAt=DAMAGE_AFTER;
      this.surface=this.support?iceHeight(this.support,p.x,p.y):0;
      if(this.support)this.ice.loadFloe(this.support,p.x,p.y,leap.target ? .60 : 1.12,this.seconds);
      else if(this.crackOrigin&&!leap.target)this.ice.loadAt(p.x,p.y,this.seconds,1.08);
      if(leap.target)this.emit(leap.from,'wake',.41,p.angle);
      if(aboveIce(p.x,p.y))this.sound(p,'step',leap.target?.58:1.04);
    }else this.fall(p);
  }

  private fall(p:Player){
    this.swimming=true;
    this.support=null;
    this.surface=0;
    this.fallAt=this.seconds;
    this.nearLedge=false;
    const speed=Math.hypot(this.vx,this.vy);
    this.vx*=.41;this.vy*=.41;
    this.depth=Math.max(2,this.depth);
    const power=.84+clamp(speed/320,0,.49);
    this.emit(p,'splash',power,p.angle,21);
    this.ice.pushWater(p,this.seconds,power*.58,23);
    this.jolt(p,power*.52);
    this.nextWake=this.seconds+.22;
  }
  private chill(dt:number,p:Player){
    this.waterTime+=dt;
    const age=this.seconds-this.fallAt;
    const dive=23*ease(.03,.25,age)*(1-ease(.28,.92,age));
    const level=28*ease(0,.16,age)+dive+Math.sin(this.stroke)*1.6+(this.swell.height??0)*.73;
    this.depth+=(level-this.depth)*(1-Math.exp(-dt*21));
    this.frost=Math.max(this.frost,ease(FROST_AFTER,DAMAGE_AFTER,this.waterTime));
    if(this.seconds>=this.nextWake){
      this.emit(p,'wake',.28+Math.min(.4,Math.hypot(this.vx,this.vy)/185),p.angle);
      this.nextWake=this.seconds-(Math.min(.5,Math.hypot(this.vx,this.vy)/260))*.18+.24;
    }
    if(this.waterTime+1e-8<this.damageAt)return;
    this.damageAt+=DAMAGE_INTERVAL;
    this.lastDamage=this.seconds;
    this.sound(p,'hurt',1);
    p.hp=Math.max(0,p.hp-1);
    if(!p.hp)this.retryAt=this.seconds+1.25;
  }
  private reset(p:Player){
    this.crackAt=Infinity;this.crackOrigin=null;this.support=null;this.launch=null;
    this.vx=this.vy=this.depth=this.surface=this.lift=this.waterTime=this.frost=0;
    this.swimming=this.moving=this.finished=false;
    this.fallAt=-Infinity;this.stroke=0;this.nextFoot=this.gait;this.nearLedge=false;
    this.shockAt=this.revealAt=-Infinity;this.shockPower=0;
    this.retryAt=Infinity;this.damageAt=DAMAGE_AFTER;
    this.bursts.length=0;
    this.sounds.length=0;
    this.ice=new SnowIceSheet(this.center,this.seed);
    this.lastDamage=-Infinity;
    Object.assign(p,{x:this.center,y:riverEdge(this.center)-41,angle:Math.PI/2,hp:3});
  }
}
