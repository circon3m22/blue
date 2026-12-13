import {snowRandom} from './snow-random';
/** The street artwork uses one path per material. Paint each sprite on a small
 * square grid first so boughs can overlap without accumulating SVG elements. */
type Point = readonly [number, number];
export type Material = { fill: string; d: string };
export type PaintedBranch = {
  root: Point;
  tip: Point;
  depth: number;
  radius: number;
  stiffness: number;
  materials: Material[];
};
export type Crown = { core: Material[]; limbs: PaintedBranch[]; top: Material[] };

function branch(grid: PixelGrid, root: Point, tip: Point, depth: number, radius: number, stiffness: number): PaintedBranch {
  return {
    root: [root[0] * 2, root[1] * 2],
    tip: [tip[0] * 2, tip[1] * 2],
    depth, radius, stiffness, materials: grid.materials(),
  };
}

class PixelGrid {
  private pixels: (string | undefined)[];

  constructor(private left: number, private top: number, private width: number, private height: number) {
    this.pixels = new Array(width * height);
  }

  dot(x: number, y: number, fill: string) {
    const col = Math.round(x) - this.left;
    const row = Math.round(y) - this.top;
    if (col >= 0 && col < this.width && row >= 0 && row < this.height)
      this.pixels[row * this.width + col] = fill;
  }

  at(x:number,y:number){
    return this.pixels[(y-this.top)*this.width+x-this.left];
  }

  span(x: number, y1: number, y2: number, fill: string) {
    for (let y = Math.round(y1); y <= Math.round(y2); y++) this.dot(x, y, fill);
  }

  polygon(fill: string, points: readonly Point[]) {
    const ymin = Math.max(this.top, Math.floor(Math.min(...points.map(p => p[1]))));
    const ymax = Math.min(this.top + this.height, Math.ceil(Math.max(...points.map(p => p[1]))));
    for (let row = ymin; row < ymax; row++) {
      const cy = row + .5;
      const cuts: number[] = [];
      for (let i = 0; i < points.length; i++) {
        const [x0, y0] = points[i];
        const [x1, y1] = points[(i + 1) % points.length];
        if ((y0 <= cy && cy < y1) || (y1 <= cy && cy < y0))
          cuts.push(x0 + (x1 - x0) * (cy - y0) / (y1 - y0));
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2)
        for (let x = Math.ceil(cuts[i] - .5); x < cuts[i + 1] - .5; x++) this.dot(x, row, fill);
    }
  }

  materials(): Material[] {
    const paths = new Map<string, string[]>();
    for (let row = 0; row < this.height; row++) {
      let col = 0;
      while (col < this.width) {
        const fill = this.pixels[row * this.width + col];
        const start = col++;
        while (col < this.width && this.pixels[row * this.width + col] === fill) col++;
        if (!fill) continue;
        const runs = paths.get(fill) ?? [];
        runs.push(`M${this.left + start} ${this.top + row}h${col - start}v1h-${col - start}Z`);
        paths.set(fill, runs);
      }
    }
    return Array.from(paths, ([fill, runs]) => ({ fill, d: runs.join("") }));
  }
}

const spruce = {
  outline: '#23373c', dark: '#354f50', shadow: '#456862',
  pine: '#52786b', tips: '#79968a', frost: '#90a9ac',
};
const blueSpruce = {
  outline: '#293d51', dark: '#3c5869', shadow: '#4d7084',
  pine: '#60869a', tips: '#7fa2ae', frost: '#9ab9bf',
};
const dwarfPine = {
  outline: '#384444', dark: '#4a5750', shadow: '#596c58',
  pine: '#6f8666', tips: '#8fa37d', frost: '#a5b1a1',
};
const snow = {
  lip: '#819eb0', blue: '#abc5d0', light: '#d3e2e4',
  fresh: '#eaf0e9', sun: '#fff2d6',
};

// Each row describes the west reach, east reach and drop of a single whorl.
// The tip and rain shadow can be different even on whorls on the same trunk.
const firProfiles = [
  {height:99,lean:2,load:1.04,palette:spruce,whorls:[[5,4,3],[9,11,4],[12,14,6],[17,17,7],[20,24,9],[26,22,10],[28,31,11],[24,27,13]]},
  {height:109,lean:-9,load:.83,palette:blueSpruce,whorls:[[5,4,4],[5,11,5],[9,12,8],[11,14,9],[13,17,10],[17,20,12],[18,26,13],[15,26,12],[12,21,15]]},
  {height:82,lean:4,load:1.25,palette:dwarfPine,whorls:[[8,7,5],[16,18,8],[23,20,7],[27,29,8],[36,31,11],[35,29,13]]},
  {height:103,lean:12,load:1.11,palette:spruce,whorls:[[7,4,4],[13,6,6],[18,11,8],[24,14,9],[22,20,10],[33,20,11],[39,24,12]]},
  {height:86,lean:-4,load:.65,palette:spruce,whorls:[[5,6,5],[8,11,4],[14,7,7],[17,16,8],[14,20,9],[28,13,9],[22,29,12]]},
  {height:107,lean:3,load:1.19,palette:blueSpruce,whorls:[[7,9,3],[11,9,5],[15,17,6],[20,13,8],[20,22,9],[28,20,10],[25,28,12],[34,29,13],[30,35,12]]},
  {height:72,lean:11,load:1.34,palette:dwarfPine,whorls:[[8,7,3],[19,12,6],[23,20,7],[25,29,9],[36,31,10],[38,27,12]]},
  {height:111,lean:-7,load:.75,palette:blueSpruce,whorls:[[4,4,3],[6,7,4],[9,8,6],[9,11,7],[13,9,8],[11,15,8],[15,16,10],[15,19,10],[22,17,11],[16,21,12]]},
  {height:86,lean:-13,load:.92,palette:dwarfPine,whorls:[[6,5,4],[12,8,5],[17,13,6],[19,15,9],[17,23,9],[32,29,10],[26,34,11]]},
];

/** A loaded spruce limb first sags under its snow pillow, then turns up
 * towards its tip. Needle tassels hang below the irregular blue snow lip. */
function bough(grid: PixelGrid, root: Point, length: number, drop: number, thickness: number, load: number, phase: number, needles: typeof spruce) {
  const size = Math.max(3, Math.round(Math.abs(length)));
  const side = Math.sign(length);
  const random=snowRandom(Math.floor(739*phase+size*133+root[1]*591+length*197));
  const fringe:Point[]=[];
  for (let col = 0; col <= size; col++) {
    const t = col / size;
    const width = Math.sin(Math.PI * (.06 + t * .90)) ** .58;
    const turn = Math.max(0, t - .8) * 5;
    const ridge = root[1] + drop * (t * .67 + Math.sin(t * Math.PI / 2) * .33) - turn * 2.8;
    const scallop = Math.sin(t * 15 + phase) * .65 + Math.sin(t * 7 - phase) * .8;
    const pillow = (thickness * .52 + 1.5) * load * width;
    const top = Math.round(ridge - pillow - scallop);
    const seam = Math.round(ridge + pillow * .32 + .75 * Math.sin(t * 17 + phase));
    const tassel = Math.max(0, Math.sin(col * .92 + phase)) ** 3;
    const bottom = Math.round(ridge + thickness * width * (.72 + tassel * .54));
    const x = root[0] + col * side;
    grid.span(x, top, bottom, needles.outline);
    grid.span(x, seam, bottom - 1, side < 0 ? needles.pine : needles.dark);
    if (bottom - seam > 3 && Math.sin(col * 1.1 + phase) > .3) {
      grid.span(x, seam + 1, bottom - 2, side < 0 ? needles.tips : needles.shadow);
    }
    // Groups of little downward-growing sprays under the original whorl.
    if(t>.12&&bottom>seam+1&&random()<.38){
      const sprig=Math.min(5,Math.round(thickness*(.17+.38*random())));
      fringe.push([x,bottom-1]);
      grid.span(x,bottom-sprig,bottom-1,side<0?needles.shadow:needles.outline);
      grid.dot(x,bottom-sprig,side<0?needles.tips:needles.pine);
    }
    if (seam <= top || t > .96) continue;
    grid.span(x, top, seam, snow.lip);
    const mid = Math.max(top, seam - Math.max(1, Math.round(pillow * .45)));
    grid.span(x, top, mid, side < 0 ? snow.light : snow.blue);
    const cut = Math.sin(t * 9 + phase) + Math.cos(t * 18 - phase);
    if (mid > top && (side < 0 || cut > -.35)) {
      grid.span(x, top, top + Math.max(0, Math.round((mid - top) * .54)), side < 0 ? snow.fresh : snow.light);
    }
    if (side < 0 && cut > .75 && top < mid) grid.dot(x, top, snow.sun);
    if(seam-top>3){
      const crest=top+Math.floor((mid-top)*(.38+.22*Math.sin(phase+t*25)));
      if(Math.cos(phase+t*33)>.42)grid.dot(x,crest,side<0?snow.light:snow.fresh);
      if(Math.sin(phase+t*22)>.29)grid.dot(x,seam-1,side<0?snow.blue:needles.frost);
      if(random()>.88)grid.dot(x,top-1,side<0?snow.fresh:snow.light);
    }
    if (t > .22 && t < .85 && cut < -1.15 && col % 7 < 2)
      grid.dot(x, seam, needles.frost);
  }
  for(const [x,y] of fringe){
    const len=Math.max(1,Math.round(thickness*(.14+.35*random())));
    for(let j=0;j<len;j++){
      const xx=x+side*Math.floor(j*.65);
      grid.dot(xx,y+j,needles.outline);
      if(j+1<len)grid.dot(xx+side,y+j,side<0?needles.pine:needles.shadow);
    }
    if(random()<.37)grid.dot(x+side,y,needles.frost);
  }
}

const treeGrid = () => new PixelGrid(-80, -118, 161, 130);

function makeFir(index: number): Crown {
  const {height,lean,load,palette:needles,whorls}=firProfiles[index];
  const grid=()=>new PixelGrid(-55,-118,111,131);
  const base=grid(),top=grid(),limbs:PaintedBranch[]=[];
  const axis=(t:number)=>Math.round(lean*(1-t)**1.3);
  roots(base,index,6+index%4);
  wood(base,[[0,2],[1,-28],[axis(.6),-53],[axis(.3),-75],[lean,-height]],4.8+load,index,false);
  const west:Point[]=[],east:Point[]=[];
  whorls.forEach(([left,right],i)=>{
    const t=i/(whorls.length-1),y=Math.round(-height+5+t*(height-32));
    west.push([axis(t)-Math.round(left*.53),y]);
    east.unshift([axis(t)+Math.round(right*.53),y]);
  });
  base.polygon(needles.dark,[[lean,-height],...west,[0,-11],...east]);

  for(let i=whorls.length-1;i>=0;i--){
    const t=i/(whorls.length-1),[left,right,drop]=whorls[i];
    const x=axis(t),y=Math.round(-height+4+t*(height-32));
    const thickness=2.7+t*6,phase=index*1.77+i*1.43;
    const low=i>=whorls.length-2;
    const westGrid=low?grid():top,eastGrid=low?grid():top,near=low?grid():top;
    const westDrop=drop*(1.01+.16*Math.cos(phase)),eastDrop=drop*(.91+.23*Math.sin(phase));
    bough(westGrid,[x,y],-left,westDrop,thickness,load,phase,needles);
    bough(eastGrid,[x,y+1],right,eastDrop,thickness*.89,load,phase+1,needles);
    if(i>0){
      bough(near,[x+1,y+1],right*.57,drop+4,thickness*.80,load*.92,phase+2.4,needles);
      bough(near,[x-1,y+2],-left*.49,drop+6,thickness*.88,load,phase+4.1,needles);
      const front=Math.sin(phase)*(4+right*.18);
      bough(near,[x,y+1],front<0?front-2:front+2,drop+7,thickness*.78,load,phase+.6,needles);
    }
    if(low)limbs.push(
      branch(westGrid,[x,y],[x-left,y+westDrop-2.8],4,12,118),
      branch(eastGrid,[x,y+1],[x+right,y+eastDrop-1.8],2,12,134),
      branch(near,[x,y+1],[x+1,y+drop+5],26,17,146),
    );
  }
  top.polygon(needles.pine,[[lean-1,-height+7],[lean,-height-2],[lean+2,-height],[lean+3,-height+8]]);
  top.polygon(snow.light,[[lean-2,-height+4],[lean-1,-height-1],[lean+1,-height-4],[lean+2,-height],[lean+1,-height+5]]);
  top.dot(lean,-height-2,snow.sun);
  return {core:base.materials(),limbs,top:top.materials()};
}

const bark = { edge: '#3c4448', shade: '#52626a', wood: '#665b54', light: '#8f8171' };

/** Tapered pixel strokes keep the same stair-stepped edges as the firs. */
function wood(grid: PixelGrid, points: readonly Point[], width: number, phase: number, capped: boolean, colour=bark) {
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    const dx = x1 - x0, dy = y1 - y0;
    const distance = Math.ceil(Math.hypot(dx, dy));
    for (let step = 0; step <= distance; step++) {
      const progress = step / Math.max(1, distance);
      const t = (i - 1 + progress) / (points.length - 1);
      const x = Math.round(x0 + dx * progress), y = Math.round(y0 + dy * progress);
      const r = Math.max(.5, width * (1 - t) ** .82 + .25 * Math.sin(phase + step * .7));
      for (let offset = -Math.ceil(r); offset <= Math.ceil(r); offset++) {
        const rise = Math.floor(Math.sqrt(Math.max(0, r * r - offset * offset)));
        if (Math.abs(offset) > r + .11) continue;
        grid.span(x + offset, y - rise, y + rise, colour.edge);
        if (rise > 1) {
          grid.span(x + offset, y - rise + 1, y, offset < 1 ? colour.light : colour.wood);
          grid.span(x + offset, y + 1, y + rise - 1, colour.shade);
        }
      }
    }
  }
  // Lay the snow along the top of the limb after painting the bark.
  if (!capped) return;
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1], [x1, y1] = points[i];
    const span = Math.abs(x1 - x0);
    if (span < 3 || Math.abs(y1 - y0) > span * 1.15) continue;
    for (let j = 1; j < span; j++) {
      const t = j / span, progress = (i - 1 + t) / (points.length - 1);
      const swell = Math.sin(t * Math.PI) + .21 * Math.sin(j * .76 + phase);
      const r = width * (1 - progress) ** .82;
      const x = x0 + Math.sign(x1 - x0) * j, y = Math.round(y0 + (y1 - y0) * t - r);
      const cap = Math.max(1, Math.round((r * .62 + 1.6) * swell));
      grid.span(x, y - cap, y + 1, snow.lip);
      grid.span(x, y - cap, y, snow.light);
      if (cap > 1) grid.span(x, y - cap, y - 1, snow.fresh);
      if (cap > 2 && Math.sin(j * .53 + phase) > .3) grid.dot(x, y - cap, snow.sun);
    }
  }
}

function roots(grid:PixelGrid,index:number,radius:number){
  const reach=radius*2.7;
  grid.polygon('#99adb5',[[-reach,-1],[-radius,-4],[radius,-4],[reach+4,0],[radius+4,4],[-radius,4]]);
  const side=index%2?1:-1;
  grid.polygon('#49484a',[[-radius,-2],[-3,-7],[4,-7],[radius,0],[radius*1.8*side,2],[side*4,2],[-radius,1]]);
  grid.polygon(snow.fresh,[[-reach,0],[-radius,-3],[-4,-3],[-5,0],[radius+4,1],[radius*1.5,3],[-radius,3]]);
}

const birch={edge:'#4c5462',shade:'#838d99',wood:'#aaa99e',light:'#e6dfc9'};
const alder={edge:'#3b4352',shade:'#635a5d',wood:'#826455',light:'#aa8972'};
const willow={edge:'#423e48',shade:'#615865',wood:'#80716d',light:'#9f8c7d'};

// Trunks and branch systems in pixel coordinates. Each row on a limb is
// the root height, bend, tip and depth below the front-facing plane.
const bareProfiles=[
  {trunk:[[0,1],[1,-22],[-2,-44],[5,-67],[9,-88],[11,-98]],width:6.4,tone:bark,limbs:[[-22,-19,-25,-38,-30,10],[-33,23,-34,44,-44,7],[-42,-17,-51,-32,-53,-6],[-55,18,-65,30,-74,-12],[-66,-10,-76,-8,-93,-4],[-77,16,-87,23,-98,3]]},
  {trunk:[[0,0],[-2,-20],[-5,-38],[-13,-58],[-23,-73],[-26,-86]],width:6.8,tone:willow,limbs:[[-19,15,-26,34,-23,14],[-29,-22,-28,-42,-37,8],[-46,12,-49,31,-55,0],[-52,-23,-58,-40,-65,-9],[-64,-9,-79,2,-90,-2],[-71,-31,-80,-41,-92,2]]},
  {trunk:[[0,2],[2,-17],[-1,-35],[3,-55],[4,-71],[11,-84]],width:8,tone:alder,limbs:[[-20,-20,-20,-46,-26,11],[-29,24,-29,46,-41,8],[-40,-19,-44,-33,-52,-2],[-47,14,-53,35,-73,-12],[-51,-10,-67,-21,-76,-7],[-67,12,-75,18,-76,3]]},
  {trunk:[[0,2],[2,-18],[11,-36],[18,-53],[21,-73],[28,-85]],width:5.7,tone:bark,limbs:[[-18,19,-22,35,-28,12],[-30,-12,-30,-24,-35,7],[-41,28,-45,47,-46,-1],[-49,2,-58,-14,-65,-8],[-64,25,-67,46,-77,-9],[-69,14,-82,15,-92,6]]},
  {trunk:[[0,2],[-1,-17],[-4,-39],[-5,-61],[-8,-81],[-12,-108]],width:5.1,tone:birch,limbs:[[-21,-13,-26,-20,-41,16],[-34,11,-38,30,-49,5],[-44,-18,-50,-32,-64,-3],[-59,10,-66,21,-86,-8],[-72,-20,-80,-27,-97,-9],[-81,-2,-92,11,-107,2]]},
  {trunk:[[0,2],[2,-17],[-2,-35],[-5,-57],[-19,-73],[-21,-94]],width:6.9,tone:alder,limbs:[[-18,-14,-27,-32,-38,11],[-27,20,-28,38,-30,7],[-38,-15,-49,-39,-54,-1],[-54,11,-62,21,-73,-8],[-65,-28,-77,-34,-88,-4],[-76,-12,-86,-8,-103,2]]},
  {trunk:[[0,2],[2,-22],[0,-43],[3,-66],[8,-87],[11,-108]],width:4.7,tone:birch,limbs:[[-21,10,-28,21,-40,9],[-29,-13,-35,-16,-52,7],[-48,12,-57,23,-67,-1],[-58,-8,-65,-15,-78,-8],[-75,17,-83,27,-105,-10],[-88,1,-97,0,-109,2]]},
  {trunk:[[0,2],[-6,-19],[-6,-36],[-11,-52],[-23,-73],[-24,-88]],width:7.8,tone:alder,limbs:[[-17,-24,-17,-41,-24,13],[-26,8,-33,27,-36,8],[-40,-30,-48,-51,-51,-1],[-51,5,-59,15,-77,-9],[-62,-23,-80,-35,-85,-9],[-74,-17,-88,-15,-98,3]]},
  {trunk:[[0,2],[4,-15],[8,-33],[16,-46],[27,-61],[32,-79]],width:7.3,tone:willow,limbs:[[-19,24,-20,52,-24,12],[-24,-17,-23,-37,-27,10],[-37,29,-39,53,-50,-3],[-46,-9,-51,-28,-64,-4],[-55,41,-62,56,-73,-10],[-63,20,-76,19,-89,3]]},
] as const;

type BareProfile={
  trunk:readonly Point[];width:number;tone:typeof bark;
  limbs:readonly (readonly [number,number,number,number,number,number])[];
};

// Skeleton endpoints stay fixed so the animated layers still meet their hinges.
// Intermediate bends, forks and bark are baked once, never during a frame.
function leafless(profile:BareProfile,index:number,tall:boolean):Crown {
  const {trunk,width,tone}=profile;
  const grid=tall?canopyGrid:treeGrid,core=grid(),top=grid(),limbs:PaintedBranch[]=[];
  const random=snowRandom(7431+index*493+(tall?137:0));
  const high=trunk[trunk.length-1][1],slender=tone===birch;
  const at=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
  const axis=(y:number)=>{
    const i=trunk.findIndex((p,i)=>i>0&&p[1]<=y);
    const a=trunk[i-1],b=trunk[i];
    return at(a,b,(y-a[1])/(b[1]-a[1]))[0];
  };
  function stroke(layer:PixelGrid,a:Point,b:Point,r0:number,r1:number,cap=false){
    const dx=b[0]-a[0],dy=b[1]-a[1],steps=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)));
    const phase=random()*6.28,tilt=Math.abs(dx)/Math.max(1,Math.hypot(dx,dy));
    const snowy=cap&&tilt>.55;
    for(let i=0;i<=steps;i++){
      const t=i/Math.max(1,steps),[x,y]=at(a,b,t);
      const r=r0+(r1-r0)*t,thick=Math.max(0,Math.round(r-.35));
      const xx=Math.round(x),yy=Math.round(y);
      if(!thick){layer.dot(xx,yy,tone.edge);continue}
      for(let j=-thick;j<=thick;j++){
        const col=j===thick||j===-thick?tone.edge:j>0?tone.shade:j===-thick+1?tone.light:tone.wood;
        if(Math.abs(dx)>Math.abs(dy))layer.dot(xx,yy+j,col);
        else layer.dot(xx+j,yy,col);
      }
      if(snowy&&i>0&&Math.sin(t*5+phase)+.8>0){
        const row=yy-thick;
        layer.dot(xx,row,snow.blue);
        if(r>1.3)layer.span(xx,row-Math.max(1,Math.round(r*.55+.6*Math.sin(i*.45))),row-1,snow.fresh);
      }
    }
  }
  function twig(layer:PixelGrid,origin:Point,angle:number,len:number,r:number,level:number){
    let pt=origin;
    for(let j=0;j<3;j++){
      angle+=(random()-.5)*.69;
      const next:Point=[pt[0]+Math.cos(angle)*len/3,pt[1]+Math.sin(angle)*len/3];
      stroke(layer,pt,next,r*(1-j/3),r*(1-(j+1)/3),j===0&&r>1.2);
      if(level>0&&j<2&&len>6&&(j===0||random()>.29)){
        const sign=j===0?-1:1;
        twig(layer,next,angle+sign*(.44+random()*.74),len*(.29+random()*.29),r*.44,level-1);
      }
      pt=next;
    }
  }
  // Shade the uninterrupted trunk by distance from its centre, keeping a
  // light-facing ridge, streaks of exposed timber, knots and a flared foot.
  roots(core,index,width+1);
  for(let y=high;y<=0;y++){
    const t=y/high;
    const radius=width*(.76*(1-t)**.81+.42*Math.exp(y/9))+.16;
    const x=axis(y)+Math.sin(y*.19+index)*.46;
    const left=Math.round(x-radius),right=Math.round(x+radius);
    for(let i=left;i<=right;i++){
      const q=(i-x)/radius;
      const grain=Math.sin(i*2.7+.56*Math.sin(y*.21)+index+y*.061);
      let color=i===left||i===right?tone.edge:q>.28?tone.shade:q<-.32?tone.light:tone.wood;
      if(radius>1.6&&i>left&&i<right&&grain>.68)color=q>.25?tone.edge:tone.shade;
      if(slender&&i>left&&i<right&&y%11===0&&grain<-.12)color=tone.edge;
      if(q<-.56&&i!==left&&Math.sin(y*.27+index)>.68)color=slender?snow.fresh:snow.blue;
      core.dot(i,y,color);
    }
    if(radius>2&&random()<.11)core.span(x+radius*.17,y-1,y+1,tone.edge);
  }
  for(const s of [-1,1]){
    stroke(core,[s*width*.4,-6],[s*width*1.72,1],width*.36,.2,true);
    core.span(s*width*.66,0,1,snow.blue);
  }
  profile.limbs.forEach(([y,ex,ey,tx,ty,depth],i)=>{
    const root:Point=[axis(y),y],elbow:Point=[ex,ey],tip:Point=[tx,ty];
    const side=tx>root[0]?1:-1,low=i<(tall?4:3),layer=low?grid():top;
    const scale=tall?1.85:1;
    const r=width*(.47-.27*(y/high));
    const skeleton:Point[]=[root,at(root,elbow,.51),elbow,at(elbow,tip,.50),tip];
    const up=-Math.PI*.5,out=side>0?0:-Math.PI;
    for(let j=1;j<=4;j++){
      const p=skeleton[j];
      if(j%2)skeleton[j]=[p[0]+(random()-.5)*3*scale,p[1]+(random()-.5)*4*scale];
      const sprout=skeleton[j];
      const sideways=j===3&&random()>.45;
      const angle=sideways?out+side*(random()*.65-.23):up+side*(random()*.94-.31);
      const len=(j===4?4+random()*7:7+random()*12)*scale*(slender?.74:1);
      twig(layer,sprout,angle,len,r*(j===4?.23:.48),tall?2:1);
      if(j===4||j===2)twig(layer,sprout,out-side*(.03+random()*.55),len*.79,r*.27,1);
    }
    for(let j=1;j<=4;j++)stroke(layer,skeleton[j-1],skeleton[j],r*(5-j)/4,r*(4-j)/4+.25,true);
    if(low)limbs.push(branch(layer,root,tip,depth,tall?9:6,(tall?142:166)+i*18));
  });
  const apex=trunk[trunk.length-1];
  for(let i=0;i<4;i++){
    const y=high+(tall?10:4)*i;
    twig(top,i?[axis(y),y]:apex,-1.56+(i%2?1:-1)*(.2+.75*random()),(tall?20:7)*(1+random()*.51),1.2,2);
  }
  return {core:core.materials(),limbs,top:top.materials()};
}
function makeBare(index:number):Crown {return leafless(bareProfiles[index],index,false);}

const shrubProfiles=[
  {tone:alder,berry:false,twigs:[[-4,-16,-12,-21,-32,-24],[-3,-14,-15,-14,-26,-9],[0,-3,-3,-16,3,-32],[2,-4,17,-15,29,-18],[4,-2,18,-7,34,-9]]},
  {tone:willow,berry:false,twigs:[[-3,-5,-11,-16,-20,-32],[-2,-5,-6,-19,-11,-40],[0,-7,1,-26,8,-47],[2,-5,9,-18,20,-31],[3,-4,15,-9,34,-16]]},
  {tone:alder,berry:true,twigs:[[-3,-4,-10,-11,-21,-13],[-2,-5,-14,-16,-27,-22],[1,-5,2,-14,-4,-26],[2,-6,9,-16,18,-27],[4,-5,14,-10,28,-16]]},
  {tone:bark,berry:false,twigs:[[-2,-5,-14,-8,-33,-10],[-3,-5,-11,-17,-23,-22],[0,-7,-3,-13,4,-21],[2,-5,15,-12,28,-24],[3,-6,19,-8,39,-7]]},
  {tone:birch,berry:false,twigs:[[-3,-4,-14,-10,-27,-15],[-1,-6,-8,-22,-17,-34],[1,-6,3,-20,4,-35],[2,-4,15,-17,20,-35],[3,-4,16,-12,32,-14]]},
] as const;
function makeShrub(index:number):Crown {
  const core=treeGrid(),top=treeGrid(),limbs:PaintedBranch[]=[];
  const {tone,berry,twigs}=shrubProfiles[index];
  roots(core,index,7);
  wood(core,[[0,1],[0,-8],[-2,-14]],3.5,index,false,tone);
  twigs.forEach(([rx,ry,ex,ey,tx,ty],i)=>{
    const root:Point=[rx,ry],elbow:Point=[ex,ey],tip:Point=[tx,ty];
    const grid=treeGrid(),side=Math.sign(tx-ex);
    const length=3+index%3;
    wood(grid,[root,elbow,tip],3.05,index+i,true,tone);
    wood(grid,[elbow,[tx-side*7,ty-3],[tx-side*4,ty-8]],1.3,index+i,false,tone);
    grid.polygon(snow.blue,[[ex-length,ey-1],[ex-2,ey-5],[ex+length,ey-4],[ex+length+1,ey],[ex-2,ey+1]]);
    grid.polygon(snow.fresh,[[ex-length,ey-2],[ex-2,ey-6],[ex+length,ey-5],[ex+1,ey-3]]);
    if(berry&&i%2===0){
      grid.dot(tx-side*2,ty+1,'#b45f58');
      grid.dot(tx-side*3,ty+1,'#c67b69');
      grid.dot(tx-side*2,ty+2,'#733f49');
    }
    limbs.push(branch(grid,root,tip,i%2?12:5,9,119+i*13));
  });
  top.span(-2,-5,-4,snow.fresh);
  return {core:core.materials(),limbs,top:top.materials()};
}

// Old-growth silhouettes have open trunks and asymmetric, snow-loaded
// crowns with individual whorls. The low limbs are separate spring bodies.
const oldGrowthFirs=[
  {height:303,bend:-16,belly:8,load:1.04,palette:spruce,
    whorls:[[12,7,9],[18,26,12],[30,25,11],[32,41,17],[34,41,23],[50,35,18],[44,56,24],[49,59,25],[62,50,27],[51,70,26],[63,73,28],[70,55,23],[57,68,31]]},
  {height:342,bend:21,belly:-9,load:.92,palette:blueSpruce,
    whorls:[[9,8,7],[20,13,16],[22,31,14],[32,26,16],[28,38,21],[40,36,19],[38,47,24],[49,41,21],[34,53,25],[55,49,26],[56,40,28],[49,64,28],[42,55,29],[51,44,28]]},
  {height:276,bend:-6,belly:12,load:1.19,palette:spruce,
    whorls:[[13,16,10],[24,28,12],[34,26,17],[40,41,18],[49,50,20],[57,44,25],[54,67,24],[80,55,28],[67,74,26],[58,67,28],[68,51,25],[47,50,29]]},
  {height:318,bend:10,belly:-13,load:.80,palette:blueSpruce,
    whorls:[[10,8,9],[14,22,10],[27,21,15],[26,33,18],[34,31,15],[44,31,18],[34,50,22],[51,45,24],[55,58,27],[64,48,29],[59,66,33],[71,57,28],[50,59,29]]},
];
const canopyGrid=()=>new PixelGrid(-105,-354,211,372);
function makeTallFir(index:number):Crown {
  const {height,bend,belly,load,palette,whorls}=oldGrowthFirs[index];
  const core=canopyGrid(),top=canopyGrid(),limbs:PaintedBranch[]=[];
  const axis=(t:number)=>Math.round(bend*(1-t)**2+Math.sin(t*Math.PI)*belly);
  const trunk:Point[]=Array.from({length:8},(_,i)=>[axis(1-i/7),-10-(height-10)*i/7]);
  wood(core,trunk,13.2,index,false);
  roots(core,index,13);
  for(let y=-7;y>-height+35;y-=4){
    const x=axis(1+y/height),side=Math.sin(y*.08)*3;
    core.span(x+side-6,y,y+2,bark.edge);
    if(Math.sin(y*.21+index)>.31)core.span(x+side-10,y,y+4,snow.blue);
  }
  for(let i=whorls.length-1;i>=0;i--){
    const t=i/(whorls.length-1),[west,east,drop]=whorls[i];
    const y=Math.round(-height+5+(height-75)*t+Math.sin(i*2.7)*3),x=axis(1+y/height);
    const thick=4+t*8,phase=i*2.17+index;
    bough(top,[x+2,y-2],-west*.74,drop+9,thick*.80,load*.74,phase+2,palette);
    bough(top,[x-2,y+2],east,drop,thick,load,phase+.5,palette);
    bough(top,[x+1,y],-west,drop*1.07,thick,load,phase+1,palette);
    bough(top,[x-2,y+3],east*.64,drop+8,thick*.89,load,phase+4,palette);
    if(i>2)bough(top,[x-1,y+4],-west*.48,drop+11,thick*.72,load,phase+6,palette);
  }
  for(const [i,[side,y,len,drop,depth]] of [
    [-1,-45,53+index*4,24,17],[1,-56,46+index*3,27,24],[1,-33,27+index*5,13,34],
  ].entries()){
    const layer=canopyGrid(),x=axis(1+y/height),tip:Point=[x+len*side,y+drop-2];
    bough(layer,[x,y],len*side,drop,7+i,load*.91,index+i*1.7,palette);
    bough(layer,[x+side*11,y+9],len*side*.53,drop*.60,5,load*.85,index+i+4,palette);
    limbs.push(branch(layer,[x,y],tip,depth,15+i,110+i*18));
  }
  top.polygon(snow.light,[[bend-2,-height+16],[bend-2,-height-1],[bend,-height-5],[bend+4,-height+6],[bend+5,-height+17]]);
  top.span(bend,-height-2,-height+4,snow.fresh);
  return {core:core.materials(),limbs,top:top.materials()};
}

const oldGrowthTrees=[
  {trunk:[[0,2],[6,-61],[-1,-121],[11,-169],[18,-207],[15,-251],[24,-286]],tone:alder,width:15,
    limbs:[[-42,-25,-49,-59,-58,10],[-58,38,-62,61,-85,14],[-77,-32,-86,-80,-112,7],
      [-104,40,-112,76,-144,11],[-132,-53,-145,-92,-169,0],[-155,33,-182,56,-226,-7],
      [-160,-21,-192,-53,-222,-10],[-192,-1,-216,-21,-278,-8],[-209,37,-232,75,-239,-9],[-229,47,-254,46,-307,4]]},
  {trunk:[[0,2],[-4,-61],[-12,-120],[-7,-155],[-19,-197],[-22,-248],[-32,-319]],tone:birch,width:11,
    limbs:[[-43,22,-54,42,-72,20],[-55,-35,-67,-61,-78,9],[-79,9,-91,52,-117,4],
      [-105,-42,-123,-76,-130,11],[-133,14,-154,22,-211,3],[-159,-58,-168,-83,-202,-5],
      [-173,12,-187,51,-209,-8],[-202,-39,-228,-61,-267,0],[-229,0,-251,17,-303,-3],[-245,-41,-266,-48,-315,2]]},
  {trunk:[[0,1],[9,-57],[13,-103],[8,-147],[22,-183],[29,-228],[34,-267]],tone:willow,width:16,
    limbs:[[-37,31,-43,74,-59,18],[-48,-17,-61,-61,-69,13],[-82,39,-86,81,-115,7],
      [-99,-46,-109,-79,-133,-4],[-115,-12,-155,-21,-225,-9],[-151,43,-173,81,-184,-3],
      [-171,-7,-204,-58,-247,-3],[-184,46,-212,73,-237,-12],[-209,16,-246,5,-284,0],[-225,46,-251,60,-287,6]]},
] as const;
function makeTallTree(index:number):Crown {return leafless(oldGrowthTrees[index],index,true);}

const crowns = {
  tallFir:oldGrowthFirs.map((_,i)=>makeTallFir(i)),
  tallTree:oldGrowthTrees.map((_,i)=>makeTallTree(i)),
  fir: firProfiles.map((_, i) => makeFir(i)),
  tree: Array.from({ length: 9 }, (_, index) => makeBare(index)),
  shrub: Array.from({length:5},(_,index)=>makeShrub(index)),
};
type TreeKind = keyof typeof crowns;
const variantIndex = (variant: number, count: number) => ((Math.trunc(variant) % count) + count) % count;
export const treeCrown = (kind: TreeKind, variant: number) => crowns[kind][variantIndex(variant, crowns[kind].length)];

// One exposed rock face is drawn from its real top ledge down to the
// ground. Long fractures follow the dip of the strata from left to right.
function slab(grid: PixelGrid, x: number, base: number, width: number, height: number, lean: number, seed: number) {
  const at = (u: number, v: number): Point => [x + width * u + lean * (1 - v), base - height + height * v];
  const face = (color: string, corners: Point[]) => grid.polygon(color, corners.map(([u, v]) => at(u, v)));
  face("#414d5d", [[0,.94],[.03,.61],[.16,.33],[.27,.13],[.50,0],[.74,.07],[.89,.25],[.97,.50],[1,.89],[.82,1],[.21,1]]);
  face("#6e7c89", [[.04,.89],[.07,.62],[.19,.39],[.36,.24],[.53,.32],[.56,.68],[.43,.93],[.23,.99]]);
  face("#505e72", [[.49,.95],[.58,.69],[.54,.32],[.70,.20],[.85,.30],[.91,.54],[.90,.86],[.78,.97]]);
  face("#879398", [[.08,.72],[.18,.44],[.36,.32],[.44,.36],[.36,.45],[.22,.47],[.16,.66]]);
  face("#a2aab0", [[.05,.86],[.18,.72],[.26,.59],[.38,.49],[.46,.50],[.35,.61],[.29,.62],[.23,.76]]);
  face("#586676", [[.27,.98],[.34,.83],[.39,.79],[.42,.66],[.50,.60],[.47,.73],[.41,.84],[.38,.95]]);
  face("#778493", [[.62,.78],[.66,.57],[.71,.50],[.69,.44],[.75,.41],[.76,.50],[.72,.59],[.72,.74]]);
  face("#3d495b", [[.82,.94],[.83,.80],[.86,.75],[.85,.61],[.87,.55],[.90,.71],[.88,.84],[.91,.90]]);
  face("#8ca5b3", [[.09,.53],[.15,.31],[.32,.08],[.48,0],[.72,.05],[.88,.21],[.95,.36],[.84,.32],[.86,.50],[.76,.46],[.72,.35],[.62,.43],[.56,.52],[.51,.40],[.42,.44],[.37,.35],[.28,.39],[.17,.54]]);
  face("#c5d5d6", [[.11,.48],[.18,.28],[.32,.08],[.50,-.03],[.72,.03],[.86,.18],[.91,.30],[.77,.25],[.73,.34],[.65,.31],[.57,.43],[.48,.33],[.40,.38],[.35,.29],[.27,.36],[.19,.42]]);
  face("#ebecdc", [[.14,.42],[.20,.27],[.33,.07],[.51,-.04],[.70,.02],[.82,.12],[.72,.18],[.56,.13],[.47,.23],[.37,.19],[.30,.29],[.21,.34]]);
  face("#faf3de", [[.27,.23],[.34,.09],[.51,-.04],[.65,.00],[.61,.07],[.47,.08],[.40,.15]]);
  if (width > 18) {
    for (let i = 0; i < 9; i++) {
      const p = at(.13 + ((i * 13 + seed * 5) % 70) / 100, .59 + ((i * 7 + seed) % 24) / 100);
      grid.dot(p[0], p[1], i % 3 ? "#77828a" : "#4c5c6e");
    }
  }
}

const minerals=[
  {colors:['#344652','#5a7681','#8ca1a2','#bad0d1'],shape:[[-35,-7],[-27,-27],[-11,-32],[8,-35],[26,-26],[35,-10],[24,1],[-28,1]],ridge:[[-26,-24],[-14,-32],[8,-35],[25,-26],[15,-21],[3,-22],[-7,-18],[-18,-20]]},
  {colors:['#514d57','#867a76','#b4a492','#ded1bd'],shape:[[-30,-5],[-21,-18],[-15,-26],[-7,-43],[8,-39],[16,-25],[30,-15],[35,-7],[27,1],[-26,1]],ridge:[[-19,-24],[-7,-43],[8,-39],[16,-25],[10,-26],[2,-31],[-5,-29],[-10,-25]]},
  {colors:['#294456','#4d788b','#81b0bc','#d5eae5'],shape:[[-34,-3],[-32,-11],[-16,-25],[8,-31],[21,-25],[35,-19],[29,-2],[18,1],[-28,1]],ridge:[[-32,-11],[-16,-25],[8,-31],[21,-25],[35,-19],[23,-16],[11,-17],[-2,-13],[-9,-17],[-21,-14]]},
  {colors:['#424751','#737878','#9e9c8b','#c4c6a9'],shape:[[-35,-7],[-26,-21],[-15,-21],[-9,-34],[2,-38],[16,-31],[25,-15],[35,-11],[29,2],[13,-1],[-24,2]],ridge:[[-26,-21],[-15,-21],[-9,-34],[2,-38],[16,-31],[21,-22],[9,-26],[5,-23],[-1,-23],[-11,-16],[-20,-15]]},
  {colors:['#3f505b','#66828c','#93abb3','#d6e0d8'],shape:[[-38,-4],[-28,-13],[-17,-19],[7,-20],[14,-14],[32,-14],[39,-6],[29,1],[-33,1]],ridge:[[-37,-4],[-28,-13],[-17,-19],[7,-20],[14,-14],[32,-14],[35,-10],[18,-8],[3,-10],[-11,-8],[-19,-8]]},
  {colors:['#434b60','#5d6c86','#9c9fb3','#c3cbd5'],shape:[[-33,-3],[-28,-19],[-21,-23],[-9,-18],[-2,-8],[6,-26],[17,-32],[25,-26],[32,-8],[28,2],[-28,2]],ridge:[[-28,-19],[-21,-23],[-9,-18],[-5,-11],[-16,-12],[-22,-13],[-26,-10]]},
  {colors:['#35414a','#5a6668','#929389','#c4c6b1'],shape:[[-40,-6],[-37,-17],[-28,-31],[-15,-36],[13,-34],[25,-29],[36,-19],[39,-7],[20,1],[-31,1]],ridge:[[-37,-17],[-28,-31],[-15,-36],[13,-34],[25,-29],[36,-19],[20,-23],[5,-23],[2,-27],[-15,-25],[-23,-21],[-30,-11]]},
  {colors:['#46404d','#796272','#a18c9a','#d2c1c3'],shape:[[-34,-4],[-23,-15],[-14,-16],[-12,-34],[-2,-46],[9,-42],[16,-37],[19,-27],[31,-19],[35,-8],[25,2],[-25,0]],ridge:[[-10,-36],[-2,-46],[9,-42],[17,-36],[16,-31],[11,-32],[8,-34],[2,-32],[-3,-33]]},
  {colors:['#293e4c','#496373','#739baa','#aacbd0'],shape:[[-33,-6],[-20,-28],[-1,-33],[20,-20],[26,-23],[33,-15],[35,-7],[19,0],[-8,-2],[-26,2]],ridge:[[-23,-24],[-20,-28],[-1,-33],[20,-20],[26,-23],[33,-15],[25,-13],[17,-16],[5,-20],[-6,-20],[-17,-17]]},
] as const;

const cliffProfiles=[
  {peak:-14,lip:-113,bend:10,spread:51,faces:['#344652','#475d68','#5e7681','#8199a0']},
  {peak:13,lip:-109,bend:-10,spread:52,faces:['#3b434f','#4e5967','#677584','#91a2ab']},
  {peak:-21,lip:-116,bend:-2,spread:46,faces:['#2d4253','#415d70','#5a7888','#88a9b5']},
  {peak:19,lip:-112,bend:8,spread:52,faces:['#39474f','#4c646a','#637b80','#8ea8aa']},
  {peak:6,lip:-117,bend:-11,spread:55,faces:['#32404d','#455a68','#627e8b','#90aab4']},
  {peak:-9,lip:-119,bend:-4,spread:48,faces:['#303e55','#405b71','#5b7a93','#87a2b3']},
  {peak:22,lip:-106,bend:4,spread:55,faces:['#394550','#526674','#748c98','#a3b5b8']},
  {peak:-24,lip:-110,bend:10,spread:49,faces:['#343e4c','#455a6b','#5d7687','#8fa5ad']},
] as const;

export const gorgeWalls=cliffProfiles.map(({peak,lip,bend,spread,faces:[dark,mid,face,light]},i)=>{
  const grid=new PixelGrid(-68,-125,137,141);
  const x=peak,y=lip,w=spread;
  grid.polygon('#819baa',[[-64,-5],[-45,-12],[w-10,-11],[65,-4],[61,5],[39,9],[-52,8],[-62,4]]);
  grid.polygon(dark,[[-w-10,1],[-w-5,-22],[-47,-42],[-41,-51],[-39,-74],[x-24,y+31],[x-17,y+14],[x-13,y+4],[x+2,y],
    [x+14,y+3],[x+23,y+17],[x+20,y+26],[x+37,y+33],[w-9,-56],[w+4,-34],[w+8,-10],[w,2],[8,7],[-34,5]]);
  grid.polygon(mid,[[x-13,y+11],[x+7,y+6],[x+17,y+18],[x+10,y+34],[bend+7,-57],[bend-13,-40],
    [bend-11,-18],[bend-29,-3],[-w-6,-1],[-w-4,-23],[-36,-48],[-35,-66],[x-23,y+30]]);
  grid.polygon(face,[[x+2,y+7],[x+13,y+13],[x+12,y+23],[x+21,y+34],[bend+5,-53],[bend-12,-42],
    [bend-17,-27],[bend-28,-18],[bend-42,-15],[bend-33,-25],[bend-28,-51],[bend-13,-64],[x-10,y+32],[x-4,y+11]]);
  grid.polygon(mid,[[x+23,y+31],[x+32,y+35],[w-12,-56],[w,-34],[w+2,-17],[w-7,-11],
    [bend+15,-12],[bend+26,-25],[bend+17,-38],[bend+22,-54]]);
  grid.polygon(light,[[x-14,y+10],[x-7,y+8],[x-7,y+26],[x-17,y+38],[x-14,y+29],[x-20,y+28]]);
  grid.polygon(light,[[bend+3,-53],[bend+12,-56],[bend+18,-53],[bend+9,-48],[bend-6,-46],[bend-18,-33],[bend-19,-39]]);
  grid.polygon(dark,[[x+8,y+18],[x+15,y+20],[x+5,y+43],[bend+3,-62],[bend-14,-49],[bend-13,-56],[x-3,y+42]]);
  grid.polygon(dark,[[bend+21,-52],[bend+24,-48],[bend+21,-43],[bend+32,-33],[bend+28,-28],[bend+14,-41]]);
  for(let row=-114;row<5;row++)for(let col=-60;col<62;col++){
    const c=grid.at(col,row);
    const grain=(Math.imul(col+61,1597334677)^Math.imul(row+i*23,3812015801))&31;
    if((c===face||c===mid)&&grain<4)grid.dot(col,row,grain===0?light:mid);
    if((c===face||c===mid)&&Math.sin(col*.65+row*.43+i)>.94&&grain>28)grid.dot(col,row,dark);
  }
  grid.polygon(snow.blue,[[x-20,y+12],[x-12,y+4],[x-5,y+2],[x+3,y-3],[x+15,y],[x+19,y+6],[x+24,y+10],
    [x+25,y+19],[x+18,y+15],[x+10,y+16],[x+3,y+11],[x-4,y+14],[x-12,y+15],[x-15,y+20],[x-20,y+20]]);
  grid.polygon(snow.fresh,[[x-19,y+12],[x-12,y+4],[x-5,y+2],[x+3,y-3],[x+15,y],[x+19,y+6],[x+24,y+10],
    [x+24,y+13],[x+16,y+11],[x+11,y+8],[x+3,y+8],[x,y+6],[x-8,y+9],[x-12,y+12]]);
  for(let n=0;n<8;n++){
    const sx=-44+n*11+(i*7+n*2)%9,sy=-76+(i*19+n*17)%64;
    const c=grid.at(sx,sy);
    if(c!==dark&&c!==mid&&c!==face&&c!==light)continue;
    const width=7+(i*13+n*9)%12;
    grid.polygon(snow.lip,[[sx-3,sy],[sx,sy-2],[sx+width,sy-2],[sx+width+4,sy-5],[sx+width+4,sy],[sx+width,sy+3],[sx+3,sy+3],[sx+3,sy+5],[sx-3,sy+4]]);
    grid.polygon(snow.light,[[sx-2,sy-2],[sx+4,sy-3],[sx+width,sy-3],[sx+width+2,sy-5],[sx+width+4,sy-4],[sx+width,sy],[sx-2,sy+1]]);
    if(n%2===0){
      grid.span(sx+4,sy+2,sy+5+(n+i)%6,snow.blue);
      grid.span(sx+5,sy+2,sy+5,snow.light);
    }
  }
  grid.polygon(snow.blue,[[-w-7,-3],[-w-5,-9],[-35,-9],[-24,-5],[-7,-9],[11,-4],[30,-7],[w,-7],[w+5,-1],[39,5],[-48,6]]);
  grid.polygon(snow.fresh,[[-w-6,-5],[-w-4,-9],[-36,-10],[-25,-5],[-12,-8],[-6,-10],[10,-6],[29,-9],[w,-8],[w+4,-4],[33,-3],[11,-2],[-7,-4],[-18,-2],[-43,-3]]);
  return grid.materials();
});

export const crags=minerals.map(({colors:[dark,mid,edge,quartz],shape,ridge},index)=>{
  const grid=new PixelGrid(-44,-51,90,59);
  grid.polygon('#8fa7b5',[[-43,1],[-34,-5],[27,-5],[42,0],[31,6],[-30,6]]);
  slab(grid,-39,1,16+index%4*3,9+index%3*3,2,index);
  slab(grid,18,0,20-index%4,7+index%5*2,-4,index+1);
  grid.polygon(dark,shape);
  const a=shape[1],b=shape[2],middle:Point=[index%2?-4:4,b[1]+13];
  grid.polygon(mid,[a,b,middle,[middle[0]-3,-9],[-10,-4],shape[0]]);
  grid.polygon(edge,[[a[0]+2,a[1]+4],[b[0]+2,b[1]+4],middle,[middle[0]-7,middle[1]+5],[-19,-11],[-29,-8]]);
  const lip=ridge.map(([x,y])=>[x,y+3] as Point);
  grid.polygon(snow.lip,lip);
  grid.polygon(snow.light,ridge);
  const ridgeCrest=ridge.slice(0,Math.ceil(ridge.length/2));
  grid.polygon(index%3===0?snow.sun:snow.fresh,[...ridgeCrest,...ridgeCrest.toReversed().map(([x,y])=>[x-2,y+2] as Point)]);
  for(let i=0;i<4;i++){
    const x=-19+i*11,y=-10-(i+index)%3*3;
    grid.polygon(i%3===0?quartz:mid,[[x,y],[x+5,y-3],[x+11,y-4],[x+6,y-2],[x+2,y-1]]);
  }
  if(index===2||index===8){
    grid.polygon('#bbd5dd',[[5,-16],[14,-15],[11,-8],[8,-2],[6,-9]]);
    grid.polygon('#6a96a7',[[16,-14],[20,-13],[18,-7],[17,-5]]);
  }
  if(index===3||index===6){
    for(let i=0;i<8;i++)grid.dot(-22+(i*7+index)%36,-9+i%3,'#9b9d72');
  }
  return grid.materials();
});

const dwarfBark={edge:'#4c4a4b',shade:'#676355',wood:'#85806a',light:'#b2a884'};
const forestDetails={
  stump:[
    // Split silver birch with a shelf of rime under the break.
    (g:PixelGrid)=>{
      roots(g,0,9);
      g.polygon(birch.edge,[[-11,1],[-8,-16],[-6,-27],[-3,-23],[2,-31],[3,-23],[7,-25],[7,-9],[11,1]]);
      g.polygon(birch.light,[[-7,-1],[-5,-22],[-2,-20],[2,-24],[3,-12],[4,-1]]);
      g.polygon('#a08a6e',[[-5,-23],[-3,-24],[-1,-21],[3,-25],[5,-23],[1,-19],[-5,-20]]);
      g.polygon(snow.light,[[-13,-8],[-7,-10],[-3,-8],[4,-8],[7,-10],[12,-7],[7,-5],[-10,-5]]);
      for(let y=-6;y>-23;y-=6)g.span(-4+y%3,y,y+1,birch.edge);
    },
    // Uprooted spruce, exposed roots and a dark wet core.
    (g:PixelGrid)=>{
      roots(g,1,13);
      wood(g,[[-3,1],[1,-12],[6,-26],[8,-35]],8,1,false);
      wood(g,[[1,-7],[-12,-5],[-21,-1],[-25,-2]],3,7,true);
      wood(g,[[5,-16],[11,-13],[17,-16],[19,-23]],3,3,false);
      g.polygon('#a98563',[[-2,-24],[1,-34],[5,-32],[8,-38],[10,-32],[8,-28]]);
      g.polygon(snow.fresh,[[-18,-9],[-8,-13],[-4,-13],[3,-9],[13,-11],[13,-7],[4,-6],[-7,-7],[-14,-5]]);
    },
    // Low weathered pine stump with cut rings.
    (g:PixelGrid)=>{
      roots(g,6,12);
      g.polygon('#514b49',[[-13,0],[-10,-17],[-6,-22],[5,-23],[11,-18],[11,-7],[15,0],[6,3]]);
      g.polygon('#806853',[[-9,-17],[-6,-20],[5,-21],[9,-17],[5,-14],[-7,-14]]);
      g.polygon('#b19873',[[-6,-18],[-3,-20],[4,-20],[6,-18],[3,-16],[-4,-16]]);
      g.polygon(snow.light,[[-13,-7],[-4,-9],[2,-7],[11,-8],[13,-5],[6,-3],[-9,-5]]);
    },
  ],
  grass:[
    (g:PixelGrid)=>{
      wood(g,[[0,0],[-6,-10],[-10,-17],[-14,-20]],1.3,1,false,willow);
      wood(g,[[0,0],[2,-12],[0,-24],[3,-31]],1.6,2,false,alder);
      wood(g,[[2,0],[9,-11],[16,-18]],1.3,3,false,alder);
      g.polygon('#b49b77',[[0,-31],[4,-34],[7,-31],[3,-25],[1,-25]]);
      g.span(3,-34,-32,snow.fresh);
      g.polygon(snow.light,[[-10,-1],[-4,-3],[3,-3],[10,0],[5,2],[-8,2]]);
    },
    (g:PixelGrid)=>{
      wood(g,[[-3,0],[-11,-6],[-13,-16],[-18,-18]],1.5,2,false,dwarfBark);
      wood(g,[[0,1],[1,-8],[7,-13],[9,-24]],1.7,3,false,dwarfBark);
      wood(g,[[7,1],[15,-4],[20,-13]],1.6,6,false,dwarfBark);
      for(const [x,y] of [[-16,-17],[8,-21],[10,-24],[18,-11]])g.dot(x,y,snow.fresh);
      g.polygon(snow.light,[[-18,0],[-9,-3],[4,-2],[18,0],[9,2],[-13,2]]);
    },
    (g:PixelGrid)=>{
      wood(g,[[0,0],[-3,-11],[-1,-20],[-5,-26]],1.35,2,false,birch);
      wood(g,[[0,0],[7,-7],[14,-12],[22,-14]],1.5,4,false,willow);
      wood(g,[[-2,0],[-10,-8],[-20,-9]],1.45,3,false,willow);
      for(const [x,y] of [[-5,-26],[-3,-23],[-1,-20],[21,-14],[17,-12],[-20,-9]])g.span(x,y-1,y,snow.blue);
      g.polygon(snow.fresh,[[-13,-1],[-6,-3],[5,-3],[12,0],[8,2],[-9,2]]);
    },
  ],
  cairn:[
    (g:PixelGrid)=>{
      slab(g,-21,1,40,12,1,2);
      slab(g,-15,-9,27,9,-2,4);
      slab(g,-10,-16,18,8,2,7);
      slab(g,-5,-22,11,8,1,2);
      g.polygon('#9f655c',[[3,-19],[10,-19],[11,-16],[5,-15]]);
    },
    (g:PixelGrid)=>{
      slab(g,-23,1,42,10,2,8);
      slab(g,-12,-8,24,8,-2,2);
      slab(g,-16,-15,28,8,2,3);
      slab(g,-6,-22,11,9,3,7);
      g.polygon('#6e8793',[[-21,-2],[-18,-5],[-15,-4],[-14,-1]]);
    },
    (g:PixelGrid)=>{
      slab(g,-18,0,36,13,3,1);
      slab(g,-12,-9,25,11,-4,4);
      slab(g,-8,-18,13,10,1,2);
      g.polygon(snow.fresh,[[-11,-26],[-3,-30],[3,-29],[6,-25],[1,-24],[-6,-24]]);
    },
  ],
} satisfies Record<string,((grid:PixelGrid)=>void)[]>;
export const detailMaterials=Object.fromEntries(Object.entries(forestDetails).map(([kind,variants])=>[
  kind,variants.map(paint=>{
    const grid=new PixelGrid(-32,-42,65,50);
    paint(grid);
    return grid.materials();
  }),
]));
