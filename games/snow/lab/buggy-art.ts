import {onTrail} from './coast';
import {abs,clamp,cos,DEPTH,floor,max,min,round,sin,sqrt,TAU} from './math';
import type {Buggy} from './buggy';
import type {Atlas,Batch} from './batch';
/** The lab uses an instanced atlas; story mode uses its normal 2D painter. */
export type BuggyTiles=Pick<Batch,'draw'|'update'>&{atlas:Pick<Atlas,'add'>};
export type BuggyModel=Pick<Buggy,'x'|'y'|'yaw'|'steer'|'driving'|'wheels'|'heave'|'pitch'|'bank'>;
import {box,oval,type Ctx} from './ground';

const size=120,ox=60,oy=77;
const rubber=0x202231,ink=0x161928,trim=0x414455,steel=0x8995a2,silver=0xd6e0df;
const red=0xe82e28,bright=0xff4a32,wine=0x962332,gold=0xffad39,white=0xffefcf;
type Vertex={x:number;y:number;z:number};
const paint=(color:number,light=1)=>0xff000000|min(255,round((color&255)*light))<<16|
  min(255,round((color>>8&255)*light))<<8|min(255,round((color>>16)*light));

// Orthographic mesh rendered straight into a single pixel-art atlas slot.
// The depth buffer resolves intersections between frame, wheels and driver.
// Only a moving car needs a new tile; the chassis rotates continuously.
export class BuggyArt{
  private image=new ImageData(size,size);
  private pixels=new Uint32Array(this.image.data.buffer);
  private depth=new Float32Array(size*size);
  private last='';
  private car!:BuggyModel;
  private c=1;private s=0;
  private point(x:number,y:number,z:number,body=true):Vertex{
    const car=this.car;
    if(body)z+=car.heave+x*car.pitch+y*car.bank;
    const far=x*this.s+y*this.c;
    return {x:ox+x*this.c-y*this.s,y:oy+far*DEPTH-z*.95,z:far+z*DEPTH};
  }
  private tri(a:Vertex,b:Vertex,c:Vertex,color:number){
    const u=b.x-a.x,v=b.y-a.y,m=c.x-a.x,n=c.y-a.y,det=u*n-v*m;
    if(abs(det)<.01)return;
    const left=max(0,Math.ceil(min(a.x,b.x,c.x))),right=min(size-1,floor(max(a.x,b.x,c.x)));
    const top=max(0,Math.ceil(min(a.y,b.y,c.y))),bottom=min(size-1,floor(max(a.y,b.y,c.y)));
    for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
      const i=((x-a.x)*n-(y-a.y)*m)/det,j=((y-a.y)*u-(x-a.x)*v)/det;
      if(i<-.00001||j<-.00001||i+j>1.00001)continue;
      const z=a.z+i*(b.z-a.z)+j*(c.z-a.z),k=x+y*size;
      if(z>=this.depth[k]){this.pixels[k]=color;this.depth[k]=z}
    }
  }
  private quad(a:Vertex,b:Vertex,c:Vertex,d:Vertex,color:number){
    this.tri(a,b,c,color);this.tri(a,c,d,color);
  }
  private block(x:number,y:number,z:number,w:number,d:number,h:number,color:number){
    const i=x-w/2,j=x+w/2,k=y-d/2,l=y+d/2;
    const a=this.point(i,k,z+h),b=this.point(j,k,z+h),c=this.point(j,l,z+h),e=this.point(i,l,z+h);
    this.quad(a,b,c,e,paint(color,1.08));
    const side=this.s>0?j:i,edge=this.c>0?l:k;
    this.quad(this.s>0?b:a,this.s>0?c:e,this.point(side,l,z),this.point(side,k,z),paint(color,.76-this.c*Math.sign(this.s)*.16));
    this.quad(this.c>0?e:a,this.c>0?c:b,this.point(j,edge,z),this.point(i,edge,z),paint(color,.76+this.s*Math.sign(this.c)*.16));
  }
  private rod(a:Vertex,b:Vertex,r:number,color:number){
    const steps=Math.ceil(max(abs(a.x-b.x),abs(a.y-b.y),abs(a.z-b.z)))||1;
    const edge=paint(ink),light=paint(color,1.22),fill=paint(color);
    for(let n=0;n<=steps;n++){
      const p=n/steps,x=round(a.x+(b.x-a.x)*p),y=round(a.y+(b.y-a.y)*p);
      for(let j=-r;j<=r;j++)for(let i=-r;i<=r;i++){
        const d=r*r-i*i-j*j;if(d<0)continue;
        const k=x+i+(y+j)*size,z=a.z+(b.z-a.z)*p+sqrt(d);
        if(z>=this.depth[k]){
          this.pixels[k]=d===0?edge:i+j<0?light:fill;
          this.depth[k]=z;
        }
      }
    }
  }
  private wheels(){
    for(const q of this.car.wheels){
      const sign=Math.sign(q.s),steer=q.f>0?this.car.steer:0;
      const u=cos(steer),v=sin(steer);
      const at=(a:number,r:number,d:number)=>{
        const x=cos(a)*r,y=d*sign;
        return this.point(q.f+x*u-y*v,q.s+x*v+y*u,11+q.z+sin(a)*r,false);
      };
      this.rod(this.point(q.f*.78,sign*11,9),at(0,0,0),2,steel);
      this.rod(this.point(q.f*.81,sign*9,19),at(0,0,-4),2,gold);
      for(let i=0;i<16;i++){
        const a=i/16*TAU-q.spin,b=a+TAU/16;
        const light=.84+.24*sin(a)+.11*cos(a)*sin(this.car.yaw);
        const ring=(r:number,h:number,from:number,to:number,color:number)=>{
          this.quad(at(a,r,from),at(b,r,from),at(b,h,to),at(a,h,to),color);
        };
        ring(10,10,-6,6,paint(i%2?rubber:trim,light));
        ring(10,11,-5,-3,paint(trim,light));
        ring(11,11,-3,3,paint(i%2?0x343544:rubber,light));
        ring(11,10,3,5,paint(trim,light));
        ring(10,0,-6,-6,paint(ink));
        ring(10,8,6,7,paint(i%2?0x2b2e3b:0x434556,light));
        ring(8,6,7,7,paint(ink));ring(6,5,7,7.5,paint(silver,light));
        ring(5,2.4,7.5,7.5,paint(i%4===0?steel:trim,light));
        ring(2.4,0,7.5,8,paint(gold,light));
      }
    }
  }
  // Split the mesh at the seat plane so the same live SVG character
  // used on foot can sit between the back and front of the cage.
  private foreground=new ImageData(size,size);
  private near=new Uint32Array(this.foreground.data.buffer);
  seat={x:0,y:0};
  private splitCab(){
    const anchor=this.point(-3,0,10);
    this.seat={x:anchor.x-ox,y:anchor.y-oy};
    this.near.fill(0);
    for(let j=0;j<size;j++){
      const plane=anchor.z+(anchor.y-j)*DEPTH/.95;
      for(let k=j*size;k<(j+1)*size;k++){
        if(this.depth[k]>plane)this.near[k]=this.pixels[k];
      }
    }
  }
  private model(){
    const b=this.block.bind(this),p=this.point.bind(this);
    b(0,0,6,66,30,5,ink);b(-2,0,10,53,32,5,wine);
    b(-2,0,13,30,25,2,rubber);
    b(-6,0,14,16,17,4,trim);b(-13,0,17,6,18,15,rubber);
    b(-10,0,21,2,14,9,trim);b(-11,0,31,5,12,4,ink);
    b(12,0,17,4,28,5,trim);b(10,0,21,3,12,3,ink);
    this.rod(p(10,0,20),p(7,0,25),1,steel);
    this.rod(p(7,-6,25),p(7,6,25),1,ink);
    // Sloping red nose, cream stripe and inset radiator.
    b(24,0,9,23,28,9,red);b(20,0,17,16,26,3,bright);
    b(15,0,20,7,25,2,red);b(31,0,14,11,26,3,bright);
    b(35,0,11,4,20,5,ink);b(37,0,12,1,16,1,steel);
    for(let i=-6;i<=6;i+=3)b(37,i,11,1.5,1.5,5,trim);
    for(const [x,z,width] of [[15,22,7],[23,20,10],[32,18,8]]){
      b(x,-4,z,width,4,.6,white);b(x,0,z,width,1,.6,white);
    }
    b(-24,0,10,16,29,10,red);b(-25,0,20,15,22,2,trim);
    for(let i=0;i<5;i++)b(-31+i*3,0,22,1.6,17,1,ink);
    b(-34,0,9,4,27,6,ink);
    for(const s of [-1,1]){
      b(-30,s*14,12,5,5,5,0xff4c20);
      b(-35,s*8,15,6,4,4,steel);b(-38,s*8,16,2,3,2,ink);
      b(0,s*15,11,34,4,8,red);b(-3,s*17,12,24,1,2,bright);
      b(-5,s*17,15,6,1,4,white);b(0,s*15,19,32,4,2,bright);
      b(1,s*17,7,31,3,2,steel);
      for(const end of [-1,1]){
        b(end*24,s*17,21,21,7,2,wine);
        b(end*24,s*18,23,17,8,2,red);
        b(end*24,s*17,25,13,6,1,bright);
      }
      b(35,s*10,13,4,8,7,ink);b(37,s*10,14,2,6,5,gold);b(38,s*10,16,1,5,3,white);
      this.rod(p(32,s*12,8),p(39,s*15,10),2,steel);
      // Open roll cage with swept uprights, mirrors and rear stays.
      this.rod(p(-30,s*12,20),p(-13,s*13,40),2,trim);
      this.rod(p(-14,s*14,19),p(-13,s*13,40),2,rubber);
      this.rod(p(-13,s*13,40),p(8,s*13,40),2,trim);
      this.rod(p(8,s*13,40),p(17,s*14,22),2,rubber);
      this.rod(p(14,s*14,27),p(14,s*18,27),1,trim);
      b(14,s*19,26,3,5,4,red);b(12,s*19,27,1,4,2,silver);
    }
    this.rod(p(-13,-13,40),p(-13,13,40),2,trim);
    this.rod(p(39,-15,10),p(39,15,10),2,steel);
    this.rod(p(17,-14,22),p(17,14,22),1,steel);
    this.rod(p(-34,-15,9),p(-34,15,9),2,rubber);
    this.wheels();
  }
  draw(batch:BuggyTiles,car:BuggyModel,over:boolean){
    const id='buggy',a=batch.atlas;
    const slot=a.add(id,size,size,ox,oy,()=>{});
    const front=a.add('buggy-front',size,size,ox,oy,()=>{});
    const key=[slot.u,slot.v,car.yaw,car.steer,car.driving,car.wheels[0].spin,car.heave,car.pitch,car.bank].join('/');
    if(this.last!==key||this.car!==car){
      this.car=car;this.last=key;this.c=cos(car.yaw);this.s=sin(car.yaw);
      this.pixels.fill(0);this.depth.fill(-Infinity);
      this.model();
      // One ink pixel around the silhouette, never across internal highlights.
      for(let k=size;k<size*(size-1);k++){
        if(this.pixels[k])continue;
        if(this.depth[k-1]>-Infinity||this.depth[k+1]>-Infinity||
          this.depth[k-size]>-Infinity||this.depth[k+size]>-Infinity)this.pixels[k]=paint(ink);
      }
      batch.update(slot,this.image);
      if(car.driving){
        this.splitCab();
        batch.update(front,this.foreground);
      }
    }
    batch.draw(slot,car.x,car.y,1,1,0,1,over);
    if(car.driving)batch.draw(front,car.x,car.y,1,1,0,1,true);
  }
}

export function tyreMarks(c:Ctx,car:Buggy){
  for(const p of car.tracks){
    if(onTrail(p.x,p.y)&&p.slip<.28)continue;
    c.globalAlpha=clamp(1-p.age/9)*(.28+p.slip*.32);
    c.save();c.translate(round(p.x),round(p.y));c.scale(1,DEPTH);c.rotate(p.yaw);
    if(onTrail(p.x,p.y))box(c,'#9e7246',-3,-4,6,8);
    else{box(c,'#986446',-3,-4,6,8);box(c,'#663c38',-1,-3,2,6)}
    c.restore();
  }
  c.globalAlpha=1;
  for(let i=-24;i<=24;i+=3)oval(c,'#65384026',car.x+cos(car.yaw)*i+4,car.y+sin(car.yaw)*DEPTH*i+4,22,14);
}
