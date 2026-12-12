'use strict';
// A single repeatable sheet of fibres. The seed and paper coordinates stay
// fixed even when a gate swaps a patch of the height field underneath it.
const paperStock=(()=>{
  let seed=684913;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const tile=document.createElement('canvas'),side=768;
  tile.width=tile.height=side;
  const g=tile.getContext('2d'),im=g.createImageData(side,side);
  for(let i=0;i<im.data.length;i+=4){
    const value=(rand()+rand()-1);
    const color=value>0?[255,255,249]:[93,68,34];
    im.data[i]=color[0];im.data[i+1]=color[1];im.data[i+2]=color[2];
    im.data[i+3]=Math.abs(value)*(value>0?101:32);
  }
  g.putImageData(im,0,0);
  for(let i=0;i<9400;i++){
    const x=rand()*side,y=rand()*side,angle=rand()*Math.PI;
    const length=1+rand()**3*12,dx=Math.cos(angle)*length,dy=Math.sin(angle)*length;
    g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+dx*.6+rand()-1,y+dy*.6+rand()-1,x+dx,y+dy);
    g.strokeStyle=i%2?'#fffef696':'#724d251e';
    g.lineWidth=.25+rand()*.65;g.stroke();
  }
  for(let i=0;i<480;i++){
    g.fillStyle=i%4?'#835d313b':'#41473157';
    g.fillRect(rand()*side,rand()*side,.55+rand()*1.7,.45+rand()*.94);
  }
  return tile;
})();
