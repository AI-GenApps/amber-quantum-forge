import EngineWorker from "@web-games/chess-engine/worker?worker";

export const createEngineWorker = (): Worker => new EngineWorker();
