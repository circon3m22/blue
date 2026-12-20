import {dot,type C} from './pixels';
import {clamp,ease,mix,round,sin,type XY} from '../lab/math';

// Start exactly where the player meets the trail, even on a long segment.
export function remaining(from:XY,path:XY[]):XY[]{
  let best=Infinity,index=0,join=from;
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i],x=b.x-a.x,y=b.y-a.y;
    const t=clamp(((from.x-a.x)*x+(from.y-a.y)*y)/(x*x+y*y||1));
    const u=a.x+x*t,v=a.y+y*t,d=(from.x-u)**2+(from.y-v)**2;
    if(d<best){best=d;index=i;join={x:u,y:v}}
  }
  return index?[from,join,...path.slice(index)]:[from,...path];
}

// Distance in logical pixels drives both glints, independent of waypoint density.
export function pathLight(c:C,path:XY[],time:number,scale=1,continuous=false,start=3,ground?:C){
  if(path.length<2)return;
  const phase=(time+.42)%4.8;
  if(!continuous&&phase>3.55)return;
  const wave=phase*196,samples=[];
  let length=0,d=start;
  for(let i=1;i<path.length&&d<620;i++){
    const a=path[i-1],b=path[i],span=Math.hypot(b.x-a.x,b.y-a.y)/scale;
    for(;d<Math.min(length+span,620);d+=1.5){
      const u=(d-length)/span,x=round(mix(a.x,b.x,u)/scale),y=round(mix(a.y,b.y,u)/scale);
      const pulse=ease(-12,14,wave-d)*ease(520,60,wave-d)*ease(3.55,2.95,phase);
      const light=ease(start-1,start+8,d)*(continuous?.66+.34*pulse:pulse);
      if(light>.02)samples.push({x,y,light,near:d<55,flash:sin(d*.082-time*8)});
    }
    length+=span;
  }
  c.save();c.scale(scale,scale);
  ground?.save();ground?.scale(scale,scale);
  for(const size of [8,4,2])for(const p of samples){
    // Keep the near end under the actor and vehicle. The distant glint
    // stays visible through the tall canopy over the road.
    const layer=ground&&p.near?ground:c;
    layer.globalAlpha=p.light*(size===8?.12:size===4?.72:1);
    dot(layer,size===8?'#9952ff':size===4?'#702ce8':p.flash>.56?'#fff5ff':'#d6a5ff',p.x-size/2,p.y-size/2,size,size);
  }
  ground?.restore();c.restore();
}
