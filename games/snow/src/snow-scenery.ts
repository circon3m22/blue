import {drawPlant} from './winter-plants';
import {projectAdventureY} from '../go/app/adventure-projection';
import {CABIN_FURNITURE, HUT, props, WORLD} from './snow-map';
import {rockSprite,rockSpriteCount,forestDetailSprite,isSnowTree,gorgeWallSprite} from './alpine-props';
import {SnowTrees} from './snow-trees';
import {SnowSpriteCache} from './snow-sprite-cache';
import type {SnowEngine} from './snow-engine';
import type {AtmosphereFrame} from './snow-atmosphere';
import {drawShelterLayer,shelterSprites,type ShelterLayer} from './shelter-art';

type View = {x:number;y:number;w:number;h:number};
const CHUNK=64;
const spriteBounds = {
  tallFir:[218,719],tallTree:[239,686],fir:[114,235],tree:[146,237],rock:[93,104],
  shrub:[80,91],wall:[142,247],log:[229,70],
  stump:[66,86],grass:[54,78],cairn:[60,77],
  wind:[126,186],lamp:[64,136],rowan:[108,177],thicket:[66,106],
} as const;
function shelterEntry(layer:ShelterLayer,x:number,y:number,depth:number){
  const [left,top,w]=shelterSprites[layer];
  return {x,y,screenY:projectAdventureY(y),wide:Math.max(-left,left+w),tall:-top,depth,prop:null,layer};
}
const objects = [
  ...props.map(prop=>{
    const [wide,tall]=spriteBounds[prop.kind];
    return {x:prop.x,y:prop.y,screenY:projectAdventureY(prop.y),wide:wide*prop.scale,tall:tall*prop.scale,prop,layer:null} as const;
  }),
  shelterEntry('floor',HUT.x,HUT.y,HUT.y-HUT.d),
  ...CABIN_FURNITURE.map(f=>shelterEntry(f.layer,f.x,f.y,f.y+f.d/2)),
  shelterEntry('exterior',HUT.x,HUT.y,HUT.y+.1),
  shelterEntry('front',HUT.x,HUT.y,HUT.y+.2),
].map((object,order)=>({...object,order,depth:'depth' in object?Number(object.depth):object.y})).sort((a,b)=>a.depth-b.depth);

const CELL=384,COLUMNS=Math.ceil(WORLD.w/CELL)+4;
const cells=new Map<number,typeof objects>();
const cellKey=(col:number,row:number)=>row*COLUMNS+col;
for(const object of objects){
  const firstCol=Math.floor((object.x-object.wide)/CELL),lastCol=Math.floor((object.x+object.wide)/CELL);
  const firstRow=Math.floor((object.screenY-object.tall)/CELL),lastRow=Math.floor((object.screenY+28)/CELL);
  for(let row=firstRow;row<=lastRow;row++)for(let col=firstCol;col<=lastCol;col++){
    const key=cellKey(col,row),entries=cells.get(key);
    if(entries)entries.push(object);
    else cells.set(key,[object]);
  }
}

function collectScenery(view:View){
  const found=new Set<(typeof objects)[number]>();
  const firstCol=Math.floor(view.x/CELL),lastCol=Math.floor((view.x+view.w)/CELL);
  const firstRow=Math.floor(view.y/CELL),lastRow=Math.floor((view.y+view.h)/CELL);
  for(let row=firstRow;row<=lastRow;row++)for(let col=firstCol;col<=lastCol;col++){
    const entries=cells.get(cellKey(col,row));
    if(!entries)continue;
    for(const object of entries){
      if(object.x+object.wide<view.x||object.x-object.wide>view.x+view.w||
        object.screenY+28<view.y||object.screenY-object.tall>view.y+view.h)continue;
      found.add(object);
    }
  }
  return [...found].sort((a,b)=>a.depth-b.depth||a.order-b.order);
}

export class SnowScenery {
  private readonly maxSize=matchMedia('(pointer: coarse)').matches?740:930;
  private sheetKey='';
  private sheet:View|null=null;
  private visible:typeof objects=[];
  private lastFrame='';
  private placement={x:0,y:0,w:0,h:0};
  private trees:SnowTrees;
  private sprites:SnowSpriteCache;
  private back:CanvasRenderingContext2D;
  private front:CanvasRenderingContext2D;

  constructor(templates:SVGSVGElement,calm:boolean) {
    this.back=document.createElement('canvas').getContext('2d')!;
    this.front=document.createElement('canvas').getContext('2d')!;
    this.sprites=new SnowSpriteCache(templates);
    this.trees=new SnowTrees(this.sprites,calm);
    for(let i=0;i<rockSpriteCount;i++)this.sprites.preload(rockSprite(i));
    for(let i=0;i<8;i++)this.sprites.preload(gorgeWallSprite(i));
  }

  paint(engine:SnowEngine,view:View,fit:number,lift:number,air:AtmosphereFrame,force:boolean){
    this.trees.update(engine,lift,air.storm,air.wind.strength);
    let sheet=this.sheet;
    if(!sheet||view.x<sheet.x+12||view.y<sheet.y+12||view.x+view.w>sheet.x+sheet.w-12||view.y+view.h>sheet.y+sheet.h-12){
      const x=Math.floor(view.x/CHUNK)*CHUNK-CHUNK,y=Math.floor(view.y/CHUNK)*CHUNK-CHUNK;
      const w=Math.ceil(view.w/CHUNK)*CHUNK+CHUNK*4,h=Math.ceil(view.h/CHUNK)*CHUNK+CHUNK*4;
      this.sheet=sheet={x,y,w,h};
      this.sheetKey=x+'/'+y+'/'+w+'/'+h;
      this.visible=collectScenery(sheet);
    }
    this.placement={x:(sheet.x-view.x)*fit,y:(sheet.y-view.y)*fit,w:sheet.w*fit,h:sheet.h*fit};
    const tick=Math.floor(engine.time*(air.storm>.46||air.wind.strength>.36?12:8));
    // A cached foreground and its dirty rectangles must use the same depth
    // cut. Redraw both layers when a visible sprite crosses the character.
    const visible=this.visible.filter(({prop})=>!prop||(!(engine.riverRun&&prop.y>engine.riverRun.stop.y-370&&Math.abs(prop.x-engine.riverRun.stop.x+38)<193)&&
      !(engine.inside&&prop.kind==='lamp')&&
      !(engine.journey?.active&&(isSnowTree(prop.kind)&&prop.kind!=='shrub'))));
    const split=visible.findIndex(o=>o.depth>engine.player.y);
    const airborne=engine.jumpLift>19;
    const shade=air.darkness>.07?Math.round(air.darkness*32)/32:0;
    const frame=[this.sheetKey,tick,engine.inside,split,airborne,shade,engine.journey?.active,engine.felled.size].join('/');
    const full=force||frame!==this.lastFrame;
    const dirty=full?null:this.trees.changed;
    if(!full&&!dirty)return;
    this.lastFrame=frame;
    const scale=Math.min(1,this.maxSize/Math.max(sheet.w,sheet.h));
    const left=dirty?Math.max(sheet.x,dirty.left):sheet.x;
    const top=dirty?Math.max(sheet.y,dirty.top):sheet.y;
    const right=dirty?Math.min(sheet.x+sheet.w,dirty.right):sheet.x+sheet.w;
    const bottom=dirty?Math.min(sheet.y+sheet.h,dirty.bottom):sheet.y+sheet.h;
    if(left>=right||top>=bottom)return;
    this.begin(this.back,sheet,scale,full);
    this.begin(this.front,sheet,scale,full);
    if(dirty){
      for(const brush of [this.back,this.front]){
        brush.save();
        brush.beginPath();
        brush.rect(left,top,right-left,bottom-top);
        brush.clip();
        brush.clearRect(left,top,right-left,bottom-top);
      }
    }
    if(!engine.inside)this.shadows(this.back,visible.filter(o=>!o.prop||!engine.felled.has(o.prop)),air,left,top,right,bottom);
    for(const object of visible){
      const {x,screenY,wide,tall,prop,layer,depth}=object;
      if(x+wide<left||x-wide>right||screenY+28<top||screenY-tall>bottom)continue;
      if(layer){
        if((layer!=='exterior')!==engine.inside)continue;
      }
      const c=depth>engine.player.y&&!(prop?.kind==='log'&&airborne)?this.front:this.back;
      c.save();
      c.translate(x,screenY);
      if(prop){
        c.scale(prop.scale,prop.scale);
        if(prop.kind==='log')c.scale(1.58,1);
        if(engine.felled.has(prop)){
          engine.journey?.drawCut(c,prop);
          const fall=engine.skiRun?.toppled.get(prop);
          if(fall){
            const age=engine.skiRun!.seconds-fall.at;
            if(age<1){
              c.save();
              c.translate(0,-9);
              c.rotate(fall.side*Math.min(1.53,age*.48+age*age*2.7));
              c.globalAlpha=Math.min(1,(1-age)*3.2);
              this.trees.draw(c,prop);
              c.restore();
            }
            if(age<.76){
              for(let i=0;i<32;i++){
                const t=age/.76,dx=Math.sin(i*18)*t*(39+i*2)+fall.side*t*29;
                c.fillStyle=i%4?'#edf9ff':'#8c5c45';
                c.fillRect(Math.round(dx),Math.round(-13-(i%8)*6-150*t*(1-t)+t*t*49),3+i%5,3);
              }
            }
          }
        }else if(isSnowTree(prop.kind)){
          const fallen=engine.skiRun?.fallenShrubs.get(prop);
          if(fallen){
            const age=Math.max(0,engine.skiRun!.seconds-fallen.at);
            const rest=fallen.force>.69?fallen.force*.64:0;
            const bend=rest*Math.min(1,age*8)+(1-rest*.62)*fallen.force*Math.sin(age*9)*Math.exp(-age*3.1);
            c.rotate(fallen.side*bend);
            c.scale(1,1-Math.abs(bend)*.19);
          }
          this.trees.draw(c,prop);
        }else if(prop.kind==='wall'){
          this.sprites.draw(c,gorgeWallSprite(prop.variant));
        }else if(prop.kind==='rock'){
          this.sprites.draw(c,rockSprite(prop.variant));
        }else if(prop.kind==='grass'||prop.kind==='stump'||prop.kind==='cairn'){
          this.sprites.draw(c,forestDetailSprite(prop.kind,prop.variant));
        }else{
          drawPlant(c,prop,engine,air);
        }
      }else if(layer){
        drawShelterLayer(c,layer);
      }
      c.restore();
    }
    if(shade>0){
      for(const brush of [this.back,this.front]){
        brush.globalCompositeOperation='source-atop';
        brush.save();
        if(engine.inside){
          brush.beginPath();
          brush.rect(sheet.x,sheet.y,sheet.w,sheet.h);
          brush.rect(HUT.x-176,projectAdventureY(HUT.y)-289,352,317);
          brush.clip('evenodd');
        }
        brush.fillStyle='rgba(16,30,62,'+(.49*shade)+')';
        brush.fillRect(left,top,right-left,bottom-top);
        brush.restore();
        brush.globalCompositeOperation='source-over';
      }
    }
    if(dirty){this.back.restore();this.front.restore();}
  }

  private shadows(c:CanvasRenderingContext2D,objects:typeof this.visible,air:AtmosphereFrame,left:number,top:number,right:number,bottom:number){
    const direction=.64+air.darkness*.52;
    c.beginPath();
    for(const object of objects){
      const p=object.prop;
      if(!p||p.kind==='grass'||p.kind==='lamp'||p.kind==='thicket')continue;
      const cedar=isSnowTree(p.kind)&&p.kind!=='shrub';
      const reach=(cedar?Math.min(122,object.tall*.44):p.kind==='rock'?32:15)*direction;
      const width=(cedar?8:p.kind==='rock'?17:10)*p.scale;
      const x=Math.round(object.x*.5)*2,y=Math.round(object.screenY*.5)*2;
      if(x+reach+width<left||x-width>right||y+reach*.31+width<top||y-3>bottom)continue;
      c.moveTo(x-width,y);
      c.lineTo(x-width*.28+reach,y+reach*.31-3);
      c.lineTo(x+reach+width,y+reach*.31+1);
      c.lineTo(x+width+reach*.43,y+reach*.19+width*.29);
      c.lineTo(x+width,y+width*.32);
      c.closePath();
    }
    c.fillStyle='#395775';
    c.globalAlpha=.08+air.directLight*.24;
    c.fill();
    c.globalAlpha=1;
  }

  drawPowder(c:CanvasRenderingContext2D,view:View,fit:number,time:number,air:AtmosphereFrame){
    this.trees.drawPowder(c,view,fit,time,air.darkness);
  }

  composeBack(c:CanvasRenderingContext2D){
    const {x,y,w,h}=this.placement;
    c.drawImage(this.back.canvas,x,y,w,h);
  }

  composeFront(c:CanvasRenderingContext2D){
    const {x,y,w,h}=this.placement;
    c.drawImage(this.front.canvas,x,y,w,h);
  }

  private begin(c:CanvasRenderingContext2D,view:View,scale:number,clear:boolean){
    const w=Math.max(1,Math.round(view.w*scale)),h=Math.max(1,Math.round(view.h*scale));
    if(c.canvas.width!==w||c.canvas.height!==h){
      c.canvas.width=w;c.canvas.height=h;
      c.imageSmoothingEnabled=false;
    }
    const sx=w/view.w,sy=h/view.h;
    c.setTransform(1,0,0,1,0,0);
    if(clear)c.clearRect(0,0,w,h);
    c.setTransform(sx,0,0,sy,-view.x*sx,-view.y*sy);
  }
}
