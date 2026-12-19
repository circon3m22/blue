import assert from 'node:assert/strict';
import test from 'node:test';
import {VISUAL_PROFILES} from '../app/graphics-quality.ts';
import {RUNNER_DISTRICT_LENGTH,runnerDistrictIndex} from '../app/runner-districts.ts';
import {RunnerLongView,RUNNER_LONG_VIEW_NODES,RUNNER_LONG_VIEW_SLICES,runnerFarTerrainSlices,runnerViewReach} from '../app/runner-long-view.ts';
import {SvgNode,resetSvgMetrics,svgMetrics} from './helpers/runner-svg-dom.mjs';

const route=()=>new SvgNode("g");
const port=RUNNER_DISTRICT_LENGTH*2;
const low=runnerViewReach(VISUAL_PROFILES.low,false);
const mid=runnerViewReach(VISUAL_PROFILES.medium,false);
const midDesktop=runnerViewReach(VISUAL_PROFILES.medium,true);
const high=runnerViewReach(VISUAL_PROFILES.ultra,false);
const highDesktop=runnerViewReach(VISUAL_PROFILES.ultra,true);
test('low preserves its baseline and phone and desktop gain bounded, ordered visual reach',()=>{
  assert.equal(low,runnerViewReach(VISUAL_PROFILES.low,true));
  assert.deepEqual(low,{terrain:640,port:330,portSurface:420,landmarks:0});
  assert.equal(mid.terrain,840);assert.equal(midDesktop.terrain,1060);
  assert.equal(high.terrain,1000);assert.equal(highDesktop.terrain,1320);
  assert.equal(highDesktop.port,1040);
  assert.ok(mid.port>470&&high.port>mid.port&&highDesktop.port>midDesktop.port);
});

test('far surface uses bounded seam-aware strips at the real route districts',()=>{
  for(const seed of [0,5,1701])for(const distance of [0,360,846.3,2593.6,5473.25,9822.7]){
    const near=632.11,far=highDesktop.terrain,slices=runnerFarTerrainSlices(distance,seed,near,far);
    assert.ok(slices.length<=RUNNER_LONG_VIEW_SLICES);
    assert.equal(slices[0].near,near);assert.equal(slices.at(-1).far,far);
    for(const [i,s] of slices.entries()){
      assert.equal(s.district,runnerDistrictIndex(distance+s.near+.001,seed));
      assert.equal(s.district,runnerDistrictIndex(distance+s.far-.001,seed));
      assert.ok(s.far>s.near&&s.far-s.near<=64.000001);
      if(i)assert.equal(s.near,slices[i-1].far);
    }
  }
});

test('distance progressively exposes actual grounded harbor shapes and keeps a fixed scene pool',()=>{
  const svg=route(),view=new RunnerLongView(svg), depths=[];
  const project=(x,z,h=0,floor)=>{depths.push([x,z,h,floor]);return {x,y:z-h,scale:1};};
  const paint=(setting,zone=2,d=port+40)=>view.paint(d,0,zone,640,setting.terrain,setting.landmarks,1,0,project);
  paint(low);
  const road=svg.querySelector('[data-runner-long-rail="route"]');
  const harbor=svg.querySelector('[data-runner-long-rail="harbor"]');
  assert.equal(road.getAttribute('display'),'none');assert.equal(harbor.getAttribute('display'),'none');
  paint(mid);
  const gantries=()=>harbor.querySelectorAll('[data-runner-far-band]').filter(g=>g.getAttribute('display')==='inline').map(g=>g.querySelector('[data-runner-far-port="gantryBeam"]').getAttribute('d')??'').join('');
  const smaller=gantries();
  assert.ok(smaller?.length);
  assert.ok(depths.some(([x,z,h,floor])=>x>550&&z>500&&h===-19&&floor===0));
  depths.length=0;paint(highDesktop);
  const larger=gantries();
  assert.ok(larger.length>smaller.length);
  assert.ok(depths.some(([x,z,h,floor])=>x>1400&&z>1000&&h===-19&&floor===0));
  assert.ok(depths.every(([,z])=>z<=highDesktop.terrain));
  assert.equal(svg.querySelectorAll('g').length+svg.querySelectorAll('path').length,RUNNER_LONG_VIEW_NODES);
  resetSvgMetrics();depths.length=0;
  for(let i=0;i<60;i++)paint(highDesktop);
  assert.equal(depths.length,0);
  assert.deepEqual(svgMetrics,{writes:0,removals:0,moves:0,created:0});
  paint(mid,2,port+10);
  const entering=harbor.querySelector('[data-runner-far-band="0"]').querySelector('[data-runner-far-port="gantryBeam"]');
  assert.ok(+entering.getAttribute("fill-opacity")<.2);
  paint(highDesktop,2,port+409);
  assert.equal(harbor.getAttribute('display'),'none');
  paint(highDesktop,5,2101);
  assert.equal(harbor.getAttribute('display'),'none');
  assert.equal(road.getAttribute('display'),'none');
});
