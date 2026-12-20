import {forestCover} from './snow-exposure';
import {projectAdventureY} from '../go/app/adventure-projection';
import {lakeIce,ease} from './snow-route';
import {SKI_START,skiApproachY,skiCrust,skiIce,skiPowder} from './snow-ski-course';
import {detailAt,detailRibs,detailWeight} from './snow-ski-terrain';
import {WORLD, ridgeY} from './snow-map';
import type {SnowEngine, SnowField, SnowPrint} from './snow-engine';

type View = {x:number; y:number; w:number; h:number};
type Mark = {paw:SnowPrint; y:number; alpha:number};
type Tile = {
  x:number; y:number; terrain:HTMLCanvasElement; canvas:HTMLCanvasElement;
  depth:Uint16Array; material:Uint16Array; revision:number;
  brush:CanvasRenderingContext2D; terrainBrush:CanvasRenderingContext2D; from:number; to:number; used:number; marked:boolean;
};
const STEP=4, TILE=160, SIDE=TILE/STEP, MAX_DRIFT=112;
const SAMPLE_ROWS=SIDE+MAX_DRIFT/STEP+3;
const DEPTH=projectAdventureY(1);
const DETAIL = .5;
const DETAILS_PER_TILE = Math.round(TILE * DETAIL);
const key = (x:number,y:number) => x + ',' + y;
const clamp=(x:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,x));

// Combine slope lighting, packed snow and the exposed icy trail with a
// short colour ramp so the relief shares the colours of the original sprites.
const colours=[[48,65,91],[70,92,122],[104,132,161],[142,170,192],
  [174,196,211],[197,216,225],[220,232,234],[240,242,232],[251,247,231]];
const ramp=Uint32Array.from({length:64},(_,i)=>{
  const p=i*(colours.length-1)/63,a=colours[Math.floor(p)],b=colours[Math.ceil(p)],t=p%1;
  const component=(n:number)=>Math.round(a[n]+(b[n]-a[n])*t);
  return (255<<24)|(component(2)<<16)|(component(1)<<8)|component(0);
});
const crust=Array.from({length:5},(_,band)=>Uint32Array.from(ramp,(colour,i)=>{
  const amount=band*.217,stone=clamp((i-12)/46,0,1);
  const r=Math.round((colour&255)*(1-amount)+(93+117*stone)*amount);
  const g=Math.round((colour>>>8&255)*(1-amount)+(127+104*stone)*amount);
  const b=Math.round((colour>>>16&255)*(1-amount)+(155+91*stone)*amount);
  return (255<<24)|(b<<16)|(g<<8)|r;
}));
function grainRamp(rgb:readonly [number,number,number],amount:number){
  return Uint32Array.from(ramp,(colour,i)=>{
    const brightness=(i-32)*2.1;
    const r=Math.round((colour&255)*(1-amount)+clamp(rgb[0]+brightness,0,255)*amount);
    const g=Math.round((colour>>>8&255)*(1-amount)+clamp(rgb[1]+brightness,0,255)*amount);
    const b=Math.round((colour>>>16&255)*(1-amount)+clamp(rgb[2]+brightness,0,255)*amount);
    return (255<<24)|(b<<16)|(g<<8)|r;
  });
}
const packedFirst=crust.length,powderFirst=packedFirst+3,stone=powderFirst+3;
const materials=[...crust,...[.13,.27,.39].map(amount=>grainRamp([169,184,184],amount)),
  ...[.15,.29,.43].map(amount=>grainRamp([217,227,225],amount)),
  grainRamp([124,127,129],.82),grainRamp([162,161,146],.57)];
const grain=new Int8Array(128*128);
const driftTexture=new Int8Array(128*128);
for(let y=0;y<128;y++)for(let x=0;x<128;x++){
  const h=(Math.imul(x+971,2654435761)^Math.imul(y+71,1597334677))>>>0;
  const ripple=Math.sin(Math.PI*(5*x-13*y)/64+1.6*Math.sin(Math.PI*(x+3*y)/64));
  const eddy=Math.sin(Math.PI*(2*x+y)/64)*Math.cos(Math.PI*(x-3*y)/64);
  grain[y*128+x]=(h>>>29)-3;
  driftTexture[y*128+x]=Math.round(eddy*3.1+(ripple>.84?2.45:ripple<-.91?-1.9:0));
}

function terrainMaterial(x:number,y:number,grainX:number,j:number){
  const pattern=grain[(j&127)*128+grainX];
  const cover=forestCover(x,y);
  const scatter=cover>.14?cover*Math.sin(x*.071+y*.032+pattern*.09):0;
  let score=driftTexture[(j&127)*128+grainX]+pattern*.63-cover*8.6+scatter*2.7;
  let material=Math.round(skiIce(x,y)*4);
  const frost=lakeIce(x,y);
  if(frost>0){
    material=Math.round(frost*4);
    score-=frost*(5+3*Math.sin(x*.024+y*.076));
  }
  if(x>7900&&x<SKI_START.x&&y<1100){
    const d=y-skiApproachY(x)+6*Math.sin(x*.043);
    const rim=38+8*Math.sin(x*.064+d*.1)+pattern*2;
    const wear=ease(rim,11,Math.abs(d))*ease(7900,8000,x)*ease(SKI_START.x,SKI_START.x-80,x);
    if(wear>.12){
      material=packedFirst+Math.round(wear*1.6);
      score+=wear*(pattern*.68-3+Math.sin(d*.18+x*.065)*2);
    }
  }
  const localX=x-SKI_START.x,localY=y-SKI_START.y;
  if(material>0){
    const cross=Math.sin(x*.070+y*.043)+.44*Math.sin(x*.021-y*.071);
    score+=cross>.89?4:cross<-.94?-6:0;
  }
  if(Math.abs(localX)<550&&localY>540){
    const detail=detailAt(localX,localY);
    const patch=detail?detailWeight(detail,localX,localY):0;
    if(!material){
      const loose=Math.max(skiPowder(x,y),detail?.kind==='powder'?patch*.94:0);
      const hard=Math.max(skiCrust(x,y),detail?.kind==='crust'?patch:0)*(1-loose);
      const packedLevel=Math.round(hard*3),powderLevel=Math.round(loose*3);
      if(packedLevel>0){
        material=packedFirst+packedLevel-1;
        const striation=Math.sin(x*.026-y*.13+pattern*.19);
        score+=striation>.83?5*hard:striation<-.80?-6*hard:0;
      }else if(powderLevel>0){
        material=powderFirst+powderLevel-1;
        score+=loose*(pattern>3?7:1);
      }
    }
    if(detail&&patch>.13){
      if(detail.kind==='scree'){
        const rock=grain[((j>>1)&127)*128+((grainX>>1)&127)]+pattern*.43;
        if(rock>5-patch*4){material=stone;score-=3+detailRibs(detail,localX,localY)*6;}
        else if(rock>3.7-patch*2.7){material=stone+1;score+=2;}
      }else if(detail.kind==='ribs')score+=patch*(detailRibs(detail,localX,localY)-.46)*7;
    }
  }
  return (material<<8)+(128+Math.round(score*4));
}

export class SnowGroundPainter {
  private readonly sheet = document.createElement('canvas');
  private readonly surface = this.sheet.getContext('2d')!;
  private readonly tiles = new Map<string,Tile>();
  private readonly pixels = new ImageData(SIDE,SIDE);
  private readonly samples=new Float32Array(2);
  private readonly packed = new Uint32Array(this.pixels.data.buffer);
  private visible:Tile[] = [];
  private bounds:{left:number;top:number;right:number;bottom:number}|null=null;
  private markTiles=new Map<string,Mark[]>();
  private x = 0;
  private y = 0;
  private fit = 1;
  private nextUpdate = -1;
  private printTime = -1;
  private lastPrint:SnowPrint|undefined;
  private frame = 0;
  private depthRevision=0;
  private cover={left:0,top:0,bottom:0,near:0,revision:-1,path:''};
  private warmStart=0;
  private viewX=0;
  private viewY=0;
  private scrollX=0;
  private scrollY=0;

  compose(c:CanvasRenderingContext2D){
    const scale=this.fit/DETAIL;
    const range=this.bounds;
    if(!range)return;
    const w=(range.right-range.left)*DETAILS_PER_TILE,h=(range.bottom-range.top)*DETAILS_PER_TILE;
    c.drawImage(this.sheet,0,0,w,h,this.x,this.y,w*scale,h*scale);
  }

  // The same nearest-terrain depth test hides the actor and marks on the
  // floor of a drift. No second terrain draw or per-frame heightfield scan.
  actorOcclusion(x:number,y:number,height:number,lift:number){
    const originY=projectAdventureY(y);
    const near=Math.floor(originY/STEP)+2;
    const bottom=Math.ceil((originY-height-lift+12)/STEP);
    const top=Math.max(bottom-26,Math.floor((originY-MAX_DRIFT)/STEP));
    const left=Math.floor((x-76)/STEP),right=left+39;
    let revision=0;
    for(let ty=Math.floor(top/SIDE);ty<=Math.floor(bottom/SIDE);ty++){
      for(let tx=Math.floor(left/SIDE);tx<=Math.floor(right/SIDE);tx++){
        revision=Math.max(revision,this.tiles.get(key(tx,ty))?.revision??0);
      }
    }
    const cover=this.cover;
    if(cover.left!==left||cover.top!==top||cover.bottom!==bottom||cover.near!==near||cover.revision!==revision){
      let path='';
      for(let row=top;row<bottom;row++){
        let start=NaN;
        const ty=Math.floor(row/SIDE),iy=row-ty*SIDE;
        let tx=Math.floor(left/SIDE),tile=this.tiles.get(key(tx,ty));
        for(let col=left;col<=right;col++){
          if(col>=(tx+1)*SIDE){tx++;tile=this.tiles.get(key(tx,ty));}
          const blocks=col<right&&(tile?.depth[iy*SIDE+col-tx*SIDE]??0)>near;
          if(blocks){if(Number.isNaN(start))start=col;}
          else if(!Number.isNaN(start)){
            const width=(col-start)*STEP;
            path+=`M${(start-left)*STEP} ${(row-top)*STEP}h${width}v${STEP}h-${width}Z`;
            start=NaN;
          }
        }
      }
      this.cover={left,top,bottom,near,revision,path};
    }
    return {path:this.cover.path,x:left*STEP-x,y:top*STEP-originY};
  }

  private bake(tile:Tile,field:SnowField){
    tile.revision=++this.depthRevision;
    const surface=this.packed;
    surface.fill(0);
    const j0=tile.y*TILE/STEP;
    const j1=j0+SIDE+MAX_DRIFT/STEP+1;
    const {from:firstColumn,to:lastColumn}=tile;
    for(let i=firstColumn;i<lastColumn;i++){
      const worldX=tile.x*TILE+(i+.5)*STEP;
      const x=clamp(worldX,0,WORLD.w-STEP);
      const grainX=(tile.x*SIDE+i)&127;
      const ridge=Math.ceil(ridgeY(worldX)*DEPTH/STEP);
      const first=Math.max(j0-1,ridge);
      let prev=-1;
      for(let row=0;row<SIDE;row++)tile.depth[row*SIDE+i]=0;
      for(let j=first;j<=j1;j++){
        const y=clamp(j*STEP/DEPTH,0,WORLD.h-STEP);
        field.readHeight(x,y,this.samples);
        const height=this.samples[0],base=this.samples[1];
        const projected=Math.floor(j-j0-height/STEP);
        const from=j===first?projected:Math.min(prev+1,projected);
        const to=j===first?projected:Math.max(prev,projected);
        prev=projected;
        if(to<0||from>=SIDE)continue;
        const dx=(field.height(x+STEP,y)-height)/STEP;
        const dy=(field.height(x,y+STEP)-height)/STEP;
        const light=(dx*.94+dy*.80)/(1+Math.abs(dx)*.73+Math.abs(dy)*.70);
        const fresh=Math.min(1,Math.max(0,(base-2)/11));
        const depression=clamp(base-height,-9,26);
        const matIndex=(j-j0+1)*SIDE+i;
        const encoded=tile.material[matIndex]||(tile.material[matIndex]=terrainMaterial(x,y,grainX,j));
        const material=encoded>>>8;
        const cut=material>0&&material<powderFirst?Math.min(2,Math.max(0,depression)*2):0;
        const raised=Math.min(3.2,Math.max(0,-depression)*.81);
        const score=33+fresh*10+Math.min(7,height*.10)+light*29-depression*.69+cut+raised
          +((encoded&255)-128)*.25+(j===ridge?-8:0);
        const shade=materials[material][clamp(Math.round(score),0,63)];
        for(let row=Math.max(0,from);row<=Math.min(SIDE-1,to);row++){
          const index=row*SIDE+i;
          // Break up the vertical faces of deep cuts with fixed, world-space
          // grain and a thin sunlit rim. Their edges must not flicker on pan.
          if(to>from+1&&depression>1&&material===0){
            const noise=grain[((row+j0)&127)*128+grainX];
            const face=(row-from)/(to-from);
            surface[index]=ramp[clamp(Math.round(score+noise*.94+6-10*face),0,63)];
          }else surface[index]=shade;
          tile.depth[index]=j+1;
        }
      }
    }
    tile.terrainBrush.putImageData(this.pixels,0,0,firstColumn,0,lastColumn-firstColumn,SIDE);
    tile.from=SIDE;
    tile.to=0;
  }
  paint(engine:SnowEngine,view:View,fit:number,force=false){
    const left=Math.floor(view.x/TILE),top=Math.floor(view.y/TILE);
    const right=Math.ceil((view.x+view.w)/TILE),bottom=Math.ceil((view.y+view.h)/TILE);
    const range=this.bounds;
    const reframe=!range||left<range.left||top<range.top||right>range.right||bottom>range.bottom;
    this.scrollX=force?0:this.scrollX*.8+(view.x-this.viewX)*.2;
    this.scrollY=force?0:this.scrollY*.8+(view.y-this.viewY)*.2;
    this.viewX=view.x;this.viewY=view.y;
    if(reframe){
      this.bounds={left,top,right,bottom};
      this.placeTiles(left,top,right,bottom);
    }
    const {left:x0,top:y0,right:x1,bottom:y1}=this.bounds!;
    this.x=(x0*TILE-view.x)*fit;
    this.y=(y0*TILE-view.y)*fit;
    this.fit=fit;

    let deformed=false;
    if(engine.field.dirty&&(force||engine.time>=this.nextUpdate)){
      for(const rect of engine.field.takeDirty())this.invalidate(rect.x,rect.y,rect.w,rect.h);
      this.nextUpdate=engine.time+1/20;
      deformed=true;
    }
    const lastPrint=engine.prints[engine.prints.length-1];
    const printTime=Math.floor(engine.time*2);
    const refreshMarks=lastPrint!==this.lastPrint||!!lastPrint&&printTime!==this.printTime;
    if(reframe||deformed||refreshMarks||force){
      this.lastPrint=lastPrint;
      this.printTime=printTime;
      if(reframe||refreshMarks||force)this.markTiles=this.visibleMarks(engine,x0,y0,x1,y1);
      const marks=this.markTiles;
      for(const tile of this.visible){
        const repaint=tile.from<tile.to;
        if(repaint)this.bake(tile,engine.field);
        const here=marks.get(key(tile.x,tile.y));
        const changed=repaint||(refreshMarks||reframe)&&!!(tile.marked||here);
        if(changed)this.paintTile(tile,here);
        if(reframe||changed){
          const x=(tile.x-x0)*DETAILS_PER_TILE,y=(tile.y-y0)*DETAILS_PER_TILE;
          this.surface.clearRect(x,y,DETAILS_PER_TILE,DETAILS_PER_TILE);
          this.surface.drawImage(tile.canvas,x,y);
        }
      }
    }
    if(!reframe&&!deformed&&!force)this.warmTile(engine.field);
  }

  private invalidate(x:number,y:number,width:number,height:number){
    const top=Math.floor((projectAdventureY(y)-MAX_DRIFT-STEP)/TILE);
    const bottom=Math.floor((projectAdventureY(y+height)+STEP)/TILE);
    const first=Math.floor((x-STEP)/TILE),last=Math.floor((x+width+STEP)/TILE);
    for(let row=top;row<=bottom;row++)for(let col=first;col<=last;col++){
      const tile=this.tiles.get(key(col,row));
      if(!tile)continue;
      const left=clamp(Math.floor((x-STEP-col*TILE)/STEP),0,SIDE);
      const right=clamp(Math.ceil((x+width+STEP-col*TILE)/STEP),0,SIDE);
      if(left>=right)continue;
      tile.from=Math.min(tile.from,left);
      tile.to=Math.max(tile.to,right);
    }
  }

  private tileAt(x:number,y:number){
    const index=key(x,y);
    let tile=this.tiles.get(index);
    if(!tile){
      const terrain=document.createElement('canvas');
      terrain.width=terrain.height=SIDE;
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=DETAILS_PER_TILE;
      const brush=canvas.getContext('2d')!;
      brush.imageSmoothingEnabled=false;
      tile={x,y,canvas,terrain,depth:new Uint16Array(SIDE*SIDE),material:new Uint16Array(SAMPLE_ROWS*SIDE),revision:0,
        brush,terrainBrush:terrain.getContext('2d')!,from:0,to:SIDE,used:this.frame,marked:false};
      this.tiles.set(index,tile);
    }
    tile.used=this.frame;
    return tile;
  }

  private warmTile(field:SnowField){
    const bounds=this.bounds;
    if(!bounds||Math.abs(this.scrollX)+Math.abs(this.scrollY)<.18)return;
    const {left,top,right,bottom}=bounds;
    const vertical=Math.abs(this.scrollY)>Math.abs(this.scrollX);
    const count=vertical?right-left:bottom-top;
    for(let n=0;n<count;n++){
      const offset=this.warmStart++%count;
      const x=vertical?left+offset:this.scrollX>0?right:left-1;
      const y=vertical?this.scrollY>0?bottom:top-1:top+offset;
      const tile=this.tileAt(x,y);
      if(tile.from>=tile.to)continue;
      this.bake(tile,field);
      this.paintTile(tile,undefined);
      break;
    }
  }

  private placeTiles(x0:number,y0:number,x1:number,y1:number){
    this.frame++;
    const frame=this.frame;
    const next:Tile[]=[];
    const cols=x1-x0,rows=y1-y0;
    if(this.sheet.width<cols*DETAILS_PER_TILE)this.sheet.width=cols*DETAILS_PER_TILE;
    if(this.sheet.height<rows*DETAILS_PER_TILE)this.sheet.height=rows*DETAILS_PER_TILE;
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++)next.push(this.tileAt(x,y));
    this.visible=next;
    this.warmStart=0;
    if(this.tiles.size>125){
      for(const [index,tile] of this.tiles)if(tile.used<frame-1)this.tiles.delete(index);
    }
  }

  private visibleMarks(engine:SnowEngine,x0:number,y0:number,x1:number,y1:number){
    const marks=new Map<string,Mark[]>();
    for(const paw of engine.prints){
      const age=engine.time-paw.time;
      if(age>=78||paw.x<x0*TILE-8||paw.x>x1*TILE+8)continue;
      const projected=projectAdventureY(paw.y);
      if(projected<y0*TILE-7||projected>y1*TILE+MAX_DRIFT+7)continue;
      const depth=engine.field.height(paw.x,paw.y);
      const y=projected-depth;
      const mark={paw,y,alpha:(1-age/78)*clamp(.65-depth/145,.20,.64)};
      for(let gy=Math.max(y0,Math.floor((y-7)/TILE));gy<y1&&gy<=Math.floor((y+7)/TILE);gy++){
        for(let gx=Math.max(x0,Math.floor((paw.x-7)/TILE));gx<x1&&gx<=Math.floor((paw.x+7)/TILE);gx++){
          const index=key(gx,gy),here=marks.get(index);
          if(here)here.push(mark);else marks.set(index,[mark]);
        }
      }
    }
    return marks;
  }

  private paintTile(tile:Tile,marks:Mark[]|undefined){
    const c=tile.brush;
    c.clearRect(0,0,DETAILS_PER_TILE,DETAILS_PER_TILE);
    c.drawImage(tile.terrain,0,0,DETAILS_PER_TILE,DETAILS_PER_TILE);
    tile.marked=!!marks;
    if(!marks)return;
    for(const {paw,y,alpha} of marks){
      const dx=Math.cos(paw.angle),dy=Math.sin(paw.angle);
      const depth=Math.floor(projectAdventureY(paw.y)/STEP)+2;
      const col=Math.floor((paw.x-tile.x*TILE)/STEP),row=Math.floor((y-tile.y*TILE)/STEP);
      c.save();
      c.beginPath();
      for(let j=Math.max(0,row-2);j<Math.min(SIDE,row+3);j++){
        for(let i=Math.max(0,col-2);i<Math.min(SIDE,col+3);i++){
          const surface=tile.depth[j*SIDE+i];
          if(surface&&surface<=depth)c.rect(i*STEP*DETAIL,j*STEP*DETAIL,STEP*DETAIL,STEP*DETAIL);
        }
      }
      c.clip();
      c.setTransform(DETAIL*dx,DETAIL*DEPTH*dy,-DETAIL*dy,DETAIL*DEPTH*dx,
        (paw.x-tile.x*TILE)*DETAIL,(y-tile.y*TILE)*DETAIL);
      c.globalAlpha=alpha;
      c.fillStyle='#758b9e';
      if(paw.animal==='hare'){
        c.fillRect(-4,-2,3,2);
        c.fillRect(1,-5,4,3);
        c.fillRect(2,2,4,3);
        c.fillStyle='#e7efeb';c.fillRect(2,5,4,1);
      }else if(paw.animal==='ptarmigan'){
        const side=paw.left?-2:1;
        c.fillRect(-2,side,5,2);
        c.fillRect(1,side-2,2,6);
      }else{
        c.fillRect(-3,-2,5,4);c.fillRect(2,-3,2,2);c.fillRect(3,0,2,2);
        c.fillStyle='#e7efeb';c.fillRect(-3,2,5,1.3);
      }
      c.restore();
    }
    c.globalAlpha=1;
    c.setTransform(1,0,0,1,0,0);
  }
}
