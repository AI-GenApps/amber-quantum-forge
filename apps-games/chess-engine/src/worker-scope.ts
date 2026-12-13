import { createEngine } from "./uci";

export interface WorkerScope {
  postMessage(message: string): void;
  onmessage: ((event: { data: unknown }) => void) | null;
}

// Wires one engine to a message port: every incoming string is one UCI command line, every
// outgoing string is one UCI output line. Used by worker.ts with the real worker global scope.
export const attachEngine = (scope: WorkerScope): (() => void) => {
  const engine = createEngine({ onOutput: (line) => scope.postMessage(line) });
  scope.onmessage = (event) => {
    const data = event.data;
    if (typeof data !== "string") return;
    for (const line of data.split("\n")) engine.send(line);
  };
  return () => {
    scope.onmessage = null;
  };
};
