import {projectAdventureY as project} from '../go/app/adventure-projection';
import {disk,dot,stroke,type C} from '../island/pixels';
import {sin,hash,round,noise} from '../lab/math';
import {BOUGH,BROOK,TARN,streamWidth,streamX,lakeIce,ease,routeAt,routePoint,ROUTE_LENGTH} from './snow-route';
import {keeperTrails,keeperY,keeperEnd} from './snow-keeper-trail';
import {SKIS} from './snow-map';
import {skiApproachY,SKI_START} from './snow-ski-course';
import type {SnowEngine} from './snow-engine';

type View={x:number;y:number;w:number;h:number};

// A travelling glint, measured in path distance rather than screen x.
// Always sample the actual snow after deformation, including on the way back.
export function trailLight(c:C,e:SnowEngine,v:View,fit:number){
  const mountain=e.chapter==='approach';
  if(e.inside||e.skiRun?.spill||e.stage==='free'&&!mountain)return;
  const time=(e.time+.42)%4.8;
  if(time>2.65)return;
  const {x,y}=e.player;
  const shortcut=mountain?undefined:keeperTrails.find(t=>x>=t.x&&x<=keeperEnd(t)&&Math.abs(keeperY(t,x)-y)<53);
  const endX=shortcut?keeperEnd(shortcut):0;
  const merge=shortcut?routeAt(endX,keeperY(shortcut,endX)).along:0;
  const point=mountain?(u:number)=>({x:u,y:skiApproachY(u)}):
    shortcut?(u:number)=>u<merge?{x:endX+u-merge,y:keeperY(shortcut,endX+u-merge)}:routePoint(u):routePoint;
  const along=mountain?Math.max(SKIS.x,Math.min(x,SKI_START.x)):
    shortcut?merge+x-endX:routeAt(x,y).along;
  const start=point(along),offset=Math.hypot(start.x-x,start.y-y);
  const pulse=time*372,end=mountain?SKI_START.x:ROUTE_LENGTH-26;
  c.save();c.scale(fit,fit);c.translate(-v.x,-v.y);
  const samples=[];
  for(let d=0;d<Math.min(pulse+16,offset+end-along,990);d+=4){
    const t=offset>0?Math.min(1,d/offset):1;
    const p=d<offset?{x:x+(start.x-x)*t,y:y+(start.y-y)*t}:point(along+d-offset);
    if(p.x<v.x-12||p.x>v.x+v.w+12||project(p.y)<v.y-12||project(p.y)>v.y+v.h+130)continue;
    const light=ease(-16,30,pulse-d)*ease(548,110,pulse-d)*ease(12,46,d)*ease(2.65,2.1,time);
    if(light<.02)continue;
    const py=project(p.y)-e.field.height(p.x,p.y)-2;
    samples.push({x:round(p.x/2)*2,y:round(py/2)*2,light,d});
  }
  for(const size of [14,7,3]){
    for(const p of samples){
      const flash=.5+.5*sin(p.d*.049-e.time*9);
      c.globalAlpha=p.light*(size===14?.13:size===7?.65:.94);
      dot(c,size===14?'#9763f7':size===7?'#7954d6':flash>.67?'#fffaff':'#cfacff',
        p.x-size/2,p.y-size/2,size===3?4:size,size);
      if(size===3&&p.d%44===0&&flash>.42){
        const h=p.y-5-flash*8;
        dot(c,'#fdfaff',p.x-1,h,2,8);dot(c,'#e1c4ff',p.x-4,h+3,8,2);
      }
    }
  }
  c.restore();
}

export function forestWater(c:C,e:SnowEngine,v:View,fit:number){
  if(v.x>5700||v.y>1800)return;
  c.save();c.scale(fit,fit);c.translate(-v.x,-v.y);
  if(Math.abs(v.x+v.w/2-BROOK.x)<v.w/2+210){
    for(let y=1220;y<2130;y+=3){
      const py=project(y);
      if(py<v.y-10||py>v.y+v.h+10)continue;
      const x=streamX(y),w=streamWidth(y)*(1+.12*sin(y*.14)),r=hash(y,3);
      if(w<1)continue;
      dot(c,'#749bae',x-w-5,py,2*w+10,4);
      dot(c,'#346582',x-w,py,w*2,4);
      dot(c,'#4989a1',x-w*.68,py,w*1.52,4);
      dot(c,'#69b2bd',x-w*.46,py,w*.87+4*r,4);
      for(const s of [-1,1]){
        const edge=x+w*s;
        dot(c,'#a8d7dc',edge-4,py,8,3);
        dot(c,'#eefbfa',edge+5*s-3,py,6+r*5,3);
      }
      const rip=noise(y*.055-e.time*3,2);
      if(rip>.49)dot(c,rip>.71?'#e7fffa':'#91d5dd',x+(r-.7)*w,py,3+8*r,2);
    }
    for(let i=0;i<36;i++){
      const y=1304+i*21+hash(i,6)*17,x=streamX(y)+(hash(i,9)>.5?1:-1)*streamWidth(y),py=project(y);
      const n=3+9*hash(i,8);
      disk(c,'#425870',x,py,n,n*.56);
      disk(c,'#a3c2d3',x,py-3,n*.94,n*.56);
      disk(c,'#fffcf3',x-2,py-5,n*.8,n*.44);
      dot(c,'#c7ffff',x-3,py+8+sin(e.time*5+i)*3,7,2);
    }
    if(streamWidth(e.player.y)>1&&Math.abs(e.player.x-streamX(e.player.y))<streamWidth(e.player.y)+8&&!e.jumpLift){
      for(let j=0;j<16;j++){
        const t=(e.time*1.8+j*.07)%1;
        dot(c,'#edffff',e.player.x+(j%2?1:-1)*(8+12*t),project(e.player.y)+sin(j*3)*6-38*t*(1-t),3,3);
      }
    }
  }
  if(Math.abs(v.x+v.w/2-TARN.x)<v.w/2+520){
    // Wind-scoured facets, buried seams and reflected light over the ice.
    for(let j=0;j<590;j++){
      const x=TARN.x+870*(hash(j,8)-.5),y=TARN.y+590*(hash(j,17)-.5);
      if(x<v.x-65||x>v.x+v.w||lakeIce(x,y)<.64)continue;
      const py=project(y);
      c.globalAlpha=.18+.24*hash(j,7)+.13*sin(e.time*1.7+j);
      dot(c,j%4?'#ecffff':'#366b93',x,py,5+hash(j,4)*38,j%3?2:4);
      if(j%31===0){
        c.globalAlpha=.62;
        stroke(c,'#79a8bd',x,py,x+29,py+11,2);stroke(c,'#e3ffff',x,py-1,x+29,py+10);
        stroke(c,'#c8f4ff',x+29,py+10,x+51,py+7,2);stroke(c,'#d3fcff',x+29,py+10,x+38,py+23);
      }
    }
  }
  c.restore();
}

// A sagging spruce branch spans the switchback. Draw it on the correct
// side of the actor, with a delayed shower dislodged by a dive.
export function forestArch(c:C,e:SnowEngine,v:View,fit:number,front:boolean){
  const {x,y}=BOUGH,py=project(y);
  if((e.player.y<y+12)!==front||x<v.x-210||x>v.x+v.w+210||py<v.y-30||py>v.y+v.h+260)return;
  const age=e.time-e.boughAt;
  c.save();c.scale(fit,fit);c.translate(round(x-v.x),round(py-v.y-9));c.scale(2,2);
  disk(c,'#53759a47',-5,1,69,6);
  for(let j=0;j<68;j++){
    const u=j/67,ax=-67+120*u,bend=47*Math.pow(1-u,6);
    const ay=-25-bend-6*sin(3*u)+17*u**4+u*(sin(e.time*2)*1.3+(age<2?6*sin(19*age)*Math.exp(-5*age):0));
    const r=hash(j,2);
    if(j%4===0){
      const tip=ay+7+10*r;
      stroke(c,'#253f42',ax,ay,ax+10,tip,2);
      for(let k=0;k<8;k++){
        const f=k/8,bx=ax+f*10,by=ay+(tip-ay)*f;
        stroke(c,k%2?'#285456':'#386465',bx-6+3*f,by+4,bx,by,2);
        stroke(c,'#173942',bx+4,by+4,bx,by,2);
      }
    }
    dot(c,'#352f39',ax,ay-1,4,6-3*u);
    dot(c,r>.5?'#775046':'#594043',ax,ay-2,3,4-2*u);
    if(j%2===0){
      const h=4+noise(j/6,17)*8;
      disk(c,'#315660',ax,ay-3,6,h);
      disk(c,'#648997',ax,ay-6,6,h*.82);
      disk(c,'#afccdc',ax-1,ay-8,6,h*.73);
      disk(c,'#f2fcff',ax-2,ay-10,5,h*.62);
      if(j%8===0)dot(c,'#c8effe',ax+3,ay,1,5+r*6);
    }
  }
  for(let j=0;j<8;j++){
    dot(c,j%2?'#4c3738':'#64453e',-71+j*2,-87+j,3,86-j);
    dot(c,'#986551',-71+j*2,-60+j*6,1,14);
  }
  // Ragged crown on the snapped leader, with exposed heartwood.
  for(let n=0;n<6;n++){
    const u=-71+n*3,h=4+hash(n,19)*10;
    dot(c,'#493338',u,-83-h,3,h+14);
    dot(c,'#b37955',u,-83-h,2,h-1);
  }
  disk(c,'#9bbacf',-65,-84,11,4);disk(c,'#f3fcff',-66,-87,9,3);
  for(let n=0;n<6;n++){
    const u=-65,vv=-74+n*6,s=n%2?1:-1,length=12+hash(n,3)*16;
    stroke(c,'#392c3a',u,vv,u+s*length,vv-7,2);
    stroke(c,'#6c4a39',u+s*length,vv-7,u+s*(length+4),vv-16);
    for(let i=0;i<9;i++){
      const a=u+s*length*i/9,b=vv-6*i/9,r=4+hash(n,i)*4;
      disk(c,'#204049',a,b,r,r*.79);
      disk(c,'#396061',a,b-2,r,r*.61);
      disk(c,'#97baca',a,b-4,r,r*.55);
      disk(c,'#f1ffff',a-1,b-6,r*.81,r*.47);
    }
  }
  disk(c,'#adc7da',-64,-2,15,7);disk(c,'#f3fcff',-66,-5,13,5);
  if(age<1)for(let i=0;i<70;i++){
    const t=age-hash(i,4)*.3;
    if(t>0&&t<.67)dot(c,'#e8fbff',hash(i,7)*98-52+13*t,-33+82*t*t,1+i%3,2);
  }
  c.restore();
}
