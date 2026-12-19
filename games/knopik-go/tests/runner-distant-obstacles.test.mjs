import assert from "node:assert/strict";
import test from "node:test";
import { RunnerEngine } from "../app/runner-engine.ts";
import { setGraphicsQuality } from "../app/graphics-quality.ts";
import { RunnerRenderer } from "../app/runner-renderer.ts";
import { RunnerDistantObstacles,RUNNER_DISTANT_OBSTACLE_SLOTS } from "../app/runner-distant-obstacles.ts";
import { resetSvgMetrics,runnerSvgScene,svgMetrics } from "./helpers/runner-svg-dom.mjs";
const events={phase(){},coins(){},finish(){},sound(){},zone(){},route(){}};
const o=(kind,z,id)=>({kind,z,id,x:0,height:56,depth:5,variant:0,district:0,passed:false,activatedAt:-1});

test("only already-generated static obstacles appear beyond the old range, and coin reach is unchanged",()=>{
  const svg=runnerSvgScene(),render=new RunnerRenderer(svg,"reach",true,false);
  const game=new RunnerEngine(events);
  const objects=[o("fence",294,1),o("cargo",338,2),o("fence",366,3),o("sahur",253,4),o("coin",158,5),o("coin",162,6)];
  Object.assign(game,{seed:7,phase:"running",zone:0,distance:0,elapsed:12,objects});
  const data=JSON.stringify(objects);
  try{
    for(const [quality,count] of [["low",0],["medium",1],["ultra",2],["low",0]]){
      setGraphicsQuality(quality);render.render(game);
      const far=svg.querySelectorAll("[data-runner-far-obstacle]").filter(node=>node.getAttribute("display")==="inline");
      assert.equal(far.length,count,quality);
      for(const node of far)assert.equal(node.children.length,3);
      assert.equal(svg.querySelectorAll('[data-runner-slot="far"]').filter(slot=>slot.getAttribute("display")==="inline"&&slot.firstElementChild?.getAttribute("href")==="#reach-coin").length,1,quality);
      assert.strictEqual(game.objects,objects);
      assert.equal(JSON.stringify(game.objects),data);
    }
  }finally{setGraphicsQuality("medium");}
});

test("far silhouettes consume neither near mesh leases nor new steady-state nodes, even under pressure",()=>{
  const svg=runnerSvgScene(),parent=svg.querySelector("[data-runner-depth-objects]");
  const pool=new RunnerDistantObstacles(parent);
  const project=(x,z,y=0)=>({x,y:z-y,scale:1});
  const draw=()=>{
    pool.begin();
    for(let i=0;i<32;i++)pool.draw(o(i%2?"truck":"arch",250,i),250,285,1,project);
    pool.end();
  };
  draw();
  const found=parent.querySelectorAll("[data-runner-far-obstacle]");
  assert.equal(found.length,RUNNER_DISTANT_OBSTACLE_SLOTS);
  assert.ok(found.every(node=>node.children.length===3&&node.getAttribute("display")==="inline"));
  resetSvgMetrics();
  for(let i=0;i<60;i++)draw();
  assert.deepEqual(svgMetrics,{writes:0,removals:0,moves:0,created:0});
  pool.begin();pool.end();
  assert.ok(found.every(node=>node.getAttribute("display")==="none"));
});
