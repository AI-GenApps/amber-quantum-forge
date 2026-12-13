import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chess960Fen } from "@web-games/chess-core";
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { EvalBar } from "../src/board/EvalBar";
import { liveDisplay } from "../src/engine/evaluation";
import { FakeWorker } from "../src/engine/fakeWorker";
import { setEngineWorkerFactory } from "../src/engine/worker";
import { tapMove } from "./helpers/board";
import { click, createTestEnv, flush, type Mounted, mountApp, removeAnimate } from "./helpers/env";
import { gameFrom, resumeRoute, withGame } from "./helpers/games";
import { saveOf } from "./helpers/play";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const AFTER_E4 = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1";

const info = (depth: number, cp: number, extra = "") =>
  `info depth ${depth} seldepth ${depth + 2} score cp ${cp}${extra} nodes ${depth * 99} pv e2e4`;

describe("EvalBar component", () => {
  let host: HTMLElement;
  beforeEach(() => {
    host = document.createElement("div");
    document.body.appendChild(host);
  });
  afterEach(() => {
    render(null, host);
    host.remove();
  });

  const draw = async (cp: number, flipped: boolean) => {
    const display = liveDisplay({
      status: "ready",
      fen: START,
      score: { kind: "cp", value: cp },
      depth: 15,
      pending: false,
      done: true,
    });
    await act(() => render(<EvalBar display={display} flipped={flipped} />, host));
    const bar = host.querySelector<HTMLElement>('[role="meter"]');
    if (bar === null) throw new Error("meter missing");
    return bar;
  };

  it("is a meter with the win percentage, a spoken value and the visible label", async () => {
    const bar = await draw(140, false);
    const expected = 100 / (1 + Math.exp(-0.00368208 * 140));
    expect(Number(bar.getAttribute("aria-valuenow"))).toBeCloseTo(expected, 1);
    expect(bar.getAttribute("aria-valuemin")).toBe("0");
    expect(bar.getAttribute("aria-valuemax")).toBe("100");
    expect(bar.getAttribute("aria-valuetext")).toBe("White +1.4");
    expect(bar.getAttribute("aria-label")).toBe("Evaluation bar");
    expect(bar.querySelector("[data-eval-score]")?.textContent).toBe("+1.4");
    expect(bar.querySelector("[data-eval-depth]")?.textContent).toBe("d15");
    const fill = bar.querySelector<HTMLElement>(".ch-eval-white");
    expect(fill?.style.height).toBe(`${Math.round(expected * 10) / 10}%`);
    expect(bar.dataset.lead).toBe("white");
    expect(bar.dataset.flipped).toBe("false");
  });

  it("follows the leading side and flips with the board orientation", async () => {
    const bar = await draw(-300, true);
    expect(bar.dataset.lead).toBe("black");
    expect(bar.dataset.flipped).toBe("true");
    expect(bar.getAttribute("aria-valuetext")).toBe("Black +3.0");
    expect(bar.querySelector("[data-eval-score]")?.textContent).toBe("-3.0");
  });

  it("transitions the height over about 300 ms and honours reduced motion", async () => {
    const { evalBarCss } = await import("../src/theme/styles-evalbar");
    expect(evalBarCss).toMatch(/\.ch-eval-white \{[^}]*transition: height 300ms ease-out/);
    expect(evalBarCss).toMatch(/prefers-reduced-motion: reduce\) \{[^}]*transition: none/);
    expect(evalBarCss).toMatch(/data-reduced-motion="true"\][^}]*transition: none/);
  });
});

describe("evaluation bar in the game screen", () => {
  let mounted: Mounted | null = null;
  let workers: FakeWorker[] = [];

  beforeEach(() => {
    workers = [];
    setEngineWorkerFactory(() => {
      const worker = new FakeWorker();
      workers.push(worker);
      return worker;
    });
    // One frame per microtask so flush() reaches the coalesced update.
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

  const open = async (showEvalBar: boolean, game = gameFrom(START)) => {
    const test = await createTestEnv({
      save: (base) => ({
        ...withGame(game)(base),
        settings: { ...base.settings, showEvalBar },
      }),
      route: resumeRoute(game),
    });
    mounted = await mountApp(test.env);
    await flush();
    return mounted.container;
  };
  const meter = (root: ParentNode) => root.querySelector<HTMLElement>('[role="meter"]');

  it("shows nothing and starts no worker while the setting is off", async () => {
    const root = await open(false);
    expect(meter(root)).toBeNull();
    expect(workers).toHaveLength(0);
  });

  it("sends the position on start and after each move, and moves the bar with the score", async () => {
    const root = await open(true);
    expect(workers).toHaveLength(1);
    const worker = workers[0] as FakeWorker;
    expect(worker.sent).toEqual(["uci", "isready", "stop", `position fen ${START}`, "go depth 15"]);
    expect(root.querySelector(".ch-board-row [role='meter']")).not.toBeNull();
    expect(meter(root)?.getAttribute("aria-valuetext")).not.toContain("White +");

    await act(() => worker.emit("uciok", "readyok", info(15, 140)));
    await flush();
    expect(meter(root)?.getAttribute("aria-valuetext")).toBe("White +1.4");
    expect(root.querySelector("[data-eval-score]")?.textContent).toBe("+1.4");

    await tapMove(root, "e2", "e4");
    await flush();
    expect(worker.sent.slice(5)).toEqual(["stop", `position fen ${AFTER_E4}`, "go depth 15"]);
    // A late line of the cancelled search must not move the bar.
    await act(() => worker.emit(info(15, -900)));
    await flush();
    expect(meter(root)?.getAttribute("aria-valuetext")).toBe("White +1.4");
    await act(() => worker.emit("bestmove e2e4", info(15, 90)));
    await flush();
    expect(meter(root)?.getAttribute("aria-valuetext")).toBe("Black +0.9");
  });

  it("turns Chess960 on before the first position of a Chess960 game", async () => {
    const fen = chess960Fen(100);
    await open(true, gameFrom(fen));
    const worker = workers[0] as FakeWorker;
    expect(worker.sent).toEqual([
      "uci",
      "isready",
      "setoption name UCI_Chess960 value true",
      "stop",
      `position fen ${fen}`,
      "go depth 15",
    ]);
  });

  it("flips with the board orientation in pass and play", async () => {
    const game = gameFrom(START);
    const root = await open(true, game);
    expect(meter(root)?.dataset.flipped).toBe("false");
    await click(root.querySelector('[data-tool="flip"]'));
    expect(meter(root)?.dataset.flipped).toBe("true");
  });

  it("shows the result on a finished game and needs no search", async () => {
    const game = gameFrom(START, { moves: ["f3", "e5", "g4", "Qh4#"] });
    const root = await open(true, game);
    expect(meter(root)?.getAttribute("aria-valuenow")).toBe("0");
    expect(root.querySelector("[data-eval-score]")?.textContent).toBe("0-1");
  });

  it("terminates the worker when the screen unmounts", async () => {
    await open(true);
    const worker = workers[0] as FakeWorker;
    expect(worker.terminated).toBe(false);
    await act(() => mounted?.unmount());
    mounted = null;
    expect(worker.terminated).toBe(true);
  });

  it("keeps the game playable when the engine fails", async () => {
    const root = await open(true);
    const worker = workers[0] as FakeWorker;
    await act(() => worker.onerror?.(new Event("error")));
    await flush();
    expect(meter(root)?.getAttribute("aria-valuetext")).toBe("Engine unavailable");
    expect(worker.terminated).toBe(true);
    await tapMove(root, "e2", "e4");
    await flush();
    expect(root.querySelector('.ch-moves--offline [data-ply="0"]')?.textContent).toBe("e4");
  });
});

describe("evaluation bar setting and online play", () => {
  let mounted: Mounted | null = null;
  afterEach(() => {
    mounted?.unmount();
    mounted = null;
    removeAnimate();
    document.body.replaceChildren();
  });

  it("adds a Show evaluation bar toggle to Settings, off by default", async () => {
    const test = await createTestEnv({
      route: { name: "settingsSection", params: { section: "board" } },
      save: (base) => ({ ...base, onboardingDone: true }),
    });
    mounted = await mountApp(test.env);
    await flush();
    const row = Array.from(mounted.container.querySelectorAll<HTMLElement>('[role="switch"]')).find(
      (el) => (el.textContent ?? "").includes("Show evaluation bar"),
    );
    expect(row?.getAttribute("aria-checked")).toBe("false");
    expect(saveOf(test).settings.showEvalBar).toBe(false);
    await click(row ?? null);
    expect(saveOf(test).settings.showEvalBar).toBe(true);
  });

  it("is never wired into the online game screens", () => {
    const root = join(import.meta.dirname, "../src/online");
    const files = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((file) =>
      /\.(ts|tsx)$/.test(file),
    );
    expect(files.length).toBeGreaterThan(10);
    for (const file of files) {
      const code = readFileSync(join(root, file), "utf8");
      expect(code, file).not.toMatch(/EvalBar|useEvaluation|engineClient|chess-engine/);
    }
  });
});
