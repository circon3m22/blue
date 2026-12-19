import { RUNNER_DISTRICT_LENGTH, runnerDistrictIndex } from "./runner-districts.ts";
import { runnerLitColor } from "./runner-atmosphere.ts";
import { setRunnerAttribute, setRunnerPolygons } from "./runner-svg.ts";
import type { WorldProject } from "./runner-architecture.ts";

export const RUNNER_PORT_WATER_LEVEL = -19;
const D = RUNNER_DISTRICT_LENGTH;
const NEAR = -8;
const DEFAULT_REACH = 420;
const COARSE_START = 480;
// Projection scales world x even at the last slice; this spans ultrawide
// viewports at the longest supported range without relying on clear colour.
const OUTER = 64000;
// Wider pads stay under the gantry footings; shallower coves let the water
// silhouette read in a narrow portrait without moving the real running lanes.
const EDGE: readonly (readonly [number, number])[] = [[0,228],[43,228],[51,257],[111,257],[118,241],[183,241],[193,272],[251,272],[259,239],[293,239],[306,248],[326,248],[336,262],[378,262],[389,228],[420,228]];
const PORT_DRAIN = -139;
const PORT_RIM = 139;
const PORT_APRON = -503;
const palette = {
  sea: "#456d79", seaDeep: "#38606e", seaShadow: "#345766", swell: "#6e9397", foam: "#7d9e9c", wake: "#5c8994",
  asphalt: "#575c63", patchDark: "#4e555c", patchLight: "#626871", curb: "#aaa699",
  apron: "#747675", yard: "#666a68", quay: "#858681", apronWet: "#686d6b", quayWet: "#737a77", deckJoint: "#656c6c", coping: "#a5a395",
  seawall: "#435560", seawallCap: "#435560", wetWall: "#557277", wallJoint: "#384952", dockMark: "#ab9b6b", hose: "#3f5055",
  puddle: "#525c68", puddleGlint: "#82949e", skid: "#454d53", lanePaint: "#aaa899",
} as const;
export const RUNNER_PORT_SURFACE_PATHS = Object.keys(palette).length;
type Slot = keyof typeof palette;
type Point = ReturnType<WorldProject>;
type Section = { start:number; from:number; to:number };
const sandSeams: readonly (readonly [number,number,number])[] = [[-490,-321,22],[-306,-163,39],[-493,-270,63],[-263,-137,81],[-475,-332,112],[-325,-141,133],[-489,-211,157],[-364,-143,182]];
const repairPatches: readonly (readonly [number,number,number,number,number])[] = [[-99,-35,16,6,0],[-127,-81,35,11,1],[9,109,66,8,1],[-32,51,86,9,0],[-131,-75,113,8,1],[62,123,136,9,0],[-68,-24,160,9,1],[-118,-87,198,7,0],[-14,43,222,10,1],[60,114,264,16,0],[-130,-72,271,20,1],[-17,20,306,6,1],[83,138,322,9,0],[-82,-31,341,9,0],[22,76,378,13,0],[-123,-84,399,12,1]];
const apronStains: readonly (readonly [number,number,number,number])[] = [[-456,-336,36,22],[-316,-236,68,31],[-513,-376,97,28],[-405,-237,150,25],[-464,-386,212,24],[-337,-245,278,23],[-492,-381,329,25],[-307,-224,361,18]];
const puddles: readonly (readonly [number,number,number,number])[] = [[-118,16,33,7],[-42,56,22,6],[59,107,38,7],[-125,145,27,6],[45,188,30,7],[-101,235,45,11],[116,274,19,7],[-49,317,27,8],[36,354,25,5],[89,398,41,9]];

/** A piecewise continuous berth footprint. Its right-angle pads are places
 * that crane and warehouse scenery can use, not a shader on the ground. */
export function runnerPortQuayX(local: number) {
  if(local<=0)return EDGE[0][1];
  for(let i=1;i<EDGE.length;i++) if(local<=EDGE[i][0]) {
    const [a,x]=EDGE[i-1],[b,x2]=EDGE[i];
    return x+(x2-x)*(local-a)/(b-a);
  }
  return EDGE[EDGE.length-1][1];
}

export function runnerPortSurfaceRanges(distance:number,seed:number,ahead=DEFAULT_REACH): Section[] {
  const from = Math.max(0,distance+NEAR), to=distance+Math.max(0,Math.min(1600,Number.isFinite(ahead)?ahead:DEFAULT_REACH));
  const ranges: Section[] = [];
  for(let start=Math.floor(from/D)*D;start<to;start+=D)if(runnerDistrictIndex(start,seed)===2) {
    ranges.push({start,from:Math.max(start,from),to:Math.min(start+D,to)});
  }
  return ranges;
}

export function runnerPortSurfaceRange(distance:number,seed:number) {
  return runnerPortSurfaceRanges(distance,seed)[0];
}

/** Fixed path pool, local to the port. No extra timers, atlas or per-frame DOM.
 * All levels of detail share the ground/water topology. High adds only the
 * smaller painted/tar and chip fragments on the same planes. */
export class RunnerPortSurfaces {
  private readonly paths: Record<Slot,SVGPathElement>;
  private readonly root:SVGGElement;
  private stamp="";
  constructor(parent:SVGGElement) {
    parent.querySelectorAll('[data-runner-port-surface]').forEach(node=>node.remove());
    this.root=parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg','g');
    setRunnerAttribute(this.root,'data-runner-port-surface','');
    setRunnerAttribute(this.root,'display','none');
    parent.append(this.root);
    this.paths={} as Record<Slot,SVGPathElement>;
    for(const slot of Object.keys(palette) as Slot[]) {
      const p=parent.ownerDocument.createElementNS('http://www.w3.org/2000/svg','path');
      setRunnerAttribute(p,'data-runner-port-plane',slot);
      this.root.append(p);this.paths[slot]=p;
    }
  }
  invalidate() { this.stamp=""; }
  paint(distance:number,seed:number,detail:number,illumination:number,rain:number,clock:number,flight:number,reducedMotion:boolean,project:WorldProject,ahead=DEFAULT_REACH) {
    const wet=Math.round(rain*5)/5, drift=reducedMotion?0:Math.floor(clock*4);
    const key=`${distance}/${seed}/${detail}/${illumination}/${wet}/${flight}/${drift}/${ahead}`;
    if(key===this.stamp)return;
    this.stamp=key;
    const regions=runnerPortSurfaceRanges(distance,seed,ahead);
    setRunnerAttribute(this.root,'display',regions.length?'inline':'none');
    if(!regions.length)return;
    const shapes={} as Record<Slot,Point[][]>;
    const put=(slot:Slot,p:Point[])=>{
      // These contours are all additive material patches, not SVG cut-outs.
      // A bend can flip a vertical face in screen space; consistent winding
      // prevents an overlapping wall face from becoming a spurious hole.
      let area=0;
      for(let i=0,j=p.length-1;i<p.length;j=i++)area+=p[j].x*p[i].y-p[i].x*p[j].y;
      if(area>0)p.reverse();
      if(area!==0)(shapes[slot]??=[]).push(p);
    };
    for(const {start,from,to} of regions) {
      const localFrom=from-start,localTo=to-start;
      const at=(x:number,z:number,h=0)=>project(x,start+z-distance,h);
      const quad=(slot:Slot,getLeft:number|((z:number)=>number),getRight:number|((z:number)=>number),a:number,b:number,h=0)=> {
        const z1=Math.max(localFrom,a),z2=Math.min(localTo,b);if(z2-z1<.1)return;
        const x1=typeof getLeft==="number"?getLeft:getLeft(z1),x2=typeof getRight==="number"?getRight:getRight(z1);
        const x3=typeof getRight==="number"?getRight:getRight(z2),x4=typeof getLeft==="number"?getLeft:getLeft(z2);
        put(slot,[at(x1,z1,h),at(x2,z1,h),at(x3,z2,h),at(x4,z2,h)]);
      };
      const edge=(z:number)=>runnerPortQuayX(z);
      const coarseAt=distance+COARSE_START-start;
      const clipped:number[]=[];
      for(const [z] of EDGE)if(z>localFrom&&z<localTo)clipped.push(z);
      if(coarseAt>localFrom&&coarseAt<localTo) {clipped.push(coarseAt);clipped.sort((a,b)=>a-b);}
      const breaks=[localFrom,...clipped,localTo];
      for(let i=0;i<breaks.length-1;i++) {
        const a=breaks[i],b=breaks[i+1];
        const wide=a>=coarseAt, x1=edge(a), x2=edge(b);
        // Each seam reuses exactly the same projected bank vertices. Water stays
        // below the quay at both quality levels and both district boundaries.
        const inside1=at(x1,a),inside2=at(x2,b),water1=at(x1,a,RUNNER_PORT_WATER_LEVEL),water2=at(x2,b,RUNNER_PORT_WATER_LEVEL);
        const outer1=at(OUTER,a,RUNNER_PORT_WATER_LEVEL),outer2=at(OUTER,b,RUNNER_PORT_WATER_LEVEL);
        put('sea',[water1,outer1,outer2,water2]);
        // Broad material planes continue through the coarse transition with
        // the same colors and widths. The LOD must not look like a moving bank.
        quad('seaDeep',z=>edge(z)+165,OUTER,a,b,RUNNER_PORT_WATER_LEVEL);
        quad('seaShadow',edge,z=>edge(z)+20,a,b,RUNNER_PORT_WATER_LEVEL);
        quad('yard',-OUTER,PORT_APRON,a,b);
        quad('apron',PORT_APRON,PORT_DRAIN,a,b);
        quad('asphalt',PORT_DRAIN,PORT_RIM,a,b);
        put('quay',[at(PORT_RIM,a),inside1,inside2,at(PORT_RIM,b)]);
        put('seawall',[water1,inside1,inside2,water2]);
        if(!wide)put('wetWall',[water1,at(x1,a,RUNNER_PORT_WATER_LEVEL+4),at(x2,b,RUNNER_PORT_WATER_LEVEL+4),water2]);
        quad('coping',z=>edge(z)-7,edge,a,b,2.4);
        if(!wide){quad('curb',-144,-139,a,b,.6);quad('curb',139,143,a,b,.6);}
        // The dry previous district meets the incoming bank here. The other
        // end opens into the distant bay at this same water level; no crosswall.
        if(a===0)put('seawallCap',[water1,outer1,at(OUTER,a),inside1]);
      }
      if(detail>0) {
        const cutOff=Math.min(localTo,distance-start+194);
        for(const [x1,x2,base,len] of apronStains) {
          const a=Math.max(localFrom,base),b=Math.min(cutOff,base+len);
          if(b-a<2)continue;
          const d=(b-a)*.22;
          put('apronWet',[at(x1+28,a),at(x2-31,a),at(x2-31,a+d),at(x2,a+d),at(x2,b-d),at(x2-19,b-d),at(x2-19,b),at(x1+16,b),at(x1+16,b-d),at(x1,b-d),at(x1,a+d),at(x1+28,a+d)]);
        }
        for(const [x1,x2,base] of sandSeams)for(let z=base;z<cutOff;z+=191) {
          if(z<localFrom)continue;
          quad('deckJoint',x1,x2,z,z+.43);
          quad('deckJoint',x2,x2+1.25,z,z+Math.min(11,cutOff-z));
        }
        for(let z=Math.ceil(localFrom/17)*17;z<cutOff;z+=17) {
          // Dark gaps between coping slabs, concrete grinding, and ghosted loading-box corners.
          quad('deckJoint',z=>edge(z)-11,z=>edge(z)-1,z,z+.31,2.45);
          const b=Math.min(cutOff,z+.56);
          if(b>z)put('wallJoint',[at(edge(z),z,-17),at(edge(z),z,1),at(edge(b),b,1),at(edge(b),b,-17)]);
          const side=Math.round(z/17)%3;
          if(side!==1)quad('quayWet',z=>edge(z)-(side===2?26:15),z=>edge(z)-8,z+1,Math.min(cutOff,z+(side===2?10:14)));
          if(side===0) {
            quad('hose',-177,-174,z,z+12);quad('hose',-197,-194,z,z+12);
            quad('dockMark',-318,-286,z+2,z+2.7);quad('dockMark',-286,-282,z+2,z+10);
            quad('dockMark',z=>edge(z)-26,z=>edge(z)-18,z+3,z+3.8);
          }
        }
        for(const [x1,x2,base,len,shade] of repairPatches) {
          // Pixel-cut corners keep repairs irregular; depth stays tied to the road.
          const z1=Math.max(base,localFrom),z2=Math.min(base+len,cutOff);if(z2-z1<1)continue;
          const step=Math.min(1.35,(z2-z1)*.25);
          const patch=shade?'patchLight':'patchDark';
          quad(patch,x1+11,x2-14,z1,z1+step);
          quad(patch,x1,x2,z1+step,z2-step);
          quad(patch,x1+5,x2-22,z2-step,z2);
        }
        for(const [x,z,width,len] of puddles) {
          if(z<localFrom+.5||z+len>cutOff)continue;
          const expand=wet*3, w=width+expand;
          put('puddle',[at(x-9,z),at(x+w*.58,z),at(x+w*.58,z+.9),at(x+w,z+.9),at(x+w,z+len*.6),at(x+w*.39,z+len*.6),at(x+w*.39,z+len),at(x-8,z+len),at(x-8,z+len*.6),at(x-13,z+len*.6),at(x-13,z+len*.24),at(x-9,z+len*.24)]);
          if(detail>=3) {
            quad('puddleGlint',x-4,x+w*.52,z+.84,z+1.12);
            quad('puddleGlint',x+4,x+w*.76,z+len*.51,z+len*.62);
          }
        }
        for(let z=Math.ceil(localFrom/9)*9;z<cutOff;z+=9) {
          const i=Math.round(z/9), offset=(i*73+11)%112;
          const waveside=15+(i*29+13)%50;
          const phase = reducedMotion?0:Math.round(Math.sin(drift*.34+i)*2);
          const base=edge(z)+waveside+phase;
          const clip=Math.min(cutOff,z+.26+(i%3)*.14);
          quad(i%3?'swell':'foam',base,base+20+(i*31)%82,z,clip,RUNNER_PORT_WATER_LEVEL);
          if(i%2===0)quad('foam',t=>edge(t)+4,t=>edge(t)+9,z,z+3.2,RUNNER_PORT_WATER_LEVEL);
          if(detail>=3) {
            if(i%3!==1) {
              const arm=base+76+(i*29)%277+phase;
              quad('wake',arm,arm+38+(i*17)%93,z+1.6,z+2.35,RUNNER_PORT_WATER_LEVEL);
              if(i%3===0)quad('wake',arm+44,arm+121,z+3.5,z+3.82,RUNNER_PORT_WATER_LEVEL);
            }
            const x=(i%2?-1:1)*(142-offset*.28);
            quad('skid',x-7,x+2,z,z+.7);quad('patchLight',x+12,x+20,z+1.6,z+2.2);
          }
        }
        // Dock approach and turnout marks lie alongside the route, not in every lane.
        for(const z of [40,102,168,242,306,365,399]) {
          quad('lanePaint',-132,-127,z,z+3.5);
          quad('lanePaint',127,132,z+1,z+4.5);
        }
      }
    }
    for(const slot of Object.keys(palette) as Slot[]) {
      const path=this.paths[slot], shape=shapes[slot];
      setRunnerAttribute(path,'display',shape?.length?'inline':'none');
      if(!shape?.length)continue;
      setRunnerPolygons(path,shape);
      setRunnerAttribute(path,'fill',runnerLitColor(palette[slot],illumination));
      if(slot==='puddleGlint')setRunnerAttribute(path,'fill-opacity',String(.26+wet*.28+(1-illumination)*.12));
      if(slot==='foam'||slot==='swell'||slot==='wake')setRunnerAttribute(path,'fill-opacity',slot==='foam'?'.51':slot==='wake'?'.47':'.68');
    }
  }
}
