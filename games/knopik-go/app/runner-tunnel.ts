import { setRunnerAttribute, setRunnerPolygons } from "./runner-svg.ts";
import type { RunnerObject } from "./runner-engine";
import type { WorldProject } from "./runner-architecture";
const NS = "http://www.w3.org/2000/svg";
type Poly = { x: number; y: number }[];
const NEON = ["#88d0cb", "#dfb886", "#b4a1d2", "#99bbc9"];

/** Pooled, projected tunnel shells. Secondary objects share the original path budget. */
export class RunnerTunnel {
  private pool: { group: SVGGElement; surfaces: SVGPathElement[] }[];
  private used = 0;
  constructor(svg: SVGSVGElement) {
    svg.querySelectorAll('[data-runner-mesh="tunnel"]').forEach(node => node.remove());
    const parent = svg.querySelector<SVGGElement>('[data-runner-tunnel]')!;
    this.pool = Array.from({ length: 30 }, () => {
      const group = svg.ownerDocument.createElementNS(NS, "g"); setRunnerAttribute(group, "data-runner-mesh", "tunnel"); setRunnerAttribute(group, "display", "none");
      const surfaces = Array.from({ length: 15 }, () => svg.ownerDocument.createElementNS(NS, "path"));
      group.append(...surfaces); parent.append(group); return { group, surfaces };
    });
  }
  begin() { this.used = 0; }
  draw(object: RunnerObject, z: number, project: WorldProject, clock: number, reduced: boolean, detail = 4) {
    const mesh = this.pool[this.used++]; if (!mesh) return null;
    const near = Math.max(-7.9, z - 15), far = z + 15;
    if (far <= -7.9) { setRunnerAttribute(mesh.group, "display", "none"); return null; }
    setRunnerAttribute(mesh.group, "display", "inline");
    const entrance=object.kind==="tunnel-entrance";
    const detailed=detail>0&&z<165&&far-near>18;
    // Keep eight portal layers. The four small wall fittings do not project past the near set.
    mesh.surfaces.forEach((path,i)=>setRunnerAttribute(path,"display",(entrance?i<8:i<10||i===14||detailed)?"inline":"none"));
    const paint = (i: number, fill: string, ...polys: Poly[]) => {
      setRunnerPolygons(mesh.surfaces[i], polys);
      setRunnerAttribute(mesh.surfaces[i],"fill",fill);
    };
    const face = (x1: number, x2: number, h1: number, h2: number, d = z): Poly =>
      [project(x1,d,h1),project(x2,d,h1),project(x2,d,h2),project(x1,d,h2)];
    const deck = (x1: number, x2: number, h: number, d1 = near, d2 = far): Poly =>
      [project(x1,d1,h),project(x2,d1,h),project(x2,d2,h),project(x1,d2,h)];
    if(entrance) {
      paint(0,"#374753",face(-218,-154,0,410),face(154,218,0,410),face(-218,218,380,416));
      paint(1,"#808c8b",face(-215,-168,8,388),face(168,215,8,388),face(-215,215,393,411));
      paint(2,"#b5b6a3",face(-209,-172,313,387),face(172,209,313,387),face(-214,214,411,418),face(-218,-160,2,14),face(160,218,2,14));
      paint(3,"#506672",face(-211,-171,20,157),face(171,211,20,157),face(-212,-169,161,167),face(169,212,161,167),face(-212,-170,254,260),face(170,212,254,260));
      paint(4,"#223342",face(-157,157,389,409),face(-165,-154,0,385),face(154,165,0,385),face(-168,168,378,388));
      paint(5,"#79beb8",face(-156,156,380,384),face(-164,-160,25,378),face(160,164,25,378),face(-8,8,392,402));
      paint(6,"#d4ad75",face(-199,-173,174,217),face(173,199,174,217),face(-96,-80,394,402),face(80,96,394,402));
      paint(7,"#445762",face(-196,-185,183,209),face(185,196,183,209),face(-199,-190,53,142),face(190,199,53,142));
      return mesh.group;
    }
    const wall = (x: number, h1: number, h2: number, d1 = near, d2 = far): Poly =>
      [project(x,d1,h1),project(x,d2,h1),project(x,d2,h2),project(x,d1,h2)];
    const c = object.variant % 4;
    const active = !reduced && object.variant % 8 === 5 && Math.floor(clock * 2) % 4 === 3;
    paint(0, "#354b55",wall(-164,0,380));
    paint(1, "#3d535e",wall(164,0,380));
    paint(2, "#223444",deck(-164,164,380));
    paint(3, "#223942",wall(-163,2,62),wall(163,2,62));
    paint(4, "#54717a",wall(-163,148,290),wall(163,148,290));
    paint(5, "#647d80",wall(-162,82,88),wall(162,82,88),wall(-162,223,227),wall(162,223,227));
    paint(6, "#49636a",face(-164,-155,0,380,far),face(155,164,0,380,far),face(-164,164,373,382,far));
    paint(7, NEON[c],face(-158,-154,34,378,far),face(154,158,34,378,far),face(-158,158,376,380,far));
    paint(8, "#568b89",wall(-161,36,39),wall(161,36,39),deck(-163,-156,1),deck(156,163,1));
    paint(9, "#405564",deck(-14,14,378),deck(-98,-94,378),deck(94,98,378));
    if (detailed) {
      paint(10,"#314955",wall(-162,168,284,near+6,far-5),wall(162,168,284,near+6,far-5));
      const serviceSide=object.variant%2?162:-162;
      paint(11,"#35454d",wall(serviceSide,49,131,near+10,far-3));
      paint(12,"#677c76",wall(serviceSide,127,131,near+10,far-3),wall(serviceSide,109,113,near+11,far-4),wall(serviceSide,64,69,near+11,far-4));
      paint(13,"#d3bd81",wall(serviceSide,95,101,near+13,near+14.5),wall(serviceSide,95,101,near+16,near+17.5));
    }
    paint(14, active?"#759c9e":"#c5ded5",deck(-10,10,377,near+(far-near)*.23,far-(far-near)*.2));
    return mesh.group;
  }
  end() { for (let i = this.used; i < this.pool.length; i++) setRunnerAttribute(this.pool[i].group, "display", "none"); }
}
