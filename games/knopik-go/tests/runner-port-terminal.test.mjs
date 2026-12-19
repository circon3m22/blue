import assert from 'node:assert/strict';
import test from 'node:test';
import {RunnerPortTerminal,PORT_TERMINAL_LANDMARKS,PORT_VISUAL_SCENERY,portNeighborBuildingOpacity,portTerminalObstacle} from '../app/runner-port-terminal.ts';
import {runnerSvgScene,resetSvgMetrics,svgMetrics} from './helpers/runner-svg-dom.mjs';
import {RunnerProjection} from '../app/runner-projection.ts';
const port=840;
const sample=(kind,z=port+200,x=94,district=2,variant=8)=>({id:9,kind,x,z,height:kind==='platform'?44:104,depth:kind==='platform'?22:8,district,variant,passed:false,activatedAt:-1});

test('terminal landmarks form two separate quays/land layers, without reintroducing a rail over water',()=>{
  const terminal=new RunnerPortTerminal(runnerSvgScene().querySelector('[data-runner-depth-objects]'));
  const other=[],portItems=[];
  terminal.collect(110,0,600,4,other);
  terminal.collect(port+5,0,600,4,portItems);
  assert.equal(other.length,0);
  assert.equal(portItems.length,PORT_TERMINAL_LANDMARKS.length);
  assert.equal(new Set(portItems.map(o=>o.id)).size,portItems.length);
  assert.ok(PORT_VISUAL_SCENERY.has('crossing'));
  const {vessel=[],gantry=[],stack=[]}=Object.groupBy(PORT_TERMINAL_LANDMARKS,m=>m.style);
  assert.ok(vessel.length>=3&&vessel.every(m=>m.x>325));
  assert.ok(gantry.length===2&&gantry.every(m=>m.x>=185&&m.x<=220));
  assert.ok(stack.length>=4&&stack.every(m=>m.x<-220));
});

test('previous buildings cannot overhang the quay and next city architecture eases in near exit',()=>{
  const left=sample('building',1280,-435,3),right=sample('city-block',1300,278,3);
  assert.equal(portNeighborBuildingOpacity(port+50,2,left),0);
  assert.equal(portNeighborBuildingOpacity(port+250,2,right),0);
  assert.equal(portNeighborBuildingOpacity(port+250,2,sample('building',port-1,244,1)),0);
  assert.ok(portNeighborBuildingOpacity(port+330,2,left)>portNeighborBuildingOpacity(port+330,2,right));
  assert.equal(portNeighborBuildingOpacity(port+420-8,2,right),1);
  assert.equal(portNeighborBuildingOpacity(port,2,sample('cargo',port-1)),1);
  assert.equal(portNeighborBuildingOpacity(port,3,right),1);
});

test('render-only actors do not exhaust the dedicated port clearance and pallet telegraphs',()=>{
  const root=runnerSvgScene().querySelector('[data-runner-depth-objects]');
  const terminal=new RunnerPortTerminal(root), props=[];
  const projection=new RunnerProjection();
  projection.reset({height:600,horizon:216,distance:port,elevation:0,seed:0});
  terminal.collect(port,0,580,4,props);
  const gantry=sample('arch'),pallet=sample('platform');
  assert.equal(portTerminalObstacle(sample('arch',port+28,0,6)),false);
  assert.equal(portTerminalObstacle(sample('arch',port+28,0,2,7)),false);
  const draw=()=>{
    terminal.begin();
    for(let i=0;i<48;i++) {
      const o=props[i%props.length];
      terminal.draw(o,o.z-port,projection.project,4,.85,1200);
    }
    const a=terminal.draw(gantry,gantry.z-port,projection.project,0,.85,1200);
    const b=terminal.draw(pallet,pallet.z-port,projection.project,0,.85,1200);
    terminal.end();
    return [a,b];
  };
  const roles=draw();
  assert.ok(roles.every(Boolean));
  assert.deepEqual(roles.map(node=>node.getAttribute('data-runner-port-role')),['clearance','pallet']);
  assert.ok(root.children.length<=24);
  for(const node of roles)for(const path of node.children)assert.doesNotMatch(path.getAttribute('d')??'',/NaN|Infinity|undefined/);
  resetSvgMetrics();assert.deepEqual(draw(),roles);
  assert.deepEqual(svgMetrics,{writes:0,removals:0,moves:0,created:0});
  terminal.begin();terminal.end();
  assert.ok(root.children.every(node=>node.getAttribute('display')==='none'));
});
