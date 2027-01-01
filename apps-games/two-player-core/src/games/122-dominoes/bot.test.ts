import { describe, expect, it } from "vitest";
import { otherSeat, type Seat } from "../../match/seats";
import { dominoesBot } from "./bot";
import { chainOf, id, makeRng, play, table } from "./helpers.testkit";
import { core } from "./index";
import type { DominoesState } from "./types";

const LEVELS = [1, 2, 3] as const;

const VIEW_KEYS = [
  "you",
  "turn",
  "phase",
  "deal",
  "starter",
  "hand",
  "rival",
  "sizes",
  "stock",
  "chain",
  "opening",
  "missing",
  "scores",
  "last",
  "result",
  "winner",
];

/** Mid-deal states from many matches. */
const middle = () => {
  const states: DominoesState[] = [];
  for (let seed = 1; states.length < 200; seed++)
    states.push(
      ...play(seed).filter((s, i) => s.phase === "play" && s.chain.length > 1 && i % 7 === 3),
    );
  return states.slice(0, 200);
};

describe("122 dominoes: hidden information", () => {
  it("gives the same view and the same bot move whatever is hidden", () => {
    let swapped = 0;
    for (const [i, state] of middle().entries()) {
      const seat = state.turn as Seat,
        rival = otherSeat(seat);
      const hidden = makeRng(i + 1).shuffle([...state.hands[rival], ...state.stock]);
      const size = state.hands[rival].length;
      const twin: DominoesState = {
        ...state,
        hands: { ...state.hands, [rival]: hidden.slice(0, size) },
        stock: hidden.slice(size),
      };
      if (state.hands[rival].some((t) => !twin.hands[rival].includes(t))) swapped++;
      expect(core.view(twin, seat)).toEqual(core.view(state, seat));
      for (const level of LEVELS)
        expect(dominoesBot.pick(core.view(twin, seat), makeRng(i), level)).toEqual(
          dominoesBot.pick(core.view(state, seat), makeRng(i), level),
        );
    }
    expect(swapped).toBeGreaterThan(150);
  });

  it("names only the listed fields and shows the other hand only when a deal is over", () => {
    for (const state of play(3)) {
      for (const seat of ["p1", "p2"] as const) {
        const view = core.view(state, seat);
        expect(Object.keys(view)).toEqual(VIEW_KEYS);
        if (state.phase === "play") expect(view.rival).toBeNull();
        else expect(view.rival).toEqual(state.hands[otherSeat(seat)]);
        if (view.last?.kind !== "lay") expect(view.last?.tile ?? null).toBeNull();
      }
    }
  });
});

describe("122 dominoes: bot", () => {
  it("answers every position with a legal action at every level", () => {
    const rng = makeRng(2);
    for (const state of middle().slice(0, 60))
      for (const level of LEVELS) {
        const seat = state.turn as Seat;
        const action = dominoesBot.pick(core.view(state, seat), rng, level);
        expect(core.isLegal(state, seat, action)).toBe(true);
      }
  });

  it("draws, passes and moves on to the next deal when that is all there is", () => {
    const stuck = table({
      chain: chainOf([id(5, 5)]),
      hands: { p1: [id(0, 0)], p2: [id(1, 1)] },
    });
    expect(dominoesBot.pick(core.view(stuck, "p1"), makeRng(1), 3)).toEqual({ type: "pass" });
    const stocked = { ...stuck, stock: [id(2, 2)] };
    expect(dominoesBot.pick(core.view(stocked, "p1"), makeRng(1), 3)).toEqual({ type: "draw" });
    const done = { ...stuck, phase: "summary" as const };
    expect(dominoesBot.pick(core.view(done, "p1"), makeRng(1), 1)).toEqual({ type: "next" });
  });

  it("at medium, prefers a heavy double", () => {
    const state = table({
      chain: chainOf([id(3, 6)]),
      hands: { p1: [id(6, 6), id(0, 3)], p2: [id(1, 1)] },
    });
    expect(dominoesBot.pick(core.view(state, "p1"), makeRng(1), 2)).toEqual({
      type: "lay",
      tile: id(6, 6),
      end: "right",
    });
  });

  it("at hard, goes out rather than holding on", () => {
    const state = table({
      chain: chainOf([id(2, 5)]),
      hands: { p1: [id(5, 6)], p2: [id(6, 6), id(2, 6)] },
    });
    expect(dominoesBot.pick(core.view(state, "p1"), makeRng(1), 3)).toEqual({
      type: "lay",
      tile: id(5, 6),
      end: "right",
    });
  });

  it("decides a hard move in under 50 ms on average", () => {
    const states = middle()
      .filter((s) => (core.legalActions?.(s, s.turn as Seat)?.length ?? 0) > 1)
      .slice(0, 50);
    expect(states).toHaveLength(50);
    const rng = makeRng(9);
    const start = performance.now();
    for (const state of states) dominoesBot.pick(core.view(state, state.turn as Seat), rng, 3);
    expect((performance.now() - start) / 50).toBeLessThan(50);
  });
});
