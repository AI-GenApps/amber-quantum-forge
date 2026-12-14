import { describe, expect, it } from "vitest";
import { ARCHETYPES, CATALOG, filterCatalog, type GameEntry } from "../src/catalog";

const game = (id: number, archetype: GameEntry["archetype"]): GameEntry => ({
  id,
  slug: `g${id}`,
  name: `Game ${id}`,
  archetype,
  minTouchPoints: 1,
  hasBot: true,
  batch: 1,
  blurb: "",
});

describe("catalog", () => {
  it("is empty until the first batch adds games", () => {
    expect(CATALOG).toEqual([]);
  });

  it("names the six archetypes of the plan", () => {
    expect(ARCHETYPES.map((a) => a.id)).toEqual(["GT", "CD", "RP", "RT", "AS", "OT"]);
  });

  it("filters by archetype and keeps everything for all", () => {
    const games = [game(1, "GT"), game(2, "RT"), game(3, "GT")];
    expect(filterCatalog(games, "all")).toHaveLength(3);
    expect(filterCatalog(games, "GT").map((g) => g.id)).toEqual([1, 3]);
    expect(filterCatalog(games, "OT")).toEqual([]);
  });
});
