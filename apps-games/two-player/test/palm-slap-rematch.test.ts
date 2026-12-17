import { createMatchRunner, type MatchRunner } from "@web-games/two-player-core";
import {
  core,
  type PalmAction,
  type PalmState,
  type PalmView,
} from "@web-games/two-player-core/games/34-palm-slap";
import { describe, expect, it } from "vitest";
import { makeGameRng } from "../src/loop";

type PalmRunner = MatchRunner<PalmState, PalmAction, PalmView>;

const tickUntil = (runner: PalmRunner, done: () => boolean, limit = 20_000): void => {
  for (let i = 0; i < limit && !done(); i += 1) runner.tick();
  if (!done()) throw new Error(`palm slap: no progress after ${limit} steps`);
};

const attackerOnTheFirstLiveStep = (runner: PalmRunner): "p1" | "p2" => {
  tickUntil(runner, () => runner.view("p1")?.phase === "live");
  return runner.view("p1")?.role === "attacker" ? "p1" : "p2";
};

describe("34 Palm Slap: the first attacker alternates between matches", () => {
  it("starts with seat 1 attacking and gives the first slap to seat 2 after a rematch", () => {
    const runner = createMatchRunner({ core, seed: 11, mode: "friend", makeRng: makeGameRng });
    runner.begin();
    expect(attackerOnTheFirstLiveStep(runner)).toBe("p1");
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
    expect(attackerOnTheFirstLiveStep(runner)).toBe("p2");
  });
});
