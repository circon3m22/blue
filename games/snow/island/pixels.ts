export type C=CanvasRenderingContext2D;
export type Pt=[number,number];
const {round,ceil,floor,sqrt,min,max,abs}=Math;
export function sheet(w:number,h:number,options?:CanvasRenderingContext2DSettings){
 const el=document.createElement('canvas');el.width=w;el.height=h;
 const g=el.getContext('2d',options)!;g.imageSmoothingEnabled=false;return g;
}
export function dot(g:C,color:string,x:number,y:number,w=1,h=1){
 g.fillStyle=color;g.fillRect(round(x),round(y),round(w),round(h));
}
export function stroke(g:C,col:string,x:number,y:number,u:number,v:number,w=1){
 const n=ceil(max(1,abs(x-u),abs(y-v)));
 g.fillStyle=col;
 for(let j=0;j<=n;j++)g.fillRect(round(x+(u-x)*j/n),round(y+(v-y)*j/n),w,w);
}
export function disk(g:C,col:string,x:number,y:number,r:number,h=r){
 g.fillStyle=col;
 for(let j=-floor(h);j<=h;j++){
   const u=round(r*sqrt(1-(j/(h+.35))**2));g.fillRect(round(x)-u,round(y)+j,u*2+1,1);
 }
}
export function poly(g:C,col:string,...p:Pt[]){
 const y0=floor(min(...p.map(a=>a[1]))),y1=ceil(max(...p.map(a=>a[1])));
 g.fillStyle=col;
 for(let j=y0;j<y1;j++){
   const y=j+.5,a:number[]=[];
   for(let i=0,k=p.length-1;i<p.length;k=i++){
     const [x,u]=p[i],[z,v]=p[k];if((u>y)!==(v>y))a.push(round(x+(z-x)*(y-u)/(v-u)));
   }
   a.sort((a,b)=>a-b);
   for(let i=1;i<a.length;i+=2)g.fillRect(a[i-1],j,a[i]-a[i-1],1);
 }
}
export function halo(g:C,x:number,y:number,r:number,color:string){
 const grad=g.createRadialGradient(x,y,0,x,y,r);
 grad.addColorStop(0,color);grad.addColorStop(1,color.slice(0,7)+'00');
 g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2);
}
