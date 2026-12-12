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
