import {EAST_WORLD_EDGE,SKI_START,skiCreekContact,riverEdge,skiSlope,skiIce,skiPowder,skiCrust,rollerKick,crestJumpBonus,type SkiWind} from './snow-ski-course';
import {canStand,nearbySkiProps,type Prop} from './snow-map';
import {clamp,ease} from './snow-route';
import {detailAt,detailRibs,detailWeight} from './snow-ski-terrain';

type Player={x:number;y:number;angle:number};
type Input={x:number;y:number};
export const SKI_TOP_SPEED=500;

export type SkiTrack={x:number;y:number;angle:number;spread:number;stride:number;pressure:number;
  edge?:number;plow?:number;slip?:number;firm?:number;powder?:number};
type PolePlant={x:number;y:number};
const POLE_PLANT=.135,POLE_RELEASE=.34,POLE_CYCLE=.68;
type SkiSpill={x:number;y:number;angle:number;originX:number;originY:number;at:number};
type Spray={x:number;y:number;vx:number;vy:number;at:number;edge:number;power:number;
  kind:'powder'|'glide'|'ice'|'crust'|'grit'|'splash'|'shrub'|'fall'|'pole'};
const wrap=(angle:number)=>Math.atan2(Math.sin(angle),Math.cos(angle));

export class SnowSkiRun {
  constructor(private felled=new Set<Prop>(),private onFell?:(tree:Prop,side:number)=>void){}
  readonly toppled=new Map<Prop,{at:number;side:number}>();
  private canStand(x:number,y:number,r:number){return canStand(x,y,r,this.felled)}
  speed=0;
  vx=0;
  vy=0;
  edge=0;
  brake=0;
  tuck=0;
  lift=0;
  private liftSpeed=0;
  private landingForce=0;
  private nextSpray=0;
  private nextPole=0;
  private stepDistance=0;
  private strideWeight=0;
  private dismountAt=Infinity;
  private lastClear:{x:number;y:number}|null=null;
  landedAt=-Infinity;
  rollerAt=-Infinity;
  splashAt=-Infinity;
  ice=0;
  crust=0;
  wetness=0;
  roughness=0;
  chatter=0;
  private crossingCreek=false;
  // The shorter articulated 3D rig has a finite reach in world units.
  // Leave the original sprite timing unchanged unless a reach is supplied.
  poleTravel=0;
  private release=POLE_RELEASE;
  get driveEnd(){return this.release/POLE_CYCLE;}
  private poleAt=-Infinity;
  private poleDrive:{x:number;y:number;power:number}|null=null;
  private planted:PolePlant[]|null=null;
  poleContactAt=-Infinity;
  fallAt=-Infinity;
  fallDirection=1;
  seconds=0;
  finished=false;
  walking=false;
  spill:SkiSpill|null=null;
  lastTrack:SkiTrack|null=null;
  parked:{x:number;y:number;angle:number}|null=null;
  readonly sprays:Spray[]=[];
  readonly fallenShrubs=new Map<Prop,{at:number;side:number;force:number}>();
  cadence=0;

  get onSkis(){return !this.spill&&!this.parked;}
  get canJump(){return this.onSkis&&!this.finished&&this.lift===0&&this.seconds-this.landedAt>.16;}
  get canPole(){return this.onSkis&&!this.finished&&this.lift===0&&this.seconds>=this.nextPole;}
  get falling(){return !!this.spill&&this.seconds-this.fallAt<1.17;}
  get polePhase(){return this.lift>0||this.spill?1:clamp((this.seconds-this.poleAt)/POLE_CYCLE,0,1);}
  get polePlants(){return this.polePhase<(this.poleTravel?this.driveEnd+.14:.61)?this.planted:null;}
  get stride(){return Math.sin(this.stepDistance/7)*this.strideWeight;}
  canDismount(player:Player){
    return this.onSkis&&!this.finished&&!this.lift&&riverEdge(player.x)-player.y<215;
  }
  dismountHere(player:Player){
    if(!this.canDismount(player))return;
    this.speed=this.vx=this.vy=0;
    this.poleDrive=this.planted=null;
    this.finished=true;this.dismountAt=this.seconds;
    this.spray(player,'powder');
  }
  get dismount(){return this.finished&&!this.parked?Math.sin(ease(0,.86,this.seconds-this.dismountAt)*Math.PI):0;}
  get suspension(){
    if(!this.onSkis||this.lift>0)return 0;
    const age=this.seconds-this.landedAt;
    const compression=ease(0,.063,age)*(1-ease(.078,.32,age))*this.landingForce;
    return compression+this.chatter*.21*(.57+.43*Math.sin(this.seconds*24));
  }
  get fallPose(){
    const age=this.seconds-this.fallAt;
    return this.falling?ease(0,.23,age)*(1-ease(.72,1.17,age))*this.fallDirection:0;
  }

  push(player:Player,x:number,y:number){
    if(!this.canPole)return false;
    const input=Math.hypot(x,y);
    const aim=input>.20&&this.speed<58?Math.atan2(y,x):player.angle;
    if(this.speed<21)player.angle=aim;
    const grade=skiSlope(player.x,player.y).grade;
    this.release=POLE_RELEASE;
    this.poleAt=this.seconds;
    this.nextPole=this.seconds+POLE_CYCLE;
    this.planted=null;
    this.poleDrive={x:Math.cos(aim),y:Math.sin(aim),
      power:108-Math.min(52,this.speed*.14)+17*(1-ease(.08,.38,grade))};
    return true;
  }
  private plantAndDrive(player:Player,dt:number){
    const drive=this.poleDrive;
    if(!drive)return;
    const age=this.seconds-this.poleAt;
    if(age<POLE_PLANT)return;
    if(!this.planted){
      // The baskets stay at the original contact points as the skier moves.
      if(this.poleTravel){
        // Release as the grip passes the hip. Integrate the same smooth
        // force curve over a shorter interval at downhill speed.
        const time=this.poleTravel/(this.speed+drive.power*.5);
        this.release=POLE_PLANT+clamp(time,.072,.205);
        drive.power*=1-.76*this.brake;
      }
      const reach=this.poleTravel?7+Math.min(6,this.speed*.028):7+Math.min(16,this.speed*.060),spread=18;
      this.planted=[-1,1].map(side=>({
        x:player.x+drive.x*reach-drive.y*side*spread,
        y:player.y+drive.y*reach+drive.x*side*spread,
      }));
      this.poleContactAt=this.seconds;
      for(const tip of this.planted)this.spray(tip,'pole');
    }
    const portion=ease(POLE_PLANT,this.release,age)-ease(POLE_PLANT,this.release,age-dt);
    this.vx+=drive.x*drive.power*portion;
    this.vy+=drive.y*drive.power*portion;
    if(age>=this.release)this.poleDrive=null;
  }

  jump(player:Player){
    if(!this.canJump)return false;
    const boost=crestJumpBonus(player.x,player.y,this.vy);
    this.launch(177+Math.min(106,this.speed*.42)+boost);
    if(boost>28)this.rollerAt=this.seconds;
    return true;
  }
  private launch(kick:number){
    this.poleDrive=null;
    this.planted=null;
    this.lift=1.1;
    this.liftSpeed=kick;
    this.breakTrack();
  }
  canCollect(player:Player){
    const skis=this.spill;
    return !!skis&&!this.falling&&Math.hypot(skis.x-player.x,skis.y-player.y)<55;
  }
  collect(player:Player){
    if(!this.canCollect(player))return false;
    this.spill=null;
    this.walking=false;
    this.vx=this.vy=this.speed=0;
    this.breakTrack();
    this.edge=this.brake=this.tuck=0;
    this.crossingCreek=false;
    this.wetness=0;
    this.poleAt=-Infinity;
    this.planted=null;
    return true;
  }

  step(dt:number,player:Player,input:Input,wind:SkiWind|null=null,snowFlow=0){
    this.seconds+=dt;
    while(this.sprays.length&&this.seconds-this.sprays[0].at>1.3)this.sprays.shift();
    if(this.finished){
      if(!this.parked&&this.seconds-this.dismountAt>=.86)this.park(player);
      return;
    }
    if(this.spill){this.stepAfterFall(dt,player,input);return;}
    const {x,y}=player,{grade,crossfall}=skiSlope(x,y);
    if(this.canStand(x,y,9))this.lastClear={x,y};
    const airborne=this.lift>0;
    const flow=snowFlow*(1-ease(8,36,this.lift));
    const remaining=riverEdge(x)-y;

    const magnitude=Math.hypot(input.x,input.y);
    const active=magnitude>.09;
    const steering=input.x/Math.max(1,magnitude),vertical=input.y/Math.max(1,magnitude);
    const downhill=grade>.19||(y>SKI_START.y+230&&x>SKI_START.x-930);
    const plow=downhill?Math.max(0,-vertical):0;
    const tuck=downhill?Math.max(0,vertical):0;
    this.brake+=(plow-this.brake)*Math.min(1,dt*7);
    this.tuck+=(tuck-this.tuck)*Math.min(1,dt*6);

    const aim=downhill?Math.PI/2-steering*(.94-this.brake*.43):active?Math.atan2(vertical,steering):player.angle;
    const turn=wrap(aim-player.angle);
    const turnRate=(airborne?.75:2.91)*(1-.27*Math.min(1,this.speed/340));
    player.angle+=clamp(turn,-turnRate*dt,turnRate*dt);
    const edge=downhill?steering:clamp(turn*.7,-1,1)*.52;
    this.edge+=(edge-this.edge)*Math.min(1,dt*6);

    if(!airborne)this.plantAndDrive(player,dt);
    const ux=Math.cos(player.angle),uy=Math.sin(player.angle);
    const forward=this.vx*ux+this.vy*uy;
    const side=this.vx*-uy+this.vy*ux;
    const stepping=active&&!airborne&&forward<41&&Math.abs(turn)<.9;
    this.strideWeight+=((stepping?1:0)-this.strideWeight)*Math.min(1,dt*10);
    if(stepping)this.stepDistance+=(27+Math.abs(forward)*.25)*dt;
    const stride=stepping?Math.max(0,41-forward)*3.1*Math.min(1,magnitude):0;
    const lx=x-SKI_START.x,ly=y-SKI_START.y;
    const detail=airborne?undefined:detailAt(lx,ly);
    const profile=detail?detailWeight(detail,lx,ly):0;
    const ribs=detail?.kind==='ribs'?profile:0;
    const scree=detail?.kind==='scree'?profile:0;
    const ripple=detail&&(ribs>0||scree>0)?detailRibs(detail,lx,ly):0;
    const roughness=(ribs*.82+scree)*(.37+.63*ripple);
    this.roughness+=(roughness-this.roughness)*Math.min(1,dt*13);
    this.chatter=ribs*(ripple-.5)*8*ease(58,295,this.speed);
    const water=airborne?0:skiCreekContact(x,y);
    const ice=airborne?0:skiIce(x,y);
    const powder=airborne?0:Math.max(skiPowder(x,y),detail?.kind==='powder'?profile*.94:0);
    const crust=airborne?0:Math.max(skiCrust(x,y),detail?.kind==='crust'?profile:0)*(1-ice)*(1-powder);
    this.ice+=(ice-this.ice)*Math.min(1,dt*11);
    this.crust+=(crust-this.crust)*Math.min(1,dt*13);
    this.wetness+=(water-this.wetness)*Math.min(1,dt*14);
    const flat=1-ease(.07,.38,grade);
    const flatResistance=flat*ease(123,185,this.speed)*.91*ease(20,800,remaining);
    const edgeDrag=downhill?this.edge**2*.078:Math.abs(this.edge)*.15;
    const glideDrag=(.453+flatResistance-(1-flat)*.032-this.tuck*.095+this.brake*1.37+water*1.42
      +edgeDrag-ice*.092-crust*.038+powder*.205+Math.abs(flow)*2.5+roughness*.22)*(airborne?.39:1);
    const skisDrag=Math.min(1,glideDrag*dt);
    const grip=airborne?.42:(5.7+this.brake*3.8-ice*3.1-crust*.86+powder*.8-ribs*ripple*1.14+scree*.32)*(1-water*.69);
    const sideAfterEdge=side*(1-Math.min(1,grip*dt));
    // A loaded edge redirects part of the sideways motion along the skis.
    // Plowing, slush and soft snow still dissipate that motion as drag.
    const redirect=downhill&&!airborne&&forward>0
      ?(1-this.brake)**2*(1-water)*(.91-powder*.44-ice*.12-roughness*.24):0;
    const throughTurn=redirect>0?Math.sqrt(forward**2+(side**2-sideAfterEdge**2)*redirect)-forward:0;
    const forced=side-sideAfterEdge;
    const brake=this.brake*79+this.brake**3*143;
    const netForward=stride+(downhill?this.tuck*26:0)-Math.min(brake,Math.max(0,forward)*13);
    const drive=dt*netForward+throughTurn;
    const gravity=grade*204;
    this.vx=(this.vx+uy*forced+ux*drive+dt*(crossfall*109+flow*166+(wind?.x??0)*.33))*(1-skisDrag);
    this.vy=(this.vy-ux*forced+uy*drive+dt*(gravity+(wind?.y??0)*.22))*(1-skisDrag);
    const speed=Math.hypot(this.vx,this.vy);
    if(speed>SKI_TOP_SPEED){this.vx*=SKI_TOP_SPEED/speed;this.vy*=SKI_TOP_SPEED/speed;}
    if(!active&&grade<.2&&speed<2){this.vx=0;this.vy=0;}
    const nx=clamp(x+this.vx*dt,15,EAST_WORLD_EDGE-15),stopAt=riverEdge(nx)-45;
    let ny=Math.min(stopAt,y+this.vy*dt);
    if(remaining>55){
      for(const prop of nearbySkiProps(nx,ny)){
        if(this.felled.has(prop))continue;
        if(prop.kind==='log'){
          const scale=prop.scale;
          if(Math.abs(nx-prop.x)>172*scale+7||Math.abs(ny-prop.y)>12*scale+8||this.lift>46*scale+6)continue;
          if(speed>112){
            this.crash(player,prop.x);
            return;
          }
          ny=y;
          this.vy=0;
          this.vx*=.8;
          continue;
        }
        const clearance=prop.kind==='rock'?23+prop.scale*9:prop.kind==='shrub'?18:80;
        if(this.lift>clearance)continue;
        const radius=(prop.kind==='rock'?32:prop.kind==='shrub'?24:13)*prop.scale+9;
        if(Math.hypot(nx-prop.x,(ny-prop.y)*1.13)>=radius)continue;
        if(prop.kind==='shrub'){
          const hit=this.fallenShrubs.get(prop);
          const force=ease(24,315,speed);
          if(force>.035&&(!hit||hit.force<.69&&this.seconds-hit.at>.8)){
            this.fallenShrubs.set(prop,{at:this.seconds,side:Math.sign(nx-prop.x||this.vx||this.edge)||1,force});
            this.vx*=1-.09*force;this.vy*=1-.09*force;
            this.spray(player,'shrub');
          }
        }else if(downhill&&(prop.kind==='fir'||prop.kind==='tree')&&Math.hypot(this.vx,this.vy)>145+83*prop.scale){
          const side=Math.sign(prop.x-nx+this.vx*.052)||1;
          this.felled.add(prop);
          this.toppled.set(prop,{at:this.seconds,side});
          this.onFell?.(prop,side);
          this.spray(player,'shrub',1);
          this.spray(player,'powder',1);
          const retained=clamp(1-.17*prop.scale,.69,.9);
          this.vx*=retained;this.vy*=retained;
        }else if(speed>(downhill?90:168)){
          this.crash(player,prop.x);
          return;
        }
      }
    }
    if(this.lift>24||this.canStand(nx,y,8))player.x=nx;else this.vx*=.42;
    if(this.lift>24||this.canStand(player.x,ny,8))player.y=ny;else this.vy*=.42;
    this.speed=Math.hypot(this.vx,this.vy);

    let landed=false;
    if(airborne){
      this.lift+=this.liftSpeed*dt;
      this.liftSpeed-=593*dt;
      if(this.lift<=0){
        this.lift=0;
        if(!this.canStand(player.x,player.y,9)){
          this.crash(player,player.x-1);
          return;
        }
        this.landedAt=this.seconds;
        this.landingForce=ease(58,285,-this.liftSpeed);
        landed=true;
      }
    }
    const waterUnderSkis=this.lift===0?skiCreekContact(player.x,player.y):0;
    if(waterUnderSkis>0&&(!this.crossingCreek||landed)&&this.speed>11){
      this.splashAt=this.seconds;
      this.wetness=Math.max(this.wetness,waterUnderSkis*.53);
      this.spray(player,'splash',.30+waterUnderSkis*.35+.35*ease(35,315,this.speed));
      this.nextSpray=this.seconds+.062;
    }else if(landed)this.spray(player,ice>.54?'ice':crust>.55?'crust':'powder',.38+this.landingForce*.53);
    this.crossingCreek=waterUnderSkis>0;
    if(!airborne&&this.speed>11){
      if(waterUnderSkis>0||water>0)this.breakTrack();
      else this.mark(player,Math.max(ice,crust*.72,scree*.81),powder,Math.abs(side));
      const skidding=this.brake>.25||this.speed>125&&Math.abs(this.edge)>.29||Math.abs(flow)>.12;
      if(this.seconds>=this.nextSpray&&(waterUnderSkis>0||skidding||this.speed>190||scree>.48&&this.speed>85)){
        const kind=waterUnderSkis>0?'splash':scree>.52?'grit':ice>.50?'ice':crust>.49?'crust':skidding||powder>.50?'powder':'glide';
        const power=.21+ease(24,365,this.speed)*.43+Math.min(.36,this.brake*.29+Math.abs(this.edge)*.19+powder*.17);
        this.spray(player,kind,kind==='splash'?power*waterUnderSkis:power);
        this.nextSpray=this.seconds+(waterUnderSkis>0?.062:skidding||powder>.50?.078:.10);
      }
      if(waterUnderSkis===0&&water===0&&this.vy>202&&this.brake<.38&&this.seconds-this.landedAt>.075){
        const kick=rollerKick(player.x,y,player.y);
        if(kick){
          this.launch(kick);
          this.rollerAt=this.seconds;
        }
      }
    }
    // Skis can still traverse along the lip until the player unclips.
    if(player.y>=stopAt-.4&&this.vy>0){
      if(this.vy>65)this.spray(player,'powder');
      this.vy=0;this.speed=Math.abs(this.vx);
    }
  }

  private breakTrack(){this.lastTrack=null;}
  private mark(player:Player,firm:number,powder:number,sideSpeed:number){
    if(this.lastTrack&&Math.hypot(player.x-this.lastTrack.x,player.y-this.lastTrack.y)<6.5)return;
    this.lastTrack={x:player.x,y:player.y,angle:player.angle,spread:7.45+this.brake*4.2,stride:this.stride,
      pressure:.24+this.brake*.43+Math.abs(this.edge)*.23+ease(120,284,this.speed)*.10,
      edge:this.edge,plow:this.brake,slip:ease(15,107,sideSpeed),firm,powder};
  }
  private spray(player:{x:number;y:number},kind:Spray['kind'],power=.53){
    this.sprays.push({x:player.x,y:player.y,vx:this.vx,vy:this.vy,at:this.seconds,kind,edge:this.edge,power});
    if(this.sprays.length>20)this.sprays.shift();
  }
  park(player:Player){
    this.finished=true;
    this.parked={x:player.x-21,y:player.y+5,angle:player.angle-.53};
  }
  private crash(player:Player,obstacleX:number){
    if(!this.canStand(player.x,player.y,9)){
      const safe=this.lastClear;
      if(safe&&Math.hypot(safe.x-player.x,safe.y-player.y)<108)Object.assign(player,safe);
      else{
        const {x,y}=player;
        for(const [dx,dy] of [[-38,0],[38,0],[0,-38],[0,38],[-52,-23],[52,-23]]){
          if(this.canStand(x+dx,y+dy,9)){player.x+=dx;player.y+=dy;break;}
        }
      }
    }
    this.poleDrive=null;
    this.planted=null;
    this.fallAt=this.seconds;
    this.fallDirection=Math.sign(this.vx)||Math.sign(player.x-obstacleX)||1;
    const spread=35+Math.min(51,this.speed*.31);
    const candidateX=clamp(player.x+Math.cos(player.angle)*42+this.fallDirection*spread,30,EAST_WORLD_EDGE-30);
    let x=candidateX,y=Math.min(riverEdge(x)-110,player.y+Math.sin(player.angle)*(57+this.speed*.28));
    if(!this.canStand(x,y,12)){x=player.x-this.fallDirection*48;y=player.y+62;}
    if(!this.canStand(x,y,12)){x=player.x;y=player.y;}
    this.spill={originX:player.x,originY:player.y,x,y,angle:player.angle+this.fallDirection*1.1,at:this.seconds};
    this.lift=this.liftSpeed=0;
    this.chatter=0;
    this.breakTrack();
    this.spray(player,'fall');
  }
  private stepAfterFall(dt:number,player:Player,input:Input){
    this.walking=false;
    if(this.falling){
      const slide=1-ease(0,.60,this.seconds-this.fallAt);
      const x=player.x+this.vx*slide*dt*.51,y=player.y+this.vy*slide*dt*.58;
      if(this.canStand(x,player.y,9))player.x=x;
      if(this.canStand(player.x,y,9))player.y=y;
      return;
    }
    const amount=Math.max(1,Math.hypot(input.x,input.y)),dx=input.x/amount,dy=input.y/amount;
    const travel=96*dt,ox=player.x,oy=player.y;
    const x=ox+dx*travel,y=oy+dy*travel;
    if(this.canStand(x,oy,9))player.x=x;
    if(this.canStand(player.x,y,9))player.y=y;
    if(Math.hypot(dx,dy)>.04&&Math.hypot(player.x-ox,player.y-oy)<travel*.06){
      for(const side of [this.fallDirection,-this.fallDirection]){
        const slideX=ox+(dx*.71-dy*side*.71)*travel;
        const slideY=oy+(dy*.71+dx*side*.71)*travel;
        if(!this.canStand(slideX,slideY,9))continue;
        player.x=slideX;player.y=slideY;
        break;
      }
    }
    const distance=Math.hypot(player.x-ox,player.y-oy);
    if(distance>.01){
      this.walking=true;
      player.angle=Math.atan2(player.y-oy,player.x-ox);
      this.stepDistance+=distance;
      this.cadence=this.stepDistance;
    }
    this.speed=this.vx=this.vy=0;
  }
}
