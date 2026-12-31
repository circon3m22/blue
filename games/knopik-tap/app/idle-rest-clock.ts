/**
 * The inactivity timer can be suspended while the player holds Knopik.
 * Cancellation restores the original deadline, not another full rest period.
 * Completed actions discard the suspended timer and use their normal rules.
 */
export function createIdleRestClock<Timer>({
  now,
  schedule,
  cancel,
}: {
  now: () => number;
  schedule: (callback: () => void, delay: number) => Timer;
  cancel: (timer: Timer) => void;
}) {
  let timer: Timer | null = null;
  let deadline = 0;
  let callback: (() => void) | null = null;
  let phase: "armed" | "suspended" | "resumed" | null = null;
  let generation = 0;

  function cancelTimer() {
    generation++;
    if (timer !== null) cancel(timer);
    timer = null;
  }

  function clear() {
    cancelTimer();
    callback = null;
    deadline = 0;
    phase = null;
  }

  function expire() {
    const complete = callback;
    clear();
    complete?.();
  }

  function scheduleTimer(delay: number) {
    if (delay <= 0) {
      expire();
      return;
    }
    const token = ++generation;
    timer = schedule(() => {
      if (generation === token) expire();
    }, delay);
  }

  return {
    arm(next: () => void, delay: number) {
      clear();
      callback = next;
      deadline = now() + delay;
      phase = "armed";
      scheduleTimer(delay);
    },
    suspend() {
      if (phase !== "armed" && phase !== "resumed") return;
      cancelTimer();
      phase = "suspended";
    },
    resume() {
      if (phase !== "suspended") return;
      phase = "resumed";
      scheduleTimer(deadline - now());
    },
    discardSuspended() {
      if (phase === "suspended") clear();
    },
    refreshResumed() {
      // Browser background throttling can postpone a restored setTimeout.
      if (phase === "resumed" && now() >= deadline) expire();
    },
    clear,
  };
}
