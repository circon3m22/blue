import {box,line,oval,type Ctx} from './ground';
import {floor,rng,round} from './math';
import type {Prop} from './world';
import type {Sprite} from './batch';

// Same order as the baked deciduous profiles, including the three giants.
const woods=['ash','willow','alder','ash','birch','alder','birch','alder','willow'];
const giants=['alder','birch','willow'];
export function species(variant:number,palm:boolean){
  if(palm)return 'palm';
  if(variant>=22)return giants[variant-22];
  return woods[variant-9]??'fir';
}

// Copy the actual foot of the source sprite, including its roots and bark.
// Only the fracture, exposed wood and debris are new.
export function stump(c:Ctx,p:Prop,palm:boolean,source:Sprite){
  const random=rng(p.seed),dice=(n:number)=>floor(random()*n);
  const old=p.variant>=18,type=species(p.variant,palm),fir=type==='fir';
  const w=(palm?7:old?12:type==='birch'?4:fir?8:6)+dice(2);
  const h=(palm?9:old?17:fir?7:type==='willow'?13:16)+dice(6);
  const sign=p.fallDir;
  const x=palm?(p.variant%2?-4:4):type==='willow'?sign*2:0;
  const dark='#3c3942',wood=type==='alder'?'#d57e52':type==='birch'?'#ffe9b8':'#e9ad67';
  const bottom=Math.min(8,source.h-source.oy);
  c.drawImage(c.canvas,source.u,source.v+source.oy-h,source.w,h+bottom,-source.ox,-h,source.w,h+bottom);
  if(palm){
    for(let i=0;i<18;i++){
      const u=x+dice(14)-7,v=-h-dice(12);
      line(c,'#80402e',u,-h+4,u+sign*3,v,2);
      line(c,'#ffd77b',u,-h+1,u+sign*3,v);
    }
    oval(c,'#64372d',x,-h,8,4);oval(c,'#f3bf72',x,-h,7,3);
    for(let i=0;i<28;i++)box(c,i%2?'#fff1a5':'#be753e',x+dice(13)-6,-h+dice(5)-2);
    return;
  }
  if(type==='birch'){
    box(c,'#596172',-w,-h,2*w,h);
    box(c,'#e6dfc9',1-w,-h,2*w-3,h);
    for(let i=0;i<7;i++)box(c,dark,i%2?-w:w-3,-h+dice(h),2+dice(3));
  }
  if(!fir){
    const u=-sign*(w+6+dice(7));
    line(c,dark,0,-6,u,-h-2,4);line(c,'#a9937e',0,-7,u,-h-3,2);
    line(c,'#ecf7ff',-sign*6,-11,u,-h-4);
    if(type==='willow')line(c,dark,u,-h,u-sign*3,-h-9,2);
  }
  oval(c,dark,x,-h,w+1,4);
  oval(c,wood,x,-h,w,3);
  const center=x+dice(3)-1;
  oval(c,'#aa653e',center,-h,w-2,2);
  oval(c,wood,center,-h,w-3,1);
  line(c,dark,x+w*sign,-h+1,center,-h);
  for(let i=0;i<(fir?3:6);i++){
    const u=x-sign*dice(w),v=-h-2-dice(fir?5:10);
    line(c,dark,u,-h,u-sign*2,v,2);line(c,wood,u,-h,u-sign*2,v);
  }
  if(fir){
    for(let i=0;i<2;i++){
      const side=i?-1:1;
      const end=side*(w+5+dice(5));
      line(c,'#27424a',side*4,-3,end,-6,3);
      for(let j=6;j<Math.abs(end);j+=2){
        line(c,'#345e60',j*side,-4,(j+2)*side,-1-dice(8),2);
      }
      oval(c,'#a8c6da',end*.78,-7,4,2);
      oval(c,'#eaf6ff',end*.78,-8,4,1);
    }
  }
  oval(c,'#90aec4',-3,1,w+3,2);oval(c,'#e1f1f8',-5,0,w,2);
}
