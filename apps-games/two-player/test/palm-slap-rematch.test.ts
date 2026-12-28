import { createMatchRunner, type MatchRunner } from "@web-games/two-player-core";
import {
  core,
  type PalmAction,
  type PalmState,
  type PalmView,
} from "@web-games/two-player-core/games/34-palm-slap";
import { describe, expect, it } from "vitest";
import { makeGameRng } from "../../two-player-shared/src/loop";

type PalmRunner = MatchRunner<PalmState, PalmAction, PalmView>;

const tickUntil = (runner: PalmRunner, done: () => boolean, limit = 20_000): void => {
  for (let i = 0; i < limit && !done(); i += 1) runner.tick();
  if (!done()) throw new Error(`palm slap: no progress after ${limit} steps`);
};

const attackerOnTheFirstLiveStep = (runner: PalmRunner): "p1" | "p2" => {
  tickUntil(runner, () => runner.view("p1")?.phase === "live");
  return runner.view("p1")?.role === "attacker" ? "p1" : "p2";
};

describe("34 Palm Slap: a seeded coin picks the first attacker", () => {
  it("gives the first slap to either seat across seeds, the same one for the same seed", () => {
    const firsts = new Set<string>();
    for (let seed = 1; seed <= 12; seed += 1) {
      const a = createMatchRunner({ core, seed, mode: "friend", makeRng: makeGameRng });
      const b = createMatchRunner({ core, seed, mode: "friend", makeRng: makeGameRng });
      a.begin();
      b.begin();
      const first = attackerOnTheFirstLiveStep(a);
      expect(attackerOnTheFirstLiveStep(b)).toBe(first);
      firsts.add(first);
    }
    expect(firsts).toEqual(new Set(["p1", "p2"]));
  });

  it("starts a rematch with a fresh coin and plays it to the end", () => {
    const runner = createMatchRunner({ core, seed: 11, mode: "friend", makeRng: makeGameRng });
    runner.begin();
    // Drive the match to its end: whoever attacks slaps and the rival lets it land, so roles swap and points split.
    let guard = 0;
    while (runner.state().match.phase !== "match-end" && guard < 5_000) {
      guard += 1;
      const view = runner.view("p1");
      if (view?.phase === "live") {
        const attacker = view.role === "attacker" ? "p1" : "p2";
        runner.submit(attacker, { type: "tap" });
      }
      for (let i = 0; i < 30; i += 1) runner.tick();
    }
    expect(runner.state().match.phase).toBe("match-end");
    runner.rematch();
    expect(["p1", "p2"]).toContain(attackerOnTheFirstLiveStep(runner));
  });
});
