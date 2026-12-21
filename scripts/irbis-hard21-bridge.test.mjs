import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const from=process.argv[2]&&process.argv[2].endsWith('.js')?process.argv[2]:'games/irbis-game/hard.js';
const window={};
vm.runInNewContext(readFileSync(from,'utf8'),{window});
const data=window.IRBIS_HARD_DATA;
test('HARD 21: visible bridge and hit area overlap both adjacent islands at the crossing',()=>{
 const level=data.slides.find(s=>s.seq===54);
 const actual=id=>level.shapes.find(s=>s.id===id);
 const left=actual('12'),right=actual('15'),bridge=actual('56');
 assert.equal(bridge.hit,'rect');assert(bridge.coversHover);assert(!bridge.hover&&!bridge.click);
 const [w,h,a,b,c,d,x,y]=bridge.geom.rect;
 assert.deepEqual([a,b,c,d],[1,0,0,1]);assert(w>0&&h>0);
 const edge=(g,dy,side)=>g.cx+side*g.w/2*Math.sqrt(1-(2*dy/g.h)**2);
 for(const fy of [.15,.5,.85]){
  const cy=y+h*fy;
  assert(x+8<edge(left.geom,cy-left.geom.cy,1),'bridge must overlap left island with margin');
  assert(x+w-8>edge(right.geom,cy-right.geom.cy,-1),'bridge must overlap right island with margin');
 }
 const art=data.graphics[bridge.art];
 const paint=art.svg.match(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/);
 assert(paint);
 const [px,py,pw,ph]=paint.slice(1).map(Number);
 for(const [one,two] of [[px,x],[py,y],[px+pw,x+w],[py+ph,y+h]])assert(Math.abs(one-two)<1,'visible bridge edge and hit-zone must agree');
 assert.equal(actual('2').hover.dest,'previous');assert.equal(actual('61').click.dest,56);
 assert.equal(level.effects.filter(e=>e.id===bridge.id).length,0);
});
