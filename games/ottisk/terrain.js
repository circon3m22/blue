'use strict';

const terrainGateSteps=14;
const terrainWaveStep=20;

class TerrainWaveAxis {
  constructor(min,size,amplitude,detail){
    this.first=Math.floor(min/terrainWaveStep)-1;
    this.values=new Float32Array(Math.ceil(size/terrainWaveStep)+4);
    this.amplitude=amplitude;
    this.detail=detail;
    this.reach=amplitude+detail;
  }
  update(time){
    for(let i=0;i<this.values.length;i++){
      const point=(this.first+i)*terrainWaveStep;
      this.values[i]=this.amplitude*Math.sin(point/72-time*.92)+this.detail*Math.sin(point/38+time*.66);
    }
  }
  offset(point){
    const index=point/terrainWaveStep-this.first;
    if(index<=0)return this.values[0];
    if(index>=this.values.length-1)return this.values[this.values.length-1];
    const left=Math.floor(index);
    return this.values[left]+(this.values[left+1]-this.values[left])*(index-left);
  }
}

// Two shears preserve continuous passageways. Inverting them in reverse
// order lets the collider read the same surface that the renderer bends.
class TerrainWarp {
  constructor(field){
    this.horizontal=new TerrainWaveAxis(field.top,field.height,10,3);
    this.vertical=new TerrainWaveAxis(field.left,field.width,8,2.5);
    this.time=null;
  }
  update(time){
    if(time===this.time)return;
    this.time=time;
    if(time===null)return;
    this.horizontal.update(time);
    this.vertical.update(-time*.9);
  }
  onPaper(point){
    if(this.time===null)return point;
    const y=point.y-this.vertical.offset(point.x);
    return {x:point.x-this.horizontal.offset(y),y};
  }
  inRoom(point){
    if(this.time===null)return point;
    const x=point.x+this.horizontal.offset(point.y);
    return {x,y:point.y+this.vertical.offset(x)};
  }
}

// One scalar field is shared by the contour engraving and every collision.
// Negative heights are walkable valleys; positive heights are green ridges.
class ContourField {
  constructor(layout=topoLayout,warp=null){
    this.layout=layout;
    if(layout.relief){
      this.left=this.top=-36;
      this.step=4;
      this.nx=Math.ceil((layout.worldSize.width+72)/this.step)+1;
      this.ny=Math.ceil((layout.worldSize.height+72)/this.step)+1;
      this.width=(this.nx-1)*this.step;this.height=(this.ny-1)*this.step;
      this.warp=new TerrainWarp(this);
      this.opening=this.secondaryOpening=0;
      this.closed=new Float32Array(this.nx*this.ny);
      this.delta=this.lowerDelta=new Float32Array(this.closed.length);
      for(let j=0;j<this.ny;j++)for(let i=0;i<this.nx;i++)
        this.closed[j*this.nx+i]=layout.relief(this.left+i*this.step,this.top+j*this.step);
      return;
    }
    this.step=6;this.left=-850;this.top=-850;
    this.nx=Math.ceil((layout.worldSize.width+1700)/this.step)+1;this.ny=Math.ceil((layout.worldSize.height+1700)/this.step)+1;
    this.width=(this.nx-1)*this.step;this.height=(this.ny-1)*this.step;
    this.warp=warp||new TerrainWarp(this);
    this.opening=0;this.secondaryOpening=0;this.segments=[];this.paths=[];this.guides=[];this.lowerGuides=[];this.bypassGuides=[];this.returnGuides=[];this.buckets=new Map();this.bucketSize=160;
    this.coreDirections=Array.from({length:16},(_,i)=>[Math.cos(i*Math.PI/8),Math.sin(i*Math.PI/8)]);
    this.gateBounds=layout.gate.bounds;
    for(const p of layout.paths)this.addPath(p.points,p.r0,p.r1,p.guide);
    const gate=layout.gate;
    this.gatePath=this.curveSegments(gate.points,gate.radius,gate.radius,32,-1);
    this.lowerGatePath=layout.lowerGate?this.curveSegments(layout.lowerGate.points,layout.lowerGate.radius,layout.lowerGate.radius,32,-1):[];
    this.rooms=layout.rooms;
    this.indexSegments();this.closed=new Float32Array(this.nx*this.ny);this.delta=new Float32Array(this.closed.length);this.lowerDelta=new Float32Array(this.closed.length);
    this.build();
    this.collider={terrain:this,left:-100000,right:100000,top:-100000,bottom:100000};
  }
  curveSegments(points,r0,r1,count,id){
    const result=[];let prev=points[0];
    for(let i=1;i<=count;i++){
      const t=i/count,u=1-t;
      const p=[u*u*u*points[0][0]+3*u*u*t*points[1][0]+3*u*t*t*points[2][0]+t*t*t*points[3][0],
        u*u*u*points[0][1]+3*u*u*t*points[1][1]+3*u*t*t*points[2][1]+t*t*t*points[3][1]];
      const dx=p[0]-prev[0],dy=p[1]-prev[1];
      result.push({x:prev[0],y:prev[1],dx,dy,l2:dx*dx+dy*dy,r:r0+(r1-r0)*(i-1)/count,dr:(r1-r0)/count,id});prev=p;
    }
    return result;
  }
  addPath(points,r0,r1,guide=false){
    const id=this.paths.length,segs=this.curveSegments(points,r0,r1,32,id);this.paths.push(points);this.segments.push(...segs);
    if(guide){const list=guide==='lower'?this.lowerGuides:guide==='bypass'?this.bypassGuides:guide==='return'?this.returnGuides:this.guides;if(!list.length)list.push(points[0]);for(let i=3;i<segs.length;i+=4)list.push([segs[i].x+segs[i].dx,segs[i].y+segs[i].dy]);}
  }
  indexSegments(){
    for(const seg of this.segments){
      const reach=seg.r+265,b=this.bucketSize;
      for(let y=Math.floor((Math.min(seg.y,seg.y+seg.dy)-reach)/b);y<=Math.floor((Math.max(seg.y,seg.y+seg.dy)+reach)/b);y++)
        for(let x=Math.floor((Math.min(seg.x,seg.x+seg.dx)-reach)/b);x<=Math.floor((Math.max(seg.x,seg.x+seg.dx)+reach)/b);x++){
          const key=x+','+y;if(!this.buckets.has(key))this.buckets.set(key,[]);this.buckets.get(key).push(seg);
        }
    }
  }
  segmentDistance(x,y,s){
    const t=Math.max(0,Math.min(1,((x-s.x)*s.dx+(y-s.y)*s.dy)/s.l2));
    return Math.hypot(x-s.x-t*s.dx,y-s.y-t*s.dy)-s.r-t*s.dr;
  }
  union(a,b,k=22){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}
  cap(d){return d<120?d:120+60*Math.sin(Math.min(1,(d-120)/120)*Math.PI/2);}
  noise(x,y){return 2.6*Math.sin(x/173+y/213)+1.8*Math.sin(y/79-x/186)+.65*Math.sin(x/53+y/97);}
  gateMask(x,y,b=this.gateBounds){
    const smooth=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
    return smooth(Math.min(x-b.left,b.left+b.width-x)/45)*smooth(Math.min(y-b.top,b.top+b.height-y)/45);
  }
  build(){
    const distances=new Float64Array(this.paths.length);
    for(let j=0;j<this.ny;j++)for(let i=0;i<this.nx;i++){
      const x=this.left+i*this.step,y=this.top+j*this.step,index=j*this.nx+i;
      let d=10000;
      for(const [cx,cy,rx,ry] of this.rooms){
        const px=x-cx,py=y-cy,k0=Math.hypot(px/rx,py/ry);
        const rd=(k0-1)*Math.min(rx,ry);d=this.union(d,rd,26);
      }
      distances.fill(10000);
      const candidates=this.buckets.get(Math.floor(x/this.bucketSize)+','+Math.floor(y/this.bucketSize));
      if(candidates)for(const s of candidates){const value=this.segmentDistance(x,y,s);if(value<distances[s.id])distances[s.id]=value;}
      for(let k=0;k<distances.length;k++)d=this.union(d,distances[k],22);
      for(const [cx,cy,rx,ry]of this.layout.islands||[]){
        const ridge=(Math.hypot((x-cx)/rx,(y-cy)/ry)-1)*Math.min(rx,ry);
        d=-this.union(-d,ridge,18);
      }
      const n=this.noise(x,y),closed=this.cap(d)+n;this.closed[index]=closed;
      const mask=this.gateMask(x,y);
      if(mask>0){
        let tunnel=10000;for(const seg of this.gatePath)tunnel=Math.min(tunnel,this.segmentDistance(x,y,seg));
        this.delta[index]=(this.cap(d+(this.union(d,tunnel,20)-d)*mask)+n)-closed;
      }
      const lowerMask=this.layout.lowerGate?this.gateMask(x,y,this.layout.lowerGate.bounds):0;
      if(lowerMask>0){
        let tunnel=10000;for(const seg of this.lowerGatePath)tunnel=Math.min(tunnel,this.segmentDistance(x,y,seg));
        this.lowerDelta[index]=(this.cap(d+(this.union(d,tunnel,20)-d)*lowerMask)+n)-closed;
      }
    }
  }
  setOpenings(opening,secondary){
    this.opening=Math.round(opening*terrainGateSteps)/terrainGateSteps;
    this.secondaryOpening=Math.round(secondary*terrainGateSteps)/terrainGateSteps;
  }
  sample(x,y){
    if(this.warp.time!==null){
      y-=this.warp.vertical.offset(x);
      x-=this.warp.horizontal.offset(y);
    }
    return this.samplePaper(x,y,this.opening,this.secondaryOpening);
  }
  samplePaper(x,y,opening,secondary){
    let fx=Math.max(0,Math.min(this.nx-1.001,(x-this.left)/this.step));
    let fy=Math.max(0,Math.min(this.ny-1.001,(y-this.top)/this.step));
    const i=Math.floor(fx),j=Math.floor(fy);fx-=i;fy-=j;
    const q=j*this.nx+i,a=this.closed,b=this.delta,c=this.lowerDelta;
    const v0=a[q]+b[q]*opening+c[q]*secondary,v1=a[q+1]+b[q+1]*opening+c[q+1]*secondary,v2=a[q+this.nx]+b[q+this.nx]*opening+c[q+this.nx]*secondary,v3=a[q+this.nx+1]+b[q+this.nx+1]*opening+c[q+this.nx+1]*secondary;
    return (v0+(v1-v0)*fx)*(1-fy)+(v2+(v3-v2)*fx)*fy;
  }
  collide(p,clearance=0){
    for(let k=0;k<3;k++){
      const value=this.sample(p.x,p.y);if(value<=-clearance-.18)return;
      const gx=(this.sample(p.x+2,p.y)-this.sample(p.x-2,p.y))*.25;
      const gy=(this.sample(p.x,p.y+2)-this.sample(p.x,p.y-2))*.25;
      const g2=gx*gx+gy*gy;if(g2<.0001)return;
      const signedDistance=value/Math.sqrt(g2);if(signedDistance<=-clearance-.18)return;
      const shift=Math.min(60,Math.max(0,signedDistance+clearance+.22));
      p.x-=gx/Math.sqrt(g2)*shift;p.y-=gy/Math.sqrt(g2)*shift;
    }
  }
  coreContact(x,y,r){
    if(this.sample(x,y)<-r-8)return {value:-1,x,y};
    let result={value:-Infinity,x,y};
    for(const [dx,dy]of this.coreDirections){const px=x+dx*r,py=y+dy*r,value=this.sample(px,py);if(value>result.value)result={value,x:px,y:py};}
    return result;
  }
  lineBlocked(ax,ay,bx,by){
    const count=Math.max(2,Math.ceil(Math.hypot(bx-ax,by-ay)/7));
    for(let i=1;i<count;i++){const t=i/count;if(this.sample(ax+(bx-ax)*t,ay+(by-ay)*t)>0)return true;}return false;
  }
}
const surfaceMap=typeof topoLayout==='undefined'?null:new ContourField();
const undersideMap=surfaceMap&&topoLayout.underside?new ContourField({...topoLayout,...topoLayout.underside},surfaceMap.warp):null;
let heightMap=surfaceMap;

class ContourPainting {
  constructor(field,textureScale=1){
    this.textureScale=textureScale;this.field=field;this.base=null;this.gates=[];this.lowerGates=[];
    this.surfaceFrame=document.createElement('canvas');
    this.surfaceContext=this.surfaceFrame.getContext('2d');
    this.waveFrame=document.createElement('canvas');
    this.waveContext=this.waveFrame.getContext('2d');
    this.padding=0;
  }
  prepare(){
    const f=this.field;
    this.base=this.region(0,0,f.nx,f.ny,0);
    if(f.layout.relief)return;
    const b=f.gateBounds;
    this.gx=Math.floor((b.left-f.left)/f.step);this.gy=Math.floor((b.top-f.top)/f.step);
    this.gw=Math.ceil(b.width/f.step)+2;this.gh=Math.ceil(b.height/f.step)+2;
    for(let i=1;i<=terrainGateSteps;i++)this.gates[i]=this.region(this.gx,this.gy,this.gw,this.gh,i/terrainGateSteps);
    if(f.layout.lowerGate){
      const b=f.layout.lowerGate.bounds;
      this.lx=Math.floor((b.left-f.left)/f.step);this.ly=Math.floor((b.top-f.top)/f.step);
      this.lw=Math.ceil(b.width/f.step)+2;this.lh=Math.ceil(b.height/f.step)+2;
      for(let i=1;i<=terrainGateSteps;i++)this.lowerGates[i]=this.region(this.lx,this.ly,this.lw,this.lh,0,i/terrainGateSteps);
    }
  }
  color(h){
    // Two flat inks. Relief is carried by contour spacing alone.
    const palette=this.field.layout.palette;
    return h<0?[246,242,226]:(palette?.ridge||[218,226,204]);
  }
  region(i0,j0,nx,ny,opening,secondary=0){
    const f=this.field,step=f.step,values=new Float32Array(nx*ny);
    let min=Infinity,max=-Infinity;
    const low=document.createElement('canvas');low.width=nx;low.height=ny;
    const lowCtx=low.getContext('2d'),pixels=lowCtx.createImageData(nx,ny);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      const source=(j+j0)*f.nx+i+i0,value=f.closed[source]+f.delta[source]*opening+f.lowerDelta[source]*secondary;
      values[j*nx+i]=value;min=Math.min(min,value);max=Math.max(max,value);
      const c=this.color(value),q=(j*nx+i)*4;
      pixels.data[q]=c[0];pixels.data[q+1]=c[1];pixels.data[q+2]=c[2];pixels.data[q+3]=255;
    }
    lowCtx.putImageData(pixels,0,0);
    const w=(nx-1)*step,h=(ny-1)*step;
    const canvas=document.createElement('canvas');canvas.width=w*this.textureScale;canvas.height=h*this.textureScale;
    const c=canvas.getContext('2d');
    c.scale(this.textureScale,this.textureScale);
    c.drawImage(low,.5,.5,nx-1,ny-1,0,0,w,h);
    const ox=f.left+i0*step,oy=f.top+j0*step;
    c.save();c.translate(-ox,-oy);
    c.fillStyle=c.createPattern(paperStock,'repeat');
    c.fillRect(ox,oy,w,h);
    c.restore();
    const palette=f.layout.palette;
    const interval=f.layout.relief?6:8;
    // Build the marching-squares active-cell index once for this immutable
    // raster region. Every level sees its original row-major cell order;
    // the same contour intersections and Path2D commands are produced.
    const firstLevel=-interval*64,levelCount=Math.floor((192-firstLevel)/interval)+1;
    const active=this.contourCells(values,nx,ny,firstLevel,interval,levelCount);
    for(let level=firstLevel,n=0;level<=192;level+=interval,n++){
      if(level<min||level>=max)continue;
      const path=this.contour(values,nx,ny,level,active?.[n]??null);
      c.strokeStyle=palette?(level>=0?'rgba('+palette.line+','+(n%4===0?.7:.5)+')':'rgba('+palette.line+','+(n%4===0?.37:.25)+')'):level>=0?(n%4===0?'rgba(75,99,78,.77)':'rgba(96,117,93,.63)'):
        (n%4===0?'rgba(133,146,121,.48)':'rgba(153,162,138,.37)');
      c.lineWidth=level===0?1.55:n%4===0?1:.73;c.lineCap='round';c.lineJoin='round';c.stroke(path);
    }
    return canvas;
  }
  contourCells(values,nx,ny,firstLevel,interval,levelCount){
    const active=Array.from({length:levelCount},()=>[]);
    // Smooth authored fields have far fewer crossings than cells. If a
    // future high-frequency field is pathological, cap transient memory and
    // keep the exact original per-level scan rather than overallocate.
    const maxVisits=Math.min(1_000_000,Math.max(4096,4*(nx-1)*(ny-1)));
    let visits=0;
    const index=value=>{
      let n=Math.max(0,Math.min(levelCount,Math.ceil((value-firstLevel)/interval)));
      // A tiny positive Float32 at an exact contour threshold can round away
      // when subtracting firstLevel. Compare actual levels to repair that edge.
      if(n>0&&firstLevel+(n-1)*interval>=value)n--;
      if(n<levelCount&&firstLevel+n*interval<value)n++;
      return n;
    };
    for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
      const q=y*nx+x,v0=values[q],v1=values[q+1],v2=values[q+nx+1],v3=values[q+nx];
      const lo=Math.min(v0,v1,v2,v3),hi=Math.max(v0,v1,v2,v3);
      // A pathological/nonfinite cell still takes the legacy per-level test.
      // Normal scalar fields are finite. Levels use a strict > comparison,
      // so min <= level < max is precisely the set of possible crossings.
      const finite=Number.isFinite(lo)&&Number.isFinite(hi);
      const from=finite?index(lo):0;
      const to=finite?index(hi):levelCount;
      visits+=Math.max(0,to-from);
      if(visits>maxVisits)return null;
      for(let n=from;n<to;n++)active[n].push(q);
    }
    return active;
  }
  contour(values,nx,ny,level,cells=null){
    const vertices=new Map(),step=this.field.step;
    const pairings=[[],[[3,0]],[[0,1]],[[3,1]],[[1,2]],null,[[0,2]],[[3,2]],[[2,3]],[[0,2]],null,[[1,2]],[[3,1]],[[0,1]],[[3,0]],[]];
    const count=cells?cells.length:(nx-1)*(ny-1);
    for(let i=0;i<count;i++){
      const q=cells?cells[i]:Math.floor(i/(nx-1))*nx+i%(nx-1),x=q%nx,y=Math.floor(q/nx);
      const v0=values[q],v1=values[q+1],v2=values[q+nx+1],v3=values[q+nx];
      const code=(v0>level?1:0)|(v1>level?2:0)|(v2>level?4:0)|(v3>level?8:0);
      if(code===0||code===15)continue;
      const center=(v0+v1+v2+v3)*.25;
      let pairs=pairings[code];
      if(code===5)pairs=center>level?[[0,1],[2,3]]:[[3,0],[1,2]];
      if(code===10)pairs=center>level?[[3,0],[1,2]]:[[0,1],[2,3]];
      const edge=e=>{
        let id,px,py,a,b;
        if(e===0){id=q*2;a=v0;b=v1;px=x;py=y;}
        if(e===1){id=(q+1)*2+1;a=v1;b=v2;px=x+1;py=y;}
        if(e===2){id=(q+nx)*2;a=v3;b=v2;px=x;py=y+1;}
        if(e===3){id=q*2+1;a=v0;b=v3;px=x;py=y;}
        if(vertices.has(id))return vertices.get(id);
        const t=Math.abs(b-a)<1e-10?.5:(level-a)/(b-a);
        if(e===0||e===2)px+=t;else py+=t;
        const v={x:px*step,y:py*step,links:[],seen:false};vertices.set(id,v);return v;
      };
      for(const [a,b]of pairs){const va=edge(a),vb=edge(b);va.links.push(vb);vb.links.push(va);}
    }
    const path=new Path2D();
    const trace=start=>{
      if(start.seen)return;const points=[];let previous=null,current=start,closed=false;
      while(current&&!current.seen){
        current.seen=true;points.push(current);
        const next=current.links.find(v=>v!==previous);previous=current;current=next;
        if(current===start){closed=true;break;}
      }
      if(points.length<2)return;
      const first=points[0],last=points[points.length-1];
      if(closed){
        path.moveTo((first.x+last.x)/2,(first.y+last.y)/2);
        for(let i=0;i<points.length;i++){const p=points[i],n=points[(i+1)%points.length];path.quadraticCurveTo(p.x,p.y,(p.x+n.x)/2,(p.y+n.y)/2);}path.closePath();
      }else{
        path.moveTo(first.x,first.y);
        for(let i=1;i<points.length-1;i++){const p=points[i],n=points[i+1];path.quadraticCurveTo(p.x,p.y,(p.x+n.x)/2,(p.y+n.y)/2);}path.lineTo(last.x,last.y);
      }
    };
    for(const v of vertices.values())if(v.links.length===1)trace(v);
    for(const v of vertices.values())trace(v);
    return path;
  }
  draw(c){
    const f=this.field;
    const regions=[{image:this.base,x:f.left,y:f.top}];
    const frame=Math.round(f.opening*terrainGateSteps);
    if(frame)regions.push({image:this.gates[frame],x:f.left+this.gx*f.step,y:f.top+this.gy*f.step});
    const lower=Math.round(f.secondaryOpening*terrainGateSteps);
    if(lower&&this.lowerGates[lower])regions.push({image:this.lowerGates[lower],x:f.left+this.lx*f.step,y:f.top+this.ly*f.step});

    const paintRegions=target=>{
      for(const {image,x,y} of regions)target.drawImage(image,x,y,image.width/this.textureScale,image.height/this.textureScale);
    };
    if(f.warp.time===null){
      paintRegions(c);
      return;
    }
    const transform=c.getTransform();
    const requiredPadding=Math.max(transform.a*f.warp.horizontal.reach,transform.d*f.warp.vertical.reach)+2;
    this.padding=Math.max(this.padding,Math.ceil(requiredPadding/32)*32);
    const padding=this.padding;
    const width=c.canvas.width+2*padding,height=c.canvas.height+2*padding;
    this.resizeFrame(this.surfaceFrame,width,height);
    const surface=this.surfaceContext;
    surface.resetTransform();surface.clearRect(0,0,width,height);
    surface.setTransform(transform.a,0,0,transform.d,transform.e+padding,transform.f+padding);
    paintRegions(surface);

    c.save();
    this.drawWaves(c,transform,padding);
    c.restore();
  }
  resizeFrame(canvas,width,height){
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;
      canvas.height=height;
    }
  }
  drawWaves(c,transform,padding){
    const {width,height}=this.surfaceFrame;
    const warp=this.field.warp;
    this.resizeFrame(this.waveFrame,width,height);
    const wave=this.waveContext;
    wave.resetTransform();wave.clearRect(0,0,width,height);

    this.paintStrips(warp.horizontal,0,height,transform.d,transform.f+padding,transform.a,(y,size,shear,shift)=>{
      wave.setTransform(1,0,shear,1,shift,0);
      wave.drawImage(this.surfaceFrame,0,y,width,size,0,y,width,size);
    });

    this.paintStrips(warp.vertical,padding,width-padding,transform.a,transform.e+padding,transform.d,(x,size,shear,shift)=>{
      c.setTransform(1,shear,0,1,-padding,shift-padding);
      c.drawImage(this.waveFrame,x,0,size,height,x,0,size,height);
    });
  }
  paintStrips(axis,from,limit,scale,origin,shiftScale,paint){
    // Snap strip edges to device pixels to avoid seams. The grid itself
    // starts at the same paper coordinates as the collision transform.
    const spacing=scale*terrainWaveStep;
    let cell=Math.floor((from-origin)/spacing);
    let start=axis.offset((from-origin)/scale)*shiftScale;
    while(from<limit){
      const to=Math.min(limit,Math.round(origin+(++cell)*spacing));
      if(to<=from)continue;
      const end=axis.offset((to-origin)/scale)*shiftScale;
      const size=to-from,shear=(end-start)/size;
      paint(from,size,shear,start-from*shear);
      from=to;
      start=end;
    }
  }
}
