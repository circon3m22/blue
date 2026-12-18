import {projectAdventureY} from '../go/app/adventure-projection';
import {keeperEnd,keeperTrails,keeperY,winterWaymarks} from './snow-keeper-trail';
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
  for(const p of winterWaymarks){
    if(p.x<v.x-24||p.x>v.x+v.w+24)continue;
    const foot=Math.round(projectAdventureY(p.y)-e.field.height(p.x,p.y));
    if(foot<v.y-12||foot>v.y+v.h+70)continue;
    c.fillStyle='#514940';c.fillRect(p.x-2,foot-53,4,53);
    c.fillStyle='#a88969';c.fillRect(p.x-2,foot-53,2,52);
    c.fillStyle='#f0ded0';c.fillRect(p.x-2,foot-43,4,5);
    c.fillStyle='#873914';c.fillRect(p.x-2,foot-56,4,13);
    c.fillStyle='#da7034';c.beginPath();
    if(p.dir==='east'){c.moveTo(p.x,foot-55);c.lineTo(p.x+21,foot-51);c.lineTo(p.x,foot-45);}
    else{c.moveTo(p.x+1,foot-64);c.lineTo(p.x+9,foot-50);c.lineTo(p.x-7,foot-50);}
    c.closePath();c.fill();
  }
  c.restore();
}
