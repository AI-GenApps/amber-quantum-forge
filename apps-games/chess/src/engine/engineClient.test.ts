import { describe, expect, it, vi } from "vitest";
import { createEngineClient, type EngineSnapshot } from "./engineClient";
import { liveDisplay, resultDisplay, scoreText } from "./evaluation";
import { FakeWorker } from "./fakeWorker";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";
const CHESS960 = "bqnb1rkr/pp3ppp/3ppn2/2p5/5P2/P2P4/NPP1P1PP/BQ1BNRKR w HFhf - 2 9";

const info = (depth: number, cp: number, extra = "") =>
  `info depth ${depth} seldepth ${depth + 2} score cp ${cp}${extra} nodes ${depth * 99} pv e2e4`;

/** A client wired to a fake worker and a hand-cranked animation frame. */
const rig = (options: { fail?: boolean } = {}) => {
  const worker = new FakeWorker();
  const snapshots: EngineSnapshot[] = [];
  let queued: (() => void) | null = null;
  const client = createEngineClient({
    createWorker: () => {
      if (options.fail) throw new Error("no worker");
      return worker;
    },
    onSnapshot: (snapshot) => snapshots.push(snapshot),
    schedule: (run) => {
      queued = run;
      return () => {
        queued = null;
      };
    },
  });
  const frame = (): void => {
    const run = queued;
    queued = null;
    run?.();
  };
  return { worker, client, snapshots, frame };
};

describe("engine client protocol", () => {
  it("starts lazily, handshakes, then sends stop, position fen, go depth 15 in that order", () => {
    const { worker, client } = rig();
    expect(worker.sent).toEqual([]);
    client.analyse(START, false);
    expect(worker.sent).toEqual(["uci", "isready", "stop", `position fen ${START}`, "go depth 15"]);
    client.analyse(AFTER_E4, false);
    expect(worker.sent.slice(5)).toEqual(["stop", `position fen ${AFTER_E4}`, "go depth 15"]);
    expect(worker.searches).toHaveLength(2);
  });

  it("turns Chess960 on before the position and only when it changes", () => {
    const { worker, client } = rig();
    client.analyse(CHESS960, true);
    expect(worker.sent).toEqual([
      "uci",
      "isready",
      "setoption name UCI_Chess960 value true",
      "stop",
      `position fen ${CHESS960}`,
      "go depth 15",
    ]);
    client.analyse(CHESS960, true);
    expect(worker.sent.filter((line) => line.startsWith("setoption"))).toHaveLength(1);
  });

  it("reports White's score whoever is to move and ignores bound lines", () => {
    const { worker, client, snapshots, frame } = rig();
    client.analyse(AFTER_E4, false);
    worker.emit("uciok", "readyok", info(10, 35, " upperbound"));
    frame();
    expect(client.snapshot().score).toBeNull();
    worker.emit(info(12, 35));
    frame();
    // Black to move and +35 for Black means -35 for White.
    expect(snapshots.at(-1)?.score).toEqual({ kind: "cp", value: -35 });
    expect(snapshots.at(-1)?.depth).toBe(12);
    worker.emit("info depth 14 seldepth 18 score mate 3 nodes 5 pv d8h4");
    frame();
    expect(snapshots.at(-1)?.score).toEqual({ kind: "mate", value: -3 });
  });

  it("never lets output of a cancelled search move the score", () => {
    const { worker, client, snapshots, frame } = rig();
    client.analyse(START, false);
    worker.emit("uciok", "readyok", info(8, 20));
    frame();
    client.analyse(AFTER_E4, false);
    // The old search still flushes a deeper line and its bestmove before the new one starts.
    worker.emit(info(14, 900), "bestmove e2e4");
    frame();
    expect(snapshots.at(-1)?.score).toEqual({ kind: "cp", value: 20 });
    expect(snapshots.at(-1)?.pending).toBe(true);
    worker.emit(info(9, 40));
    frame();
    expect(snapshots.at(-1)?.score).toEqual({ kind: "cp", value: -40 });
    expect(snapshots.at(-1)?.pending).toBe(false);
    expect(snapshots.at(-1)?.fen).toBe(AFTER_E4);
  });

  it("marks the search done on bestmove and coalesces output to one update per frame", () => {
    const { worker, client, snapshots, frame } = rig();
    client.analyse(START, false);
    frame();
    const before = snapshots.length;
    worker.emit("uciok", "readyok", info(1, 10), info(2, 12), info(3, 14), "bestmove e2e4");
    expect(snapshots).toHaveLength(before);
    frame();
    expect(snapshots).toHaveLength(before + 1);
    expect(snapshots.at(-1)).toMatchObject({
      status: "ready",
      depth: 3,
      done: true,
      score: { kind: "cp", value: 14 },
    });
  });

  it("stop sends one stop and drops the rest of that search", () => {
    const { worker, client, snapshots, frame } = rig();
    client.analyse(START, false);
    worker.emit(info(5, 10));
    frame();
    client.stop();
    expect(worker.sent.at(-1)).toBe("stop");
    worker.emit(info(9, 700), "bestmove e2e4");
    frame();
    expect(snapshots.at(-1)?.score).toEqual({ kind: "cp", value: 10 });
  });

  it("goes unavailable when the worker errors, and never throws", () => {
    const { worker, client, snapshots } = rig();
    client.analyse(START, false);
    worker.onerror?.(new Event("error"));
    expect(snapshots.at(-1)?.status).toBe("unavailable");
    expect(worker.terminated).toBe(true);
    const sent = worker.sent.length;
    expect(() => client.analyse(AFTER_E4, false)).not.toThrow();
    expect(() => client.stop()).not.toThrow();
    expect(worker.sent).toHaveLength(sent);
  });

  it("goes unavailable when the worker cannot be created", () => {
    const { client, snapshots } = rig({ fail: true });
    expect(() => client.analyse(START, false)).not.toThrow();
    expect(snapshots.at(-1)?.status).toBe("unavailable");
  });

  it("goes unavailable when the worker never answers the handshake", () => {
    vi.useFakeTimers();
    try {
      const { client, snapshots } = rig();
      client.analyse(START, false);
      vi.advanceTimersByTime(11_000);
      expect(snapshots.at(-1)?.status).toBe("unavailable");
    } finally {
      vi.useRealTimers();
    }
  });

  it("terminates on dispose and ignores later output", () => {
    const { worker, client, snapshots, frame } = rig();
    client.analyse(START, false);
    client.dispose();
    expect(worker.terminated).toBe(true);
    const count = snapshots.length;
    worker.emit(info(9, 100));
    frame();
    expect(snapshots).toHaveLength(count);
  });
});

describe("evaluation display", () => {
  const snapshot = (score: EngineSnapshot["score"], depth = 15): EngineSnapshot => ({
    status: "ready",
    fen: START,
    score,
    depth,
    pending: false,
    done: false,
  });

  it("uses the win-percentage sigmoid and the +1.4 / -0.8 / M3 labels", () => {
    const up = liveDisplay(snapshot({ kind: "cp", value: 140 }));
    expect(up.label).toBe("+1.4");
    expect(up.percent).toBeCloseTo(100 / (1 + Math.exp(-0.00368208 * 140)), 6);
    expect(up.valueText).toBe("White +1.4");
    const down = liveDisplay(snapshot({ kind: "cp", value: -80 }));
    expect(down.label).toBe("-0.8");
    expect(down.percent).toBeLessThan(50);
    expect(down.valueText).toBe("Black +0.8");
    const mate = liveDisplay(snapshot({ kind: "mate", value: 3 }));
    expect(mate).toMatchObject({ label: "M3", percent: 100, valueText: "White mates in 3" });
    expect(liveDisplay(snapshot({ kind: "mate", value: -2 }))).toMatchObject({
      label: "-M2",
      percent: 0,
    });
    expect(scoreText({ kind: "cp", value: 4 })).toBe("Even position");
  });

  it("shows results as 100, 0 and 50", () => {
    expect(resultDisplay("1-0")).toMatchObject({ percent: 100, label: "1-0" });
    expect(resultDisplay("0-1")).toMatchObject({ percent: 0, label: "0-1" });
    expect(resultDisplay("1/2-1/2")).toMatchObject({ percent: 50, label: "½-½" });
  });

  it("shows a quiet unavailable label", () => {
    const display = liveDisplay({ ...snapshot(null), status: "unavailable" });
    expect(display).toMatchObject({ kind: "unavailable", label: "Engine unavailable" });
  });
});
