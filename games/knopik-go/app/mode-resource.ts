/** Keep successful imports hot, but never cache a failed network attempt. */
export function modeResource<T>(importMode: () => Promise<T>) {
  let value: T | undefined;
  let pending: Promise<T> | undefined;
  const load = () => {
    if (value !== undefined) return Promise.resolve(value);
    if (pending) return pending;
    pending = Promise.resolve().then(importMode).then(
      result => { value = result; pending = undefined; return result; },
      error => { pending = undefined; throw error; },
    );
    return pending;
  };
  return { load, get: () => value };
}

export const MODE_WAIT_LIMIT_MS = 12_000;

/** Resolve only the most recent consent to enter; late imports may warm the cache, not open a mode. */
export function modeRequest(notify: (pending: boolean) => void, limit = MODE_WAIT_LIMIT_MS) {
  let current: { timer: ReturnType<typeof setTimeout>; cancel?: () => void } | undefined;
  const cancel = () => {
    const request = current;
    if (!request) return;
    current = undefined;
    clearTimeout(request.timer);
    request.cancel?.();
    notify(false);
  };
  function enter<T>(resource: ReturnType<typeof modeResource<T>>, commit: () => void, fail: () => void, onCancel?: () => void) {
    cancel();
    if (resource.get() !== undefined) { commit(); return; }
    function finish(ok: boolean) {
      if (current !== request) return;
      current = undefined;
      clearTimeout(request.timer);
      notify(false);
      if (ok) commit(); else fail();
    }
    const request = { timer: setTimeout(() => finish(false), limit), cancel: onCancel };
    current = request;
    notify(true);
    void resource.load().then(() => finish(true), () => finish(false));
  }
  return { enter, cancel };
}
