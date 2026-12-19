import {FramePaintLimiter,type FpsLimit} from "./render-preferences.ts";
export type RunnerGraphicsMode = "auto" | "sharp" | "fast" | "ultra" | "cinematic" | "extreme";
export function sanitizeRunnerGraphics(value: unknown): RunnerGraphicsMode {
  return value === "sharp" || value === "fast" || value === "ultra" || value === "cinematic" || value === "extreme" ? value : "auto";
}

/** Frame pacing and raster size are independent. “auto” is the legacy
 * saved name for Medium; its raster ratio is fixed, not load-dependent. */
export class RunnerFrameBudget {
  readonly fps = 60;
  private limiter=new FramePaintLimiter();

  pixelRatio(native: number, mode: RunnerGraphicsMode = "auto") {
    const ratio = Number.isFinite(native) && native > 0 ? Math.min(4, native) : 1;
    return Math.min(ratio, mode === "extreme" ? 4 : mode === "cinematic" ? 3.5 : mode === "ultra" ? 3 : mode === "sharp" ? 2.5 : mode === "fast" ? .65 : 1);
  }

  due(now: number,cap:FpsLimit=60) { return this.limiter.due(now,cap); }
  reset() { this.limiter.reset(); }
}

// Free the paint limiter from the fixed-step simulation. Working in milliseconds
// also avoids converting every display interval to seconds before accumulating.
const STEP=1000/60, TOLERANCE=1e-6;
export class RunnerFrameClock {
  private previous: number | null = null;
  private debt=0;
  private budget=new RunnerFrameBudget();

  advance(now:number,step:(seconds:number)=>void){
    if(!Number.isFinite(now)||(this.previous!==null&&now<this.previous))return this.debt/STEP;
    if(this.previous!==null)this.debt+=Math.min(100,now-this.previous);
    this.previous=now;
    while(this.debt+TOLERANCE>=STEP){
      this.debt=Math.max(0,this.debt-STEP);
      step(1/60);
    }
    return this.debt/STEP;
  }
  pixelRatio(native:number,mode?:RunnerGraphicsMode){return this.budget.pixelRatio(native,mode);}
  due(now:number,cap:FpsLimit,active:boolean){return !active||this.budget.due(now,cap);}
  reset(){this.previous=null;this.debt=0;this.budget.reset();}
}
