export const createEngineWorker = (): Worker =>
  new Worker(new URL("@web-games/chess-engine/worker", import.meta.url), { type: "module" });
