import { buildHandicapFen, chess960Fen } from "@web-games/chess-core";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FakeWorker } from "../../src/engine/fakeWorker";
import { setEngineWorkerFactory } from "../../src/engine/worker";
import { pieceAt, tapMove } from "../helpers/board";
import { flush, type Mounted, removeAnimate } from "../helpers/env";
import { openPass } from "./kit";

let mounted: Mounted | null = null;
let workers: FakeWorker[] = [];

beforeEach(() => {
  workers = [];
  setEngineWorkerFactory(() => {
    const worker = new FakeWorker();
    workers.push(worker);
    return worker;
  });
  vi.stubGlobal("requestAnimationFrame", (run: () => void) => {
    const state = { cancelled: false };
    queueMicrotask(() => {
      if (!state.cancelled) run();
    });
    return state;
  });
  vi.stubGlobal("cancelAnimationFrame", (state: { cancelled: boolean }) => {
    state.cancelled = true;
  });
});
afterEach(() => {
  mounted?.unmount();
  mounted = null;
  removeAnimate();
  setEngineWorkerFactory(null);
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});

const SPREAD = "4k3/8/8/8/8/8/8/1RK2R2 w FB - 0 1";
const withEvalBar = (
  base: Parameters<NonNullable<Parameters<typeof openPass>[0]>["save"] & {}>[0],
) => ({
  ...base,
  settings: { ...base.settings, showEvalBar: true, flipBoard: false },
});

describe("evaluation bar in a Pass and Play Chess960 game", () => {
  it("turns UCI_Chess960 on before the start position and sends the castled position too", async () => {
    const fen = chess960Fen(100);
    const opened = await openPass({
      pass: { startFen: fen, startMode: "chess960" },
      save: withEvalBar,
    });
    mounted = opened.mounted;
    await flush();
    const worker = workers[0] as FakeWorker;
    expect(worker.sent).toEqual([
      "uci",
      "isready",
      "setoption name UCI_Chess960 value true",
      "stop",
      `position fen ${fen}`,
      "go depth 15",
    ]);
    await act(() => worker.emit("uciok", "readyok"));
  });

  it("follows a Chess960 castle with the position after it", async () => {
    const opened = await openPass({
      pass: { startFen: SPREAD, startMode: "chess960" },
      save: withEvalBar,
    });
    mounted = opened.mounted;
    await flush();
    const worker = workers[0] as FakeWorker;
    await tapMove(opened.root, "c1", "f1");
    await flush();
    const position = opened.test.env.services.state.save.get().game;
    expect(position?.moves).toEqual(["O-O"]);
    const sent = worker.sent.filter((line) => line.startsWith("position fen"));
    expect(sent).toHaveLength(2);
    expect(sent[1]).toBe("position fen 4k3/8/8/8/8/8/8/1R3RK1 b - - 1 1");
    expect(worker.sent.filter((line) => line.startsWith("setoption"))).toHaveLength(1);
  });

  it("does not turn UCI_Chess960 on for a Balance Game", async () => {
    const fen = buildHandicapFen([3]);
    const opened = await openPass({
      pass: { startFen: fen, startMode: "handicap" },
      save: withEvalBar,
    });
    mounted = opened.mounted;
    await flush();
    const worker = workers[0] as FakeWorker;
    expect(worker.sent.some((line) => line.startsWith("setoption"))).toBe(false);
    expect(worker.sent).toContain(`position fen ${fen}`);
  });
});

describe("castling animation", () => {
  it("slides both the king and the rook when they swap places", async () => {
    const opened = await openPass({
      pass: { startFen: "4k3/8/8/8/8/8/8/5KR1 w G - 0 1", startMode: "chess960" },
      save: (base) => ({ ...base, settings: { ...base.settings, flipBoard: false } }),
    });
    mounted = opened.mounted;
    opened.test.animate.mockClear();
    await tapMove(opened.root, "f1", "g1");
    await flush(8);
    const squares = opened.test.animate.mock.contexts
      .map((el) =>
        (el as Element).closest("[data-piece-square]")?.getAttribute("data-piece-square"),
      )
      .filter((square) => square !== undefined && square !== null);
    expect([...new Set(squares)].sort()).toEqual(["f1", "g1"]);
    expect(pieceAt(opened.root, "g1")).toBe("wk");
    expect(pieceAt(opened.root, "f1")).toBe("wr");
    expect(opened.root.querySelector("[data-ghost-square]")).toBeNull();
  });

  it("slides only the rook when the king stays on its square", async () => {
    const opened = await openPass({
      pass: { startFen: SPREAD, startMode: "chess960" },
      save: (base) => ({ ...base, settings: { ...base.settings, flipBoard: false } }),
    });
    mounted = opened.mounted;
    opened.test.animate.mockClear();
    await tapMove(opened.root, "c1", "b1");
    await flush(8);
    const squares = opened.test.animate.mock.contexts.map((el) =>
      (el as Element).closest("[data-piece-square]")?.getAttribute("data-piece-square"),
    );
    expect(squares).toEqual(["d1"]);
  });
});
