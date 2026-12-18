import {abs,clamp,cos,DEPTH,floor,hypot,max,min,round,sin} from './math';
import {box,line,oval,type Ctx} from './ground';
import type {Atlas,Batch} from './batch';
import type {World} from './world';
import {shore,depth} from './tide';

// Rest, two alternating strides, threat, lunge and recoil. Each frame is
// drawn into the same atlas as the scenery, including the raised pincers.
export function crabArt(a:Pick<Atlas,'add'>){
  for(let blue=0;blue<2;blue++)for(let frame=0;frame<6;frame++){
    a.add('crab'+blue+frame,52,40,26,34,c=>{
      const ink='#40253c';
      const [edge,dark,tone,glow]=blue?['#42275e','#65429a','#9a69cf','#dbabf4']:['#771e36','#bc2b32','#f64a34','#ff9453'];
      const alert=frame===3,snap=frame===4,flinch=frame===5;
      const y=snap?-4:alert?-9:frame===1?-8:-7;
      for(const s of [-1,1]){
        for(let i=0;i<3;i++){
          const up=(frame===1||frame===2)&&(frame+i+(s>0?1:0))%2;
          const x=(14-i*2)*s,dy=2*i-(up?3:0);
          line(c,ink,7*s,y,x,-7+dy,3);line(c,ink,x,-7+dy,x+3*s,dy-3,2);
          line(c,tone,7*s,y,x,-7+dy,2);line(c,dark,x,-7+dy,x+3*s,dy-4);
          box(c,glow,x,-7+dy,2,1);
        }
        const cx=s*(alert?13:snap?18:15),cy=y-(alert?11:snap?0:4);
        line(c,ink,6*s,y,cx,cy,4);line(c,dark,6*s,y,cx,cy,2);
        oval(c,ink,cx,cy,6,5);oval(c,edge,cx,cy,5,4);oval(c,tone,cx,cy-1,5,3);
        box(c,glow,cx-3,cy-3,5,2);
        if(!snap&&!flinch){
          box(c,ink,cx-4,cy-8,3,6);box(c,tone,cx-3,cy-7,2,6);
          box(c,ink,cx+2,cy-7,3,5);box(c,tone,cx+2,cy-6,2,5);
          box(c,ink,cx-1,cy-4,3,2);
        }
      }
      oval(c,ink,0,y,11,7);oval(c,edge,0,y,10,6);
      oval(c,dark,0,y-1,10,5);oval(c,tone,0,y-2,9,4);
      box(c,glow,-7,y-5,11,2);box(c,'#ffe19b',-5,y-5,4);
      box(c,'#ffb56a',-6,y+3,13,2);
      for(const s of [-1,1]){
        const x=s*5;
        box(c,ink,x-3,y-10,7,9);box(c,'#fff5d5',x-2,y-9,5,7);
        box(c,ink,x-1,y-7,3,4);box(c,'#fff',x-1,y-7);
        if(alert||snap)line(c,ink,x-3*s,y-7,x+2*s,y-10,2);
        if(flinch)box(c,ink,x-3,y-6,7,4);
      }
      box(c,ink,-3,y,7,1);box(c,ink,-1,y-1,3,1);
      if(blue){box(c,'#ffce61',-2,y-9,5,3);box(c,'#fff49c',-1,y-10,3)}
    });
  }
}
type State='patrol'|'chase'|'warn'|'rush'|'rest'|'stun'|'gone';
export class Crab {
  x:number;y:number;hp:number;maxHp:number;
  state:State='patrol';left=0;phase=0;dx=0;dy=0;flash=0;
  vx=0;vy=0;pace=0;
  constructor(public home:number,public bank:number,public blue=false){
    this.x=home;this.y=bank;this.hp=this.maxHp=blue?4:2;
  }
  private enter(state:State,seconds=0){this.state=state;this.left=seconds}
  hit(w:World,power:number,dx:number,dy:number){
    if(!this.hp)return;
    this.hp=max(0,this.hp-power);
    this.flash=.22;
    this.vx=dx*95;this.vy=dy*95;
    w.emit('choppy',this.x,this.y,.51,this.hp?1.5:.84);
    w.burst(this.x,this.y,8,'sand',this.hp?5:21,45);
    if(!this.hp){
      this.enter('gone',22);
      w.burst(this.x,this.y,7,'star',10,64);
    }else this.enter('stun',.27);
  }
  step(w:World,dt:number){
    this.left-=dt;this.flash=max(0,this.flash-dt);
    const dx=w.x-this.x,dy=(w.y-this.y)/DEPTH,d=hypot(dx,dy)||.01;
    const nearHome=hypot(w.x-this.home,(w.y-this.bank)/DEPTH);
    if(this.state==='gone'){
      if(this.left<=0&&nearHome>166){this.x=this.home;this.y=this.bank;this.hp=this.maxHp;this.enter('patrol')}
      return;
    }
    const hidden=w.bursts.clouds.some(s=>s.blocks(this,w));
    const canChase=!w.buggy?.driving&&!hidden&&!w.swimming&&w.hp>0&&nearHome<152&&w.water<10;
    if(this.state==='warn'&&hidden)this.enter('patrol');
    this.phase+=dt;
    if(this.state==='warn'&&this.left<=0){
      this.enter('rush',.255);w.emit('swing',this.x,this.y,.34,1.27);
    }
    if(this.state==='rush'&&this.left<=0)this.enter('rest',1.18);
    if((this.state==='rest'||this.state==='stun')&&this.left<=0)this.enter('patrol');
    if(this.state==='patrol'&&canChase&&d<78)this.enter('chase');
    if(this.state==='chase'&&!canChase)this.enter('patrol');
    if(this.state==='chase'&&d<43){
      this.dx=dx/d;this.dy=dy/d;this.enter('warn',this.blue?.47:.63);
      w.emit('tool',this.x,this.y,.35,1.5);
    }
    let vx=0,vy=0;
    if(this.state==='patrol'){
      const tx=this.home+12*sin(this.phase*1.12+this.home),ty=this.bank+4*sin(this.phase*1.7);
      vx=clamp((tx-this.x)*3,-32,32);vy=clamp((ty-this.y)*3,-28,28);
    }else if(this.state==='chase'){
      const speed=this.blue?46:37;
      vx=speed*dx/d;vy=speed*dy/d;
    }else if(this.state==='rush'){
      vx=this.dx*193;vy=this.dy*193;
      if(!w.buggy?.driving&&d<19&&w.z<11&&!w.roll&&!w.invulnerable&&!w.swimming){
        w.hurt(this.dx,this.dy);this.enter('rest',1.18);
      }
    }
    const response=this.state==='stun'?9:this.state==='rush'?55:18;
    this.vx+=(vx-this.vx)*dt*response;this.vy+=(vy-this.vy)*dt*response;
    const oldX=this.x,oldY=this.y;
    this.x+=this.vx*dt;this.y+=this.vy*dt*DEPTH;
    // Slide around trunks, rocks, chairs and one another instead of stacking.
    const avoid=(x:number,y:number,r:number)=>{
      const ax=this.x-x,ay=(this.y-y)/DEPTH,l=hypot(ax,ay);
      if(l>=r||!l)return;
      this.x+=ax*(r/l-1);this.y+=ay*(r/l-1)*DEPTH;
    };
    for(const o of w.nearby(this.x,this.y,38))if(o.r&&abs(o.x-this.x)<36&&abs(o.y-this.y)<31)avoid(o.x,o.y,o.r+10);
    for(const c of w.chairs)if(!c.broken&&abs(c.x-this.x)<30)avoid(c.x,clamp(this.y,c.y-11,c.y+11),20);
    for(const c of w.crabs)if(c!==this&&c.hp&&abs(c.x-this.x)<24)avoid(c.x,c.y,22);
    if(w.buggy){
      const {d,nx,ny}=w.buggy.contact(this.x,this.y);
      if(d<29){this.x+=nx*(29-d);this.y+=ny*(29-d)*DEPTH}
    }
    if(!w.roll&&w.z<11)avoid(w.x,w.y,14);
    this.y=min(this.y,shore(this.x)+9);
    this.pace+=hypot(this.x-oldX,this.y-oldY);
    if(w.ticks%21===0&&depth(this.x,this.y,w.time)>1)w.ripples.impulse(this.x,this.y,.72);
  }
  draw(b:Batch,c:Ctx,over:boolean){
    const s=this.blue?1.12:.9;
    const frame=this.state==='warn'?3:this.state==='rush'?4:this.state==='stun'?5:
      abs(this.vx)+abs(this.vy)>3?1+floor(this.pace/4)%2:0;
    const y=this.y-(this.flash>0?sin(this.flash/.22*Math.PI)*6:0);
    b.draw(b.atlas.entries.get('crab'+Number(this.blue)+frame)!,this.x,y,s,this.flash>.15?.55:1,0,1,over);
    const x=round(this.x),top=round(y-32*s);
    if(this.state==='warn'){
      box(c,'#5e1c32',x-3,top-11,7,12);box(c,'#ffdd68',x-1,top-10,3,6);box(c,'#fff4cd',x-1,top-3,3,2);
    }else if(this.hp<this.maxHp){
      box(c,'#382539',x-10,top+2,21,5);box(c,'#ff6852',x-9,top+3,round(19*this.hp/this.maxHp),3);
    }
  }
}
export function beachCrabs(){
  return [89,-137,210,-296,426,-542,627,-708,801].map((x,i)=>new Crab(x,shore(x)-[15,30,18,24][i%4],i%3===1));
}
