export type RunnerGesture = {id:number; x:number; y:number; consumed:boolean};

/** A swipe starts in one coordinate system. Never reinterpret it after rotation. */
export function discardRunnerGesture(gesture: {current:RunnerGesture|null}, target:Pick<Element,"hasPointerCapture"|"releasePointerCapture">|null) {
  const active = gesture.current;
  gesture.current = null;
  if (active && target) {
    try { if (target.hasPointerCapture(active.id)) target.releasePointerCapture(active.id); }
    catch { /* The browser may already have canceled this contact while rotating. */ }
  }
}
