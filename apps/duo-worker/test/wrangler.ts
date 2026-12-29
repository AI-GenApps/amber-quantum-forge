import { dirname, join } from "node:path";

export async function startWrangler(args: string[]) {
  const ready = Promise.withResolvers<string>();
  const proc = Bun.spawn(
    [
      "node",
      join(dirname(require.resolve("wrangler/package.json")), "bin/wrangler.js"),
      "dev",
      "--local",
      "--port",
      "0",
      "--inspector-port",
      "0",
      ...args,
    ],
    {
      stdout: "inherit",
      stderr: "inherit",
      serialization: "json",
      ipc(message) {
        if (typeof message !== "string") return;
        const { event, port } = JSON.parse(message);
        if (event === "DEV_SERVER_READY") ready.resolve(`http://127.0.0.1:${port}`);
      },
    },
  );
  async function stop() {
    proc.kill();
    await proc.exited;
  }
  const timer = setTimeout(() => ready.reject(Error("Wrangler did not start")), 20000);
  proc.exited.then((code) => ready.reject(Error(`Wrangler exited during startup (${code})`)));
  try {
    const origin = await ready.promise;
    return { origin, stop };
  } catch (error) {
    await stop();
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export async function keepWranglerActive<T>(origin: string, pending: Promise<T>) {
  const result = pending.then((value) => ({ value }));
  while (true) {
    const done = await Promise.race([result, Bun.sleep(1000)]);
    if (done) return done.value;
    const response = await fetch(origin, { signal: AbortSignal.timeout(3000) });
    await response.arrayBuffer();
    if (!response.ok) throw Error(`Wrangler probe failed (${response.status})`);
  }
}
