import type { WorldProject } from "./runner-architecture.ts";
import { runnerLitColor } from "./runner-atmosphere.ts";
import {RUNNER_DISTRICT_LENGTH,runnerDistrictIndex} from "./runner-districts.ts";
import type { RunnerObject } from "./runner-engine.ts";
import {setRunnerAttribute,setRunnerPolygons} from "./runner-svg.ts";

/** All terminal decorations are presentation-only. Their coordinates and placement
 * are fixed, independent of the RNG stream used to generate gameplay objects. */
type V=[number,number,number];
type Tone = readonly [front:string,side:string,top:string,ink:string];
type Style = "gantry"|"stack"|"vessel"|"tractor"|"signal"|"quay";
type Shape={fill:string; faces:V[][]; detail:boolean};
type Spec={local:number; x:number; depth:number; height:number; style:Style; faces:Shape[]; low:boolean};
type PortRenderable=RunnerObject & {terminalSpec:Spec};
const NS="http://www.w3.org/2000/svg";
const UNIT=RUNNER_DISTRICT_LENGTH;
const MESH_SIZE=22, ACTION_MESH_SIZE=10, PATHS=68, FAR_LIMIT=1040;
export const PORT_VISUAL_SCENERY = new Set(["building","city-block","tree","lamp","dock-crane","pedestrian","cat","crossing"]);
/** The quay cannot run beneath a generic building or a legacy crossing. A
 * successor district becomes visible only as the actual loading lane exits. */
export function portNeighborBuildingOpacity(distance:number,zone:number,object:RunnerObject) {
  if(zone!==2||(object.kind!=="building"&&object.kind!=="city-block"))return 1;
  const start=Math.floor(distance/UNIT)*UNIT;
  if(object.z<start)return 0;
  const remaining=start+UNIT-distance;
  const approach=object.x>0?112:158;
  const t=Math.max(0,Math.min(1,(approach-remaining)/(approach-14)));
  return Math.round((t*t*(3-2*t))*100)/100;
}
const rust=["#935944","#613f3c","#bf8058","#c89a72"] as const;
const blue=["#426476","#304c5d","#648591","#8fa4a4"] as const;
const ochre=["#9c7d52","#685b45","#b9a16d","#bdaf85"] as const;
const aqua=["#507975","#355e62","#6f9288","#9faa91"] as const;
const iron=["#35464f","#293744","#53646c","#758181"] as const;
const yellow=["#b79555","#715b42","#d1b477","#ded2a1"] as const;
const pale=["#c5b697","#829087","#ddd0af","#b0b6a5"] as const;
const wood=["#986a46","#5e4d3e","#be9a6a","#d8b27f"] as const;
const contact="#23334162";

class Art {
  readonly faces:Shape[]=[];
  face(fill:string, vertices:V[], detail=false) {
    const previous=this.faces.at(-1);
    if(previous&&previous.fill===fill&&previous.detail===detail)previous.faces.push(vertices);
    else this.faces.push({fill,faces:[vertices],detail});
  }
  plane(fill:string, vertices:V[][],detail=false) {
    if(vertices.length)this.faces.push({fill,faces:vertices,detail});
  }
  front(x1:number,x2:number,z:number,y1:number,y2:number,fill:string,detail=false) {
    this.face(fill,[[x1,z,y1],[x2,z,y1],[x2,z,y2],[x1,z,y2]],detail);
  }
  side(x:number,a:number,b:number,y1:number,y2:number,fill:string,detail=false) {
    this.face(fill,[[x,a,y1],[x,b,y1],[x,b,y2],[x,a,y2]],detail);
  }
  top(x1:number,x2:number,a:number,b:number,y:number,fill:string,detail=false) {
    this.face(fill,[[x1,a,y],[x2,a,y],[x2,b,y],[x1,b,y]],detail);
  }
  box(x1:number,x2:number,a:number,b:number,y1:number,y2:number,tone:Tone) {
    const x=(x1+x2)<0?x2:x1;
    this.side(x,a,b,y1,y2,tone[1]);
    this.front(x1,x2,a,y1,y2,tone[0]);
    this.top(x1,x2,a,b,y2,tone[2]);
  }
  bars(fill:string,segments:[V,V,number][],detail=false) {
    const polys:V[][]=segments.map(([[x1,z1,y1],[x2,z2,y2],w])=>{
      // Cross braces lie in the front x/y plane. Width is intentional world geometry.
      const d=Math.hypot(x2-x1,y2-y1)||1, tx=-(y2-y1)*w/d, ty=(x2-x1)*w/d;
      return [[x1-tx,z1,y1-ty],[x1+tx,z1,y1+ty],[x2+tx,z2,y2+ty],[x2-tx,z2,y2-ty]];
    });
    this.plane(fill,polys,detail);
  }
}

function container(a:Art,x:number,z:number,y:number,w:number,d:number,h:number,tone:Tone,details=true) {
  const x1=x-w/2,x2=x+w/2, z1=z-d/2,z2=z+d/2, y2=y+h;
  a.box(x1,x2,z1,z2,y,y2,tone);
  if(!details)return;
  // Front doors, painted ribs and end castings, distinct from the darker side.
  a.plane(tone[3],[-.35,0,.35].map(t=>[[x+t*w,z1-.1,y+5],[x+t*w+2,z1-.1,y+5],[x+t*w+2,z1-.1,y2-6],[x+t*w,z1-.1,y2-6]]),true);
  a.front(x1+2,x2-2,z1-.12,y2-4,y2-1,tone[3],true);
  a.front(x1+6,x1+17,z1-.15,y2-11,y2-8,"#d1c5a5",true);
  const sx=x<0?x2:x1;
  a.plane(tone[3],[.12,.32,.52,.72,.90].map(t=>[[sx,z1+d*t,y+5],[sx,z1+d*t+.5,y+5],[sx,z1+d*t+.5,y2-5],[sx,z1+d*t,y2-5]]),true);
}

function stack(z:number,x:number,layout:readonly [number,number,number,Tone][],low=true):Spec {
  const art=new Art();
  let shadowMin=Infinity,shadowMax=-Infinity;
  for(const [dx] of layout){shadowMin=Math.min(shadowMin,x+dx-28);shadowMax=Math.max(shadowMax,x+dx+32);}
  art.top(shadowMin,shadowMax,-14,19,1,contact);
  // Build back-to-front, bottom-to-top per footed stack.
  for(const [dx,dz,n,tone] of layout) {
    for(let i=0;i<n;i++)container(art,x+dx,dz,i*42,48,16,42,i===0?tone:[blue,rust,ochre,aqua][(i+Math.abs(dx))%4],i===n-1);
  }
  return {local:z,x,depth:38,height:126,style:"stack",faces:art.faces,low};
}

function gantry(z:number,x:number,large:boolean):Spec {
  const a=new Art(), y=large?246:203, end=large?576:501, mid=(x+end)/2, far=large?12:9, near=-far;
  const tone=large?rust:yellow, beam:Tone=[tone[0],tone[1],tone[2],tone[3]];
  a.top(x-44,x+48,near-6,far+9,1,contact);
  // Waterside rail-mounted legs and footings, anchored to the apron.
  a.box(x-29,x-8,far-5,far+3,0,y,beam);
  a.box(x+15,x+36,far-5,far+3,0,y,beam);
  a.box(x-34,x+37,near-5,near+6,0,13,iron);
  a.box(x-29,x-8,near-3,near+4,13,y,beam);
  a.box(x+15,x+36,near-3,near+4,13,y,beam);
  a.bars(tone[2],[[[x-17,near-.2,23],[x+24,near-.2,96],3],[[x+24,near-.2,100],[x-17,near-.2,177],3],[[x-17,near-.2,177],[x+24,near-.2,y-13],3]]);
  // Box girder and open truss cantilever over the berth.
  a.box(x-78,end,near-3,far+4,y-15,y,beam);
  a.box(x-58,end-8,near-2,near+3,y+22,y+31,beam);
  a.bars(tone[2],[[[x-53,near-2,y+22],[x-35,near-2,y],3],[[x-32,near-2,y],[x-1,near-2,y+24],3],[[x+3,near-2,y+24],[x+37,near-2,y],3],[[x+40,near-2,y],[x+75,near-2,y+24],3],[[x+78,near-2,y+24],[mid,near-2,y],3],[[mid,near-2,y],[mid+39,near-2,y+24],3],[[mid+41,near-2,y+24],[mid+79,near-2,y],3],[[mid+80,near-2,y],[end-13,near-2,y+24],3]]);
  a.box(x+31,x+68,near-4,far-1,y-43,y-14,iron);
  a.front(x+36,x+62,near-4.1,y-35,y-18,"#98b2a7");
  a.front(x+44,x+46,near-4.2,y-35,y-18,"#4d6670",true);
  const trolley=(end+x)/2+34;
  a.box(trolley-17,trolley+20,near,far,y-22,y-11,iron);
  a.front(trolley-12,trolley-9,near+2,y-94,y-20,"#34464b");
  a.front(trolley+9,trolley+12,near+2,y-94,y-20,"#34464b");
  a.front(trolley-25,trolley+24,near+2,y-100,y-93,"#c49d59");
  a.front(x-27,x-23,near-3.1,21,y-20,"#d0ab71",true);
  a.front(x+18,x+29,near-3.1,14,24,"#e2c481",true);
  a.front(x+34,x+42,near-4.2,y-40,y-36,"#f1cb85",true);
  return {local:z,x,depth:far*2+10,height:y+31,style:"gantry",faces:a.faces,low:true};
}

function vessel(z:number,x:number,freight:boolean,cleat:number):Spec {
  const a=new Art(), w=freight?62:42, d=freight?30:20, deck=freight?25:16;
  const l=x-w,r=x+w, near=-d, far=d;
  const wake=freight?"#5c8a83a8":"#8ea99aa1";
  a.plane(wake,[
    [[l-35,near-3,-18.7],[r+34,near-3,-18.7],[r+23,near-1,-18.7],[l-40,near-1,-18.7]],
    [[l-25,near-11,-18.7],[r-15,near-11,-18.7],[r-22,near-8,-18.7],[l-21,near-8,-18.7]],
    [[r-8,near-16,-18.7],[r+37,near-16,-18.7],[r+29,near-14,-18.7],[r-10,near-14,-18.7]],
  ]);
  a.face("#253e49",[[l+12,near,-19],[r-15,near,-19],[r,near+8,deck],[l,near+5,deck]]);
  a.face("#355563",[[l+12,near,-19],[l+9,far-3,-19],[l,far,deck],[l,near+5,deck]]);
  a.face("#5f554d",[[l+10,near,-9],[r-12,near,-9],[r-8,near+2,-5],[l+7,near+1,-5]]);
  a.face("#7c8e83",[[l,near+5,deck],[r,near+8,deck],[r-12,far-1,deck],[l+8,far,deck]]);
  a.front(l+10,r-15,near+5,deck-3,deck,"#c9b997");
  // Mooring lines tie into the next solid apron, not into the water polygon.
  if(freight)a.plane("#c6b99b",[
    [[cleat,near-4,9],[cleat,near-3.25,9],[l+5,near+8.75,deck-4],[l+5,near+8,deck-4]],
    [[cleat+3,far+4,10],[cleat+3,far+4.65,10],[l+5,far-7.35,deck-5],[l+5,far-8,deck-5]],
  ],true);
  if(freight){
    container(a,x+16,4,deck,55,17,28,aqua,false);
    container(a,x+13,5,deck+28,49,15,27,rust,false);
    container(a,x+10,-12,deck,55,16,28,ochre,true);
  }
  a.box(l+13,l+49,far-19,far-3,deck,deck+35,pale);
  a.box(l+9,l+51,far-20,far-3,deck+34,deck+40,pale);
  a.front(l+17,l+46,far-19.15,deck+19,deck+31,"#567f83");
  a.front(l+22,l+30,far-19.3,deck+22,deck+27,"#a2bbb1",true);
  a.box(l+32,l+40,far-8,far-4,deck+40,deck+56,iron);
  a.front(l+33,l+41,far-8.1,deck+53,deck+57,rust[2],true);
  if(!freight)a.bars("#52686e",[[[l+45,far-3,deck+38],[l+45,far-3,deck+73],1.6],[[l+36,far-3,deck+60],[l+55,far-3,deck+60],1.5]]);
  return {local:z,x,depth:d*2,height:deck+73,style:"vessel",faces:a.faces,low:freight};
}

function tractor(z:number,x:number):Spec {
  const a=new Art();
  a.top(x-45,x+43,-11,11,1,contact);
  a.box(x-39,x+33,-8,8,2,17,iron);
  a.box(x-36,x+7,-7,7,16,42,yellow);
  a.box(x-27,x+1,-4,6,42,70,iron);
  a.front(x-24,x-2,-4.1,46,66,"#adc1ab");
  a.front(x-13,x-10,-4.15,46,67,"#4e696b");
  a.side(x+3,-6,9,38,86,"#303d43");
  a.side(x+9,-6,9,38,84,"#748184");
  a.box(x+12,x+31,-11,8,7,13,iron);
  a.front(x-39,x-31,-7.2,25,33,"#ded2a1");
  a.front(x-21,x-13,-7.2,25,33,"#ded2a1");
  a.top(x+9,x+47,-7,-5,7,"#adb18d");
  return {local:z,x,depth:24,height:88,style:"tractor",faces:a.faces,low:false};
}

function quay(z:number,x:number,full=false):Spec {
  const a=new Art();
  a.top(x-13,x+16,-4,8,1,contact);
  a.box(x-8,x+9,-4,3,0,8,iron);
  a.box(x-4,x+5,-2,2,8,25,iron);
  a.box(x-11,x+10,-4,4,23,31,yellow);
  if(full) {
    a.box(x-26,x-16,3,8,0,112,iron);
    a.box(x-39,x-13,3,9,108,119,iron);
    a.front(x-37,x-18,2.9,107,111,"#dfc98b");
    a.box(x-57,x-29,-3,6,0,38,aqua);
    a.front(x-53,x-34,-3.2,12,32,"#607a75");
    a.front(x-50,x-39,-3.3,22,25,"#b8b381");
  }
  return {local:z,x,depth:24,height:full?119:31,style:full?"signal":"quay",faces:a.faces,low:full};
}

const TERMINAL=[
  quay(24,215,true), stack(53,-245,[[-37,9,1,blue],[16,-6,1,rust]],false),
  vessel(87,337,false,249), gantry(111,199,true),
  stack(93,-271,[[-44,8,2,aqua],[17,0,1,ochre],[75,-5,1,rust]]),
  vessel(136,350,true,224), quay(155,217), tractor(167,-260),
  stack(189,-278,[[-38,8,2,rust],[18,-8,1,blue]],true),
  quay(193,221,true), vessel(253,352,false,250), quay(256,221),
  stack(258,-248,[[-45,11,1,blue],[12,-5,2,aqua]],false),
  tractor(300,-247), gantry(317,201,false),
  vessel(327,349,true,224), stack(350,-261,[[-54,9,2,ochre],[2,3,3,blue],[61,-4,1,rust]]),
  quay(373,221,true), stack(391,-238,[[-31,9,1,aqua],[24,-3,1,blue]],false),
] as const;
export const PORT_TERMINAL_LANDMARKS = TERMINAL.map(({local,x,style})=>({local,x,style}));
export function portTerminalObject(object:RunnerObject):object is PortRenderable {return "terminalSpec" in object;}
export function portTerminalObstacle(object:RunnerObject) {
  return object.district===2&&object.variant===8&&(object.kind==="arch"||object.kind==="platform");
}
function terminalObstacle(object:RunnerObject):Shape[] {
  const a=new Art(), x=object.x,d=object.depth/2,h=object.height;
  a.top(x-42,x+42,-d-2,d+3,.8,contact);
  if(object.kind==="arch"){
    a.box(x-41,x-32,-d,d,0,103,iron);
    a.box(x+32,x+41,-d,d,0,103,iron);
    a.box(x-41,x+41,-d,d,95,104,iron);
    a.box(x-37,x+37,-d,d,55,77,yellow);
    a.plane("#4a4f47",[-34,-16,2,20].map(j=>[[x+j,-d-.1,57],[x+j+7,-d-.1,57],[x+j+19,-d-.1,75],[x+j+12,-d-.1,75]]));
    a.front(x-7,x+7,-d-.2,82,92,"#b55d43");
    a.front(x-3,x+3,-d-.3,84,89,"#ecb269");
    a.front(x-38,x-33,-d-.1,7,49,"#bdac79");
    a.front(x+33,x+38,-d-.1,7,49,"#bdac79");
  } else {
    a.box(x-43,x+43,-d,d,0,8,iron);
    // Flat crown matches the support plane, rather than a decorative tall stack.
    a.box(x-40,x+40,-d,d,8,h,wood);
    a.plane("#6b5244",[-.65,-.3,0,.32,.65].map(j=>[[x+j*42-2,-d-.1,10],[x+j*42+2,-d-.1,10],[x+j*42+2,-d-.1,h-2],[x+j*42-2,-d-.1,h-2]]));
    a.plane("#967347",[-.6,-.3,0,.3,.6].map(j=>[[x-40,d*j,h+.05],[x+40,d*j,h+.05],[x+40,d*j+.45,h+.05],[x-40,d*j+.45,h+.05]]),true);
    a.front(x-42,x+42,-d-.1,8,13,"#b39362");
    a.front(x-41,x+41,-d-.1,h-5,h-2,"#e2bb7b");
  }
  return a.faces;
}

type Mesh={group:SVGGElement;paths:SVGPathElement[]};
export class RunnerPortTerminal {
  private used=0;
  private actionUsed=0;
  private meshes:Mesh[]=[];
  private actionMeshes:Mesh[]=[];
  private portItems=new Map<number,PortRenderable[]>();
  private obstacles=new Map<string,Shape[]>();
  private colors=new Map<string,string>();
  private light=-1;
  private readonly parent:SVGGElement;
  constructor(parent:SVGGElement) {this.parent=parent;}
  private color(fill:string,light:number){
    if(fill.length!==7)return fill;
    if(this.light!==light){this.colors.clear();this.light=light;}
    let c=this.colors.get(fill);
    if(!c){c=runnerLitColor(fill,.46+light*.54);this.colors.set(fill,c);}
    return c;
  }
  begin(){this.used=0;this.actionUsed=0;}
  collect(distance:number,seed:number,visible:number,detail:number,into:RunnerObject[]) {
    const look=Math.min(visible,FAR_LIMIT);
    const first=Math.max(0,Math.floor((distance-64)/UNIT));
    const last=Math.floor((distance+look)/UNIT);
    for(let i=first;i<=last;i++) {
      const start=i*UNIT;
      if(runnerDistrictIndex(start,seed)!==2)continue;
      let objects=this.portItems.get(i);
      if(!objects) {
        objects=TERMINAL.map((spec,j)=>({id:-(i*64+j+1),kind:"dock-crane",x:spec.x,z:start+spec.local,depth:spec.depth,height:spec.height,district:2,variant:0,passed:false,activatedAt:-1,terminalSpec:spec}));
        this.portItems.set(i,objects);
        if(this.portItems.size>4)this.portItems.delete(this.portItems.keys().next().value!);
      }
      for(const object of objects) {
        const z=object.z-distance, kind=object.terminalSpec.style;
        if(z>470&&kind!=="gantry"&&kind!=="vessel")continue;
        if((detail>0||object.terminalSpec.low)&&z+object.depth/2>-11&&z-object.depth/2<look)into.push(object);
      }
    }
  }
  draw(object:RunnerObject,z:number,project:WorldProject,detail:number,light:number,width:number){
    const fixed=portTerminalObject(object);
    if(fixed) {
      // Cull with an actual screen extent; keep the water-side jib while its mount is in frame.
      const half=object.terminalSpec.style==="gantry"?225:object.terminalSpec.style==="vessel"?85:114;
      if(project(object.x+half,z+object.depth/2).x<180-width/2-4||project(object.x-half,z+object.depth/2).x>180+width/2+4)return null;
    }
    const index=fixed?this.used:this.actionUsed;
    const pool=fixed?this.meshes:this.actionMeshes;
    if(index>=(fixed?MESH_SIZE:ACTION_MESH_SIZE))return null;
    let mesh=pool[index];
    if(!mesh){
      const group=this.parent.ownerDocument.createElementNS(NS,"g");
      setRunnerAttribute(group,"data-runner-port-mesh",`${fixed?"s":"a"}-${index}`);
      this.parent.append(group);
      pool.push(mesh={group,paths:[]});
    }
    if(fixed)this.used++;else this.actionUsed++;
    setRunnerAttribute(mesh.group,"data-runner-port-role",fixed?"scenery":object.kind==="platform"?"pallet":"clearance");
    setRunnerAttribute(mesh.group,"display","inline");
    let layers:Shape[];
    if(fixed)layers=object.terminalSpec.faces;
    else {
      const key=`${object.kind}:${object.x}:${object.height}:${object.depth}`;
      layers=this.obstacles.get(key)??terminalObstacle(object);
      if(!this.obstacles.has(key)){if(this.obstacles.size>=16)this.obstacles.delete(this.obstacles.keys().next().value!);this.obstacles.set(key,layers);}
    }
    let i=0;
    for(const shape of layers) {
      if(shape.detail&&(detail===0||z>145))continue;
      if(i>=PATHS)break;
      let path=mesh.paths[i];
      if(!path){path=this.parent.ownerDocument.createElementNS(NS,"path");mesh.group.append(path);mesh.paths.push(path);}
      i++;
      const polys=shape.faces.map(face=>face.map(([x,local,y])=>project(x,z+local,y)));
      setRunnerPolygons(path,polys);
      setRunnerAttribute(path,"display","inline");
      setRunnerAttribute(path,"fill",this.color(shape.fill,light));
    }
    for(;i<mesh.paths.length;i++)setRunnerAttribute(mesh.paths[i],"display","none");
    return mesh.group;
  }
  end(){
    for(let i=this.used;i<this.meshes.length;i++)setRunnerAttribute(this.meshes[i].group,"display","none");
    for(let i=this.actionUsed;i<this.actionMeshes.length;i++)setRunnerAttribute(this.actionMeshes[i].group,"display","none");
  }
}
