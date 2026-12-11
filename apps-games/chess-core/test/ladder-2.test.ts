import { describe, expect, it } from "vitest";
import { PERSONAS } from "../src/ai/personas";
import { playMatch } from "./helpers/match";

const slow = process.env.CHESS_FAST === "1" ? it.skip : it;
const MAX_PLIES = 160;
const TIER = 2;

describe("self-play ladder", () => {
  const strong = PERSONAS[TIER];
  const weak = PERSONAS[TIER - 1];
  slow(
    "each tier beats the tier below in at least 60% of 20 games (slow)",
    () => {
      if (!strong || !weak) throw new Error("missing persona");
      const score = playMatch(strong, weak, MAX_PLIES, TIER);
      process.stdout.write(
        `ladder ${strong.id} vs ${weak.id}: +${score.strongWins} =${score.draws} -${score.weakWins} (${(score.points * 100).toFixed(1)}%)\n`,
      );
      expect(score.games).toBe(20);
      expect(score.points).toBeGreaterThanOrEqual(0.6);
    },
    900000,
  );
});
