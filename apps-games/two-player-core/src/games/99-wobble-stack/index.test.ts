import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import {
  createStackBot,
  core as critterStackCore,
  hullAt,
  PIECE_CAP,
  STACK_LEVELS,
  type StackState,
} from "../19-critter-stack";
import {
  cubTower,
  freshState,
  input,
  makeRng,
  step,
  stepUntil,
} from "../19-critter-stack/test-helpers";
import {
  core,
  meta,
  wobbleStackConfig,
  core as wobbleStackCore,
  meta as wobbleStackMeta,
} from "./index";

/** Fifty matches are quick alone but slow on a loaded machine, so the limit is generous. */
const SIM_TIMEOUT = 300_000;

describe("99 Wobble Stack", () => {
  it("describes itself as the stack family with a blob skin", () => {
    expect(wobbleStackCore.id).toBe(`${wobbleStackMeta.id}-${wobbleStackMeta.slug}`);
    expect(wobbleStackMeta).toMatchObject({ arch: "RP", minTouchPoints: 1, hasBot: true });
    expect(wobbleStackMeta.name).toBe("Wobble Stack");
    expect(wobbleStackConfig.skin).toBe("blobs");
    expect(core).toBe(wobbleStackCore);
    expect(meta).toBe(wobbleStackMeta);
    expect(wobbleStackCore.kind).toBe("realtime");
    expect(wobbleStackCore.match).toEqual(critterStackCore.match);
    expect(wobbleStackCore.bot).toBeDefined();
  });

  it("uses a different seed salt, so the same seed deals a different order than game 19", () => {
    expect(wobbleStackConfig.seedSalt).not.toBe(0x19c0ffee);
    const blobs = freshState(9, "p1", wobbleStackCore);
    const critters = freshState(9, "p1", critterStackCore);
    const order = (s: StackState) =>
      Array.from({ length: 24 }, (_, i) => hullAt(s.sequence, i)).join();
    expect(order(blobs)).not.toBe(order(critters));
    expect(JSON.stringify(freshState(9, "p1", wobbleStackCore))).toBe(JSON.stringify(blobs));
  });

  it("has the same physics numbers and rules as Critter Stack", () => {
    let blobs = freshState(4, "p1", wobbleStackCore);
    blobs = input(blobs, "p1", { type: "drop" }, wobbleStackCore);
    blobs = stepUntil(blobs, (s) => s.phase !== "settle");
    expect(blobs.active).toBe("p2");
    expect(blobs.pieces).toHaveLength(1);
    expect(wobbleStackCore.isLegal(blobs, "p1", { type: "drop" })).toBe(false);
    expect(() => input(blobs, "p1", { type: "drop" }, wobbleStackCore)).toThrow(/refuse/);
    const edge = input(
      freshState(4, "p1", wobbleStackCore),
      "p1",
      { type: "slide", x: 20 },
      wobbleStackCore,
    );
    const fallen = stepUntil(
      input(step(edge, 60, wobbleStackCore), "p1", { type: "drop" }, wobbleStackCore),
      (s) => s.phase === "done",
    );
    expect(wobbleStackCore.outcome(fallen)).toEqual({ winner: "p2" });
    const capped: StackState = {
      ...freshState(4, "p1", wobbleStackCore),
      phase: "settle",
      hover: null,
      pieces: cubTower(PIECE_CAP),
      lastDropper: "p1",
      calmSteps: 35,
    };
    expect(wobbleStackCore.outcome(step(capped, 1, wobbleStackCore))).toEqual({ winner: "draw" });
  });

  it("uses the shared bot with the same three levels", () => {
    expect(Object.keys(STACK_LEVELS)).toEqual(BOT_LEVELS.map(String));
    const bot = createStackBot();
    const state = step(freshState(1, "p1", wobbleStackCore), 60, wobbleStackCore);
    for (const level of BOT_LEVELS) {
      bot.reset?.();
      let action = null;
      let current = state;
      for (let i = 0; i < 80 && action === null; i += 1) {
        action = bot.pick(wobbleStackCore.view(current, "p1"), makeRng(level), level);
        current = step(current, 1, wobbleStackCore);
      }
      expect(action).not.toBeNull();
      expect(wobbleStackCore.isLegal(state, "p1", action as never)).toBe(true);
    }
  });

  it("plays a scripted match through the runner", () => {
    const runner = createMatchRunner({
      core: wobbleStackCore,
      seed: 5,
      mode: "friend",
      makeRng,
    });
    runner.begin();
    let guard = 0;
    while (runner.state().match.phase !== "match-end" && guard < 120_000) {
      guard += 1;
      const { match, game } = runner.state();
      if (match.phase === "playing" && game?.phase === "turn" && game.hover) {
        runner.submit(game.active, { type: "slide", x: 100 });
        if (game.hover.x === 100) runner.submit(game.active, { type: "drop" });
      }
      runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    expect(["p1", "p2"]).toContain(runner.state().match.winner);
  });
});

describe("99 Wobble Stack bot vs bot", () => {
  const pairings = [
    [2, 2],
    [3, 1],
  ] as const;
  it.each(pairings)(
    "plays 50 matches to the end with no exception, levels %i v %i",
    (p1, p2) => {
      const report = runBotMatches({
        core: wobbleStackCore,
        makeRng,
        matches: 50,
        levels: { p1, p2 },
        seatOneBot: createStackBot(),
      });
      assertBotReport(report);
      expect(report.finished).toBe(50);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(summariseReport(report)).toContain("99-wobble-stack");
    },
    SIM_TIMEOUT,
  );
});
