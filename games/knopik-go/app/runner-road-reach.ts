import {runnerLitColor} from "./runner-atmosphere.ts";
import type {WorldProject} from "./runner-architecture.ts";
import {RUNNER_DISTRICT_LENGTH,runnerDistrictIndex} from "./runner-districts.ts";
import {setRunnerAttribute,setRunnerPolygons} from "./runner-svg.ts";

const NS="http://www.w3.org/2000/svg";
const SOLID_EDGE_END=940;
const MAX_APPROACH_STRIPS=26;
const UNMARKED=new Set([1,5,6,7,8,10,11,12]);
type Point=ReturnType<WorldProject>;

/** Road guides are surface paint at their world depth, not UI overlays. */
export class RunnerRoadReach {
  private readonly paths:SVGPathElement[];
  private key="";
  constructor(parent:SVGGElement){
    parent.querySelectorAll("[data-runner-overlay-reach]").forEach(node=>node.remove());
    this.paths=Array.from({length:3},(_,i)=>{
      const path=parent.ownerDocument.createElementNS(NS,"path");
      setRunnerAttribute(path,"data-runner-overlay-reach",String(i));
      setRunnerAttribute(path,"display","none");
      parent.append(path);return path;
    });
  }
  invalidate(){this.key="";}
  paint(distance:number,seed:number,terrain:number,obstacles:number,light:number,flight:number,project:WorldProject){
    const stamp=`${distance}/${seed}/${terrain}/${obstacles}/${light}/${flight}`;
    if(this.key===stamp)return;
    this.key=stamp;
    if(obstacles===230){for(const node of this.paths)setRunnerAttribute(node,"display","none");return;}
    const end=Math.min(terrain,SOLID_EDGE_END),outer:Point[][]=[],inner:Point[][]=[],marks:Point[][]=[];
    const quad=(x1:number,x2:number,y1:number,y2:number,z1:number,z2:number)=>{
      const points=[project(x1,z1,.5),project(x2,z1,.5),project(y2,z2,.5),project(y1,z2,.5)];
      let area=0;
      for(let i=0,j=3;i<4;j=i++)area+=points[j].x*points[i].y-points[i].x*points[j].y;
      return area>0?points.reverse():points;
    };
    for(let i=0,z=156;i<MAX_APPROACH_STRIPS&&z<end;i++){
      const seam=(Math.floor((distance+z)/RUNNER_DISTRICT_LENGTH)+1)*RUNNER_DISTRICT_LENGTH-distance;
      const to=Math.min(z+34,end,seam);
      if(to-z<1e-5){z+=.01;continue;}
      if(!UNMARKED.has(runnerDistrictIndex(distance+(z+to)/2,seed))){
        const a=Math.min(14,3+z*.014),b=Math.min(14,3+to*.014);
        outer.push(quad(-143,-138+a,-143,-138+b,z,to),quad(138-a,143,138-b,143,z,to));
        inner.push(quad(-139,-139+a*.57,-139,-139+b*.57,z,to),quad(139-a*.57,139,139-b*.57,139,z,to));
      }
      z=to;
    }
    const first=Math.ceil((distance+220)/12)*12-distance;
    for(let z=first;z+4.4<=obstacles;z+=12){
      if(UNMARKED.has(runnerDistrictIndex(distance+z+2,seed)))continue;
      for(const x of [-47,47])marks.push(quad(x-2,x+2,x-2,x+2,z,z+4.4));
    }
    for(const [i,[polys,color,alpha]] of ([[outer,"#344854",".77"],[inner,"#c0bfab",".75"],[marks,"#e2cb97",".71"]] as const).entries()){
      const node=this.paths[i];setRunnerAttribute(node,"display",polys.length?"inline":"none");
      if(polys.length){
        setRunnerAttribute(node,"fill",runnerLitColor(color,light));
        setRunnerAttribute(node,"fill-opacity",alpha);
        setRunnerPolygons(node,polys);
      }
    }
  }
}
