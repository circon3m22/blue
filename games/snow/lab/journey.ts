import {props,canStand,type Prop as MapProp} from '../src/snow-map';
import {routePoint,TRAIL_END,GORGE_ENTRY,SHELF_START} from '../src/snow-route';
import type {SnowEngine} from '../src/snow-engine';
import {ADVENTURE_DEPTH} from '../go/app/adventure-projection';
import {KNOPIK_ROLL_DURATION} from '../go/app/knopik-roll';
import {Scene,type SnowSurface} from './scene';
import {KNOPIK_STRIDE} from '../go/app/knopik-gait';
import {Controls} from './controls';
import {World,input,type Placement,type Prop,type Sound} from './world';
import {clamp,hypot,abs,mix} from './math';

// SNOW stores two map units per texel and its ground plane is foreshortened.
const X=.5,Y=X*ADVENTURE_DEPTH;
const key=(x:number,y:number)=>x*32768+y;
type View={x:number;y:number;w:number;h:number};
const layout:Placement[]=[];
const originals=new Map<number,MapProp>();
for(const prop of props){
  if(prop.kind!=='fir'&&prop.kind!=='tree')continue;
  const x=prop.x*X,y=prop.y*Y;
  originals.set(key(x,y),prop);
  layout.push({x,y,kind:'fir',r:5,scale:prop.scale,variant:prop.variant%9+(prop.kind==='tree'?9:0)});
}
// Keep the centre line and the log jump clear in every chapter.
for(const [along,side] of [[152,-1],[TRAIL_END+110,-1],[TRAIL_END+160,-1],[TRAIL_END+375,1],
  [1110,1],[1420,-1],[2040,-1],[2530,1],[3040,-1],[GORGE_ENTRY-170,1],[GORGE_ENTRY+51,1],
  [4380,-1],[5140,1],[5750,-1],[6250,-1],[SHELF_START-405,1]]){
  const pt=routePoint(along);
  for(const [kind,u,v,r] of [['crate',0,54,12],['fence',65,97,15],['fence',137,97,15],['lamp',191,82,4]] as const){
    const x=pt.x+pt.ux*u-pt.uy*v*side,y=pt.y+pt.uy*u+pt.ux*v*side;
    if(!canStand(x,y,r*1.6)||layout.some(o=>o.kind!=='fir'&&hypot(o.x-x*X,o.y-y*Y)<28))continue;
    layout.push({x:x*X,y:y*Y,kind,r,scale:1,variant:0});
  }
}

export class WinterJourney {
  scene:Scene;
  controls:Controls;
  private running=false;
  private extras:Prop[];
  private wasActive=false;
  private hud:HTMLElement;
  private lastStep=0;
  constructor(private engine:SnowEngine,root:HTMLElement,wake:()=>void,emit:Sound,private blocked:()=>boolean,public world=new World(true,layout)){
    const w=this.world;
    this.hud=document.getElementById('hud')!;
    this.scene=new Scene(root,w);
    this.extras=w.objects.filter(o=>o.kind!=='fir');
    w.emit=(id,x,y,volume,rate)=>emit(id,x-w.x,y-w.y,volume,rate);
    w.onSnow=(x,y,size)=>engine.field.press(x/X,y/Y,0,true,size>=18?.98:.58,size/X);
    w.onBreak=p=>{
      const original=originals.get(key(p.x,p.y));
      if(original)engine.felled.add(original);
    };
    this.controls=new Controls(this.scene,id=>{
      if(id==='beach')location.hash='beach';
      if(id==='reset')location.reload();
    },wake,()=>this.active&&!blocked(),()=>!engine.view().interaction);
    this.hud.querySelector<HTMLButtonElement>('#beach')!.onclick=()=>{location.hash='beach'};
    this.lastStep=engine.time;
    this.sync(0);
  }
  get active(){
    const e=this.engine;
    return !e.inside&&!e.wearingSkis&&!e.riverRun&&e.chapter!=='descent'&&e.chapter!=='approach';
  }
  canStand(x:number,y:number,r:number){
    if(!this.active||this.engine.jumpLift>27)return true;
    return !this.extras.some(o=>o.hp>0&&abs(x*X-o.x)<o.r+r*X&&
      abs(y*Y-o.y)<r*Y+(o.kind==='crate'?7:3));
  }
  clear(){this.controls.clear();this.running=false}
  destroy(){this.controls.destroy()}
  advance(dt:number){
    const e=this.engine,w=this.world,active=this.active&&!e.paused&&!e.talking&&!this.blocked();
    if(this.wasActive&&!active)this.clear();
    this.wasActive=active;
    const k=active?this.controls.sample():input();
    if(active){
      if(k.x||k.y||k.jump||k.roll||k.fire||k.punch||k.toss||w.equip)e.takeControl();
      e.setInput(k.x,k.y);
      if(k.sprint&&!this.running)this.running=e.beginAction('run');
      if(!k.sprint&&this.running){e.endAction('run');this.running=false}
      if(k.jump)e.jump();
      if(k.roll)e.dodge();
    }
    const before=e.time;
    e.advance(dt);
    if(e.time===before)return;
    this.sync(e.time-before);
    // Two 120 Hz physics steps per terrain step, even at low display rates.
    while(this.lastStep+1/120<=e.time+1e-8){
      w.step(k);k.fire=k.release=false;
      this.lastStep+=1/120;
    }
  }
  private sync(dt:number){
    const e=this.engine,w=this.world,x=e.player.x*X,y=e.player.y*Y;
    const dx=x-w.x,dy=(y-w.y)/ADVENTURE_DEPTH,d=hypot(dx,dy);
    if(dt&&d<25){
      w.gait=mix(w.gait,clamp(d/dt/44),clamp(dt*18));
      if(d>.001){w.moveX=dx/d;w.moveY=dy/d}
    }
    w.x=x;w.y=y;
    // Both the paw prints and the animation follow SNOW's stride counter.
    w.steps=e.renderPose(true).gait/KNOPIK_STRIDE-.25;
    if(e.lastLanding&&e.lastLanding.time>e.time-dt)w.land=1;
    if(!w.armed&&!w.punch&&!w.bursts.preview)w.angle=e.player.angle;
    w.roll=e.dodgeTime?.46*(1-e.dodgeTime/KNOPIK_ROLL_DURATION)+.001:0;
    w.jump=e.airborne?Math.max(.001,e.jumpPhase*.63):0;
    w.z=(e.jumpLift+e.field.height(e.player.x,e.player.y))*X;
    w.sink=e.sink*X;w.coat=e.coat;w.shake=e.shake;
  }
  paint(view:View,darkness:number,snow:SnowSurface){
    const root=this.scene.root,active=this.active;
    root.hidden=!active;
    const mode=active?(this.world.armed?'aim':'walk'):'story';
    this.hud.dataset.mode=root.dataset.mode=mode;
    this.hud.dataset.blocked=String(this.engine.talking||this.engine.paused||this.blocked());
    root.parentElement!.dataset.expedition=String(active);
    if(!active)return;
    const shade=Math.round((1-darkness*.52)*40)/40;
    root.style.filter=shade===1?'none':'brightness('+shade+')';
    this.scene.paint(1/60,view,snow);
  }
}
