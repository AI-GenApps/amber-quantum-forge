import { describe, expect, it } from "vitest";
import { findTrios } from "./cards";
import {
  CLAIM_TICKS,
  FADE_TICKS,
  MAX_TABLE,
  POINTS_TO_WIN,
  REOPEN_TICKS,
  START_CARDS,
  type TriState,
} from "./index";
import { advance, claimAndPick, core, fresh, missOf, play, trioOf } from "./test-helpers";

const withTable = (
  table: readonly number[],
  deck: readonly number[] = [],
  extra: Partial<TriState> = {},
): TriState => ({
  ...fresh(),
  table,
  deck,
  over: findTrios(table).length === 0,
  ...extra,
});

describe("7 tri-match: setup", () => {
  it("deals 12 cards (more only when none of them makes a trio) and keeps the deck whole", () => {
    for (let seed = 1; seed <= 40; seed += 1) {
      const state = fresh(seed);
      expect(state.table.length).toBeGreaterThanOrEqual(START_CARDS);
      expect(state.table.length).toBeLessThanOrEqual(MAX_TABLE);
      expect(state.table.length + state.deck.length).toBe(81);
      expect(new Set([...state.table, ...state.deck]).size).toBe(81);
      expect(findTrios(state.table).length).toBeGreaterThan(0);
      expect(core.actor(state)).toBe("both");
      expect(core.outcome(state)).toBeNull();
    }
  });

  it("is deterministic for a seed and differs between seeds", () => {
    expect(fresh(5)).toEqual(fresh(5));
    expect(fresh(5).table).not.toEqual(fresh(6).table);
  });

  it("deals three more when the dealt cards hold no trio", () => {
    // Find a seed whose first 12 cards have no trio, the case the extra deal covers.
    let found = false;
    for (let seed = 1; seed <= 3000 && !found; seed += 1) {
      const state = fresh(seed);
      if (state.table.length > START_CARDS) {
        found = true;
        expect(state.table.length % 3).toBe(0);
      }
    }
    expect(found).toBe(true);
  });
});

describe("7 tri-match: claiming", () => {
  it("lets either seat claim an open table, and only one", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "claim" })).toBe(true);
    expect(core.isLegal(state, "p2", { type: "claim" })).toBe(true);
    const claimed = play(state, "p2", { type: "claim" });
    expect(claimed.claim).toEqual({ seat: "p2", left: CLAIM_TICKS, picks: [] });
    expect(core.isLegal(claimed, "p1", { type: "claim" })).toBe(false);
    expect(core.isLegal(claimed, "p2", { type: "claim" })).toBe(false);
  });

  it("accepts picks only from the claiming seat, in range, and not twice", () => {
    const claimed = play(fresh(), "p1", { type: "claim" });
    expect(core.isLegal(claimed, "p2", { type: "pick", card: 0 })).toBe(false);
    expect(core.isLegal(claimed, "p1", { type: "pick", card: -1 })).toBe(false);
    expect(core.isLegal(claimed, "p1", { type: "pick", card: claimed.table.length })).toBe(false);
    expect(core.isLegal(claimed, "p1", { type: "pick", card: 0.5 })).toBe(false);
    expect(core.isLegal(claimed, "p1", { type: "unpick", card: 0 })).toBe(false);
    const one = play(claimed, "p1", { type: "pick", card: 0 });
    expect(core.isLegal(one, "p1", { type: "pick", card: 0 })).toBe(false);
    expect(core.isLegal(one, "p1", { type: "unpick", card: 0 })).toBe(true);
    expect(play(one, "p1", { type: "unpick", card: 0 }).claim?.picks).toEqual([]);
  });

  it("rejects picks without a claim, unknown actions and unknown seats", () => {
    const state = fresh();
    expect(core.isLegal(state, "p1", { type: "pick", card: 0 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "unpick", card: 0 })).toBe(false);
    expect(core.isLegal(state, "p1", { type: "grab" } as never)).toBe(false);
    expect(core.isLegal(state, "p1", null as never)).toBe(false);
    expect(core.isLegal(state, "p3" as never, { type: "claim" })).toBe(false);
    expect(() =>
      core.apply(state, "p1", { type: "pick", card: 0 }, { rng: undefined as never }),
    ).toThrow(/cannot play/);
  });

  it("scores a valid trio, replaces its cards in place and reopens at once", () => {
    const state = fresh(2);
    const trio = trioOf(state);
    const before = state.table;
    const after = claimAndPick(state, "p1", trio);
    expect(after.scores).toEqual({ p1: 1, p2: 0 });
    expect(after.claim).toBeNull();
    expect(after.cooldown).toBe(0);
    expect(after.fade).toBe(FADE_TICKS);
    expect(after.lastResult).toMatchObject({ seat: "p1", ok: true });
    if (before.length === START_CARDS) {
      expect(after.table.length).toBeGreaterThanOrEqual(START_CARDS);
      expect(after.deck.length).toBeLessThanOrEqual(state.deck.length - 3);
    }
    expect(core.isLegal(after, "p2", { type: "claim" })).toBe(true);
    expect(advance(after, FADE_TICKS).fade).toBe(0);
  });

  it("costs a point for a wrong trio but never goes below zero, then locks the table for 0.6 s", () => {
    const state = fresh(3);
    const wrong = claimAndPick(state, "p1", missOf(state));
    expect(wrong.scores).toEqual({ p1: 0, p2: 0 });
    expect(wrong.table).toEqual(state.table);
    expect(wrong.cooldown).toBe(REOPEN_TICKS);
    expect(wrong.lastResult).toMatchObject({ seat: "p1", ok: false });
    expect(core.isLegal(wrong, "p1", { type: "claim" })).toBe(false);
    const reopened = advance(wrong, REOPEN_TICKS);
    expect(core.isLegal(reopened, "p2", { type: "claim" })).toBe(true);

    const scored = { ...state, scores: { p1: 2, p2: 0 } };
    const minus = claimAndPick(scored, "p1", missOf(scored));
    expect(minus.scores.p1).toBe(1);
  });

  it("charges a point when the 4 s run out and ends the claim", () => {
    const state = { ...fresh(4), scores: { p1: 0, p2: 3 } };
    const claimed = play(state, "p2", { type: "claim" }, { type: "pick", card: 0 });
    const almost = advance(claimed, CLAIM_TICKS - 1);
    expect(almost.claim?.left).toBe(1);
    const late = advance(almost, 1);
    expect(late.claim).toBeNull();
    expect(late.scores.p2).toBe(2);
    expect(late.cooldown).toBe(REOPEN_TICKS);
    expect(late.table).toEqual(state.table);
  });

  it("does not replace cards when more than 12 are out, so the table shrinks back", () => {
    let checked = 0;
    for (let seed = 1; seed <= 30 && checked < 5; seed += 1) {
      const base = fresh(seed);
      if (base.table.length !== START_CARDS) continue;
      const table = [...base.table, ...base.deck.slice(0, 3)];
      const state = withTable(table, base.deck.slice(3));
      const trio = trioOf(state);
      const kept = table.filter((_, i) => !trio.includes(i));
      if (!findTrios(kept).length) continue;
      const after = claimAndPick(state, "p2", trio);
      expect(after.table).toEqual(kept);
      expect(after.deck).toEqual(base.deck.slice(3));
      checked += 1;
    }
    expect(checked).toBe(5);
  });
});

describe("7 tri-match: round end", () => {
  it("is won by the first seat to 6 points", () => {
    let state = { ...fresh(7), scores: { p1: POINTS_TO_WIN - 1, p2: 2 } };
    state = claimAndPick(state, "p1", trioOf(state));
    expect(state.winner).toBe("p1");
    expect(core.outcome(state)).toEqual({ winner: "p1" });
    expect(core.actor(state)).toBeNull();
    expect(core.legalActions?.(state, "p1")).toEqual([]);
    expect(core.isLegal(state, "p2", { type: "claim" })).toBe(false);
    expect(advance(state, 5)).toBe(state);

    let second = { ...fresh(8), scores: { p1: 1, p2: POINTS_TO_WIN - 1 } };
    second = claimAndPick(second, "p2", trioOf(second));
    expect(core.outcome(second)).toEqual({ winner: "p2" });
  });

  it("ends when the deck is empty and no trio is left: higher score wins", () => {
    const seed = fresh(9);
    const [a, b, c] = trioOf(seed).map((i) => seed.table[i] as number) as [number, number, number];
    const state = withTable([a, b, c], [], { scores: { p1: 2, p2: 1 } });
    expect(state.over).toBe(false);
    const done = claimAndPick(state, "p1", [0, 1, 2]);
    expect(done.table).toEqual([]);
    expect(done.over).toBe(true);
    expect(core.outcome(done)).toEqual({ winner: "p1" });
    expect(core.score?.(done)).toEqual({ p1: 3, p2: 1 });
  });

  it("is a draw when the deck runs out with equal scores", () => {
    const seed = fresh(10);
    const [a, b, c] = trioOf(seed).map((i) => seed.table[i] as number) as [number, number, number];
    const state = withTable([a, b, c], [], { scores: { p1: 0, p2: 1 } });
    const done = claimAndPick(state, "p1", [0, 1, 2]);
    expect(done.scores).toEqual({ p1: 1, p2: 1 });
    expect(core.outcome(done)).toEqual({ winner: "draw" });
  });

  it("lets the seat behind win when the table runs out", () => {
    const seed = fresh(11);
    const [a, b, c] = trioOf(seed).map((i) => seed.table[i] as number) as [number, number, number];
    const state = withTable([a, b, c], [], { scores: { p1: 0, p2: 5 } });
    const done = claimAndPick(state, "p1", [0, 1, 2]);
    expect(core.outcome(done)).toEqual({ winner: "p2" });
  });

  it("does not let a claim open once the table is out of trios", () => {
    const state = withTable([0, 1, 3], [], { over: true });
    expect(core.isLegal(state, "p1", { type: "claim" })).toBe(false);
  });
});

describe("7 tri-match: view and legal actions", () => {
  it("shows the table and claim but never the deck order", () => {
    const state = play(fresh(), "p2", { type: "claim" });
    const view = core.view(state, "p1");
    expect(view.you).toBe("p1");
    expect(view.table).toEqual(state.table);
    expect(view.deckLeft).toBe(state.deck.length);
    expect(view.claim?.seat).toBe("p2");
    expect(Object.keys(view)).not.toContain("deck");
  });

  it("lists claim when open, and only the claimant's picks during a claim", () => {
    const state = fresh();
    expect(core.legalActions?.(state, "p1")).toEqual([{ type: "claim" }]);
    const claimed = play(state, "p1", { type: "claim" }, { type: "pick", card: 1 });
    expect(core.legalActions?.(claimed, "p2")).toEqual([]);
    const mine = core.legalActions?.(claimed, "p1") ?? [];
    expect(mine).toHaveLength(claimed.table.length);
    expect(mine[1]).toEqual({ type: "unpick", card: 1 });
    for (const action of mine) expect(core.isLegal(claimed, "p1", action)).toBe(true);
  });

  it("is deterministic: the same inputs give the same states", () => {
    const run = () => {
      const state = fresh(12);
      return claimAndPick(state, "p2", trioOf(state));
    };
    expect(run()).toEqual(run());
  });
});
