import {runnerLitColor,runnerMixColor} from "./runner-atmosphere.ts";
import {RUNNER_DISTRICT_LENGTH,runnerDistrictIndex} from "./runner-districts.ts";
import {setRunnerAttribute,setRunnerPolygons} from "./runner-svg.ts";
import type {WorldProject} from "./runner-architecture.ts";

type ViewProfile = {detail:number;lighting:boolean;runnerDistance:number};
const LOW={terrain:640,port:330,portSurface:420,landmarks:0};
const BALANCED_PHONE={terrain:840,port:620,portSurface:620,landmarks:720};
const BALANCED_DESKTOP={terrain:1060,port:820,portSurface:820,landmarks:1010};
const HIGH_PHONE={terrain:1000,port:760,portSurface:760,landmarks:975};
const HIGH_DESKTOP={terrain:1320,port:1040,portSurface:1040,landmarks:1320};
export const RUNNER_NEAR_TERRAIN_END = 640;
/** Lengths represent paint only; gameplay always generates a fixed 600 ahead. */
export function runnerViewReach(profile:ViewProfile,desktop:boolean) {
  if(profile.detail===0)return LOW;
  return profile.lighting?(desktop?HIGH_DESKTOP:HIGH_PHONE):(desktop?BALANCED_DESKTOP:BALANCED_PHONE);
}

export const RUNNER_LONG_VIEW_SLICES=16;
const LONG_STEP=64;
const D=RUNNER_DISTRICT_LENGTH;
interface Slice {near:number;far:number;district:number}
/** Split at real district seams and step coarsely, independent of world RNG. */
export function runnerFarTerrainSlices(distance:number,seed:number,near:number,far:number):Slice[] {
  const slices:Slice[]=[];
  for(let z=near;z<far&&slices.length<RUNNER_LONG_VIEW_SLICES;) {
    const at=z+distance;
    const seam=(Math.floor(at/D)+1)*D-distance;
    let end=Math.min(seam,far,z+LONG_STEP);
    if(end-z<1e-6)end=Math.min(far,z+LONG_STEP);
    slices.push({near:z,far:end,district:runnerDistrictIndex((z+end)*.5+distance,seed)});
    z=end;
  }
  return slices;
}
const material=[
  ["#626779","#a6a391"],["#b19b7e","#9f8c77"],["#626e74","#888981"],
  ["#535466","#77798a"],["#677e88","#9aa8a6"],["#3a485e","#485368"],
  ["#b49a7b","#9a8b7b"],["#9d9677","#819467"],["#5a8993","#6c989b"],
  ["#6d8592","#a4ada8"],["#92865f","#7e8864"],["#8b9591","#a0a698"],["#95875d","#a09470"],
] as const;
const PORT_LAYERS = ["netSea","quietSea","islandBank","islandTop","islandLit","structure","roof","metal","gantryBeam","cable","hull","cargo","windows"] as const;
type PortLayer=typeof PORT_LAYERS[number];
type P=ReturnType<WorldProject>;
const portColors:Record<PortLayer,string> = {
  netSea:"#38606e",quietSea:"#456d79",islandBank:"#4e666e",islandTop:"#687b7b",islandLit:"#929b89",
  structure:"#697a7a",roof:"#829487",metal:"#748583",gantryBeam:"#92796a",cable:"#596d72",
  hull:"#55737b",cargo:"#898c72",windows:"#b0aba0",
};
const NS="http://www.w3.org/2000/svg";
const WATER_LAYERS=PORT_LAYERS.slice(0,2);
const DETAIL_LAYERS=PORT_LAYERS.slice(2);
const BAND_COUNT=4;
type HarborBand={group:SVGGElement;paths:Partial<Record<PortLayer,SVGPathElement>>};
export const RUNNER_LONG_VIEW_NODES=RUNNER_LONG_VIEW_SLICES*2+2+WATER_LAYERS.length+BAND_COUNT*(DETAIL_LAYERS.length+1);
const smooth=(t:number)=>{const a=Math.max(0,Math.min(1,t));return a*a*(3-2*a);};
const landform=[
  {from:525,to:585,x1:1370,x2:2550,h:8},
  {from:658,to:726,x1:2050,x2:4170,h:14},
  {from:944,to:1028,x1:3300,x2:5900,h:18},
  {from:1180,to:1270,x1:4620,x2:7190,h:16},
] as const;
const cranes=[
  {z:567,x:1800,tip:2330,h:222,g:0},
  {z:688,x:2625,tip:3340,h:255,g:1},
  {z:707,x:3615,tip:4100,h:235,g:1},
  {z:985,x:3950,tip:4700,h:243,g:2},
  {z:1010,x:5160,tip:5860,h:219,g:2},
  {z:1220,x:6330,tip:7120,h:248,g:3},
] as const;
const ships=[
  {z:626,x1:1740,x2:2650,w:40,g:0},
  {z:768,x1:2340,x2:3570,w:45,g:1},
  {z:1059,x1:3240,x2:4490,w:44,g:2},
  {z:1284,x1:6120,x2:7480,w:42,g:3},
] as const;

export class RunnerLongView {
  private readonly ground:SVGGElement;
  private readonly harbor:SVGGElement;
  private readonly ribbons:readonly [SVGPathElement,SVGPathElement][];
  private readonly waters:HarborBand;
  private readonly bands:HarborBand[];
  private key="";
  private colorLight=-1;
  private haze="#a2aaa8";
  private readonly colors=new Map<string,string>();
  private color(base:string,lit:number,mist=0) {
    const key=`${base}/${mist}/${lit}`;
    let result=this.colors.get(key);
    if(!result){
      result=runnerLitColor(base,lit);
      if(mist)result=runnerMixColor(result,this.haze,mist);
      this.colors.set(key,result);
    }
    return result;
  }
  constructor(parent:SVGGElement,before?:Element) {
    parent.querySelectorAll("[data-runner-long-rail]").forEach(node=>node.remove());
    const make=()=>parent.ownerDocument.createElementNS(NS,"g");
    this.ground=make();this.harbor=make();
    setRunnerAttribute(this.ground,"data-runner-long-rail","route");
    setRunnerAttribute(this.harbor,"data-runner-long-rail","harbor");
    setRunnerAttribute(this.ground,"display","none");setRunnerAttribute(this.harbor,"display","none");
    const path=(g:SVGGElement)=>{
      const p=parent.ownerDocument.createElementNS(NS,"path");
      setRunnerAttribute(p,"display","none");g.append(p);return p;
    };
    this.ribbons=Array.from({length:RUNNER_LONG_VIEW_SLICES},()=>[path(this.ground),path(this.ground)]);
    const form=(group:SVGGElement,ids:PortLayer[])=>{
      const paths:HarborBand["paths"]={};
      for(const id of ids){const p=path(group);setRunnerAttribute(p,"data-runner-far-port",id);paths[id]=p;}
      return {group,paths};
    };
    this.waters=form(this.harbor,WATER_LAYERS);
    this.bands=Array.from({length:BAND_COUNT},(_,i)=>{
      const group=make();setRunnerAttribute(group,"data-runner-far-band",String(i));
      this.harbor.insertBefore(group,this.harbor.children[WATER_LAYERS.length]??null);
      return form(group,DETAIL_LAYERS);
    });
    if(before){parent.insertBefore(this.ground,before);parent.insertBefore(this.harbor,before);}
    else parent.append(this.ground,this.harbor);
  }
  invalidate(){this.key="";}
  paint(distance:number,seed:number,zone:number,terrainNear:number,far:number,landmarks:number,light:number,flight:number,project:WorldProject){
    const stamp=`${distance}/${seed}/${zone}/${terrainNear}/${far}/${landmarks}/${light}/${flight}`;
    if(this.key===stamp)return;
    this.key=stamp;
    if(this.colorLight!==light){
      this.colorLight=light;
      this.colors.clear();
      this.haze=runnerLitColor("#a2aaa8",light);
    }
    const showTerrain=far>RUNNER_NEAR_TERRAIN_END&&zone!==5;
    setRunnerAttribute(this.ground,"display",showTerrain?"inline":"none");
    if(showTerrain){
      const slices=runnerFarTerrainSlices(distance,seed,terrainNear,far);
      for(let i=0;i<this.ribbons.length;i++){
        const [road,shoulders]=this.ribbons[i], slice=slices[i];
        setRunnerAttribute(road,"display",slice?"inline":"none");
        setRunnerAttribute(shoulders,"display",slice?"inline":"none");
        if(!slice)continue;
        const {near,far:end,district}=slice;
        const paint=(path:SVGPathElement,faces:P[][],color:string)=>{
          // Opaque pre-mixed colors avoid a transparent composite at the horizon.
          const band=Math.floor(Math.max(0,near-RUNNER_NEAR_TERRAIN_END+16)/85);
          const mist=.13+Math.min(.43,band*.047);
          setRunnerAttribute(path,"fill",this.color(color,light,mist));
          setRunnerPolygons(path,faces);
        };
        const quad=(x1:number,x2:number)=>[project(x1,near),project(x2,near),project(x2,end),project(x1,end)];
        paint(road,[quad(-139,139)],material[district][0]);
        paint(shoulders,[quad(-207,-139),quad(139,207)],material[district][1]);
      }
    }
    const position=Math.max(0,distance)%D;
    const remaining=D-position;
    const mix=smooth(position/46)*smooth((remaining-17)/131);
    const showHarbor=zone===2&&landmarks>0&&mix>.01;
    setRunnerAttribute(this.harbor,"display",showHarbor?"inline":"none");
    if(!showHarbor)return;
    this.paintHarbor(position,landmarks,mix,light,project);
  }
  private paintHarbor(pos:number,look:number,mix:number,light:number,p:WorldProject) {
    type Faces=Partial<Record<PortLayer,P[][]>>;
    let faces:Faces={};
    const push=(id:PortLayer,points:[number,number,number][])=>{
      (faces[id]??=[]).push(points.map(([x,z,y])=>p(x,z-pos,y,0)));
    };
    const flat=(id:PortLayer,x1:number,x2:number,a:number,b:number,h:number)=>push(id,[[x1,a,h],[x2,a,h],[x2,b,h],[x1,b,h]]);
    const front=(id:PortLayer,x1:number,x2:number,z:number,lo:number,hi:number)=>push(id,[[x1,z,lo],[x2,z,lo],[x2,z,hi],[x1,z,hi]]);
    const body=(x1:number,x2:number,a:number,b:number,bottom:number,top:number,face:PortLayer,topColor:PortLayer)=>{
      front(face,x1,x2,a,bottom,top);
      push(face,[[x1,a,bottom],[x1,b,bottom],[x1,b,top],[x1,a,top]]);
      flat(topColor,x1,x2,a,b,top);
    };
    // The sea plane, back of wharf and hulls all share h=-19. Their x offsets
    // are outside the future playable roadway; no copied skyline can float there.
    const paint=(band:HarborBand,ids:PortLayer[],opacity:number)=>{
      for(const id of ids){
        const path=band.paths[id]!,shape=faces[id];
        setRunnerAttribute(path,"display",shape?.length?"inline":"none");
        if(!shape?.length)continue;
        setRunnerAttribute(path,"fill",this.color(portColors[id],id==="netSea"||id==="quietSea"?light:.64+light*.36));
        // Per-shape fill alpha, not intermediate compositing layers.
        setRunnerAttribute(path,"fill-opacity",String(Math.round(opacity*100)/100));
        setRunnerPolygons(path,shape);
      }
    };
    const top=Math.max(D+42,pos+look);
    const bend=Math.min(top,D+92);
    push("netSea",[[228,D,-19],[14000,D,-19],[14000,bend,-19],[575,bend,-19]]);
    if(top>bend)push("netSea",[[575,bend,-19],[14000,bend,-19],[14000,top,-19],[632,top,-19]]);
    flat("quietSea",1420,14000,Math.max(D+50,top-180),top,-18.95);
    paint(this.waters,WATER_LAYERS,mix);
    for(let i=landform.length-1;i>=0;i--){
      const island=landform[i],ship=ships[i],band=this.bands[i];
      const extent=Math.max(island.to,ship.z+ship.w)-pos;
      const fade=smooth((look-extent)/102)*smooth((island.from-pos-212)/106)*mix;
      setRunnerAttribute(band.group,"display",fade>.01?"inline":"none");
      if(fade<=.01)continue;
      faces={};
      const {x1,x2,from,to,h}=island;
      push("islandBank",[[x1,from,-19],[x2,from,-19],[x2-100,from+5,h],[x1+50,from+5,h]]);
      push("islandTop",[[x1+50,from+5,h],[x2-100,from+5,h],[x2-81,to,h],[x1+18,to,h]]);
      flat("islandLit",x1+62,x2-116,from+7,from+9,h+.1);
      const offsets=[.10,.32,.61];
      for(const [j,f] of offsets.entries()){
        const xx=(x2-x1)*f+x1;
        body(xx,xx+94+j*36,from+11+j*7,to-1,h,h+43+(j%2)*18,"structure","roof");
      }
      for(const c of cranes){
        if(c.g!==i)continue;
        const {x,tip,z,h:lift}=c, low=lift-17;
        front("metal",x-55,x-28,z,h,lift);front("metal",x+28,x+53,z,h,lift);
        front("islandLit",x-62,x+58,z,h,h+10);
        front("gantryBeam",x-105,tip,z,low,lift);
        push("metal",[[x-48,z,h+14],[x-33,z,h+13],[x+42,z,lift-14],[x+29,z,lift-14]]);
        push("metal",[[x+45,z,h+13],[x+31,z,h+12],[x-40,z,lift-13],[x-27,z,lift-13]]);
        const trolley=x+(tip-x)*.67;
        front("cable",trolley,trolley+11,z,low-68,low);
        front("gantryBeam",trolley-21,trolley+33,z,low-74,low-66);
        front("windows",x+22,x+69,z,low-33,low-11);
      }
      const {x1:bow,x2:stern,z,w,g}=ship;
      push("hull",[[bow+51,z,-19],[stern-77,z,-19],[stern,z+9,17],[bow,z+4,17]]);
      push("roof",[[bow,z+4,17],[stern,z+9,17],[stern-90,z+w,17],[bow+22,z+w,17]]);
      for(let j=0;j<3;j++){
        const x=bow+164+j*112;
        body(x,x+94,z+13+j*2,z+31,17,45+(g+j)%2*19,"cargo","islandLit");
      }
      body(stern-222,stern-122,z+14,z+w,17,70,"islandLit","roof");
      front("windows",stern-211,stern-134,z+14,53,61);
      paint(band,DETAIL_LAYERS,fade);
    }
  }
}
