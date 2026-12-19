import './helpers/tsx-loader.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createElement as h} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {runnerInfrastructureSprite} from '../app/runner-infrastructure.ts';
import {RunnerTraffic} from '../app/runner-traffic.ts';
import {RunnerProjection} from '../app/runner-projection.ts';
import {runnerSvgScene,resetSvgMetrics,svgMetrics} from './helpers/runner-svg-dom.mjs';

const {RunnerInfrastructureSprites}=await import('../app/runner-infrastructure-art.tsx');
const spriteIds=[...renderToStaticMarkup(h(RunnerInfrastructureSprites,{prefix:'qa'})).matchAll(/id="qa-([^"]+)"/g)].map(([,id])=>id);
test('infrastructure resolves every generated variation to a unique real pixel sprite',()=>{
  const keys=new Set(spriteIds);
  assert.equal(keys.size,spriteIds.length);
  for (const [district,kinds] of [[4,['bridge-pylon','boat']],[8,['boat']],[12,['sawmill','pine']]]) {
    for(const kind of kinds)for(const variant of [0,1,2,3,4,5,6,7])for(const x of [-176,176])for(const z of [0,29,39,113,116,140]) {
      const o=Object.freeze({district,kind,variant,x,z});
      const key=runnerInfrastructureSprite(o);
      if(kind!=='lamp'&&kind!=='pine')assert.ok(key);
      if(key)assert.ok(keys.has(key),key);
    }
  }
  for(const key of ['timber-stack','saw-beam'])assert.ok(keys.has(key));
  assert.equal(runnerInfrastructureSprite({kind:'pine',district:10}),undefined);
  assert.equal(runnerInfrastructureSprite({kind:'tree',district:9}),undefined);
});

test('both bridge shoulders choose the same gantry phase, with the crossbar drawn only once',()=>{
  const seen=new Set();
  for(let z=0;z<420;z+=26) {
    const common={kind:'bridge-pylon',district:4,variant:0,z};
    const west=runnerInfrastructureSprite({...common,x:-176});
    const east=runnerInfrastructureSprite({...common,x:176});
    assert.equal(west.endsWith('west'),east.endsWith('-0'));
    seen.add(west);seen.add(east);
  }
  assert.ok(seen.has('bridge-pylon-west'));
  assert.ok([...seen].some(key=>key.endsWith('-2')));
});

test('the rail installation preserves the transverse track and fixed paint pool',()=>{
  const svg=runnerSvgScene(),traffic=new RunnerTraffic(svg),projection=new RunnerProjection();
  projection.reset({height:600,horizon:216,distance:0,elevation:0,seed:0});
  const item={id:1,kind:'crossing',x:0,z:100,height:0,depth:10,variant:0,district:0,passed:false,activatedAt:-1};
  const paint=z=>{traffic.begin();const mesh=traffic.draw(item,z,projection.project,0,true);traffic.end();return mesh;};
  for(const z of [230,109,91,55,29,27,6,-18]) {
    const mesh=paint(z);
    assert.equal(mesh.children.length,72);
    assert.ok(mesh.children.some(path=>path.getAttribute('fill')==='#c4ac7d'&&path.getAttribute('visibility')==='visible'));
    assert.ok(mesh.children.filter(path=>path.getAttribute('visibility')==='visible').every(path=>!/(NaN|Infinity|undefined)/.test(path.getAttribute('d')??'')));
    const visibleTrain=mesh.children.some(path=>path.getAttribute('fill')==='#dae0d5'&&path.getAttribute('visibility')==='visible');
    assert.equal(visibleTrain,z<110&&z>28);
    resetSvgMetrics();assert.equal(paint(z),mesh);
    assert.deepEqual(svgMetrics,{writes:0,removals:0,moves:0,created:0});
  }
  traffic.begin();traffic.end();
  const mesh=svg.querySelector('[data-runner-crossings]').children[0];
  assert.equal(mesh.getAttribute('display'),'none');
});
