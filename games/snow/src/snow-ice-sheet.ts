import {riverEdge,riverFarBank} from './snow-ski-course';
import {clamp,ease} from './snow-route';
import {snowRandom} from './snow-random';

export type IcePoint={x:number;y:number};
export type IceEventKind='stress'|'break'|'sink'|'impact'|'chip';
type IceEvent=(point:IcePoint,power:number,kind:IceEventKind,angle:number,span:number)=>void;
type WaterMotion={height:number;tiltX:number;tiltY:number;vx:number;vy:number};
type Swell=IcePoint & {front:number;width:number;height:number;duration:number;vx:number;vy:number;at:number;reach:number};
type Bounds={left:number;right:number;top:number;bottom:number};
type Contact={nx:number;ny:number;depth:number};
type IceVertex=IcePoint & {nx:number;ny:number};
type IceLoad=IcePoint & {piece:IcePiece};
export type IcePiece=IcePoint & Bounds & {
  id:number;homeX:number;homeY:number;shape:IceVertex[];homeShape:IcePoint[];edge:IcePoint[];origin:IcePoint[];
  mesh:IceVertex[];neighbors:number[];radius:number;inverseMass:number;inverseInertia:number;strength:number;
  vx:number;vy:number;spin:number;angle:number;bob:number;vertical:number;tiltX:number;tiltY:number;
  warnAt:number;releaseAt:number;crackTip:number;warned:boolean;fixed:boolean;free:boolean;chip:boolean;
  strain:number;sinkAt:number;submerged:number;worn:number;lastChip:number;query:number;elapsed:number;
};
const GRID=172,BIN=182,WIDTH=1020,MAX_CHIPS=40,SPLIT_EPSILON=.0001;
const SINK_DURATION=1.28;
export const ICE_WATERLINE=.67;
export const riverCurrent=(time:number,x:number,y:number)=>23+16*Math.sin(Math.PI*clamp((y-riverEdge(x))/3200,0,1))
  +7*Math.sin(y*.013-time*.64)+3*Math.cos(x*.023-time*.96);
export const riverCrossCurrent=(time:number,x:number,y:number)=>8*Math.sin(x*.018-y*.015-time*.52)+4*Math.cos(x*.009+y*.021+time*.61);
const dot=(p:IcePoint,x:number,y:number)=>p.x*x+p.y*y;
export const iceHeight=(piece:IcePiece,x:number,y:number)=>piece.bob+(x-piece.x)*piece.tiltX+(y-piece.y)*piece.tiltY;

function clip(poly:IcePoint[],nx:number,ny:number,line:number){
  const out:IcePoint[]=[];
  let a=poly[poly.length-1],prev=dot(a,nx,ny)-line;
  for(const b of poly){
    const value=dot(b,nx,ny)-line;
    if((prev<=0)!==(value<=0)){
      const t=prev/(prev-value);
      out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});
    }
    if(value<=0)out.push(b);
    a=b;prev=value;
  }
  return out;
}
function area(poly:IcePoint[]){
  let sum=0;
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    sum+=a.x*b.y-b.x*a.y;
  }
  return Math.abs(sum)*.5;
}
function massProperties(piece:IcePiece){
  let sum=0,moment=0,radius=0;
  const {shape}=piece;
  for(let i=0;i<shape.length;i++){
    const a=shape[i],b=shape[(i+1)%shape.length],cross=a.x*b.y-b.x*a.y;
    const length=dot(a,a.x,a.y);
    sum+=cross;radius=Math.max(radius,length);
    moment+=cross*(length+dot(a,b.x,b.y)+dot(b,b.x,b.y));
  }
  const mass=Math.max(.075,Math.abs(sum)/31600)*(.75+.46*piece.strength);
  piece.inverseMass=1/mass;
  piece.inverseInertia=piece.inverseMass/Math.max(28,Math.abs(moment/(6*sum)));
  piece.radius=Math.sqrt(radius);
}
function mean(poly:IcePoint[]){
  let x=0,y=0;
  for(const p of poly){x+=p.x;y+=p.y;}
  return {x:x/poly.length,y:y/poly.length};
}
function roughBorder(poly:IcePoint[],x:number,y:number){
  const edge:IcePoint[]=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],dx=b.x-a.x,dy=b.y-a.y;
    edge.push(a);
    const length=Math.hypot(dx,dy),count=Math.round(length/17);
    const forward=dx>0||(Math.abs(dx)<.001&&dy>0);
    const first=forward?a:b,last=forward?b:a;
    const seed=Math.imul(Math.round((first.x+x)*8),1597334677)^Math.imul(Math.round((first.y+y)*8),3812015801);
    const bend=(Math.imul(Math.round((last.x+x)*8)+seed,2246822519)>>>0)/4294967296-.5;
    for(let n=1;n<count;n++){
      const index=forward?n:count-n;
      const hash=(Math.imul(index+seed,2246822519)>>>0)/4294967296;
      const off=((hash-.5)*6+Math.sin(index/count*Math.PI)*bend*12)*(forward?1:-1),t=n/count;
      edge.push({x:a.x+dx*t-dy/length*off,y:a.y+dy*t+dx/length*off});
    }
  }
  return edge;
}

function withNormals(shape:IcePoint[]):IceVertex[]{
  return shape.map((p,i)=>{
    const q=shape[(i+1)%shape.length],u=q.y-p.y,v=p.x-q.x,length=Math.hypot(u,v);
    return {...p,nx:length>.001?u/length:0,ny:length>.001?v/length:0};
  });
}
function makePiece(id:number,x:number,y:number,shape:IcePoint[],fixed=false):IcePiece{
  const edge=roughBorder(shape,x,y);
  const strength=.65+.23*Math.sin(x*.009+y*.012)+.25*Math.sin(x*.034-y*.027);
  const piece:IcePiece={id,x,y,homeX:x,homeY:y,shape:withNormals(shape),homeShape:shape,edge,origin:edge,mesh:[],
    neighbors:[],radius:0,inverseMass:0,inverseInertia:0,strength,left:0,right:0,top:0,bottom:0,
    vx:0,vy:0,angle:0,spin:0,bob:0,vertical:0,tiltX:0,tiltY:0,warnAt:Infinity,releaseAt:Infinity,crackTip:0,
    warned:false,fixed,free:false,chip:false,strain:0,sinkAt:Infinity,submerged:0,worn:0,lastChip:-Infinity,query:0,elapsed:0};
  massProperties(piece);
  mesh(piece);
  return piece;
}
function mesh(piece:IcePiece){
  const c=Math.cos(piece.angle),s=Math.sin(piece.angle);
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(let i=0;i<piece.shape.length;i++){
    const p=piece.shape[i];
    const m=piece.mesh[i]??(piece.mesh[i]={x:0,y:0,nx:0,ny:0});
    m.x=piece.x+p.x*c-p.y*s;m.y=piece.y+p.x*s+p.y*c;
    m.nx=p.nx*c-p.ny*s;m.ny=p.nx*s+p.ny*c;
    left=Math.min(left,m.x);right=Math.max(right,m.x);top=Math.min(top,m.y);bottom=Math.max(bottom,m.y);
  }
  piece.mesh.length=piece.shape.length;
  piece.left=left;piece.right=right;piece.top=top;piece.bottom=bottom;
}
function onPolygon(poly:IcePoint[],x:number,y:number,margin:number){
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    const dx=b.x-a.x,dy=b.y-a.y;
    if(dx*(y-a.y)-dy*(x-a.x)<-(margin?margin*Math.hypot(dx,dy):0)-SPLIT_EPSILON)return false;
  }
  return true;
}
export function onIcePiece(piece:IcePiece,x:number,y:number,margin=0){
  return x>=piece.left-margin&&x<=piece.right+margin&&y>=piece.top-margin&&y<=piece.bottom+margin
    &&onPolygon(piece.mesh,x,y,margin);
}

function axisOverlap(one:IcePiece,two:IcePiece,nx:number,ny:number){
  let a0=Infinity,a1=-Infinity,b0=Infinity,b1=-Infinity;
  for(const p of one.mesh){const d=dot(p,nx,ny);a0=Math.min(a0,d);a1=Math.max(a1,d);}
  for(const p of two.mesh){const d=dot(p,nx,ny);b0=Math.min(b0,d);b1=Math.max(b1,d);}
  const positive=a1-b0,negative=b1-a0;
  if(positive<=.06||negative<=.06)return 0;
  return positive<negative?positive:-negative;
}
function overlap(a:IcePiece,b:IcePiece,result:Contact){
  if(a.right<b.left||b.right<a.left||a.bottom<b.top||b.bottom<a.top)return false;
  let depth=Infinity,nx=0,ny=0;
  for(let i=0;i<a.mesh.length+b.mesh.length;i++){
    const p=i<a.mesh.length?a.mesh[i]:b.mesh[i-a.mesh.length];
    if(!p.nx&&!p.ny)continue;
    const overlap=axisOverlap(a,b,p.nx,p.ny);
    if(!overlap)return false;
    if(Math.abs(overlap)<depth){
      depth=Math.abs(overlap);
      const sign=Math.sign(overlap);nx=p.nx*sign;ny=p.ny*sign;
    }
  }
  result.depth=depth;result.nx=nx;result.ny=ny;
  return true;
}

function contactOffset(piece:IcePiece,nx:number,ny:number){
  let face=-Infinity;
  for(const v of piece.mesh)face=Math.max(face,dot(v,nx,ny));
  let arm=0,count=0;
  for(const v of piece.mesh){
    if(face-dot(v,nx,ny)>3)continue;
    arm+=(v.x-piece.x)*ny-(v.y-piece.y)*nx;count++;
  }
  return arm/count;
}

export class SnowIceSheet{
  readonly pieces:IcePiece[]=[];
  readonly moving:IcePiece[]=[];
  readonly swells:Swell[]=[];
  private readonly originBins=new Map<number,IcePiece[]>();
  private readonly bins=new Map<number,Set<IcePiece>>();
  private readonly pending=new Set<IcePiece>();
  private readonly nearby:IcePiece[]=[];
  private readonly touch:Contact={depth:0,nx:0,ny:0};
  private readonly contact:Contact={depth:0,nx:0,ny:0};
  private readonly swellMotion:WaterMotion={height:0,tiltX:0,tiltY:0,vx:0,vy:0};
  private query=0;
  private nextId=0;
  private clipped=0;
  private nextSound=0;
  private nextStress=0;
  private nextImpact=0;
  private nextSwell=0;
  private tick=0;
  private first:IcePiece|null=null;
  count=0;
  revision=0;
  readonly left:number;
  readonly right:number;
  readonly top:number;
  readonly bottom:number;

  constructor(readonly center:number,seed:number){
    const rand=snowRandom(seed);
    this.left=center-WIDTH;this.right=center+WIDTH;
    this.top=riverEdge(center)+345;this.bottom=riverFarBank(center)+120;
    const seeds:IcePoint[]=[];
    for(let y=this.top+72,row=0;y<this.bottom;y+=GRID,row++)for(let x=this.left+62;x<this.right;x+=GRID){
      const skip=rand();
      if(skip<.09&&row>0&&x>this.left+200&&x<this.right-200)continue;
      const sx=clamp(x+(row%2?34:-14)+(rand()-.5)*116,this.left+12,this.right-12);
      const sy=clamp(y+(rand()-.5)*116,this.top+10,this.bottom-10);
      seeds.push({x:sx,y:sy});
      if(skip>.87&&sx+51<this.right-22&&sy+31<this.bottom-18)seeds.push({x:sx+32+rand()*43,y:sy+9+rand()*34});
    }
    const bounds=[{x:this.left,y:this.top},{x:this.right,y:this.top},{x:this.right,y:this.bottom},{x:this.left,y:this.bottom}];
    for(const a of seeds){
      let poly=bounds;
      for(const b of seeds){
        if(a===b||!poly.length)continue;
        const nx=b.x-a.x,ny=b.y-a.y;
        const bound=nx*(a.x+b.x)*.5+ny*(a.y+b.y)*.5;
        if(poly.some(p=>dot(p,nx,ny)>bound))poly=clip(poly,nx,ny,bound);
      }
      if(poly.length<3)continue;
      const {x,y}=mean(poly);
      const fixed=y<riverEdge(x)+444+48*Math.sin(x*.018)||y>riverFarBank(x)+35||Math.abs(x-center)>WIDTH-64;
      const piece=makePiece(this.nextId++,x,y,poly.map(p=>({x:p.x-x,y:p.y-y})),fixed);
      this.pieces.push(piece);
      this.index(piece,this.bounds(piece),true);
      for(let j=Math.floor(piece.top/BIN);j<=Math.floor(piece.bottom/BIN);j++)for(let i=Math.floor(piece.left/BIN);i<=Math.floor(piece.right/BIN);i++){
        const key=j*256+i;
        const bin=this.originBins.get(key);
        if(bin)bin.push(piece);else this.originBins.set(key,[piece]);
      }
    }
    // Tessellation edges have the same endpoints on both adjacent plates.
    const shared=new Map<string,IcePiece>();
    const pointKey=(p:IcePoint)=>Math.round(p.x*16)+':'+Math.round(p.y*16);
    for(const piece of this.pieces){
      for(let i=0;i<piece.mesh.length;i++){
        const a=pointKey(piece.mesh[i]),b=pointKey(piece.mesh[(i+1)%piece.mesh.length]);
        const key=a<b?a+'/'+b:b+'/'+a;
        const other=shared.get(key);
        if(other&&other!==piece){piece.neighbors.push(other.id);other.neighbors.push(piece.id);}
        else shared.set(key,piece);
      }
    }
  }

  private index(piece:IcePiece,bounds:Bounds,add:boolean){
    for(let j=bounds.top;j<=bounds.bottom;j++)for(let i=bounds.left;i<=bounds.right;i++){
      const key=j*256+i;
      const bin=this.bins.get(key);
      if(!add){bin?.delete(piece);continue;}
      if(bin)bin.add(piece);else this.bins.set(key,new Set([piece]));
    }
  }
  private reindex(piece:IcePiece,previous:Bounds){
    const bounds=this.bounds(piece);
    if(previous.left===bounds.left&&previous.right===bounds.right&&previous.top===bounds.top&&previous.bottom===bounds.bottom)return;
    this.index(piece,previous,false);this.index(piece,bounds,true);
  }

  originalAt(x:number,y:number){
    const bin=this.originBins.get(Math.floor(y/BIN)*256+Math.floor(x/BIN));
    if(!bin)return undefined;
    return bin.find(piece=>{
      const u=x-piece.homeX,v=y-piece.homeY;
      return onPolygon(piece.homeShape,u,v,0);
    });
  }
  supportAt(x:number,y:number){
    const bin=this.bins.get(Math.floor(y/BIN)*256+Math.floor(x/BIN));
    if(!bin)return undefined;
    for(const piece of bin)if(piece.free&&!piece.chip&&piece.submerged<ICE_WATERLINE&&onIcePiece(piece,x,y))return piece;
    return undefined;
  }
  *piecesNear(x:number,y:number,margin:number){
    const mark=++this.query;
    for(let row=Math.floor((y-margin)/BIN);row<=Math.floor((y+margin)/BIN);row++){
      for(let col=Math.floor((x-margin)/BIN);col<=Math.floor((x+margin)/BIN);col++){
        const bin=this.bins.get(row*256+col);
        if(!bin)continue;
        for(const piece of bin){
          if(piece.query===mark)continue;
          piece.query=mark;yield piece;
        }
      }
    }
  }
  start(x:number,y:number,time:number){
    let origin=this.originalAt(x,y);
    if(!origin||origin.fixed){
      origin=this.pieces.reduce<IcePiece|undefined>((best,piece)=>piece.fixed?best:
        !best||Math.hypot(piece.x-x,piece.y-y)<Math.hypot(best.x-x,best.y-y)?piece:best,undefined);
    }
    if(origin){this.first=origin;this.warn(origin,time,time+.57,x,y);}
  }
  private warn(piece:IcePiece,from:number,release:number,x=piece.homeX,y=piece.homeY){
    if(piece.fixed||piece.free||release>=piece.releaseAt)return;
    if(piece.warnAt>from){
      let closest=Infinity;
      for(let i=0;i<piece.origin.length;i++){
        const point=piece.origin[i];
        const offset=Math.hypot(piece.homeX+point.x-x,piece.homeY+point.y-y);
        if(offset<closest){closest=offset;piece.crackTip=i;}
      }
    }
    piece.warnAt=Math.min(piece.warnAt,from);
    piece.releaseAt=release;
    this.pending.add(piece);
  }
  loadAt(x:number,y:number,time:number,force:number){
    const piece=this.originalAt(x,y);
    if(!piece||piece.fixed||piece.free||piece.warnAt===Infinity||time<piece.warnAt)return;
    piece.strain+=force;
    const delay=.24+piece.strength*.22;
    if(piece.strain>piece.strength)this.warn(piece,time,time+delay);
  }
  loadFloe(piece:IcePiece,x:number,y:number,force:number,time:number){
    const offset=Math.min(1,Math.hypot(x-piece.x,y-piece.y)/piece.radius);
    piece.vertical-=force*(18+22*offset)*Math.min(1,piece.inverseMass);
    if(piece.sinkAt>time&&piece.strength<.67&&piece.inverseMass>1.3){
      piece.worn+=force*(3.5+offset*9);
      if(piece.worn>32)piece.sinkAt=time+.17;
    }
  }
  private edgeEvent(piece:IcePiece,kind:IceEventKind,power:number,emit:IceEvent){
    const {origin,crackTip,homeX,homeY}=piece;
    const a=origin[crackTip],b=origin[(crackTip+2)%origin.length];
    emit({x:homeX+(a.x+b.x)*.44,y:homeY+(a.y+b.y)*.44},power,kind,
      Math.atan2(b.y-a.y,b.x-a.x),clamp(piece.radius*.97,26,125));
  }
  private release(piece:IcePiece,time:number,emit:IceEvent){
    piece.free=true;
    piece.vx=riverCurrent(time,piece.x,piece.y)*.34;
    piece.vy=riverCrossCurrent(time,piece.x,piece.y)*.5;
    piece.spin=piece.vy*.012;
    const channel=this.center+75+222*Math.sin((piece.y-this.top)*.0054);
    const scour=1-ease(108,410,Math.abs(piece.x-channel));
    const shelf=piece.x>this.center+610? .13 : 0;
    const thin=piece.strength<.50+scour*.20+shelf||piece.strength<.67&&piece.inverseMass>1.3;
    if(piece===this.first||thin)piece.sinkAt=time+(piece===this.first ? .22 : .64+piece.strength*1.4);
    this.moving.push(piece);this.count++;this.revision++;
    for(const id of piece.neighbors){
      const other=this.pieces[id];
      const distance=Math.hypot(other.homeX-piece.homeX,other.homeY-piece.homeY);
      const y=other.homeY-piece.homeY;
      other.strain+=.34+(y>0?.16:0)+piece.strain*.055;
      const split=other.strain>=other.strength||other.strength<.88||y>80&&Math.abs(other.homeX-this.center)<340;
      if(!split)continue;
      const warning=.06+distance*.00048;
      const delay=warning+.27+distance*.00119+other.strength*.36;
      this.warn(other,time+warning,time+delay,piece.homeX,piece.homeY);
    }
    if(this.count===1||time>=this.nextSound){
      this.edgeEvent(piece,'break',this.count===1?1:.24+Math.min(.64,.22/piece.inverseMass),emit);
      this.nextSound=time+.25;
    }
  }

  pushWater(point:IcePoint,time:number,power:number,span=16){
    const width=13+clamp(span*.26,0,26),duration=1.18+clamp(power,0,1.3)*.74;
    this.swells.push({...point,at:time,front:span*.40,width,height:power*5.1,duration,
      vx:riverCurrent(time,point.x,point.y)*.62,vy:riverCrossCurrent(time,point.x,point.y)*.64,
      reach:span*.40+width+1});
    if(this.swells.length>7)this.swells.shift();
  }

  waterMotion(x:number,y:number,time:number,out:WaterMotion){
    out.height=out.tiltX=out.tiltY=out.vx=out.vy=0;
    for(const wave of this.swells){
      const {at,duration,width,vx,vy,front}=wave;
      const age=time-at;
      if(age<=0||age>=duration)continue;
      const u=x-wave.x-vx*age,v=y-wave.y-vy*age;
      if(Math.abs(u)>wave.reach||Math.abs(v)>wave.reach)continue;
      const d=Math.hypot(u,v),r=front+age*132;
      const offset=(d-r)/width;
      if(Math.abs(offset)>=1||d<1)continue;
      const envelope=(1-offset*offset)**2,fade=(1-age/duration)**1.37;
      const power=wave.height*fade;
      const crest=Math.cos(offset*3.1),trough=Math.sin(offset*3.1);
      const grade=power*(-3.1*trough*envelope-4*offset*(1-offset*offset)*crest)/width;
      out.height+=power*envelope*crest;
      out.tiltX+=u/d*grade;out.tiltY+=v/d*grade;
      out.vx+=u/d*power*envelope*crest*4.8;out.vy+=v/d*power*envelope*crest*4.8;
    }
    return out;
  }

  step(dt:number,time:number,load:IceLoad|null,emit:IceEvent,focus?:IcePoint){
    for(let i=this.swells.length-1;i>=0;i--){
      const wave=this.swells[i],age=time-wave.at;
      if(age>=wave.duration)this.swells.splice(i,1);
      else wave.reach=wave.front+age*132+wave.width+1;
    }
    for(const piece of this.pending){
      if(!piece.warned&&time>=piece.warnAt){
        piece.warned=true;
        if(piece!==this.first&&time>=this.nextStress
          &&(!focus||Math.abs(piece.homeY-focus.y)<550&&Math.abs(piece.homeX-focus.x)<580)){
          this.edgeEvent(piece,'stress',clamp(piece.strain*.48,.18,.84),emit);
          this.nextStress=time+.16;
        }
      }
      if(time<piece.releaseAt)continue;
      this.pending.delete(piece);
      this.release(piece,time,emit);
    }
    this.tick++;
    let active=0;
    for(let i=0;i<this.moving.length;i++){
      const piece=this.moving[i];
      if(piece.submerged>=1){if(piece.chip)this.clipped--;continue;}
      this.moving[active++]=piece;
      piece.elapsed+=dt;
      const distance=focus?Math.max(Math.abs(piece.y-focus.y),Math.abs(piece.x-focus.x)*1.12):0;
      const cadence=distance>1030?5:distance>605?2:1;
      if((this.tick+piece.id)%cadence!==0)continue;
      const interval=piece.elapsed;
      piece.elapsed=0;
      const east=1-.89*ease(this.center+390,this.right-62,piece.x);
      const swell=distance<820&&this.swells.length?this.waterMotion(piece.x,piece.y,time,this.swellMotion):null;
      const current=riverCurrent(time,piece.x,piece.y)*east+clamp(swell?.vx??0,-25,25);
      const side=riverCrossCurrent(time,piece.x,piece.y)+clamp(swell?.vy??0,-25,25);
      piece.vx+=(current-piece.vx)*(1-Math.exp(-interval*(piece.chip?1.9:.8)));
      piece.vy+=(side-piece.vy)*(1-Math.exp(-interval*1.04));
      piece.spin+=(side*.006-piece.spin)*(1-Math.exp(-interval*1.38));
      this.buoyancy(piece,interval,time,load?.piece===piece?load:null,emit,swell,
        !focus||Math.abs(piece.x-focus.x)<650&&Math.abs(piece.y-focus.y)<690);
      if(piece.submerged>=ICE_WATERLINE){
        piece.x+=piece.vx*interval;piece.y+=piece.vy*interval;
        piece.angle+=piece.spin*interval;mesh(piece);
      }else this.advance(piece,interval,time,emit);
    }
    this.moving.length=active;
  }

  private buoyancy(piece:IcePiece,dt:number,time:number,load:IceLoad|null,emit:IceEvent,swell:WaterMotion|null,near:boolean){
    const before=piece.submerged;
    piece.submerged=time>piece.sinkAt?ease(piece.sinkAt,piece.sinkAt+SINK_DURATION,time):0;
    if(before<ICE_WATERLINE&&piece.submerged>=ICE_WATERLINE){
      this.index(piece,this.bounds(piece),false);
      if(!piece.chip&&near&&time>=this.nextSwell){
        const power=piece===this.first?1.22:clamp(.24+1/(piece.inverseMass*4),.28,.94);
        const span=clamp(piece.radius*.82,23,126);
        this.pushWater({x:piece.x,y:piece.y},time,power,span);
        emit(piece,power,'sink',piece.angle+Math.PI*.48,span);
        this.nextSwell=time+.31;
      }
    }
    const weight=Math.min(1.6,piece.inverseMass);
    const wave=1.8*Math.sin(piece.x*.013+piece.y*.021-time*2.7)+.62*Math.sin(piece.y*.048+time*3.6);
    const level=wave+(swell?.height??0)*.91-(load?3.8*weight:0)-piece.submerged*26;
    piece.vertical+=(level-piece.bob)*dt*33;
    piece.vertical*=Math.exp(-dt*5.4);
    piece.bob+=piece.vertical*dt;
    const rotate=1-Math.exp(-dt*5);
    const down=piece.submerged*.064*Math.sin(piece.id*4.12);
    const x=load?-clamp((load.x-piece.x)/piece.radius,-1,1)*.059*weight:0;
    const y=load?-clamp((load.y-piece.y)/piece.radius,-1,1)*.059*weight:0;
    piece.tiltX+=(x+down+clamp(swell?.tiltX??0,-.077,.077)+.018*Math.cos(time*2.7-piece.y*.021)-piece.tiltX)*rotate;
    piece.tiltY+=(y+clamp(swell?.tiltY??0,-.077,.077)+.027*Math.sin(time*2.1-piece.x*.017)+down-piece.tiltY)*rotate;
  }

  private neighbors(piece:IcePiece){
    const targets=this.nearby;
    targets.length=0;
    const mark=++this.query;
    for(let j=Math.floor((piece.top-5)/BIN);j<=Math.floor((piece.bottom+5)/BIN);j++){
      for(let i=Math.floor((piece.left-5)/BIN);i<=Math.floor((piece.right+5)/BIN);i++){
        const bin=this.bins.get(j*256+i);
        if(!bin)continue;
        for(const other of bin){
          if(other===piece||other.query===mark)continue;
          other.query=mark;targets.push(other);
        }
      }
    }
    return targets;
  }

  private advance(piece:IcePiece,dt:number,time:number,emit:IceEvent){
    const x=piece.x,y=piece.y,angle=piece.angle,dx=piece.vx*dt,dy=piece.vy*dt,turn=piece.spin*dt;
    if(Math.abs(dx)+Math.abs(dy)+Math.abs(turn)*piece.radius<.055)return;
    const previous=this.bounds(piece);
    piece.x=x+dx;piece.y=y+dy;piece.angle=angle+turn;
    mesh(piece);
    const targets=this.neighbors(piece);
    let hit:IcePiece|undefined;
    this.contact.depth=0;
    for(const other of targets){
      if(overlap(piece,other,this.touch)&&this.touch.depth>this.contact.depth){
        hit=other;
        this.contact.depth=this.touch.depth;this.contact.nx=this.touch.nx;this.contact.ny=this.touch.ny;
      }
    }
    if(hit||this.outside(piece)){
      // Stop at the first contact on the short drift step. The previous pose is clear.
      let a=0,b=1;
      for(let i=0;i<3;i++){
        const t=(a+b)*.5;
        piece.x=x+dx*t;piece.y=y+dy*t;piece.angle=angle+turn*t;
        mesh(piece);
        if(this.outside(piece)||targets.some(other=>overlap(piece,other,this.touch)))b=t;
        else a=t;
      }
      piece.x=x+dx*a;piece.y=y+dy*a;piece.angle=angle+turn*a;
      mesh(piece);
      if(!hit){
        if(piece.left+dx<this.left||piece.right+dx>this.right)piece.vx*=-.17;
        if(piece.top+dy<this.top||piece.bottom+dy>this.bottom)piece.vy*=-.17;
        piece.spin*=.62;
      }
    }
    this.reindex(piece,previous);
    if(hit)this.collide(piece,hit,time,emit);
  }

  private bounds(piece:IcePiece){
    return {left:Math.floor(piece.left/BIN),right:Math.floor(piece.right/BIN),top:Math.floor(piece.top/BIN),bottom:Math.floor(piece.bottom/BIN)};
  }

  private outside(piece:IcePiece){
    return piece.left<this.left-.06||piece.right>this.right+.06||piece.top<this.top-.06||piece.bottom>this.bottom+.06;
  }

  private collide(a:IcePiece,b:IcePiece,time:number,emit:IceEvent){
    const {nx,ny}=this.contact;
    const wa=a.free?a.inverseMass:0,wb=b.free?b.inverseMass:0,total=wa+wb;
    const ra=contactOffset(a,nx,ny),rb=-contactOffset(b,-nx,-ny);
    const ia=a.free?a.inverseInertia:0,ib=b.free?b.inverseInertia:0;
    const closing=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny+a.spin*ra-b.spin*rb;
    if(closing<=.2)return;
    const impulse=closing*(closing>16?1.13:1)/(total+ia*ra*ra+ib*rb*rb);
    const shear=clamp(((a.vy-b.vy)*nx-(a.vx-b.vx)*ny)/total,-impulse*.24,impulse*.24);
    if(wa){
      a.vx-=(nx*impulse-ny*shear)*wa;a.vy-=(ny*impulse+nx*shear)*wa;
      a.spin=clamp(a.spin-ra*impulse*ia,-.47,.47);
    }
    if(wb){
      b.vx+=(nx*impulse-ny*shear)*wb;b.vy+=(ny*impulse+nx*shear)*wb;
      b.spin=clamp(b.spin+rb*impulse*ib,-.47,.47);
    }
    if(closing<11)return;
    if(!a.free&&a.strain>0)this.warn(a,time,time+.37+a.strength*.33,b.x,b.y);
    if(!b.free&&b.strain>0)this.warn(b,time,time+.37+b.strength*.33,a.x,a.y);
    const tile=wa&&!a.chip&&(!wb||b.chip||a.strength<b.strength)?a:wb&&!b.chip?b:null;
    if(!tile)return;
    tile.vertical-=Math.min(14,impulse*tile.inverseMass*.58);
    if(closing>17&&time>=this.nextImpact){
      const surface=tile===a?1:-1;
      let face=tile.mesh[0],distance=-Infinity;
      for(const point of tile.mesh){
        const projection=dot(point,nx,ny)*surface;
        if(projection>distance){distance=projection;face=point;}
      }
      const energy=clamp(closing*.016+impulse*.012,.30,.93);
      emit(face,energy,'impact',Math.atan2(ny,nx)+Math.PI*.5,clamp(tile.radius*.56,14,57));
      this.nextImpact=time+.13;
    }
    tile.worn+=closing*(1.24-tile.strength*.4);
    if(!tile.chip&&tile.worn>43&&tile.strength<.68&&tile.inverseMass>1.45)tile.sinkAt=Math.min(tile.sinkAt,time+.17);
    if(closing>24||tile.worn>45)this.chip(tile,tile===a?nx:-nx,tile===a?ny:-ny,time,emit);
  }

  private chip(piece:IcePiece,nx:number,ny:number,time:number,emit:IceEvent){
    if(this.clipped>=MAX_CHIPS||time-piece.lastChip<1.24||piece.radius<31)return;
    const c=Math.cos(piece.angle),s=Math.sin(piece.angle),u=nx*c+ny*s,v=ny*c-nx*s;
    const edge=Math.max(...piece.shape.map(p=>dot(p,u,v)));
    const line=edge-clamp(piece.radius*.27,12,23);
    const off=clip(piece.shape,-u,-v,-line),rest=clip(piece.shape,u,v,line);
    if(off.length<3||rest.length<3||area(off)<22||area(rest)<550)return;
    const shift=mean(off),ox=shift.x*c-shift.y*s,oy=shift.x*s+shift.y*c;
    const child=makePiece(this.nextId++,piece.x+ox,piece.y+oy,
      off.map(p=>({x:p.x-shift.x,y:p.y-shift.y})));
    child.homeX=piece.homeX+shift.x;child.homeY=piece.homeY+shift.y;
    child.angle=piece.angle;child.free=child.chip=true;
    child.vx=piece.vx-piece.spin*oy+nx*12;child.vy=piece.vy+piece.spin*ox+ny*12;child.spin=piece.spin+.34;
    child.bob=iceHeight(piece,child.x,child.y);child.vertical=piece.vertical*.7;
    child.sinkAt=time+2.7+Math.min(4,area(off)*.009);
    mesh(child);
    const previous=this.bounds(piece);
    piece.shape=withNormals(rest);piece.edge=roughBorder(rest,piece.homeX,piece.homeY);
    massProperties(piece);
    piece.lastChip=time;piece.worn=0;mesh(piece);
    this.reindex(piece,previous);
    this.index(child,this.bounds(child),true);
    this.moving.push(child);this.clipped++;
    emit(child,clamp(.21+area(off)*.002,.24,.63),'chip',Math.atan2(ny,nx)+Math.PI*.5,child.radius);
  }
}
