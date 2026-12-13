import type { Score } from "./score";
import {
  cancelSearch,
  createSequencer,
  INIT_COMMANDS,
  receive,
  type SequencerState,
  submitFen,
} from "./sequencer";

/** The slice of a Web Worker the client needs; each message is one UCI line. */
export interface EngineWorkerLike {
  postMessage(message: string): void;
  terminate(): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  onerror: ((event: unknown) => void) | null;
  onmessageerror: ((event: unknown) => void) | null;
}

export type EngineStatus = "idle" | "starting" | "ready" | "unavailable";

export interface EngineSnapshot {
  readonly status: EngineStatus;
  /** The position the numbers below are being computed for (the newest submitted). */
  readonly fen: string | null;
  /** White-perspective score of the newest position, or of the previous one while `pending`. */
  readonly score: Score | null;
  readonly depth: number;
  /** True until the first line of the newest search arrives. */
  readonly pending: boolean;
  /** True once the newest search has finished (its bestmove arrived). */
  readonly done: boolean;
}

export interface EngineClientOptions {
  readonly createWorker: () => EngineWorkerLike;
  readonly onSnapshot: (snapshot: EngineSnapshot) => void;
  /** Runs `run` on the next frame and returns a cancel function. Defaults to requestAnimationFrame. */
  readonly schedule?: (run: () => void) => () => void;
  readonly startTimeoutMs?: number;
}

export interface EngineClient {
  /** Cancel any running search and analyse a new position. Starts the worker on first use. */
  analyse(fen: string, chess960: boolean): void;
  /** Cancel the running search without starting another (game over). */
  stop(): void;
  snapshot(): EngineSnapshot;
  /** Terminate the worker. The client does nothing afterwards. */
  dispose(): void;
}

export const START_TIMEOUT_MS = 10_000;

const IDLE: EngineSnapshot = {
  status: "idle",
  fen: null,
  score: null,
  depth: 0,
  pending: false,
  done: false,
};

const frame = (run: () => void): (() => void) => {
  if (typeof requestAnimationFrame === "function") {
    const id = requestAnimationFrame(run);
    return () => cancelAnimationFrame(id);
  }
  const id = setTimeout(run, 16);
  return () => clearTimeout(id);
};

/**
 * Talks UCI to the engine worker. Every position goes out as `stop`, `position fen`, `go depth 15`
 * (see the sequencer); only output of the newest search ever reaches the snapshot. Snapshots are
 * coalesced to one per animation frame, except failures which publish at once. A worker that fails
 * to start, errors or stays silent turns the client "unavailable" for good; callers keep playing.
 */
export const createEngineClient = (options: EngineClientOptions): EngineClient => {
  const schedule = options.schedule ?? frame;
  let worker: EngineWorkerLike | null = null;
  let sequencer: SequencerState = createSequencer();
  let current: EngineSnapshot = IDLE;
  let published: EngineSnapshot | null = null;
  let cancelFrame: (() => void) | null = null;
  let startTimer: ReturnType<typeof setTimeout> | null = null;
  let chess960 = false;
  let disposed = false;

  const publishNow = (): void => {
    cancelFrame?.();
    cancelFrame = null;
    if (published === current || disposed) return;
    published = current;
    options.onSnapshot(current);
  };
  const publishSoon = (): void => {
    if (cancelFrame !== null) return;
    cancelFrame = schedule(() => {
      cancelFrame = null;
      publishNow();
    });
  };
  const update = (patch: Partial<EngineSnapshot>): void => {
    current = { ...current, ...patch };
  };

  const release = (): void => {
    if (startTimer !== null) clearTimeout(startTimer);
    startTimer = null;
    if (worker === null) return;
    worker.onmessage = null;
    worker.onerror = null;
    worker.onmessageerror = null;
    try {
      worker.terminate();
    } catch {
      // Already gone.
    }
    worker = null;
  };

  const fail = (): void => {
    if (disposed || current.status === "unavailable") return;
    release();
    update({ status: "unavailable", pending: false });
    publishNow();
  };

  const send = (line: string): void => {
    try {
      worker?.postMessage(line);
    } catch {
      fail();
    }
  };

  const onLine = (line: string): void => {
    if (line === "uciok" && startTimer !== null) {
      clearTimeout(startTimer);
      startTimer = null;
    }
    if (line === "readyok" && current.status === "starting") {
      update({ status: "ready" });
      publishSoon();
      return;
    }
    const step = receive(sequencer, line);
    sequencer = step.state;
    const { event } = step;
    if (event.kind === "info") {
      if (event.info.bound !== undefined) return;
      update({ score: event.white, depth: event.info.depth, pending: false });
      publishSoon();
    } else if (event.kind === "bestmove") {
      update({ done: true, pending: false });
      publishSoon();
    }
  };

  const start = (): boolean => {
    if (worker !== null) return true;
    if (disposed || current.status === "unavailable") return false;
    try {
      worker = options.createWorker();
    } catch {
      fail();
      return false;
    }
    worker.onmessage = (event) => {
      if (typeof event.data !== "string") return;
      for (const line of event.data.split("\n")) onLine(line.trim());
    };
    worker.onerror = fail;
    worker.onmessageerror = fail;
    startTimer = setTimeout(fail, options.startTimeoutMs ?? START_TIMEOUT_MS);
    update({ status: "starting" });
    for (const command of INIT_COMMANDS) send(command);
    return true;
  };

  return {
    analyse(fen, wantsChess960) {
      if (!start()) return;
      if (wantsChess960 !== chess960) {
        chess960 = wantsChess960;
        send(`setoption name UCI_Chess960 value ${chess960}`);
      }
      const step = submitFen(sequencer, fen);
      sequencer = step.state;
      for (const command of step.commands) send(command);
      update({ fen, depth: 0, pending: true, done: false });
      publishSoon();
    },
    stop() {
      if (worker === null) return;
      const step = cancelSearch(sequencer);
      sequencer = step.state;
      for (const command of step.commands) send(command);
    },
    snapshot: () => current,
    dispose() {
      if (disposed) return;
      cancelFrame?.();
      cancelFrame = null;
      release();
      disposed = true;
    },
  };
};
