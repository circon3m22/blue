import {props,type Prop as MapProp} from '../src/snow-map';
import type {SnowEngine} from '../src/snow-engine';
import {ADVENTURE_DEPTH} from '../go/app/adventure-projection';
import {rollDuration} from './roll';
import {Scene,type SnowSurface} from './scene';
import {KNOPIK_STRIDE} from '../go/app/knopik-gait';
import {Controls} from './controls';
import {World,input,type Placement,type Sound} from './world';
import {clamp,hypot,mix} from './math';

// SNOW stores two map units per texel and its ground plane is foreshortened.
const X=.5,Y=X*ADVENTURE_DEPTH;
const key=(x:number,y:number)=>x*32768+y;
type View={x:number;y:number;w:number;h:number};
const layout:Placement[]=[];
const originals=new Map<number,MapProp>();
for(const prop of props){
  if(prop.kind!=='fir'&&prop.kind!=='tree'&&prop.kind!=='tallFir'&&prop.kind!=='tallTree')continue;
  const variant=prop.kind==='tallFir'?18+prop.variant%4:prop.kind==='tallTree'?22+prop.variant%3:
    prop.variant%9+(prop.kind==='tree'?9:0);
  const x=prop.x*X,y=prop.y*Y;
  originals.set(key(x,y),prop);
  layout.push({x,y,kind:'fir',r:variant>=18?7:5,scale:prop.scale,variant});
}
export class WinterJourney {
  scene:Scene;
  controls:Controls;
  private running=false;
  private wasActive=false;
  private hud:HTMLElement;
  private lastStep=0;
  constructor(private engine:SnowEngine,root:HTMLElement,wake:()=>void,emit:Sound,private blocked:()=>boolean,public world=new World(true,layout)){
    const w=this.world;
    this.hud=document.getElementById('hud')!;
    this.scene=new Scene(root,w);
    w.emit=(id,x,y,volume,rate)=>emit(id,x-w.x,y-w.y,volume,rate);
    w.onSnow=(x,y,size)=>engine.field.press(x/X,y/Y,0,true,size>=18?.98:.58,size/X);
    w.onBreak=p=>{
      const original=originals.get(key(p.x,p.y));
      if(original)engine.felled.add(original);
    };
    this.controls=new Controls(this.scene,()=>{},wake,()=>this.controlled&&!this.engine.talking&&!this.engine.paused&&!blocked(),()=>!engine.view().interaction);
    this.lastStep=engine.time;
    this.sync(0);
  }
  breakTree(prop:MapProp,side:number){
    const tree=this.world.objects.find(o=>o.x===prop.x*X&&o.y===prop.y*Y);
    if(tree?.kind==='fir')this.world.damage(tree,tree.hp,side);
  }
  drawCut(c:CanvasRenderingContext2D,prop:MapProp){
    const p=this.world.objects.find(o=>o.x===prop.x*X&&o.y===prop.y*Y);
    if(!p)return;
    const s=this.scene.cutSprite(p);
    c.drawImage(this.scene.batch.atlas.surface,s.u,s.v,s.w,s.h,-s.ox*2,-s.oy*2,s.w*2,s.h*2);
  }
  get active(){
    const e=this.engine;
    return !e.inside&&!e.wearingSkis&&!e.riverRun&&e.chapter!=='river'&&e.chapter!=='descent'&&e.chapter!=='approach';
  }
  get riverControls(){return this.engine.chapter==='river'||!!this.engine.riverRun}
  get controlled(){return this.active||this.riverControls}
  clear(){this.controls.clear();this.running=false}
  destroy(){this.controls.destroy()}
  advance(dt:number){
    const e=this.engine,w=this.world,active=this.controlled&&!e.paused&&!e.talking&&!this.blocked();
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
    e.advance(dt*(this.controls.choosing?.12:1));
    if(e.time===before)return;
    this.sync(e.time-before);
    if(active&&!this.controlled){this.clear();k.toss=null;k.release=false}
    // Keep the stick captured across the shoreline. Ice and swimming are
    // integrated by the snow engine, so no combat tick consumes this input.
    if(this.riverControls){k.jump=false;this.lastStep=e.time;return}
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
    w.roll=e.dodgeTime?rollDuration-e.dodgeTime+.001:0;
    if(w.roll)w.angle=e.player.angle;
    w.jump=e.airborne?Math.max(.001,e.jumpPhase*.63):0;
    w.z=(e.jumpLift+e.field.height(e.player.x,e.player.y))*X;
    w.sink=e.sink*X;w.coat=e.coat;w.shake=e.shake;
  }
  paint(view:View,darkness:number,snow:SnowSurface){
    const root=this.scene.root,active=this.active;
    root.hidden=!active;
    const mode=this.riverControls?'ice':active?(this.world.armed?'aim':'walk'):'story';
    this.hud.dataset.mode=root.dataset.mode=mode;
    this.hud.dataset.blocked=String(this.engine.talking||this.engine.paused||this.blocked());
    root.parentElement!.dataset.expedition=String(active);
    if(!active)return;
    const shade=Math.round((1-darkness*.52)*40)/40;
    root.style.filter=shade===1?'none':'brightness('+shade+')';
    this.scene.paint(1/60,view,snow);
  }
}
