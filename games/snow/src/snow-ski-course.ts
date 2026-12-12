import {clamp,ease} from './snow-route';
import {snowRandom} from './snow-random';
import {detailAcross,detailAt,detailHeight,detailWeight} from './snow-ski-terrain';

export const SKI_START={x:11530,y:806};
export const SKI_LENGTH=19750;
export const EAST_WORLD_EDGE=14500;
export const RIVER_Y=SKI_START.y+SKI_LENGTH;
export const SKI_JUMP_FIELD_Y=SKI_START.y+15820;
export const riverEdge=(x:number)=>RIVER_Y+42*Math.sin((x-SKI_START.x)/151)+30*Math.cos((x-SKI_START.x)/67);
export const riverFarBank=(x:number)=>2*(RIVER_Y+1660+34*Math.sin((x-SKI_START.x)/177)+27*Math.cos((x-SKI_START.x)/72))-riverEdge(x);
const band=(n:number,a:number,b:number,c:number,d:number)=>ease(a,b,n)*(1-ease(c,d,n));
const GULLY_START=8970,GULLY_END=12260,GULLY_WIDTH=186;
const gullyCenter=(distance:number)=>SKI_START.x+118*Math.sin((distance-GULLY_START)/370);
const gullyShape=(distance:number)=>band(distance,GULLY_START,9420,11790,GULLY_END);

function gullySnow(x:number,distance:number){
  if(distance<=GULLY_START||distance>=GULLY_END)return 0;
  const across=Math.abs(x-gullyCenter(distance))/GULLY_WIDTH;
  if(across>=1.55)return 0;
  return gullyShape(distance)*band(across,.31,.99,1.08,1.55)*46;
}

export type SkiWind={x:number;y:number;strength:number};

export function skiWind(time:number,x:number,y:number,phase:number):SkiWind|null{
  const distance=y-SKI_START.y;
  if(x<SKI_START.x-950||distance<180||distance>=SKI_LENGTH)return null;
  const open=band(distance,270,1200,18780,SKI_LENGTH)*ease(SKI_START.x-950,SKI_START.x-440,x);
  const lee=gullyShape(distance)*(1-ease(90,292,Math.abs(x-gullyCenter(distance))));
  const exposure=open*(1-.79*lee);
  const movingFront=time*.73-x*.0039-y*.0015+phase;
  const pulse=ease(.35,.91,Math.sin(movingFront+.42*Math.sin(time*.49+y*.004)));
  const eddy=Math.sin(movingFront*.57+y*.0049);
  const force=exposure*(.13+.83*pulse);
  return {x:(.66+.74*eddy)*force*108,y:Math.sin(movingFront*.86)*force*35,strength:force};
}

export function skiApproachY(x:number){
  const u=Math.max(0,x-7828);
  return 626+180*ease(2100,SKI_START.x-7828,u)+34*Math.sin(u/282)*Math.sin(Math.PI*clamp(u/(SKI_START.x-7828),0,1));
}

export function skiSlope(x:number,y:number){
  const distance=y-SKI_START.y;
  const entry=ease(SKI_START.x-515,SKI_START.x-85,x)*ease(12,185,distance);
  const bottom=1-ease(SKI_LENGTH-910,SKI_LENGTH-300,distance);
  const headwall=band(distance,330,900,3260,4250);
  const rockBench=band(distance,4110,4850,6840,7500);
  const creekBanks=band(distance,7430,7890,8650,9070);
  const gully=band(distance,9000,9820,11320,11940);
  const bowls=band(distance,11820,12760,14980,15730);
  const lastFace=band(distance,15520,16190,18300,18950);
  let grade=.74+.13*Math.sin(distance/740)+.09*Math.sin(distance/1840)+.07*Math.sin(distance/342)
    +headwall*.27-rockBench*.14-creekBanks*.19+gully*.27-bowls*.12+lastFace*.36;
  let turns=rockBench*Math.sin(distance/348)*.16+bowls*Math.sin(distance/519)*.15;
  if(distance>GULLY_START&&distance<GULLY_END){
    const across=(x-gullyCenter(distance))/GULLY_WIDTH;
    const strength=gullyShape(distance)*(1-ease(.80,1.62,Math.abs(across)));
    turns-=across*strength*.69;
    grade+=strength*(1-ease(.20,.83,Math.abs(across)))*.13;
  }
  const detail=detailAt(x-SKI_START.x,distance);
  if(detail?.kind==='berm'){
    const across=detailAcross(detail,x-SKI_START.x,distance)/detail.width;
    turns-=across*detailWeight(detail,x-SKI_START.x,distance)*1.02;
  }
  return {grade:entry*grade*bottom,crossfall:(Math.sin(y/1390)*.083+turns)*entry};
}

const CREEK_Y=SKI_START.y+8240;
export const creekCenter=(x:number)=>CREEK_Y+50*Math.sin((x-SKI_START.x)/146)+31*Math.cos((x-SKI_START.x)/69);
export const creekWidth=(x:number)=>25+10*Math.sin(x/47)**2;
export const creekSnowBridge=(x:number)=>Math.max(
  1-ease(34,66,Math.abs(x-SKI_START.x-164)),
  1-ease(27,51,Math.abs(x-SKI_START.x+216)),
);

export function creekCrossSection(x:number){
  const bridge=creekSnowBridge(x);
  const half=creekWidth(x)*.5*(1-bridge*.56);
  const iceNorth=half*(.29+Math.sin(x*.051)*.11+Math.sin(x*.016)*.06+bridge*.18);
  const iceSouth=half*(.23+Math.cos(x*.041)*.12+Math.cos(x*.013)*.08+bridge*.19);
  return {center:creekCenter(x),bridge,half,iceNorth,iceSouth};
}

export function skiCreekContact(x:number,y:number){
  if(x<=9300||Math.abs(y-CREEK_Y)>102)return 0;
  const {center,bridge,half,iceNorth,iceSouth}=creekCrossSection(x);
  if(bridge>=.57)return 0;
  const offset=y-center,edge=Math.abs(offset);
  if(edge>=half)return 0;
  const shelf=offset<0?iceNorth:iceSouth;
  return .34+.66*ease(half,half-shelf-1.6,edge);
}

export const inSkiCreek=(x:number,y:number)=>skiCreekContact(x,y)>0;

const iceSheets=[
  {from:4600,to:7180,x:SKI_START.x+34,width:203,lean:132,period:518},
  {from:12800,to:15250,x:SKI_START.x-61,width:179,lean:155,period:573},
] as const;
export function skiIce(x:number,y:number){
  const s=y-SKI_START.y;
  for(const sheet of iceSheets){
    if(s<=sheet.from||s>=sheet.to)continue;
    const t=s-sheet.from;
    const open=band(s,sheet.from,sheet.from+430,sheet.to-380,sheet.to);
    const center=sheet.x+Math.sin(t/sheet.period)*sheet.lean+Math.sin(t/203)*23;
    const width=sheet.width*(.73+.27*open)+Math.cos(t/151)*24;
    return open*(1-ease(.62,1.10,Math.abs(x-center)/width));
  }
  return 0;
}

const powderBeds=[
  {from:2240,to:4330,x:SKI_START.x-200,width:190,offset:65},
  {from:9650,to:11980,x:SKI_START.x+153,width:185,offset:-93},
  {from:13620,to:15960,x:SKI_START.x+221,width:211,offset:71},
] as const;
export function skiPowder(x:number,y:number){
  const s=y-SKI_START.y;
  let snow=0;
  for(const bed of powderBeds){
    if(s<=bed.from||s>=bed.to)continue;
    const envelope=band(s,bed.from,bed.from+464,bed.to-450,bed.to);
    const center=bed.x+Math.sin((s-bed.from)/367)*bed.offset;
    snow=Math.max(snow,envelope*(1-ease(.45,1.18,Math.abs(x-center)/bed.width)));
  }
  return snow;
}

const windCrust=[
  {from:2960,to:4385,x:SKI_START.x+104,width:241,period:326},
  {from:7050,to:7980,x:SKI_START.x-27,width:263,period:291},
  {from:11250,to:12790,x:SKI_START.x+35,width:188,period:371},
  {from:17350,to:19240,x:SKI_START.x+61,width:226,period:430},
] as const;

export function skiCrust(x:number,y:number){
  if(Math.abs(x-SKI_START.x)>550)return 0;
  const distance=y-SKI_START.y;
  for(const shelf of windCrust){
    if(distance<=shelf.from||distance>=shelf.to)continue;
    const along=distance-shelf.from;
    const width=shelf.width*(.90+.10*Math.sin(along/101));
    const across=(x-shelf.x-Math.sin(along/shelf.period)*96)/width;
    return band(distance,shelf.from,shelf.from+340,shelf.to-285,shelf.to)*(1-ease(.44,1.15,Math.abs(across)));
  }
  return 0;
}

const rollers=[
  {x:SKI_START.x+34,y:SKI_START.y+1820,width:117,height:27,skew:-.21,kick:222},
  {x:SKI_START.x-123,y:SKI_START.y+3730,width:92,height:21,skew:.25,kick:216},
  {x:SKI_START.x+7,y:creekCenter(SKI_START.x+7)-36,width:81,height:23,skew:.16,kick:234},
  {x:SKI_START.x-82,y:SKI_START.y+11070,width:112,height:32,skew:-.16,kick:238},
  {x:SKI_START.x+145,y:SKI_JUMP_FIELD_Y,width:103,height:28,skew:-.21,kick:221},
  {x:SKI_START.x+211,y:SKI_START.y+16275,width:122,height:36,skew:.12,kick:242},
  {x:SKI_START.x+178,y:SKI_START.y+16725,width:107,height:31,skew:-.23,kick:228},
  {x:SKI_START.x+126,y:SKI_START.y+17204,width:129,height:40,skew:.23,kick:254},
  {x:SKI_START.x-28,y:SKI_START.y+18010,width:126,height:25,skew:-.19,kick:225},
] as const;

export function rollerKick(x:number,fromY:number,y:number){
  for(const roller of rollers){
    const dx=x-roller.x,edge=Math.abs(dx)/roller.width;
    if(edge>.84)continue;
    const lip=roller.y+dx*roller.skew;
    if(fromY<lip&&y>=lip)return roller.kick*(1-.23*edge);
  }
  return 0;
}

export function crestJumpBonus(x:number,y:number,speedY:number){
  if(speedY<118)return 0;
  for(const roller of rollers){
    const dx=x-roller.x,edge=Math.abs(dx)/roller.width;
    if(edge>.84)continue;
    const approach=roller.y+dx*roller.skew-y;
    if(approach>=0&&approach<=78){
      const timing=band(approach,0,10,36,78);
      return timing*(1-.5*edge)*ease(118,283,speedY)*(66+roller.height*.56);
    }
  }
  return 0;
}

export function slopeSnow(x:number,y:number){
  const waves=(1+Math.sin(x*.021+y*.012+Math.sin(y*.023)*1.6))*.5;
  const seams=(1+Math.sin(x*.007-y*.026+Math.sin(x*.012)*1.6))*.5;
  const open=(1+Math.cos(x*.0029+y*.0043))*.5;
  const ice=skiIce(x,y),powder=skiPowder(x,y);
  const waterline=Math.abs(y-creekCenter(x)),snowBridge=creekSnowBridge(x)*(1-ease(42,91,waterline));
  const aboveCreek=Math.max(snowBridge,ease(22,65,waterline));
  const beforeRiver=ease(2,38,riverEdge(x)-y);
  let load=0;
  const shelves=shelvesByRow[Math.floor(y/256)];
  if(shelves){
    for(const shelf of shelves){
      if(Math.abs(x-shelf.x)>103||Math.abs(y-shelf.y)>128)continue;
      const radius=((x-shelf.x)/100)**2+((y-shelf.y+28)/97)**2;
      load+=Math.max(0,1-radius)**1.5*21;
    }
  }
  for(const roller of rollers){
    const dx=x-roller.x,dy=y-roller.y-dx*roller.skew;
    if(Math.abs(dx)>=roller.width||dy<-113||dy>46)continue;
    const cross=1-ease(.59,1,Math.abs(dx)/roller.width);
    const crest=ease(-113,-2,dy)*(1-ease(0,46,dy));
    load+=cross*crest*roller.height;
  }
  const fresh=4+9*waves**2+12*seams**3+17*open**3*waves**2;
  const crust=skiCrust(x,y)*(1-ice)*(1-powder);
  const packed=(7+2.25*seams+2.7*waves)*crust+fresh*(1-crust*.76);
  const slopeX=x-SKI_START.x,slopeY=y-SKI_START.y;
  const detail=detailAt(slopeX,slopeY);
  const sculpted=detail?detailHeight(detail,slopeX,slopeY,detailWeight(detail,slopeX,slopeY)):0;
  const layer=packed*(1-ice*.81)+powder*(10+waves*12)+snowBridge*8+load+gullySnow(x,slopeY)+sculpted;
  return Math.max(.45,layer)*aboveCreek*beforeRiver;
}

export function nearFallLine(x:number,y:number){
  const center=SKI_START.x+36*Math.sin((y-SKI_START.y)/1430);
  return Math.abs(x-center)<76;
}

export type SlopeProp={x:number;y:number;kind:'rock'|'fir'|'tree'|'shrub'|'grass'|'stump'|'log';scale:number;variant:number};
const outcrops=[
  [-234,1710,1.24],[215,2260,.98],[-248,3940,1.34],[193,4180,1.12],[-287,4820,1.65],
  [247,5490,1.39],[-198,6170,1.42],[167,7230,1.29],[-325,7650,1.48],
  [276,9260,1.56],[-237,9920,1.13],[196,10810,1.30],[-207,11540,1.38],
  [-238,12580,1.61],[232,13680,1.32],[-175,14290,1.27],[279,14940,1.44],
  [-264,16080,1.43],[308,17250,1.37],[-217,18420,1.19],
  [-145,5070,1.82],[-217,5116,1.24],[132,5205,1.25],[199,5237,1.71],
  [112,5660,1.55],[194,5740,1.74],[-144,5800,1.52],[-221,5835,.94],
  [-131,6340,1.69],[-211,6305,1.54],[145,6390,1.26],
] as const;
const fallenSpruces=[
  {x:SKI_START.x+151,y:SKI_START.y+3582,scale:.64},
  {x:SKI_START.x-175,y:SKI_START.y+12635,scale:.70},
] as const;

export function slopeProps():SlopeProp[]{
  const rng=snowRandom(194305),props:SlopeProp[]=outcrops.map(([x,distance,scale],i)=>({
    x:SKI_START.x+x,y:SKI_START.y+distance,scale,variant:(i*5)%9,kind:'rock',
  }));
  for(const log of fallenSpruces)props.push({...log,kind:'log',variant:0});
  const grid=154;
  for(let row=8;row*grid<RIVER_Y-58;row++)for(let col=0;col*grid<EAST_WORLD_EDGE-9500;col++){
    const x=9500+(col+.08+rng()*.84)*grid,y=(row+.08+rng()*.84)*grid,s=y-SKI_START.y;
    if(x>EAST_WORLD_EDGE-20||y>riverEdge(x)-64||Math.abs(y-creekCenter(x))<48)continue;
    const ice=skiIce(x,y),powder=skiPowder(x,y);
    const groves=.55+.19*Math.sin(x*.008+y*.009)+.15*Math.sin(x*.019-y*.011);
    const inGully=s>GULLY_START&&s<GULLY_END;
    const bank=inGully?gullySnow(x,s)/46:0;
    const open=s>4600&&s<7220||s>15480&&s<18520;
    if(rng()>groves-ice*.52+powder*.23+bank*.31-(open?.16:0))continue;
    const roll=rng();
    const kind=roll<.15?'rock':roll<.31?'shrub':roll<.39?'stump':roll<.58?'grass':roll<.71?'tree':'fir';
    const tall=kind==='fir'||kind==='tree';
    if((kind==='rock'||tall)&&(nearFallLine(x,y)||(inGully&&Math.abs(x-gullyCenter(s))<100)
      ||rollers.some(r=>Math.abs(x-r.x)<r.width+42&&y>r.y-120&&y<r.y+325)
      ||fallenSpruces.some(log=>Math.abs(x-log.x)<215*log.scale&&Math.abs(y-log.y)<89)))continue;
    const scale=tall?.66+rng()*(powder>.35?.65:.41):kind==='rock'?.54+rng()*.39:.55+rng()*.40;
    const variant=Math.floor(rng()*9);
    if((kind==='rock'||tall)&&fallenSpruces.some(log=>Math.abs(x-log.x)<85&&y>log.y&&y<log.y+285))continue;
    props.push({x,y,kind,scale,variant});
  }
  return props;
}

export const slopeSlides=[
  {x:SKI_START.x+143,y:SKI_START.y+4030,direction:-1},
  {x:SKI_START.x-268,y:SKI_START.y+7155,direction:1},
  {x:SKI_START.x-119,y:SKI_START.y+10350,direction:1},
  {x:SKI_START.x+282,y:SKI_START.y+12760,direction:-1},
  {x:SKI_START.x+185,y:SKI_START.y+15120,direction:-1},
  {x:SKI_START.x-151,y:SKI_START.y+17740,direction:1},
  {x:SKI_START.x-98,y:SKI_START.y+1450,direction:1},
  {x:SKI_START.x+115,y:SKI_START.y+2790,direction:-1},
  {x:SKI_START.x-191,y:SKI_START.y+5425,direction:1},
  {x:SKI_START.x+97,y:SKI_START.y+6600,direction:-1},
  {x:SKI_START.x-113,y:SKI_START.y+9280,direction:1},
  {x:SKI_START.x+92,y:SKI_START.y+11480,direction:-1},
  {x:SKI_START.x-116,y:SKI_START.y+14140,direction:1},
  {x:SKI_START.x-107,y:SKI_START.y+16140,direction:1},
  {x:SKI_START.x+149,y:SKI_START.y+18570,direction:-1},
] as const;

const shelvesByRow:(typeof slopeSlides[number])[][]=[];
for(const shelf of slopeSlides){
  const first=Math.floor((shelf.y-128)/256),last=Math.floor((shelf.y+128)/256);
  for(let row=first;row<=last;row++)(shelvesByRow[row]??=[]).push(shelf);
}
