import {projectAdventureY} from '../go/app/adventure-projection';
import type {SnowEngine} from './snow-engine';
import {BIRD_ORIGIN,birdSprites} from './snow-bird-art';
import {BIRD_PADDING} from './snow-wildlife';

type Ink=readonly [string,string];
type View={x:number;y:number;w:number;h:number};
const hareCoat:Ink[]=[
  ['#667485','M-18-10h5v-5h12v-4h7v-5h13v5h5v8h-6v6H9v6H-8v-3h-9v-5h-4Z'],
  ['#d8dddb','M-17-10h5v-5H2v-5h6v-3h10v5h5v6h-7v6H8v4H-6v-3h-9Z'],
  ['#f4f3e7','M-16-12h7v-4H2v-4h7v-3h7v5h2v3h-7v4H5v4H-7v-3h-9Zm34-6h4v5h-4Z'],
  ['#374454','M17-19h3v3h-3Zm5 6h2v2h-2Z'],
  ['#f2eee3','M-20-10h5v5h-6v-4h1Z'],
];
const hareEars:Ink[][]=[
  [
    ['#89949f','M9-21H5v-6H0v-6h5v3h5v3h4v-3h2v-4h4v10h-2v4Z'],
    ['#e1e2db','M7-23v-5H2v-4h3v3h6v5h4v-4h3v6Z'],
  ],
  [
    ['#89949f','M8-22v-6h2v-8h4v11h3v-10h4v13Z'],
    ['#e8e7dd','M10-25v-5h2v-5h2v11h4v-10h2v10h-3v3H9Z'],
    ['#a79398','M11-31h2v6h-2Zm7-2h1v7h-1Z'],
  ],
  [
    ['#89949f','M8-21H4v-5H-3v-4h6v2h8v3l3-1-3-4v-4h5v6h4v6Z'],
    ['#f2eee3','M7-24H3v-4H-1v-1h5v2h7v4h6v-4h-3v-5h2v5h3v5Z'],
  ],
];
const harePaws:Ink[][]=[
  [['#9da9b4','M-13-5h10v4h-2v3h-12V0h4Zm20-2h5v6h5v3H7Z']],
  [['#9da9b4','M-14-8h11v5h-5v4h-12v-3h6Zm22 0h6v4h9v3H8Z']],
  [['#9da9b4','M-13-7h9v8h-9v2h-7V0h7Zm21 1h8v4h10v3H12Z']],
  [['#9da9b4','M-11-6h8v5h-1v3h-13V0h6Zm20-2h5v6h6v3H8Z']],
];
function stamp(layers:Ink[]){
  const image=document.createElement('canvas');
  image.width=96;
  image.height=76;
  const c=image.getContext('2d')!;
  c.translate(48,41);
  c.imageSmoothingEnabled=false;
  for(const [color,d] of layers){
    c.fillStyle=color;
    c.fill(new Path2D(d));
  }
  return image;
}
let hareSprites:{idle:HTMLCanvasElement[];motion:HTMLCanvasElement[]}|null=null;
function getHareSprites(){
  return hareSprites??={
    idle:[stamp([...harePaws[0],...hareEars[0],...hareCoat]),stamp([...harePaws[3],...hareEars[1],...hareCoat])],
    motion:harePaws.map(paws=>stamp([...paws,...hareEars[2],...hareCoat])),
  };
}

export function drawWildlife(c:CanvasRenderingContext2D,engine:SnowEngine,view:View,fit:number,darkness:number,front:boolean){
  if(engine.inside)return;
  for(const animal of engine.wildlife.animals){
    const x=animal.xNow-view.x,y=projectAdventureY(animal.yNow)-view.y;
    if(animal.alpha<=.01||x<-BIRD_PADDING||x>view.w+BIRD_PADDING)continue;
    const near=animal.yNow>=engine.player.y;
    if(front!==(animal.flying||near))continue;
    const avian=animal.kind!=='hare';
    if(!animal.flying&&(y<-BIRD_PADDING||y>view.h+210))continue;
    const base=animal.flying||animal.perch>0?y:y-engine.field.height(animal.xNow,animal.yNow);
    const visibleY=base-animal.lift;
    if(visibleY<-BIRD_PADDING||visibleY>view.h+BIRD_PADDING)continue;
    c.save();
    c.translate(Math.round(x*fit),Math.round(visibleY*fit));
    if(!animal.flying&&animal.perch===0){
      c.globalAlpha=animal.alpha*.25*(1-Math.min(.85,animal.lift/51));
      c.fillStyle='#324559';
      const shadeY=animal.lift*fit;
      c.fillRect(-13*fit,shadeY,26*fit,3*fit);
      c.fillRect(-9*fit,shadeY+3*fit,18*fit,2*fit);
    }
    const variant=animal.kind==='hare'?getHareSprites():birdSprites(animal.kind);
    const set=animal.flying||animal.kind==='hare'&&(animal.roaming||animal.launch<=engine.time)?variant.motion:variant.idle;
    const scale=animal.kind==='owl'?1.05:animal.kind==='raven'?.90:animal.kind==='ptarmigan'?.79:.90;
    c.globalAlpha=animal.alpha*(1-darkness*.26);
    c.scale(fit*scale*animal.sign,fit*scale);
    c.drawImage(set[animal.frame%set.length],avian?-BIRD_ORIGIN.x:-48,avian?-BIRD_ORIGIN.y:-41);
    c.restore();
  }
}
