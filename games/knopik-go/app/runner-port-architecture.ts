import {runnerLitColor,runnerMixColor} from './runner-atmosphere.ts';
import {RUNNER_DISTRICT_LENGTH} from './runner-districts.ts';
import {setRunnerAttribute,setRunnerPolygons} from './runner-svg.ts';
import type {WorldProject} from './runner-architecture.ts';
import type {RunnerEngine} from './runner-engine';

// The west side is industrial land, the east side is working quay and water.
// This plan is in district-relative world coordinates. It does not consume any
// run RNG, own a collision slot or snap to generic city scenery markers.
export type RunnerPortShed = {
  x1:number;x2:number;z1:number;z2:number;eaves:number;rise:number;
  bays:number;open:readonly number[]; roof:'gable'|'saw'|'lean'; material:number;
};
export const RUNNER_PORT_SHEDS:readonly RunnerPortShed[] = [
  {x1:-742,x2:-346,z1:33,z2:112,eaves:200,rise:36,bays:4,open:[1,3],roof:'gable',material:0},
  {x1:-529,x2:-378,z1:112,z2:127,eaves:86,rise:9,bays:1,open:[],roof:'lean',material:2},
  {x1:-683,x2:-422,z1:174,z2:229,eaves:154,rise:22,bays:3,open:[0],roof:'lean',material:1},
  {x1:-818,x2:-378,z1:247,z2:310,eaves:171,rise:48,bays:3,open:[1],roof:'saw',material:2},
  {x1:-692,x2:-421,z1:349,z2:393,eaves:155,rise:25,bays:2,open:[0],roof:'gable',material:0},
];
const MATERIALS=[
  {end:'#928778',wall:'#787568',roof:'#444e51',roofLit:'#67706f',rib:'#898578',skirt:'#575b55',steel:'#635f59',trim:'#b3a78d',oxide:'#875d4a'},
  {end:'#8e7d6e',wall:'#777376',roof:'#4b525c',roofLit:'#626674',rib:'#87818a',skirt:'#59545b',steel:'#786959',trim:'#a49782',oxide:'#8b5e56'},
  {end:'#82908a',wall:'#647b77',roof:'#414e51',roofLit:'#586c69',rib:'#76918b',skirt:'#53645e',steel:'#546966',trim:'#a2ac94',oxide:'#906959'},
] as const;
const DRAW_AHEAD = 320;
const CUT_NEAR = -8;
const NS='http://www.w3.org/2000/svg';
const LAYER_COUNT=23;
const SHED_POOL=RUNNER_PORT_SHEDS.length;
const DIGITS=[0b1110111,0b0010010,0b1011101,0b1011011,0b0111010,0b1101011,0b1101111,0b1010010,0b1111111,0b1111011];
type Point=ReturnType<WorldProject>;
type PortEngine=Pick<RunnerEngine,'distance'|'districtAt'|'seed'>;

export function runnerPortShedsInView(engine:PortEngine,lookAhead=DRAW_AHEAD) {
  const {distance}=engine;
  const start=Math.floor(Math.max(0,distance+CUT_NEAR)/RUNNER_DISTRICT_LENGTH);
  const end=Math.floor((distance+lookAhead)/RUNNER_DISTRICT_LENGTH);
  // A shuffled seed may bring two offshore terminals into an extended view.
  // Keep the closest one, never replace its loading bays with far silhouettes.
  for(let index=start;index<=end;index++) {
    const offset=index*RUNNER_DISTRICT_LENGTH;
    if(engine.districtAt(offset+8)!==2)continue;
    const result:{shed:RunnerPortShed;from:number;to:number}[]=[];
    for(let i=RUNNER_PORT_SHEDS.length-1;i>=0;i--) {
      const shed=RUNNER_PORT_SHEDS[i];
      const from=offset+shed.z1-distance,to=offset+shed.z2-distance;
      if(from<=lookAhead&&to>CUT_NEAR)result.push({shed,from,to});
    }
    if(result.length)return result;
  }
  return [];
}

/** Corrugated shells in world-space with closed and open loading bays, porch
 * slabs, roof ribs and ventilation. No full-volume raster or per-frame nodes. */
export class RunnerPortArchitecture {
  private readonly pool:{group:SVGGElement;path:SVGPathElement[]}[];
  private engine:PortEngine | undefined;
  private key='';
  constructor(parent:SVGGElement) {
    parent.querySelectorAll('[data-runner-port-shed]').forEach(node=>node.remove());
    const doc=parent.ownerDocument;
    this.pool=Array.from({length:SHED_POOL},(_,i)=> {
      const group=doc.createElementNS(NS,'g');
      setRunnerAttribute(group,'data-runner-port-shed',String(i));
      setRunnerAttribute(group,'display','none');
      const path=Array.from({length:LAYER_COUNT},()=>doc.createElementNS(NS,'path'));
      group.append(...path);parent.append(group);
      return {group,path};
    });
  }
  invalidate() { this.key=''; }
  paint(engine:PortEngine,detail:number,illumination:number,project:WorldProject,flightView=0,lookAhead=DRAW_AHEAD) {
    const key=`${engine.distance}/${engine.seed}/${detail}/${illumination}/${flightView}/${lookAhead}`;
    if(engine===this.engine&&key===this.key)return;
    this.engine=engine;this.key=key;
    const visible=detail>0?runnerPortShedsInView(engine,lookAhead):[];
    for(let i=0;i<this.pool.length;i++) {
      const item=this.pool[i];const data=visible[i];
      setRunnerAttribute(item.group,'display',data?'inline':'none');
      if(data)this.paintShed(item.path,data.shed,data.from,data.to,detail,illumination,project);
    }
  }
  private paintShed(paths:SVGPathElement[],shed:RunnerPortShed,from:number,to:number,detail:number,light:number,p:WorldProject) {
    const z0=Math.max(from,CUT_NEAR), z1=to;
    const silhouette=from>480;
    const d=z1-from, {x1,x2,eaves:h,rise}=shed;
    const c=MATERIALS[shed.material],dark='#3e4543',concrete='#8b8777';
    const shapes:Point[][][]=Array.from({length:LAYER_COUNT},()=>[]);
    const add=(slot:number,points:readonly (readonly [number,number,number])[])=>shapes[slot].push(points.map(([x,z,y])=>p(x,z,y)));
    const side=(slot:number,a:number,b:number,l:number,u:number,x=x2)=> {
      a=Math.max(CUT_NEAR,a);b=Math.min(z1,b);
      if(b-a>.10&&u-l>.10)add(slot,[[x,a,l],[x,b,l],[x,b,u],[x,a,u]]);
    };
    const end=(slot:number,a:number,b:number,l:number,u:number,z=from)=> {
      if(z<CUT_NEAR||b-a<.1||u-l<.1)return;
      add(slot,[[a,z,l],[b,z,l],[b,z,u],[a,z,u]]);
    };
    const flat=(slot:number,a:number,b:number,fromDepth:number,toDepth:number,y:number)=> {
      const near=Math.max(CUT_NEAR,fromDepth);
      if(toDepth-near>.1)add(slot,[[a,near,y],[b,near,y],[b,toDepth,y],[a,toDepth,y]]);
    };
    const near=from<115;
    // Low concrete platform is physically attached to the long wall; its top
    // and riser reach the freight yard but never overlap the service road.
    if(near) {
      flat(0,x1+8,x2+47,from-2.7,to+3.1,0);
      flat(1,x2,x2+39,from+2,to-2,11);
      side(2,from+2,to-2,0,11,x2+39);
      end(2,x2,x2+39,0,11,from+2);
    }
    side(3,z0,z1,0,h);
    end(4,x1,x2,0,h);
    if(near) {
      side(5,z0,z1,0,19);
      end(5,x1,x2,0,19);
      side(6,z0,z1,19,21);
      end(6,x1,x2,19,21);
      // Broad vertical corrugation, grouped as one dark and one light path.
      // Beyond the warehouse approach the fine layer is not emitted.
      const period=detail>=3?2.55:4.8;
      for(let z=from+1.6;z<to-1;z+=period) {
        side(7,z,z+.38,24,h-7);
        if(detail>=3)side(8,z+.38,z+.56,32,h-11);
      }
      if(from>=CUT_NEAR)for(let x=x1+14;x<x2-10;x+=detail>=3?16:27) {
        end(7,x,x+2,25,h-7);
        if(detail>=3)end(8,x+2,x+3.25,28,h-11);
      }
      // Full width structural band below the clerestory, with uneven vents in
      // darker bays and subdued reflected-color glazing above the loading doors.
      side(5,z0,z1,h-36,h-29);side(6,z0,z1,h-30,h-28);
      const unit=(d-7)/shed.bays, bayH=Math.min(74,h*.57);
      for(let i=0;i<shed.bays;i++) {
        const a=from+3.5+i*unit, b=a+unit;
        const doorA=a+unit*.11, doorB=b-unit*.14;
        const opening=shed.open.includes(i);
        side(9,doorA-.45,doorB+.45,11,bayH+5);
        side(10,doorA-.17,doorB+.2,bayH+1,bayH+4);
        side(10,doorA-.45,doorA+.13,11,bayH+3);
        side(10,doorB-.1,doorB+.45,11,bayH+3);
        if(opening) {
          // Dark interior brickwork reads through a raised overhead door;
          // floor and bumper strips actually extend away from the façade.
          side(11,doorA+.6,doorB-.6,14,bayH-14);
          side(12,doorA+.9,doorB-.8,bayH-15,bayH-1);
          side(13,doorA+.9,doorB-.8,bayH-9,bayH-7);
          side(10,doorA+1.4,doorB-1.6,bayH-16,bayH-13);
          flat(13,x2-13,x2+28,doorA,doorB,12);
          side(6,doorA,doorB,1,7,x2+39.15);
          // Steel bumpers and pallet marks sit on the platform, not the road.
          side(14,doorA-.25,doorA+.35,11,25,x2+33);
          side(14,doorB-.3,doorB+.3,11,25,x2+33);
          flat(14,x2+6,x2+25,doorB-.35,doorB+.20,12.15);
        } else {
          side(12,doorA+.2,doorB-.2,13,bayH-1);
          for(let y=17;y<bayH-2;y+=5)side(13,doorA+.3,doorB-.3,y,y+1.2);
          side(13,doorA+.3,doorB-.3,12,16);
        }
        if(h>110) {
          const signA=a+unit*.32, signY=bayH+8;
          side(11,signA-.26,signA+1.54,signY-1,signY+12.6);
          const bars=[[.12,.54,10.05,11.4],[0,.12,6.37,10],[.55,.67,6.37,10],[.12,.54,5.08,6.35],[0,.12,1.37,5.05],[.55,.67,1.37,5.05],[.12,.54,.04,1.35]];
          for(const [j,n] of [0,(i+1+2*shed.material)%10].entries()) {
            for(const [index,[l,r,low,high]] of bars.entries()) {
              if(DIGITS[n]&(1<<(6-index)))side(21,signA+j*.8+l,signA+j*.8+r,signY+low,signY+high);
            }
          }
          // Restrained amber cages above working doors, brighter after dusk.
          const lap=b-unit*.25;
          side(11,lap-.31,lap+.47,bayH+7,bayH+15);
          side(22,lap-.14,lap+.27,bayH+8.5,bayH+11.5);
          side(11,a+unit*.24,b-unit*.22,h-51,h-38);
          side(13,a+unit*.31,b-unit*.27,h-49,h-41);
          side(7,a+unit*.52,a+unit*.57,h-49,h-41);
        }
      }
      if(from>=CUT_NEAR) {
        const gate=x2-Math.min(95,(x2-x1)*.52);
        end(9,gate-29,gate+24,0,60); end(10,gate-31,gate+26,60,65);
        end(12,gate-23,gate+18,3,56);end(13,gate-17,gate+11,31,49);
        end(14,gate+8,gate+15,23,26);
        const vent=x1+(x2-x1)*.26;
        end(9,vent-20,vent+21,h-54,h-30);
        end(13,vent-16,vent+17,h-49,h-35);
        end(7,vent-2,vent+1,h-49,h-35);
      }
    }
    const over=4.5, left=x1-over, right=x2+over;
    const ra=Math.max(CUT_NEAR,from-.7), rb=to+.7;
    if(silhouette) {
      flat(15,left,right,from-.7,to+.7,h);
    } else if(shed.roof==='saw') {
      // Real sawtooth profiles: each roof strip is an offset sloping plane,
      // then a darker north-facing clerestory, not triangles stuck on the facade.
      const roofSpan=(rb-(from-.7))/3;
      for(let i=0;i<3;i++) {
        const a=from-.7+i*roofSpan,b=a+roofSpan, peak=b-roofSpan*.24;
        const p0=Math.max(CUT_NEAR,a), p1=Math.max(CUT_NEAR,peak);
        if(peak>p0+.1) {
          const y=h+4+rise*(p0-a)/(peak-a);
          add(15,[[left,p0,y],[right,p0,y],[right,peak,h+rise+4],[left,peak,h+rise+4]]);
          add(16,[[right,p0,h],[right,peak,h],[right,peak,h+rise+4],[right,p0,y]]);
        }
        if(b>p1+.1) {
          const y=h+3+rise*(b-p1)/(b-peak);
          add(17,[[left,p1,y],[right,p1,y],[right,b,h+3],[left,b,h+3]]);
          add(16,[[right,p1,h],[right,b,h],[right,b,h+3],[right,p1,y]]);
        }
      }
    } else {
      const ridge=shed.roof==='lean'?x1+(x2-x1)*.22:x1+(x2-x1)*.49;
      add(15,[[left,ra,h],[left,rb,h],[ridge,rb,h+rise],[ridge,ra,h+rise]]);
      add(17,[[ridge,ra,h+rise],[ridge,rb,h+rise],[right,rb,h],[right,ra,h]]);
      if(from>=CUT_NEAR)add(16,[[left,ra,h],[ridge,ra,h+rise],[right,ra,h]]);
      add(18,[[ridge-3,ra,h+rise-.3],[ridge-3,rb,h+rise-.3],[ridge+3,rb,h+rise-.3],[ridge+3,ra,h+rise-.3]]);
      if(near)for (let z=from+5;z<to-3;z+=7) if(z>=CUT_NEAR) {
        add(19,[[right,z,h],[ridge,z,h+rise],[ridge,z+.42,h+rise],[right,z+.42,h]]);
      }
    }
    if(!silhouette) {
      side(20,z0,z1,h-4,h+1,right);
      if(from>=CUT_NEAR)end(20,left,right,h-4,h+1,ra);
    }
    const haze=Math.round(Math.max(0,Math.min(.66,(from-260)/760*.66))*24)/24;
    const air=haze?runnerLitColor('#94a4a7',light):'';
    const colors=['#74746b',concrete,'#65665d',c.wall,c.end,c.skirt,c.trim,c.skirt,c.rib,
      dark,c.trim,'#252e31',c.steel,'#697c77',c.oxide,c.roof,c.end,c.roofLit,c.trim,c.roof,c.skirt,'#e2d4b8','#e8c585'];
    for(let i=0;i<paths.length;i++) {
      const node=paths[i], show=!!shapes[i].length;
      setRunnerAttribute(node,'display',show?'inline':'none');
      if(show){
        setRunnerPolygons(node,shapes[i]);
        const lit=runnerLitColor(colors[i],i===22?Math.max(light,.85):light);
        setRunnerAttribute(node,'fill',haze?runnerMixColor(lit,air,haze):lit);
      }
    }
  }
}
