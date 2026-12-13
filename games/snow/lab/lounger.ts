import {clamp,cos,DEPTH,hypot,max,mix,rng,sin} from './math';
import {depth} from './tide';
import type {World} from './world';

// Each plank is a rigid body with a pair of distance constraints to its
// neighbours. The slats can twist, the supports flex and the joints can fail.
export class Piece{
  vx=0;vy=0;vz=0;spin=0;angle=0;inertia:number;
  constructor(public x:number,public y:number,public z:number,public width:number,
    public height:number,public kind:'wood'|'canvas'|'leg'){
    this.inertia=12/(width**2+height**2);
  }
  end(x:number,y:number){
    return {x:x*cos(this.angle)-y*sin(this.angle),y:x*sin(this.angle)+y*cos(this.angle)};
  }
}
type Joint={a:Piece;b:Piece;ax:number;ay:number;bx:number;by:number;length:number;stress:number;broken:boolean};
export class Lounger{
  parts:Piece[]=[];joints:Joint[]=[];
  awake=false;broken=false;rest=0;
  constructor(public x:number,public y:number,public tint:number,public dir:number){
    const add=(dx:number,dy:number,z:number,width:number,h:number,kind:Piece['kind'])=>{
      const part=new Piece(x+dx,y+dy,z,width,h,kind);this.parts.push(part);return part;
    }
    const join=(a:Piece,b:Piece,ax:number,ay:number,bx:number,by:number)=>{
      this.joints.push({a,b,ax,ay,bx,by,length:hypot(a.x+ax-b.x-bx,a.y+ay-b.y-by,a.z-b.z),stress:0,broken:false});
    };
    const supports=[-1,1].map(s=>add(s*10,3,2,3,30,'leg'));
    const rails=[-1,1].map(s=>add(s*11,2,7,3,38,'wood'));
    for(let i=0;i<2;i++)for(const p of [-12,12])join(supports[i],rails[i],0,p,0,p);
    for(const dy of [-12,12])join(supports[0],supports[1],0,dy,0,dy);
    for(let i=0;i<9;i++){
      const board=add(0,18-i*5,8+max(0,i-5)*4,21,i<6?5:10,'canvas');
      for(const s of [-1,1])join(rails[s===1?1:0],board,0,clamp(16-i*5,-18,18),s*10,0);
      if(i)join(this.parts[this.parts.length-2],board,0,-2,0,2);
    }
  }
  hit(world:World,x:number,y:number,dx:number,dy:number,power:number){
    this.awake=true;this.rest=0;
    const random=rng(123+world.serial++);
    let closest=this.parts[0],best=Infinity;
    for(const p of this.parts){
      const d=hypot(x-p.x,(y-p.y)/DEPTH);
      if(d<best){best=d;closest=p}
      const force=power*(.23+1.25*clamp(1-d/34));
      p.vx+=(dx+random()*.5-.25)*force;
      p.vy+=(dy+random()*.5-.25)*force;
      p.vz+=(.16+random()*.55)*force;
      p.spin+=clamp(((p.x-x)*dy-(p.y-y)*dx)*force*p.inertia*.24,-12,12);
    }
    for(const j of this.joints)if(j.a===closest||j.b===closest)j.stress+=power/88;
    world.emit('choppy',x,y,.84);
    world.burst(x,y,10,'chip',7,52);
  }
  update(w:World,dt:number){
    if(!this.awake)return;
    const old=this.parts.map(p=>[p.x,p.y,p.z,p.angle]);
    for(const p of this.parts){
      const water=depth(p.x,p.y,w.time);
      const floating=water>2;
      if(floating){
        p.vy+=(-8+18*sin(w.time*1.6+p.x*.012)-p.vy*.8)*dt;
        p.vx*=.99;
      }
      p.vz+=(floating?(3+sin(w.time*3)-p.z)*95-p.vz*10:-267)*dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.angle+=p.spin*dt;
    }
    // Project positions first, then recover velocities (position based dynamics).
    for(let n=0;n<6;n++){
      for(const j of this.joints){
        if(j.broken)continue;
        const {a,b}=j,ra=a.end(j.ax,j.ay),rb=b.end(j.bx,j.by);
        let x=b.x+rb.x-a.x-ra.x,y=b.y+rb.y-a.y-ra.y,z=b.z-a.z;
        const d=hypot(x,y,z)||.001,err=d-j.length;
        if(!n)j.stress+=max(0,absError(err)-.36)*.38;
        if(j.stress>1.12){
          if(!this.broken){w.emit('tool',a.x,a.y,.66);w.burst(a.x,a.y,9,'chip',12,78);this.broken=true}
          j.broken=true;continue;
        }
        x/=d;y/=d;z/=d;
        const qa=ra.x*y-ra.y*x,qb=rb.x*y-rb.y*x;
        const f=err/(2+a.inertia*qa*qa+b.inertia*qb*qb+.12);
        a.x+=x*f;a.y+=y*f;a.z+=z*f;a.angle+=f*a.inertia*qa;
        b.x-=x*f;b.y-=y*f;b.z-=z*f;b.angle-=f*b.inertia*qb;
      }
      for(const p of this.parts)p.z=max(p.z,p.kind==='leg'?1.5:1);
    }
    let energy=0;
    this.parts.forEach((p,i)=>{
      const [x,y,z,phi]=old[i],friction=p.z<1.6?.81:.99;
      p.vx=(p.x-x)/dt*friction;p.vy=(p.y-y)/dt*friction;
      const vz=(p.z-z)/dt;
      p.vz=p.z<1.6&&p.vz<-18?-p.vz*.25:vz*.99;
      p.spin=(p.angle-phi)/dt*friction;
      energy+=Math.abs(p.vx)+Math.abs(p.vy)+Math.abs(p.vz);
    });
    this.x=this.parts.reduce((s,p)=>s+p.x,0)/this.parts.length;
    this.y=this.parts.reduce((s,p)=>s+p.y,0)/this.parts.length;
    this.rest=energy<20?this.rest+dt:0;
    if(this.rest>.38)this.awake=false;
  }
}
const absError=Math.abs;
