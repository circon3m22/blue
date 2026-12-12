'use strict';

// The little red registration marks are part of the drawing. Their clock,
// contact tests and rotating arms share the same fixed-step positions.
class Impressions {
  constructor(layout){
    this.layout=layout;
    this.index=this.charge=this.time=this.age=0;
    this.stamps=layout.stamps.map(([x,y,kind='touch',orbit=0])=>({
      x,y,kind,orbit,cx:x,cy:y
    }));
  }
  get done(){return this.index===this.stamps.length;}
  get current(){return this.stamps[this.index];}
  get hint(){
    if(this.done)return '';
    if(!unlocked && drop.y<Math.min(...this.stamps.map(p=>p.cy))-170)return '';
    return this.layout.tip;
  }
  onLayer(p){
    return (p.kind==='under')===(mechanisms?.layer==='under');
  }
  currentForce(){
    if(!this.layout.flow||!started||mechanisms?.rewind||this.done)return;
    const [x,y,r,vx,vy]=this.layout.flow;
    const apply=(body,scale)=>{
      const d=Math.hypot(body.x-x,body.y-y)/r;
      if(d>=1)return;
      const f=(1-d*d)**2*stepTime*scale;
      for(const node of body.nodes){
        node.vx+=vx*f;node.vy+=vy*f;
      }
    };
    apply(drop,9/(1+drop.ink));
    for(const pool of inkPools)if(!pool.inBasin){
      const d=Math.hypot(pool.x-x,pool.y-y)/r;
      if(d<1){
        const amount=6*(1-d*d)**2*stepTime;
        pool.vx+=vx*amount;pool.vy+=vy*amount;
      }
    }
  }
  advance(){
    if(this.done)return;
    if(this.index>0 && this.layout.seconds){
      this.time=Math.max(0,this.time-stepTime);
      if(!this.time){
        this.index=this.charge=0;
        sound.play('fold');
      }
    }
    const p=this.current;
    this.age+=stepTime;
    const angle=this.age*1.35;
    if(p.orbit){
      p.x=p.cx+Math.cos(angle)*p.orbit;
      p.y=p.cy+Math.sin(angle)*p.orbit;
    }
    if(!this.onLayer(p))return;
    const near=Math.hypot(drop.x-p.x,drop.y-p.y)<drop.bodyRadius*.74+24;
    if(p.kind==='rest'){
      const slow=near&&Math.hypot(drop.vx,drop.vy)<52;
      this.charge=clamp(this.charge+stepTime*(slow?1.55:-2.7),0,1);
      if(this.charge<1)return;
    }else if(!near || (p.kind==='dash'&&drop.burst<=0))return;
    this.index++;
    this.charge=0;
    if(this.index===1)this.time=this.layout.seconds||0;
    ripple(p.x,p.y,25,'#a43e2d');
    sound.play(this.done?'balance':'relay');
    if(this.done && unlocked)sound.play('portal');
  }
  wave(){
    if(!this.layout.flow||this.done)return;
    const [x,y,r,vx,vy]=this.layout.flow;
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(vy,vx));
    ctx.strokeStyle='#29697088';ctx.lineWidth=1.35;ctx.lineCap='round';
    for(let i=-4;i<=4;i++){
      const side=i*r/5,range=Math.sqrt(r*r-side*side);
      const phase=reduced.matches?.5:(this.age*.41+i*.28+10)%1;
      const pos=range*(phase*1.64-.82);
      ctx.beginPath();ctx.moveTo(pos-34,side+3);ctx.quadraticCurveTo(pos-12,side-4,pos,side);
      ctx.lineTo(pos-8,side-6);ctx.moveTo(pos,side);ctx.lineTo(pos-9,side+4);ctx.stroke();
    }
    ctx.restore();
  }
  print(p,i){
    if(!feedbackVisible(p,115))return;
    const live=i===this.index,pressed=i<this.index;
    const pigment=pressed?'#36736c':live?p.kind==='under'?'#345e79':'#b54a30':'#8c826d';
    if(p.orbit){
      ring(p.cx,p.cy,p.orbit,'#9b795d',1);
      oval(ctx,p.cx,p.cy,4,4,pigment);
      ctx.beginPath();ctx.moveTo(p.cx,p.cy);ctx.lineTo(p.x,p.y);
      ctx.strokeStyle=pigment;ctx.lineWidth=1.5;ctx.stroke();
    }
    ctx.save();ctx.translate(p.x,p.y);
    oval(ctx,0,0,27,27,pressed?pigment:'#f6f2e2');
    ctx.strokeStyle=pigment;ctx.lineWidth=1.5;ctx.stroke();
    const cut=pressed?'#f6f2e2':pigment;
    for(let j=0;j<20;j++){
      ctx.rotate(TAU/20);
      ctx.beginPath();ctx.moveTo(0,21);ctx.lineTo(0,j%5?24:26);
      ctx.strokeStyle=cut;ctx.lineWidth=j%5?1:2;ctx.stroke();
    }
    ctx.lineWidth=2.6;ctx.strokeStyle=cut;
    if(pressed){
      ctx.beginPath();ctx.moveTo(-10,0);ctx.lineTo(-2,8);ctx.lineTo(11,-8);ctx.stroke();
    }else if(p.kind==='dash'){
      for(const x of [-10,1]){
        ctx.beginPath();ctx.moveTo(x,-10);ctx.lineTo(x+8,0);ctx.lineTo(x,10);ctx.stroke();
      }
    }else if(p.kind==='rest'){
      oval(ctx,0,0,7,7,cut);
    }else{
      ctx.beginPath();ctx.moveTo(0,-13);ctx.lineTo(11,0);ctx.lineTo(0,13);ctx.lineTo(-11,0);ctx.closePath();ctx.stroke();
    }
    if(live){
      const size=reduced.matches?35:35+Math.sin(this.age*4)*2;
      ctx.beginPath();ctx.arc(0,0,size,0,TAU);ctx.lineWidth=1;ctx.stroke();
      const arc=this.charge||(!this.index?0:this.time/(this.layout.seconds||1));
      if(arc>0){
        ctx.beginPath();ctx.arc(0,0,31,-TAU/4,TAU*(arc-.25));ctx.lineWidth=3;ctx.stroke();
      }
    }
    ctx.restore();
  }
  draw(){
    const under=mechanisms?.layer==='under';
    ctx.save();
    if(!under){
      this.wave();
      const branch=this.layout.branch;
      const sign=this.stamps.find(p=>p.kind!=='under');
      const cable=sign.cx===branch[3][0]&&sign.cy===branch[3][1]?
        branch:[branch[0],branch[1],branch[2],[sign.cx,sign.cy]];
      const color=this.done?'#39756d':'#ac4e31';
      ctx.lineCap='round';ctx.lineWidth=1.6;
      ctx.strokeStyle=color;ctx.setLineDash(this.done?[1,6]:[3,9]);
      ctx.lineDashOffset=reduced.matches?0:-elapsed*18;
      traceCurves(ctx,[cable]);ctx.stroke();
      for(let i=1;i<this.stamps.length;i++){
        const a=this.stamps[i-1],b=this.stamps[i];
        if(a.kind==='under')continue;
        ctx.beginPath();ctx.moveTo(a.x,a.y);
        ctx.bezierCurveTo(a.x,a.y+48,b.x,b.y+48,b.x,b.y);ctx.stroke();
      }
      ctx.setLineDash([]);
      if(!this.done&&unlocked){
        // The shut iris points back to the outstanding stamp.
        const dest=this.current.kind==='under'?topoLayout.hatches[1]:this.current;
        const a=Math.atan2(dest.y-well.y,dest.x-well.x);
        ctx.save();ctx.translate(well.x,well.y);ctx.rotate(a);
        ctx.beginPath();ctx.moveTo(54,-6);ctx.lineTo(66,0);ctx.lineTo(54,6);
        ctx.lineWidth=2.6;ctx.stroke();ctx.restore();
      }
    }
    this.stamps.forEach((p,i)=>{if(this.onLayer(p))this.print(p,i);});
    ctx.restore();
  }
}
