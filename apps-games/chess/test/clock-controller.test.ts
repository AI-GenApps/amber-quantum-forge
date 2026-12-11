import { type Color, timeControl, toSan, WHITE } from "@web-games/chess-core";
import { createMemoryAdapter } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { createAiRunner } from "../src/game/ai-runner";
import { createGameController } from "../src/game/controller";
import type { GameController, GameSetup } from "../src/game/view-types";
import type { GameInProgress } from "../src/save/types";
import { createServices } from "../src/services";
import { pausedClock, savedClockGame } from "./helpers/clock";
import { gameFrom } from "./helpers/games";

const NOW = new Date(2026, 11, 10, 12, 0, 0);

interface Rig {
  readonly controller: GameController;
  readonly services: Awaited<ReturnType<typeof boot>>;
  clock: { now: number };
  tick(): void;
  gate: { release(): void };
}

const boot = async () => {
  const services = createServices({ adapter: createMemoryAdapter(), clock: () => NOW, delayMs: 0 });
  await services.start();
  return services;
};

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

const rig = async (
  setup: Partial<GameSetup>,
  resume: GameInProgress | null = null,
): Promise<Rig> => {
  const services = await boot();
  const time = { now: 1_000_000 };
  let ticker: () => void = () => undefined;
  let release: () => void = () => undefined;
  const waitOnAi = new Promise<void>((resolve) => {
    release = resolve;
  });
  const full: GameSetup = {
    mode: "pass",
    opponent: null,
    playerColor: WHITE as Color,
    seed: 5,
    startedOn: "2026-12-10",
    time: timeControl(3, 2),
    faceToFace: false,
    ...setup,
  };
  const controller = createGameController(
    {
      state: services.state,
      runner: createAiRunner({ aiDelayMs: () => 0, wait: () => waitOnAi }),
      announce: () => undefined,
      emit: () => undefined,
      now: () => time.now,
      every: (run) => {
        ticker = run;
        return () => {
          ticker = () => undefined;
        };
      },
    },
    full,
    resume,
  );
  return {
    controller,
    services,
    clock: time,
    tick: () => ticker(),
    gate: { release },
  };
};

const play = (controller: GameController, san: string): boolean => {
  const view = controller.view.get();
  const move = view.legal.find((candidate) => toSan(view.position, candidate) === san);
  if (move === undefined) throw new Error(`${san} is not legal`);
  return controller.play(move);
};

describe("controller clocks", () => {
  it("starts the clock at start and presses it on each move", async () => {
    const r = await rig({});
    expect(r.controller.view.get().clock?.since).toBeNull();
    await r.controller.start();
    expect(r.controller.view.get().clock?.since).toBe(1_000_000);
    r.clock.now += 5000;
    expect(play(r.controller, "e4")).toBe(true);
    const clock = r.controller.view.get().clock;
    expect(clock?.remaining).toEqual([177_000, 180_000]);
    expect(clock?.turn).toBe(1);
  });

  it("flags the side to move when the tick sees no time left", async () => {
    const r = await rig({ time: timeControl(1, 0) });
    await r.controller.start();
    r.clock.now += 59_000;
    r.tick();
    expect(r.controller.view.get().finished).toBeNull();
    r.clock.now += 1000;
    r.tick();
    const finished = r.controller.view.get().finished;
    expect(finished).toMatchObject({ token: "0-1", reason: "timeout" });
    expect(finished?.timeControl).toEqual(timeControl(1, 0));
    expect(r.services.state.save.get().game).toBeNull();
    expect(r.controller.view.get().interactive).toBe(false);
  });

  it("rejects a move made after the time is gone and flags instead", async () => {
    const r = await rig({ time: timeControl(1, 0) });
    await r.controller.start();
    r.clock.now += 61_000;
    expect(play(r.controller, "e4")).toBe(false);
    expect(r.controller.view.get().finished?.reason).toBe("timeout");
    expect(r.controller.view.get().sans).toEqual([]);
  });

  it("scores a flag against a bare king as a draw", async () => {
    const game = savedClockGame(
      "4k3/8/8/8/8/8/8/R3K3 w - - 0 1",
      pausedClock(timeControl(1, 0), 59_000),
    );
    const r = await rig({ time: null }, game);
    await r.controller.start();
    r.controller.resume();
    r.clock.now += 2000;
    r.tick();
    expect(r.controller.view.get().finished).toMatchObject({
      token: "1/2-1/2",
      reason: "timeout-draw",
    });
  });

  it("keeps the clock stopped while paused and plays no moves", async () => {
    const r = await rig({});
    await r.controller.start();
    const e4 = r.controller.view.get().legal.find((move) => move.from === 12 && move.to === 28);
    if (e4 === undefined) throw new Error("e4 missing");
    r.clock.now += 4000;
    r.controller.pause();
    expect(r.controller.view.get()).toMatchObject({ paused: true, interactive: false, legal: [] });
    r.clock.now += 100_000;
    r.tick();
    expect(r.controller.view.get().finished).toBeNull();
    expect(r.controller.play(e4)).toBe(false);
    r.controller.resume();
    expect(r.controller.view.get().paused).toBe(false);
    expect(r.controller.view.get().clock?.remaining[0]).toBe(176_000);
    expect(play(r.controller, "e4")).toBe(true);
  });

  it("stores a paused snapshot with each checkpoint", async () => {
    const r = await rig({ faceToFace: true });
    await r.controller.start();
    r.clock.now += 3000;
    r.controller.checkpoint();
    const saved = r.services.state.save.get().game;
    expect(saved?.clock).toMatchObject({ remaining: [177_000, 180_000], turn: 0, since: null });
    expect(saved?.faceToFace).toBe(true);
    expect(r.controller.view.get().clock?.since).not.toBeNull();
  });

  it("starts a resumed timed game paused and continues from the saved time", async () => {
    const game = savedClockGame(START, pausedClock(timeControl(3, 2), 20_000), []);
    const r = await rig({ time: timeControl(3, 2) }, game);
    await r.controller.start();
    expect(r.controller.view.get().paused).toBe(true);
    r.clock.now += 50_000;
    r.controller.resume();
    r.clock.now += 1000;
    expect(r.controller.view.get().clock?.remaining[0]).toBe(160_000);
  });

  it("starts a resumed game without a clock unpaused", async () => {
    const r = await rig({ time: null }, gameFrom(START));
    await r.controller.start();
    expect(r.controller.view.get()).toMatchObject({
      paused: false,
      clock: null,
      interactive: true,
    });
  });

  it("moves the clock back with undo", async () => {
    const r = await rig({});
    await r.controller.start();
    play(r.controller, "e4");
    r.clock.now += 2000;
    expect(r.controller.undo()).toBe(true);
    const clock = r.controller.view.get().clock;
    expect(clock?.turn).toBe(0);
    expect(clock?.remaining[1]).toBe(178_000);
  });

  it("runs a vs AI clock while the engine thinks and holds the AI move while paused", async () => {
    const r = await rig({ mode: "ai", opponent: "pip", time: timeControl(3, 0) });
    await r.controller.start();
    expect(play(r.controller, "e4")).toBe(true);
    expect(r.controller.view.get().thinking).toBe(true);
    r.clock.now += 3000;
    r.controller.pause();
    r.gate.release();
    await new Promise((resolve) => setTimeout(resolve, 20));
    const view = r.controller.view.get();
    expect(view.sans).toHaveLength(2);
    expect(view.clock?.remaining[1]).toBe(177_000);
    expect(view.paused).toBe(true);
    expect(view.interactive).toBe(false);
  });
});
