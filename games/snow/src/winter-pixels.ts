import {snowRandom} from './snow-random';

type Ctx=CanvasRenderingContext2D;
type Point=[number,number];
const {round,abs,ceil,max,sqrt}=Math;

// Coordinate grid shared by the forest floor, lanterns and cabin artwork.
// Bake each design once. Every coloured texel spans two map units.
export function pixels(w:number,h:number,ox:number,oy:number,seed=1){
  const image=document.createElement('canvas');
  image.width=w;image.height=h;
  const c=image.getContext('2d')!;
  c.translate(ox,oy);
  const rand=snowRandom(seed);
  const dice=(n:number)=>Math.floor(rand()*n);
  function r(color:string,x:number,y:number,width=1,height=1){
    c.fillStyle=color;
    c.fillRect(round(x),round(y),round(width),round(height));
  }
  function line(color:string,x:number,y:number,xx:number,yy:number,width=1){
    const steps=max(1,ceil(max(abs(x-xx),abs(y-yy))));
    const shift=Math.floor(width/2);
    for(let i=0;i<=steps;i++)r(color,x+(xx-x)*i/steps-shift,y+(yy-y)*i/steps-shift,width,width);
  }
  function oval(color:string,x:number,y:number,rx:number,ry:number){
    for(let i=-round(ry);i<=round(ry);i++){
      const d=round(rx*sqrt(max(0,1-(i/(ry+.24))**2)));
      r(color,x-d,y+i,d*2+1);
    }
  }
  function poly(color:string,...points:Point[]){
    const ys=points.map(p=>p[1]),end=max(...ys);
    for(let y=Math.min(...ys);y<end;y++){
      const xs:number[]=[];
      for(let i=0;i<points.length;i++){
        const [ax,ay]=points[i],[bx,by]=points[(i+1)%points.length];
        if((ay>y)===(by>y))continue;
        xs.push(round(ax+(bx-ax)*(y-ay)/(by-ay)));
      }
      xs.sort((a,b)=>a-b);
      for(let i=0;i<xs.length;i+=2)r(color,xs[i],y,xs[i+1]-xs[i]);
    }
  }
  function bloom(x:number,y:number,radius:number,colour:string){
    const g=c.createRadialGradient(x,y,0,x,y,radius);
    g.addColorStop(0,colour);g.addColorStop(1,colour.slice(0,7)+'00');
    c.fillStyle=g;c.fillRect(x-radius,y-radius,2*radius,2*radius);
  }
  function draw(ctx:Ctx){ctx.drawImage(image,-ox*2,-oy*2,w*2,h*2)}
  return {r,line,oval,poly,bloom,dice,rand,draw};
}
export type Pixels=ReturnType<typeof pixels>;
