import { projectAdventureY } from '../go/app/adventure-projection';
import { treeCrown, isSnowTree, isTallTree, type BranchShape } from './alpine-props';
import { props, type Prop } from './snow-map';
import type { SnowEngine } from './snow-engine';
import { windAt } from './snow-wind.js';
import type { SnowSpriteCache } from './snow-sprite-cache';
import type { SkiWind } from './snow-ski-course';

type Movement = { x: number; y: number; fromX: number; fromY: number; feet: number; head: number };
type Limb = { shape: BranchShape; x: number; y: number; vx: number; vy: number };
type Tree = { prop:Prop; leftCell:number; rightCell:number; topCell:number; bottomCell:number; reach:number; nearDepth:number; crown:ReturnType<typeof treeCrown>; limbs:Limb[]; active:boolean; wind:number; windTick:number; lastShed:number };
type BoughBounds = {left:number;top:number;right:number;bottom:number};
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const projection = projectAdventureY(1);
const CONTACT_CELL=192;
const contactKey=(column:number,row:number)=>row*128+column;

function stepLimb(limb: Limb, tree: Prop, movement: Movement, dt: number, reduced: boolean) {
  const {shape} = limb;
  const {scale} = tree;
  const x = (movement.x - tree.x) / scale, y = (movement.y - tree.y) / scale;
  const dx = shape.tip[0] - shape.root[0], dy = shape.depth;
  const length = dx * dx + dy * dy;
  // The trunk sits at depth zero. Each flexible bough extends into its own
  // lane on the ground, at the height implied by the fixed camera projection.
  const along = clamp(((x - shape.root[0]) * dx + y * dy) / length, .22, 1);
  const ix = x - shape.root[0] - dx * along, iy = y - dy * along;
  const height = -shape.root[1] + (projection * dy - shape.tip[1] + shape.root[1]) * along;
  const radius = 13 / scale + shape.radius;
  const gap = Math.max(0, height - movement.head / scale, movement.feet / scale - height);
  const contact = clamp(1 - Math.hypot(ix, iy) / radius, 0, 1)
    * clamp(1 - gap / (shape.radius + 3), 0, 1) * along;
  // A bough bends farther on a quick pass. As pressure drops the spring
  // overshoots, then the wood and its snow load damp the rebound.
  const flowX = clamp((movement.x - movement.fromX) / (dt * 160), -1, 1);
  const flowY = clamp((movement.y - movement.fromY) / (dt * 160), -1, 1);
  const push = contact * (reduced ? 17 : 30);
  const goalX = push * (.73 * flowX - .34 * ix / radius);
  const goalY = push * (.72 * flowY - .58);
  const damping = (reduced ? 1.8 : .94) * Math.sqrt(shape.stiffness);
  limb.vx += ((goalX - limb.x) * shape.stiffness - damping * limb.vx) * dt;
  limb.vy += ((goalY - limb.y) * shape.stiffness - damping * limb.vy) * dt;
  limb.x += limb.vx * dt;
  limb.y += limb.vy * dt;
}

function bend(limb: Limb) {
  const {root, tip} = limb.shape;
  const dx = tip[0] - root[0], dy = tip[1] - root[1];
  const norm = dx * dx + dy * dy;
  // An affine bend leaves the base attached and increases the displacement
  // along the branch, so the snow cap and twigs follow the loaded wood.
  const a = limb.x * dx / norm, b = limb.y * dx / norm;
  const c = limb.x * dy / norm, d = limb.y * dy / norm;
  const e = -a * root[0] - c * root[1], f = -b * root[0] - d * root[1];
  return [1+a,b,c,1+d,e,f] as const;
}

export class SnowTrees {
  changed: BoughBounds|null=null;
  private readonly trees = new Map<Prop,Tree>();
  private readonly nearby=new Map<number,Tree[]>();
  private readonly active=new Set<Tree>();
  private previous: { time: number; x: number; y: number } | null = null;
  private weatherTick = -1;
  private storm=1;
  private slopeWind:SkiWind|null=null;
  private nextWindShed=2.1;
  private lastBoughEvent=-Infinity;
  private landings:{x:number;y:number;at:number;amount:number}[]=[];
  private powder:{x:number;y:number;at:number;height:number;wind:number;seed:number}[]=[];

  constructor(private sprites: SnowSpriteCache, private reduced: boolean) {
    const loaded=new Set<string>();
    for(const prop of props){
      if(!isSnowTree(prop.kind))continue;
      const crown=treeCrown(prop.kind,prop.variant);
      if(!loaded.has(crown.rest.src)){
        loaded.add(crown.rest.src);
        sprites.preload(crown.rest);
      }
      const limbs=crown.limbs.map(shape=>({shape,x:0,y:0,vx:0,vy:0}));
      const reach=Math.max(...crown.limbs.map(shape=>Math.max(Math.abs(shape.tip[0]),Math.abs(shape.root[0]))+shape.radius))*prop.scale+40;
      const nearDepth=Math.max(...crown.limbs.map(shape=>Math.abs(shape.depth)+shape.radius))*prop.scale+32;
      const leftCell=Math.floor((prop.x-reach)/CONTACT_CELL);
      const rightCell=Math.floor((prop.x+reach)/CONTACT_CELL);
      const band=Math.max(nearDepth,150);
      const topCell=Math.floor((prop.y-band)/CONTACT_CELL),bottomCell=Math.floor((prop.y+band)/CONTACT_CELL);
      const tree={prop,leftCell,rightCell,topCell,bottomCell,reach,nearDepth,crown,limbs,active:false,wind:0,windTick:-1,lastShed:-10};
      this.trees.set(prop,tree);
      for(let row=topCell;row<=bottomCell;row++)for(let col=leftCell;col<=rightCell;col++){
        const key=contactKey(col,row),entries=this.nearby.get(key);
        if(entries)entries.push(tree);
        else this.nearby.set(key,[tree]);
      }
    }
  }

  update(engine: SnowEngine, lift: number, storm=1, gust=0) {
    const {x,y}=engine.player, {time}=engine;
    const previous=this.previous;
    this.previous={time,x,y};
    this.weatherTick=Math.floor(time*20);
    this.storm=storm;
    this.slopeWind=engine.slopeWind;
    if(!previous||time<=previous.time)return;
    for(let i=this.landings.length-1;i>=0;i--){
      const fall=this.landings[i];
      if(fall.at>time)continue;
      this.landings.splice(i,1);
      engine.field.deposit(fall.x,fall.y,18+fall.amount,13,fall.amount,true);
    }
    this.changed=null;
    const dt=Math.min(.1,time-previous.time);
    const steps=Math.ceil(dt*90), step=dt/steps;
    const head=lift+(engine.dodgeTime>0?33:68);
    const movements:Movement[]=Array.from({length:steps},(_,i)=>({
      fromX:previous.x+(x-previous.x)*i/steps,fromY:previous.y+(y-previous.y)*i/steps,
      x:previous.x+(x-previous.x)*(i+1)/steps,y:previous.y+(y-previous.y)*(i+1)/steps,
      feet:lift+6,head,
    }));
    const cell=Math.floor(x/CONTACT_CELL),row=Math.floor(y/CONTACT_CELL);
    for(const tree of this.active){
      if(engine.felled.has(tree.prop)){this.active.delete(tree);continue;}
      if(cell<tree.leftCell||cell>tree.rightCell||row<tree.topCell||row>tree.bottomCell)this.stepTree(tree,movements,step,time);
    }
    const nearby=this.nearby.get(contactKey(cell,row));
    if(!nearby)return;
    for(const tree of nearby){
      const {prop}=tree;
      if(engine.felled.has(prop))continue;
      if(tree.active||(Math.abs(x-prop.x)<=tree.reach&&Math.abs(y-prop.y)<=tree.nearDepth)){
        this.stepTree(tree,movements,step,time);
      }
    }
    if(engine.inside)return;
    const event=engine.forestEvent;
    const branchEvent=event?.kind==='bough'&&time-event.at<1.6&&event.at!==this.lastBoughEvent;
    const strongWind=(storm>=.74&&gust>=.60)||(this.slopeWind?.strength??0)>.79;
    if(!branchEvent&&(this.reduced||!strongWind||time<this.nextWindShed))return;
    const start=Math.floor(time*7)%nearby.length;
    for(let i=0;i<nearby.length;i++){
      const tree=nearby[(start+i)%nearby.length],{prop}=tree;
      if(engine.felled.has(prop)||tree.active||prop.kind==='shrub'||time-tree.lastShed<6||Math.abs(y-prop.y)>131||Math.abs(x-prop.x)>170)continue;
      const limb=tree.limbs[(start+i)%tree.limbs.length];
      const strength=branchEvent?Math.max(.70,gust):Math.max(gust,this.slopeWind?.strength??0);
      const direction=(this.slopeWind?.x??1)<0?-1:1;
      limb.vx+=31*strength*direction;
      limb.vy-=24*strength;
      tree.active=true;
      this.active.add(tree);
      this.releasePowder(tree,limb,time);
      this.nextWindShed=time+3.1+(prop.variant%4)*.68;
      if(branchEvent)this.lastBoughEvent=event.at;
      break;
    }
  }

  private stepTree(tree:Tree,movements:Movement[],step:number,time:number){
    const {prop}=tree;
    for(const movement of movements)for(const limb of tree.limbs){
      stepLimb(limb,prop,movement,step,this.reduced);
    }
    const active=tree.limbs.some(({x,y,vx,vy})=>Math.max(Math.abs(x),Math.abs(y),Math.abs(vx)*.06,Math.abs(vy)*.06)>.12);
    if(active&&time-tree.lastShed>1.3){
      const touched=tree.limbs.find(limb=>Math.abs(limb.vx)+Math.abs(limb.vy)>12);
      if(touched)this.releasePowder(tree,touched,time);
    }
    if(!active&&tree.active)for(const limb of tree.limbs)limb.x=limb.y=limb.vx=limb.vy=0;
    if(active||tree.active){
      const sprite=tree.crown.rest;
      const base=projectAdventureY(prop.y);
      const left=prop.x+(sprite.x-52)*prop.scale, right=left+(sprite.w+104)*prop.scale;
      const top=base+(sprite.y-35)*prop.scale, bottom=base+32;
      const bounds=this.changed;
      this.changed=bounds?{
        left:Math.min(left,bounds.left),right:Math.max(right,bounds.right),
        top:Math.min(top,bounds.top),bottom:Math.max(bottom,bounds.bottom),
      }:{left,right,top,bottom};
    }
    tree.active=active;
    if(active)this.active.add(tree);
    else this.active.delete(tree);
  }

  private releasePowder(tree:Tree,limb:Limb,time:number){
    const {prop}=tree;
    const {tip,depth}=limb.shape;
    const x=prop.x+(tip[0]+limb.x)*prop.scale;
    const y=projectAdventureY(prop.y+depth*prop.scale);
    const height=clamp((projectAdventureY(depth)-tip[1]-limb.y)*prop.scale,13,150);
    const wind=this.storm+(this.slopeWind?.x??0)*.023;
    const flight=Math.sqrt(height/175)+.045;
    this.landings.push({x:x+wind*13*flight,y:y/projection,at:time+flight,amount:clamp(limb.shape.radius*prop.scale*.29,1,4.5)});
    this.powder.push({x,y,at:time,height,wind,seed:prop.variant+prop.x*.01});
    if(this.powder.length>8)this.powder.shift();
    tree.lastShed=time;
  }

  drawPowder(c:CanvasRenderingContext2D,view:{x:number;y:number},fit:number,time:number,darkness:number){
    this.powder=this.powder.filter(burst=>time-burst.at<1.1);
    for(const {x,y,at,height,wind,seed} of this.powder){
      const age=time-at;
      c.globalAlpha=(1-age/1.1)*(.94-darkness*.21);
      c.fillStyle=darkness>.6?'#abc1d2':'#f2f5ee';
      for(let i=0;i<13;i++){
        const t=age-i%3*.045;
        if(t<0)continue;
        const vx=Math.sin(seed+i*2.39)*(13+i*2)+wind*13;
        const vertical=Math.min(0,-height+t*t*(115+i*10)-Math.cos(i)*8*t);
        const size=Math.max(2,Math.round((i%3+2)*(1-t*.55)));
        c.fillRect(Math.floor((x-view.x+vx*t)*fit),Math.floor((y-view.y+vertical+Math.sin(i)*7)*fit),size*fit,size*fit);
      }
    }
    c.globalAlpha=1;
  }

  draw(c:CanvasRenderingContext2D,prop:Prop){
    const tree=this.trees.get(prop)!;
    if(!this.reduced&&tree.windTick!==this.weatherTick){
      tree.windTick=this.weatherTick;
      const time=this.weatherTick/20;
      const gust=windAt(time,prop.x,prop.y,this.storm).strength;
      const breeze=(this.slopeWind?.x??0)*.026;
      tree.wind=(isTallTree(prop.kind)?.43:1)*(gust+breeze)*(1.16+.42*Math.sin(time*2.7+prop.variant)+.18*Math.sin(time*5-prop.variant));
    }
    c.transform(1,0,Math.tan(-tree.wind*Math.PI/180),1,0,0);
    if(!tree.active){
      this.sprites.draw(c,tree.crown.rest);
      return;
    }
    this.sprites.draw(c,tree.crown.core);
    tree.limbs.forEach((limb,i)=>{
      c.save();
      c.transform(...bend(limb));
      this.sprites.draw(c,tree.crown.limbs[i].sprite);
      c.restore();
    });
    this.sprites.draw(c,tree.crown.top);
  }
}
