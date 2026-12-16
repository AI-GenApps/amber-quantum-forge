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
