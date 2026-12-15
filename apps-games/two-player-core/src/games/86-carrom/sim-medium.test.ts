import { describe, expect, it } from "vitest";
import { assertBotReport, runBotMatches } from "../../harness";
import { createCarromBot } from "./bot";
import { makeRng } from "./fixtures";
import { core } from "./index";

const SLOW = 600_000;

describe("86 Carrom: bot vs bot, medium", () => {
  it(
    "plays 6 matches at level 2 v 2 with no error and no timeout",
    () => {
      const report = runBotMatches({
        core,
        makeRng,
        matches: 6,
        seed: 200,
        levels: { p1: 2, p2: 2 },
        seatOneBot: createCarromBot(),
      });
      assertBotReport(report, { minActionsPerSeat: 100 });
      expect(report.finished).toBe(6);
    },
    SLOW,
  );

  it(
    "lets medium beat easy more often than the other way round",
    () => {
      const up = runBotMatches({
        core,
        makeRng,
        matches: 5,
        seed: 300,
        levels: { p1: 2, p2: 1 },
        seatOneBot: createCarromBot(),
      });
      assertBotReport(up);
      const down = runBotMatches({
        core,
        makeRng,
        matches: 5,
        seed: 300,
        levels: { p1: 1, p2: 2 },
        seatOneBot: createCarromBot(),
      });
      assertBotReport(down);
      expect(up.wins.p1 + down.wins.p2).toBeGreaterThan(up.wins.p2 + down.wins.p1);
    },
    SLOW,
  );
});
