import {clamp,noise,rng,round,type XY} from './math';
import {unit,ox,oy} from './cartography';
import type {Ctx} from './ground';

// A tile of overlapping domes, lit from the upper left. Both the height
// field and its derivatives wrap so the fog continues beyond the chart.
const cols=500,rows=418,spacing=2;
let cached:HTMLCanvasElement;
export function clouds(){
  if(cached)return cached;
  const tile=document.createElement('canvas');
  tile.width=cols;tile.height=rows;
  const g=tile.getContext('2d')!,rand=rng(792);
  const height=new Float32Array(cols*rows);
  const index=(x:number,y:number)=>(x+cols)%cols+((y+rows)%rows)*cols;
  function lobe(cx:number,cy:number,r:number,h:number){
    const ry=r*.69;
    for(let j=-Math.floor(ry);j<=ry;j++)for(let i=-Math.floor(r);i<=r;i++){
      const d=1-(i/r)**2-(j/ry)**2;
      if(d<=0)continue;
      const k=index(round(cx)+i,round(cy)+j);
      height[k]=Math.max(height[k],h+Math.sqrt(d)*r*.57);
    }
  }
  // The thinner layer fills the valleys between the taller banks.
  for(let n=0;n<830;n++)lobe(rand()*cols,rand()*rows,7+rand()*12,rand()*2);
  for(let n=0;n<128;n++){
    const x=rand()*cols,y=rand()*rows,r=11+rand()*22,h=rand()*6;
    lobe(x,y,r,h);
    for(let k=0;k<11;k++){
      const a=rand()*Math.PI*2;
      lobe(x+Math.cos(a)*r*.87,y+Math.sin(a)*r*.59,r*(.28+rand()*.45),h+r*.15);
    }
  }
  const palette=['#a2bdd6','#b6cee1','#c4d9ea','#d4e5f1','#e0edf7','#ebf5fc','#f5fbff','#fff'];
  for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
    const z=height[index(x,y)];
    const slope=(height[index(x+2,y+3)]-height[index(x-2,y-3)])/6;
    const shade=Math.max(0,height[index(x-5,y-8)]-z);
    const tone=.34+z*.026+clamp(slope,-1,1)*.42-shade*.015;
    g.fillStyle=palette[round(7*clamp(tone))];g.fillRect(x,y,1,1);
  }
  return cached=tile;
}

export const fogKey='korda.explored.v1';
const step=70, radius=280;
const key=(x:number,y:number)=>x+64+(y+64)*128;
export class Exploration{
  private path=new Set<number>();
  private last=-1;
  constructor(private store?:Pick<Storage,'getItem'|'setItem'>){
    try{
      const data=JSON.parse(store?.getItem(fogKey)??'[]');
      if(Array.isArray(data))for(const point of data)if(Number.isInteger(point)&&point>=0&&point<16384)this.path.add(point);
    }catch{}
  }
  visit(p:XY){
    const id=key(round(p.x/step),round(p.y/step));
    if(this.last===id)return;
    this.last=id;
    if(this.path.has(id))return;
    this.path.add(id);
    try{this.store?.setItem(fogKey,JSON.stringify([...this.path]))}catch{}
  }
  seen(p:XY){
    for(const id of this.path){
      const x=(id%128-64)*step,y=((id>>7)-64)*step;
      if(Math.hypot(p.x-x,p.y-y)<radius-30)return true;
    }
    return false;
  }
  paint(c:Ctx){
    // Combine all visited disks before outlining the clouds, so the path has
    // one continuous scalloped edge even when a road doubles back.
    const field=new Float32Array(cols*rows).fill(999);
    for(const id of this.path){
      const cx=(ox+(id%128-64)*step/unit)/spacing,cy=(oy+((id>>7)-64)*step/unit)/spacing;
      for(let j=round(cy)-29;j<=cy+29;j++)for(let i=round(cx)-29;i<=cx+29;i++){
        if(i<0||j<0||j>=rows||i>=cols)continue;
        const k=i+j*cols;
        field[k]=Math.min(field[k],Math.hypot(i-cx,j-cy)*unit*spacing-radius);
      }
    }
    const layer=document.createElement('canvas');
    layer.width=cols;layer.height=rows;
    const g=layer.getContext('2d')!;
    g.drawImage(clouds(),0,0);
    for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
      const rim=field[i+j*cols];
      if(rim>110)continue;
      const n=noise(i/12,j/8)*.72+noise(i/5,j/4)*.28;
      const d=rim+(n-.5)*122;
      if(d>56)continue;
      if(d<0)g.clearRect(i,j,1,1);
      if(d< -42)continue;
      g.fillStyle=d< -20?'#25345344':d<0?'#34496a85':d<16?'#6685af92':d<31?'#87a7ca62':'#ffffff53';
      g.fillRect(i,j,1,1);
    }
    c.save();c.imageSmoothingEnabled=false;
    c.drawImage(layer,0,0,cols*spacing,rows*spacing);c.restore();
  }
}
