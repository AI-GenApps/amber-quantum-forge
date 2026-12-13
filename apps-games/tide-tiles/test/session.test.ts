import {
  applyMove,
  core,
  dailySeed,
  decodeMoves,
  legalMoves,
  MAX_DAILY_ENTRIES,
  newGame,
  resumeRun,
} from "@web-games/tide-tiles-core";
import { describe, expect, it } from "vitest";
import { UNDO_LIMIT } from "../src/save/meta";
import { createTestEnv, playToEnd, START, TODAY_ISO } from "./helpers/env";

const swipeFirst = (session: ReturnType<typeof createTestEnv>["session"]): void => {
  const view = session.view.get();
  const move = legalMoves(view?.state ?? newGame(1))[0];
  if (move === undefined) throw new Error("no legal move");
  expect(session.swipe(move)).toBe(true);
};

describe("classic run", () => {
  it("starts from the seed the app picked and mirrors the core", async () => {
    const test = createTestEnv({ seed: 99 });
    await test.services.start();
    expect(test.session.open("classic", false)).toBe("ok");
    expect(test.session.view.get()?.state).toEqual(newGame(99));
  });

  it("applies swipes like the core and ignores illegal ones", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("classic", false);
    const start = test.session.view.get()?.state ?? newGame(0);
    const illegal = ([0, 1, 2, 3] as const).find((m) => !legalMoves(start).includes(m));
    if (illegal !== undefined) {
      expect(test.session.swipe(illegal)).toBe(false);
      expect(test.events.at(-1)).toBe("illegal");
      expect(test.session.view.get()?.state.swipes).toBe(0);
    }
    const legal = legalMoves(start)[0];
    if (legal === undefined) throw new Error("no move");
    test.session.swipe(legal);
    expect(test.session.view.get()?.state).toEqual(applyMove(start, legal).state);
  });

  it("saves the run after every swipe and resumes it after a reload", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("classic", false);
    for (let i = 0; i < 5; i += 1) swipeFirst(test.session);
    const before = test.session.view.get();
    await test.services.flush();

    const reload = createTestEnv({ adapter: test.adapter, seed: 1 });
    await reload.services.start();
    const saved = reload.services.save.get().run;
    expect(saved?.seed).toBe(4242);
    expect(saved === null ? null : resumeRun(saved)).toEqual(before?.state);
    expect(reload.session.open("classic", true)).toBe("ok");
    const after = reload.session.view.get();
    expect(after?.state).toEqual(before?.state);
    expect(after?.undosLeft).toBe(UNDO_LIMIT);
    expect(after?.canUndo).toBe(true);
  });

  it("starts a fresh run when told not to resume, and counts the old one as played", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("classic", false);
    for (let i = 0; i < 4; i += 1) swipeFirst(test.session);
    const swipes = test.session.view.get()?.state.swipes ?? 0;
    expect(test.services.save.get().gamesPlayed).toBe(0);
    test.session.open("classic", false);
    const save = test.services.save.get();
    expect(save.gamesPlayed).toBe(1);
    expect(save.totalSwipes).toBe(swipes);
    expect(test.session.view.get()?.state.swipes).toBe(0);
  });

  it("books the score, best tier and stats at game over and clears the saved run", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("classic", false);
    const swipes = playToEnd(test.session);
    const view = test.session.view.get();
    expect(view?.over).toBe(true);
    expect(view?.result?.score).toBe(view?.state.score);
    const save = test.services.save.get();
    expect(save.run).toBeNull();
    expect(save.gamesPlayed).toBe(1);
    expect(save.bestScore).toBe(view?.state.score);
    expect(save.bestTier).toBe(view?.state.top);
    expect(save.totalSwipes).toBe(swipes);
    expect(test.events.at(-1)).toBe("gameOver");
    expect(core.validateSave(save).ok).toBe(true);
  });

  it("reloading after game over starts a new run instead of resurrecting the old", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("classic", false);
    playToEnd(test.session);
    await test.services.flush();
    const reload = createTestEnv({ adapter: test.adapter, seed: 7 });
    await reload.services.start();
    expect(reload.services.save.get().run).toBeNull();
    reload.session.open("classic", true);
    expect(reload.session.view.get()?.state).toEqual(newGame(7));
  });
});

describe("undo", () => {
  it("takes back one swipe, restores the exact state and drops it from the saved moves", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("classic", false);
    swipeFirst(test.session);
    const afterOne = test.session.view.get()?.state;
    swipeFirst(test.session);
    expect(test.session.undo()).toBe(true);
    const view = test.session.view.get();
    expect(view?.state).toEqual(afterOne);
    expect(view?.undosLeft).toBe(UNDO_LIMIT - 1);
    const run = test.services.save.get().run;
    const moves = run ? decodeMoves(run.moves) : null;
    expect(moves?.ok && moves.moves.length).toBe(1);
  });

  it("is limited to three undos per run and never on an empty history", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("classic", false);
    expect(test.session.undo()).toBe(false);
    for (let i = 0; i < 6; i += 1) swipeFirst(test.session);
    for (let i = 0; i < UNDO_LIMIT; i += 1) expect(test.session.undo()).toBe(true);
    expect(test.session.view.get()?.canUndo).toBe(false);
    expect(test.session.undo()).toBe(false);
    expect(test.session.view.get()?.state.swipes).toBe(3);
  });

  it("keeps the number of undos left across a reload", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("classic", false);
    for (let i = 0; i < 4; i += 1) swipeFirst(test.session);
    test.session.undo();
    await test.services.flush();
    const reload = createTestEnv({ adapter: test.adapter });
    await reload.services.start();
    reload.session.open("classic", true);
    expect(reload.session.view.get()?.undosLeft).toBe(UNDO_LIMIT - 1);
  });
});

describe("daily board", () => {
  it("is seeded by the core's dailySeed for today's UTC date", async () => {
    const test = createTestEnv();
    await test.services.start();
    expect(test.services.today()).toBe(TODAY_ISO);
    expect(test.session.open("daily", true)).toBe("ok");
    const view = test.session.view.get();
    expect(view?.mode).toBe("daily");
    expect(view?.date).toBe(TODAY_ISO);
    expect(view?.state).toEqual(newGame(dailySeed(TODAY_ISO)));
    expect(view?.canUndo).toBe(false);
    expect(view?.undosLeft).toBe(0);
    expect(test.session.undo()).toBe(false);
  });

  it("resumes an unfinished daily run and keeps its seed after a reload", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("daily", true);
    for (let i = 0; i < 4; i += 1) swipeFirst(test.session);
    const state = test.session.view.get()?.state;
    await test.services.flush();
    const reload = createTestEnv({ adapter: test.adapter });
    await reload.services.start();
    expect(reload.session.open("daily", true)).toBe("ok");
    expect(reload.session.view.get()?.state).toEqual(state);
  });

  it("allows one attempt per day: a banked day cannot be opened again", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("daily", true);
    playToEnd(test.session);
    const score = test.session.view.get()?.state.score;
    expect(test.services.save.get().daily[TODAY_ISO]).toBe(score);
    expect(test.services.meta.get().dailyRun?.finished).toBe(true);
    expect(test.session.open("daily", true)).toBe("done");
    expect(test.session.open("daily", false)).toBe("done");
    // The banked score is not overwritten by a second try.
    expect(test.services.save.get().daily[TODAY_ISO]).toBe(score);
  });

  it("opens a new board the next UTC day and drops a stale unfinished run", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("daily", true);
    swipeFirst(test.session);
    await test.services.flush();
    const tomorrow = new Date(START.getTime() + 24 * 3_600_000);
    const next = createTestEnv({ adapter: test.adapter, now: tomorrow });
    await next.services.start();
    expect(next.session.open("daily", true)).toBe("ok");
    expect(next.session.view.get()?.date).toBe("2026-12-14");
    expect(next.session.view.get()?.state).toEqual(newGame(dailySeed("2026-12-14")));
  });

  it("keeps only the 60 most recent daily results", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.services.save.update((s) => ({
      ...s,
      daily: Object.fromEntries(
        Array.from({ length: MAX_DAILY_ENTRIES }, (_, i) => [
          `2026-0${1 + Math.floor(i / 30)}-${String((i % 30) + 1).padStart(2, "0")}`,
          10,
        ]),
      ),
    }));
    test.session.open("daily", true);
    playToEnd(test.session);
    const days = Object.keys(test.services.save.get().daily);
    expect(days).toHaveLength(MAX_DAILY_ENTRIES);
    expect(days).toContain(TODAY_ISO);
  });
});

describe("animation model", () => {
  it("keeps ghosts until the slide is done, then removes them", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("classic", false);
    let merged = false;
    for (let i = 0; i < 40 && !merged; i += 1) {
      const view = test.session.view.get();
      const move = legalMoves(view?.state ?? newGame(1))[0];
      if (move === undefined) break;
      test.session.swipe(move);
      const now = test.session.view.get();
      if (now?.tiles.some((tile) => tile.ghost)) {
        merged = true;
        expect(now.tiles.filter((tile) => tile.fx === "merged").length).toBeGreaterThan(0);
        expect(now.bursts.length).toBeGreaterThan(0);
        test.timers.advance(1000);
        const settled = test.session.view.get();
        expect(settled?.tiles.some((tile) => tile.ghost)).toBe(false);
        expect(settled?.bursts).toHaveLength(0);
      } else {
        test.timers.advance(1000);
      }
    }
    expect(merged).toBe(true);
  });

  it("skips ghosts and bursts when motion is reduced", async () => {
    const test = createTestEnv();
    await test.services.start();
    await test.services.settings.set({ reducedMotion: true });
    test.session.open("classic", false);
    for (let i = 0; i < 40; i += 1) {
      const view = test.session.view.get();
      const move = legalMoves(view?.state ?? newGame(1))[0];
      if (move === undefined) break;
      test.session.swipe(move);
      const now = test.session.view.get();
      expect(now?.tiles.some((tile) => tile.ghost)).toBe(false);
      expect(now?.bursts).toHaveLength(0);
    }
    expect(test.timers.pending()).toBe(0);
  });

  it("feeds haptics and sound on merges, tide changes and game over", async () => {
    const test = createTestEnv();
    await test.services.start();
    test.session.open("classic", false);
    playToEnd(test.session);
    expect(test.events).toContain("merge");
    expect(test.events).toContain("tideRise");
    expect(test.events.at(-1)).toBe("gameOver");
    expect(test.buzzes).toContain("impact:light");
    expect(test.buzzes.at(-1)).toBe("notify:error");
  });
});
