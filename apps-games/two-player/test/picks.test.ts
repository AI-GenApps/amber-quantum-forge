import { createRng } from "@web-games/kit";
import { describe, expect, it } from "vitest";
import { CATALOG } from "../../two-player-shared/src/catalog";
import { createSurprise, dailyPick } from "../../two-player-shared/src/shell/picks";
import { game } from "./helpers";

describe("today's pick", () => {
  it("is the same all local day and changes between days", () => {
    const morning = dailyPick(CATALOG, new Date(2026, 11, 24, 0, 1));
    expect(dailyPick(CATALOG, new Date(2026, 11, 24, 23, 59))).toBe(morning);
    const month = new Set(
      Array.from({ length: 30 }, (_, day) => dailyPick(CATALOG, new Date(2027, 0, day + 1))?.slug),
    );
    expect(month.size).toBeGreaterThan(20);
  });

  it("is nothing without games", () => {
    expect(dailyPick([], new Date())).toBeNull();
  });
});

describe("surprise", () => {
  it("never gives the same game twice running", () => {
    const surprise = createSurprise(createRng(3));
    const games = [game(1, "RT"), game(2, "AS")];
    let last = surprise(games);
    for (let i = 0; i < 50; i += 1) {
      const next = surprise(games);
      expect(next?.slug).not.toBe(last?.slug);
      last = next;
    }
  });

  it("repeats the only game there is, and copes with none", () => {
    const surprise = createSurprise(createRng(3));
    const only = [game(1, "RT")];
    expect(surprise(only)).toBe(only[0]);
    expect(surprise(only)).toBe(only[0]);
    expect(surprise([])).toBeNull();
  });
});
