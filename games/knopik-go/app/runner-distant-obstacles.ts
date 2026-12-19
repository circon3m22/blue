import {runnerLitColor} from "./runner-atmosphere.ts";
import type {WorldProject} from "./runner-architecture.ts";
import type {RunnerObject} from "./runner-engine.ts";
import {setRunnerAttribute,setRunnerPolygons} from "./runner-svg.ts";

/** The extra range only paints objects already produced by the engine. Coin,
 * powerup, enemy, crossing and world generation ranges are deliberately separate. */
export const RUNNER_NEAR_OBSTACLE_RANGE=230;
export const RUNNER_DISTANT_OBSTACLE_SLOTS=10;
const NS="http://www.w3.org/2000/svg";
const ARCH=new Set(["arch","snag-arch","stone-arch","saw-beam"]);
const LOW=new Set(["barrier","fence","thorn","mower","fallen-log","rockfall"]);
const BOX=new Set(["cargo","truck","car","hedge","timber-stack"]);
export function runnerDistantObstacle(kind:string) {return ARCH.has(kind)||LOW.has(kind)||BOX.has(kind);}
export function runnerObstacleRange(profile:{detail:number;lighting:boolean}) {
  return profile.detail===0?230:profile.lighting?360:310;
}
export class RunnerDistantObstacles {
  private used=0;
  private lights=-1;
  private readonly colors=new Map<string,string>();
  private readonly parent:SVGGElement;
  private readonly pool:{group:SVGGElement;paths:SVGPathElement[]}[]=[];
  constructor(parent:SVGGElement) {
    this.parent=parent;
    parent.querySelectorAll("[data-runner-far-obstacle]").forEach(node=>node.remove());
  }
  begin(){this.used=0;}
  draw(object:RunnerObject,z:number,cutoff:number,light:number,project:WorldProject){
    if(this.used>=RUNNER_DISTANT_OBSTACLE_SLOTS)return null;
    const alpha=Math.min(1,Math.max(0,(cutoff-z)/Math.min(16,cutoff-RUNNER_NEAR_OBSTACLE_RANGE)));
    if(!(alpha>.035))return null;
    const index=this.used++;
    let mesh=this.pool[index];
    if(!mesh){
      const group=this.parent.ownerDocument.createElementNS(NS,"g");
      setRunnerAttribute(group,"data-runner-far-obstacle",String(index));
      const paths=Array.from({length:3},()=>this.parent.ownerDocument.createElementNS(NS,"path"));
      group.append(...paths);this.parent.append(group);this.pool.push(mesh={group,paths});
    }
    const pack=object.kind==="cargo"||object.kind==="timber-stack",car=object.kind==="car";
    const half=object.kind==="truck"?36:car?30:37;
    const depth=object.kind==="truck"?9:Math.max(1.5,Math.min(12,object.depth/2));
    const x=object.x,d=z-depth;
    const height=object.height||(car?62:object.kind==="truck"?136:ARCH.has(object.kind)?103:pack?102:47);
    const p=(xx:number,y:number,dz=d)=>project(x+xx,dz,y);
    const face=(a:number,b:number,lo:number,hi:number)=>[p(a,lo),p(b,lo),p(b,hi),p(a,hi)];
    const set=(i:number,color:string,polys:ReturnType<WorldProject>[][])=>{
      const path=mesh.paths[i];
      setRunnerAttribute(path,"display",polys.length?"inline":"none");
      if(polys.length){
        if(this.lights!==light){this.lights=light;this.colors.clear();}
        let lit=this.colors.get(color);
        if(!lit){lit=runnerLitColor(color,.62+light*.38);this.colors.set(color,lit);}
        setRunnerAttribute(path,"fill",lit);
        setRunnerPolygons(path,polys);
      }
    };
    setRunnerAttribute(mesh.group,"display","inline");
    setRunnerAttribute(mesh.group,"fill-opacity",String(Math.round(alpha*20)/20));
    if(ARCH.has(object.kind)){
      const steel=object.district===5?"#7686a2":object.district===2?"#695e55":"#786b5d";
      set(0,steel,[face(-half,-half+8,0,height),face(half-8,half,0,height)]);
      const lower=object.variant===8||object.kind==="saw-beam"?55:height-39;
      set(1,object.district===5?"#a8c8c9":object.district===2?"#d2ad66":"#ceba90",[face(-half,half,lower,lower+21)]);
      set(2,steel,[face(-half,half,height-8,height)]);
    }else{
      const tone=object.kind==="hedge"||object.kind==="thorn"?"#709577":pack&&object.district===2?"#719096":pack?"#927d62":car?"#8c8a83":LOW.has(object.kind)?"#aa8a6d":"#868b87";
      set(0,tone,[face(-half,half,1,height*(car?.63:.94))]);
      const roof=height*(car?.84:.94),roofHalf=car?22:half;
      set(1,LOW.has(object.kind)?"#e1c18b":"#c7c2ac",[[p(-roofHalf,roof),p(roofHalf,roof),p(roofHalf,roof,z+depth),p(-roofHalf,roof,z+depth)]]);
      set(2,"#5d6d75",car?[face(-22,22,height*.63,roof)]:pack?[face(-half+13,-half+17,height*.22,height*.84),face(half-17,half-13,height*.22,height*.84)]:LOW.has(object.kind)?[face(-half+4,half-4,height*.60,height*.78)]:[]);
    }
    return mesh.group;
  }
  end(){for(let i=this.used;i<this.pool.length;i++)setRunnerAttribute(this.pool[i].group,"display","none");}
}
