import './helpers/tsx-loader.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { RUNNER_NATURAL_LANDMARKS, isRunnerNaturalScenery, runnerNaturalLandmarksBetween, runnerNaturalSprite, runnerPondShoreWidth } from '../app/runner-natural-districts.ts';
import { RUNNER_DISTRICT_LENGTH, runnerDistrictRoute } from '../app/runner-districts.ts';
import { setGraphicsQuality } from '../app/graphics-quality.ts';
import { RunnerEngine, RUNNER_LANE_WIDTH } from '../app/runner-engine.ts';
import { RunnerRenderer } from '../app/runner-renderer.ts';
import { runnerPathBounds } from '../app/runner-path-bounds.ts';
import { runnerSvgScene, resetSvgMetrics, svgMetrics } from './helpers/runner-svg-dom.mjs';

const { RunnerBiomeSprites } = await import("../app/runner-biome-art.tsx");
const districts = [7, 8, 10, 11];
const hazards = ['fallen-log','rockfall','snag-arch','stone-arch'];
const events = { phase(){}, coins(){}, finish(){}, sound(){}, zone(){}, route(){} };
const startOf = (seed, zone) => runnerDistrictRoute(seed).indexOf(zone) * RUNNER_DISTRICT_LENGTH;
const definitions = renderToStaticMarkup(createElement('svg', {}, createElement(RunnerBiomeSprites,{prefix:'natural'})));
const fixtures = new Set(Array.from(definitions.matchAll(/\bid="natural-([^"]+)"/g),match=>match[1]));
function districtFixture(seed,zone) {
  const start = startOf(seed,zone), engine = new RunnerEngine(events);
  Object.assign(engine,{seed,zone,phase:'running',elapsed:8,distance:start-5,objects:[],randomState:seed,nextId:0,nextRow:start+32,nextScenery:start-5,nextCrossing:start+170,rowIndex:0,sceneryIndex:0,lastRowEnd:start+12,lastPattern:'',nextPowerupRow:4,lastMandatory:-10,safeLane:0});
  engine.generateAhead();
  return { engine, start };
}

test('all 20 natural landmarks are different and deterministic across seeded district swaps and window splits',()=>{
  const names = new Set();
  for(const zone of districts) {
    let canonical;
    for(const seed of [0,17,902,8401]) {
      const start=startOf(seed,zone), whole=[], streamed=[];
      const collect = list => (district,z,x,variant,height,depth) => list.push([district,z-start,x,variant,height,depth]);
      runnerNaturalLandmarksBetween(start,start+420,seed,collect(whole));
      for(let d=0;d<420;d+=17)runnerNaturalLandmarksBetween(start+d,start+Math.min(d+17,420),seed,collect(streamed));
      assert.deepEqual(streamed,whole);
      if(canonical) assert.deepEqual(whole,canonical);
      canonical=whole;
      assert.ok(whole.some(([, ,x])=>x<0)&&whole.some(([, ,x])=>x>0));
      for(const [district,at,x,variant] of whole){
        assert.equal(district,zone);
        assert.ok(at>0&&at<420&&Math.abs(x)>1.5*RUNNER_LANE_WIDTH);
        names.add(runnerNaturalSprite('nature-landmark',variant));
      }
    }
  }
  assert.equal(names.size,RUNNER_NATURAL_LANDMARKS.length);
});

test('every natural landmark/variant and invisible-until-now hunting hazard has SVG art of useful bounds',()=>{
  for(const name of RUNNER_NATURAL_LANDMARKS)assert.ok(fixtures.has(`nature-${name}`));
  for(const kind of ['pine','pine-grove','cliff'])for(let n=0;n<8;n++)assert.ok(fixtures.has(runnerNaturalSprite(kind,n)));
  for(const h of hazards)assert.ok(fixtures.has(h),h);
  for(const [,d] of definitions.matchAll(/\bd="([^"]+)"/g))assert.ok(runnerPathBounds(d),d);
  for(const [,name] of definitions.matchAll(/href="#natural-((?:park-tree-\d|cherry-tree-\d|pine-\d))"/g))assert.ok(fixtures.has(name),name);
});

test('generator places art off the racing lanes without consuming regular object IDs',()=>{
  for(const seed of [0,17,902,8401])for(const zone of districts) {
    const {engine,start}=districtFixture(seed,zone),decor=engine.objects.filter(o=>o.district===zone&&o.kind==='nature-landmark');
    const expected=[];runnerNaturalLandmarksBetween(start,start+420,seed,(_,z,x,variant)=>expected.push([z,x,variant]));
    assert.deepEqual(decor.map(({z,x,variant})=>[z,x,variant]),expected);
    assert.ok(decor.every(o=>o.id<0&&Math.abs(o.x)>1.5*RUNNER_LANE_WIDTH));
    assert.equal(new Set(engine.objects.map(o=>o.id)).size,engine.objects.length);
    assert.ok(engine.objects.length<720);
  }
});

test('actual projection uses natural art in all four biomes without changing paused frame or pool size',()=>{
  for(const zone of districts) {
    const {engine,start}=districtFixture(17,zone);
    engine.objects=engine.objects.filter(o=>o.district===zone);
    engine.phase='paused';engine.previousPhase='running';engine.distance=start+40;
    const root=runnerSvgScene(),render=new RunnerRenderer(root,'natural',true);
    render.render(engine);
    const routed = root.querySelectorAll('[data-runner-slot]').filter(n=>n.getAttribute('display')==='inline').map(n=>n.firstElementChild.getAttribute('href')?.slice(9));
    assert.ok(routed.filter(name=>name?.startsWith('nature-')).length>=3,`district ${zone}: ${routed}`);
    const drawnNatural=engine.objects.filter(o=>isRunnerNaturalScenery(o.kind)).map(o=>runnerNaturalSprite(o.kind,o.variant));
    for(const name of routed.filter(name=>name?.startsWith('nature-')))assert.ok(fixtures.has(name)&&drawnNatural.includes(name));
    resetSvgMetrics();
    render.render(engine);
    assert.equal(svgMetrics.created,0);
    assert.equal(svgMetrics.writes,0);
    assert.equal(svgMetrics.moves,0);
  }
});


test('pond banks stay outside the active lanes and never form rigid matching shoulders',()=>{
  const widths = new Set();
  for(let d=20;d<=400;d+=8) {
    const left=runnerPondShoreWidth(d,-1),right=runnerPondShoreWidth(d,1);
    assert.ok(left>RUNNER_LANE_WIDTH*2&&right>RUNNER_LANE_WIDTH*2);
    assert.equal(left%4,0);
    assert.equal(right%4,0);
    widths.add(left);widths.add(right);
  }
  assert.ok(widths.size>20);
});

test('low graphics keeps one distinctive scenic anchor per district without restoring large stands',()=>{
  setGraphicsQuality('low');
  try {
    for(const zone of districts) {
      const { engine, start }=districtFixture(17,zone);
      engine.objects=engine.objects.filter(o=>o.district===zone);
      engine.distance=start+100;
      const root=runnerSvgScene(),render=new RunnerRenderer(root,'natural',true);
      render.render(engine);
      const routed=root.querySelectorAll('[data-runner-slot]').filter(n=>n.getAttribute('display')==='inline').map(n=>n.firstElementChild.getAttribute('href')?.slice(9));
      assert.equal(routed.filter(name=>name?.startsWith('nature-')).length,1);
      assert.ok(!routed.some(name=>name?.startsWith('pine-')||name?.startsWith('cliff-')));
    }
  } finally {setGraphicsQuality('medium');}
});
