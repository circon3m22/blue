import assert from 'node:assert/strict';
import test from 'node:test';
import {gpuArea,gpuHasHoles,gpuContours,gpuNonzeroTriangles} from '../app/runner-gpu-geometry.ts';
import {RunnerSceneDocument} from '../app/runner-scene-model.ts';
import {RunnerGpuScene} from '../app/runner-gpu-scene.ts';
import {RunnerUrbanStreet} from '../app/runner-urban-street.ts';
import {RunnerProjection} from '../app/runner-projection.ts';
import {runnerRouteElevation} from '../app/runner-engine.ts';
import {runnerDistrictIndex} from '../app/runner-districts.ts';
import {SvgNode} from './helpers/runner-svg-dom.mjs';

const polygon=points=>({points,closed:true});
const rectangle=(left,top,right,bottom,reverse=false)=>{const p=[[left,top],[right,top],[right,bottom],[left,bottom]];return polygon(reverse?p.reverse():p);};
const total=triangles=>{let area=0;for(let i=0;i<triangles.length;i+=3)area+=Math.abs(gpuArea(triangles.slice(i,i+3)));return area;};
const cross=(a,b,p)=>(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);
function containsWinding(contours,p){let w=0;for(const c of contours)for(let i=0;i<c.points.length;i++){const a=c.points[i],b=c.points[(i+1)%c.points.length];if(a[1]<=p[1]&&b[1]>p[1]&&cross(a,b,p)>0)w++;else if(a[1]>p[1]&&b[1]<=p[1]&&cross(a,b,p)<0)w--;}return w!==0;}
function triangleCoverage(triangles,p){let count=0;for(let i=0;i<triangles.length;i+=3){const a=triangles[i],b=triangles[i+1],c=triangles[i+2];const k=cross(a,b,c);if(Math.abs(k)<1e-8)continue;const d=[cross(a,b,p),cross(b,c,p),cross(c,a,p)];if(k>0?d.every(v=>v>1e-8):d.every(v=>v< -1e-8))count++;}return count;}

test('nonzero sweep preserves holes, opposite and equal winding overlaps, shared borders and self intersections without double coverage',()=>{
 const cases=[[[rectangle(0,0,10,10)],100],[[rectangle(0,0,10,10),rectangle(2,2,8,8,true)],64],[[rectangle(0,0,10,10),rectangle(5,0,15,10,true)],100],[[rectangle(0,0,10,10),rectangle(5,0,15,10)],150],[[rectangle(0,0,10,10),rectangle(10,0,20,10)],200],[[polygon([[0,0],[10,10],[0,10],[10,0]])],50]];
 for(const [contours,expected] of cases){const tris=gpuNonzeroTriangles(contours);assert.ok(tris);assert.ok(Math.abs(total(tris)-expected)<1e-7);for(let y=.173;y<15;y+=.731)for(let x=.417;x<20;x+=.683){const n=triangleCoverage(tris,[x,y]);assert.equal(n,containsWinding(contours,[x,y])?1:0,`${x},${y}`);}}
 assert.equal(gpuNonzeroTriangles([{points:[[0,0],[10,0],[10,10]],closed:false}]),null);
 assert.equal(gpuNonzeroTriangles(Array.from({length:130},(_,i)=>rectangle(i,0,i+2,10))),null);
 assert.equal(gpuNonzeroTriangles([polygon([[0,0],[Infinity,0],[2,2]])]),null);
});

test('the actual urban street projected through uphill, roof and flight camera paths retains nonzero coverage at hundreds of sample locations',()=>{
 const projection=new RunnerProjection();let examined=0,samples=0;
 for(const seed of [961132278,0,17,902])for(const distance of [178,195,225,244,298,321,348,1725,1880])for(const flight of [0,.45,1]){
  const parent=new SvgNode('g'),street=new RunnerUrbanStreet(parent);projection.reset({height:684,horizon:246-.08*684*flight,distance,elevation:runnerRouteElevation(distance+6,seed)+flight*38,seed,flight});
  street.paint({districtAt:z=>runnerDistrictIndex(z,seed),objects:[]},distance,4,.83,projection.project);
  for(const path of parent.children){if(path.getAttribute('display')!=='inline')continue;const contours=gpuContours(path.getAttribute('d'));if(!contours||!gpuHasHoles(contours))continue;const tris=gpuNonzeroTriangles(contours);if(!tris)continue;examined++;
   const pts=contours.flatMap(c=>c.points),minX=Math.min(...pts.map(p=>p[0])),maxX=Math.max(...pts.map(p=>p[0])),minY=Math.min(...pts.map(p=>p[1])),maxY=Math.max(...pts.map(p=>p[1]));
   for(let j=0;j<13;j++)for(let i=0;i<19;i++){const at=[minX+(maxX-minX)*(i+.419)/19,minY+(maxY-minY)*(j+.271)/13];const n=triangleCoverage(tris,at);assert.equal(n,containsWinding(contours,at)?1:0,`${seed}/${distance}/${flight}/${path.getAttribute('data-runner-urban-street')}/${at.join(',')}`);samples++;}
  }
 }
 assert.ok(examined>15,`actual affected paths ${examined}`);assert.ok(samples>3000,`sampled ${samples}`);
});

test('GPU replaces only opaque authored street fallbacks; transparent and general SVG stay rasterized',()=>{
 const doc=new RunnerSceneDocument(()=>({x:0,y:0,width:360,height:780})),root=doc.createElementNS('','svg');root.setAttribute('viewBox','0 0 360 780');
 const surface=()=>({width:1,height:1,getContext:()=>new Proxy({globalAlpha:1},{get:(t,k)=>k in t?t[k]:()=>{}})});
 const original=globalThis.Path2D;globalThis.Path2D=class{};
 const make=(flag,alpha,offset=0)=>{const n=doc.createElementNS('','path');if(flag)n.setAttribute('data-runner-urban-street','2');n.setAttribute('fill','#ab9876');n.setAttribute('fill-opacity',alpha);n.setProjectedPolygons([rectangle(10,10,100,100).points,rectangle(20,20,80,80,true).points].map(p=>p.map(([x,y])=>({x:x+offset,y}))));root.append(n);return n;};
 const street=make(true,'1'),ordinary=make(false,'1',120),alpha=make(true,'.5',240),compiler=new RunnerGpuScene(root,surface,()=>{});
 try{
  const frame=compiler.prepare(1);assert.equal(frame.textures.length,2);assert.equal(compiler.stats.rasterized,2);assert.equal(street.projectedPath.serialized,null);assert.ok(frame.vertices.length>0);
  ordinary.setAttribute('display','none');alpha.setAttribute('display','none');const second=compiler.prepare(1);assert.equal(second.textures.length,0);assert.equal(compiler.stats.rasterized,0);
  street.setAttribute('fill-opacity','.5');assert.equal(compiler.prepare(1).textures.length,1);street.setAttribute('fill-opacity','1');assert.equal(compiler.prepare(1).textures.length,0);
 }finally{compiler.dispose();globalThis.Path2D=original;}
});
