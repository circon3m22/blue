/* Korda Cinema Live • auto quality without resizing the pixel plate.
 * Stage 2: full live compositing; 1: lean lighting; 0: explicit original DM.
 * Auto uses 1–2: native DM supersamples color at 2× and is not the cheap tier.
 * QA / user override: ?cinemaQuality=auto|0|1|2 (off|low|high also work).
 * No GPU readbacks, renderer state, storage, timers, or per-frame allocations.
 */
(function (world) {
  "use strict";
  function create(renderer) {
    var search = new URLSearchParams(world.location ? world.location.search : "");
    var forced = ({ "0":0, off:0, "1":1, low:1, "2":2, high:2 })[search.get("cinemaQuality")];
    if (typeof forced !== "number") forced = null;
    // The existing game sets economy from its own capability checks.
    var ceiling = renderer && renderer.economy ? 1 : 2;
    var doc = world.document;
    var tier = forced === null ? ceiling : forced, closed = false;
    var warm, previous, count, sum, bad, severe, good;
    var slowWindows = 0, criticalWindows = 0, goodWindows = 0;
    var stallFrames = 0, stallTime = 0, hugeGaps = 0;
    var cooldown = 0, penalty = [0, 0, 0]; // measured active time only
    function clearWindow(){ count = sum = bad = severe = good = 0; }
    function resetTiming(){
      warm = 1600; previous = null; hugeGaps = stallFrames = stallTime = 0;
      slowWindows = criticalWindows = goodWindows = 0;
      clearWindow(); // Keep the tier and upgrade backoff on tab/route changes.
    }
    function change(next){
      if (next < tier){
        penalty[tier] = Math.min(3, penalty[tier]+1);
        cooldown = Math.max(cooldown, 12000 * (1 << penalty[tier])); // 24–96 s
      } else {
        cooldown = 12000;
      }
      tier = next;
      // Do not feed one shader compile or first-frame warmup into the next tier.
      resetTiming();
    }
    function tick(now){
      if (closed || forced !== null || !Number.isFinite(now)) return tier;
      if (doc && doc.hidden) { if(previous !== null) resetTiming(); return tier; }
      if (previous === null){ previous = now; return tier; }
      var dt = now-previous;
      if (dt <= 0) return tier;
      previous = now;
      // Do not wait through several ordinary one-second windows when a phone
      // is struggling to render even a few frames. Only consecutive visible
      // stalls count; a route/tab/resize reset or normal frame breaks the streak.
      // Include mixed 350–1499 ms and 1.5+ s stalls, which would otherwise repeatedly
      // restart warmup. Keep a single shader compile or wake discontinuity harmless.
      if (dt >= 350 && tier > 1){
        stallFrames++;
        stallTime += Math.min(dt,1000);
        hugeGaps = dt >= 1500 ? hugeGaps+1 : 0;
        if (hugeGaps >= 3 || (stallFrames >= 4 && stallTime >= 1600)){
          change(tier-1);
          return tier;
        }
      } else {
        hugeGaps = stallFrames = stallTime = 0;
      }
      if (dt >= 1500){
        clearWindow(); warm=1600; goodWindows=criticalWindows=slowWindows=0;
        return tier;
      }
      if (warm > 0){ warm-=dt; return tier; }
      // Cap outliers' weight so a lone upload/GC cannot promote or demote.
      dt = Math.min(250, dt);
      cooldown = Math.max(0, cooldown-dt);
      count++; sum+=dt;
      // Preserve 30 Hz displays; avoid confusing their natural cadence for overload.
      if(dt > 38) bad++;
      if(dt > 85) severe++;
      if(dt < 23) good++;
      if(sum < 1000 || count < 4) return tier;
      var lag = bad/count >= .55, critical = severe/count >= .70;
      var headroom = good/count >= .90 && sum/count < 22;
      slowWindows = lag ? slowWindows+1 : 0;
      criticalWindows = critical ? criticalWindows+1 : 0;
      goodWindows = headroom ? goodWindows+1 : 0;
      clearWindow();
      if(tier > 1 && (slowWindows>=3 || criticalWindows>=2)) change(tier-1);
      else if(tier < ceiling && cooldown===0 && goodWindows>=12) change(tier+1);
      return tier;
    }
    function dispose(){
      if(closed)return;
      closed=true;
      if(doc && doc.removeEventListener)doc.removeEventListener("visibilitychange",resetTiming);
    }
    resetTiming();
    if(doc && doc.addEventListener)doc.addEventListener("visibilitychange",resetTiming);
    return {get tier(){return tier;}, tick:tick, resetTiming:resetTiming, dispose:dispose};
  }
  world.KordaLiveBudget = {create:create};
})(globalThis);
