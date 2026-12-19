import assert from "node:assert/strict";
import test from "node:test";
import { RunnerRoadReach } from "../app/runner-road-reach.ts";
import { gpuContours,gpuHasHoles } from "../app/runner-gpu-geometry.ts";
import {resetSvgMetrics,SvgNode,svgMetrics} from "./helpers/runner-svg-dom.mjs";
const project=(x,z,h)=>({x,y:z-(h??0),scale:1});
test("extended road uses three fixed surface paths and stays quiet at Low",()=>{
  const parent=new SvgNode("g"), road=new RunnerRoadReach(parent);
  const paint=(terrain,range,at)=>road.paint(at,0,terrain,range,1,0,project);
  paint(640,230,880);
  assert.ok(parent.children.every(node=>node.getAttribute("display")==="none"));
  paint(840,310,880);
  const middle=parent.children[2].getAttribute("d");
  assert.ok(middle);
  paint(1320,360,880);
  const high=parent.children[2].getAttribute("d");
  assert.ok(high.length>middle.length);
  assert.equal(parent.children.length,3);
  assert.ok(parent.children.every(path=>!gpuHasHoles(gpuContours(path.getAttribute("d")??"")??[])));
  resetSvgMetrics();for(let i=0;i<60;i++)paint(1320,360,880);
  assert.deepEqual(svgMetrics,{writes:0,removals:0,moves:0,created:0});
  paint(1320,360,2770);
  // Clearing/pond track has no marked edges/lanes inside its local pair of districts.
  assert.equal(parent.children[2].getAttribute("display"),"none");
});
