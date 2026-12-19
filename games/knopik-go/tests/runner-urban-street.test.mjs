import {test} from 'node:test';
import assert from 'node:assert/strict';
import './helpers/tsx-loader.mjs';
import {RunnerArchitecture} from '../app/runner-architecture.ts';
import {RunnerProjection} from '../app/runner-projection.ts';
import {RunnerUrbanStreet,RUNNER_URBAN_STREET_PATHS,runnerUrbanStreetRanges} from '../app/runner-urban-street.ts';
import {runnerUrbanCanopy,runnerUrbanFront,runnerUrbanStyle} from '../app/runner-urban-art.ts';
import {SvgNode,runnerSvgScene,resetSvgMetrics,svgMetrics} from './helpers/runner-svg-dom.mjs';

const projection = new RunnerProjection();
const nearCamera=()=>projection.reset({height:684,horizon:246,distance:0,elevation:0,seed:0});
function districtAt(distance) { return Math.floor(distance/420)%13; }
const crossing=z=>({kind:'crossing',z});

test('curb and pavers stop at district boundaries and leave the full railway opening',()=> {
  assert.deepEqual(runnerUrbanStreetRanges({districtAt,objects:[crossing(414)]},405),[
    {district:0,from:-5,to:0}, {district:1,from:18,to:184},
  ]);
  assert.deepEqual(runnerUrbanStreetRanges({districtAt,objects:[]},2104),[]);
  assert.deepEqual(runnerUrbanStreetRanges({districtAt,objects:[]},2450),[{district:6,from:70,to:184}]);
});

test('pavement uses a fixed pool, stays outside the travel lanes and is absent on low',()=> {
  const parent=new SvgNode('g');
  const layer=new RunnerUrbanStreet(parent);
  const objects=[crossing(54)];
  const project=(x,z,h=0)=> {
    assert.ok(Math.abs(x)>=141,`crosses the run lane at ${x}`);
    assert.ok(z<=184 && !(z>45 && z<63),`covers the rail opening at ${z}`);
    return {x,y:z+h,scale:1};
  };
  layer.paint({districtAt,objects},0,4,.72,project);
  assert.equal(parent.children.length,RUNNER_URBAN_STREET_PATHS);
  assert.ok(parent.children.some(node=>node.getAttribute('display')==='inline'&&node.getAttribute('d')));
  const count=parent.children.filter(node=>node.getAttribute('display')==='inline').length;
  assert.ok(count>=5 && count<=9);
  resetSvgMetrics();
  for(let i=0;i<60;i++)layer.paint({districtAt,objects},0,4,.72,project);
  assert.deepEqual(svgMetrics,{writes:0,removals:0,moves:0,created:0});
  layer.paint({districtAt,objects},0,0,.72,()=>{throw new Error('low must never project curb')});
  assert.ok(parent.children.every(node=>node.getAttribute('display')==='none'));
  new RunnerUrbanStreet(parent);
  assert.equal(parent.children.length,RUNNER_URBAN_STREET_PATHS);
});

test('distinct storefront and warehouse uses have bounded, ordered pixel geometry',()=> {
  const labels=[];
  for(const zone of [0,1,2,3,6,9]) {
    for(let i=0;i<8;i++) {
      const art=runnerUrbanStyle(zone,i);
      assert.ok(art?.label);
      const shapes=runnerUrbanFront(art,82,270,true);
      assert.equal(shapes.length,12);
      assert.ok(shapes[1].path && shapes[2].path && shapes[6].path);
      assert.ok(shapes.every(({path,color})=>!/(NaN|Infinity|undefined)/.test(path)&&/^#[0-9a-f]{6}$/.test(color)));
      const canopy=runnerUrbanCanopy(art,82,270);
      assert.ok(canopy.high>canopy.low && canopy.x2>canopy.x1);
      labels.push(art.label);
    }
  }
  assert.ok(new Set(labels).size>=35);
  assert.notDeepEqual(runnerUrbanFront(runnerUrbanStyle(0,0),82,270,true),runnerUrbanFront(runnerUrbanStyle(0,1),82,270,true));
  assert.notEqual(runnerUrbanCanopy(runnerUrbanStyle(1,0),82,270).zSpan,runnerUrbanCanopy(runnerUrbanStyle(6,0),82,270).zSpan);
});

test('the existing mesh carries the storefront and side return without adding per-frame nodes',()=> {
  nearCamera();
  const svg=runnerSvgScene(), architecture=new RunnerArchitecture(svg);
  const input={id:1,kind:'building',x:248,z:70,height:390,depth:25,variant:0,district:0,passed:false,activatedAt:-1};
  const draw=item=>{architecture.begin([item]);const result=architecture.draw(item,item.z,projection.project,'#abcdef',false,1);architecture.end();return result;};
  const first=draw(input);
  const joints=first.querySelectorAll('[data-runner-urban-join]');
  assert.equal(joints.length,6);
  assert.ok(joints.every(node=>node.getAttribute('display')==='inline'&&node.getAttribute('d')));
  assert.equal(first.querySelector('text').textContent,'ПЕКАРНЯ');
  resetSvgMetrics();
  for(let i=0;i<60;i++)assert.equal(draw(input),first);
  assert.deepEqual(svgMetrics,{writes:0,removals:0,moves:0,created:0});
  const platform=draw({...input,id:2,kind:'platform',district:0,height:70});
  assert.equal(platform,first);
  assert.ok(platform.querySelectorAll('[data-runner-urban-join]').every(node=>node.getAttribute('display')==='none'));
  const far=draw({...input,id:3,z:190});
  assert.equal(far.querySelectorAll('[data-runner-urban-join]').length,0);
});
