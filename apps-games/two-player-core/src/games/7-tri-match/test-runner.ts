import { createMatchRunner } from "../../match/runner";
import { findTrios } from "./cards";
import { createTriMatchCore, type TriAction, type TriState, type TriView } from "./index";
import { makeRng } from "./test-helpers";

/** A runner with a human seat 1 that always plays a correct trio at once, for end-to-end tests. */
export const createRoundRunner = (seed: number) => {
  const core = createTriMatchCore();
  const runner = createMatchRunner<TriState, TriAction, TriView>({
    core,
    seed,
    mode: "bot",
    level: 1,
    makeRng,
  });
  const finish = (limit = 200_000): boolean => {
    for (let i = 0; i < limit; i += 1) {
      if (runner.state().match.phase === "match-end") return true;
      const view = runner.view("p1");
      if (view && runner.state().match.phase === "playing") {
        if (view.claim === null && view.cooldown === 0) runner.submit("p1", { type: "claim" });
        else if (view.claim?.seat === "p1") {
          const trio = findTrios(view.table)[0] ?? [];
          const next = trio.find((index) => !view.claim?.picks.includes(index));
          if (next !== undefined) runner.submit("p1", { type: "pick", card: next });
        }
      }
      runner.tick();
    }
    return false;
  };
  return { runner, finish };
};
