import { describe, expect, it } from "vitest";
import { dailyShareText, shareText } from "../src/game/shareText";

describe("share text", () => {
  it("summarises a classic game", () => {
    expect(
      shareText({ mode: "classic", date: null, score: 12345, bestTier: 8, moves: 310, won: false }),
    ).toBe("Hex Hive: 12,345 points, top tile Drone (tier 8), 310 moves.");
  });

  it("names the daily board and brags about the queen", () => {
    expect(
      shareText({
        mode: "daily",
        date: "2026-12-13",
        score: 9000,
        bestTier: 10,
        moves: 400,
        won: true,
      }),
    ).toBe(
      "Hex Hive daily 2026-12-13: 9,000 points, top tile Queen (tier 10), 400 moves. I made the Queen.",
    );
    expect(dailyShareText("2026-12-13", 9000, 3)).toBe(
      "Hex Hive daily 2026-12-13: 9,000 points. Streak 3.",
    );
  });
});
