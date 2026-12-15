import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createMatchRunner } from "../../match/runner";
import { createSlingBot } from "./bot";
import { makeRng } from "./fixtures";
import { slingPuckCore as core } from "./index";

/** Physics sims are heavy under coverage on a busy machine, so the long runs get a long timeout. */
const SLOW = 600_000;

describe("68 Sling Puck: bot vs bot", () => {
  for (const [p1, p2] of [
    [1, 1],
    [2, 2],
  ] as const) {
    it(
      `50 matches at level ${p1} v ${p2} end with no errors`,
      () => {
        const report = runBotMatches({
          core,
          makeRng,
          matches: 50,
          seed: 100 * p1,
          levels: { p1, p2 },
          seatOneBot: createSlingBot(),
        });
        assertBotReport(report);
        expect(report.finished).toBe(50);
        expect(report.errors).toBe(0);
        expect(report.timeouts).toBe(0);
        expect(summariseReport(report)).toContain("50/50 finished");
        expect(report.wins.p1 + report.wins.p2 + report.draws).toBe(50);
      },
      SLOW,
    );
  }

  it(
    "is repeatable: same seeds give the same matches",
    () => {
      const run = () =>
        runBotMatches({ core, makeRng, matches: 4, seed: 21, seatOneBot: createSlingBot() })
          .records;
      expect(run()).toEqual(run());
    },
    SLOW,
  );

  it(
    "replays: the same seed and inputs give the same result and log",
    () => {
      const play = () => {
        const runner = createMatchRunner({ core, seed: 77, mode: "bot", level: 2, makeRng });
        runner.begin();
        const player = createSlingBot();
        const rng = makeRng(1);
        let guard = 0;
        while (runner.state().match.phase !== "match-end" && guard < 200_000) {
          const { match, game } = runner.state();
          if (match.phase === "playing" && game !== null && core.actor(game) === "p1") {
            const action = player.pick(core.view(game, "p1"), rng, 2);
            if (action) runner.submit("p1", action);
          }
          runner.tick();
          guard += 1;
        }
        return { scores: runner.state().match.scores, log: runner.log() };
      };
      expect(play()).toEqual(play());
    },
    SLOW,
  );
});
