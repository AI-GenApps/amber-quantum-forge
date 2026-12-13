// Hands control back to the event loop so queued messages (stop, quit) can run between search slices.
const create = (): (() => Promise<void>) => {
  if (typeof setImmediate === "function") {
    return () => new Promise<void>((resolve) => setImmediate(resolve));
  }
  if (typeof MessageChannel !== "undefined") {
    const channel = new MessageChannel();
    const waiting: (() => void)[] = [];
    channel.port1.onmessage = () => waiting.shift()?.();
    return () =>
      new Promise<void>((resolve) => {
        waiting.push(resolve);
        channel.port2.postMessage(0);
      });
  }
  return () => new Promise<void>((resolve) => setTimeout(resolve, 0));
};

export const yieldNow: () => Promise<void> = create();
