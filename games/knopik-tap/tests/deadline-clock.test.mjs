import assert from "node:assert/strict";
import test from "node:test";
import { startDeadlineClock } from "../app/deadline-clock.ts";

function fixture(initiallyHidden, deadlines) {
  let now = 0, hidden = initiallyHidden, listener, sequence = 0;
  let remaining = [...deadlines];
  const pending = new Map(), ticks = [], expired = [];
  const stop = startDeadlineClock({
    now: () => now,
    hidden: () => hidden,
    getDeadlines: () => remaining,
    schedule: (callback, delay) => {
      pending.set(++sequence, { at: now + delay, callback });
      return sequence;
    },
    cancel: (id) => pending.delete(id),
    subscribe: (refresh) => {
      listener = refresh;
      return () => { listener = undefined; };
    },
    tick: (time, visible) => {
      ticks.push({ time, visible });
      expired.push(...remaining.filter((at) => at <= time));
      remaining = remaining.filter((at) => at > time);
    },
  });
  return {
    stop, ticks, expired,
    next: () => Math.min(...[...pending.values()].map(({ at }) => at)),
    visible: (value) => { hidden = !value; listener?.(); },
    skipWithoutRunningTimers: (at) => { now = at; },
    advance: (target) => {
      while (true) {
        const first = [...pending.entries()].sort((a, b) => a[1].at - b[1].at)[0];
        if (!first || first[1].at > target) break;
        const [id, timer] = first;
        pending.delete(id);
        now = timer.at;
        timer.callback();
      }
      now = target;
    },
  };
}

test("a hidden tab wakes only for real expirations, not each elapsed second", () => {
  const x = fixture(true, [90_000, 120_000]);
  assert.equal(x.next(), 90_000);
  x.advance(120_000);
  assert.deepEqual(x.ticks, [0, 90_000, 120_000].map((time) => ({ time, visible: false })));
  assert.deepEqual(x.expired, [90_000, 120_000]);
  assert.equal(x.next(), Infinity);
  x.stop();
});

test("visibility transitions replace the timer and preserve the original deadline", () => {
  const x = fixture(false, [4_250]);
  x.advance(1_500);
  assert.deepEqual(x.ticks.map((t) => t.time), [0, 1_000]);
  x.visible(false);
  assert.equal(x.next(), 4_250);
  x.advance(3_100);
  x.visible(true);
  assert.deepEqual(x.ticks.at(-1), { time: 3_100, visible: true });
  assert.equal(x.next(), 4_100);
  x.advance(4_249);
  assert.deepEqual(x.expired, []);
  x.advance(4_250);
  assert.deepEqual(x.expired, [4_250]);
  x.stop();
});

test("resuming after browser suspension catches both expirations immediately and cleans up", () => {
  const x = fixture(true, [2_000, 3_000]);
  x.skipWithoutRunningTimers(5_000);
  x.visible(true);
  assert.deepEqual(x.expired, [2_000, 3_000]);
  assert.deepEqual(x.ticks.at(-1), { time: 5_000, visible: true });
  assert.equal(x.next(), Infinity);
  x.stop();
  x.visible(false);
  assert.equal(x.ticks.length, 2);
});

test("unmount cancels an outstanding foreground tick", () => {
  const x = fixture(false, [5_000]);
  assert.equal(x.next(), 1_000);
  x.stop();
  x.advance(6_000);
  assert.equal(x.ticks.length, 1);
  assert.deepEqual(x.expired, []);
});
