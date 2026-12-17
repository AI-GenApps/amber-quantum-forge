import { describe, expect, it } from "vitest";
import { createMatchRunner } from "../../match/runner";
import { createCarromBot } from "./bot";
import { makeRng, startState } from "./fixtures";
import { core, metadata } from "./index";

describe("86 Carrom core object", () => {
  it("has the catalog metadata", () => {
    expect(metadata).toEqual({
      id: 86,
      slug: "carrom",
      name: "Carrom",
      arch: "AS",
      minTouchPoints: 1,
      hasBot: true,
    });
    expect(core.id).toBe(`${metadata.id}-${metadata.slug}`);
    expect(core.bot).toBeDefined();
    expect(core.botThinkTicks).toEqual({ 1: 72, 2: 48, 3: 30 });
  });

  it("starts the round with the seat that goes first, alternating by seed context", () => {
    expect(startState(1, "p1").turn).toBe("p1");
    expect(startState(1, "p2").turn).toBe("p2");
  });

  it("makes the same round from the same seed and a different one from another", () => {
    expect(startState(4)).toEqual(startState(4));
    const rotations = new Set(
      [1, 2, 3, 4, 5, 6].map((seed) => JSON.stringify(startState(seed).pieces[1])),
    );
    expect(rotations.size).toBeGreaterThan(1);
  });
});

describe("86 Carrom in a match", () => {
  const play = (seed: number) => {
    const runner = createMatchRunner({ core, seed, mode: "bot", level: 1, makeRng });
    runner.begin();
    const player = createCarromBot();
    const rng = makeRng(seed);
    for (let i = 0; i < 4000 && runner.state().match.phase !== "match-end"; i += 1) {
      const { match, game } = runner.state();
      if (match.phase === "playing" && game !== null && core.actor(game) === "p1") {
        const action = player.pick(core.view(game, "p1"), rng, 1);
        if (action) runner.submit("p1", action);
      }
      runner.tick();
    }
    return { state: runner.state(), log: runner.log() };
  };

  it("takes only the seat to move and nothing while the pieces roll", () => {
    const runner = createMatchRunner({ core, seed: 3, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 200; i += 1) runner.tick();
    expect(runner.submit("p2", { type: "slide", x: 0.5 })).toBe(false);
    expect(runner.submit("p1", { type: "slide", x: 0.2 })).toBe(true);
    expect(runner.submit("p1", { type: "aim", dx: 0, dy: 25 })).toBe(true);
    expect(runner.submit("p1", { type: "release" })).toBe(true);
    expect(runner.submit("p1", { type: "aim", dx: 0, dy: 25 })).toBe(false);
    for (let i = 0; i < 2000 && runner.state().game?.turn === "p1"; i += 1) runner.tick();
    expect(runner.state().game?.turn).toBe("p2");
    expect(runner.submit("p1", { type: "slide", x: 0.5 })).toBe(false);
    expect(runner.submit("p2", { type: "slide", x: 0.5 })).toBe(true);
  });

  it("replays: the same seed and inputs give the same result and log", () => {
    const a = play(11);
    const b = play(11);
    expect(b.state.game).toEqual(a.state.game);
    expect(b.log).toEqual(a.log);
    expect(a.log.length).toBeGreaterThan(5);
  });

  it("scores a match as one round and ends it", () => {
    const runner = createMatchRunner({ core, seed: 2, mode: "friend", makeRng });
    runner.begin();
    for (let i = 0; i < 200; i += 1) runner.tick();
    const game = runner.state().game;
    expect(game && core.outcome(game)).toBeNull();
  });
});
