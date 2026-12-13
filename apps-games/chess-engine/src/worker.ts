import { attachEngine, type WorkerScope } from "./worker-scope";

// Web Worker entry. In the app: import EngineWorker from "@web-games/chess-engine/worker?worker".
attachEngine(self as unknown as WorkerScope);
