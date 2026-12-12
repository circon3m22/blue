/** Read-only request to the BLUE installer; never use the game's old PWA worker. */
export function verifyLauncherPack(worker: ServiceWorker | null | undefined, expectedWorkerUrl: string, timeoutMs = 3000): Promise<boolean> {
  if (worker?.scriptURL !== expectedWorkerUrl || typeof MessageChannel === "undefined") return Promise.resolve(false);
  return new Promise(resolve => {
    const channel = new MessageChannel();
    const done = (ready: boolean) => {
      clearTimeout(timer);
      channel.port1.close();
      resolve(ready);
    };
    const timer = setTimeout(() => done(false), timeoutMs);
    channel.port1.onmessage = ({ data }) => done(data?.type === "offline-status" && data.ready === true);
    try {
      worker.postMessage({ action: "offline-status", id: "knopik-go" }, [channel.port2]);
    } catch {
      channel.port2.close();
      done(false);
    }
  });
}
