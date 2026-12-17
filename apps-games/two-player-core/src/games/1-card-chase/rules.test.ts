import { describe, expect, it } from "vitest";
import { stackedDeck } from "../../kits/card";
import { DECK_SIZE, DRAW_CAP, movesOf } from "./index";
import {
  act,
  BACK,
  core,
  drawing,
  fresh,
  HOME,
  holding,
  LAUNCH,
  makeRng,
  pawnsOf,
  SWAP,
  step,
} from "./test-helpers";

const EMPTY = pawnsOf([0, 0, 0], [0, 0, 0]);

describe("1 card chase: setup and draw", () => {
  it("starts with 3 base pawns each, a shuffled 40-card deck and the first seat to draw", () => {
    const state = fresh(3, "p2");
    expect(state.pawns).toEqual(EMPTY);
    expect(state.deck.draw).toHaveLength(DECK_SIZE);
    expect(state.turn).toBe("p2");
    expect(core.actor(state)).toBe("p2");
    expect(state.phase).toBe("draw");
    expect(core.outcome(state)).toBeNull();
    expect(fresh(3)).toEqual(fresh(3));
    expect(fresh(3).deck.draw).not.toEqual(fresh(4).deck.draw);
  });

  it("lets only the seat on turn draw, and only before a card is shown", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "draw" })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "draw" })).toBe(false);
    expect(core.legalActions?.(state, "p1")).toEqual([{ type: "draw" }]);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
    const held = holding(step(5), pawnsOf([10, 0, 0], EMPTY.p2));
    expect(core.isLegal(held, "p1", { type: "draw" })).toBe(false);
  });

  it("shows the drawn card and waits for a move when one is possible", () => {
    const state = drawing([step(5), step(3)], pawnsOf([10, 0, 0], EMPTY.p2));
    const next = act(state, "p1", { type: "draw" });
    expect(next.shown).toEqual(step(5));
    expect(next.shownBy).toBe("p1");
    expect(next.phase).toBe("move");
    expect(next.turn).toBe("p1");
    expect(next.draws).toEqual({ p1: 1, p2: 0 });
    expect(next.deck.draw).toHaveLength(1);
    expect(core.legalActions?.(next, "p1")).toEqual([{ type: "move", pawn: 0 }]);
    expect(movesOf(next, "p2")).toEqual([]);
  });

  it("passes the turn by itself when the drawn card has no legal move", () => {
    const state = drawing([step(5)], EMPTY);
    const next = act(state, "p1", { type: "draw" });
    expect(next.turn).toBe("p2");
    expect(next.phase).toBe("draw");
    expect(next.shown).toEqual(step(5));
    expect(next.last).toMatchObject({ seat: "p1", kind: "pass", pawn: null });
    expect(next.deck.discard).toEqual([step(5)]);
  });

  it("reshuffles the discard pile when the deck runs out", () => {
    const state = drawing([], pawnsOf([10, 0, 0], EMPTY.p2), "p1", {
      deck: { draw: [], discard: [step(3), step(1)] },
    });
    const next = act(state, "p1", { type: "draw" });
    expect(next.shown).not.toBeNull();
    expect(next.deck.discard).toEqual([]);
    expect(next.deck.draw).toHaveLength(1);
  });

  it("throws when both piles are empty", () => {
    const state = drawing([], EMPTY, "p1", { deck: stackedDeck([]) });
    expect(() => core.apply(state, "p1", { type: "draw" }, { rng: makeRng(1) })).toThrow(/empty/);
  });
});

describe("1 card chase: playing the shown card", () => {
  it("moves a pawn and passes the turn", () => {
    const state = holding(step(5), pawnsOf([10, 0, 0], EMPTY.p2));
    const next = act(state, "p1", { type: "move", pawn: 0 });
    expect(next.pawns.p1).toEqual([15, 0, 0]);
    expect(next.turn).toBe("p2");
    expect(next.phase).toBe("draw");
    expect(next.deck.discard).toEqual([step(5)]);
    expect(next.last).toMatchObject({
      seat: "p1",
      kind: "move",
      pawn: 0,
      from: 10,
      to: 15,
      bumped: null,
    });
    expect(state.pawns.p1).toEqual([10, 0, 0]);
  });

  it("records a bump in the last play", () => {
    const state = holding(step(5), pawnsOf([16, 0, 0], [1, 0, 0]));
    const next = act(state, "p1", { type: "move", pawn: 0 });
    expect(next.pawns.p2).toEqual([0, 0, 0]);
    expect(next.last?.bumped).toBe(0);
  });

  it("gives a second draw after a 2, once per turn", () => {
    const state = holding(step(2), pawnsOf([10, 0, 0], EMPTY.p2));
    const again = act(state, "p1", { type: "move", pawn: 0 });
    expect(again.turn).toBe("p1");
    expect(again.phase).toBe("draw");
    expect(again.extra).toBe(true);
    const second: typeof again = { ...again, deck: stackedDeck([step(2), step(3)]) };
    const drawn = act(second, "p1", { type: "draw" });
    const played = act(drawn, "p1", { type: "move", pawn: 0 });
    expect(played.turn).toBe("p2");
    expect(played.extra).toBe(false);
  });

  it("launches with a 2 and still gets the extra draw", () => {
    const next = act(holding(step(2), EMPTY), "p1", { type: "move", pawn: 2 });
    expect(next.pawns.p1).toEqual([0, 0, 1]);
    expect(next.turn).toBe("p1");
  });

  it("plays a Swap, a Launch and a Back 3", () => {
    const swapped = act(holding(SWAP, pawnsOf([5, 0, 0], [30, 0, 0])), "p1", {
      type: "swap",
      pawn: 0,
      rival: 0,
    });
    expect(swapped.pawns).toEqual(pawnsOf([10, 0, 0], [25, 0, 0]));
    expect(swapped.last?.kind).toBe("swap");
    const launched = act(holding(LAUNCH, EMPTY), "p1", { type: "move", pawn: 0 });
    expect(launched.pawns.p1).toEqual([1, 0, 0]);
    const back = act(holding(BACK, pawnsOf([10, 0, 0], EMPTY.p2)), "p1", { type: "move", pawn: 0 });
    expect(back.pawns.p1).toEqual([7, 0, 0]);
  });

  it("rejects illegal and malformed actions without changing the state", () => {
    const state = holding(step(5), pawnsOf([10, 0, 0], EMPTY.p2));
    const bad = [
      { type: "move", pawn: 1 }, // base pawn cannot move 5
      { type: "move", pawn: 3 },
      { type: "move", pawn: -1 },
      { type: "move", pawn: 0.5 },
      { type: "swap", pawn: 0, rival: 0 },
      { type: "teleport" },
      null,
    ];
    for (const action of bad) expect(core.isLegal(state, "p1", action as never)).toBe(false);
    expect(core.isLegal(state, "p2", { type: "move", pawn: 0 })).toBe(false);
    expect(core.isLegal(state, "p3" as never, { type: "move", pawn: 0 })).toBe(false);
    expect(() => core.apply(state, "p1", { type: "move", pawn: 1 }, { rng: makeRng(1) })).toThrow(
      /cannot play/,
    );
    const swapState = holding(SWAP, pawnsOf([5, 0, 0], [30, 0, 0]));
    for (const action of [
      { type: "swap", pawn: 1, rival: 0 },
      { type: "swap", pawn: 0, rival: 1 },
      { type: "swap", pawn: 0, rival: 9 },
      { type: "swap", pawn: 9, rival: 0 },
      { type: "move", pawn: 0 },
    ]) {
      expect(core.isLegal(swapState, "p1", action as never)).toBe(false);
    }
    expect(core.legalActions?.(swapState, "p1")).toEqual([{ type: "swap", pawn: 0, rival: 0 }]);
  });

  it("lists distinct launches only, and nothing without a shown card", () => {
    const state = holding(step(1), EMPTY);
    expect(core.legalActions?.(state, "p1")).toEqual([{ type: "move", pawn: 0 }]);
    expect(core.isLegal(state, "p1", { type: "move", pawn: 2 })).toBe(true);
    expect(core.legalActions?.({ ...state, shown: null }, "p1")).toEqual([]);
  });
});

describe("1 card chase: the end of a race", () => {
  it("is won by the first seat with all three pawns in the castle", () => {
    const state = holding(step(1), pawnsOf([HOME, HOME, 44], EMPTY.p2));
    const done = act(state, "p1", { type: "move", pawn: 2 });
    expect(done.winner).toBe("p1");
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.actor(done)).toBeNull();
    expect(core.legalActions?.(done, "p1")).toEqual([]);
    expect(core.isLegal(done, "p2", { type: "draw" })).toBe(false);
    const second = holding(step(1), pawnsOf(EMPTY.p1, [HOME, HOME, 44]), "p2");
    expect(core.outcome(act(second, "p2", { type: "move", pawn: 2 }))).toEqual({ winner: "p2" });
  });

  it("does not end while a pawn is still out", () => {
    const state = holding(step(1), pawnsOf([HOME, 44, 10], EMPTY.p2));
    expect(act(state, "p1", { type: "move", pawn: 1 }).winner).toBeNull();
  });

  it("lets the leader on total progress win after both seats drew 90 cards", () => {
    const base = drawing([step(5)], EMPTY, "p2", { draws: { p1: DRAW_CAP, p2: DRAW_CAP - 1 } });
    const behind = { ...base, pawns: pawnsOf([20, 0, 0], [10, 0, 0]) };
    const done = act(behind, "p2", { type: "draw" });

    expect(done.draws.p2).toBe(DRAW_CAP);
    const finished = act(done, "p2", { type: "move", pawn: 0 });
    expect(finished.winner).toBe("p1");
  });

  it("gives the cap to the seat ahead, or a draw on equal progress", () => {
    const p2Ahead = holding(step(5), pawnsOf([5, 0, 0], [20, 0, 0]), "p2", {
      draws: { p1: DRAW_CAP, p2: DRAW_CAP },
    });
    expect(act(p2Ahead, "p2", { type: "move", pawn: 0 }).winner).toBe("p2");
    const tied = holding(step(5), pawnsOf([30, 0, 0], [25, 0, 0]), "p2", {
      draws: { p1: DRAW_CAP, p2: DRAW_CAP },
    });
    const result = act(tied, "p2", { type: "move", pawn: 0 });
    expect(result.winner).toBe("draw");
    expect(core.outcome(result)).toEqual({ winner: "draw" });
  });

  it("keeps playing while one seat is under the cap", () => {
    const state = holding(step(5), pawnsOf([5, 0, 0], [20, 0, 0]), "p2", {
      draws: { p1: DRAW_CAP - 1, p2: DRAW_CAP },
    });
    expect(act(state, "p2", { type: "move", pawn: 0 }).winner).toBeNull();
  });

  it("reports total progress as the score", () => {
    expect(core.score?.(holding(step(1), pawnsOf([5, 6, 0], [45, 0, 1])))).toEqual({
      p1: 11,
      p2: 46,
    });
  });
});

describe("1 card chase: view", () => {
  it("shows the shown card, the discard pile and the deck size, never the deck order", () => {
    const state = drawing([step(5), step(3), BACK], pawnsOf([10, 0, 0], EMPTY.p2));
    const drawn = act(state, "p1", { type: "draw" });
    const view = core.view(drawn, "p2");
    expect(view.you).toBe("p2");
    expect(view.shown).toEqual(step(5));
    expect(view.deckLeft).toBe(2);
    expect(view.discard).toEqual([]);
    expect(view.pawns).toEqual(drawn.pawns);
    expect(Object.keys(view)).not.toContain("deck");
    expect(JSON.stringify(view)).not.toContain('"draw"');
  });
});

describe("1 card chase: determinism", () => {
  it("gives the same game for the same seed and the same actions", () => {
    const run = () => {
      let state = fresh(9);
      for (let i = 0; i < 60 && state.winner === null; i += 1) {
        const moves = core.legalActions?.(state, state.turn) ?? [];
        state = act(state, state.turn, moves[moves.length - 1] as never, i);
      }
      return state;
    };
    expect(run()).toEqual(run());
  });
});
