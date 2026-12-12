'use strict';
const tau=2*Math.PI, inkBlack='#14262a', scarlet='#b54629', mint='#a9dcc6', parchment='#f6f2e2';
const pigments={bronze:'#b35b3e',iron:'#547770',red:'#b34a31',gold:'#bf812c'};
function line(c,x,y,X,Y,color,w=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function finishPath(c,color,border,width){
  if(color){c.fillStyle=color;c.fill();}
  if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke();}
}
function ring(c,x,y,r,color,border,w=1,a=0,b=tau){
  c.beginPath();c.arc(x,y,r,a,b);finishPath(c,color,border,w);
}
function box(c,x,y,w,h,r,color,border,width=1){
  c.beginPath();c.roundRect(x,y,w,h,r);finishPath(c,color,border,width);
}
function label(c,text,x,y,size,color=inkBlack,font='monospace'){
  c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
  c.font='bold '+size+'px '+font;c.fillText(text,x,y);
}
function disk(c,x,y,r,palette=pigments.bronze){
  ring(c,x,y,r,parchment,palette,2);
  ring(c,x,y,r*.84,null,palette,1);
}
function screw(c,x,y,r=5){
  disk(c,x,y,r,pigments.iron);
  line(c,x-r*.59,y+r*.48,x+r*.59,y-r*.48,inkBlack,r*.36);
}
function gear(c,x,y,r,angle,metal=pigments.bronze,teeth=16){
  c.save();c.translate(x,y);
  const pigment=metal;
  c.rotate(angle);c.beginPath();
  for(let i=0;i<teeth;i++)for(let j=0;j<4;j++){
    const a=tau*(i+[0,.14,.53,.67][j])/teeth,d=r*(j===1||j===2?1:.86);
    c.lineTo(Math.cos(a)*d,Math.sin(a)*d);
  }
  c.closePath();finishPath(c,pigment,inkBlack,1.1);
  ring(c,0,0,r*.77,null,'#fff7c87d',2);
  ring(c,0,0,r*.67,parchment,inkBlack,1.2);
  for(let i=0;i<6;i++){
    c.rotate(tau/6);
    box(c,-r*.079,-r*.74,r*.158,r*.63,2,pigment);
    ring(c,0,-r*.755,Math.max(1,r*.029),inkBlack);
  }
  disk(c,0,0,r*.31,metal);screw(c,0,0,r*.16);
  c.restore();
}
function ticks(c,x,y,r,count,length,color){
  c.save();c.translate(x,y);
  for(let i=0;i<count;i++){
    c.rotate(tau/count);line(c,0,r,0,r-(i%5?length*.52:length),color,i%5?1:1.75);
  }
  c.restore();
}
function glint(c,x,y,r,color){
  c.save();c.translate(x,y);c.beginPath();c.moveTo(0,-r);
  for(let i=0;i<4;i++){c.quadraticCurveTo(r*.1,-r*.1,r,0);c.rotate(Math.PI/2);}
  finishPath(c,color);c.restore();
}
function droplet(c,x,y,r,dir,t,skin,friend=false){
  c.save();c.translate(x,y);c.scale(r,r);
  const angle=Math.atan2(dir.y,dir.x);
  c.save();c.rotate(angle);
  c.beginPath();c.moveTo(-.52,.38);c.bezierCurveTo(-1.28,.03,-1.31,.45,-1.65,.18);
  c.quadraticCurveTo(-1.96,-.13,-2.14,.12+Math.sin(t*5)*.24);
  c.bezierCurveTo(-1.96,-.65,-1.44,.45,-.58,-.16);finishPath(c,friend?'#08655e':'#101719');c.restore();
  const pigment=friend?'#20736a':'#182420';
  c.beginPath();
  if(skin){
    const pts=skin.rim.map(n=>[n.x*n.r,n.y*n.r]);
    for(let i=0;i<=pts.length;i++){
      const a=pts[i%pts.length],b=pts[(i+1)%pts.length],u=(a[0]+b[0])/2,v=(a[1]+b[1])/2;
      if(!i)c.moveTo(u,v);else c.quadraticCurveTo(...a,u,v);
    }
  }else c.ellipse(0,0,1,1+Math.sin(t*2.7)*.024,0,0,tau);
  c.closePath();finishPath(c,pigment,pigment,.02);c.clip();
  // Broken ink along the outer edge, as on a slightly dry printing block.
  if(r>60)for(let i=0;i<510;i++){
    const a=2.39996*i,d=.76+.24*Math.abs(Math.sin(i*37));
    ring(c,Math.cos(a)*d,Math.sin(a)*d,.001+.004*(i%3),'#f7f1d852');
  }
  const blink=Math.abs(Math.sin(t*.92+.8))<.055?.09:1;
  c.translate(dir.x*.26,dir.y*.25+.06);c.rotate(dir.y*.17);
  for(const a of [-1,1]){
    c.beginPath();c.ellipse(a*.26,0,.118,.165*blink,0,0,tau);finishPath(c,'#fff9da');
  }
  c.restore();
}
