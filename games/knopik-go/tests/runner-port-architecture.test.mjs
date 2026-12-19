import {test} from 'node:test';
import assert from 'node:assert/strict';
import './helpers/tsx-loader.mjs';
import {RUNNER_PORT_SHEDS, RunnerPortArchitecture, runnerPortShedsInView} from '../app/runner-port-architecture.ts';
import {SvgNode,svgMetrics,resetSvgMetrics} from './helpers/runner-svg-dom.mjs';

const districtAt=z=>Math.floor(z/420)%13;
const engine={districtAt,distance:840,seed:0};

test('shed footprints are asymmetric, staggered, and separated by freight yards',()=> {
  assert.ok(RUNNER_PORT_SHEDS.every(shed=>shed.x1<shed.x2&&shed.x2+47<-270&&shed.z1>=28&&shed.z2<=403));
  const spans=RUNNER_PORT_SHEDS.map(shed=>[shed.z1,shed.z2]);
  assert.ok(spans.some(([,end],i)=>i<spans.length-1 && spans[i+1][0]-end>=30));
  assert.ok(new Set(RUNNER_PORT_SHEDS.map(shed=>shed.roof)).size>=3);
  assert.ok(RUNNER_PORT_SHEDS.some(shed=>shed.open.length>1&&shed.open.length<shed.bays));
  const visible=runnerPortShedsInView(engine);
  assert.deepEqual(visible.map(o=>o.from),[247,174,112,33]);
  assert.equal(visible.find(o=>o.from===33).to,112);
  assert.deepEqual(runnerPortShedsInView({...engine,distance:0}),[]);

});

test('port architecture projects fixed geometry in the landward half only',()=> {
  const root=new SvgNode('g'), renderer=new RunnerPortArchitecture(root);
  const state={...engine,distance:890};
  let calls=0;
  const p=(x,z,h=0)=> {
    calls++;
    assert.ok(x<0&&z>=-8&&Number.isFinite(h),`bad warehouse vertex ${x}, ${z}, ${h}`);
    return {x,y:z-h,scale:1};
  };
  renderer.paint(state,4,.85,p);
  assert.ok(calls>0);
  const nodes=root.children.length;
  assert.ok(root.children.some(node=>node.getAttribute('display')==='inline'&&node.children.some(child=>child.getAttribute('d'))));
  resetSvgMetrics();calls=0;
  for(let i=0;i<60;i++)renderer.paint(state,4,.85,p);
  assert.equal(calls,0);
  assert.deepEqual(svgMetrics,{writes:0,removals:0,moves:0,created:0});
  renderer.invalidate();renderer.paint(state,4,.85,p);assert.ok(calls>0);calls=0;
  state.distance=910; renderer.paint(state,4,.85,p); assert.ok(calls>0); assert.equal(root.children.length,nodes);
  renderer.paint(state,0,.85,()=>{throw Error('low should not project')});
  assert.ok(root.children.every(node=>node.getAttribute('display')==='none'));
  new RunnerPortArchitecture(root); assert.equal(root.children.length,nodes);
});

test('extra look-ahead keeps only the nearest port with three path silhouettes at long range',()=> {
  const state={distance:240,seed:0,districtAt:z=>[840,1260].includes(Math.floor(z/420)*420)?2:0};
  assert.deepEqual(runnerPortShedsInView(state),[]);
  assert.deepEqual(runnerPortShedsInView(state,1020).map(o=>o.from),[949,847,774,712,633]);
  const two={distance:790,seed:0,districtAt:z=>[840,1680].includes(Math.floor(z/420)*420)?2:0};
  assert.deepEqual(runnerPortShedsInView(two,1040).map(o=>o.from),[399,297,224,162,83]);
  const root=new SvgNode('g'), renderer=new RunnerPortArchitecture(root);
  const p=(x,z,h=0)=>({x,y:z-h,scale:1});
  renderer.paint(state,4,.85,p,0,1020);
  const visible=root.children.filter(node=>node.getAttribute('display')==='inline');
  assert.equal(visible.length,5);
  assert.ok(visible.every(node=>node.children.filter(child=>child.getAttribute('display')==='inline').length===3));
  renderer.paint(state,4,.85,p,0,480);
  assert.ok(root.children.every(node=>node.getAttribute('display')==='none'));
});
