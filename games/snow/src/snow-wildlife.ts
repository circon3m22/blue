import {snowRandom} from './snow-random';
import {canStand, HUT, nearbySkiProps, props} from './snow-map';
import {ease, GORGE_EXIT, routePoint, SHELF_START} from './snow-route';
import {SKI_START} from './snow-ski-course';
import type {SnowSkiRun} from './snow-ski-run';
import {projectAdventureY} from '../go/app/adventure-projection';

export type WildlifeKind='raven'|'hare'|'owl'|'ptarmigan';
export type BirdKind=Exclude<WildlifeKind,'hare'>;
export type WildlifeTrack={x:number;y:number;angle:number;left:boolean;time:number;animal:'hare'|'ptarmigan'};
type Path={x:number;y:number;dx:number;dy:number;perch:number};
type Habitat=Path & {kind:WildlifeKind;hear:number;startle:number;seconds:number;seed:number;group?:number};
type View={x:number;y:number;w:number;h:number};
type Flight={x:number;y:number;at:number;height:number;heading:number;seen:boolean};
type Animal=Habitat & {
  xNow:number;yNow:number;lift:number;sign:number;alpha:number;
  frame:number;flying:boolean;flight:Flight|null;launch:number;goneAt:number;trackBeat:number;escape:Path|null;roaming:boolean;
};
type Skier=Pick<SnowSkiRun,'speed'|'vx'|'vy'|'brake'|'edge'|'onSkis'|'lift'>;

const FLYING={raven:{speed:204,climb:63,burst:91,wingRate:5.0},
  owl:{speed:165,climb:48,burst:65,wingRate:3.6},
  ptarmigan:{speed:220,climb:58,burst:72,wingRate:7.1}};
const WING_BEAT=[0,1,2,3,4,3,2,1];
export const BIRD_PADDING=76;
const insideView=(view:View,x:number,y:number,pad:number)=>x>=view.x-pad&&x<=view.x+view.w+pad
  &&y>=view.y-pad&&y<=view.y+view.h+pad;

function habitat(kind:WildlifeKind,along:number,side:number,across:number,ahead:number,seed:number):Habitat {
  const {x,y,ux,uy}=routePoint(along);
  let sx=x-uy*side,sy=y+ux*side;
  const airborne=kind==='raven'||kind==='owl';
  let perch=0;
  if(airborne){
    let best=94*94;
    const searchX=sx,searchY=sy;
    for(const tree of props){
      if(tree.kind!=='fir'&&tree.kind!=='tree')continue;
      const distance=(tree.x-searchX)**2+(tree.y-searchY)**2;
      if(distance>=best)continue;
      best=distance;
      sx=tree.x+Math.sign(ahead)*17*tree.scale;
      sy=tree.y;
      perch=(tree.kind==='fir'?77:72)*tree.scale;
    }
  }
  return {
    kind,x:sx,y:sy,dx:ux*ahead-uy*across,dy:uy*ahead+ux*across,
    perch,
    hear:airborne?200:163,startle:airborne?126:91,
    seconds:airborne?3.05:2.55,seed,
  };
}

const forestSlots=[660,1120,1540,2020,2470,2900,3350,GORGE_EXIT+300,GORGE_EXIT+840,
  GORGE_EXIT+1280,GORGE_EXIT+1810,SHELF_START-1290,SHELF_START-790,SHELF_START-390];
const birds=['raven','owl'] as const;
const woodland=['hare','hare','ptarmigan','raven'] as const;
const twilight=['hare','ptarmigan','owl','raven'] as const;

function groundsAreClear(h:Path){
  for(let i=0;i<12;i++){
    const t=i/12,travel=ease(0,1,t)*.22+t*.78;
    if(!canStand(h.x+h.dx*travel+Math.sin(t*Math.PI)*13,h.y+h.dy*travel+Math.sin(t*Math.PI)*15,5))return false;
  }
  return true;
}

function slopeAnimals(rand:()=>number){
  const animals:Habitat[]=[];
  for(let group=0;group<16;group++){
    if(rand()<.13)continue;
    const x=SKI_START.x+(rand()-.5)*470;
    const y=SKI_START.y+1110+group*1115+rand()*1040;
    const cover=nearbySkiProps(x,y).some(p=>p.kind!=='rock'&&p.kind!=='log'&&Math.hypot(p.x-x,p.y-y)<145);
    const roll=rand();
    const kind=roll<.26?'raven':roll<.31&&cover?'owl':roll<(cover ? .73 : .50)?'ptarmigan':'hare';
    const count=kind==='ptarmigan'?2+Number(rand()>.36):1;
    for(let i=0;i<count;i++){
      const direction=rand()<.5?-1:1;
      const home:Habitat={kind,x:x+(i-(count-1)*.5)*34,y:y+(i-.7)*26,dx:direction*(133+rand()*119),dy:233+rand()*125,
        perch:0,hear:202+rand()*60,startle:92+rand()*20,seconds:kind==='hare'?1.94+rand()*.32:2.8+rand()*.4,
        seed:40+group*4+i,group};
      if(kind==='raven'||kind==='owl'){
        const perch=nearbySkiProps(home.x,home.y).find(p=>(p.kind==='fir'||p.kind==='tree'||p.kind==='rock')&&Math.hypot(p.x-home.x,p.y-home.y)<92);
        if(perch){
          home.x=perch.x+12*direction;
          home.y=perch.y;
          home.perch=(perch.kind==='rock'?32:78)*perch.scale;
        }
        animals.push(home);
      }else{
        for(const shift of [0,36,-38,74,-78]){
          const spot={...home,x:home.x+shift};
          if(!groundsAreClear(spot))continue;
          animals.push(spot);
          break;
        }
      }
    }
  }
  return animals;
}

function fleeDownhill(animal:Animal,x:number,y:number,skier:Skier|null,bird:boolean):Path{
  const project=skier?.onSkis ? .27 : 0;
  const awayX=animal.xNow-x-(skier?.vx??0)*project;
  const awayY=animal.yNow-y-(skier?.vy??0)*project;
  const direction=Math.atan2(awayY,awayX);
  const turn=Math.sign(awayX)||Math.sign(animal.dx);
  for(const angle of [direction+turn*.35,direction,direction-turn*.54,direction+turn*.87]){
    const escape={x:animal.xNow,y:animal.yNow,perch:animal.perch,
      dx:Math.cos(angle)*(bird?327:211),dy:Math.sin(angle)*(bird?320:235)+(awayY>0?124:13)};
    if(bird||groundsAreClear(escape))return escape;
  }
  return animal;
}

function populate(seed:number){
  const rand=snowRandom(seed);
  const habitats:Habitat[]=[habitat('raven',241+rand()*58,-52,-127,223,2)];
  for(let i=0;i<forestSlots.length;i++){
    const region=forestSlots[i];
    if(rand()<.15)continue;
    const pool=region<GORGE_EXIT?woodland:twilight;
    const kind=pool[Math.floor(rand()*pool.length)];
    const along=region+(rand()-.5)*223;
    const side=(rand()>.5?1:-1)*(28+rand()*45);
    let next=habitat(kind,along,side,-side*(1.9+rand()*1.25),83+rand()*105,i+4);
    if(kind==='hare'||kind==='ptarmigan'){
      for(let attempt=0;!groundsAreClear(next)&&attempt<4;attempt++){
        const ahead=59+rand()*141;
        const across=(rand()<.66?-1:1)*side*(1.3+rand());
        next=habitat(kind,along+(rand()-.5)*138,side,across,ahead,i+4);
      }
      if(!groundsAreClear(next))next=habitat(birds[i%birds.length],along,side,-side*1.6,205,i+4);
    }
    habitats.push(next);
  }
  const exit={
    kind:'hare',x:HUT.x+160,y:HUT.y+150,dx:121,dy:74,perch:0,
    hear:164,startle:89,seconds:2.4,seed:forestSlots.length+5,
  } as const;
  if(groundsAreClear(exit))habitats.push(exit);
  habitats.push(...slopeAnimals(rand));
  return habitats.map(h=>({
    ...h,xNow:h.x,yNow:h.y,lift:h.perch,sign:Math.sign(h.dx)||1,alpha:1,
    frame:0,flying:false,flight:null,launch:Infinity,goneAt:Infinity,trackBeat:-1,escape:null,roaming:false,
  }));
}

export class SnowWildlife {
  readonly animals:Animal[];
  cue=0;
  cueKind:WildlifeKind='raven';
  private view:View|null=null;

  constructor(private readonly leaveTrack:(track:WildlifeTrack)=>void,seed:number,
    private readonly surface:(x:number,y:number)=>number=()=>0){
    this.animals=populate(seed);
  }

  setView(view:View){this.view=view;}

  private fly(animal:Animal,kind:BirdKind,x:number,y:number,time:number){
    const path=animal.escape??animal;
    const flight=animal.flight??={x:animal.xNow,y:animal.yNow,at:time,
      height:animal.lift+(animal.perch>0?0:this.surface(animal.xNow,animal.yNow)),
      heading:Math.atan2(path.dy,path.dx),seen:false};
    const age=time-flight.at,profile=FLYING[kind];
    const flutter=Math.sin(age*3.1+animal.seed);
    const travel=profile.speed*(age-.47*(1-Math.exp(-age/.74)));
    const steer=Math.sin(animal.seed*1.83)*ease(.31,2.1,age)*.32;
    const heading=flight.heading+steer;
    const cos=Math.cos(heading),sin=Math.sin(heading);
    animal.xNow=flight.x+cos*travel-sin*flutter*ease(0,1,age)*15;
    animal.yNow=flight.y+sin*travel+cos*flutter*ease(0,1,age)*10;
    animal.lift=flight.height+profile.climb*age+profile.burst*ease(0,1.31,age)+flutter*ease(0,1,age)*4.2;
    if(Math.abs(cos)>.045)animal.sign=Math.sign(cos);
    const glides=kind!=='ptarmigan'&&age>1.18&&Math.sin(age*2.85+animal.seed)>.36;
    animal.frame=glides?2:WING_BEAT[Math.floor(age*profile.wingRate*WING_BEAT.length)%WING_BEAT.length];
    animal.flying=true;
    const screenY=projectAdventureY(animal.yNow)-animal.lift;
    const inCamera=this.view?insideView(this.view,animal.xNow,screenY,BIRD_PADDING):
      Math.abs(animal.xNow-x)<650&&Math.abs(screenY-projectAdventureY(y))<545;
    if(inCamera)flight.seen=true;
    else if(age>(flight.seen ? .45 : 3.25)){
      animal.alpha=0;
      animal.goneAt=time;
    }
  }

  step(x:number,y:number,time:number,stirs:boolean,free:boolean,skier:Skier|null=null){
    const speed=skier?.onSkis?skier.speed:0;
    const skiNoise=ease(37,315,speed)*(skier?.lift ? .10 : .78+Math.max(skier?.brake??0,Math.abs(skier?.edge??0))*.44);
    for(const animal of this.animals){
      const slope=animal.group!==undefined;
      if(Number.isFinite(animal.goneAt)){
        const homeDistance=(animal.x-x)**2+(animal.y-y)**2;
        if(!free||time-animal.goneAt<33+animal.seed||homeDistance<270*270
          ||this.view&&insideView(this.view,animal.x,projectAdventureY(animal.y)-animal.perch,80))continue;
        animal.launch=Infinity;
        animal.goneAt=Infinity;
        animal.trackBeat=-1;
        animal.alpha=1;
        animal.xNow=animal.x;
        animal.yNow=animal.y;
        animal.lift=animal.perch;
        animal.flying=false;
        animal.escape=null;
        animal.flight=null;
        animal.roaming=false;
      }
      const offsetX=animal.xNow-x,offsetY=animal.yNow-y,distance=offsetX*offsetX+offsetY*offsetY;
      if(animal.launch===Infinity&&distance>(slope?350*350:255*255))continue;
      const bird=animal.kind==='raven'||animal.kind==='owl';
      if(animal.launch===Infinity){
        const close=distance<(slope?animal.startle*(.68+1.23*skiNoise):animal.startle)**2;
        const flock=slope&&animal.kind==='ptarmigan'&&this.animals.some(other=>other.group===animal.group
          &&time>=other.launch&&time-other.launch<.20&&Math.abs(other.x-animal.x)<125);
        if((stirs&&close)||flock){
          animal.launch=time+(slope?.26-.16*Math.min(1,skiNoise):bird?.23:.30)+animal.seed%3*.045;
          if(slope||bird)animal.escape=fleeDownhill(animal,x,y,skier,bird);
        }
      }
      const age=time-animal.launch;
      if(age<0){
        const glance=distance<animal.hear**2;
        const idle=Math.sin(time*2.7+animal.seed);
        animal.frame=glance?1:idle>.79?1:0;
        animal.sign=glance?Math.sign(x-animal.x)||1:Math.sign(animal.dx)||1;
        animal.roaming=false;
        animal.lift=animal.perch;
        if(slope&&!bird&&animal.launch===Infinity&&!glance){
          const phase=time*.77+animal.seed*.83;
          const hop=ease(.17,.91,Math.sin(phase*1.35));
          const localX=animal.x+Math.sin(phase)*21,localY=animal.y+Math.cos(phase*.83)*12;
          if(canStand(localX,localY,6)){
            animal.xNow=localX;
            animal.yNow=localY;
            animal.lift=hop*(animal.kind==='hare'?5:1.6);
            animal.sign=Math.sign(Math.cos(phase))||1;
            animal.roaming=true;
            animal.frame=Math.min(3,Math.floor(hop*4));
          }
        }
        continue;
      }
      animal.roaming=false;
      if(animal.trackBeat===-1){
        this.cueKind=animal.kind;
        this.cue++;
        animal.trackBeat=-2;
      }
      const takeoff=slope?.29+animal.seed%4*.081:.66+animal.seed%3*.07;
      if(animal.kind!=='hare'&&(bird||age>=takeoff)){
        this.fly(animal,animal.kind,x,y,time);
        continue;
      }
      if(age>=animal.seconds){
        animal.alpha=0;
        animal.goneAt=time;
        continue;
      }
      const t=age/animal.seconds;
      const travel=ease(0,1,t)*.22+t*.78;
      const path=animal.escape??animal;
      animal.xNow=path.x+path.dx*travel+Math.sin(t*Math.PI)*13;
      animal.yNow=path.y+path.dy*travel+Math.sin(t*Math.PI)*15;
      animal.sign=Math.sign(path.dx)||1;
      const hops=age*(animal.kind==='hare'?3.25:4.7);
      const hop=Math.sin(Math.PI*(hops%1));
      animal.lift=hop*(animal.kind==='hare'?17:5);
      animal.frame=Math.min(3,Math.floor(hops%1*4));
      if(animal.kind==='hare')animal.alpha=1-ease(.74,1,t);
      const beat=Math.floor(hops);
      if(beat!==animal.trackBeat){
        animal.trackBeat=beat;
        this.leaveTrack({x:animal.xNow,y:animal.yNow,angle:Math.atan2(path.dy,path.dx),
          left:beat%2===0,time,animal:animal.kind==='hare'?'hare':'ptarmigan'});
      }
    }
  }
}
