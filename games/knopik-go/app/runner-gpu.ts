import { RunnerRenderer } from "./runner-renderer.ts";
import { cloneRunnerScene, type RunnerBounds, type RunnerSceneNode } from "./runner-scene-model.ts";
import { RunnerGpuBatch, RUNNER_GPU_CONTEXT } from "./runner-gpu-batch.ts";
import { RunnerGpuScene } from "./runner-gpu-scene.ts";
import type { RunnerEngine } from "./runner-engine";

/** GPU presentation of the unchanged SVG model. Context loss notifies the
 * owner so it can retain the engine and present through another renderer. */
export class RunnerGpuRenderer {
  readonly canvas:HTMLCanvasElement;
  private gl:WebGLRenderingContext;
  private bounds:RunnerBounds;
  private model:RunnerSceneNode;
  private renderer:RunnerRenderer;
  private batch:RunnerGpuBatch;
  private compiler:RunnerGpuScene;
  private lost=false;
  private onUnavailable:()=>void;
  get unavailable(){return this.lost;}
  private lostContext=()=>{
    if(this.lost)return;
    this.lost=true;
    this.onUnavailable();
  };
  constructor(svg:SVGSVGElement,canvas:HTMLCanvasElement,prefix:string,reducedMotion:boolean,onUnavailable:()=>void) {
    this.canvas=canvas;this.onUnavailable=onUnavailable;
    const gl=canvas.getContext("webgl",RUNNER_GPU_CONTEXT);if(!gl)throw Error("Runner WebGL unavailable");this.gl=gl;
    this.bounds=canvas.getBoundingClientRect();this.model=cloneRunnerScene(svg,()=>this.bounds);
    this.renderer=new RunnerRenderer(this.model as unknown as SVGSVGElement,prefix,reducedMotion,undefined,"released-raster");
    this.batch=new RunnerGpuBatch(gl);this.compiler=this.makeCompiler();
    canvas.addEventListener("webglcontextlost",this.lostContext);
  }
  private makeCompiler(){return new RunnerGpuScene(this.model,()=>document.createElement("canvas"),texture=>this.batch.release(texture),this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE) as number);}
  resize(){this.bounds=this.canvas.getBoundingClientRect();this.renderer.resize();}
  render(engine:RunnerEngine, pixelRatio=window.devicePixelRatio||1) {
    if(this.lost)return false;
    this.renderer.render(engine);const frame=this.compiler.prepare(pixelRatio);
    this.batch.present(frame,this.canvas);this.compiler.trim();return true;
  }
  fontsReady(){this.compiler.clearTextures();}
  dispose(){this.canvas.removeEventListener("webglcontextlost",this.lostContext);this.compiler.dispose();this.batch.dispose();this.canvas.width=this.canvas.height=1;}
}
