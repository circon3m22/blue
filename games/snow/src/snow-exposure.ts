import {WORLD,props} from './snow-map';

const CELL=76,WIDTH=Math.ceil(WORLD.w/CELL)+2,HEIGHT=Math.ceil(WORLD.h/CELL)+2;
const shades=new Uint8Array(WIDTH*HEIGHT);

for(const tree of props){
  const dense=tree.kind==='fir'||tree.kind==='tallFir';
  const tall=tree.kind==='tallFir'||tree.kind==='tallTree';
  if(!dense&&!tall&&tree.kind!=='tree')continue;
  const radius=(tall?160:dense?102:87)*tree.scale;
  const x=tree.x+21*tree.scale,y=tree.y+32*tree.scale;
  const opacity=dense?.91:.56;
  for(let row=Math.max(0,Math.ceil((y-radius)/CELL));row<=Math.min(HEIGHT-1,Math.floor((y+radius)/CELL));row++){
    const dy=(row*CELL-y)/radius;
    for(let col=Math.max(0,Math.ceil((x-radius)/CELL));col<=Math.min(WIDTH-1,Math.floor((x+radius)/CELL));col++){
      const dx=(col*CELL-x)/radius,falloff=1-dx*dx-dy*dy;
      if(falloff<=0)continue;
      const i=row*WIDTH+col;
      shades[i]+=Math.round((255-shades[i])*opacity*falloff*falloff);
    }
  }
}

export function forestCover(x:number,y:number){
  const u=Math.max(0,Math.min(WIDTH-1.001,x/CELL)),v=Math.max(0,Math.min(HEIGHT-1.001,y/CELL));
  const col=Math.floor(u),row=Math.floor(v),t=u-col,s=v-row,i=row*WIDTH+col;
  const near=shades[i]+(shades[i+1]-shades[i])*t;
  const far=shades[i+WIDTH]+(shades[i+WIDTH+1]-shades[i+WIDTH])*t;
  return (near+(far-near)*s)/255;
}
