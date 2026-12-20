import {rollDuration,rollSpeed,rollLift} from '../lab/roll';
import type {WinterJourney} from '../lab/journey';
import type {Prop} from './snow-map';
import {forestCover} from './snow-exposure';
import {AVALANCHE_BANKS, AVALANCHE_TRIGGER} from './gorge-avalanche';
import {projectAdventureY} from '../go/app/adventure-projection';
import {SKI_TOP_SPEED,SnowSkiRun,type SkiTrack} from './snow-ski-run';
import {SKI_START,SKI_JUMP_FIELD_Y,skiApproachY,riverEdge,riverFarBank,slopeSnow,skiWind,type SkiWind} from './snow-ski-course';
import {makeSlopeSloughs,sloughPressure,sloughProgress,sloughX,sloughY,SLOUGH_END,SLOUGH_RELEASE} from './snow-slope-snow';
import {SlopeClumps} from './snow-slope-clumps';
import {chapterTask,type SnowChapter,type SnowCheckpoint,type SnowTestStage} from './snow-story';
import {snowRandom} from './snow-random';
import {knopikPawContact} from '../go/app/knopik-gait';
import {SnowRiverCrossing} from './snow-river-crossing';
import {SnowWildlife} from './snow-wildlife';
import { NeighborhoodEngine, type NeighborhoodView } from '../go/app/neighborhood-engine.ts';
import { CABIN_FURNITURE, HUT, LOGBOOK, SKIS, SPAWN, WIND, WORLD, canStand as canStandOnMap, inShelter, ridgeY, trailDistance } from './snow-map.ts';
import {BOUGH, inStream, streamX, lakeIce, LEGACY_X, INTRO_START, LOG, ROUTE_LENGTH, TRAIL_END, GORGE_ENTRY, GORGE_EXIT, SHELF_START, routeAt, routePoint, forestSnow, ease} from './snow-route.ts';

const CELL=6, COLS=Math.ceil(WORLD.w/CELL)+1, ROWS=Math.ceil(WORLD.h/CELL)+1;
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
function smooth(a:number,b:number,x:number){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}
const dunes=[
  [1183,589,81,62,58], [1348,694,89,61,64], [1332,465,52,81,44],
  [1590,640,100,54,49], [978,505,62,58,50], [780,602,135,81,56],
  [683,425,66,50,45], [480,730,160,103,54], [1700,800,125,94,58],
  [2055,750,154,87,52], [2530,480,118,67,61], [1430,1050,120,105,63],
  [960,920,95,85,58], [720,1220,136,68,60], [1170,1440,126,112,54]
];
function untouched(x:number,y:number) {
  if(y<ridgeY(x)||inShelter(x,y))return 0;
  if(y>=riverFarBank(x))return 4+18*ease(4,120,y-riverFarBank(x))*(.5+.5*Math.sin(x*.019+y*.024));
  if(y>riverEdge(x))return 0;
  const hillside=ease(9300,10600,x)*ease(770,1380,y);
  if(hillside>=1)return slopeSnow(x,y);
  const forestWeight=1-ease(LEGACY_X-350,LEGACY_X+370,x);
  if(forestWeight===1)return forestSnow(x,y);
  const path=x>=LEGACY_X-78?trailDistance(x,y):Infinity;
  const localX=x-LEGACY_X;
  const trailEdge=smooth(24,78,path);
  const waves=(1+Math.sin(x*.014+y*.009+1.23*Math.sin(y*.012)))*.5;
  let h=2+trailEdge*(3.5+waves*waves*14);
  for(const [cx,cy,rx,ry,peak] of dunes){
    if(Math.abs(y-cy)>ry*1.6||Math.abs(localX-cx)>rx*1.95)continue;
    const nx=(localX-cx+.4*(y-cy))/rx,ny=(y-cy)/ry;
    const cap=Math.max(0,1-(nx*nx+ny*ny)*.56);
    h+=cap*cap*peak*trailEdge;
  }
  // The clearing in front of the hut is sheltered from the prevailing wind.
  const pad=Math.max(Math.abs(x-HUT.x)-HUT.w/2,Math.abs(y-HUT.y)-18);
  h*=.28+.72*smooth(0,52,pad);
  if(x>HUT.x&&x<=SKI_START.x&&y<1110){
    const d=Math.abs(y-skiApproachY(x)),rim=7*Math.sin(x*.044)+4*Math.cos(x*.087+y*.039);
    h=h*(.41+.59*ease(12,56+rim,d))+(3+9*waves)*ease(19,43+rim,d)*ease(95,55+rim,d);
  }
  if(hillside>0)h+=(slopeSnow(x,y)-h)*hillside;
  return forestWeight===0?h:h+(forestSnow(x,y)-h)*forestWeight;
}
const FIELD_TILE=24, FIELD_COLS=Math.ceil(COLS/FIELD_TILE);
const MAX_PRESS_WIDTH=2*Math.ceil(40*1.82/CELL)+3;
export type DirtyRect={x:number;y:number;w:number;h:number};
type SnowTile={base:Float32Array;current:Float32Array;packed:Uint8Array};
export class SnowField {
  private readonly tiles=new Map<number,SnowTile>();
  private recentId=-1;
  private recent!:SnowTile;
  private readonly bankCells=new Int32Array(MAX_PRESS_WIDTH*MAX_PRESS_WIDTH);
  private readonly bankWeights=new Float64Array(this.bankCells.length);
  // Only the loose lips of new tracks can slide. Untouched terrain, avalanche
  // banks and the floor of a compacted track keep their initial slope.
  private sliding=new Set<number>();
  private nextSlide=new Set<number>();
  private dirtyRegions:DirtyRect[]=[];
  version=0;
  get dirty(){return this.dirtyRegions.length>0;}

  private tile(i:number,j:number){
    const tx=Math.floor(i/FIELD_TILE),ty=Math.floor(j/FIELD_TILE),id=ty*FIELD_COLS+tx;
    if(id===this.recentId)return this.recent;
    let tile=this.tiles.get(id);
    if(!tile){
      const size=FIELD_TILE*FIELD_TILE;
      tile={base:new Float32Array(size),current:new Float32Array(size),packed:new Uint8Array(size)};
      for(let y=0;y<FIELD_TILE;y++)for(let x=0;x<FIELD_TILE;x++){
        tile.base[y*FIELD_TILE+x]=untouched((tx*FIELD_TILE+x)*CELL,(ty*FIELD_TILE+y)*CELL);
      }
      tile.current.set(tile.base);
      this.tiles.set(id,tile);
    }
    this.recentId=id;
    this.recent=tile;
    return tile;
  }

  private read(x:number,y:number,original:boolean,output?:Float32Array,packing=false){
    if(x<0||y<0||x>WORLD.w||y>WORLD.h){
      if(output)output[0]=output[1]=0;
      return 0;
    }
    const gx=x/CELL,gy=y/CELL,i=Math.min(COLS-2,Math.floor(gx)),j=Math.min(ROWS-2,Math.floor(gy));
    const a=this.tile(i,j),ix=i%FIELD_TILE,iy=j%FIELD_TILE;
    const east=ix+1===FIELD_TILE,south=iy+1===FIELD_TILE;
    const b=east?this.tile(i+1,j):a,c=south?this.tile(i,j+1):a,d=east&&south?this.tile(i+1,j+1):east?b:c;
    const nx=east?0:ix+1,ny=south?0:iy+1;
    const k=iy*FIELD_TILE+ix,k1=iy*FIELD_TILE+nx,k2=ny*FIELD_TILE+ix,k3=ny*FIELD_TILE+nx;
    const dx=gx-i,dy=gy-j,top=1-dy,left=1-dx;
    if(packing)return ((a.packed[k]*left+b.packed[k1]*dx)*top+(c.packed[k2]*left+d.packed[k3]*dx)*dy)/255;
    if(output){
      output[0]=(a.current[k]*left+b.current[k1]*dx)*top+(c.current[k2]*left+d.current[k3]*dx)*dy;
      output[1]=(a.base[k]*left+b.base[k1]*dx)*top+(c.base[k2]*left+d.base[k3]*dx)*dy;
      return output[0];
    }
    return original?(a.base[k]*left+b.base[k1]*dx)*top+(c.base[k2]*left+d.base[k3]*dx)*dy:
      (a.current[k]*left+b.current[k1]*dx)*top+(c.current[k2]*left+d.current[k3]*dx)*dy;
  }
  readHeight(x:number,y:number,output:Float32Array){this.read(x,y,false,output);}
  height(x:number,y:number){return this.read(x,y,false);}
  firmness(x:number,y:number){return this.read(x,y,false,undefined,true);}
  original(x:number,y:number){return this.read(x,y,true);}
  takeDirty(){const regions=this.dirtyRegions;this.dirtyRegions=[];return regions;}

  carveSkis(previous:SkiTrack|null,track:SkiTrack){
    const plow=track.plow??0,firm=track.firm??0,powder=track.powder??0;
    const slip=track.slip??0;
    for(const side of [-1,1]){
      if(track.stride*side>.52)continue;
      const through=previous&&previous.stride*side<.52&&Math.hypot(track.x-previous.x,track.y-previous.y)<21;
      const x=track.x+Math.sin(track.angle)*track.spread*side;
      const y=track.y-Math.cos(track.angle)*track.spread*side;
      const startX=through?previous.x+Math.sin(previous.angle)*previous.spread*side:x-Math.cos(track.angle)*2;
      const startY=through?previous.y-Math.cos(previous.angle)*previous.spread*side:y-Math.sin(track.angle)*2;
      const load=clamp(track.pressure-side*(track.edge??0)*(.15+slip*.18),.12,1.3);
      this.carveSki(startX,startY,x,y,load,plow,slip,firm,powder);
    }
  }

  private carveSki(x0:number,y0:number,x1:number,y1:number,pressure:number,plow:number,slip:number,firm:number,powder:number){
    const displacement=(1-firm*.63)*(1+powder*.38);
    const radius=4.45+pressure*2.2+plow*1.65+slip*1.8-firm*1.24;
    const shoulder=2.35+slip*1.25+powder*.8;
    const lipRadius=radius+shoulder+2.55;
    const left=clamp(Math.floor((Math.min(x0,x1)-lipRadius)/CELL),0,COLS-1);
    const right=clamp(Math.ceil((Math.max(x0,x1)+lipRadius)/CELL),0,COLS-1);
    const top=clamp(Math.floor((Math.min(y0,y1)-lipRadius)/CELL),0,ROWS-1);
    const bottom=clamp(Math.ceil((Math.max(y0,y1)+lipRadius)/CELL),0,ROWS-1);
    const dx=x1-x0,dy=y1-y0,squared=Math.max(1,dx*dx+dy*dy);
    let changed=false;
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const sx=i*CELL-x0,sy=j*CELL-y0,along=clamp((sx*dx+sy*dy)/squared,0,1);
      const distance=Math.hypot(sx-dx*along,sy-dy*along);
      if(distance>=lipRadius)continue;
      const tile=this.tile(i,j),k=(j%FIELD_TILE)*FIELD_TILE+i%FIELD_TILE;
      const before=tile.current[k],fresh=tile.base[k];
      if(fresh<(firm>.54?.65:1.6))continue;
      const tread=Math.min(fresh*.64,2.1+fresh*.29+pressure*4.7)*displacement;
      const inside=1-ease(radius*.25,radius,distance);
      const rim=ease(radius+.3,radius+shoulder,distance)*(1-ease(radius+shoulder,lipRadius,distance));
      // Neighbouring berms can rise, but a second pass cannot fill a cut.
      const after=inside>0?Math.min(before,fresh-tread*inside):
        before>=fresh-.17?Math.max(before,fresh+Math.min(5,tread*(.43+.23*plow+.1*slip))*rim):before;
      if(Math.abs(before-after)<.045)continue;
      if(before>after)tile.packed[k]=Math.min(255,tile.packed[k]+Math.ceil(192*inside*pressure));
      tile.current[k]=after;
      changed=true;
    }
    if(changed)this.markDirty(left,top,right,bottom);
  }

  deposit(x:number,y:number,radiusX:number,radiusY:number,depth:number,powder=false){
    const skew=.17;
    const left=clamp(Math.floor((x-radiusX)/CELL),0,COLS-1),right=clamp(Math.ceil((x+radiusX)/CELL),0,COLS-1);
    const reach=radiusY+skew*radiusX;
    const top=clamp(Math.floor((y-reach)/CELL),0,ROWS-1),bottom=clamp(Math.ceil((y+reach)/CELL),0,ROWS-1);
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const lateral=i*CELL-x;
      const rx=lateral/radiusX,ry=(j*CELL-y+lateral*skew)/radiusY;
      const radius=rx*rx+ry*ry;
      if(radius>=1)continue;
      const height=depth*(1-radius)**1.5*(.92+.08*Math.cos(i*.9+j*1.7));
      const tile=this.tile(i,j),k=(j%FIELD_TILE)*FIELD_TILE+i%FIELD_TILE;
      // Windfall has a finite source. Repeated gusts cannot build a wall.
      let added=height;
      if(powder){
        if(!tile.base[k])continue;
        added=Math.min(height,Math.max(0,untouched(i*CELL,j*CELL)+6-tile.base[k]));
      }
      tile.packed[k]*=tile.current[k]/Math.max(.01,tile.current[k]+added*3);
      tile.base[k]+=added;
      tile.current[k]+=added;
    }
    this.markDirty(left,top,right,bottom);
  }

  press(x:number,y:number,angle:number,wide:boolean,strength:number,spread=0) {
    if(this.height(x,y)<.08||inShelter(x,y))return;
    const radial=spread>0;
    const c=Math.cos(angle),s=Math.sin(angle),across=radial?Math.min(spread,40):wide?22:9,along=radial?across:wide?24:12;
    const reach=along*1.82;
    const left=clamp(Math.floor((x-reach)/CELL),0,COLS-1),right=clamp(Math.ceil((x+reach)/CELL),0,COLS-1);
    const top=clamp(Math.floor((y-reach)/CELL),0,ROWS-1),bottom=clamp(Math.ceil((y+reach)/CELL),0,ROWS-1);
    let load=0,edgeWeight=0,bankCount=0;
    for(let j=top;j<=bottom;j++)for(let i=left;i<=right;i++){
      const tile=this.tile(i,j),k=(j%FIELD_TILE)*FIELD_TILE+i%FIELD_TILE;
      if(tile.base[k]<.1)continue;
      const dx=i*CELL-x,dy=j*CELL-y;
      const ax=(dx*c+dy*s)/along,ay=(dy*c-dx*s)/across;
      const radius=ax*ax+ay*ay;
      if(radius<1){
        // The first pass collapses the air pockets. Packed snow supports
        // subsequent steps and deflects less snow to the sides.
        const packed=tile.packed[k]/255,pressure=(1-radius)*clamp(strength,0,1);
        const floor=tile.base[k]*(.19+.13*packed);
        const delta=Math.max(0,(tile.current[k]-floor)*pressure*(1-packed*.69));
        if(delta>.009){
          tile.current[k]-=delta;
          tile.packed[k]=Math.min(255,tile.packed[k]+Math.ceil((255-tile.packed[k])*pressure*.89));
          load+=delta*(.49-.21*packed);
        }
      }else if(radius<3.3){
        const weight=(1-Math.abs(Math.sqrt(radius)-1.4)/.45)*(radial?1:Math.abs(ay));
        if(weight>0){
          this.bankCells[bankCount]=j*COLS+i;
          this.bankWeights[bankCount++]=weight;
          edgeWeight+=weight;
        }
      }
    }
    if(load<.01)return;
    // Some pores collapse under pressure. The remaining displaced volume forms two shoulders.
    for(let i=0;i<bankCount;i++){
      const pos=this.bankCells[i],col=pos%COLS,row=Math.floor(pos/COLS);
      const tile=this.tile(col,row),k=(row%FIELD_TILE)*FIELD_TILE+col%FIELD_TILE;
      const rise=Math.min(Math.max(0,tile.base[k]+15-tile.current[k]),load*this.bankWeights[i]/edgeWeight);
      if(rise<.001)continue;
      tile.current[k]+=rise;
      tile.packed[k]*=1-Math.min(.62,rise*.14);
      if(tile.current[k]-tile.base[k]>.35)this.sliding.add(pos);
    }
    this.markDirty(left,top,right,bottom);
  }

  settle(){
    if(!this.sliding.size)return;
    const next=this.nextSlide;
    // Let loose grains tumble down the steepest face. Transfer only the
    // heaped volume, never the underlying snow. Stop below the repose slope.
    for(const pos of this.sliding){
      const i=pos%COLS,j=Math.floor(pos/COLS);
      if(!i||!j||i>=COLS-1||j>=ROWS-1)continue;
      const tile=this.tile(i,j),k=(j%FIELD_TILE)*FIELD_TILE+i%FIELD_TILE;
      const excess=tile.current[k]-tile.base[k];
      if(excess<.15)continue;
      let steep=0,toX=i,toY=j;
      for(let d=0;d<4;d++){
        const col=i+(d===0?1:d===1?-1:0),row=j+(d===2?1:d===3?-1:0);
        const target=this.tile(col,row),idx=(row%FIELD_TILE)*FIELD_TILE+col%FIELD_TILE;
        if(!target.base[idx])continue;
        const slope=tile.current[k]-target.current[idx]-CELL*.79;
        if(slope>steep){steep=slope;toX=col;toY=row}
      }
      const dst=this.tile(toX,toY),n=(toY%FIELD_TILE)*FIELD_TILE+toX%FIELD_TILE;
      const amount=Math.min(excess*.38,steep*.24,15+dst.base[n]-dst.current[n]);
      if(amount<.055)continue;
      tile.current[k]-=amount;
      dst.current[n]+=amount;
      dst.packed[n]*=1-Math.min(.4,amount*.09);
      next.add(pos);
      if(dst.current[n]-dst.base[n]>.15)next.add(toY*COLS+toX);
      this.markDirty(i-1,j-1,i+1,j+1);
    }
    this.sliding.clear();
    this.nextSlide=this.sliding;
    this.sliding=next;
  }

  private markDirty(left:number,top:number,right:number,bottom:number){
    let minX=left*CELL-CELL,minY=top*CELL-CELL,maxX=right*CELL+CELL,maxY=bottom*CELL+CELL;
    const regions=this.dirtyRegions;
    for(let i=regions.length-1;i>=0;i--){
      const old=regions[i];
      if(regions.length<24&&(minX>old.x+old.w||maxX<old.x||minY>old.y+old.h||maxY<old.y))continue;
      minX=Math.min(minX,old.x);minY=Math.min(minY,old.y);
      maxX=Math.max(maxX,old.x+old.w);maxY=Math.max(maxY,old.y+old.h);
      regions.splice(i,1);
    }
    regions.push({x:minX,y:minY,w:maxX-minX,h:maxY-minY});
    this.version++;
  }
}

export type SnowPrint={x:number;y:number;angle:number;left:boolean;time:number;animal?:'hare'|'ptarmigan'};
export type PrologueStage='approach'|'reveal'|'drift'|'gorge'|'whiteout'|'shelter'|'arrival'|'free';
export type SnowAction='jump'|'run';
export type SnowHint='roll'|'jump'|'run'|'log'|'ski'|'crest'|'ice'|'tracks'|'bend'|'tracksAgain'|'door';
export type SnowView=NeighborhoodView & {
  stage:PrologueStage; jumpVisible:boolean; jumpReady:boolean;
  runVisible:boolean; runReady:boolean; hint:SnowHint|null;
  chapter:SnowChapter; task:string; onSkis:boolean; meters:number; cinematic:boolean; hp:number; swimming:boolean;
};
const REVEAL_SECONDS=3.6;
const LOG_JUMP_SECONDS=.86,HOP_SECONDS=.64,RECOVERY=.105;
type SnowJump={started:number;from:number;to:number;x:number;y:number;overLog:boolean;speed:number;duration:number;landed:boolean;ground:{x:number;y:number}};
const SKIRT_TURNS=[.77,1.26,1.53] as const;
type ShelterWork='look'|'write'|'clean';
type ForestEvent={kind:'gust'|'bough';at:number};
export class SnowEngine extends NeighborhoodEngine {
  player={...SPAWN,angle:Math.PI/2,hp:3};
  readonly field=new SnowField();
  readonly felled=new Set<Prop>();
  journey?:WinterJourney;
  takeControl(){
    // The opening walk can play by itself or yield immediately to the player.
    if(this.stage==='approach'||this.stage==='reveal')this.enter('drift');
    if(this.stage==='drift')this.jumpUnlocked=this.runUnlocked=true;
  }
  readonly prints:SnowPrint[]=[];
  readonly wildlife:SnowWildlife;
  private readonly random:()=>number;
  private nextForestEvent:number;
  forestEvent:ForestEvent|null=null;
  private detourSide=1;
  private detourUntil=-Infinity;
  lastPaw:SnowPrint|null=null;
  footfall=0;
  footfallType:'step'|'land'='step';
  private gaitDistance=0;
  private gaitWeight=0;
  private gaitLoad=0;
  get forestCover(){return this.inside?0:forestCover(this.player.x,this.player.y);}
  private walkDrive={x:0,y:0};
  private resistanceDepth=0;
  private previousPose={time:-1,x:0,y:0,angle:0,lift:0,sink:0,gait:0,weight:0,load:0,surface:0,suspension:0};
  coat=0;
  shake=0;
  shakeSerial=0;
  sink=0;
  snowDepth=0;
  private dwell=0;
  private pressureStep=0;
  private shakeDelay=0;
  private shakeTime=0;
  private shedding=0;
  private waded=false;
  chapter:SnowChapter='journal';
  skiRun:SnowSkiRun|null=null;
  riverRun:SnowRiverCrossing|null=null;
  skiSurface=0;
  readonly downhillSlides:ReturnType<typeof makeSlopeSloughs>;
  readonly slopeClumps:SlopeClumps;
  slopeWind:SkiWind|null=null;
  private readonly slopeWindPhase:number;
  private slopeWeatherTick=-1;
  private storyAt=0;
  private nightAt=-Infinity;
  private storyWork:{kind:ShelterWork;started:number;duration:number}|null=null;
  stage:PrologueStage='free';
  chapterTime=0;
  introDistance=0;
  private enteredAt=0;
  private rawInput={x:0,y:0};
  private avalancheStart=-Infinity;
  private nextSnowBank=0;
  private jumpUnlocked:boolean;
  private runUnlocked:boolean;
  private running=false;
  private lesson:{hint:SnowHint;until:number}|null=null;
  boughAt=-Infinity;
  private winterClues=0;
  private taughtLog=false;
  private taughtCrest=false;
  private sprint=0;
  lastLanding:{x:number;y:number;time:number;depth:number}|null=null;
  lastPlow:{x:number;y:number;angle:number;time:number;power:number}|null=null;
  private nextSettle=0;
  private activeJump:SnowJump|null=null;

  constructor(progress:ConstructorParameters<typeof NeighborhoodEngine>[0],events:ConstructorParameters<typeof NeighborhoodEngine>[1],intro=false,seed=Math.floor(Math.random()*0x100000000),checkpoint:SnowCheckpoint='journal'){
    super(progress,events);
    this.jumpUnlocked=this.runUnlocked=!intro;
    this.wildlife=new SnowWildlife(print=>this.addPrint(print),seed,(x,y)=>this.field.height(x,y));
    this.downhillSlides=makeSlopeSloughs(seed);
    this.slopeClumps=new SlopeClumps(seed);
    this.slopeWindPhase=snowRandom(seed^0x6a2c8309)()*Math.PI*2;
    this.random=snowRandom(seed^0x9e3779b9);
    this.nextForestEvent=(intro?440:100)+this.random()*220;
    if(intro){
      this.stage='approach';
      this.player={...INTRO_START,angle:0,hp:3};
    }else{
      this.chapter=checkpoint;
      if(checkpoint==='wind'||checkpoint==='sleep')Object.assign(this.player,{x:HUT.x,y:HUT.front-43});
      if(checkpoint==='record')Object.assign(this.player,{x:WIND.x+36,y:WIND.y+27});
      if(checkpoint==='clean'||checkpoint==='equip'||checkpoint==='approach')Object.assign(this.player,{x:HUT.x+20,y:HUT.front+56});
      if(checkpoint==='approach')this.mountSkis();
      if(checkpoint==='crossed'){
        Object.assign(this.player,{x:SKI_START.x,y:riverFarBank(SKI_START.x)+44,angle:Math.PI/2});
        this.riverRun=new SnowRiverCrossing(this.player.x,seed^0x662bf);
        this.riverRun.finished=true;
      }
      if(checkpoint==='descent'||checkpoint==='river'){
        Object.assign(this.player,{...SKI_START,angle:Math.PI/2});
        this.mountSkis();
        if(checkpoint==='river'){
          this.player.y=riverEdge(this.player.x)-95;
          this.skiRun!.park(this.player);
        }
        else this.showHint('ski',13);
      }
    }
  }

  static forTest(progress:ConstructorParameters<typeof NeighborhoodEngine>[0],events:ConstructorParameters<typeof NeighborhoodEngine>[1],target:SnowTestStage){
    if(target.startsWith('intro:')){
      const picked=target.slice(6) as Exclude<PrologueStage,'free'>|'avalanche';
      const stage=picked==='avalanche'?'gorge':picked;
      const engine=new SnowEngine(progress,events,true,31092);
      const positions={
        approach:0,reveal:TRAIL_END,drift:TRAIL_END+73,gorge:GORGE_ENTRY+46,
        whiteout:GORGE_EXIT+93,shelter:SHELF_START+73,arrival:ROUTE_LENGTH-29,
      } as const;
      const route=routePoint(positions[stage]);
      let {x,y}=route;
      if(picked==='avalanche'){x=AVALANCHE_TRIGGER.x-20;y=AVALANCHE_TRIGGER.y+9;}
      if(stage==='arrival'){x=HUT.x;y=HUT.front-18;}
      if(!canStandOnMap(x,y,13)){
        for(const [dx,dy] of [[22,0],[-22,0],[0,24],[0,-24],[35,14],[-35,14]]){
          if(canStandOnMap(x+dx,y+dy,13)){x+=dx;y+=dy;break;}
        }
      }
      Object.assign(engine.player,{x,y,angle:stage==='arrival'?-Math.PI/2:Math.atan2(route.uy,route.ux)});
      engine.enter(stage);
      engine.introDistance=positions[stage];
      engine.jumpUnlocked=engine.runUnlocked=stage==='drift'||stage==='gorge'||stage==='whiteout'||stage==='shelter'||stage==='arrival';
      if(picked==='avalanche')engine.avalancheStart=0;
      return engine;
    }
    const chapter=target.slice(8) as SnowChapter;
    const checkpoint=chapter==='waking'||chapter==='sleeping'?'sleep':chapter==='crossing'?'river':chapter;
    const seed=chapter==='approach'||chapter==='descent'?undefined:31092;
    const engine=new SnowEngine(progress,events,false,seed,checkpoint);
    const bed=CABIN_FURNITURE[0],player=engine.player;
    if(chapter==='journal')Object.assign(player,{x:LOGBOOK.x-22,y:LOGBOOK.y+32});
    if(chapter==='record')engine.nightAt=0;
    if(chapter==='sleep'||chapter==='sleeping')Object.assign(player,{x:bed.x+49,y:bed.y+17});
    if(chapter==='waking')Object.assign(player,{x:HUT.x-25,y:HUT.front-45,angle:Math.PI/2});
    if(chapter==='clean'||chapter==='equip')Object.assign(player,{x:SKIS.x+12,y:SKIS.y+36});
    if(chapter==='approach')engine.showHint('ski',11);
    if(chapter==='crossing'){
      player.y=riverEdge(player.x)+525;
      engine.enterRiver();
    }
    engine.changeChapter(chapter);
    return engine;
  }

  get windSurge(){
    if(this.forestEvent?.kind!=='gust')return 0;
    const age=this.time-this.forestEvent.at;
    return ease(0,.68,age)*(1-ease(1.02,3.8,age));
  }
  get avalancheAge(){return this.avalancheStart===-Infinity?-1:this.time-this.avalancheStart;}
  get cinematic(){
    return this.stage==='approach'||this.stage==='reveal'||this.stage==='arrival'||this.chapter==='sleeping'||this.chapter==='waking';
  }
  get wearingSkis(){return this.skiRun?.onSkis??false;}
  private get skiMotion(){return !!this.skiRun&&!this.skiRun.parked;}
  get skisByCabin(){return !this.skiRun;}
  get avalancheAudio(){
    const age=this.avalancheAge;
    if(age>=0&&age<4.6)return {age,volume:1};
    let active:{age:number;volume:number}|null=null;
    for(const slide of this.downhillSlides){
      const age=this.time-slide.at;
      if(age<0||age>=SLOUGH_END)continue;
      const progress=sloughProgress(age);
      const distance=Math.hypot(this.player.x-sloughX(slide,progress),this.player.y-sloughY(slide,progress));
      const volume=(1-ease(72,554,distance))*slide.strength;
      if(volume>.035&&volume>(active?.volume??0))active={age,volume};
    }
    return active;
  }
  get cleaningSkis(){return this.storyWork?.kind==='clean'?this.workProgress:0;}
  private get workProgress(){
    const work=this.storyWork;
    return work?clamp((this.time-work.started)/work.duration,0,1):0;
  }
  protected beforeStep(){
    const pose=this.previousPose,player=this.player;
    pose.time=this.time;
    pose.x=player.x;pose.y=player.y;pose.angle=player.angle;
    pose.lift=this.jumpLift;pose.sink=this.sink;pose.surface=this.skiSurface;
    pose.suspension=this.skiRun?.suspension??0;
    pose.gait=this.riverRun?.gait??(this.skiRun?.walking?this.skiRun.cadence:this.gaitDistance);
    pose.weight=this.gaitWeight;pose.load=this.gaitLoad;
  }
  renderPose(snap=false){
    const pose=this.previousPose,{x,y,angle,hp}=this.player;
    const blend=snap||pose.time<0||this.time-pose.time>1/30||Math.hypot(x-pose.x,y-pose.y)>28?1:this.stepBlend;
    const mix=(from:number,to:number)=>from+(to-from)*blend;
    const delta=angle-pose.angle;
    return {player:{x:mix(pose.x,x),y:mix(pose.y,y),angle:blend===1?angle:pose.angle+Math.atan2(Math.sin(delta),Math.cos(delta))*blend,hp},
      lift:mix(pose.lift,this.jumpLift),sink:mix(pose.sink,this.sink),surface:mix(pose.surface,this.skiSurface),
      gait:mix(pose.gait,this.riverRun?.gait??(this.skiRun?.walking?this.skiRun.cadence:this.gaitDistance)),weight:mix(pose.weight,this.gaitWeight),load:mix(pose.load,this.gaitLoad),
      suspension:mix(pose.suspension,this.skiRun?.suspension??0)};
  }
  private get groundTravelAngle(){
    const dx=this.player.x-this.previousPose.x,dy=this.player.y-this.previousPose.y;
    return dx||dy?Math.atan2(dy,dx):this.player.angle;
  }
  get animationState(){
    const river=this.riverRun;
    if(river){
      const moving=river.moving;
      return {...super.animationState,moving,walkDistance:river.gait,gaitWeight:moving?1:0,sprint:this.sprint,
        swimming:river.swimming&&!river.climbing&&!river.down?1:0,
        swimStroke:river.stroke,climbPhase:river.climbing?river.jumpPhase:undefined,
        jumpPose:river.jumping?{crouch:0,rise:river.jumpPhase,airborne:true,recover:0}:undefined};
    }
    const jump=this.activeJump,age=jump?this.time-jump.started:0,run=this.skiMotion?this.skiRun:null,work=this.storyWork;
    const jumpPose=jump?{
      crouch:(1-ease(0,.085,age))*.46,rise:this.airborne?this.jumpPhase:0,
      airborne:this.airborne,recover:jump.landed?1-ease(0,RECOVERY,age-jump.duration):0,
    }:undefined;
    return {...super.animationState,walkDistance:run?.walking?run.cadence:this.gaitDistance,
      moving:run?run.walking:this.moving&&!jump,sprint:this.sprint,gaitWeight:run?undefined:this.gaitWeight,jumpPose,
      movementAngle:!run&&!jump&&!work&&this.moving?this.groundTravelAngle:undefined,
      skiFall:run?.fallPose,
      skiing:run?.onSkis?{lean:run.edge,brake:run.brake,tuck:run.tuck,polePhase:run.polePhase,
        poleTips:run.polePlants?.map(tip=>({
          x:tip.x-this.player.x,
          y:projectAdventureY(tip.y-this.player.y)+this.skiSurface-this.field.height(tip.x,tip.y),
        })),
        air:run.lift/48,stride:run.stride,dismount:run.dismount}:undefined,
      working:work?{kind:work.kind==='clean'?'cleanSkis':work.kind==='look'?'photo':'write',elapsed:this.time-work.started,progress:this.workProgress}:undefined};
  }
  get jumpPhase(){
    const jump=this.activeJump;
    return jump?clamp((this.time-jump.started)/jump.duration,0,1):1;
  }
  get airborne(){return this.riverRun?this.riverRun.jumping:this.skiMotion?this.skiRun!.lift>0:!!this.activeJump&&this.jumpPhase<1;}
  get jumpLift(){
    if(this.dodgeTime)return rollLift(1-this.dodgeTime/rollDuration);
    if(this.riverRun)return this.riverRun.lift;
    if(this.skiMotion)return this.skiRun!.lift;
    const p=this.jumpPhase;
    return this.airborne?4*p*(1-p)*(this.activeJump?.overLog?65:46):0;
  }
  get jumpPitch(){
    if(this.riverRun)return this.riverRun.fallPitch;
    if(this.skiMotion)return this.skiRun!.edge*10+this.skiRun!.fallPose*84+this.skiRun!.chatter;
    const jump=this.activeJump;
    if(!jump)return 0;
    const age=this.time-jump.started;
    const pitch=this.airborne?-Math.sin(this.jumpPhase*Math.PI*2)*11:
      (1-ease(0,.085,age))*3.22+(jump.landed?1-ease(0,RECOVERY,age-jump.duration):0)*9;
    return pitch*Math.cos(this.player.angle);
  }
  get jumpVisible(){return this.jumpUnlocked;}
  private get actionReady(){return !this.cinematic&&!this.paused&&!this.talking&&!this.storyWork;}
  get jumpReady(){return this.jumpUnlocked&&this.actionReady&&!this.dodgeTime&&(this.riverRun?this.riverRun.canJump(this.player):this.skiMotion?this.skiRun!.canJump:!this.activeJump);}
  get runReady(){return this.runUnlocked&&this.actionReady&&(this.riverRun?!this.riverRun.jumping&&!this.riverRun.down:this.skiMotion?this.skiRun!.canPole:true);}
  beginAction(action:SnowAction){
    if(action==='jump')return this.jump();
    if(!this.runReady)return false;
    if(this.skiMotion)return this.skiRun!.push(this.player,this.rawInput.x,this.rawInput.y);
    this.running=true;
    return true;
  }
  endAction(action:SnowAction){if(action==='run')this.running=false;}
  cancelAction(action:SnowAction){this.endAction(action);}
  private stepActions(dt:number){
    const wantsSprint=this.running&&this.runReady&&!this.activeJump&&Math.hypot(this.rawInput.x,this.rawInput.y)>.12;
    this.sprint+=((wantsSprint?1:0)-this.sprint)*Math.min(1,dt*14);
  }
  private showHint(hint:SnowHint,seconds=6.6){this.lesson={hint,until:this.time+seconds};}

  get storyWeather(){
    if(this.stage!=='free')return {darkness:this.dusk,storm:this.stormForce,whiteout:this.finalWhiteout};
    switch(this.chapter){
      case 'journal':return {darkness:.68,storm:.96,whiteout:.32};
      case 'wind':return {darkness:.71,storm:1,whiteout:.35};
      case 'record':return {darkness:.72+.28*ease(0,13,this.time-this.nightAt),storm:.97,whiteout:.41};
      case 'sleep':case 'sleeping':return {darkness:1,storm:.91,whiteout:.25};
      default:return {darkness:.04,storm:.015,whiteout:0};
    }
  }
  get finalWhiteout(){
    if(this.stage==='free')return 0;
    return ease(ROUTE_LENGTH-1380,ROUTE_LENGTH-386,this.introDistance)*(this.inside?.16:1);
  }
  get gorgeFraming(){
    if(this.stage==='free')return 0;
    return ease(GORGE_ENTRY-230,GORGE_ENTRY+80,this.introDistance)
      *(1-ease(GORGE_EXIT-28,GORGE_EXIT+245,this.introDistance));
  }
  get riverFraming(){
    if(this.chapter==='descent'){
      const {x,y}=this.player;
      return 1-ease(81,710,riverEdge(x)-y);
    }
    if(this.chapter==='crossing')return .62;
    if(this.chapter==='river')return 1-ease(1.7,4.6,this.time-this.storyAt);
    return 0;
  }
  get framing(){

    if(this.stage==='approach')return .72;
    if(this.stage==='reveal')return .72+.28*ease(0,REVEAL_SECONDS,this.chapterTime-this.enteredAt);
    return 1+.22*this.gorgeFraming;
  }
  get dusk(){
    return .05+.54*ease(TRAIL_END,ROUTE_LENGTH*.83,this.introDistance)+.41*ease(ROUTE_LENGTH*.65,ROUTE_LENGTH-210,this.introDistance);
  }
  get stormForce(){
    const d=this.introDistance;
    return .13+.32*ease(0,GORGE_ENTRY,d)+.38*ease(TRAIL_END,ROUTE_LENGTH,d)
      +.17*ease(GORGE_EXIT,ROUTE_LENGTH-470,d);
  }
  jump(){
    if(!this.jumpReady)return false;
    if(this.riverRun)return this.riverRun.jump(this.player,this.rawInput);
    if(this.skiMotion)return this.skiRun!.jump(this.player);
    const {x,y}=this.player;
    const overLog=this.stage==='gorge'&&y>LOG.y&&y<=LOG.y+75
      &&Math.abs(x-LOG.x)<=LOG.halfWidth+13&&this.rawInput.y<=.20;
    const heading=this.rawInput;
    const moving=Math.hypot(heading.x,heading.y)>.12;
    this.activeJump={
      started:this.time,overLog,from:y,to:LOG.y-48,
      x:overLog||!moving?0:heading.x,y:overLog?-1:moving?heading.y:0,
      speed:(this.inside?.66:.83)+this.sprint*.36,duration:overLog?LOG_JUMP_SECONDS:HOP_SECONDS,
      landed:false,ground:{x,y},
    };
    if(overLog)this.player.angle=-Math.PI/2;
    this.notify();
    return true;
  }
  get canRoll(){return this.runUnlocked&&!this.skiRun&&!this.riverRun&&!this.inside&&this.chapter!=='river';}
  dodge(){
    if(!this.canRoll||!this.actionReady||this.activeJump||this.dodgeCooldown)return false;
    super.setInput(this.rawInput.x,this.rawInput.y);
    if(!super.dodge())return false;
    this.dodgeCooldown=rollDuration+.36;
    this.dodgeTime=rollDuration;
    this.footfallType='roll';
    this.footfall++;
    return true;
  }
  setInput(x:number,y:number){
    if(this.cinematic)return;
    if(!Number.isFinite(x)||!Number.isFinite(y)){
      this.clearInput();
      return;
    }
    this.rawInput={x,y};
  }
  clearInput(){
    this.running=false;
    this.sprint=0;
    this.walkDrive.x=this.walkDrive.y=0;
    this.releaseMovement();
  }
  releaseMovement(){
    this.rawInput={x:0,y:0};
    super.clearInput();
  }

  private walkToward(x:number,y:number,dt:number){
    const drive=this.walkDrive,scale=Math.max(1,Math.hypot(x,y));
    x/=scale;y/=scale;
    const accelerating=Math.abs(x)+Math.abs(y)>.05;
    const ice=lakeIce(this.player.x,this.player.y);
    const rate=(accelerating?(this.inside?29:23-this.resistanceDepth*.066):36)*(1-.83*ice);
    const response=1-Math.exp(-dt*rate);
    drive.x+=(x-drive.x)*response;
    drive.y+=(y-drive.y)*response;
    if(!accelerating&&Math.abs(drive.x)+Math.abs(drive.y)<.022)drive.x=drive.y=0;
    super.setInput(drive.x,drive.y);
  }

  get inside(){return inShelter(this.player.x,this.player.y);}
  canStand(x:number,y:number,r=13){
    if(this.riverRun)return this.riverRun.canStand(x,y);
    if(!canStandOnMap(x,y,r,this.felled))return false;
    if(this.stage==='free')return true;
    // Only block entry into the low branch. A roll ending underneath
    // must always be able to leave, even on a diagonal.
    if(!this.dodgeTime&&Math.abs(x-BOUGH.x)<BOUGH.radius&&Math.abs(y-BOUGH.y)<17
      &&(Math.abs(this.player.y-BOUGH.y)>=17||Math.abs(this.player.x-BOUGH.x)>=BOUGH.radius))return false;
    return !this.overlapsLog(x,y,r)||!!this.activeJump&&this.jumpLift>19;
  }
  private overlapsLog(x:number,y:number,r:number){
    return this.stage!=='free'&&Math.abs(x-LOG.x)<LOG.halfWidth+r&&Math.abs(y-LOG.y)<LOG.halfDepth+r;
  }
  nearestPoint(){return null;}
  goal(){
    if(this.stage!=='free')return null;
    switch(this.chapter){
      case 'crossed':return {...this.riverRun!.stop,label:'Автобусная остановка'};
      case 'journal':case 'record':return {...LOGBOOK,label:'Путевой журнал'};
      case 'wind':return {...WIND,label:'Ветряк'};
      case 'sleep':return {...CABIN_FURNITURE[0],label:'Кровать'};
      case 'clean':case 'equip':return {...SKIS,label:'Лыжи'};
      case 'approach':return this.skiRun?.spill?{...this.skiRun.spill,label:'Потерянные лыжи'}:{...SKI_START,label:'Начало спуска'};
      case 'descent':return this.skiRun?.spill?{...this.skiRun.spill,label:'Потерянные лыжи'}:null;
      default:return null;
    }
  }
  beginVisit(){this.notify();return true;}
  closeDialogue(){
    if(this.chapter==='record'&&this.nightAt===Infinity&&this.talking)this.nightAt=this.time;
    super.closeDialogue();
  }
  private interaction(){
    if(this.stage!=='free'||this.storyWork||this.cinematic)return '';
    const close=(p:{x:number;y:number},radius:number)=>Math.hypot(this.player.x-p.x,this.player.y-p.y)<radius;
    switch(this.chapter){
      case 'crossed':return this.riverRun?.atStop(this.player)?'Ждать автобус':'';
      case 'descent':if(this.skiRun?.canDismount(this.player))return 'Снять лыжи';return this.skiRun?.canCollect(this.player)?'Поднять лыжи':'';
      case 'journal':return this.inside&&close(LOGBOOK,76)?'Прочитать журнал':'';
      case 'record':return this.inside&&close(LOGBOOK,76)?'Записать наблюдение':'';
      case 'wind':return close(WIND,76)?'Проверить ветер':'';
      case 'sleep':return this.inside&&close(CABIN_FURNITURE[0],67)?'Лечь спать':'';
      case 'clean':case 'equip':return !this.inside&&close(SKIS,65)?this.chapter==='clean'?'Почистить лыжи':'Надеть лыжи':'';
      case 'approach':return this.skiRun?.canCollect(this.player)?'Поднять лыжи':'';
      default:return '';
    }
  }
  view():SnowView{
    const goal=this.goal(),work=this.storyWork,run=this.skiRun;
    const task=this.riverRun?.status??(run?.spill?'Поднять лыжи':chapterTask[this.chapter]);
    return {harvestNotice:'',point:null,paused:this.paused,dialogue:this.dialogue,speaker:this.speaker,
      seated:this.seated,photoSerial:this.photoSerial,goal,working:!!work,workProgress:Math.floor(this.workProgress*20)*5,
      workLabel:work?.kind==='look'?'Проверяет ветер':work?.kind==='clean'?'Стряхивает снег':'Пишет в журнале',
      dodgeReady:this.canRoll&&!this.dodgeCooldown,dodging:this.dodgeTime>0,zone:run&&this.chapter!=='approach'?run.finished?'Ледяная река':'Восточный склон':this.inside?'Горный приют':'Северный перевал',
      interaction:this.interaction(),objective:task||'Осмотрись в приюте и прочитай журнал.',
      missions:[],badgeQuest:0,stage:this.stage,jumpVisible:this.jumpVisible,jumpReady:this.jumpReady,
      runVisible:this.runUnlocked,runReady:this.runReady,chapter:this.chapter,task,onSkis:this.wearingSkis,
      meters:goal?Math.round(Math.hypot(goal.x-this.player.x,goal.y-this.player.y)/60):0,cinematic:this.cinematic,
      hint:this.lesson&&this.time<this.lesson.until?this.lesson.hint:null,hp:this.player.hp,swimming:this.riverRun?.swimming??false};
  }
  interact(){
    if(!this.actionReady||this.activeJump||!this.interaction())return false;
    this.clearInput();
    switch(this.chapter){
      case 'journal':
        this.changeChapter('wind');
        this.say('Путевой журнал','«Перед спуском проверь ветер. Иди налево от хижины к ветряку у рябины. Посмотри, куда тянется полосатый рукав. Запиши наблюдение, когда вернёшься».');
        break;
      case 'wind':this.beginStoryWork('look',1.25,WIND);break;
      case 'record':this.beginStoryWork('write',1.05,LOGBOOK);break;
      case 'sleep':this.changeChapter('sleeping');break;
      case 'clean':this.beginStoryWork('clean',1.15,SKIS);break;
      case 'equip':
        this.changeChapter('approach');
        this.mountSkis();
        this.showHint('ski',11);
        break;
      case 'approach':case 'descent':
        if(this.skiRun?.canDismount(this.player))this.skiRun.dismountHere(this.player);
        else this.skiRun?.collect(this.player);
        break;
    }
    this.notify();
    return true;
  }
  private beginStoryWork(kind:ShelterWork,duration:number,target:{x:number;y:number}){
    this.player.angle=Math.atan2(target.y-this.player.y,target.x-this.player.x);
    this.storyWork={kind,started:this.time,duration};
  }
  private changeChapter(chapter:SnowChapter){
    this.chapter=chapter;
    this.storyAt=this.time;
  }
  private mountSkis(){
    this.skiRun=new SnowSkiRun(this.felled,(tree,side)=>{
      this.journey?.breakTree(tree,side);
      this.field.press(tree.x,tree.y,0,true,.93,27);
    });
    this.skiSurface=this.field.height(this.player.x,this.player.y);
    this.clearInput();
  }
  private stepSkiing(dt:number,run:SnowSkiRun){
    const wasFinished=run.finished,wasParked=run.parked,old=run.lastTrack;
    const previousLanding=run.landedAt;
    let snowFlow=0;
    for(const slide of this.downhillSlides){
      const age=this.time-slide.at;
      if(age>SLOUGH_RELEASE&&age<2.61){
        snowFlow+=slide.direction*sloughPressure(slide,age,this.player.x,this.player.y);
      }
    }
    const input={...this.rawInput};
    run.step(dt,this.player,input,this.slopeWind,snowFlow);
    const {x,y}=this.player;
    if(run.onSkis){
      const surface=Math.max(this.field.height(x,y),(this.field.height(x-5,y)+this.field.height(x+5,y))*.5);
      this.skiSurface+=(surface-this.skiSurface)*Math.min(1,dt*22);
    }
    if(this.chapter==='approach'&&!run.spill&&
      (Math.hypot(x-SKI_START.x,y-SKI_START.y)<88||(x>SKI_START.x-212&&y>SKI_START.y+62))){
      this.changeChapter('descent');
      this.showHint('ski',11);
    }
    if(this.chapter==='descent'&&run.onSkis&&!this.taughtCrest&&Math.abs(x-SKI_START.x)<370
      &&y>SKI_JUMP_FIELD_Y-650&&y<SKI_JUMP_FIELD_Y+180){
      this.taughtCrest=true;
      this.showHint('crest',6.5);
    }
    const track=run.lastTrack;
    if(track&&track!==old)this.field.carveSkis(old,track);
    if(this.chapter==='descent')this.slopeClumps.step(this.time,dt,this.player,run,this.slopeWind,this.field);
    this.updateDownhillSlides(dt,run,run.landedAt!==previousLanding);
    if(run.finished&&!wasFinished)this.releaseMovement();
    if(run.parked&&!wasParked){
      this.changeChapter('river');
      this.lesson=null;
      this.clearInput();
    }
  }
  private updateDownhillSlides(dt:number,run:SnowSkiRun,landed:boolean){
    const {x,y}=this.player;
    const tick=Math.floor(this.time*6);
    const updateWind=tick!==this.slopeWeatherTick;
    this.slopeWeatherTick=tick;
    for(const slide of this.downhillSlides){
      const dx=x-slide.x,dy=y-slide.y;
      if(slide.at===-Infinity){
        if(updateWind)slide.gust=skiWind(this.time,slide.x,slide.y,this.slopeWindPhase)?.strength??0;
        const contact=Math.max(0,1-(dx/166)**2-((dy+26)/142)**2);
        const loaded=contact>0&&run.onSkis&&!run.finished&&run.lift===0;
        const shear=loaded?Math.max(0,1.39*ease(139,SKI_TOP_SPEED,run.speed)+run.brake*.96+Math.abs(run.edge)*.77-.13)*contact:0;
        const impact=loaded&&landed?contact*(.24+.19*ease(106,340,run.speed)):0;
        const windLoad=Math.max(0,slide.gust-.72)*slide.windLoad*1.41;
        const drift=slide.windLoad>.78?windLoad:Math.min(windLoad,Math.max(0,slide.stability*.72-slide.strain)*5.5);
        slide.strain=Math.max(0,slide.strain+dt*(shear+drift-slide.strain*.72)+impact);
        if(slide.strain>=slide.stability)slide.at=this.time;
      }else if(!slide.settled&&this.time-slide.at>1.96&&Math.abs(dx)<870&&Math.abs(dy)<1130){
        // Bake the settled load when this part of the slope nears the camera.
        const strength=slide.strength;
        this.field.press(slide.x,slide.y-13,Math.PI/2,true,strength*.83);
        this.field.deposit(sloughX(slide,.69),sloughY(slide,.69),75*strength,53*strength,13*strength);
        this.field.deposit(sloughX(slide,1),sloughY(slide,1),56*strength,37*strength,9*strength);
        slide.settled=true;
      }
    }
  }
  private stepStory(){
    if(this.storyWork){
      const work=this.storyWork;
      if(this.workProgress>=1){
        this.storyWork=null;
        if(work.kind==='look'){
          this.nightAt=Infinity;
          this.changeChapter('record');
          this.say('Кнопик','Рукав вытянулся на восток. Значит, ветер западный. Надо записать это в журнале.');
        }else if(work.kind==='write'){
          this.changeChapter('sleep');
          this.say('Путевой журнал','«Ветер западный. Ночью тропу заметёт. Утром, когда утихнет, можно спуститься на лыжах».');
        }else this.changeChapter('equip');
      }
      return true;
    }
    const {x,y}=this.player;
    if(this.chapter==='sleeping'){
      if(this.time-this.storyAt>2.65){
        this.changeChapter('waking');
        Object.assign(this.player,{x:HUT.x-25,y:HUT.front-45,angle:Math.PI/2});
      }
      return true;
    }
    if(this.chapter==='waking'){
      if(this.time-this.storyAt<.68)return true;
      if(y<HUT.front+44){
        super.setInput(clamp((HUT.x-x)*.04,-.65,.65),.74);
      }else{
        this.changeChapter('clean');
        this.releaseMovement();
      }
      return true;
    }
    if(this.activeJump)return false;
    const input={...this.rawInput};
    this.skirtObstacle(input);
    super.setInput(input.x,input.y);
    return false;
  }
  private enter(stage:PrologueStage){
    this.stage=stage;
    this.enteredAt=this.chapterTime;
    if(stage==='arrival'||stage==='free'){this.lesson=null;this.clearInput();}
  }
  private addPrint(print:SnowPrint){
    this.prints.push(print);
    if(this.prints.length>420)this.prints.shift();
  }
  private updateAvalanche(x:number,y:number){
    if(this.nextSnowBank>=AVALANCHE_BANKS.length)return;
    const trigger=AVALANCHE_TRIGGER;
    if(this.avalancheStart===-Infinity){
      if(!this.moving||Math.abs(x-trigger.x)>trigger.halfWidth||Math.abs(y-trigger.y)>trigger.halfDepth)return;
      this.avalancheStart=this.time;
    }
    const age=this.avalancheAge;
    for(let bank=AVALANCHE_BANKS[this.nextSnowBank];bank&&age>=bank.at;bank=AVALANCHE_BANKS[this.nextSnowBank]){
      this.field.deposit(bank.x,bank.y,bank.radiusX,bank.radiusY,bank.depth);
      this.nextSnowBank++;
    }
  }

  private updateForestEvents(){
    if(this.forestEvent&&this.time-this.forestEvent.at>=4)this.forestEvent=null;
    if(this.cinematic||this.stage==='gorge'||!this.moving||this.inside||this.walkDistance<this.nextForestEvent)return;
    const kind=this.random()<.54?'gust':'bough';
    this.forestEvent={kind,at:this.time};
    this.nextForestEvent=this.walkDistance+295+this.random()*475;
  }

  private skirtObstacle(input:{x:number;y:number}){
    const {x,y}=this.player;
    const amount=Math.hypot(input.x,input.y);
    if(amount<.54||this.inside||(Math.abs(x-HUT.x)<HUT.w/2+13&&y<HUT.front+22&&y>HUT.front-HUT.d-12))return;
    const dx=input.x/amount,dy=input.y/amount;
    if(canStandOnMap(x+dx*14,y+dy*14,13,this.felled)&&(this.moving||this.canTakeStep(x,y,dx,dy)))return;
    const lane=routePoint(routeAt(x,y).along);
    const preferred=this.time<this.detourUntil?this.detourSide:Math.sign(dx*(lane.y-y)-dy*(lane.x-x))||1;
    for(const side of [preferred,-preferred])for(const turn of SKIRT_TURNS){
      const cosine=Math.cos(turn),sine=Math.sin(turn)*side;
      const vx=dx*cosine-dy*sine,vy=dx*sine+dy*cosine;
      if(!this.canStand(x+vx*13,y+vy*13)||!this.canTakeStep(x,y,vx,vy))continue;
      input.x=vx*amount;
      input.y=vy*amount;
      this.detourSide=side;
      this.detourUntil=this.time+.38;
      return;
    }
  }

  private canTakeStep(x:number,y:number,dx:number,dy:number){
    return (Math.abs(dx)>.10&&this.canStand(x+dx,y))||(Math.abs(dy)>.10&&this.canStand(x,y+dy));
  }

  private stepJump(dt:number,y:number){
    const jump=this.activeJump;
    if(!jump)return false;
    const age=this.time-jump.started;
    if(this.jumpPhase>=1){
      if(!jump.landed){
        if(this.overlapsLog(this.player.x,this.player.y,13))Object.assign(this.player,jump.ground);
        jump.landed=true;
        const {x,y,angle}=this.player;
        const depth=this.inside?0:this.field.height(x,y);
        if(depth>0)this.field.press(x,y,angle,true,.96,14+10*ease(4,44,depth));
        this.lastLanding={x,y,time:this.time,depth};
        this.footfallType='land';
        this.footfall++;
      }
      if(age<jump.duration+RECOVERY){
        super.clearInput();
        return true;
      }
      this.activeJump=null;
      if(this.stage==='free')super.setInput(this.rawInput.x,this.rawInput.y);
      return false;
    }
    if(!this.overlapsLog(this.player.x,this.player.y,13))jump.ground={x:this.player.x,y:this.player.y};
    if(jump.overLog){
      const blend=ease(.12,.87,this.jumpPhase);
      const target=jump.from+(jump.to-jump.from)*blend;
      jump.speed=Math.max(0,(y-target)/(145*dt));
    }
    super.setInput(jump.x,jump.y);
    return true;
  }

  private enterRiver(){
    this.riverRun=new SnowRiverCrossing(this.player.x,Math.floor(this.random()*0x100000000));
    this.activeJump=null;
    this.sink=this.snowDepth=0;
    this.changeChapter('crossing');
    this.showHint('ice',8);
  }

  protected stepEnvironment(dt:number){
    if(this.time>=this.nextSettle){
      this.nextSettle=this.time+.05-1e-8;
      this.field.settle();
    }
    const {x,y}=this.player;
    if(this.chapter==='river'&&y>=riverEdge(x)-21)this.enterRiver();
    if(this.riverRun){
      super.clearInput();
      this.stepActions(dt);
      const prior=knopikPawContact(this.riverRun.gait),jumping=this.riverRun.jumping;
      this.riverRun.step(dt,this.player,this.rawInput,this.running);
      if(!this.riverRun.swimming&&((jumping&&!this.riverRun.jumping)||knopikPawContact(this.riverRun.gait)>prior)){
        this.footfall++;
        this.footfallType=jumping?'land':'step';
      }
      if(this.riverRun.finished&&this.chapter==='crossing'){
        this.changeChapter('crossed');
        this.lesson=null;
      }
      return;
    }
    this.slopeWind=skiWind(this.time,x,y,this.slopeWindPhase);
    if(this.slopeWind){
      const lee=1-this.forestCover*.32;
      this.slopeWind.x*=lee;
      this.slopeWind.y*=lee;
      this.slopeWind.strength*=lee;
    }
    if(!this.inside)this.wildlife.step(x,y,this.time,this.moving||this.airborne||(this.skiRun?.speed??0)>10,this.stage==='free',this.skiRun);
    if(this.skiMotion){
      super.clearInput();
      this.stepSkiing(dt,this.skiRun!);
      return;
    }
    if(this.skiRun?.parked)this.skiRun.step(dt,this.player,this.rawInput);
    if(this.stage==='free'&&this.stepStory())return;
    this.updateAvalanche(x,y);
    if(this.dodgeTime&&Math.abs(x-BOUGH.x)<BOUGH.radius&&Math.abs(y-BOUGH.y)<19&&this.time-this.boughAt>1)this.boughAt=this.time;
    this.updateForestEvents();
    this.stepActions(dt);
    const inJump=this.stepJump(dt,y);
    if(this.stage==='free'){
      if(!inJump&&!this.talking){
        const input={...this.rawInput};
        this.skirtObstacle(input);
        this.walkToward(input.x,input.y,dt);
      }
      return;
    }
    this.chapterTime+=dt;
    const route=routeAt(x,y);
    this.introDistance=Math.max(this.introDistance,route.along);
    if(this.stage==='approach'&&this.introDistance>=TRAIL_END-1)this.enter('reveal');
    if(this.stage==='reveal'&&this.chapterTime-this.enteredAt>=REVEAL_SECONDS)this.takeControl();
    if(this.stage==='drift'&&this.introDistance>=GORGE_ENTRY-4)this.enter('gorge');
    if(this.stage==='drift'){
      if(this.introDistance>=TRAIL_END-30&&!(this.winterClues&16)){
        this.winterClues|=16;this.showHint('run',4);
      }
      if(x>=665&&x<975&&!(this.winterClues&1)){
        this.winterClues|=1;this.showHint('tracks',4);
      }
      if(x>1080&&x<1550&&Math.abs(y-1700)<207&&Math.abs(x-streamX(y))<166&&!(this.winterClues&32)){
        this.winterClues|=32;this.showHint('jump',5);
      }
      if(Math.abs(x-BOUGH.x)<150&&Math.abs(y-BOUGH.y)<182&&!(this.winterClues&64)){
        this.winterClues|=64;this.showHint('roll',7);
      }
    }
    if(this.stage==='drift'&&x>=3380&&!(this.winterClues&2)){
      this.winterClues|=2;this.showHint('bend',7);
    }
    if(this.stage==='whiteout'&&x>=4300&&x<4650&&!(this.winterClues&4)){
      this.winterClues|=4;this.showHint('tracksAgain',7);
    }
    if(this.stage==='shelter'&&!(this.winterClues&8)){
      this.winterClues|=8;this.showHint('door',7);
    }
    if(!this.taughtLog&&this.stage==='gorge'&&y<=LOG.y+166&&y>LOG.y){
      this.taughtLog=true;
      this.showHint('log');
    }
    if(this.stage==='gorge'&&y<LOG.y-95&&this.introDistance>=GORGE_EXIT-4)this.enter('whiteout');
    if(this.stage==='whiteout'&&this.introDistance>=SHELF_START)this.enter('shelter');
    if(this.stage==='shelter'&&this.inside&&y<=HUT.front-15)this.enter('arrival');
    if(this.stage==='arrival'&&this.chapterTime-this.enteredAt>=1.55){
      this.enter('free');
      this.clearInput();
      return;
    }
    if(inJump)return;
    if(this.stage==='approach'){
      const follow=routePoint(Math.min(TRAIL_END,route.along+28));
      super.setInput(follow.x-x,follow.y-y);
      return;
    }
    if(this.stage==='arrival'){
      super.setInput(0,y>HUT.front-43?-1:0);
      return;
    }
    if(this.stage==='reveal'){
      this.walkDrive.x=this.walkDrive.y=0;
      super.clearInput();
      return;
    }
    const input={...this.rawInput};
    this.skirtObstacle(input);
    this.walkToward(input.x,input.y,dt);
  }
  protected travelScale(){
    if(this.skiMotion)return 0;
    if(this.activeJump&&this.airborne)return this.activeJump.speed;
    if(this.stage==='approach')return .25;
    if(this.stage==='arrival')return .20;
    if(this.inside){this.resistanceDepth=0;return 1+this.sprint*.38;}
    const {x,y,angle}=this.player;
    const under=this.field.height(x,y);
    const probe=this.dodgeTime?15:9+this.sprint*3;
    const aheadX=x+Math.cos(angle)*probe,aheadY=y+Math.sin(angle)*probe;
    const ahead=this.field.height(aheadX,aheadY);
    const pace=this.stage==='free'?1.08:.82;
    const support=this.field.firmness(x,y);
    const leadingSupport=this.field.firmness(aheadX,aheadY);
    const depth=Math.max(Math.max(under,this.snowDepth*.85)*(1-.39*support),ahead*(1-.39*leadingSupport));
    this.resistanceDepth+=(depth-this.resistanceDepth)*(depth>this.resistanceDepth?.29:.20);
    if(this.dodgeTime){
      const phase=1-this.dodgeTime/rollDuration;
      return .68*rollSpeed(phase)*(1-.27*ease(15,68,depth)*(1-ease(0,14,this.jumpLift)));
    }
    const burst=1+.44*ease(0,.36,this.dodgeCooldown);
    const terrain=inStream(x,y)?.32:1+.18*lakeIce(x,y);
    return burst*terrain*pace*(1+this.sprint*(.60-Math.min(.22,this.resistanceDepth*.004)))/(1+this.resistanceDepth*.031);
  }
  protected afterTravel(dt:number,distance:number,dodging:boolean){
    if(dodging&&this.jumpLift>0)return;
    if(this.riverRun||this.airborne||this.skiMotion||this.cinematic&&this.stage==='free')return;
    const {x,y,angle}=this.player;
    const bare=this.inside;
    if(dodging&&this.dodgeTime<=rollDuration*.46&&this.dodgeTime+dt>rollDuration*.46){
      this.lastLanding={x,y,time:this.time,depth:this.field.height(x,y)};
      this.field.press(x,y,angle,true,.95,21);
      this.footfallType='land';this.footfall++;
    }
    const c=Math.cos(angle),s=Math.sin(angle);
    const pressed=bare?0:this.field.height(x,y);
    const banks=bare?0:(this.field.height(x+18*s,y-18*c)+this.field.height(x-18*s,y+18*c))*.5;
    const firm=bare?0:this.field.firmness(x,y);
    const near=Math.max(pressed,banks*(.84-.35*firm));
    const strideWeight=smooth(.08,.70,distance);
    this.gaitWeight+=(strideWeight-this.gaitWeight)*Math.min(1,dt*19);
    this.snowDepth=near;
    const load=ease(10,55,near)*strideWeight;
    this.gaitLoad+=(load-this.gaitLoad)*(1-Math.exp(-dt*(load>this.gaitLoad?13:8)));
    const settled=Math.min(32,near*(.56-.17*firm));
    this.sink+=(settled-this.sink)*(1-Math.exp(-dt*(settled>this.sink?10:17)));
    this.pressureStep+=distance;
    const previousDwell=this.dwell;
    if(distance<.08)this.dwell+=dt;else this.dwell=0;
    // A stationary player settles once. Continuing to stand still must not
    // pump fresh snow out of the trail or bury the last paw prints.
    const resting=previousDwell<.2&&this.dwell>=.2;
    if(!bare&&(this.pressureStep>=3.5||resting)){
      if(near>15||dodging){
        const strength=dodging?.86:resting?.34:.38+.28*ease(15,35,near)+.10*this.sprint;
        this.field.press(x,y,angle,true,strength);
        if(dodging&&distance>.1)this.lastPlow={x,y,angle,time:this.time,power:(1-firm*.72)*ease(1,38,near)};
      }
      this.pressureStep=0;
    }
    if(!dodging&&!this.activeJump){
      const prior=knopikPawContact(this.gaitDistance);
      this.gaitDistance+=distance*(1+.18*ease(15,57,near));
      const contact=knopikPawContact(this.gaitDistance);
      if(contact>prior){
        this.footfallType='step';
        this.footfall++;
        const left=contact%2===0,side=left?-5:5,heading=this.groundTravelAngle;
        const px=x-Math.sin(heading)*side,py=y+Math.cos(heading)*side;
        if(!bare){
          this.field.press(px,py,heading,false,.78+this.sprint*.16);
          this.lastPaw={x:px,y:py,angle:heading,left,time:this.time};
          this.addPrint(this.lastPaw);
        }
      }
    }
    if(near>=17){
      this.waded=true;
      this.shakeTime=0;this.shake=0;this.shakeDelay=0;
      const rubbing=(distance*(dodging?.28:.12)+(resting?.35:0))*Math.min(1,near/43)*(1-.65*firm);
      this.coat=Math.min(1,this.coat+rubbing*.12);
    }else if(this.shakeTime>0){
      this.shakeTime=Math.max(0,this.shakeTime-dt);
      this.shake=this.shakeTime>0?1-this.shakeTime/.9:0;
      this.coat=this.shakeTime>0?this.shedding*(1-smooth(.09,.92,this.shake)):0;
    }else if(this.waded&&near<9&&!dodging&&(bare||this.field.original(x,y)<13)){
      this.shakeDelay+=dt;
      if(this.shakeDelay>=.8){
        this.waded=false;this.shakeDelay=0;this.shedding=this.coat;
        this.shakeTime=.9;this.shake=.001;this.shakeSerial++;
      }
    }else this.shakeDelay=0;
  }
}
