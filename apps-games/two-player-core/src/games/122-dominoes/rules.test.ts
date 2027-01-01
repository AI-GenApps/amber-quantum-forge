import { describe, expect, it } from "vitest";
import { allTiles, chainOf, fresh, id, makeRng, play, table } from "./helpers.testkit";
import { core, meta } from "./index";
import { lays, openEnds } from "./rules";
import { ends, TILES } from "./tiles";
import type { DominoesAction, DominoesState } from "./types";

const apply = (state: DominoesState, action: DominoesAction, seed = 1) =>
  core.apply(state, state.turn ?? "p1", action, { rng: makeRng(seed) });

const ALL = TILES.map((_, i) => i);

describe("122 dominoes: set and deal", () => {
  it("numbers the 28 tiles of a double-six set", () => {
    expect(TILES).toHaveLength(28);
    expect(ends(0)).toEqual([0, 0]);
    expect(ends(1)).toEqual([0, 1]);
    expect(ends(27)).toEqual([6, 6]);
    expect(meta).toMatchObject({ id: 122, slug: "dominoes", name: "Dominoes" });
    expect(core.id).toBe("122-dominoes");
  });

  it("deals seven each and fourteen to the stock, and lets the first seat open", () => {
    const state = fresh("p2");
    expect(state.hands.p1).toHaveLength(7);
    expect(state.hands.p2).toHaveLength(7);
    expect(state.stock).toHaveLength(14);
    expect(allTiles(state)).toEqual(ALL);
    expect([state.turn, state.starter, state.deal]).toEqual(["p2", "p2", 1]);
  });

  it("lets the opener lay any tile, on the right only", () => {
    const state = fresh();
    expect(core.legalActions?.(state, "p1")).toEqual(
      [...state.hands.p1]
        .sort((a, b) => a - b)
        .map((tile) => ({ type: "lay", tile, end: "right" })),
    );
    expect(core.legalActions?.(state, "p2")).toEqual([]);
    const tile = state.hands.p1[0] as number;
    expect(core.isLegal(state, "p1", { type: "lay", tile, end: "left" })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "draw" })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "pass" })).toBe(false);
  });
});

describe("122 dominoes: a turn", () => {
  it("turns each tile so the touching numbers match, on both arms", () => {
    const chain = chainOf([id(2, 5), id(5, 6), id(6, 6), id(1, 6)], [id(2, 3), id(3, 3)]);
    expect(openEnds(chain)).toEqual([3, 1]);
    const values = chain.map((l) => (l.flip ? [...ends(l.tile)].reverse() : [...ends(l.tile)]));
    for (let i = 1; i < values.length; i++) expect(values[i]?.[0]).toBe(values[i - 1]?.[1]);
  });

  it("offers both ends when a tile fits both, even if they show the same number", () => {
    expect(lays([id(2, 4)], chainOf([id(2, 2)]))).toEqual([
      { type: "lay", tile: id(2, 4), end: "left" },
      { type: "lay", tile: id(2, 4), end: "right" },
    ]);
  });

  it("orders lays by tile, left before right", () => {
    expect(lays([id(3, 5), id(1, 2)], chainOf([id(2, 3)]))).toEqual([
      { type: "lay", tile: id(1, 2), end: "left" },
      { type: "lay", tile: id(3, 5), end: "right" },
    ]);
  });

  it("keeps the opening tile's place when tiles are laid to its left", () => {
    const state = table({
      chain: chainOf([id(2, 5)]),
      hands: { p1: [id(2, 3), id(0, 0)], p2: [id(5, 5)] },
    });
    const next = apply(state, { type: "lay", tile: id(2, 3), end: "left" });
    expect(next.opening).toBe(1);
    expect(next.chain[next.opening]?.tile).toBe(id(2, 5));
    expect(next.turn).toBe("p2");
    expect(next.last).toEqual({ seat: "p1", kind: "lay", tile: id(2, 3) });
    expect(next.hands.p1).toEqual([id(0, 0)]);
  });

  it("refuses to draw or pass while a tile fits", () => {
    const state = table({
      chain: chainOf([id(2, 5)]),
      hands: { p1: [id(2, 3)], p2: [id(5, 5)] },
      stock: [id(0, 0)],
    });
    expect(core.isLegal(state, "p1", { type: "draw" })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "pass" })).toBe(false);
  });

  it("draws one tile at a time until one fits, then requires laying it", () => {
    const state = table({
      chain: chainOf([id(2, 5)]),
      hands: { p1: [id(0, 0)], p2: [id(6, 6)] },
      stock: [id(1, 2), id(3, 3)],
    });
    expect(core.legalActions?.(state, "p1")).toEqual([{ type: "draw" }]);
    const one = apply(state, { type: "draw" });
    expect(one.turn).toBe("p1");
    expect(one.hands.p1).toEqual([id(0, 0), id(3, 3)]);
    expect(one.last).toEqual({ seat: "p1", kind: "draw", tile: null });
    expect(one.missing.p1).toEqual([2, 5]);
    const two = apply(one, { type: "draw" });
    expect(two.stock).toEqual([]);
    expect(core.legalActions?.(two, "p1")).toEqual([{ type: "lay", tile: id(1, 2), end: "left" }]);
    expect(two.missing.p1).toEqual([2, 5]);
  });

  it("forgets older numbers on a draw, as the new tile may hold them", () => {
    const state = table({
      chain: chainOf([id(2, 5)]),
      hands: { p1: [id(0, 0)], p2: [id(6, 6)] },
      stock: [id(3, 4)],
      missing: { p1: [4], p2: [] },
    });
    expect(apply(state, { type: "draw" }).missing.p1).toEqual([2, 5]);
  });

  it("passes only with an empty stock, and remembers the numbers once", () => {
    const state = table({
      chain: chainOf([id(2, 2)]),
      hands: { p1: [id(0, 0)], p2: [id(2, 6)] },
      missing: { p1: [2], p2: [] },
    });
    expect(core.legalActions?.(state, "p1")).toEqual([{ type: "pass" }]);
    const next = apply(state, { type: "pass" });
    expect(next.missing.p1).toEqual([2]);
    expect([next.turn, next.passes]).toEqual(["p2", 1]);
    const laid = apply(next, { type: "lay", tile: id(2, 6), end: "right" });
    expect(laid.phase).toBe("summary");
  });
});

describe("122 dominoes: the end of a deal", () => {
  it("scores the other hand's pips when a player goes out", () => {
    const state = table({
      chain: chainOf([id(2, 5)]),
      hands: { p1: [id(2, 3)], p2: [id(6, 6), id(0, 1)] },
    });
    const next = apply(state, { type: "lay", tile: id(2, 3), end: "left" });
    expect(next.result).toEqual({
      winner: "p1",
      points: 13,
      reason: "out",
      pips: { p1: 0, p2: 13 },
    });
    expect(next.scores).toEqual({ p1: 13, p2: 0 });
    expect(next.phase).toBe("summary");
    expect(core.outcome(next)).toBeNull();
    expect(core.score?.(next)).toEqual({ p1: 13, p2: 0 });
  });

  it.each([
    [[id(1, 1)], [id(6, 6)], "p1", 10],
    [[id(6, 6)], [id(1, 1)], "p2", 10],
    [[id(1, 3)], [id(0, 4)], null, 0],
  ] as const)("gives a blocked deal to the lower hand by the difference: %j against %j", (p1, p2, winner, points) => {
    const state = table({
      chain: chainOf([id(5, 5)]),
      hands: { p1: [...p1], p2: [...p2] },
    });
    const next = apply(apply(state, { type: "pass" }), { type: "pass" });
    expect(next.result).toMatchObject({ winner, points, reason: "blocked" });
    expect(next.scores).toEqual({
      p1: winner === "p1" ? points : 0,
      p2: winner === "p2" ? points : 0,
    });
  });

  it("asks the seat that will not start next to press Next, or the player against the bot", () => {
    for (const [mode, starter, turn] of [
      ["friend", "p1", "p1"],
      ["friend", "p2", "p2"],
      ["bot", "p2", "p1"],
    ] as const) {
      const state = table({
        mode,
        starter,
        chain: chainOf([id(2, 5)]),
        hands: { p1: [id(2, 3)], p2: [id(6, 6)] },
      });
      const summary = apply(state, { type: "lay", tile: id(2, 3), end: "left" });
      expect(summary.turn).toBe(turn);
      expect(core.legalActions?.(summary, turn)).toEqual([{ type: "next" }]);
      const next = apply(summary, { type: "next" });
      expect(next.deal).toBe(2);
      expect(next.starter).toBe(starter === "p1" ? "p2" : "p1");
      expect(next.turn).toBe(next.starter);
      expect(next.scores).toEqual(summary.scores);
      expect([next.chain, next.missing.p1, next.result, next.last]).toEqual([[], [], null, null]);
      expect(allTiles(next)).toEqual(ALL);
    }
  });

  it("ends the match at 30 points without a summary", () => {
    const state = table({
      scores: { p1: 0, p2: 20 },
      chain: chainOf([id(2, 5)]),
      hands: { p1: [id(6, 6), id(4, 4)], p2: [id(2, 3)] },
      turn: "p2",
    });
    const next = apply(state, { type: "lay", tile: id(2, 3), end: "left" });
    expect([next.phase, next.turn, next.winner]).toEqual(["over", null, "p2"]);
    expect(core.outcome(next)).toEqual({ winner: "p2" });
    expect(core.actor(next)).toBeNull();
    expect(core.legalActions?.(next, "p1")).toEqual([]);
  });

  it.each([
    [12, 3, "p1"],
    [3, 12, "p2"],
    [7, 7, "draw"],
  ] as const)("gives the match after nine deals to the higher score: %i to %i", (p1, p2, winner) => {
    const state = table({
      deal: 9,
      scores: { p1, p2 },
      chain: chainOf([id(5, 5)]),
      hands: { p1: [id(1, 3)], p2: [id(0, 4)] },
    });
    const next = apply(apply(state, { type: "pass" }), { type: "pass" });
    expect(next.winner).toBe(winner);
    expect(next.phase).toBe("over");
  });
});

describe("122 dominoes: whole matches", () => {
  it("always ends, keeps every tile once and agrees with itself about legal actions", () => {
    let deals = 0,
      blocked = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const states = play(seed, seed % 20 ? 2 : 1, seed % 2 ? "p1" : "p2");
      const end = states.at(-1) as DominoesState;
      expect(end.winner, String(seed)).not.toBeNull();
      expect(end.deal).toBeLessThanOrEqual(9);
      deals += end.deal;
      for (const state of states) {
        expect(allTiles(state)).toEqual(ALL);
        if (state.phase !== "play" && state.result?.reason === "blocked") blocked++;
        if (!state.turn) continue;
        const legal = core.legalActions?.(state, state.turn) ?? [];
        expect(legal.length).toBeGreaterThan(0);
        for (const action of legal) expect(core.isLegal(state, state.turn, action)).toBe(true);
        for (const action of legal)
          expect(Object.keys(action)).toEqual(
            action.type === "lay" ? ["type", "tile", "end"] : ["type"],
          );
      }
    }
    expect(deals / 200).toBeGreaterThan(2.5);
    expect(deals / 200).toBeLessThan(5.5);
    expect(blocked).toBeGreaterThan(0);
  });

  it("does not change its input and replays from a seed", () => {
    const states = play(11);
    const copy = structuredClone(states);
    for (const state of states) {
      if (!state.turn) continue;
      const action = core.legalActions?.(state, state.turn)?.[0] as DominoesAction;
      core.apply(state, state.turn, action, { rng: makeRng(3) });
    }
    expect(states).toEqual(copy);
    expect(play(11)).toEqual(states);
    expect(fresh("p1", 5)).toEqual(fresh("p1", 5));
  });
});
