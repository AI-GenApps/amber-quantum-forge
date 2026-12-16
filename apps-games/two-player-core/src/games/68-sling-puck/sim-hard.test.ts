import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches, summariseReport } from "../../harness";
import { createSlingBot } from "./bot";
import { makeRng } from "./fixtures";
import { slingPuckCore as core } from "./index";

/**
 * Level 3 plays 120 simulated flicks per decision, so its runs live in their own file (they run in
 * parallel with the others) and get a long timeout: they are slow under coverage on a busy machine.
 */
const SLOW = 900_000;

describe("68 Sling Puck: hard bots", () => {
  it(
    "20 matches at level 3 v 3 end with no errors",
    () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 20,
        seed: 300,
        levels: { p1: 3, p2: 3 },
        seatOneBot: createSlingBot(),
      });
      assertBotReport(report);
      expect(report.finished).toBe(20);
      expect(report.errors).toBe(0);
      expect(report.timeouts).toBe(0);
      expect(summariseReport(report)).toContain("20/20 finished");
    },
    SLOW,
  );

  it(
    "a harder bot beats an easier one more often than not",
    () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 20,
        seed: 5,
        levels: { p1: 3, p2: 1 },
        seatOneBot: createSlingBot(),
      });
      assertBotReport(report);
      expect(report.wins.p1).toBeGreaterThan(report.wins.p2);
    },
    SLOW,
  );
});
