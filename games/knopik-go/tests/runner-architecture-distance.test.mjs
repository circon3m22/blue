import {test} from 'node:test';
import assert from 'node:assert/strict';
import './helpers/tsx-loader.mjs';
import {RunnerArchitecture} from '../app/runner-architecture.ts';
import {RunnerProjection} from '../app/runner-projection.ts';
import {runnerSvgScene} from './helpers/runner-svg-dom.mjs';

const projection = new RunnerProjection();
const obj = (kind,z,x,district=0) => ({id:1,kind,x,z,height:kind==='platform'?58:420,depth:32,variant:0,district,passed:false,activatedAt:-1});

test('off-road foundations are grounded through the entire rooftop section but lane platforms rise',()=> {
  const architecture=new RunnerArchitecture(runnerSvgScene());
  for(const [seed,distance,depth] of [[17,250,90],[0,315,85],[32,342,17]]) {
    projection.reset({height:600,horizon:216,distance,elevation:0,seed});
    const relative=depth-16;
    const ground=projection.project(0,relative,0,0);
    const raised=projection.project(0,relative,0);
    assert.ok(raised.y<ground.y,`${seed}: fixture crosses a real elevated route`);
    for(const [kind,x] of [['building',-260],['city-block',720],['platform',0]]) {
      const object=obj(kind,distance+depth,x);
      const floors=[];
      function project(x,z,top,floor) { floors.push(floor);return projection.project(x,z,top,floor); }
      architecture.begin([object],distance);
      const node=architecture.draw(object,depth,project,'#bca085',false,1);
      architecture.end();
      assert.ok(node&&floors.length>0);
      assert.ok(floors.every(f=>f===(kind==='platform'?undefined:0)),`${kind} at ${seed}/${distance}`);
      const frontPlane=node.querySelector('[data-runner-facade-plane]');
      const oy=Number(frontPlane.getAttribute('transform').match(/ ([^ ]+)\)$/)[1]);
      assert.equal(oy,kind==='platform'?raised.y:ground.y);
    }
  }
});

test('a far façade is a grounded silhouette, never a detailed frontage at extended distances',()=> {
  const architecture=new RunnerArchitecture(runnerSvgScene());
  const distance=90;
  projection.reset({height:600,horizon:216,distance,elevation:0,seed:0});
  for (const [i,z] of [340,475,600,815,1000].entries()) {
    const item={...obj('building',distance+z,-260),id:i+1};
    architecture.begin([item],distance);
    const node=architecture.draw(item,z,projection.project,'#bca085',false,1);architecture.end();
    assert.ok(node);
    assert.equal(node.querySelectorAll('[data-runner-urban-join]').length,0);
    const geometry=node.querySelectorAll('path').filter(p=>p.getAttribute('d')&&p.getAttribute('display')!=='none'&&p.getAttribute('visibility')!=='hidden');
    assert.equal(geometry.length,3,`LOD retained needless frontage at ${z}m`);
    for(const shape of geometry)assert.doesNotMatch(shape.getAttribute('d'),/Infinity|NaN|undefined/);
    const frontY=Number(node.querySelector('[data-runner-facade-plane]').getAttribute('transform').match(/ ([^ ]+)\)$/)[1]);
    assert.equal(frontY,projection.project(-260,z-16,0,0).y);
  }
});
