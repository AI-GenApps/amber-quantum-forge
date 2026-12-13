// Runs under bun: starts src/worker.ts as a real Worker, plays a short UCI conversation over
// postMessage, prints the bestmove line and exits. Used by worker-real.test.ts.
const worker = new Worker(new URL("../../src/worker.ts", import.meta.url));
const started = Date.now();
worker.onmessage = (event: MessageEvent) => {
  const line = String(event.data);
  if (line === "readyok") worker.postMessage("go depth 6");
  if (line.startsWith("bestmove")) {
    console.log(`${line} after ${Date.now() - started}ms`);
    worker.terminate();
    process.exit(0);
  }
};
worker.postMessage("position startpos");
worker.postMessage("isready");
setTimeout(() => {
  console.error("worker did not answer in time");
  process.exit(1);
}, 60000);
