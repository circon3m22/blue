// Adapt lab/buggy.ts, not the movement-stick locomotion. Dynamics work in
// unprojected chassis units; Korda's renderer applies DEPTH to the world.
import {abs,ACTOR,clamp,cos,hypot,max,mix,noise,sin,TAU} from '../lab/math';

type XY={x:number;y:number};
export type BuggyInput={dx:number;dy:number;stick?:boolean;gas?:boolean;reverse?:boolean;brake?:boolean;steerOnly?:boolean;keyboardThrottle?:number};
export type BuggyWheel={f:number;s:number;z:number;spin:number};
export type BuggyObstacle=XY&{r:number};
export const KORDA_BUGGY_ART_UNIT=(77/108)/ACTOR;
export type BuggyTyrePose=Pick<BuggyMotion,'yaw'|'wheels'>;
/** Rear tread centres in unprojected world units, matching BuggyArt.
 * The world camera applies depth compression once, after this calculation. */
export function rearBuggyContacts(b:BuggyTyrePose,x:number,y:number):XY[]{
 const c=cos(b.yaw)*KORDA_BUGGY_ART_UNIT,s=sin(b.yaw)*KORDA_BUGGY_ART_UNIT;
 return b.wheels.filter(q=>q.f<0).map(q=>({x:x+c*q.f-s*q.s,y:y+s*q.f+c*q.s}));
}
export type BuggyMotion=XY&{
 riding:boolean;angle:number;yaw:number;vx:number;vy:number;turn:number;steer:number;
 heave:number;pitch:number;bank:number;spring:number;pitchRate:number;bankRate:number;
 brake:boolean;throttle:number;speed:number;slip:number;reversing:boolean;impactCooldown:number;wheels:BuggyWheel[];
};
type Terrain={paved:boolean;wet:number};
type Move=(x:number,y:number,dx:number,dy:number)=>XY;
export type BuggyEnvironment={
 move:Move;terrain:(x:number,y:number)=>string|Terrain;
 speedScale?:number;impact?:(speed:number,x:number,y:number)=>void;
 obstacles?:(x:number,y:number)=>readonly BuggyObstacle[];
 // True only when the prop actually breaks; glancing contacts apply no damage.
 breakObstacle?:(obstacle:BuggyObstacle,power:number,dx:number)=>boolean;
};
const wrap=(angle:number)=>Math.atan2(sin(angle),cos(angle));
const wheel=(f:number,s:number):BuggyWheel=>({f,s,z:0,spin:0});
const material=(v:ReturnType<BuggyEnvironment['terrain']>):Terrain=>typeof v==='string'?
 {paved:v==='trail'||v==='stone'||v==='bridge',wet:v==='shallow'?.66:v==='water'?1:0}:v;

export function createKordaBuggy(p:XY,yaw=-Math.PI/2):BuggyMotion{
 return {x:p.x,y:p.y,riding:false,angle:yaw,yaw,vx:0,vy:0,turn:0,steer:0,heave:0,pitch:0,bank:0,spring:0,pitchRate:0,
  bankRate:0,brake:false,throttle:0,speed:0,slip:0,reversing:false,impactCooldown:0,
  wheels:[wheel(-24,-21),wheel(-24,21),wheel(24,-21),wheel(24,21)]};
}
export function resetKordaBuggy(b:BuggyMotion){
 b.vx=b.vy=b.turn=b.steer=b.heave=b.pitch=b.bank=b.spring=b.pitchRate=b.bankRate=b.throttle=b.speed=b.slip=b.impactCooldown=0;
 b.brake=b.reversing=false;for(const q of b.wheels)q.z=0;
}
// The parked chassis can be solid to the pedestrian without inventing physics
// for campaign fixtures. Distances are world, not projected canvas pixels.
export function buggyContact(b:BuggyMotion,x:number,y:number){
 const c=cos(b.yaw),s=sin(b.yaw),u=x-b.x,v=y-b.y,axis=clamp(c*u+s*v,-20,20);
 const dx=u-c*axis,dy=v-s*axis,d=hypot(dx,dy);
 return {d,nx:d?dx/d:-s,ny:d?dy/d:c};
}
export function buggyExitPoint(b:BuggyMotion,move:Move,stand:(x:number,y:number)=>boolean){
 for(const off of [1.57,-1.57,2.1,-2.1,1,-1,0,Math.PI]){
  const angle=b.yaw+off,dist=abs(cos(off))>.7?52:39,dx=cos(angle)*dist,dy=sin(angle)*dist;
  const x=b.x+dx,y=b.y+dy;if(!stand(x,y))continue;
  const target=move(b.x,b.y,dx,dy);
  if(hypot(target.x-x,target.y-y)<1)return {...target,angle};
 }
 return null;
}
function advance(b:BuggyMotion,k:BuggyInput,dt:number,env:BuggyEnvironment){
 const touchSteering=!!(k.stick||k.steerOnly),conflict=!!(k.gas&&k.reverse);
 const steering=clamp(k.dx,-1,1);
 b.brake=!!k.brake||conflict;
 b.reversing=!!k.reverse&&!b.brake;
 // The stick never supplies throttle, even alongside W/S on a hybrid device.
 // A dedicated touch pedal wins over the keyboard; both pedals still brake.
 const keyboard=clamp(k.keyboardThrottle??(touchSteering?0:-k.dy),-1,1);
 const gas=b.brake?0:b.reversing?-.78:k.gas?1:keyboard;
 b.steer=mix(b.steer,steering*.62,dt*11);
 const {paved,wet}=material(env.terrain(b.x,b.y));
 const c=cos(b.yaw),s=sin(b.yaw);
 const velocity=c*b.vx+s*b.vy,slip=-s*b.vx+c*b.vy;
 b.throttle=b.brake?0:abs(gas);b.slip=abs(slip);
 const power=gas*(gas*velocity<0?415:gas<0?178:paved?445:322);
 const resistance=b.brake?7:abs(gas)<.05?2.45:.66;
 const ax=(b.brake?0:power)-velocity*(resistance+wet*3+.0038*abs(velocity));
 const forward=velocity+ax*dt,lateral=slip*Math.exp(-dt*(b.brake?8:paved?12:8.4-3*wet));
 b.turn=mix(b.turn,clamp(forward*Math.tan(b.steer)/48,-2.8,2.8),dt*8);
 b.yaw=b.angle=wrap(b.yaw+b.turn*dt);
 b.vx=forward*c-lateral*s;b.vy=forward*s+lateral*c;
 const factor=clamp(env.speedScale??1,0,1.3);
 const dx=b.vx*dt*factor,dy=b.vy*dt*factor;
 const safeMove=(x:number,y:number,dx:number,dy:number)=>{
  const p=env.move(x,y,dx,dy);return Number.isFinite(p.x)&&Number.isFinite(p.y)?p:{x,y};
 };
 const oldX=b.x,oldY=b.y,next=safeMove(oldX,oldY,dx,dy);
 b.x=next.x;b.y=next.y;b.impactCooldown=max(0,b.impactCooldown-dt);
 const hit=(nx:number,ny:number)=>{
  const speed=max(0,b.vx*nx+b.vy*ny);
  b.vx-=nx*speed*1.24;b.vy-=ny*speed*1.24;
  if(speed>35&&!b.impactCooldown){b.impactCooldown=.22;b.spring+=speed*.36;env.impact?.(speed,b.x,b.y);}
 };
 // The authored terrain/route permissions always win. Use the rejected part
 // of the attempted motion as the local normal, retaining the sliding tangent.
 const blockedX=dx-(next.x-oldX),blockedY=dy-(next.y-oldY),blocked=hypot(blockedX,blockedY);
 if(blocked>.002)hit(blockedX/blocked,blockedY/blocked);
 for(const o of env.obstacles?.(b.x,b.y)??[]){
  if(!(o.r>0)||hypot(b.x-o.x,b.y-o.y)>o.r+46)continue;
  const {d,nx,ny}=buggyContact(b,o.x,o.y),overlap=o.r+19-d;
  if(overlap<=0)continue;
  const closing=b.vx*nx+b.vy*ny;
  if(closing>38&&env.breakObstacle?.(o,clamp(Math.round(closing*closing/(1840*max(.5,o.r/9))),1,12),abs(nx)>.15?nx:b.vx||1)){
   b.spring+=closing*.24;b.turn-=.3*(c*ny-s*nx);b.vx*=.63;b.vy*=.63;continue;
  }
  const p=safeMove(b.x,b.y,-nx*overlap,-ny*overlap);b.x=p.x;b.y=p.y;hit(nx,ny);
 }
 b.speed=hypot(b.vx,b.vy);
 if(!b.throttle&&b.speed<.085)b.vx=b.vy=b.speed=0;
 let h=0,pitch=0,roll=0;
 for(const q of b.wheels){
  const x=b.x+c*q.f-s*q.s,y=b.y+s*q.f+c*q.s;
  q.spin=(q.spin+dt*(forward-b.turn*q.s)/11)%TAU;
  const bump=3*(noise(x*.047,y*.056)-.5)+1.2*(noise(x*.13,y*.16)-.5);
  q.z=bump*(paved?.16:1);h+=q.z*.25;pitch+=q.z*.25/q.f;roll+=q.z*.25/q.s;
 }
 b.spring+=((h-b.heave)*177-b.spring*17)*dt;
 b.pitchRate+=((pitch+clamp(ax*.00014,-.095,.06)-b.pitch)*132-b.pitchRate*14)*dt;
 b.bankRate+=((roll+clamp(velocity*b.turn*.00028,-.11,.11)-b.bank)*142-b.bankRate*15)*dt;
 b.heave+=b.spring*dt;b.pitch+=b.pitchRate*dt;b.bank+=b.bankRate*dt;
}
export function stepKordaBuggy(b:BuggyMotion,k:BuggyInput,dt:number,env:BuggyEnvironment){
 if(!b.riding||!Number.isFinite(dt)||dt<=0)return;
 dt=Math.min(.1,dt);
 // Retain the prototype's stable 120 Hz integration under a slow host frame.
 const n=Math.max(1,Math.ceil(dt*120-1e-8)),h=dt/n;
 for(let i=0;i<n;i++)advance(b,k,h,env);
}
