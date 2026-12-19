import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RUNNER_PORT_SURFACE_PATHS, RUNNER_PORT_WATER_LEVEL, RunnerPortSurfaces, runnerPortQuayX, runnerPortSurfaceRange, runnerPortSurfaceRanges } from '../app/runner-port-surfaces.ts';
import { RUNNER_DISTRICT_LENGTH, runnerDistrictRoute } from '../app/runner-districts.ts';
import { runnerPathBounds } from '../app/runner-path-bounds.ts';
import { RunnerGpuScene } from '../app/runner-gpu-scene.ts';
import { RunnerProjection } from '../app/runner-projection.ts';
import { RunnerSceneDocument } from '../app/runner-scene-model.ts';
import { SvgNode, resetSvgMetrics, svgMetrics } from './helpers/runner-svg-dom.mjs';

const neutralProject=(x,z,h=0)=>({x,y:z+h,scale:1});
const plane=(parent,name)=>parent.querySelector(`[data-runner-port-plane="${name}"]`);

test('berths use a continuous structural edge, with running lanes and crane footpads on dry ground',()=>{
  const width = new Set();
  for(let z=0;z<420;z+=.25) {
    const w=runnerPortQuayX(z);
    width.add(Math.round(w));
    assert.ok(w>=228&&w<=272);
    assert.ok(Math.abs(runnerPortQuayX(z+.25)-w)<2);
    assert.ok(w-7>141+78);
    if(z>=94&&z<=128)assert.ok(w>236+3);
    if(z>=302&&z<=332)assert.ok(w>238+3);
  }
  assert.ok(width.size>=43);
  assert.equal(RUNNER_PORT_WATER_LEVEL,-19);
});

test('the bounded surface renderer does not paint into different shuffled districts',()=>{
  for(const seed of [0,1,345,9201]) {
    const start=runnerDistrictRoute(seed).indexOf(2)*RUNNER_DISTRICT_LENGTH;
    assert.deepEqual(runnerPortSurfaceRange(start-15,seed),{start,from:start,to:start+405});
    assert.deepEqual(runnerPortSurfaceRange(start+412,seed),{start,from:start+404,to:start+420});
    assert.equal(runnerPortSurfaceRange(start+429,seed),undefined);
    const scene=new SvgNode('g'),port=new RunnerPortSurfaces(scene);
    for(const d of [start-15,start+40,start+412])port.paint(d,seed,4,1,.6,3,0,false,(x,z,h)=>{
      assert.ok(d+z>=start&&d+z<=start+420);
      assert.ok(z>=-8&&z<=420);
      return neutralProject(x,z,h);
    });
    port.paint(start+429,seed,4,1,.6,3,0,false,()=>{throw new Error('drew surface in non-port district');});
    assert.equal(scene.children[0].getAttribute('display'),'none');
  }
});

test('water, deck, road and wall stay present on low; glints are bounded and visual only',()=>{
  const layer=new SvgNode('g'),port=new RunnerPortSurfaces(layer);
  const draw=(detail,rain)=>port.paint(900,0,detail,.9,rain,10,0,true,neutralProject);
  draw(0,0);
  assert.equal(layer.children[0].children.length,RUNNER_PORT_SURFACE_PATHS);
  for(const name of ['sea','quay','asphalt','apron','coping','seawall']) {
    const p=plane(layer,name);
    assert.equal(p.getAttribute('display'),'inline');
    assert.ok(runnerPathBounds(p.getAttribute('d')));
  }
  assert.equal(plane(layer,'puddleGlint').getAttribute('display'),'none');
  draw(4,0);
  const first=plane(layer,'puddleGlint').getAttribute('fill-opacity');
  assert.equal(plane(layer,'puddleGlint').getAttribute('display'),'inline');
  draw(4,.9);
  assert.ok(+plane(layer,'puddleGlint').getAttribute('fill-opacity')>+first);
  resetSvgMetrics();
  for(let i=0;i<60;i++)draw(4,.9);
  assert.deepEqual(svgMetrics,{writes:0,removals:0,moves:0,created:0});
  new RunnerPortSurfaces(layer);
  assert.equal(layer.children.length,1);
  assert.equal(layer.children[0].children.length,RUNNER_PORT_SURFACE_PATHS);
});


test('long view keeps both visible port sections, without putting water through the intervening district',()=>{
  const seed=24, distance=5020;
  assert.deepEqual(runnerPortSurfaceRanges(distance,seed,1040),[
    {start:4620,from:5012,to:5040}, {start:5880,from:5880,to:6060},
  ]);
  const parent=new SvgNode('g'),port=new RunnerPortSurfaces(parent);
  const seen=new Set();let calls=0;
  const project=(x,z,h=0)=>{
    calls++;
    assert.ok((z>=-8&&z<=20)||(z>=860&&z<=1040), `painted across a non-port district at ${z}`);
    if(x>=10000&&h===RUNNER_PORT_WATER_LEVEL)seen.add(z);
    return neutralProject(x,z,h);
  };
  port.paint(distance,seed,4,1,0,9,0,true,project,1040);
  assert.ok(seen.has(-8)&&seen.has(20)&&seen.has(860)&&seen.has(1040));
  assert.ok(calls<700, `coarse far layer made ${calls} projections`);
  assert.equal(parent.children[0].children.length,RUNNER_PORT_SURFACE_PATHS);
  const before=calls;resetSvgMetrics();
  port.paint(distance,seed,4,1,0,9,0,true,project,1040);
  assert.equal(calls,before);
  assert.deepEqual(svgMetrics,{writes:0,removals:0,moves:0,created:0});
});

test('port entrance and folding seawall stay projected vectors instead of oversize WebGL fallback textures',()=>{
  for(const [w,h,viewWidth,viewHeight,ratio] of [[1440,900,960,600,1],[390,844,360,778,3]]) {
    const doc=new RunnerSceneDocument(()=>({x:0,y:0,width:w,height:h}));
    const root=doc.createElementNS('','svg');root.setAttribute('viewBox',`${180-viewWidth/2} 0 ${viewWidth} ${viewHeight}`);
    const port=new RunnerPortSurfaces(root),projection=new RunnerProjection();
    const noRaster=()=>({width:1,height:1,getContext(){throw Error('port material must stay a projected vector');}});
    const gpu=new RunnerGpuScene(root,noRaster,()=>{},8192);
    const seed=877121, entry=runnerDistrictRoute(seed).indexOf(2)*RUNNER_DISTRICT_LENGTH;
    assert.equal(entry-20,3760,'actual bridge-to-port regression route');
    for(const offset of [-50,-20,-12,-8,-1,0,1.25,5,8,12,24,112,172]){
      const distance=entry+offset;
      projection.reset({height:viewHeight,horizon:viewHeight*.36,distance,elevation:0,seed});
      port.paint(distance,seed,4,1,0,0,0,true,projection.project,1040);
      const frame=gpu.prepare(ratio);
      assert.equal(frame.textures.length,0,`should stay vector at port ${offset}, ratio ${ratio}`);
      assert.ok(frame.vertices.length>0&&frame.vertices.every(Number.isFinite));
    }
    gpu.dispose();
  }
});
