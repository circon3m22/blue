import assert from "node:assert/strict";
import test from "node:test";
import { RunnerEngine } from "../app/runner-engine.ts";
import { RunnerRenderer } from "../app/runner-renderer.ts";
import { RunnerSceneDocument } from "../app/runner-scene-model.ts";
import { RunnerGpuScene } from "../app/runner-gpu-scene.ts";
import { runnerSvgScene } from "./helpers/runner-svg-dom.mjs";

const events={phase(){},coins(){},finish(){},sound(){},zone(){},route(){}};
const dimensions=(viewBox)=>viewBox.split(" ").map(Number);
const profile=(width,height,desktop,framing)=>{
 const svg=runnerSvgScene();
 svg.getBoundingClientRect=()=>({width,height});
 const camera=new RunnerRenderer(svg,'release-frame',true,desktop,framing);
 const game=new RunnerEngine(events);
 Object.assign(game,{seed:7,phase:'running',zone:0,distance:0,elapsed:12,objects:[]});
 camera.render(game);
 return {box:dimensions(svg.getAttribute('viewBox')),player:svg.querySelector('[data-runner-player]').getAttribute('transform')};
};
function gpuAnchor(box,width,height){
 const doc=new RunnerSceneDocument(()=>({x:0,y:0,width,height}));
 const root=doc.createElementNS("","svg");
 root.setAttribute("viewBox",box.join(" "));
 const rect=doc.createElementNS("","rect");rect.setAttribute("x","179");rect.setAttribute("y","215");rect.setAttribute("width","2");rect.setAttribute("height","2");
 rect.setAttribute("fill","#fff");root.append(rect);
 const compiler=new RunnerGpuScene(root,()=>({}),()=>{});
 const frame=compiler.prepare(1),pos=[...frame.vertices].filter((_,i)=>!(i%8));
 compiler.dispose();
 return (Math.min(...pos)+Math.max(...pos))/2;
}

test("production raster camera preserves 0.8.5 desktop anchor without altering projection or the native SVG fallback",()=>{
 for(const [w,h,expectedAnchor] of [[1440,900,270],[1280,720,216],[720,900,270]]){
  const raster=profile(w,h,true,"released-raster"),svg=profile(w,h,true,"native-svg");
  assert.equal(raster.box[0],0);
  assert.equal(raster.box[3],600);
  assert.deepEqual(raster.box.slice(1),svg.box.slice(1));
  assert.equal(raster.player,svg.player);
  assert.ok(Math.abs(gpuAnchor(raster.box,w,h)-expectedAnchor)<.5);
  assert.ok(Math.abs(gpuAnchor(svg.box,w,h)-w/2)<.5);
 }
});

test("portrait and rotated touch retain the released world crop through both camera entry modes",()=>{
 for(const [width,height,expected] of [[390,844,[0,0,360,779]],[580,390,[0,0,360,470]],[320,568,[0,0,360,639]]]){
  const raster=profile(width,height,false,"released-raster"),svg=profile(width,height,false,"native-svg");
  assert.deepEqual(raster.box,expected);
  assert.deepEqual(raster,svg);
 }
});
