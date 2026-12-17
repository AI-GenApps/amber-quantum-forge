import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches } from "../../harness";
import { createCarromBot } from "./bot";
import { makeRng } from "./fixtures";
import { core } from "./index";

const SLOW = 600_000;

describe("86 Carrom: bot vs bot, hard", () => {
  it(
    "plays 4 matches at level 3 v 3 with no error and no timeout",
    () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 4,
        seed: 400,
        levels: { p1: 3, p2: 3 },
        seatOneBot: createCarromBot(),
      });
      assertBotReport(report, { minActionsPerSeat: 30 });
      expect(report.finished).toBe(4);
      expect(report.draws).toBeLessThan(4);
    },
    SLOW,
  );

  it(
    "lets hard beat easy most of the time, from either seat",
    () => {
      const first = runBotMatches({
        core,
        makeRng,
        matches: 4,
        seed: 500,
        levels: { p1: 3, p2: 1 },
        seatOneBot: createCarromBot(),
      });
      assertBotReport(first);
      const second = runBotMatches({
        core,
        makeRng,
        matches: 4,
        seed: 600,
        levels: { p1: 1, p2: 3 },
        seatOneBot: createCarromBot(),
      });
      assertBotReport(second);
      expect(first.wins.p1).toBeGreaterThan(first.wins.p2);
      expect(second.wins.p2).toBeGreaterThan(second.wins.p1);
    },
    SLOW,
  );
});
