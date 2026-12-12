type DeadlineClock = {
  now: () => number;
  hidden: () => boolean;
  getDeadlines: () => readonly number[];
  schedule: (callback: () => void, delay: number) => number;
  cancel: (timer: number) => void;
  subscribe: (refresh: () => void) => () => void;
  tick: (now: number, visible: boolean) => void;
};

const MAX_TIMEOUT = 2_147_483_647;

/** Render the countdown once per second only when visible. In the background,
 * wake at a real expiration, not at every elapsed second. */
export function startDeadlineClock(clock: DeadlineClock) {
  let timer: number | undefined;
  let active = true;
  const refresh = () => {
    if (!active) return;
    if (timer !== undefined) clock.cancel(timer);
    timer = undefined;
    const now = clock.now();
    const visible = !clock.hidden();
    clock.tick(now, visible);

    // tick may synchronously clear an expired deadline.
    const next = Math.min(...clock.getDeadlines().filter((deadline) => deadline > now));
    if (!Number.isFinite(next)) return;
    const remaining = Math.max(1, next - clock.now());
    timer = clock.schedule(refresh, Math.min(remaining, visible ? 1_000 : MAX_TIMEOUT));
  };
  const unsubscribe = clock.subscribe(refresh);
  refresh();
  return () => {
    active = false;
    unsubscribe();
    if (timer !== undefined) clock.cancel(timer);
  };
}
