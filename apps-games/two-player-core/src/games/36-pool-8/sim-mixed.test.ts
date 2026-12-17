import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createPoolBot } from "./bot";
import { makeRng } from "./helpers.testkit";
import { core } from "./index";

const SLOW = 900_000;

describe("36 pool 8: matches through the runner", () => {
  it(
    "lets the hard bot beat the easy bot most of the time, from either seat",
    () => {
      const first = assertBotReport(
        runBotMatches({
          core,
          makeRng,
          matches: 16,
          seed: 300,
          levels: { p1: 3, p2: 1 },
          seatOneBot: createPoolBot(),
        }),
      );
      expect(first.wins.p1).toBeGreaterThanOrEqual(11);
      const second = assertBotReport(
        runBotMatches({
          core,
          makeRng,
          matches: 16,
          seed: 400,
          levels: { p1: 1, p2: 3 },
          seatOneBot: createPoolBot(),
        }),
      );
      expect(second.wins.p2).toBeGreaterThanOrEqual(11);
    },
    SLOW,
  );

  it(
    "replays the same match from the same seed",
    () => {
      const run = () =>
        runBotMatches({ core, makeRng, matches: 3, seed: 5, seatOneBot: createPoolBot() }).records;
      expect(run()).toEqual(run());
    },
    SLOW,
  );

  it(
    "refuses the bot seat's input in a bot match and logs the same inputs on a replay",
    () => {
      const play = () => {
        const runner = createMatchRunner({ core, seed: 8, mode: "bot", level: 2, makeRng });
        runner.begin();
        const player = createPoolBot();
        const rng = makeRng(3);
        for (let i = 0; i < 3000; i += 1) {
          const view = runner.view("p1");
          if (view !== null && runner.state().match.phase === "playing") {
            const action = player.pick(view, rng, 2);
            if (action) runner.submit("p1", action);
          }
          runner.tick();
        }
        expect(runner.submit("p2", { type: "release" })).toBe(false);
        expect(runner.submit("p1", { type: "aim", dx: Number.NaN, dy: 0 })).toBe(false);
        return runner.log();
      };
      const log = play();
      expect(log.length).toBeGreaterThan(0);
      expect(play()).toEqual(log);
    },
    SLOW,
  );
});
