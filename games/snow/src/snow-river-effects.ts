import {projectAdventureY} from '../go/app/adventure-projection';
import {ICE_WATERLINE,riverCrossCurrent,riverCurrent,type IcePiece,type IcePoint,type SnowIceSheet} from './snow-ice-sheet';
import type {SnowRiverCrossing} from './snow-river-crossing';
import {clamp,ease} from './snow-route';

type View={x:number;y:number;w:number;h:number};
type Raster=View & {image:HTMLCanvasElement};
type IceStamp=Raster & {edge:IcePoint[]};
const snap=(n:number)=>Math.round(n/2)*2;
const depth=projectAdventureY(1);
function trace(c:CanvasRenderingContext2D,edge:IcePoint[],x:number,y:number){
  for(let i=0;i<edge.length;i++){
    const p=edge[i],u=x+p.x,v=y+projectAdventureY(p.y);
    if(i===0)c.moveTo(u,v);else c.lineTo(u,v);
  }
  c.closePath();
}

export class SnowRiverEffects{
  private water:HTMLCanvasElement|null=null;
  private waterLayer:HTMLCanvasElement|null=null;
  private maskLayer:HTMLCanvasElement|null=null;
  private readonly stamps=new WeakMap<IcePiece,IceStamp>();
  private waterMask:{sheet:SnowIceSheet;revision:number;key:string;raster:Raster|null}|null=null;
  constructor(private readonly drawSheet:(c:CanvasRenderingContext2D,view:View)=>void){}

  private stamp(piece:IcePiece){
    const known=this.stamps.get(piece);
    if(known?.edge===piece.edge)return known;
    const x=2*Math.floor((piece.homeX-piece.radius-12)/2);
    const y=2*Math.floor((projectAdventureY(piece.homeY-piece.radius)-12)/2);
    const w=2*Math.ceil(((piece.homeX+piece.radius+20)-x)/2);
    const h=2*Math.ceil(((projectAdventureY(piece.homeY+piece.radius)+20)-y)/2);
    const image=document.createElement('canvas');
    image.width=w/2;image.height=h/2;
    const c=image.getContext('2d')!;
    c.imageSmoothingEnabled=false;
    c.setTransform(.5,0,0,.5,-x*.5,-y*.5);
    const thickness=piece.chip?3:4+piece.strength*6;
    const z=projectAdventureY(piece.homeY);
    c.beginPath();trace(c,piece.edge,piece.homeX,z+thickness);c.fillStyle='#426b7c';c.fill();
    c.beginPath();trace(c,piece.edge,piece.homeX,z+thickness*.42);c.fillStyle='#739cad';c.fill();
    c.save();
    c.beginPath();trace(c,piece.edge,piece.homeX,z);c.clip();
    this.drawSheet(c,{x,y,w,h});
    c.beginPath();
    for(let i=0;i<piece.edge.length;i++){
      const p=piece.edge[i],q=piece.edge[(i+1)%piece.edge.length];
      if(q.x-p.x+(q.y-p.y)*.45<4)continue;
      c.moveTo(piece.homeX+p.x,z+projectAdventureY(p.y));c.lineTo(piece.homeX+q.x,z+projectAdventureY(q.y));
    }
    c.strokeStyle='#e7f2efad';c.lineWidth=2;c.stroke();
    c.restore();
    const stamp={x,y,w,h,image,edge:piece.edge};
    this.stamps.set(piece,stamp);
    return stamp;
  }

  private paintFloe(c:CanvasRenderingContext2D,piece:IcePiece){
    const stamp=this.stamp(piece);
    c.save();
    c.globalAlpha=1-ease(.06,.96,piece.submerged)*.96;
    const a=Math.cos(piece.angle),b=Math.sin(piece.angle),yScale=1-piece.tiltY/depth;
    c.transform(a,b*depth*yScale-a*piece.tiltX,-b/depth,a*yScale+b/depth*piece.tiltX,
      piece.x,projectAdventureY(piece.y)-piece.bob);
    c.drawImage(stamp.image,stamp.x-piece.homeX,stamp.y-projectAdventureY(piece.homeY),stamp.w,stamp.h);
    c.restore();
  }

  private openings(ice:SnowIceSheet,v:View){
    const cell=236,left=Math.floor(v.x/cell)*cell,top=Math.floor(v.y/cell)*cell;
    const right=Math.ceil((v.x+v.w)/cell)*cell,bottom=Math.ceil((v.y+v.h)/cell)*cell;
    const key=left+'/'+top+'/'+right+'/'+bottom;
    const known=this.waterMask;
    if(known?.sheet===ice&&known.revision===ice.revision&&known.key===key)return known.raster;
    const image=this.maskLayer??(this.maskLayer=document.createElement('canvas'));
    const w=right-left+4,h=bottom-top+4,x=left-2,y=top-2;
    if(image.width!==w/2||image.height!==h/2){image.width=w/2;image.height=h/2;}
    const c=image.getContext('2d')!;
    c.setTransform(.5,0,0,.5,-x*.5,-y*.5);
    c.clearRect(x,y,w,h);
    c.beginPath();
    let hasWater=false;
    for(const piece of ice.pieces){
      if(!piece.free||piece.homeX<left-265||piece.homeX>right+265)continue;
      const z=projectAdventureY(piece.homeY);
      if(z<top-227||z>bottom+227)continue;
      trace(c,piece.origin,piece.homeX,z);hasWater=true;
    }
    if(hasWater){c.fillStyle='#fff';c.fill();}
    const raster=hasWater?{image,x,y,w,h}:null;
    this.waterMask={sheet:ice,revision:ice.revision,key,raster};
    return raster;
  }

  paint(c:CanvasRenderingContext2D,v:View,run:SnowRiverCrossing,calm:boolean){
    if(!run.crackOrigin)return;
    const {ice}=run;
    if(run.broken){
      const holes=this.openings(ice,v);
      if(holes)this.paintWater(c,v,run,calm,holes);
      for(const piece of ice.moving){
        if(piece.submerged<ICE_WATERLINE&&this.visible(piece,v))this.paintFloe(c,piece);
      }
    }
    this.cracks(c,v,run);
    this.pressureCracks(c,v,run);
  }

  private pressureCracks(c:CanvasRenderingContext2D,v:View,run:SnowRiverCrossing){
    const point=run.crackOrigin;
    const age=run.age;
    if(!point||age<0||age>1.46)return;
    const {x}=point,y=projectAdventureY(point.y);
    if(x<v.x-88||x>v.x+v.w+88||y<v.y-72||y>v.y+v.h+72)return;
    c.save();
    c.globalAlpha=ease(.01,.13,age)*(1-ease(.57,1.46,age))*.83;
    c.beginPath();
    for(let i=0;i<5;i++){
      const angle=i*2.39+point.x*.017;
      const bend=(i%2?1:-1)*.52;
      const length=(21+i*9)*ease(i*.034,.29+i*.039,age);
      if(length<2)continue;
      const dx=Math.cos(angle),dy=Math.sin(angle)*depth;
      const u=x+dx*length*.48,w=y+dy*length*.48;
      c.moveTo(x,y);c.lineTo(u,w);
      c.lineTo(u+Math.cos(angle+bend)*length*.29,w+Math.sin(angle+bend)*length*.24);
      c.lineTo(u+dx*length*.53,w+dy*length*.56);
      if(length>17){
        c.moveTo(u,w);
        c.lineTo(u+Math.cos(angle-bend*2)*length*.39,w+Math.sin(angle-bend*2)*length*.31);
      }
    }
    c.strokeStyle='#accbd7';c.lineWidth=2.8;c.stroke();
    c.strokeStyle='#3c6576';c.lineWidth=1.25;c.stroke();
    c.restore();
  }

  private paintWater(c:CanvasRenderingContext2D,v:View,run:SnowRiverCrossing,calm:boolean,mask:Raster){
    const image=this.waterLayer??(this.waterLayer=document.createElement('canvas'));
    const x=Math.floor(v.x/2)*2,y=Math.floor(v.y/2)*2;
    const w=Math.ceil((v.x+v.w-x)/2),h=Math.ceil((v.y+v.h-y)/2);
    if(image.width<w||image.height<h){
      image.width=Math.max(image.width,Math.ceil(w/32)*32);
      image.height=Math.max(image.height,Math.ceil(h/32)*32);
    }
    const water=image.getContext('2d')!;
    water.globalAlpha=1;
    water.globalCompositeOperation='source-over';
    water.imageSmoothingEnabled=false;
    water.setTransform(.5,0,0,.5,-x*.5,-y*.5);
    water.clearRect(x,y,image.width*2,image.height*2);
    this.openWater(water,{x,y,w:w*2,h:h*2},run,calm);
    water.globalAlpha=1;
    for(const piece of run.ice.moving)if(piece.submerged>=ICE_WATERLINE&&this.visible(piece,v))this.paintFloe(water,piece);
    this.waveFronts(water,v,run,calm);
    this.ripples(water,v,run);
    water.setTransform(1,0,0,1,0,0);
    water.globalCompositeOperation='destination-in';
    water.drawImage(mask.image,(x-mask.x)/2,(y-mask.y)/2,w,h,0,0,w,h);
    c.drawImage(image,0,0,w,h,x,y,w*2,h*2);
  }

  private visible(piece:IcePiece,v:View){
    return piece.right>=v.x-14&&piece.left<=v.x+v.w+14
      &&projectAdventureY(piece.bottom)>=v.y-29&&projectAdventureY(piece.top)<=v.y+v.h+36;
  }

  private texture(){
    if(this.water)return this.water;
    const tile=document.createElement('canvas');
    tile.width=192;tile.height=88;
    const c=tile.getContext('2d',{alpha:false})!;
    const ramp=[[36,73,84],[43,82,97],[49,92,107],[57,103,117],[64,116,130],[81,133,148],[96,148,160]];
    const pixels=c.createImageData(tile.width,tile.height),data=pixels.data;
    for(let y=0;y<tile.height;y++)for(let x=0;x<tile.width;x++){
      const u=x*Math.PI/96,v=y*Math.PI/44;
      const swirl=Math.sin(u+v+1.36*Math.sin(v)+.52*Math.sin(2*u-v));
      const rip=Math.sin(2*u-5*v+.47*Math.cos(3*u+v))+.48*Math.cos(u+4*v+.41*Math.sin(u-2*v));
      const n=(Math.imul(x+3271,1597334677)^Math.imul(y+11,3812015801))>>>29;
      const i=clamp(Math.round(2.45+swirl*1.13+rip*.84+(n-3)*.10),0,6);
      const [r,g,b]=ramp[i],p=(y*tile.width+x)*4;
      data[p]=r;data[p+1]=g;data[p+2]=b;data[p+3]=255;
    }
    c.putImageData(pixels,0,0);
    this.water=tile;
    return tile;
  }

  private openWater(c:CanvasRenderingContext2D,v:View,run:SnowRiverCrossing,calm:boolean){
    const tile=this.texture(),w=384,h=176;
    const drift=snap(run.seconds*27);
    for(let b=Math.floor(v.y/h)*h;b<v.y+v.h;b+=h){
      const head=Math.floor((v.x-drift)/w)*w+drift;
      for(let x=head;x<v.x+v.w;x+=w)c.drawImage(tile,x,b,w+1,h+1);
    }
    c.fillStyle='#add2df';
    const spacing=calm?135:96;
    for(let row=Math.floor(v.y/39);row*39<v.y+v.h;row++){
      const current=riverCurrent(run.seconds*.12,v.x,row*39/depth);
      const phase=run.seconds*(current*.71+13)+row*53;
      for(let x=Math.floor((v.x-phase)/spacing)*spacing+phase;x<v.x+v.w+20;x+=spacing){
        const y=snap(row*39+12*Math.sin(x*.022-row*.83+run.seconds*.91));
        const wave=.5+.5*Math.sin(x*.034+run.seconds*1.35+row);
        c.globalAlpha=.12+wave*.57;
        c.fillRect(snap(x),y,7+Math.round(wave*33),2);
        if(wave>.69)c.fillRect(snap(x-8),y+3,10+Math.round(wave*9),2);
      }
    }
  }

  private ripples(c:CanvasRenderingContext2D,v:View,run:SnowRiverCrossing){
    const speed=riverCurrent(run.seconds,v.x+v.w*.5,(v.y+v.h*.5)/depth);
    for(const burst of run.bursts){
      if(burst.kind!=='wake'&&burst.kind!=='impact')continue;
      const age=run.seconds-burst.at,y=projectAdventureY(burst.y);
      const swim=burst.kind==='wake',life=swim?.94:1.41;
      if(age>=life||burst.x<v.x-134||burst.x>v.x+v.w+134||y<v.y-100||y>v.y+v.h+100)continue;
      const x=burst.x+age*speed,radius=(9+age*(swim?54:92))*burst.power;
      c.globalAlpha=(1-ease(.09,life,age))*(swim?.62:.65);
      c.strokeStyle='#bedee4';c.lineWidth=swim?2:2.6;
      c.beginPath();
      if(swim){
        const dx=Math.cos(burst.angle),dy=Math.sin(burst.angle)*depth;
        const u=x-dx*radius*.55,z=y-dy*radius*.55;
        c.moveTo(u-dx*radius*.55-dy*radius,z-dy*radius*.55+dx*radius*.48);
        c.quadraticCurveTo(u-dy*radius*.41,z+dx*radius*.14,u,z);
        c.quadraticCurveTo(u+dy*radius*.41,z-dx*radius*.14,u-dx*radius*.55+dy*radius,z-dy*radius*.55-dx*radius*.48);
      }else{
        c.ellipse(x,y,radius,Math.max(1,radius*.48),-.08,age*2,age*2+Math.PI*1.78);
      }
      c.stroke();
    }
    c.globalAlpha=1;
  }

  private waveFronts(c:CanvasRenderingContext2D,v:View,run:SnowRiverCrossing,calm:boolean){
    for(const wave of run.ice.swells){
      const age=run.seconds-wave.at;
      if(age<0||age>=wave.duration)continue;
      const r=wave.front+age*132,x=wave.x+wave.vx*age,y=projectAdventureY(wave.y+wave.vy*age);
      if(x+r<v.x||x-r>v.x+v.w||y+r*depth<v.y||y-r*depth>v.y+v.h)continue;
      const opacity=(1-age/wave.duration)**1.37*Math.min(.92,wave.height*.166);
      const twist=wave.x*.028+age*.64;
      const flat=r*depth;
      c.globalAlpha=opacity*.71;
      c.strokeStyle='#203f52';c.lineWidth=9;
      c.beginPath();c.ellipse(x,y+3,r,flat,0,twist,twist+Math.PI*2);c.stroke();
      c.globalAlpha=opacity;
      c.strokeStyle='#b9dae1';c.lineWidth=3.5;
      c.beginPath();c.ellipse(x,y,r,flat,0,twist+.11,twist+1.51);
      c.moveTo(x+r*Math.cos(twist+2.03),y+flat*Math.sin(twist+2.03));
      c.ellipse(x,y,r,flat,0,twist+2.03,twist+4.54);
      c.stroke();
      c.fillStyle='#d9eae8';
      for(let i=0;i<(calm?12:24);i++){
        const a=twist+i*2.399;
        const gap=(.85+.22*Math.sin(i*17.53+age*2.6));
        if(gap<.82)continue;
        const u=snap(x+r*gap*Math.cos(a)),w=snap(y+flat*gap*Math.sin(a));
        c.fillRect(u,w,2+(i%5)*2,2);
      }
    }
    c.globalAlpha=1;
  }

  private cracks(c:CanvasRenderingContext2D,v:View,run:SnowRiverCrossing){
    for(const piece of run.ice.pieces){
      if(piece.free||run.seconds<piece.warnAt||piece.right<v.x||piece.left>v.x+v.w
        ||projectAdventureY(piece.bottom)<v.y||projectAdventureY(piece.top)>v.y+v.h)continue;
      const front=clamp((run.seconds-piece.warnAt)/Math.max(.15,piece.releaseAt-piece.warnAt),0,1);
      const length=piece.origin.length;
      const n=Math.max(1,Math.floor(front*length));
      const lead=Math.floor(n*(.33+(piece.id%9)*.043));
      const first=piece.crackTip;
      const height=projectAdventureY(piece.homeY);
      c.beginPath();
      for(let i=-lead;i<=n-lead;i++){
        const point=piece.origin[(i+first+length)%length];
        const x=piece.homeX+point.x,y=height+projectAdventureY(point.y);
        if(i===-lead)c.moveTo(x,y);else c.lineTo(x,y);
      }
      c.strokeStyle='#c9e6ea';c.lineWidth=3.8;c.stroke();
      c.strokeStyle='#315665';c.lineWidth=1.6+front*.7;c.stroke();
      if(front>.35){
        const fork=piece.origin[(first+Math.floor((n-lead)*.64))%length];
        c.beginPath();c.moveTo(piece.homeX+fork.x,height+projectAdventureY(fork.y));
        c.lineTo(piece.homeX+fork.x*.83+7,height+projectAdventureY(fork.y*.72));
        c.lineTo(piece.homeX+fork.x*(.81-front*.26)-4,height+projectAdventureY(fork.y*(.77-front*.18)));
        c.strokeStyle='#587d8d';c.lineWidth=1.3;c.stroke();
      }
    }
  }

  splash(c:CanvasRenderingContext2D,v:View,fit:number,run:SnowRiverCrossing,calm:boolean){
    c.save();c.scale(fit,fit);c.translate(-v.x,-v.y);
    let remaining=calm?112:230;
    for(let k=run.bursts.length-1;k>=0&&remaining>0;k--){
      const burst=run.bursts[k];
      if(burst.kind==='crack')continue;
      const age=run.seconds-burst.at,y=projectAdventureY(burst.y);
      if(burst.x<v.x-190||burst.x>v.x+v.w+190||y<v.y-150||y>v.y+v.h+150)continue;
      const sink=burst.kind==='sink',swim=burst.kind==='wake',fall=burst.kind==='splash';
      const grit=burst.kind==='break'||burst.kind==='chip'||burst.kind==='impact'||burst.kind==='stress';
      const big=sink&&burst.power>.84;
      const duration=big?1.37:swim?.59:grit?.86:1.18;
      if(age>=duration)continue;
      const fade=1-ease(duration*.31,duration,age);
      c.globalAlpha=fade*(grit?.81:.91);
      const drift=riverCurrent(burst.at,burst.x,burst.y),cross=riverCrossCurrent(burst.at,burst.x,burst.y);
      const directionX=Math.cos(burst.angle),directionY=Math.sin(burst.angle)*depth;
      const target=big?(calm?37:71):sink?(calm?17:32):fall?(calm?20:38):swim?(calm?4:9):burst.kind==='break'?18:8;
      const count=Math.min(target,remaining);
      for(let i=0;i<count;i++){
        const phi=i*2.399+burst.seed;
        const signed=(i*37%67)/66-.5;
        const strand=swim?0:burst.span*signed*(fall?.33:1.29);
        const velocity=(21+(i*37%83))*(sink?1.25:1)*burst.power;
        const t=age-i%11*(big?.016:.011);
        if(t<0)continue;
        const extrusion=(big?288:sink?239:fall?260:swim?83:133)+i%11*(sink?13:8);
        const rise=t*extrusion*Math.max(.47,burst.power)-t*t*(grit?370:319);
        if(rise<0)continue;
        const push=swim?-25:fall?55:0;
        const x=snap(burst.x+directionX*strand+(Math.cos(phi)*velocity+drift*.64+directionX*push)*t);
        const z=snap(y+directionY*strand+(Math.sin(phi)*velocity*.64+cross+directionY*push)*t-rise);
        const size=i%7===0?6:i%3===0?4:2;
        c.fillStyle=i%4===0?'#a1c8d6':i%7===0?'#e7f2ef':'#d4e8eb';
        c.fillRect(x,z,size,Math.max(2,size*(i%3===0?1.15:.66)));
        if(i%9===1&&(sink||fall)){
          c.fillStyle='#96bac86a';
          c.fillRect(x-2,z+4,size,4);
        }
        remaining--;
      }
      if(big&&!calm){
        const mist=ease(.10,.34,age)*(1-ease(.49,1.22,age));
        c.globalAlpha=mist*.21;
        c.fillStyle='#d9eaf0';
        for(let i=0;i<34;i++){
          const spread=(22+age*85)*Math.sin(i*1.98+burst.seed);
          const x=snap(burst.x+spread+drift*age);
          const z=snap(y-19-Math.sin(i*5.31)**2*(18+age*45)+age*15);
          c.fillRect(x,z,3+i%4*3,2+i%3*3);
        }
      }
    }
    c.restore();
  }
}
