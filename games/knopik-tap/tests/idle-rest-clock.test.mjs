import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { createIdleRestClock } from "../app/idle-rest-clock.ts";
import {
  appendTapInterval,
  calculateTapLimit,
  rollingAverageTapInterval,
} from "../app/tempo-engine.ts";

function fixture() {
  let now = 0;
  let nextId = 0;
  const timers = new Map();
  const clock = createIdleRestClock({
    now: () => now,
    schedule: (callback, delay) => {
      timers.set(++nextId, { at: now + delay, callback });
      return nextId;
    },
    cancel: (id) => timers.delete(id),
  });
  const advance = (to) => {
    while (true) {
      const first = [...timers.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (!first || first[1].at > to) break;
      timers.delete(first[0]);
      now = Math.max(now, first[1].at);
      first[1].callback();
    }
    now = to;
  };
  return {
    clock, advance, now: () => now, skip: (to) => { now = to; },
    next: () => Math.min(...[...timers.values()].map(({ at }) => at)),
  };
}

function playFastSeries(interrupted) {
  const x = fixture();
  let wallet = 154;
  let totalTaps = 54;
  let series = 0;
  let lastTap = null;
  let intervals = [];
  let warning = false;
  let best = 5;
  let resets = 0;
  const reset = () => {
    series = 0; lastTap = null; intervals = []; resets++;
  };
  const tap = () => {
    // Use the original tempo/threshold logic, with a fixed test patience roll.
    if (lastTap !== null) intervals = appendTapInterval(intervals, x.now() - lastTap, 5);
    lastTap = x.now();
    series++;
    best = Math.max(best, series);
    totalTaps++;
    wallet++;
    const limit = calculateTapLimit(rollingAverageTapInterval(intervals, 5), 0, () => 0.5);
    warning = series >= limit;
    x.clock.arm(reset, 6000);
  };
  for (let i = 0; i < 10; i++) {
    x.advance(i * 275);
    tap();
    assert.equal(warning, false);
  }
  const lastTapAt = x.now();
  if (interrupted) {
    // An ultra-looking hold is interrupted before release; it is not a tap.
    x.advance(lastTapAt + 1100);
    x.clock.suspend();
    assert.equal(x.next(), Infinity);
    x.advance(lastTapAt + 1600);
    x.clock.resume();
    assert.equal(x.next(), lastTapAt + 6000);
    assert.equal(wallet, 164);
    assert.equal(totalTaps, 64);
  }
  x.advance(lastTapAt + 12_500);
  assert.equal(series, 0);
  assert.equal(resets, 1);
  tap();
  return { warning, series, best, wallet, totalTaps, resets };
}

test("A/B: a cancelled hold preserves the same fresh series after rest as normal inactivity", () => {
  const control = playFastSeries(false);
  assert.deepEqual(control, {
    warning: false, series: 1, best: 10, wallet: 165, totalTaps: 65, resets: 1,
  });
  assert.deepEqual(playFastSeries(true), control);
});

test("cancelled hold resumes only the remaining rest, including already-expired deadlines", () => {
  const x = fixture();
  let resets = 0;
  x.clock.arm(() => resets++, 6000);
  x.advance(5000);
  x.clock.suspend();
  x.advance(6600);
  x.clock.resume();
  assert.equal(resets, 1);
  assert.equal(x.next(), Infinity);
  x.clock.resume();
  x.advance(12_000);
  assert.equal(resets, 1);
});

test("a resumed but throttled background timer expires immediately on foreground/next input", () => {
  const x = fixture();
  let resets = 0;
  x.clock.arm(() => resets++, 6000);
  x.advance(1000);
  x.clock.suspend();
  x.advance(1200);
  x.clock.resume();
  x.skip(15_000);
  assert.equal(resets, 0);
  x.clock.refreshResumed();
  assert.equal(resets, 1);
  assert.equal(x.next(), Infinity);
  x.clock.refreshResumed();
  assert.equal(resets, 1);
});

test("a second interrupted gesture keeps the same original deadline, not another six seconds", () => {
  const x = fixture();
  let resets = 0;
  x.clock.arm(() => resets++, 6000);
  x.advance(1000);
  x.clock.suspend();
  x.advance(2000);
  x.clock.resume();
  x.advance(3000);
  x.clock.suspend();
  x.advance(4000);
  x.clock.resume();
  assert.equal(x.next(), 6000);
  x.advance(5999);
  assert.equal(resets, 0);
  x.advance(6000);
  assert.equal(resets, 1);
});

test("completed holds, warning replacement, bite and teardown do not revive the old timer", () => {
  const x = fixture();
  let old = 0;
  let warningDone = 0;
  x.clock.arm(() => old++, 6000);
  x.advance(1000);
  x.clock.suspend();
  x.advance(3200); // Full ultra hold replaces its previous rest.
  x.clock.discardSuspended();
  x.clock.resume();
  x.advance(6200);
  assert.equal(old, 0);
  assert.equal(x.next(), Infinity);

  // The ordinary 2650 ms warning timer keeps its own unchanged expiry.
  x.clock.arm(() => warningDone++, 2650);
  x.clock.discardSuspended(); // Non-hold cleanup cannot cancel an armed warning.
  x.advance(8849);
  assert.equal(warningDone, 0);
  x.advance(8850);
  assert.equal(warningDone, 1);
  x.clock.arm(() => old++, 6000);
  x.advance(9000);
  x.clock.suspend();
  x.clock.clear(); // Bite/reset/unmount.
  x.clock.resume();
  x.advance(20_000);
  assert.equal(old, 0);
});

test("production pointer, keyboard, visibility and page lifecycle share the cancelled-hold path", () => {
  const source = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  const start = source.split("const startHold =")[1].split("const finishHold =")[0];
  const finish = source.split("const finishHold =")[1].split("const openPlayerSettings =")[0];
  const stop = source.split("const stopHoldVisual =")[1].split("const enterTiredMood =")[0];
  assert.match(start, /idleRestClock\.refreshResumed\(\);[\s\S]*idleRestClock\.suspend\(\);/);
  assert.match(finish, /if \(cancelled\) \{[\s\S]*stopHoldVisual\("cancel", true\);\s*idleRestClock\.resume\(\);\s*return;/);
  assert.match(stop, /if \(!preserveIdle\) idleRestClock\.discardSuspended\(\);/);
  assert.match(finish, /stopHoldVisual\("success"\);\s*awardCoins\(baseReward, 1_000\);/);
  assert.match(source, /if \(event\.pointerId === activeHoldPointer\.current\) finishHold\(true\);/);
  assert.match(source, /if \(focusedHoldKey\.current !== null\) finishHold\(true\)/);
  assert.match(source, /if \(document\.hidden && holdingRef\.current\) finishHold\(true\);\s*else if \(!document\.hidden\) idleRestClock\.refreshResumed\(\);/);
  assert.match(source, /const handlePageHide = \(\) => \{\s*if \(holdingRef\.current\) finishHold\(true\);/);
  assert.match(source, /window\.addEventListener\("pageshow", handlePageShow\)/);
});
