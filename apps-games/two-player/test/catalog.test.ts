import { meta as shapeSnap } from "@web-games/two-player-core/games/4-shape-snap";
import { meta as cannonDuel } from "@web-games/two-player-core/games/25-cannon-duel";
import { metadata as tugOfWar } from "@web-games/two-player-core/games/31-tug-of-war";
import { meta as ticTacToe } from "@web-games/two-player-core/games/33-tic-tac-toe";
import { meta as pairFlip } from "@web-games/two-player-core/games/35-pair-flip";
import { meta as rockPaperScissors } from "@web-games/two-player-core/games/37-rock-paper-scissors";
import { metadata as quickMath } from "@web-games/two-player-core/games/56-quick-math";
import { meta as snakesLadders } from "@web-games/two-player-core/games/67-snakes-ladders";
import { meta as airHockey } from "@web-games/two-player-core/games/73-air-hockey";
import { metadata as fourInARow } from "@web-games/two-player-core/games/103-four-in-a-row";
import { afterEach, describe, expect, it } from "vitest";
import {
  ARCHETYPES,
  buildCatalog,
  CATALOG,
  clearGameCache,
  defineGame,
  filterCatalog,
  findGame,
  loadGame,
} from "../src/catalog";
import { SANDBOX_ENTRIES } from "../src/shell/sandbox";
import { game } from "./helpers";

afterEach(() => clearGameCache());

describe("catalog", () => {
  it("lists the ten games of batch 1, sorted by number", () => {
    expect(CATALOG.map((g) => g.id)).toEqual([4, 25, 31, 33, 35, 37, 56, 67, 73, 103]);
    expect(CATALOG.every((g) => g.batch === 1)).toBe(true);
  });

  it("has unique ids and slugs and a blurb and rules for every entry", () => {
    expect(new Set(CATALOG.map((g) => g.id)).size).toBe(CATALOG.length);
    expect(new Set(CATALOG.map((g) => g.slug)).size).toBe(CATALOG.length);
    for (const entry of CATALOG) {
      expect(entry.blurb.length, entry.slug).toBeGreaterThan(8);
      expect(entry.rules.length, entry.slug).toBeGreaterThan(40);
    }
  });

  it("puts every game under the archetype tab the plan gives it", () => {
    const byTab = (tab: Parameters<typeof filterCatalog>[1]) =>
      filterCatalog(CATALOG, tab).map((g) => g.slug);
    expect(byTab("GT")).toEqual(["tic-tac-toe", "four-in-a-row"]);
    expect(byTab("CD")).toEqual(["pair-flip", "snakes-ladders"]);
    expect(byTab("RT")).toEqual(["shape-snap", "tug-of-war", "rock-paper-scissors", "quick-math"]);
    expect(byTab("RP")).toEqual(["air-hockey"]);
    expect(byTab("AS")).toEqual(["cannon-duel"]);
    expect(byTab("OT")).toEqual([]);
  });

  it("agrees with the metadata each core exports", () => {
    const metas = [
      cannonDuel,
      tugOfWar,
      ticTacToe,
      pairFlip,
      rockPaperScissors,
      shapeSnap,
      quickMath,
      snakesLadders,
      airHockey,
      fourInARow,
    ];
    expect(metas).toHaveLength(CATALOG.length);
    for (const m of metas) {
      const entry = CATALOG.find((g) => g.id === m.id);
      if (!entry) throw new Error(`no catalog entry for core ${m.id}-${m.slug}`);
      expect({
        slug: entry.slug,
        name: entry.name,
        archetype: entry.archetype,
        minTouchPoints: entry.minTouchPoints,
        hasBot: entry.hasBot,
      }).toEqual({
        slug: m.slug,
        name: m.name,
        archetype: m.arch,
        minTouchPoints: m.minTouchPoints,
        hasBot: m.hasBot,
      });
    }
  });

  it("resolves every entry to a core and a view that the loader accepts", async () => {
    for (const entry of CATALOG) {
      const loaded = await loadGame(entry);
      expect(loaded.core.id, entry.slug).toBe(`${entry.id}-${entry.slug}`);
      expect(typeof loaded.Seat, entry.slug).toBe("function");
      expect(typeof loaded.core.bot, entry.slug).not.toBe("undefined");
    }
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

  it("sorts entries by number and rejects a duplicate id or slug", () => {
    expect(buildCatalog([game(5, "GT"), game(2, "RT")]).map((g) => g.id)).toEqual([2, 5]);
    expect(() => buildCatalog([game(1, "GT"), game(1, "RT", { slug: "other" })])).toThrow(
      "duplicate game 1-other",
    );
    expect(() => buildCatalog([game(1, "GT"), game(2, "RT", { slug: "g1" })])).toThrow("duplicate");
  });

  it("finds a game by slug", () => {
    const games = [game(1, "GT")];
    expect(findGame(games, "g1")?.id).toBe(1);
    expect(findGame(games, "nope")).toBeNull();
  });
});

describe("game loader", () => {
  const sandbox = SANDBOX_ENTRIES[0];
  if (!sandbox) throw new Error("sandbox entries missing");

  it("loads once and caches the module", async () => {
    const first = loadGame(sandbox);
    expect(loadGame(sandbox)).toBe(first);
    expect((await first).core.id).toBe("9001-sandbox-tap");
  });

  it("rejects a module whose core id is not the entry's", async () => {
    const wrong = game(1, "GT", { load: sandbox.load });
    await expect(loadGame(wrong)).rejects.toThrow("core id is 9001-sandbox-tap");
  });

  it("rejects a module without a core, and an entry that promises a bot the core lacks", async () => {
    const empty = game(2, "GT", { load: async () => ({ game: {} as never }) });
    await expect(loadGame(empty)).rejects.toThrow("did not export a game");
    const core = { id: "3-g3", kind: "turn" } as never;
    const noBot = game(3, "GT", {
      load: async () => ({ game: defineGame({ core, Seat: () => null }) }),
    });
    await expect(loadGame(noBot)).rejects.toThrow("says it has a bot");
  });

  it("does not cache a failed load, so a retry can succeed", async () => {
    let calls = 0;
    const flaky = game(4, "GT", {
      load: () => {
        calls += 1;
        return calls === 1 ? Promise.reject(new Error("offline chunk")) : sandbox.load();
      },
      slug: "sandbox-tap",
    });
    const entry = { ...flaky, id: 9001 };
    await expect(loadGame(entry)).rejects.toThrow("offline chunk");
    await expect(loadGame(entry)).resolves.toBeDefined();
  });
});
