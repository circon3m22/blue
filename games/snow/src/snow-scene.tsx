import {Actor} from '../lab/actor';
import { forwardRef, memo } from 'react';
import { AnimatedAdventureKnopik } from '../go/app/knopik-adventure-art';
import { snowKnopikArtwork } from './snow-knopik-art';
import { snowKnopikMotion } from './snow-knopik-motion';
import { KnopikAnimator } from '../go/app/knopik-adventure-animation';
import { desktopCamera } from '../go/app/desktop-layout';
import { projectAdventureY } from '../go/app/adventure-projection';
import { StreetProp, streetPalette } from '../go/app/neighborhood-props';
import { HUT, props, ridgeY, WORLD, type Prop } from './snow-map';
import { clamp, ease, LOG } from './snow-route';
import { FallenSpruce } from './pass-features';
import { drawWildlife } from './snow-life';
import { SnowEffects } from './snow-effects';
import { SnowAvalanchePainter } from './snow-avalanche';
import { AVALANCHE_TRIGGER, GORGE_SLOPE } from './gorge-avalanche';
import type { SnowEngine } from './snow-engine';
import { BlizzardPainter } from './blizzard.js';
import { WindsockArt } from './alpine-props';
import { ShelterArt, shelterSprites, type ShelterLayer } from './shelter-art';
import { SnowPanorama } from './snow-panorama';
import { SnowTimberline } from './snow-timberline';
import { SnowScenery } from './snow-scenery';
import { SkiBoardArt, SkiPoleArt, SnowSkiDetails } from './snow-ski-art';
import { SnowGroundPainter } from './snow-ground';
import { SnowAtmosphere, type SnowWeather } from './snow-atmosphere';

const ACTOR_TOP=-270,ACTOR_HEIGHT=310;
const winter = {...streetPalette(false),
  seam:'#8797ad', trim:'#e3e3d8', shadow:'#677c92', wood:'#826652', wall:'#e3d1a7', night:true};
type StreetKind=Extract<Prop['kind'],'lamp'|'bench'|'windsock'>;
const streetProps=[...new Map(props.filter((p):p is Prop & {kind:StreetKind}=>p.kind==='lamp'||p.kind==='bench'||p.kind==='windsock').map(p=>[p.kind+'-'+p.variant,p])).values()];
function StreetSprite({kind,variant,prefix}:{kind:StreetKind;variant:number;prefix:string}) {
  if(kind==='windsock')return <WindsockArt/>;
  return <>
    {kind==='lamp'&&<>
      <defs><radialGradient id={prefix+'-glow'}><stop stopColor="#ffde99" stopOpacity=".48"/><stop offset="1" stopColor="#ffd097" stopOpacity="0"/></radialGradient></defs>
      <ellipse cy="2" rx="74" ry="16" fill={'url(#'+prefix+'-glow)'}/><circle cy="-116" r="52" fill={'url(#'+prefix+'-glow)'}/>
    </>}
    <g transform="scale(1 .82)">
      <StreetProp p={winter} object={{id:kind,kind,x:0,y:0,variant}}/>
      {kind==='bench'&&<path d="M-65-51h128v5h-36v2H4v-2h-63v2h-6ZM-57-19h111v4H17v2H-58Z" fill="#ecf1e9"/>}
      {kind==='lamp'&&<path d="M-23-167h47v6H6v2h-28Z" fill="#eef2ea"/>}
    </g>
  </>;
}

const iceCrystals=Array.from({length:54},(_,i)=>{
  const side=i%4,track=(i*173%968)+16;
  const x=side<2?track:side===2?11:989,y=side>=2?track:side===0?13:987;
  const rotation=[0,180,-90,90][side];
  const reach=24+(i*47)%92;
  return {x,y,rotation,reach};
});

function RiverFrost(){
  return <svg className="snow-river-frost" aria-hidden="true" viewBox="0 0 1000 1000" preserveAspectRatio="none" shapeRendering="crispEdges">
    <g fill="#e1f4f7" fillOpacity=".87">
      {iceCrystals.map(({x,y,rotation,reach},i)=><path key={i} transform={`translate(${x} ${y}) rotate(${rotation})`}
        d={`M-8 0h15v${reach*.32}h-4v${reach*.24}h5v4H2v${reach*.34}h-3v-${reach*.38}h-4v-4h5v-${reach*.24}h-5V0Z`}/>)}
    </g>
    <g stroke="#c1dfe9" strokeWidth="3" strokeOpacity=".78" fill="none">
      <path d="M0 56h24v18h20v48h26v29h16v33m-42-66h29v-23h37v-19h24M990 2v38h-25v34h-31v36h-27v27h-17m53-65h-19v-27h-39"/>
      <path d="M8 981h32v-26h31v-29h29v-17h11v-43m-77 89v-40h-21m979 22h-35v-21h-25v-51h-22v-28h-28m58 94v-21h24v-22h25"/>
    </g>
  </svg>;
}

export const SnowScene=memo(forwardRef<SVGSVGElement,SnowWeather & {prefix:string}>(function SnowScene({prefix,night,blizzard},ref){
 return <>
   <div data-snow-landscape="" data-snow-night={night} aria-hidden="true">
     <canvas data-snow-world=""/>
     <svg data-snow-character="" width="220" height={ACTOR_HEIGHT} viewBox={`-110 ${ACTOR_TOP} 220 ${ACTOR_HEIGHT}`} shapeRendering="crispEdges">
       <defs><mask id={prefix+'-snow-lip'} maskUnits="userSpaceOnUse" style={{maskType:"luminance"}} x="-110" y={ACTOR_TOP} width="220" height={ACTOR_HEIGHT}>
         <rect x="-110" y={ACTOR_TOP} width="220" height={ACTOR_HEIGHT} fill="white"/><path data-snow-lip="" fill="black"/>
       </mask></defs>
       <g data-snow-body="" data-snow-mask={prefix+'-snow-lip'}>
         <path data-jump-shadow="" d="M-20-3h40v2h5v5h-5v3h-40V4h-5V-1h5Z" fill="#20232e" fillOpacity=".33"/>
         <g data-neighborhood-player=""><g data-snow-pose="">
           <AnimatedAdventureKnopik artwork={snowKnopikArtwork} skiBoard={<SkiBoardArt/>} skiPole={<SkiPoleArt/>}/>
         </g></g>
       </g>
     </svg>
     <canvas data-snow-front=""/>
     <svg data-shake-cloud="" width="1" height="1" shapeRendering="crispEdges"><path fill="#aac0cf"/><path fill="#f3f5ec"/></svg>
     <div id="world" hidden><canvas id="base"/><canvas id="props"/><Actor/><canvas id="front"/></div>
     <canvas data-snow-weather=""/>
     <RiverFrost/>
     <div className="snow-river-hurt"/>
   </div>
   <svg ref={ref} data-snow-scene="" className="neighborhood-scene" viewBox="760 115 960 640" preserveAspectRatio="xMidYMid slice"
     role="img" aria-label={`Северный перевал. ${night?'Ночь':'День'}. ${blizzard?'Метель':'Тихий снегопад'}`}/>
   <svg data-sprite-templates="" width="0" height="0" aria-hidden="true">
     <defs>
       <g data-sprite="log-0" data-bounds="-145 -67 290 94"><FallenSpruce/></g>
       {streetProps.map(({kind,variant})=><g key={kind+variant} data-sprite={kind+'-'+variant} data-bounds={kind==='lamp'?'-78 -178 156 203':'-80 -125 160 147'}><StreetSprite kind={kind} variant={variant} prefix={prefix}/></g>)}
       {(Object.keys(shelterSprites) as ShelterLayer[]).map(layer=><g key={layer} data-sprite={layer} data-bounds={shelterSprites[layer].join(' ')}><ShelterArt layer={layer}/></g>)}
     </defs>
   </svg>
 </>;
}));

function put(node:Element|null,key:string,value:string|number){
  const next=String(value);if(node&&node.getAttribute(key)!==next)node.setAttribute(key,next);
}
export class SnowRenderer {
  private readonly atmosphere=new SnowAtmosphere();
  private readonly timberline=new SnowTimberline();
  private readonly effects:SnowEffects;
  private readonly skiDetails:SnowSkiDetails;
  private readonly avalanche:SnowAvalanchePainter;
  private landscape:HTMLDivElement;
  private weather:BlizzardPainter;
  private back:CanvasRenderingContext2D;
  private front:CanvasRenderingContext2D;
  private screen={w:480,h:520,left:0,top:0,fullWidth:480,fullHeight:520};
  private pose:SVGGElement;
  private lip:Element;
  private body:Element;
  private mask:string;
  private shadow:Element;
  private panorama:SnowPanorama;
  private scenery:SnowScenery;
  private ground:SnowGroundPainter;
  private powder:SVGSVGElement;
  private powderPaths:SVGPathElement[];
  private character:SVGSVGElement;
  private readonly animator:KnopikAnimator;
  private camera={x:0,y:0,zoom:1,leadY:.57,time:-1};
  private sized=false;
  private shakeSerial=-1;
  private shakeAt=-5;
  private origin={x:0,y:0};

  constructor(private scene:SVGSVGElement,private calm=false,private desktop=false,private reducedMotion=false){
    const parent=scene.parentElement!;
    this.landscape=parent.querySelector('[data-snow-landscape]')!;
    this.effects=new SnowEffects(calm);
    this.skiDetails=new SnowSkiDetails(calm);
    this.avalanche=new SnowAvalanchePainter(calm);
    this.panorama=new SnowPanorama();
    this.ground=new SnowGroundPainter();
    this.back=this.landscape.querySelector<HTMLCanvasElement>('[data-snow-world]')!.getContext('2d',{alpha:false})!;
    this.front=this.landscape.querySelector<HTMLCanvasElement>('[data-snow-front]')!.getContext('2d')!;
    this.powder=this.landscape.querySelector('[data-shake-cloud]')!;
    this.powderPaths=Array.from(this.powder.querySelectorAll('path'));
    this.scenery=new SnowScenery(parent.querySelector('[data-sprite-templates]')!,calm);
    this.weather=new BlizzardPainter(this.landscape.querySelector('[data-snow-weather]')!,HUT,calm);
    this.pose=this.landscape.querySelector('[data-snow-pose]')!;
    this.character=this.landscape.querySelector('[data-snow-character]')!;
    this.animator=new KnopikAnimator(this.character.querySelector('[data-neighborhood-player]'),snowKnopikMotion);
    this.lip=this.character.querySelector('[data-snow-lip]')!;
    this.body=this.character.querySelector('[data-snow-body]')!;
    this.mask='url(#'+this.body.getAttribute('data-snow-mask')+')';
    this.shadow=this.character.querySelector('[data-jump-shadow]')!;
  }
  resize(width:number,height:number){
    if(width<=0||height<=0)return false;
    const viewport=this.scene.getBoundingClientRect();
    const layout=this.scene.closest('.adventure-layout')!.getBoundingClientRect();
    const screen={w:width,h:height,left:layout.left-viewport.left,top:layout.top-viewport.top,
      fullWidth:layout.width,fullHeight:layout.height};
    if(this.sized&&this.screen.w===screen.w&&this.screen.h===screen.h&&this.screen.left===screen.left
      &&this.screen.top===screen.top&&this.screen.fullWidth===screen.fullWidth&&this.screen.fullHeight===screen.fullHeight)return false;
    this.screen=screen;
    Object.assign(this.landscape.style,{left:this.screen.left+'px',top:this.screen.top+'px',width:layout.width+'px',height:layout.height+'px'});
    this.weather.resize(layout.width,layout.height);
    this.sized=layout.width>0&&layout.height>0;
    return this.sized;
  }
  paint(engine:SnowEngine,settings:SnowWeather & {manualWeather?:boolean},snap=false,now=performance.now()){
    if(!this.sized)return;
    const screen=this.screen,run=engine.skiRun,river=engine.riverRun;
    const desktop=desktopCamera(screen.w,screen.h);
    const camera=this.camera,pose=engine.renderPose(snap);
    const {x:playerX,y:playerY}=pose.player,projectedY=projectAdventureY(playerY);
    const reset=snap||camera.time<0;
    const elapsed=reset?0:clamp((now-camera.time)/1000,0,.09);
    camera.time=now;
    const riverView=this.reducedMotion?0:engine.riverFraming;
    const reveal=this.calm?0:river?.cameraReveal??0;
    const zoom=engine.framing*(engine.inside?(this.desktop?.76:.81):1+riverView*.089+reveal*.093);
    const zoomStep=reset||this.reducedMotion?1:1-Math.exp(-elapsed*10.4);
    camera.zoom+=(zoom-camera.zoom)*zoomStep;
    const width=(this.desktop?desktop.width:480)*camera.zoom;
    const height=(this.desktop?desktop.height:Math.max(220,Math.min(880,480*screen.h/screen.w)))*camera.zoom;
    const lead=.44+(clamp(camera.zoom,.72,1)-.72)*.06/.28;
    const gorge=engine.gorgeFraming;
    const viewOfSlope=clamp((GORGE_SLOPE.x-96-playerX)*.58,-36,124)*gorge*ease(LOG.y+52,LOG.y+143,playerY);
    const skiing=run?.onSkis&&!run.finished;
    const iceShock=this.calm?0:river?.cameraShock??0;
    const glanceX=skiing?clamp(run.vx*.22,-width*.13,width*.13):0;
    const glanceY=skiing?Math.min(height*.21,Math.max(0,run.vy)*.58):0;
    const follow=reset||this.reducedMotion?1:1-Math.exp(-elapsed*(10.3+(skiing?ease(145,450,run.speed)*4:0)));
    camera.x+=(playerX+viewOfSlope+glanceX+iceShock-camera.x)*follow;
    camera.y+=(projectedY+Math.max(glanceY,Math.min(height*.13,95)*riverView)+27*reveal+Math.abs(iceShock)*.52-camera.y)*follow;
    camera.leadY+=(.57+.065*gorge-camera.leadY)*follow;
    const box={x:clamp(camera.x-width*lead,-90,WORLD.w-width+90),
      y:clamp(camera.y-height*camera.leadY,-85,projectAdventureY(WORLD.h)-height+100),width,height};
    const fit=Math.max(screen.w/box.width,screen.h/box.height);
    const view={x:box.x+(box.width-screen.w/fit)*.5+screen.left/fit,
      y:box.y+(box.height-screen.h/fit)*.5+screen.top/fit,w:screen.fullWidth/fit,h:screen.fullHeight/fit};
    engine.wildlife.setView(view);
    const cssW=screen.fullWidth,cssH=screen.fullHeight;
    const chapter=settings.manualWeather?undefined:engine.storyWeather;
    const air=this.atmosphere.sample(engine.time,engine.player.x,engine.player.y,settings,chapter,engine.windSurge,engine.slopeWind,engine.forestCover);
    // Trees, rock sprites and the panorama use two projected units per
    // texel. Keep that detail on touch screens without rendering Retina copies.
    const worldScale=this.desktop?1:this.calm?.54:.64;
    this.beginFrame(this.back,cssW,cssH,false,worldScale);
    const snowHeight=river?river.surface:engine.inside?0:engine.wearingSkis?pose.surface:engine.field.height(playerX,playerY);
    const buried=river||engine.wearingSkis||engine.inside?0:Math.min(snowHeight*.36,pose.sink*(.22+pose.load*.14));
    let horizon=0;
    for(let i=0;i<5;i++)horizon=Math.max(horizon,projectAdventureY(ridgeY(view.x+view.w*i/4)));
    if(view.y<horizon+32){
      this.panorama.paint(view,box,fit);
      this.panorama.compose(this.back);
      this.timberline.draw(this.back,view,fit,1-ease(.81,.985,air.storm));
      this.atmosphere.horizon(this.back,view,fit,air);
    }else{
      this.back.fillStyle='#cad8dc';
      this.back.fillRect(0,0,cssW,cssH);
    }
    this.ground.paint(engine,view,fit,snap);
    this.ground.compose(this.back);
    this.skiDetails.drawWater(this.back,view,fit,engine);
    this.atmosphere.groundLight(this.back,view,fit,engine.inside,air);
    this.scenery.paint(engine,view,fit,snowHeight-buried+pose.lift,air,snap);
    this.scenery.composeBack(this.back);
    this.skiDetails.drawClumps(this.back,view,fit,engine,false);
    drawWildlife(this.back,engine,view,fit,air.darkness,false);
    if(engine.inside)this.effects.drawShelter(this.back,engine,view,fit,air,true);
    this.skiDetails.drawGear(this.back,view,fit,engine,false);
    const actorX=(playerX-view.x-110)*fit;
    const actorY=(projectedY-view.y+ACTOR_TOP)*fit;
    const position='translate3d('+actorX.toFixed(2)+'px,'+actorY.toFixed(2)+'px,0) scale('+fit+')';
    put(this.landscape,'data-snow-inside',String(engine.inside));
    put(this.landscape,'data-snow-airborne',String(engine.airborne));
    put(this.landscape,'data-river-swim',String(river?.swimming??false));
    const frost=(river?.frost??0).toFixed(2);
    if(this.landscape.style.getPropertyValue('--snow-river-frost')!==frost)this.landscape.style.setProperty('--snow-river-frost',frost);
    const hurt=((river?.hurtFlash??0)*(this.reducedMotion?.36:.75)).toFixed(2);
    if(this.landscape.style.getPropertyValue('--snow-river-hurt')!==hurt)this.landscape.style.setProperty('--snow-river-hurt',hurt);
    put(this.landscape,'data-snow-night',String(air.darkness>.02));
    const light=this.atmosphere.characterLight(playerX,playerY,engine.inside,air).toFixed(2);
    if(this.landscape.style.getPropertyValue('--snow-actor-light')!==light)this.landscape.style.setProperty('--snow-actor-light',light);
    if(this.character.style.transform!==position)this.character.style.transform=position;
    const animation=engine.animationState;
    animation.player=pose.player;
    animation.walkDistance=pose.gait;
    animation.time=engine.time;
    animation.windMotion=engine.inside?0:air.wind.strength;
    animation.snowShake=engine.shake;
    if(animation.gaitWeight!==undefined){
      animation.gaitWeight=Math.round(pose.weight*80)/80;
      animation.gaitLoad=Math.round(pose.load*48)/48;
    }
    if(animation.skiing){
      animation.skiing.suspension=Math.round(pose.suspension*40)/40;
      animation.skiing.air=pose.lift/48;
    }
    if(animation.skiing?.poleTips){
      const dx=engine.player.x-playerX,dy=projectAdventureY(engine.player.y-playerY)+pose.surface-engine.skiSurface;
      for(const tip of animation.skiing.poleTips){tip.x+=dx;tip.y+=dy;}
    }
    this.animator.paint(animation,this.reducedMotion,animation.movementAngle);
    const shake=engine.shake,swivel=shake&&!this.calm?Math.sin(shake*Math.PI*14)*Math.sin(shake*Math.PI):0;
    const pitch=this.reducedMotion?(run?.fallPose??0)*36:engine.jumpPitch;
    const age=engine.avalancheAge,flinch=!this.calm&&age>=1&&age<1.46&&Math.abs(engine.player.y-AVALANCHE_TRIGGER.y)<87
      ?ease(1,1.1,age)*(1-ease(1.14,1.46,age)):0;
    put(this.pose,'transform',`translate(${(swivel*2.7+flinch*1.5).toFixed(1)} ${(buried-snowHeight-pose.lift+flinch*2.5+(river?.depth??0)).toFixed(1)}) rotate(${(swivel*8+pitch+flinch*5).toFixed(1)} 0 -26)`);
    const shallow=snowHeight<8&&pose.sink<5&&engine.snowDepth<12;
    const cover=river?.swimming&&river.depth>4?{path:"M-105-4H105V43H-105Z",x:0,y:0}:river||engine.wearingSkis||engine.inside||shallow?null:this.ground.actorOcclusion(playerX,playerY,snowHeight-buried,pose.lift);
    if(cover?.path){
      put(this.lip,'d',cover.path);
      put(this.lip,'transform',`translate(${cover.x.toFixed(2)} ${cover.y.toFixed(2)})`);
      put(this.body,'mask',this.mask);
    }else if(this.body.hasAttribute('mask'))this.body.removeAttribute('mask');
    if(engine.airborne){
      const size=1-pose.lift/210;
      put(this.shadow,'transform',`translate(0 ${-snowHeight}) scale(${size.toFixed(2)})`);
      put(this.shadow,'opacity',size.toFixed(2));
    }
    const coat=Math.min(1,engine.coat*1.38).toFixed(2);
    if(this.pose.style.getPropertyValue('--snow-coat')!==coat)this.pose.style.setProperty('--snow-coat',coat);
    this.paintBurst(engine,snowHeight,view,fit);
    engine.journey?.paint(view,air.darkness,{x:playerX,y:projectedY,height:snowHeight,buried,lift:pose.lift,cover});
    this.weather.paint(engine,view,air,snap);
    // Both layers share the viewport origin and pixel grid. In particular,
    // a branch in front of Knopik is sampled once from tip to trunk.
    this.beginFrame(this.front,cssW,cssH,true,worldScale);
    this.scenery.composeFront(this.front);
    this.skiDetails.drawGear(this.front,view,fit,engine,true);
    this.avalanche.paint(this.front,engine,view,fit,air);
    this.skiDetails.drawClumps(this.front,view,fit,engine,true);
    drawWildlife(this.front,engine,view,fit,air.darkness,true);
    this.atmosphere.windowGlow(this.front,view,fit,engine.inside,air);
    this.scenery.drawPowder(this.front,view,fit,engine.time,air);
    if(!engine.inside)this.effects.drawShelter(this.front,engine,view,fit,air,false);
    if(!engine.wearingSkis)this.effects.drawAir(this.front,engine,view,fit,snowHeight-buried,air);
    this.skiDetails.drawSpray(this.front,view,fit,engine);
    if(river)this.skiDetails.drawRiverSpray(this.front,view,fit,engine);
  }

  private beginFrame(c:CanvasRenderingContext2D,cssW:number,cssH:number,clear:boolean,limit=1){
    const scale=Math.min(limit,920/Math.max(cssW,cssH));
    const w=Math.max(1,Math.ceil(cssW*scale)),h=Math.max(1,Math.ceil(cssH*scale));
    if(c.canvas.width!==w||c.canvas.height!==h){
      c.canvas.width=w;c.canvas.height=h;
      c.imageSmoothingEnabled=false;
    }
    const width=cssW+'px',height=cssH+'px';
    if(c.canvas.style.width!==width)c.canvas.style.width=width;
    if(c.canvas.style.height!==height)c.canvas.style.height=height;
    c.setTransform(w/cssW,0,0,h/cssH,0,0);
    if(clear)c.clearRect(0,0,cssW,cssH);
  }
  private paintBurst(engine:SnowEngine,height:number,view:{x:number;y:number},fit:number){
    if(this.shakeSerial!==engine.shakeSerial){
      if(this.shakeSerial>=0){this.shakeAt=engine.time;this.origin={x:engine.player.x,y:projectAdventureY(engine.player.y)-height-38}}
      this.shakeSerial=engine.shakeSerial;
    }
    const age=engine.time-this.shakeAt;
    if(age<0||age>=1.6){
      put(this.powder,'display','none');
      return;
    }
    put(this.powder,'display','inline');
    this.powder.style.transform='translate3d('+((this.origin.x-view.x)*fit).toFixed(2)+'px,'+((this.origin.y-view.y)*fit).toFixed(2)+'px,0) scale('+fit+')';
    const paths=['',''];
    for(let i=0;i<45;i++){
      const t=age-i%3*.15,life=.52+(i%7)*.10;if(t<0||t>life)continue;
      const a=i*2.4,speed=38+i%13*5;
      const x=Math.cos(a)*(12+t*speed)+12*t*t;
      const y=Math.sin(a)*16-(45+i%9*7)*t+93*t*t;
      const w=Math.max(2,Math.round((6+i%3)*(1-t/life)));
      paths[i%2]+=`M${Math.round(x)} ${Math.round(y)}h${w}v${Math.max(2,w-1)}h-${w}Z`;
    }
    paths.forEach((path,i)=>put(this.powderPaths[i],'d',path));
  }
}
