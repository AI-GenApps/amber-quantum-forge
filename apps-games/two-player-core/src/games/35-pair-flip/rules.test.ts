import { describe, expect, it } from "vitest";
import { core as pairFlipCore, meta as pairFlipMeta } from "./index";
import { flippable, isOver, pairsLeft } from "./rules";
import { freshState, makeRng, orderedState, play } from "./test-helpers";

const core = pairFlipCore;

describe("35 Pair Flip setup", () => {
  it("deals ten pairs on 20 face-down cards", () => {
    const state = freshState(3);
    expect(state.layout).toHaveLength(20);
    const counts = new Map<number, number>();
    for (const symbol of state.layout) counts.set(symbol, (counts.get(symbol) ?? 0) + 1);
    expect([...counts.keys()].sort((a, b) => a - b)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect([...counts.values()].every((n) => n === 2)).toBe(true);
    expect(state.claimed.every((owner) => owner === null)).toBe(true);
    expect(pairsLeft(state)).toBe(10);
  });

  it("starts with the first seat and shuffles by seed", () => {
    expect(freshState(1, "p2").turn).toBe("p2");
    expect(freshState(1).layout).toEqual(freshState(1).layout);
    expect(freshState(1).layout).not.toEqual(freshState(2).layout);
  });

  it("describes itself", () => {
    expect(core.id).toBe(`${pairFlipMeta.id}-${pairFlipMeta.slug}`);
    expect(pairFlipMeta).toMatchObject({ arch: "CD", minTouchPoints: 1, hasBot: true });
    expect(core.kind).toBe("turn");
    expect(core.match).toEqual({ pointsToWin: 2, maxRounds: 3 });
    expect(core.passDevice).toBeUndefined();
    expect(core.bot).toBeDefined();
  });
});

describe("35 Pair Flip turns", () => {
  it("keeps the first card face up and lets the same seat flip a second", () => {
    const state = play(orderedState(), "p1", 0);
    expect(state.first).toBe(0);
    expect(core.actor(state)).toBe("p1");
    expect(core.view(state, "p1").cards[0]).toEqual({ state: "up", symbol: 0 });
  });

  it("claims a matching pair and gives the same seat another turn", () => {
    const state = play(orderedState(), "p1", 0, 1);
    expect(state.claimed[0]).toBe("p1");
    expect(state.claimed[1]).toBe("p1");
    expect(state.pairs).toEqual({ p1: 1, p2: 0 });
    expect(state.turn).toBe("p1");
    expect(state.first).toBeNull();
    expect(core.view(state, "p2").cards[0]).toEqual({ state: "claimed", symbol: 0, owner: "p1" });
  });

  it("passes the turn on a mismatch and shows both cards until the next flip", () => {
    const state = play(orderedState(), "p1", 0, 2);
    expect(state.turn).toBe("p2");
    expect(state.mismatch).toEqual([0, 2]);
    const seen = core.view(state, "p2");
    expect(seen.cards[0]).toEqual({ state: "up", symbol: 0 });
    expect(seen.cards[2]).toEqual({ state: "up", symbol: 1 });
    const next = play(state, "p2", 4);
    expect(next.mismatch).toBeNull();
    expect(core.view(next, "p1").cards[0]).toEqual({ state: "down" });
    expect(core.view(next, "p1").cards[2]).toEqual({ state: "down" });
  });

  it("lets a turned-back card be flipped again", () => {
    const state = play(orderedState(), "p1", 0, 2);
    expect(core.isLegal(state, "p2", { flip: 0 })).toBe(true);
    const next = play(state, "p2", 0, 1);
    expect(next.pairs.p2).toBe(1);
  });

  it("does not change the state it was given", () => {
    const state = orderedState();
    const frozen = JSON.stringify(state);
    play(state, "p1", 0, 1);
    expect(JSON.stringify(state)).toBe(frozen);
  });

  it("records every reveal in the public history", () => {
    const state = play(play(orderedState(), "p1", 0, 2), "p2", 3);
    expect(state.history).toEqual([
      { pos: 0, symbol: 0, attempt: 0 },
      { pos: 2, symbol: 1, attempt: 0 },
      { pos: 3, symbol: 1, attempt: 1 },
    ]);
    expect(state.attempts).toBe(1);
  });
});

describe("35 Pair Flip illegal input", () => {
  const state = play(orderedState(), "p1", 0);
  const attempts: [string, () => boolean][] = [
    ["the other seat", () => core.isLegal(state, "p2", { flip: 5 })],
    ["the first card again", () => core.isLegal(state, "p1", { flip: 0 })],
    ["below the table", () => core.isLegal(state, "p1", { flip: -1 })],
    ["past the table", () => core.isLegal(state, "p1", { flip: 20 })],
    ["a fraction", () => core.isLegal(state, "p1", { flip: 1.5 })],
    ["not a number", () => core.isLegal(state, "p1", { flip: Number.NaN })],
    ["a missing action", () => core.isLegal(state, "p1", undefined as never)],
    ["a claimed card", () => core.isLegal(play(orderedState(), "p1", 0, 1), "p1", { flip: 0 })],
  ];
  it.each(attempts)("refuses %s", (_name, run) => {
    expect(run()).toBe(false);
  });

  it("throws a message that names the seat and the card when applied anyway", () => {
    expect(() => core.apply(state, "p2", { flip: 5 }, { rng: makeRng(1) })).toThrow(
      "35-pair-flip: p2 cannot flip 5 now",
    );
  });

  it("allows nothing once the table is clear", () => {
    const done = playAll("p1");
    expect(core.isLegal(done, "p1", { flip: 0 })).toBe(false);
    expect(core.actor(done)).toBeNull();
    expect(core.legalActions?.(done, "p1")).toEqual([]);
  });
});

const playAll = (seat: "p1" | "p2") => {
  let state = orderedState(seat);
  for (let pair = 0; pair < 10; pair += 1) state = play(state, seat, pair * 2, pair * 2 + 1);
  return state;
};

describe("35 Pair Flip result", () => {
  it("has no result while pairs remain", () => {
    expect(core.outcome(play(orderedState(), "p1", 0, 1))).toBeNull();
    expect(isOver(orderedState())).toBe(false);
  });

  it("gives the round to the seat with more pairs", () => {
    expect(core.outcome(playAll("p1"))).toEqual({ winner: "p1" });
    expect(core.outcome(playAll("p2"))).toEqual({ winner: "p2" });
  });

  it("draws a round that ends 5 to 5", () => {
    let state = orderedState();
    for (let pair = 0; pair < 5; pair += 1) {
      state = play(state, "p1", pair * 2, pair * 2 + 1);
    }
    state = play(state, "p1", 10, 12); // mismatch passes the turn
    for (let pair = 5; pair < 10; pair += 1) {
      state = play(state, "p2", pair * 2, pair * 2 + 1);
    }
    expect(state.pairs).toEqual({ p1: 5, p2: 5 });
    expect(core.outcome(state)).toEqual({ winner: "draw" });
    expect(core.score?.(state)).toEqual({ p1: 5, p2: 5 });
  });

  it("lists legal flips: every unclaimed card except the first of the attempt", () => {
    const state = play(orderedState(), "p1", 0, 1, 2);
    expect(flippable(state)).not.toContain(2);
    expect(flippable(state)).not.toContain(0);
    expect(core.legalActions?.(state, "p1")).toHaveLength(17);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
  });
});

describe("35 Pair Flip views hide the layout", () => {
  it("shows nothing about face-down cards", () => {
    const state = freshState(9);
    const seen = core.view(state, "p2");
    expect(seen.cards.every((card) => card.state === "down")).toBe(true);
    expect(JSON.stringify(seen)).not.toContain("layout");
    expect(seen.you).toBe("p2");
    expect(seen.pairsLeft).toBe(10);
  });

  it("gives both seats the same table", () => {
    const state = play(play(orderedState(), "p1", 0, 2), "p2", 4);
    expect(core.view(state, "p1").cards).toEqual(core.view(state, "p2").cards);
  });
});
