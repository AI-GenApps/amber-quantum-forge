import { expect, spyOn, test } from "bun:test";
import { move, rummy as schema } from "@repo/duo-protocol/table";
import { createRng } from "@web-games/kit";
import { core, type RummyState } from "@web-games/two-player-core/games/128-rummy";
import { publicScore } from "../src/lineup";
import { validRound } from "../src/saved-round";
import { advance, project, type Round, start } from "../src/table";

const game = (t: Round) => (t as unknown as { state: RummyState }).state;

function act(t: Round, action: unknown, seat = t.turn ?? 0, seq = t.seq) {
  const message = { type: "move", generation: 1, revision: 1, action, seq };
  return advance(t, seat, move.parse(message));
}

function seeded(seed: number) {
  const deals = createRng(seed);
  return spyOn(crypto, "getRandomValues").mockImplementation((words) => {
    (words as Uint32Array)[0] = deals.int(2 ** 32);
    return words;
  });
}

for (const gen of [1, 2])
  test(`whole matches keep each hand and the stock off the other phone, starting order ${gen}`, () => {
    const random = seeded(21 + gen);
    const rng = createRng(gen);
    let summaries = 0;
    for (let match = 0; match < 25; match++) {
      const t = start("rummy", [1, 4], gen, true);
      expect(t.turn).toBe(gen === 1 ? 1 : 4);
      for (let i = 0; i < 4000 && t.turn !== null; i++) {
        const state = game(t);
        for (const seat of t.seats) {
          const own = seat === t.seats[0] ? "p1" : "p2";
          const them = own === "p1" ? "p2" : "p1";
          const view = schema.parse(project(t, seat).view);
          expect(view.hand).toEqual(state.hands[own]);
          expect(view.sizes[them]).toBe(state.hands[them].length);
          expect(view.stock).toBe(state.stock.length);
          if (state.phase === "play") {
            expect(view.result).toBeNull();
            const named = [...view.hand, ...view.pile, ...view.known, view.last?.card];
            for (const card of state.hands[them])
              if (!state.known[them].includes(card)) expect(named).not.toContain(card);
          }
        }
        expect(validRound(t, t.seats, false)).toBeTrue();
        if (state.phase === "summary") summaries++;
        const own = t.turn === t.seats[0] ? "p1" : "p2";
        // The bot closes often, so matches run over several deals.
        expect(act(t, core.bot?.pick(core.view(state, own), rng, 2))).toBeTrue();
      }
      expect(validRound(t, t.seats, true)).toBeTrue();
      const { scores, winner } = game(t);
      expect(publicScore(t)).toEqual([Math.max(0, scores.p1), Math.max(0, scores.p2)]);
      expect(t.winner).toBe(winner === "draw" ? null : t.seats[winner === "p1" ? 0 : 1]!);
      for (const seat of t.seats) schema.parse(project(t, seat).view);
    }
    expect(summaries).toBeGreaterThan(25);
    random.mockRestore();
  }, 30_000);

test("refuses moves out of turn, out of hand, stale or not allowed, and changes nothing", () => {
  const t = start("rummy", [1, 2], 1);
  const state = game(t);
  const before = JSON.stringify(t);
  expect(act(t, { type: "take", from: "stock" }, 2)).toBeFalse();
  expect(act(t, { type: "take", from: "stock" }, 1, 1)).toBeFalse();
  expect(act(t, { type: "drop", card: state.hands.p1[0]! })).toBeFalse();
  expect(act(t, { type: "next" })).toBeFalse();
  expect(JSON.stringify(t)).toBe(before);
  const top = state.pile[0]!;
  expect(act(t, { type: "take", from: "pile" })).toBeTrue();
  expect(act(t, { type: "drop", card: top })).toBeFalse();
  expect(act(t, { type: "drop", card: game(t).hands.p2[0]! })).toBeFalse();
  // Nobody closes on the first turn.
  expect(act(t, { type: "close", card: game(t).hands.p1[0]! })).toBeFalse();
});

test("refuses a damaged saved table and continues a good one", () => {
  const t = start("rummy", [1, 2], 1);
  expect(act(t, { type: "take", from: "pile" })).toBeTrue();
  const saved = JSON.parse(JSON.stringify(t)) as Round;
  expect(validRound(saved, saved.seats, false)).toBeTrue();
  for (const damage of [
    (s: RummyState) => {
      s.stock[0] = s.hands.p2[0]!;
    },
    (s: RummyState) => {
      s.stock.pop();
    },
    (s: RummyState) => {
      s.hands.p2.push(s.stock.pop()!);
    },
    (s: RummyState) => {
      s.taken = s.hands.p2[0]!;
    },
    (s: RummyState) => {
      s.deal = 11;
    },
    (s: RummyState) => {
      s.scores = { p1: 51, p2: 50 };
    },
  ]) {
    const copy = structuredClone(saved);
    damage(game(copy));
    expect(validRound(copy, copy.seats, false)).toBeFalse();
  }
  expect(act(saved, { type: "drop", card: game(saved).hands.p1[0]! })).toBeTrue();
});
