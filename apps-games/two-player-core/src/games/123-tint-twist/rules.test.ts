import { describe, expect, it } from "vitest";
import { DECK, face, worth } from "./deck";
import {
  allCards,
  BLOOM,
  EVERY_CARD,
  fresh,
  id,
  makeRng,
  NIGHT,
  play,
  SUN,
  table,
  WAVE,
} from "./helpers.testkit";
import { core, meta } from "./index";
import { fits, lays } from "./rules";
import type { TintAction, TintState } from "./types";

const apply = (state: TintState, action: TintAction, seed = 1) =>
  core.apply(state, state.turn ?? "p1", action, { rng: makeRng(seed) });
const legal = (state: TintState) => core.legalActions?.(state, state.turn ?? "p1") ?? [];
const lay = (card: number, color?: number): TintAction =>
  color === undefined ? { type: "lay", card } : { type: "lay", card, color };

/** Two spare cards so that laying one never ends the deal by itself. */
const held = (...cards: number[]) => [...cards, id(NIGHT, 2), id(NIGHT, 3)];

describe("123 tint twist: deck and deal", () => {
  it("has 88 cards: twenty of each colour, four Any and four Any +3", () => {
    expect(DECK).toBe(88);
    const faces = EVERY_CARD.map(face);
    for (let color = 0; color < 4; color++) {
      const mine = faces.filter((f) => f.color === color);
      expect(mine).toHaveLength(20);
      for (let n = 1; n <= 8; n++) expect(mine.filter((f) => f.value === n)).toHaveLength(2);
      expect(mine.filter((f) => f.kind === "skip")).toHaveLength(1);
      expect(mine.filter((f) => f.kind === "return")).toHaveLength(1);
      expect(mine.filter((f) => f.kind === "add2")).toHaveLength(2);
    }
    expect(faces.filter((f) => f.kind === "any")).toHaveLength(4);
    expect(faces.filter((f) => f.kind === "any3")).toHaveLength(4);
    expect([id(SUN, 5), id(SUN, "skip"), id(SUN, "add2"), id(0, "any3")].map(worth)).toEqual([
      5, 10, 10, 20,
    ]);
    expect(meta).toMatchObject({ id: 123, slug: "tint-twist", name: "Tint Twist" });
    expect(core.id).toBe("123-tint-twist");
  });

  it("deals seven each and starts the discards with a number card", () => {
    for (let seed = 1; seed <= 100; seed++) {
      const state = fresh("p2", seed);
      expect(state.hands.p1).toHaveLength(7);
      expect(state.hands.p2).toHaveLength(7);
      expect(state.played).toHaveLength(1);
      expect(face(state.played[0] as number).kind).toBe("number");
      expect(state.color).toBe(face(state.played[0] as number).color);
      expect(state.pile).toHaveLength(73);
      expect(allCards(state)).toEqual(EVERY_CARD);
      expect([state.turn, state.starter, state.deal]).toEqual(["p2", "p2", 1]);
    }
  });
});

describe("123 tint twist: what fits", () => {
  it("matches the colour, the number or the symbol", () => {
    const hand = held();
    expect(fits(id(SUN, 8), hand, id(SUN, 1), SUN)).toBe(true);
    expect(fits(id(WAVE, 1), hand, id(SUN, 1), SUN)).toBe(true);
    expect(fits(id(WAVE, 2), hand, id(SUN, 1), SUN)).toBe(false);
    expect(fits(id(WAVE, "skip"), hand, id(SUN, "skip"), SUN)).toBe(true);
    expect(fits(id(WAVE, "return"), hand, id(SUN, "skip"), SUN)).toBe(false);
    expect(fits(id(WAVE, "add2"), hand, id(SUN, "add2"), SUN)).toBe(true);
  });

  it("matches only the chosen colour or another Any card after an Any card", () => {
    const hand = held();
    for (const top of [id(0, "any"), id(0, "any3")]) {
      expect(fits(id(BLOOM, 4), hand, top, BLOOM)).toBe(true);
      expect(fits(id(WAVE, 4), hand, top, BLOOM)).toBe(false);
      expect(fits(id(WAVE, "skip"), hand, top, BLOOM)).toBe(false);
      expect(fits(id(0, "any", 1), hand, top, BLOOM)).toBe(true);
    }
  });

  it("allows Any +3 only without a card of the current colour, and Any always", () => {
    const any3 = id(0, "any3"),
      any = id(0, "any");
    expect(fits(any3, [any3, id(SUN, 5)], id(SUN, 1), SUN)).toBe(false);
    expect(fits(any3, [any3, id(WAVE, 1)], id(SUN, 1), SUN)).toBe(true);
    expect(fits(any, [any, id(SUN, 5)], id(SUN, 1), SUN)).toBe(true);
  });

  it("offers each Any card in all four colours, lays by card id, then draw", () => {
    const state = table({ hands: { p1: [id(0, "any"), id(SUN, 3)], p2: held() } });
    expect(legal(state)).toEqual([
      lay(id(SUN, 3)),
      lay(id(0, "any"), 0),
      lay(id(0, "any"), 1),
      lay(id(0, "any"), 2),
      lay(id(0, "any"), 3),
      { type: "draw" },
    ]);
    expect(JSON.stringify(legal(state)[1])).toBe('{"type":"lay","card":80,"color":0}');
    expect(core.isLegal(state, "p1", lay(id(0, "any")))).toBe(false);
    expect(core.isLegal(state, "p1", lay(id(SUN, 3), 1))).toBe(false);
    expect(core.isLegal(state, "p1", { type: "pass" })).toBe(false);
    expect(core.legalActions?.(state, "p2")).toEqual([]);
    expect(core.isLegal(state, "p2", { type: "draw" })).toBe(false);
  });
});

describe("123 tint twist: a turn", () => {
  it("passes the turn after a number card and takes its colour", () => {
    const next = apply(table({ hands: { p1: held(id(WAVE, 1)), p2: held() } }), lay(id(WAVE, 1)));
    expect([next.turn, next.color, next.played.at(-1)]).toEqual(["p2", WAVE, id(WAVE, 1)]);
    expect(next.last).toEqual({
      seat: "p1",
      kind: "lay",
      card: id(WAVE, 1),
      color: WAVE,
      added: 0,
    });
  });

  it.each(["skip", "return"] as const)("gives another turn after %s", (kind) => {
    const card = id(SUN, kind);
    const next = apply(table({ hands: { p1: held(card), p2: held() } }), lay(card));
    expect([next.turn, next.hands.p2.length, next.last?.added]).toEqual(["p1", 2, 0]);
  });

  it("makes the other player take two after Add 2, with no answer", () => {
    const card = id(SUN, "add2");
    const state = table({ hands: { p1: held(card), p2: held(id(WAVE, "add2")) } });
    const next = apply(state, lay(card));
    expect([next.turn, next.hands.p2.length, next.last?.added]).toEqual(["p1", 5, 2]);
    expect(next.pile).toHaveLength(2);
  });

  it("chooses a colour with Any, which may be the current one, and passes the turn", () => {
    const state = table({ hands: { p1: held(id(0, "any")), p2: held() } });
    for (const color of [SUN, BLOOM]) {
      const next = apply(state, lay(id(0, "any"), color));
      expect([next.turn, next.color, next.hands.p2.length]).toEqual(["p2", color, 2]);
    }
  });

  it("chooses a colour, adds three and moves again after Any +3", () => {
    const state = table({ hands: { p1: held(id(0, "any3")), p2: held() } });
    const next = apply(state, lay(id(0, "any3"), WAVE));
    expect([next.turn, next.color, next.hands.p2.length, next.last?.added]).toEqual([
      "p1",
      WAVE,
      5,
      3,
    ]);
  });

  it("lets a player draw while holding a card that fits", () => {
    const state = table({ hands: { p1: [id(SUN, 5)], p2: held() } });
    expect(core.isLegal(state, "p1", { type: "draw" })).toBe(true);
  });

  it("after a draw that fits, allows only that card or a pass", () => {
    const state = table({
      hands: { p1: [id(SUN, 5)], p2: held() },
      pile: [id(SUN, 6)],
    });
    const next = apply(state, { type: "draw" });
    expect([next.turn, next.drawn]).toEqual(["p1", id(SUN, 6)]);
    expect(legal(next)).toEqual([lay(id(SUN, 6)), { type: "pass" }]);
    expect(next.last).toEqual({ seat: "p1", kind: "draw", card: null, color: null, added: 0 });
    const passed = apply(next, { type: "pass" });
    expect([passed.turn, passed.drawn, passed.passes]).toEqual(["p2", null, 0]);
    expect(core.view(next, "p1").drawn).toBe(id(SUN, 6));
    expect(core.view(next, "p2").drawn).toBeNull();
  });

  it("ends the turn by itself when the drawn card does not fit", () => {
    const state = table({ hands: { p1: [id(SUN, 5)], p2: held() } });
    const next = apply(state, { type: "draw" });
    expect([next.turn, next.drawn, next.hands.p1.length]).toEqual(["p2", null, 2]);
  });

  it("shuffles the discards under the top card into a new pile", () => {
    const state = table({
      hands: { p1: [id(WAVE, 2)], p2: held() },
      pile: [],
      played: [id(0, "any"), id(BLOOM, 2), id(SUN, 1)],
    });
    const next = apply(state, { type: "draw" });
    expect(next.played).toEqual([id(SUN, 1)]);
    expect(next.pile).toHaveLength(1);
    expect([...next.pile, next.hands.p1.at(-1)].sort()).toEqual(
      [id(0, "any"), id(BLOOM, 2)].sort(),
    );
  });

  it("takes what there is when an Add card cannot be met in full", () => {
    const card = id(SUN, "add2");
    const next = apply(
      table({ hands: { p1: held(card), p2: held() }, pile: [], played: [id(SUN, 1)] }),
      lay(card),
    );
    // The card under the new top one is all that is left.
    expect([next.last?.added, next.hands.p2.length, next.pile.length]).toEqual([1, 3, 0]);
  });

  it("lets a player pass when no card can be drawn, and counts two passes as stuck", () => {
    const state = table({
      hands: { p1: [id(WAVE, 2)], p2: [id(BLOOM, 3), id(BLOOM, 4)] },
      pile: [],
    });
    expect(legal(state)).toEqual([{ type: "pass" }]);
    const once = apply(state, { type: "pass" });
    expect([once.turn, once.passes, once.phase]).toEqual(["p2", 1, "play"]);
    const stuck = apply(once, { type: "pass" });
    // The lower hand scores the difference: 7 against 2.
    expect(stuck.result).toEqual({
      winner: "p1",
      points: 5,
      reason: "stuck",
      left: { p1: 2, p2: 7 },
    });
    expect(stuck.scores).toEqual({ p1: 5, p2: 0 });
  });

  it("ends a deal of 240 actions as stuck, and equal hands score nothing", () => {
    const state = table({
      actions: 239,
      hands: { p1: [id(SUN, 5), id(WAVE, 3)], p2: [id(BLOOM, 3), id(BLOOM, 5)] },
    });
    const next = apply(state, lay(id(SUN, 5)));
    expect(next.result?.reason).toBe("stuck");
    const even = apply(
      table({ actions: 239, hands: { p1: [id(SUN, 5), id(WAVE, 3)], p2: [id(BLOOM, 3)] } }),
      lay(id(SUN, 5)),
    );
    expect(even.result).toMatchObject({ winner: null, points: 0 });
  });
});

describe("123 tint twist: deals and match", () => {
  const out = (patch: Partial<TintState> = {}) =>
    table({ hands: { p1: [id(SUN, 4)], p2: [id(0, "any"), id(NIGHT, 8)] }, ...patch });

  it("scores the other hand for the player who goes out", () => {
    const next = apply(out(), lay(id(SUN, 4)));
    expect(next.result).toEqual({
      winner: "p1",
      points: 28,
      reason: "out",
      left: { p1: 0, p2: 28 },
    });
    expect([next.phase, next.scores.p1, next.winner]).toEqual(["summary", 28, null]);
    expect(legal(next)).toEqual([{ type: "next" }]);
  });

  it("applies the last card's effect before counting", () => {
    const card = id(SUN, "add2");
    const next = apply(out({ hands: { p1: [card], p2: [id(NIGHT, 8)] } }), lay(card));
    // Eight, and the two cards taken from the top of the pile: a 6 and a 7.
    expect(next.result?.points).toBe(8 + 6 + 7);
  });

  it("alternates the starter and has the other seat press Next", () => {
    const friend = apply(out(), lay(id(SUN, 4)));
    expect(friend.turn).toBe("p1");
    const next = apply(friend, { type: "next" });
    expect([next.deal, next.starter, next.turn]).toEqual([2, "p2", "p2"]);
    expect(next.scores).toEqual({ p1: 28, p2: 0 });
    expect(allCards(next)).toEqual(EVERY_CARD);
    const second = apply({ ...out(), starter: "p2" }, lay(id(SUN, 4)));
    expect(second.turn).toBe("p2");
    expect(apply(out({ mode: "bot", starter: "p2" }), lay(id(SUN, 4))).turn).toBe("p1");
  });

  it("ends at 50 points without a summary", () => {
    const next = apply(out({ scores: { p1: 30, p2: 10 } }), lay(id(SUN, 4)));
    expect([next.phase, next.turn, next.winner]).toEqual(["over", null, "p1"]);
    expect(core.outcome(next)).toEqual({ winner: "p1" });
    expect(legal(next)).toEqual([]);
  });

  it("ends after deal seven with the leader, or a draw", () => {
    const leader = apply(out({ deal: 7, scores: { p1: 0, p2: 30 } }), lay(id(SUN, 4)));
    expect(leader.winner).toBe("p2");
    const draw = apply(out({ deal: 7, scores: { p1: 0, p2: 28 } }), lay(id(SUN, 4)));
    expect(draw.winner).toBe("draw");
  });
});

describe("123 tint twist: whole matches", () => {
  it("keeps every card exactly once and reaches an end in 200 random matches", () => {
    for (let seed = 1; seed <= 200; seed++) {
      const rng = makeRng(seed);
      let state = fresh(seed % 2 ? "p1" : "p2", seed);
      for (let i = 0; i < 3000 && !state.winner; i++) {
        expect(allCards(state)).toEqual(EVERY_CARD);
        const moves = legal(state);
        expect(moves.length).toBeGreaterThan(0);
        const move = moves[rng.int(moves.length)] as TintAction;
        expect(core.isLegal(state, state.turn ?? "p1", move)).toBe(true);
        state = core.apply(state, state.turn ?? "p1", move, { rng });
      }
      expect(state.winner).not.toBeNull();
    }
  }, 30_000);

  it("does not change the state it is given, and one seed gives one match", () => {
    const state = fresh("p1", 5);
    const copy = JSON.stringify(state);
    for (const move of legal(state)) apply(state, move);
    expect(JSON.stringify(state)).toBe(copy);
    expect(play(8).at(-1)).toEqual(play(8).at(-1));
    expect(lays(state.hands.p1, state.played[0] as number, state.color)).toEqual(
      legal(state).filter((a) => a.type === "lay"),
    );
  });
});
