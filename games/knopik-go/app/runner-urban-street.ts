import {RUNNER_DISTRICT_LENGTH} from './runner-districts.ts';
import {runnerLitColor} from './runner-atmosphere.ts';
import {setRunnerAttribute,setRunnerPolygons} from './runner-svg.ts';
import type {WorldProject} from './runner-architecture.ts';
import type {RunnerEngine} from './runner-engine';

// Road width is 280; leave the central lanes, crossing and depth order alone.
// Seven local materials suffice for all districts, with at most two districts
// in view (184m < 420m). No static scenery objects compete for pool slots.
export const RUNNER_URBAN_STREET_PATHS=14;
const STREET_LIMIT=184;
const CURB_LIMIT=128;
const layout:Record<number,readonly string[]> = {
  0:['#7e756e','#d1b49c','#ad9889','#99887c','#c3ad97'],
  1:['#a68a72','#d0b095','#baa588','#ab9177','#cfb497'],
  2:['#747678','#b1ac98','#93948b','#837e76','#b6a794'],
  3:['#555470','#9798aa','#76778d','#686579','#9f90ae'],
  6:['#8c6c5d','#c8a287','#b49878','#9e816b','#dbc094'],
  9:['#687c88','#c2c9c4','#9aa8a6','#8d9f9e','#b9cac8'],
};
type StreetSource = Pick<RunnerEngine,'districtAt'|'objects'>;
type Point={x:number;y:number;scale:number};
type StreetRange={district:number;from:number;to:number};

/** Subtract the actual railway openings and split at exact district boundaries. */
export function runnerUrbanStreetRanges(engine:StreetSource,distance:number):StreetRange[] {
  const end=distance+STREET_LIMIT, start=Math.max(0,distance-5);
  const rail:number[]=[];
  for(const object of engine.objects)if(object.kind==='crossing'&&object.z>start-9&&object.z<end+9)rail.push(object.z);
  rail.sort((a,b)=>a-b);
  const result:StreetRange[]=[];
  let cursor=start;
  while(cursor<end) {
    const district=engine.districtAt(cursor);
    const stop=Math.min(end,(Math.floor(cursor/RUNNER_DISTRICT_LENGTH)+1)*RUNNER_DISTRICT_LENGTH);
    if(district!==2&&layout[district]) {
      let from=cursor;
      for(const z of rail) {
        if(z+9<=from||z-9>=stop)continue;
        if(z-9>from)result.push({district,from:from-distance,to:z-9-distance});
        from=Math.max(from,z+9);
      }
      if(from<stop)result.push({district,from:from-distance,to:stop-distance});
    }
    cursor=stop;
  }
  return result;
}

/** Small compound geometry overlay shared by native SVG, Canvas and WebGL. */
export class RunnerUrbanStreet {
  private readonly paths:SVGPathElement[];
  constructor(parent:SVGGElement) {
    parent.querySelectorAll('[data-runner-urban-street]').forEach(node=>node.remove());
    this.paths=Array.from({length:RUNNER_URBAN_STREET_PATHS},(_,i)=> {
      const node=parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg','path');
      setRunnerAttribute(node,'data-runner-urban-street',String(i));
      setRunnerAttribute(node,'display','none');
      parent.append(node);
      return node;
    });
  }
  paint(engine:StreetSource,distance:number,detail:number,illumination:number,project:WorldProject) {
    if(detail<2) {
      for(const path of this.paths)setRunnerAttribute(path,'display','none');
      return;
    }
    const shapes:Point[][][]=Array.from({length:RUNNER_URBAN_STREET_PATHS},()=>[]);
    const colors:string[]=[];
    const variants:number[]=[];
    const quad=(slot:number,side:number,x1:number,x2:number,z1:number,z2:number,h=0)=> {
      if(z2-z1<.11)return;
      const a=side===1?x1:-x2,b=side===1?x2:-x1;
      shapes[slot].push([project(a,z1,h),project(b,z1,h),project(b,z2,h),project(a,z2,h)]);
    };
    for(const {district,from,to} of runnerUrbanStreetRanges(engine,distance)) {
      if(!variants.includes(district))variants.push(district);
      const slot=variants.indexOf(district)*5;
      for (let i=0;i<5;i++)colors[slot+i]=layout[district][i];
      const flush=district===1||district===6;
      const height=flush?1.1:district===9?1.8:2.6;
      const curb=flush?148:145;
      const estate=district===9?502:district===2?470:district===3?448:district===0?428:390;
      const verge=district===9?884:district===2?768:district===3?724:district===0?666:588;
      // A setback of larger slabs connects rear shop entrances to their lane.
      // The muted verge beyond it leaves breathing room around background blocks.
      for(let z=from;z<to;z+=26) {
        const end=Math.min(to,z+26);
        for(const side of [-1,1]) {
          quad(slot+2,side,220,estate,z,end);
          quad(slot+3,side,estate,verge,z,end);
          if(district===9||district===2)quad(slot+4,side,estate-7,estate-4,z,end);
        }
      }
      for(let z=Math.ceil((distance+from)/18)*18-distance;z<Math.min(to,86);z+=18) {
        const end=Math.min(to,z+.6), even=Math.round((distance+z)/18)%2===0;
        for(const side of [-1,1]) {
          quad(slot+3,side,even?224:276,even?284:estate-7,z,end);
          if(even)quad(slot+3,side,284,285,z,Math.min(to,z+17));
          // On broad courtyards, mark the gap to a service door rather than
          // scattering bricks onto the playable lanes.
          if(district!==2&&district!==9&&!even)quad(slot+4,side,estate-23,estate-9,z,Math.min(to,z+2));
        }
      }
      // Near and far strips follow real terrain with the base road's same projection.
      // Sixteen-metre samples keep triangle and projection costs bounded.
      for(let z=from;z<Math.min(to,CURB_LIMIT);z+=16) {
        const end=Math.min(to,CURB_LIMIT,z+16);
        for(const side of [-1,1]) {
          const x=side*curb;
          shapes[slot].push([project(x,z),project(x,end),project(x,end,height),project(x,z,height)]);
          quad(slot+1,side,curb,curb+(flush?11:8),z,end,height);
        }
      }
      const seamStep=district===1?5:district===9?12:district===3?9:7;
      const maxSeams=detail===2?78:96;
      for(let z=Math.ceil((distance+from)/seamStep)*seamStep-distance; z<Math.min(to,maxSeams);z+=seamStep) {
        const index=Math.round((distance+z)/seamStep);
        for(const side of [-1,1]) {
          // Stagger granite, brick and paver seams instead of striping the street.
          const first=curb+9,last=219,yEnd=Math.min(to,z+.25);
          if(district===9)quad(slot+3,side,first,last,z,yEnd);
          else if(index%2)quad(slot+3,side,first,first+27,z,yEnd);
          else quad(slot+2,side,first+27,last-Math.floor((index%3)*7),z,yEnd);
          if((index+side)%3===0)quad(slot+4,side,curb+10,curb+19,z,Math.min(to,z+1));
        }
      }
      if(!flush)for(let z=Math.ceil((distance+from)/32)*32-distance;z+2.35<Math.min(to,91);z+=32) {
        const index=Math.round((distance+z)/32),side=index%2?1:-1;
        // Storm grates sit outside the yellow lane edge, not within the run.
        colors[10]='#4f5665';colors[11]='#a2a3a0';
        quad(10,side,141,curb+5,z,z+2,0);
        for(let i=0;i<3;i++)quad(11,side,142+i*2.7,143+i*2.7,z+.25,z+1.75,0);
      }
      if(district===9||district===6)for(let z=Math.ceil((distance+from)/26)*26-distance;z+1<Math.min(to,85);z+=26){
        const side=Math.round((distance+z)/26)%2?1:-1;
        colors[12]='#ba9564';colors[13]='#d8bd8b';
        quad(12,side,163,187,z,z+1);
        for(let x=165;x<186;x+=5)quad(13,side,x,x+2,z+.2,z+.8);
      }
    }
    for(let i=0;i<this.paths.length;i++) {
      const path=this.paths[i];setRunnerAttribute(path,'display',shapes[i].length?'inline':'none');
      if(shapes[i].length){setRunnerPolygons(path,shapes[i]);setRunnerAttribute(path,'fill',runnerLitColor(colors[i],illumination));}
    }
  }
}
