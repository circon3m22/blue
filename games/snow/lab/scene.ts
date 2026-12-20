import {pathLight} from '../island/path-light';
import {navigation} from './navigation';
import {watchArt,pilotView} from './watch-art';
import {sahurSprite} from './sahur-art';
import {burningHut} from './camp-fire';
import {campArt} from './camp-art';
import {rescueArt,weather} from './rescue-art';
import {paintRoom} from './interior';
import {tropics} from './tropics';
import {BuggyArt,tyreMarks} from './buggy-art';
import {crabArt} from './crabs';
import {stump} from './stumps';
import {firArt,fir,treeAngle} from './firs';
import {Batch} from './batch';
import {art,fabrics} from './art';
import {Ground,box,line,oval,type Ctx} from './ground';
import {Puppet} from './actor';
import {World,crownHeight,spreadAngles,type Prop} from './world';
import {ACTOR,abs,clamp,cos,ease,hypot,max,min,mix,PI,round,sin} from './math';
import {beacon,height as elevation,seaDistance,mountainZoom,summitScale} from './coast';
import {islandLife} from './island-life';
export type SnowSurface={
  x:number;y:number;height:number;lift:number;buried:number;inDrift:boolean;
  cover:{path:string;x:number;y:number}|null;
};
export class Scene{
  private vehicle?:BuggyArt;
  ground=new Ground();batch:Batch;
  back:Ctx;front:Ctx;foam:Ctx;actor:Puppet;
  W=0;H=0;scale=0;touch=false;
  camX=0;camY=0;left=0;top=0;
  constructor(public root:HTMLElement,public world:World){
    this.back=root.querySelector<HTMLCanvasElement>('#base')!.getContext('2d',{alpha:world.winter})!;
    this.front=root.querySelector<HTMLCanvasElement>('#front')!.getContext('2d')!;
    this.foam=root.querySelector<HTMLCanvasElement>('#foam')!.getContext('2d')!;
    this.batch=new Batch(root.querySelector('#props')!,root.querySelector('#canopy')!);
    this.actor=new Puppet(root.querySelector('.actor')!);
    this.reset(world);
  }
  reset(w:World){
    this.world=w;this.ground.tiles.clear();this.batch.reset();art(this.batch.atlas,w.winter);if(w.winter){firArt(this.batch.atlas)}else {crabArt(this.batch.atlas);tropics(this.batch.atlas)}
    w.muzzle=()=>{
      this.actor.paint(w);
      return this.actor.muzzle(w,this.buried);
    };
    this.camX=w.x;this.camY=w.y;
  }
  private ammo=document.getElementById('ammo')!;
  private buried=0;
  private driving=false;
  private indoor=false;
  private zoomValue=1;
  private bufferScale=1;
  get viewScale(){return this.zoomValue/this.bufferScale}
  private updateView(dt:number){
    const w=this.world,changed=this.indoor!==!!w.room;
    if(changed){this.camX=w.x;this.camY=w.y}
    this.driving=!!w.buggy?.driving;
    const z=w.room||w.winter?0:elevation(w.x,w.y);
    const next=mountainZoom(this.zoomValue,z,dt);
    this.zoomValue=w.room||w.winter||next>.9999?1:next;
    // Allocate the extra margin once on ascent. Scale all three layers and
    // the puppet about the same centre without resizing WebGL every frame.
    const buffer=this.zoomValue<1?summitScale:1;
    if(changed||buffer!==this.bufferScale){
      this.bufferScale=buffer;
      this.resize();
    }
    this.root.style.transform=this.viewScale===1?'':'scale('+this.viewScale+')';
  }
  resize(){
    this.indoor=!!this.world.room;
    this.driving=!!this.world.buggy?.driving;
    const width=this.root.clientWidth,height=this.root.clientHeight;
    this.scale=this.indoor?min(max(width/390,1.58),height/294,4):clamp(min(width/390,height/288),1.85,4)*this.bufferScale;
    this.W=round(width/this.scale);this.H=round(height/this.scale);
    for(const canvas of this.root.querySelectorAll('canvas')){canvas.width=this.W;canvas.height=this.H}
    this.front.imageSmoothingEnabled=false;
  }
  cutSprite(p:Prop){
    const b=this.batch;
    const source=b.atlas.entries.get(this.world.winter?'fir'+p.variant+'core':'palm'+p.variant)!;
    return b.addStump('cut/'+p.x+'/'+p.y,c=>stump(c,p,!this.world.winter,source));
  }
  props(p:Prop,front:boolean){
    const w=this.world,t=w.time,b=this.batch,s=b.atlas.entries;
    const {x,y,kind,variant:k,scale}=p;
    if(kind==='gear'&&k>=15&&w.patrol){
      const i=w.patrol.huts.indexOf(p),age=w.patrol.fireAge[i];
      if(age>=0){burningHut(b,p,i,age,front);return}
    }
    const near=front?ease(7,28,Math.abs(w.x-x)+Math.abs(y-w.y-38)*.33):1;
    const alpha=kind==='parasol'?mix(.36,1,near):1;
    if(kind==='stump'||p.fall){
      const cut=this.cutSprite(p);
      b.draw(cut,x,y,scale,1,0,1,front);
      if(kind==='stump')return;
    }
    if(kind==='green'){
      const breeze=.036*sin(t*2+p.phase+x*.011)+.023*sin(t*3.7+y*.018);
      b.draw(s.get(kind+k)!,x,y,scale*(1+.18*p.compression),1,0,1,front,scale*(1-.68*p.compression),-p.bend-breeze);
      return;
    }
    const gale=w.rescue?.storm??0;
    const turn=kind==='palm'?treeAngle(p)-gale*(1-p.fall)*(.13+.068*sin(t*2.4+x*.009)+.026*sin(t*4.83+p.phase)):kind==='towel'?.22:kind==='board'?-.26:0;
    if(kind==='fir')fir(b,p,front);
    else if(kind==='hut')b.draw(s.get(kind+k)!,x,y,scale*.5,alpha,0,1,front);
    else if(kind==='boat')b.draw(s.get(kind+k)!,x,y+sin(t*2+p.phase)*1.8,scale,1,sin(t*1.6+p.phase)*.045,1,front);
    else b.draw(s.get(kind+k)!,x,y,scale,alpha,turn,1,front);
    if(!p.fall&&p.hp>0&&p.hp<p.strength){
      const size=clamp(1-p.hp/p.strength);
      b.draw(s.get('notch')!,x,y-8*scale,scale*(.48+size),1,0,1,front);
    }
    if(kind==='palm'&&k<4){
      const dx=(k%2?27:-27)*scale,dy=-(64+k*6)*scale;
      const xx=x+dx*cos(turn)-dy*sin(turn),yy=y+dx*sin(turn)+dy*cos(turn);
      for(let j=0;j<12;j++){
        const side=j%2===0?1:-1;
        b.draw(s.get('leaf'+(j%4))!,xx,yy,scale*(.77+.22*cos(j*2.7)),alpha,
          turn+side*(-.62+j*.132)+sin(t*(1.63+gale*1.3)+j+p.phase)*.067*w.wind+gale*(.08*sin(t*6+j)+.12*side)+p.bend*.012,side,front);
      }
      b.draw(s.get('coconut')!,xx-4*sin(turn),yy+4*cos(turn),scale,alpha,turn,1,front);
    }
  }
  // Touch input only. These marks share the same world direction as the shot.
  private guide(c:Ctx){
    const w=this.world,fan=w.gun==='scatter',rapid=w.gun==='ak';
    const color=fan?'#ffb561':rapid?'#ffe179':'#fff7dd';
    const distance=fan?76:rapid?124:96;
    const mark=(x:number,y:number,n:number)=>{
      box(c,'#22243bba',x-1,y-1,n+2,n+2);
      box(c,color,x,y,n,n);
    };
    const {x,y}=this.actor.muzzle(w,this.buried);
    for(const delta of fan?spreadAngles:[0]){
      const a=((w.gun==='old'||w.gun==='glock')&&w.patrol?w.patrol.assist(w,{x,y}):w.angle)+delta,dx=cos(a),dy=sin(a)*.72;
      const side=fan&&Math.abs(delta)<.24&&delta!==0;
      for(let d=side?distance:12;d<=distance;d+=rapid?14:9){
        const u=x+dx*d,v=y+dy*d;
        if(rapid){
          line(c,'#29223a99',u-1,v-1,u+dx*7-1,v+dy*7-1,4);
          line(c,color,u,v,u+dx*7,v+dy*7,2);
        }else mark(u,v,fan&&delta!==0?1:2);
      }
    }
  }
  paint(dt:number,view?:{x:number;y:number;w:number;h:number},snow?:SnowSurface){
    this.buried=snow?snow.buried*.5:0;
    if(!view)this.updateView(dt);
    if(view){
      const width=round(view.w/2),height=round(view.h/2);
      if(this.W!==width||this.H!==height){
        this.W=width;this.H=height;
        for(const canvas of this.root.querySelectorAll('canvas')){canvas.width=width;canvas.height=height}
        this.front.imageSmoothingEnabled=false;
      }
    }
    const {world:w,W,H,back:c,front:f,actor,batch}=this;
    const t=w.time;
    const ammo=this.ammo;
    const hide=!w.armed||!!w.buggy?.driving;
    if(ammo.hidden!==hide)ammo.hidden=hide;
    if(!ammo.hidden){
      const label=w.ammo[w.gun]+' / '+w.capacity;
      if(ammo.firstChild!.textContent!==label)ammo.firstChild!.textContent=label;
      ammo.style.setProperty('--loaded',String(w.reload?Math.min(1,w.reloadPhase):w.ammo[w.gun]/w.capacity));
      if(ammo.dataset.loading!==String(!!w.reload))ammo.dataset.loading=String(!!w.reload);
    }
    const foam=this.foam;
    foam.setTransform(1,0,0,1,0,0);foam.clearRect(0,0,W,H);
    if(w.room){
      this.camX=mix(this.camX,w.x,1-Math.exp(-11*dt));
      const range=max(0,182-W/2);
      const x=this.left=round(clamp(this.camX,-range,range)-W/2),y=this.top=-round(H/2)-29;
      for(const ctx of [c,f])ctx.setTransform(1,0,0,1,-x,-y);
      f.clearRect(x,y,W,H);batch.begin(x,y);batch.flush();
      paintRoom(c,f,w,w.room);
      this.positionActor(w,x,y,w.x,w.y,0);
      if(w.watch?.lensView){
        const m=w.watch;
        if(m.stage==='pilot'&&m.elapsed<1){
          const power=ease(0,1,m.elapsed);
          f.save();f.globalCompositeOperation='lighter';
          const glow=f.createRadialGradient(0,-54,5,0,-54,25+power*W);
          glow.addColorStop(0,'#fffada');glow.addColorStop(1,'#ff894500');
          f.fillStyle=glow;f.fillRect(x,y,W,H);f.globalAlpha=power;
          box(f,'#fff0c1',x,y,W,H);f.restore();
        }else pilotView(f,w,W,H);
      }
      else if(w.room.climb){
        f.globalAlpha=w.room.shade;box(f,'#101427',x,y,W,H);f.globalAlpha=1;
      }else pathLight(c,navigation(w),t);
      return;
    }
    const smooth=1-Math.exp(-7*dt);
    // Give the incoming boat room on narrow screens, leaving the controls
    // on the player. Fade back as the skipper docks or the player walks off.
    const mission=w.rescue;
    const reveal=mission?.stage==='arrival'?ease(.7,4,mission.elapsed)*ease(13,10,mission.elapsed)
      *ease(145,45,hypot(w.x-1692,w.y+800)):0;
    const look=mission&&reveal?clamp(mission.ship.x-w.x,0,W*.27)*reveal:0;
    this.camX=mix(this.camX,w.x+look+w.vx*(this.driving?.32:.085),smooth);
    this.camY=mix(this.camY,w.y-reveal*min(54,H*.18)+w.vy*(this.driving?.25:.065),smooth);
    const x=this.left=round((view?view.x/2:this.camX-W*.5)+sin(t*112)*w.shakeCam);
    const tilt=w.winter?0:ease(375,113,hypot(this.camX-beacon.x,this.camY-beacon.y))*min(H*.19,110)*ease(-210,-20,this.camY-beacon.y);
    const y=this.top=round((view?view.y/2:this.camY-H*.5-(H*.05+tilt)/this.viewScale)+cos(t*132)*w.shakeCam);
    for(const ctx of [c,f])ctx.setTransform(1,0,0,1,-x,-y);
    f.clearRect(x,y,W,H);
    if(w.winter)c.clearRect(x,y,W,H);
    else this.ground.paint(c,w,x,y,W,H);
    if(w.buggy)tyreMarks(c,w.buggy);
    w.bursts.ground(c,w);
    if(!w.winter)pathLight(f,navigation(w),t,1,false,8,c);
    batch.begin(x,y);
    const items=w.objects.filter(p=>!(p.kind==='gear'&&p.hp<=0)&&p.x>x-(p.fall?450:128)&&p.x<x+W+(p.fall?450:128)&&p.y>y-110&&p.y<y+H+(p.kind==='tower'||p.kind==='fir'&&p.variant>=18?450:223));
    const shade=w.winter?'#30548645':'#82463338';
    for(const p of items){
      const {x:px,y:py,scale:s,kind}=p;
      if(p.fall){
        const length=kind==='palm'?crownHeight(p.variant):-batch.atlas.entries.get('fir'+p.variant)!.oy;
        line(c,shade,px,py,px+Math.abs(length)*s*sin(treeAngle(p)),py+4,7);
      }else if(kind==='fir'){
        batch.draw(batch.atlas.entries.get('fir-shadow')!,px,py,s,.22);
        oval(c,shade,px,py,22*s,6*s);
      }else if(kind==='palm'){
        const side=p.variant%2?1:-1;
        const xx=px+(p.variant<4?side*22+27:32)*s,yy=py+22*s;
        if(p.variant<6)line(c,shade,px-2,py,xx-2,yy-2,5);
        if(p.variant<4){
          for(let n=0;n<11;n++){
            const angle=n*2.4;
            const len=round(s*32);
            for(let i=0;i<len;i++){
              const fade=sin(i/len*PI),a=angle+fade*.29;
              const aX=xx+cos(a)*i,aY=yy+sin(a)*i*.56;
              if(i%4!==0)box(c,'#5e493619',aX-3*fade,aY-2*fade,1+6*fade,1+4*fade);
            }
          }
        }else if(p.variant>=6){
          const wet=seaDistance(px,py)>-6;
          if(wet&&p.variant>=10){
            for(let i=0;i<36;i++){
              const wave=sin(t*2.7+i*.7+p.phase);
              const w=s*(i<23?18+wave*8:32+wave*5);
              box(c,i%4?'#142e295e':'#26242133',px-w+wave*6,py+5+i,2*w);
              if(i%6===0)box(c,'#dfd89b7a',px-w+wave*13,py+5+i,9);
            }
          }
          oval(c,wet?'#133c4859':'#12384441',px+18*s,py+10*s,45*s,18*s);
          oval(c,wet?'#15384459':'#11373636',px+8*s,py+4*s,29*s,10*s);
        }else oval(c,shade,xx,yy,26*s,13*s);
        oval(c,shade,px,py,12*s,4*s);
      }else if(kind==='hut'||kind==='tower'){
        const reach=kind==='hut'?44:86;
        for(let i=0;i<reach;i++)box(c,'#37353940',px-36*s+i*2,py+i,72*s,1);
      }else if(kind==='parasol')oval(c,shade,px+18,py+10,38,19);
      else if(kind!=='towel')oval(c,shade,px+4,py+1,p.r+4,4*s);
    }
    const list:{y:number;paint:(over:boolean)=>void}[]=items.map(p=>({y:p.y,paint:over=>this.props(p,over)}));
    const car=w.buggy;
    if(car)list.push({y:car.y,paint:over=>(this.vehicle??=new BuggyArt()).draw(batch,car,over)});
    for(const ch of w.chairs){
      if(!ch.broken){
        oval(c,shade,ch.x+4,ch.y,17,17);
        list.push({y:ch.y+4,paint:over=>batch.draw(batch.atlas.entries.get('chair'+ch.tint)!,ch.x,ch.y,1,1,-.12*ch.dir,1,over)});
      }else for(const part of ch.parts){
        const {x:px,y:py,z,angle,width,height,kind}=part;
        oval(c,shade,px+3,py,8,2);
        c.save();c.translate(round(px),round(py-z));c.rotate(angle);
        box(c,'#804031',-width/2,-height/2,width,height*.75+1);
        box(c,kind==='canvas'?fabrics[ch.tint][1]:'#e7a05a',-width/2,-height/2,width,height*.75);
        if(kind==='canvas')for(let j=-8;j<10;j+=8)box(c,'#ffeec7',j,-height/2,4,height*.75);
        c.restore();
      }
    }
    for(const e of w.patrol?.enemies??[]){
      if(!e.emerging||!e.hp&&!e.left||e.x<x-65||e.x>x+W+65||e.y<y-20||e.y>y+H+82)continue;
      oval(c,shade,e.x+3,e.y,16,5);
      list.push({y:e.y,paint:over=>sahurSprite(batch,e,over)});
    }
    for(const e of w.crabs){
      if(!e.hp||e.x<x-34||e.x>x+W+34||e.y<y-8||e.y>y+H+55)continue;
      oval(c,shade,e.x+2,e.y,15,4);
      list.push({y:e.y,paint:over=>e.draw(batch,f,over)});
    }
    for(const b of w.balls){
      oval(c,shade,b.x+2,b.y,8,4);
      list.push({y:b.y,paint:over=>batch.draw(batch.atlas.entries.get('ball')!,b.x,b.y-b.z,1,1,b.spin,1,over)});
    }
    const footX=snow?snow.x*.5:w.x,footY=snow?(snow.y-snow.height)*.5:w.y;
    const lift=snow?snow.lift*.5:w.z;
    if(!car?.driving&&!w.swimming&&!snow?.inDrift)oval(c,snow?'#3054864d':'#553e5650',footX+3,footY+1,13-lift*.14,4-lift*.04);
    foam.translate(-x,-y);
    // The waterline covers the puppet, but sits behind foreground foliage.
    if(w.immersion>1&&!w.jump){
      for(let j=-13;j<=13;j++){
        const dy=sin(j*.37+t*4)+sin(j*.77-t*4);
        box(foam,j%3?'#efffff':'#9af8f6',w.x+j,w.y+dy*.58+2,1,2);
        if(cos(j*.2+t)>0)box(foam,'#fff9',w.x+j,w.y+dy+5);
      }
    }
    for(const s of w.bursts.splashes)list.push({y:s.y,paint:over=>s.paint(over?foam:c)});
    for(const p of w.particles){
      if(p.kind!=='spray'&&p.kind!=='surf')continue;
      const drop=batch.atlas.entries.get('drop'+round(1+p.seed*2))!;
      list.push({y:p.y,paint:over=>batch.draw(drop,p.x,p.y-p.z,1,ease(p.life,p.life*.6,p.age),0,1,over)});
    }
    list.sort((a,b)=>a.y-b.y);
    for(const e of list)e.paint(e.y>w.y+2);
    batch.flush();
    if(!w.winter)islandLife(f,c,w,x,y,W,H);
    this.positionActor(w,x,y,footX,footY,lift,snow);
    if(w.rescue)rescueArt(c,f,w);
    if(w.patrol)campArt(c,f,w,w.patrol);
    if(w.watch)watchArt(c,f,w,w.watch);
    if(this.touch&&w.armed&&!w.roll&&!w.punch&&!w.bursts.preview)this.guide(f);
    for(const p of w.particles){
      if(p.kind==='spray'||p.kind==='surf')continue;
      f.globalAlpha=ease(p.life,p.life*.6,p.age);
      if(p.kind==='brass'||p.kind==='shell'){
        const a=p.seed*6+p.age*24,b=p.kind==='brass',h=p.y-p.z;
        line(f,b?'#98562b':'#9f2d2b',p.x,h,p.x+cos(a)*(b?2:4),h+sin(a)*2,2);
        box(f,'#ffde81',p.x,h,2,1);continue;
      }
      if(p.kind==='spark'){
        line(f,'#ff9434',p.x,p.y-p.z,p.x-p.vx*.028,p.y-p.z-(p.vy-p.vz)*.028);
        box(f,'#fff6b8',p.x,p.y-p.z);continue;
      }
      if(p.kind==='star'){
        box(f,'#fff291',p.x-2,p.y-p.z,5,1);box(f,'#fffef1',p.x,p.y-p.z-2,1,5);continue;
      }
      box(f,p.kind==='leaf'?'#77ac46':p.kind==='cloth'?(p.seed<.5?'#fff8cd':'#ed584f'):p.kind==='chip'?(p.seed<.5?'#c88042':'#fcbd69'):p.kind==='sand'?'#d9b670':'#fff',p.x,p.y-p.z,p.kind==='chip'?4:1+p.seed*2,2);
    }
    f.globalAlpha=1;
    w.bursts.paint(f,w);
    for(const m of w.flashes){
      const {angle,age,seed}=m,dx=cos(angle),dy=sin(angle)*.72;
      const {x,y}=age<.085&&w.armed&&m.gun===w.gun&&cos(w.angle-angle)>.95?
        actor.muzzle(w,this.buried):m;
      const strength=m.gun==='scatter'?1.5:m.gun==='ak'?1.15:1;
      for(let i=0;i<5;i++){
        const d=(i+3)*age*8,drift=sin(seed+i*5)*age*21;
        f.globalAlpha=.32*ease(.35,.03,age);
        oval(f,i%2?'#9e94a0':'#efe2c4',x+dx*d+drift,y+dy*d-age*32,1+d*.22,1+d*.15);
      }
      if(age>.085)continue;
      const glow=ease(.085,.01,age);
      f.globalAlpha=glow*.23;
      oval(f,'#ffae43',x,y,19*strength,14*strength);
      f.globalAlpha=glow;
      for(let i=-2;i<=2;i++){
        const a=angle+i*.46+sin(i+seed)*.09;
        const d=(i===0?19:6+3*cos(seed+i))*glow*strength;
        line(f,'#ff8025',x-1,y-1,x+cos(a)*d-1,y+sin(a)*d*.72-1,3);
        line(f,'#ffeb79',x,y,x+cos(a)*d*.84,y+sin(a)*d*.59,2);
      }
      line(f,'#fffde4',x-1,y-1,x+dx*8*glow,y+dy*8*glow,3);
    }
    f.globalAlpha=1;
    if(w.rescue?.storm)weather(f,w,x,y,W,H);
    if(w.watch?.dusk){
      const wash=f.createLinearGradient(0,y,0,y+H);
      wash.addColorStop(0,'#2b235779');wash.addColorStop(.58,'#49285043');wash.addColorStop(1,'#e8723644');
      f.globalAlpha=w.watch.dusk;f.fillStyle=wash;f.fillRect(x,y,W,H);f.globalAlpha=1;
    }
    for(const q of w.shots){
      const spread=q.gun==='scatter',rapid=q.gun==='ak';
      const len=min(q.distance,spread?4:rapid?17:12);
      const x0=q.x-cos(q.angle)*len,y0=q.y-sin(q.angle)*len*.72-q.z;
      line(f,spread?'#ff6539':rapid?'#dc7627':'#ffb949',x0,y0,q.x,q.y-q.z,2);
      line(f,rapid?'#ffdd82':'#fff8bd',x0,y0,q.x,q.y-q.z);
      if(spread)box(f,'#ffefd2',q.x-1,q.y-q.z-1,2,2);
    }
  }
  private positionActor(w:World,x:number,y:number,footX:number,footY:number,lift:number,snow?:SnowSurface){
    const {W,H,actor}=this;
    actor.paint(w);
    const seat=w.buggy?.driving?this.vehicle!.seat:{x:0,y:0};
    const sink=w.immersion;
    const sy=footY+seat.y-y-lift+(snow?snow.buried*.5:sink);
    const s=ACTOR;
    const svg=actor.svg,scale=this.root.clientWidth/W;
    svg.style.opacity=w.revive?String(w.revive*.7):w.invulnerable&&sin(w.time*32)>0?'.48':'1';
    svg.style.width=160*s*scale+'px';
    svg.style.height=176*s*scale+'px';
    svg.style.transform='translate3d('+((footX+seat.x-x-80*s)*scale)+'px,'+(sy*this.root.clientHeight/H-136*s*scale)+'px,0)';
    if(snow)actor.occlude(snow.cover,snow.height-snow.buried+snow.lift,s);
    svg.style.clipPath=sink-w.z>1?'inset(0 0 '+clamp(40*s+sink-w.z-2,0,100)*scale+'px 0)':'none';
  }
}
