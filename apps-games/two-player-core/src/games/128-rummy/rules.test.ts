import { describe, expect, it } from "vitest";
import { BOT_LEVELS } from "../../bot/types";
import { DECK40 } from "../../kits/deck40";
import { otherSeat, type Seat } from "../../match/seats";
import { rummyBot } from "./bot";
import { card, cards, deal, fresh, makeRng, play, step } from "./helpers.testkit";
import { core } from "./index";
import type { RummyAction, RummyState } from "./types";

const ALL = Array.from({ length: DECK40 }, (_, id) => id);
const held = (state: RummyState) => [
  ...state.hands.p1,
  ...state.hands.p2,
  ...state.stock,
  ...state.pile,
];
const take = (state: RummyState, from: "stock" | "pile" = "stock") =>
  step(state, { type: "take", from });
const drop = (state: RummyState, word: string) => step(state, { type: "drop", card: card(word) });
const close = (state: RummyState, word: string) => step(state, { type: "close", card: card(word) });
const closes = (state: RummyState) =>
  core.legalActions!(state, state.turn!).filter((a) => a.type === "close");

/** p1 holds the given seven and has drawn `drawn`, after both finished a turn. */
const ready = (p1: string, p2: string, drawn: string, patch: Partial<RummyState> = {}) => {
  const state = deal(p1, p2, { turns: 2, ...patch });
  state.stock = [...state.stock.filter((c) => c !== card(drawn)), card(drawn)];
  return take(state);
};

describe("128 rummy deals", () => {
  it("gives seven cards each, one face up and 25 in the stock", () => {
    const state = fresh("p2", 4);
    expect([state.hands.p1.length, state.hands.p2.length]).toEqual([7, 7]);
    expect([state.pile.length, state.stock.length]).toEqual([1, 25]);
    expect(held(state).sort((a, b) => a - b)).toEqual(ALL);
    expect([state.turn, state.scores]).toEqual(["p2", { p1: 50, p2: 50 }]);
    expect(core.legalActions!(state, "p2")).toEqual([
      { type: "take", from: "stock" },
      { type: "take", from: "pile" },
    ]);
    expect(core.legalActions!(state, "p1")).toEqual([]);
  });

  it("takes a card and puts one down", () => {
    let state = take(fresh());
    expect([state.step, state.hands.p1.length, state.stock.length]).toEqual(["drop", 8, 24]);
    expect(state.last).toEqual({ seat: "p1", kind: "stock", card: null });
    state = step(state, { type: "drop", card: state.hands.p1[0]! });
    expect([state.step, state.turn, state.turns, state.pile.length]).toEqual(["take", "p2", 1, 2]);
  });

  it("does not let a card from the discards go straight back", () => {
    const first = fresh();
    const top = first.pile[0]!;
    const state = take(first, "pile");
    expect(state.known.p1).toEqual([top]);
    expect(core.isLegal(state, "p1", { type: "drop", card: top })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "close", card: top })).toBe(false);
    expect(core.legalActions!(state, "p1")).toHaveLength(7);
    // From the stock, the drawn card may go back down.
    const drawn = take(first);
    expect(core.isLegal(drawn, "p1", { type: "drop", card: drawn.hands.p1.at(-1)! })).toBe(true);
  });

  it("forgets a known card once it is put down", () => {
    let state = take(fresh(), "pile");
    const top = state.known.p1[0]!;
    state = step(state, { type: "drop", card: state.hands.p1[0]! });
    state = take(state);
    state = step(state, { type: "drop", card: state.hands.p2.at(-1)! });
    expect(state.known.p1).toEqual([top]);
    state = step(take(state), { type: "drop", card: top });
    expect(state.known.p1).toEqual([]);
  });

  it("refuses closing before each has finished a turn", () => {
    const state = deal("S1 B1 O1 C1 S2 S3 S4", "O5 O6 O7 C5 C6 C7 B12");
    expect(closes(take(state))).toEqual([]);
    expect(closes(take({ ...state, turns: 1 }))).toEqual([]);
    expect(closes(take({ ...state, turns: 2 })).length).toBeGreaterThan(0);
  });

  it("allows closing with 5 loose points and not with 6", () => {
    expect(closes(ready("S1 B1 O1 S2 S3 S4 C5", "O5 O6 O7 C1 C6 C7 B12", "B12"))).toContainEqual({
      type: "close",
      card: card("B12"),
    });
    expect(closes(ready("S1 B1 O1 S2 S3 S4 C6", "O5 O6 O7 C1 C5 C7 B12", "B12"))).toEqual([]);
  });
});

describe("128 rummy closing", () => {
  it("takes the loose points of both, after laying off", () => {
    const state = close(ready("S1 B1 O1 S2 S3 S4 C5", "C1 O2 O6 S10 B12 C12 O11", "B7"), "B7");
    expect(state.result).toMatchObject({ closer: "p1", kind: "close", laid: [card("C1")] });
    expect(state.result!.change).toEqual({ p1: -5, p2: -(2 + 6 + 10 + 10 + 10 + 10) });
    expect([state.phase, state.scores]).toEqual(["summary", { p1: 45, p2: 2 }]);
    expect(state.pile.at(-1)).toBe(card("B7"));
    expect(held(state).sort((a, b) => a - b)).toEqual(ALL);
  });

  it("adds 10 for all seven used, up to 50, and nobody lays off", () => {
    const closed = (score: number) =>
      close(
        ready("S1 B1 O1 S2 S3 S4 S5", "C1 S6 O2 O6 B12 C12 O11", "B7", {
          scores: { p1: score, p2: 50 },
        }),
        "B7",
      );
    const state = closed(30);
    expect(state.result).toMatchObject({ kind: "seven", laid: [] });
    expect(state.scores.p1).toBe(40);
    expect(state.result!.change.p2).toBe(-(1 + 6 + 2 + 6 + 10 + 10 + 10));
    expect(closed(45).scores.p1).toBe(50);
    expect(closed(50).result!.change.p1).toBe(0);
  });

  it("wins the match at once with seven in one run, even behind", () => {
    const state = close(
      ready("C1 C2 C3 C4 C5 C6 C7", "S1 S2 S3 B1 B2 B3 O12", "B7", {
        scores: { p1: 3, p2: 50 },
      }),
      "B7",
    );
    expect(state.result!.kind).toBe("run");
    expect([state.phase, state.winner, state.turn]).toEqual(["over", "p1", null]);
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.legalActions!(state, "p1")).toEqual([]);
  });

  it("ends the match when someone reaches 0, showing no score below it", () => {
    const state = close(
      ready("S1 B1 O1 S2 S3 S4 C5", "S10 S12 B10 B12 O2 O6 C12", "B7", {
        scores: { p1: 20, p2: 8 },
      }),
      "B7",
    );
    expect([state.winner, state.scores.p2 < 0]).toEqual(["p1", true]);
    expect(core.score!(state)).toEqual({ p1: 15, p2: 0 });
    expect(core.view(state, "p2").scores).toEqual({ p1: 15, p2: 0 });
  });

  it.each([
    [{ p1: 1, p2: 5 }, { p1: -4, p2: -45 }, "p1"],
    [{ p1: 3, p2: 48 }, { p1: -2, p2: -2 }, "draw"],
  ] as const)("compares scores below 0 from %o", (scores, after, winner) => {
    // p1 loses 5 and p2, with nothing grouped, 50.
    const state = close(
      ready("S1 B1 O1 S2 S3 S4 C5", "O2 O6 O10 O11 S10 S12 C2", "C12", { scores: { ...scores } }),
      "C12",
    );
    expect([state.scores, state.phase, state.winner]).toEqual([after, "over", winner]);
  });

  it("ends after the tenth deal with the higher score, or a draw", () => {
    // p1 loses 5 and p2 loses 22.
    const tenth = (p1: number) =>
      close(
        ready("S1 B1 O1 S2 S3 S4 C5", "O2 C1 B5 B6 B7 O10 O11", "C12", {
          deal: 10,
          scores: { p1, p2: 50 },
        }),
        "C12",
      );
    expect(tenth(40).winner).toBe("p1");
    expect(tenth(20).winner).toBe("p2");
    expect(tenth(33).winner).toBe("draw");
  });

  it("hands the next deal to the other starter", () => {
    const state = close(ready("S1 B1 O1 S2 S3 S4 C5", "C1 O2 O6 S10 B12 C12 O11", "B7"), "B7");
    expect(state.turn).toBe("p1");
    const next = step(state, { type: "next" });
    expect([next.deal, next.starter, next.turn, next.turns]).toEqual([2, "p2", "p2", 0]);
    expect(next.scores).toEqual(state.scores);
    expect(next.result).toBeNull();
  });
});

describe("128 rummy empty stock", () => {
  const empty = (renewed: boolean) => {
    const state = deal("S1 B1 O1 S2 S3 S4 C5", "C1 O2 O6 S10 B12 C12 O11", { turns: 4 });
    return { ...state, stock: [], pile: [...state.stock, ...state.pile], renewed };
  };

  it("shuffles the discards under the top one into a new stock, once", () => {
    const before = empty(false);
    const state = take(before);
    expect([state.renewed, state.pile]).toEqual([true, before.pile.slice(-1)]);
    expect(state.stock).toHaveLength(before.pile.length - 2);
    expect(held(state).sort((a, b) => a - b)).toEqual(ALL);
  });

  it("ends the deal when a turn starts with no stock a second time", () => {
    const state = { ...empty(true), stock: [card("B7")] };
    state.pile = state.pile.filter((c) => c !== card("B7"));
    const ended = drop(take(state), "B7");
    expect(ended.result).toMatchObject({ closer: null, kind: "stock", laid: [] });
    expect(ended.result!.change).toEqual({ p1: -5, p2: -49 });
    expect([ended.phase, ended.scores.p1]).toEqual(["summary", 45]);
  });
});

/** The same state with the other hand's unknown cards and the stock swapped among themselves. */
function swapped(state: RummyState, seat: Seat, seed: number): RummyState {
  const them = otherSeat(seat);
  const rng = makeRng(seed);
  const known = state.known[them];
  const hidden = rng.shuffle([
    ...state.stock,
    ...state.hands[them].filter((c) => !known.includes(c)),
  ]);
  const take = state.hands[them].length - known.length;
  return {
    ...state,
    hands: { ...state.hands, [them]: [...known, ...hidden.slice(0, take)] },
    stock: hidden.slice(take),
  };
}

const states = Array.from({ length: 12 }, (_, seed) => play(seed + 1))
  .flat()
  .filter((state) => state.phase === "play");

describe("128 rummy hidden information", () => {
  it("shows and plays the same whatever the other hand and the stock hold", () => {
    expect(states.length).toBeGreaterThan(200);
    for (let i = 0; i < 200; i++) {
      const state = states[i * Math.floor(states.length / 200)]!;
      const seat = state.turn!;
      const other = swapped(state, seat, i + 1);
      expect(core.view(other, seat)).toEqual(core.view(state, seat));
      for (const level of BOT_LEVELS)
        expect(rummyBot.pick(core.view(other, seat), makeRng(i), level)).toEqual(
          rummyBot.pick(core.view(state, seat), makeRng(i), level),
        );
    }
  });

  it("names every key of the view", () => {
    expect(Object.keys(core.view(fresh(), "p1")).sort()).toEqual(
      [
        ...["canClose", "deal", "hand", "known", "last", "phase", "pile", "renewed", "result"],
        ...["scores", "sizes", "starter", "step", "stock", "taken", "turn", "turns", "winner"],
        "you",
      ].sort(),
    );
  });

  it("never sends the other hand before the deal ends, nor a card drawn from the stock", () => {
    for (const state of states)
      for (const seat of ["p1", "p2"] as const) {
        const them = otherSeat(seat);
        const view = core.view(state, seat);
        const named = new Set([...view.hand, ...view.pile, ...view.known, view.last?.card]);
        for (const c of state.hands[them])
          if (!state.known[them].includes(c)) expect(named).not.toContain(c);
        expect(view.result).toBeNull();
        expect(view.stock).toBe(state.stock.length);
        if (state.last?.kind === "stock") expect(view.last?.card).toBeNull();
        if (state.turn !== seat) expect([view.taken, view.canClose]).toEqual([null, []]);
      }
  });
});

describe("128 rummy matches", () => {
  it("ends 200 random games with every card in one place, without changing its input", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = makeRng(seed);
      let state = fresh(seed % 2 ? "p1" : "p2", seed);
      let actions = 0;
      for (; !state.winner && actions < 4000; actions++) {
        const seat = state.turn!;
        const moves = core.legalActions!(state, seat) as RummyAction[];
        // Close whenever possible, or a random player would hardly ever end a deal.
        const closing = moves.filter((move) => move.type === "close");
        const action = closing.length ? rng.pick(closing) : rng.pick(moves);
        expect(core.isLegal(state, seat, action)).toBe(true);
        const before = seed <= 5 ? JSON.stringify(state) : null;
        const next = core.apply(state, seat, action, { rng });
        if (before) expect(JSON.stringify(state)).toBe(before);
        expect(held(next).sort((a, b) => a - b)).toEqual(ALL);
        state = next;
      }
      expect(state.winner).not.toBeNull();
      expect(state.deal).toBeLessThanOrEqual(10);
    }
  });

  it("plays the same game from the same seed, and takes any options", () => {
    expect(play(7).at(-1)).toEqual(play(7).at(-1));
    const init = (options: Record<string, unknown>) =>
      core.init({
        seed: 1,
        options,
        rng: makeRng(1),
        firstSeat: "p1",
        mode: "friend",
        level: null,
      });
    expect(init({ rules: "br" })).toEqual(init({}));
  });
});
