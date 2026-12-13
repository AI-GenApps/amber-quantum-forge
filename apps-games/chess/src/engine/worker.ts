import EngineWorker from "@web-games/chess-engine/worker?worker";
import type { EngineWorkerLike } from "./engineClient";

type WorkerFactory = () => EngineWorkerLike;

let override: WorkerFactory | null = null;

/** Tests (and nothing else) swap the real worker for a fake one; pass null to restore it. */
export const setEngineWorkerFactory = (factory: WorkerFactory | null): void => {
  override = factory;
};

/**
 * Our own UCI engine as a module worker bundled by Vite: a same-origin asset, so it loads from
 * file:// and capacitor://localhost with no remote URL and no SharedArrayBuffer.
 */
export const createEngineWorker: WorkerFactory = () =>
  override === null ? (new EngineWorker() as unknown as EngineWorkerLike) : override();
