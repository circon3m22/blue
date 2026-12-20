import {projectAdventureY} from '../go/app/adventure-projection';
import {keeperEnd,keeperTrails,keeperY} from './snow-keeper-trail';
import type {SnowEngine} from './snow-engine';

export function drawKeeperTrail(c:CanvasRenderingContext2D,e:SnowEngine,v:{x:number;y:number;w:number;h:number},fit:number){
  if(e.stage==='free'||e.inside)return;
  c.save();
  c.scale(fit,fit);c.translate(-v.x,-v.y);
  for(const trail of keeperTrails){
    const from=Math.max(trail.x+16,trail.x+16+Math.ceil((v.x-16-trail.x-16)/28)*28);
    const end=Math.min(keeperEnd(trail)-14,v.x+v.w+16);
    for(let x=from;x<=end;x+=28){
      const step=Math.round((x-trail.x-16)/28),side=step%2?1:-1;
      const y=keeperY(trail,x)+side*6,py=Math.round(projectAdventureY(y)-e.field.height(x,y));
      if(py<v.y-8||py>v.y+v.h+8)continue;
      c.fillStyle='#8098a7';c.fillRect(x-5,py,9,2);c.fillRect(x-3,py-2,6,2);
      c.fillStyle='#d5e0dc';c.fillRect(x-5,py+2,9,2);
    }
  }
  c.restore();
}

import {trailLight} from './snow-forest-art';
import {roadY} from './snow-river-crossing';
import {busStop} from '../island/shelter';
import {dot,disk,stroke} from '../island/pixels';
import {noise,round,sin} from '../lab/math';

export function drawWinterRoute(c:CanvasRenderingContext2D,e:SnowEngine,v:{x:number;y:number;w:number;h:number},fit:number){
  trailLight(c,e,v,fit);
  const bank=e.riverRun;
  if(!bank||v.y+v.h<projectAdventureY(roadY)-275)return;
  c.save();c.scale(fit,fit);c.translate(-v.x,-v.y);
  const x0=Math.floor(v.x/4)*4-8,end=v.x+v.w+8;
  {
    const y=round(projectAdventureY(roadY)),stop=bank.stop,sy=round(projectAdventureY(stop.y));
    for(let x=x0;x<end;x+=4){
      const d=noise(x/34,6)*9;
      dot(c,'#8ba4ba',x,y-68-d,4,141+d);dot(c,'#54697e',x,y-57,4,114);
      for(let j=-54;j<55;j+=3){
        const q=noise(x*.019,j*.073)+Math.abs(j)*.007;
        dot(c,q>.93?'#c3d6e0':q>.69?'#99afc0':q>.53?'#8197a9':'#697d90',x,y+j,4,3);
      }
      for(const j of [-42,-17,16,41]){
        const v=y+j+sin(x*.012)*2;
        dot(c,'#374f6399',x,v,4,6);dot(c,'#acc1ce',x,v+6,4,2);
        if(x%12===0)dot(c,'#bcd3de66',x,v,3,4);
      }
      if(x%80<39)dot(c,'#fff0bd',x,y-2,4,4);
      for(const s of [-1,1]){
        disk(c,'#b6cfe3',x,y+s*(65+d),6,6);disk(c,'#f4fcff',x,y+s*(68+d),7,5);
      }
      if(x%180===0){
        dot(c,'#2c4159',x,y+42,5,33);dot(c,'#e45538',x,y+43,5,9);dot(c,'#fff',x,y+52,5,7);
      }
    }
    busStop(c,stop.x-130,sy,1.39);
    if(!bank.atStop(e.player)){
      const a=Math.atan2(sy-projectAdventureY(e.player.y),stop.x-e.player.x);
      c.translate(e.player.x,projectAdventureY(e.player.y));c.rotate(a);
      for(let j=0;j<3;j++)for(const s of [-1,1]){
        const x=52+j*15;
        stroke(c,'#335273',x,0,x-9,9*s,5);stroke(c,'#ffce62',x,0,x-9,9*s,3);
      }
    }
  }
  c.restore();
}
